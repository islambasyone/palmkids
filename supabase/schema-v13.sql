-- Phase 6: a save that carries the same document is not a change.
--
-- Every sign-in was writing the branch document back (boot normalisation makes the client state differ
-- slightly from the stored copy), so each login bumped the version, added an audit "edit" row and made
-- other open sessions show "فيه تحديث". The stored bytes were identical, so the write bought nothing.
-- pk_save_branch now returns the current version without writing when the document is unchanged, which
-- keeps versions, audit and the other users' update prompts tied to real edits only.

create or replace function pk_save_branch(p_branch text, p_doc jsonb, p_expected integer)
returns integer language plpgsql security definer set search_path = public as $$
declare cur int; nv int; same boolean;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not pk_has_write(p_branch) then raise exception 'forbidden'; end if;
  select version, doc = p_doc into cur, same from pk_branch_docs where branch_id = p_branch for update;
  if cur is null then
    if p_expected <> 0 then raise exception 'conflict:0'; end if;
    insert into pk_branch_docs(branch_id, doc, version, updated_by) values (p_branch, p_doc, 1, auth.uid());
    insert into pk_audit(user_id, branch_id, screen, action, detail) values (auth.uid(), p_branch, 'workspace', 'save', '{"first":true}');
    return 1;
  end if;
  if cur <> p_expected then raise exception 'conflict:%', cur; end if;
  if same then return cur; end if;
  nv := cur + 1;
  update pk_branch_docs set doc = p_doc, version = nv, updated_at = now(), updated_by = auth.uid() where branch_id = p_branch;
  insert into pk_audit(user_id, branch_id, screen, action, detail) values (auth.uid(), p_branch, 'workspace', 'edit', jsonb_build_object('version', nv));
  return nv;
end $$;
