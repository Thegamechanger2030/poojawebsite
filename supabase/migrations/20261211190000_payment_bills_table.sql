-- Payment Bills ledger table & idempotent bill generator for email receipts

create table if not exists public.payment_bills (
  id uuid primary key default gen_random_uuid(),
  bill_number text not null unique,
  booking_id uuid not null references public.bookings (id) on delete cascade,
  order_code text not null,
  user_id uuid references auth.users (id) on delete set null,
  customer_name text not null,
  customer_email text not null default '',
  customer_phone text not null default '',
  items jsonb not null default '[]'::jsonb,
  total_amount numeric not null check (total_amount >= 0),
  paid_amount numeric not null check (paid_amount >= 0),
  balance_amount numeric not null default 0 check (balance_amount >= 0),
  payment_mode text not null default 'razorpay',
  payment_ref text not null default '',
  razorpay_order_id text not null default '',
  razorpay_payment_id text not null default '',
  emailed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (booking_id)
);

create index if not exists payment_bills_user_id_idx
  on public.payment_bills (user_id, created_at desc)
  where user_id is not null;

alter table public.payment_bills enable row level security;

revoke insert, update, delete on public.payment_bills from anon, authenticated;
grant select on public.payment_bills to authenticated;

drop policy if exists "Admins can view all payment bills" on public.payment_bills;
create policy "Admins can view all payment bills"
  on public.payment_bills for select to authenticated
  using ((select public.is_site_admin()));

drop policy if exists "Customers can view their own payment bills" on public.payment_bills;
create policy "Customers can view their own payment bills"
  on public.payment_bills for select to authenticated
  using (
    user_id = (select auth.uid())
    or (user_id is null and app_private.is_verified_user_email(customer_email))
  );

create or replace function public.ensure_payment_bill(
  p_booking_id uuid,
  p_paid_amount numeric default null,
  p_payment_mode text default null,
  p_payment_ref text default null
)
returns public.payment_bills
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking record;
  v_customer jsonb;
  v_total numeric;
  v_paid numeric;
  v_balance numeric;
  v_bill_num text;
  v_mode text;
  v_ref text;
  v_row public.payment_bills;
begin
  select *
  into v_booking
  from public.bookings
  where id = p_booking_id
  limit 1;

  if not found then
    raise exception 'Booking not found for bill generation';
  end if;

  v_customer := coalesce(v_booking.customer, '{}'::jsonb);
  v_total := greatest(0, coalesce(v_booking.total, 0));
  v_paid := greatest(
    0,
    coalesce(
      p_paid_amount,
      nullif(v_booking.paid_amount, 0),
      (v_customer ->> 'payableNow')::numeric,
      v_total
    )
  );
  v_balance := greatest(0, v_total - v_paid);
  v_mode := coalesce(nullif(trim(p_payment_mode), ''), nullif(trim(v_customer ->> 'paymentMode'), ''), 'upi');
  v_ref := coalesce(
    nullif(trim(p_payment_ref), ''),
    nullif(trim(v_booking.razorpay_payment_id), ''),
    nullif(trim(v_customer ->> 'upiTxnRef'), ''),
    ''
  );
  v_bill_num := 'BILL-' || to_char(coalesce(v_booking.paid_at, now()) at time zone 'Asia/Kolkata', 'YYYYMMDD') || '-' || upper(right(replace(v_booking.order_code, '-', ''), 6));

  insert into public.payment_bills (
    bill_number,
    booking_id,
    order_code,
    user_id,
    customer_name,
    customer_email,
    customer_phone,
    items,
    total_amount,
    paid_amount,
    balance_amount,
    payment_mode,
    payment_ref,
    razorpay_order_id,
    razorpay_payment_id
  ) values (
    v_bill_num,
    v_booking.id,
    v_booking.order_code,
    v_booking.user_id,
    coalesce(nullif(trim(v_customer ->> 'name'), ''), 'Devotee'),
    coalesce(trim(v_customer ->> 'email'), ''),
    coalesce(trim(v_customer ->> 'phone'), ''),
    coalesce(v_booking.items, '[]'::jsonb),
    v_total,
    v_paid,
    v_balance,
    v_mode,
    v_ref,
    coalesce(v_booking.razorpay_order_id, ''),
    coalesce(v_booking.razorpay_payment_id, '')
  )
  on conflict (booking_id) do update set
    paid_amount = excluded.paid_amount,
    balance_amount = excluded.balance_amount,
    payment_mode = excluded.payment_mode,
    payment_ref = case when excluded.payment_ref <> '' then excluded.payment_ref else public.payment_bills.payment_ref end,
    razorpay_order_id = case when excluded.razorpay_order_id <> '' then excluded.razorpay_order_id else public.payment_bills.razorpay_order_id end,
    razorpay_payment_id = case when excluded.razorpay_payment_id <> '' then excluded.razorpay_payment_id else public.payment_bills.razorpay_payment_id end,
    updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.ensure_payment_bill(uuid, numeric, text, text) from public, anon, authenticated;
grant execute on function public.ensure_payment_bill(uuid, numeric, text, text) to service_role;

notify pgrst, 'reload schema';
