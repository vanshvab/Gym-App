/* OVERHUMAN — store
   Single state object, persistence, and the accessors everything else reads.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* The localStorage key. It went missing when the app was split into layers:
   load() and save() both threw a ReferenceError inside their try blocks, so
   nothing was ever written and every reload started from a blank state. */
const KEY='overhuman.v1';

/* ---------- state ---------- */
function blank(){return{
  v:2,
  /* sex: 'm', 'f' or '' for not answered, which is a real state and stays
     one — the engine shows no note that rests on a sex-dependent threshold
     until it is answered. born: a YEAR, not an age, because an age written
     down once starts lying on the next birthday. height: null, not 181. A
     default height is a number the app made up about a person and then used
     in a body-fat estimate; empty asks once and is honest meanwhile. */
  profile:{name:'',goal:'bulk',sex:'',born:null,height:null,bw:[],ms:[],lm:{}},
  /* Dark until the person says otherwise (Ivan, 23 Dec: «дефолтною завжди є темна тема»). '' is an answer, "as the
     system", and whoever already has a state keeps the one in it. */
  settings:{rest:150,theme:'dark',unit:'kg'},
  customEx:[], exNotes:{}, exAliases:{},
  mesos:[], sessions:[], draft:null,
  impDraft:null,                         // an import being checked, kept until it is built
  /* Every import, so that any one of them can be taken back whole.
     A file picked by mistake used to be unrecoverable. */
  imports:[],
  /* A plan being built but not yet started. Kept so that leaving the
     builder, or closing the app, does not throw the work away. */
  planDraft:null,
  /* File formats the lifter taught the import: a column signature and what
     each column means. The second file of that shape is recognised on sight. */
  importMaps:[],
  /* food.days: the completeness judgement of every imported day — see
     domain/food.js. A day judged incomplete takes no part in any statistic. */
  /* Goals start empty. 3000 kcal and 175 g of protein were a guess about a
     man of a particular size, shown as a target to everyone until their first
     measurement — about +900 a day for a 60 kg woman. The engine measures
     expenditure and sets these itself; until it can, no number is better than
     an invented one. */
  food:{goals:{kcal:0,p:0,c:0,f:0},log:[],custom:[],recent:[],fav:[],days:{},style:'auto'},
  /* Why the phase card is asking. Ivan has chosen the same rate four times;
     each time the reasoning afterwards was guesswork, because nothing wrote
     down what touched the phase. This does: the last few events, with who
     did it and when, kept in the state so it survives a reload and reaches
     the other device. See phaseNote() in domain/nutrition.js. */
  phlog:[],
  /* What a sync put back, and when: a record this device held that the
     arriving state did not (syncKeepHistory in data/sync.js). The same tool
     as phlog, for the same reason — a disappearance nobody can reconstruct
     afterwards. */
  synclog:[],
  /* What was typed into a form and not saved yet — see core/drafts.js. Ivan
     filled in a measurement check-in, left to take the photo, and came back
     to an empty form. Not synced: an unfinished sentence is not a decision
     anybody made (SYNC_SKIP in data/sync.js). */
  forms:{},
  /* Water. Off until switched on, and no goal until one is set or a weight
     exists to work a suggestion from — see domain/water.js. */
  water:{on:false,goal:0,serve:250,log:{}},
  /* One object per date of what a watch measured: sleep, HRV, resting
     pulse, readiness, load — see domain/garmin.js for the fields. */
  daily:{},
  /* Nights the person corrected or added, laid over the watch's (domain/activities.js dayRead). */
  sleepFix:{},
  extGone:[],                            // ids of imported activities deleted by hand
  /* Everything the lifter has deleted, as {'<kind>:<id>': when}. A deletion
     cannot be stored as the absence of a row: states are merged by joining
     arrays on id, so a record this device no longer has is simply taken
     from the one that still has it, and a meal logged twice came back every
     time it was deleted. See dropRec() below. */
  gone:{},
  /* What the lifter answered to what the app learned about them — see
     domain/learn-obs.js. Only the answers live here; every estimate is
     worked out again from the log. */
  learn:{on:true,dec:{}},
  /* Soreness answered before a plan day (domain/muscle-rest.js, soreCheck). */
  soreLog:[],
  /* The cycle and the day's answers (core/private.js): two stamped answers and
     two lists of records, synced with the account like the weigh-ins. */
  cycle:{has:null,ask:null,periods:[],days:[]},
  /* What is planned on the calendar, one stamped decision per entry — see domain/calendar.js. */
  cal:{},
  /* Which of them go to a watch, one stamped decision per entry — see domain/watch-workout.js. */
  calSent:{},
  /* Plans of preparation for a start, one stamped decision each — see domain/prep.js. */
  prep:{},
  /* Bikes, shoes, boards, their parts and care (domain/gear.js): only what the person decided, never a distance. */
  gear:{},
  friends:[],
  onboard:null
}}
let ST=blank();
/* Set when there was stored state and it could not be read. The UI says so:
   starting silently on a blank slate looks exactly like losing everything,
   and the save() a second later would make that true. */
