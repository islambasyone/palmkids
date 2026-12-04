-- Phase 6 (#22, slice 4): the mirror becomes lossless, and every split unit gets a document-shaped
-- read function.
--
-- Why: slices 1-3 copied only part of each row into the split tables (a child lost authorizedPersons, an
-- employee lost the whole hr object, a voucher lost its lines), so the app could not read from the tables
-- without losing data. This slice stores the complete row and adds a read function per unit that returns
-- exactly the document's shape, with the sensitive fields masked by permission.
--
-- How it stays lossless: every row keeps `payload`, the original document object, untouched. The typed
-- columns stay the queryable, maskable surface; the read functions return `payload` with the masked
-- fields overlaid. `payload` is never granted to clients, so the typed columns (and the policies on them)
-- remain the only way a signed-in user reads this data.
--
-- Verified with pk_split_fidelity(): for the owner, each unit read back must equal the document's own
-- array, byte for byte in JSON terms, including order.

/* ---------------- columns ---------------- */

alter table pk_children add column if not exists ord integer not null default 0;
alter table pk_children add column if not exists authorized_persons text[] not null default '{}';
alter table pk_children add column if not exists payload jsonb not null default '{}'::jsonb;

alter table pk_child_events add column if not exists ord integer not null default 0;
alter table pk_child_events add column if not exists actor_id text;
alter table pk_child_events add column if not exists note text;
alter table pk_child_events add column if not exists collection_verified boolean;
alter table pk_child_events add column if not exists permission text;
alter table pk_child_events add column if not exists payload jsonb not null default '{}'::jsonb;

alter table pk_employees add column if not exists ord integer not null default 0;
alter table pk_employees add column if not exists hr jsonb not null default '{}'::jsonb;
alter table pk_employees add column if not exists payload jsonb not null default '{}'::jsonb;

alter table pk_vouchers add column if not exists ord integer not null default 0;
alter table pk_vouchers add column if not exists type text;
alter table pk_vouchers add column if not exists label text;
alter table pk_vouchers add column if not exists actor text;
alter table pk_vouchers add column if not exists last_actor text;
alter table pk_vouchers add column if not exists box_name text;
alter table pk_vouchers add column if not exists method_name text;
alter table pk_vouchers add column if not exists amount_words text;
alter table pk_vouchers add column if not exists manual text;
alter table pk_vouchers add column if not exists request_id text;
alter table pk_vouchers add column if not exists revision integer;
alter table pk_vouchers add column if not exists lines jsonb not null default '[]'::jsonb;
alter table pk_vouchers add column if not exists payload jsonb not null default '{}'::jsonb;

create index if not exists pk_children_ord on pk_children(branch_id, ord);
create index if not exists pk_child_events_ord on pk_child_events(branch_id, ord);
create index if not exists pk_employees_ord on pk_employees(branch_id, ord);
create index if not exists pk_vouchers_ord on pk_vouchers(branch_id, ord);

/* ---------------- children ---------------- */

drop view if exists pk_children_view;
create view pk_children_view
with (security_invoker = true) as
  select branch_id, id, name, group_kind, state,
         case when pk_can_action(branch_id, 'children', 'sensitive') then guardian else '—' end as guardian,
         case when pk_can_action(branch_id, 'children', 'sensitive') then birth_date else null end as birth_date,
         admission_date,
         case when pk_can_action(branch_id, 'children', 'sensitive') then authorized_persons else '{}'::text[] end as authorized_persons,
         updated_at
  from pk_children;

grant select on pk_children_view to authenticated;

create or replace function pk_split_children_internal(p_branch text)
returns integer language plpgsql security definer set search_path = public as $$
declare doc jsonb; n integer := 0; c jsonb; i integer := 0;
begin
  select d.doc into doc from pk_branch_docs d where d.branch_id = p_branch;
  if doc is null then return 0; end if;
  delete from pk_children where branch_id = p_branch;
  for c in select * from jsonb_array_elements(coalesce(doc->'children', '[]'::jsonb)) loop
    i := i + 1;
    continue when nullif(c->>'id', '') is null;
    insert into pk_children(branch_id, id, name, group_kind, state, guardian, birth_date, admission_date,
                            authorized_persons, ord, payload)
    values (p_branch, c->>'id', coalesce(c->>'name', '—'), c->>'group', c->>'state', c->>'guardian',
            nullif(c->>'birthDate', '')::date, nullif(c->>'admissionDate', '')::date,
            coalesce((select array_agg(v) from jsonb_array_elements_text(coalesce(c->'authorizedPersons', '[]'::jsonb)) v), '{}'),
            i, c)
    on conflict (branch_id, id) do update
      set name = excluded.name, group_kind = excluded.group_kind, state = excluded.state,
          guardian = excluded.guardian, birth_date = excluded.birth_date,
          admission_date = excluded.admission_date, authorized_persons = excluded.authorized_persons,
          ord = excluded.ord, payload = excluded.payload, updated_at = now();
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function pk_split_children_internal from public, anon, authenticated;

/* ---------------- child events ---------------- */

create or replace function pk_split_events_internal(p_branch text)
returns integer language plpgsql security definer set search_path = public as $$
declare doc jsonb; n integer := 0; e jsonb; i integer := 0;
begin
  select d.doc into doc from pk_branch_docs d where d.branch_id = p_branch;
  if doc is null then return 0; end if;
  delete from pk_child_events where branch_id = p_branch;
  for e in select * from jsonb_array_elements(coalesce(doc->'events', '[]'::jsonb)) loop
    i := i + 1;
    continue when nullif(e->>'date', '') is null;
    insert into pk_child_events(branch_id, child_id, day, kind, at_time, actor, person, text,
                                actor_id, note, collection_verified, permission, ord, payload)
    values (p_branch, e->>'childId', (e->>'date')::date, e->>'kind', e->>'time', e->>'actor', e->>'person', e->>'text',
            e->>'actorId', e->>'note', nullif(e->>'collectionVerified', '')::boolean, e->>'permission', i, e)
    on conflict (branch_id, child_id, day, kind, at_time) do update
      set actor = excluded.actor, person = excluded.person, text = excluded.text,
          actor_id = excluded.actor_id, note = excluded.note,
          collection_verified = excluded.collection_verified, permission = excluded.permission,
          ord = excluded.ord, payload = excluded.payload, updated_at = now();
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function pk_split_events_internal from public, anon, authenticated;

/* ---------------- employees ---------------- */

drop view if exists pk_employees_view;
create view pk_employees_view
with (security_invoker = true) as
  select branch_id, id, name, job,
         case when pk_can_action(branch_id, 'staff/payroll', 'view') then hr
              else coalesce(hr, '{}'::jsonb) - 'pay' - 'allowances' end as hr,
         updated_at
  from pk_employees;

grant select on pk_employees_view to authenticated;

create or replace function pk_split_employees_internal(p_branch text)
returns integer language plpgsql security definer set search_path = public as $$
declare doc jsonb; nm text; n integer := 0; b jsonb; e jsonb; i integer;
begin
  select d.doc into doc from pk_branch_docs d where d.branch_id = p_branch;
  if doc is null then return 0; end if;
  nm := pk_branch_name(p_branch);
  delete from pk_employees where branch_id = p_branch;
  for b in select * from jsonb_array_elements(coalesce(doc->'modules'->'team-attendance-v1'->'branches', '[]'::jsonb)) loop
    continue when b->>'name' is distinct from nm;
    i := 0;
    for e in select * from jsonb_array_elements(coalesce(b->'employees', '[]'::jsonb)) loop
      i := i + 1;
      continue when nullif(e->>'id', '') is null;
      insert into pk_employees(branch_id, id, name, job, hr, ord, payload)
      values (p_branch, e->>'id', coalesce(e->>'name', '—'), e->>'job', coalesce(e->'hr', '{}'::jsonb), i, e)
      on conflict (branch_id, id) do update
        set name = excluded.name, job = excluded.job, hr = excluded.hr,
            ord = excluded.ord, payload = excluded.payload, updated_at = now();
      n := n + 1;
    end loop;
  end loop;
  return n;
end $$;

revoke all on function pk_split_employees_internal from public, anon, authenticated;

/* ---------------- vouchers ---------------- */

create or replace function pk_split_vouchers_internal(p_branch text)
returns integer language plpgsql security definer set search_path = public as $$
declare doc jsonb; nm text; n integer := 0; v jsonb; flow text; i integer := 0;
begin
  select d.doc into doc from pk_branch_docs d where d.branch_id = p_branch;
  if doc is null then return 0; end if;
  nm := pk_branch_name(p_branch);
  delete from pk_vouchers where branch_id = p_branch;
  for v in select * from jsonb_array_elements(coalesce(doc->'modules'->('operations-v2:' || nm)->'data'->'cash', '[]'::jsonb)) loop
    i := i + 1;
    continue when nullif(v->>'id', '') is null;
    flow := coalesce(v->>'flow', case v->>'type' when 'صرف' then 'payment' else 'receipt' end);
    insert into pk_vouchers(branch_id, id, flow, doc_type, no, day, amount, box_id, method_id, party,
                            party_child, reference, status, notes, type, label, actor, last_actor,
                            box_name, method_name, amount_words, manual, request_id, revision, lines, ord, payload)
    values (p_branch, v->>'id', flow, case flow when 'payment' then 33 else 32 end,
            nullif(v->>'no', '')::integer, nullif(v->>'date', '')::date,
            round(coalesce(nullif(v->>'amount', '')::numeric, 0), 2),
            v->>'box', v->>'method', v->>'party', v->>'child', v->>'reference',
            coalesce(v->>'status', 'posted'), v->>'notes',
            v->>'type', v->>'label', v->>'actor', v->>'lastActor', v->>'boxName', v->>'methodName',
            v->>'amountWords', v->>'manual', v->>'requestId', nullif(v->>'revision', '')::integer,
            coalesce(v->'lines', '[]'::jsonb), i, v)
    on conflict (branch_id, id) do update
      set flow = excluded.flow, doc_type = excluded.doc_type, no = excluded.no, day = excluded.day,
          amount = excluded.amount, box_id = excluded.box_id, method_id = excluded.method_id,
          party = excluded.party, party_child = excluded.party_child, reference = excluded.reference,
          status = excluded.status, notes = excluded.notes, type = excluded.type, label = excluded.label,
          actor = excluded.actor, last_actor = excluded.last_actor, box_name = excluded.box_name,
          method_name = excluded.method_name, amount_words = excluded.amount_words, manual = excluded.manual,
          request_id = excluded.request_id, revision = excluded.revision, lines = excluded.lines,
          ord = excluded.ord, payload = excluded.payload, updated_at = now();
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function pk_split_vouchers_internal from public, anon, authenticated;

/* ---------------- document-shaped reads ---------------- */
-- Each returns the array exactly as the branch document holds it, so a screen can read from the table
-- without changing its data shape. Masked fields are overlaid on the original row by permission.
--
-- They are security definer because the row they return lives in `payload`, which clients are not
-- granted; each function therefore opens with its own screen check and returns an empty array for a
-- caller without it. auth.uid() still resolves to the caller inside a definer function, so the check is
-- the real user's, not the function owner's.

create or replace function pk_read_children(p_branch text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not pk_can_action(p_branch, 'children', 'view') then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(
           c.payload || jsonb_build_object(
             'guardian', case when pk_can_action(p_branch, 'children', 'sensitive')
                              then coalesce(c.payload->'guardian', 'null'::jsonb) else to_jsonb('—'::text) end,
             'birthDate', case when pk_can_action(p_branch, 'children', 'sensitive')
                               then coalesce(c.payload->'birthDate', '""'::jsonb) else to_jsonb(''::text) end,
             'authorizedPersons', case when pk_can_action(p_branch, 'children', 'sensitive')
                                       then coalesce(c.payload->'authorizedPersons', '[]'::jsonb) else '[]'::jsonb end)
           order by c.ord)
         from pk_children c where c.branch_id = p_branch), '[]'::jsonb);
