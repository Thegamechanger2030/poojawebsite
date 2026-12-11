-- Customer Auth, Partner Portal, Booking Tracking, and Catalog Price Hardening

-- 1. Extend bookings with customer user_id, assigned partner, and payment status
alter table public.bookings
  add column if not exists user_id uuid references auth.users (id) on delete set null,
  add column if not exists assigned_partner_id uuid references public.partner_applications (id) on delete set null,
  add column if not exists payment_status text not null default 'unpaid';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'bookings_payment_status_check'
      and conrelid = 'public.bookings'::regclass
  ) then
    alter table public.bookings
      add constraint bookings_payment_status_check
      check (payment_status in ('unpaid', 'pending_verification', 'paid', 'refunded'));
  end if;
end;
$$;

create index if not exists bookings_user_id_idx
  on public.bookings (user_id, created_at desc);

create index if not exists bookings_assigned_partner_idx
  on public.bookings (assigned_partner_id, created_at desc);

create index if not exists bookings_customer_email_idx
  on public.bookings ((lower(customer ->> 'email')));

-- 2. Extend partner_applications with user_id for Partner Portal login
alter table public.partner_applications
  add column if not exists user_id uuid references auth.users (id) on delete set null;

create index if not exists partner_applications_user_id_idx
  on public.partner_applications (user_id);

-- 3. Customer profiles table for saved address, gotra, and contact preferences
create table if not exists public.customer_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  email text not null default '',
  gotra text not null default '',
  house text not null default '',
  locality text not null default '',
  address text not null default '',
  city text not null default '',
  state text not null default 'Uttar Pradesh',
  pincode text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.customer_profiles enable row level security;

drop policy if exists "Customers manage their own profile" on public.customer_profiles;
create policy "Customers manage their own profile"
  on public.customer_profiles for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update on public.customer_profiles to authenticated;

-- 4. Cloud library bookmarks for signed-in devotees
create table if not exists public.user_library_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  content_slug text not null,
  title text not null,
  category text not null,
  created_at timestamptz not null default now(),
  unique (user_id, content_slug)
);

alter table public.user_library_bookmarks enable row level security;

drop policy if exists "Users manage their own bookmarks" on public.user_library_bookmarks;
create policy "Users manage their own bookmarks"
  on public.user_library_bookmarks for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, delete on public.user_library_bookmarks to authenticated;

-- 5. Private verified-email helper (non-exposed schema) so unconfirmed signups cannot read guest rows by email
create schema if not exists app_private;
revoke all on schema app_private from public;
grant usage on schema app_private to authenticated;

create or replace function app_private.is_verified_user_email(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1
      from auth.users u
      where u.id = (select auth.uid())
        and u.email_confirmed_at is not null
        and lower(coalesce(u.email, '')) = lower(trim(coalesce(p_email, '')))
    );
$$;

revoke all on function app_private.is_verified_user_email(text) from public, anon;
grant execute on function app_private.is_verified_user_email(text) to authenticated;

-- 6. Consolidated Bookings SELECT policy for admins, customers, and approved assigned partners
drop policy if exists "Admins can view bookings" on public.bookings;
drop policy if exists "Customers can view their own bookings" on public.bookings;
drop policy if exists "Partners can view assigned bookings" on public.bookings;
create policy "Authorized users can view bookings"
  on public.bookings for select to authenticated
  using (
    (select public.is_site_admin())
    or user_id = (select auth.uid())
    or (
      user_id is null
      and app_private.is_verified_user_email(customer ->> 'email')
    )
    or (
      assigned_partner_id is not null
      and exists (
        select 1
        from public.partner_applications pa
        where pa.id = bookings.assigned_partner_id
          and pa.status = 'approved'
          and pa.user_id = (select auth.uid())
      )
    )
  );

-- 7. Consolidated Partner Applications SELECT policy & account-linking RPC
drop policy if exists "Admins can view partner applications" on public.partner_applications;
drop policy if exists "Partners can view their own application" on public.partner_applications;
create policy "Authorized users can view partner applications"
  on public.partner_applications for select to authenticated
  using (
    (select public.is_site_admin())
    or user_id = (select auth.uid())
    or (
      user_id is null
      and app_private.is_verified_user_email(email)
    )
  );

