-- ORBIT SCM — run this once in Supabase Dashboard → SQL Editor → New query → Run.
-- Creates the per-user workspace table with Row Level Security so each
-- signed-in user can read/write ONLY their own rows. Safe to re-run.

create table if not exists public.orbit_user_data (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  data_key   text        not null check (data_key in (
               'decisions','scenarios','personalization','audit',
               'favourites','recents','role','pilotMode','vertical','actionsDone')),
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, data_key)
);

alter table public.orbit_user_data enable row level security;

-- Keep updated_at honest on every upsert.
create or replace function public.orbit_touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists orbit_user_data_touch on public.orbit_user_data;
create trigger orbit_user_data_touch
  before update on public.orbit_user_data
  for each row execute function public.orbit_touch_updated_at();

-- RLS policies: owner-only select / insert / update / delete.
drop policy if exists "orbit select own" on public.orbit_user_data;
create policy "orbit select own" on public.orbit_user_data
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "orbit insert own" on public.orbit_user_data;
create policy "orbit insert own" on public.orbit_user_data
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "orbit update own" on public.orbit_user_data;
create policy "orbit update own" on public.orbit_user_data
  for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "orbit delete own" on public.orbit_user_data;
create policy "orbit delete own" on public.orbit_user_data
  for delete to authenticated using (auth.uid() = user_id);

-- No policies for anon: logged-out visitors get nothing from this table.
