// Illustrative seed projections for development. They are not live 2026-27 rosters,
// official injury reports, or medical predictions. Keep provenance on every imported player.
const rows = [
['Nikola Jokic','C','DEN',26.4,12.4,9.0,1.4,.8,3.0,61,96,.30,.66,31,0.018],
['Shai Gilgeous-Alexander','PG','OKC',32.7,5.0,6.4,1.7,1.0,2.5,55,95,.32,.64,34,0.021],
['Luka Doncic','PG','LAL',28.2,8.1,7.8,1.4,.5,3.5,56,95,.36,.61,35,0.030],
['Giannis Antetokounmpo','PF','MIL',30.4,11.9,6.5,1.2,1.2,3.2,57,94,.34,.64,35,0.035],
['Jayson Tatum','SF','BOS',26.8,8.7,6.0,1.1,.6,2.8,49,92,.30,.60,36,0.020],
['Anthony Edwards','SG','MIN',27.4,5.8,4.5,1.2,.6,2.8,44,91,.31,.58,36,0.022],
['Victor Wembanyama','C','SAS',24.3,11.0,3.7,1.2,3.8,3.0,55,94,.29,.57,32,0.035],
['Stephen Curry','PG','GSW',23.8,4.5,6.1,1.1,.4,2.8,43,90,.30,.64,32,0.036],
['Donovan Mitchell','SG','CLE',26.6,5.2,5.1,1.5,.3,2.7,44,90,.32,.59,35,0.028],
['Tyrese Haliburton','PG','IND',18.6,3.5,9.2,1.2,.6,2.2,42,89,.23,.62,32,0.035],
['Kevin Durant','PF','HOU',26.0,6.0,4.2,.9,1.2,3.0,45,89,.29,.65,34,0.042],
['Devin Booker','SG','PHX',25.6,4.1,6.8,.9,.3,2.7,43,88,.30,.60,35,0.023],
['LeBron James','SF','LAL',24.4,7.8,8.2,1.2,.6,3.5,47,90,.30,.63,34,0.048],
['Jalen Brunson','PG','NYK',26.0,3.0,7.3,.9,.1,2.4,42,88,.31,.59,35,0.020],
['Trae Young','PG','ATL',24.2,3.1,11.6,1.3,.2,4.0,42,87,.32,.58,35,0.026],
['Domantas Sabonis','C','SAC',19.1,13.9,6.0,.8,.6,3.0,46,88,.24,.66,35,0.023],
['Bam Adebayo','C','MIA',19.0,10.2,4.0,1.1,.9,2.4,39,86,.25,.59,34,0.025],
['Jaylen Brown','SG','BOS',23.0,5.8,3.7,1.2,.4,2.5,39,86,.29,.57,35,0.025],
['Cade Cunningham','PG','DET',25.0,6.1,9.3,.9,.8,3.5,46,89,.29,.57,35,0.027],
['Ja Morant','PG','MEM',23.5,4.0,7.5,1.0,.3,3.2,42,86,.31,.57,32,0.055],
['Paolo Banchero','PF','ORL',25.0,7.0,4.8,.8,.6,3.0,42,87,.31,.55,35,0.025],
['Jaren Jackson Jr.','PF','MEM',22.5,5.5,1.8,.9,1.8,2.0,39,85,.27,.56,30,0.027],
['Scottie Barnes','SF','TOR',19.8,7.8,6.2,1.3,.9,2.5,41,86,.23,.57,35,0.026],
['Darius Garland','PG','CLE',20.6,2.7,6.7,1.0,.1,2.3,35,84,.25,.58,32,0.035],
['Chet Holmgren','C','OKC',17.5,8.0,2.3,.7,2.5,1.8,39,87,.22,.63,30,0.033],
['Tyrese Maxey','SG','PHI',26.3,3.4,6.1,1.8,.4,2.2,42,88,.28,.60,36,0.026],
['Kyrie Irving','PG','DAL',24.7,4.8,4.6,1.3,.5,1.8,41,87,.28,.62,34,0.035],
['Zion Williamson','PF','NOP',24.6,7.2,5.3,1.1,.7,2.5,43,85,.29,.64,31,0.075],
['Jamal Murray','PG','DEN',21.0,4.0,6.0,1.0,.5,2.2,36,84,.27,.59,34,0.040],
['Mikal Bridges','SF','NYK',17.6,4.5,3.7,1.0,.5,1.5,30,82,.19,.59,35,0.018],
['Franz Wagner','SF','ORL',24.0,5.7,4.7,1.1,.4,2.3,41,86,.28,.59,34,0.025],
['Alperen Sengun','C','HOU',19.1,10.3,4.9,1.1,.8,3.0,43,87,.27,.62,32,0.032],
['Jrue Holiday','PG','BOS',11.1,4.3,4.8,1.1,.4,1.3,28,82,.14,.61,30,0.022],
['De’Aaron Fox','PG','SAS',23.5,4.3,6.2,1.5,.4,2.5,39,86,.29,.58,34,0.023],
['Desmond Bane','SG','ORL',19.2,5.0,5.3,1.2,.4,2.1,36,84,.23,.60,33,0.030],
['LaMelo Ball','PG','CHA',25.2,4.9,7.4,1.4,.3,3.6,44,86,.32,.57,32,0.055],
['Rudy Gobert','C','MIN',12.0,10.9,1.4,.7,1.4,1.5,34,83,.15,.67,31,0.027],
['Jalen Williams','SF','OKC',21.6,5.3,5.1,1.6,.7,2.1,39,87,.25,.61,34,0.022],
['Evan Mobley','PF','CLE',18.5,9.3,3.2,.9,1.6,1.8,39,86,.23,.60,33,0.025],
['Brandon Ingram','SF','TOR',22.2,5.6,5.2,.7,.6,2.5,37,83,.28,.57,32,0.038],
['Julius Randle','PF','MIN',18.7,7.1,4.7,.7,.2,2.5,36,83,.26,.55,33,0.033],
['Derrick White','PG','BOS',16.4,4.5,4.8,1.0,1.2,1.4,35,85,.20,.60,33,0.020],
['DeMar DeRozan','SF','SAC',22.2,4.4,4.0,1.1,.5,1.5,38,84,.27,.60,34,0.026],
['Karl-Anthony Towns','C','NYK',24.4,12.8,3.1,.7,.7,2.5,48,89,.29,.65,35,0.028],
['James Harden','PG','LAC',22.8,5.8,8.5,1.2,.8,3.5,45,88,.29,.60,34,0.030],
['Kawhi Leonard','SF','LAC',23.7,6.1,3.6,1.7,.6,1.8,42,90,.27,.63,32,0.065],
['Brandon Miller','SF','CHA',21.0,4.5,3.5,1.0,.6,2.0,35,84,.27,.56,34,0.030],
['Coby White','PG','CHI',20.0,3.5,5.0,.8,.2,2.0,34,83,.25,.58,33,0.023],
['Jalen Green','SG','PHX',21.0,4.0,3.5,.8,.3,2.3,34,82,.29,.55,32,0.030],
['Dillon Brooks','SF','PHX',14.0,3.5,1.7,.9,.2,1.5,25,78,.18,.54,30,0.024],
['Brook Lopez','C','MIL',13.0,5.0,1.5,.5,1.8,1.0,27,81,.17,.60,28,0.027],
['Derrick Lively II','C','DAL',9.5,7.5,1.8,.7,1.4,1.0,27,80,.14,.70,27,0.040],
['Austin Reaves','SG','LAL',19.0,4.5,5.0,.9,.2,2.0,36,84,.23,.61,34,0.024],
['Jalen Duren','C','DET',12.5,11.0,2.0,.7,1.2,1.8,32,82,.18,.68,30,0.025],
['Immanuel Quickley','PG','TOR',18.0,4.0,6.5,.9,.2,1.8,34,83,.25,.58,32,0.032],
['Amen Thompson','SG','HOU',14.0,8.0,3.5,1.4,.8,1.8,34,85,.18,.61,31,0.025],
['Trey Murphy III','SF','NOP',21.0,5.0,3.0,1.1,.7,1.5,36,84,.24,.62,34,0.025],
['Jalen Johnson','PF','ATL',18.0,10.0,5.0,1.2,.8,2.5,39,86,.24,.61,34,0.028],
['Josh Giddey','PG','CHI',14.0,8.0,7.0,1.0,.5,2.5,35,83,.18,.58,32,0.025],
['Zach Edey','C','MEM',12.0,8.5,1.5,.5,1.2,1.5,29,80,.18,.63,25,0.040],
['Reed Sheppard','SG','HOU',10.0,2.5,3.0,1.0,.5,1.2,24,79,.17,.57,24,0.020]
];

export const seedPlayers = rows.map((r, i) => ({
  id: 'seed-' + (i + 1),
  provider: 'seed',
  providerId: null,
  name: r[0],
  position: r[1],
  team: r[2],
  stats: { ppg:r[3], rpg:r[4], apg:r[5], spg:r[6], bpg:r[7], topg:r[8], fppg:r[9], overall:r[10], usage:r[11], trueShooting:r[12], minutes:r[13], baseInjuryRisk:r[14] },
  injuryStatus: 'Healthy',
  source: 'illustrative-seed',
  sourceUpdatedAt: null,
}));
import { expansionPlayers } from './players-expansion.js';
seedPlayers.push(...expansionPlayers.filter(p=>!seedPlayers.some(existing=>existing.name.toLowerCase()===p.name.toLowerCase())));

const uniqueSeedNames = new Set();
const uniqueSeedPlayers = seedPlayers.filter(player => {
  const key = player.name.trim().toLowerCase();
  if (uniqueSeedNames.has(key)) return false;
  uniqueSeedNames.add(key);
  return true;
});
seedPlayers.splice(0, seedPlayers.length, ...uniqueSeedPlayers);
