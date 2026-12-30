/* OVERHUMAN — the cycle and wellbeing records
   Layer rule: files under core/ and domain/ never touch the DOM.

   WHERE THEY LIVE. In ST.cycle, with the account, like the weigh-ins and the
   rest of the health data (Ivan, 15 Dec: «дані цифри ми переносимо між
   пристроями і все має бути збережено»). Until then they sat under a key of
   their own on one phone: a new phone started from nothing, and the backup
   file left them out. SECURITY.md says what still holds — none of it goes to
   an AI provider, the feed, an invite, a Worker log or a notification.

   THE SHAPE IN ST, built for the merge rather than for reading:
     cycle.has    {has:true|false|null, asked:'YYYY-MM-DD'|'', at}  a decision
     cycle.ask    {on:true|false, at}                               a decision
     cycle.pg     {on:true|false, since:'YYYY-MM-DD', at}           a decision: pregnant, said by the person
                  (absent until she says it once; domain/cycle.js pregNow reads it)
     cycle.periods [{id:first day, date, end, real, preg, at}]      records
     cycle.days    [{id:day, date, sleep, energy, …, flow, lh, temp, at}]
   Each record carries `at`, so two devices that changed the same period take
   the later answer whole (syncMerge). A removed period or day is a tombstone
   (dropRec 'cyc' / 'cycday'), and SYNC_GONE lets one added again after it
   stand. Both lists are history: a state that arrives without them gets them
   back (SYNC_HISTORY).

   THE SHAPE THE CODE READS, PRIV, is the old one — {cycle, periods[], ends{},
   real{}, preg{}, days{}, ask} — kept so the screens and the forecast read
   what they always read. It is built from ST.cycle when ST.cycle changes (a
   read; nothing is written), changed in place by the screen, and psave()
   writes it back: only the records that differ get a new `at`, and the ones
   it no longer holds get their tombstone.

   What is NOT here, deliberately: sex and year of birth. Those are parameters
   of a calculation and live in ST.profile like height.                     */

/* Where the records lived until 15 Dec. Read once at boot and moved into ST. */
const PKEY='overhuman.private.v1';

function pblank(){return{
  v:1,
  /* Was the question answered, and what with. null means never asked. */
  cycle:null,          // {has:true|false, asked:'YYYY-MM-DD'}
  /* Period first days, as plain dates. Nothing else from an imported file is
     kept: not temperature, not tests, not sexual activity — see SECURITY.md. */
  periods:[],          // ['YYYY-MM-DD', ...]
  /* The last day of each period, by its first day. */
  ends:{},             // {'YYYY-MM-DD (first)': 'YYYY-MM-DD (last)'}
  /* A long gap she confirmed was one cycle (true) or not (false), by first day. */
  real:{},
  /* First days a source marked as the start of a pregnancy. */
  preg:{},
  /* Her own word on a pregnancy: null (never said), or {on, since}: on from that day, or "not pregnant" said
     on that day, which also answers a source's mark on any first day up to it (domain/cycle.js pregNow). */
  pg:null,
  /* Symptoms and the four daily questions, one record per day. */
  days:{},             // {'YYYY-MM-DD': {sleep,energy,calm,mood,pain,flow,note}}
  /* Whether the daily questions are asked at all. Default on, as [GUIDE]
     asked; off is one tap and is remembered. */
  ask:true,
  /* When she said "not now" to keeping the cycle with the account (ms; 0:
     never). Read only in the device-only store — see privLocal below. */
  later:0
}}

/* ---------- ST.cycle ⇄ PRIV ---------- */
function cycStore(){
  const c=ST&&ST.cycle;
  return(c&&typeof c==='object'&&!Array.isArray(c))?c:{has:null,ask:null,periods:[],days:[]};
}
const privList=l=>Array.isArray(l)?l.filter(x=>x&&typeof x==='object'&&typeof x.id==='string'):[];
const PRIV_DAY_SKIP={id:1,date:1,at:1};
function privFrom(c){
  const v=pblank();
  if(c.has&&typeof c.has==='object'&&(c.has.has===true||c.has.has===false))
    v.cycle={has:c.has.has,asked:c.has.asked||''};
  if(c.ask&&typeof c.ask==='object'&&c.ask.on===false)v.ask=false;
  if(c.pg&&typeof c.pg==='object'&&(c.pg.on===true||c.pg.on===false))v.pg={on:c.pg.on,since:c.pg.since||''};
  privList(c.periods).forEach(function(p){
    if(v.periods.indexOf(p.id)<0)v.periods.push(p.id);
    if(p.end)v.ends[p.id]=p.end;
    if(p.real===true||p.real===false)v.real[p.id]=p.real;
    if(p.preg===true)v.preg[p.id]=true;
  });
  v.periods.sort();
  privList(c.days).forEach(function(d){
    const r={}; for(const k in d)if(!PRIV_DAY_SKIP[k])r[k]=d[k];
    v.days[d.id]=r;
  });
  return v;
}
/* The view is kept while ST.cycle is the same object with the same lists; a
   sync, a backup restored or a test setting the state replaces one of them,
   and the next read builds it again. */
