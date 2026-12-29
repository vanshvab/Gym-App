/* OVERHUMAN — the person's own list of Sport modes, and Meditation (Ivan, 21 Dec).

   «щоб щось можна ховати, щось можна додавати.»
   «про спорт із вибору залу завжди першим… біг, плавання, велосипед, має бути по дефолту, але людина може
   обирати там додаткові опції. Додавати…», and asked for Meditation — «Да, налаштовуємо. Запускаємо.»

   Gym is always first and is not part of the stored list. The rest is ONE plain value,
   ST.settings.sportModes: the modes in their order, a hidden one written with a leading '-'
   ('run,swim,bike,-padel,hike'). A mode that is not in it is not added. One plain value in
   'settings' is stamped per field by save() and synced whole, so the newer answer wins
   on another device, a shorter list included (data/sync.js, SYNC_FIELDS).

   Until the person changes it nothing is written: the read returns the defaults. A new
   person gets Run, Swim, Bike. Someone who already has data keeps the five modes the app
   always showed, and every mode their own activities belong to is on as well, so an
   update hides nothing anyone had.

   Which mode an activity is shown under: a run, a ride or a swim stays in its sport. Any
   other activity goes to the catalogue mode its Garmin word or its kind names (padel,
   hiking, resort_snowboarding — domain/garmin.js keeps that word in gtype), when the person
   has that mode; otherwise to «Other». Nothing an import brought is lost or re-imported.

   Meditation is a session of its own, ST.mind, not an activity: it has no load, no
   calories and no training volume, so train-load, energy, the trained days and cardio
   recovery never see it (they read ST.activities). No number here decides anything, so
   it has no row in docs/science/sources.md.

   Pure: no DOM. Layer rule: files under domain/ and core/ never touch the DOM. */

/* The catalogue. g: its group in the picker. ic: icon. re: the Garmin / FIT words that
   make an activity this mode. ty: the app's own kinds (ACT, domain/activities.js) that do.
   dist / elev: whether its page shows distance and climb (only where the watch measures
   them for that sport). act: the kind a session logged by hand is stored as. */
const SMO_CAT=[
  {k:'run',   g:'base', ic:'run',  builtin:true},
  {k:'swim',  g:'base', ic:'swim', builtin:true},
  {k:'bike',  g:'base', ic:'bike', builtin:true},
  {k:'padel', g:'racket', ic:'ball', re:/padel/},
  {k:'tennis',g:'racket', ic:'ball', re:/(^|_)tennis/, not:/table/},
  {k:'squash',g:'racket', ic:'ball', re:/squash/},
  {k:'badminton',g:'racket', ic:'ball', re:/badminton/},
  {k:'tabletennis',g:'racket', ic:'ball', re:/table_tennis/},
  {k:'pickleball',g:'racket', ic:'ball', re:/pickleball/},
  {k:'hike',  g:'mountain', ic:'hike', re:/hik|mountaineer/, ty:['hike'], act:'hike', dist:true, elev:true},
  {k:'walk',  g:'mountain', ic:'walk', re:/walk/, ty:['walk'], act:'walk', dist:true},
  {k:'snow',  g:'mountain', ic:'ski',  re:/resort_|alpine_ski|downhill_ski|snowboard|backcountry_ski/, ty:['snowboard'], act:'snowboard', elev:true},
  {k:'xcski', g:'mountain', ic:'ski',  re:/cross_country_ski|skate_ski|classic_ski/, act:'ski', dist:true},
  {k:'climb', g:'mountain', ic:'climb',re:/climb|boulder/},
  {k:'kayak', g:'water', ic:'paddle', re:/kayak/, dist:true},
  {k:'canoe', g:'water', ic:'paddle', re:/canoe/, dist:true},
  {k:'sup',   g:'water', ic:'paddle', re:/stand_up_paddle|paddleboard/, dist:true},
  {k:'row',   g:'water', ic:'row',    re:/rowing/, dist:true},
  {k:'football',g:'team', ic:'ball', re:/soccer|football/},
  {k:'basketball',g:'team', ic:'ball', re:/basketball/},
  {k:'volleyball',g:'team', ic:'ball', re:/volleyball/},
  {k:'yoga',  g:'body', ic:'yoga', re:/yoga/},
  {k:'pilates',g:'body', ic:'yoga', re:/pilates/},
  {k:'martial',g:'body', ic:'other', re:/boxing|martial|mma|kickbox|judo|karate|taekwondo|wrestl|jiu_jitsu/},
  {k:'meditate',g:'body', ic:'meditate', mind:true},
  {k:'other', g:'base', ic:'other', builtin:true}
];
const SMO_GROUPS=['base','racket','mountain','water','team','body'];
const SMO_NEW=['run','swim','bike'];                      // a new person (Ivan, 21 Dec)
const SMO_OLD=['bike','run','swim','other'];              // what the app always showed, in its order
const smoDef=k=>SMO_CAT.find(m=>m.k===k)||null;

