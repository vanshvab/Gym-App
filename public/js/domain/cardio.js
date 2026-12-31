/* OVERHUMAN — cardio that is started in the app: a machine in the gym or at home, or outdoors (Ivan, 27 Dec).

   «Треба якась можливість запускати біг на біговій доріжці або інший спорт на іншому тренажері», from any menu,
   «навіть якщо доріжка це кінець силового тренування».

   It is the session with a clock the app already had (ST.settings.sportRun, domain/sport-modes.js), with one more
   field that says what is being done:

     '<mode>@<t0>@<t1|0>@c:<kind>:<place>:<started>:<draft>:<exercise>:<plan>[:<go>:<laps>:<auto>][@<paused at>]'

   t0 moves on by the length of every pause, so the clock never counts one; <started> is the real start. <draft> and
   <exercise> are set when it was started from a gym workout: it is then written into that workout's own set and is
   no record of its own (sessBlocks, domain/activities.js, shows it in its sport). <plan> is the calendar entry it does.
   <go> is '<step>-<ms>-<load>': the step the person went to by hand, when, and the load in per cent (domain/step-play.js). It is
   written only once they do, so a session from before 28 Dec reads the same, and a copy that knows no <go> skips it.
   <laps> are the laps so far, '<ms>-<metres>' in base 36 with dots between; <auto> is 'a' while the pause is one that came by itself
   at a stop (both domain/gps-live.js). What is empty at the end is left out.

   Pure: no DOM. */

/* disp: the machine has a display of its own, so its photo can be read at the end (domain/cardio-display.js). Never for
   what has none: outdoors, a pool, a rope (Ivan, 27 Dec: «що ти будеш фотографувати з плавання, ну це дивно»). */
/* k: the kind. mode: the Sport mode it belongs to. type / g: what it is stored as, the app's kind and Garmin's word
   for it (gtype), so an import and a session started here are one sport. ex: its movement in the catalogue. fam: whose
   colour it wears (ui/sport-hue.js; Ivan: «У кожного спорту свій колір!»). at: where it can be done. */
