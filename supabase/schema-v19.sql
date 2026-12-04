-- Phase 6 (#22, slice 7): appointments / session bookings as per-branch rows.
--
-- Same pattern as the earlier units: the branch document stays the source of truth, this table is a mirror
-- written only by the split function, and pk_read_bookings returns the unit in the document's shape.
--
-- Source path: modules -> ('operations-v2:' || branch name) -> data -> bookings[].

create table if not exists pk_bookings (
  branch_id    text not null references pk_branches(id) on delete cascade,
  id           text not null,
  child_id     text,
  day          date,
  start_time   text,
  end_time     text,
  room_id      text,
  kind         text,
  staff        text,
  state        text,
  service_id   text,
  service_code text,
  note         text,
  ord          integer not null default 0,
  payload      jsonb not null default '{}'::jsonb,
  updated_at   timestamptz not null default now(),
  primary key (branch_id, id)
);

create index if not exists pk_bookings_branch_day on pk_bookings(branch_id, day desc, start_time);
create index if not exists pk_bookings_ord on pk_bookings(branch_id, ord);

alter table pk_bookings enable row level security;

drop policy if exists pk_bookings_sel on pk_bookings;
create policy pk_bookings_sel on pk_bookings for select to authenticated
  using (pk_can_action(branch_id, 'appointments', 'view'));

-- Mirror only: clients never write these rows (see schema-v11).
revoke insert, update, delete on pk_bookings from authenticated, anon;
revoke select on pk_bookings from authenticated, anon;
grant select (branch_id, id, child_id, day, start_time, end_time, room_id, kind, staff, state,
              service_id, service_code, note, ord, updated_at) on pk_bookings to authenticated;

create or replace function pk_split_bookings_internal(p_branch text)
returns integer language plpgsql security definer set search_path = public as $$
declare doc jsonb; nm text; n integer := 0; b jsonb; i integer := 0;
begin
  select d.doc into doc from pk_branch_docs d where d.branch_id = p_branch;
  if doc is null then return 0; end if;
  nm := pk_branch_name(p_branch);
  delete from pk_bookings where branch_id = p_branch;
  for b in select * from jsonb_array_elements(coalesce(doc->'modules'->('operations-v2:' || nm)->'data'->'bookings', '[]'::jsonb)) loop
    i := i + 1;
    continue when nullif(b->>'id', '') is null;
    insert into pk_bookings(branch_id, id, child_id, day, start_time, end_time, room_id, kind, staff, state,
                            service_id, service_code, note, ord, payload)
    values (p_branch, b->>'id', b->>'child', nullif(b->>'date', '')::date, b->>'start', b->>'end',
            b->>'room', b->>'type', b->>'staff', b->>'state', b->>'serviceId', b->>'serviceCode',
            b->>'note', i, b)
    on conflict (branch_id, id) do update
      set child_id = excluded.child_id, day = excluded.day, start_time = excluded.start_time,
          end_time = excluded.end_time, room_id = excluded.room_id, kind = excluded.kind,
          staff = excluded.staff, state = excluded.state, service_id = excluded.service_id,
          service_code = excluded.service_code, note = excluded.note, ord = excluded.ord,
          payload = excluded.payload, updated_at = now();
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function pk_split_bookings_internal from public, anon, authenticated;

create or replace function pk_read_bookings(p_branch text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not pk_can_action(p_branch, 'appointments', 'view') then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(b.payload order by b.ord)
                   from pk_bookings b where b.branch_id = p_branch), '[]'::jsonb);
end $$;

revoke all on function pk_read_bookings(text) from public, anon;
grant execute on function pk_read_bookings(text) to authenticated;

create or replace function pk_after_branch_doc()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform pk_split_children_internal(new.branch_id);
  perform pk_split_events_internal(new.branch_id);
  perform pk_split_employees_internal(new.branch_id);
  perform pk_split_vouchers_internal(new.branch_id);
  perform pk_split_subscriptions_internal(new.branch_id);
  perform pk_split_bookings_internal(new.branch_id);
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
      'events', pk_split_events_internal(r.branch_id),
      'employees', pk_split_employees_internal(r.branch_id),
      'vouchers', pk_split_vouchers_internal(r.branch_id),
      'subscriptions', pk_split_subscriptions_internal(r.branch_id),
      'bookings', pk_split_bookings_internal(r.branch_id)));
  end loop;
  return out;
end $$;

revoke all on function pk_split_all from public, anon;
grant execute on function pk_split_all to authenticated;

