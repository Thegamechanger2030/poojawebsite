-- Add secure completion review tokens on bookings & library_slug ratings support

alter table public.bookings
  add column if not exists review_token text default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  add column if not exists review_email_sent_at timestamptz;

update public.bookings
set review_token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
where review_token is null or length(trim(review_token)) < 16;

alter table public.reviews
  add column if not exists library_slug text;

create index if not exists reviews_library_slug_approved_idx
  on public.reviews (library_slug, is_approved, created_at desc)
  where library_slug is not null;

create or replace function public.get_booking_for_review(
  p_order_code text,
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking record;
  v_already_reviewed boolean := false;
  v_first_item_name text;
begin
  if nullif(trim(coalesce(p_order_code, '')), '') is null
     or length(trim(coalesce(p_token, ''))) < 16 then
    return jsonb_build_object('valid', false, 'message', 'Invalid or expired rating link.');
  end if;

  select id, order_code, status, customer, items, review_token
  into v_booking
  from public.bookings
  where order_code = trim(p_order_code)
    and review_token = trim(p_token)
  limit 1;

  if not found then
    return jsonb_build_object('valid', false, 'message', 'This rating link is invalid or could not be found.');
  end if;

  if v_booking.status not in ('confirmed', 'completed') then
    return jsonb_build_object('valid', false, 'message', 'Rating opens once your booking or service is confirmed or completed.');
  end if;

  select exists (
    select 1 from public.reviews r where r.booking_id = v_booking.id
  ) into v_already_reviewed;

  select coalesce(
    (select string_agg(coalesce(item ->> 'name', ''), ', ')
     from jsonb_array_elements(coalesce(v_booking.items, '[]'::jsonb)) item),
    ''
  ) into v_first_item_name;

  return jsonb_build_object(
    'valid', true,
    'booking_id', v_booking.id,
    'order_code', v_booking.order_code,
    'reviewer_name', coalesce(v_booking.customer ->> 'name', ''),
    'city', coalesce(v_booking.customer ->> 'city', coalesce(v_booking.customer ->> 'pob', '')),
    'puja_name', left(trim(v_first_item_name), 160),
    'already_reviewed', v_already_reviewed
  );
end;
$$;

revoke all on function public.get_booking_for_review(text, text) from public;
grant execute on function public.get_booking_for_review(text, text) to anon, authenticated;

create or replace function public.submit_review_v2(
  p_reviewer_name text,
  p_city text,
  p_puja_name text,
  p_rating integer,
  p_comment text,
  p_booking_id uuid default null,
  p_review_token text default null,
  p_library_slug text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_review_id uuid;
  v_is_verified boolean := false;
  v_recent_count integer;
  v_clean_slug text := nullif(trim(coalesce(p_library_slug, '')), '');
  v_clean_token text := nullif(trim(coalesce(p_review_token, '')), '');
  v_library_title text;
begin
  if length(trim(coalesce(p_reviewer_name, ''))) not between 2 and 120 then
    raise exception 'Please enter your name (2-120 characters).';
  end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Rating must be between 1 and 5 stars.';
  end if;
  if length(trim(coalesce(p_comment, ''))) not between 10 and 1500 then
    raise exception 'Please write a review between 10 and 1500 characters.';
  end if;

  if v_clean_slug is not null then
    if p_booking_id is not null then
      raise exception 'Library reviews cannot be tied to a booking.';
    end if;
    if v_clean_slug <> '__library_section__' then
      select title into v_library_title
      from public.library_contents
      where slug = v_clean_slug and is_published = true
      limit 1;
      if not found then
        raise exception 'Selected library item could not be found.';
      end if;
    else
      v_library_title := 'Digital Sanatan Library';
    end if;
  elsif p_booking_id is not null then
    if v_clean_token is not null then
      if not exists (
        select 1
        from public.bookings b
        where b.id = p_booking_id
          and b.review_token = v_clean_token
          and b.status in ('confirmed', 'completed')
      ) then
        raise exception 'This rating link is invalid or the service is not yet completed.';
      end if;
    else
      if auth.uid() is null then
        raise exception 'Please sign in or use your email rating link to submit a verified review.';
      end if;

      if not exists (
        select 1
        from public.bookings b
        where b.id = p_booking_id
          and b.status in ('confirmed', 'completed')
          and (
            b.user_id = auth.uid()
            or (b.user_id is null and app_private.is_verified_user_email(b.customer ->> 'email'))
          )
      ) then
        raise exception 'Only your confirmed or completed bookings can be reviewed.';
      end if;
    end if;

    v_is_verified := true;
  end if;

  select count(*)
  into v_recent_count
  from public.reviews
  where created_at > now() - interval '60 minutes'
    and (
      (auth.uid() is not null and user_id = auth.uid())
      or (
        lower(trim(reviewer_name)) = lower(trim(p_reviewer_name))
        and lower(trim(city)) = lower(trim(coalesce(p_city, '')))
      )
    );

  if v_recent_count >= 5 then
    raise exception 'Too many reviews submitted recently. Please try again later.';
  end if;

  insert into public.reviews (
    user_id, booking_id, reviewer_name, city, puja_name, rating, comment, is_verified, is_approved, library_slug
  ) values (
    auth.uid(),
    p_booking_id,
    trim(p_reviewer_name),
    left(trim(coalesce(p_city, '')), 120),
    coalesce(nullif(left(trim(coalesce(p_puja_name, '')), 160), ''), v_library_title, ''),
    p_rating,
    trim(p_comment),
    v_is_verified,
    false,
    v_clean_slug
  )
  returning id into v_review_id;

  return v_review_id;
exception
  when unique_violation then
    raise exception 'A review has already been submitted for this booking.';
end;
$$;

revoke all on function public.submit_review_v2(text, text, text, integer, text, uuid, text, text) from public;
grant execute on function public.submit_review_v2(text, text, text, integer, text, uuid, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