create or replace function public.link_my_partner_account()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_partner_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select id into v_partner_id
  from public.partner_applications
  where user_id = auth.uid()
  order by created_at desc
  limit 1;

  if v_partner_id is not null then
    return v_partner_id;
  end if;

  update public.partner_applications pa
  set user_id = auth.uid()
  where pa.id = (
    select candidate.id
    from public.partner_applications candidate
    where candidate.user_id is null
      and app_private.is_verified_user_email(candidate.email)
    order by
      case candidate.status when 'approved' then 0 when 'pending' then 1 else 2 end,
      candidate.created_at desc
    limit 1
  )
  returning id into v_partner_id;

  return v_partner_id;
end;
$$;

revoke all on function public.link_my_partner_account() from public, anon;
grant execute on function public.link_my_partner_account() to authenticated;

-- 8. Partners have read-only access to their own status and assigned bookings; only admins can edit.
drop function if exists public.partner_update_my_profile(text, text, text, text);
drop function if exists public.partner_update_assigned_booking_status(uuid, text);

-- 9. Safe customer cancellation RPC for 'new' bookings
create or replace function public.cancel_my_booking(p_booking_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  update public.bookings
  set status = 'cancelled'
  where id = p_booking_id
    and status = 'new'
    and (
      user_id = auth.uid()
      or (user_id is null and app_private.is_verified_user_email(customer ->> 'email'))
    )
  returning id into v_updated_id;

  if v_updated_id is null then
    raise exception 'Only pending bookings belonging to your account can be cancelled';
  end if;

  return v_updated_id;
end;
$$;

revoke all on function public.cancel_my_booking(uuid) from public, anon;
grant execute on function public.cancel_my_booking(uuid) to authenticated;

create policy "Public can read UPI setting"
  on public.site_settings for select to anon, authenticated
  using (setting_key = 'upi_payment');

-- 9b. Revoke direct table insert on bookings and unnecessary anon execute privileges
revoke insert on public.bookings from anon, authenticated;
revoke execute on function public.is_site_admin() from public, anon;
revoke execute on function public.admin_set_daily_shlok(uuid) from public, anon;
revoke execute on function public.review_partner_application(uuid, text, text) from public, anon;
revoke execute on function public.sync_pooja_service_to_site_content() from public, anon, authenticated;
revoke execute on function public.sync_product_to_site_content() from public, anon, authenticated;

-- 10. Harden submit_partner_application to capture auth.uid() when signed in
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
    document_size, status, user_id
  ) values (
    p_role, trim(p_full_name), p_phone, lower(trim(p_email)), trim(p_city),
    trim(p_experience), trim(p_specialization), trim(p_address),
    p_document_path, p_document_name, p_document_size, 'pending', auth.uid()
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

-- 11. Harden submit_booking with user_id binding, quantity bounds, and catalog price validation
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
  v_item jsonb;
  v_item_qty integer;
  v_item_price numeric;
  v_item_id text;
  v_pkg_name text;
  v_db_product record;
  v_db_puja record;
  v_puja_base_id text;
  v_package_matched boolean;
  v_recent_count integer;
begin
  if p_order_code is null or length(trim(p_order_code)) < 8 or length(trim(p_order_code)) > 40 then
    raise exception 'Invalid order code';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'Cart must contain between 1 and 50 items';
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

  -- Burst rate-limit: max 5 booking requests per phone or email in 60 minutes
  select count(*)
  into v_recent_count
  from public.bookings
  where created_at > now() - interval '60 minutes'
    and (
      customer ->> 'phone' = p_customer ->> 'phone'
      or lower(coalesce(customer ->> 'email', '')) = lower(trim(p_customer ->> 'email'))
    );
  if v_recent_count >= 5 then
    raise exception 'Too many booking requests in a short time. Please wait or contact us on WhatsApp.';
  end if;
  if coalesce(p_customer ->> 'date', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     or (p_customer ->> 'date')::date < ((now() at time zone 'Asia/Kolkata')::date) then
    raise exception 'Past or invalid booking dates are not allowed';
  end if;
  if length(trim(coalesce(p_customer ->> 'timeSlot', ''))) = 0 then
    raise exception 'Time slot is required';
  end if;
  if coalesce(p_customer ->> 'language', '') not in ('Hindi (हिंदी)', 'Sanskrit (संस्कृत)', 'English') then
    raise exception 'Please select Hindi, Sanskrit, or English as the pandit language preference';
  end if;
  if coalesce(p_customer ->> 'paymentMode', '') not in ('upi', 'cash') then
    raise exception 'Valid payment method is required';
  end if;

  select exists (
    select 1
    from jsonb_array_elements(p_items) item
    where item ->> 'type' = 'puja'
  ) into v_has_puja;

  if v_has_puja and coalesce(p_customer ->> 'pujaMode', '') not in ('in-person', 'online') then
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

  v_calculated_total := 0;
  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if jsonb_typeof(v_item) <> 'object'
       or nullif(v_item ->> 'price', '') is null
       or (v_item ->> 'price')::numeric <= 0 then
      raise exception 'Invalid cart item price';
    end if;

    v_item_price := (v_item ->> 'price')::numeric;
    v_item_qty := coalesce(nullif(v_item ->> 'quantity', '')::integer, 1);
    if v_item_qty < 1 or v_item_qty > 50 then
      raise exception 'Invalid item quantity';
    end if;

    v_item_id := coalesce(v_item ->> 'id', '');

    if v_item ->> 'type' = 'product' then
      select id, price, is_active, stock_quantity
      into v_db_product
      from public.products
      where id = v_item_id;

      if found then
        if not v_db_product.is_active then
          raise exception 'A selected product is no longer available';
        end if;
        if v_db_product.stock_quantity is not null and v_db_product.stock_quantity < v_item_qty then
          raise exception 'Insufficient stock for a selected product';
        end if;
        if v_db_product.price is null or abs(v_db_product.price - v_item_price) > 0.01 then
          raise exception 'Product price mismatch. Please refresh and try again';
        end if;
      end if;
    elsif v_item ->> 'type' = 'puja' then
      v_pkg_name := coalesce(v_item ->> 'packageName', '');
      v_puja_base_id := case
        when v_pkg_name <> '' and right(v_item_id, length(v_pkg_name) + 1) = '-' || v_pkg_name
          then left(v_item_id, length(v_item_id) - length(v_pkg_name) - 1)
        else v_item_id
      end;

      select id, starting_price, is_active, payload
      into v_db_puja
      from public.pooja_services
      where id = v_puja_base_id;

      if found then
        if not v_db_puja.is_active then
          raise exception 'A selected puja service is currently unavailable';
        end if;

        v_package_matched := false;
        if jsonb_typeof(v_db_puja.payload -> 'packages') = 'array'
           and jsonb_array_length(v_db_puja.payload -> 'packages') > 0 then
          select exists (
            select 1
            from jsonb_array_elements(v_db_puja.payload -> 'packages') pkg
            where (v_pkg_name = '' or pkg ->> 'name' = v_pkg_name)
              and nullif(pkg ->> 'price', '') is not null
              and abs((pkg ->> 'price')::numeric - v_item_price) <= 0.01
          ) into v_package_matched;
        end if;

        if not v_package_matched and abs(v_db_puja.starting_price - v_item_price) > 0.01 then
          raise exception 'Pooja package price mismatch. Please refresh and try again';
        end if;
      end if;
    else
      raise exception 'Unsupported cart item type';
    end if;

    v_calculated_total := v_calculated_total + (v_item_price * v_item_qty);
  end loop;

  if p_total is null or abs(p_total - v_calculated_total) > 0.01 then
    raise exception 'Cart total could not be verified';
  end if;

  insert into public.bookings (
    order_code, items, total, customer, booking_date, status, user_id, payment_status
  ) values (
    trim(p_order_code), p_items, v_calculated_total, p_customer, p_booking_date, 'new', auth.uid(), 'unpaid'
  );

  return trim(p_order_code);
exception
  when unique_violation then
    raise exception 'This booking request was already submitted';
end;
$$;

revoke all on function public.submit_booking(text, jsonb, numeric, jsonb, timestamptz) from public;
grant execute on function public.submit_booking(text, jsonb, numeric, jsonb, timestamptz) to anon, authenticated;

notify pgrst, 'reload schema';
