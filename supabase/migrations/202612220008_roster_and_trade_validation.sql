-- Server validates lineup eligibility and moves a conflicting starter to BN atomically.
create or replace function public.set_roster_slot(p_roster_entry_id uuid,p_slot text)
returns uuid language plpgsql security definer set search_path=public
as $$
declare v_entry public.roster_entries%rowtype;v_position text;v_limit integer;v_count integer;v_existing uuid;
begin
 if p_slot not in ('PG','SG','SF','PF','C','G','F','UTIL','BN','IR') then raise exception 'Invalid roster slot.';end if;
 select * into v_entry from public.roster_entries where id=p_roster_entry_id for update;
 if not found or v_entry.user_id<>auth.uid() then raise exception 'Roster entry not found or not owned by you.';end if;
 if v_entry.player_id is not null then select position into v_position from public.players where id=v_entry.player_id;
 else select position into v_position from public.myplayers where id=v_entry.custom_player_id and league_id=v_entry.league_id and user_id=v_entry.user_id;end if;
 if p_slot='PG' and v_position<>'PG' or p_slot='SG' and v_position<>'SG' or p_slot='SF' and v_position<>'SF' or p_slot='PF' and v_position<>'PF' or p_slot='C' and v_position<>'C' or p_slot='G' and v_position not in ('PG','SG') or p_slot='F' and v_position not in ('SF','PF') then
  raise exception 'Player is not eligible for this slot.';
 end if;
 if p_slot in ('PG','SG','SF','PF','C','G','F') then
  select id into v_existing from public.roster_entries where league_id=v_entry.league_id and user_id=v_entry.user_id and slot=p_slot and id<>p_roster_entry_id limit 1 for update;
  if v_existing is not null then update public.roster_entries set slot='BN' where id=v_existing;end if;
 elsif p_slot='UTIL' then
  select count(*) into v_count from public.roster_entries where league_id=v_entry.league_id and user_id=v_entry.user_id and slot='UTIL' and id<>p_roster_entry_id;
  if v_count>=2 then select id into v_existing from public.roster_entries where league_id=v_entry.league_id and user_id=v_entry.user_id and slot='UTIL' and id<>p_roster_entry_id order by acquired_at limit 1 for update;update public.roster_entries set slot='BN' where id=v_existing;end if;
 end if;
 update public.roster_entries set slot=p_slot where id=p_roster_entry_id;
 return p_roster_entry_id;
end;
$$;
grant execute on function public.set_roster_slot(uuid,text) to authenticated;

-- Trades remain atomic, and a deal cannot silently overfill a roster.
create or replace function public.apply_trade_assets(p_trade_id uuid)
returns void language plpgsql security definer set search_path=public
as $$
declare v_trade public.trades%rowtype;v_user uuid;v_count integer;v_limit integer;
begin
 select * into v_trade from public.trades where id=p_trade_id for update;
 update public.roster_entries r set user_id=a.to_user_id from public.trade_assets a
 where a.trade_id=p_trade_id and r.league_id=v_trade.league_id and r.user_id=a.from_user_id
 and ((a.player_id is not null and r.player_id=a.player_id) or (a.custom_player_id is not null and r.custom_player_id=a.custom_player_id));
 update public.draft_picks p set user_id=a.to_user_id from public.trade_assets a
 where a.trade_id=p_trade_id and a.draft_pick_id=p.id;
 update public.future_draft_picks p set current_owner_id=a.to_user_id from public.trade_assets a
 where a.trade_id=p_trade_id and a.future_pick_id=p.id;
 for v_user in select user_id from public.trade_participants where trade_id=p_trade_id loop
  select count(*) into v_count from public.roster_entries where league_id=v_trade.league_id and user_id=v_user;
  select coalesce((settings->>'rosterSize')::integer,16) into v_limit from public.leagues where id=v_trade.league_id;
  if v_count>v_limit then raise exception 'Trade would exceed roster size for a participant.';end if;
 end loop;
end;
$$;
