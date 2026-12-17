-- شغّل هذا الملف كاملاً في Supabase > SQL Editor (يصلح لمشروع جديد ولمشروع قائم)
-- الفكرة: الجداول مقفلة تماماً أمام anon، والوصول فقط عبر دوال RPC تتطلب معرّف الطلعة (الرابط).

create table if not exists trips (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('kashta','chalet','jakhoor','travel','sea','custom')),
  name text not null,
  created_at timestamptz default now()
);
create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  name text not null,
  phone text, -- رقم ومض (8 أرقام)
  created_at timestamptz default now()
);
create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  title text not null,
  amount_fils bigint not null check (amount_fils > 0), -- المبلغ بالفلس (1 د.ك = 1000)
  paid_by uuid not null references members(id) on delete cascade,
  split_among uuid[] not null,
  created_at timestamptz default now()
);

-- مشاريع قديمة قد لا يكون فيها عمود الهاتف
alter table members add column if not exists phone text;

-- قفل الجداول: RLS مفعّل بدون أي سياسة + سحب الصلاحيات
alter table trips enable row level security;
alter table members enable row level security;
alter table expenses enable row level security;
drop policy if exists "open trips" on trips;
drop policy if exists "open members" on members;
drop policy if exists "open expenses" on expenses;
revoke all on trips, members, expenses from anon, authenticated;

-- قيود إضافية على الحجم (تُتجاهل إن كانت موجودة)
do $$ begin
  alter table trips add constraint trips_name_len check (char_length(name) between 1 and 80);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table members add constraint members_name_len check (char_length(name) between 1 and 40);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table members add constraint members_phone_fmt check (phone is null or phone ~ '^[0-9]{8}$');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table expenses add constraint expenses_title_len check (char_length(title) between 1 and 60);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table expenses add constraint expenses_amount_max check (amount_fils <= 100000000);
exception when duplicate_object then null; end $$;

-- ===== الدوال =====

create or replace function public.create_trip(p_type text, p_name text)
returns public.trips language plpgsql security definer set search_path = '' as $$
declare r public.trips;
begin
  insert into public.trips(type, name) values (p_type, left(trim(p_name), 80)) returning * into r;
  return r;
end $$;

create or replace function public.get_trip(p_trip uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'trip', to_jsonb(t),
    'members', coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at) from public.members m where m.trip_id = t.id), '[]'::jsonb),
    'expenses', coalesce((select jsonb_agg(to_jsonb(e) order by e.created_at desc) from public.expenses e where e.trip_id = t.id), '[]'::jsonb)
  )
  from public.trips t where t.id = p_trip;
$$;

create or replace function public.join_trip(p_trip uuid, p_name text, p_phone text)
returns public.members language plpgsql security definer set search_path = '' as $$
declare r public.members;
begin
  if not exists (select 1 from public.trips where id = p_trip) then raise exception 'الطلعة غير موجودة'; end if;
  if (select count(*) from public.members where trip_id = p_trip) >= 60 then raise exception 'اكتمل عدد الأعضاء'; end if;
  if exists (select 1 from public.members where trip_id = p_trip
      and lower(regexp_replace(trim(name), '\s+', ' ', 'g')) = lower(regexp_replace(trim(p_name), '\s+', ' ', 'g'))) then
    raise exception 'الاسم مكرر، اكتب الاسم الثنائي (مثل: محمد أحمد)';
  end if;
  insert into public.members(trip_id, name, phone)
  values (p_trip, left(trim(p_name), 40), nullif(p_phone, '')) returning * into r;
  return r;
end $$;

