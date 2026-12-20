-- 1) Remove legacy permissive direct INSERT policy on public.bookings so all
--    bookings must flow exclusively through the validated SECURITY DEFINER RPC
--    submit_booking() (prevents client-side spoofing of payment_status/total).
-- 2) Allow public visitors to read 'kundali_pricing' from public.site_settings
--    so Admin-edited Kundali fees stay synchronized for all devotees.

DROP POLICY IF EXISTS "Anyone can submit a booking" ON public.bookings;

DROP POLICY IF EXISTS "Public can read site settings" ON public.site_settings;
CREATE POLICY "Public can read site settings"
  ON public.site_settings
  FOR SELECT
  TO anon, authenticated
  USING (setting_key = ANY (ARRAY['announcement_ticker'::text, 'daily_panchang'::text, 'kundali_pricing'::text]));

NOTIFY pgrst, 'reload schema';
