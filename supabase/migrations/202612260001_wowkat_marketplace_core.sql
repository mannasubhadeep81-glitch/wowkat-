-- WOWKAT marketplace foundation. Apply after confirming the connected Supabase project is the intended production project.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'customer' check (role in ('customer','seller','admin')),
  seller_status text not null default 'not_applicable' check (seller_status in ('not_applicable','pending','approved','rejected')),
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete restrict,
  name text not null,
  description text not null default '',
  category text not null default 'General',
  price numeric(12,2) not null check (price >= 0),
  stock integer not null default 0 check (stock >= 0),
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  status text not null default 'placed' check (status in ('placed','confirmed','packed','shipped','delivered','cancelled')),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','failed','refunded')),
  total numeric(12,2) not null check (total >= 0),
  shipping_name text not null,
  shipping_phone text not null,
  shipping_address text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  seller_id uuid not null references public.profiles(id) on delete restrict,
  product_name text not null,
  unit_price numeric(12,2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0)
);

create index if not exists products_seller_id_idx on public.products(seller_id);
create index if not exists products_active_idx on public.products(is_active);
create index if not exists orders_customer_id_idx on public.orders(customer_id);
create index if not exists order_items_seller_id_idx on public.order_items(seller_id);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, role, seller_status)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when new.raw_user_meta_data ->> 'role' = 'seller' then 'seller' else 'customer' end,
    case when new.raw_user_meta_data ->> 'role' = 'seller' then 'pending' else 'not_applicable' end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_wowkat on auth.users;
create trigger on_auth_user_created_wowkat after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "profiles read own" on public.profiles;
create policy "profiles read own" on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid() and role = (select p.role from public.profiles p where p.id = auth.uid()));
drop policy if exists "products public read active" on public.products;
create policy "products public read active" on public.products for select to anon, authenticated using (is_active = true or seller_id = auth.uid());
drop policy if exists "seller inserts own products" on public.products;
create policy "seller inserts own products" on public.products for insert to authenticated with check (seller_id = auth.uid() and exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'seller' and p.seller_status = 'approved'));
drop policy if exists "seller updates own products" on public.products;
create policy "seller updates own products" on public.products for update to authenticated using (seller_id = auth.uid()) with check (seller_id = auth.uid());
drop policy if exists "seller deletes own products" on public.products;
create policy "seller deletes own products" on public.products for delete to authenticated using (seller_id = auth.uid());
drop policy if exists "customer reads own orders" on public.orders;
create policy "customer reads own orders" on public.orders for select to authenticated using (customer_id = auth.uid());
drop policy if exists "customer creates own orders" on public.orders;
create policy "customer creates own orders" on public.orders for insert to authenticated with check (customer_id = auth.uid());
drop policy if exists "seller reads order items" on public.order_items;
create policy "seller reads order items" on public.order_items for select to authenticated using (seller_id = auth.uid() or exists(select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()));
