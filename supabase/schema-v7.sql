-- Phase 6 (#22, slice 2): attendance / child events as per-branch rows.
-- Same pattern as the children slice: the document stays the source of truth, the table is a
-- synchronized mirror with row-level security through pk_can_action(branch, 'attendance', action).

create table if not exists pk_child_events (
  branch_id  text not null references pk_branches(id) on delete cascade,
  id         bigint generated always as identity,
  child_id   text,
  day        date not null,
  kind       text,
  at_time    text,
  actor      text,
  person     text,
  text       text,
  updated_at timestamptz not null default now(),
  unique (branch_id, child_id, day, kind, at_time)
);

create index if not exists pk_child_events_branch_day on pk_child_events(branch_id, day desc);

alter table pk_child_events enable row level security;

drop policy if exists pk_child_events_sel on pk_child_events;
create policy pk_child_events_sel on pk_child_events for select to authenticated
  using (pk_can_action(branch_id, 'attendance', 'view'));

drop policy if exists pk_child_events_ins on pk_child_events;
create policy pk_child_events_ins on pk_child_events for insert to authenticated
  with check (pk_can_action(branch_id, 'attendance', 'save'));

drop policy if exists pk_child_events_upd on pk_child_events;
create policy pk_child_events_upd on pk_child_events for update to authenticated
  using (pk_can_action(branch_id, 'attendance', 'edit'))
  with check (pk_can_action(branch_id, 'attendance', 'edit'));

drop policy if exists pk_child_events_del on pk_child_events;
create policy pk_child_events_del on pk_child_events for delete to authenticated
  using (pk_can_action(branch_id, 'attendance', 'delete'));

create or replace function pk_split_events_internal(p_branch text)
returns integer language plpgsql security definer set search_path = public as $$
declare doc jsonb; n integer := 0; e jsonb;
begin
  select d.doc into doc from pk_branch_docs d where d.branch_id = p_branch;
  if doc is null then return 0; end if;
  delete from pk_child_events where branch_id = p_branch;
  for e in select * from jsonb_array_elements(coalesce(doc->'events', '[]'::jsonb)) loop
    continue when nullif(e->>'date', '') is null;
    insert into pk_child_events(branch_id, child_id, day, kind, at_time, actor, person, text)
    values (p_branch, e->>'childId', (e->>'date')::date, e->>'kind', e->>'time', e->>'actor', e->>'person', e->>'text')
    on conflict (branch_id, child_id, day, kind, at_time) do update
      set actor = excluded.actor, person = excluded.person, text = excluded.text, updated_at = now();
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function pk_split_events_internal from public, anon, authenticated;

-- extend the existing document trigger so one save refreshes every split table
create or replace function pk_after_branch_doc()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform pk_split_children_internal(new.branch_id);
  perform pk_split_events_internal(new.branch_id);
  return null;
end $$;

create or replace function pk_split_all()
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record; out jsonb := '{}'::jsonb;
begin
  if not pk_is_owner() then raise exception 'forbidden'; end if;
  for r in select branch_id from pk_branch_docs loop
    out := out || jsonb_build_object(r.branch_id, jsonb_build_object(
      'children', pk_split_children_internal(r.branch_id),
      'events', pk_split_events_internal(r.branch_id)));
  end loop;
  return out;
end $$;
