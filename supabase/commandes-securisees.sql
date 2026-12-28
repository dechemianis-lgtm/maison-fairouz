-- MAISON FAIROUZ — création atomique et validation serveur des commandes
-- À exécuter après catalogue.sql et commerce.sql.
-- Le calcul des prix, promotions, livraison et coupons est revérifié ici,
-- même si quelqu'un appelle directement la fonction RPC.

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
  line jsonb;
  product_row public.products%rowtype;
  current_stock integer;
  coupon_row public.coupons%rowtype;
  rate_row public.shipping_rates%rowtype;
  new_order_id uuid;
  calculated_subtotal integer := 0;
  calculated_promo_discount integer := 0;
  calculated_coupon_discount integer := 0;
  calculated_shipping integer := 0;
  calculated_total integer := 0;
  expected_unit_discount integer;
  expected_qty integer;
begin
  if jsonb_typeof(inventory_items) <> 'array' or jsonb_array_length(inventory_items) = 0
     or jsonb_typeof(order_data->'items') <> 'array' then
    raise exception 'INVALID_ITEMS';
  end if;

  -- Verrouiller les produits dans un ordre stable et contrôler les quantités.
  for item in
    select value->>'productId' as product_id, sum((value->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(inventory_items)
    group by value->>'productId'
    order by value->>'productId'
  loop
    select * into product_row
    from public.products
    where id = item.product_id and active = true
    for update;

    if not found then raise exception 'PRODUCT_UNAVAILABLE'; end if;
    if item.quantity < 1 or item.quantity > 250 then raise exception 'INVALID_QUANTITY'; end if;
    if product_row.stock is not null and product_row.stock < item.quantity then
      raise exception 'STOCK_INSUFFICIENT: %', item.product_id;
    end if;

    calculated_subtotal := calculated_subtotal + product_row.price * item.quantity;

    select coalesce(max(
      case when p.discount_type = 'percent'
        then floor(product_row.price * least(p.discount_value,100) / 100.0)::integer
        else least(p.discount_value, product_row.price)
      end
    ),0)
    into expected_unit_discount
    from public.promotions p
    where p.active = true
      and (p.product_id is null or p.product_id = product_row.id)
      and (p.starts_at is null or p.starts_at <= now())
      and (p.ends_at is null or p.ends_at >= now());

    calculated_promo_discount := calculated_promo_discount + expected_unit_discount * item.quantity;

    -- Les lignes envoyées doivent correspondre au prix et à la remise réels.
    select coalesce(sum((value->>'quantity')::integer),0)
      into expected_qty
      from jsonb_array_elements(order_data->'items') value
      where value->>'productId' = item.product_id;

    if expected_qty <> item.quantity then raise exception 'INVALID_ITEMS'; end if;

    for line in
      select value from jsonb_array_elements(order_data->'items') value
      where value->>'productId' = item.product_id
    loop
      if (line->>'unitPrice')::integer <> product_row.price
         or (line->>'discountPerUnit')::integer <> expected_unit_discount
         or (line->>'quantity')::integer < 1
         or (line->>'lineTotal')::integer <> (product_row.price - expected_unit_discount) * (line->>'quantity')::integer
      then raise exception 'PRICE_MISMATCH'; end if;
    end loop;

    if product_row.stock is not null then
      update public.products
      set stock = stock - item.quantity, updated_at = now()
      where id = item.product_id;
    end if;
  end loop;

  if (order_data->>'subtotal')::integer <> calculated_subtotal then raise exception 'SUBTOTAL_MISMATCH'; end if;
  if coupon_subtotal_input <> calculated_subtotal - calculated_promo_discount then raise exception 'COUPON_BASE_MISMATCH'; end if;

  -- Verrouiller et valider le coupon, puis consommer son utilisation.
  if nullif(trim(coupon_code_input), '') is not null then
    select * into coupon_row
    from public.coupons
    where upper(code) = upper(trim(coupon_code_input))
      and active = true
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at >= now())
      and coupon_subtotal_input >= min_subtotal
    for update;
    if not found then raise exception 'COUPON_INVALID'; end if;
    if coupon_row.usage_limit is not null and coupon_row.used_count >= coupon_row.usage_limit then
      raise exception 'COUPON_LIMIT';
    end if;

    if coupon_row.discount_type = 'percent' then
      calculated_coupon_discount := least(coupon_subtotal_input,
        floor(coupon_subtotal_input * least(coupon_row.discount_value,100) / 100.0)::integer);
    else
      calculated_coupon_discount := least(coupon_subtotal_input, coupon_row.discount_value);
    end if;

    update public.coupons set used_count = used_count + 1 where id = coupon_row.id;
  end if;

  calculated_shipping := 0;
  select * into rate_row
  from public.shipping_rates
  where active = true and lower(trim(wilaya)) = lower(trim(order_data->>'wilaya'))
  for share;
  if not found then raise exception 'SHIPPING_RATE_MISSING'; end if;
  calculated_shipping := case when order_data->>'delivery' = 'bureau'
    then rate_row.office_fee else rate_row.home_fee end;

  if (order_data->>'shipping_cost')::integer <> calculated_shipping then raise exception 'SHIPPING_MISMATCH'; end if;

  if (order_data->>'discount')::integer <> calculated_promo_discount + calculated_coupon_discount then
    raise exception 'DISCOUNT_MISMATCH';
  end if;
  calculated_total := calculated_subtotal - calculated_promo_discount - calculated_coupon_discount + calculated_shipping;
  if (order_data->>'total')::integer <> calculated_total then raise exception 'TOTAL_MISMATCH'; end if;

  new_order_id := (order_data->>'id')::uuid;
  insert into public.orders (
    id, first_name, last_name, phone, wilaya, commune, address, delivery,
    items, subtotal, shipping_cost, discount, coupon_code, customer_key, total, payment
  ) values (
    new_order_id, order_data->>'first_name', order_data->>'last_name',
    order_data->>'phone', order_data->>'wilaya', order_data->>'commune',
    order_data->>'address', order_data->>'delivery', order_data->'items',
    calculated_subtotal, calculated_shipping,
    calculated_promo_discount + calculated_coupon_discount,
    nullif(order_data->>'coupon_code', ''), order_data->>'customer_key',
    calculated_total, coalesce(order_data->>'payment', 'Paiement à la livraison')
  );

  return new_order_id;
end;
$$;

revoke all on function public.create_order_with_stock(jsonb, jsonb, text, integer) from public;
grant execute on function public.create_order_with_stock(jsonb, jsonb, text, integer) to anon, authenticated;
