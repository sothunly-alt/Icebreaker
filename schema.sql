-- Startup Bingo
-- Run this whole file in the Supabase SQL editor.
-- Guests (anon) can insert a card. Only a logged-in host can read, update, or delete.

create extension if not exists pgcrypto;

create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  device_id text not null,
  player_name text not null,
  squares jsonb not null,
  completed_lines jsonb not null,
  called boolean not null default false,
  constraint submissions_device_id_key unique (device_id),
  constraint submissions_device_id_len check (char_length(device_id) between 8 and 64),
  constraint submissions_player_name_len check (char_length(btrim(player_name)) between 1 and 80),
  constraint submissions_squares_array check (
    jsonb_typeof(squares) = 'array' and jsonb_array_length(squares) = 16
  ),
  constraint submissions_lines_array check (jsonb_typeof(completed_lines) = 'array'),
  constraint submissions_squares_size check (octet_length(squares::text) < 12000)
);

alter table public.submissions enable row level security;

drop policy if exists "Guests insert a card" on public.submissions;
drop policy if exists "Host reads cards" on public.submissions;
drop policy if exists "Host updates cards" on public.submissions;
drop policy if exists "Host deletes cards" on public.submissions;

create policy "Guests insert a card"
  on public.submissions
  for insert
  to anon
  with check (called = false);

create policy "Host reads cards"
  on public.submissions
  for select
  to authenticated
  using (true);

create policy "Host updates cards"
  on public.submissions
  for update
  to authenticated
  using (true)
  with check (true);

create policy "Host deletes cards"
  on public.submissions
  for delete
  to authenticated
  using (true);

revoke all on table public.submissions from public;
revoke all on table public.submissions from anon;
revoke all on table public.submissions from authenticated;

grant insert on table public.submissions to anon;
grant select, update, delete on table public.submissions to authenticated;

create index if not exists submissions_created_at_idx
  on public.submissions (created_at);

alter table public.submissions replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.submissions;
exception
  when duplicate_object then null;
end $$;
