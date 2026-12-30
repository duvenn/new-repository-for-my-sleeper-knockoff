// Everybody who's in the same place as you, right now, and nobody who isn't. You say who you are once, then where you're
// headed whenever that changes, so standing still costs nothing. Courts are claimed by standing on a spot. The first one
// there runs that court: his device starts the game and tells everybody it's on. Nothing here is stored.
import {settle} from './places.js';
const {abs,hypot,max,min}=Math,QUICK=.14,STEADY=1.1,IDLE=9,GONE=26,BEAT=3,OFF=9,num=(v,m)=>max(-m,min(m,Number(v)||0)),text=(v,n)=>String(v??'').slice(0,n);
// What the people around you see. Kept small: it goes to everybody who walks in.
export const cleanInfo=raw=>({n:text(raw?.n,18)||'Player',v:text(raw?.v,60),k:raw?.k&&typeof raw.k==='object'?raw.k:text(raw?.k,24),r:max(0,Math.floor(num(raw?.r,1e6))),o:max(0,Math.floor(num(raw?.o,150))),d:text(raw?.d,60),p:text(raw?.p,16),f:Array.isArray(raw?.f)?raw.f.slice(0,5).map(v=>text(v,60)):[],...(raw?.w&&typeof raw.w==='object'?{w:raw.w}:{}),...(raw?.own&&typeof raw.own==='object'?{own:raw.own}:{}),...(raw?.b?{b:text(raw.b,12)}:{}),...(Array.isArray(raw?.hs)?{hs:[max(1,min(5,Math.floor(num(raw.hs[0],9))||3)),max(1,min(30,Math.floor(num(raw.hs[1],99))||15))],hw:text(raw.hw,14),hc:(Array.isArray(raw.hc)?raw.hc:[]).slice(0,2).map(v=>/^#[0-9a-f]{6}$/i.test(String(v))?String(v):'#5b2a86')}:{})});
export const roomName=code=>'park:'+String(code).toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,12);
export const newCode=(n=6)=>{const a='abcdefghjkmnpqrstuvwxyz23456789';let out='';const r=globalThis.crypto?.getRandomValues?crypto.getRandomValues(new Uint8Array(n)):Array.from({length:n},()=>Math.random()*256);for(const v of r)out+=a[Math.floor(v)%a.length];return out;};
export function joinRoom(supabase,{room,place,userId,info,solids=()=>[],onGo,onAsk,onSay,onChange,now=()=>Date.now()}){
 // A second tab of the same account is still somebody standing there, so the name has a random tail.
 const me=text(userId,8)+Math.random().toString(36).slice(2,6),others=new Map(),games=new Map();
 let channel=null,clock=0,ready=false,closed=false,mine={...cleanInfo(info)},spot=null,last=null,saidAt=-99,greet=-1,emote=0,say='',lost=false;
 const post=(event,payload)=>{if(ready&&!closed)channel.send({type:'broadcast',event,payload:{i:me,...payload}});};
 const sync=()=>{
  const state=channel.presenceState(),here=new Set();let fresh=false;
  for(const [id,rows] of Object.entries(state)){const row=rows[0];if(id===me||!row)continue;here.add(id);const o=others.get(id);if(o)o.info=cleanInfo(row);else{others.set(id,{id,info:cleanInfo(row),x:null,y:null,tx:0,ty:0,vx:0,vy:0,gx:0,gy:0,at:clock,seen:clock,spot:null,emote:null,say:null,game:null});fresh=true;}}
  for(const id of others.keys())if(!here.has(id)){others.delete(id);}
  // Somebody new can't see you until you say where you are. Everybody says it at a slightly different time.
  if(fresh)greet=clock+Math.random()*.7;onChange?.();
 };
 const where=m=>{const o=others.get(m.i);if(!o)return;o.tx=num(m.x,400);o.ty=num(m.y,400);o.gx=num(m.u,24);o.gy=num(m.v,24);o.at=clock;o.seen=clock;o.game=m.g?text(m.g,12):null;o.spot=Array.isArray(m.s)?{court:text(m.s[0],12),team:m.s[1]?'cpu':'you',k:max(0,min(4,Math.floor(num(m.s[2],9)))),at:num(m.s[3],1e14)}:null;if(o.x===null){o.x=o.tx;o.y=o.ty;}if(m.e)o.emote={n:Math.floor(num(m.e,99)),at:clock};if(m.t){o.say={text:text(m.t,40),at:clock};onSay?.(o);}};
 (async()=>{
  try{await supabase.realtime?.setAuth?.();}catch{/* it signs in again by itself */}if(closed)return;
  channel=supabase.channel(roomName(room),{config:{private:true,broadcast:{self:false,ack:false},presence:{key:me}}});
  channel.on('presence',{event:'sync'},sync)
   .on('broadcast',{event:'w'},({payload:m})=>{if(m&&typeof m.i==='string')where(m);})
   .on('broadcast',{event:'c'},({payload:m})=>{
    // A court with a game on it. Said again every few seconds by whoever runs it, so it clears itself if he's gone.
    if(!m||typeof m.c!=='string'||typeof m.g!=='string')return;if(m.over){if(games.get(m.c)?.id===m.g)games.delete(m.c);onChange?.();return;}
    const old=games.get(m.c);games.set(m.c,{...(old?.id===m.g?old:{}),id:text(m.g,12),court:m.c,host:m.i,score:Array.isArray(m.sc)?m.sc.slice(0,2).map(v=>max(0,Math.floor(num(v,999)))):[0,0],seen:clock,...(Array.isArray(m.seats)?{seats:m.seats.slice(0,10),to:max(1,Math.floor(num(m.to,99)))}:{})});
    if(old?.id!==m.g)onChange?.();if(m.go&&Array.isArray(m.seats)&&m.seats.some(q=>q?.u===me))onGo?.(games.get(m.c));})
   .on('broadcast',{event:'q'},({payload:m})=>{if(m?.to===me&&others.has(m.i))onAsk?.({from:others.get(m.i),kind:text(m.k,12),code:text(m.c,12)});})
   .subscribe(status=>{const was=ready;ready=status==='SUBSCRIBED';lost=!ready&&was;if(ready){channel.track(mine);greet=clock+.2;}onChange?.();});
 })();
 // Two people can't have one spot: whoever got there first keeps it.
 const claimsAt=court=>{const out=new Map(),add=(id,q,row)=>{if(q?.court!==court)return;const key=q.team+q.k,had=out.get(key);if(!had||q.at<had.at||q.at===had.at&&id<had.id)out.set(key,{id,team:q.team,k:q.k,at:q.at,info:row});};add(me,spot,mine);for(const o of others.values())if(o.x!==null&&!o.game)add(o.id,o.spot,o.info);return out;};
 return {
  me,others,games,claimsAt,get ready(){return ready;},get lost(){return lost;},get spot(){return spot;},get info(){return mine;},
  // Who starts the game on this court: the first one there.
  captainOf(court){let first=null;for(const q of claimsAt(court).values())if(!first||q.at<first.at||q.at===first.at&&q.id<first.id)first=q;return first;},
  // near: what stepWalker says you're standing at.
  step(dt,p,near=null,game=null){
   clock+=dt;const want=near?.kind==='spot'?near:null;let changed=false;
   if(!want){if(spot){spot=null;changed=true;}}else if(!spot||spot.court!==want.court||spot.team!==want.team||spot.k!==want.k){spot={court:want.court,team:want.team,k:want.k,at:now()};changed=true;}
   for(const o of others.values()){
    if(o.x===null)continue;const age=min(1.6,clock-o.at),k=min(1,dt*9);let x=o.tx+o.gx*age,y=o.ty+o.gy*age;const d=hypot(x-o.x,y-o.y);[x,y]=settle(place,x,y,{solids:solids(),busy:o.game?null:new Set(games.keys())});
    if(d>34){o.x=x;o.y=y;o.vx=o.vy=0;continue;}const vx=o.gx+(x-o.x)*4.2,vy=o.gy+(y-o.y)*4.2;o.vx+=(vx-o.vx)*k;o.vy+=(vy-o.vy)*k;if(hypot(o.gx,o.gy)<.3&&d<.25){o.vx*=1-k;o.vy*=1-k;}o.x+=o.vx*dt;o.y+=o.vy*dt;
   }
   for(const [id,o] of others)if(clock-o.seen>GONE*4&&o.x!==null)o.x=null;for(const [c,g] of games)if(clock-g.seen>OFF){games.delete(c);onChange?.();}
   if(!ready||!others.size&&!emote){if(!others.size)last=null;return;}
   // Everybody else guesses you'll keep going the way you were. Only speak up once that guess is wrong.
   const since=clock-saidAt,moving=hypot(p.vx,p.vy)>.6,off=last?hypot(p.x-last.x-last.vx*since,p.y-last.y-last.vy*since):99,turned=last?hypot(p.vx-last.vx,p.vy-last.vy):99,stopped=last&&!moving&&hypot(last.vx,last.vy)>.6;
   if(changed||emote||say||greet>=0&&clock>greet||since>QUICK&&(off>1.1||turned>3.4||stopped)||moving&&since>STEADY||since>IDLE||last?.g!==(game||null)){
    greet=-1;saidAt=clock;const r=v=>Math.round(v*10)/10;last={x:p.x,y:p.y,vx:moving?p.vx:0,vy:moving?p.vy:0,g:game||null};post('w',{x:r(p.x),y:r(p.y),u:r(last.vx),v:r(last.vy),...(spot?{s:[spot.court,spot.team==='cpu'?1:0,spot.k,spot.at]}:{}),...(emote?{e:emote}:{}),...(say?{t:say}:{}),...(game?{g:game}:{})});emote=0;say='';
   }
  },
  emote(n){emote=n;},say(words){say=text(words,40);},
  // Somebody changed his card, his clothes or his plate.
  update(next){const now1=cleanInfo(next);if(JSON.stringify(now1)===JSON.stringify(mine))return;mine=now1;if(ready)channel.track(mine);},
  ask(to,kind,code=''){post('q',{to,k:kind,c:code});},
  // Run by whoever hosts a game: start it, keep it on the board, take it off.
  start(game){const row={id:game.id,court:game.court,host:me,score:[0,0],seen:clock,seats:game.seats,to:game.to};games.set(game.court,row);post('c',{c:game.court,g:game.id,seats:game.seats,to:game.to,sc:[0,0],go:1});return row;},
  beat(game,score,full=false){const row=games.get(game.court);if(row)Object.assign(row,{seen:clock,score});else games.set(game.court,{id:game.id,court:game.court,host:me,score,seen:clock,seats:game.seats,to:game.to});post('c',{c:game.court,g:game.id,sc:score,...(full?{seats:game.seats,to:game.to}:{})});},
  finish(game){if(games.get(game.court)?.id===game.id)games.delete(game.court);post('c',{c:game.court,g:game.id,over:1});},
  // Closest first, and only as many as it's worth drawing.
  near(p,most=14){return [...others.values()].filter(o=>o.x!==null&&!o.game).sort((a,b)=>hypot(a.x-p.x,a.y-p.y)-hypot(b.x-p.x,b.y-p.y)).slice(0,most);},
  close(){closed=true;if(channel)supabase.removeChannel(channel);},
 };
}
export {BEAT,abs};