end $$;

create or replace function pk_read_child_events(p_branch text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not pk_can_action(p_branch, 'attendance', 'view') then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(e.payload order by e.ord)
                   from pk_child_events e where e.branch_id = p_branch), '[]'::jsonb);
end $$;

create or replace function pk_read_employees(p_branch text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not pk_can_action(p_branch, 'staff', 'view') then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(
           case when pk_can_action(p_branch, 'staff/payroll', 'view') then e.payload
                else e.payload || jsonb_build_object('hr', coalesce(e.payload->'hr', '{}'::jsonb) - 'pay' - 'allowances')
           end order by e.ord)
         from pk_employees e where e.branch_id = p_branch), '[]'::jsonb);
end $$;

create or replace function pk_read_vouchers(p_branch text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not pk_can_view_money(p_branch) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(v.payload order by v.ord)
                   from pk_vouchers v where v.branch_id = p_branch), '[]'::jsonb);
end $$;

revoke all on function pk_read_children(text) from public, anon;
revoke all on function pk_read_child_events(text) from public, anon;
revoke all on function pk_read_employees(text) from public, anon;
revoke all on function pk_read_vouchers(text) from public, anon;
grant execute on function pk_read_children(text) to authenticated;
grant execute on function pk_read_child_events(text) to authenticated;
grant execute on function pk_read_employees(text) to authenticated;
grant execute on function pk_read_vouchers(text) to authenticated;

