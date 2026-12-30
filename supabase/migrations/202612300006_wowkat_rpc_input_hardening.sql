-- Harden nullable decision/status/method inputs for privileged workflow RPCs.
-- NULL comparisons in PL/pgSQL can evaluate to NULL rather than TRUE.
create or replace function public.wowkat_admin_review_product(p_product_id uuid, p_decision text)
returns void language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null or coalesce(auth.jwt()->'app_metadata'->>'role','') <> 'admin' then raise exception 'Admin permission required'; end if;
 if p_product_id is null or p_decision is null or p_decision not in ('active','rejected') then raise exception 'Invalid product review input'; end if;
 update public.products set status=p_decision,updated_at=now() where id=p_product_id and status='pending';
 if not found then raise exception 'Pending product not found'; end if;
end; $$;

create or replace function public.wowkat_admin_review_return(p_return_id uuid, p_decision text)
returns void language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null or coalesce(auth.jwt()->'app_metadata'->>'role','') <> 'admin' then raise exception 'Admin permission required'; end if;
 if p_return_id is null or p_decision is null or p_decision not in ('approved','rejected') then raise exception 'Invalid return review input'; end if;
 update public.returns set status=p_decision,updated_at=now() where id=p_return_id and status='requested';
 if not found then raise exception 'Requested return not found'; end if;
end; $$;

create or replace function public.wowkat_admin_review_seller(p_application_id uuid, p_decision text, p_note text default null)
returns void language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null or coalesce(auth.jwt()->'app_metadata'->>'role','') <> 'admin' then raise exception 'Admin permission required'; end if;
 if p_application_id is null or p_decision is null or p_decision not in ('approved','rejected') then raise exception 'Invalid seller review input'; end if;
 update public.seller_applications
 set status=p_decision,reviewed_by=auth.uid(),reviewed_at=now(),review_note=nullif(trim(coalesce(p_note,'')),'')
 where id=p_application_id and status='pending';
 if not found then raise exception 'Pending application not found'; end if;
end; $$;

create or replace function public.wowkat_admin_review_withdrawal(p_withdrawal_id uuid, p_decision text)
returns void language plpgsql security definer set search_path=''
as $$
declare v public.withdrawal_requests%rowtype;
begin
 if auth.uid() is null or coalesce(auth.jwt()->'app_metadata'->>'role','') <> 'admin' then raise exception 'Admin permission required'; end if;
 if p_withdrawal_id is null or p_decision is null or p_decision not in ('paid','rejected') then raise exception 'Invalid withdrawal review input'; end if;
 select * into v from public.withdrawal_requests where id=p_withdrawal_id and status='pending' for update;
 if not found then raise exception 'Pending withdrawal not found'; end if;
 update public.withdrawal_requests set status=p_decision,reviewed_by=auth.uid(),reviewed_at=now() where id=p_withdrawal_id;
 if p_decision='rejected' then
  update public.seller_wallets set available_balance=available_balance+v.amount,updated_at=now() where seller_id=v.seller_id;
  insert into public.wallet_ledger(seller_id,entry_type,amount,note) values(v.seller_id,'withdrawal_reversal',v.amount,'Withdrawal request rejected; balance restored');
 end if;
end; $$;

create or replace function public.wowkat_seller_update_order(p_order_id uuid, p_status text)
returns void language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid();
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if p_order_id is null or p_status is null or p_status not in ('confirmed','packed','shipped') then raise exception 'Invalid seller order input'; end if;
 if not exists(select 1 from public.order_items where order_id=p_order_id and seller_id=v_uid) then raise exception 'Order not found'; end if;
 if exists(select 1 from public.order_items where order_id=p_order_id and seller_id<>v_uid) then raise exception 'This order contains another seller items; split-fulfilment is required'; end if;
 if not exists(select 1 from public.orders where id=p_order_id and status in ('placed','confirmed','packed')) then raise exception 'Order cannot be updated in its current state'; end if;
 update public.orders set status=p_status,updated_at=now() where id=p_order_id;
end; $$;

create or replace function public.wowkat_request_withdrawal(p_amount numeric, p_method text, p_details jsonb)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_request uuid;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if p_amount is null or p_amount<=0 or p_amount>1000000 then raise exception 'Invalid withdrawal amount'; end if;
 if p_method is null or p_method not in ('upi','bank_transfer') then raise exception 'Unsupported payout method'; end if;
 if p_details is null or jsonb_typeof(p_details)<>'object' or length(trim(coalesce(p_details->>'details','')))<4 then raise exception 'Payout details are required'; end if;
 update public.seller_wallets set available_balance=available_balance-p_amount,updated_at=now()
 where seller_id=v_uid and available_balance>=p_amount;
 if not found then raise exception 'Insufficient available wallet balance'; end if;
 insert into public.withdrawal_requests(seller_id,amount,payout_method,payout_details,status)
 values(v_uid,p_amount,p_method,p_details,'pending') returning id into v_request;
 insert into public.wallet_ledger(seller_id,entry_type,amount,note)
 values(v_uid,'withdrawal',-p_amount,'Withdrawal request pending');
 return v_request;
end; $$;
