-- شغّل هذا الملف كاملاً في Supabase > SQL Editor
create table trips (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('kashta','chalet','jakhoor')),
  name text not null,
  created_at timestamptz default now()
);
create table members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  name text not null,
  phone text, -- رقم ومض (8 أرقام)
  created_at timestamptz default now()
);
create table expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  title text not null,
  amount_fils bigint not null check (amount_fils > 0), -- المبلغ بالفلس (1 د.ك = 1000)
  paid_by uuid not null references members(id) on delete cascade,
  split_among uuid[] not null,
  created_at timestamptz default now()
);
alter table trips enable row level security;
alter table members enable row level security;
alter table expenses enable row level security;
create policy "open trips" on trips for all to anon using (true) with check (true);
create policy "open members" on members for all to anon using (true) with check (true);
create policy "open expenses" on expenses for all to anon using (true) with check (true);
