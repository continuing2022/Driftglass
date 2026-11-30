-- ============================================================================
-- Continuing · Spatial Knowledge & Life OS — Supabase Schema & RLS
-- 在 Supabase Dashboard -> SQL Editor 中一次性粘贴并运行本脚本即可完成建表与权限配置。
-- ============================================================================

begin;

-- 1. 站长白名单表（防止路人利用前端 Anon Key 注册账号后篡改数据）
create table if not exists public.app_owners (
  email text primary key,
  created_at timestamptz not null default now()
);

alter table public.app_owners
  add column if not exists user_id uuid unique references auth.users (id) on delete cascade;

alter table public.app_owners enable row level security;
revoke all on public.app_owners from anon, authenticated;

drop policy if exists "Owners can read own membership" on public.app_owners;
create policy "Owners can read own membership"
  on public.app_owners for select
  to authenticated
  using (user_id = (select auth.uid()));

-- 判断当前请求是否来自白名单站长
create or replace function public.is_space_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.app_owners
    where user_id = (select auth.uid())
  );
$$;

revoke execute on function public.is_space_owner() from public, anon;
grant execute on function public.is_space_owner() to authenticated;

-- 先在 Authentication 中创建站长账号，再用该账号的 UID 添加白名单。见 README。

-- ============================================================================
-- 2. 空间元数据表（记录初始化状态、主题氛围等）
-- ============================================================================
create table if not exists public.space_meta (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

alter table public.space_meta enable row level security;

drop policy if exists "Public can read space_meta" on public.space_meta;
create policy "Public can read space_meta"
  on public.space_meta for select
  to anon, authenticated
  using (true);

drop policy if exists "Owner can write space_meta" on public.space_meta;
create policy "Owner can write space_meta"
  on public.space_meta for all
  to authenticated
  using (public.is_space_owner())
  with check (public.is_space_owner());

-- ============================================================================
-- 3. 知识笔记卡片表（KnowledgeCard）
-- ============================================================================
create table if not exists public.knowledge_cards (
  id text primary key,
  title text not null,
  summary text not null default '',
  content text not null default '',
  category text not null check (category in (
    'frontend', 'agent', 'engineering', 'architecture', 'question', 'inspiration', 'life'
  )),
  depth smallint not null default 0 check (depth in (-1, 0, 1)),
  x double precision not null default 0,
  y double precision not null default 0,
  tags text[] not null default '{}',
  related_ids text[] not null default '{}',
  updated_at text not null,
  source text check (source is null or source in ('obsidian', 'curated', 'user', 'pulse')),
  featured_seed boolean not null default false,
  pinned_recommend boolean not null default false,
  meta jsonb,
  created_ts timestamptz not null default now(),
  modified_ts timestamptz not null default now()
);

-- 已存在的笔记保持公开，新建笔记缺省为草稿。
alter table public.knowledge_cards
  add column if not exists status text not null default 'published'
    check (status in ('draft', 'published', 'archived')),
  add column if not exists revision integer not null default 1;
alter table public.knowledge_cards alter column status set default 'draft';

create or replace function public.bump_knowledge_card_revision()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.revision := old.revision + 1;
  new.modified_ts := now();
  return new;
end;
$$;

revoke execute on function public.bump_knowledge_card_revision() from public, anon, authenticated;
drop trigger if exists bump_knowledge_card_revision on public.knowledge_cards;
create trigger bump_knowledge_card_revision
  before update on public.knowledge_cards
  for each row execute function public.bump_knowledge_card_revision();

create index if not exists idx_knowledge_cards_sort
  on public.knowledge_cards (pinned_recommend desc, updated_at desc);

create index if not exists idx_knowledge_cards_category
  on public.knowledge_cards (category);

alter table public.knowledge_cards enable row level security;
revoke all on public.knowledge_cards from anon, authenticated;
grant select on public.knowledge_cards to anon, authenticated;
grant insert, update on public.knowledge_cards to authenticated;

drop policy if exists "Public can read knowledge_cards" on public.knowledge_cards;
create policy "Public can read knowledge_cards"
  on public.knowledge_cards for select
  to anon, authenticated
  using (status = 'published');

drop policy if exists "Owner can read knowledge_cards" on public.knowledge_cards;
create policy "Owner can read knowledge_cards"
  on public.knowledge_cards for select
  to authenticated
  using ((select public.is_space_owner()));

drop policy if exists "Owner can insert knowledge_cards" on public.knowledge_cards;
create policy "Owner can insert knowledge_cards"
  on public.knowledge_cards for insert
  to authenticated
  with check (public.is_space_owner());

drop policy if exists "Owner can update knowledge_cards" on public.knowledge_cards;
create policy "Owner can update knowledge_cards"
  on public.knowledge_cards for update
  to authenticated
  using (public.is_space_owner())
  with check (public.is_space_owner());

drop policy if exists "Owner can delete knowledge_cards" on public.knowledge_cards;

-- ============================================================================
-- 4. 旅行足迹表（CityFootprint）
-- ============================================================================
create table if not exists public.city_footprints (
  id text primary key,
  city text not null,
  province_or_country text not null default '',
  country_code text,
  photos text[] not null default '{}',
  lat double precision not null check (lat >= -90 and lat <= 90),
  lng double precision not null check (lng >= -180 and lng <= 180),
  visited_at text not null,
  weather text not null default '',
  note text not null default '',
  vibe_tag text not null default '',
  accent text not null default '#ebce89',
  created_ts timestamptz not null default now()
);

create index if not exists idx_city_footprints_visited
  on public.city_footprints (visited_at desc);

alter table public.city_footprints enable row level security;

drop policy if exists "Public can read city_footprints" on public.city_footprints;
create policy "Public can read city_footprints"
  on public.city_footprints for select
  to anon, authenticated
  using (true);

drop policy if exists "Owner can insert city_footprints" on public.city_footprints;
create policy "Owner can insert city_footprints"
  on public.city_footprints for insert
  to authenticated
  with check (public.is_space_owner());

drop policy if exists "Owner can update city_footprints" on public.city_footprints;
create policy "Owner can update city_footprints"
  on public.city_footprints for update
  to authenticated
  using (public.is_space_owner())
  with check (public.is_space_owner());

drop policy if exists "Owner can delete city_footprints" on public.city_footprints;
create policy "Owner can delete city_footprints"
  on public.city_footprints for delete
  to authenticated
  using (public.is_space_owner());

-- ============================================================================
-- 5. 运动打卡记录表（WorkoutRecord）
-- ============================================================================
create table if not exists public.workout_records (
  id text primary key,
  type text not null check (type in ('strength', 'run', 'sport')),
  title text not null,
  date text not null,
  duration_min integer not null default 0 check (duration_min >= 0),
  calories integer not null default 0 check (calories >= 0),
  primary_metric text not null default '',
  feeling text not null default '',
  intensity smallint not null default 3 check (intensity in (1, 2, 3, 4)),
  created_ts timestamptz not null default now()
);

create index if not exists idx_workout_records_date
  on public.workout_records (date desc);

alter table public.workout_records enable row level security;

drop policy if exists "Public can read workout_records" on public.workout_records;
create policy "Public can read workout_records"
  on public.workout_records for select
  to anon, authenticated
  using (true);

drop policy if exists "Owner can insert workout_records" on public.workout_records;
create policy "Owner can insert workout_records"
  on public.workout_records for insert
  to authenticated
  with check (public.is_space_owner());

drop policy if exists "Owner can update workout_records" on public.workout_records;
create policy "Owner can update workout_records"
  on public.workout_records for update
  to authenticated
  using (public.is_space_owner())
  with check (public.is_space_owner());

drop policy if exists "Owner can delete workout_records" on public.workout_records;
create policy "Owner can delete workout_records"
  on public.workout_records for delete
  to authenticated
  using (public.is_space_owner());

-- ============================================================================
-- 6. 旅行照片对象存储桶（travel-photos，公开读 + 站长写）
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('travel-photos', 'travel-photos', true)
on conflict (id) do nothing;

drop policy if exists "Public can view travel photos" on storage.objects;
create policy "Public can view travel photos"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'travel-photos');

drop policy if exists "Owner can upload travel photos" on storage.objects;
create policy "Owner can upload travel photos"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'travel-photos' and public.is_space_owner());

drop policy if exists "Owner can update travel photos" on storage.objects;
create policy "Owner can update travel photos"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'travel-photos' and public.is_space_owner())
  with check (bucket_id = 'travel-photos' and public.is_space_owner());

drop policy if exists "Owner can delete travel photos" on storage.objects;
create policy "Owner can delete travel photos"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'travel-photos' and public.is_space_owner());

commit;
