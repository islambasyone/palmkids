-- PalmKids phase 2: shared database + permission model (tables prefixed pk_)
create table if not exists pk_branches(
  id text primary key, name text not null, active boolean not null default true,
  sort int not null default 0, created_at timestamptz not null default now());

create table if not exists pk_roles(
  id text primary key, name text not null, is_owner boolean not null default false);

-- screen + action + scope. scope: 'branch' (assigned branch), 'all' (all branches), 'own' (own files), 'assigned' (assigned children)
create table if not exists pk_role_perms(
  role_id text references pk_roles(id) on delete cascade,
  screen text not null, action text not null, scope text not null default 'branch',
  primary key(role_id, screen, action));

-- who has which role, in which branch (branch_id null = all branches)
create table if not exists pk_members(
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  role_id text not null references pk_roles(id),
  branch_id text references pk_branches(id) on delete cascade,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(user_id, role_id, branch_id));

-- per-person grant or deny of one screen action, optional expiry
create table if not exists pk_overrides(
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  branch_id text references pk_branches(id) on delete cascade,
  screen text not null, action text not null, allow boolean not null,
  expires_at timestamptz, created_at timestamptz not null default now());

create table if not exists pk_global(
  key text primary key, value jsonb not null, version int not null default 1,
  updated_at timestamptz not null default now(), updated_by uuid);

create table if not exists pk_branch_docs(
  branch_id text primary key references pk_branches(id) on delete cascade,
  doc jsonb not null, version int not null default 1,
  updated_at timestamptz not null default now(), updated_by uuid);

create table if not exists pk_audit(
  id bigserial primary key, at timestamptz not null default now(),
  user_id uuid, branch_id text, screen text, action text, detail jsonb);

alter table pk_branches enable row level security;
alter table pk_roles enable row level security;
alter table pk_role_perms enable row level security;
alter table pk_members enable row level security;
alter table pk_overrides enable row level security;
alter table pk_global enable row level security;
alter table pk_branch_docs enable row level security;
alter table pk_audit enable row level security;

-- the permission check used by RLS, RPCs and (mirrored) by the UI
create or replace function pk_can(p_branch text, p_screen text, p_action text)
returns boolean language sql stable security definer set search_path=public as $$
  select coalesce(
    -- explicit per-person override wins (deny or allow), if not expired
    (select o.allow from pk_overrides o
       where o.user_id=auth.uid() and (o.branch_id is null or o.branch_id=p_branch)
         and o.screen in (p_screen,'*') and o.action in (p_action,'*')
         and (o.expires_at is null or o.expires_at>now())
       order by (o.branch_id is not null) desc, (o.screen<>'*') desc, (o.action<>'*') desc limit 1),
    exists(select 1 from pk_members m join pk_roles r on r.id=m.role_id
       where m.user_id=auth.uid() and m.active and (m.branch_id is null or m.branch_id=p_branch)
         and (r.is_owner or exists(select 1 from pk_role_perms rp where rp.role_id=m.role_id
              and rp.screen in (p_screen,'*') and rp.action in (p_action,'*')))),
    false);
$$;
create or replace function pk_is_owner() returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from pk_members m join pk_roles r on r.id=m.role_id where m.user_id=auth.uid() and m.active and r.is_owner and m.branch_id is null);
$$;
create or replace function pk_my_branches() returns table(branch_id text) language sql stable security definer set search_path=public as $$
  select b.id from pk_branches b where b.active and pk_can(b.id,'workspace','view');
$$;

-- read policies: branch metadata and docs only for people who can view that branch
drop policy if exists br_sel on pk_branches; create policy br_sel on pk_branches for select to authenticated using (pk_can(id,'workspace','view') or pk_is_owner());
drop policy if exists doc_sel on pk_branch_docs; create policy doc_sel on pk_branch_docs for select to authenticated using (pk_can(branch_id,'workspace','view'));
drop policy if exists gl_sel on pk_global; create policy gl_sel on pk_global for select to authenticated using (exists(select 1 from pk_members m where m.user_id=auth.uid() and m.active));
drop policy if exists roles_sel on pk_roles; create policy roles_sel on pk_roles for select to authenticated using (exists(select 1 from pk_members m where m.user_id=auth.uid() and m.active));
drop policy if exists rp_sel on pk_role_perms; create policy rp_sel on pk_role_perms for select to authenticated using (exists(select 1 from pk_members m where m.user_id=auth.uid() and m.active));
drop policy if exists mem_sel on pk_members; create policy mem_sel on pk_members for select to authenticated using (user_id=auth.uid() or pk_is_owner());
drop policy if exists ov_sel on pk_overrides; create policy ov_sel on pk_overrides for select to authenticated using (user_id=auth.uid() or pk_is_owner());
drop policy if exists au_sel on pk_audit; create policy au_sel on pk_audit for select to authenticated using (pk_is_owner() or (branch_id is not null and pk_can(branch_id,'audit','view')));
-- no direct insert/update/delete from the browser: all writes go through the functions below

