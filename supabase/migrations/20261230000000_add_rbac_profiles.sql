-- Optional RBAC upgrade: database-backed roles ('user' | 'admin').
-- Run in Supabase Dashboard -> SQL Editor when ready to move beyond ADMIN_EMAIL.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Users may read ONLY their own role. Nobody can self-promote via client API.
create policy "users read own profile"
  on public.profiles
  for select
  using (auth.uid() = id);

-- Auto-create profile row with lowest privilege ('user') on every signup.
create or replace function public.handle_new_cl1ck_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, role)
  values (new.id, 'user')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_cl1ck on auth.users;
create trigger on_auth_user_created_cl1ck
  after insert on auth.users
  for each row execute function public.handle_new_cl1ck_user();

-- Backfill existing users as 'user'.
insert into public.profiles (id, role)
select id, 'user' from auth.users
on conflict (id) do nothing;

-- Promote your owner account manually (replace with your email):
-- update public.profiles set role = 'admin'
-- where id = (select id from auth.users where email = 'you@example.com');
