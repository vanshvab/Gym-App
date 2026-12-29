/* OVERHUMAN — a season with several starts: one main and others on the way (Ivan, 29 Dec: «Роби все одночасно», of the
   season with several races, one main and others along the way, as TrainingPeaks and Runna do it)
   Layer rule: files under domain/ never touch the DOM.

   Every start of the calendar (kind 'race') carries how it is run, `prio`:
     'main'    the start a plan is made for: a full build and a full taper (domain/start-plan.js, STP_TAPER)
     'second'  on the way, for a result: a short taper before it, and days of rest and calm after it
     'train'   as a workout: nothing hard the day or two before it, and fewer calm days after
   A start with no `prio` is the plan's own when it is the plan's start, and 'second' otherwise: that is how every start on
   the way was treated before this file.

     seaPrio(x, p)            how a start is run
     seaRest(sp, km, o)       {rest, calm}: days after a start with nothing, and days with nothing hard and no longest
     seaTaper(prio, sp, km)   {int, tempo, long, half}: days before it with no intervals, no tempo, no longest, runs halved
     seaAs(r, main)           the priority the plan uses: a start 'on the way' too close to the main one is run as a workout
     seaMarks(sp, races, o)   {date: {none, noHard, noLong, half}}: what each day around the starts allows
     seaGap(a, b)             two main starts: 'one' (one peak held), 'near' (make one of them 'on the way'), 'short', 'full'
     seaList(sp)              the season: the coming starts of a sport, in order, with what the plan does around each

   Sources: docs/science/sources.md S930–S936. Checked against Runna's B-races, TrainerRoad's A/B/C, Pfitzinger's tune-ups,
   MyProCoach, Martínez-Navarro 2021 and Millet 2011 (review in project files season-2026-12-29/rules-draft.md). */

const SEA_PRIO=['main','second','train'];
/* Two main starts: up to ONE days apart one peak carries both; under SHORT days a second build has no room (make one of
   them a start on the way); under FULL a shortened build; from FULL a full one. @source S930 */
const SEA_GAP={ONE:21,SHORT:56,FULL:84};
/* After a run: [up to km, days of rest, days of calm]. A half slower than SLOW hours takes one more day of rest. @source S931 */
const SEA_REST_RUN=[[5,0,3],[10,0,5],[21.2,1,7],[42.3,2,14],[Infinity,3,21]], SEA_SLOW=2;
/* After a ride: [up to hours, rest, calm]. @source S932 */
const SEA_REST_BIKE=[[2,0,1],[4,1,2],[6,1,5],[Infinity,2,7]];
/* As a workout: calm days halved up to the half marathon; a marathon keeps 2 and 10; an ultra is never a workout.
   A first-timer takes half as many calm days again, a runner from 50 a quarter more. @source S933 */
const SEA_TRAIN={HALF:21.2,MARA:[2,10],ULTRA:42.3,NEW:1.5,AGE:50,OLD:1.25};
/* Before a start on the way: no intervals 5 days, no tempo and no longest 4 days, each run of those days at most half;
   a start up to SHORT km takes 3 days for all of it. As a workout: 1 day up to TRAIN km, else 2. @source S934 */
const SEA_TAPER={INT:5,TEMPO:4,LONG:4,HALF:4,SHORT:15,SHORT_D:3,TRAIN:10,PART:.5};
/* A start on the way this close before the main one is run as a workout: 28 days for one of half the main distance or
   more before a marathon (or 100 km by bike), else 14; inside the last 7 days only easy. @source S935 */
const SEA_NEAR={BIG:28,SMALL:14,LAST:7,MARA:{run:42,bike:100},SHARE:.5};
/* A start as a workout is the longest of its week when it is at least this share of the longest planned. @source S936 */
const SEA_LONG=.6;
/* A ride is an ultra, for its days after, from this many hours (the same line as the ultra table). @source S937 */
const SEA_ULTRA_H=8;

