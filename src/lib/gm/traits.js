// Personalities. They are made up for this game from a fixed seed, and are not opinions of the real people.
import {seeded} from './league.js';
export const TRAITS={
 loyal:{name:'Loyal',text:'Takes about 10% less to stay with his team.'},
 winner:{name:'Winner',text:'Cheaper for contenders, expensive for losing teams. Losing bothers him more.'},
 business:{name:'All business',text:'Wants full price, every time. Winning doesn’t get you a discount.'},
 bigcity:{name:'Big city',text:'Likes the big markets and will take less to play in one.'},
 leader:{name:'Leader',text:'Losses hurt your whole team’s morale less.'},
 mentor:{name:'Mentor',text:'Teammates under 24 train faster.'},
 gymrat:{name:'Gym rat',text:'Trains 35% faster and grows more in the summer.'},
 easygoing:{name:'Easygoing',text:'His mood barely moves, up or down. Trains a little slower.'},
 fiery:{name:'Fiery',text:'His mood swings hard both ways.'},
 clutch:{name:'Clutch',text:'Shoots better late in close games.'},
 ironman:{name:'Iron man',text:'Tires slower and gets hurt less.'},
 spotlight:{name:'Spotlight',text:'Loves big minutes. Unhappy when he plays under 26.'},
};
const RIVAL={loyal:['business'],business:['loyal','winner'],easygoing:['fiery','gymrat'],fiery:['easygoing'],gymrat:['easygoing'],winner:['business']};
export const BIG_CITY=new Set(['NYK','BKN','LAL','LAC','CHI','GSW','BOS','MIA','PHI','DAL','HOU','TOR']);
export function traitsFor(id,{age=25,overall=70}={}){
 const random=seeded('trait'+id),bag=Object.keys(TRAITS).filter(t=>(t!=='mentor'||age>=30)&&(t!=='spotlight'||overall>=80)&&(t!=='leader'||age>=26)),out=[],want=random()<.55?2:1;
 while(out.length<want&&bag.length){const t=bag.splice(Math.floor(random()*bag.length),1)[0];if(!out.some(x=>RIVAL[x]?.includes(t)||RIVAL[t]?.includes(x)))out.push(t);}
 return out;
}
export const has=(p,trait)=>Boolean(p?.traits?.includes(trait));
