-- 0.15.0. Online games by queue, more live events, tester feedback, app settings.
-- Nothing is deleted: saves, players, leagues, events and past games stay as they are.

-- ---- Online: a queue instead of codes ------------------------------------------------------------
-- A waiting row is a place in the queue. It has to be refreshed every few seconds, so someone who
-- closed the app is never matched. One lock at a time means two people can never both miss each other.
create or replace function public.vault_queue()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_mine public.vault_matches; v_found public.vault_matches; v_cards jsonb; v_name text; v_code text; v_letters text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; v_try integer := 0;
begin
  if not public.has_courtside_early_access() then raise exception 'HardwoodVault is not open to this account.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('courtside-vault-queue'));
  select * into v_mine from public.vault_matches where status = 'live' and v_me in (host, guest) and updated_at > now() - interval '3 minutes' order by updated_at desc limit 1;
  if found then return jsonb_build_object('id', v_mine.id, 'status', 'live'); end if;
  update public.vault_matches set status = 'cancelled', updated_at = now() where status = 'waiting' and updated_at < now() - interval '20 seconds';
  v_cards := public.vault_lineup(v_me);
  v_name := coalesce((select left(display_name, 40) from public.profiles where id = v_me), 'Player');
  select * into v_found from public.vault_matches where status = 'waiting' and host <> v_me order by created_at limit 1 for update;
  if found then
    update public.vault_matches set status = 'cancelled', updated_at = now() where status = 'waiting' and host = v_me;
    update public.vault_matches set guest = v_me, guest_cards = v_cards, guest_name = v_name, status = 'live', ball = 'host', turn = 1, turn_started = now(), updated_at = now() where id = v_found.id;
    return jsonb_build_object('id', v_found.id, 'status', 'live');
  end if;
  select * into v_mine from public.vault_matches where status = 'waiting' and host = v_me order by created_at limit 1;
  if found then
    update public.vault_matches set host_cards = v_cards, host_name = v_name, updated_at = now() where id = v_mine.id;
    return jsonb_build_object('id', v_mine.id, 'status', 'waiting');
  end if;
  delete from public.vault_matches where status in ('done','cancelled') and updated_at < now() - interval '14 days';
  loop
    v_try := v_try + 1;
    select string_agg(substr(v_letters, 1 + floor(random() * 32)::integer, 1), '') into v_code from generate_series(1, 6);
    begin
      insert into public.vault_matches (code, host, host_name, host_cards) values (v_code, v_me, v_name, v_cards) returning * into v_mine;
      return jsonb_build_object('id', v_mine.id, 'status', 'waiting');
    exception when unique_violation then if v_try >= 5 then raise; end if; end;
  end loop;
end $$;

create or replace function public.vault_queue_status()
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when public.has_courtside_early_access() then jsonb_build_object(
    'searching', (select count(*) from public.vault_matches where status = 'waiting' and host <> auth.uid() and updated_at > now() - interval '20 seconds'),
    'playing', (select count(*) from public.vault_matches where status = 'live' and updated_at > now() - interval '3 minutes')) end;
$$;

