/* OVERHUMAN — structured endurance workouts (🚴 builder, step 1: the model)
   Layer rule: files under domain/ and core/ never touch the DOM.

   A workout is a list of steps, the way a smart trainer or a watch runs one:
     workout  {id, name, sport, tpl, steps:[node], at, off}
     step     {id, k:'warm'|'work'|'rest'|'cool',
               dur:{t:'time', v:seconds} | {t:'dist', v:metres} | {t:'lap', v:0},
               tgt:{m, lo, hi, ramp?} | null,   — percent of the threshold
               cad:{lo, hi}?}              — cadence, optional: rpm on a bike, steps or strokes a minute
     repeat   {id, k:'rep', n:1–99, steps:[node]}   (nests up to 3 deep)
   Target metrics by sport: bike — power, hr; run — pace, hr; swim — css, hr;
   other (ski, rowing, hike, walk …) — hr.
   A ramp (Ivan, 25 Dec) is a target with ramp:'up' (from lo to hi, evenly in time) or 'down' (from hi to lo). lo and hi
   stay the lower and the higher end, so a copy of the app that knows no ramps reads a plain range with the same middle.
   A step until the Lap button has no length: its time is unknown, and v is 0 only for a copy that knows no such step.
   A zone picked in the builder is stored as its range of percent
   (stwZoneTgt), a value as lo = hi. Percent, not watts: when the threshold
   moves, the workout still means what it meant. Watts and paces are worked
   out for the day it is done (stwAbs), from the threshold in force then.

   Totals (stwTotals): time, distance, planned load and time in zones, with
   B1's formulas (docs/redesign/load-model.md 2.1) at each step's mid-point,
   a ramp second by second (stwPieces):
     run pace          t × f² × 100      swim   t × f³ × 100
     power             t × w² × 100, w — the weighted power of all the power steps in the order they are ridden, as for
                       a done ride (Ivan, 23 Dec: yes to P1 of docs/team/specs/bike.md); step by step it read up to 21 % low
     heart rate        loadHr at f × threshold heart rate
   A step whose time cannot be known (a distance at a pace with no
   threshold) is counted as unknown, and then there is no load — never a
   guess. A step with no target counts its time and no load.

   Saved workouts are a stamped list (ST.stw): every record carries `at`, an
   edit stamps again, removing is switching off. Names of the templates are
   our own structures, not copied from any platform.                       */

const STW_KINDS=['warm','work','rest','cool'];
const STW_METRICS={bike:['power','hr'],run:['pace','hr'],swim:['css','hr'],other:['hr']};
const STW_MAX={rounds:99,depth:3,steps:500,sec:24*3600};
const STW_ZKIND={power:'power',hr:'hr',pace:'pace',css:'pace'};
const STW_THR={power:['power','bike'],pace:['pace','run'],css:['css','swim']};

/* ---------- zones and absolute targets ---------- */
function stwZoneTgt(m,z){
  const b=ZONES[STW_ZKIND[m]]; if(!b||!(z>=1&&z<=5))return null;
  return{m:m,lo:z===1?40:b[z-2]+1,hi:z===5?150:b[z-1]};
}
/* ---------- a number typed with no threshold ----------
   200 W stay 200 W whatever the threshold is, now or later. Such a target carries what its percents are of, `of` (watts or
   m/s), so every reader that knows only percents still reads a number near 100 and no wild one. What it is to the person,
   its zone and its load, is known once there is a threshold and is never guessed before. */
/* The numbers taken with no threshold to compare with. Speeds in m/s. */
const STW_RAW={power:[1,2500],pace:[.5,12.5],css:[.2,2.5]};           // @source S351
/* lo or hi null: no limit on that side, as in the first and the last zone. "From 200 W" stands close under the top edge, so
   that a time or a distance is counted from about 200 W and not from a middle nobody chose. */
