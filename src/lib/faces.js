// ESPN's own resizer turns a 1040px portrait into the size a screen needs. Same photo, a tenth of the download.
export const faceUrl=(url,width=350)=>{const m=String(url||'').match(/^https:\/\/a\.espncdn\.com(\/i\/headshots\/.+\.png)$/);return m?'https://a.espncdn.com/combiner/i?img='+m[1]+'&w='+width+'&h='+Math.round(width*.727):url||null;};
export const topFive=pool=>[...(pool||[])].filter(p=>p.headshotUrl&&p.team!=='FA').sort((a,b)=>b.overall-a.overall||(b.stats?.ppg||0)-(a.stats?.ppg||0)).slice(0,5);
