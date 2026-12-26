-- 0.17.0. HardwoodVault online becomes one shared game: both players on the same floor at the same time.
-- Nothing is deleted. Finished games, cards and saves stay as they are.
alter table public.vault_matches add column if not exists mode text not null default 'rounds';
alter table public.vault_matches add column if not exists host_seen timestamptz;
alter table public.vault_matches add column if not exists guest_seen timestamptz;
alter table public.vault_matches add column if not exists final jsonb not null default '{}';
alter table public.vault_matches drop constraint if exists vault_matches_mode_check;
alter table public.vault_matches add constraint vault_matches_mode_check check (mode in ('rounds','live'));

-- The old round-by-round queue closes, so nobody on an older page is matched into the new kind of game.
create or replace function public.vault_queue()
returns jsonb language plpgsql security definer set search_path = '' as $$
begin raise exception 'Online games were rebuilt. Refresh the page to play.'; end $$;
revoke all on function public.vault_shoot(uuid,integer,jsonb), public.vault_end(uuid,integer,text), public.vault_nudge(uuid) from public, anon, authenticated;

-- A waiting row is a place in the queue, refreshed every few seconds while the search screen is open.
create or replace function public.vault_play()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_mine public.vault_matches; v_found public.vault_matches; v_cards jsonb; v_name text; v_code text; v_letters text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; v_try integer := 0;
begin
  if not public.has_courtside_early_access() then raise exception 'HardwoodVault is not open to this account.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('courtside-vault-queue'));
  select * into v_mine from public.vault_matches where status = 'live' and mode = 'live' and v_me in (host, guest) and updated_at > now() - interval '45 seconds' order by updated_at desc limit 1;
  if found then return jsonb_build_object('id', v_mine.id, 'status', 'live'); end if;
  update public.vault_matches set status = 'cancelled', updated_at = now()
    where (status = 'waiting' and updated_at < now() - interval '20 seconds') or (status = 'live' and updated_at < now() - interval '10 minutes');
  v_cards := public.vault_lineup(v_me);
  v_name := coalesce((select left(display_name, 40) from public.profiles where id = v_me), 'Player');
  select * into v_found from public.vault_matches where status = 'waiting' and mode = 'live' and host <> v_me order by created_at limit 1 for update;
  if found then
    update public.vault_matches set status = 'cancelled', updated_at = now() where status = 'waiting' and host = v_me;
    update public.vault_matches set guest = v_me, guest_cards = v_cards, guest_name = v_name, status = 'live', turn_started = now(), host_seen = now(), guest_seen = now(), updated_at = now() where id = v_found.id;
    return jsonb_build_object('id', v_found.id, 'status', 'live');
  end if;
  select * into v_mine from public.vault_matches where status = 'waiting' and mode = 'live' and host = v_me order by created_at limit 1;
  if found then
    update public.vault_matches set host_cards = v_cards, host_name = v_name, updated_at = now() where id = v_mine.id;
    return jsonb_build_object('id', v_mine.id, 'status', 'waiting');
  end if;
  delete from public.vault_matches where status in ('done','cancelled') and updated_at < now() - interval '14 days';
  loop
    v_try := v_try + 1;
    select string_agg(substr(v_letters, 1 + floor(random() * 32)::integer, 1), '') into v_code from generate_series(1, 6);
    begin
      insert into public.vault_matches (code, host, host_name, host_cards, mode) values (v_code, v_me, v_name, v_cards, 'live') returning * into v_mine;
      return jsonb_build_object('id', v_mine.id, 'status', 'waiting');
    exception when unique_violation then if v_try >= 5 then raise; end if; end;
  end loop;
end $$;

create or replace function public.vault_seat(m public.vault_matches)
returns text language sql stable set search_path = '' as $$ select case auth.uid() when m.host then 'host' when m.guest then 'guest' end $$;

-- "I'm still here", from both players every few seconds. The score shown in the list of live games comes from the first player.
create or replace function public.vault_beat(p_id uuid, p_host integer, p_guest integer)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.vault_matches; v_seat text;
begin
  select * into m from public.vault_matches where id = p_id for update;
  v_seat := public.vault_seat(m);
  if v_seat is null then raise exception 'You are not playing in this game.' using errcode = '42501'; end if;
  if m.status <> 'live' or m.mode <> 'live' then return; end if;
  if v_seat = 'guest' then update public.vault_matches set guest_seen = now(), updated_at = now() where id = p_id; return; end if;
  -- A score only goes up, and no faster than people can score.
  if p_host >= m.host_score and p_guest >= m.guest_score and greatest(p_host, p_guest) <= m.target + 3 and p_host + p_guest <= 6 + extract(epoch from now() - m.turn_started) / 2 then
    update public.vault_matches set host_seen = now(), updated_at = now(), host_score = p_host, guest_score = p_guest where id = p_id;
  else update public.vault_matches set host_seen = now(), updated_at = now() where id = p_id; end if;
end $$;

