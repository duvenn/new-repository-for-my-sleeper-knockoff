// Picks what the two people calling the game talk about. Nothing here plays a sound or touches the page.
const {abs,max}=Math,CALLED={clock:'clock',out:'out',back:'back',eight:'eight',three:'paint',travel:'travel',charge:'charge'};
// Every event the court reports, as a group of lines. `s` is the game.
export function groupFor(e,s,mem){
 const k=e.kind,p=e.p!==undefined?s.P[e.p]:null,gap=abs(s.score.you-s.score.cpu),late=s.time?s.time.q>=s.time.of&&s.time.left/s.time.rate<60:max(s.score.you,s.score.cpu)>=s.target-3;
 if(k==='contact'){if(e.power>.5)mem.hit={p:e.p,at:s.t};return null;}
 if(k==='tip')return ['tip'];if(k==='tipwon')return ['tipwon'];
 if(k==='make'){
  const before=mem.score||{you:0,cpu:0},was=before.you-before.cpu,now=s.score.you-s.score.cpu,far=mem.far||0;let main=e.poster?'poster':e.oop?'oop':e.and1?'and1':e.shot==='dunk'?'dunk':e.shot==='hook'?'hook':e.shot==='step'?'step':e.shot==='euro'?'euro':e.shot==='floater'?'floater':e.zone==='three'?far>=28?'deepthree':'three':e.shot==='fade'||e.shot==='turn'?'fade':e.zone==='mid'||e.shot==='jump'?'mid':'layup';
  if(['dunk','layup','euro'].includes(main)&&mem.hit?.p===e.p&&s.t-mem.hit.at<1.6)main='through';
  if(s.phase==='over'&&s.over?.winner)main=s.time||gap<=3?'winner':'winner';const next=[main];if(s.phase!=='over'){if(now===0)next.push('tie');else if(was*now<0)next.push('lead');else if(s.run?.pts>=8&&!mem.run){mem.run=true;next.push('run');}else if(p?.hot>=3&&p.hot!==mem.hot){mem.hot=p.hot;next.push('streak');}else if(!s.time&&max(s.score.you,s.score.cpu)>=s.target-(s.target>15?3:2)&&!mem.point){mem.point=true;next.push('gamepoint');}}
  const color={three:'c_three',deepthree:'c_three',dunk:'c_dunk',through:'c_through',poster:'c_dunk',oop:'c_dunk',layup:'c_drive',euro:'c_drive',floater:'c_drive',mid:'c_mid',fade:'c_mid',hook:'c_post',step:'c_post'}[main];if(color)next.push(late&&gap<=5?'c_close':color);return next;
 }
 if(k==='miss')return e.contest<.1&&e.timing!=='perfect'?['wideopen','c_bad']:e.timing==='bad'&&e.zone==='three'&&mem.roll()<.3?['airball','c_bad']:['missed',e.contest>.7?'c_bad':null];
 if(k==='block')return ['block','c_stop'];if(k==='steal')return ['steal','c_stop'];if(k==='ankles')return ['ankles','c_ankle'];if(k==='rebound')return [e.offense?'oboard':'board'];
 if(k==='fire')return ['fire','c_heat'];if(k==='foul')return ['foul'];if(k==='line')return ['line'];if(k==='free')return [e.made?'ftmade':'ftmiss'];if(k==='turnover')return [CALLED[e.why]||'giveaway',e.why==='charge'?'c_charge':null];if(k==='goaltend')return ['goaltend'];if(k==='timeout')return ['timeout','c_run'];
 if(k==='post')return ['post'];if(k==='size')return ['size'];if(k==='move'&&e.way==='drop')return ['drop'];if(k==='cleared'||k==='inbound')return null;
 if(k==='pass'&&mem.passes++>3){mem.passes=0;return ['swing'];}
 if(k==='quarter')return e.last?gap>=15?['blowout','c_win']:['winner','c_win']:s.time&&e.q===s.time.of/2?['half']:s.time&&e.q>=s.time.of?['overtime']:['quarter'];
 return null;
}
