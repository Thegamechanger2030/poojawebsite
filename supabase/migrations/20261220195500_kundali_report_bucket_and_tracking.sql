-- Create private Storage bucket 'kundali-reports' for Pandit-crafted Kundali PDF/image uploads,
-- restrict direct bucket access to Admins only, and expose safe report availability
-- flags ('hasKundaliReport', 'kundaliReportName', 'kundaliReportUploadedAt') in track_my_booking.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'kundali-reports',
  'kundali-reports',
  false,
  26214400,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Admins manage kundali reports" ON storage.objects;
CREATE POLICY "Admins manage kundali reports"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (bucket_id = 'kundali-reports' AND (SELECT public.is_site_admin()))
  WITH CHECK (bucket_id = 'kundali-reports' AND (SELECT public.is_site_admin()));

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
        'upiTxnRef', coalesce(v_c ->> 'upiTxnRef', ''),
        'hasKundaliReport', (nullif(trim(coalesce(v_c ->> 'kundaliReportPath', '')), '') is not null),
        'kundaliReportName', coalesce(v_c ->> 'kundaliReportName', ''),
        'kundaliReportUploadedAt', coalesce(v_c ->> 'kundaliReportUploadedAt', '')
      )
    )
  );
end;
$function$;

notify pgrst, 'reload schema';