create or replace function public.set_phone(p_trip uuid, p_member uuid, p_phone text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.members set phone = nullif(p_phone, '') where id = p_member and trip_id = p_trip;
  if not found then raise exception 'العضو غير موجود'; end if;
end $$;

create or replace function public._check_expense(p_trip uuid, p_paid_by uuid, p_split uuid[])
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if p_split is null or cardinality(p_split) = 0 then raise exception 'اختر من يشارك'; end if;
  if not exists (select 1 from public.members where id = p_paid_by and trip_id = p_trip) then
    raise exception 'الدافع ليس من الطلعة';
  end if;
  if exists (select 1 from unnest(p_split) s where not exists
      (select 1 from public.members where id = s and trip_id = p_trip)) then
    raise exception 'مشارك ليس من الطلعة';
  end if;
end $$;

create or replace function public.add_expense(p_trip uuid, p_title text, p_amount bigint, p_paid_by uuid, p_split uuid[])
returns public.expenses language plpgsql security definer set search_path = '' as $$
declare r public.expenses;
begin
  perform public._check_expense(p_trip, p_paid_by, p_split);
  if (select count(*) from public.expenses where trip_id = p_trip) >= 500 then raise exception 'اكتمل عدد المصاريف'; end if;
  insert into public.expenses(trip_id, title, amount_fils, paid_by, split_among)
  values (p_trip, left(trim(p_title), 60), p_amount, p_paid_by, p_split) returning * into r;
  return r;
end $$;

create or replace function public.update_expense(p_trip uuid, p_id uuid, p_title text, p_amount bigint, p_paid_by uuid, p_split uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public._check_expense(p_trip, p_paid_by, p_split);
  update public.expenses
     set title = left(trim(p_title), 60), amount_fils = p_amount, paid_by = p_paid_by, split_among = p_split
   where id = p_id and trip_id = p_trip;
  if not found then raise exception 'المصروف غير موجود'; end if;
end $$;

create or replace function public.delete_expense(p_trip uuid, p_id uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.expenses where id = p_id and trip_id = p_trip;
$$;

create or replace function public.remove_member(p_trip uuid, p_member uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.expenses where trip_id = p_trip and paid_by = p_member) then
    raise exception 'لا يمكن حذف شخص دفع مصروفاً، احذف مصاريفه أولاً';
  end if;
  delete from public.members where id = p_member and trip_id = p_trip;
  if not found then raise exception 'العضو غير موجود'; end if;
end $$;

-- الصلاحيات: لا شيء للعامة، والدوال العامة فقط لـ anon
revoke execute on function
  public.create_trip(text, text), public.get_trip(uuid), public.join_trip(uuid, text, text),
  public.set_phone(uuid, uuid, text), public._check_expense(uuid, uuid, uuid[]),
  public.add_expense(uuid, text, bigint, uuid, uuid[]),
  public.update_expense(uuid, uuid, text, bigint, uuid, uuid[]),
  public.delete_expense(uuid, uuid), public.remove_member(uuid, uuid)
from public, anon, authenticated;
grant execute on function
  public.create_trip(text, text),
  public.get_trip(uuid),
  public.join_trip(uuid, text, text),
  public.set_phone(uuid, uuid, text),
  public.add_expense(uuid, text, bigint, uuid, uuid[]),
  public.update_expense(uuid, uuid, text, bigint, uuid, uuid[]),
  public.delete_expense(uuid, uuid),
  public.remove_member(uuid, uuid)
to anon;

-- ترقية قواعد بيانات قديمة: السماح بأنواع الطلعات الجديدة
alter table public.trips drop constraint if exists trips_type_check;
alter table public.trips add constraint trips_type_check check (type in ('kashta','chalet','jakhoor','travel','sea','custom'));


-- مكان التجمع لكل طلعة (رابط خرائط فقط من مواقع معروفة)
alter table public.trips add column if not exists meet_url text, add column if not exists meet_note text;

create or replace function public.set_meet(p_trip uuid, p_url text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare u text := nullif(trim(coalesce(p_url, '')), ''); n text := nullif(trim(coalesce(p_note, '')), '');
begin
  if u is not null and (length(u) > 500 or u !~ '^https://(www\.google\.com/maps|google\.com/maps|maps\.google\.com|maps\.app\.goo\.gl|goo\.gl/maps|maps\.apple\.com|maps\.apple|www\.waze\.com|waze\.com|ul\.waze\.com)([/?#][^[:space:]]*)?$') then
    raise exception 'رابط الموقع غير صالح، الصق رابطاً من خرائط Google أو Apple أو Waze';
  end if;
  if n is not null and length(n) > 100 then raise exception 'الوصف طويل'; end if;
  update public.trips set meet_url = u, meet_note = n where id = p_trip;
  if not found then raise exception 'الطلعة غير موجودة'; end if;
end $$;

revoke execute on function public.set_meet(uuid, text, text) from public, anon, authenticated;
grant execute on function public.set_meet(uuid, text, text) to anon;


-- ===== الاحتفاظ بالبيانات: حذف تلقائي بعد 30 يوماً من آخر نشاط + حذف يدوي من المنظم =====
alter table public.trips add column if not exists last_activity timestamptz not null default now();
create or replace function public._touch_trip() returns trigger language plpgsql security definer set search_path = '' as $$
begin update public.trips set last_activity = now() where id = coalesce(new.trip_id, old.trip_id); return null; end $$;
drop trigger if exists trg_touch_members on public.members;
create trigger trg_touch_members after insert or update or delete on public.members for each row execute function public._touch_trip();
drop trigger if exists trg_touch_expenses on public.expenses;
create trigger trg_touch_expenses after insert or update or delete on public.expenses for each row execute function public._touch_trip();
create or replace function public._touch_trip_self() returns trigger language plpgsql set search_path = '' as $$
begin new.last_activity := now(); return new; end $$;
drop trigger if exists trg_touch_trip_self on public.trips;
create trigger trg_touch_trip_self before update of meet_url, meet_note, name on public.trips for each row execute function public._touch_trip_self();
create or replace function public.delete_trip(p_trip uuid) returns void language plpgsql security definer set search_path = '' as $$
begin delete from public.trips where id = p_trip; if not found then raise exception 'الطلعة غير موجودة'; end if; end $$;
create or replace function public._purge_old_trips() returns integer language plpgsql security definer set search_path = '' as $$
declare n integer; begin delete from public.trips where last_activity < now() - interval '30 days'; get diagnostics n = row_count; return n; end $$;
revoke execute on function public._touch_trip(), public._touch_trip_self(), public._purge_old_trips(), public.delete_trip(uuid) from public, anon, authenticated;
grant execute on function public.delete_trip(uuid) to anon;
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'safi_purge_old_trips';
select cron.schedule('safi_purge_old_trips', '0 0 * * *', $$select public._purge_old_trips()$$);


-- حذف شخص: يُزال من قوائم «من يخصهم المصروف»، وتُحذف المصاريف التي بقيت بلا أحد
create or replace function public.remove_member(p_trip uuid, p_member uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.expenses where trip_id = p_trip and paid_by = p_member) then
    raise exception 'لا يمكن حذف شخص دفع مصروفاً، احذف مصاريفه أولاً';
  end if;
  delete from public.members where id = p_member and trip_id = p_trip;
  if not found then raise exception 'العضو غير موجود'; end if;
  update public.expenses set split_among = array_remove(split_among, p_member) where trip_id = p_trip and p_member = any(split_among);
  delete from public.expenses where trip_id = p_trip and cardinality(split_among) = 0;
end $$;
revoke execute on function public.remove_member(uuid, uuid) from public, anon, authenticated;
grant execute on function public.remove_member(uuid, uuid) to anon;


-- تغيير نوع الطلعة (من صفحة المنظم)
create or replace function public.set_trip_type(p_trip uuid, p_type text, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_type not in ('kashta','chalet','jakhoor','travel','sea','custom') then raise exception 'نوع غير صالح'; end if;
  update public.trips set type = p_type, name = left(trim(p_name), 80) where id = p_trip;
  if not found then raise exception 'الطلعة غير موجودة'; end if;
end $$;
revoke execute on function public.set_trip_type(uuid, text, text) from public, anon, authenticated;
grant execute on function public.set_trip_type(uuid, text, text) to anon;


-- استبدال «عيد ميلاد» بـ«رحلة بحرية»
alter table public.trips drop constraint if exists trips_type_check;
update public.trips set type = 'sea', name = case when name = 'عيد ميلاد' then 'رحلة بحرية' else name end where type = 'birthday';
alter table public.trips add constraint trips_type_check check (type in ('kashta','chalet','jakhoor','travel','sea','custom'));
