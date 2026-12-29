-- WOWKAT security hardening. Requires the marketplace core tables to exist.
-- Do not apply until the existing production schema has been inspected.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role, seller_status)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), case when new.raw_user_meta_data ->> 'role' = 'seller' then 'seller' else 'customer' end, case when new.raw_user_meta_data ->> 'role' = 'seller' then 'pending' else 'not_applicable' end)
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

create or replace function public.wowkat_request_seller()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.profiles
     set role = 'seller', seller_status = 'pending', updated_at = now()
   where id = auth.uid() and role = 'customer';
  if not found then
    if exists (select 1 from public.profiles where id = auth.uid() and role = 'seller') then
      return;
    end if;
    raise exception 'Profile cannot be changed to seller';
  end if;
end;
$$;
revoke all on function public.wowkat_request_seller() from public, anon;
grant execute on function public.wowkat_request_seller() to authenticated;

drop policy if exists "profiles update own" on public.profiles;
revoke update on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

drop policy if exists "seller inserts own products" on public.products;
drop policy if exists "seller updates own products" on public.products;
drop policy if exists "seller deletes own products" on public.products;
create policy "approved seller inserts own products" on public.products
for insert to authenticated
with check (seller_id = auth.uid() and exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and p.role = 'seller' and p.seller_status = 'approved'
));
create policy "approved seller updates own products" on public.products
for update to authenticated
using (seller_id = auth.uid() and exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and p.role = 'seller' and p.seller_status = 'approved'
))
with check (seller_id = auth.uid() and exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and p.role = 'seller' and p.seller_status = 'approved'
));
create policy "approved seller deletes own products" on public.products
for delete to authenticated
using (seller_id = auth.uid() and exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and p.role = 'seller' and p.seller_status = 'approved'
));

drop policy if exists "customer creates own orders" on public.orders;
revoke insert, update, delete on public.orders from anon, authenticated;
revoke insert, update, delete on public.order_items from anon, authenticated;

-- Explicit Data API grants: table privileges are separate from RLS.
grant select on table public.products to anon, authenticated;
grant select on table public.orders, public.order_items to authenticated;
grant select on table public.profiles to authenticated;

-- Only a trusted server-assigned app_metadata admin claim can approve sellers.
create or replace function public.wowkat_admin_review_seller(
  p_seller_id uuid,
  p_decision text
)
returns void
language plpgsql
security definer
set search_path = ''
as $
begin
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> 'admin' then
    raise exception 'Admin permission required';
  end if;
  if p_decision not in ('approved','rejected') then
    raise exception 'Decision must be approved or rejected';
  end if;
  update public.profiles
     set seller_status = p_decision, updated_at = now()
   where id = p_seller_id and role = 'seller' and seller_status = 'pending';
  if not found then
    raise exception 'No pending seller application found';
  end if;
end;
$;
revoke all on function public.wowkat_admin_review_seller(uuid,text) from public, anon;
grant execute on function public.wowkat_admin_review_seller(uuid,text) to authenticated;

create or replace function public.wowkat_checkout(
  p_items jsonb,
  p_shipping_name text,
  p_shipping_phone text,
  p_shipping_address text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_order_id uuid;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
  v_total numeric(12,2) := 0;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Cart must be a list of products';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception 'Cart is empty';
  end if;
  if jsonb_array_length(p_items) > 50 then
    raise exception 'Cart contains too many different products';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) e
    group by e.value ->> 'product_id'
    having count(*) > 1
  ) then
    raise exception 'Duplicate products in cart are not allowed';
  end if;
  if length(trim(coalesce(p_shipping_name,''))) < 2
     or length(trim(coalesce(p_shipping_phone,''))) < 8
     or length(trim(coalesce(p_shipping_address,''))) < 8 then
    raise exception 'Valid shipping details are required';
  end if;
  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if not (v_item ? 'product_id' and v_item ? 'quantity') then
      raise exception 'Invalid cart item';
    end if;
    if coalesce(v_item ->> 'product_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}
    if v_qty < 1 or v_qty > 99 then raise exception 'Invalid quantity'; end if;
    select * into v_product from public.products
      where id = (v_item ->> 'product_id')::uuid and is_active = true
      for update;
    if not found or v_product.stock < v_qty then
      raise exception 'Product unavailable or insufficient stock';
    end if;
    v_total := v_total + v_product.price * v_qty;
  end loop;
  insert into public.orders(customer_id,total,shipping_name,shipping_phone,shipping_address)
  values (v_uid,v_total,trim(p_shipping_name),trim(p_shipping_phone),trim(p_shipping_address))
  returning id into v_order_id;
  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item ->> 'quantity')::integer;
    select * into v_product from public.products
      where id = (v_item ->> 'product_id')::uuid and is_active = true
      for update;
    update public.products set stock = stock - v_qty, updated_at = now()
      where id = v_product.id;
    insert into public.order_items(order_id,product_id,seller_id,product_name,unit_price,quantity)
    values (v_order_id,v_product.id,v_product.seller_id,v_product.name,v_product.price,v_qty);
  end loop;
  return v_order_id;
end;
$$;
revoke all on function public.wowkat_checkout(jsonb,text,text,text) from public, anon;
grant execute on function public.wowkat_checkout(jsonb,text,text,text) to authenticated;
 then
      raise exception 'Invalid product id';
    end if;
    v_qty := (v_item ->> 'quantity')::integer;
    if v_qty < 1 or v_qty > 99 then raise exception 'Invalid quantity'; end if;
    select * into v_product from public.products
      where id = (v_item ->> 'product_id')::uuid and is_active = true
      for update;
    if not found or v_product.stock < v_qty then
      raise exception 'Product unavailable or insufficient stock';
    end if;
    v_total := v_total + v_product.price * v_qty;
  end loop;
  insert into public.orders(customer_id,total,shipping_name,shipping_phone,shipping_address)
  values (v_uid,v_total,trim(p_shipping_name),trim(p_shipping_phone),trim(p_shipping_address))
  returning id into v_order_id;
  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item ->> 'quantity')::integer;
    select * into v_product from public.products
      where id = (v_item ->> 'product_id')::uuid and is_active = true
      for update;
    update public.products set stock = stock - v_qty, updated_at = now()
      where id = v_product.id;
    insert into public.order_items(order_id,product_id,seller_id,product_name,unit_price,quantity)
    values (v_order_id,v_product.id,v_product.seller_id,v_product.name,v_product.price,v_qty);
  end loop;
  return v_order_id;
end;
$$;
revoke all on function public.wowkat_checkout(jsonb,text,text,text) from public, anon;
grant execute on function public.wowkat_checkout(jsonb,text,text,text) to authenticated;
