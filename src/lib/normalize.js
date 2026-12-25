export function normalize(bundle,userId){
 const members=(bundle.members||[]).map(m=>({
  userId:m.user_id,teamName:m.team_name,teamLogo:m.team_logo||String(m.team_name||'TM').split(/\s+/).map(x=>x[0]).join('').slice(0,3),
  displayName:m.profiles?.display_name||'Manager',role:m.role,isBot:Boolean(m.is_bot),botStrategy:m.bot_strategy||'balanced',draftReady:Boolean(m.draft_ready),faab:m.faab_remaining??100,
  wins:m.wins||0,losses:m.losses||0,pointsFor:Number(m.points_for||0),pointsAgainst:Number(m.points_against||0),auctionBudget:m.auction_budget||200
 }));
 const providerRows=bundle.players||[];
 const courtsideRows=providerRows.filter(p=>p.provider==='courtside');
 const availableRows=courtsideRows.length?courtsideRows:providerRows.filter(p=>p.provider!=='legacy');
 const players=availableRows.map(p=>({
  id:p.id,name:p.full_name,position:p.position,team:p.nba_team,espnId:p.espn_id||null,headshotUrl:p.headshot_url||null,stats:p.stats||{
   ppg:p.ppg||10,rpg:p.rpg||4,apg:p.apg||2,spg:p.spg||.8,bpg:p.bpg||.4,topg:p.topg||1.8,
   fppg:p.fppg||25,overall:p.overall||70,usage:p.usage||.22,trueShooting:p.true_shooting||.57,
   minutes:p.minutes||30,baseInjuryRisk:p.base_injury_risk||.02
  },injuryStatus:p.injury_status||'Healthy',source:p.source||'database'
 }));
 const roster=(bundle.roster||[]).map(r=>({
  id:r.id,ownerId:r.user_id,playerId:r.player_id||r.custom_player_id,customPlayerId:r.custom_player_id||null,slot:r.slot,nickname:r.nickname||'',
  player:r.players?{id:r.players.id,name:r.players.full_name,position:r.players.position,team:r.players.nba_team,espnId:r.players.espn_id||null,headshotUrl:r.players.headshot_url||null,stats:r.players.stats||{},injuryStatus:r.players.injury_status}:
   r.myplayers?{id:r.myplayers.id,name:r.myplayers.name,position:r.myplayers.position,team:'MY',stats:r.myplayers.stat_profile||{},isMyPlayer:true}:null
 })).filter(r=>r.player);
 const playerMap=new Map(players.map(p=>[p.id,p]));
 roster.forEach(r=>{if(r.player&&!playerMap.has(r.playerId)){players.push(r.player);playerMap.set(r.playerId,r.player);}});
 roster.forEach(r=>playerMap.set(r.playerId,r.player));
 const simulations=(bundle.simulations||[]).slice().sort((a,b)=>(b.season-a.season)||(b.week-a.week));
 const logsFor=sim=>((sim?.player_game_stats)||[]).map(g=>{
  const id=g.player_id||g.custom_player_id,p=playerMap.get(id);
  return {id:g.id,playerId:id,playerName:p?.name||'Player',team:p?.team||'MY',ownerId:g.user_id,gameNumber:g.game_number,
   played:g.played,minutes:Number(g.minutes||0),pts:g.pts,reb:g.reb,oreb:g.oreb||0,dreb:g.dreb||0,ast:g.ast,stl:g.stl,blk:g.blk,tov:g.tov,threes:g.threes,threeAtt:g.three_att||0,threeMiss:g.three_missed||0,fgm:g.fgm||0,fga:g.fga||0,fgmiss:g.fgmiss||0,ftm:g.ftm||0,fta:g.fta||0,ftmiss:g.ftmiss||0,pf:g.personal_fouls||0,tech:g.technical_fouls||0,flagrant:g.flagrant_fouls||0,
   fantasyPoints:Number(g.fantasy_points||0),injury:g.injury_status?{status:g.injury_status,estimatedGames:g.injury_games}:null};
 });
 const league={...bundle.league,scoringMode:bundle.league.scoring_mode,commissionerId:bundle.league.commissioner_id,inviteCode:bundle.league.invite_code};
 const current=simulations.find(s=>s.season===league.season&&s.week===league.week&&s.status!=='cancelled');
 const weekResult=current&&current.status!=='finalized'?{
  id:current.id,week:current.week,status:current.status,scoringMode:current.scoring_mode,
  logs:logsFor(current),injuries:(bundle.injuries||[]).filter(i=>i.simulation_id===current.id).map(i=>({
   playerId:i.player_id||i.custom_player_id,ownerId:i.user_id,status:i.status,estimatedGames:i.estimated_games,probability:i.probability
  }))
 }:null;
 const currentLockIns=(bundle.lockIns||[]).filter(x=>x.season===league.season&&x.week===league.week);
 const currentLogs=logsFor(current);
 const logById=new Map(currentLogs.map(g=>[g.id,g.gameNumber]));
 const lockedGames={};currentLockIns.forEach(x=>{const key=x.player_id||x.custom_player_id;lockedGames[key]=logById.get(x.game_stat_id)||1;});
 const gamePicks={};(bundle.gamePicks||[]).filter(x=>x.season===league.season&&x.week===league.week).forEach(x=>{gamePicks[x.player_id||x.custom_player_id]=x.game_number;});
 const messages=(bundle.messages||[]).map(m=>({id:m.id,userId:m.user_id,displayName:m.profiles?.display_name||'Manager',body:m.body,createdAt:m.created_at}));
 const trades=(bundle.trades||[]).map(t=>({
  id:t.id,status:t.status,proposerId:t.proposer_id,notes:t.notes,createdAt:t.created_at,
  participants:(t.trade_participants||[]).map(x=>({userId:x.user_id,status:x.status})),
  assets:(t.trade_assets||[]).map(x=>({fromUserId:x.from_user_id,toUserId:x.to_user_id,playerId:x.player_id,customPlayerId:x.custom_player_id,draftPickId:x.draft_pick_id,futurePickId:x.future_pick_id,assetName:x.asset_name}))
 }));
 const matchups=(bundle.matchups||[]).map(m=>({id:m.id,week:m.week,homeUserId:m.home_user_id,awayUserId:m.away_user_id,homeScore:Number(m.home_score||0),awayScore:Number(m.away_score||0),status:m.status}));
 const d=bundle.draft||{};
 const draftQueue=(bundle.draftQueue||[]).filter(row=>!userId||row.user_id===userId).sort((a,b)=>a.queue_order-b.queue_order).map(row=>row.player_id);
 const draft={id:d.id,started:['live','paused'].includes(d.status),paused:d.status==='paused',status:d.status||'not_started',type:d.draft_type||'snake',rounds:d.rounds||13,timer:d.pick_timer_seconds||60,currentPick:d.current_pick||0,deadline:d.deadline,draftOrder:Array.isArray(d.draft_order)?d.draft_order:[],autoPickEnabled:Boolean(d.auto_pick_enabled),queue:draftQueue,nominatedPlayerId:d.nominated_player_id||null,nominationBid:d.nomination_bid||null,nominatedBy:d.nominated_by||null,
  picks:(d.draft_picks||[]).slice().sort((a,b)=>a.pick_number-b.pick_number).map(p=>({id:p.id,pickNumber:p.pick_number,round:p.round,ownerId:p.user_id,playerId:p.player_id||p.custom_player_id,bid:p.bid}))};
 const tradeBlock=(bundle.trade_block||[]).map(b=>({id:b.id,ownerId:b.user_id,playerId:b.player_id||b.custom_player_id,note:b.note,status:b.status}));
 const waiverClaims=(bundle.waivers||[]).map(w=>({id:w.id,userId:w.user_id,playerId:w.player_id||w.custom_player_id,bid:w.bid,dropPlayerId:w.drop_player_id,status:w.status,createdAt:w.created_at}));
 const activity=(bundle.activity||[]).map(a=>({id:a.id,text:a.payload?.text||a.event_type.replaceAll('_',' '),createdAt:a.created_at}));
 const futurePicks=(bundle.futurePicks||[]).map(p=>({id:p.id,season:p.season,round:p.round,pickNumber:p.pick_number,originalOwnerId:p.original_owner_id,currentOwnerId:p.current_owner_id}));
 const auctionBids=(bundle.auctionBids||[]).map(b=>({id:b.id,playerId:b.player_id,userId:b.user_id,amount:b.amount,createdAt:b.created_at}));
 const weekHistory=simulations.filter(s=>s.status==='finalized').map(s=>({week:s.week,logs:logsFor(s),injuries:(bundle.injuries||[]).filter(i=>i.simulation_id===s.id),scores:s.results?.scores||{},mode:s.scoring_mode}));
 return {league,members,players,roster,messages,trades,matchups,draft,tradeBlock,trade_block:tradeBlock,waiverClaims,waivers:waiverClaims,activity,weekHistory,weekResult,lockedGames,gamePicks,futurePicks,auctionBids,currentUserId:userId};
}
