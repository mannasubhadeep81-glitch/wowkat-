-- Admin review actions for orders, returns and seller withdrawals.
create or replace function public.wowkat_admin_review_return(p_return_id uuid,p_decision text)
returns void language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null or coalesce(auth.jwt()->'app_metadata'->>'role','')<>'admin' then raise exception 'Admin permission required'; end if;
 if p_decision not in ('approved','rejected') then raise exception 'Invalid decision'; end if;
 update public.returns set status=p_decision,updated_at=now() where id=p_return_id and status='pending';
 if not found then raise exception 'Pending return not found'; end if;
end; $$;
revoke all on function public.wowkat_admin_review_return(uuid,text) from public,anon;
grant execute on function public.wowkat_admin_review_return(uuid,text) to authenticated;

create or replace function public.wowkat_admin_review_withdrawal(p_withdrawal_id uuid,p_decision text)
returns void language plpgsql security definer set search_path=''
as $$
declare v public.withdrawal_requests%rowtype;
begin
 if auth.uid() is null or coalesce(auth.jwt()->'app_metadata'->>'role','')<>'admin' then raise exception 'Admin permission required'; end if;
 if p_decision not in ('paid','rejected') then raise exception 'Invalid decision'; end if;
 select * into v from public.withdrawal_requests where id=p_withdrawal_id and status='pending' for update;
 if not found then raise exception 'Pending withdrawal not found'; end if;
 update public.withdrawal_requests set status=p_decision,reviewed_by=auth.uid(),reviewed_at=now() where id=p_withdrawal_id;
 if p_decision='rejected' then
  update public.seller_wallets set available_balance=available_balance+v.amount,updated_at=now() where seller_id=v.seller_id;
  insert into public.wallet_ledger(seller_id,entry_type,amount,note) values(v.seller_id,'withdrawal_reversal',v.amount,'Withdrawal request rejected; balance restored');
 end if;
end; $$;
revoke all on function public.wowkat_admin_review_withdrawal(uuid,text) from public,anon;
grant execute on function public.wowkat_admin_review_withdrawal(uuid,text) to authenticated;
