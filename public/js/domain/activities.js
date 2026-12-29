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
/* Every outside id a record is known by: its own and those of the sources joined to it (domain/act-merge.js). */
const actExts=a=>[a&&a.ext].concat((a&&a.srcs||[]).map(x=>x&&x.ext)).filter(Boolean);
/* An activity that came from a watch export is remembered as deleted, so the
   next, newer archive does not bring it back. */
function rmAct(id){
  const a=acts().find(x=>x.id===id);
  const exts=actExts(a);                 // every source it came from
  if(exts.length){ST.extGone=ST.extGone||[];exts.forEach(x=>{if(ST.extGone.indexOf(x)<0)ST.extGone.push(x)})}
  /* And one typed by hand needs the ordinary tombstone: activities are a
     history (SYNC_HISTORY), so without it the next sync does not merely join
     the deleted one back — it puts it back on purpose. */
  dropRec('act',id);
  ST.activities=acts().filter(x=>x.id!==id); return save();
}

/* Pace reads differently per sport; show the one that sport is judged by. */
/* Newest first, as a copy: the stored list is in whatever order the last
   merge left it, and a read may not sort the state it draws (CLAUDE.md). */
function actsSorted(){return actsAll().sort((x,y)=>x.date<y.date?1:x.date>y.date?-1:0)}
/* A pace is time per distance (running, swimming); km/h is a speed. Ski and
   snowboard get neither: the watch's distance takes in the lifts, so 42.5 km
   in 2 h 47 min is not how fast anyone rode (audit F16). */
function paceKind(a){
  if(!a||!a.dur||!a.dist||a.type==='ski'||a.type==='snowboard')return'';
  return a.type==='swim'||a.type==='run'||a.type==='treadmill'?'pace':'speed';
}
function paceOf(a){
  const k=paceKind(a); if(!k)return '';
  if(a.type==='swim')return t('acts.per100m',{v:fmtDur(Math.round((a.dur*60)/(a.dist*10)))});
  if(k==='pace')return t('acts.perKm',{v:fmtDur(Math.round(a.dur*60/a.dist))});
  return t('acts.kmh',{v:fmtFix(a.dist/(a.dur/60),1)});
}
/* A strength session from a watch is the same session the logger holds, when
   the logger has one that day: counted once, by the logger. */
const actsIn=(from,to)=>acts().concat(sessCardio(from,to)).filter(a=>a.date>=from&&a.date<to&&
  !(a.type==='strength'&&ST.sessions.some(s=>s.date===a.date)));

/* Every activity a sport's own pages list: the records, and the cardio done inside gym workouts (sessCardio below). */
const actsAll=()=>acts().concat(stMemo('sessCardioAll',[],function(){return sessCardio('0000-00-00','9999-99-99')}));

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
/* Sorted once per state (stMemo, core/store.js): years of days were sorted on every call. */
const dailyDates=()=>stMemo('dailyDates',[],function(){
  const o={}; Object.keys(ST.daily||{}).forEach(d=>{o[d]=1}); Object.keys(ST.sleepFix||{}).forEach(d=>{if(sleepFixOn(d))o[d]=1});
  return Object.keys(o).sort()}).slice();
/* ---------- a night the person corrected or added (Ivan, 22 Dec, approved with the mockup: «все так») ----------
   ST.sleepFix[date] = {on, from, to, at}: minutes of the clock, filed under the day it ends, as the watch files a
   night. Put back to the watch's is on:false. The watch's own record in ST.daily is never touched: dayRead lays
   the correction over it, and every reader of a night asks dayRead, so no two of them can disagree.
   The watch's stages and score belong to the night it saw, so a corrected night has none (`man` marks it). */
const SLEEP_FIX_MAX=960;                                                   // @source S276
function sleepFixOn(date){const f=(ST.sleepFix||{})[date];return f&&f.on&&isFinite(f.from)&&isFinite(f.to)?f:null}
/* The two clock times as moments: a start later than the waking was the evening before. Minutes asleep are the
   time between them, so the night the clocks change is an hour shorter or longer, as it was. */
