-- Phase 6 (#22, slice 9): a composed branch document, filtered per screen.
--
-- Why: the split tables made row and field security possible, but the app still received the whole branch
-- document, so a read-only account could hold payroll, vouchers and children it may not open. Writers need
-- the full document (the save path is still whole-document), so this function serves the composed version to
-- everyone, and the next step will point read-only accounts at it.
--
-- Rules:
--   * split units come from their read functions, so they arrive masked exactly as the tables allow;
--   * operations arrays are emptied per screen permission (money, subscriptions, appointments, assessments,
--     care, families);
--   * the custody and accounting-period modules are dropped without their screen;
--   * the audit trail is dropped without audit or records view;
--   * catalogs, permissions and the branch's own ids stay, because every screen needs them to render.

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

-- 20b) The table itself stops serving a whole branch document to accounts that cannot save it.
--     Reading accounts get the composed document from pk_read_branch, which carries only the
--     screens their permissions open.
drop policy if exists doc_sel on pk_branch_docs;
create policy doc_sel on pk_branch_docs for select to authenticated
  using (pk_has_write(branch_id));
