-- Phase 6 (#22, tooling): a consistency check between the branch document and its split tables.
-- The document is the source of truth and the tables are a mirror refreshed on every save, so a silent
-- drift would mean a save path bypassed the trigger (bulk copy, restore, manual SQL). This returns one row
-- per branch and module with the two counts and a boolean, so drift is visible instead of assumed.

create or replace function pk_split_check()
returns table(branch_id text, module text, in_doc integer, in_table integer, ok boolean)
language sql stable security definer set search_path = public as $$
  with d as (
    select b.id as branch_id, b.name as nm, bd.doc
    from pk_branches b left join pk_branch_docs bd on bd.branch_id = b.id
  )
  select d.branch_id, 'children',
         coalesce(jsonb_array_length(d.doc->'children'), 0)::int,
         (select count(*)::int from pk_children c where c.branch_id = d.branch_id),
         coalesce(jsonb_array_length(d.doc->'children'), 0)::int = (select count(*)::int from pk_children c where c.branch_id = d.branch_id)
  from d
  union all
  select d.branch_id, 'events',
         coalesce(jsonb_array_length(d.doc->'events'), 0)::int,
         (select count(*)::int from pk_child_events e where e.branch_id = d.branch_id),
         coalesce(jsonb_array_length(d.doc->'events'), 0)::int = (select count(*)::int from pk_child_events e where e.branch_id = d.branch_id)
  from d
  union all
  select d.branch_id, 'employees',
         coalesce((select sum(jsonb_array_length(coalesce(br->'employees', '[]'::jsonb)))
                   from jsonb_array_elements(coalesce(d.doc->'modules'->'team-attendance-v1'->'branches', '[]'::jsonb)) br
                   where br->>'name' = d.nm), 0)::int,
         (select count(*)::int from pk_employees e where e.branch_id = d.branch_id),
         coalesce((select sum(jsonb_array_length(coalesce(br->'employees', '[]'::jsonb)))
                   from jsonb_array_elements(coalesce(d.doc->'modules'->'team-attendance-v1'->'branches', '[]'::jsonb)) br
                   where br->>'name' = d.nm), 0)::int = (select count(*)::int from pk_employees e where e.branch_id = d.branch_id)
  from d
  union all
  select d.branch_id, 'vouchers',
         coalesce(jsonb_array_length(d.doc->'modules'->('operations-v2:' || d.nm)->'data'->'cash'), 0)::int,
         (select count(*)::int from pk_vouchers v where v.branch_id = d.branch_id),
         coalesce(jsonb_array_length(d.doc->'modules'->('operations-v2:' || d.nm)->'data'->'cash'), 0)::int = (select count(*)::int from pk_vouchers v where v.branch_id = d.branch_id)
  from d;
$$;

revoke all on function pk_split_check from public, anon;
grant execute on function pk_split_check to authenticated;
