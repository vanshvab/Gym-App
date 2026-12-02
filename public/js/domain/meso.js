/* OVERHUMAN — mesocycle engine
   RIR ramp, set ramp, RP feedback table, deload, load suggestion.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- RP engine ---------- */
// RIR ramps down linearly across accumulation weeks; deload week = weeks+1
function rirFor(m,w){
  if(w>m.weeks) return 4;
  if(m.weeks<=1) return m.endRIR;
  const step=(m.startRIR-m.endRIR)/(m.weeks-1);
  return Math.max(m.endRIR,Math.round((m.startRIR-step*(w-1))*10)/10);
}
const isDeload=(m,w)=>w>m.weeks;
const totalWeeks=m=>m.weeks+1;

// set ramp: start sets, +1 every 2nd week, deload = half
function ramp(start,weeks){
  const a=[];for(let w=1;w<=weeks;w++)a.push(start+Math.floor((w-1)/2));
  a.push(Math.max(1,Math.round(start/2)));return a;
}
function plannedSets(m,d,s,w){const sl=m.days[d].slots[s];return sl.ws[clamp(w,1,sl.ws.length)-1]}
function setPlanned(m,d,s,w,n){const sl=m.days[d].slots[s];sl.ws[clamp(w,1,sl.ws.length)-1]=clamp(n,0,12);save()}

// RP feedback → set change for next week
// soreness 0 none / 1 healed early / 2 healed on time / 3 still sore
// workload 0 easy / 1 good / 2 pushed limits / 3 too much
function setDelta(sore,work){
  if(sore===3||work===3)return -1;
  if(sore===2&&work>=2)return 0;
  if(sore===0&&work<=1)return 2;
  if(sore<=1&&work<=1)return 1;
  if(work===2)return 0;
  return 1;
}
const e1rm=(w,reps,rir)=>w>0?w*(1+(reps+(rir||0))/30):0;
const topSet=en=>{let b=null,v=-1;(en.sets||[]).forEach(s=>{if(!s.done||!s.reps)return;const e=e1rm(s.w,s.reps,s.rir);if(e>v){v=e;b=Object.assign({},s,{e1rm:e})}});return b};
const volOf=en=>sum((en.sets||[]).filter(s=>s.done).map(s=>(s.w||0)*(s.reps||0)));

function lastPerf(exId,beforeId){
  const ss=ST.sessions.filter(s=>s.id!==beforeId&&s.entries.some(e=>e.exId===exId))
    .sort((a,b)=>a.date<b.date?1:-1);
  if(!ss.length)return null;
  const s=ss[0],en=s.entries.find(e=>e.exId===exId);
  return{date:s.date,week:s.week,entry:en,top:topSet(en)};
}

function suggestLoad(exId,m,w,beforeId){
  const p=lastPerf(exId,beforeId);
  if(!p||!p.top)return null;
  const t=m?rirFor(m,w):2, b=p.top;
  if(m&&isDeload(m,w))return{w:r25(b.w*0.68),why:'Делоад: ~68% від робочої, RIR 4–5'};
  const d=(b.rir||0)-t;
  if(d>=2)return{w:r25(b.w*1.05),why:'Минулого разу залишив '+b.rir+' RIR — на 2+ вище цілі, +5%'};
  if(d>=1)return{w:r25(b.w*1.025),why:'Залишив '+b.rir+' RIR — вище цілі, +2.5%'};
  if(d<=-1)return{w:b.w,why:'Було важче за ціль (RIR '+b.rir+') — тримай вагу, додай повтор'};
  return{w:b.w,why:'У цілі — та сама вага, +1 повтор'};
}
