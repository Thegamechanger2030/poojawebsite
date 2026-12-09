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

notify pgrst, 'reload schema';