function stwOwn(m,lo,hi,ramp){
  const top=hi==null?lo:hi, A=stwZoneTgt(m,1).lo, Z=stwZoneTgt(m,5).hi, at=b=>{
    const of=Math.round(top/b*1e8)/1e6;return{m:m,lo:lo==null?A:stwPct(lo,of),hi:hi==null?Z:stwPct(hi,of),of:of}};
  let g=at(hi==null?140:90); if(lo!=null&&hi!=null&&g.lo===A)g=at(80);             // two numbers are never taken for "up to"
  return ramp?Object.assign(g,{ramp:ramp}):g;
}
/* What the percents of a target are of: its own number, else the threshold of the day; null when there is none. */
const stwThr=(g,date)=>g.of>0?g.of:STW_THR[g.m]?thrAt(STW_THR[g.m][0],STW_THR[g.m][1],date||today()):null;
/* The same target in percent of the person's threshold; null when it is a number of its own and there is none. */
function stwRel(g,date){
  if(!g||!(g.of>0))return g||null;
  const thr=thrAt(STW_THR[g.m][0],STW_THR[g.m][1],date||today()); if(!(thr>0))return null;
  const p=(x,open)=>open?x:Math.round(x*g.of/thr*1e3)/1e3;
  const lo=p(g.lo,stwOpenLo(g)), hi=p(g.hi,stwOpenHi(g));
  return Object.assign({m:g.m,lo:Math.min(lo,hi),hi:Math.max(lo,hi)},g.ramp?{ramp:g.ramp}:{});
}
/* The zone of a target, 0 when it has none or it cannot be known. */
const stwZ=(g,date)=>{const r=stwRel(g,date);return r?zoneOf(STW_ZKIND[r.m],stwF(r))||1:0};
/* A target to draw: in percent of the threshold; without one, in percent of the hardest number of the workout. */
function stwDraw(g,steps,date){
  const r=stwRel(g,date); if(r)return r;
  const top=Math.max(...stwFlat(steps).filter(s=>s.tgt&&s.tgt.of>0&&s.tgt.m===g.m).map(s=>(stwOpenHi(s.tgt)?s.tgt.lo:s.tgt.hi)*s.tgt.of));
  const p=x=>x*g.of/top*100, lo=stwOpenLo(g)?g.hi:g.lo, hi=stwOpenHi(g)?g.lo:g.hi;
  return Object.assign({m:g.m,lo:p(lo),hi:p(hi)},g.ramp?{ramp:g.ramp}:{});
}
/* {lo, hi, unit} for the date, or null with no threshold. Speeds in m/s. */
function stwAbs(tgt,sport,date){
  if(!tgt)return null;
  date=date||today();
  let thr=null, unit='';
  if(tgt.m==='hr'){thr=hrOn(date,sport).thr;unit='bpm'}
  else if(STW_THR[tgt.m]){thr=stwThr(tgt,date);unit=tgt.m==='power'?'W':'m/s'}
  if(!(thr>0))return null;
  const v=p=>unit==='m/s'?thr*p/100:Math.round(thr*p/100);
  return{lo:v(tgt.lo),hi:v(tgt.hi),unit:unit};
}

/* The edges a zone has only because a range needs two numbers: below zone 1 and above zone 5 there is no limit. */
const stwOpenLo=g=>!!g&&!g.ramp&&g.lo===stwZoneTgt(g.m,1).lo;
const stwOpenHi=g=>!!g&&!g.ramp&&g.hi===stwZoneTgt(g.m,5).hi;
/* Where a target starts and where it ends, in percent: a ramp's two ends, else its middle twice. */
const stwEnds=g=>g.ramp==='up'?[g.lo,g.hi]:g.ramp==='down'?[g.hi,g.lo]:[(g.lo+g.hi)/2,(g.lo+g.hi)/2];
/* The same, the other way: {lo, hi, ramp} from a start and an end; `was` keeps its direction when they are equal. */
const stwRamp=(m,a,b,was)=>({m:m,lo:Math.min(a,b),hi:Math.max(a,b),ramp:a===b?was||'up':a<b?'up':'down'});
/* The zone a target is, when it is exactly one; 0 otherwise. */
const stwZoneOf=g=>g&&!g.ramp&&!g.of?[1,2,3,4,5].find(z=>{const x=stwZoneTgt(g.m,z);return x.lo===g.lo&&x.hi===g.hi})||0:0;

