-- Initial schema for Food & Drink Safety, Freshness & Health Profile App

create extension if not exists "pgcrypto";

-- 1. User Health Profiles
create table if not exists public.health_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preset_conditions text[] not null default '{}',
  custom_notes text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.health_profiles enable row level security;

create policy "Users can view their own health profile"
  on public.health_profiles
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own health profile"
  on public.health_profiles
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own health profile"
  on public.health_profiles
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. Scan History
create table if not exists public.scan_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null check (source in ('camera_photo', 'barcode', 'ble_sensor')),
  item_name text not null,
  barcode text,
  verdict text not null check (verdict in ('safe', 'caution', 'avoid')),
  analysis_json jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_scan_history_user_created
  on public.scan_history (user_id, created_at desc);

alter table public.scan_history enable row level security;

create policy "Users can view their own scan history"
  on public.scan_history
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own scan history"
  on public.scan_history
  for insert
  with check (auth.uid() = user_id);

create policy "Users can delete their own scan history"
  on public.scan_history
  for delete
  using (auth.uid() = user_id);
