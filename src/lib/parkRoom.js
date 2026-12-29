// Other people in the park right now. Everyone in it shares one private room: you say who you are once, then where you
// are a few times a second, and only while somebody else is there to see it. Nothing is stored.
const SEND=1/6,GONE=9,MOST=6;
export function joinPark(supabase,{userId,name,card,kit}){
 const others=new Map();let channel=null,clock=0,said=0,closed=false,ready=false;const me=String(userId).slice(0,8)+Math.random().toString(36).slice(2,6);
 (async()=>{try{await supabase.realtime.setAuth?.();if(closed)return;channel=supabase.channel('park:main',{config:{private:true,broadcast:{self:false,ack:false},presence:{key:me}}});
  channel.on('presence',{event:'sync'},()=>{const state=channel.presenceState(),here=new Set();for(const [key,rows] of Object.entries(state)){const row=rows[0];if(key===me||!row)continue;here.add(key);if(!others.has(key))others.set(key,{id:key,name:String(row.name||'Player').slice(0,18),v:String(row.v||''),kit:String(row.kit||'OWN'),x:null,y:null,tx:0,ty:0,vx:0,vy:0,seen:clock,emote:null});}for(const key of others.keys())if(!here.has(key))others.delete(key);})
   .on('broadcast',{event:'w'},({payload:m})=>{const o=m&&others.get(m.i);if(!o)return;const n=v=>Math.max(-130,Math.min(200,Number(v)||0));o.tx=n(m.x);o.ty=n(m.y);if(o.x===null){o.x=o.tx;o.y=o.ty;}o.seen=clock;if(m.e)o.emote={n:Number(m.e)||1,at:clock};})
   .subscribe(status=>{if(status==='SUBSCRIBED'){ready=true;channel.track({name:String(name||'Player').slice(0,18),v:card?.v||'',kit:kit||'OWN'});}});}catch{/* the park works fine alone */}})();
 return {others,get online(){return ready;},
  step(dt,p,emote){clock+=dt;for(const o of others.values()){if(o.x===null)continue;const dx=o.tx-o.x,dy=o.ty-o.y,d=Math.hypot(dx,dy),k=Math.min(1,dt*6);if(d>30){o.x=o.tx;o.y=o.ty;}else{o.vx+=(dx*3.4-o.vx)*k;o.vy+=(dy*3.4-o.vy)*k;o.x+=o.vx*dt;o.y+=o.vy*dt;}}
   if(ready&&others.size&&(clock-said>SEND||emote)){said=clock;channel.send({type:'broadcast',event:'w',payload:{i:me,x:Math.round(p.x*10)/10,y:Math.round(p.y*10)/10,...(emote?{e:emote}:{})}});}},
  near:(p)=>[...others.values()].filter(o=>o.x!==null&&clock-o.seen<GONE*40).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y)).slice(0,MOST),
  close(){closed=true;if(channel)supabase.removeChannel(channel);}};
}
