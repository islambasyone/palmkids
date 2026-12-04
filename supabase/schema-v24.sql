-- Phase 6 (#22, slice 12): a voucher writer's save keeps its vouchers and its numbering.
--
-- Why: v22 mapped the vouchers (cash) and the treasury settings (finance) to the accounts screen. Reception holds
-- accounts/receipt and accounts/dues but not accounts, so its saved receipt would have been dropped by the merge.
-- Now the vouchers follow accounts/receipt and accounts/payment, and a voucher writer without accounts/config can
-- only move the voucher counters forward inside the treasury settings.

create or replace function pk_save_branch(p_branch text, p_doc jsonb, p_expected integer)
returns integer language plpgsql security definer set search_path = public as $$
declare
  cur int; nv int; stored jsonb; merged jsonb; nm text; u record;
  brs jsonb; br jsonb; inb jsonb;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not pk_has_write(p_branch) then raise exception 'forbidden'; end if;
  select version, doc into cur, stored from pk_branch_docs where branch_id = p_branch for update;

  if cur is null then
    if p_expected <> 0 then raise exception 'conflict:0'; end if;
    insert into pk_branch_docs(branch_id, doc, version, updated_by) values (p_branch, p_doc, 1, auth.uid());
    insert into pk_audit(user_id, branch_id, screen, action, detail) values (auth.uid(), p_branch, 'workspace', 'save', '{"first":true}');
    return 1;
  end if;
  if cur <> p_expected then raise exception 'conflict:%', cur; end if;

  nm := pk_branch_name(p_branch);
  merged := stored;

  /* top level units */
  if pk_can_write_screen(p_branch, 'children') and p_doc ? 'children' then
    merged := jsonb_set(merged, '{children}', p_doc->'children');
  end if;
  if pk_can_write_screen(p_branch, 'attendance') and p_doc ? 'events' then
    merged := jsonb_set(merged, '{events}', p_doc->'events');
  end if;
  if pk_can_write_screen(p_branch, 'security') and p_doc ? 'permissions' then
    merged := jsonb_set(merged, '{permissions}', p_doc->'permissions');
  end if;
  if pk_can_write_screen(p_branch, 'settings') and p_doc ? 'catalogs' then
    merged := jsonb_set(merged, '{catalogs}', p_doc->'catalogs');
  end if;
  /* counters only move forward, so two devices cannot hand out the same id */
  if jsonb_typeof(p_doc->'nextId') = 'object' then
    merged := jsonb_set(merged, '{nextId}', coalesce((
      select jsonb_object_agg(e.key, greatest(coalesce((stored->'nextId'->>e.key)::bigint, 0), coalesce(e.value::bigint, 0)))
        from jsonb_each_text(p_doc->'nextId') e), coalesce(stored->'nextId', '{}'::jsonb)));
  end if;
  if jsonb_typeof(p_doc #> array['modules', 'operations-v2:' || nm, 'data', 'next']) = 'number' then
    merged := jsonb_set(merged, array['modules', 'operations-v2:' || nm, 'data', 'next'],
      to_jsonb(greatest(coalesce((stored #>> array['modules', 'operations-v2:' || nm, 'data', 'next'])::bigint, 0),
                        (p_doc #>> array['modules', 'operations-v2:' || nm, 'data', 'next'])::bigint)), true);
  end if;
  /* the audit trail is never taken from the client */

  /* team module: only this branch's employees, only with staff write */
  if p_doc->'modules' ? 'team-attendance-v1' then
    brs := '[]'::jsonb;
    for br in select * from jsonb_array_elements(coalesce(stored->'modules'->'team-attendance-v1'->'branches', '[]'::jsonb)) loop
      if br->>'name' = nm and pk_can_write_screen(p_branch, 'staff') then
        select b into inb from jsonb_array_elements(coalesce(p_doc->'modules'->'team-attendance-v1'->'branches', '[]'::jsonb)) b
         where b->>'name' = nm;
        if inb is not null then br := inb; end if;
      end if;
      brs := brs || jsonb_build_array(br);
    end loop;
    merged := jsonb_set(merged, '{modules,team-attendance-v1,branches}', brs);
  end if;

  /* operations units: one screen each */
  if p_doc->'modules' ? ('operations-v2:' || nm) then
    for u in select * from (values
        ('cash', 'accounts'), ('subscriptions', 'subscriptions'), ('bookings', 'appointments'),
        ('assessments', 'assessments'), ('careNotes', 'care'), ('family', 'families'), ('rooms', 'rooms'),
        ('tasks', 'supervision'), ('trainees', 'training'), ('traineeGroup', 'training'),
        ('workshops', 'workshops'), ('handover', 'care'), ('shifts', 'staff'), ('allocations', 'attendance'),
        ('accounting', 'accounting/entries'), ('finance', 'accounts/config')
      ) t(unit, screen) loop
      if (pk_can_write_screen(p_branch, u.screen)
          or (u.unit = 'cash' and (pk_can_write_screen(p_branch, 'accounts/receipt') or pk_can_write_screen(p_branch, 'accounts/payment'))))
         and (p_doc #> array['modules', 'operations-v2:' || nm, 'data', u.unit]) is not null then
        merged := jsonb_set(merged, array['modules', 'operations-v2:' || nm, 'data', u.unit],
                            p_doc #> array['modules', 'operations-v2:' || nm, 'data', u.unit], true);
      end if;
    end loop;
  end if;

  /* voucher numbering lives in the treasury settings: a voucher writer moves the counters forward and nothing else there */
  if (pk_can_write_screen(p_branch, 'accounts/receipt') or pk_can_write_screen(p_branch, 'accounts/payment'))
     and not pk_can_write_screen(p_branch, 'accounts/config')
     and jsonb_typeof(p_doc #> array['modules', 'operations-v2:' || nm, 'data', 'finance', 'seq']) = 'object' then
    merged := jsonb_set(merged, array['modules', 'operations-v2:' || nm, 'data', 'finance', 'seq'], coalesce((
      select jsonb_object_agg(e.key, greatest(coalesce((stored #>> array['modules', 'operations-v2:' || nm, 'data', 'finance', 'seq', e.key])::bigint, 0), coalesce(e.value::bigint, 0)))
        from jsonb_each_text(p_doc #> array['modules', 'operations-v2:' || nm, 'data', 'finance', 'seq']) e),
      '{}'::jsonb), true);
  end if;

  /* modules that belong to a single screen */
  if pk_can_write_screen(p_branch, 'attendance') and p_doc->'modules' ? 'child-custody-v1' then
    merged := jsonb_set(merged, '{modules,child-custody-v1}', p_doc->'modules'->'child-custody-v1');
  end if;
  if pk_can_write_screen(p_branch, 'periods') and p_doc->'modules' ? 'accounting-periods-v1' then
    merged := jsonb_set(merged, '{modules,accounting-periods-v1}', p_doc->'modules'->'accounting-periods-v1');
  end if;

  if merged = stored then return cur; end if;
  nv := cur + 1;
  update pk_branch_docs set doc = merged, version = nv, updated_at = now(), updated_by = auth.uid() where branch_id = p_branch;
  insert into pk_audit(user_id, branch_id, screen, action, detail) values (auth.uid(), p_branch, 'workspace', 'edit', jsonb_build_object('version', nv));
  return nv;
end $$;

revoke all on function pk_save_branch(text, jsonb, integer) from public, anon;
grant execute on function pk_save_branch(text, jsonb, integer) to authenticated;
