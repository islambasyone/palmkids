-- Phase 6 (#22, follow-up): the split tables are a mirror, so clients must not write them directly.
--
-- Found while verifying slice 3: a signed-in accountant could POST a row straight into pk_vouchers over
-- PostgREST because the table carried an insert policy for its screen permission. That row never reaches
-- the branch document (the source of truth), is invisible to the app, and is wiped by the next save — a
-- silent data trap, and a way to plant rows that other users would read as real.
--
-- Fix: every split table is written only by its security-definer split function, which runs from
-- pk_after_branch_doc (and from the owner-only pk_split_all). Client roles keep SELECT through the same
-- permission policies as before; INSERT/UPDATE/DELETE policies are dropped and the grants revoked.

do $$
declare t text;
begin
  foreach t in array array['pk_children', 'pk_child_events', 'pk_employees', 'pk_vouchers'] loop
    execute format('drop policy if exists %I on %I', t || '_ins', t);
    execute format('drop policy if exists %I on %I', t || '_upd', t);
    execute format('drop policy if exists %I on %I', t || '_del', t);
    execute format('revoke insert, update, delete on %I from authenticated, anon', t);
    execute format('grant select on %I to authenticated', t);
  end loop;
end $$;

-- The views keep their select grant; nothing else changes for readers.
grant select on pk_children_view to authenticated;

-- One explicit, audited path for an owner who needs to rebuild the mirrors by hand.
create or replace function pk_split_all()
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record; out jsonb := '{}'::jsonb;
begin
  if not pk_is_owner() then raise exception 'forbidden'; end if;
  for r in select branch_id from pk_branch_docs loop
    out := out || jsonb_build_object(r.branch_id, jsonb_build_object(
      'children', pk_split_children_internal(r.branch_id),
      'events', pk_split_events_internal(r.branch_id),
      'employees', pk_split_employees_internal(r.branch_id),
      'vouchers', pk_split_vouchers_internal(r.branch_id)));
  end loop;
  return out;
end $$;

revoke all on function pk_split_all from public, anon;
grant execute on function pk_split_all to authenticated;
