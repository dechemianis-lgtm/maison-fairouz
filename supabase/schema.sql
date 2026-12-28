-- MAISON FAIROUZ — commandes
-- À exécuter une seule fois dans Supabase > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  first_name text not null,
  last_name text not null,
  phone text not null,
  wilaya text not null,
  commune text not null,
  address text not null,
  delivery text not null check (delivery in ('domicile', 'bureau')),
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  total numeric(12, 2) not null check (total >= 0),
  payment text not null default 'Paiement à la livraison',
  status text not null default 'Nouvelle'
    check (status in ('Nouvelle', 'Confirmée', 'En préparation', 'Expédiée', 'Livrée', 'Annulée'))
);

alter table public.orders enable row level security;

-- Le site peut uniquement créer une commande. Les visiteurs ne peuvent
-- ni lire les commandes des autres clients, ni les modifier, ni les supprimer.
drop policy if exists "Public can submit orders" on public.orders;
create policy "Public can submit orders"
  on public.orders
  for insert
  to anon, authenticated
  with check (
    length(trim(first_name)) > 0
    and length(trim(last_name)) > 0
    and length(trim(phone)) >= 6
    and length(trim(wilaya)) > 0
    and length(trim(commune)) > 0
    and length(trim(address)) > 0
  );

grant insert on public.orders to anon, authenticated;
revoke all on public.orders from anon, authenticated;
grant insert on public.orders to anon, authenticated;
