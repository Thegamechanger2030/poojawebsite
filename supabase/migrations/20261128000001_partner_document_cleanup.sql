create schema if not exists partner_private;
revoke all on schema partner_private from public;
grant usage on schema partner_private to anon, authenticated;

create or replace function partner_private.can_delete_unattached_partner_document(
  p_document_path text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_document_path like 'pending/%'
    and not exists (
      select 1
      from public.partner_applications
      where document_path = p_document_path
    );
$$;

revoke all on function partner_private.can_delete_unattached_partner_document(text) from public;
grant execute on function partner_private.can_delete_unattached_partner_document(text) to anon, authenticated;

drop policy if exists "Applicants can remove unattached partner documents" on storage.objects;
create policy "Applicants can remove unattached partner documents"
  on storage.objects for delete to anon, authenticated
  using (
    bucket_id = 'partner-documents'
    and partner_private.can_delete_unattached_partner_document(name)
  );
