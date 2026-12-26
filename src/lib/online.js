import {supabase} from './supabase';

function fail(error){if(error)throw error;return;}
export async function loadMyLeagues(userId){
 const {data,error}=await supabase.from('league_members').select('league_id,team_name,role,leagues(id,name,mode,format,scoring_mode,week,season,invite_code)').eq('user_id',userId).order('created_at',{ascending:true});
 fail(error);
 return (data||[]).map(x=>({...x.leagues,id:x.league_id,team_name:x.team_name,role:x.role,scoring_mode:x.leagues?.scoring_mode}));
}
export async function loadLeagueBundle(leagueId){
 const queries=await Promise.all([
  supabase.from('leagues').select('*').eq('id',leagueId).single(),
  supabase.from('league_members').select('*,profiles(display_name,avatar_url)').eq('league_id',leagueId).order('created_at'),
  supabase.from('players').select('*').neq('provider','legacy').order('full_name'),
  supabase.from('roster_entries').select('*,players(*),myplayers(*)').eq('league_id',leagueId),
  supabase.from('league_messages').select('*,profiles(display_name)').eq('league_id',leagueId).order('created_at',{ascending:true}).limit(250),
  supabase.from('trades').select('*,trade_participants(*),trade_assets(*)').eq('league_id',leagueId).order('created_at',{ascending:false}).limit(100),
  supabase.from('matchups').select('*').eq('league_id',leagueId).order('week',{ascending:false}),
  supabase.from('drafts').select('*,draft_picks(*)').eq('league_id',leagueId).maybeSingle(),
  supabase.from('trade_block').select('*').eq('league_id',leagueId).eq('status','active'),
  supabase.from('waiver_claims').select('*').eq('league_id',leagueId).order('created_at',{ascending:false}).limit(100),
  supabase.from('week_simulations').select('*,player_game_stats(*)').eq('league_id',leagueId).order('week',{ascending:false}).limit(20),
  supabase.from('lock_ins').select('*').eq('league_id',leagueId),
  supabase.from('game_picks').select('*').eq('league_id',leagueId),
  supabase.from('injury_events').select('*').eq('league_id',leagueId),
  supabase.from('league_activity').select('*').eq('league_id',leagueId).order('created_at',{ascending:false}).limit(50),
  supabase.from('future_draft_picks').select('*').eq('league_id',leagueId).order('season').order('round').order('pick_number'),
  supabase.from('auction_bids').select('*').eq('league_id',leagueId).order('created_at',{ascending:false}).limit(200)
  ,supabase.from('draft_queue').select('*').eq('league_id',leagueId).order('queue_order',{ascending:true})
 ]);
 queries.forEach(x=>fail(x.error));
 return {league:queries[0].data,members:queries[1].data,players:queries[2].data,roster:queries[3].data,messages:queries[4].data,trades:queries[5].data,matchups:queries[6].data,draft:queries[7].data,trade_block:queries[8].data,waivers:queries[9].data,simulations:queries[10].data,lockIns:queries[11].data,gamePicks:queries[12].data,injuries:queries[13].data,activity:queries[14].data,futurePicks:queries[15].data,auctionBids:queries[16].data,draftQueue:queries[17].data};
}
export async function createOnlineLeague(p){
 const my=p.mode==='fictional'?{
  name:p.myPlayer.name,position:p.myPlayer.position,height:p.myPlayer.height,archetype:p.myPlayer.archetype,
  ratings:p.myPlayer.ratings||{physical:75,shooting:75,playmaking:75,defense:75,overall:p.myPlayer.overall},stats:{ppg:p.myPlayer.ppg,rpg:p.myPlayer.rpg,apg:p.myPlayer.apg,overall:p.myPlayer.overall,baseInjuryRisk:.025}
 }:null;
 const {data,error}=await supabase.rpc('create_league',{p_name:p.name,p_mode:p.mode,p_format:p.format,p_scoring_mode:p.scoringMode,p_settings:p.settings,p_team_name:p.teamName,p_team_logo:p.teamName.split(/\s+/).map(x=>x[0]).join('').slice(0,3).toUpperCase(),p_myplayer:my});
 fail(error);const {error:pickError}=await supabase.rpc('seed_future_picks',{p_league_id:data,p_seasons:3,p_rounds:13});fail(pickError);return data;
}
export async function joinOnlineLeague(code,teamName,teamLogo,myPlayer){
 const my=myPlayer?{
  name:myPlayer.name,
  position:myPlayer.position,
  height:myPlayer.height,
  archetype:myPlayer.archetype,
  ratings:myPlayer.ratings||{physical:75,shooting:75,playmaking:75,defense:75},
  stats:{ppg:16,rpg:5,apg:4,overall:myPlayer.overall||75,baseInjuryRisk:.025}
 }:null;
 const {data,error}=await supabase.rpc('join_league',{
  p_invite_code:code,
  p_team_name:teamName,
  p_team_logo:teamLogo,
  p_myplayer:my
 });
 fail(error);
 return data;
}
export async function simulateOnlineWeek(leagueId){
 const {data,error}=await supabase.functions.invoke('simulate-week',{body:{league_id:leagueId}});
 fail(error);return data;
}
export async function setOnlineLockIn(leagueId,playerId,gameStatId){
 const {data,error}=await supabase.rpc('set_lock_in',{p_league_id:leagueId,p_player_id:playerId,p_game_stat_id:gameStatId});
 fail(error);return data;
}
export async function setOnlineGamePick(leagueId,playerId,gameNumber){
 const {data,error}=await supabase.rpc('set_game_pick',{p_league_id:leagueId,p_player_id:playerId,p_game_number:gameNumber});
 fail(error);return data;
}
export async function addFreeAgent(leagueId,playerId){
 const {data,error}=await supabase.rpc('add_free_agent',{p_league_id:leagueId,p_player_id:playerId});fail(error);return data;
}
export async function postChatMessage(leagueId,body){
 const {data:{user},error:userError}=await supabase.auth.getUser();fail(userError);
 const {error}=await supabase.from('league_messages').insert({league_id:leagueId,user_id:user.id,body});fail(error);
}
export async function proposeOnlineTrade(leagueId,participants,assets,notes){
 const {data,error}=await supabase.rpc('propose_trade',{p_league_id:leagueId,p_participants:participants,p_assets:assets,p_notes:notes||''});fail(error);return data;
}
export async function respondOnlineTrade(tradeId,accept){
 const {data,error}=await supabase.rpc('respond_to_trade',{p_trade_id:tradeId,p_accept:accept});fail(error);return data;
}
export async function postWaiverClaim(leagueId,playerId,bid,dropPlayerId){
 const {data,error}=await supabase.rpc('place_waiver_claim',{p_league_id:leagueId,p_player_id:playerId,p_bid:Number(bid),p_drop_player_id:dropPlayerId||null});fail(error);return data;
}
export async function pickDraftPlayer(leagueId,playerId,bid){
 const {data,error}=await supabase.rpc('make_draft_pick',{p_league_id:leagueId,p_player_id:playerId,p_auction_bid:Number(bid)||0});fail(error);return data;
}

