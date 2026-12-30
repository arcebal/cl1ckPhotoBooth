-- Fix table GRANTs ("permission denied for table sessions"),
-- add storage UPDATE policy for upsert: true,
-- and add site_settings for admin-managed event themes.

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on table public.sessions, public.photos, public.strips to authenticated;
grant select on table public.profiles to authenticated;
grant all on table public.sessions, public.photos, public.strips, public.profiles to service_role;

-- Missing index for strips lookup/cascade performance
create index if not exists strips_session_idx on public.strips (session_id);
create index if not exists strips_owner_idx on public.strips (owner_id);

-- Missing UPDATE policy on storage.objects required by upsert: true
drop policy if exists "users update own media" on storage.objects;
create policy "users update own media"
  on storage.objects
  for update
  using (
    bucket_id = 'cl1ck-media'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'cl1ck-media'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Global event theme controlled from /admin
create table if not exists public.site_settings (
  id text primary key default 'default' check (id = 'default'),
  active_theme text not null default 'christmas'
    check (active_theme in ('christmas', 'valentines', 'birthday', 'graduation', 'newyear2027', 'cny')),
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id, active_theme)
values ('default', 'christmas')
on conflict (id) do nothing;

alter table public.site_settings enable row level security;

drop policy if exists "anyone can read site settings" on public.site_settings;
create policy "anyone can read site settings"
  on public.site_settings
  for select
  using (true);

grant select on table public.site_settings to anon, authenticated;
grant all on table public.site_settings to service_role;