/* ---------------- payload stays internal ---------------- */

revoke select on pk_children, pk_child_events, pk_employees, pk_vouchers from authenticated, anon;

grant select (branch_id, id, name, group_kind, state, guardian, birth_date, admission_date,
              authorized_persons, ord, updated_at) on pk_children to authenticated;
grant select (branch_id, id, child_id, day, kind, at_time, actor, person, text,
              actor_id, note, collection_verified, permission, ord, updated_at) on pk_child_events to authenticated;
grant select (branch_id, id, name, job, hr, ord, updated_at) on pk_employees to authenticated;
grant select (branch_id, id, flow, doc_type, no, day, amount, box_id, method_id, party, party_child,
              reference, status, notes, type, label, actor, last_actor, box_name, method_name,
              amount_words, manual, request_id, revision, lines, ord, updated_at) on pk_vouchers to authenticated;

/* ---------------- fidelity check ---------------- */
-- Counts alone (pk_split_check) cannot catch a mirror that keeps the right number of rows but drops a
-- field. This compares the whole unit: the document's own array against the rows the mirror stored,
-- order included. It compares the stored payload, not the read function, so it measures the mirror
-- itself and not the masking rules on top of it.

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
  from d;
$$;

-- Maintenance tool: counts per branch and module, so it stays with the owner and the SQL console.
revoke all on function pk_split_fidelity from public, anon, authenticated;
