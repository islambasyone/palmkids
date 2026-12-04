-- v26: staff display name and a pending-activation count for the owner
create table if not exists pk_profiles(
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(btrim(display_name)) between 1 and 60),
  updated_at timestamptz not null default now());
alter table pk_profiles enable row level security;
revoke all on pk_profiles from anon, authenticated;

create or replace function pk_set_display_name(p_user uuid, p_name text) returns void language plpgsql security definer set search_path=public as $$
declare n text:=btrim(coalesce(p_name,''));
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_user is distinct from auth.uid() and not pk_is_owner() then raise exception 'forbidden'; end if;
  if n='' then delete from pk_profiles where user_id=p_user; return; end if;
  if length(n)>60 then raise exception 'name_too_long'; end if;
  insert into pk_profiles(user_id,display_name) values (p_user,n)
    on conflict (user_id) do update set display_name=excluded.display_name, updated_at=now();
end $$;
revoke all on function pk_set_display_name(uuid,text) from public, anon;
grant execute on function pk_set_display_name(uuid,text) to authenticated;

CREATE OR REPLACE FUNCTION public.pk_admin_overview()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare own boolean:=pk_is_owner(); res jsonb;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not own and not exists(select 1 from pk_branches b where pk_can(b.id,'security','view')) then raise exception 'forbidden'; end if;
  res:=jsonb_build_object(
    'owner',own,
    'me',auth.uid(),
    'branches',(select coalesce(jsonb_agg(to_jsonb(b) order by b.sort),'[]') from pk_branches b where own or pk_can(b.id,'security','view')),
    'roles',(select coalesce(jsonb_agg(to_jsonb(r)),'[]') from pk_roles r),
    'role_perms',case when own then (select coalesce(jsonb_agg(jsonb_build_array(role_id,screen,action)),'[]') from pk_role_perms) else '[]'::jsonb end,
    'screens',(select coalesce(jsonb_agg(to_jsonb(s) order by s.sort),'[]') from pk_screens s),
    'actions',(select coalesce(jsonb_agg(to_jsonb(a) order by a.sort),'[]') from pk_actions a),
    'users',(select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'email',u.email,'name',(select p.display_name from pk_profiles p where p.user_id=u.id),'created',u.created_at,
        'members',(select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'role',m.role_id,'branch',m.branch_id,'active',m.active)),'[]') from pk_members m where m.user_id=u.id and (own or m.branch_id is null or pk_can(m.branch_id,'security','view'))),
        'overrides',(select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'branch',o.branch_id,'screen',o.screen,'action',o.action,'allow',o.allow,'expires',o.expires_at)),'[]') from pk_overrides o where o.user_id=u.id and (own or o.branch_id is null or pk_can(o.branch_id,'security','view')))
      ) order by u.created_at),'[]') from auth.users u where own or exists(select 1 from pk_members m where m.user_id=u.id and m.branch_id is not null and pk_can(m.branch_id,'security','view')) or not exists(select 1 from pk_members m where m.user_id=u.id)));
  return res;
end $function$;

CREATE OR REPLACE FUNCTION public.pk_my_context()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
   'owner', pk_is_owner(),
   'email', (select email from auth.users where id=auth.uid()),
   'name', (select p.display_name from pk_profiles p where p.user_id=auth.uid()),
   'pending', case when pk_is_owner() then (select count(*) from auth.users u where not exists(select 1 from pk_members m where m.user_id=u.id)) else 0 end,
   'roles', coalesce((select jsonb_agg(distinct r.name) from pk_members m join pk_roles r on r.id=m.role_id where m.user_id=auth.uid() and m.active),'[]'::jsonb),
   'branches', coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'name',b.name,'sort',b.sort) order by b.sort) from pk_branches b where b.active and pk_has_view(b.id)),'[]'::jsonb),
   'member', exists(select 1 from pk_members m where m.user_id=auth.uid() and m.active));
$function$;