/* ---------- what is typed ----------
   A person types 4:20, 210 or 150; the step keeps a percent of the threshold, to three decimals, so that what was typed
   is read back as it was typed. */
const stwPct=(v,thr)=>Math.round(v/thr*1e5)/1e3;
const STW_PCT=[20,300];                                               // @source S351: outside it a target is a slip of the finger
const STW_PCT_W=1000;                                                 // @source S351: watts go higher, a sprint of seconds is 4 to 6 times the threshold
const stwTop=m=>m==='power'?STW_PCT_W:STW_PCT[1];
/* Seconds out of a typed time or pace, null when it is neither.
     3:20 · 1:05:00     as written
     5 · 45             one or two figures are minutes, up to 59
     60 … 99            seconds: 90 is 1:30
     320 · 1030 · 10500 three and more: the last two are seconds, 3:20, 10:30, 1:05:00
     180 · 190          when the last two cannot be seconds, all of it is seconds: 3:00, 3:10
     3,5                three and a half minutes                                                */
function stwClock(text){
  const s=String(text==null?'':text).replace(/\s+/g,'');
  if(/^\d+[.,]\d+$/.test(s)){const m=decNum(s);return m>0?Math.round(m*60):null}
  if(s.indexOf(':')>=0){
    if(!/^\d{1,4}(:\d{0,2}){1,2}$/.test(s))return null;
    const p=s.split(':').map(x=>+x||0); if(p.slice(1).some(x=>x>59))return null;
    return p.reduce((a,x)=>a*60+x,0)||null;
  }
  if(!/^\d{1,6}$/.test(s))return null;
  const n=+s; if(s.length<3)return n<60?n*60||null:n;
  const sec=n%100, min=Math.floor(n/100)%100, h=Math.floor(n/1e4);
  if(h)return sec<60&&min<60?h*3600+min*60+sec:null;
  return sec<60?min*60+sec||null:n;
}
/* Seconds out of a typed LENGTH, whose field says minutes: figures alone are minutes, 5, 90 and 120 alike; seconds are
   written after a colon, 1:30. (A pace keeps stwClock: 430 is 4:30 there, nobody runs a kilometre in 430 minutes.) */
function stwLong(text){
  const s=String(text==null?'':text).replace(/\s+/g,'');
  return/^\d{1,6}$/.test(s)?+s*60||null:stwClock(s);
}
/* Metres out of a typed distance. Kilometres, and metres in a swim; 400 on a run is metres, 1,5 in a swim kilometres. */
function stwMetres(text,sport){
  const s=String(text==null?'':text).replace(/\s+/g,''), n=/^[\d.,]+$/.test(s)?decNum(s):null; if(!(n>0))return null;
  const km=sport==='swim'?/[.,]/.test(s):n<=200;
  return Math.round(km?n*1000:n);
}
/* 200 → 3:20, 3900 → 1:05:00 */
const stwMS=v=>{v=Math.round(v);const p=n=>String(n).padStart(2,'0'),h=Math.floor(v/3600),m=Math.floor(v/60)%60;return(h?h+':'+p(m):m)+':'+p(v%60)};

/* ---------- walking the tree ---------- */
/* Leaves in the order they are done, repeats expanded; each leaf inside a
   repeat carries `round` (1…n of its innermost repeat). Copies, never the
   stored objects. */
function stwFlat(nodes){
  const out=[];
  (nodes||[]).forEach(function(x){
    if(!x)return;
    if(x.k==='rep'){for(let r=1;r<=x.n;r++)stwFlat(x.steps).forEach(l=>out.push(l.round?l:Object.assign(l,{round:r})));return}
    out.push(Object.assign({},x));
  });
  return out;
}
function stwEach(nodes,mult,fn){
  (nodes||[]).forEach(function(x){
    if(!x)return;
    if(x.k==='rep')stwEach(x.steps,mult*(x.n||0),fn); else fn(x,mult);
  });
}
const stwF=tgt=>(tgt.lo+tgt.hi)/200;
/* seconds of one step, or null when it cannot be known. A ramp is even in time, so its mean speed is its middle. */
function stwSec(s,sport,date){
  if(s.dur.t==='time')return s.dur.v;
  if(s.dur.t==='lap')return null;
  const th=s.tgt&&STW_THR[s.tgt.m]&&s.tgt.m!=='power'?stwThr(s.tgt,date):null;
  return th>0?s.dur.v/(th*stwF(s.tgt)):null;
}
function stwDist(s,sec,date){
  if(s.dur.t==='dist')return s.dur.v;
  if(s.dur.t==='lap')return null;
  const th=s.tgt&&STW_THR[s.tgt.m]&&s.tgt.m!=='power'?stwThr(s.tgt,date):null;
  return th>0&&sec!=null?sec*th*stwF(s.tgt):null;
}

