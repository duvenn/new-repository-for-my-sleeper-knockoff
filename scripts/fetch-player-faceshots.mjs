#!/usr/bin/env node
/**
 * Backfill missing/broken basketball player headshots from ESPN's public search.
 * Exact normalized name matching only; ambiguous or non-NBA results are not assigned.
 *
 * node scripts/fetch-player-faceshots.mjs
 * node scripts/fetch-player-faceshots.mjs --limit 50
 * node scripts/fetch-player-faceshots.mjs --offset 0 --limit 50
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROSTER = path.join(ROOT, 'public/assets/myteam-player-photos/roster-map.json');
const OUT = path.join(ROOT, 'public/assets/player-faceshots');
const MANIFEST = path.join(OUT, 'faceshot-manifest.json');
const UA = 'PlayCourtsideFaceShotBackfill/1.0'; // Trigger the faceshot backfill workflow.
const sleep = ms => new Promise(r => setTimeout(r, ms));
const norm = s => String(s || '').normalize('NFKD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

const args = process.argv.slice(2);
const value = flag => { const i=args.indexOf(flag); return i<0?null:args[i+1]; };
const offset = Math.max(0, Number(value('--offset') || 0));
const limit = Math.max(1, Number(value('--limit') || Infinity));

async function fetchRetry(url, options={}, tries=4) {
  let last;
  for(let i=0;i<tries;i++){
    try {
      const res=await fetch(url,{...options,headers:{'User-Agent':UA,...options.headers}});
      if(res.ok)return res;
      last=new Error('HTTP '+res.status+' '+url);
      if(![429,500,502,503,504].includes(res.status))throw last;
      await sleep(Math.max(Number(res.headers.get('retry-after')||0)*1000,800*(i+1)));
    } catch(e) {
      last=e;
      if(i===tries-1)throw e;
      await sleep(700*(i+1));
    }
  }
  throw last;
}

function collectPlayers(root, out=[]) {
  if(!root || typeof root!=='object')return out;
  if(Array.isArray(root)){for(const v of root)collectPlayers(v,out);return out;}
  if((root.type==='player'||root.type==='athlete') && root.id && root.name)out.push(root);
  for(const [k,v] of Object.entries(root)) if(v && typeof v==='object')collectPlayers(v,out);
  return out;
}

async function findESPN(player) {
  const url='https://site.web.api.espn.com/apis/search/v2?'+new URLSearchParams({query:player.name,limit:'10',sport:'basketball'});
  const data=await (await fetchRetry(url,{headers:{Accept:'application/json'}})).json();
  const candidates=collectPlayers(data).filter(p=>norm(p.name)===norm(player.name));
  const nba=candidates.filter(p=>{
    const league=String(p.league||p.leagueName||p.description||'').toLowerCase();
    const sport=String(p.sport||'basketball').toLowerCase();
    return sport.includes('basketball') && (league.includes('nba') || !league);
  });
  const unique=[...new Map(nba.map(p=>[String(p.id),p])).values()];
  if(unique.length!==1)return {status:unique.length?'ambiguous-exact-match':'no-exact-match',matches:unique.map(p=>({id:p.id,name:p.name,league:p.league||p.description||null}))};
  const p=unique[0];
  const urlImage=p.image || p.headshot || ('https://a.espncdn.com/i/headshots/nba/players/full/'+encodeURIComponent(p.id)+'.png');
  return {status:'matched',id:String(p.id),name:p.name,url:urlImage,profile:p.link||null};
}

async function main(){
  const roster=JSON.parse(await fs.readFile(ROSTER,'utf8'));
  const players=roster.players.slice(offset,offset+limit);
  await fs.mkdir(OUT,{recursive:true});
  const manifest={generatedAt:new Date().toISOString(),source:'ESPN public basketball search',rosterSnapshotDate:roster.snapshotDate,rosterTotal:roster.players.length,offset,totalChecked:players.length,downloaded:0,alreadyHadWorking:0,noExactMatch:0,ambiguous:0,errors:0,players:[]};
  for(let i=0;i<players.length;i++){
    const p=players[i];
    try{
      if(p.headshotUrl){
        const check=await fetchRetry(p.headshotUrl,{method:'GET'});
        const type=check.headers.get('content-type')||'';
        if(type.startsWith('image/')){
          await check.arrayBuffer();
          manifest.alreadyHadWorking++;
          manifest.players.push({id:p.id,name:p.name,team:p.team,status:'existing-headshot-works',url:p.headshotUrl});
          continue;
        }
      }
      const found=await findESPN(p);
      await sleep(250);
      if(found.status!=='matched'){
        if(found.status==='ambiguous-exact-match')manifest.ambiguous++; else manifest.noExactMatch++;
        manifest.players.push({id:p.id,name:p.name,team:p.team,...found});
        continue;
      }
      const response=await fetchRetry(found.url,{headers:{Accept:'image/*'}});
      const type=response.headers.get('content-type')||'';
      const bytes=Buffer.from(await response.arrayBuffer());
      if(!type.startsWith('image/') || bytes.length<1500){
        manifest.errors++;
        manifest.players.push({id:p.id,name:p.name,team:p.team,status:'invalid-image-response',sourceUrl:found.url,contentType:type,bytes:bytes.length});
        continue;
      }
      const ext=type.includes('webp')?'webp':type.includes('jpeg')||type.includes('jpg')?'jpg':'png';
      const filename=norm(p.name).replace(/\\s+/g,'-')+'-'+found.id+'.'+ext;
      await fs.writeFile(path.join(OUT,filename),bytes);
      manifest.downloaded++;
      manifest.players.push({id:p.id,name:p.name,team:p.team,status:'downloaded-needs-visual-review',espnId:found.id,sourceUrl:found.url,profile:found.profile,file:filename,bytes:bytes.length});
    }catch(e){
      manifest.errors++;
      manifest.players.push({id:p.id,name:p.name,team:p.team,status:'error',error:String(e.message||e)});
    }
    if((i+1)%10===0)console.log('Checked '+(i+1)+'/'+players.length+'; downloaded '+manifest.downloaded);
    await sleep(150);
  }
  await fs.writeFile(MANIFEST,JSON.stringify(manifest,null,2)+'\\n');
  console.log(JSON.stringify({totalChecked:manifest.totalChecked,downloaded:manifest.downloaded,alreadyHadWorking:manifest.alreadyHadWorking,noExactMatch:manifest.noExactMatch,ambiguous:manifest.ambiguous,errors:manifest.errors,manifest:'public/assets/player-faceshots/faceshot-manifest.json'},null,2));
}
main().catch(e=>{console.error(e);process.exit(1);});
