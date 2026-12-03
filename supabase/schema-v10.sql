-- Phase 6 (#22, slice 3): employees and finance vouchers as per-branch rows.
-- Same pattern as slices 1 and 2: the branch document stays the source of truth, these tables are a
-- synchronized mirror so Postgres can enforce per-branch row security and per-screen permissions.
--
-- Source paths in the document:
--   employees  modules -> 'team-attendance-v1' -> branches[] (matched by branch name) -> employees[]
--   vouchers   modules -> ('operations-v2:' || branch name) -> data -> cash[]
-- Both are internal paths, so the split functions resolve the branch name from pk_branches.

create or replace function pk_branch_name(p_branch text) returns text
language sql stable security definer set search_path = public as $$
  select name from pk_branches where id = p_branch;
$$;
grant execute on function pk_branch_name(text) to authenticated;

/* ---------------- employees ---------------- */

create table if not exists pk_employees (
  branch_id  text not null references pk_branches(id) on delete cascade,
  id         text not null,
  name       text not null,
  job        text,
  updated_at timestamptz not null default now(),
  primary key (branch_id, id)
);

alter table pk_employees enable row level security;

drop policy if exists pk_employees_sel on pk_employees;
create policy pk_employees_sel on pk_employees for select to authenticated
  using (pk_can_action(branch_id, 'staff', 'view'));

drop policy if exists pk_employees_ins on pk_employees;
create policy pk_employees_ins on pk_employees for insert to authenticated
  with check (pk_can_action(branch_id, 'staff', 'save'));

drop policy if exists pk_employees_upd on pk_employees;
create policy pk_employees_upd on pk_employees for update to authenticated
  using (pk_can_action(branch_id, 'staff', 'edit'))
  with check (pk_can_action(branch_id, 'staff', 'edit'));

drop policy if exists pk_employees_del on pk_employees;
create policy pk_employees_del on pk_employees for delete to authenticated
  using (pk_can_action(branch_id, 'staff', 'delete'));

create or replace function pk_split_employees_internal(p_branch text)
returns integer language plpgsql security definer set search_path = public as $$
declare doc jsonb; nm text; n integer := 0; b jsonb; e jsonb;
begin
  select d.doc into doc from pk_branch_docs d where d.branch_id = p_branch;
  if doc is null then return 0; end if;
  nm := pk_branch_name(p_branch);
  delete from pk_employees where branch_id = p_branch;
  for b in select * from jsonb_array_elements(coalesce(doc->'modules'->'team-attendance-v1'->'branches', '[]'::jsonb)) loop
    continue when b->>'name' is distinct from nm;
    for e in select * from jsonb_array_elements(coalesce(b->'employees', '[]'::jsonb)) loop
      continue when nullif(e->>'id', '') is null;
      insert into pk_employees(branch_id, id, name, job)
      values (p_branch, e->>'id', coalesce(e->>'name', '—'), e->>'job')
      on conflict (branch_id, id) do update
        set name = excluded.name, job = excluded.job, updated_at = now();
      n := n + 1;
    end loop;
  end loop;
  return n;
end $$;

revoke all on function pk_split_employees_internal from public, anon, authenticated;

/* ---------------- finance vouchers ---------------- */

-- Any of the money screens grants sight of a branch's vouchers; the action itself is checked per screen
-- by the app (voucherReceipt / voucherPayment), and writes here need save on the matching screen.
create or replace function pk_can_view_money(p_branch text) returns boolean
language sql stable security definer set search_path = public as $$
  select pk_can_action(p_branch, 'accounts/ledger', 'view')
      or pk_can_action(p_branch, 'accounts/receipt', 'view')
      or pk_can_action(p_branch, 'accounts/payment', 'view')
      or pk_can_action(p_branch, 'reports', 'view');
$$;
grant execute on function pk_can_view_money(text) to authenticated;

create table if not exists pk_vouchers (
  branch_id   text not null references pk_branches(id) on delete cascade,
  id          text not null,
  flow        text,
  doc_type    integer,
  no          integer,
  day         date,
  amount      bigint,
  box_id      text,
  method_id   text,
  party       text,
  party_child text,
  reference   text,
  status      text,
  notes       text,
  updated_at  timestamptz not null default now(),
  primary key (branch_id, id)
);

create index if not exists pk_vouchers_branch_day on pk_vouchers(branch_id, day desc);

alter table pk_vouchers enable row level security;

drop policy if exists pk_vouchers_sel on pk_vouchers;
create policy pk_vouchers_sel on pk_vouchers for select to authenticated
  using (pk_can_view_money(branch_id));

drop policy if exists pk_vouchers_ins on pk_vouchers;
create policy pk_vouchers_ins on pk_vouchers for insert to authenticated
  with check (pk_can_action(branch_id, 'accounts/receipt', 'save') or pk_can_action(branch_id, 'accounts/payment', 'save'));

drop policy if exists pk_vouchers_upd on pk_vouchers;
create policy pk_vouchers_upd on pk_vouchers for update to authenticated
  using (pk_can_action(branch_id, 'accounts/receipt', 'edit') or pk_can_action(branch_id, 'accounts/payment', 'edit'))
  with check (pk_can_action(branch_id, 'accounts/receipt', 'edit') or pk_can_action(branch_id, 'accounts/payment', 'edit'));

drop policy if exists pk_vouchers_del on pk_vouchers;
create policy pk_vouchers_del on pk_vouchers for delete to authenticated
  using (pk_can_action(branch_id, 'accounts/receipt', 'delete') or pk_can_action(branch_id, 'accounts/payment', 'delete'));

create or replace function pk_split_vouchers_internal(p_branch text)
returns integer language plpgsql security definer set search_path = public as $$
declare doc jsonb; nm text; n integer := 0; v jsonb; flow text;
begin
  select d.doc into doc from pk_branch_docs d where d.branch_id = p_branch;
  if doc is null then return 0; end if;
  nm := pk_branch_name(p_branch);
  delete from pk_vouchers where branch_id = p_branch;
  for v in select * from jsonb_array_elements(coalesce(doc->'modules'->('operations-v2:' || nm)->'data'->'cash', '[]'::jsonb)) loop
    continue when nullif(v->>'id', '') is null;
    flow := coalesce(v->>'flow', case v->>'type' when 'صرف' then 'payment' else 'receipt' end);
    insert into pk_vouchers(branch_id, id, flow, doc_type, no, day, amount, box_id, method_id, party, party_child, reference, status, notes)
    values (p_branch, v->>'id', flow, case flow when 'payment' then 33 else 32 end,
            nullif(v->>'no', '')::integer, nullif(v->>'date', '')::date,
            coalesce(nullif(v->>'amount', '')::bigint, 0),
            v->>'box', v->>'method', v->>'party', v->>'child', v->>'reference',
            coalesce(v->>'status', 'posted'), v->>'notes')
    on conflict (branch_id, id) do update
      set flow = excluded.flow, doc_type = excluded.doc_type, no = excluded.no, day = excluded.day,
          amount = excluded.amount, box_id = excluded.box_id, method_id = excluded.method_id,
          party = excluded.party, party_child = excluded.party_child, reference = excluded.reference,
          status = excluded.status, notes = excluded.notes, updated_at = now();
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function pk_split_vouchers_internal from public, anon, authenticated;

/* ---------------- wiring ---------------- */

create or replace function pk_after_branch_doc()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform pk_split_children_internal(new.branch_id);
  perform pk_split_events_internal(new.branch_id);
  perform pk_split_employees_internal(new.branch_id);
  perform pk_split_vouchers_internal(new.branch_id);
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
      'vouchers', pk_split_vouchers_internal(r.branch_id)));
  end loop;
  return out;
end $$;
