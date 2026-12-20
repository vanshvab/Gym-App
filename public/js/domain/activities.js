/* OVERHUMAN — activities
   Every non-strength session: run, swim, bike, hike, snow.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   Activities — a strength session is one kind of training, not the only one.
   Everything logged here sits beside mesocycle sessions in history,
   weekly load and the feed.
   ============================================================ */
const ACT={
  strength :{n:'Зал',        f:['dur'],                  u:'🏋'},
  run      :{n:'Біг',        f:['dist','dur','elev','hr'],u:'🏃'},
  treadmill:{n:'Доріжка',    f:['dist','dur','hr'],      u:'🏃'},
  swim     :{n:'Плавання',   f:['dist','dur','hr'],      u:'🏊'},
  bike     :{n:'Велосипед',  f:['dist','dur','elev','hr'],u:'🚴'},
  spin     :{n:'Велотренажер',f:['dist','dur','hr'],     u:'🚴'},
  hike     :{n:'Хайк',       f:['dist','dur','elev'],    u:'🥾'},
  walk     :{n:'Ходьба',     f:['dist','dur','hr'],      u:'🚶'},
  snowboard:{n:'Сноуборд',   f:['dur','elev'],           u:'🏂'},
  ski      :{n:'Лижі',       f:['dist','dur','elev'],    u:'⛷'},
  other    :{n:'Інше',       f:['dur'],                  u:'•'}
};
/* An activity the app files under "other" still has a kind of its own: the
   watch's word for it (gtype, set by domain/garmin.js at import — Garmin
   Connect's activity type key, or a FIT file's "sport/sub_sport" in the FIT SDK
   profile's words, domain/sport-map.js). It stays "other" — Ivan's rule of
   10 Dec, docs/redesign/ia.md, and nothing about its load or energy changes —
   but it is drawn with its own emoji, read from that word when the row is
   drawn, so an activity stored before this table existed shows it too without
   anything being rewritten (a reading does not write, CLAUDE.md). Ivan,
   15 Dec, of «Arona Surfing» drawn with a dot: «Досі немає емоджі з серфінгом».
   [Garmin's word, emoji]; the first that fits wins; no fit keeps other's dot. */
const ACT_OTHER=[
  [/surfing|kiteboard/,'🏄'],                       // surfing, wakesurfing, windsurfing, kitesurfing, kiteboarding
  [/paddl|kayak|canoe|raft/,'🛶'],                  // stand_up_paddleboarding, kayaking, canoeing, paddling, whitewater rafting
  [/(^|_)rowing$/,'🚣'],                            // rowing, indoor_rowing
  [/^(rock_|indoor_)?climbing$|boulder/,'🧗'],      // not stair_climbing / floor_climbing: those are stairs
  [/^(yoga|pilates)$/,'🧘'],
  [/^table_tennis$/,'🏓'],[/^badminton$/,'🏸'],
  [/^(tennis|padel|pickleball|squash|racquetball|racket)$/,'🎾'],
  [/^golf$/,'⛳']
];
/* The emoji an activity is drawn with: its kind's, or for "other" the one its
   watch word names. Garmin writes a version after some words (surfing_v2) and a
   FIT file gives "sport/sub" (training/yoga): each part is tried without it. */
function actEmoji(a){
  const T=a&&Object.prototype.hasOwnProperty.call(ACT,a.type)?ACT[a.type]:ACT.other;
  if(T!==ACT.other)return T.u;
  const parts=String(a&&a.gtype||'').trim().toLowerCase().replace(/[\s-]+/g,'_').split('/').map(w=>w.replace(/_v\d+$/,''));
  for(const r of ACT_OTHER)if(parts.some(w=>w&&r[0].test(w)))return r[1];
  return T.u;
}
const FIELD={dist:['Дистанція','км'],dur:['Тривалість','хв'],elev:['Набір висоти','м'],hr:['Середній пульс','уд/хв']};
const TRI=['swim','bike','run'];

function acts(){ if(!ST.activities)ST.activities=[]; return ST.activities }
function addAct(a){
  acts().push(Object.assign({id:uid(),date:today(),source:'manual'},a));
  acts().sort((x,y)=>x.date<y.date?1:-1); save();
}
/* An activity that came from a watch export is remembered as deleted, so the
   next, newer archive does not bring it back. */
function rmAct(id){
  const a=acts().find(x=>x.id===id);
  if(a&&a.ext){ST.extGone=ST.extGone||[];if(ST.extGone.indexOf(a.ext)<0)ST.extGone.push(a.ext)}
  /* And one typed by hand needs the ordinary tombstone: activities are a
     history (SYNC_HISTORY), so without it the next sync does not merely join
     the deleted one back — it puts it back on purpose. */
  dropRec('act',id);
  ST.activities=acts().filter(x=>x.id!==id); return save();
}