/* The catalogue mode an activity's own words name, or null. Runs, rides and swims are never claimed. */
function smoNamed(a){
  if(!a||actSport(a.type)!=='other')return null;
  const g=String(a.gtype||'').toLowerCase();
  for(const m of SMO_CAT){
    if(m.builtin||m.mind)continue;
    if(m.ty&&m.ty.indexOf(a.type)>=0&&!(m.k==='snow'&&/cross_country/.test(g)))return m.k;
    if(m.re&&g&&m.re.test(g)&&!(m.not&&m.not.test(g)))return m.k;
  }
  /* A ski activity whose words name no kind is downhill, as energy.js reads it. */
  return a.type==='ski'?(/cross_country|skate/.test(g)?'xcski':'snow'):null;
}

/* Other is always the last one and does not move (Ivan, 25 Dec), whatever order was stored. */
const smoOtherLast=l=>l.filter(m=>m.k!=='other').concat(l.filter(m=>m.k==='other'));
/* The person's list: [{k, on}] in order, Gym not included. Read only — never written here. */
function smoList(st){
  st=st||ST;
  const v=st&&st.settings&&st.settings.sportModes;
  if(typeof v==='string'&&v)return smoOtherLast(smoParse(v));
  const acts=(st&&Array.isArray(st.activities))?st.activities:[];
  const old=acts.length>0||(st&&Array.isArray(st.sessions)&&st.sessions.length>0)||(st&&Array.isArray(st.mind)&&st.mind.length>0);
  const keys=(old?SMO_OLD:SMO_NEW).slice();
  acts.forEach(function(a){const k=smoNamed(a);if(k&&keys.indexOf(k)<0)keys.push(k)});
  if(st&&Array.isArray(st.mind)&&st.mind.length&&keys.indexOf('meditate')<0)keys.push('meditate');
  return smoOtherLast(keys.map(function(k){return{k:k,on:true}}));
}
function smoParse(v){
  const out=[], seen={};
  String(v||'').split(',').forEach(function(s){
    s=s.trim(); const off=s.charAt(0)==='-', k=off?s.slice(1):s;
    if(!k||k==='gym'||seen[k]||!smoDef(k))return; seen[k]=1; out.push({k:k,on:!off});
  });
  return out;
}
/* Where the gym stands among the modes (Ivan, 29 Dec: «виносити першим не зал тоді, а от primary sport, а потім все інше за
   послідовністю чи за ієрархією, яку людина обере»). A 'gym' in the stored value marks its place: the number of modes before
   it. Without one the gym is first, as it always was, so nobody's order changes until they choose one (the first run does). */
function smoGymAt(st){
  st=st||ST; const v=st&&st.settings&&st.settings.sportModes;
  if(typeof v!=='string'||!v)return 0;
  const seen={}; let n=0;
  for(const raw of v.split(',')){
    const s=raw.trim(), k=s.charAt(0)==='-'?s.slice(1):s;
    if(k==='gym')return n;
    if(k&&!seen[k]&&smoDef(k)&&k!=='other'){seen[k]=1;n++}
  }
  return 0;
}
/* What the switches show: the modes that are on, in the person's order, the gym in its place. */
function smoShown(st){
  const l=smoList(st), at=smoGymAt(st), before=l.slice(0,at).filter(function(m){return m.on}).length;
  const on=l.filter(function(m){return m.on}).map(function(m){return m.k});
  on.splice(Math.min(before,on.filter(function(k){return k!=='other'}).length),0,'gym');
  return on;
}
/* The main sport: the first one shown. */
const smoMain=st=>smoShown(st)[0];
const smoAdded=(k,st)=>k==='gym'||smoList(st).some(function(m){return m.k===k});

