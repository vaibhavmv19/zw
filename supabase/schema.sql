-- ZAWDX restaurant ordering — reference schema.
-- The running demo uses a local JSON store (data/zawdx.json) behind lib/*.
-- Apply this file in a Supabase project when you are ready to move off the demo store.

create extension if not exists "pgcrypto";

create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  tagline text not null default '',
  cuisine text[] not null default '{}',
  area text not null,
  city text not null,
  address text not null,
  phone text not null,
  rating numeric(2,1) not null default 0,
  rating_count integer not null default 0,
  cost_for_two integer not null default 0,
  hero_image text,
  opens_at time not null default '11:00',
  closes_at time not null default '23:00',
  created_at timestamptz not null default now()
);

-- Links a Supabase auth user to a restaurant with a role.
create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'kitchen')),
  created_at timestamptz not null default now(),
  unique (restaurant_id, user_id)
);

create table public.dining_tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  code text not null,
  zone text not null default '',
  seats integer not null default 2,
  active boolean not null default true,
  unique (restaurant_id, code)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  sort_order integer not null default 0
);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete restrict,
  name text not null,
  description text not null default '',
  price integer not null check (price >= 0),
  image text,
  veg text not null check (veg in ('veg', 'nonveg')) default 'veg',
  bestseller boolean not null default false,
  available boolean not null default true,
  serves text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_id uuid not null references public.dining_tables(id) on delete restrict,
  code text not null,
  guest_name text not null default '',
  guest_phone text not null default '',
  notes text not null default '',
  status text not null default 'received'
    check (status in ('received', 'accepted', 'preparing', 'ready', 'served', 'cancelled')),
  subtotal integer not null,
  tax integer not null,
  total integer not null,
  payment_method text not null check (payment_method in ('upi', 'cash')),
  payment_status text not null default 'pending'
    check (payment_status in ('paid', 'pending', 'refunded')),
  status_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index orders_restaurant_status_idx on public.orders (restaurant_id, status, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  name text not null,
  price integer not null,
  qty integer not null check (qty > 0),
  notes text not null default ''
);

create table public.payment_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  method text not null check (method in ('upi', 'cash')),
  provider text not null,
  status text not null check (status in ('pending', 'succeeded', 'failed')),
  reference text,
  simulated boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Row level security
-- Guests are anonymous: they may read one restaurant's menu and tables, create
-- an order for a valid table and read that order back. Staff come through
-- memberships and can do everything inside their restaurant.
-- ---------------------------------------------------------------------------

alter table public.restaurants enable row level security;
alter table public.memberships enable row level security;
alter table public.dining_tables enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payment_attempts enable row level security;

create or replace function public.is_member(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.memberships
    where restaurant_id = target and user_id = auth.uid()
  );
$$;

create policy "public menu read" on public.restaurants for select using (true);
create policy "public tables read" on public.dining_tables for select using (true);
create policy "public categories read" on public.categories for select using (true);
create policy "public items read" on public.menu_items for select using (true);

create policy "staff read memberships" on public.memberships
  for select using (user_id = auth.uid() or public.is_member(restaurant_id));

create policy "staff manage restaurant" on public.restaurants
  for update using (public.is_member(id));

create policy "staff manage tables" on public.dining_tables
  for all using (public.is_member(restaurant_id)) with check (public.is_member(restaurant_id));

create policy "staff manage categories" on public.categories
  for all using (public.is_member(restaurant_id)) with check (public.is_member(restaurant_id));

create policy "staff manage items" on public.menu_items
  for all using (public.is_member(restaurant_id)) with check (public.is_member(restaurant_id));

-- Guest order creation and tracking go through the server, which writes with
-- the service-role key after validating the table tag. Staff read/update live
-- orders directly:
create policy "staff read orders" on public.orders
  for select using (public.is_member(restaurant_id));
create policy "staff update orders" on public.orders
  for update using (public.is_member(restaurant_id));

create policy "staff read order items" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and public.is_member(o.restaurant_id)
    )
  );

create policy "staff read payments" on public.payment_attempts
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and public.is_member(o.restaurant_id)
    )
  );

-- ---------------------------------------------------------------------------
-- Realtime: enable on the tables the kitchen board and tracker subscribe to.
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.order_items;