function sleepSpan(date,from,to){
  const y=+date.slice(0,4), m=+date.slice(5,7)-1, d=+date.slice(8,10);
  const e=new Date(y,m,d,0,to), s=new Date(y,m,from>=to?d-1:d,0,from);
  return{s:Math.round(s/1000),e:Math.round(e/1000),total:Math.round((e-s)/60000)};
}
function sleepFixSet(date,from,to){
  const n=sleepSpan(date,from,to); if(!(n.total>0&&n.total<=SLEEP_FIX_MAX))return null;
  if(!ST.sleepFix||typeof ST.sleepFix!=='object')ST.sleepFix={};
  ST.sleepFix[date]={on:true,from:from,to:to,at:stampAt()};
  save(); return n;
}
function sleepFixOff(date){
  const f=(ST.sleepFix||{})[date]; if(!f)return;
  ST.sleepFix[date]={on:false,from:f.from,to:f.to,at:stampAt()}; save();
}
/* A day's readings as every rule and screen takes them. */
function dayRead(date){
  const x=(ST.daily||{})[date], f=sleepFixOn(date); if(!f)return x;
  const n=sleepSpan(date,f.from,f.to), w=x&&x.sleep, sl={total:n.total,s:n.s,e:n.e,man:1};
  if(w&&w.o!=null)sl.o=w.o;
  return Object.assign({},x||{},{sleep:sl});
}
/* The newest day that has the field, with its date, or null. */
function dailyLast(k){
  const ds=dailyDates();
  for(let i=ds.length-1;i>=0;i--){const v=dayRead(ds[i])[k];if(v!=null)return{date:ds[i],v:v}}
  return null;
}
/* Mean of a numeric field over the n days up to and including `to`. Days
   without it are left out, not counted as zero; fewer than three: null. */
/* The day before, worked out once: the load asks for thirty of them for every workout of the history. */
const PREV_DAY=new Map(), prevDay=d=>PREV_DAY.get(d)||(PREV_DAY.set(d,addDays(d,-1)),PREV_DAY.get(d));
function dailyAvg(k,n,to,pick){
  const vals=[];
  pick=pick||(x=>x);
  for(let i=0,at=addDays(to,0);i<n;i++,at=prevDay(at)){const d=dayRead(at);if(!d||d[k]==null)continue;const v=pick(d[k]);if(v!=null&&isFinite(v))vals.push(+v)}
  return vals.length>=3?Math.round(avg(vals)*10)/10:null;
}

/* ============================================================
   One rule per reading (audit F6, 15 Dec: five places each decided "HRV low"
   and "short night" their own way and disagreed on one day in five). Every
   screen and rule that judges a night asks these three, and nothing else:
   the Health card, How to improve, Patterns, the logger's hint (day-ready.js)
   and the lighter-day offer (night.js).

   A night is read against the READ_BASE days before it, never against
   population numbers (HRV of 34 is low for one person and normal for
   another), and only once READ_BASE_MIN of them carry the reading: a "norm"
   of three nights is no norm (audit F20). Before that the value is shown
   without a colour.
     HRV        on its logarithm, the way HRV-guided training reads it: under
                the mean − 1 SD is low (warn), under the mean − 2 SD is far
                out (bad) — Kiviniemi 2007, Plews 2012 (S02); 2 SD is ours (S40).
     resting HR over the mean + 1 SD is high (warn), + 2 SD far out (bad).
     sleep      the one reading with a floor for everyone: under 6 h, or 90 min
                or more under the person's own median, is a short night (bad,
                Craven 2022, S40); under 7 h AND under their own mean − 1 SD is
                too little (warn, Watson 2015, S02) — someone who always sleeps
                6.5 h is not having a bad night at 6.5 h. With no baseline yet
                the hours alone decide. A night under 3 h is a watch off or a
                nap: no colour.
   A period (a week, the 14 days of How to improve) is its mean against the
   same baseline: past half an SD is a real change (the smallest worthwhile
   change, Plews 2013, S40), past one SD a large one.                        */
