-- Admin-only read access and product moderation.
create policy "admin reads seller applications" on public.seller_applications for select to authenticated using(coalesce(auth.jwt()->'app_metadata'->>'role','')='admin');
create policy "admin reads all orders" on public.orders for select to authenticated using(coalesce(auth.jwt()->'app_metadata'->>'role','')='admin');
create policy "admin reads all products" on public.products for select to authenticated using(coalesce(auth.jwt()->'app_metadata'->>'role','')='admin');
create policy "admin reads all returns" on public.returns for select to authenticated using(coalesce(auth.jwt()->'app_metadata'->>'role','')='admin');
create policy "admin reads all withdrawals" on public.withdrawal_requests for select to authenticated using(coalesce(auth.jwt()->'app_metadata'->>'role','')='admin');
create or replace function public.wowkat_admin_review_product(p_product_id uuid,p_decision text)
returns void language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null or coalesce(auth.jwt()->'app_metadata'->>'role','')<>'admin' then raise exception 'Admin permission required'; end if;
 if p_decision not in ('active','rejected') then raise exception 'Invalid decision'; end if;
 update public.products set status=p_decision,updated_at=now() where id=p_product_id and status='pending';
 if not found then raise exception 'Pending product not found'; end if;
end; $$;
revoke all on function public.wowkat_admin_review_product(uuid,text) from public,anon;
grant execute on function public.wowkat_admin_review_product(uuid,text) to authenticated;
