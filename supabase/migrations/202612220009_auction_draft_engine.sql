-- Auction draft nomination, bidding and timer close.
create table if not exists public.auction_bids(
 id uuid primary key default gen_random_uuid(),
 draft_id uuid not null references public.drafts(id) on delete cascade,
 league_id uuid not null references public.leagues(id) on delete cascade,
 player_id text not null references public.players(id),
 user_id uuid not null references public.profiles(id),
 amount integer not null check(amount>0),
 created_at timestamptz not null default now()
);
create index if not exists auction_bids_player_idx on public.auction_bids(draft_id,player_id,created_at desc);
alter table public.auction_bids enable row level security;
create policy auction_bids_select_members on public.auction_bids for select to authenticated using(public.is_league_member(league_id));
revoke insert,update,delete on public.auction_bids from authenticated;

create or replace function public.nominate_auction_player(p_league_id uuid,p_player_id text,p_opening_bid integer default 1)
returns uuid language plpgsql security definer set search_path=public
as $$
declare d public.drafts%rowtype;v_n integer;v_round integer;v_index integer;v_order integer;v_nominator uuid;v_budget integer;v_id uuid;
begin
 if not public.is_league_member(p_league_id) then raise exception 'League membership required.';end if;
 select * into d from public.drafts where league_id=p_league_id for update;
 if not found or d.status<>'live' or d.draft_type<>'auction' then raise exception 'Auction draft is not live.';end if;
 if d.nominated_player_id is not null then raise exception 'An auction is already open.';end if;
 if d.deadline is null or d.deadline<now() then raise exception 'Nomination timer expired; autopick will nominate.';end if;
 select count(*) into v_n from public.league_members where league_id=p_league_id;
 v_round:=d.current_pick/v_n+1;v_index:=d.current_pick%v_n;v_order:=v_index+1;
 select user_id into v_nominator from public.league_members where league_id=p_league_id order by created_at,user_id offset(v_order-1) limit 1;
 if auth.uid()<>v_nominator then raise exception 'It is not your nomination turn.';end if;
 if exists(select 1 from public.roster_entries where league_id=p_league_id and player_id=p_player_id) then raise exception 'Player is already rostered.';end if;
 select auction_budget into v_budget from public.league_members where league_id=p_league_id and user_id=auth.uid();
 if p_opening_bid<1 or p_opening_bid>v_budget then raise exception 'Opening bid exceeds your budget.';end if;
 insert into public.auction_bids(draft_id,league_id,player_id,user_id,amount) values(d.id,p_league_id,p_player_id,auth.uid(),p_opening_bid) returning id into v_id;
 update public.drafts set nominated_player_id=p_player_id,nomination_bid=p_opening_bid,nominated_by=auth.uid(),deadline=now()+make_interval(secs=>pick_timer_seconds),updated_at=now() where id=d.id;
 return v_id;
end;
$$;

create or replace function public.place_auction_bid(p_league_id uuid,p_amount integer)
returns integer language plpgsql security definer set search_path=public
as $$
declare d public.drafts%rowtype;v_budget integer;v_highest integer;v_player text;
begin
 if not public.is_league_member(p_league_id) then raise exception 'League membership required.';end if;
 select * into d from public.drafts where league_id=p_league_id for update;
 if not found or d.status<>'live' or d.draft_type<>'auction' or d.nominated_player_id is null then raise exception 'No live auction nomination.';end if;
 if d.deadline is null or d.deadline<=now() then raise exception 'Auction timer expired.';end if;
 select auction_budget into v_budget from public.league_members where league_id=p_league_id and user_id=auth.uid() for update;
 select coalesce(max(amount),0) into v_highest from public.auction_bids where draft_id=d.id and player_id=d.nominated_player_id;
 if p_amount<=v_highest then raise exception 'Your bid must beat the current high bid.';end if;
 if p_amount>v_budget then raise exception 'Bid exceeds your remaining auction budget.';end if;
 insert into public.auction_bids(draft_id,league_id,player_id,user_id,amount) values(d.id,p_league_id,d.nominated_player_id,auth.uid(),p_amount);
 update public.drafts set nomination_bid=p_amount,nominated_by=auth.uid(),deadline=now()+interval '15 seconds',updated_at=now() where id=d.id;
 return p_amount;
