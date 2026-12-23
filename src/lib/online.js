import { supabase } from './supabase';

export async function loadMyLeagues(userId) {
  const { data, error } = await supabase
    .from('league_members')
    .select('league_id, team_name, team_logo, role, faab_remaining, leagues(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending:true });
  if (error) throw error;
  return (data || []).map(row => ({ ...row.leagues, myMembership:row }));
}

export async function loadLeagueBundle(leagueId) {
  const [leagueRes, membersRes, rosterRes, playersRes, messagesRes, tradesRes, matchupsRes, draftRes] = await Promise.all([
    supabase.from('leagues').select('*').eq('id',leagueId).single(),
    supabase.from('league_members').select('user_id,team_name,team_logo,role,faab_remaining,wins,losses,points_for,points_against,profiles(display_name,avatar_url)').eq('league_id',leagueId).order('created_at'),
    supabase.from('roster_entries').select('id,user_id,player_id,custom_player_id,slot,players(*),myplayers(*)').eq('league_id',leagueId),
    supabase.from('players').select('*').order('overall',{ascending:false}).limit(1000),
    supabase.from('league_messages').select('id,user_id,body,created_at,profiles(display_name)').eq('league_id',leagueId).order('created_at',{ascending:false}).limit(100),
    supabase.from('trades').select('*,trade_participants(user_id,status),trade_assets(*)').eq('league_id',leagueId).order('created_at',{ascending:false}).limit(100),
    supabase.from('matchups').select('*').eq('league_id',leagueId).order('week',{ascending:false}),
    supabase.from('drafts').select('*,draft_picks(*)').eq('league_id',leagueId).maybeSingle(),
  ]);
  for (const r of [leagueRes,membersRes,rosterRes,playersRes,messagesRes,tradesRes,matchupsRes,draftRes]) if (r.error) throw r.error;
  return {
    league:leagueRes.data, members:membersRes.data||[], roster:rosterRes.data||[],
    players:playersRes.data||[], messages:messagesRes.data||[], trades:tradesRes.data||[],
    matchups:matchupsRes.data||[], draft:draftRes.data||null,
  };
}

export function subscribeToLeague(leagueId, onChange) {
  const channel = supabase.channel('league:' + leagueId)
    .on('postgres_changes',{event:'*',schema:'public',table:'league_messages',filter:'league_id=eq.'+leagueId},onChange)
    .on('postgres_changes',{event:'*',schema:'public',table:'roster_entries',filter:'league_id=eq.'+leagueId},onChange)
    .on('postgres_changes',{event:'*',schema:'public',table:'draft_picks',filter:'league_id=eq.'+leagueId},onChange)
    .on('postgres_changes',{event:'*',schema:'public',table:'trades',filter:'league_id=eq.'+leagueId},onChange)
    .on('postgres_changes',{event:'*',schema:'public',table:'matchups',filter:'league_id=eq.'+leagueId},onChange)
    .subscribe();
  return () => supabase.removeChannel(channel);
}

export async function createOnlineLeague(payload) {
  const { data, error } = await supabase.rpc('create_league', {
    p_name:payload.name,
    p_mode:payload.mode,
    p_format:payload.format,
    p_scoring_mode:payload.scoringMode,
    p_settings:payload.settings,
    p_team_name:payload.teamName,
    p_team_logo:payload.teamLogo,
    p_myplayer:payload.myPlayer || null,
  });
  if (error) throw error;
  return data;
}
export async function joinOnlineLeague(code, teamName, teamLogo) {
  const { data, error } = await supabase.rpc('join_league', {
    p_invite_code:code.trim().toUpperCase(), p_team_name:teamName, p_team_logo:teamLogo,
  });
  if (error) throw error;
  return data;
}
export async function simulateOnlineWeek(leagueId) {
  const { data, error } = await supabase.functions.invoke('simulate-week',{body:{leagueId}});
  if (error) throw error;
  return data;
}
export async function pickDraftPlayer(leagueId, playerId, auctionBid=0) {
  const { data, error } = await supabase.rpc('make_draft_pick',{p_league_id:leagueId,p_player_id:playerId,p_auction_bid:auctionBid});
  if (error) throw error;
  return data;
}
export async function proposeOnlineTrade(leagueId, participants, assets, notes) {
  const { data, error } = await supabase.rpc('propose_trade',{p_league_id:leagueId,p_participants:participants,p_assets:assets,p_notes:notes||''});
  if (error) throw error;
  return data;
}
export async function respondOnlineTrade(tradeId, accept) {
  const { data, error } = await supabase.rpc('respond_to_trade',{p_trade_id:tradeId,p_accept:accept});
  if (error) throw error;
  return data;
}
export async function setOnlineLockIn(leagueId, playerId, gameStatId) {
  const { data, error } = await supabase.rpc('set_lock_in',{p_league_id:leagueId,p_player_id:playerId,p_game_stat_id:gameStatId});
  if (error) throw error;
  return data;
}
export async function setOnlineGamePick(leagueId, playerId, gameNumber) {
  const { data, error } = await supabase.rpc('set_game_pick',{p_league_id:leagueId,p_player_id:playerId,p_game_number:gameNumber});
  if (error) throw error;
  return data;
}
export async function postWaiverClaim(leagueId, playerId, bid, dropPlayerId) {
  const { data, error } = await supabase.rpc('place_waiver_claim',{p_league_id:leagueId,p_player_id:playerId,p_bid:bid,p_drop_player_id:dropPlayerId||null});
  if (error) throw error;
  return data;
}
export async function postChatMessage(leagueId, body) {
  const { error } = await supabase.from('league_messages').insert({league_id:leagueId,body});
  if (error) throw error;
}