/* Pace reads differently per sport; show the one that sport is judged by. */
function paceOf(a){
  if(!a.dur)return '';
  if(a.type==='swim'&&a.dist){
    const sPer100=(a.dur*60)/(a.dist*10);
    return fmtDur(Math.round(sPer100))+' /100 м';
  }
  if(a.dist&&(a.type==='run'||a.type==='treadmill')){
    return fmtDur(Math.round(a.dur*60/a.dist))+' /км';
  }
  if(a.dist)return fmtFix(a.dist/(a.dur/60),1)+' км/год';
  return '';
}
/* A strength session from a watch is the same session the logger holds, when
   the logger has one that day: counted once, by the logger. */
const actsIn=(from,to)=>acts().concat(sessCardio(from,to)).filter(a=>a.date>=from&&a.date<to&&
  !(a.type==='strength'&&ST.sessions.some(s=>s.date===a.date)));

/* n, dur, dist: the cardio of the week. A strength session the watch
   recorded on a day the logger has none is strength, not cardio: `st` counts
   it, for the card to add to the logged sessions (26 Oct 2025 read
   "Strength 0 · Cardio 12 · 5.3 h" for one gym session and eleven rides). */
function actWeek(n){
  const st=weekStart(today()), out=[];
  for(let i=n-1;i>=0;i--){const ws=addDays(st,-7*i);
    const all=actsIn(ws,addDays(ws,7)), list=all.filter(a=>a.type!=='strength');
    out.push({ws,n:list.length,st:all.length-list.length,dur:sum(list.map(a=>a.dur||0)),dist:sum(list.map(a=>a.dist||0))});}
  return out;
}

/* ============================================================
   Recovery — what a watch measured overnight and through the day
   ST.daily holds one object per date (domain/garmin.js lists the fields).
   ============================================================ */
/* Sorted once per state (stMemo, core/store.js): 938 days were sorted on every call. */
const dailyDates=()=>stMemo('dailyDates',[],function(){return Object.keys(ST.daily||{}).sort()}).slice();
/* The newest day that has the field, with its date, or null. */
function dailyLast(k){
  const D=ST.daily||{}, ds=dailyDates();
  for(let i=ds.length-1;i>=0;i--){const v=D[ds[i]][k];if(v!=null)return{date:ds[i],v:v}}
  return null;
}
/* Mean of a numeric field over the n days up to and including `to`. Days
   without it are left out, not counted as zero; fewer than three: null. */
function dailyAvg(k,n,to,pick){
  const D=ST.daily||{}, vals=[];
  pick=pick||(x=>x);
  for(let i=0;i<n;i++){const d=D[addDays(to,-i)];if(!d||d[k]==null)continue;const v=pick(d[k]);if(v!=null&&isFinite(v))vals.push(+v)}
  return vals.length>=3?Math.round(avg(vals)*10)/10:null;
}

/* ============================================================
   Reading the watch: last night against the lifter's own normal.
   One night means little; a value far from the person's own month means
   more. Each metric is judged against its 30-day baseline (the days before
   the one shown), not against population numbers — HRV of 34 is low for one
   person and normal for another. Sleep is the exception: 7–9 h holds for
   everyone, and short sleep is the best-supported recovery problem there is.
   ============================================================ */
function dailySeries(k,n,to,pick){
  const D=ST.daily||{}, out=[];
  pick=pick||(x=>x);
  for(let i=n-1;i>=0;i--){const d=D[addDays(to,-i)];const v=d&&d[k]!=null?pick(d[k]):null;out.push(v!=null&&isFinite(v)?+v:null)}
  return out;
}
/* `at`: the day to read; left out, the newest day the watch measured. A day
   is read against the 30 days before it, so an old day is judged by what was
   normal then. */