let LOADBROKEN=false;
function load(){
  let r=null;
  try{
    r=localStorage.getItem(KEY);
    if(!r){const old=localStorage.getItem('meso.v1');if(old){r=old;localStorage.setItem(KEY,old)}}
  }catch(e){return}                      // storage blocked entirely: run from memory
  if(!r)return;
  try{ST=Object.assign(blank(),JSON.parse(r))}
  catch(e){
    /* Unreadable. Move it aside rather than let the next write bury it: it is
       the only copy of the lifter's training, and a later version — or a
       person — may still get something out of it. */
    LOADBROKEN=true;
    try{localStorage.setItem(KEY+'.broken',r);localStorage.removeItem(KEY)}catch(e2){}
  }
}
/* Returns false when the browser refused the write; the UI reports it.
   An import writes thousands of records through the same small functions a
   single entry uses, and each of them saves. Serialising the whole state once
   per record turned a two-second import into minutes, so a bulk write holds
   the save and makes one at the end. Nothing else may hold it. */
let SAVEHOLD=0;
function bulkWrite(fn){
  SAVEHOLD++;
  let r; try{r=fn()}catch(e){SAVEHOLD--;throw e}   // a failed bulk write saves nothing: the caller puts the state back
  SAVEHOLD--; if(!SAVEHOLD)save();
  return r;
}
/* Who else has to know that the state changed — the sync stamps what changed
   and schedules a push (data/sync.js). One registry instead of a file wrapping
   save() from outside: 'before' runs ahead of the write, 'after' gets whether
   it was written. Both run inside a bulk write too (the sync stamps each step).
   A hook that throws never stops the write or the other hooks. */
const SAVE_HOOKS={before:[],after:[]};
function saveHook(when,fn){
  if(!SAVE_HOOKS[when]||typeof fn!=='function')throw new Error('saveHook: before|after, fn');
  SAVE_HOOKS[when].push(fn);
}
/* What data/ found, for whoever shows it: data/ never draws (audit D1), it
   emits; ui/ listens. emitData('pulse', {...}) → every onData('pulse', fn).
   A listener that throws never stops the others. */
const DATA_LISTENERS={};
function onData(evt,fn){
  if(typeof evt!=='string'||typeof fn!=='function')throw new Error('onData: name, fn');
  (DATA_LISTENERS[evt]=DATA_LISTENERS[evt]||[]).push(fn);
}
function emitData(evt,payload){for(const f of DATA_LISTENERS[evt]||[]){try{f(payload)}catch(e){}}}
function save(){
  for(const f of SAVE_HOOKS.before){try{f()}catch(e){}}
  let ok=true;
  if(!SAVEHOLD){try{localStorage.setItem(KEY,JSON.stringify(ST))}catch(e){if(typeof onSaveFailed==='function')onSaveFailed();ok=false}}
  for(const f of SAVE_HOOKS.after){try{f(ok)}catch(e){}}
  return ok;
}
/* When the person decided something: the one clock every decision's `at`
   is read from (data/sync.js merges a stamped record by it, the newer whole).
   Strictly increasing on this device: two decisions never share a stamp, so
   the later is always the newer. Date.now() alone is not: "back to auto"
   right after marking a plan day landed in the same millisecond 11 times in
   20 on CI, the merge then had no newer decision and kept the mark
   (goal-minor-plan-mark B7, 21 Dec). The last stamp is kept in ST.cloud —
   this phone's own part of the state, never synced — so a clock set back
   after a reload cannot hand out a stamp older than one already given; the
   save that follows every decision writes it. */
let STAMP_LAST=0;
function stampAt(){
  const c=ST&&ST.cloud&&typeof ST.cloud==='object'?ST.cloud:null;
  const t=Math.max(Date.now(),STAMP_LAST+1,(c&&+c.stampAt||0)+1);
  STAMP_LAST=t; if(c)c.stampAt=t;
  return t;
}

