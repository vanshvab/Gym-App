/* OVERHUMAN — a planned workout as it is run: which step it is now, how much is left of it, what comes next
   (Ivan, 28 Dec: «Витривалість не запускається… просто запускається таймер», «воно має працювати… на всьому, на чому воно
   гіпотетично може працювати»).

   Nothing here counts. The session (domain/cardio.js) knows how many milliseconds it has run, pauses left out, and keeps one
   more field, `go`: {i, at, load} — step i began at millisecond `at`, because the person tapped Next or Back (0 and 0 until
   they do); load: the workout's targets in per cent. The place is worked out from those each time it is asked, so a locked
   phone, a reload, an hour away or another phone all land on the same step.

   A step by time ends by itself. A step by distance or until Lap ends only when the person says so: the app measures no
   distance, and a length worked out from a pace would be a guess.

   Pure: no DOM. */

/* A beep in each of the last WARN seconds of a step; Back within BACK seconds of a step's start goes to the one before it,
   later to the start of this one; the load moves by STEP per cent, from LO to HI. */
const PLR={WARN:3,BACK:3,STEP:5,LO:50,HI:120};                       // @source S488

/* The steps in the order they are done: [{s, rounds:[[which, of how many], …]}], the outer repeat first. */
function plrFlat(nodes,rounds){
  const out=[];
  (nodes||[]).forEach(function(x){
    if(!x)return;
    if(x.k!=='rep'){out.push({s:x,rounds:rounds||[]});return}
    for(let i=1;i<=x.n;i++)out.push(...plrFlat(x.steps,(rounds||[]).concat([[i,x.n]])));
  });
  return out;
}
/* The steps of an entry of the calendar. A simple one ("easy, 60 min", "10 km") is one step of that length; a race, a gym day
   and a plan with no length have none. */
function plrSteps(x){
  if(!x)return[];
  if(x.src==='stw')return x.steps||[];
  if(x.src!=='free'||x.kind==='race'||!(x.dur>0||x.dist>0))return[];
  const m=(STW_METRICS[x.sport]||[])[0];
  return[{k:'work',dur:x.dur>0?{t:'time',v:Math.round(x.dur*60)}:{t:'dist',v:Math.round(x.dist*1000)},tgt:x.zone&&m?stwZoneTgt(m,x.zone):null}];
}
const plrLoadOf=n=>Math.min(PLR.HI,Math.max(PLR.LO,Math.round(+n)||100));
/* Where the workout is after `ms` milliseconds: {i, sec: seconds in this step, left: seconds to its end or null, end}. Past the
   last step i is flat.length, and sec counts on from there. */
function plrAt(flat,go,ms){
  const g=go||{}, n=flat.length; let i=Math.min(n,Math.max(0,g.i|0)), sec=Math.max(0,(ms-(+g.at||0))/1000);
  while(i<n&&flat[i].s.dur.t==='time'&&sec>=flat[i].s.dur.v){sec-=flat[i].s.dur.v;i++}
  return{i:i,sec:sec,left:i<n&&flat[i].s.dur.t==='time'?flat[i].s.dur.v-sec:null,end:i>=n};
}
/* What is left of the workout: {sec: the seconds that are known, open: a step ahead has no known length}. */
function plrLeft(flat,pos){
  const r={sec:pos.left||0,open:!pos.end&&pos.left==null};
  for(let i=pos.i+1;i<flat.length;i++){const d=flat[i].s.dur;if(d.t==='time')r.sec+=d.v;else r.open=true}
  return r;
}
/* A target at the load chosen. A pulse is what the work does to the body, not the work, so it is never shifted. */
function plrTgt(g,load){
  if(!g||g.m==='hr'||!load||load===100)return g||null;
  return Object.assign({},g,{lo:g.lo*load/100,hi:g.hi*load/100});
}
const plrLoads=flat=>flat.some(o=>o.s.tgt&&o.s.tgt.m!=='hr');
/* The zone a step asks for, 1 to 5: 0 when it has no target. */
function plrZone(s,load){const g=plrTgt(s.tgt,load);return g?zoneOf(STW_ZKIND[g.m],stwF(g))||1:0}

/* ---------- the running session ---------- */
/* {r, x, flat, pos, load, left}, or null when nothing runs, it follows no plan, or the plan has gone (taken off on another
   phone): then the plain clock is shown and the time is not lost. */
function plrNow(now){
  const r=smoRun(); if(!r||!r.c||!r.c.plan||r.t1)return null;
  const x=calGet(r.c.plan), flat=x?stMemoOf('plrFlat',x,()=>plrFlat(plrSteps(x))):[]; if(!flat.length)return null;
  const pos=plrAt(flat,r.c.go,plrMs(r,now));
  return{r:r,x:x,flat:flat,pos:pos,load:plrLoadOf((r.c.go||{}).load),left:plrLeft(flat,pos)};
}
const plrMs=(r,now)=>Math.max(0,(r.tp||now||Date.now())-r.t0);
/* by: 1 the next step, -1 back. False at the ends. */
function plrHop(by,now){
  const o=plrNow(now); if(!o)return false;
  const i=by>0?o.pos.i+1:o.pos.end?o.flat.length-1:o.pos.sec>=PLR.BACK||!o.pos.i?o.pos.i:o.pos.i-1;
  if(i>o.flat.length)return false;
  o.r.c.go={i:i,at:Math.round(plrMs(o.r,now)),load:o.load}; return cardioWrite(o.r);
}
/* The load one notch up or down, for this step and the ones after it. */
function plrLoad(by,now){
  const o=plrNow(now), v=o?plrLoadOf(o.load+by*PLR.STEP):0; if(!o||v===o.load)return false;
  o.r.c.go=Object.assign({i:0,at:0},o.r.c.go,{load:v}); return cardioWrite(o.r);
}