let PRIVV=null, PRIVSRC=null;
function privView(){
  if(privLocal())return PLOCAL;
  const c=cycStore();
  if(!PRIVV||!PRIVSRC||PRIVSRC.st!==ST||PRIVSRC.c!==c||PRIVSRC.p!==c.periods||PRIVSRC.d!==c.days||PRIVSRC.h!==c.has||PRIVSRC.a!==c.ask||PRIVSRC.g!==c.pg){
    PRIVV=privFrom(c); PRIVSRC={st:ST,c,p:c.periods,d:c.days,h:c.has,a:c.ask,g:c.pg};
  }
  return PRIVV;
}
/* PRIV reads like the variable it used to be. Assigning it replaces the view
   (the tests and a few writers set a whole new list); psave() stores it. */
Object.defineProperty(globalThis,'PRIV',{configurable:true,
  get:privView,
  set:function(v){if(privLocal()){PLOCAL=Object.assign(pblank(),v||{});return}privView();PRIVV=Object.assign(pblank(),v||{})}});

/* ---------- which store: the account's or this phone's ----------
   GDPR art. 9: the cycle is health data of a special kind, so it goes into
   the account only with its own explicit yes (Ivan and the coordinator,
   20 Dec; first decided 15 Dec for the old wording). Whoever keeps a copy in
   the account but has not said yes to the cycle (ui/screen-consent.js asks,
   at most once a month) keeps her records under the device-only key, in
   PLOCAL, and nothing of them is in ST — data/sync.js leaves ST.cycle and its
   tombstones out of a push too, and the server refuses them (worker/consent.js).
   Everyone else — no account copy, or the cycle's yes — keeps them in ST.cycle. */
const PRIV_ASK_GAP=30*864e5;           // "not now" is asked again no sooner than 30 days later (decision, 15 Dec)
let PLOCAL=pblank();
function privLocal(){
  const cl=typeof ST!=='undefined'&&ST&&ST.cloud, c=cl&&cl.consent, s=c&&c.sync, y=c&&c.cycle;
  return !!(s&&s.granted&&!(y&&y.granted));
}
function plocalWrite(){
  try{localStorage.setItem(pkeyOf(POWN),JSON.stringify(PLOCAL));return true}
  catch(e){return false}
}
/* Is the question "keep the cycle with the account too?" due: a copy in the
   account without the cycle's yes, something to keep, no answer from the
   account, and no "not now" in the last 30 days. An answer is the cycle's
   consent as the account keeps it, {granted:false} included: turned off in
   Settings › Private it is a withdrawal (GDPR Art. 7(3)), not an open
   question, so neither this phone nor any other of the account asks again;
   the Settings switch turns it back on. "Not now" is not an answer and
   reaches no account, so only its date on this phone holds it off. */
function privAskDue(){
  const cl=typeof ST!=='undefined'&&ST&&ST.cloud, c=cl&&cl.consent, y=c&&c.cycle;
  if(y&&typeof y==='object')return false;
  return privLocal()&&hasPrivate()&&(Date.now()-(+PLOCAL.later||0))>=PRIV_ASK_GAP;
}
function privAskLater(){PLOCAL.later=Date.now();return plocalWrite()}