const seaKm=x=>+(x&&(x.dist||x.km))||0;
function seaPrio(x,p){
  if(x&&SEA_PRIO.indexOf(x.prio)>=0)return x.prio;
  return p&&x&&String(p.race||'')==='c:'+x.id?'main':'second';
}
/* o: {prio, kmh, level, age}. Days counted from the day after the start. */
function seaRest(sp,km,o){
  o=o||{};
  /* a triathlon, duathlon or aquathlon is one start: its days after go by its hours, as a ride's do (seaOne) */
  const by=sp==='bike'||sp==='multi', h=by?(o.hours>0?o.hours:km/Math.max(o.kmh||25,5)):0;
  /* beyond a marathon or an 8-hour ride the ultra table answers (domain/ultra*.js), so a start has one tail; this file's last row stays the fallback */
  if(typeof ultraTail==='function'&&(by?h>SEA_ULTRA_H:km>SEA_TRAIN.ULTRA)){const u=ultraTail({sport:sp,km:km,hours:by?h:km/Math.max(o.kmh||10,3),level:o.level,age:o.age,prio:o.prio});if(u&&u.calm>=0)return{rest:u.rest||0,calm:Math.max(u.calm,u.rest||0)}}
  const row=(by?SEA_REST_BIKE.find(r=>h<=r[0]):SEA_REST_RUN.find(r=>km<=r[0]))||[0,0,0];
  let rest=row[1], calm=row[2];
  if(!by&&km>10&&km<=SEA_TRAIN.HALF&&o.kmh>0&&km/o.kmh>SEA_SLOW)rest++;
  if(o.prio==='train'&&!(!by&&km>SEA_TRAIN.ULTRA)){
    if(!by&&km>SEA_TRAIN.HALF){rest=SEA_TRAIN.MARA[0];calm=SEA_TRAIN.MARA[1]}
    else{rest=0;calm=Math.ceil(calm/2)}
  }
  if(o.level==='new')calm=Math.ceil(calm*SEA_TRAIN.NEW);
  else if(sp!=='bike'&&o.age>=SEA_TRAIN.AGE)calm=Math.ceil(calm*SEA_TRAIN.OLD);
  return{rest:rest,calm:Math.max(calm,rest)};
}
function seaTaper(prio,sp,km){
  const T=SEA_TAPER;
  if(prio==='train'){const d=sp!=='bike'&&km<=T.TRAIN||sp==='bike'&&km<=T.TRAIN*4?1:2;return{int:d,tempo:d,long:d,half:0}}
  if(prio==='main')return{int:0,tempo:0,long:0,half:0};
  if(sp!=='bike'&&km<=T.SHORT||sp==='bike'&&km<=T.SHORT*4)return{int:T.SHORT_D,tempo:T.SHORT_D,long:T.SHORT_D,half:T.SHORT_D};
  return{int:T.INT,tempo:T.TEMPO,long:T.LONG,half:T.HALF};
}
/* r: {date, km, prio}; main: {date, km, sport}. {prio, near}: near — days to the main start when it was made a workout. */
function seaAs(r,main){
  const prio=r.prio||'second'; if(!main||prio!=='second'||r.date>=main.date)return{prio:prio,near:0};
  const n=dayGap(r.date,main.date), sp=main.sport||'run', big=main.km>=SEA_NEAR.MARA[sp]&&r.km>=main.km*SEA_NEAR.SHARE;
  return n<(big?SEA_NEAR.BIG:SEA_NEAR.SMALL)?{prio:'train',near:n,easy:n<=SEA_NEAR.LAST}:{prio:prio,near:0};
}
/* races: [{date, km, prio}]; o: {main:{date, km, sport}, kmh, level, age}. The day of a start, the day before it and the
   days of rest after it hold nothing; then the calm days hold nothing hard and no longest; the taper days before it as
   seaTaper says. (Inside the last SEA_NEAR.LAST days before the main start a start on the way is run easy: seaAs says so,
   the screen tells it; the days around it are those of a workout.) */
