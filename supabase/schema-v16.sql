-- Phase 6 (#22, slice 4b): one round trip for a branch's read model.
--
-- The app is used on a phone, so reading a branch's units should be one request, not four. This wraps the
-- four document-shaped read functions from schema-v15.sql; each keeps its own screen check and masking, so
-- a unit the caller cannot see comes back as an empty array inside the same object.

create or replace function pk_read_units(p_branch text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from pk_branches b where b.id = p_branch) then return '{}'::jsonb; end if;
  return jsonb_build_object(
    'branch', p_branch,
    'children', pk_read_children(p_branch),
    'events', pk_read_child_events(p_branch),
    'employees', pk_read_employees(p_branch),
    'vouchers', pk_read_vouchers(p_branch));
end $$;

revoke all on function pk_read_units(text) from public, anon;
grant execute on function pk_read_units(text) to authenticated;
