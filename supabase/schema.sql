-- Crystal People (Lite): table setup only. Safe to commit (contains no passwords).
-- Run in Supabase: SQL Editor > New query > paste > Run

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  password_hash text not null,
  name text not null,
  role text not null check (role in ('manager', 'employee')),
  manager_id uuid references public.users(id)
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.users(id),
  manager_id uuid not null references public.users(id),
  review_month date not null check (extract(day from review_month) = 1),
  output_quality int not null check (output_quality between 1 and 5),
  attendance int not null check (attendance between 1 and 5),
  teamwork int not null check (teamwork between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now(),
  unique (employee_id, review_month)
);

create index if not exists users_manager_id_idx
  on public.users (manager_id);

create index if not exists reviews_employee_month_idx
  on public.reviews (employee_id, review_month desc);

create index if not exists reviews_manager_id_idx
  on public.reviews (manager_id);

-- All reads/writes go through Next.js server routes using the secret key;
-- enabling RLS with no public policies blocks direct Data API access.
alter table public.users enable row level security;
alter table public.reviews enable row level security;