end;
$$;

-- Timer-driven close: award active nominee or automatically nominate the highest-rated available player.
create or replace function public.autopick_draft(p_league_id uuid)
returns uuid language plpgsql security definer set search_path=public
as $$
declare d public.drafts%rowtype;v_n integer;v_round integer;v_index integer;v_order integer;v_on_clock uuid;
 v_player public.players%rowtype;v_winner uuid;v_bid integer;v_pick uuid;v_budget integer;
begin
 if not public.is_league_member(p_league_id) then raise exception 'League membership required.';end if;
 select * into d from public.drafts where league_id=p_league_id for update;
 if not found or d.status<>'live' then raise exception 'Draft is not live.';end if;
 if d.deadline is null or d.deadline>now() then raise exception 'The draft timer has not expired.';end if;
 select count(*) into v_n from public.league_members where league_id=p_league_id;
 if d.draft_type='auction' then
  if d.nominated_player_id is null then
   v_round:=d.current_pick/v_n+1;v_index:=d.current_pick%v_n;v_order:=v_index+1;
   select user_id into v_on_clock from public.league_members where league_id=p_league_id order by created_at,user_id offset(v_order-1) limit 1;
   select * into v_player from public.players p where not exists(select 1 from public.roster_entries r where r.league_id=p_league_id and r.player_id=p.id) order by p.overall desc,p.full_name limit 1;
   if not found then raise exception 'No draftable players remain.';end if;
   insert into public.auction_bids(draft_id,league_id,player_id,user_id,amount) values(d.id,p_league_id,v_player.id,v_on_clock,1);
   update public.drafts set nominated_player_id=v_player.id,nomination_bid=1,nominated_by=v_on_clock,deadline=now()+make_interval(secs=>pick_timer_seconds),updated_at=now() where id=d.id;
   insert into public.league_activity(league_id,actor_id,event_type,payload) values(p_league_id,auth.uid(),'auction_autonomination',jsonb_build_object('player_id',v_player.id,'owner_id',v_on_clock));
   return d.id;
  end if;
  select user_id,amount into v_winner,v_bid from public.auction_bids where draft_id=d.id and player_id=d.nominated_player_id order by amount desc,created_at asc limit 1;
  if v_winner is null then raise exception 'Auction has no valid bid.';end if;
  select auction_budget into v_budget from public.league_members where league_id=p_league_id and user_id=v_winner for update;
  if v_budget<v_bid then raise exception 'Winning bidder no longer has enough budget.';end if;
  update public.league_members set auction_budget=auction_budget-v_bid where league_id=p_league_id and user_id=v_winner;
  insert into public.roster_entries(league_id,user_id,player_id,slot) values(p_league_id,v_winner,d.nominated_player_id,'BN');
  insert into public.draft_picks(draft_id,league_id,pick_number,round,user_id,player_id,bid) values(d.id,p_league_id,d.current_pick+1,d.current_pick/v_n+1,v_winner,d.nominated_player_id,v_bid) returning id into v_pick;
  update public.drafts set current_pick=current_pick+1,nominated_player_id=null,nomination_bid=null,nominated_by=null,deadline=case when current_pick+1>=rounds*v_n then null else now()+make_interval(secs=>pick_timer_seconds) end,status=case when current_pick+1>=rounds*v_n then 'complete' else 'live' end,updated_at=now() where id=d.id;
  if d.current_pick+1>=d.rounds*v_n then update public.leagues set status='in_season' where id=p_league_id;end if;
  return v_pick;
 end if;
 v_round:=(d.current_pick/v_n)+1;v_index:=d.current_pick%v_n;
 if d.draft_type='snake' and mod(v_round,2)=0 then v_order:=v_n-v_index;else v_order:=v_index+1;end if;
 select user_id into v_on_clock from public.league_members where league_id=p_league_id order by created_at,user_id offset(v_order-1) limit 1;
 select p.* into v_player from public.players p where not exists(select 1 from public.roster_entries r where r.league_id=p_league_id and r.player_id=p.id) order by p.overall desc,p.full_name limit 1;
 if not found then raise exception 'No draftable players remain.';end if;
 insert into public.roster_entries(league_id,user_id,player_id,slot) values(p_league_id,v_on_clock,v_player.id,'BN');
 insert into public.draft_picks(draft_id,league_id,pick_number,round,user_id,player_id) values(d.id,p_league_id,d.current_pick+1,v_round,v_on_clock,v_player.id) returning id into v_pick;
 update public.drafts set current_pick=current_pick+1,deadline=case when current_pick+1>=rounds*v_n then null else now()+make_interval(secs=>pick_timer_seconds) end,status=case when current_pick+1>=rounds*v_n then 'complete' else 'live' end,updated_at=now() where id=d.id;
 if d.current_pick+1>=d.rounds*v_n then update public.leagues set status='in_season' where id=p_league_id;end if;
 return v_pick;
