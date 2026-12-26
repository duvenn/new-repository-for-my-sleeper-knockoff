// Wager Mode on the real NBA schedule. Virtual credits only. Chances come from the two teams' real
// records plus home court, and are always shown as Courtside's own estimate, not a bookmaker's odds.
export const WAGER_KEY='courtside-wager-mode-v1';
export function winShare(record){const m=String(record||'').match(/^(\d+)-(\d+)/);if(!m)return .5;return (Number(m[1])+4)/(Number(m[1])+Number(m[2])+8);}
export function homeChance(game){const h=winShare(game.home_record),a=winShare(game.away_record),raw=h*(1-a)/(h*(1-a)+a*(1-h)),k=raw/(1-raw)*1.32;return Math.max(.06,Math.min(.94,k/(1+k)));}
export const payoutFor=(stake,chance)=>Math.max(stake+1,Math.round(stake/chance*.98));
export const canPick=(game,now=Date.now())=>game.state==='pre'&&Date.parse(game.starts_at)>now;
export function loadWager(raw){const x=raw&&typeof raw==='object'?raw:{};return {credits:Math.max(0,Math.floor(Number(x.credits??1000))||0),slips:Array.isArray(x.slips)?x.slips.slice(0,150):[]};}
// Pays finished games. Picks from the old made-up slate, and games that never got a final, are refunded.
export function settleWager(data,games,now=Date.now()){
 const by=new Map(games.map(game=>[game.id,game]));let credits=data.credits,changed=false;
 const slips=data.slips.map(slip=>{
  if(slip.status!=='open')return slip;const back=reason=>{changed=true;credits+=slip.stake;return {...slip,status:'refunded',payout:slip.stake,result:reason};};
  if(!slip.real)return back('Old simulated slate');const game=by.get(slip.gameId);
  if(game?.state==='post'&&game.home_score!==null&&game.away_score!==null&&game.home_score!==game.away_score){changed=true;const won=(game.home_score>game.away_score?game.home:game.away)===slip.team,payout=won?slip.potential:0;credits+=payout;return {...slip,status:won?'won':'lost',payout,result:game.away+' '+game.away_score+', '+game.home+' '+game.home_score};}
  return now-Date.parse(slip.startsAt)>4*864e5?back('No final score arrived'):slip;});
 return changed?{credits,slips}:data;
}