create or replace function pk_save_branch(p_branch text, p_doc jsonb, p_expected int)
returns int language plpgsql security definer set search_path=public as $$
declare cur int; nv int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select version into cur from pk_branch_docs where branch_id=p_branch for update;
  if cur is null then
    if not pk_can(p_branch,'workspace','save') then raise exception 'forbidden'; end if;
    insert into pk_branch_docs(branch_id,doc,version,updated_by) values (p_branch,p_doc,1,auth.uid());
    insert into pk_audit(user_id,branch_id,screen,action,detail) values (auth.uid(),p_branch,'workspace','save','{"first":true}');
    return 1;
  end if;
  if not (pk_can(p_branch,'workspace','edit') or pk_can(p_branch,'workspace','save')) then raise exception 'forbidden'; end if;
  if cur<>p_expected then raise exception 'conflict:%',cur; end if;
  nv:=cur+1;
  update pk_branch_docs set doc=p_doc,version=nv,updated_at=now(),updated_by=auth.uid() where branch_id=p_branch;
  insert into pk_audit(user_id,branch_id,screen,action,detail) values (auth.uid(),p_branch,'workspace','edit',jsonb_build_object('version',nv));
  return nv;
end $$;

create or replace function pk_save_global(p_key text, p_value jsonb, p_expected int)
returns int language plpgsql security definer set search_path=public as $$
declare cur int; nv int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not exists(select 1 from pk_members m where m.user_id=auth.uid() and m.active) then raise exception 'forbidden'; end if;
  select version into cur from pk_global where key=p_key for update;
  if cur is null then
    insert into pk_global(key,value,version,updated_by) values (p_key,p_value,1,auth.uid()); return 1;
  end if;
  if not pk_can(null,'settings','edit') and not pk_is_owner() then raise exception 'forbidden'; end if;
  if cur<>p_expected then raise exception 'conflict:%',cur; end if;
  nv:=cur+1;
  update pk_global set value=p_value,version=nv,updated_at=now(),updated_by=auth.uid() where key=p_key;
  return nv;
end $$;

-- owner-only helpers (UI comes in phase 3)
create or replace function pk_grant(p_email text, p_role text, p_branch text)
returns void language plpgsql security definer set search_path=public as $$
declare uid uuid;
begin
  if not pk_is_owner() then raise exception 'forbidden'; end if;
  select id into uid from auth.users where lower(email)=lower(p_email);
  if uid is null then raise exception 'user_not_found'; end if;
  insert into pk_members(user_id,role_id,branch_id) values (uid,p_role,p_branch) on conflict do nothing;
  insert into pk_audit(user_id,branch_id,screen,action,detail) values (auth.uid(),p_branch,'permissions','assign',jsonb_build_object('target',uid,'role',p_role));
end $$;
create or replace function pk_my_context() returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object(
   'owner', pk_is_owner(),
   'branches', coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'name',b.name,'sort',b.sort) order by b.sort) from pk_branches b where b.active and (pk_can(b.id,'workspace','view'))),'[]'::jsonb),
   'member', exists(select 1 from pk_members m where m.user_id=auth.uid() and m.active));
$$;
revoke all on function pk_save_branch,pk_save_global,pk_grant,pk_my_context,pk_can,pk_is_owner,pk_my_branches from public, anon;
grant execute on function pk_save_branch,pk_save_global,pk_grant,pk_my_context,pk_can,pk_is_owner,pk_my_branches to authenticated;
revoke all on all tables in schema public from anon;

-- seed
insert into pk_roles(id,name,is_owner) values
 ('owner','مالك النظام',true),('branch_manager','مدير فرع',false),('supervisor','إشراف فني',false),
 ('reception','استقبال',false),('specialist','أخصائي جلسات',false),('accountant','محاسب',false)
 on conflict do nothing;
insert into pk_role_perms(role_id,screen,action) values
 ('branch_manager','workspace','view'),('branch_manager','workspace','save'),('branch_manager','workspace','edit'),('branch_manager','audit','view'),
 ('supervisor','workspace','view'),('supervisor','workspace','save'),('supervisor','workspace','edit'),
 ('reception','workspace','view'),('reception','workspace','save'),('reception','workspace','edit'),
 ('specialist','workspace','view'),('specialist','workspace','save'),('specialist','workspace','edit'),
 ('accountant','workspace','view'),('accountant','workspace','save'),('accountant','workspace','edit')
 on conflict do nothing;
insert into pk_branches(id,name,sort) values ('nakhil','فرع النخيل',1),('yasmin','فرع الياسمين',2) on conflict do nothing;
insert into pk_members(user_id,role_id,branch_id) select '5bf60d55-00ef-4aae-82df-53da15252b5e','owner',null where exists(select 1 from auth.users where id='5bf60d55-00ef-4aae-82df-53da15252b5e') on conflict do nothing;
