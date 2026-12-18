-- RetinaScan AI: Initial Supabase PostgreSQL Schema & RLS Policies

create extension if not exists "pgcrypto";

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 2. Model Versions (read-only for authenticated researchers)
create table if not exists public.model_versions (
  id uuid primary key default gen_random_uuid(),
  model_name text not null,
  version text not null,
  dataset_version text not null default 'RFMiD',
  metrics jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (model_name, version)
);

alter table public.model_versions enable row level security;

create policy "Authenticated users can read model versions"
  on public.model_versions for select
  to authenticated
  using (true);

-- 3. Scans
create table if not exists public.scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  image_path text,
  quality_status text not null check (quality_status in ('passed', 'warning', 'rejected')),
  analysis_status text not null check (
    analysis_status in ('completed', 'flagged_for_review', 'recapture_required', 'model_unavailable', 'processing')
  ),
  model_version text not null,
  processing_time integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_scans_user_created
  on public.scans (user_id, created_at desc);

alter table public.scans enable row level security;

create policy "Users can view own scans"
  on public.scans for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own scans"
  on public.scans for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own scans"
  on public.scans for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own scans"
  on public.scans for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 4. Predictions
create table if not exists public.predictions (
  id uuid primary key default gen_random_uuid(),
  scan_id uuid not null references public.scans (id) on delete cascade,
  class_name text not null,
  model_score double precision not null,
  threshold double precision not null,
  flagged boolean not null default false,
  heatmap_path text
);

create index if not exists idx_predictions_scan_id
  on public.predictions (scan_id);

alter table public.predictions enable row level security;

create policy "Users can view predictions for own scans"
  on public.predictions for select
  to authenticated
  using (
    exists (
      select 1 from public.scans s
      where s.id = scan_id and s.user_id = (select auth.uid())
    )
  );

create policy "Users can insert predictions for own scans"
  on public.predictions for insert
  to authenticated
  with check (
    exists (
      select 1 from public.scans s
      where s.id = scan_id and s.user_id = (select auth.uid())
    )
  );

create policy "Users can delete predictions for own scans"
  on public.predictions for delete
  to authenticated
  using (
    exists (
      select 1 from public.scans s
      where s.id = scan_id and s.user_id = (select auth.uid())
    )
  );

-- 5. Reports
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  scan_id uuid not null references public.scans (id) on delete cascade,
  report_path text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_reports_scan_id
  on public.reports (scan_id);

alter table public.reports enable row level security;

create policy "Users can view reports for own scans"
  on public.reports for select
  to authenticated
  using (
    exists (
      select 1 from public.scans s
      where s.id = scan_id and s.user_id = (select auth.uid())
    )
  );

create policy "Users can insert reports for own scans"
  on public.reports for insert
  to authenticated
  with check (
    exists (
      select 1 from public.scans s
      where s.id = scan_id and s.user_id = (select auth.uid())
    )
  );

create policy "Users can delete reports for own scans"
  on public.reports for delete
  to authenticated
  using (
    exists (
      select 1 from public.scans s
      where s.id = scan_id and s.user_id = (select auth.uid())
    )
  );

-- 6. Private Storage Bucket for consented retinal images & reports
insert into storage.buckets (id, name, public)
values ('retinascan-private', 'retinascan-private', false)
on conflict (id) do nothing;

create policy "Users can read own private storage objects"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'retinascan-private'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can upload own private storage objects"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'retinascan-private'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can update own private storage objects"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'retinascan-private'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'retinascan-private'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can delete own private storage objects"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'retinascan-private'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
