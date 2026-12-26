// Retired greats. Ratings are Courtside's own card ratings, not an official ranking.
// Team is where the card's colors come from, using that franchise's current code.
const ROWS=[
['Michael Jordan','SG','CHI',99],['Kareem Abdul-Jabbar','C','LAL',98],['Magic Johnson','PG','LAL',98],['Larry Bird','SF','BOS',98],['Shaquille O’Neal','C','LAL',98],['Kobe Bryant','SG','LAL',98],['Wilt Chamberlain','C','PHI',98],
['Tim Duncan','PF','SAS',97],['Bill Russell','C','BOS',97],['Hakeem Olajuwon','C','HOU',97],['Oscar Robertson','PG','MIL',96],['Jerry West','PG','LAL',96],['Julius Erving','SF','PHI',96],['Dirk Nowitzki','PF','DAL',96],['Kevin Garnett','PF','MIN',96],['David Robinson','C','SAS',96],
['Dwyane Wade','SG','MIA',95],['Allen Iverson','SG','PHI',95],['Karl Malone','PF','UTA',95],['John Stockton','PG','UTA',95],['Charles Barkley','PF','PHX',95],['Moses Malone','C','PHI',95],['Isiah Thomas','PG','DET',95],['Scottie Pippen','SF','CHI',95],['Elgin Baylor','SF','LAL',95],
['Patrick Ewing','C','NYK',94],['Steve Nash','PG','PHX',94],['Kevin McHale','PF','BOS',93],['Jason Kidd','PG','BKN',93],['Gary Payton','PG','OKC',93],['Clyde Drexler','SG','POR',93],['Dominique Wilkins','SF','ATL',93],['Tracy McGrady','SG','ORL',93],
['Ray Allen','SG','BOS',92],['Paul Pierce','SF','BOS',92],['Reggie Miller','SG','IND',92],['George Gervin','SG','SAS',92],['Pete Maravich','SG','ATL',92],['Carmelo Anthony','SF','DEN',92],['Alonzo Mourning','C','MIA',92],
['Vince Carter','SG','TOR',91],['Dennis Rodman','PF','CHI',91],['Dikembe Mutombo','C','DEN',91],['Chris Webber','PF','SAC',91],['Pau Gasol','PF','LAL',91],['Yao Ming','C','HOU',91],['Tony Parker','PG','SAS',91],['Grant Hill','SF','DET',91],
['Manu Ginobili','SG','SAS',90],['Ben Wallace','C','DET',90],['Penny Hardaway','PG','ORL',90],
];
export const LEGENDS=ROWS.map(([name,position,team,overall])=>({id:'legend-'+name.toLowerCase().replace(/[^a-z]+/g,'-'),name,position,team,overall,headshotUrl:null,stats:{legend:true,overall},injuryStatus:'Retired'}));
export const isLegend=player=>String(player?.id||'').startsWith('legend-');
