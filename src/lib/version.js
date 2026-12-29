export function compareVersions(a,b){
 const left=String(a||'0').split('.').map(Number),right=String(b||'0').split('.').map(Number);
 for(let i=0;i<Math.max(left.length,right.length);i++){
  const x=left[i]||0,y=right[i]||0;
  if(x!==y)return x>y?1:-1;
 }
 return 0;
}
// The name of a version can start over (0.18.2 was followed by 0.1), so what decides is the step behind it.
export const isNewer=(live,step)=>Number.isInteger(live?.step)&&live.step>step;

// Notes can be stored before their version is live. Only show what this build contains. Updates from before the numbering
// started over are kept apart: `older` asks for those instead.
export function groupReleases(rows,loadedVersion,older=false){
 const groups=new Map();
 for(const row of rows||[]){
  if(Boolean(row.archived)!==older||(!older&&compareVersions(row.version,loadedVersion)>0))continue;
  if(!groups.has(row.version))groups.set(row.version,{version:row.version,date:row.released_on,entries:[]});
  groups.get(row.version).entries.push(row);
 }
 return [...groups.values()].map(group=>({...group,entries:group.entries.sort((a,b)=>a.position-b.position)})).sort((a,b)=>compareVersions(b.version,a.version));
}

// What an audience is allowed to see. The database enforces this; developers use it to preview the other views.
export const visibleTo=(viewer,audience)=>audience==='everyone'||viewer==='developer'||(viewer==='tester'&&audience==='tester');
