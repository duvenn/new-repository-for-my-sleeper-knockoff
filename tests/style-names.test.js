import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// Two screens once used the same style name, and the one loaded last bent the other out of shape: the sealed pack was
// squashed into a strip by the player plate. A name with a plain rule of its own may only have one in one file.
const SHARED=/^(ui-|is-|has-|tier-)|^(on|active|done|won|lost|up|down|ghost|you|cpu|ok|locked|mine|real)$/;
// The newer file is meant to restyle these.
const ON_PURPOSE=new Set(['cg-pad','cg-stick','cg-ring','hub','rr-hero','topbar','lineup-slot','toast','mc-hero','mc-hero-copy']);
test('no two style files lay out the same name',()=>{
 const files=fs.readdirSync('src').filter(f=>f.endsWith('.css')),own=new Map();
 for(const f of files){let depth=0;const text=fs.readFileSync('src/'+f,'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
  for(const m of text.matchAll(/([^{}]*)\{([^{}]*)\}/g)){for(const part of m[1].split(',')){const name=part.trim().match(/^\.([a-zA-Z][\w-]*)$/)?.[1];if(!name||SHARED.test(name)||ON_PURPOSE.has(name)||!/(^|;)\s*(display|position)\s*:/.test(m[2]))continue;if(!own.has(name))own.set(name,new Set());own.get(name).add(f);}}}
 assert.deepEqual([...own].filter(([,v])=>v.size>1).map(([n,v])=>n+': '+[...v].join(', ')),[]);
});
