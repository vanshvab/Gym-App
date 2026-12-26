/* OVERHUMAN — breathing with a rhythm: the rhythms, where a breath stands at any moment, the height of
   its wave, and the session that runs (Ivan, 21 Dec: «щоб людина могла орієнтуватися, наскільки їй довго
   дихати, затримувати дихання»; of the wave, 25 Dec: «Оо, супер дизайн»).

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

/* How full the lungs are (0–1) at any second, one before the start too: the height of the wave. Called for every
   point of the line in every frame, so it makes nothing. */
function brLevel(sec,t){
  const c=sec[0]+sec[1]+sec[2]+sec[3]; t-=Math.floor(t/c)*c;
  if(t<sec[0])return brEase(t/sec[0]); t-=sec[0];
  if(t<sec[1])return 1; t-=sec[1];
  return t<sec[2]?1-brEase(t/sec[2]):0;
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
