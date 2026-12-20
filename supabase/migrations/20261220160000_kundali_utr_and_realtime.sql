-- Enable Supabase Realtime for bookings so Admin Dashboard receives instant
-- notifications & sound alerts, and add submit_kundali_utr RPC so devotees
-- submit their UPI UTR on the existing booking without creating duplicates.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'bookings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.bookings;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.submit_kundali_utr(
  p_order_code text,
  p_phone text,
  p_upi_txn_ref text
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
  v_utr text := trim(coalesce(p_upi_txn_ref, ''));
  v_booking record;
begin
  if length(v_code) < 6 then
    raise exception 'Please enter a valid Booking ID.';
  end if;

  if length(v_digits) = 12 and left(v_digits, 2) = '91' then
    v_phone10 := substring(v_digits from 3);
  elsif length(v_digits) = 11 and left(v_digits, 1) = '0' then
    v_phone10 := substring(v_digits from 2);
  else
    v_phone10 := v_digits;
  end if;

  if v_phone10 !~ '^[6-9][0-9]{9}$' then
    raise exception 'Please enter the valid 10-digit mobile number used during booking.';
  end if;

  if length(v_utr) < 6 or length(v_utr) > 40 then
    raise exception 'Please enter a valid 6 to 40 character UPI UTR / Transaction Reference.';
  end if;

  select *
  into v_booking
  from public.bookings
  where upper(order_code) = v_code
    and status <> 'cancelled'
    and regexp_replace(coalesce(customer ->> 'phone', ''), '\D', '', 'g') like '%' || v_phone10
  limit 1;

  if not found then
    raise exception 'Booking not found for this Order ID and mobile number.';
  end if;

  update public.bookings
  set
    customer = coalesce(customer, '{}'::jsonb) || jsonb_build_object('upiTxnRef', v_utr, 'paymentMode', 'upi'),
    payment_status = case when payment_status = 'paid' then 'paid' else 'pending_verification' end
  where id = v_booking.id;

  return public.track_my_booking(v_code, v_phone10);
end;
$function$;

REVOKE ALL ON FUNCTION public.submit_kundali_utr(text, text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.submit_kundali_utr(text, text, text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