function recoveryRead(at){
  const ds=dailyDates(); if(!ds.length)return null;
  const D=ST.daily||{};
  const has=k=>at?(D[at]&&D[at][k]!=null?{date:at,v:D[at][k]}:null):dailyLast(k);
  if(!has('sleep')&&!has('hrv')&&!has('rhr'))return null;
  const last=at||[has('sleep'),has('hrv'),has('rhr'),has('bb')].filter(Boolean).map(x=>x.date).sort().pop();
  const base=(k,pick)=>{const prev=addDays(last,-1);return dailyAvg(k,30,prev,pick)};
  const age=Math.round((new Date(today()+'T00:00:00')-new Date(last+'T00:00:00'))/864e5);
  const M=[];
  const sl=has('sleep');
  if(sl&&sl.date===last&&sl.v&&sl.v.total){
    const h=sl.v.total/60, b=base('sleep',x=>x&&x.total?x.total/60:null);
    M.push({k:'sleep',v:sl.v.total,base:b!=null?Math.round(b*60):null,lvl:h<6?'bad':(h<7?'warn':'ok'),
      series:dailySeries('sleep',14,last,x=>x&&x.total?x.total/60:null),score:sl.v.score});
  }
  const hv=has('hrv');
  if(hv&&hv.date===last){
    const b=base('hrv'), d=b?(hv.v-b)/b*100:null;
    M.push({k:'hrv',v:hv.v,base:b,dev:d,lvl:d==null?'none':(d<=-20?'bad':(d<=-10?'warn':'ok')),series:dailySeries('hrv',14,last)});
  }
  const rh=has('rhr');
  if(rh&&rh.date===last){
    const b=base('rhr'), d=b!=null?rh.v-b:null;
    M.push({k:'rhr',v:rh.v,base:b,dev:d,lvl:d==null?'none':(d>=8?'bad':(d>=5?'warn':'ok')),series:dailySeries('rhr',14,last)});
  }
  const bb=has('bb');
  if(bb&&bb.date===last&&bb.v&&bb.v.wake!=null){
    const w=bb.v.wake;
    M.push({k:'bb',v:w,base:base('bb',x=>x&&x.wake!=null?x.wake:null),lvl:w<25?'bad':(w<50?'warn':'ok'),series:dailySeries('bb',14,last,x=>x&&x.wake!=null?x.wake:null)});
  }
  const bad=M.filter(m=>m.lvl==='bad').length, warn=M.filter(m=>m.lvl==='warn').length;
  /* Two red signals, or short sleep with one more: an easy day. One signal:
     train as planned but keep the reps in reserve. Nothing: full session. */
  const sleepBad=M.some(m=>m.k==='sleep'&&m.lvl==='bad');
  const verdict=(bad>=2||(sleepBad&&(bad+warn)>=2))?'easy':((bad+warn)>=1?'careful':'go');
  return{date:last,age,metrics:M,verdict};
}

/* ============================================================
   Cardio done inside a gym workout (audit TRK-8, 15 Dec): 3.2 km / 20 min on
   the treadmill after the weights was in the session and nowhere else — the
   week's cardio time, its distance and the triathlon's running all left it
   out. Every distance block of a logged session is read here as one activity
   of its discipline, for actsIn() and so for every module that reads the
   week (Activities, Analytics, Triathlon, the recovery days). It is built on
   each read and never stored: the session is the record (rule E: one store,
   modules read each other through selectors, never copies).
   A watch that recorded the same block is not counted twice: on a day that
   has a recorded (not typed) activity of the same discipline, the block is
   left out — the watch's reading is the measured one.
   ============================================================ */
const SESS_CARDIO={s_treadmill:'treadmill',s_running:'run',s_stationary_bike:'spin',s_assault_bike:'spin',
  s_swimming:'swim',s_walk:'walk'};
const actGroup=t=>t==='treadmill'?'run':(t==='spin'?'bike':t);
function sessCardioType(ex){
  if(!ex)return'other';
  if(SESS_CARDIO[ex.id])return SESS_CARDIO[ex.id];
  const n=String(ex.name||'');
  if(/treadmill|доріжк/i.test(n))return'treadmill';           // cyr-ok: a lifter's own exercise names, matched in either language
  if(/\b(run|running|jog|jogging)\b|біг/i.test(n))return'run';  // cyr-ok: as above
  if(/bike|biking|cycl|spin|assault|airdyne|велотренажер|велосипед/i.test(n))return'spin'; // cyr-ok: as above
  if(/swim|плаван/i.test(n))return'swim';                     // cyr-ok: as above
  if(/\b(walk|walking)\b|ходьб/i.test(n))return'walk';       // cyr-ok: as above
  return'other';
}
function sessCardio(from,to){
  if(typeof exTrack!=='function'||typeof exById!=='function')return[];
  const out=[], watch={};
  acts().forEach(a=>{if(a.source&&a.source!=='manual')watch[a.date+'|'+actGroup(a.type)]=1});
  ((typeof ST!=='undefined'&&ST.sessions)||[]).forEach(s=>{
    if(!s||!s.date||s.date<from||s.date>=to)return;
    (s.entries||[]).forEach((en,i)=>{
      const ex=exById(en.exId); if(exTrack(ex)!=='dist')return;
      let km=0,sec=0;
      (en.sets||[]).forEach(x=>{if(x&&x.done!==false){km+=+x.km>0?+x.km:0;sec+=+x.sec>0?+x.sec:0}});
      if(!(km>0)&&!(sec>0))return;
      const type=sessCardioType(ex);
      if(watch[s.date+'|'+actGroup(type)])return;
      out.push({id:'sc:'+s.id+':'+i,date:s.date,type:type,dist:Math.round(km*100)/100,dur:Math.round(sec/6)/10,source:'session',sess:s.id});
    });
  });
  return out;
}
