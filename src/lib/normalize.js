export function normalize(bundle,userId){
 const members=(bundle.members||[]).map(m=>({
  userId:m.user_id,teamName:m.team_name,teamLogo:m.team_logo||String(m.team_name||'TM').split(/\\s+/).map(x=>x[0]).join('').slice(0,3),
  displayName:m.profiles?.display_name||'Manager',role:m.role,faab:m.faab_remaining??100,
  wins:m.wins||0,losses:m.losses||0,pointsFor:Number(m.points_for||0),pointsAgainst:Number(m.points_against||0),auctionBudget:m.auction_budget||200,
 }));
 const players=(bundle.players||[]).map(p=>({
  id:p.id,name:p.full_name,position:p.position,team:p.nba_team,
  stats:p.stats||{ppg:p.ppg||10,rpg:p.rpg||4,apg:p.apg||2,spg:p.spg||.8,bpg:p.bpg||.4,topg:p.topg||1.8,fppg:p.fppg||25,overall:p.overall||70,usage:p.usage||.22,trueShooting:p.true_shooting||.57,minutes:p.minutes||30,baseInjuryRisk:p.base_injury_risk||.02},
  injuryStatus:p.injury_status||'Healthy',provider:p.provider,source:p.source||'database',
 }));
 const roster=(bundle.roster||[]).map(r=>({
  id:r.id,ownerId:r.user_id,playerId:r.player_id||r.custom_player_id,slot:r.slot,
  player:r.players?{id:r.players.id,name:r.players.full_name,position:r.players.position,team:r.players.nba_team,stats:r.players.stats||{}}:
   r.myplayers?{id:r.myplayers.id,name:r.myplayers.name,position:r.myplayers.position,team:'MY',stats:r.myplayers.stat_profile||{},isMyPlayer:true}:null,
 }));
 const league={...bundle.league,scoringMode:bundle.league.scoring_mode,commissionerId:bundle.league.commissioner_id,inviteCode:bundle.league.invite_code};
 const messages=(bundle.messages||[]).map(m=>({id:m.id,userId:m.user_id,displayName:m.profiles?.display_name||'Manager',body:m.body,createdAt:m.created_at}));
 const trades=(bundle.trades||[]).map(t=>({
  id:t.id,status:t.status,proposerId:t.proposer_id,notes:t.notes,createdAt:t.created_at,
  participants:(t.trade_participants||[]).map(x=>({userId:x.user_id,status:x.status})),
  assets:(t.trade_assets||[]).map(x=>({fromUserId:x.from_user_id,toUserId:x.to_user_id,playerId:x.player_id,draftPickId:x.draft_pick_id,assetName:x.asset_name})),
 }));
 const matchups=(bundle.matchups||[]).map(m=>({id:m.id,week:m.week,homeUserId:m.home_user_id,awayUserId:m.away_user_id,homeScore:Number(m.home_score||0),awayScore:Number(m.away_score||0),status:m.status}));
 const draft=bundle.draft?{...bundle.draft,started:bundle.draft.status==='live',currentPick:bundle.draft.current_pick||0,type:bundle.draft.draft_type||'snake',rounds:bundle.draft.rounds||13,timer:bundle.draft.pick_timer_seconds||60,picks:(bundle.draft.draft_picks||[]).map(p=>({id:p.id,pickNumber:p.pick_number,round:p.round,ownerId:p.user_id,playerId:p.player_id,bid:p.bid}))}:{started:false,status:'not_started',type:'snake',rounds:13,timer:60,currentPick:0,picks:[]};
 return {league,members,players,roster,messages,trades,matchups,draft,activity:[],weekHistory:[],weekResult:null,lockedGames:{},gamePicks:{},tradeBlock:bundle.trade_block||[],waiverClaims:bundle.waivers||[],currentUserId:userId};
}
