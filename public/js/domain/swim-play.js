/* OVERHUMAN — a planned swim as it is swum: its series, the repeats done and how long each took (Ivan, 28 Dec, of the picture
   play-6: one tap at the wall per repeat; the rest starts by itself, and at 0:00 the next repeat does).

   The place in the plan is domain/step-play.js's own. What is added is the way there: every tap is kept as [ms of the session's
   own time, the step it led to] in the field a ride keeps its laps in, so a tap is taken back exactly as if it had not been, and
   the time of every repeat is known at the finish. The phone lies at the wall: it knows no metres but the plan's, no pulse and
   no strokes.

   Pure: no DOM. */
const SWIM_POOLS=[25,50];                                            // @source S540
/* A rest is a rest by time or until the tap; one with metres is swum. */
const swimRest=s=>s.k==='rest'&&s.dur.t!=='dist';
/* The series of a workout: [{n, s: the step swum, rest: the one after it or null, at: [its places in plrFlat]}]. A repeat that
   holds one swim is one series; one that holds several is said swim by swim, in the order they are swum. */
function swimSets(nodes){
  const out=[]; let i=0;
  (function walk(l){(l||[]).forEach(function(x){
    if(x.k!=='rep'){if(!swimRest(x))out.push({n:1,s:x,rest:null,at:[i]});else if(out.length&&!out[out.length-1].rest&&out[out.length-1].n===1)out[out.length-1].rest=x;i++;return}
    const swum=x.steps.filter(y=>y.k==='rep'||!swimRest(y));
    if(swum.length!==1||swum[0].k==='rep'){for(let r=0;r<x.n;r++)walk(x.steps);return}
    const p=x.steps.indexOf(swum[0]);
    out.push({n:x.n,s:swum[0],rest:x.steps.find(swimRest)||null,at:Array.from({length:x.n},(v,r)=>i+r*x.steps.length+p)}); i+=x.n*x.steps.length;
  })})(nodes);
  return out;
}
/* Seconds each step that has ended took, by its place in the plan. */
function swimTimes(flat,taps,ms){
  const H=[[0,0]].concat(taps||[]), out=[];
  H.forEach(function(h,n){
    const next=H[n+1], end=next?next[0]:ms; let at=h[0], i=h[1];
    for(;i<flat.length;i++){
      const d=flat[i].s.dur, to=d.t==='time'?at+d.v*1000:Infinity;
      if(to<=end){out[i]=(to-at)/1000;at=to;continue}
      if(next&&next[1]>i)out[i]=(end-at)/1000; break;
    }
  });
  return out;
}
/* {i: the repeat now or the one the rest leads to, set, rep (1…), rest: it is a rest, done: metres swum, all: metres of the
   plan or 0 when a swim of it has none, last: {rep, sec} the repeat that ended last}. */
function swimNow(o,now){
  const sets=swimSets(plrSteps(o.x)), f=o.flat[o.pos.i], rest=!!f&&swimRest(f.s), tm=swimTimes(o.flat,o.r.c.laps,plrMs(o.r,now));
  let k=sets.findIndex(s=>s.at.some(a=>a>=o.pos.i)); const over=k<0; if(over)k=sets.length-1;
  const s=sets[k], j=over?s.n-1:s.at.findIndex(a=>a>=o.pos.i), m=x=>x.s.dur.t==='dist'?x.s.dur.v:0; let done=0, last=null;
  sets.forEach(x=>x.at.forEach(function(a,q){if(a>=o.pos.i)return;done+=m(x);if(tm[a]!=null)last={rep:q+1,sec:tm[a],set:x}}));
  return{sets:sets,k:k,set:s,rep:j+1,rest:rest,over:over,done:done,all:sets.every(m)?sets.reduce((a,x)=>a+x.n*m(x),0):0,last:last};
}
/* The repeat is done. A splash counts none: during a rest nothing is taken, nor in the first seconds of a repeat. */
function swimTap(now,early){
  const o=plrNow(now); if(!o||o.pos.end||o.r.tp)return false;
  const s=o.flat[o.pos.i].s; if(swimRest(s)&&s.dur.t==='time'&&!early||!early&&o.pos.sec<PLR.BACK)return false;
  const l=o.r.c.laps||[], at=Math.max(Math.round(plrMs(o.r,now)),l.length?l[l.length-1][0]+1:0);
  o.r.c.go={i:o.pos.i+1,at:at,load:o.load}; if(l.length<LAP_MAX)o.r.c.laps=l.concat([[at,o.pos.i+1]]); return cardioWrite(o.r);
}
/* The last tap never was. */
function swimBack(now){
  const o=plrNow(now), l=o&&o.r.c.laps||[]; if(!l.length)return false;
  const was=l[l.length-2]; o.r.c.laps=l.slice(0,-1); o.r.c.go={i:was?was[1]:0,at:was?was[0]:0,load:o.load}; return cardioWrite(o.r);
}
/* A finished swim: {m: metres of the repeats done, sec: seconds in the water, laps: [{s, km}]}, null with no plan. */
function swimSum(r){
  const x=r&&r.c&&r.c.plan&&swimIs(r)?calGet(r.c.plan):null, flat=x?plrFlat(plrSteps(x)):[]; if(!flat.length||!r.t1)return null;
  const tm=swimTimes(flat,r.c.laps,r.t1-r.t0), out={m:0,sec:0,laps:[]};
  flat.forEach(function(f,i){
    if(tm[i]==null||swimRest(f.s))return;
    const m=f.s.dur.t==='dist'?f.s.dur.v:0; out.m+=m;out.sec+=tm[i];out.laps.push(Object.assign({s:Math.round(tm[i])},m?{km:m/1000}:{}));
  });
  return out;
}
