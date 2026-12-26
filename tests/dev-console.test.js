import test from 'node:test';
import assert from 'node:assert/strict';
import {isDeveloper,DEVELOPER_USER_ID} from '../supabase/functions/dev-console/access.ts';
import {buildChecks,missingAccess} from '../supabase/functions/dev-console/checks.ts';

const open={select:true,insert:true,update:true};
const names=['player_game_stats','lock_ins','game_picks','league_members','leagues','players'];
const now=Date.parse('2026-12-26T08:00:00Z');
const healthy=()=>({tables:names.map(name=>({name,server:open})),tableErrors:[],mynbaSaves:[{problems:[]}],myteamSaves:[],connections:5,maxConnections:60,feeds:{players:530,withPhoto:530,withStats:135,lastStats:'2026-12-26T07:00:00Z'},functionErrors:[]});
const probes=[{name:'simulate-week',status:'ok',http:200,ms:80,detail:''}];
const status=(data,id,p=probes)=>buildChecks(data,p,120,now).find(check=>check.id===id).status;

test('only the owner and server-assigned developers pass',()=>{
 assert.equal(isDeveloper({id:DEVELOPER_USER_ID}),true);
 assert.equal(isDeveloper({id:'x',app_metadata:{role:'developer'}}),true);
 assert.equal(isDeveloper({id:'x',app_metadata:{role:'tester'}}),false);
 assert.equal(isDeveloper({id:'x',user_metadata:{role:'developer'}}),false);
 for(const user of [null,undefined,{},{app_metadata:{role:'developer'}}])assert.equal(isDeveloper(user),false);
});
test('a healthy project passes every check',()=>{
 for(const check of buildChecks(healthy(),probes,120,now))assert.equal(check.status,'ok',check.label+': '+check.detail);
});
test('missing data is unknown, never working',()=>{
 const data={...healthy(),mynbaSaves:null,feeds:null,maxConnections:null};
 assert.equal(status(data,'mynba'),'unknown');assert.equal(status(data,'players'),'unknown');assert.equal(status(data,'connections'),'unknown');
 assert.equal(status(data,'functions',[]),'unknown');
});
test('failures are reported as failures',()=>{
 assert.equal(status({...healthy(),tableErrors:[{table:'mynba_saves (contents)',error:'permission denied'}]},'mynba'),'fail');
 assert.equal(status({...healthy(),myteamSaves:[{problems:['Two cards share the same id']}]},'myteam'),'warn');
 assert.equal(status(healthy(),'functions',[{name:'simulate-week',status:'fail'}]),'fail');
 assert.equal(status({...healthy(),functionErrors:[{created_at:'2026-12-26T07:30:00Z'}]},'errors'),'warn');
});
test('a function that cannot use its tables is named',()=>{
 const data=healthy();data.tables.find(table=>table.name==='league_members').server={};
 assert.deepEqual(missingAccess(data.tables),[{name:'manage-bot-teams',missing:['read league_members','add to league_members']}]);
 assert.equal(status(data,'access'),'fail');
});
