-- Phase 6 (#22, slice 1b): keep the split tables in step with document saves.
-- pk_split_children keeps its permission check; the internal variant has none and is only reachable
-- from the trigger (owned by the table owner, security definer) and from the public wrapper.

create or replace function pk_split_children_internal(p_branch text)
returns integer language plpgsql security definer set search_path = public as $$
declare doc jsonb; n integer := 0; c jsonb;
begin
  select d.doc into doc from pk_branch_docs d where d.branch_id = p_branch;
  if doc is null then return 0; end if;
  delete from pk_children where branch_id = p_branch;
  for c in select * from jsonb_array_elements(coalesce(doc->'children', '[]'::jsonb)) loop
    insert into pk_children(branch_id, id, name, group_kind, state, guardian, birth_date, admission_date)
    values (p_branch, c->>'id', c->>'name', c->>'group', c->>'state', c->>'guardian',
            nullif(c->>'birthDate', '')::date, nullif(c->>'admissionDate', '')::date)
    on conflict (branch_id, id) do update
      set name = excluded.name, group_kind = excluded.group_kind, state = excluded.state,
          guardian = excluded.guardian, birth_date = excluded.birth_date,
          admission_date = excluded.admission_date, updated_at = now();
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function pk_split_children_internal from public, anon, authenticated;

create or replace function pk_split_children(p_branch text)
returns integer language plpgsql security definer set search_path = public as $$
begin
  if not (pk_is_owner() or pk_can_action(p_branch, 'children', 'save')) then raise exception 'forbidden'; end if;
  return pk_split_children_internal(p_branch);
end $$;

create or replace function pk_after_branch_doc()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform pk_split_children_internal(new.branch_id);
  return null;
end $$;

drop trigger if exists pk_branch_doc_split on pk_branch_docs;
create trigger pk_branch_doc_split
after insert or update of doc on pk_branch_docs
for each row execute function pk_after_branch_doc();
