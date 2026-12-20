-- Run this file in Supabase SQL Editor.
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 email text,
 blocked boolean not null default false,
 daily_limit integer default 15 check (daily_limit is null or daily_limit between 0 and 10000),
 created_at timestamptz not null default now()
);
create table if not exists public.usage (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
create table if not exists public.messages (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check(role in ('user','assistant')),
 content text not null,
 created_at timestamptz not null default now()
);
create index if not exists usage_user_created_idx on public.usage(user_id,created_at);
create index if not exists messages_user_created_idx on public.messages(user_id,created_at desc);
alter table public.profiles enable row level security;
alter table public.usage enable row level security;
alter table public.messages enable row level security;
drop policy if exists "profile read own" on public.profiles;
create policy "profile read own" on public.profiles for select to authenticated using (auth.uid()=id);
drop policy if exists "usage read own" on public.usage;
create policy "usage read own" on public.usage for select to authenticated using (auth.uid()=user_id);
drop policy if exists "messages read own" on public.messages;
create policy "messages read own" on public.messages for select to authenticated using (auth.uid()=user_id);
drop policy if exists "usage insert own" on public.usage;
create policy "usage insert own" on public.usage for insert to authenticated with check (auth.uid()=user_id);
drop policy if exists "messages insert own" on public.messages;
create policy "messages insert own" on public.messages for insert to authenticated with check (auth.uid()=user_id);
-- A profile is created automatically for every new signup.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into public.profiles(id,email) values(new.id,new.email) on conflict(id) do update set email=excluded.email; return new; end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
-- Backfill profiles for users who already exist.
insert into public.profiles(id,email) select id,email from auth.users on conflict(id) do nothing;
