-- Phase 6 (#27, phase A): one stored PDF per document version, served to preview/download/share.
-- Generation still happens in the browser for now (Arabic shaping needs a real text engine), but the
-- produced bytes are stored once, recorded, and reused: preview, download and share all read the same
-- file, and every read re-checks the branch, the screen and the action.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pk-documents', 'pk-documents', false, 8388608, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- The stored file is exactly the printable output, so the gate is "may print a document of this branch",
-- checked across the screens that produce documents. Printing already implies generating the file.
create or replace function pk_can_print_doc(p_branch text) returns boolean
language sql stable security definer set search_path to 'public' as $function$
  select pk_can_action(p_branch, 'reports', 'print')
      or pk_can_action(p_branch, 'accounts/receipt', 'print')
      or pk_can_action(p_branch, 'accounts/payment', 'print')
      or pk_can_action(p_branch, 'staff/payroll', 'print')
      or pk_can_action(p_branch, 'attendance', 'print');
$function$;

grant execute on function pk_can_print_doc(text) to authenticated;

create table if not exists pk_documents (
  branch_id  text not null references pk_branches(id) on delete cascade,
  doc_type   text not null,
  doc_id     text not null,
  sha        text not null,
  path       text not null,
  bytes      integer,
  created_by uuid,
  created_at timestamptz not null default now(),
  primary key (branch_id, doc_type, doc_id, sha)
);

alter table pk_documents enable row level security;

drop policy if exists pk_documents_sel on pk_documents;
create policy pk_documents_sel on pk_documents for select to authenticated
  using (pk_can_print_doc(branch_id));

drop policy if exists pk_documents_ins on pk_documents;
create policy pk_documents_ins on pk_documents for insert to authenticated
  with check (pk_can_print_doc(branch_id));

drop policy if exists pk_documents_del on pk_documents;
create policy pk_documents_del on pk_documents for delete to authenticated
  using (pk_can_action(branch_id, 'reports', 'delete'));

drop policy if exists pk_doc_read on storage.objects;
create policy pk_doc_read on storage.objects for select to authenticated
  using (bucket_id = 'pk-documents' and pk_can_print_doc(split_part(name, '/', 1)));

drop policy if exists pk_doc_insert on storage.objects;
create policy pk_doc_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'pk-documents' and pk_can_print_doc(split_part(name, '/', 1)));

drop policy if exists pk_doc_delete on storage.objects;
create policy pk_doc_delete on storage.objects for delete to authenticated
  using (bucket_id = 'pk-documents' and pk_can_action(split_part(name, '/', 1), 'reports', 'delete'));