/* The writers: each builds the whole new value from the current list and stores it once. */
function smoWrite(list,gymAt){
  const l=smoOtherLast(list), at=Math.min(gymAt==null?smoGymAt():gymAt,l.filter(function(m){return m.k!=='other'}).length);
  const parts=l.map(function(m){return(m.on?'':'-')+m.k}); if(at>0)parts.splice(at,0,'gym');
  ST.settings.sportModes=parts.join(',')||',';return save();
}
/* The first run's picks, main first (ui/screen-onboard-sports.js): they go to the front in that order and are on, the gym where it
   was picked (after the picks when it was not), every other mode after them as it stood. */
function smoOrder(keys){
  const l=smoList(), K=keys.filter(function(k,i){return k!=='gym'&&smoDef(k)&&keys.indexOf(k)===i});
  const front=K.map(function(k){return{k:k,on:true}}), rest=l.filter(function(m){return K.indexOf(m.k)<0});
  const g=keys.indexOf('gym'), at=g<0?K.length:keys.slice(0,g).filter(function(k){return K.indexOf(k)>=0}).length;
  return smoWrite(front.concat(rest),at);
}
function smoFlip(k){const l=smoList();const m=l.find(x=>x.k===k);if(!m)return false;m.on=!m.on;return smoWrite(l)}
function smoAdd(k){const l=smoList();if(k==='gym'||!smoDef(k))return false;const m=l.find(x=>x.k===k);if(m)m.on=true;else l.push({k:k,on:true});return smoWrite(l)}
function smoMove(from,to){const l=smoList();if(from<0||from>=l.length||to<0||to>=l.length||l[from].k==='other')return false;l.splice(to,0,l.splice(from,1)[0]);return smoWrite(l)}

/* Which mode an activity is shown under, for this person's list. */
function smoOfAct(a,st){
  const s=actSport(a&&a.type);
  if(s!=='other')return s;
  const k=smoNamed(a);
  return k&&smoAdded(k,st)?k:'other';
}
/* A mode's activities, newest first. */
function smoActs(k,st){
  st=st||ST;
  const list=st===ST?actsAll():Array.isArray(st&&st.activities)?st.activities:[];   // with the cardio done inside gym workouts
  return list.filter(function(a){return a&&smoOfAct(a,st)===k}).sort(function(x,y){return(x.date+(x.t||''))<(y.date+(y.t||''))?1:-1});
}
/* What a list adds up to in [from, to). */
function smoSum(list,from,to){
  const o={n:0,dur:0,dist:0,elev:0,hr:0,hrn:0};
  (list||[]).forEach(function(a){
    if(!a||!(a.date>=from&&a.date<to))return;
    o.n++;o.dur+=+a.dur||0;o.dist+=+a.dist||0;o.elev+=+a.elev||0;
    if(+a.hr>0){o.hr+=+a.hr*(+a.dur||1);o.hrn+=+a.dur||1}
  });
  o.hrAvg=o.hrn?Math.round(o.hr/o.hrn):0;
  return o;
}

/* ---------- seasons (snow) ----------
   A ski season spans the turn of the year. In the north it runs from 1 July to 30 June
   and is called «2024/25»; in the south it is the calendar year, «2025». The hemisphere
   is the person's country when they gave one; without one, where most of their snow days
   fall (May to October means the south). */
const SMO_SOUTH=['AU','NZ','AR','CL','ZA','LS','UY','PY','BR','BO','PE'];
function smoSouth(list,st){
  const p=typeof locPlace==='function'?locPlace(st):null;
  if(p&&p.country)return SMO_SOUTH.indexOf(p.country)>=0;
  let s=0,n=0;(list||[]).forEach(function(a){if(!a||!a.date)return;const m=a.date.slice(5,7);n++;if(m>='05'&&m<='10')s++});
  return n>0&&s*2>n;
}
/* The season a date belongs to: {id, from, to} — to is the first day after it. */
function smoSeason(date,south){
  const y=+date.slice(0,4);
  if(south)return{id:String(y),from:y+'-01-01',to:(y+1)+'-01-01',y0:y,y1:y};
  const y0=date.slice(5)>='07-01'?y:y-1;
  return{id:y0+'/'+String(y0+1).slice(2),from:y0+'-07-01',to:(y0+1)+'-07-01',y0:y0,y1:y0+1};
}
/* Every season the list has days in, newest first, each with its totals:
   days (calendar days with any activity), dur, elev, load (the app's own load per activity),
   hrMax, and the longest day {date, dur}. */
