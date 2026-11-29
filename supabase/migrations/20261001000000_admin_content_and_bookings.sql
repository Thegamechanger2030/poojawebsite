create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_site_admin() from public;
grant execute on function public.is_site_admin() to authenticated;

create table if not exists public.site_content (
  content_key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id)
);

alter table public.admin_users enable row level security;
alter table public.site_content enable row level security;

create policy "Admins can view their own admin record"
  on public.admin_users for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Public can read site content"
  on public.site_content for select to anon, authenticated
  using (true);

create policy "Admins can manage site content"
  on public.site_content for all to authenticated
  using ((select public.is_site_admin()))
  with check ((select public.is_site_admin()));

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  items jsonb not null,
  total numeric(12, 2) not null check (total >= 0),
  customer jsonb not null,
  booking_date timestamptz not null default now(),
  status text not null default 'new'
    check (status in ('new', 'confirmed', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists bookings_created_at_idx on public.bookings (created_at desc);
alter table public.bookings enable row level security;

create policy "Anyone can submit a booking"
  on public.bookings for insert to anon, authenticated
  with check (
    jsonb_typeof(items) = 'array'
    and jsonb_typeof(customer) = 'object'
    and status = 'new'
    and length(trim(coalesce(customer ->> 'name', ''))) between 1 and 200
    and length(trim(coalesce(customer ->> 'phone', ''))) between 7 and 30
  );

create policy "Admins can view bookings"
  on public.bookings for select to authenticated
  using ((select public.is_site_admin()));

create policy "Admins can update bookings"
  on public.bookings for update to authenticated
  using ((select public.is_site_admin()))
  with check ((select public.is_site_admin()));

grant select on public.site_content to anon, authenticated;
grant insert, update, delete on public.site_content to authenticated;
grant insert on public.bookings to anon, authenticated;
grant select, update on public.bookings to authenticated;
grant select on public.admin_users to authenticated;

-- Harden checkout submissions at the database boundary.
drop policy if exists "Anyone can submit a booking" on public.bookings;

create policy "Anyone can submit a valid booking"
  on public.bookings for insert to anon, authenticated
  with check (
    jsonb_typeof(items) = 'array'
    and jsonb_array_length(items) > 0
    and jsonb_typeof(customer) = 'object'
    and status = 'new'
    and length(trim(coalesce(customer ->> 'name', ''))) between 2 and 200
    and coalesce(customer ->> 'phone', '') ~ '^[6-9][0-9]{9}$'
    and coalesce(customer ->> 'email', '') ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$'
    and coalesce(customer ->> 'date', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    and (customer ->> 'date')::date >= ((now() at time zone 'Asia/Kolkata')::date)
    and length(trim(coalesce(customer ->> 'timeSlot', ''))) > 0
    and length(trim(coalesce(customer ->> 'language', ''))) > 0
    and customer ->> 'paymentMode' in ('upi', 'cash')
    and (
      (
        exists (
          select 1 from jsonb_array_elements(items) item
          where item ->> 'type' = 'puja'
        )
        and customer ->> 'pujaMode' in ('in-person', 'online')
      )
      or (
        not exists (
          select 1 from jsonb_array_elements(items) item
          where item ->> 'type' = 'puja'
        )
        and customer ->> 'pujaMode' = 'in-person'
      )
    )
    and (
      (
        customer ->> 'pujaMode' = 'in-person'
        and length(trim(coalesce(customer ->> 'house', ''))) >= 3
        and length(trim(coalesce(customer ->> 'address', ''))) >= 8
        and length(trim(coalesce(customer ->> 'locality', ''))) >= 2
        and length(trim(coalesce(customer ->> 'city', ''))) >= 2
        and coalesce(customer ->> 'pincode', '') ~ '^[1-9][0-9]{5}$'
      )
      or (
        customer ->> 'pujaMode' = 'online'
        and length(trim(coalesce(customer ->> 'city', ''))) >= 2
      )
    );

create or replace function public.submit_booking(
  p_order_code text,
  p_items jsonb,
  p_total numeric,
  p_customer jsonb,
  p_booking_date timestamptz
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_calculated_total numeric;
  v_has_puja boolean;
begin
  if p_order_code is null or length(trim(p_order_code)) < 8 or length(trim(p_order_code)) > 40 then
    raise exception 'Invalid order code';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart is empty';
  end if;
  if jsonb_typeof(p_customer) <> 'object' then
    raise exception 'Invalid customer details';
  end if;
  if length(trim(coalesce(p_customer ->> 'name', ''))) not between 2 and 200 then
    raise exception 'Valid full name is required';
  end if;
  if coalesce(p_customer ->> 'phone', '') !~ '^[6-9][0-9]{9}$' then
    raise exception 'Valid Indian mobile number is required';
  end if;
  if coalesce(p_customer ->> 'email', '') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$' then
    raise exception 'Valid email address is required';
  end if;
  if coalesce(p_customer ->> 'date', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     or (p_customer ->> 'date')::date < ((now() at time zone 'Asia/Kolkata')::date) then
    raise exception 'Past or invalid booking dates are not allowed';
  end if;
  if length(trim(coalesce(p_customer ->> 'timeSlot', ''))) = 0
     or length(trim(coalesce(p_customer ->> 'language', ''))) = 0 then
    raise exception 'Time slot and language are required';
  end if;
  if p_customer ->> 'paymentMode' not in ('upi', 'cash') then
    raise exception 'Valid payment method is required';
  end if;

  select exists (
    select 1
    from jsonb_array_elements(p_items) item
    where item ->> 'type' = 'puja'
  ) into v_has_puja;

  if v_has_puja and p_customer ->> 'pujaMode' not in ('in-person', 'online') then
    raise exception 'Puja mode is required';
  end if;
  if p_customer ->> 'pujaMode' = 'in-person' or not v_has_puja then
    if length(trim(coalesce(p_customer ->> 'house', ''))) < 3
       or length(trim(coalesce(p_customer ->> 'address', ''))) < 8
       or length(trim(coalesce(p_customer ->> 'locality', ''))) < 2
       or length(trim(coalesce(p_customer ->> 'city', ''))) < 2
       or coalesce(p_customer ->> 'pincode', '') !~ '^[1-9][0-9]{5}$' then
      raise exception 'Complete home address and PIN code are required';
    end if;
  elsif p_customer ->> 'pujaMode' = 'online' then
    if length(trim(coalesce(p_customer ->> 'city', ''))) < 2 then
      raise exception 'City or country is required for online puja';
    end if;
  end if;

  select coalesce(sum(
    (item ->> 'price')::numeric
    * coalesce(nullif(item ->> 'quantity', '')::numeric, 1)
  ), 0)
  into v_calculated_total
  from jsonb_array_elements(p_items) item
  where jsonb_typeof(item) = 'object';

  if p_total is null or abs(p_total - v_calculated_total) > 0.01 then
    raise exception 'Cart total could not be verified';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_items) item
    where jsonb_typeof(item) <> 'object'
      or nullif(item ->> 'price', '') is null
      or (item ->> 'price')::numeric < 0
  ) then
    raise exception 'Invalid cart item';
  end if;

  insert into public.bookings (
    order_code, items, total, customer, booking_date, status
  ) values (
    trim(p_order_code), p_items, v_calculated_total, p_customer, p_booking_date, 'new'
  );

  return trim(p_order_code);
exception
  when unique_violation then
    raise exception 'This booking request was already submitted';
end;
$$;

revoke all on function public.submit_booking(text, jsonb, numeric, jsonb, timestamptz) from public;
grant execute on function public.submit_booking(text, jsonb, numeric, jsonb, timestamptz) to anon, authenticated;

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
     or length(trim(coalesce(p_specialization, ''))) = 0 then
    raise exception 'Experience and specialization are required';
  end if;
  if p_document_path is not null
     and not starts_with(p_document_path, 'pending/') then
    raise exception 'Invalid document location';
  end if;
  if p_document_size is not null
     and (p_document_size < 1 or p_document_size > 5242880) then
    raise exception 'Document must be smaller than 5 MB';
  end if;

  if exists (
    select 1
    from public.partner_applications
    where phone = p_phone
      and status in ('pending', 'approved')
  ) then
    raise exception 'A partner application with this mobile number is already pending or approved';
  end if;
  if exists (
    select 1
    from public.partner_applications
    where lower(email) = lower(trim(p_email))
      and status in ('pending', 'approved')
  ) then
    raise exception 'A partner application with this email is already pending or approved';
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
  where id = p_partner_id;

  if not found then
    raise exception 'Partner application not found';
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
    and public.is_site_admin()
  );
