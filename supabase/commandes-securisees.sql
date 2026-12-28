-- MAISON FAIROUZ — création atomique des commandes et décrémentation du stock
-- À exécuter après catalogue.sql et commerce.sql.
-- Cette fonction verrouille les produits et le coupon pendant la création :
-- aucune double commande ne peut consommer les mêmes dernières unités.

create or replace function public.create_order_with_stock(
  order_data jsonb,
  inventory_items jsonb,
  coupon_code_input text,
  coupon_subtotal_input integer
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  item record;
  current_stock integer;
  coupon_row public.coupons%rowtype;
  new_order_id uuid;
begin
  if jsonb_typeof(inventory_items) <> 'array' or jsonb_array_length(inventory_items) = 0 then
    raise exception 'INVALID_ITEMS';
  end if;

  -- Verrouiller et vérifier chaque produit dans un ordre stable.
  for item in
    select value->>'productId' as product_id, sum((value->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(inventory_items)
    group by value->>'productId'
    order by value->>'productId'
  loop
    select stock into current_stock
    from public.products
    where id = item.product_id and active = true
    for update;

    if not found then
      raise exception 'PRODUCT_UNAVAILABLE';
    end if;

    if current_stock is not null and current_stock < item.quantity then
      raise exception 'STOCK_INSUFFICIENT: %', item.product_id;
    end if;

    if current_stock is not null then
      update public.products
      set stock = stock - item.quantity, updated_at = now()
      where id = item.product_id;
    end if;
  end loop;

  -- Verrouiller le coupon pour appliquer réellement sa limite d'utilisation.
  if nullif(trim(coupon_code_input), '') is not null then
    select * into coupon_row
    from public.coupons
    where upper(code) = upper(trim(coupon_code_input))
      and active = true
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at >= now())
      and coupon_subtotal_input >= min_subtotal
    for update;

    if not found then
      raise exception 'COUPON_INVALID';
    end if;
    if coupon_row.usage_limit is not null and coupon_row.used_count >= coupon_row.usage_limit then
      raise exception 'COUPON_LIMIT';
    end if;

    update public.coupons
    set used_count = used_count + 1
    where id = coupon_row.id;
  end if;

  new_order_id := (order_data->>'id')::uuid;
  insert into public.orders (
    id, first_name, last_name, phone, wilaya, commune, address, delivery,
    items, subtotal, shipping_cost, discount, coupon_code, customer_key, total, payment
  ) values (
    new_order_id,
    order_data->>'first_name',
    order_data->>'last_name',
    order_data->>'phone',
    order_data->>'wilaya',
    order_data->>'commune',
    order_data->>'address',
    order_data->>'delivery',
    order_data->'items',
    (order_data->>'subtotal')::integer,
    (order_data->>'shipping_cost')::integer,
    (order_data->>'discount')::integer,
    nullif(order_data->>'coupon_code', ''),
    order_data->>'customer_key',
    (order_data->>'total')::numeric,
    coalesce(order_data->>'payment', 'Paiement à la livraison')
  );

  return new_order_id;
end;
$$;

revoke all on function public.create_order_with_stock(jsonb, jsonb, text, integer) from public;
grant execute on function public.create_order_with_stock(jsonb, jsonb, text, integer) to anon, authenticated;
