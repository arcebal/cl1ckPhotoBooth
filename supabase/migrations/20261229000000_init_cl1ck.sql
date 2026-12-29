-- cl1ck Option B initial schema
-- Run this in Supabase Dashboard -> SQL Editor (or via `supabase db push`).

-- 1. Sessions: one photo shoot (solo, duo, or group)
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  mode text not null check (mode in ('solo', 'duo', 'group')),
  room_code text unique,
  filter_id text not null default 'none',
  design_id text not null default 'classic',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days')
);

create index if not exists sessions_owner_idx on public.sessions (owner_id, created_at desc);
create index if not exists sessions_expires_idx on public.sessions (expires_at);

-- 2. Photos: individual shots belonging to a session
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  slot_index smallint not null check (slot_index between 0 and 3),
  storage_path text not null,
  uploaded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (session_id, slot_index)
);

-- 3. Strips: finished exported strips (owner or invited party can keep their own)
create table if not exists public.strips (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  owner_id uuid references auth.users (id) on delete set null,
  storage_path text not null,
  design_id text not null default 'classic',
  created_at timestamptz not null default now()
);

-- 4. Row Level Security (least privilege)
alter table public.sessions enable row level security;
alter table public.photos enable row level security;
alter table public.strips enable row level security;

create policy "owners manage own sessions"
  on public.sessions
  for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "owners manage session photos"
  on public.photos
  for all
  using (
    exists (
      select 1 from public.sessions s
      where s.id = session_id and s.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.sessions s
      where s.id = session_id and s.owner_id = auth.uid()
    )
  );

create policy "owners manage session strips"
  on public.strips
  for all
  using (
    auth.uid() = owner_id
    or exists (
      select 1 from public.sessions s
      where s.id = session_id and s.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.sessions s
      where s.id = session_id and s.owner_id = auth.uid()
    )
  );

-- 5. Private storage bucket for photos and strips: {owner_id}/{session_id}/{file}
insert into storage.buckets (id, name, public)
values ('cl1ck-media', 'cl1ck-media', false)
on conflict (id) do nothing;

create policy "users read own media"
  on storage.objects
  for select
  using (
    bucket_id = 'cl1ck-media'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "users upload own media"
  on storage.objects
  for insert
  with check (
    bucket_id = 'cl1ck-media'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "users delete own media"
  on storage.objects
  for delete
  using (
    bucket_id = 'cl1ck-media'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- 6. 30-day retention helper (schedule with pg_cron or run monthly after exporting)
create or replace function public.cleanup_expired_cl1ck_data()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count integer;
begin
  delete from public.sessions where expires_at < now();
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.cleanup_expired_cl1ck_data() from public;
