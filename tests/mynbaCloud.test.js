import test from 'node:test';
import assert from 'node:assert/strict';
import {loadOrMigrateMyNBASave,persistMyNBASave} from '../src/lib/mynbaCloud.js';

function createMockSupabase({data=null,readError=null,writeError=null}={}){
 const calls={selects:0,reads:0,upserts:[]};
 const client={
  from(table){
   assert.equal(table,'mynba_saves');
   const query={
    select(){calls.selects++;return query;},
    eq(){return query;},
    async maybeSingle(){calls.reads++;return {data,error:readError};},
    async upsert(row,options){calls.upserts.push({row,options});return {error:writeError};},
   };
   return query;
  },
 };
 return {client,calls};
}

test('MyNBA refuses to migrate or overwrite if cloud save reading fails',async()=>{
 const {client,calls}=createMockSupabase({readError:new Error('network unavailable')});
 const local={franchise:'CHI',season:2027,day:4,gamesSimulated:45,games:[{id:'saved-game'}]};
 await assert.rejects(()=>loadOrMigrateMyNBASave(client,'developer-user',local),/network unavailable/);
 assert.equal(calls.upserts.length,0);
});

test('MyNBA loads the existing cloud franchise without replacing it',async()=>{
 const cloudSave={franchise:'CHI',season:2027,day:4,gamesSimulated:45,games:[{id:'existing-game'}]};
 const {client,calls}=createMockSupabase({data:{save_state:cloudSave}});
 const result=await loadOrMigrateMyNBASave(client,'developer-user',{franchise:'CHA',season:2026});
 assert.equal(result.source,'cloud');
 assert.equal(result.saveState.franchise,'CHI');
 assert.equal(result.saveState.games[0].id,'existing-game');
 assert.equal(calls.upserts.length,0);
});

test('MyNBA only creates a cloud save when no existing row is returned',async()=>{
 const local={franchise:'MIA',season:2030,day:12,gamesSimulated:165,games:[{id:'local-game'}]};
 const {client,calls}=createMockSupabase({data:null});
 const result=await loadOrMigrateMyNBASave(client,'developer-user',local);
 assert.equal(result.source,'migrated');
 assert.equal(result.saveState.franchise,'MIA');
 assert.equal(calls.upserts.length,1);
 assert.equal(calls.upserts[0].row.save_state.games[0].id,'local-game');
 assert.deepEqual(calls.upserts[0].options,{onConflict:'user_id,save_slot'});
});

test('MyNBA persist writes the current franchise and record metadata',async()=>{
 const {client,calls}=createMockSupabase();
 await persistMyNBASave(client,'developer-user',{
  franchise:'BOS',season:2031,day:18,wins:{BOS:12},losses:{BOS:5},gamesSimulated:255,
 });
 assert.equal(calls.upserts.length,1);
 const row=calls.upserts[0].row;
 assert.equal(row.user_id,'developer-user');
 assert.equal(row.franchise,'BOS');
 assert.equal(row.season,2031);
 assert.equal(row.day,18);
 assert.equal(row.games_simulated,255);
 assert.equal(row.save_state.wins.BOS,12);
});
