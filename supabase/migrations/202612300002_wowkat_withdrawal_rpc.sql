-- Balance-checked seller withdrawal requests.
create or replace function public.wowkat_request_withdrawal(p_amount numeric,p_method text,p_details jsonb)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_request uuid;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if p_amount is null or p_amount<=0 or p_amount>1000000 then raise exception 'Invalid withdrawal amount'; end if;
 if p_method not in ('upi','bank_transfer') then raise exception 'Unsupported payout method'; end if;
 if p_details is null or length(trim(coalesce(p_details->>'details','')))<4 then raise exception 'Payout details are required'; end if;
 update public.seller_wallets set available_balance=available_balance-p_amount,updated_at=now()
 where seller_id=v_uid and available_balance>=p_amount;
 if not found then raise exception 'Insufficient available wallet balance'; end if;
 insert into public.withdrawal_requests(seller_id,amount,payout_method,payout_details,status)
 values(v_uid,p_amount,p_method,p_details,'pending') returning id into v_request;
 insert into public.wallet_ledger(seller_id,entry_type,amount,note)
 values(v_uid,'withdrawal',-p_amount,'Withdrawal request pending');
 return v_request;
end; $$;
revoke all on function public.wowkat_request_withdrawal(numeric,text,jsonb) from public,anon;
grant execute on function public.wowkat_request_withdrawal(numeric,text,jsonb) to authenticated;