const READ_BASE=30, READ_BASE_MIN=14, READ_SD=1, READ_SLEEP_ENOUGH=420;    // @source S02
const READ_SD_FAR=2, READ_SWC=0.5, READ_SLEEP_SHORT=360, READ_SLEEP_UNDER=90, READ_NIGHT_MIN=180;  // @source S40
/* Body Battery on waking: Garmin's own bands — 25 and under very low, 26–50 low. */
const READ_BB_LOW=25, READ_BB_MID=50;                                       // @source S40
/* Stress through the day: Garmin's bands — 0–25 rest, 26–50 low, 51–75 medium, 76–100 high. */
const READ_STRESS_MID=50, READ_STRESS_HIGH=75;                              // @source S40

const readMean=a=>sum(a)/a.length;
const readSD=a=>{const m=readMean(a);return a.length>1?Math.sqrt(sum(a.map(v=>(v-m)*(v-m)))/(a.length-1)):0};
const readMid=a=>{const s=a.slice().sort((x,y)=>x-y),h=s.length>>1;return s.length%2?s[h]:(s[h-1]+s[h])/2};
const readNight=x=>{const t=x&&x.sleep&&+x.sleep.total;return t>0?t:0};
/* The days before `date` that carry the reading `get` returns (> 0). */
function readPrev(date,get,n){
  const out=[];
  for(let i=1;i<=(n||READ_BASE);i++){const x=dayRead(addDays(date,-i));const v=x?get(x):0;if(v>0)out.push(v)}
  return out;
}
const readHrv=x=>+x.hrv>0?+x.hrv:0, readRhr=x=>+x.rhr>0?+x.rhr:0, readSleepFull=x=>{const v=readNight(x);return v>=READ_NIGHT_MIN?v:0};
/* {k, v, n, mean, floor, far, dev, pct, lvl:'ok'|'warn'|'bad'|'none', low} or null with no reading that night. */
function hrvState(date){
  const x=dayRead(date), v=x&&readHrv(x); if(!v)return null;
  const b=readPrev(date,readHrv), out={k:'hrv',v:v,n:b.length,mean:null,floor:null,far:null,dev:null,pct:null,lvl:'none',low:false};
  if(b.length<READ_BASE_MIN)return out;
  const L=b.map(Math.log), m=readMean(L), sd=readSD(L), lv=Math.log(v);
  out.mean=Math.exp(m);out.floor=Math.exp(m-READ_SD*sd);out.far=Math.exp(m-READ_SD_FAR*sd);
  out.dev=(v/out.mean-1)*100;out.pct=Math.round((1-v/out.mean)*100);
  out.lvl=lv<m-READ_SD_FAR*sd?'bad':(lv<m-READ_SD*sd?'warn':'ok');out.low=out.lvl!=='ok';
  return out;
}
function rhrState(date){
  const x=dayRead(date), v=x&&readRhr(x); if(!v)return null;
  const b=readPrev(date,readRhr), out={k:'rhr',v:v,n:b.length,mean:null,ceil:null,far:null,dev:null,lvl:'none',high:false};
  if(b.length<READ_BASE_MIN)return out;
  const m=readMean(b), sd=readSD(b);
  out.mean=m;out.ceil=m+READ_SD*sd;out.far=m+READ_SD_FAR*sd;out.dev=v-m;
  out.lvl=v>m+READ_SD_FAR*sd?'bad':(v>m+READ_SD*sd?'warn':'ok');out.high=out.lvl!=='ok';
  return out;
}
function sleepState(date){
  const x=dayRead(date), v=x&&readNight(x); if(!v)return null;
  const b=readPrev(date,readSleepFull), out={k:'sleep',v:v,n:b.length,mean:null,median:null,floor:null,lvl:'none',short:false};
  if(v<READ_NIGHT_MIN)return out;
  if(b.length>=READ_BASE_MIN){out.mean=readMean(b);out.median=readMid(b);out.floor=out.mean-READ_SD*readSD(b)}
  out.short=v<READ_SLEEP_SHORT||(out.median!=null&&v<=out.median-READ_SLEEP_UNDER);
  const under=v<READ_SLEEP_ENOUGH&&(out.floor==null||v<out.floor);
  out.lvl=out.short?'bad':(under?'warn':'ok');
  return out;
}
/* Body Battery on waking against Garmin's bands. */
const bbLevel=w=>w<=READ_BB_LOW?'bad':(w<=READ_BB_MID?'warn':'ok');
/* A period's mean of one reading against the READ_BASE days before `from`:
   {v (the mean), base, lvl, n}. HRV on ln, resting HR as it is, sleep against
   the hours that hold for everyone. `vals` are the period's values. */
