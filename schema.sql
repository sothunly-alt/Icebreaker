-- Startup Bingo
-- Safe to run again. Guests join with yes/no answers, then submit a card.
-- Other guests can see names only. Answers stay hidden, and the database
-- checks whether a bingo is real.

create extension if not exists pgcrypto;

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  device_id text not null,
  player_name text not null,
  constraint players_device_id_key unique (device_id),
  constraint players_device_id_len check (char_length(device_id) between 8 and 64),
  constraint players_name_len check (char_length(btrim(player_name)) between 1 and 80)
);

create unique index if not exists players_name_unique
  on public.players (lower(btrim(player_name)));

create table if not exists public.player_answers (
  player_id uuid primary key references public.players (id) on delete cascade,
  answers jsonb not null,
  constraint player_answers_len check (
    jsonb_typeof(answers) = 'array' and jsonb_array_length(answers) = 16
  )
);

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
    jsonb_typeof(squares) = 'array' and jsonb_array_length(squares) between 1 and 16
  ),
  constraint submissions_lines_array check (jsonb_typeof(completed_lines) = 'array'),
  constraint submissions_squares_size check (octet_length(squares::text) < 12000)
);

alter table public.submissions drop constraint if exists submissions_squares_array;
alter table public.submissions
  add constraint submissions_squares_array check (
    jsonb_typeof(squares) = 'array' and jsonb_array_length(squares) between 1 and 16
  );

alter table public.submissions
  add column if not exists real_bingo boolean not null default false;

alter table public.submissions
  add column if not exists real_at timestamptz;

alter table public.players enable row level security;
alter table public.player_answers enable row level security;
alter table public.submissions enable row level security;

drop policy if exists "Anyone reads names" on public.players;
drop policy if exists "Guests insert a card" on public.submissions;
drop policy if exists "Host reads cards" on public.submissions;
drop policy if exists "Host updates cards" on public.submissions;
drop policy if exists "Host deletes cards" on public.submissions;

create policy "Anyone reads names"
  on public.players
  for select
  to anon, authenticated
  using (true);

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

revoke all on table public.players from public, anon, authenticated;
revoke all on table public.player_answers from public, anon, authenticated;
revoke all on table public.submissions from public, anon, authenticated;

grant select on table public.players to anon, authenticated;
grant select, update, delete on table public.submissions to authenticated;
grant insert on table public.submissions to anon;

create index if not exists submissions_created_at_idx
  on public.submissions (created_at);

alter table public.players replica identity full;
alter table public.submissions replica identity full;

create or replace function public.join_game(
  p_device_id text,
  p_player_name text,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_name text := regexp_replace(btrim(coalesce(p_player_name, '')), '\s+', ' ', 'g');
  existing_id uuid;
  existing_name text;
  new_id uuid;
begin
  if p_device_id is null or char_length(p_device_id) not between 8 and 64 then
    raise exception 'bad device';
  end if;
  if char_length(clean_name) < 1 or char_length(clean_name) > 80 then
    raise exception 'bad name';
  end if;
  if jsonb_typeof(p_answers) <> 'array' or jsonb_array_length(p_answers) <> 16 then
    raise exception 'answer every statement';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_answers) as answer
    where jsonb_typeof(answer) <> 'boolean'
  ) then
    raise exception 'answers must be yes or no';
  end if;

  select id, player_name
    into existing_id, existing_name
  from public.players
  where device_id = p_device_id;

  if found then
    return jsonb_build_object(
      'id', existing_id,
      'player_name', existing_name,
      'already', true
    );
  end if;

  if exists (
    select 1
    from public.players
    where lower(btrim(player_name)) = lower(clean_name)
  ) then
    raise exception 'name taken';
  end if;

  insert into public.players (device_id, player_name)
  values (p_device_id, clean_name)
  returning id into new_id;

  insert into public.player_answers (player_id, answers)
  values (new_id, p_answers);

  return jsonb_build_object(
    'id', new_id,
    'player_name', clean_name,
    'already', false
  );
exception
  when unique_violation then
    raise exception 'name taken';
end;
$$;