create or replace function pk_read_units(p_branch text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from pk_branches b where b.id = p_branch) then return '{}'::jsonb; end if;
  return jsonb_build_object(
    'branch', p_branch,
    'children', pk_read_children(p_branch),
    'events', pk_read_child_events(p_branch),
    'employees', pk_read_employees(p_branch),
    'vouchers', pk_read_vouchers(p_branch),
    'subscriptions', pk_read_subscriptions(p_branch),
    'bookings', pk_read_bookings(p_branch));
end $$;

revoke all on function pk_read_units(text) from public, anon;
grant execute on function pk_read_units(text) to authenticated;

create or replace function pk_split_fidelity()
returns table(branch_id text, module text, in_doc integer, in_table integer, identical boolean)
language sql stable security definer set search_path = public as $$
  with d as (
    select b.id as branch_id, b.name as nm, bd.doc
    from pk_branches b left join pk_branch_docs bd on bd.branch_id = b.id
  )
  select d.branch_id, 'children',
         coalesce(jsonb_array_length(d.doc->'children'), 0)::int,
         (select count(*)::int from pk_children c where c.branch_id = d.branch_id),
         coalesce(d.doc->'children', '[]'::jsonb) = coalesce((select jsonb_agg(c.payload order by c.ord)
           from pk_children c where c.branch_id = d.branch_id), '[]'::jsonb)
  from d
  union all
  select d.branch_id, 'events',
         coalesce(jsonb_array_length(d.doc->'events'), 0)::int,
         (select count(*)::int from pk_child_events e where e.branch_id = d.branch_id),
         coalesce(d.doc->'events', '[]'::jsonb) = coalesce((select jsonb_agg(e.payload order by e.ord)
           from pk_child_events e where e.branch_id = d.branch_id), '[]'::jsonb)
  from d
  union all
  select d.branch_id, 'employees',
         coalesce((select sum(jsonb_array_length(coalesce(br->'employees', '[]'::jsonb)))
                   from jsonb_array_elements(coalesce(d.doc->'modules'->'team-attendance-v1'->'branches', '[]'::jsonb)) br
                   where br->>'name' = d.nm), 0)::int,
         (select count(*)::int from pk_employees e where e.branch_id = d.branch_id),
         coalesce((select jsonb_agg(e order by bo, eo)
                   from jsonb_array_elements(coalesce(d.doc->'modules'->'team-attendance-v1'->'branches', '[]'::jsonb)) with ordinality as t(br, bo)
                        cross join lateral jsonb_array_elements(coalesce(br->'employees', '[]'::jsonb)) with ordinality as u(e, eo)
                   where br->>'name' = d.nm), '[]'::jsonb) = coalesce((select jsonb_agg(e.payload order by e.ord)
                   from pk_employees e where e.branch_id = d.branch_id), '[]'::jsonb)
  from d
  union all
  select d.branch_id, 'vouchers',
         coalesce(jsonb_array_length(d.doc->'modules'->('operations-v2:' || d.nm)->'data'->'cash'), 0)::int,
         (select count(*)::int from pk_vouchers v where v.branch_id = d.branch_id),
         coalesce(d.doc->'modules'->('operations-v2:' || d.nm)->'data'->'cash', '[]'::jsonb) = coalesce((select jsonb_agg(v.payload order by v.ord)
           from pk_vouchers v where v.branch_id = d.branch_id), '[]'::jsonb)
  from d
  union all
  select d.branch_id, 'subscriptions',
         coalesce(jsonb_array_length(d.doc->'modules'->('operations-v2:' || d.nm)->'data'->'subscriptions'), 0)::int,
         (select count(*)::int from pk_subscriptions s where s.branch_id = d.branch_id),
         coalesce(d.doc->'modules'->('operations-v2:' || d.nm)->'data'->'subscriptions', '[]'::jsonb) = coalesce((select jsonb_agg(s.payload order by s.ord)
           from pk_subscriptions s where s.branch_id = d.branch_id), '[]'::jsonb)
  from d
  union all
  select d.branch_id, 'bookings',
         coalesce(jsonb_array_length(d.doc->'modules'->('operations-v2:' || d.nm)->'data'->'bookings'), 0)::int,
         (select count(*)::int from pk_bookings b where b.branch_id = d.branch_id),
         coalesce(d.doc->'modules'->('operations-v2:' || d.nm)->'data'->'bookings', '[]'::jsonb) = coalesce((select jsonb_agg(b.payload order by b.ord)
           from pk_bookings b where b.branch_id = d.branch_id), '[]'::jsonb)
  from d;
$$;

revoke all on function pk_split_fidelity from public, anon, authenticated;
