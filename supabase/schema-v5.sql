-- Phase 6: permission precedence fix (issue #24).
-- An explicit per-person override decides the result, allow or deny; role grants apply only
-- when no unexpired override matches. Deny wins a tie at the same specificity.
-- Precedence, most specific first: branch+screen+action, branch+screen, branch+action,
-- screen+action, screen, action, global.

create or replace function pk_can_action(p_branch text, p_screen text, p_action text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(
    (select o.allow from pk_overrides o
       where o.user_id = auth.uid()
         and (o.branch_id is null or o.branch_id = p_branch)
         and o.screen in (p_screen, '*') and o.action in (p_action, '*')
         and (o.expires_at is null or o.expires_at > now())
       order by (o.branch_id is not null) desc, (o.screen <> '*') desc, (o.action <> '*') desc, o.allow asc
       limit 1),
    exists(select 1 from pk_members m join pk_roles r on r.id = m.role_id
       where m.user_id = auth.uid() and m.active
         and (m.branch_id is null or m.branch_id = p_branch)
         and (r.is_owner or exists(select 1 from pk_role_perms rp
               where rp.role_id = m.role_id and rp.screen in (p_screen, '*') and rp.action in (p_action, '*')))),
    false);
$$;

create or replace function pk_has_view(p_branch text) returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from pk_screens s where pk_can_action(p_branch, s.id, 'view'));
$$;

create or replace function pk_has_write(p_branch text) returns boolean language sql stable security definer set search_path=public as $$
  select exists(
    select 1 from pk_screens s
    cross join (values ('save'),('edit'),('delete'),('review'),('unreview'),('approve'),
                       ('assign'),('import'),('restore'),('cancel'),('attach'),('lock')) a(action)
    where pk_can_action(p_branch, s.id, a.action));
$$;

revoke all on function pk_can_action,pk_has_view,pk_has_write from public, anon;
grant execute on function pk_can_action,pk_has_view,pk_has_write to authenticated;
