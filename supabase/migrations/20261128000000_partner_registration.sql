create table if not exists public.partner_applications (
  id uuid primary key default gen_random_uuid(),
  role text not null check (role in ('pandit', 'astrologer', 'supplier')),
  full_name text not null,
  phone text not null,
  email text not null,
  city text not null,
  experience text not null,
  specialization text not null,
  address text not null,
  document_path text,
  document_name text,
  document_size bigint,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  review_notes text,
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists partner_applications_active_phone_idx
  on public.partner_applications (phone)
  where status in ('pending', 'approved');

create unique index if not exists partner_applications_active_email_idx
  on public.partner_applications (lower(email))
  where status in ('pending', 'approved');

alter table public.partner_applications enable row level security;
revoke all on public.partner_applications from anon, authenticated;
grant select on public.partner_applications to authenticated;

drop policy if exists "Admins can view partner applications" on public.partner_applications;
create policy "Admins can view partner applications"
  on public.partner_applications for select to authenticated
  using ((select public.is_site_admin()));

create or replace function public.submit_partner_application(
  p_role text,
  p_full_name text,
  p_phone text,
  p_email text,
  p_city text,
  p_experience text,
  p_specialization text,
  p_address text,
  p_document_path text default null,
  p_document_name text default null,
  p_document_size bigint default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_role not in ('pandit', 'astrologer', 'supplier') then
    raise exception 'Invalid partner role';
  end if;
  if length(trim(coalesce(p_full_name, ''))) < 2
     or length(trim(p_full_name)) > 200 then
    raise exception 'Valid full name is required';
  end if;
  if coalesce(p_phone, '') !~ '^[6-9][0-9]{9}$' then
    raise exception 'Valid Indian mobile number is required';
  end if;
  if coalesce(p_email, '') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$'
     or length(p_email) > 320 then
    raise exception 'Valid email address is required';
  end if;
  if length(trim(coalesce(p_city, ''))) < 2
     or length(trim(p_city)) > 120 then
    raise exception 'Valid city is required';
  end if;
  if length(trim(coalesce(p_address, ''))) < 8
     or length(trim(p_address)) > 500 then
    raise exception 'Complete address is required';
  end if;
  if length(trim(coalesce(p_experience, ''))) = 0
     or length(trim(p_experience)) > 100 then
    raise exception 'Experience is required';
  end if;
  if length(trim(coalesce(p_specialization, ''))) < 2
     or length(trim(p_specialization)) > 200 then
    raise exception 'Valid specialization is required';
  end if;
  if p_document_path is not null
     and (not starts_with(p_document_path, 'pending/')
       or length(p_document_path) > 500) then
    raise exception 'Invalid document location';
  end if;
  if p_document_name is not null and length(p_document_name) > 255 then
    raise exception 'Invalid document name';
  end if;
  if p_document_size is not null
     and (p_document_size < 1 or p_document_size > 5242880) then
    raise exception 'Document must be smaller than 5 MB';
  end if;
  if (p_document_path is null) <> (p_document_size is null) then
    raise exception 'Document metadata is incomplete';
  end if;

  insert into public.partner_applications (
    role, full_name, phone, email, city, experience,
    specialization, address, document_path, document_name,
    document_size, status
  ) values (
    p_role, trim(p_full_name), p_phone, lower(trim(p_email)), trim(p_city),
    trim(p_experience), trim(p_specialization), trim(p_address),
    p_document_path, p_document_name, p_document_size, 'pending'
  )
  returning id into v_id;

  return v_id;
exception
  when unique_violation then
    raise exception 'An application with this phone or email is already pending or approved';
end;
$$;

revoke all on function public.submit_partner_application(text, text, text, text, text, text, text, text, text, text, bigint) from public;
grant execute on function public.submit_partner_application(text, text, text, text, text, text, text, text, text, text, bigint) to anon, authenticated;

create or replace function public.review_partner_application(
  p_partner_id uuid,
  p_status text,
  p_review_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_site_admin() then
    raise exception 'Administrator access required';
  end if;
  if p_status not in ('approved', 'rejected') then
    raise exception 'Invalid partner review status';
  end if;

  update public.partner_applications
  set
    status = p_status,
    review_notes = nullif(trim(coalesce(p_review_notes, '')), ''),
    reviewed_by = auth.uid(),
    reviewed_at = now()
  where id = p_partner_id
    and status = 'pending';

  if not found then
    raise exception 'Pending partner application not found';
  end if;
  return p_partner_id;
end;
$$;

revoke all on function public.review_partner_application(uuid, text, text) from public;
grant execute on function public.review_partner_application(uuid, text, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'partner-documents',
  'partner-documents',
  false,
  5242880,
  array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png'];

drop policy if exists "Applicants can upload partner documents" on storage.objects;
create policy "Applicants can upload partner documents"
  on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'partner-documents'
    and name like 'pending/%'
  );

drop policy if exists "Admins can read partner documents" on storage.objects;
create policy "Admins can read partner documents"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'partner-documents'
    and (select public.is_site_admin())
  );
