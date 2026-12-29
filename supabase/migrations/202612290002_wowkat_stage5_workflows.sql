-- WOWKAT Stage 5 server-side workflows. Payment capture remains disabled.
create or replace function public.wowkat_request_seller(p_business_name text,p_contact_phone text,p_address text,p_tax_id text default null)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_id uuid;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if length(trim(coalesce(p_business_name,'')))<2 or length(trim(coalesce(p_contact_phone,'')))<8 or length(trim(coalesce(p_address,'')))<8 then raise exception 'Complete business details are required'; end if;
 insert into public.seller_applications(user_id,business_name,contact_phone,address,tax_id) values(v_uid,trim(p_business_name),trim(p_contact_phone),trim(p_address),nullif(trim(coalesce(p_tax_id,'')),''))
 on conflict(user_id) do update set business_name=excluded.business_name,contact_phone=excluded.contact_phone,address=excluded.address,tax_id=excluded.tax_id,status='pending',reviewed_by=null,reviewed_at=null,review_note=null where seller_applications.status='rejected'
 returning id into v_id;
 if v_id is null then raise exception 'An application is already pending or approved'; end if;
 return v_id;
end; $$;
revoke all on function public.wowkat_request_seller(text,text,text,text) from public,anon;
grant execute on function public.wowkat_request_seller(text,text,text,text) to authenticated;

create or replace function public.wowkat_admin_review_seller(p_application_id uuid,p_decision text,p_note text default null)
returns void language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null or coalesce(auth.jwt()->'app_metadata'->>'role','')<>'admin' then raise exception 'Admin permission required'; end if;
 if p_decision not in ('approved','rejected') then raise exception 'Invalid decision'; end if;
 update public.seller_applications set status=p_decision,reviewed_by=auth.uid(),reviewed_at=now(),review_note=nullif(trim(coalesce(p_note,'')),'') where id=p_application_id and status='pending';
 if not found then raise exception 'Pending application not found'; end if;
end; $$;
revoke all on function public.wowkat_admin_review_seller(uuid,text,text) from public,anon;
grant execute on function public.wowkat_admin_review_seller(uuid,text,text) to authenticated;

create or replace function public.wowkat_checkout(p_items jsonb,p_shipping_name text,p_shipping_phone text,p_shipping_address text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_order uuid; v_item jsonb; v_product public.products%rowtype; v_qty integer; v_subtotal numeric(12,2):=0;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)=0 or jsonb_array_length(p_items)>50 then raise exception 'Cart is empty or invalid'; end if;
 if exists(select 1 from jsonb_array_elements(p_items) e group by e.value->>'product_id' having count(*)>1) then raise exception 'Duplicate products are not allowed'; end if;
 if length(trim(coalesce(p_shipping_name,'')))<2 or length(trim(coalesce(p_shipping_phone,'')))<8 or length(trim(coalesce(p_shipping_address,'')))<8 then raise exception 'Valid delivery details are required'; end if;
 for v_item in select value from jsonb_array_elements(p_items) loop
  if coalesce(v_item->>'product_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then raise exception 'Invalid product id'; end if;
  if coalesce(v_item->>'quantity','') !~ '^[0-9]+$' then raise exception 'Invalid quantity'; end if;
  v_qty:=(v_item->>'quantity')::integer;
  if v_qty<1 or v_qty>99 then raise exception 'Invalid quantity'; end if;
  select * into v_product from public.products where id=(v_item->>'product_id')::uuid and status='active' for update;
  if not found or v_product.stock<v_qty then raise exception 'Product unavailable or insufficient stock'; end if;
  v_subtotal:=v_subtotal+v_product.price*v_qty;
 end loop;
 insert into public.orders(customer_id,subtotal,total,shipping_name,shipping_phone,shipping_address) values(v_uid,v_subtotal,v_subtotal,trim(p_shipping_name),trim(p_shipping_phone),trim(p_shipping_address)) returning id into v_order;
 for v_item in select value from jsonb_array_elements(p_items) loop
  v_qty:=(v_item->>'quantity')::integer;
  select * into v_product from public.products where id=(v_item->>'product_id')::uuid and status='active' for update;
  update public.products set stock=stock-v_qty,updated_at=now() where id=v_product.id;
  insert into public.order_items(order_id,product_id,seller_id,product_name,unit_price,quantity) values(v_order,v_product.id,v_product.seller_id,v_product.name,v_product.price,v_qty);
 end loop;
 return v_order;
end; $$;
revoke all on function public.wowkat_checkout(jsonb,text,text,text) from public,anon;
grant execute on function public.wowkat_checkout(jsonb,text,text,text) to authenticated;
