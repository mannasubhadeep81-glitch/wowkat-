-- Consolidate SELECT policies, fix seller order visibility, and enforce return/withdrawal integrity.
-- Keep auth.jwt() as a scalar initplan for policy evaluation.
drop policy if exists "seller or customer reads order items" on public.order_items;
create policy "order items visible to participants" on public.order_items
for select to authenticated
using (
  seller_id = (select auth.uid())
  or exists (
    select 1 from public.orders o
    where o.id = order_items.order_id and o.customer_id = (select auth.uid())
  )
  or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role','') = 'admin'
);

-- Orders: customers, participating sellers and trusted admins only.
drop policy if exists "customer reads own orders" on public.orders;
drop policy if exists "admin reads all orders" on public.orders;
drop policy if exists "seller reads own orders" on public.orders;
create policy "orders visible to participants" on public.orders
for select to authenticated
using (
  customer_id = (select auth.uid())
  or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role','') = 'admin'
  or exists (
    select 1 from public.order_items oi
    where oi.order_id = orders.id and oi.seller_id = (select auth.uid())
  )
);

-- Products: active products are public; owners and admins can see all their moderation states.
drop policy if exists "admin reads all products" on public.products;
drop policy if exists "public sees active products" on public.products;
create policy "products visible to public owners and admins" on public.products
for select to anon, authenticated
using (
  status = 'active'
  or seller_id = (select auth.uid())
  or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role','') = 'admin'
);

-- Returns: customer, seller of the returned item, or admin.
drop policy if exists "admin reads all returns" on public.returns;
drop policy if exists "customer reads own returns" on public.returns;
drop policy if exists "seller reads returns for own items" on public.returns;
create policy "returns visible to participants" on public.returns
for select to authenticated
using (
  customer_id = (select auth.uid())
  or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role','') = 'admin'
  or exists (
    select 1 from public.order_items oi
    where oi.id = returns.order_item_id and oi.seller_id = (select auth.uid())
  )
);

-- Seller applications: applicant or trusted admin.
drop policy if exists "admin reads seller applications" on public.seller_applications;
drop policy if exists "seller reads own applications" on public.seller_applications;
create policy "seller applications visible to applicant and admins" on public.seller_applications
for select to authenticated
using (
  user_id = (select auth.uid())
  or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role','') = 'admin'
);

-- Withdrawal requests: seller or trusted admin.
drop policy if exists "admin reads all withdrawals" on public.withdrawal_requests;
drop policy if exists "seller reads own withdrawals" on public.withdrawal_requests;
create policy "withdrawals visible to seller and admins" on public.withdrawal_requests
for select to authenticated
using (
  seller_id = (select auth.uid())
  or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role','') = 'admin'
);

-- Direct inserts bypass the atomic wallet debit in wowkat_request_withdrawal.
revoke insert on public.withdrawal_requests from authenticated;

-- A return must reference an item in the same order, owned by the requesting customer.
create or replace function public.wowkat_validate_return_request()
returns trigger language plpgsql set search_path=''
as $$
begin
  if new.customer_id is distinct from (select auth.uid()) then
    raise exception 'Return customer must match the signed-in user';
  end if;
  if not exists (
    select 1
    from public.orders o
    join public.order_items oi on oi.order_id = o.id
    where o.id = new.order_id
      and o.customer_id = new.customer_id
      and oi.id = new.order_item_id
  ) then
    raise exception 'Return order item does not belong to this customer and order';
  end if;
  return new;
end;
$$;
revoke all on function public.wowkat_validate_return_request() from public, anon, authenticated;
drop trigger if exists wowkat_validate_return_request on public.returns;
create trigger wowkat_validate_return_request
before insert on public.returns
for each row execute function public.wowkat_validate_return_request();