/* ---------- reads kept between draws ----------
   A screen asks the same heavy question many times in one draw and again on
   every tap: the Food tab's strip of 42 days asked for each day's kind of
   training, which walked 7 weeks of hundreds of watch activities and every session
   42 times — 220 ms of a 265 ms draw on a phone (perf, 11 Dec). stMemo keeps
   an answer until anything it may have read could have moved:
     - every save() (all edits go through it) starts a new generation;
     - the state, or any top-level section of it, replaced, or a top-level
       list changed in length, without one (a sync arriving, a test setting
       the state);
     - another day.
   In memory only, and a read never writes the state. `calc` must read only
   the state and its arguments; the caller hands out a copy if the answer is
   an object someone might change. stMemoOf keeps one answer per record (an
   activity, a session) the same way, keyed by the record itself. */
const ST_MEMO={gen:0,seen:-1,day:'',dayNow:'',from:0,until:0,refs:[],map:new Map(),of:{}};
SAVE_HOOKS.before.push(function(){ST_MEMO.gen++});
function stMemoRefs(){
  const s=(typeof ST!=='undefined'&&ST)||{}, r=[s];
  for(const k in s){const v=s[k];r.push(v);if(Array.isArray(v))r.push(v.length)}
  return r;
}
/* Forgets everything kept when the state may have moved since. */
function stMemoCheck(){
  /* today() builds a date string; asked for every record of a history it
     cost more than the check itself, so the day is read again only once the
     clock has left the day it was read on (either way: tests move clocks back). */
  const now=Date.now();
  if(now>=ST_MEMO.until||now<ST_MEMO.from){ST_MEMO.dayNow=today();const m=new Date(now);m.setHours(0,0,0,0);ST_MEMO.from=m.getTime();m.setHours(24,0,0,0);ST_MEMO.until=m.getTime()}
  const refs=stMemoRefs(), old=ST_MEMO.refs, day=ST_MEMO.dayNow;
  if(ST_MEMO.seen!==ST_MEMO.gen||ST_MEMO.day!==day||refs.length!==old.length||refs.some(function(x,i){return x!==old[i]})){
    ST_MEMO.map=new Map(); ST_MEMO.of={}; ST_MEMO.refs=refs; ST_MEMO.seen=ST_MEMO.gen; ST_MEMO.day=day;
  }
}
function stMemo(name,args,calc){
  stMemoCheck();
  const k=name+'|'+JSON.stringify(args);
  if(ST_MEMO.map.has(k))return ST_MEMO.map.get(k);
  /* The answer is handed back as worked out, and kept only if nothing was
     forgotten while working it out (a nested read may find the state moved). */
  const map=ST_MEMO.map, v=calc();
  if(map===ST_MEMO.map)map.set(k,v);
  return v;
}
function stMemoOf(name,rec,calc){
  stMemoCheck();
  const of=ST_MEMO.of, m=of[name]||(of[name]=new WeakMap());
  if(m.has(rec))return m.get(rec);
  const v=calc();
  if(of===ST_MEMO.of)m.set(rec,v);
  return v;
}

/* First run. Whoever already has a plan or a logged session is past it;
   an import alone does not count, because it happens inside the flow.
   first: the first workout logged here is still to come (ui/screen-onboard-start.js, fsFirst). */
function onboard(){
  if(!ST.onboard){const done=!!(ST.mesos.length||ST.sessions.some(s=>!s.hevy&&!s.imp));ST.onboard={done:done,auth:false,imp:false,first:!done}}
  return ST.onboard;
}

/* Sex and year of birth are parameters of a calculation, so unlike cycle
   records they live here in ST — SECURITY.md explains the line. SEX() returns
   '' for anything that is not 'm' or 'f', so a corrupt or old backup cannot
   turn into a sex by accident. */
const SEX=()=>{const x=ST.profile&&ST.profile.sex;return x==='m'||x==='f'?x:''};
const BORN=()=>{const y=ST.profile&&+ST.profile.born;return y>1900&&y<2100?y:null};
/* The full date of birth, 'YYYY-MM-DD', when it is known; its year is always
   the same as BORN(). Height in centimetres, or null. */
const BDAY=()=>{const d=ST.profile&&ST.profile.bday,y=BORN();return typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&+d.slice(0,4)===y?d:null};
const HEIGHT=()=>{const h=ST.profile&&+ST.profile.height;return h>=120&&h<=230?h:null};
/* Age in whole years, or null. Worked out from the year each time it is asked
   for, which is the point of storing a year. */
function ageNow(){
  const y=BORN(); if(!y)return null;
  const n=new Date(), d=BDAY();
  let a=n.getFullYear()-y;
  /* With the full date the birthday itself is the turning point. */
  if(d){const m=+d.slice(5,7)-1,dd=+d.slice(8,10);if(n.getMonth()<m||(n.getMonth()===m&&n.getDate()<dd))a--}
  return a>=10&&a<=100?a:null;
}