export async function reviewOnlineTrade(tradeId,approve){
 const {data,error}=await supabase.rpc('review_trade',{p_trade_id:tradeId,p_approve:approve});fail(error);return data;
}
export async function addTradeBlockEntry(leagueId,playerId,note,customPlayer=false){
 const {data:{user},error:userError}=await supabase.auth.getUser();fail(userError);
 const {data,error}=await supabase.from('trade_block').insert({league_id:leagueId,user_id:user.id,player_id:customPlayer?null:playerId,custom_player_id:customPlayer?playerId:null,note:note||'Open to offers'}).select().single();fail(error);return data;
}
export async function removeTradeBlockEntry(entryId){
 const {error}=await supabase.from('trade_block').update({status:'removed'}).eq('id',entryId);fail(error);
}

export async function autopickDraftPlayer(leagueId){
 const {data,error}=await supabase.rpc('autopick_draft',{p_league_id:leagueId});fail(error);return data;
}

export async function simulateOnlineSeason(leagueId){
 const {data,error}=await supabase.functions.invoke('simulate-season',{body:{league_id:leagueId}});fail(error);return data;
}

export async function moveRosterEntry(entryId,slot){
 const {data,error}=await supabase.rpc('set_roster_slot',{p_roster_entry_id:entryId,p_slot:slot});fail(error);return data;
}

export async function nominateAuctionPlayer(leagueId,playerId,openingBid=1){
 const {data,error}=await supabase.rpc('nominate_auction_player',{p_league_id:leagueId,p_player_id:playerId,p_opening_bid:Number(openingBid)||1});fail(error);return data;
}
export async function placeAuctionBid(leagueId,amount){
 const {data,error}=await supabase.rpc('place_auction_bid',{p_league_id:leagueId,p_amount:Number(amount)});fail(error);return data;
}

export async function startOnlineDraft(leagueId,draftType='snake',rounds=13,pickTimerSeconds=60){
 const {data,error}=await supabase.rpc('start_draft',{p_league_id:leagueId,p_draft_type:draftType,p_rounds:Number(rounds),p_pick_timer_seconds:Number(pickTimerSeconds)});fail(error);return data;
}
export const startDraft = startOnlineDraft;

