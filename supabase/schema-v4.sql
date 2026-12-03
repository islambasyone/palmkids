-- Phase 4: attachments in Supabase Storage, gated per screen/action and branch.
-- Path convention: <branch>/<entityType>/<entityId>/<fileId>.<ext>

create or replace function pk_can_action(p_branch text, p_screen text, p_action text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select bool_or(o.allow) from pk_overrides o
      where o.user_id = auth.uid()
        and (o.branch_id is null or o.branch_id = p_branch)
        and (o.screen is null or o.screen = p_screen)
        and o.allow
        and o.action in (p_action, '*')
        and (o.expires_at is null or o.expires_at > now())), false)
  or exists(select 1 from pk_members m join pk_roles r on r.id = m.role_id
      where m.user_id = auth.uid() and m.active
        and (m.branch_id is null or m.branch_id = p_branch)
        and (r.is_owner or exists(select 1 from pk_role_perms rp
              where rp.role_id = m.role_id and rp.screen = p_screen and rp.action in (p_action, '*'))));
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pk-attachments', 'pk-attachments', false, 8388608,
        array['application/pdf','image/png','image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists pk_att_read on storage.objects;
create policy pk_att_read on storage.objects for select to authenticated
  using (bucket_id = 'pk-attachments' and pk_can_action(split_part(name, '/', 1), 'attachments', 'view'));

drop policy if exists pk_att_insert on storage.objects;
create policy pk_att_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'pk-attachments' and pk_can_action(split_part(name, '/', 1), 'attachments', 'attach'));

drop policy if exists pk_att_delete on storage.objects;
create policy pk_att_delete on storage.objects for delete to authenticated
  using (bucket_id = 'pk-attachments' and pk_can_action(split_part(name, '/', 1), 'attachments', 'delete'));
