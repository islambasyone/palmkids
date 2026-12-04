-- Phase 6 (#22, slice 11): every account reads its branch through the composed read.
--
-- Why: doc_sel let any account with a write action read the stored row, so a limited writer (reception) still
-- received the payroll, the chart of accounts and the treasury settings it can only see through no screen of its
-- own. The composed read in pk_read_branch already carries exactly what the account may open, and since v22 a save
-- merges unit by unit, so a client holding the composed document can no longer wipe what it never received.
--
-- Now no client reads the table: the app asks pk_branch_versions for the version of each branch it may open, then
-- pk_read_branch for the document. The raw row stays readable to the owner only, as a break-glass path.

create or replace function pk_branch_versions() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'branch_id', d.branch_id,
           'version', d.version,
           'can_write', pk_has_write(d.branch_id)) order by d.branch_id), '[]'::jsonb)
  from pk_branch_docs d
  where pk_has_view(d.branch_id);
$$;

revoke all on function pk_branch_versions() from public, anon;
grant execute on function pk_branch_versions() to authenticated;

drop policy if exists doc_sel on pk_branch_docs;
create policy doc_sel on pk_branch_docs for select to authenticated
  using (exists (select 1 from pk_members m join pk_roles r on r.id = m.role_id
                where m.user_id = auth.uid() and r.is_owner));
