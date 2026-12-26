-- HardwoodVault online games. Additive only: no existing table or save is changed.
-- The server holds each side's choice until both are in, then decides the play, so
-- neither player can see the other's pick or invent a score.
create table if not exists public.vault_matches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z2-9]{6}$'),
  host uuid not null references auth.users(id) on delete cascade,
  guest uuid references auth.users(id) on delete cascade,
  host_name text not null,
  guest_name text,
  host_cards jsonb not null,
  guest_cards jsonb,
  status text not null default 'waiting' check (status in ('waiting','live','done','cancelled')),
  host_score integer not null default 0,
  guest_score integer not null default 0,
  target integer not null default 15,
  ball text check (ball in ('host','guest')),
  turn integer not null default 0,
  stamina jsonb not null default '{"host":[100,100,100,100,100],"guest":[100,100,100,100,100]}',
  missed jsonb not null default '{"host":0,"guest":0}',
  log jsonb not null default '[]',
  winner text check (winner in ('host','guest')),
  ended_by text check (ended_by in ('score','left','timeout')),
  turn_started timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (guest is null or guest <> host)
);
create index if not exists vault_matches_status_idx on public.vault_matches (status, updated_at desc);
create index if not exists vault_matches_host_idx on public.vault_matches (host);
create index if not exists vault_matches_guest_idx on public.vault_matches (guest);
alter table public.vault_matches enable row level security;
revoke all on table public.vault_matches from public, anon, authenticated;
grant select on table public.vault_matches to authenticated;
drop policy if exists "Developers can see online games" on public.vault_matches;
create policy "Developers can see online games" on public.vault_matches for select to authenticated
  using ((select public.is_courtside_developer()));

-- Hidden choices. Nobody can read this table from the app, not even the players.
create table if not exists public.vault_moves (
  match_id uuid not null references public.vault_matches(id) on delete cascade,
  turn integer not null,
  side text not null check (side in ('host','guest')),
  move jsonb not null,
  primary key (match_id, turn, side)
);
alter table public.vault_moves enable row level security;
revoke all on table public.vault_moves from public, anon, authenticated;