const privSame=(a,b)=>{
  const x=Object.assign({},a), y=Object.assign({},b); delete x.at; delete y.at;
  return JSON.stringify(x)===JSON.stringify(y);
};
function privRecs(old,want,kind,now){
  const had={}; privList(old).forEach(x=>{had[x.id]=x});
  const out=want.map(function(r){
    const o=had[r.id]; delete had[r.id];
    return(o&&privSame(o,r))?o:Object.assign(r,{at:now});
  });
  Object.keys(had).forEach(id=>dropRec(kind,id));   // gone from the view: a tombstone travels, a missing row does not
  return out;
}
/* Writes the view into ST.cycle and saves. The one writer. */
function psave(){
  if(privLocal())return plocalWrite();
  const v=privView(), c=cycStore(), now=Date.now();
  const ends=v.ends||{}, real=v.real||{}, preg=v.preg||{}, days=v.days||{};
  const periods=Array.from(new Set(v.periods||[])).filter(d=>typeof d==='string').sort().map(d=>({
    id:d,date:d,end:ends[d]||null,real:(real[d]===true||real[d]===false)?real[d]:null,preg:preg[d]===true}));
  const dayRecs=Object.keys(days).sort().filter(d=>days[d]&&typeof days[d]==='object').map(function(d){
    const r={id:d,date:d}; for(const k in days[d])if(!PRIV_DAY_SKIP[k])r[k]=days[d][k];
    return r;
  });
  let has=c.has;
  const hv=v.cycle?{has:!!v.cycle.has,asked:v.cycle.asked||''}:{has:null,asked:''};
  if(!(has&&typeof has==='object'&&has.has===hv.has&&(has.asked||'')===hv.asked)){
    has=(!has&&hv.has===null)?null:Object.assign(hv,{at:now});
  }
  let ask=c.ask;
  const on=v.ask!==false;
  if(!(ask&&typeof ask==='object'&&ask.on===on))ask=(!ask&&on)?null:{on,at:now};
  /* Her word on a pregnancy: kept as a value both ways and stamped when it changes; absent until said once. */
  let pg=c.pg;
  const gv=v.pg&&(v.pg.on===true||v.pg.on===false)?{on:v.pg.on,since:v.pg.since||''}:null;
  if(gv&&!(pg&&typeof pg==='object'&&pg.on===gv.on&&(pg.since||'')===gv.since))pg=Object.assign(gv,{at:now});
  ST.cycle={has,ask,periods:privRecs(c.periods,periods,'cyc',now),days:privRecs(c.days,dayRecs,'cycday',now)};
  if(pg&&typeof pg==='object')ST.cycle.pg=pg;
  PRIVSRC={st:ST,c:ST.cycle,p:ST.cycle.periods,d:ST.cycle.days,h:ST.cycle.has,a:ST.cycle.ask,g:ST.cycle.pg};
  return save();
}

/* ---------- the device-only key, and moving between the two ----------
   Read at boot, where the state arrives, and settled again whenever the
   consent changes (data/consent.js). With the account's store in use, every
   first day, end, answer and day record the key held is joined into ST.cycle
   (a record ST already has for that date stays: it came from the account,
   later), and the key is removed only once the save has succeeded, so a
   refused write leaves it to try again. With the phone's store in use (a '1'
   consent), anything in ST.cycle moves the other way. An unreadable key is
   moved aside, never overwritten: it may be the only copy. */

/* ---------- whose phone store it is ----------
   Ivan, 20 Dec 2026: «Дані акаунта ніколи не переходять в інший акаунт.» What is kept only
   on this phone — the cycle of an account that keeps a copy but has not said yes to the
   cycle, or of nobody (PLOCAL above) — never goes to an account, so it cannot come back
   from one: it stays on the phone, one per owner of the phone's state (data/sync.js,
   CL().owner), and only that owner sees theirs. Nobody's ('' — signed out, or a phone from
   before accounts) lives under PKEY itself; an account's under PKEY@id.
     · signing out of A: A's store stays on the phone, hidden, and is A's again when A
       signs back in. Nothing is deleted and nothing is shown to the next account.
     · signing in over nobody's store: it joins that account's, once (as the state does).
     · the account deleted: its data stays on the phone and is nobody's now (the
       promise of ui/screen-erase.js), so the store goes with it.
   A store kept under PKEY before this rule is nobody's, and so joins the owner the
   phone already has when this first runs: nothing is lost. The cycle kept in the
   account (ST.cycle, with its own consent) is part of the state and follows it.
   data/sync.js tells this store when the owner changes (privOwner); a reading never
   moves anything. */