-- Both players report the final score and it counts when they agree. If one of them is gone, the other's report stands.
create or replace function public.vault_finish(p_id uuid, p_host integer, p_guest integer)
returns text language plpgsql security definer set search_path = '' as $$
declare m public.vault_matches; v_seat text; v_other text; v_final jsonb; v_seen timestamptz;
begin
  select * into m from public.vault_matches where id = p_id for update;
  v_seat := public.vault_seat(m);
  if v_seat is null then raise exception 'You are not playing in this game.' using errcode = '42501'; end if;
  if m.status <> 'live' or m.mode <> 'live' then return m.status; end if;
  if p_host is null or p_guest is null or least(p_host, p_guest) < 0 or greatest(p_host, p_guest) < m.target or greatest(p_host, p_guest) > m.target + 3 or least(p_host, p_guest) >= m.target
    or p_host + p_guest > 6 + extract(epoch from now() - m.turn_started) / 2 then raise exception 'That is not a finished game.'; end if;
  v_other := case v_seat when 'host' then 'guest' else 'host' end;
  v_final := m.final || jsonb_build_object(v_seat, jsonb_build_array(p_host, p_guest));
  v_seen := case v_other when 'host' then m.host_seen else m.guest_seen end;
  if v_final ? v_other and v_final->v_other <> v_final->v_seat then
    update public.vault_matches set status = 'cancelled', final = v_final, updated_at = now() where id = p_id; return 'cancelled';
  end if;
  if v_final ? v_other or coalesce(v_seen, m.turn_started) < now() - interval '15 seconds' then
    update public.vault_matches set status = 'done', final = v_final, host_score = p_host, guest_score = p_guest, winner = case when p_host > p_guest then 'host' else 'guest' end, ended_by = 'score', updated_at = now() where id = p_id;
    return 'done';
  end if;
  update public.vault_matches set final = v_final, host_seen = case v_seat when 'host' then now() else host_seen end, guest_seen = case v_seat when 'guest' then now() else guest_seen end, updated_at = now() where id = p_id;
  return 'live';
end $$;

-- The other player has been gone for 20 seconds.
create or replace function public.vault_claim(p_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare m public.vault_matches; v_seat text;
begin
  select * into m from public.vault_matches where id = p_id for update;
  v_seat := public.vault_seat(m);
  if v_seat is null then raise exception 'You are not playing in this game.' using errcode = '42501'; end if;
  if m.status <> 'live' or m.mode <> 'live' then return m.status; end if;
  if coalesce(case v_seat when 'host' then m.guest_seen else m.host_seen end, m.turn_started) > now() - interval '20 seconds' then return 'live'; end if;
  update public.vault_matches set status = 'done', winner = v_seat, ended_by = 'timeout', updated_at = now() where id = p_id;
  return 'done';
end $$;

-- Leaving a game that never got going costs nobody anything.
create or replace function public.vault_leave(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.vault_matches; v_seat text;
begin
  select * into m from public.vault_matches where id = p_id for update;
  v_seat := public.vault_seat(m);
  if v_seat is null then raise exception 'You are not playing in this game.' using errcode = '42501'; end if;
  if m.status = 'waiting' or (m.status = 'live' and m.mode = 'live' and m.host_score + m.guest_score = 0 and m.turn_started > now() - interval '30 seconds') then update public.vault_matches set status = 'cancelled', updated_at = now() where id = p_id;
  elsif m.status = 'live' then update public.vault_matches set status = 'done', winner = case v_seat when 'host' then 'guest' else 'host' end, ended_by = 'left', updated_at = now() where id = p_id; end if;
end $$;

-- Who may listen to a game, and who may speak in it. Topics look like vault:<game id>.
create or replace function public.vault_channel(p_topic text, p_play boolean)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_topic is null or p_topic !~ '^vault:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
  if not p_play then return public.has_courtside_early_access() and exists (select 1 from public.vault_matches where id = substr(p_topic, 7)::uuid and mode = 'live'); end if;
  return exists (select 1 from public.vault_matches where id = substr(p_topic, 7)::uuid and mode = 'live' and status = 'live' and auth.uid() in (host, guest));
end $$;
drop policy if exists "Early access can follow online games" on realtime.messages;
create policy "Early access can follow online games" on realtime.messages for select to authenticated
  using (realtime.messages.extension = 'broadcast' and (select public.vault_channel((select realtime.topic()), false)));
drop policy if exists "Players play in their own online game" on realtime.messages;
create policy "Players play in their own online game" on realtime.messages for insert to authenticated
  with check (realtime.messages.extension = 'broadcast' and (select public.vault_channel((select realtime.topic()), true)));

revoke all on function public.vault_seat(public.vault_matches) from public, anon, authenticated;
revoke all on function public.vault_play(), public.vault_beat(uuid,integer,integer), public.vault_finish(uuid,integer,integer), public.vault_claim(uuid), public.vault_channel(text,boolean) from public, anon;
grant execute on function public.vault_play(), public.vault_beat(uuid,integer,integer), public.vault_finish(uuid,integer,integer), public.vault_claim(uuid), public.vault_channel(text,boolean) to authenticated;
