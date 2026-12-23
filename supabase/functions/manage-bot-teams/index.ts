import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const cors={
 'Access-Control-Allow-Origin':'*',
 'Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type',
 'Access-Control-Allow-Methods':'POST, OPTIONS',
};
const teamNames=['Baseline Bandits','Paint Protectors','Fastbreak Union','Triple Threat','Rim Check','Board Crashers','Full Court Force','Bucket Getters','Corner Three Club','Lockdown Unit','Second Chance','Transition Crew','Clutch Collective','No Look Passers','Switch Everything','The Rotation'];

Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST')return new Response(JSON.stringify({error:'Use POST.'}),{status:405,headers:{...cors,'Content-Type':'application/json'}});
 try{
  const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if(!url||!anon||!service)throw new Error('Supabase server environment is incomplete.');
  const authorization=req.headers.get('Authorization');
  if(!authorization)throw new Error('Sign in as the league commissioner.');
  const userClient=createClient(url,anon,{global:{headers:{Authorization:authorization}}});
  const {data:{user},error:userError}=await userClient.auth.getUser();
  if(userError||!user)throw new Error('Your session could not be verified.');
  const body=await req.json(),leagueId=String(body?.league_id||''),teamCount=Math.max(2,Math.min(16,Math.floor(Number(body?.team_count)||8)));
  const strategy=['balanced','best_available','upside'].includes(body?.strategy)?body.strategy:'balanced';
  if(!leagueId)throw new Error('league_id is required.');
  const {data:league,error:leagueError}=await userClient.from('leagues').select('id,commissioner_id,settings').eq('id',leagueId).single();
  if(leagueError)throw leagueError;
  if(league.commissioner_id!==user.id)throw new Error('Only the commissioner can add AI managers.');
  const admin=createClient(url,service,{auth:{autoRefreshToken:false,persistSession:false}});
  const {count,error:countError}=await admin.from('league_members').select('*',{count:'exact',head:true}).eq('league_id',leagueId);
  if(countError)throw countError;
  const existing=Number(count||0);
  if(existing>teamCount)throw new Error('The requested team count is below the current number of managers.');
  const needed=teamCount-existing,created=[];
  for(let index=0;index<needed;index++){
   const ordinal=existing+index+1;
   const suffix=crypto.randomUUID();
   const email='bot-'+suffix+'@courtside.invalid';
   const password=Array.from(crypto.getRandomValues(new Uint8Array(36))).map(byte=>byte.toString(16).padStart(2,'0')).join('');
   const {data:createdUser,error:createError}=await admin.auth.admin.createUser({
    email,password,email_confirm:true,
    user_metadata:{display_name:'AI Manager '+String(ordinal).padStart(2,'0'),courtside_bot:true},
   });
   if(createError)throw createError;
   const userId=createdUser.user?.id;
   if(!userId)throw new Error('Could not create an AI manager profile.');
   const teamName=teamNames[(ordinal-1)%teamNames.length]+(ordinal>teamNames.length?' '+Math.ceil(ordinal/teamNames.length):'');
   const {error:memberError}=await admin.from('league_members').insert({
    league_id:leagueId,user_id:userId,team_name:teamName,team_logo:teamName.split(/\\s+/).map(part=>part[0]).join('').slice(0,3).toUpperCase(),
    role:'manager',is_bot:true,bot_strategy:strategy,
   });
   if(memberError){await admin.auth.admin.deleteUser(userId);throw memberError;}
   created.push({user_id:userId,team_name:teamName,is_bot:true});
  }
  const settings={...(league.settings||{}),teamCount,botTeamsEnabled:true,botStrategy:strategy};
  const {error:updateError}=await admin.from('leagues').update({settings}).eq('id',leagueId);
  if(updateError)throw updateError;
  return new Response(JSON.stringify({created:created.length,total:existing+created.length,team_count:teamCount,strategy,teams:created}),{headers:{...cors,'Content-Type':'application/json'}});
 }catch(error){
  const message=error instanceof Error?error.message:'Could not add AI managers.';
  return new Response(JSON.stringify({error:message}),{status:400,headers:{...cors,'Content-Type':'application/json'}});
 }
});