export async function processOnlineWaivers(leagueId){
 const {data,error}=await supabase.rpc('process_waivers',{p_league_id:leagueId});fail(error);return data;
}


export async function loadInjuryReports() {
 const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
 const throughDate = new Date(today + 'T12:00:00Z');
 throughDate.setUTCDate(throughDate.getUTCDate() + 3);
 const through = throughDate.toISOString().slice(0, 10);
 const { data, error } = await supabase
  .from('nba_injury_reports')
  .select('*')
  .gte('game_date', today)
  .lte('game_date', through)
  .order('game_date', { ascending: true })
  .order('game_time', { ascending: true })
  .order('team_abbr', { ascending: true });
 fail(error);
 return data || [];
}

export async function loadPlayerInjuryStatuses() {
 const { data, error } = await supabase
  .from('players')
  .select('id,full_name,nba_team,injury_status,injury_profile,source_updated_at')
  .eq('provider','courtside')
  .order('full_name',{ascending:true});
 fail(error);
 return (data||[])
  .filter(row=>!['HEALTHY','UNKNOWN',''].includes(String(row.injury_status||'').toUpperCase()))
  .map(row=>({
   id:row.id,
   player_name:row.full_name,
   team_abbr:row.nba_team,
   current_status:row.injury_status,
   reason:row.injury_profile?.reason||row.injury_profile?.detail||row.injury_profile?.type||'No additional details listed',
   injury_type:row.injury_profile?.type||null,
   report_datetime:row.injury_profile?.reportDate||row.source_updated_at,
   source_updated_at:row.source_updated_at,
  }));
}

export async function syncInjuryReports(force = false) {
 const { data, error } = await supabase.functions.invoke('sync-nba-data', {
  body: { source: 'injuries', feed: 'injuries', force: Boolean(force) },
 });
 fail(error);if(data?.error)throw new Error(data.error);
 return data;
}

export async function fillOnlineBotTeams(leagueId,teamCount,strategy='balanced'){
 const {data,error}=await supabase.functions.invoke('manage-bot-teams',{body:{league_id:leagueId,team_count:Number(teamCount),strategy}});
 fail(error);if(data?.error)throw new Error(data.error);return data;
}
export async function syncNBAPlayers(leagueId,onProgress){
 let result=null,passes=0;
 do{
  const {data,error}=await supabase.functions.invoke('sync-nba-data',{body:{league_id:leagueId}});
  fail(error);if(data?.error)throw new Error(data.error);
  result=data;passes++;
  if(typeof onProgress==='function')onProgress(data);
  if(Number(data?.stats_requests_failed||0)>0)break;
  if(passes>=20&&data?.has_more_stats)throw new Error('NBA stats sync reached its safety limit. Completed batches are saved; run Sync NBA players again to continue.');
 }while(result?.has_more_stats);
 return result;
}

export async function saveOnlineDraftQueue(leagueId,playerIds=[]){
 const {data,error}=await supabase.rpc('save_draft_queue',{p_league_id:leagueId,p_player_ids:playerIds});
 fail(error);return data;
}
export async function setOnlineDraftReady(leagueId,ready){
 const {data,error}=await supabase.rpc('set_draft_ready',{p_league_id:leagueId,p_ready:Boolean(ready)});
 fail(error);return data;
}
export async function resetOnlineDraft(leagueId){
 const {data,error}=await supabase.rpc('reset_draft',{p_league_id:leagueId});
 fail(error);return data;
}
export async function pauseOnlineDraft(leagueId){
 const {data,error}=await supabase.rpc('pause_draft',{p_league_id:leagueId});
 fail(error);return data;
}
export async function resumeOnlineDraft(leagueId){
 const {data,error}=await supabase.rpc('resume_draft',{p_league_id:leagueId});
 fail(error);return data;
}
export async function setOnlineDraftAutoPick(leagueId,enabled){
 const {data,error}=await supabase.rpc('set_draft_auto_pick',{p_league_id:leagueId,p_enabled:Boolean(enabled)});
 fail(error);return data;
}
export async function forceOnlineDraftAutopick(leagueId){
 const {data,error}=await supabase.rpc('force_autopick_draft',{p_league_id:leagueId});
 fail(error);return data;
}
export async function undoOnlineDraftPick(leagueId){
 const {data,error}=await supabase.rpc('undo_last_draft_pick',{p_league_id:leagueId});
 fail(error);return data;
}
