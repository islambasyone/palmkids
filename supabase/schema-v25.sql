-- Phase 6 (#22, slice 12b, includes the accounting shape): the treasury settings stay for any account that opens a finance sub-screen.
--
-- Why: v21 emptied data.finance for an account without the accounts screen. Reception opens accounts/receipt and
-- accounts/dues, and the receipt form needs the treasury boxes, payment methods and counters to render, so it
-- failed with a script error on a cleared settings object. Now finance is kept when the account can view any of
-- accounts, accounts/receipt, accounts/payment, accounts/dues or accounts/ledger.
-- Accounting without an accounting screen now keeps its shape (empty chart and entries) instead of {} so the
-- voucher screens do not crash on it. The rows themselves stay hidden.

create or replace function pk_read_branch(p_branch text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  doc jsonb; nm text; out jsonb; ops jsonb; team jsonb; branches jsonb; b jsonb; acc jsonb; e jsonb;
begin
  if not pk_has_view(p_branch) then return null; end if;
  select d.doc into doc from pk_branch_docs d where d.branch_id = p_branch;
  if doc is null then return null; end if;
  nm := pk_branch_name(p_branch);
  out := doc;

  /* split units, already masked by their own functions */
  out := jsonb_set(out, '{children}', pk_read_children(p_branch));
  out := jsonb_set(out, '{events}', pk_read_child_events(p_branch));

  /* audit trail */
  if not (pk_can_action(p_branch, 'audit', 'view') or pk_can_action(p_branch, 'records', 'view')) then
    out := jsonb_set(out, '{audit}', '[]'::jsonb);
  end if;

  /* team module: keep the shape, replace this branch's employees with the filtered rows */
  if out->'modules' ? 'team-attendance-v1' then
    team := out->'modules'->'team-attendance-v1';
    if team ? 'branches' then
      branches := '[]'::jsonb;
      for b in select * from jsonb_array_elements(team->'branches') loop
        if b->>'name' = nm then
          b := jsonb_set(b, '{employees}',
                 case when pk_can_action(p_branch, 'staff', 'view') then pk_read_employees(p_branch) else '[]'::jsonb end);
        else
          b := jsonb_set(b, '{employees}', '[]'::jsonb);
        end if;
        branches := branches || jsonb_build_array(b);
      end loop;
      team := jsonb_set(team, '{branches}', branches);
      out := jsonb_set(out, '{modules,team-attendance-v1}', team);
    end if;
  end if;

  /* operations module: one array per screen */
  if out->'modules' ? ('operations-v2:' || nm) then
    ops := out->'modules'->('operations-v2:' || nm);
    if ops ? 'data' then
      ops := jsonb_set(ops, '{data,cash}',
        case when pk_can_view_money(p_branch) then pk_read_vouchers(p_branch) else '[]'::jsonb end);
      ops := jsonb_set(ops, '{data,subscriptions}',
        case when pk_can_action(p_branch, 'subscriptions', 'view') then pk_read_subscriptions(p_branch) else '[]'::jsonb end);
      ops := jsonb_set(ops, '{data,bookings}',
        case when pk_can_action(p_branch, 'appointments', 'view') then pk_read_bookings(p_branch) else '[]'::jsonb end);
      if not pk_can_action(p_branch, 'assessments', 'view') then ops := jsonb_set(ops, '{data,assessments}', '[]'::jsonb); end if;
      if not pk_can_action(p_branch, 'care', 'view') then
        ops := jsonb_set(ops, '{data,careNotes}', '[]'::jsonb);
        ops := jsonb_set(ops, '{data,shifts}', '[]'::jsonb);
      end if;
      if not pk_can_action(p_branch, 'families', 'view') then ops := jsonb_set(ops, '{data,family}', '[]'::jsonb); end if;
      /* the chart of accounts and the journal are money reports, not operations data */
      if not exists (select 1 from pk_screens s
                     where s.id like 'accounting/%' and pk_can_action(p_branch, s.id, 'view')) then
        /* the voucher screens read data.accounting.entries to check dates, so keep the shape with no rows in it */
        ops := jsonb_set(ops, '{data,accounting}',
                 coalesce(ops->'data'->'accounting', '{}'::jsonb) || jsonb_build_object('chart', '[]'::jsonb, 'entries', '[]'::jsonb));
      end if;
      /* treasury boxes, payment methods and voucher preferences belong to the money screen */
      if not (pk_can_action(p_branch, 'accounts', 'view') or pk_can_action(p_branch, 'accounts/receipt', 'view')
              or pk_can_action(p_branch, 'accounts/payment', 'view') or pk_can_action(p_branch, 'accounts/dues', 'view')
              or pk_can_action(p_branch, 'accounts/ledger', 'view')) then
        ops := jsonb_set(ops, '{data,finance}', '{}'::jsonb);
      end if;
      out := jsonb_set(out, array['modules', 'operations-v2:' || nm], ops);
    end if;
  end if;

  /* modules that belong to a single screen */
  if out->'modules' ? 'child-custody-v1' and not pk_can_action(p_branch, 'attendance', 'view') then
    out := jsonb_set(out, '{modules,child-custody-v1}', '{}'::jsonb);
  end if;
  if out->'modules' ? 'accounting-periods-v1' and not pk_can_action(p_branch, 'periods', 'view') then
    out := jsonb_set(out, '{modules,accounting-periods-v1}', '{}'::jsonb);
  end if;

  return out;
end $$;

revoke all on function pk_read_branch(text) from public, anon;
grant execute on function pk_read_branch(text) to authenticated;
