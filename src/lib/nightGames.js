// One Night Only: go back to the real moment, with the real teams, and do it yourself. Three stars earn the card.
// Each row says who you are, who you're playing, where the game was, and what has to happen.
//   q and left: the quarter and the seconds on the clock. you/cpu: the score at that moment. ball: who has it.
//   away: it was on their floor, not yours.
//   goal: win, or {stat, need} for one player, counted in this game only.
import {seasonLabel,teamName} from './cardLibrary.js';
const clutch=(id,name,team,foe,q,left,you,cpu,ball,text,goal='win',extra={})=>({id,name,team,foe,q,left,you,cpu,ball,text,goal,...extra});
export const NIGHT_GAMES=[
 clutch('johnhavlicek-1965','He stole the ball','BOS-1965','PHI-1965',4,9,110,109,'cpu','Up one, nine seconds, and they have it. Get one stop.'),
 clutch('derekfisher-2004','0.4','LAL-2004','SAS-2004',4,6,72,73,'you','Down one in San Antonio. We gave you a little more than 0.4.','win',{away:true}),
 clutch('stevekerr-1997','I’ll be ready','CHI-1997','UTA-1997',4,28,86,86,'you','Tied, Game 6, 28 seconds. Everybody will be on Jordan.'),
 clutch('johnstockton-1997','To the Finals','UTA-1997','HOU-1997',4,12,100,100,'you','Tied in Houston with the Finals on the line.','win',{away:true}),
 clutch('roberthorry-2002','Big Shot Rob','LAL-2002','SAC-2002',4,12,97,99,'you','Down two at home. A loss puts you behind 3–1.'),
 clutch('reggiemiller-1995','8.9 seconds','IND-1995','NYK-1995',4,19,99,105,'you','Down six at the Garden with 19 seconds left. Yes, really.','win',{away:true}),
 clutch('damianlillard-2019','The wave','POR-2019','OKC-2019',4,18,115,115,'you','Tied, last shot, and a win ends the series.'),
 clutch('kyrieirving-2016','The step-back','CLE-2016','GSW-2016',4,69,89,89,'you','Game 7, tied, a little over a minute.','win',{away:true}),
 clutch('rayallen-2013','The corner','MIA-2013','SAS-2013',4,28,89,94,'you','Down five, 28 seconds, and they’re bringing the trophy out.'),
 clutch('klaythompson-2015','The quarter','GSW-2015','SAC-2015',3,150,58,58,'you','Hit four threes with Klay before the quarter is over.',{player:'klaythompson',stat:'threes',need:4},{until:'quarter'}),
 clutch('kawhileonard-2019','Four bounces','TOR-2019','PHI-2019',4,9,90,90,'you','Game 7, tied, nine seconds. Overtime is allowed.'),
 clutch('dirknowitzki-2011','24 for 24','DAL-2011','OKC-2011',4,150,96,95,'you','Put up 10 with Dirk and win Game 1.','win',{also:{player:'dirknowitzki',stat:'pts',need:10}}),
 clutch('kevindurant-2017','The pull-up','GSW-2017','CLE-2017',4,75,108,113,'you','Down five in Cleveland with 75 seconds left.','win',{away:true}),
 clutch('dwyanewade-2006','Game 5','MIA-2006','DAL-2006',4,40,91,93,'you','Down two with 40 seconds left, and the series is tied.'),
 clutch('tracymcgrady-2005','Thirteen in thirty-five','HOU-2005','SAS-2005',4,40,68,76,'you','Down eight, 40 seconds. He did it in 35.'),
 clutch('giannisantetokounmpo-2021','Fifty for the ring','MIL-2021','PHX-2021',4,180,84,84,'you','Get 12 with Giannis in the last three minutes and win the title.','win',{also:{player:'giannisantetokounmpo',stat:'pts',need:12}}),
 clutch('stephencurry-2016','From the logo','GSW-2016','OKC-2016',5,30,118,118,'you','Overtime in Oklahoma City, tied, 30 seconds. Take it from wherever you want.','win',{away:true,top:true}),
 clutch('lebronjames-2016','Game 7','CLE-2016','GSW-2016',4,150,87,87,'cpu','Tied late in Game 7. Win it, and get a block with LeBron on the way.','win',{away:true,top:true,also:{player:'lebronjames',stat:'blk',need:1}}),
 clutch('michaeljordan-1998','The last one','CHI-1998','UTA-1998',4,42,83,86,'you','Down three, 42 seconds, in the loudest building in the league.','win',{away:true,top:true}),
 clutch('kobebryant-2006','Eighty-one','LAL-2006','TOR-2006',3,240,63,71,'you','Score 28 with Kobe and come all the way back.','win',{top:true,also:{player:'kobebryant',stat:'pts',need:28}}),
];
// Stars are how hard the other team plays. All three on the board and the card is yours.
export const STAR_LEVELS=[{stars:1,name:'Pro',sharp:.42,credits:400},{stars:2,name:'All-Star',sharp:.68,credits:900},{stars:3,name:'Legend',sharp:.92,credits:2000}];
export const nightCardId=game=>game.id+'-night';
export const nightTitle=(library,game)=>{const [a,b]=[game.team,game.foe].map(key=>{const [code,season]=key.split('-');return seasonLabel(Number(season))+' '+teamName(code);});return a+' vs '+b;};
const key=name=>String(name||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const lineOf=(lines,player)=>lines.find(line=>line.side==='you'&&key(line.card.player.name)===player);
// `lines` comes from everyLine(court). Says whether it was done, and how far along each part is.
export function judgeNight(game,court,lines){
 const parts=[],won=court.over?.winner==='you'||game.until==='quarter';
 if(game.goal==='win')parts.push({text:'Win',done:court.over?.winner==='you'});
 for(const want of [game.goal!=='win'?game.goal:null,game.also].filter(Boolean)){const row=lineOf(lines,want.player)?.row,have=Number(row?.[want.stat])||0;parts.push({text:({pts:'points',threes:'threes',blk:'blocks'})[want.stat],have:Math.min(have,want.need),need:want.need,done:have>=want.need});}
 return {done:won&&parts.every(part=>part.done),parts};
}
export const needLine=game=>[game.goal==='win'?'Win':null,...[game.goal!=='win'?game.goal:null,game.also].filter(Boolean).map(want=>want.need+' '+({pts:'points',threes:'threes',blk:want.need===1?'block':'blocks'})[want.stat])].filter(Boolean).join(', ');
