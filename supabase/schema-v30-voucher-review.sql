-- Review receipt/payment vouchers and retain their history in the branch audit.
-- Apply after schema-v29.sql.
begin;

create or replace function public.pk_guard_voucher_review()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  cash_path text[] := array['modules', 'operations-v2:' || pk_branch_name(new.branch_id), 'data', 'cash'];
  old_rows jsonb := coalesce(old.doc #> cash_path, '[]'::jsonb);
  new_rows jsonb := coalesce(new.doc #> cash_path, '[]'::jsonb);
  prior jsonb;
  incoming jsonb;
  reviewed_before boolean;
  reviewed_after boolean;
  screen_id text;
  event_code text;
begin
  if old_rows = new_rows then return new; end if;
  for incoming, prior in
    select n.value, o.value
    from jsonb_array_elements(new_rows) n
    left join jsonb_array_elements(old_rows) o on o.value->>'id' = n.value->>'id'
    where n.value is distinct from o.value
  loop
    reviewed_before := coalesce(prior->'reviewed' = 'true'::jsonb, false);
    reviewed_after := coalesce(incoming->'reviewed' = 'true'::jsonb, false);
    if not (reviewed_before or reviewed_after) then continue; end if;
    if reviewed_before = reviewed_after then
      raise exception 'reviewed_voucher_locked';
    end if;
    if prior is null or prior->>'flow' is null or prior->>'flow' not in ('receipt', 'payment')
       or prior->>'status' is distinct from 'active' or prior->'legacy' = 'true'::jsonb
       or (incoming - 'reviewed' - 'revision') is distinct from (prior - 'reviewed' - 'revision')
       or (incoming->>'revision')::integer is distinct from (prior->>'revision')::integer + 1 then
      raise exception 'invalid_voucher_review';
    end if;
    screen_id := 'accounts/' || (prior->>'flow');
    event_code := case when reviewed_after then 'review' else 'unreview' end;
    if auth.uid() is null or not pk_can_action(new.branch_id, screen_id, 'view')
        or not pk_can_action(new.branch_id, screen_id, event_code) then
      raise exception 'forbidden_voucher_review';
    end if;
    if exists (
      select 1 from jsonb_array_elements(coalesce(old.doc #> '{modules,accounting-periods-v1,items}', '[]'::jsonb)) p
      where p->'closed' = 'true'::jsonb and (prior->>'date') between (p->>'from') and (p->>'to')
    ) then
      raise exception 'closed_voucher_period';
    end if;
    insert into pk_audit(user_id, branch_id, screen, action, detail)
    values (auth.uid(), new.branch_id, screen_id, event_code,
      jsonb_build_object('voucherId', prior->>'id', 'number', prior->>'no'));
  end loop;

  if exists (
    select 1 from jsonb_array_elements(old_rows) o
    where o->'reviewed' = 'true'::jsonb
      and not exists (select 1 from jsonb_array_elements(new_rows) n where n->>'id' = o->>'id')
  ) then
    raise exception 'reviewed_voucher_locked';
  end if;
  return new;
end $$;

revoke all on function public.pk_guard_voucher_review() from public, anon, authenticated;
drop trigger if exists pk_guard_voucher_review on public.pk_branch_docs;
create trigger pk_guard_voucher_review before update of doc on public.pk_branch_docs
  for each row execute function public.pk_guard_voucher_review();

create or replace function public.pk_review_cash_voucher(
  p_branch text, p_id text, p_revision integer, p_review boolean
) returns integer language plpgsql security definer set search_path = public as $$
declare
  saved jsonb;
  cash_path text[] := array['modules', 'operations-v2:' || pk_branch_name(p_branch), 'data', 'cash'];
  voucher jsonb;
  cash_index integer;
  next_version integer;
  screen_id text;
begin
  if auth.uid() is null or p_review is null or p_revision is null or not pk_has_view(p_branch) then
    raise exception 'forbidden_voucher_review';
  end if;
  select doc into saved from pk_branch_docs where branch_id = p_branch for update;
  select value, (ordinality - 1)::integer into voucher, cash_index
    from jsonb_array_elements(coalesce(saved #> cash_path, '[]'::jsonb)) with ordinality
    where value->>'id' = p_id
    limit 1;
  if voucher is null or voucher->>'flow' is null or voucher->>'flow' not in ('receipt', 'payment') then
    raise exception 'forbidden_voucher_review';
  end if;
  screen_id := 'accounts/' || (voucher->>'flow');
  if not pk_can_action(p_branch, screen_id, 'view')
     or not pk_can_action(p_branch, screen_id, case when p_review then 'review' else 'unreview' end) then
    raise exception 'forbidden_voucher_review';
  end if;
  if (voucher->>'revision')::integer is distinct from p_revision
     or coalesce(voucher->'reviewed' = 'true'::jsonb, false) = p_review then
    raise exception 'stale_voucher';
  end if;
  update pk_branch_docs set doc = jsonb_set(saved, cash_path || cash_index::text,
      voucher || jsonb_build_object('reviewed', p_review, 'revision', p_revision + 1)),
    version = version + 1, updated_by = auth.uid(), updated_at = now()
    where branch_id = p_branch returning version into next_version;
  return next_version;
end $$;

create or replace function public.pk_voucher_review_history(p_branch text, p_screen text, p_id text)
returns table(event_at timestamptz, employee text, event_code text)
language sql stable security definer set search_path = public as $$
  select a.at, coalesce(u.display_name, 'موظف'), a.action
  from pk_audit a left join pk_profiles u on u.user_id = a.user_id
  where auth.uid() is not null and p_screen in ('accounts/receipt', 'accounts/payment')
    and pk_can_action(p_branch, p_screen, 'view') and pk_can_action(p_branch, p_screen, 'history')
    and pk_can_action(p_branch, 'audit', 'view')
    and a.branch_id = p_branch and a.screen = p_screen and a.detail->>'voucherId' = p_id
    and a.action in ('review', 'unreview')
  order by a.at desc, a.id desc limit 100;
$$;

revoke all on function public.pk_review_cash_voucher(text, text, integer, boolean),
  public.pk_voucher_review_history(text, text, text) from public, anon;
grant execute on function public.pk_review_cash_voucher(text, text, integer, boolean),
  public.pk_voucher_review_history(text, text, text) to authenticated;
commit;
