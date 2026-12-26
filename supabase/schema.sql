-- ============================================================================
-- HTM REPORT KILLER — Supabase PostgreSQL Schema, Triggers & Row Level Security
-- Run this entire script inside: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. PROFILES TABLE (extends auth.users with role, provider, verification & activity)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text default '',
  avatar_url text default '',
  provider text default 'email', -- 'google' or 'email'
  email_verified boolean default false,
  role text not null default 'user' check (role in ('user', 'admin')),
  is_active boolean not null default true,
  reports_count integer not null default 0,
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 2. REPORT GENERATIONS LOG TABLE (tracks every generated/extracted report)
create table if not exists public.report_generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  user_email text not null,
  doc_type text not null,          -- 'Lab Report', 'Coding Task', 'Term Paper', 'Presentation'
  output_format text not null,
  course_name text default '',
  topic_name text default '',
  ide_source text default 'colab',
  ide_theme text default 'dark',
  code_dir text default '',
  strict_monochrome boolean default true,
  parity_lock boolean default true,
  action_type text default 'export_bundle', -- 'copy_prompt', 'download_txt', 'export_bundle'
  created_at timestamptz not null default now()
);

-- Helpful indexes for fast Admin Dashboard queries
create index if not exists idx_profiles_last_active on public.profiles (last_active_at desc);
create index if not exists idx_profiles_role on public.profiles (role);
create index if not exists idx_generations_created_at on public.report_generations (created_at desc);
create index if not exists idx_generations_user_id on public.report_generations (user_id);

-- 3. HELPER FUNCTION: Check if current logged-in user is an Admin
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- 4. AUTO-CREATE / SYNC PROFILE TRIGGER on auth.users signup & verification
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_provider text;
  v_name text;
  v_avatar text;
begin
  v_provider := coalesce(new.raw_app_meta_data->>'provider', 'email');
  v_name := coalesce(
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'name',
    split_part(new.email, '@', 1)
  );
  v_avatar := coalesce(new.raw_user_meta_data->>'avatar_url', '');

  insert into public.profiles (
    id, email, full_name, avatar_url, provider, email_verified, last_active_at
  )
  values (
    new.id,
    new.email,
    v_name,
    v_avatar,
    v_provider,
    (new.email_confirmed_at is not null),
    now()
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
    avatar_url = coalesce(nullif(excluded.avatar_url, ''), public.profiles.avatar_url),
    provider = excluded.provider,
    email_verified = (new.email_confirmed_at is not null),
    last_active_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert or update of email_confirmed_at, raw_user_meta_data on auth.users
  for each row execute function public.handle_new_user();

-- 5. AUTO-INCREMENT reports_count & touch last_active_at when a report is logged
create or replace function public.handle_report_logged()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles
  set reports_count = reports_count + 1,
      last_active_at = now()
  where id = new.user_id;
  return new;
end;
$$;

drop trigger if exists on_report_generated on public.report_generations;
create trigger on_report_generated
  after insert on public.report_generations
  for each row execute function public.handle_report_logged();

-- 6. ENABLE ROW LEVEL SECURITY (RLS)
alter table public.profiles enable row level security;
alter table public.report_generations enable row level security;

-- Profiles policies
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Users can update own activity" on public.profiles;
create policy "Users can update own activity"
  on public.profiles for update
  using (auth.uid() = id or public.is_admin())
  with check (
    public.is_admin()
    or (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()))
  );

-- Report Generations policies
drop policy if exists "Users can insert own generations" on public.report_generations;
create policy "Users can insert own generations"
  on public.report_generations for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users see own generations; admins see all" on public.report_generations;
create policy "Users see own generations; admins see all"
  on public.report_generations for select
  using (auth.uid() = user_id or public.is_admin());

-- ============================================================================
-- 7. MAKE YOURSELF ADMIN (RUN THIS AFTER YOUR FIRST SIGN-IN!)
-- Replace with your real Gmail address and run:
--
--   update public.profiles
--   set role = 'admin'
--   where email = 'YOUR_REAL_GMAIL@gmail.com';
-- ============================================================================
