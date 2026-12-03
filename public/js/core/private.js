/* OVERHUMAN — the intimate store
   Cycle and wellbeing records, kept apart from everything else.
   Layer rule: files under core/ and domain/ never touch the DOM.

   WHY THIS IS A SEPARATE FILE AND A SEPARATE KEY, and not two more fields on
   ST. ST is exported whole into a backup, replaced whole by an import, and
   one day will be synchronised whole to a server. Anything living in it
   travels by default, and a mistake there is not recoverable: period dates
   show a pregnancy, its end, a miscarriage, an attempt to conceive, an
   illness. SECURITY.md has the full rule and why it is stricter than the one
   for photographs.

   What is NOT here, deliberately: sex and year of birth. Those are parameters
   of a calculation — they set the energy-availability floor, the body-fat
   thresholds, the fibre target — and the engine cannot work without them, so
   they live in ST.profile like height. A period date is not a parameter of
   anything; it only narrows the measurement window, and that narrowing can be
   done on the device.

   The key is not a secret and this is not encryption. It is a boundary: code
   that serialises ST cannot serialise what is not in ST. That is the whole
   mechanism, and it is worth more than a promise in a comment, because it
   cannot be forgotten by the next person adding a field.                   */

const PKEY='overhuman.private.v1';

/* Written only through the functions below, never assigned from outside. */
let PRIV=pblank();
function pblank(){return{
  v:1,
  /* Was the question answered, and what with. null means never asked. */
  cycle:null,          // {has:true|false, asked:'YYYY-MM-DD'}
  /* Period first days, as plain dates. Nothing else from an imported file is
     kept: not temperature, not tests, not sexual activity — see SECURITY.md. */
  periods:[],          // ['YYYY-MM-DD', ...]
  /* The last day of each period, by its first day. */
  ends:{},             // {'YYYY-MM-DD (first)': 'YYYY-MM-DD (last)'}
  /* Symptoms and the four daily questions, one record per day. */
  days:{},             // {'YYYY-MM-DD': {sleep,energy,calm,mood,pain,flow,note}}
  /* Whether the daily questions are asked at all. Default on, as [GUIDE]
     asked; off is one tap and is remembered. */
  ask:true
}}

let PBROKEN=false;
function ploadPrivate(){
  let r=null;
  try{r=localStorage.getItem(PKEY)}catch(e){return}      // storage blocked: run from memory
  if(!r)return;
  try{PRIV=Object.assign(pblank(),JSON.parse(r))}
  catch(e){
    /* Moved aside rather than overwritten, for the same reason as the main
       store: it is the only copy, and a later version may read it. */
    PBROKEN=true;
    try{localStorage.setItem(PKEY+'.broken',r);localStorage.removeItem(PKEY)}catch(e2){}
  }
}
function psave(){
  try{localStorage.setItem(PKEY,JSON.stringify(PRIV));return true}
  catch(e){return false}
}

/* ---------- the questions ---------- */
const hasCycle=()=>!!(PRIV.cycle&&PRIV.cycle.has);
const cycleAsked=()=>!!PRIV.cycle;
function setCycle(has){PRIV.cycle={has:!!has,asked:today()};psave()}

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
   records, the setting. SECURITY.md promises this, so it lives next to the
   data rather than in a screen, where a second screen could miss a field. */
function wipePrivate(){
  PRIV=pblank();
  try{localStorage.removeItem(PKEY);localStorage.removeItem(PKEY+'.broken')}catch(e){}
  return true;
}

/* Does this device hold anything intimate at all? The backup asks, so that it
   can stay silent for someone who has never answered the question. */
const hasPrivate=()=>!!(PRIV.cycle||PRIV.periods.length||Object.keys(PRIV.days).length);
