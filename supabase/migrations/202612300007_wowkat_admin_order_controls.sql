-- Admin order controls with constrained transitions. This does not collect or refund payment.
create or replace function public.wowkat_admin_update_order(p_order_id uuid,p_status text)
returns void language plpgsql security definer set search_path=''
as $$
declare v_status text;
begin
 if auth.uid() is null or coalesce(auth.jwt()->'app_metadata'->>'role','')<>'admin' then
  raise exception 'Admin permission required';
 end if;
 if p_order_id is null or p_status is null or p_status not in ('delivered','cancelled') then
  raise exception 'Invalid admin order action';
 end if;
 select status into v_status from public.orders where id=p_order_id for update;
 if not found then raise exception 'Order not found'; end if;
 if p_status='delivered' and v_status<>'shipped' then
  raise exception 'Only shipped orders can be marked delivered';
 end if;
 if p_status='cancelled' and v_status not in ('placed','confirmed') then
  raise exception 'Only placed or confirmed orders can be cancelled';
 end if;
 update public.orders set status=p_status,updated_at=now() where id=p_order_id;
end; $$;
revoke all on function public.wowkat_admin_update_order(uuid,text) from public,anon;
grant execute on function public.wowkat_admin_update_order(uuid,text) to authenticated;