function seaMarks(sp,races,o){
  o=o||{}; const out={}, put=(d,k)=>{(out[d]=out[d]||{})[k]=true};
  (races||[]).forEach(function(r){
    /* swimming has no table of its own yet: the day before, of and after a start, as before */
    const rs=r.sport||sp, mine=rs===sp&&rs!=='multi';
    if(sp==='swim'||rs==='swim'){[-1,0,1].forEach(i=>put(addDays(r.date,i),'none'));return}
    /* a start of another sport (a ride in a run plan): the days after from its own sport's table, as it is run, with the
       person's figures there; before it only the short easing of a start run as a workout, since a taper sharpens the
       sport that races, not the other one (and a full one would cost the plan a week of its key runs) */
    const as=mine?seaAs(r,o.main).prio:r.prio==='train'?'train':'second', km=seaKm(r), R=seaRest(rs,km,{prio:as,kmh:mine?o.kmh:r.kmh,level:mine?o.level:r.level,age:o.age,hours:r.hours}), P=seaTaper(mine?as:'train',rs==='multi'?'bike':rs,km);
    put(r.date,'none');put(addDays(r.date,-1),'none');
    for(let i=1;i<=Math.max(1,R.rest);i++)put(addDays(r.date,i),'none');
    for(let i=1;i<=R.calm;i++){put(addDays(r.date,i),'noHard');put(addDays(r.date,i),'noLong')}
    for(let i=1;i<=Math.max(P.int,P.tempo);i++)put(addDays(r.date,-i),'noHard');
    for(let i=1;i<=P.long;i++)put(addDays(r.date,-i),'noLong');
    for(let i=2;i<=P.half;i++)put(addDays(r.date,-i),'half');
  });
  return out;
}
/* Two main starts in order: how many days apart, and what that leaves. */
function seaGap(a,b){
  const n=dayGap(a.date,b.date);
  return{n:n,k:n<=SEA_GAP.ONE?'one':n<SEA_GAP.SHORT?'near':n<SEA_GAP.FULL?'short':'full'};
}

/* ---------- the season ---------- */
/* The coming starts of a sport, in order: [{x, prio, as, near, rest, calm, taper, plan, gap}].
   plan: the plan in force counts towards this start; gap: for a main start after another, seaGap. */
function seaList(sp){
  const T=today(), p=typeof stpOn==='function'?stpOn(sp):null, B=stpBase(sp), age=typeof ageNow==='function'?ageNow():null;
  const l=calList().filter(x=>x.kind==='race'&&!x.skip&&!x.off&&x.sport===sp&&x.date>=T&&seaKm(x)>0).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
  const main=p&&p.to>=T?{date:p.to,km:p.goal.km,sport:sp}:null;
  let lastMain=main;
  return l.map(function(x){
    const prio=seaPrio(x,p), mine=!!p&&String(p.race||'')==='c:'+x.id, km=seaKm(x), as=prio==='main'?{prio:'main',near:0}:seaAs({date:x.date,km:km,prio:prio},main&&x.date<main.date?main:null);
    const R=seaRest(sp,km,{prio:as.prio,kmh:B.kmh,level:B.level,age:age}), o={x:x,prio:prio,as:as.prio,near:as.near,easy:!!as.easy,rest:R.rest,calm:R.calm,taper:seaTaper(as.prio,sp,km),plan:mine,gap:null};
    if(prio==='main'&&!mine){if(lastMain)o.gap=seaGap(lastMain,x);lastMain={date:x.date,km:km,sport:sp}}
    return o;
  });
}
/* The next main start after the plan's own, when there is one: what the season says about the way to it. */
function seaNext(sp){
  const l=seaList(sp), i=l.findIndex(s=>s.plan);
  return l.slice(i+1).find(s=>s.prio==='main')||null;
}
/* How a start is run, decided by the person: a decision with its own time (calSet stamps it). */
function seaSet(id,prio){
  if(SEA_PRIO.indexOf(prio)<0)return null;
  const x=calGet(id); if(!x||x.kind!=='race')return null;
  return calSet(id,{prio:prio});
}

/* ---------- across sports ---------- */
const SEA_SPORTS=['run','bike','swim'];
/* A leg of a triathlon, duathlon or aquathlon (three entries on one date sharing multi.id) is read as the whole start
   through multiRace (domain/multi-prep.js) when it is there: {id, legs, sports, km, dur}. Otherwise null. */