-- Each round both players run one live possession against the other's five. The app reports the shot
-- (who, where, how it was released, how closely it was guarded); this decides whether it goes in.
create or replace function public.vault_close_round(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.vault_matches; h jsonb; g jsonb; v_host integer; v_guest integer; v_log jsonb;
begin
  select * into m from public.vault_matches where id = p_id for update;
  if m.status <> 'live' then return; end if;
  select move into h from public.vault_moves where match_id = p_id and turn = m.turn and side = 'host';
  select move into g from public.vault_moves where match_id = p_id and turn = m.turn and side = 'guest';
  if coalesce((h->>'done')::boolean, false) is not true or coalesce((g->>'done')::boolean, false) is not true then return; end if;
  v_host := m.host_score + (h->>'points')::integer; v_guest := m.guest_score + (g->>'points')::integer;
  v_log := m.log || jsonb_build_object('turn', m.turn, 'host', h - 'done' - 'shots', 'guest', g - 'done' - 'shots', 'host_score', v_host, 'guest_score', v_guest);
  if jsonb_array_length(v_log) > 60 then v_log := v_log - 0; end if;
  update public.vault_matches set host_score = v_host, guest_score = v_guest, log = v_log, turn = m.turn + 1, turn_started = now(), updated_at = now(),
    status = case when greatest(v_host, v_guest) >= m.target and v_host <> v_guest then 'done' else 'live' end,
    winner = case when greatest(v_host, v_guest) >= m.target and v_host <> v_guest then case when v_host > v_guest then 'host' else 'guest' end end,
    ended_by = case when greatest(v_host, v_guest) >= m.target and v_host <> v_guest then 'score' end where id = p_id;
  delete from public.vault_moves where match_id = p_id and turn <= m.turn;
end $$;

create or replace function public.vault_shoot(p_id uuid, p_turn integer, p_shot jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare m public.vault_matches; v_side text; v_row jsonb; v_card jsonb; v_pos text; v_zone text := p_shot->>'zone'; v_timing text := p_shot->>'timing'; v_shots integer; v_skill numeric; v_far numeric; v_contest numeric; v_chance numeric; v_made boolean; v_points integer;
begin
  select * into m from public.vault_matches where id = p_id for update;
  if not found or auth.uid() is null or auth.uid() not in (m.host, coalesce(m.guest, m.host)) then raise exception 'You are not playing in this game.' using errcode = '42501'; end if;
  if m.status <> 'live' or m.turn <> p_turn then raise exception 'That round is already over.'; end if;
  if coalesce(p_shot->>'index', '') !~ '^[0-4]$' or coalesce(v_zone, '') not in ('rim','mid','three') or coalesce(v_timing, '') not in ('perfect','good','ok','bad')
    or coalesce(p_shot->>'contest', '') !~ '^[0-9]+(\.[0-9]+)?$' or coalesce(p_shot->>'far', '') !~ '^[0-9]+(\.[0-9]+)?$' then raise exception 'That is not a valid shot.'; end if;
  if m.turn_started > now() - interval '1 second' then raise exception 'That was too fast to be a real shot.'; end if;
  v_side := case when auth.uid() = m.host then 'host' else 'guest' end;
  select move into v_row from public.vault_moves where match_id = p_id and turn = p_turn and side = v_side;
  v_shots := coalesce((v_row->>'shots')::integer, 0);
  if coalesce((v_row->>'done')::boolean, false) or v_shots >= 4 then raise exception 'Your possession is already over.'; end if;
  v_card := case v_side when 'host' then m.host_cards else m.guest_cards end -> (p_shot->>'index')::integer;
  v_pos := case v_card->>'position' when 'G' then 'SG' when 'F' then 'SF' else v_card->>'position' end;
  -- The same numbers as skillsOf and makeChance in src/lib/court.js.
  v_skill := (v_card->>'ovr')::numeric
    + ('{"PG":{"rim":0,"mid":1,"three":4},"SG":{"rim":1,"mid":3,"three":5},"SF":{"rim":2,"mid":2,"three":1},"PF":{"rim":4,"mid":1,"three":-5},"C":{"rim":7,"mid":-2,"three":-12}}'::jsonb->v_pos->>v_zone)::numeric
    + coalesce(('{"frostbite":{"rim":3,"mid":3,"three":3},"deeprange":{"three":7},"rimrattler":{"rim":7},"legend":{"mid":4}}'::jsonb->(v_card->>'series')->>v_zone)::numeric, 0);
  v_far := least(45, (p_shot->>'far')::numeric); v_contest := least(1.15, (p_shot->>'contest')::numeric);
  v_chance := least(case when v_timing = 'perfect' and v_contest < .35 then .99 else .95 end, greatest(.03,
    case v_zone when 'rim' then .6 - greatest(0, v_far - 3) * .03 when 'three' then .45 - greatest(0, v_far - 25) * .03 else .56 - greatest(0, v_far - 12) * .006 end
    + (v_skill - 80) * .0085
    + case v_timing when 'perfect' then .27 when 'good' then .1 when 'ok' then -.05 else -.22 end
    - v_contest * case when v_zone = 'rim' then .42 else .33 end));
  v_made := random() < v_chance; v_points := case when not v_made then 0 when v_zone = 'three' then 3 else 2 end;
  insert into public.vault_moves (match_id, turn, side, move) values (p_id, p_turn, v_side,
    jsonb_build_object('shots', v_shots + 1, 'done', v_made, 'points', v_points, 'kind', case when v_made then 'make' else 'miss' end, 'zone', v_zone, 'index', (p_shot->>'index')::integer, 'name', v_card->>'name'))
    on conflict (match_id, turn, side) do update set move = excluded.move;
  if m.missed->>v_side <> '0' then update public.vault_matches set missed = jsonb_set(missed, array[v_side], '0') where id = p_id; end if;
  if v_made then perform public.vault_close_round(p_id); end if;
  return jsonb_build_object('made', v_made, 'points', v_points);
end $$;

-- The possession ended without a basket.
create or replace function public.vault_end(p_id uuid, p_turn integer, p_kind text)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.vault_matches; v_side text;
begin
  select * into m from public.vault_matches where id = p_id for update;
  if not found or auth.uid() is null or auth.uid() not in (m.host, coalesce(m.guest, m.host)) then raise exception 'You are not playing in this game.' using errcode = '42501'; end if;
  if m.status <> 'live' or m.turn <> p_turn then return; end if;
  v_side := case when auth.uid() = m.host then 'host' else 'guest' end;
  insert into public.vault_moves (match_id, turn, side, move) values (p_id, p_turn, v_side,
    jsonb_build_object('shots', 0, 'done', true, 'points', 0, 'kind', case when p_kind in ('turnover','steal','rebound','block') then p_kind else 'stop' end))
    on conflict (match_id, turn, side) do update set move = public.vault_moves.move || jsonb_build_object('done', true, 'kind', excluded.move->>'kind') where not coalesce((public.vault_moves.move->>'done')::boolean, false);
  if m.missed->>v_side <> '0' then update public.vault_matches set missed = jsonb_set(missed, array[v_side], '0') where id = p_id; end if;
  perform public.vault_close_round(p_id);
end $$;

-- A round that runs past 45 seconds is closed for whoever has not finished. Three in a row lose the game.
create or replace function public.vault_nudge(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.vault_matches; v_side text; v_count integer;
begin
  select * into m from public.vault_matches where id = p_id for update;
  if not found or auth.uid() is null or auth.uid() not in (m.host, coalesce(m.guest, m.host)) then raise exception 'You are not playing in this game.' using errcode = '42501'; end if;
  if m.status <> 'live' or m.turn_started > now() - interval '45 seconds' then return; end if;
  foreach v_side in array array['host','guest'] loop
    if not exists (select 1 from public.vault_moves where match_id = p_id and turn = m.turn and side = v_side and (move->>'done')::boolean) then
      v_count := (m.missed->>v_side)::integer + 1;
      if v_count >= 3 then
        update public.vault_matches set status = 'done', winner = case v_side when 'host' then 'guest' else 'host' end, ended_by = 'timeout', updated_at = now() where id = p_id;
        return;
      end if;
      update public.vault_matches set missed = jsonb_set(missed, array[v_side], to_jsonb(v_count)) where id = p_id;
      insert into public.vault_moves (match_id, turn, side, move) values (p_id, m.turn, v_side, '{"shots":0,"done":true,"points":0,"kind":"late"}')
        on conflict (match_id, turn, side) do update set move = public.vault_moves.move || '{"done":true,"kind":"late"}';
    end if;
  end loop;
  perform public.vault_close_round(p_id);
end $$;

revoke all on function public.vault_close_round(uuid) from public, anon, authenticated;
revoke all on function public.vault_queue(), public.vault_queue_status(), public.vault_shoot(uuid,integer,jsonb), public.vault_end(uuid,integer,text) from public, anon;
grant execute on function public.vault_queue(), public.vault_queue_status(), public.vault_shoot(uuid,integer,jsonb), public.vault_end(uuid,integer,text) to authenticated;
-- Codes are retired. The old functions stay in the database but nobody can call them.
revoke all on function public.vault_create(), public.vault_join(text), public.vault_move(uuid,integer,jsonb) from public, anon, authenticated;

-- ---- More live events ----------------------------------------------------------------------------------
alter table public.live_events drop constraint if exists live_events_kind_check;
alter table public.live_events add constraint live_events_kind_check check (kind in ('odds','pack','credits','message','mod','fx','double'));
drop policy if exists "Live events reach the people they are for" on public.live_events;
create policy "Live events reach the people they are for" on public.live_events for select to authenticated
  using ((kind in ('message','fx') and starts_at > now() - interval '2 days') or (select public.has_courtside_early_access()));

create or replace function public.start_live_event(p_kind text, p_payload jsonb, p_minutes integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_payload jsonb; v_id uuid; v_number numeric;
begin
  if not public.is_courtside_developer() then raise exception 'Only developers can start live events.' using errcode = '42501'; end if;
  if p_minutes is null or p_minutes < 1 or p_minutes > 1440 then raise exception 'Choose a length between 1 minute and 24 hours.'; end if;
  if p_kind = 'odds' then
    v_number := (p_payload->>'multiplier')::numeric;
    if v_number is null or v_number <= 1 or v_number > 5 then raise exception 'The odds boost must be more than 1x and at most 5x.'; end if;
    v_payload := jsonb_build_object('multiplier', v_number);
  elsif p_kind = 'double' then
    v_number := (p_payload->>'multiplier')::numeric;
    if v_number is null or v_number not in (2, 3, 5) then raise exception 'Choose 2x, 3x or 5x credits.'; end if;
    v_payload := jsonb_build_object('multiplier', v_number);
  elsif p_kind = 'mod' then
    if coalesce(p_payload->>'mod','') not in ('bighead','moon','turbo','fourpoint','hothand') then raise exception 'Choose a game twist.'; end if;
    v_payload := jsonb_build_object('mod', p_payload->>'mod');
  elsif p_kind = 'fx' then
    if coalesce(p_payload->>'fx','') not in ('confetti','ballrain','disco','quake','blizzard') then raise exception 'Choose a screen effect.'; end if;
    if p_minutes > 10 then raise exception 'Screen effects can run for up to 10 minutes.'; end if;
    v_payload := jsonb_build_object('fx', p_payload->>'fx');
  elsif p_kind = 'pack' then
    v_number := (p_payload->>'quantity')::numeric;
    if coalesce(p_payload->>'pack','') !~ '^[a-z0-9]{2,30}$' then raise exception 'Choose a pack.'; end if;
    if v_number is null or v_number <> trunc(v_number) or v_number < 1 or v_number > 10 then raise exception 'Give between 1 and 10 packs.'; end if;
    v_payload := jsonb_build_object('pack', p_payload->>'pack', 'quantity', v_number::int);
  elsif p_kind = 'credits' then
    v_number := (p_payload->>'amount')::numeric;
    if v_number is null or v_number <> trunc(v_number) or v_number < 1 or v_number > 100000 then raise exception 'Give between 1 and 100,000 credits.'; end if;
    v_payload := jsonb_build_object('amount', v_number::int);
  elsif p_kind = 'message' then
    if char_length(trim(coalesce(p_payload->>'text',''))) not between 1 and 200 then raise exception 'Write a message of up to 200 characters.'; end if;
    v_payload := jsonb_build_object('text', trim(p_payload->>'text'));
  else raise exception 'Unknown event type.'; end if;
  -- One boost, one credit multiplier and one of each twist or effect at a time.
  if p_kind in ('odds','double') or p_kind in ('mod','fx') then
    update public.live_events set stopped_at = now(), stopped_by = auth.uid() where kind = p_kind and stopped_at is null and ends_at > now() and (p_kind in ('odds','double') or payload = v_payload);
  end if;
  insert into public.live_events (kind, payload, ends_at, created_by) values (p_kind, v_payload, now() + make_interval(mins => p_minutes), auth.uid()) returning id into v_id;
  return v_id;
end $$;
create or replace function public.stop_all_live_events()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  if not public.is_courtside_developer() then raise exception 'Only developers can stop live events.' using errcode = '42501'; end if;
  update public.live_events set stopped_at = now(), stopped_by = auth.uid() where stopped_at is null and ends_at > now();
  get diagnostics v_count = row_count; return v_count;
end $$;
revoke all on function public.stop_all_live_events() from public, anon;
grant execute on function public.stop_all_live_events() to authenticated;

-- ---- Feedback from testers -----------------------------------------------------------------------------------
create table if not exists public.tester_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Tester',
  kind text not null check (kind in ('bug','idea','love')),
  body text not null check (char_length(body) between 3 and 1000),
  page text not null default '' check (char_length(page) <= 40),
  app_version text not null default '' check (char_length(app_version) <= 20),
  status text not null default 'new' check (status in ('new','seen','fixed')),
  created_at timestamptz not null default now()
);
create index if not exists tester_feedback_created_idx on public.tester_feedback (created_at desc);
create index if not exists tester_feedback_user_idx on public.tester_feedback (user_id);
alter table public.tester_feedback enable row level security;
revoke all on table public.tester_feedback from public, anon, authenticated;
grant select on table public.tester_feedback to authenticated;
grant select on table public.tester_feedback to service_role;
drop policy if exists "People see their own feedback and developers see all" on public.tester_feedback;
create policy "People see their own feedback and developers see all" on public.tester_feedback for select to authenticated
  using ((select auth.uid()) = user_id or (select public.is_courtside_developer()));
create or replace function public.send_feedback(p_kind text, p_body text, p_page text, p_version text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.has_courtside_early_access() then raise exception 'Feedback is open to testers.' using errcode = '42501'; end if;
  if (select count(*) from public.tester_feedback where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 20 then raise exception 'That is a lot of notes. Try again in an hour.'; end if;
  insert into public.tester_feedback (user_id, name, kind, body, page, app_version)
    values (auth.uid(), coalesce((select left(display_name, 40) from public.profiles where id = auth.uid()), 'Tester'), p_kind, left(trim(p_body), 1000), left(coalesce(p_page,''), 40), left(coalesce(p_version,''), 20)) returning id into v_id;
  return v_id;
end $$;
create or replace function public.mark_feedback(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_courtside_developer() then raise exception 'Only developers can do that.' using errcode = '42501'; end if;
  update public.tester_feedback set status = p_status where id = p_id;
end $$;
revoke all on function public.send_feedback(text,text,text,text), public.mark_feedback(uuid,text) from public, anon;
grant execute on function public.send_feedback(text,text,text,text), public.mark_feedback(uuid,text) to authenticated;

-- ---- App settings. Only public values belong here, never a secret. ------------------------------------------------
create table if not exists public.app_settings (key text primary key check (key in ('dropbox_app_key')), value text not null check (value ~ '^[a-z0-9]{8,40}$'), updated_at timestamptz not null default now());
alter table public.app_settings enable row level security;
revoke all on table public.app_settings from public, anon, authenticated;
grant select on table public.app_settings to authenticated;
drop policy if exists "Signed-in people can read app settings" on public.app_settings;
create policy "Signed-in people can read app settings" on public.app_settings for select to authenticated using (true);
create or replace function public.set_app_setting(p_key text, p_value text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_courtside_developer() then raise exception 'Only developers can change settings.' using errcode = '42501'; end if;
  insert into public.app_settings (key, value) values (p_key, p_value) on conflict (key) do update set value = excluded.value, updated_at = now();
end $$;
revoke all on function public.set_app_setting(text,text) from public, anon;
grant execute on function public.set_app_setting(text,text) to authenticated;
