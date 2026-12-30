// What a player has done lately. One hot or cold month says less than two full seasons, so ratings blend both.
import {PAST_FORM} from '../../data/pastForm.js';

export const formKey=name=>String(name||'').replace(/\s+(jr|sr|ii|iii|iv|v)\.?$/i,'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const {min,max}=Math;
let book=null;
const open=()=>book??=new Map(PAST_FORM.split('|').filter(Boolean).map(row=>{const at=row.lastIndexOf(' '),marks=row.slice(at+1);return [row.slice(0,at),[0,2,4].map(i=>Number(marks.slice(i,i+2))||0)];}));
// His level coming into this season, or null for somebody new to the league.
export function pastLevel(name){
 const row=open().get(formKey(name));if(!row)return null;const [a,b,c]=row;
 return a&&b?a*.68+b*.32:a||(b?b-1.5:c?c-3:null);
}
// Forty games in, this season counts as much as everything before it. Young players change faster, so theirs counts sooner.
export function blend(now,games,past,age){
 if(past===null)return now===undefined?66:(games*now+690)/(games+10);
 if(now===undefined)return past-1;
 const old=40*(age<=22?.55:age<=24?.8:1);return (games*now+old*past)/(games+old);
}
// Where the best, 50th best and 300th best players in the league sit on the scale.
const CURVE=[[0,97.4],[2,97],[5,96],[7,94.6],[13,93],[18,91],[23,88.6],[28,87],[45,84.5],[70,82.5],[100,81],[140,79],[200,77],[260,75],[330,73],[400,71],[470,69],[530,67.5],[640,65]];
export const curve=rank=>{for(let i=1;i<CURVE.length;i++)if(rank<=CURVE[i][0]){const [a,x]=CURVE[i-1],[b,y]=CURVE[i];return x+(y-x)*(rank-a)/(b-a);}return 64;};
// The scale franchises used before 0.3, kept only so older saves can be moved over without shuffling anyone.
const OLD=[[0,98],[1,96.5],[3,95],[6,93],[12,90],[20,87.5],[35,85],[60,82],[95,79.5],[150,76.5],[210,74],[280,71.5],[360,69],[440,66.5],[520,64],[620,61]];
export function fromOldScale(value){
 if(value>=OLD[0][1])return min(99,value);const last=OLD.at(-1);if(value<=last[1])return max(50,value+(curve(last[0])-last[1])*max(0,1-(last[1]-value)/12));
 for(let i=1;i<OLD.length;i++)if(value>=OLD[i][1]){const [a,x]=OLD[i-1],[b,y]=OLD[i];return curve(a+(b-a)*(x-value)/(x-y));}return value;
}
