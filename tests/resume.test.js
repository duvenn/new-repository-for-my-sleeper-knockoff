import test from 'node:test';import assert from 'node:assert/strict';
const box={};globalThis.sessionStorage={getItem:key=>box[key]??null,setItem:(key,value)=>{box[key]=String(value);},removeItem:key=>{delete box[key];}};
const fresh=()=>import('../src/lib/resume.js?'+Math.random());
test('coming back to the tab opens the same screen, without the intros',async()=>{
 const a=await fresh();assert.equal(a.startedAt(),null);assert.equal(a.skipIntro('boot'),false);a.rememberPlace({page:'myteam',tab:'home'});a.rememberPlace({vault:'packs'});
 const b=await fresh();assert.equal(b.startedAt().page,'myteam');assert.equal(b.skipIntro('boot'),true);assert.equal(b.skipIntro('boot'),false,'only once');assert.equal(b.skipIntro('mynba'),false,'other modes still open properly');assert.equal(b.skipIntro('myteam'),true);assert.equal(b.resumeOnce('vault'),'packs');assert.equal(b.resumeOnce('vault'),undefined);
});
test('the menu, old visits and signing out all start fresh',async()=>{
 const a=await fresh();a.rememberPlace({page:'mynba'});assert.ok(a.readPlace());assert.equal(a.readPlace(Date.now()+2*3600e3),null,'an hour later');
 a.rememberPlace({page:'menu'});assert.equal((await fresh()).startedAt(),null);a.rememberPlace({page:'mynba'});a.forgetPlace();assert.equal((await fresh()).startedAt(),null);
 box['courtside-where']='{broken';assert.equal((await fresh()).startedAt(),null);
});
