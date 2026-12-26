// Courtside 17.1 sound replacement. Synthesized locally with Web Audio so no remote
// hotlinks, autoplay dependency, or third-party audio files are required.
let context=null, master=null, muted=false;
function audioContext(){
 const Ctx=window.AudioContext||window.webkitAudioContext;
 if(!Ctx)return null;
 if(!context){context=new Ctx();master=context.createGain();master.gain.value=.72;master.connect(context.destination);}
 if(context.state==='suspended')context.resume().catch(()=>{});
 return context;
}
function tone({frequency=440,endFrequency=frequency,duration=.16,type='sine',gain=.12,delay=0,attack=.008}={}){
 const c=audioContext();if(!c||muted)return;
 const start=c.currentTime+delay,osc=c.createOscillator(),amp=c.createGain();
 osc.type=type;osc.frequency.setValueAtTime(frequency,start);
 osc.frequency.exponentialRampToValueAtTime(Math.max(1,endFrequency),start+duration);
 amp.gain.setValueAtTime(.0001,start);amp.gain.exponentialRampToValueAtTime(gain,start+attack);
 amp.gain.exponentialRampToValueAtTime(.0001,start+duration);
 osc.connect(amp);amp.connect(master);osc.start(start);osc.stop(start+duration+.025);
}
function noise({duration=.2,gain=.1,frequency=900,delay=0}={}){
 const c=audioContext();if(!c||muted)return;
 const length=Math.max(1,Math.floor(c.sampleRate*duration)),buffer=c.createBuffer(1,length,c.sampleRate),data=buffer.getChannelData(0);
 for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*(1-i/length);
 const src=c.createBufferSource(),filter=c.createBiquadFilter(),amp=c.createGain(),start=c.currentTime+delay;
 src.buffer=buffer;filter.type='lowpass';filter.frequency.value=frequency;
 amp.gain.setValueAtTime(gain,start);amp.gain.exponentialRampToValueAtTime(.0001,start+duration);
 src.connect(filter);filter.connect(amp);amp.connect(master);src.start(start);src.stop(start+duration);
}
export function playSound(name,level=0){
 switch(name){
  case 'swish': noise({duration:.24,gain:.075,frequency:2400});tone({frequency:760,endFrequency:520,duration:.13,gain:.045});break;
  case 'miss': tone({frequency:190,endFrequency:78,duration:.38,type:'triangle',gain:.16});noise({duration:.12,gain:.06,frequency:480});break;
  case 'dunk': tone({frequency:105,endFrequency:48,duration:.34,type:'sawtooth',gain:.22});noise({duration:.24,gain:.19,frequency:620,delay:.015});tone({frequency:520,endFrequency:780,duration:.28,gain:.09,delay:.08});break;
  case 'block': tone({frequency:260,endFrequency:90,duration:.2,type:'square',gain:.09});noise({duration:.1,gain:.12,frequency:1100});break;
  case 'steal': noise({duration:.13,gain:.11,frequency:1800});tone({frequency:680,endFrequency:340,duration:.14,gain:.07});break;
  case 'pack-rip': noise({duration:.62,gain:.2,frequency:1500});tone({frequency:115,endFrequency:54,duration:.42,type:'sawtooth',gain:.1});break;
  case 'pack-flip': noise({duration:.12,gain:.09,frequency:3200});tone({frequency:520,endFrequency:880,duration:.11,gain:.055});break;
  case 'pack-rare': tone({frequency:330+level*70,endFrequency:660+level*130,duration:.48,type:'sine',gain:.12});tone({frequency:495+level*90,endFrequency:990+level*160,duration:.55,gain:.075,delay:.09});break;
  case 'pack-99': [392,523,659,784,1046].forEach((frequency,i)=>tone({frequency,endFrequency:frequency*1.35,duration:.7,gain:.1,delay:i*.085}));noise({duration:.45,gain:.09,frequency:2800,delay:.22});break;
  default: break;
 }
}
export function setSoundMuted(value){muted=!!value;if(!muted)audioContext();}