/* A step of `sec` seconds as level pieces [{f, sec}]: one for a level step, every second for a ramp (of whole seconds
   each, never more than about 600 pieces). */
const STW_PIECES=600;                                               // @source S352
function stwPieces(s,sec){
  if(!s.tgt.ramp||s.tgt.lo===s.tgt.hi)return[{f:stwF(s.tgt),sec:sec}];
  const e=stwEnds(s.tgt), one=Math.max(1,Math.ceil(sec/STW_PIECES)), out=[];
  for(let at=0;at<sec;at+=one){const d=Math.min(one,sec-at);out.push({f:(e[0]+(e[1]-e[0])*(at+d/2)/sec)/100,sec:d})}
  return out;
}
/* A ramp for a device that knows only level steps: about a minute each, 20 at most, every stair a range from where the
   ramp is when it begins to where it is when it ends. Any other step comes back as it is. */
const STW_STAIR=60, STW_STAIRS=20;                                  // @source S293
function stwStairs(s,sport,date){
  if(!s.tgt||!s.tgt.ramp||s.tgt.lo===s.tgt.hi||s.dur.t==='lap')return[s];
  const e=stwEnds(s.tgt), sec=stwSec(s,sport,date), n=clamp(Math.round((sec||s.dur.v)/STW_STAIR),2,STW_STAIRS), out=[];
  /* a distance is covered faster at the fast end, so its stairs are even in time and not in metres */
  const f0=e[0], k=e[1]-e[0], part=x=>s.dur.t==='dist'&&sec?(f0*x+k*x*x/2)/(f0+k/2):x;
  for(let i=0;i<n;i++){
    const v=Math.round(s.dur.v*part((i+1)/n))-Math.round(s.dur.v*part(i/n)), a=e[0]+k*i/n, b=e[0]+k*(i+1)/n;
    if(v>0)out.push(Object.assign({},s,{dur:{t:s.dur.t,v:v},tgt:Object.assign({m:s.tgt.m,lo:Math.min(a,b),hi:Math.max(a,b)},s.tgt.of?{of:s.tgt.of}:{})}));
  }
  return out;
}

/* The weighted power of [{f: share of the threshold, sec}], one after another: 30-second averages to the fourth power
   (load-model.md 2.1, row 1; the same rule as bleNp for a done one). Under 30 seconds it is the plain average. */
function stwWeighted(parts){
  const W=30, f=[];                                                 // @source S07
  parts.forEach(p=>{for(let i=Math.round(p.sec);i>0;i--)f.push(p.f)});
  if(!f.length)return 0;
  let run=0,s4=0,n=0;
  for(let i=0;i<f.length;i++){run+=f[i];if(i>=W)run-=f[i-W];if(i>=W-1){s4+=Math.pow(run/W,4);n++}}
  return n?Math.pow(s4/n,0.25):run/f.length;
}

/* The power steps in the order they are ridden, for stwWeighted. */
const stwRide=(steps,date)=>[].concat(...stwFlat(steps).map(s=>Object.assign(s,{tgt:stwRel(s.tgt,date)})).filter(s=>s.tgt&&s.tgt.m==='power'&&s.dur.t==='time').map(s=>stwPieces(s,s.dur.v)));

/* {sec, m, load, zones:[5], steps, open, openSec, unknown, laps}. With unknown steps sec and m are what is known of the
   whole, so "from 42 min"; laps: how many of them last until the Lap button. */
