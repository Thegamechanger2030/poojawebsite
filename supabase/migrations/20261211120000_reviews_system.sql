-- Devotee Rating & Review System with Admin Moderation

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  booking_id uuid references public.bookings (id) on delete set null,
  reviewer_name text not null check (length(trim(reviewer_name)) between 2 and 120),
  city text not null default '',
  puja_name text not null default '',
  rating integer not null check (rating between 1 and 5),
  comment text not null check (length(trim(comment)) between 10 and 1500),
  is_verified boolean not null default false,
  is_approved boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists reviews_booking_id_unique_idx
  on public.reviews (booking_id)
  where booking_id is not null;

create index if not exists reviews_approved_created_idx
  on public.reviews (is_approved, created_at desc);

alter table public.reviews enable row level security;

revoke insert on public.reviews from anon, authenticated;
grant select on public.reviews to anon, authenticated;
grant update, delete on public.reviews to authenticated;

create policy "Public read approved reviews"
  on public.reviews for select to anon
  using (is_approved);

create policy "Authenticated read approved own or admin reviews"
  on public.reviews for select to authenticated
  using (
    is_approved
    or user_id = (select auth.uid())
    or (select public.is_site_admin())
  );

create policy "Admins update reviews"
  on public.reviews for update to authenticated
  using ((select public.is_site_admin()))
  with check ((select public.is_site_admin()));

create policy "Admins delete reviews"
  on public.reviews for delete to authenticated
  using ((select public.is_site_admin()));

create or replace function public.submit_review(
  p_reviewer_name text,
  p_city text,
  p_puja_name text,
  p_rating integer,
  p_comment text,
  p_booking_id uuid default null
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

  if p_booking_id is not null then
    if auth.uid() is null then
      raise exception 'Please sign in to submit a verified booking review.';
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

  if v_recent_count >= 3 then
    raise exception 'Too many reviews submitted recently. Please try again later.';
  end if;

  insert into public.reviews (
    user_id, booking_id, reviewer_name, city, puja_name, rating, comment, is_verified, is_approved
  ) values (
    auth.uid(),
    p_booking_id,
    trim(p_reviewer_name),
    left(trim(coalesce(p_city, '')), 120),
    left(trim(coalesce(p_puja_name, '')), 160),
    p_rating,
    trim(p_comment),
    v_is_verified,
    false
  )
  returning id into v_review_id;

  return v_review_id;
exception
  when unique_violation then
    raise exception 'A review has already been submitted for this booking.';
end;
$$;

revoke all on function public.submit_review(text, text, text, integer, text, uuid) from public;
grant execute on function public.submit_review(text, text, text, integer, text, uuid) to anon, authenticated;

-- Reviews start empty; only real post-pooja submissions approved by Admin are displayed.
notify pgrst, 'reload schema';
