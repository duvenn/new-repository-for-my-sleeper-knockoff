// Retired greats. Ratings are Courtside's own card ratings, not an official ranking.
// Team is where the card's colors come from, using that franchise's current code. The last number is the player's NBA id.
const ROWS=[
['Michael Jordan','SG','CHI',99,23,893],['Kareem Abdul-Jabbar','C','LAL',98,33,76003],['Magic Johnson','PG','LAL',98,32,77142],['Larry Bird','SF','BOS',98,33,1449],['Shaquille O’Neal','C','LAL',98,34,406],['Kobe Bryant','SG','LAL',98,24,977],['Wilt Chamberlain','C','PHI',98,13,76375],
['Tim Duncan','PF','SAS',97,21,1495],['Bill Russell','C','BOS',97,6,78049],['Hakeem Olajuwon','C','HOU',97,34,165],['Oscar Robertson','PG','MIL',96,1,600015],['Jerry West','PG','LAL',96,44,78497],['Julius Erving','SF','PHI',96,6,76681],['Dirk Nowitzki','PF','DAL',96,41,1717],['Kevin Garnett','PF','MIN',96,21,708],['David Robinson','C','SAS',96,50,764],
['Dwyane Wade','SG','MIA',95,3,2548],['Allen Iverson','SG','PHI',95,3,947],['Karl Malone','PF','UTA',95,32,252],['John Stockton','PG','UTA',95,12,304],['Charles Barkley','PF','PHX',95,34,787],['Moses Malone','C','PHI',95,2,77449],['Isiah Thomas','PG','DET',95,11,78318],['Scottie Pippen','SF','CHI',95,33,937],['Elgin Baylor','SF','LAL',95,22,76127],
['Patrick Ewing','C','NYK',94,33,121],['Steve Nash','PG','PHX',94,13,959],['Kevin McHale','PF','BOS',93,32,1450],['Jason Kidd','PG','BKN',93,5,467],['Gary Payton','PG','OKC',93,20,56],['Clyde Drexler','SG','POR',93,22,17],['Dominique Wilkins','SF','ATL',93,21,1122],['Tracy McGrady','SG','ORL',93,1,1503],
['Ray Allen','SG','BOS',92,20,951],['Paul Pierce','SF','BOS',92,34,1718],['Reggie Miller','SG','IND',92,31,397],['George Gervin','SG','SAS',92,44,76804],['Pete Maravich','SG','ATL',92,44,77459],['Carmelo Anthony','SF','DEN',92,15,2546],['Alonzo Mourning','C','MIA',92,33,297],
['Vince Carter','SG','TOR',91,15,1713],['Dennis Rodman','PF','CHI',91,91,23],['Dikembe Mutombo','C','DEN',91,55,87],['Chris Webber','PF','SAC',91,4,185],['Pau Gasol','PF','LAL',91,16,2200],['Yao Ming','C','HOU',91,11,2397],['Tony Parker','PG','SAS',91,9,2225],['Grant Hill','SF','DET',91,33,255],
['Manu Ginobili','SG','SAS',90,20,1938],['Ben Wallace','C','DET',90,3,1112],['Penny Hardaway','PG','ORL',90,1,358],
];
export const nbaFace=id=>'https://cdn.nba.com/headshots/nba/latest/1040x760/'+id+'.png';
export const LEGENDS=ROWS.map(([name,position,team,overall,number,nba])=>({id:'legend-'+name.toLowerCase().replace(/[^a-z]+/g,'-'),name,position,team,overall,number,headshotUrl:nbaFace(nba),stats:{legend:true,overall},injuryStatus:'Retired'}));
export const isLegend=player=>String(player?.id||'').startsWith('legend-');
const FACES=new Map(LEGENDS.flatMap(p=>[[p.id,p.headshotUrl],[p.name,p.headshotUrl]]));
// Cards pulled before legends had photos were saved without one, so look it up again.
export const legendFace=player=>player?FACES.get(player.id)||(player.stats?.legend||player.injuryStatus==='Retired'?FACES.get(player.name):null)||null:null;