/* ---------- deleting, so that it stays deleted ----------

   An absence loses every merge, so a deletion is written down instead. One
   mechanism for every kind of record: a meal, a food of your own, an
   exercise, a workout, a supplement. The kinds are listed here rather than
   left to each caller, so a typo cannot quietly make a tombstone nobody
   ever reads.

   Imported activities keep their own older list (ST.extGone), because that
   one records an id from the watch rather than one of ours and the import
   reads it when deciding what to bring in again. */
const GONE_KINDS={food:1,foodCustom:1,ex:1,sess:1,supp:1,meso:1,bfai:1,
  /* An activity typed by hand, an import taken back, a file format the
     import was taught: each is a record of something that happened and each
     is removed by hand, so each needs its tombstone. A manual activity was
     the worst of the three — activities are in SYNC_HISTORY, so a deleted
     one was not merely joined back but deliberately put back. */
  act:1,imp:1,impmap:1,
  /* an own profile photo (data/avatars.js avaMine) */
  ava:1,
  /* a meditation session (domain/sport-modes.js): a record of something that happened, removed by hand */
  mind:1,
  /* one glass of water logged (domain/water.js, ST.water.ent): a record, deleted from the water screen */
  water:1,
  /* a period's first day and one day's cycle or wellbeing record (core/private.js, ST.cycle) */
  cyc:1,cycday:1};
const GONE_MAX=4000, GONE_KEEP_MS=90*864e5;   // over the count, only marks older than this go
function goneAll(){
  if(!ST.gone||typeof ST.gone!=='object'||Array.isArray(ST.gone))ST.gone={};
  return ST.gone;
}
function dropRec(kind,id){
  if(!GONE_KINDS[kind]||id==null||id==='')return false;
  const g=goneAll(), keys=Object.keys(g);
  /* Bounded: the oldest go first, and a record deleted long enough ago is
     one the other device has long since stopped carrying. A fresh one never
     goes: 4500 entries deleted at once pushed out their own marks and came
     back with the next sync (26 Dec). */
  if(keys.length>=GONE_MAX){
    const old=Date.now()-GONE_KEEP_MS;
    keys.filter(k=>g[k]<old).sort((a,b)=>g[a]-g[b]).slice(0,Math.ceil(GONE_MAX/4)).forEach(k=>{delete g[k]});
  }
  g[kind+':'+String(id)]=Date.now();
  return true;
}
const isGone=(kind,id)=>!!goneAll()[kind+':'+String(id)];

const allEx=()=>CAT.concat(ST.customEx);
/* The built-in catalogue is fixed, so it is indexed once; the lifter's own list
   is short and read as it stands. A Map, not an object: an id from an import
   can be any string, and "constructor" is a string. */
const _CATIDX=new Map();
/* The lifter's own corrections to a built-in movement: ST.exOv[id] =
   {name?, pri?, sec?, eq?, t?, track?, at}. The id stays, so every logged set
   and every plan slot keeps pointing at the same movement; only what it is
   called and what it trains change. A record with no fields is "back to the
   catalogue" — a value, so it travels; `at` lets the newer decision win
   (data/sync.js). Written by exOvEdit() in domain/exercise-search.js.
   The merged object is cached per record, so a draw reads the same object. */
const EX_OV_FIELDS=['name','pri','sec','eq','t','track'];
const _OVC=new Map();
function exById(id){
  if(!_CATIDX.size)CAT.forEach(e=>_CATIDX.set(e.id,e));
  const c=_CATIDX.get(id);
  if(c){
    const o=ST.exOv&&ST.exOv[id];
    if(!o||!EX_OV_FIELDS.some(k=>o[k]!=null))return c;
    const hit=_OVC.get(id); if(hit&&hit.o===o)return hit.e;
    const e=Object.assign({},c);
    EX_OV_FIELDS.forEach(k=>{if(o[k]!=null)e[k]=Array.isArray(o[k])?o[k].slice():o[k]});
    e.ov=true;
    _OVC.set(id,{o,e});
    return e;
  }
  const own=ST.customEx.find(e=>e.id===id);
  if(own)return own;
  /* A movement folded into another (domain/exercise-merge.js) answers as the one it lives under. */
  if(typeof exMergedId==='function'){const k=exMergedId(id);if(k!==id)return exById(k)}
  return null;
}
const exName=id=>{const e=exById(id);return e?e.name:'—'};
