-- v29: every new voucher and journal entry is stamped on the server (time, user, IP, device); the client cannot set or change the stamp
-- v28: a voucher written by anyone must have lines with a whole, positive amount (checked on rows that are new or changed)
-- v27: a save can never drop a child, an event, a voucher or an accounting entry (owner restore excepted)
CREATE OR REPLACE FUNCTION public.pk_stamp_rows(p_new jsonb, p_old jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $f$
declare
  hdr jsonb; ip text; ua text; st jsonb; r jsonb; o jsonb; res jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(p_new) is distinct from 'array' then return p_new; end if;
  begin hdr := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb); exception when others then hdr := '{}'::jsonb; end;
  ip := nullif(btrim(split_part(coalesce(hdr->>'x-forwarded-for', hdr->>'cf-connecting-ip', hdr->>'x-real-ip', ''), ',', 1)), '');
  ua := left(coalesce(hdr->>'user-agent', ''), 300);
  st := jsonb_build_object('at', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'by', auth.uid(), 'ip', ip, 'device', ua);
  for r in select * from jsonb_array_elements(p_new) loop
    o := null;
    if jsonb_typeof(p_old) = 'array' and r->>'id' is not null then
      select x into o from jsonb_array_elements(p_old) x where x->>'id' = r->>'id' limit 1;
    end if;
    if jsonb_typeof(r) <> 'object' then res := res || jsonb_build_array(r);
    elsif o is not null and o ? 'stamp' then res := res || jsonb_build_array(jsonb_set(r, '{stamp}', o->'stamp'));
    elsif o is not null then res := res || jsonb_build_array(r - 'stamp');
    else res := res || jsonb_build_array(jsonb_set(r, '{stamp}', st));
    end if;
  end loop;
  return res;
end $f$;

CREATE OR REPLACE FUNCTION public.pk_save_branch(p_branch text, p_doc jsonb, p_expected integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

  /* nothing is deleted for good: a save may add and change rows, but never drop a child, an event, a voucher or an entry.
     Cancelling is a status with a reason. The owner can still restore a backup. */
  if not pk_is_owner() then
    if jsonb_typeof(p_doc->'children') = 'array' and jsonb_typeof(stored->'children') = 'array' and exists (
         select 1 from jsonb_array_elements(stored->'children') s
          where s->>'id' is not null and not exists (select 1 from jsonb_array_elements(p_doc->'children') n where n->>'id' = s->>'id')) then
      raise exception 'no_delete:children';
    end if;
    if jsonb_typeof(p_doc->'events') = 'array' and jsonb_typeof(stored->'events') = 'array'
       and jsonb_array_length(p_doc->'events') < jsonb_array_length(stored->'events') then
      raise exception 'no_delete:events';
    end if;
    if p_doc->'modules' ? ('operations-v2:' || nm) then
      if jsonb_typeof(p_doc #> array['modules','operations-v2:'||nm,'data','cash']) = 'array'
         and jsonb_typeof(stored #> array['modules','operations-v2:'||nm,'data','cash']) = 'array' and exists (
           select 1 from jsonb_array_elements(stored #> array['modules','operations-v2:'||nm,'data','cash']) s
            where s->>'id' is not null and not exists (select 1 from jsonb_array_elements(p_doc #> array['modules','operations-v2:'||nm,'data','cash']) n where n->>'id' = s->>'id')) then
        raise exception 'no_delete:cash';
      end if;
      if jsonb_typeof(p_doc #> array['modules','operations-v2:'||nm,'data','accounting','entries']) = 'array'
         and jsonb_typeof(stored #> array['modules','operations-v2:'||nm,'data','accounting','entries']) = 'array' and exists (
           select 1 from jsonb_array_elements(stored #> array['modules','operations-v2:'||nm,'data','accounting','entries']) s
            where s->>'id' is not null and not exists (select 1 from jsonb_array_elements(p_doc #> array['modules','operations-v2:'||nm,'data','accounting','entries']) n where n->>'id' = s->>'id')) then
        raise exception 'no_delete:entries';
      end if;
    end if;
  end if;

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

  /* a new or changed voucher needs at least one line and every line a whole positive amount (empty, zero and negative are refused) */
  if jsonb_typeof(p_doc #> array['modules', 'operations-v2:' || nm, 'data', 'cash']) = 'array' then
    if exists (
      select 1 from jsonb_array_elements(p_doc #> array['modules', 'operations-v2:' || nm, 'data', 'cash']) v
       where coalesce(v->>'status', '') <> 'void'
         and not exists (select 1 from jsonb_array_elements(coalesce(stored #> array['modules', 'operations-v2:' || nm, 'data', 'cash'], '[]'::jsonb)) o where o = v)
         and (jsonb_typeof(v->'lines') is distinct from 'array' or jsonb_array_length(v->'lines') = 0 or exists (
               select 1 from jsonb_array_elements(v->'lines') l
                where jsonb_typeof(l->'cents') is distinct from 'number' or (l->>'cents') !~ '^[0-9]+$' or (l->>'cents')::numeric <= 0))
    ) then
      raise exception 'invalid_amount';
    end if;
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

  /* stamp new vouchers and journal entries (time, user, IP, device); rows already stored keep their stamp */
  if jsonb_typeof(merged #> array['modules', 'operations-v2:' || nm, 'data', 'cash']) = 'array' then
    merged := jsonb_set(merged, array['modules', 'operations-v2:' || nm, 'data', 'cash'],
      pk_stamp_rows(merged #> array['modules', 'operations-v2:' || nm, 'data', 'cash'], stored #> array['modules', 'operations-v2:' || nm, 'data', 'cash']), true);
  end if;
  if jsonb_typeof(merged #> array['modules', 'operations-v2:' || nm, 'data', 'accounting', 'entries']) = 'array' then
    merged := jsonb_set(merged, array['modules', 'operations-v2:' || nm, 'data', 'accounting', 'entries'],
      pk_stamp_rows(merged #> array['modules', 'operations-v2:' || nm, 'data', 'accounting', 'entries'], stored #> array['modules', 'operations-v2:' || nm, 'data', 'accounting', 'entries']), true);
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
end $function$;
