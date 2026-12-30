-- Stage 5 integrity fixes: return status alignment, withdrawal ledger reversals,
-- and prevent sellers from bypassing product moderation by changing status.
alter table public.wallet_ledger drop constraint if exists wallet_ledger_entry_type_check;
alter table public.wallet_ledger add constraint wallet_ledger_entry_type_check
 check(entry_type in ('sale','commission','refund','withdrawal','withdrawal_reversal','adjustment'));

create or replace function public.wowkat_admin_review_return(p_return_id uuid,p_decision text)
returns void language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null or coalesce(auth.jwt()->'app_metadata'->>'role','')<>'admin' then
  raise exception 'Admin permission required';
 end if;
 if p_decision not in ('approved','rejected') then raise exception 'Invalid decision'; end if;
 update public.returns set status=p_decision,updated_at=now()
 where id=p_return_id and status='requested';
 if not found then raise exception 'Requested return not found'; end if;
end; $$;
revoke all on function public.wowkat_admin_review_return(uuid,text) from public,anon;
grant execute on function public.wowkat_admin_review_return(uuid,text) to authenticated;

create or replace function public.wowkat_prevent_seller_product_status_bypass()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if coalesce(auth.jwt()->'app_metadata'->>'role','') <> 'admin'
    and new.status is distinct from old.status
    and not (old.status='active' and new.status='archived') then
  raise exception 'Only an administrator can change product moderation status';
 end if;
 return new;
end; $$;
revoke all on function public.wowkat_prevent_seller_product_status_bypass() from public,anon,authenticated;
drop trigger if exists wowkat_product_status_guard on public.products;
create trigger wowkat_product_status_guard
 before update of status on public.products
 for each row execute function public.wowkat_prevent_seller_product_status_bypass();
