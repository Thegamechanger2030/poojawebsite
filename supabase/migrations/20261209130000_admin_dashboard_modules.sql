create table if not exists public.pooja_services (
  id text primary key,
  name text not null,
  category text not null,
  starting_price numeric(12, 2) not null default 0 check (starting_price >= 0),
  duration text not null default '',
  benefits text not null default '',
  samagri_included boolean not null default false,
  pre_pooja_instructions text not null default '',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  payload jsonb not null default '{}'::jsonb
    check (jsonb_typeof(payload) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
declare
  v_id_type text;
  v_id_is_identity boolean;
begin
  select udt_name, is_identity = 'YES'
  into v_id_type, v_id_is_identity
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'pooja_services'
    and column_name = 'id';

  if v_id_type <> 'text' then
    if v_id_is_identity then
      execute 'alter table public.pooja_services alter column id drop identity';
    else
      execute 'alter table public.pooja_services alter column id drop default';
    end if;
    execute 'alter table public.pooja_services alter column id type text using id::text';
  end if;
end;
$$;

alter table public.pooja_services
  add column if not exists name text,
  add column if not exists category text,
  add column if not exists starting_price numeric(12, 2),
  add column if not exists duration text,
  add column if not exists benefits text,
  add column if not exists samagri_included boolean,
  add column if not exists pre_pooja_instructions text,
  add column if not exists is_active boolean,
  add column if not exists sort_order integer,
  add column if not exists payload jsonb,
  add column if not exists updated_at timestamptz;

update public.pooja_services as service
set
  name = coalesce(
    nullif(service.name, ''),
    nullif(to_jsonb(service) ->> 'title', ''),
    nullif(to_jsonb(service) ->> 'service_name', ''),
    service.id
  ),
  category = coalesce(
    nullif(service.category, ''),
    nullif(to_jsonb(service) -> 'payload' ->> 'category', ''),
    'Other'
  ),
  starting_price = case
    when coalesce(
      service.starting_price::text,
      to_jsonb(service) ->> 'price',
      to_jsonb(service) -> 'payload' ->> 'startingPrice',
      ''
    ) ~ '^[0-9]+([.][0-9]+)?$'
      then coalesce(
        service.starting_price::text,
        to_jsonb(service) ->> 'price',
        to_jsonb(service) -> 'payload' ->> 'startingPrice'
      )::numeric
    else 0
  end,
  duration = coalesce(
    nullif(service.duration, ''),
    nullif(to_jsonb(service) -> 'payload' ->> 'duration', ''),
    ''
  ),
  benefits = coalesce(
    nullif(service.benefits, ''),
    nullif(to_jsonb(service) -> 'payload' -> 'details' ->> 'introduction', ''),
    nullif(to_jsonb(service) -> 'payload' ->> 'benefits', ''),
    ''
  ),
  samagri_included = lower(coalesce(
    to_jsonb(service) ->> 'samagri_included',
    to_jsonb(service) ->> 'samagriIncluded',
    to_jsonb(service) -> 'payload' ->> 'samagriIncluded',
    'false'
  )) in ('true', '1', 'yes'),
  pre_pooja_instructions = coalesce(
    nullif(service.pre_pooja_instructions, ''),
    nullif(to_jsonb(service) -> 'payload' ->> 'prePoojaInstructions', ''),
    ''
  ),
  is_active = lower(coalesce(
    to_jsonb(service) ->> 'is_active',
    to_jsonb(service) ->> 'active',
    to_jsonb(service) -> 'payload' ->> 'isActive',
    'true'
  )) not in ('false', '0', 'no'),
  sort_order = case
    when coalesce(to_jsonb(service) ->> 'sort_order', '') ~ '^-?[0-9]+$'
      then (to_jsonb(service) ->> 'sort_order')::integer
    else 0
  end,
  payload = case
    when jsonb_typeof(to_jsonb(service) -> 'payload') = 'object'
      then to_jsonb(service) -> 'payload'
    else '{}'::jsonb
  end,
  created_at = coalesce(service.created_at, now()),
  updated_at = coalesce(service.updated_at, now());

alter table public.pooja_services
  alter column name set not null,
  alter column category set default 'Other',
  alter column category set not null,
  alter column starting_price set default 0,
  alter column starting_price set not null,
  alter column duration set default '',
  alter column duration set not null,
  alter column benefits set default '',
  alter column benefits set not null,
  alter column samagri_included set default false,
  alter column samagri_included set not null,
  alter column pre_pooja_instructions set default '',
  alter column pre_pooja_instructions set not null,
  alter column is_active set default true,
  alter column is_active set not null,
  alter column sort_order set default 0,
  alter column sort_order set not null,
  alter column payload set default '{}'::jsonb,
  alter column payload set not null,
  alter column created_at set default now(),
  alter column created_at set not null,
  alter column updated_at set default now(),
  alter column updated_at set not null;

create table if not exists public.products (
  id text primary key,
  name text not null,
  category text not null,
  price numeric(12, 2) check (price is null or price >= 0),
  stock_quantity integer check (stock_quantity is null or stock_quantity >= 0),
  image_url text,
  gemstone_weight text,
  lab_certificate_url text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  payload jsonb not null default '{}'::jsonb
    check (jsonb_typeof(payload) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  setting_key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.important_instructions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 2 and 160),
  body text not null check (length(trim(body)) between 2 and 4000),
  priority text not null default 'normal'
    check (priority in ('normal', 'important', 'urgent')),
  show_on_homepage boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.pooja_services (
  id, name, category, starting_price, duration, benefits, samagri_included,
  pre_pooja_instructions, is_active, sort_order, payload
)
select
  item ->> 'id',
  coalesce(item ->> 'name', item ->> 'id'),
  coalesce(item ->> 'category', 'Other'),
  case
    when coalesce(item ->> 'startingPrice', '') ~ '^[0-9]+([.][0-9]+)?$'
      then (item ->> 'startingPrice')::numeric
    else 0
  end,
  coalesce(item ->> 'duration', ''),
  coalesce(item -> 'details' ->> 'introduction', item ->> 'benefits', ''),
  coalesce(item ->> 'samagriIncluded', 'false') = 'true',
  coalesce(item ->> 'prePoojaInstructions', ''),
  coalesce(item ->> 'isActive', 'true') <> 'false',
  (item_order - 1)::integer,
  item
from public.site_content saved
cross join lateral jsonb_array_elements(saved.value)
  with ordinality as pujas(item, item_order)
where saved.content_key = 'pujas'
  and jsonb_typeof(saved.value) = 'array'
  and nullif(item ->> 'id', '') is not null
on conflict (id) do nothing;

insert into public.products (
  id, name, category, price, stock_quantity, image_url,
  gemstone_weight, lab_certificate_url, is_active,
  sort_order, payload
)
select
  item ->> 'id',
  coalesce(item ->> 'name', item ->> 'id'),
  coalesce(item ->> 'category', 'Uncategorized'),
  case
    when coalesce(item ->> 'price', '') ~ '^[0-9]+([.][0-9]+)?$'
      then (item ->> 'price')::numeric
    else null
  end,
  case
    when coalesce(item ->> 'stockQuantity', '') ~ '^[0-9]+$'
      then (item ->> 'stockQuantity')::integer
    else null
  end,
  coalesce(nullif(item ->> 'imageUrl', ''), nullif(item ->> 'image', '')),
  coalesce(nullif(item ->> 'gemstoneWeight', ''), nullif(item ->> 'ratti', '')),
  nullif(item ->> 'labCertificateUrl', ''),
  coalesce(item ->> 'isActive', 'true') <> 'false',
  (item_order - 1)::integer,
  item
from public.site_content saved
cross join lateral jsonb_array_elements(saved.value)
  with ordinality as products(item, item_order)
where saved.content_key = 'products'
  and jsonb_typeof(saved.value) = 'array'
  and nullif(item ->> 'id', '') is not null
on conflict (id) do nothing;

alter table public.pooja_services enable row level security;
alter table public.products enable row level security;
alter table public.site_settings enable row level security;
alter table public.important_instructions enable row level security;

drop policy if exists "Admins manage pooja services" on public.pooja_services;
create policy "Admins manage pooja services"
  on public.pooja_services for all to authenticated
  using ((select public.is_site_admin()))
  with check ((select public.is_site_admin()));

drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products"
  on public.products for all to authenticated
  using ((select public.is_site_admin()))
  with check ((select public.is_site_admin()));

drop policy if exists "Public can read site settings" on public.site_settings;
create policy "Public can read site settings"
  on public.site_settings for select to anon, authenticated
  using (setting_key in ('announcement_ticker', 'daily_panchang'));

drop policy if exists "Admins manage site settings" on public.site_settings;
create policy "Admins manage site settings"
  on public.site_settings for all to authenticated
  using ((select public.is_site_admin()))
  with check ((select public.is_site_admin()));

drop policy if exists "Public can read homepage instructions" on public.important_instructions;
create policy "Public can read homepage instructions"
  on public.important_instructions for select to anon, authenticated
  using (is_active and show_on_homepage);

drop policy if exists "Admins manage important instructions" on public.important_instructions;
create policy "Admins manage important instructions"
  on public.important_instructions for all to authenticated
  using ((select public.is_site_admin()))
  with check ((select public.is_site_admin()));

grant select, insert, update, delete on public.pooja_services to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;
grant select on public.important_instructions to anon, authenticated;
grant insert, update, delete on public.important_instructions to authenticated;

create or replace function public.sync_pooja_service_to_site_content()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_collection jsonb;
  v_id text;
begin
  v_id := case when tg_op = 'DELETE' then old.id else new.id end;

  select value into v_collection
  from public.site_content
  where content_key = 'pujas';

  if coalesce(jsonb_typeof(v_collection), '') <> 'array' then
    v_collection := '[]'::jsonb;
  end if;

  select coalesce(jsonb_agg(item order by item_order), '[]'::jsonb)
  into v_collection
  from jsonb_array_elements(v_collection) with ordinality as saved(item, item_order)
  where item ->> 'id' is distinct from v_id;

  if tg_op <> 'DELETE' then
    v_collection := v_collection || jsonb_build_array(
      new.payload || jsonb_build_object(
        'id', new.id,
        'name', new.name,
        'category', new.category,
        'startingPrice', new.starting_price,
        'duration', new.duration,
        'benefits', new.benefits,
        'samagriIncluded', new.samagri_included,
        'prePoojaInstructions', new.pre_pooja_instructions,
        'isActive', new.is_active
      )
    );
  end if;

  insert into public.site_content (content_key, value, updated_at)
  values ('pujas', v_collection, now())
  on conflict (content_key) do update
  set value = excluded.value, updated_at = excluded.updated_at;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function public.sync_pooja_service_to_site_content() from public;

drop trigger if exists sync_pooja_service_to_site_content on public.pooja_services;
create trigger sync_pooja_service_to_site_content
  after insert or update or delete on public.pooja_services
  for each row execute function public.sync_pooja_service_to_site_content();

create or replace function public.sync_product_to_site_content()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_collection jsonb;
  v_id text;
  v_in_stock boolean;
begin
  v_id := case when tg_op = 'DELETE' then old.id else new.id end;

  select value into v_collection
  from public.site_content
  where content_key = 'products';

  if coalesce(jsonb_typeof(v_collection), '') <> 'array' then
    v_collection := '[]'::jsonb;
  end if;

  select coalesce(jsonb_agg(item order by item_order), '[]'::jsonb)
  into v_collection
  from jsonb_array_elements(v_collection) with ordinality as saved(item, item_order)
  where item ->> 'id' is distinct from v_id;

  if tg_op <> 'DELETE' then
    if new.stock_quantity is null then
      v_in_stock := coalesce((new.payload ->> 'inStock')::boolean, true);
    else
      v_in_stock := new.stock_quantity > 0;
    end if;

    v_collection := v_collection || jsonb_build_array(
      new.payload || jsonb_build_object(
        'id', new.id,
        'name', new.name,
        'category', new.category,
        'price', new.price,
        'image', new.image_url,
        'imageUrl', new.image_url,
        'stockQuantity', new.stock_quantity,
        'gemstoneWeight', new.gemstone_weight,
        'ratti', new.gemstone_weight,
        'labCertificateUrl', new.lab_certificate_url,
        'inStock', v_in_stock,
        'isActive', new.is_active
      )
    );
  end if;

  insert into public.site_content (content_key, value, updated_at)
  values ('products', v_collection, now())
  on conflict (content_key) do update
  set value = excluded.value, updated_at = excluded.updated_at;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function public.sync_product_to_site_content() from public;

drop trigger if exists sync_product_to_site_content on public.products;
create trigger sync_product_to_site_content
  after insert or update or delete on public.products
  for each row execute function public.sync_product_to_site_content();

insert into public.site_settings (setting_key, value)
values
  ('announcement_ticker', to_jsonb('॥ जय गौ माता • जय गोपाल • जय महामायी ॥'::text)),
  ('daily_panchang', jsonb_build_object(
    'date', (now() at time zone 'Asia/Kolkata')::date::text,
    'tithi', '',
    'nakshatra', '',
    'rahukaal', '',
    'abhijitMuhurat', ''
  ))
on conflict (setting_key) do nothing;

with daily_shlok_rank as (
  select
    id,
    row_number() over (order by created_at desc, id) as row_number
  from public.library_contents
  where is_daily_shlok
)
update public.library_contents content
set is_daily_shlok = false
from daily_shlok_rank
where content.id = daily_shlok_rank.id
  and daily_shlok_rank.row_number > 1;

create unique index if not exists library_contents_one_daily_shlok_idx
  on public.library_contents (is_daily_shlok)
  where is_daily_shlok;

create or replace function public.admin_set_daily_shlok(p_content_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_site_admin() then
    raise exception 'Administrator access required';
  end if;
  if not exists (
    select 1
    from public.library_contents
    where id = p_content_id and category = 'shlok'
  ) then
    raise exception 'Daily Shlok must reference a library shlok';
  end if;

  perform pg_advisory_xact_lock(hashtext('library_daily_shlok'));
  update public.library_contents set is_daily_shlok = false where is_daily_shlok;
  update public.library_contents
  set is_daily_shlok = true
  where id = p_content_id and category = 'shlok';

  return p_content_id;
end;
$$;

revoke all on function public.admin_set_daily_shlok(uuid) from public;
grant execute on function public.admin_set_daily_shlok(uuid) to authenticated;

notify pgrst, 'reload schema';
