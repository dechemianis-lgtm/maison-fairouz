-- MAISON FAIROUZ — catalogue administrable et stock
-- À exécuter une seule fois dans Supabase > SQL Editor.
create table if not exists public.products (
  id text primary key,
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  category text not null default 'Classique'
    check (category in ('Classique', 'Gourmande', 'Premium')),
  price integer not null check (price >= 0),
  weight integer not null check (weight > 0),
  image text not null default '/images/produits/fraise.jpg',
  featured boolean not null default false,
  stock integer check (stock is null or stock >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products enable row level security;

drop policy if exists "Public can read active products" on public.products;
create policy "Public can read active products"
  on public.products for select to anon, authenticated
  using (active = true or (auth.jwt() ->> 'email') = 'dechemi.anis@gmail.com');

drop policy if exists "Admin can insert products" on public.products;
create policy "Admin can insert products"
  on public.products for insert to authenticated
  with check ((auth.jwt() ->> 'email') = 'dechemi.anis@gmail.com');

drop policy if exists "Admin can update products" on public.products;
create policy "Admin can update products"
  on public.products for update to authenticated
  using ((auth.jwt() ->> 'email') = 'dechemi.anis@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'dechemi.anis@gmail.com');

drop policy if exists "Admin can delete products" on public.products;
create policy "Admin can delete products"
  on public.products for delete to authenticated
  using ((auth.jwt() ->> 'email') = 'dechemi.anis@gmail.com');

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

insert into public.products (id, name, description, category, price, weight, image, featured, stock)
values
  ('fraise', 'Confiture de fraises', 'Douce, parfumée et très appréciée.', 'Classique', 450, 250, '/images/produits/fraise.jpg', false, null),
  ('abricot', 'Confiture d''abricots', 'Sucrée, légèrement acidulée et fondante.', 'Classique', 450, 250, '/images/produits/abricot.jpg', false, null),
  ('figue-noix', 'Figue et noix', 'Riche, gourmande et raffinée.', 'Classique', 450, 250, '/images/produits/figue.jpg', true, null),
  ('mangue-passion', 'Mangue et fruit de la passion', 'Exotique, fruitée et légèrement acidulée.', 'Gourmande', 550, 250, '/images/produits/mangue.jpg', false, null),
  ('framboise-myrtille', 'Framboise et myrtille', 'Un mélange intense et parfumé.', 'Gourmande', 550, 250, '/images/produits/framboise.jpg', false, null),
  ('orange-cannelle', 'Orange et cannelle', 'Une association chaleureuse et élégante.', 'Premium', 670, 250, '/images/produits/orange.jpg', false, null),
  ('pack-decouverte', 'Pack Découverte MAISON FAIROUZ', 'Les 6 saveurs MAISON FAIROUZ réunies dans un coffret élégant. 6 pots de 250 g.', 'Premium', 2800, 1500, '/images/produits/pack.jpg', true, null)
on conflict (id) do nothing;
