// The 30 teams. Every mode uses these; the franchise engine itself lives in src/lib/gm.
export const NBA_TEAMS = [
 ['ATL','Atlanta Hawks',80],['BOS','Boston Celtics',91],['BKN','Brooklyn Nets',77],['CHA','Charlotte Hornets',76],['CHI','Chicago Bulls',78],['CLE','Cleveland Cavaliers',88],['DAL','Dallas Mavericks',86],['DEN','Denver Nuggets',91],['DET','Detroit Pistons',80],['GSW','Golden State Warriors',84],['HOU','Houston Rockets',87],['IND','Indiana Pacers',83],['LAC','LA Clippers',83],['LAL','Los Angeles Lakers',88],['MEM','Memphis Grizzlies',83],['MIA','Miami Heat',83],['MIL','Milwaukee Bucks',85],['MIN','Minnesota Timberwolves',90],['NOP','New Orleans Pelicans',80],['NYK','New York Knicks',90],['OKC','Oklahoma City Thunder',95],['ORL','Orlando Magic',86],['PHI','Philadelphia 76ers',84],['PHX','Phoenix Suns',85],['POR','Portland Trail Blazers',77],['SAC','Sacramento Kings',82],['SAS','San Antonio Spurs',87],['TOR','Toronto Raptors',79],['UTA','Utah Jazz',75],['WAS','Washington Wizards',74]
];
export const EAST_TEAMS = ['ATL','BOS','BKN','CHA','CHI','CLE','DET','IND','MIA','MIL','NYK','ORL','PHI','TOR','WAS'];
export const WEST_TEAMS = ['DAL','DEN','GSW','HOU','LAC','LAL','MEM','MIN','NOP','OKC','PHX','POR','SAC','SAS','UTA'];
// A modded league can rename a team and give it another logo and colors. Only MyFranchise sets these, and only while it's
// open, so the rest of the app never sees them.
let mods=new Map();
export const setTeamMods=list=>{mods=new Map((list||[]).map(t=>[t.code,t]));};
export const teamLogo = abbr => {
 const own=mods.get(abbr)?.logo;if(own)return own;
 const codes={ATL:'atl',BOS:'bos',BKN:'bkn',CHA:'cha',CHI:'chi',CLE:'cle',DAL:'dal',DEN:'den',DET:'det',GSW:'gs',HOU:'hou',IND:'ind',LAC:'lac',LAL:'lal',MEM:'mem',MIA:'mia',MIL:'mil',MIN:'min',NOP:'no',NYK:'ny',OKC:'okc',ORL:'orl',PHI:'phi',PHX:'phx',POR:'por',SAC:'sac',SAS:'sa',TOR:'tor',UTA:'utah',WAS:'wsh'};
 return 'https://a.espncdn.com/i/teamlogos/nba/500/'+(codes[abbr]||String(abbr||'nba').toLowerCase())+'.png';
};
export const teamInfo = abbr => {const row=NBA_TEAMS.find(t=>t[0]===abbr)||NBA_TEAMS[0],own=mods.get(row[0])?.name;return own?[row[0],own,row[2]]:row;};