function stwTotals(w,date){
  date=date||today();
  const sport=w&&w.sport, P=hrOn(date,sport==='bike'||sport==='run'||sport==='swim'?sport:'all');
  const r={sec:0,m:0,load:0,zones:[0,0,0,0,0],steps:0,open:0,openSec:0,unknown:0,laps:0};
  let loadOk=true;
  stwEach(w&&w.steps,1,function(s,mult){
    r.steps+=mult; if(s.dur.t==='lap')r.laps+=mult;
    const sec=stwSec(s,sport,date), d=stwDist(s,sec,date);
    if(d!=null)r.m+=mult*d;
    if(sec==null){r.unknown+=mult;if(s.tgt)loadOk=false;return}
    r.sec+=mult*sec;
    if(!s.tgt){r.open+=mult;r.openSec+=mult*sec;return}
    const g=stwRel(s.tgt,date); if(!g){loadOk=false;return}            // watts of its own and no threshold: how hard it is stays unknown
    stwPieces(Object.assign({},s,{tgt:g}),sec).forEach(function(p){
      const f=p.f, t=p.sec/3600;
      let L=null;
      if(s.tgt.m==='power')L=0;                                      // below, all of them together
      else if(s.tgt.m==='pace')L=t*f*f*100;
      else if(s.tgt.m==='css')L=t*f*f*f*100;
      else if(s.tgt.m==='hr'&&loadHrOk(P))L=loadHr(p.sec/60,P.thr*f,P);
      if(L==null)loadOk=false; else r.load+=mult*L;
      const z=zoneOf(STW_ZKIND[s.tgt.m],f);
      if(z)r.zones[z-1]+=mult*p.sec;
    });
  });
  if(loadOk){
    const ride=stwRide(w&&w.steps,date);
    if(ride.length){const p=stwWeighted(ride);r.load+=ride.reduce((a,x)=>a+x.sec,0)/3600*p*p*100}
  }
  else r.load=null;
  return r;
}

/* ---------- checking ---------- */
/* Rpm, steps or strokes a minute. Sprinting runners pass 200 steps, so the top is above it. */
const STW_CAD={lo:20,hi:250};                                       // @source S353
/* Codes of what is wrong, in the order found: 'sport' · 'empty' · 'depth' ·
   'repeat' · 'kind' · 'dur' · 'target' · 'cad' · 'long'. [] is a workout. */
function stwCheck(w){
  if(!w||!STW_METRICS[w.sport])return['sport'];
  const out=[], bad=c=>{if(out.indexOf(c)<0)out.push(c)}, ms=STW_METRICS[w.sport];
  const fin=x=>typeof x==='number'&&isFinite(x);
  (function walk(nodes,depth){
    if(!Array.isArray(nodes)||!nodes.length){bad('empty');return}
    nodes.forEach(function(x){
      if(!x||typeof x!=='object'){bad('kind');return}
      if(x.k==='rep'){
        if(depth+1>STW_MAX.depth){bad('depth');return}
        if(!(Number.isInteger(x.n)&&x.n>=1&&x.n<=STW_MAX.rounds))bad('repeat');
        walk(x.steps,depth+1);return;
      }
      if(STW_KINDS.indexOf(x.k)<0)bad('kind');
      if(!x.dur||(x.dur.t!=='lap'&&((x.dur.t!=='time'&&x.dur.t!=='dist')||!fin(x.dur.v)||x.dur.v<=0)))bad('dur');
      if(x.tgt!=null){
        const g=x.tgt;
        if(ms.indexOf(g.m)<0||!fin(g.lo)||!fin(g.hi)||g.lo<1||g.hi>stwTop(g.m)||g.lo>g.hi)bad('target');
        if(g.of!=null&&!(fin(g.of)&&g.of>0&&STW_RAW[g.m]))bad('target');
        if(g.ramp!=null&&((g.ramp!=='up'&&g.ramp!=='down')||(x.dur&&x.dur.t==='lap')))bad('target');   // a ramp needs a length
      }
      if(x.cad!=null&&!(fin(x.cad.lo)&&fin(x.cad.hi)&&x.cad.lo>=STW_CAD.lo&&x.cad.hi<=STW_CAD.hi&&x.cad.lo<=x.cad.hi))bad('cad');
    });
  })(w.steps,0);
  if(out.length)return out;
  let n=0,sec=0;
  stwEach(w.steps,1,function(s,mult){n+=mult;if(s.dur.t==='time')sec+=mult*s.dur.v});
  if(n>STW_MAX.steps||sec>STW_MAX.sec)bad('long');
  return out;
}

