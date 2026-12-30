-- Enforce return eligibility at the database boundary, not only in the browser.
create or replace function public.wowkat_validate_return_request()
returns trigger language plpgsql set search_path=''
as $$
begin
 if new.customer_id is distinct from (select auth.uid()) then
  raise exception 'Return customer must match the signed-in user';
 end if;
 if new.status is distinct from 'requested' then
  raise exception 'New return requests must start as requested';
 end if;
 if not exists(
  select 1
  from public.orders o
  join public.order_items oi on oi.order_id=o.id
  where o.id=new.order_id
    and o.customer_id=new.customer_id
    and oi.id=new.order_item_id
    and o.status='delivered'
 ) then
  raise exception 'Return is available only for items in your delivered orders';
 end if;
 if exists(select 1 from public.returns r where r.order_item_id=new.order_item_id and r.status in('requested','approved','received','refunded')) then
  raise exception 'A return request already exists for this order item';
 end if;
 return new;
end; $$;
revoke all on function public.wowkat_validate_return_request() from public,anon,authenticated;