const CARDIO=[
  {k:'treadmill', mode:'run',  type:'treadmill',g:'treadmill_running',fam:'run',  ex:'s_treadmill',      at:['gym','home'],disp:true,dist:true},
  {k:'bike',      mode:'bike', type:'spin',     g:'indoor_cycling',   fam:'bike', ex:'s_stationary_bike',at:['gym','home'],disp:true,dist:true},
  /* A smart trainer: the person's own bike on a trainer at home, in place of the back wheel (Ivan, 29 Dec: «ці тренажери, які
     підключаються замість заднього колеса… треба його… додати як окремий пункт»). Indoor cycling for Garmin and the stats, like a
     stationary bike; no display of its own to photograph. Power, speed and resistance come over Bluetooth where the phone has it
     (ui/trainer.js); without it the session records the time, as every indoor bike does. */
  {k:'trainer',   mode:'bike', type:'spin',     g:'indoor_cycling',   fam:'bike', ex:'',                 at:['home'],dist:true},
  {k:'elliptical',mode:'other',type:'other',    g:'elliptical',       fam:'hike', ex:'s_elliptical',     at:['gym','home'],disp:true,dist:true},
  {k:'stairs',    mode:'other',type:'other',    g:'stair_climbing',   fam:'hike', ex:'s_stair_climber',  at:['gym','home'],disp:true},
  {k:'row',       mode:'row',  type:'other',    g:'indoor_rowing',    fam:'row',  ex:'s_rowing_machine', at:['gym','home'],disp:true,dist:true},
  {k:'airbike',   mode:'bike', type:'spin',     g:'indoor_cycling',   fam:'bike', ex:'s_assault_bike',   at:['gym','home'],disp:true,dist:true},
  {k:'skierg',    mode:'other',type:'other',    g:'ski_machine',      fam:'xcski',ex:'s_ski_erg',        at:['gym','home'],disp:true,dist:true},
  {k:'jumprope',  mode:'other',type:'other',    g:'jump_rope',        fam:'other',ex:'',                 at:['gym','home']},
  {k:'run',       mode:'run',  type:'run',      g:'running',          fam:'run',  ex:'s_running',        at:['out'],dist:true},
  {k:'trail',     mode:'run',  type:'run',      g:'trail_running',    fam:'run',  ex:'',                 at:['out'],dist:true,elev:true},
  {k:'ride',      mode:'bike', type:'bike',     g:'cycling',          fam:'bike', ex:'',                 at:['out'],dist:true,elev:true},
  {k:'walk',      mode:'walk', type:'walk',     g:'walking',          fam:'walk', ex:'s_walk',           at:['out'],dist:true},
  {k:'hike',      mode:'hike', type:'hike',     g:'hiking',           fam:'hike', ex:'',                 at:['out'],dist:true,elev:true},
  {k:'snowboard', mode:'snow', type:'snowboard',g:'resort_snowboarding',fam:'snow',ex:'',                at:['out']},
  {k:'ski',       mode:'snow', type:'ski',      g:'resort_skiing',    fam:'snow', ex:'',                 at:['out']},
  {k:'pool',      mode:'swim', type:'swim',     g:'lap_swimming',     fam:'swim', ex:'s_swimming',       at:['pool'],dist:true},
  {k:'openwater', mode:'swim', type:'swim',     g:'open_water_swimming',fam:'swim',ex:'',                at:['out'],dist:true}
];
const CARDIO_PLACES=['gym','home','out'];
const cardioDef=k=>CARDIO.find(c=>c.k===k)||null;
/* What can be started at a place (swimming starts from its own page), and what belongs to a sport. */
const cardioAt=place=>CARDIO.filter(c=>c.at.indexOf(place)>=0&&c.mode!=='swim');
const cardioOf=mode=>mode==='other'?[]:CARDIO.filter(c=>c.mode===mode);
const swimIs=r=>!!(r&&r.c)&&cardioDef(r.c.k).mode==='swim';
/* The kind of a movement of the catalogue; a lifter's own movement goes by its discipline. */
function cardioOfEx(ex){
  if(!ex||typeof exTrack!=='function'||exTrack(ex)!=='dist')return null;
  return CARDIO.find(c=>c.ex&&c.ex===ex.id)||{treadmill:cardioDef('treadmill'),run:cardioDef('run'),spin:cardioDef('bike'),
    swim:cardioDef('pool'),walk:cardioDef('walk')}[sessCardioType(ex)]||null;
}

/* ---------- the running session ---------- */
const cardioPart=v=>encodeURIComponent(v||'');
const cardioUnpart=v=>{try{return decodeURIComponent(v||'')}catch(e){return''}};
function cardioRead(s){
  const p=String(s||'').split(':'); if(p[0]!=='c'||!cardioDef(p[1]))return null;
  return{k:p[1],at:p[2]||'',s0:+p[3]||0,draft:cardioUnpart(p[4]),ex:cardioUnpart(p[5]),plan:cardioUnpart(p[6]),go:cardioGoRead(p[7]),laps:lapRead(p[8]),auto:p[9]==='a'?1:0,own:p[10]==='o'?1:0};
}
function cardioGoRead(s){const m=/^(\d+)-(\d+)-(\d+)$/.exec(s||'');return m?{i:+m[1],at:+m[2],load:+m[3]}:null}
function cardioText(c){
  const more=[c.go?[c.go.i,c.go.at,c.go.load||100].join('-'):'',c.laps?lapText(c.laps):'',c.auto?'a':'',c.own?'o':'']; while(more.length&&!more[more.length-1])more.pop();
  return['c',c.k,c.at||'',c.s0,cardioPart(c.draft),cardioPart(c.ex),cardioPart(c.plan)].concat(more).join(':');
}
function cardioWrite(r){
  ST.settings.sportRun=[cardioDef(r.c.k).mode,r.t0,r.t1||0,cardioText(r.c)].concat(r.tp?[r.tp]:[]).join('@');return save();
}
/* o: {at, draft, ex, plan, own}; own: this start itself put the plan on today. A session that is running is never overwritten. */
function cardioStart(k,o,now){
  const d=cardioDef(k); if(!d||smoRun())return false;
  now=now||Date.now(); o=o||{};
  return cardioWrite({t0:now,t1:0,c:{k:k,at:d.at.indexOf(o.at)>=0?o.at:d.at[0],s0:now,draft:o.draft,ex:o.ex,plan:o.plan,own:o.own}});
}
/* Thrown away: a workout that is on today only because it was started goes with it; one that was planned stays. */
function cardioUnplan(r){if(r&&r.c&&r.c.own&&r.c.plan&&calGet(r.c.plan))calOff(r.c.plan)}
function cardioPause(now){const r=smoRun();if(!r||!r.c||r.t1||r.tp)return false;r.tp=now||Date.now();return cardioWrite(r)}
function cardioGo(now){const r=smoRun();if(!r||!r.c||r.t1||!r.tp)return false;r.t0+=(now||Date.now())-r.tp;r.tp=0;r.c.auto=0;return cardioWrite(r)}
/* Stopped while paused: the time ends where the pause began. */
function cardioStop(now){const r=smoRun();if(!r||!r.c||r.t1)return false;r.t1=r.tp||now||Date.now();r.tp=0;return cardioWrite(r)}
/* The workout was not started here: nothing ran, and the time is read off the display or typed. */
function cardioAfter(k,o,now){now=now||Date.now();return cardioStart(k,o,now)&&cardioStop(now)}
const cardioSec=r=>Math.max(0,Math.round((r.t1-r.t0)/1000));

