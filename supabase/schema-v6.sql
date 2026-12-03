-- Phase 6 (#22, slice 1): split the branch document into per-module tables.
-- The branch JSON document stays the source of truth for the app in this slice; the tables below are
-- a synchronized mirror that lets Postgres enforce row-level (per branch) and field-level
-- (sensitive columns) security, which a single JSON document cannot do.
--
-- Slice 1 covers the children module. Further slices (families, employees, finance) follow the same
-- pattern: one table per module, RLS through pk_can_action(branch, screen, action), and a split
-- function that fills it from the document.

create table if not exists pk_children (
  branch_id      text not null references pk_branches(id) on delete cascade,
  id             text not null,
  name           text not null,
  group_kind     text,
  state          text,
  guardian       text,
  birth_date     date,
  admission_date date,
  updated_at     timestamptz not null default now(),
  primary key (branch_id, id)
);

alter table pk_children enable row level security;

drop policy if exists pk_children_sel on pk_children;
create policy pk_children_sel on pk_children for select to authenticated
  using (pk_can_action(branch_id, 'children', 'view'));

drop policy if exists pk_children_ins on pk_children;
create policy pk_children_ins on pk_children for insert to authenticated
  with check (pk_can_action(branch_id, 'children', 'save'));

drop policy if exists pk_children_upd on pk_children;
create policy pk_children_upd on pk_children for update to authenticated
  using (pk_can_action(branch_id, 'children', 'edit'))
  with check (pk_can_action(branch_id, 'children', 'edit'));

drop policy if exists pk_children_del on pk_children;
create policy pk_children_del on pk_children for delete to authenticated
  using (pk_can_action(branch_id, 'children', 'delete'));

-- Field-level: guardian contact data is only visible with the "sensitive" action on the screen.
create or replace view pk_children_view
with (security_invoker = true) as
  select branch_id, id, name, group_kind, state,
         case when pk_can_action(branch_id, 'children', 'sensitive') then guardian else '—' end as guardian,
         case when pk_can_action(branch_id, 'children', 'sensitive') then birth_date else null end as birth_date,
         admission_date, updated_at
  from pk_children;

grant select on pk_children_view to authenticated;

-- Fill the mirror from one branch document (owner or a user allowed to save that branch).
create or replace function pk_split_children(p_branch text)
returns integer language plpgsql security definer set search_path = public as $$
declare doc jsonb; n integer := 0; c jsonb;
begin
  if not (pk_is_owner() or pk_can_action(p_branch, 'children', 'save')) then raise exception 'forbidden'; end if;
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

revoke all on function pk_split_children from public, anon;
grant execute on function pk_split_children to authenticated;

-- Keep the mirror in step with document saves: the save RPC already runs for every document write.
create or replace function pk_split_all()
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record; out jsonb := '{}'::jsonb;
begin
  if not pk_is_owner() then raise exception 'forbidden'; end if;
  for r in select branch_id from pk_branch_docs loop
    out := out || jsonb_build_object(r.branch_id, pk_split_children(r.branch_id));
  end loop;
  return out;
end $$;

revoke all on function pk_split_all from public, anon;
grant execute on function pk_split_all to authenticated;
