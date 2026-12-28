-- MAISON FAIROUZ — promotions, codes promo, livraison et détails de commande
-- À exécuter après supabase/catalogue.sql dans Supabase > SQL Editor.
create table if not exists public.shipping_rates (
  id uuid primary key default gen_random_uuid(),
  wilaya text not null unique,
  home_fee integer not null default 0 check (home_fee >= 0),
  office_fee integer not null default 0 check (office_fee >= 0),
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  product_id text references public.products(id) on delete cascade,
  discount_type text not null check (discount_type in ('percent','fixed')),
  discount_value integer not null check (discount_value > 0),
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_type text not null check (discount_type in ('percent','fixed')),
  discount_value integer not null check (discount_value > 0),
  min_subtotal integer not null default 0 check (min_subtotal >= 0),
  usage_limit integer check (usage_limit is null or usage_limit > 0),
  used_count integer not null default 0 check (used_count >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.orders
  add column if not exists subtotal integer not null default 0,
  add column if not exists shipping_cost integer not null default 0,
  add column if not exists discount integer not null default 0,
  add column if not exists coupon_code text,
  add column if not exists customer_key text;

alter table public.shipping_rates enable row level security;
alter table public.promotions enable row level security;
alter table public.coupons enable row level security;

drop policy if exists "Public can read active shipping rates" on public.shipping_rates;
create policy "Public can read active shipping rates" on public.shipping_rates
  for select to anon, authenticated using (active or (auth.jwt() ->> 'email') = 'dechemi.anis@gmail.com');
drop policy if exists "Admin manages shipping rates" on public.shipping_rates;
create policy "Admin manages shipping rates" on public.shipping_rates
  for all to authenticated using ((auth.jwt() ->> 'email') = 'dechemi.anis@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'dechemi.anis@gmail.com');

drop policy if exists "Public can read active promotions" on public.promotions;
create policy "Public can read active promotions" on public.promotions
  for select to anon, authenticated using (active or (auth.jwt() ->> 'email') = 'dechemi.anis@gmail.com');
drop policy if exists "Admin manages promotions" on public.promotions;
create policy "Admin manages promotions" on public.promotions
  for all to authenticated using ((auth.jwt() ->> 'email') = 'dechemi.anis@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'dechemi.anis@gmail.com');

drop policy if exists "Admin manages coupons" on public.coupons;
create policy "Admin manages coupons" on public.coupons
  for all to authenticated using ((auth.jwt() ->> 'email') = 'dechemi.anis@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'dechemi.anis@gmail.com');

grant select on public.shipping_rates, public.promotions to anon, authenticated;
grant select on public.coupons to authenticated;
grant insert, update, delete on public.shipping_rates, public.promotions, public.coupons to authenticated;
revoke update (subtotal, shipping_cost, discount, coupon_code, customer_key) on public.orders from anon, authenticated;

create index if not exists orders_customer_key_idx on public.orders(customer_key);
create index if not exists orders_created_at_idx on public.orders(created_at desc);


-- Validation privée d'un code promo : les visiteurs ne peuvent pas lister les codes.
create or replace function public.get_coupon_discount(code_input text, subtotal_input integer)
returns integer
language sql
security definer
set search_path = public
as $$
  select case
    when c.id is null then null
    when c.discount_type = 'percent' then least(subtotal_input, floor(subtotal_input * least(c.discount_value,100) / 100.0)::integer)
    else least(subtotal_input, c.discount_value)
  end
  from (select 1) seed
  left join public.coupons c on upper(c.code) = upper(trim(code_input))
    and c.active = true
    and subtotal_input >= c.min_subtotal
    and (c.starts_at is null or c.starts_at <= now())
    and (c.ends_at is null or c.ends_at >= now());
$$;

revoke all on function public.get_coupon_discount(text, integer) from public;
grant execute on function public.get_coupon_discount(text, integer) to anon, authenticated;