let POWN='';
const pkeyOf=o=>o?PKEY+'@'+o:PKEY;
const pOwnerNow=()=>typeof syncOwner==='function'?syncOwner():'';
let PBROKEN=false;
function pread(key){
  let r=null;
  try{r=localStorage.getItem(key)}catch(e){return null}
  if(!r)return null;
  try{return Object.assign(pblank(),JSON.parse(r))}
  catch(e){
    /* Moved aside rather than overwritten: it is the only copy, and a later version may read it. */
    PBROKEN=true;
    try{localStorage.setItem(key+'.broken',r);localStorage.removeItem(key)}catch(e2){}
    return null;
  }
}
/* ref ildlunwennox6bb8h */
function ploadPrivate(){
  const o=pOwnerNow();
  POWN=o;
  /* Nobody's store, with an owner on the phone: it is theirs (written before this rule,
     or before the sign-in that made them the owner). */
  if(o){
    const nobody=pread(PKEY);
    if(nobody){
      try{localStorage.setItem(pkeyOf(o),JSON.stringify(pjoin(pread(pkeyOf(o)),nobody)));localStorage.removeItem(PKEY)}catch(e){}
    }
  }
  PLOCAL=pread(pkeyOf(o))||pblank();
  privSettle();
}
/* Joins `old` into `v`; what `v` already holds wins. */
function privJoin(v,old,askDecided){
  if(!v.cycle&&old.cycle&&typeof old.cycle==='object')v.cycle={has:!!old.cycle.has,asked:old.cycle.asked||''};
  if(old.ask===false&&v.ask!==false&&!askDecided)v.ask=false;
  if(!v.pg&&old.pg&&typeof old.pg==='object'&&(old.pg.on===true||old.pg.on===false))v.pg={on:old.pg.on,since:old.pg.since||''};
  v.ends=v.ends||{}; v.real=v.real||{}; v.preg=v.preg||{}; v.days=v.days||{};
  (Array.isArray(old.periods)?old.periods:[]).forEach(function(d){
    if(typeof d==='string'&&v.periods.indexOf(d)<0)v.periods.push(d);
  });
  v.periods.sort();
  v.periods.forEach(function(d){
    if(!v.ends[d]&&old.ends&&old.ends[d])v.ends[d]=old.ends[d];
    if(!(d in v.real)&&old.real&&(old.real[d]===true||old.real[d]===false))v.real[d]=old.real[d];
    if(!v.preg[d]&&old.preg&&old.preg[d]===true)v.preg[d]=true;
  });
  const od=(old.days&&typeof old.days==='object')?old.days:{};
  Object.keys(od).forEach(function(d){
    if(od[d]&&typeof od[d]==='object')v.days[d]=Object.assign({},od[d],v.days[d]||{});
  });
}
function privSettle(){
  const c=cycStore();
  if(privLocal()){
    if(!privList(c.periods).length&&!privList(c.days).length&&!c.has&&!c.ask&&!c.pg)return false;
    privJoin(PLOCAL,privFrom(c),false);
    if(!plocalWrite())return false;
    /* Never in the account under '1', so no tombstone: one would carry the dates. */
    ST.cycle={has:null,ask:null,periods:[],days:[]};
    save();
    return true;
  }
  let r=null;
  try{r=localStorage.getItem(pkeyOf(POWN))}catch(e){return false}
  if(!r)return false;
  privJoin(privView(),PLOCAL,!!c.ask);
  if(!psave())return false;
  try{localStorage.removeItem(pkeyOf(POWN))}catch(e){}
  PLOCAL=pblank();
  return true;
}
/* `from` joins `into`: nothing of either is lost; where both answered, `into` wins. */
function pjoin(into,from){
  if(!from)return into;
  const out=into||pblank();
  privJoin(out,from,!!into);
  out.later=Math.max(+out.later||0,+from.later||0);
  return out;
}
/* The phone's owner changed (data/sync.js). how: 'give' — the store goes with the
   phone's state to the new owner (the account was deleted); otherwise it stays with
   the one leaving, and nobody's joins the account signed into. */