/* The open workout's set this session is written into: {en, s}, or null when it was not started from one, or that
   workout has been finished or thrown away meanwhile — then the session is a record of its own and nothing is lost. */
function cardioSlot(r){
  const d=ST.draft; if(!r||!r.c||!r.c.draft||!d||d.id!==r.c.draft)return null;
  for(const en of d.entries||[])if(en.exId===r.c.ex){const s=(en.sets||[]).find(x=>!x.done);if(s)return{en:en,s:s}}
  return null;
}
/* What was typed at the finish, or read off the display, as the record's own fields: {sec, dist (km), hr, elev, rpe, note, disp}.
   A session not started here began its own length ago. */
const cardioT0=(r,sec)=>cardioSec(r)?r.c.s0||r.t0:r.t1-sec*1000;
function cardioRecord(r,f,name){
  const d=cardioDef(r.c.k), sec=f.sec||cardioSec(r), t0=new Date(cardioT0(r,sec)), a={type:d.type,gtype:d.g,mach:d.k,place:r.c.at,date:iso(t0),
    t:pad2(t0.getHours())+':'+pad2(t0.getMinutes()),dur:Math.max(.1,Math.round(sec/6)/10),source:'manual'};
  if(d.type==='other'&&name)a.name=name;
  ['dist','hr','elev'].forEach(k=>{if(f[k]>0)a[k]=f[k]});
  if(f.rpe>=1&&f.rpe<=10)a.rpe=f.rpe;
  if(f.note)a.note=String(f.note).slice(0,500);
  if(f.pool>0)a.pool=f.pool; if(f.laps)a.laps=f.laps;                                   // a planned swim: its repeats, as they were tapped
  if(f.disp){a.disp=f.disp;if(f.disp.hrMax&&!(f.disp.hrMax<a.hr))a.hrMax=f.disp.hrMax}
  return typeof trnInto==='function'?trnInto(a,r,f):a;                                 // the seconds of a trainer and the sensors (domain/trainer.js)
}
/* Saved: into the workout it was started from, or as an activity. Returns 'set', 'act'. */
function cardioSave(f,name){
  const r=smoRun(); if(!r||!r.c||!r.t1)return'';
  const at=cardioSlot(r);
  if(at){
    at.s.sec=f.sec||cardioSec(r); if(f.disp)at.s.disp=f.disp; at.s.km=f.dist>0?f.dist:''; if(f.hr>0)at.s.hr=f.hr; if(f.rpe>=1&&f.rpe<=10)at.s.rpe=f.rpe;
    at.s.as=Object.assign({},at.s.as,{km:false,min:false}); at.s.done=true;
    if(f.note)at.en.note=at.en.note?at.en.note+'\n'+f.note:f.note;
    smoRunClear(); return'set';
  }
  const a=cardioRecord(r,f,name); addAct(a);
  if(r.c.plan&&typeof calFact==='function'){const x=acts().find(y=>(y.source==='manual'||y.ext&&y.ext===a.ext)&&y.mach===a.mach&&y.date===a.date&&y.t===a.t);if(x)calFact(r.c.plan,{k:'act',id:x.id})}
  smoRunClear(); return'act';
}
