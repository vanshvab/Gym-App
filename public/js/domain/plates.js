/* OVERHUMAN — plates on each side of the bar
   Layer rule: files under domain/ never touch the DOM.

   The gym's bar and the plates it has live with the rest of the gym record
   (ST.profile.gym, avoid.js): bar in kg, plates as the list of weights the gym
   has. Reading does not write them — the defaults below are returned until
   the lifter changes something, and gymEdit() attaches the record then.

   A load is made greedily from the heaviest plate down, which is exact for
   every standard set (25/20/15/10/5/2.5/1.25 and the pound-free subsets of
   it); for an odd set it falls back to an exact search (platesFor). What
   cannot be made is said, with the nearest load that can. */

const PLATE_ALL=[25,20,15,10,5,2.5,2,1.25,1,0.5];
const PLATE_DEFAULT=[25,20,15,10,5,2.5,1.25];
const BAR_CHOICES=[20,15,10,7];
const BAR_DEFAULT=20;

function plateGym(){
  const g=(ST.profile&&ST.profile.gym)||{};
  const bar=BAR_CHOICES.indexOf(g.bar)>=0?g.bar:BAR_DEFAULT;
  const plates=Array.isArray(g.plates)&&g.plates.length?g.plates.filter(p=>PLATE_ALL.indexOf(p)>=0):PLATE_DEFAULT.slice();
  return{bar,plates:plates.sort((a,b)=>b-a)};
}
function plateSetBar(kg){
  if(BAR_CHOICES.indexOf(kg)<0)return false;
  gymEdit().bar=kg;return save();
}
/* A plate is on or off in this gym. The last plate cannot go: a bar with
   nothing to load is not a plate calculator. */
function plateToggle(kg){
  if(PLATE_ALL.indexOf(kg)<0)return false;
  const cur=plateGym().plates, i=cur.indexOf(kg);
  if(i>=0&&cur.length===1)return false;
  const next=i>=0?cur.filter(p=>p!==kg):cur.concat([kg]);
  gymEdit().plates=next.sort((a,b)=>b-a);
  return save();
}

/* Plates per side for a total load on this bar.
   {side:[kg,…] heaviest first, exact, total: what that loads, under: the
   total is below the empty bar}. */
function platesFor(total,bar,plates){
  const out={side:[],exact:true,total:bar,under:false};
  if(!(total>0))return out;
  if(total<bar){out.under=true;out.exact=false;return out}
  let rest=Math.round((total-bar)/2*1000)/1000;
  (plates||[]).slice().sort((a,b)=>b-a).forEach(p=>{
    while(rest+1e-9>=p){out.side.push(p);rest=Math.round((rest-p)*1000)/1000}
  });
  /* Greedy is exact for the standard sets, not for every gym: with plates of 5
     and 2 a 32 kg load on a 20 kg bar is 2 + 2 + 2 a side, which greedy (5,
     then nothing that fits 1) called "cannot be made" (audit T18). When greedy
     leaves a rest, the fewest plates that make the side exactly are searched
     in 0.25 kg units, as plateNearest counts them. */
  if(rest>1e-6){
    const U=4, list=(plates||[]).map(p=>Math.round(p*U)).filter(p=>p>0).sort((a,b)=>b-a), want=Math.round((total-bar)/2*U);
    if(list.length&&Math.abs(want-(total-bar)/2*U)<1e-6){
      const n=new Array(want+1).fill(Infinity), by=new Array(want+1).fill(0); n[0]=0;
      for(let v=1;v<=want;v++)for(const p of list)if(v>=p&&n[v-p]+1<n[v]){n[v]=n[v-p]+1;by[v]=p}
      if(n[want]<Infinity){const side=[];for(let v=want;v>0;v-=by[v])side.push(by[v]/U);out.side=side.sort((a,b)=>b-a);rest=0}
    }
  }
  out.total=Math.round((bar+2*out.side.reduce((a,b)=>a+b,0))*1000)/1000;
  out.exact=rest<1e-6;
  return out;
}

/* The load nearest to `total` that this bar and these plates can make
   exactly, never under the empty bar; a tie goes to the lighter one. Every
   plate is taken to come in pairs as often as needed, so any sum of the
   plates per side is a load the gym can put on the bar — found by counting
   the reachable per-side sums in 0.25 kg units (no plate is finer), which is
   exact for odd sets too (no 1.25 kg, a 2 kg pair) where greedy is not. */
function plateNearest(total,bar,plates){
  if(!(total>bar))return bar;
  const U=4, list=(plates||[]).map(p=>Math.round(p*U)).filter(p=>p>0);
  if(!list.length)return bar;
  const want=(total-bar)/2*U, top=Math.ceil(want)+Math.max.apply(null,list);
  const can=new Uint8Array(top+1); can[0]=1;
  for(let s=1;s<=top;s++)for(const p of list)if(s>=p&&can[s-p]){can[s]=1;break}
  let best=0, gap=Infinity;
  for(let s=0;s<=top;s++)if(can[s]){const g=Math.abs(s-want);if(g<gap-1e-9){gap=g;best=s}}
  return Math.round((bar+2*best/U)*1000)/1000;
}