function privOwner(next,how){
  next=next?String(next):'';
  if(next===POWN)return;
  const prev=POWN, cur=PLOCAL;
  let mine=pread(pkeyOf(next));
  if(how==='give'||(!prev&&next)){
    /* what is stored, and what is in memory should storage have refused the last write */
    mine=pjoin(pjoin(mine,pread(pkeyOf(prev))),cur);
    try{localStorage.setItem(pkeyOf(next),JSON.stringify(mine));localStorage.removeItem(pkeyOf(prev))}catch(e){}
  }
  POWN=next;
  PLOCAL=mine||pblank();
  if(typeof gymSpotOwner==='function')gymSpotOwner(prev,next,how);     // where the gyms are (core/gym-place.js)
  if(typeof wxOwner==='function')wxOwner(prev,next,how);               // the place of the forecast (core/weather-place.js)
}

/* ---------- the questions ---------- */
const hasCycle=()=>!!(PRIV.cycle&&PRIV.cycle.has);
const cycleAsked=()=>!!PRIV.cycle;
function setCycle(has){PRIV.cycle={has:!!has,asked:today()};psave()}

/* "Pregnant" switched on or off by the person, from today. Off is a value too: it answers a source's mark
   (domain/cycle.js pregNow) and travels to the other device, where a deleted mark would come straight back. */
function setPregnant(on){PRIV.pg={on:!!on,since:today()};return psave()}

const asksWellbeing=()=>PRIV.ask!==false;
function setAskWellbeing(on){PRIV.ask=!!on;psave()}

/* ---------- the records ---------- */
/* One day's answers. Only the fields given are written, so answering the
   mood question alone does not blank yesterday's sleep. */
function setPrivDay(date,rec){
  const d=date||today();
  PRIV.days[d]=Object.assign({},PRIV.days[d]||{},rec||{});
  psave();
}
const privDay=d=>PRIV.days[d||today()]||null;

function addPeriod(date){
  const d=date||today();
  if(PRIV.periods.indexOf(d)<0){PRIV.periods.push(d);PRIV.periods.sort()}
  psave();
}
/* psave() writes the tombstone (dropRec 'cyc') for a first day the view no
   longer holds, so the other device drops it too. */
function removePeriod(date){
  const i=PRIV.periods.indexOf(date);
  if(i>=0){PRIV.periods.splice(i,1);psave()}
}

/* The length of the last complete cycle, in days, or null. Used to size the
   measurement window — see NUTRITION.md. Two first days are one cycle; a gap
   outside 21–40 days is not a cycle length but a missed entry, and counting
   it would make the window worse than the fixed 28 it replaces. */
const CYCLE_MIN=21, CYCLE_MAX=40;
function lastCycleLen(){
  const p=PRIV.periods;
  if(p.length<2)return null;
  for(let i=p.length-1;i>0;i--){
    const n=Math.round((new Date(p[i]+'T00:00:00')-new Date(p[i-1]+'T00:00:00'))/864e5);
    if(n>=CYCLE_MIN&&n<=CYCLE_MAX)return n;
  }
  return null;
}

/* ---------- forgetting ---------- */
/* One action, and it removes everything: the answers, the dates, the daily
   records, the setting — here and, through the tombstones and the stamped
   answers, on every other device. SECURITY.md promises this, so it lives next
   to the data rather than in a screen, where a second screen could miss a
   field. The old device-only key goes too, if a boot never moved it. */
function wipePrivate(){
  PLOCAL=pblank();
  if(!privLocal()){PRIV=pblank();psave()}
  return privWipeStores();
}
/* The stores beside the state, without a word to any other device ("Erase data", data/wipe.js, which says it in its own way). */
function privWipeStores(){
  PLOCAL=pblank();
  /* Every owner's store on this phone: "Clear everything erases all data on the phone,
     the private cycle and day records included" (public/privacy.html). */
  try{localStorage.removeItem(PKEY);localStorage.removeItem(PKEY+'.broken')}catch(e){}
  try{
    const ks=[];
    for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.indexOf(PKEY+'@')===0)ks.push(k)}
    ks.forEach(function(k){localStorage.removeItem(k)});
  }catch(e){}
  if(typeof gymSpotWipe==='function')gymSpotWipe();
  if(typeof wxWipe==='function')wxWipe();
  if(typeof gearKeepWipe==='function')gearKeepWipe();
  if(typeof seenWipe==='function')seenWipe();
  return true;
}

/* Does this device hold anything about the cycle or the day at all? */
const hasPrivate=()=>!!(PRIV.cycle||PRIV.periods.length||Object.keys(PRIV.days).length||PRIV.pg);