function smoSeasons(list,south,loadOf){
  const by={};
  (list||[]).forEach(function(a){
    if(!a||!a.date)return;
    const s=smoSeason(a.date,south), o=by[s.id]||(by[s.id]=Object.assign({days:{},n:0,dur:0,elev:0,load:0,hrMax:0},s));
    o.n++;o.dur+=+a.dur||0;o.elev+=+a.elev||0;o.days[a.date]=(o.days[a.date]||0)+(+a.dur||0);
    if(loadOf)o.load+=+loadOf(a)||0;
    if(+a.hrMax>o.hrMax)o.hrMax=+a.hrMax;
  });
  return Object.keys(by).map(function(id){
    const o=by[id], d=Object.keys(o.days);
    let ld=null; d.forEach(function(x){if(!ld||o.days[x]>o.days[ld])ld=x});
    o.nDays=d.length; o.first=d.sort()[0]; o.last=d[d.length-1]; o.longest=ld?{date:ld,dur:o.days[ld]}:null;
    return o;
  }).sort(function(x,y){return x.from<y.from?1:-1});
}

/* ---------- Meditation: ST.mind ----------
   A record of something that happened: {id, date, t, dur (minutes), note?, src:'manual'|'timer',
   pat? — the rhythm it was breathed to (BREATHS, domain/breath.js)}.
   Removed only by a tombstone (dropRec('mind', id)). The read never creates the list. */
const mindList=st=>{st=st||ST;return Array.isArray(st&&st.mind)?st.mind.filter(Boolean):[]};
function mindSorted(st){return mindList(st).slice().sort(function(x,y){return(x.date+(x.t||''))<(y.date+(y.t||''))?1:-1})}
function mindAdd(r){
  if(!Array.isArray(ST.mind))ST.mind=[];
  const o={id:uid(),date:r.date||today(),dur:Math.max(0,Math.round(+r.dur||0)),src:r.src||'manual'};
  if(r.t)o.t=r.t; if(r.note)o.note=String(r.note).slice(0,500); if(r.pat)o.pat=String(r.pat);
  ST.mind.push(o); save(); return o;
}
function mindRm(id){
  if(!Array.isArray(ST.mind))return false;
  ST.mind=ST.mind.filter(function(x){return x&&x.id!==id}); dropRec('mind',id); return save();
}

/* ---------- Start / Stop ----------
   One plain value, ST.settings.sportRun: 'mode@startMs' while it runs, 'mode@startMs@stopMs'
   once stopped and not yet saved, '' when there is none. Kept in the state, so the clock
   survives iOS stopping the app; the time is counted from the start, never by a timer. */
function smoRun(st){
  st=st||ST;const v=String((st&&st.settings&&st.settings.sportRun)||'');
  const p=v.split('@'); if(p.length<2||!smoDef(p[0])||!(+p[1]>0))return null;
  const o={k:p[0],t0:+p[1],t1:+p[2]>0?+p[2]:0}, br=p[3]&&typeof brPlan==='function'?brPlan(p[3]):null;
  if(br){o.br=br;if(!o.t1&&+p[4]>0)o.tp=+p[4]}      // breathing with a rhythm (domain/breath.js)
  const c=p[3]&&typeof cardioRead==='function'?cardioRead(p[3]):null;
  if(c){o.c=c;if(!o.t1&&+p[4]>0)o.tp=+p[4]}         // cardio started in the app (domain/cardio.js)
  return o;
}
function smoStart(k,now){ST.settings.sportRun=k+'@'+(now||Date.now());return save()}
function smoStop(now){const r=smoRun();if(!r||r.t1)return false;if(r.c)return cardioStop(now);ST.settings.sportRun=r.k+'@'+r.t0+'@'+(now||Date.now())+(r.br?'@'+r.br.k+'-'+r.br.min:'');return save()}
function smoRunClear(){ST.settings.sportRun='';return save()}
/* A watch activity that overlaps [t0, t1] by at least half of the shorter of the two: the
   session is then that activity, and nothing new is stored. Activities carry their local
   start (date, t 'HH:MM') and minutes. */
function smoOverlap(t0,t1,st){
  const list=Array.isArray((st||ST).activities)?(st||ST).activities:[];
  let best=null,bestO=0;
  list.forEach(function(a){
    if(!a||!a.date||!a.t||!(+a.dur>0)||a.source==='manual')return;
    const s=new Date(a.date+'T'+a.t+':00').getTime(), e=s+a.dur*60000;
    const o=Math.min(e,t1)-Math.max(s,t0); if(!(o>0))return;
    if(o*2>=Math.min(e-s,t1-t0)&&o>bestO){best=a;bestO=o}
  });
  return best;
}