-- The caller's saved starting five, reduced to what a game needs and cleaned up.
create or replace function public.vault_lineup(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_save jsonb; v_slot text; v_card jsonb; v_out jsonb := '[]'; v_ovr integer; v_photo text;
begin
  select save_state into v_save from public.myteam_saves where user_id = p_user and save_slot = 'main';
  foreach v_slot in array array['PG','SG','SF','PF','C'] loop
    select c into v_card from jsonb_array_elements(case when jsonb_typeof(v_save->'collection') = 'array' then v_save->'collection' else '[]'::jsonb end) c
      where c->>'id' = v_save->'lineup'->>v_slot limit 1;
    if v_card is null then raise exception 'Fill all five lineup spots first.'; end if;
    v_ovr := least(99, greatest(55, coalesce(nullif(regexp_replace(coalesce(v_card->>'ovr',''), '[^0-9.].*$', ''), '')::numeric, 65)))::integer;
    v_photo := v_card->'player'->>'headshotUrl';
    v_out := v_out || jsonb_build_object(
      'name', left(coalesce(v_card->'player'->>'name', v_slot), 60), 'slot', v_slot,
      'position', case when v_card->'player'->>'position' in ('PG','SG','SF','PF','C','G','F') then v_card->'player'->>'position' else v_slot end,
      'team', left(coalesce(v_card->'player'->>'team', ''), 4), 'ovr', v_ovr,
      'series', case when v_card->>'series' in ('frostbite','deeprange','rimrattler','clamps','legend') then v_card->>'series' end,
      'photo', case when v_photo like 'https://a.espncdn.com/%' then left(v_photo, 200) end);
    v_card := null;
  end loop;
  return v_out;
end $$;

create or replace function public.vault_create()
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_code text; v_cards jsonb; v_try integer := 0; v_letters text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if not public.is_courtside_developer() then raise exception 'HardwoodVault is not open to this account.' using errcode = '42501'; end if;
  v_cards := public.vault_lineup(auth.uid());
  update public.vault_matches set status = 'cancelled', updated_at = now() where host = auth.uid() and status = 'waiting';
  delete from public.vault_matches where updated_at < now() - interval '14 days';
  loop
    v_try := v_try + 1;
    select string_agg(substr(v_letters, 1 + floor(random() * 32)::integer, 1), '') into v_code from generate_series(1, 6);
    begin
      insert into public.vault_matches (code, host, host_name, host_cards)
        values (v_code, auth.uid(), coalesce((select left(display_name, 40) from public.profiles where id = auth.uid()), 'Player 1'), v_cards) returning id into v_id;
      return v_id;
    exception when unique_violation then if v_try >= 5 then raise; end if; end;
  end loop;
end $$;

create or replace function public.vault_join(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_match public.vault_matches;
begin
  if not public.is_courtside_developer() then raise exception 'HardwoodVault is not open to this account.' using errcode = '42501'; end if;
  select * into v_match from public.vault_matches where code = upper(trim(coalesce(p_code, ''))) for update;
  if not found then raise exception 'No game has that code.'; end if;
  if v_match.host = auth.uid() then raise exception 'That is your own game. Send the code to someone else.'; end if;
  if v_match.status <> 'waiting' then raise exception 'That game already started or was closed.'; end if;
  update public.vault_matches set guest = auth.uid(), guest_cards = public.vault_lineup(auth.uid()),
    guest_name = coalesce((select left(display_name, 40) from public.profiles where id = auth.uid()), 'Player 2'),
    status = 'live', ball = case when random() < .5 then 'host' else 'guest' end, turn = 1, turn_started = now(), updated_at = now() where id = v_match.id;
  return v_match.id;
end $$;

-- Decides one possession. Mirrors shotChance in src/lib/myteamGame.js. Internal only.
create or replace function public.vault_resolve(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.vault_matches; v_attack jsonb; v_defense jsonb; v_other text; v_i integer; v_shot text; v_timing text;
  v_shooter jsonb; v_defender jsonb; v_pos text; v_fit numeric; v_boost numeric; v_stop numeric; v_guess boolean; v_tired numeric; v_chance numeric;
  v_kind text; v_points integer := 0; v_helper integer; v_next text; v_stamina jsonb; v_roll numeric; v_host integer; v_guest integer; v_log jsonb;
begin
  select * into m from public.vault_matches where id = p_id for update;
  if m.status <> 'live' then return; end if;
  v_other := case m.ball when 'host' then 'guest' else 'host' end;
  select move into v_attack from public.vault_moves where match_id = p_id and turn = m.turn and side = m.ball;
  select move into v_defense from public.vault_moves where match_id = p_id and turn = m.turn and side = v_other;
  if v_attack is null or v_defense is null then return; end if;
  v_i := (v_attack->>'index')::integer; v_shot := v_attack->>'shot'; v_timing := v_attack->>'timing'; v_helper := v_i;
  v_shooter := case m.ball when 'host' then m.host_cards else m.guest_cards end -> v_i;
  v_defender := case m.ball when 'host' then m.guest_cards else m.host_cards end -> v_i;
  v_pos := case v_shooter->>'position' when 'G' then 'SG' when 'F' then 'SF' else v_shooter->>'position' end;
  v_fit := ('{"PG":{"drive":0,"mid":1,"three":4},"SG":{"drive":0,"mid":3,"three":5},"SF":{"drive":2,"mid":2,"three":1},"PF":{"drive":4,"mid":1,"three":-5},"C":{"drive":7,"mid":-2,"three":-12}}'::jsonb->v_pos->>v_shot)::numeric;
  v_boost := coalesce(('{"frostbite":{"drive":3,"mid":3,"three":3},"deeprange":{"three":7},"rimrattler":{"drive":7},"legend":{"mid":4}}'::jsonb->(v_shooter->>'series')->>v_shot)::numeric, 0);
  v_stop := coalesce(('{"frostbite":2,"clamps":6,"legend":2}'::jsonb->>(v_defender->>'series'))::numeric, 0);
  v_guess := v_defense->>'defense' = v_shot;
  v_tired := greatest(0, 55 - (m.stamina->m.ball->>v_i)::numeric) / 55 * .24;
  v_chance := least(.97, greatest(.04,
    case v_shot when 'drive' then .5 when 'mid' then .45 else .32 end
    + ((v_shooter->>'ovr')::numeric + v_fit + v_boost - (v_defender->>'ovr')::numeric - v_stop) * .011
    + case v_timing when 'perfect' then .3 when 'good' then .12 when 'ok' then -.02 else -.2 end
    + case when v_guess then -.2 else .05 end - v_tired));
  if random() < v_chance then v_kind := 'make'; v_points := case v_shot when 'three' then 3 else 2 end; v_next := v_other;
  else
    v_roll := random();
    if v_roll < (case when v_guess then .4 else .12 end) then v_kind := case v_shot when 'drive' then 'block' else 'steal' end; v_next := v_other;
    else
      v_helper := floor(random() * 5)::integer;
      if random() < .24 then v_kind := 'second'; v_next := m.ball; else v_kind := 'miss'; v_next := v_other; end if;
    end if;
  end if;
  select jsonb_object_agg(s.side, (select jsonb_agg(case when s.side = m.ball and e.n - 1 = v_i then greatest(0, e.v::integer - 16) else least(100, e.v::integer + 4) end order by e.n) from jsonb_array_elements_text(m.stamina->s.side) with ordinality e(v, n)))
    into v_stamina from (values ('host'), ('guest')) s(side);
  v_host := m.host_score + case when m.ball = 'host' then v_points else 0 end;
  v_guest := m.guest_score + case when m.ball = 'guest' then v_points else 0 end;
  v_log := m.log || jsonb_build_object('turn', m.turn, 'side', m.ball, 'index', v_i, 'shot', v_shot, 'timing', v_timing, 'defense', v_defense->>'defense', 'kind', v_kind, 'points', v_points, 'helper', v_helper, 'host', v_host, 'guest', v_guest);
  if jsonb_array_length(v_log) > 60 then v_log := v_log - 0; end if;
  update public.vault_matches set host_score = v_host, guest_score = v_guest, stamina = v_stamina, log = v_log,
    ball = v_next, turn = m.turn + 1, turn_started = now(), updated_at = now(),
    status = case when greatest(v_host, v_guest) >= m.target then 'done' else 'live' end,
    winner = case when v_host >= m.target then 'host' when v_guest >= m.target then 'guest' end,
    ended_by = case when greatest(v_host, v_guest) >= m.target then 'score' end where id = p_id;
  delete from public.vault_moves where match_id = p_id and turn <= m.turn;
end $$;

create or replace function public.vault_move(p_id uuid, p_turn integer, p_move jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.vault_matches; v_side text; v_move jsonb;
begin
  select * into m from public.vault_matches where id = p_id for update;
  if not found or auth.uid() is null or auth.uid() not in (m.host, coalesce(m.guest, m.host)) then raise exception 'You are not playing in this game.' using errcode = '42501'; end if;
  if m.status <> 'live' or m.turn <> p_turn then return; end if;
  v_side := case when auth.uid() = m.host then 'host' else 'guest' end;
  if v_side = m.ball then
    if coalesce(p_move->>'index', '') !~ '^[0-4]$' or coalesce(p_move->>'shot', '') not in ('drive','mid','three') or coalesce(p_move->>'timing', '') not in ('perfect','good','ok','bad') then raise exception 'That is not a valid play.'; end if;
    v_move := jsonb_build_object('index', (p_move->>'index')::integer, 'shot', p_move->>'shot', 'timing', p_move->>'timing');
  else
    if coalesce(p_move->>'defense', '') not in ('drive','mid','three') then raise exception 'That is not a valid play.'; end if;
    v_move := jsonb_build_object('defense', p_move->>'defense');
  end if;
  insert into public.vault_moves (match_id, turn, side, move) values (p_id, p_turn, v_side, v_move) on conflict do nothing;
  if m.missed->>v_side <> '0' then update public.vault_matches set missed = jsonb_set(missed, array[v_side], '0') where id = p_id; end if;
  perform public.vault_resolve(p_id);
end $$;

-- After 30 seconds either player can move the game along. Three missed turns in a row lose it.
create or replace function public.vault_nudge(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.vault_matches; v_side text; v_count integer; v_shots text[] := array['drive','mid','three'];
begin
  select * into m from public.vault_matches where id = p_id for update;
  if not found or auth.uid() is null or auth.uid() not in (m.host, coalesce(m.guest, m.host)) then raise exception 'You are not playing in this game.' using errcode = '42501'; end if;
  if m.status <> 'live' or m.turn_started > now() - interval '30 seconds' then return; end if;
  foreach v_side in array array['host','guest'] loop
    if not exists (select 1 from public.vault_moves where match_id = p_id and turn = m.turn and side = v_side) then
      v_count := (m.missed->>v_side)::integer + 1;
      if v_count >= 3 then
        update public.vault_matches set status = 'done', winner = case v_side when 'host' then 'guest' else 'host' end, ended_by = 'timeout', updated_at = now() where id = p_id;
        return;
      end if;
      update public.vault_matches set missed = jsonb_set(missed, array[v_side], to_jsonb(v_count)) where id = p_id;
      insert into public.vault_moves (match_id, turn, side, move) values (p_id, m.turn, v_side,
        case when v_side = m.ball then jsonb_build_object('index', floor(random() * 5)::integer, 'shot', v_shots[1 + floor(random() * 3)::integer], 'timing', 'ok')
        else jsonb_build_object('defense', v_shots[1 + floor(random() * 3)::integer]) end);
    end if;
  end loop;
  perform public.vault_resolve(p_id);
end $$;

create or replace function public.vault_leave(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.vault_matches;
begin
  select * into m from public.vault_matches where id = p_id for update;
  if not found or auth.uid() is null or auth.uid() not in (m.host, coalesce(m.guest, m.host)) then raise exception 'You are not playing in this game.' using errcode = '42501'; end if;
  if m.status = 'waiting' then update public.vault_matches set status = 'cancelled', updated_at = now() where id = p_id;
  elsif m.status = 'live' then update public.vault_matches set status = 'done', winner = case when auth.uid() = m.host then 'guest' else 'host' end, ended_by = 'left', updated_at = now() where id = p_id; end if;
end $$;

revoke all on function public.vault_lineup(uuid) from public, anon, authenticated;
revoke all on function public.vault_resolve(uuid) from public, anon, authenticated;
revoke all on function public.vault_create() from public, anon;
revoke all on function public.vault_join(text) from public, anon;
revoke all on function public.vault_move(uuid,integer,jsonb) from public, anon;
revoke all on function public.vault_nudge(uuid) from public, anon;
revoke all on function public.vault_leave(uuid) from public, anon;
grant execute on function public.vault_create() to authenticated;
grant execute on function public.vault_join(text) to authenticated;
grant execute on function public.vault_move(uuid,integer,jsonb) to authenticated;
grant execute on function public.vault_nudge(uuid) to authenticated;
grant execute on function public.vault_leave(uuid) to authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'vault_matches')
  then alter publication supabase_realtime add table public.vault_matches; end if;
end $$;
