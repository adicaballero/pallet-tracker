-- Pallet Tracker database
-- Paste this whole file into Supabase: SQL Editor > New query > Run.
-- Safe to run once on a fresh project.

-- ---------- tables ----------
create table if not exists public.pallets (
  id          text primary key,                 -- same as code, e.g. P01
  code        text not null unique,
  name        text,
  source      text,
  date        date not null default current_date,
  cost        numeric(12,2) not null default 0 check (cost >= 0),  -- total paid incl. delivery
  notes       text,
  created_at  timestamptz not null default now()
);

create table if not exists public.items (
  id          uuid primary key default gen_random_uuid(),
  code        text not null,                    -- UPC or generated code like P01-007
  name        text not null,
  brand       text,
  image_url   text,
  retail_low  numeric(12,2),
  retail_high numeric(12,2),
  pallet_id   text not null references public.pallets(id) on update cascade on delete restrict,
  qty         integer not null default 1 check (qty >= 1),
  list_price  numeric(12,2) not null default 0,
  location    text,
  notes       text,
  created_at  timestamptz not null default now(),
  created_by  uuid default auth.uid(),
  unique (pallet_id, code)                      -- same barcode twice in one pallet = raise qty instead
);
create index if not exists items_code_idx on public.items (code);

create table if not exists public.sales (
  id          uuid primary key default gen_random_uuid(),
  item_id     uuid not null references public.items(id) on delete restrict,
  pallet_id   text not null references public.pallets(id) on update cascade on delete restrict,
  qty         integer not null default 1 check (qty >= 1),
  price       numeric(12,2) not null default 0 check (price >= 0),  -- total for all units
  fees        numeric(12,2) not null default 0 check (fees >= 0),
  channel     text not null,
  sold_on     date not null default current_date,
  created_at  timestamptz not null default now(),
  created_by  uuid default auth.uid()
);
create index if not exists sales_item_idx on public.sales (item_id);

-- Shared cache of online barcode results, so each UPC is looked up online once, ever.
create table if not exists public.products (
  upc          text primary key,
  title        text,
  brand        text,
  image_url    text,
  retail_low   numeric(12,2),
  retail_high  numeric(12,2),
  category     text,
  source       text,
  looked_up_at timestamptz not null default now()
);

-- ---------- security: only signed-in users (you two) can read or write ----------
alter table public.products enable row level security;
drop policy if exists team_all on public.products;
create policy team_all on public.products for all to authenticated using (true) with check (true);
alter table public.pallets enable row level security;
alter table public.items   enable row level security;
alter table public.sales   enable row level security;

drop policy if exists team_all on public.pallets;
drop policy if exists team_all on public.items;
drop policy if exists team_all on public.sales;
create policy team_all on public.pallets for all to authenticated using (true) with check (true);
create policy team_all on public.items   for all to authenticated using (true) with check (true);
create policy team_all on public.sales   for all to authenticated using (true) with check (true);

-- Newer Supabase projects don't grant table access automatically.
-- Signed-in users only. Anonymous visitors get nothing.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.pallets, public.items, public.sales, public.products to authenticated;

-- ---------- live updates between phones and laptop ----------
alter publication supabase_realtime add table public.pallets, public.items, public.sales;

-- ---------- reporting views (for SQL, DuckDB, Power BI) ----------
-- Cost split evenly per unit across each pallet.
create or replace view public.v_pallet_unit_cost with (security_invoker = true) as
select p.id as pallet_id, p.code, p.name, p.date, p.cost,
       coalesce(sum(i.qty),0) as units,
       case when coalesce(sum(i.qty),0) > 0 then round(p.cost / sum(i.qty), 4) else 0 end as unit_cost
from public.pallets p
left join public.items i on i.pallet_id = p.id
group by p.id;

create or replace view public.v_sales_detail with (security_invoker = true) as
select s.sold_on, s.channel, s.qty, s.price, s.fees,
       round(s.qty * u.unit_cost, 2)                    as cost_of_units,
       round(s.price - s.fees - s.qty * u.unit_cost, 2) as profit,
       i.code, i.name, u.code as pallet_code, s.id as sale_id, s.item_id
from public.sales s
join public.items i on i.id = s.item_id
join public.v_pallet_unit_cost u on u.pallet_id = s.pallet_id;

create or replace view public.v_stock with (security_invoker = true) as
select i.code, i.name, i.brand, u.code as pallet_code, i.qty,
       coalesce(sum(s.qty),0)          as sold,
       i.qty - coalesce(sum(s.qty),0)  as on_hand,
       u.unit_cost,
       round((i.qty - coalesce(sum(s.qty),0)) * u.unit_cost, 2) as on_hand_cost,
       i.list_price, i.retail_low, i.retail_high, i.location, i.image_url, i.id as item_id
from public.items i
join public.v_pallet_unit_cost u on u.pallet_id = i.pallet_id
left join public.sales s on s.item_id = i.id
group by i.id, u.code, u.unit_cost;

create or replace view public.v_pallet_summary with (security_invoker = true) as
select u.code, u.name, u.date, u.cost, u.units, u.unit_cost,
       coalesce(sum(s.qty),0)                         as units_sold,
       coalesce(sum(s.price),0)                       as sales,
       coalesce(sum(s.fees),0)                        as fees,
       coalesce(sum(s.price - s.fees),0) - u.cost     as cash_vs_cost,
       case when u.cost > 0 then round(coalesce(sum(s.price - s.fees),0) / u.cost * 100, 1) end as pct_cost_recovered
from public.v_pallet_unit_cost u
left join public.sales s on s.pallet_id = u.pallet_id
group by u.pallet_id, u.code, u.name, u.date, u.cost, u.units, u.unit_cost;

grant select on public.v_pallet_unit_cost, public.v_sales_detail, public.v_stock, public.v_pallet_summary to authenticated;
