export function compareVersions(a,b){
 const left=String(a||'0').split('.').map(Number),right=String(b||'0').split('.').map(Number);
 for(let i=0;i<Math.max(left.length,right.length);i++){
  const x=left[i]||0,y=right[i]||0;
  if(x!==y)return x>y?1:-1;
 }
 return 0;
}
export const isNewer=(deployed,loaded)=>/^\d+(\.\d+)*$/.test(String(deployed||''))&&compareVersions(deployed,loaded)>0;

// Notes can be stored before their version is live. Only show what this build contains.
export function groupReleases(rows,loadedVersion){
 const groups=new Map();
 for(const row of rows||[]){
  if(compareVersions(row.version,loadedVersion)>0)continue;
  if(!groups.has(row.version))groups.set(row.version,{version:row.version,date:row.released_on,entries:[]});
  groups.get(row.version).entries.push(row);
 }
 return [...groups.values()].map(group=>({...group,entries:group.entries.sort((a,b)=>a.position-b.position)})).sort((a,b)=>compareVersions(b.version,a.version));
}

// What an audience is allowed to see. The database enforces this; developers use it to preview the other views.
export const visibleTo=(viewer,audience)=>audience==='everyone'||viewer==='developer'||(viewer==='tester'&&audience==='tester');