function seaOne(x){
  if(!x||!x.multi||typeof multiRace!=='function')return null;
  const m=multiRace(x);return m&&m.dur>0?m:null;
}
/* Calendar races, the legs of one multisport start folded into its first leg. */
function seaRaces(){
  const seen={};
  return calList().filter(function(x){
    if(x.kind!=='race'||x.skip||x.off||!(seaKm(x)>0))return false;
    const m=seaOne(x);if(!m)return true;if(seen[m.id])return false;seen[m.id]=1;return true;
  });
}
/* The starts of the other sports before a date, as seaMarks reads them: a ride start eases the run plan too, and a
   triathlon eases every plan as one start, its own run leg's plan included. */
function seaCross(sp,date){
  const T=today();
  return seaRaces().filter(x=>x.date>=T&&x.date<date&&(seaOne(x)||x.sport!==sp&&SEA_SPORTS.indexOf(x.sport)>=0)).map(function(x){
    const m=seaOne(x);
    if(m)return{date:x.date,km:m.km,sport:'multi',hours:m.dur/60,prio:x.prio==='train'?'train':'second'};
    const B=stpBase(x.sport), p=stpOn(x.sport);
    return{date:x.date,km:seaKm(x),sport:x.sport,prio:seaPrio(x,p)==='train'?'train':'second',kmh:B.kmh,level:B.level};
  });
}
/* The start that leads now, for every module that shows one line about it (the lamp, Food strategy, the plan page):
   null, or {kind:'start', id, name, sport, from, day, to, prio}. Inside the days around a start (its taper, the day, its
   rest and calm days) that start leads, the nearest one first; otherwise the next main start of a plan in force, from the
   plan's first day. A reading: it writes nothing. */
function seaTheme(){
  const T=today(), age=typeof ageNow==='function'?ageNow():null, out=[];
  SEA_SPORTS.forEach(function(sp){
    const p=stpOn(sp), B=stpBase(sp), main=p&&p.to>=T?{date:p.to,km:p.goal.km,sport:sp}:null;
    seaRaces().filter(x=>x.sport===sp&&x.date>=addDays(T,-40)).forEach(function(x){
      const m=seaOne(x), km=m?m.km:seaKm(x), prio=seaPrio(x,p), mine=!m&&!!p&&String(p.race||'')==='c:'+x.id, ts=m?'multi':sp;
      const as=prio==='main'?'main':m?(prio==='train'?'train':'second'):seaAs({date:x.date,km:km,prio:prio},main&&x.date<main.date?main:null).prio;
      const R=ts==='swim'?{rest:1,calm:1}:seaRest(ts,km,{prio:as,kmh:B.kmh,level:B.level,age:age,hours:m?m.dur/60:0}), P=ts==='swim'?{int:1,long:1}:seaTaper(as,m?'bike':sp,km);
      const tap=mine?(p.weeks||[]).find(w=>w.phase==='taper'):null;
      const back=as==='main'?(tap?dayGap(tap.from,x.date):0):Math.max(1,P.int,P.tempo||0,P.long);
      out.push({kind:'start',id:m?m.id:x.id,name:(m&&m.name)||x.name||'',sport:m?'multi':sp,from:addDays(x.date,-back),day:x.date,to:addDays(x.date,Math.max(1,R.rest,R.calm)),prio:as,plan:mine?p:null});
    });
  });
  const near=out.filter(s=>s.from<=T&&s.to>=T).sort((a,b)=>Math.abs(dayGap(T,a.day))-Math.abs(dayGap(T,b.day))||(a.day<b.day?-1:1))[0];
  const lead=near||out.filter(s=>s.plan&&s.day>=T).sort((a,b)=>a.day<b.day?-1:1).map(s=>Object.assign({},s,{from:s.plan.from}))[0];
  if(!lead)return null;
  return{kind:'start',id:lead.id,name:lead.name,sport:lead.sport,from:lead.from,day:lead.day,to:lead.to,prio:lead.prio};
}