/* ---------- templates (our own structures) ----------
   Percent of threshold: power for the bike, speed for the run, critical
   speed for the swim. Time-based, so each has a length before any
   threshold is known. Easy running is run, not walked: zones 1 and 2 of S42. */
const stwS=(k,min,m,lo,hi)=>({k:k,dur:{t:'time',v:Math.round(min*60)},tgt:m?{m:m,lo:lo,hi:hi==null?lo:hi}:null});
const stwR=(n,steps)=>({k:'rep',n:n,steps:steps});
/* the same step by metres, a pool swim's own unit */
const STW_M=(k,v,lo,hi)=>({k:k,dur:{t:'dist',v:v},tgt:{m:'css',lo:lo,hi:hi}});
const STW_TPL={                                                      // @source S1110
  endurance:{sports:['bike','run','swim'],build:sp=>{
    if(sp==='bike')return[stwS('warm',10,'power',50,60),stwS('work',60,'power',65,75),stwS('cool',5,'power',50,55)];
    if(sp==='run')return[stwS('warm',10,'pace',70,77),stwS('work',40,'pace',78,87),stwS('cool',5,'pace',65,77)];
    return[stwS('warm',10,'css',75,85),stwS('work',40,'css',80,88),stwS('cool',5,'css',70,80)]}},
  recovery:{sports:['bike','run'],build:sp=>{return[sp==='bike'?stwS('work',30,'power',45,55):stwS('work',30,'pace',65,77)]}},
  sweetspot:{sports:['bike'],build:()=>[stwS('warm',10,'power',55,65),stwR(3,[stwS('work',12,'power',88,93),stwS('rest',5,'power',50,55)]),stwS('cool',10,'power',50,55)]},
  threshold:{sports:['bike','run','swim'],build:sp=>{
    if(sp==='bike')return[stwS('warm',10,'power',55,65),stwR(2,[stwS('work',20,'power',95,100),stwS('rest',5,'power',50,55)]),stwS('cool',10,'power',50,55)];
    if(sp==='run')return[stwS('warm',10,'pace',70,80),stwR(3,[stwS('work',10,'pace',97,100),stwS('rest',2,'pace',60,70)]),stwS('cool',5,'pace',65,75)];
    return[stwS('warm',8,'css',75,85),stwR(5,[stwS('work',5,'css',98,102),stwS('rest',1,null)]),stwS('cool',5,'css',70,80)]}},
  vo2:{sports:['bike','run'],build:sp=>{
    if(sp==='bike')return[stwS('warm',12,'power',55,70),stwR(5,[stwS('work',3,'power',106,120),stwS('rest',3,'power',45,60)]),stwS('cool',8,'power',50,60)];
    return[stwS('warm',12,'pace',70,80),stwR(5,[stwS('work',3,'pace',105,110),stwS('rest',3,'pace',60,70)]),stwS('cool',8,'pace',65,75)]}}
};
/* Swims by metres: 100s at the critical swim speed with 20 s at the wall, and an easy set of 50s. */
Object.assign(STW_TPL,{                                             // @source S474
  css:{sports:['swim'],build:()=>[STW_M('warm',200,75,85),stwR(8,[STW_M('work',100,95,100),stwS('rest',20/60,null)]),STW_M('cool',200,70,80)]},
  easy50:{sports:['swim'],build:()=>[STW_M('warm',300,75,85),stwR(10,[STW_M('work',50,80,88),stwS('rest',20/60,null)]),STW_M('cool',300,70,80)]}});
function stwIds(nodes){return(nodes||[]).map(x=>Object.assign({},x,{id:uid()},x.k==='rep'?{steps:stwIds(x.steps)}:{},
  x.dur?{dur:Object.assign({},x.dur)}:{},x.tgt?{tgt:Object.assign({},x.tgt)}:{},x.cad?{cad:Object.assign({},x.cad)}:{}))}
