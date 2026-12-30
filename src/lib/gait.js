// How somebody moves, apart from what he's doing: long strides or quick ones, bouncy or flat, arms pumping or quiet, upright
// or down in it. A big man isn't a guard played slower. It comes from his build, his size and his speed, with a nudge that's
// always the same for the same player, and a few people everybody would know by the way they run.
const {max,min}=Math,clamp=(v,a,b)=>max(a,min(b,v));
// stride: how long. bob: how much he rises and falls. arms: how much they swing. lean: into the run. low: how bent the
// knees stay. sway: how far the hips go from side to side. snap: how fast his weight gets where it's going.
export const FIELDS=['stride','bob','arms','lean','low','sway','snap'];
const KNOWN={
 stephencurry:[.95,1.25,.92,.01,.10,1.05,1.12],lebronjames:[1.08,.88,1.18,.05,.04,.95,1.02],jamorant:[1.05,1.38,1.1,.03,.06,1.05,1.15],nikolajokic:[.93,.70,.70,-.03,.02,1.35,.80],lukadoncic:[.95,.74,.74,-.03,.05,1.25,.84],
 jamesharden:[.95,.78,.80,-.01,.10,1.20,.88],victorwembanyama:[1.10,.90,.82,.00,.03,1.25,.92],giannisantetokounmpo:[1.16,1.02,1.20,.06,.05,1.0,1.0],shaquilleoneal:[.95,.66,.95,.03,.08,1.55,.80],alleniverson:[.96,1.24,1.02,.03,.24,1.25,1.18],
 kyrieirving:[.94,1.05,.92,.02,.26,1.35,1.16],russellwestbrook:[1.06,1.22,1.28,.08,.05,1.0,1.18],kobebryant:[1.04,.96,.98,.02,.10,.92,1.08],michaeljordan:[1.08,1.05,1.0,.03,.10,.92,1.12],kevindurant:[1.08,.92,.82,.00,.04,1.20,1.0],
 anthonyedwards:[1.05,1.18,1.16,.06,.08,1.05,1.12],shaigilgeousalexander:[1.02,.84,.80,-.01,.12,1.35,.96],chrispaul:[.93,.92,.92,.01,.16,1.05,1.02],magicjohnson:[1.08,1.0,1.02,-.02,.04,1.15,.96],hakeemolajuwon:[1.04,1.08,.96,.01,.10,1.15,1.08],
 timduncan:[1.0,.72,.80,-.03,.05,1.05,.88],dennisrodman:[1.02,1.22,1.18,.05,.10,1.1,1.10],charlesbarkley:[.98,1.0,1.18,.06,.10,1.25,.98],zionwilliamson:[1.0,1.16,1.18,.06,.12,1.30,1.0],derrickrose:[1.04,1.18,1.12,.06,.12,1.0,1.18],
 kawhileonard:[1.02,.78,.86,.01,.12,.90,1.0],jalenbrunson:[.93,.98,.98,.02,.20,1.10,1.04],deaaronfox:[1.05,1.20,1.16,.06,.06,.95,1.18],traeyoung:[.94,1.18,.88,.0,.10,1.10,1.10],larrybird:[1.0,.84,.80,-.02,.04,1.10,.84],
};
const hash=text=>{let h=2166136261;for(const c of String(text))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;h=Math.imul(h^h>>>15,2246822519)>>>0;return (h^h>>>13)>>>0;};
export function gaitOf({name='',id='',size=1,build={},speed=78}={}){
 const key=String(name).normalize('NFD').replace(/[^a-zA-Z]/g,'').toLowerCase(),own=KNOWN[key];if(own)return Object.fromEntries(FIELDS.map((k,i)=>[k,own[i]]));
 const h=hash(key||id),roll=n=>((h>>>n)%64)/63-.5,big=clamp((size-1)/.09,-1.2,1.4),heavy=clamp(build.heavy||0,0,1.2),strong=clamp(build.muscle||0,0,1.2),lean=clamp(build.lean||0,0,1.2),quick=clamp((speed-78)/14,-1,1);
 return {stride:clamp(1+big*.035+lean*.03-heavy*.05+roll(0)*.07,.88,1.16),bob:clamp(1-big*.10-heavy*.22+quick*.12+roll(4)*.34,.6,1.42),arms:clamp(1+strong*.14-heavy*.05-lean*.06+roll(8)*.34,.68,1.3),lean:clamp(.018+quick*.02-heavy*.01+roll(12)*.05,-.04,.08),low:clamp(.09-big*.05+quick*.02+roll(16)*.09,.0,.26),sway:clamp(1.05+heavy*.35+roll(20)*.36,.82,1.55),snap:clamp(1+quick*.12-heavy*.16-big*.05+roll(24)*.08,.78,1.2)};
}