end;
$$;

create or replace function public.make_draft_pick(p_league_id uuid,p_player_id text,p_auction_bid integer default 0)
returns uuid language plpgsql security definer set search_path=public
as $$
declare d public.drafts%rowtype;v_n integer;v_round integer;v_index integer;v_order integer;v_on_clock uuid;v_pick uuid;v_player public.players%rowtype;
begin
 if not public.is_league_member(p_league_id) then raise exception 'Not a league member.';end if;
 select * into d from public.drafts where league_id=p_league_id for update;
 if not found or d.status<>'live' then raise exception 'Draft is not live.';end if;
 if d.draft_type='auction' then raise exception 'Use nomination and auction bids for auction drafts.';end if;
 if exists(select 1 from public.roster_entries where league_id=p_league_id and player_id=p_player_id) then raise exception 'Player already drafted.';end if;
 select count(*) into v_n from public.league_members where league_id=p_league_id;
 v_round:=(d.current_pick/v_n)+1;v_index:=d.current_pick%v_n;
 if d.draft_type='snake' and mod(v_round,2)=0 then v_order:=v_n-v_index;else v_order:=v_index+1;end if;
 select user_id into v_on_clock from public.league_members where league_id=p_league_id order by created_at,user_id offset(v_order-1) limit 1;
 if v_on_clock<>auth.uid() then raise exception 'It is not your turn.';end if;
 select * into v_player from public.players where id=p_player_id;if not found then raise exception 'Player not found.';end if;
 insert into public.roster_entries(league_id,user_id,player_id,slot) values(p_league_id,auth.uid(),p_player_id,'BN');
 insert into public.draft_picks(draft_id,league_id,pick_number,round,user_id,player_id) values(d.id,p_league_id,d.current_pick+1,v_round,auth.uid(),p_player_id) returning id into v_pick;
 update public.drafts set current_pick=current_pick+1,deadline=case when current_pick+1>=rounds*v_n then null else now()+make_interval(secs=>pick_timer_seconds) end,status=case when current_pick+1>=rounds*v_n then 'complete' else 'live' end,updated_at=now() where id=d.id;
 if d.current_pick+1>=d.rounds*v_n then update public.leagues set status='in_season' where id=p_league_id;end if;
 return v_pick;
end;
$$;

grant execute on function public.nominate_auction_player(uuid,text,integer) to authenticated;
grant execute on function public.place_auction_bid(uuid,integer) to authenticated;
grant execute on function public.autopick_draft(uuid) to authenticated;
