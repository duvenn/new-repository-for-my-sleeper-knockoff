// The three-point contest. Five racks of five, one of them all money balls, and two deep balls between the racks worth
// three: 40 points if you never miss. 70 seconds a round. Eight shooters, the best three play a final.
// Nothing here touches the screen, so whole contests can be played in a test.
import {shotSkill} from './myteamGame.js';
import {fameOf} from './fame.js';
const {min,max,abs,PI,sin,cos}=Math,clamp=(v,a,b)=>max(a,min(b,v));
export const ROUND_TIME=70,FIELD=8,FINALISTS=3,GREEN=.8,PERFECT_ROUND=40;
// Where you stand: around the arc from one corner to the other, with the deep balls between.
const spot=(deg,r=25.1)=>({x:25+sin(deg*PI/180)*r,y:5.3+cos(deg*PI/180)*r});
export const STATIONS=[{id:'corner1',name:'Left corner',x:1.6,y:6.4,balls:5},{id:'wing1',name:'Left wing',...spot(-47),balls:5},{id:'deep1',name:'Deep',...spot(-24,30.4),balls:1,deep:true},{id:'top',name:'Top',...spot(0),balls:5},{id:'deep2',name:'Deep',...spot(24,30.4),balls:1,deep:true},{id:'wing2',name:'Right wing',...spot(47),balls:5},{id:'corner2',name:'Right corner',x:48.4,y:6.4,balls:5}];
export const RACK_IDS=STATIONS.filter(s=>!s.deep).map(s=>s.id);
export const worthOf=(station,ball,money)=>station.deep?3:station.id===money||ball===station.balls-1?2:1;
// How wide the green is, and how likely each release is to go in, for one shooter.
export const greenOf=skill=>clamp(.032+(skill-78)*.0016,.022,.078);
export function gradeShot(fill,skill){const off=fill-GREEN,win=greenOf(skill);return {off,win,timing:abs(off)<=win?'perfect':abs(off)<=.09+win*.4?'good':abs(off)<=.19?'ok':'bad'};}
export const makeOdds=(skill,timing,deep=false)=>clamp(({perfect:.985,good:.6,ok:.27,bad:.05})[timing]+(timing==='perfect'?0:(skill-84)*.009)-(deep&&timing!=='perfect'?.07:0),.02,.99);
export const skillFor=card=>card.skills?.three??shotSkill(card,'three');
// One round being played. `dt` moves the clock; press and release run the shot.
export function createRound({skill,money='top',random=Math.random}){
 return {skill,money,random,left:ROUND_TIME,at:0,ball:0,score:0,made:0,streak:0,best:0,log:[],phase:'ready',meter:0,wait:0,x:STATIONS[0].x,y:STATIONS[0].y,moving:0,over:false};
}
const speed=r=>1/lerp(.86,.66,clamp((r.skill-70)/28,0,1)),lerp=(a,b,t)=>a+(b-a)*t;
export function stepRound(r,dt){
 if(r.over||r.phase==='ready')return r;r.left=max(0,r.left-dt);const s=STATIONS[r.at],d=Math.hypot(s.x-r.x,s.y-r.y);
 if(r.phase==='go'){const v=min(d,17*dt);if(d>.35){r.x+=(s.x-r.x)/d*v;r.y+=(s.y-r.y)/d*v;r.moving=17;}else{r.moving=0;r.phase='grab';r.wait=.24;}}
 else if(r.phase==='grab'){r.wait-=dt;if(r.wait<=0)r.phase='set';}
 else if(r.phase==='shoot'){r.meter+=dt*speed(r);if(r.meter>=1.25)letGo(r);}
 if(r.left<=0&&r.phase!=='shoot'){r.over=true;r.phase='over';}return r;
}
export function press(r){if(r.phase==='ready'){r.phase='go';return false;}if(r.phase!=='set'||r.over)return false;r.phase='shoot';r.meter=0;return true;}
export function letGo(r){
 if(r.phase!=='shoot')return null;const s=STATIONS[r.at];if(r.meter<.22){r.phase='set';r.meter=0;return null;}
 const {off,win,timing}=gradeShot(r.meter,r.skill),worth=worthOf(s,r.ball,r.money),made=r.random()<makeOdds(r.skill,timing,s.deep),shot={id:r.log.length+1,station:r.at,ball:r.ball,worth,made,timing,off,win,x:r.x,y:r.y,deep:Boolean(s.deep),money:worth===2};
 r.log.push(shot);if(made){r.score+=worth;r.made++;r.streak++;r.best=max(r.best,r.streak);}else r.streak=0;r.ball++;r.phase='grab';r.wait=.2;r.meter=0;
 if(r.ball>=s.balls){r.ball=0;r.at++;if(r.at>=STATIONS.length){r.at=STATIONS.length-1;r.over=true;r.phase='over';}else r.phase='go';}
 return shot;
}
// How somebody else's round goes, ball by ball, so it can be shown as it happens.
export function simRound(skill,random=Math.random,money='top'){
 let score=0,t=2;const log=[];for(const s of STATIONS)for(let b=0;b<s.balls;b++){t+=1.95+random()*.5;if(t>ROUND_TIME)break;const roll=random(),timing=roll<.15+(skill-82)*.012?'perfect':roll<.6?'good':roll<.89?'ok':'bad',made=random()<makeOdds(skill,timing,s.deep),worth=worthOf(s,b,money);if(made)score+=worth;log.push({t,made,worth,station:s.id});}
 return {score,log};
}
// Seven real shooters to beat.
export function fieldFor(library,mine,random=Math.random){
 const rows=library.list.filter(card=>card.ovr>=80&&card.player.stats.threes>=1.8&&card.player.stats.threePct>=.37&&fameOf(library,card)>=.3&&card.player.id!==mine?.player.id),used=new Set(),out=[];
 for(let guard=0;out.length<FIELD-1&&guard<400;guard++){const row=rows[Math.floor(random()*rows.length)];if(!row||used.has(row.player.id))continue;used.add(row.player.id);out.push(row);}
 return out;
}
// The same thing with today's league: seven of the best shooters playing right now.
export function fieldNow(pool,random=Math.random){
 const can=p=>Number(p.stats?.threePct)>=.35&&Number(p.stats?.threes)>=1.8,open=(pool||[]).filter(p=>p.team&&p.name&&p.overall>=74),sure=open.filter(can),list=(sure.length>=FIELD?sure:open.filter(p=>['PG','SG','SF'].includes(p.position))).sort((a,b)=>b.overall-a.overall).slice(0,26).map(p=>[random(),p]).sort((a,b)=>a[0]-b[0]).slice(0,FIELD-1);
 return list.map(([,p])=>({id:String(p.id),player:p,ovr:Math.max(84,p.overall)}));
}
export const contestPay=(score,place)=>score*8+(place===1?400:place===2?180:place===3?90:0);
