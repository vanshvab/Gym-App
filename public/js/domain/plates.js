/* OVERHUMAN — plates on each side of the bar
   Layer rule: files under domain/ never touch the DOM.

   The gym's bar and the plates it has live with the rest of the gym record
   (ST.profile.gym, avoid.js): bar in kg, plates as the list of weights the gym
   has. Reading does not write them — the defaults below are returned until
   the lifter changes something, and gymEdit() attaches the record then.

   A load is made greedily from the heaviest plate down, which is exact for
   every standard set (25/20/15/10/5/2.5/1.25 and the pound-free subsets of
   it). What cannot be made is said, with the nearest load that can. */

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
  out.total=Math.round((bar+2*out.side.reduce((a,b)=>a+b,0))*1000)/1000;
  out.exact=rest<1e-6;
  return out;
}
