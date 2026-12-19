-- Upgrade 1: online barcode lookup.
-- Only needed if you already ran schema.sql BEFORE this update.
-- Supabase > SQL Editor > New query > paste > Run. Safe to run twice.

alter table public.items add column if not exists brand       text;
alter table public.items add column if not exists image_url   text;
alter table public.items add column if not exists retail_low  numeric(12,2);
alter table public.items add column if not exists retail_high numeric(12,2);

-- Shared cache of online results, so each UPC is looked up online once, ever.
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
alter table public.products enable row level security;
drop policy if exists team_all on public.products;
create policy team_all on public.products for all to authenticated using (true) with check (true);
grant select, insert, update, delete on public.products to authenticated;

-- Refresh the stock view so it carries the new columns.
drop view if exists public.v_stock;
create view public.v_stock with (security_invoker = true) as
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
grant select on public.v_stock to authenticated;
