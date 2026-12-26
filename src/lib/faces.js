// The league's photo service has two sizes; ESPN's resizer makes any size. Same photo, a tenth of the download.
export const faceUrl=(url,width=350)=>{
 const text=String(url||''),nba=text.match(/^https:\/\/cdn\.nba\.com\/headshots\/nba\/latest\/1040x760\/(\d+)\.png$/);if(nba)return width>300?text:'https://cdn.nba.com/headshots/nba/latest/260x190/'+nba[1]+'.png';
 const m=text.match(/^https:\/\/a\.espncdn\.com(\/i\/headshots\/.+\.png)$/);return m?'https://a.espncdn.com/combiner/i?img='+m[1]+'&w='+width+'&h='+Math.round(width*.727):url||null;
};
export const topFive=pool=>[...(pool||[])].filter(p=>p.headshotUrl&&p.team!=='FA').sort((a,b)=>b.overall-a.overall||(b.stats?.ppg||0)-(a.stats?.ppg||0)).slice(0,5);