function readPeriod(k,vals,from){
  if(!vals||!vals.length)return null;
  const v=readMean(vals), out={k:k,v:v,base:null,lvl:'none'};
  if(k==='sleep'){out.lvl=v<READ_SLEEP_SHORT?'bad':(v<READ_SLEEP_ENOUGH?'warn':'ok');return out}
  const get=k==='hrv'?readHrv:(k==='rhr'?readRhr:null); if(!get)return out;
  const b=readPrev(addDays(from,0),get); if(b.length<READ_BASE_MIN)return out;
  if(k==='hrv'){
    const L=b.map(Math.log), m=readMean(L), sd=readSD(L), lv=readMean(vals.map(Math.log));
    out.base=Math.exp(m);out.lvl=lv<m-READ_SD*sd?'bad':(lv<m-READ_SWC*sd?'warn':'ok');
  }else{
    const m=readMean(b), sd=readSD(b);
    out.base=m;out.lvl=v>m+READ_SD*sd?'bad':(v>m+READ_SWC*sd?'warn':'ok');
  }
  return out;
}

/* ============================================================
   Reading the watch: last night against the lifter's own normal, by the
   rule above. Body Battery is judged by Garmin's own bands.
   ============================================================ */
function dailySeries(k,n,to,pick){
  const out=[];
  pick=pick||(x=>x);
  for(let i=n-1;i>=0;i--){const d=dayRead(addDays(to,-i));const v=d&&d[k]!=null?pick(d[k]):null;out.push(v!=null&&isFinite(v)?+v:null)}
  return out;
}
/* `at`: the day to read; left out, the newest day the watch measured. A day
   is read against the 30 days before it, so an old day is judged by what was
   normal then. `stale`: the newest reading is not today's, so it says nothing
   about today (audit F5: "Better take it easy" on 15 Dec from 3 Dec; and from
   the day before, while strength and the run plan treated today as unknown:
   check 3 of 28 Dec). The verdict is the one every part of the app gives for
   that morning (domain/one-week.js wkoReady); with too few readings that
   have a usual for it, the card's own count stands. */