function stwFromTpl(key,sport){
  const t=STW_TPL[key]; if(!t||t.sports.indexOf(sport)<0)return null;
  return{id:uid(),name:'',sport:sport,tpl:key,steps:stwIds(t.build(sport))};
}

/* ---------- changing the steps ----------
   Every change gives a new list; the one it was given stays as it was. */
/* fn(node) -> the nodes that stand in its place ([] removes it); a repeat left with nothing goes too. */
function stwChange(nodes,id,fn){
  return[].concat(...(nodes||[]).map(function(x){
    if(x.id===id)return fn(x);
    if(x.k!=='rep')return[x];
    const s=stwChange(x.steps,id,fn); return s.length?[Object.assign({},x,{steps:s})]:[];
  }));
}
const stwFind=(nodes,id)=>(nodes||[]).reduce((r,x)=>r||(x.id===id?x:x.k==='rep'?stwFind(x.steps,id):null),null);
/* The list a node stands in: {list, at, rep} — rep: the id of its repeat, '' at the top. */
function stwWhere(nodes,id,rep){
  const at=(nodes||[]).findIndex(x=>x.id===id); if(at>=0)return{list:nodes,at:at,rep:rep||''};
  return(nodes||[]).reduce((r,x)=>r||(x.k==='rep'?stwWhere(x.steps,id,x.id):null),null);
}
/* Within one list: from one place to another. rep: '' for the top. */
function stwMove(nodes,rep,from,to){
  const mv=l=>{if(!(from>=0&&from<l.length&&to>=0&&to<l.length))return l;const c=l.slice();c.splice(to,0,c.splice(from,1)[0]);return c};
  return rep?stwChange(nodes,rep,x=>[Object.assign({},x,{steps:mv(x.steps)})]):mv(nodes);
}
/* The same workout aimed by another measure: every target becomes the same zone of it, no target stays none.
   A ramp goes from the zone it starts in to the zone it ends in. tgt(m, zone) gives the target of a zone; stwZoneTgt when
   it is left out. */
function stwAs(g,m,tgt){
  g=stwRel(g)||g; if(g.of>0)return g;                                  // nobody knows its zone, so it stays as it was typed
  const z=p=>zoneOf(STW_ZKIND[g.m],p/100)||1;
  if(!g.ramp)return tgt(m,z((g.lo+g.hi)/2));
  return Object.assign({m:m,lo:tgt(m,z(g.lo)).lo,hi:tgt(m,z(g.hi)).hi},{ramp:g.ramp});
}
function stwAim(nodes,m,tgt){
  tgt=tgt||stwZoneTgt;
  return(nodes||[]).map(x=>x.k==='rep'?Object.assign({},x,{steps:stwAim(x.steps,m,tgt)}):!x.tgt||x.tgt.m===m?x:
    Object.assign({},x,{tgt:stwAs(x.tgt,m,(k,z)=>tgt(k,z,x))}));
}

/* ---------- saved workouts (ST.stw, stamped) ---------- */
const stwList=()=>(Array.isArray(ST.stw)?ST.stw:[]).filter(w=>w&&!w.off);
function stwSave(w){
  if(stwCheck(w).length)return null;
  if(!Array.isArray(ST.stw))ST.stw=[];
  const copy=JSON.parse(JSON.stringify(w)), i=ST.stw.findIndex(x=>x&&x.id===copy.id);
  if(i>=0){
    ST.stw[i]=Object.assign(copy,{off:false,at:Math.max(Date.now(),(ST.stw[i].at||0)+1)});
    save(); return ST.stw[i];
  }
  const r=Object.assign(copy,{id:copy.id||uid(),off:false,at:stampAt()});
  ST.stw.push(r); save();
  return r;
}
function stwOff(id){
  const i=Array.isArray(ST.stw)?ST.stw.findIndex(x=>x&&x.id===id):-1; if(i<0)return null;
  ST.stw[i]=Object.assign({},ST.stw[i],{off:true,at:Math.max(Date.now(),(ST.stw[i].at||0)+1)}); save();
  return ST.stw[i];
}
