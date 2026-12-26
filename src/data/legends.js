// Retired greats. Ratings are Courtside's own card ratings, not an official ranking.
// Team is where the card's colors come from, using that franchise's current code.
const ROWS=[
['Michael Jordan','SG','CHI',99,23],['Kareem Abdul-Jabbar','C','LAL',98,33],['Magic Johnson','PG','LAL',98,32],['Larry Bird','SF','BOS',98,33],['Shaquille O’Neal','C','LAL',98,34],['Kobe Bryant','SG','LAL',98,24],['Wilt Chamberlain','C','PHI',98,13],
['Tim Duncan','PF','SAS',97,21],['Bill Russell','C','BOS',97,6],['Hakeem Olajuwon','C','HOU',97,34],['Oscar Robertson','PG','MIL',96,1],['Jerry West','PG','LAL',96,44],['Julius Erving','SF','PHI',96,6],['Dirk Nowitzki','PF','DAL',96,41],['Kevin Garnett','PF','MIN',96,21],['David Robinson','C','SAS',96,50],
['Dwyane Wade','SG','MIA',95,3],['Allen Iverson','SG','PHI',95,3],['Karl Malone','PF','UTA',95,32],['John Stockton','PG','UTA',95,12],['Charles Barkley','PF','PHX',95,34],['Moses Malone','C','PHI',95,2],['Isiah Thomas','PG','DET',95,11],['Scottie Pippen','SF','CHI',95,33],['Elgin Baylor','SF','LAL',95,22],
['Patrick Ewing','C','NYK',94,33],['Steve Nash','PG','PHX',94,13],['Kevin McHale','PF','BOS',93,32],['Jason Kidd','PG','BKN',93,5],['Gary Payton','PG','OKC',93,20],['Clyde Drexler','SG','POR',93,22],['Dominique Wilkins','SF','ATL',93,21],['Tracy McGrady','SG','ORL',93,1],
['Ray Allen','SG','BOS',92,20],['Paul Pierce','SF','BOS',92,34],['Reggie Miller','SG','IND',92,31],['George Gervin','SG','SAS',92,44],['Pete Maravich','SG','ATL',92,44],['Carmelo Anthony','SF','DEN',92,15],['Alonzo Mourning','C','MIA',92,33],
['Vince Carter','SG','TOR',91,15],['Dennis Rodman','PF','CHI',91,91],['Dikembe Mutombo','C','DEN',91,55],['Chris Webber','PF','SAC',91,4],['Pau Gasol','PF','LAL',91,16],['Yao Ming','C','HOU',91,11],['Tony Parker','PG','SAS',91,9],['Grant Hill','SF','DET',91,33],
['Manu Ginobili','SG','SAS',90,20],['Ben Wallace','C','DET',90,3],['Penny Hardaway','PG','ORL',90,1],
];
export const LEGENDS=ROWS.map(([name,position,team,overall,number])=>({id:'legend-'+name.toLowerCase().replace(/[^a-z]+/g,'-'),name,position,team,overall,number,headshotUrl:null,stats:{legend:true,overall},injuryStatus:'Retired'}));
export const isLegend=player=>String(player?.id||'').startsWith('legend-');