function recoveryRead(at){
  const ds=dailyDates(); if(!ds.length)return null;
  const has=k=>{if(!at)return dailyLast(k);const x=dayRead(at);return x&&x[k]!=null?{date:at,v:x[k]}:null};
  if(!has('sleep')&&!has('hrv')&&!has('rhr'))return null;
  const last=at||[has('sleep'),has('hrv'),has('rhr'),has('bb')].filter(Boolean).map(x=>x.date).sort().pop();
  const age=Math.round((new Date(today()+'T00:00:00')-new Date(last+'T00:00:00'))/864e5);
  const M=[];
  const sl=sleepState(last);
  if(sl){
    const dv=dayRead(last).sleep;
    M.push({k:'sleep',v:sl.v,base:sl.mean,lvl:sl.lvl,
      series:dailySeries('sleep',14,last,x=>x&&x.total?x.total/60:null),score:dv&&dv.score,man:!!(dv&&dv.man)});
  }
  const hv=hrvState(last);
  if(hv)M.push({k:'hrv',v:hv.v,base:hv.mean,dev:hv.dev,lvl:hv.lvl,series:dailySeries('hrv',14,last)});
  const rh=rhrState(last);
  if(rh)M.push({k:'rhr',v:rh.v,base:rh.mean,dev:rh.dev,lvl:rh.lvl,series:dailySeries('rhr',14,last)});
  const dl=dayRead(last), bb=dl&&dl.bb;
  if(bb&&bb.wake!=null){
    const w=bb.wake, bv=[];for(let i=1;i<=READ_BASE;i++){const x=dayRead(addDays(last,-i));if(x&&x.bb&&x.bb.wake!=null&&isFinite(x.bb.wake))bv.push(+x.bb.wake)}
    M.push({k:'bb',v:w,base:bv.length>=READ_BASE_MIN?readMean(bv):null,lvl:bbLevel(w),series:dailySeries('bb',14,last,x=>x&&x.wake!=null?x.wake:null)});
  }
  const bad=M.filter(m=>m.lvl==='bad').length, warn=M.filter(m=>m.lvl==='warn').length;
  /* Two red signals, or short sleep with one more: an easy day. One signal:
     train as planned but keep the reps in reserve. Nothing: full session. */
  const sleepBad=M.some(m=>m.k==='sleep'&&m.lvl==='bad');
  const on=(typeof WKO_ON==='object'&&WKO_ON.verdict), one=on&&typeof wkoReady==='function'?wkoReady(last):null;
  const verdict=one&&one.word?one.word:(bad>=2||(sleepBad&&(bad+warn)>=2))?'easy':((bad+warn)>=1?'careful':'go');
  /* the reading of today's morning is said as the day's one verdict: rest while an illness is marked, and the real
     number of today's strength sets (domain/one-week.js wkoDay) */
  const day=on&&age===0&&typeof wkoDay==='function'?wkoDay():null;
  return{date:last,age,stale:age>(on?0:1),metrics:M,verdict:day&&day.ill?'ill':verdict,sets:day&&!day.ill&&verdict!=='go'?day.sets:null,shared:!!(one&&one.word)};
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
   A watch that recorded the same block is not counted twice: when a recorded
   (not typed) activity of the same discipline that day may be this block, the
   block is left out — the watch's reading is the measured one. A record whose
   own hours stand clear of the workout's is another run (the morning's, with
   the treadmill in the evening), and both stay. With no hours to compare, the
   record of that day is taken for the block, as before.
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
/* Whether a recorded activity stands clear of this workout: both have their hours, and the hours do not meet. */
function sessApart(s,a){
  if(!(+s.started>0&&+s.durationMin>0&&a.t&&+a.dur>0))return false;
  const a0=new Date(a.date+'T'+a.t+':00').getTime(); if(!isFinite(a0))return false;
  return a0>=+s.started+s.durationMin*60000||a0+a.dur*60000<=+s.started;
}
/* The watch's word for a machine whose kind is only «other» (elliptical, rower): its mode and its energy go by it. */
const sessCardioWord=ex=>{const c=typeof CARDIO!=='undefined'&&CARDIO.find(x=>x.ex&&x.ex===ex.id&&x.type==='other');return c?{gtype:c.g}:{}};
/* The distance blocks of one workout, each as an activity of its discipline; `seen` on one that a watch has recorded too. */
function sessBlocks(s){
  const out=[]; if(typeof exTrack!=='function'||typeof exById!=='function')return out;
  const watch=stMemo('watchDays',[],function(){                // asked for every month of the history: the same list each time
    const w={};acts().forEach(a=>{if(a.source&&a.source!=='manual'){const k=a.date+'|'+actGroup(a.type);(w[k]=w[k]||[]).push(a)}});return w});
  ((s&&s.entries)||[]).forEach((en,i)=>{
    const ex=exById(en.exId); if(exTrack(ex)!=='dist')return;
    let km=0,sec=0,hr=0,hs=0,rpe=0;
    (en.sets||[]).forEach(x=>{if(x&&x.done!==false){const n=+x.sec>0?+x.sec:0;km+=+x.km>0?+x.km:0;sec+=n;
      if(+x.hr>0&&n){hr+=+x.hr*n;hs+=n} if(+x.rpe>rpe)rpe=+x.rpe}});
    if(!(km>0)&&!(sec>0))return;
    const type=sessCardioType(ex), seen=(watch[s.date+'|'+actGroup(type)]||[]).some(a=>!sessApart(s,a));
    out.push({id:'sc:'+s.id+':'+i,date:s.date,type:type,dist:Math.round(km*100)/100,dur:Math.round(sec/6)/10,source:'session',sess:s.id,exId:en.exId,...(sessCardioWord(ex)),
      ...(hs&&hs===sec?{hr:Math.round(hr/hs)}:{}),...(rpe?{rpe:rpe}:{}),...(seen?{seen:1}:{})});
  });
  return out;
}
function sessCardio(from,to){
  const out=[];
  ((typeof ST!=='undefined'&&ST.sessions)||[]).forEach(s=>{
    if(s&&s.date&&s.date>=from&&s.date<to)sessBlocks(s).forEach(b=>{if(!b.seen)out.push(b)});
  });
  return out;
}
