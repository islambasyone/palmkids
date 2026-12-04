-- Phase 6 (#22, follow-up): the attendance rows leaked the name the children table masks.
--
-- Found while checking the child file as a viewer: the guardian was masked in the child row, but the same
-- name came back in the movement event's `person` (the person who received or brought the child), so the
-- field-level rule on children could be read around through pk_child_events.
--
-- Fix: `person` is masked in the read function unless the caller may see sensitive data on the attendance
-- or the children screen of that branch. The stored payload is untouched, so a permitted user still gets the
-- original row and pk_split_fidelity stays exact.

create or replace function pk_read_child_events(p_branch text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not pk_can_action(p_branch, 'attendance', 'view') then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(
           case when pk_can_action(p_branch, 'attendance', 'sensitive')
                     or pk_can_action(p_branch, 'children', 'sensitive')
                then e.payload
                else e.payload || jsonb_build_object('person', '—')
           end order by e.ord)
         from pk_child_events e where e.branch_id = p_branch), '[]'::jsonb);
end $$;

revoke all on function pk_read_child_events(text) from public, anon;
grant execute on function pk_read_child_events(text) to authenticated;
