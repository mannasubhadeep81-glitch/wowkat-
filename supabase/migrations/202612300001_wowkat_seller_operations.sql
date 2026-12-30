-- Seller operations: order visibility, safe status transitions, returns and wallet requests.
drop policy if exists "seller reads own orders" on public.orders;
create policy "seller reads own orders" on public.orders for select to authenticated
using (customer_id=(select auth.uid()) or coalesce((select auth.jwt()->'app_metadata'->>'role'),'')='admin' or exists(select 1 from public.order_items oi where oi.order_id=id and oi.seller_id=(select auth.uid())));
drop policy if exists "seller reads returns for own items" on public.returns;
create policy "seller reads returns for own items" on public.returns for select to authenticated
using (customer_id=(select auth.uid()) or coalesce((select auth.jwt()->'app_metadata'->>'role'),'')='admin' or exists(select 1 from public.order_items oi where oi.id=order_item_id and oi.seller_id=(select auth.uid())));
create or replace function public.wowkat_seller_update_order(p_order_id uuid,p_status text)
returns void language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid();
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if p_status not in ('confirmed','packed','shipped') then raise exception 'Invalid seller order status'; end if;
 if not exists(select 1 from public.order_items where order_id=p_order_id and seller_id=v_uid) then raise exception 'Order not found'; end if;
 if exists(select 1 from public.order_items where order_id=p_order_id and seller_id<>v_uid) then raise exception 'This order contains another seller items; split-fulfilment is required'; end if;
 if not exists(select 1 from public.orders where id=p_order_id and status in ('placed','confirmed','packed')) then raise exception 'Order cannot be updated in its current state'; end if;
 update public.orders set status=p_status,updated_at=now() where id=p_order_id;
end; $$;
revoke all on function public.wowkat_seller_update_order(uuid,text) from public,anon;
grant execute on function public.wowkat_seller_update_order(uuid,text) to authenticated;
