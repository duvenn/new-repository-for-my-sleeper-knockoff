// Main and trim color for every NBA team.
export const TEAM_COLORS={ATL:['#c8102e','#fdb927'],BOS:['#007a33','#ffffff'],BKN:['#1d1d20','#ffffff'],CHA:['#1d1160','#00788c'],CHI:['#ce1141','#111111'],CLE:['#860038','#fdbb30'],DAL:['#00538c','#b8c4ca'],DEN:['#0e2240','#fec524'],DET:['#1d42ba','#c8102e'],GSW:['#1d428a','#ffc72c'],HOU:['#ce1141','#c4ced4'],IND:['#002d62','#fdbb30'],LAC:['#c8102e','#1d428a'],LAL:['#552583','#fdb927'],MEM:['#12173f','#5d76a9'],MIA:['#98002e','#f9a01b'],MIL:['#00471b','#eee1c6'],MIN:['#0c2340','#78be20'],NOP:['#0c2340','#c8102e'],NYK:['#006bb6','#f58426'],OKC:['#007ac1','#ef3b24'],ORL:['#0077c0','#c4ced4'],PHI:['#006bb6','#ed174c'],PHX:['#1d1160','#e56020'],POR:['#e03a3e','#111111'],SAC:['#5a2d81','#c4ced4'],SAS:['#1a1d21','#c4ced4'],TOR:['#ce1141','#1d1d20'],UTA:['#002b5c','#f9a01b'],WAS:['#002b5c','#e31837']};
// Teams from the past, for the season cards in HardwoodVault.
import {PAST_TEAMS} from '../data/pastTeams.js';
for(const [code,[,,main,trim]] of Object.entries(PAST_TEAMS))TEAM_COLORS[code]??=[main,trim];
// Colors for a modded league, put back when it closes (see setTeamMods in mynba.js).
const usual={};
export const usualColors=code=>[...(usual[code]||TEAM_COLORS[code]||['#333333','#ffffff'])];
export function modColors(list){for(const [code,pair] of Object.entries(usual)){TEAM_COLORS[code]=pair;delete usual[code];}for(const t of list||[])if(TEAM_COLORS[t.code]&&t.colors){usual[t.code]=TEAM_COLORS[t.code];TEAM_COLORS[t.code]=[...t.colors];}}
