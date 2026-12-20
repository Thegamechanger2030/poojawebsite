-- Require full delivery address + 6-digit PIN code in submit_booking ONLY when
-- ordering 'pandit-whatsapp-detailed' (Detailed Kundali), and expose address
-- fields in track_my_booking for customer booking tracking.

CREATE OR REPLACE FUNCTION public.submit_booking(
  p_order_code text,
  p_items jsonb,
  p_total numeric,
  p_customer jsonb,
  p_booking_date timestamp with time zone
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
declare
  v_calculated_total numeric;
  v_pooja_total numeric;
  v_has_puja boolean;
  v_is_kundali_only boolean;
  v_is_detailed_kundali boolean;
  v_advance_amount numeric;
  v_balance_on_pooja_day numeric;
  v_payable_now numeric;
  v_upi_txn_ref text;
  v_payment_status text;
  v_enriched_customer jsonb;
  v_item jsonb;
  v_item_qty integer;
  v_item_price numeric;
  v_item_id text;
  v_first_item_id text;
  v_pkg_name text;
  v_db_product record;
  v_db_puja record;
  v_puja_base_id text;
  v_package_matched boolean;
  v_recent_count integer;
  v_existing_kundali record;
  v_kundali_pricing jsonb;
  v_expected_instant numeric;
  v_expected_basic numeric;
  v_expected_detailed numeric;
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

  select exists (
    select 1
    from jsonb_array_elements(p_items) item
    where item ->> 'type' = 'puja'
  ) into v_has_puja;

  select not exists (
    select 1
    from jsonb_array_elements(p_items) item
    where coalesce(item ->> 'type', '') <> 'kundali'
  ) into v_is_kundali_only;

  select exists (
    select 1
    from jsonb_array_elements(p_items) item
    where item ->> 'type' = 'kundali'
      and item ->> 'id' = 'pandit-whatsapp-detailed'
  ) into v_is_detailed_kundali;

  if v_is_kundali_only and jsonb_array_length(p_items) = 1 then
    v_first_item_id := coalesce((p_items -> 0 ->> 'id'), '');
    select id, order_code, payment_status
    into v_existing_kundali
    from public.bookings
    where status <> 'cancelled'
      and jsonb_typeof(items) = 'array'
      and (items -> 0 ->> 'type') = 'kundali'
      and (items -> 0 ->> 'id') = v_first_item_id
      and coalesce(customer ->> 'dob', '') = coalesce(p_customer ->> 'dob', '')
      and lower(trim(coalesce(customer ->> 'tob', ''))) = lower(trim(coalesce(p_customer ->> 'tob', '')))
      and lower(trim(coalesce(customer ->> 'pob', ''))) = lower(trim(coalesce(p_customer ->> 'pob', '')))
      and (
        coalesce(customer ->> 'phone', '') = coalesce(p_customer ->> 'phone', '')
        or lower(trim(coalesce(customer ->> 'email', ''))) = lower(trim(coalesce(p_customer ->> 'email', '')))
      )
    order by created_at desc
    limit 1;

    if found then
      if v_existing_kundali.payment_status = 'paid' then
        raise exception 'इस जन्म विवरण के लिए यह कुंडली पहले ही बुक व भुगतान हो चुकी है (Booking ID: %)। कृपया Track Booking में देखें।', v_existing_kundali.order_code;
      end if;
      return v_existing_kundali.order_code;
    end if;
  end if;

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

  if coalesce(p_customer ->> 'paymentMode', '') not in ('razorpay', 'upi', 'cash') then
    raise exception 'Valid payment method is required';
  end if;

  if v_is_kundali_only then
    if coalesce(p_customer ->> 'paymentMode', '') <> 'upi' then
      raise exception 'Kundali booking requires Direct UPI / WhatsApp verification';
    end if;
    if coalesce(p_customer ->> 'dob', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
       or length(trim(coalesce(p_customer ->> 'tob', ''))) < 4
       or length(trim(coalesce(p_customer ->> 'pob', ''))) < 2 then
      raise exception 'Complete birth date, time, and place are required for Kundali';
    end if;
    if v_is_detailed_kundali then
      if length(trim(coalesce(p_customer ->> 'house', ''))) < 2
         or length(trim(coalesce(p_customer ->> 'address', ''))) < 8
         or length(trim(coalesce(p_customer ->> 'locality', ''))) < 2
         or length(trim(coalesce(p_customer ->> 'city', ''))) < 2
         or coalesce(p_customer ->> 'pincode', '') !~ '^[1-9][0-9]{5}$' then
        raise exception 'Complete delivery address and 6-digit PIN code are required for Detailed Kundali';
      end if;
    end if;
  else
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
    if v_has_puja and coalesce(p_customer ->> 'paymentMode', '') not in ('razorpay', 'upi') then
      raise exception 'Pooja bookings require ₹1,100 advance online payment at booking; remaining balance is payable on the pooja day';
    end if;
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
  end if;

  select value
  into v_kundali_pricing
  from public.site_settings
  where setting_key = 'kundali_pricing'
  limit 1;

  v_expected_instant := coalesce(nullif(v_kundali_pricing ->> 'instantPrice', '')::numeric, 101);
  v_expected_basic := coalesce(nullif(v_kundali_pricing ->> 'basicPrice', '')::numeric, 2100);
  v_expected_detailed := coalesce(nullif(v_kundali_pricing ->> 'detailedPrice', '')::numeric, 4100);

  v_calculated_total := 0;
  v_pooja_total := 0;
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

      v_pooja_total := v_pooja_total + (v_item_price * v_item_qty);
    elsif v_item ->> 'type' = 'kundali' then
      if not (
        (v_item_id = 'instant-kundali' and v_item_qty = 1 and v_expected_instant >= 1 and abs(v_item_price - v_expected_instant) <= 0.01)
        or (v_item_id = 'pandit-whatsapp-basic' and v_item_qty = 1 and v_expected_basic >= 1 and abs(v_item_price - v_expected_basic) <= 0.01)
        or (v_item_id = 'pandit-whatsapp-detailed' and v_item_qty = 1 and v_expected_detailed >= 1 and abs(v_item_price - v_expected_detailed) <= 0.01)
      ) then
        raise exception 'Invalid Kundali package fee';
      end if;
    else
      raise exception 'Unsupported cart item type';
    end if;

    v_calculated_total := v_calculated_total + (v_item_price * v_item_qty);
  end loop;

  if p_total is null or abs(p_total - v_calculated_total) > 0.01 then
    raise exception 'Cart total could not be verified';
  end if;

  if v_has_puja then
    v_advance_amount := least(v_pooja_total, 1100);
    v_balance_on_pooja_day := greatest(v_pooja_total - v_advance_amount, 0);
  else
    v_advance_amount := 0;
    v_balance_on_pooja_day := 0;
  end if;
  v_payable_now := v_calculated_total - v_balance_on_pooja_day;

  v_upi_txn_ref := nullif(trim(coalesce(p_customer ->> 'upiTxnRef', '')), '');
  if v_upi_txn_ref is not null and length(v_upi_txn_ref) > 40 then
    raise exception 'UPI transaction reference must be 40 characters or fewer';
  end if;
  v_payment_status := case
    when v_upi_txn_ref is not null and length(v_upi_txn_ref) >= 6 then 'pending_verification'
    else 'unpaid'
  end;

  v_enriched_customer := p_customer || jsonb_build_object(
    'advanceAmount', v_advance_amount,
    'balanceOnPoojaDay', v_balance_on_pooja_day,
    'payableNow', v_payable_now,
    'paymentSchedule', case
      when v_has_puja then 'advance_1100_pooja_day_balance'
      when v_is_kundali_only and coalesce((p_items -> 0 ->> 'id'), '') = 'instant-kundali' then 'instant_kundali_101_6hr'
      when v_is_kundali_only then 'pandit_whatsapp_kundali_7days'
      else 'standard'
    end,
    'upiTxnRef', coalesce(v_upi_txn_ref, '')
  );

  insert into public.bookings (
    order_code, items, total, customer, booking_date, status, user_id, payment_status
  ) values (
    trim(p_order_code), p_items, v_calculated_total, v_enriched_customer, p_booking_date, 'new', auth.uid(), v_payment_status
  );

  return trim(p_order_code);
exception
  when unique_violation then
    raise exception 'This booking request was already submitted';
end;
$function$;

CREATE OR REPLACE FUNCTION public.track_my_booking(
  p_order_code text,
  p_phone text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
declare
  v_code text := upper(trim(coalesce(p_order_code, '')));
  v_digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_phone10 text;
  v_booking record;
  v_c jsonb;
begin
  if length(v_code) < 6 then
    raise exception 'Please enter a valid Booking / Order ID (e.g., MRP-123456).';
  end if;

  if length(v_digits) = 12 and left(v_digits, 2) = '91' then
    v_phone10 := substring(v_digits from 3);
  elsif length(v_digits) = 11 and left(v_digits, 1) = '0' then
    v_phone10 := substring(v_digits from 2);
  else
    v_phone10 := v_digits;
  end if;

  if v_phone10 !~ '^[6-9][0-9]{9}$' then
    raise exception 'Please enter the 10-digit mobile number used during booking.';
  end if;

  select
    id, order_code, items, total, customer, booking_date, status,
    payment_status, razorpay_payment_id, paid_amount, paid_at, created_at
  into v_booking
  from public.bookings
  where upper(order_code) = v_code
    and regexp_replace(coalesce(customer ->> 'phone', ''), '\D', '', 'g') like '%' || v_phone10
  limit 1;

  if not found then
    return jsonb_build_object('found', false);
  end if;

  v_c := coalesce(v_booking.customer, '{}'::jsonb);

  return jsonb_build_object(
    'found', true,
    'booking', jsonb_build_object(
      'id', v_booking.id,
      'order_code', v_booking.order_code,
      'items', coalesce(v_booking.items, '[]'::jsonb),
      'total', v_booking.total,
      'booking_date', v_booking.booking_date,
      'status', v_booking.status,
      'payment_status', v_booking.payment_status,
      'razorpay_payment_id', v_booking.razorpay_payment_id,
      'paid_amount', v_booking.paid_amount,
      'paid_at', v_booking.paid_at,
      'created_at', v_booking.created_at,
      'customer', jsonb_build_object(
        'name', coalesce(v_c ->> 'name', ''),
        'phone', coalesce(v_c ->> 'phone', ''),
        'date', coalesce(v_c ->> 'date', ''),
        'timeSlot', coalesce(v_c ->> 'timeSlot', ''),
        'pujaMode', coalesce(v_c ->> 'pujaMode', ''),
        'house', coalesce(v_c ->> 'house', ''),
        'address', coalesce(v_c ->> 'address', ''),
        'locality', coalesce(v_c ->> 'locality', ''),
        'city', coalesce(v_c ->> 'city', ''),
        'state', coalesce(v_c ->> 'state', ''),
        'pincode', coalesce(v_c ->> 'pincode', ''),
        'dob', coalesce(v_c ->> 'dob', ''),
        'tob', coalesce(v_c ->> 'tob', ''),
        'pob', coalesce(v_c ->> 'pob', ''),
        'kundaliDeliveryMode', coalesce(v_c ->> 'kundaliDeliveryMode', ''),
        'paymentMode', coalesce(v_c ->> 'paymentMode', ''),
        'paymentSchedule', coalesce(v_c ->> 'paymentSchedule', ''),
        'advanceAmount', v_c -> 'advanceAmount',
        'balanceOnPoojaDay', v_c -> 'balanceOnPoojaDay',
        'payableNow', v_c -> 'payableNow',
        'upiTxnRef', coalesce(v_c ->> 'upiTxnRef', '')
      )
    )
  );
end;
$function$;

notify pgrst, 'reload schema';
