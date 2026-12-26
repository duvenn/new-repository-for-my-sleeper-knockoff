// The voice of the game viewer: where a shot came from, and how the call sounds.
import {seeded} from './league.js';
const {min,max,round,floor,cos,sin,PI,hypot}=Math,HOOP=[25,5.25];
// Everyone has places he likes. Same player, same spots, but never the same shot twice.
const favorites=new Map();
function likes(p){let v=favorites.get(p.id);if(!v){const r=seeded('spot'+p.id);v={three:[r(),r(),r()],mid:[r(),r()],side:r()};if(favorites.size>900)favorites.clear();favorites.set(p.id,v);}return v;}
const THREES=[[0,.10],[1,.2],[2,.24],[3,.2],[4,.2]];// left corner, left wing, top, right wing, right corner
// Feet from the left sideline and from the baseline being attacked.
export function shotSpot(kind,p,random){
 const l=likes(p),n=(a,b)=>a+random()*(b-a);
 if(kind==='rim'){const a=n(-.15,1.15)*PI,d=random()<.62?n(.6,3.4):n(3.4,8.5);return [min(47,max(3,HOOP[0]+cos(a)*d)),max(2.4,HOOP[1]+sin(a)*d)].map(v=>round(v*10)/10);}
 if(kind==='mid'){const a=(random()<.5?l.mid[floor(random()*2)]+n(-.09,.09):n(.04,.96))*PI,d=n(10,20.5);return [min(47,max(3,HOOP[0]+cos(a)*d)),max(2.6,HOOP[1]+sin(a)*d)].map(v=>round(v*10)/10);}
 // Bigs and catch-and-shoot players live in the corners, ball handlers up top.
 const guard=p.position==='PG'||p.position==='SG',weights=THREES.map(([i,w])=>w*(i===0||i===4?(guard?.75:1.25):i===2&&guard?1.35:1)*(.45+l.three[i%3]*1.5+(i>2?l.side:1-l.side)*.5));let roll=random()*weights.reduce((a,b)=>a+b,0),spot=0;for(;spot<4;spot++){roll-=weights[spot];if(roll<=0)break;}
 if(spot===0||spot===4)return [spot?n(47.2,48.7):n(1.3,2.8),n(3,12.5)].map(v=>round(v*10)/10);
 const a=[0,n(.68,.83),n(.4,.6),n(.17,.32)][spot]*PI,d=n(24.2,random()<(p.skills[2]>88?.35:.12)?30:26.4);return [HOOP[0]+cos(a)*d,HOOP[1]+sin(a)*d].map(v=>round(v*10)/10);
}
export const feetFrom=at=>at?round(hypot(at[0]-HOOP[0],at[1]-HOOP[1])):0;
const pick=(list,random)=>list[floor(random()*list.length)],last=p=>p.name.split(' ').slice(1).join(' ')||p.name;
const where=at=>{if(!at)return 'outside';const [x,y]=at;if(y<13.5&&(x<4||x>46))return x<25?'the left corner':'the right corner';if(Math.abs(x-25)<7.5)return 'the top of the arc';return x<25?'the left wing':'the right wing';};
export function callShot(kind,p,c){
 const {random,at,passer,from,run,second,made,quarter,clock}=c,n=p.name,l=last(p),ft=feetFrom(at),spot=where(at),big=p.position==='C'||p.position==='PF',jam=p.skills[0]>=(big?74:86),help=passer?passer.name:'';
 let out='';
 if(kind==='three'){out=pick([n+' buries a three from '+spot+'.',n+' lets it go from '+ft+' feet. Good.','Three for '+n+' from '+spot+'.',n+' cashes it from '+spot+'.',n+' catches, shoots, scores. Three points.',...(ft>=28?[n+' from way out. '+ft+' feet, nothing but net.']:[]),...(passer?[]:[n+' steps back and drains a three.',n+' pulls up off the dribble for three. Yes.'])],random);}
 else if(kind==='rim'){
  if(second)out=pick([n+' puts it back in.',n+' cleans up the miss.',...(jam?[n+' slams home the putback.']:[])],random);
  else if(run)out=pick([n+' finishes the fast break.',n+' runs the floor and lays it in.',...(jam?[n+' throws down the fast break dunk.']:[])],random);
  else if(jam&&ft<=3&&random()<.5)out=passer&&random()<.4?n+' finishes the alley-oop.':pick([n+' throws it down.',n+' hammers home the dunk.','Dunk by '+n+'.',n+' rises up and slams it.'],random);
  else out=ft>=6?pick([n+' floats one in.',n+' drops in the floater.',...(big?[n+' hits the hook shot.']:[])],random):pick([n+' gets all the way to the rim.',n+' lays it in.',n+' finishes through contact.',n+' spins baseline and scores.',n+' beats his man and finishes.'],random);}
 else if(kind==='mid')out=pick([n+' pulls up from '+ft+' feet and hits it.',n+' knocks down the jumper.',n+' rises over his man and scores.',n+' hits the turnaround.',n+' banks it in from '+ft+'.',n+' gets to his spot. Good.'],random);
 else if(kind==='missThree')return pick([n+' misses from '+spot+'.',n+' is off from '+ft+' feet.',n+'’s three rims out.',n+' leaves the three short.',n+' fires from '+spot+'. No good.'],random);
 else if(kind==='miss')return c.kind==='rim'?pick([n+' can’t finish at the rim.',n+' misses the layup.',n+'’s floater rolls off.',n+' drives and misses.'],random):pick([n+' misses the jumper from '+ft+'.',n+' pulls up. No good.',n+'’s turnaround is short.',n+' rims out from '+ft+' feet.'],random);
 else if(kind==='block')return pick([n+' blocks '+from.name+'.',n+' sends '+last(from)+'’s shot away.','Rejected! '+n+' gets a piece of '+last(from)+'’s shot.',n+' swats '+from.name+'.'],random);
 else if(kind==='steal')return pick([n+' strips '+from.name+'.',n+' jumps the pass from '+last(from)+'.',n+' picks '+last(from)+'’s pocket.',n+' steals it from '+from.name+'.'],random);
 else if(kind==='turnover')return pick([n+' throws it away.',n+' is called for traveling.',n+' loses the handle out of bounds.','Offensive foul on '+n+'.',n+' steps on the sideline.'],random);
 else if(kind==='reb')return pick([n+' grabs the rebound.','Rebound, '+n+'.',n+' clears the glass.',n+' pulls it down.'],random);
 else if(kind==='oreb')return pick([n+' keeps it alive.','Offensive board for '+n+'.',n+' fights for the second chance.',n+' gets the rebound. New shot clock.'],random);
 else if(kind==='ft2')return n+' makes both free throws.';else if(kind==='ft1')return n+' splits the free throws.';else if(kind==='ft0')return n+' misses both free throws.';
 if(passer&&!/alley-oop/.test(out))out+=' '+pick([help+' with the assist.','Assist, '+last(passer)+'.','Great find by '+help+'.',help+' set it up.'],random);else if(passer)out=out.replace('alley-oop.','alley-oop from '+help+'.');
 if(made&&quarter>=4&&clock<120){const worth=kind==='three'?3:2,gap=c.O.score+worth-c.D.score;if(gap===0)out+=' Tie game!';else if(gap>0&&gap<worth+.5&&c.O.score<=c.D.score)out+=' They take the lead!';}
 return out;
}
