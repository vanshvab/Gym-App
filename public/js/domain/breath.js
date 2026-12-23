/* OVERHUMAN — breathing with a rhythm: the rhythms, where a breath stands at any moment, the square it is
   drawn on, and the session that runs (Ivan, 21 Dec: «щоб людина могла орієнтуватися, наскільки їй довго
   дихати, затримувати дихання»; of the three squares: «Мені подобається, варіант 1. Світлослід»).

   A rhythm is four lengths in seconds: in, hold, out, hold. A hold of 0 is no hold.
   The session is a Meditation session (ST.mind, domain/sport-modes.js): no load, no calories, no training.
   While it runs it is the same one plain value, ST.settings.sportRun, with the rhythm and the minutes after
   the two times: 'meditate@start@stop@box-5', and '@pausedAt' at the end while it is paused. The time is
   counted from the start, never by a timer, so iOS stopping the app loses nothing; a pause moves the start on
   by its own length. It ends by itself after the last whole breath.

   Pure: no DOM. The picture and the sound are ui/breath.js. */

/* The rhythms offered, seconds of [in, hold, out, hold]. @source S205 */
const BREATHS=[
  {k:'box', sec:[4,4,4,4]},
  {k:'slow',sec:[5.5,0,5.5,0]},
  {k:'478', sec:[4,7,8,0]}
];
/* The lengths offered, minutes. @source S205 */
const BREATH_MINS=[3,5,10,15,20];
const BR_PH=['in','h1','ex','h2'];
const breathOf=k=>BREATHS.find(b=>b.k===k)||null;
/* Slow at the turns, fastest mid-breath, the way air moves. */
const brEase=p=>{p=p<0?0:p>1?1:p;return(1-Math.cos(Math.PI*p))/2};
const brCycle=sec=>sec.reduce((a,x)=>a+x,0);

/* Where the breath is `t` seconds in: the breath number (from 0), the phase i / k, how far through it p (0–1),
   seconds since it began, whole seconds left, and how full the lungs are, e (0–1). */
function brAt(sec,t){
  const cyc=brCycle(sec), n=Math.floor(t/cyc); let x=t-n*cyc, i=0;
  while(i<3&&(x>=sec[i]||!sec[i])){x-=sec[i];i++}
  const d=sec[i], p=d?Math.min(1,x/d):1, k=BR_PH[i];
  return{cycle:n,i:i,k:k,d:d,p:p,since:x,left:Math.max(1,Math.ceil(d-x-1e-6)),e:k==='in'?brEase(p):k==='h1'?1:k==='ex'?1-brEase(p):0};
}
/* How many whole breaths a session of `min` minutes is, and its length in seconds: it never ends mid-breath. */
const brTotal=(sec,min)=>{const c=brCycle(sec),n=Math.max(1,Math.ceil(min*60/c-1e-9));return{n:n,sec:n*c}};

/* The square, walked from the middle of its bottom-left corner: up the left side (in), along the top (hold),
   down the right side (out), back along the bottom (hold). Every change of phase falls on a corner. A hold of
   0 s gives its side to the two breaths around it. Width to height is the longest hold to the average breath:
   4-4-4-4 a square, no holds a tall shape, 4-7-8 a wide one. It fits `size` × `high` px (a square box if no `high`)
   and is never narrower than `min`: the words stand inside it and the light must not run through them. */
function brShape(sec,size,high,min){
  const ratio=Math.max(.6,Math.min(1.25,Math.max(sec[1],sec[3])/((sec[0]+sec[2])/2)));
  const H=Math.min(high||size,size/ratio), W=Math.min(size,Math.max(min||0,H*ratio)), r=Math.min(W,H)*(sec[1]||sec[3]?.22:.3), PI=Math.PI;
  const x0=-W/2,x1=W/2,y0=-H/2,y1=H/2,q=PI*r/2,ls=H-2*r,lw=W-2*r;
  const segs=[{c:[x0+r,y1-r],a:.75*PI,b:PI},{l:[x0,y1-r,x0,y0+r]},{c:[x0+r,y0+r],a:PI,b:1.5*PI},{l:[x0+r,y0,x1-r,y0]},
    {c:[x1-r,y0+r],a:1.5*PI,b:2*PI},{l:[x1,y0+r,x1,y1-r]},{c:[x1-r,y1-r],a:0,b:.5*PI},{l:[x1-r,y1,x0+r,y1]},{c:[x0+r,y1-r],a:.5*PI,b:.75*PI}];
  let P=0; segs.forEach(function(s){s.s0=P;s.len=s.c?r*(s.b-s.a):Math.hypot(s.l[2]-s.l[0],s.l[3]-s.l[1]);P+=s.len});
  const c=[0,q+ls,2*q+ls+lw,3*q+2*ls+lw,P], top=(c[1]+c[2])/2, bot=(c[3]+c[4])/2;
  /* where each phase begins, in px along the path; the fifth is where the breath closes */
  const bnd=[sec[3]?0:bot-P,sec[1]?c[1]:top,sec[1]?c[2]:top,sec[3]?c[3]:bot]; bnd.push(bnd[0]+P);
  const pt=function(s){
    s=((s%P)+P)%P;
    const g=segs.find(x=>s<=x.s0+x.len)||segs[segs.length-1], u=g.len?(s-g.s0)/g.len:0;
    if(g.c){const an=g.a+(g.b-g.a)*u;return[g.c[0]+r*Math.cos(an),g.c[1]+r*Math.sin(an)]}
    return[g.l[0]+(g.l[2]-g.l[0])*u,g.l[1]+(g.l[3]-g.l[1])*u];
  };
  return{W:W,H:H,r:r,P:P,bnd:bnd,pt:pt,head:st=>bnd[st.i]+(bnd[st.i+1]-bnd[st.i])*brEase(st.p)};
}

/* ---------- the session that runs ---------- */
/* 'box-5' → {k, min}, or null when it names no rhythm we have. */
function brPlan(s){
  const m=/^([a-z0-9]+)-(\d+)$/.exec(String(s||'')), b=m&&breathOf(m[1]);
  return b&&+m[2]>0?{k:b.k,min:+m[2],sec:b.sec}:null;
}
function breathStart(k,min,now){
  if(!breathOf(k)||smoRun())return false;            // a session that is running is never overwritten
  ST.settings.sportRun='meditate@'+(now||Date.now())+'@0@'+k+'-'+min; return save();
}
/* Seconds breathed so far, a pause not counted. */
const breathSec=(r,now)=>Math.max(0,((r.t1||r.tp||now||Date.now())-r.t0)/1000);
const breathDue=(r,now)=>!!(r&&r.br&&!r.t1&&!r.tp&&breathSec(r,now)>=brTotal(r.br.sec,r.br.min).sec);
function breathPause(now){
  const r=smoRun(); if(!r||!r.br||r.t1||r.tp)return false;
  ST.settings.sportRun='meditate@'+r.t0+'@0@'+r.br.k+'-'+r.br.min+'@'+(now||Date.now()); return save();
}
function breathGo(now){
  const r=smoRun(); if(!r||!r.br||!r.tp)return false;
  ST.settings.sportRun='meditate@'+(r.t0+(now||Date.now())-r.tp)+'@0@'+r.br.k+'-'+r.br.min; return save();
}
/* The end: now, or when the last breath closed if that has passed. */
function breathStop(now){
  const r=smoRun(); if(!r||!r.br||r.t1)return false;
  return smoStop(Math.min(r.tp||now||Date.now(),Math.round(r.t0+brTotal(r.br.sec,r.br.min).sec*1000)));
}
