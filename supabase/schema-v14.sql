-- Fix: a voucher amount with piastres broke the whole document save.
-- pk_vouchers.amount was bigint and the split function cast the document's amount straight to bigint, so a
-- voucher of 1500.50 EGP (or 1500.0 from a client that serialises whole numbers as decimals) raised
-- 22P02 inside the after-save trigger and the save itself failed. Amounts are money in EGP: keep two
-- decimals and cast through numeric.

alter table pk_vouchers alter column amount type numeric(14,2) using amount::numeric(14,2);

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
            round(coalesce(nullif(v->>'amount', '')::numeric, 0), 2),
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