create or replace function public.submit_bingo(
  p_device_id text,
  p_squares jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.players%rowtype;
  existing public.submissions%rowtype;
  have_card boolean := false;
  square jsonb;
  i int;
  pid uuid;
  pid_text text;
  pname text;
  said_yes boolean;
  is_ok boolean;
  called_up boolean;
  built jsonb := '[]'::jsonb;
  seen text[] := array[]::text[];
  filled boolean[] := array_fill(false, array[16]);
  oks boolean[] := array_fill(false, array[16]);
  lines jsonb := '[]'::jsonb;
  line_real boolean;
  any_real boolean := false;
  saved_id uuid;
begin
  if p_device_id is null or char_length(p_device_id) not between 8 and 64 then
    raise exception 'bad device';
  end if;
  if jsonb_typeof(p_squares) <> 'array' or jsonb_array_length(p_squares) <> 16 then
    raise exception 'card must have 16 squares';
  end if;

  select * into me from public.players where device_id = p_device_id;
  if not found then
    raise exception 'join first';
  end if;

  select * into existing from public.submissions where device_id = p_device_id;
  have_card := found;
  if have_card and existing.real_bingo then
    return jsonb_build_object(
      'id', existing.id,
      'real_bingo', true,
      'locked', true,
      'lines', existing.completed_lines,
      'squares', existing.squares
    );
  end if;

  for i in 0..15 loop
    square := p_squares -> i;
    pid_text := nullif(btrim(coalesce(square ->> 'player_id', '')), '');

    if pid_text is null then
      filled[i + 1] := false;
      oks[i + 1] := false;
      built := built || jsonb_build_array(jsonb_build_object(
        'statement', left(coalesce(square ->> 'statement', ''), 200),
        'player_id', null,
        'name', '',
        'ok', false,
        'called_up', false
      ));
      continue;
    end if;

    if pid_text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'unknown player';
    end if;

    pid := pid_text::uuid;
    if pid = me.id then
      raise exception 'own name';
    end if;
    if pid_text = any(seen) then
      raise exception 'duplicate name';
    end if;
    seen := seen || pid_text;

    select p.player_name, (a.answers -> i) = 'true'::jsonb
      into pname, said_yes
    from public.players p
    join public.player_answers a on a.player_id = p.id
    where p.id = pid;

    if pname is null then
      raise exception 'unknown player';
    end if;

    is_ok := coalesce(said_yes, false);
    filled[i + 1] := true;
    oks[i + 1] := is_ok;
    called_up := false;
    if have_card
      and (existing.squares -> i ->> 'player_id') = pid_text
      and (existing.squares -> i ->> 'called_up') = 'true' then
      called_up := true;
    end if;

    built := built || jsonb_build_array(jsonb_build_object(
      'statement', left(coalesce(square ->> 'statement', ''), 200),
      'player_id', pid,
      'name', pname,
      'ok', is_ok,
      'called_up', called_up
    ));
  end loop;

  for i in 0..3 loop
    if filled[i * 4 + 1] and filled[i * 4 + 2] and filled[i * 4 + 3] and filled[i * 4 + 4] then
      line_real := oks[i * 4 + 1] and oks[i * 4 + 2] and oks[i * 4 + 3] and oks[i * 4 + 4];
      if line_real then
        any_real := true;
      end if;
      lines := lines || jsonb_build_array(jsonb_build_object(
        'type', 'row',
        'index', i,
        'real', line_real
      ));
    end if;
  end loop;

  for i in 0..3 loop
    if filled[i + 1] and filled[i + 5] and filled[i + 9] and filled[i + 13] then
      line_real := oks[i + 1] and oks[i + 5] and oks[i + 9] and oks[i + 13];
      if line_real then
        any_real := true;
      end if;
      lines := lines || jsonb_build_array(jsonb_build_object(
        'type', 'col',
        'index', i,
        'real', line_real
      ));
    end if;
  end loop;

  if jsonb_array_length(lines) = 0 then
    raise exception 'no bingo line';
  end if;

  if not have_card then
    insert into public.submissions (
      device_id, player_name, squares, completed_lines, called, real_bingo, real_at
    )
    values (
      p_device_id,
      me.player_name,
      built,
      lines,
      false,
      any_real,
      case when any_real then now() else null end
    )
    returning id into saved_id;
  else
    update public.submissions
    set
      player_name = me.player_name,
      squares = built,
      completed_lines = lines,
      real_bingo = any_real,
      real_at = case
        when any_real then coalesce(real_at, now())
        else real_at
      end
    where id = existing.id
    returning id into saved_id;
  end if;

  return jsonb_build_object(
    'id', saved_id,
    'real_bingo', any_real,
    'locked', any_real,
    'lines', lines,
    'squares', built
  );
end;
$$;

revoke all on function public.join_game(text, text, jsonb) from public;
revoke all on function public.submit_bingo(text, jsonb) from public;
grant execute on function public.join_game(text, text, jsonb) to anon, authenticated;
grant execute on function public.submit_bingo(text, jsonb) to anon, authenticated;

do $$
begin
  alter publication supabase_realtime add table public.players;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.submissions;
exception
  when duplicate_object then null;
end $$;
