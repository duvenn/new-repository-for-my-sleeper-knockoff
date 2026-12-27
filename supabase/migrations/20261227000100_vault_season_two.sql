-- HardwoodVault season 2. Everyone starts fresh in a new save slot. Season 1 saves stay where they are, in slot 'main',
-- and nothing here reads, changes or deletes them.

-- The five cards you bring online. They come from the season 2 save now, and carry the card's version id ("lebronjames-2010")
-- so both devices can look up the same season. A lineup can't use one player twice.
create or replace function public.vault_lineup(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_save jsonb; v_slot text; v_card jsonb; v_out jsonb := '[]'; v_ovr integer; v_photo text; v_names text[] := '{}'; v_name text;
begin
  select save_state into v_save from public.myteam_saves where user_id = p_user and save_slot = 'season2';
  if v_save is null then raise exception 'Open HardwoodVault and get your new cards first.'; end if;
  foreach v_slot in array array['PG','SG','SF','PF','C'] loop
    select c into v_card from jsonb_array_elements(case when jsonb_typeof(v_save->'collection') = 'array' then v_save->'collection' else '[]'::jsonb end) c
      where c->>'id' = v_save->'lineup'->>v_slot limit 1;
    if v_card is null then raise exception 'Fill all five lineup spots first.'; end if;
    v_ovr := least(99, greatest(55, coalesce(nullif(regexp_replace(coalesce(v_card->>'ovr',''), '[^0-9.].*$', ''), '')::numeric, 65)))::integer;
    v_photo := v_card->'player'->>'headshotUrl';
    v_name := left(coalesce(v_card->'player'->>'name', v_slot), 60);
    if v_name = any (v_names) then raise exception 'You can only start one version of %.', v_name; end if;
    v_names := v_names || v_name;
    v_out := v_out || jsonb_build_object(
      'name', v_name, 'slot', v_slot,
      'position', case when v_card->'player'->>'position' in ('PG','SG','SF','PF','C') then v_card->'player'->>'position' else v_slot end,
      'team', left(coalesce(v_card->'player'->>'team', ''), 4), 'ovr', v_ovr,
      'v', case when v_card->>'v' ~ '^[a-z0-9]{2,50}-[0-9]{4}$' then v_card->>'v' end,
      'series', case when v_card->>'series' in ('frostbite','deeprange','rimrattler','clamps','general','glass','burner') then v_card->>'series' end,
      'photo', case when v_photo ~ '^https://(a\.espncdn\.com|cdn\.nba\.com)/[A-Za-z0-9/_.-]+$' then left(v_photo, 200) end);
    v_card := null;
  end loop;
  return v_out;
end $$;

-- Three more game twists and two more screen effects for the party board.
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
    if coalesce(p_payload->>'mod','') not in ('bighead','moon','turbo','fourpoint','hothand','ice','tiny','hurry') then raise exception 'Choose a game twist.'; end if;
    v_payload := jsonb_build_object('mod', p_payload->>'mod');
  elsif p_kind = 'fx' then
    if coalesce(p_payload->>'fx','') not in ('confetti','ballrain','disco','quake','blizzard','fireworks','cards') then raise exception 'Choose a screen effect.'; end if;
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
