/* OVERHUMAN — water
   A tracker, and that is the whole of it.

   The note I had written here first said that water inside the normal range
   barely moves hypertrophy or fat loss, and proposed an explanation instead
   of a tracker. That was wrong in the way it was reasoned: "barely matters
   inside the normal range" is a statement about people who are inside it,
   and a tracker is for the person who is not. Ivan's words: everyone's
   normal is different and it has to be hit. A tracker is a tracker.

   Off until switched on. A panel that is empty every day teaches the reader
   to ignore the screen, and whoever turns it on has already decided they are
   going to log water.

   One place it does touch the engine, and this is an addition to the tracker
   rather than a replacement for it: the app's main measurement is trend
   weight, and a day short of water followed by a day of catching up is a
   visible part of the daily noise that makes a check-in say "the scale does
   not agree with the food you logged". When water IS being logged and the
   weight has not added up, the app can name that as one candidate.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* 35 ml of DRINKS per kg of bodyweight (the tracker counts drinks only).
   EFSA's adequate intake is 2.5 L a day of total water for men, about a fifth
   to a quarter of it from food, so about 2 L of drinks for a sedentary man;
   training and sweat push it up (S12, audit N15). It is a
   STARTING POINT shown as a suggestion, never a target set behind the
   lifter's back: the goal is whatever he says it is. */
const WATER_PER_KG=35;  // @source S12
const WATER_SERVE=250;                 /* a glass, in millilitres */
const WATER_MAX=10000;                 /* above this it is a typo, not a day */

function waterState(){
  const w=ST.water&&typeof ST.water==='object'?ST.water:(ST.water={});
  if(typeof w.on!=='boolean')w.on=false;
  const n=v=>{const x=+v;return isFinite(x)&&x>0?Math.round(x):0};
  w.goal=n(w.goal);
  w.serve=n(w.serve)||WATER_SERVE;
  if(!w.log||typeof w.log!=='object')w.log={};
  Object.keys(w.log).forEach(function(d){
    const v=n(w.log[d]);
    if(!v||!isDay(d))delete w.log[d]; else w.log[d]=Math.min(v,WATER_MAX);
  });
  return w;
}
const waterOn=()=>waterState().on;
function setWaterOn(on){const w=waterState();w.on=!!on;save();return w.on}

/* The suggestion, from the trend weight when there is one. Null rather than
   a number when there is no weight to work from: a default litre-and-a-half
   is a figure the app made up about a person. */
function waterSuggest(){
  const s=typeof trendSeries==='function'?trendSeries(30):null;
  const w=s&&typeof trendAt==='function'?trendAt(s,today()):null;
  /* The latest weigh-in when the trend has nothing recent: the list is kept
     newest first (addBW, syncTidy), so it is the first, not the last — the
     last was the OLDEST weight on record (audit N14). */
  const bw=w||((ST.profile.bw||[]).length?ST.profile.bw[0].kg:0);
  if(!(bw>0))return null;
  return Math.round(bw*WATER_PER_KG/50)*50;      /* to the nearest 50 ml */
}
/* Somebody who has not weighed themselves yet still drinks water. Without a
   bodyweight the suggestion has no basis and returns null, and the goal used
   to fall to zero — which the bottle reads as "no goal", so it stayed empty
   however much went in. Adding water and watching nothing happen is the kind
   of thing that makes a person stop using a screen. Two litres stands in
   until there is a weight to work from; the card says that is what it is. */
const WATER_DEFAULT=2000;
/* Where the number in force came from: 'own' set by hand, 'bw' worked out
   from bodyweight, 'default' the stand-in. The screen says which. */
function waterGoalSource(){
  if(waterState().goal>0)return'own';
  return waterSuggest()?'bw':'default';
}
/* The goal in force: his own if he set one, otherwise the suggestion, and
   the stand-in when there is nothing to suggest from. */
function waterGoal(){
  const w=waterState();
  return w.goal>0?w.goal:(waterSuggest()||WATER_DEFAULT);
}
function setWaterGoal(ml){
  const w=waterState(), v=Math.round(+ml||0);
  w.goal=(v>0&&v<=WATER_MAX)?v:0;                /* 0 means "use the suggestion" */
  save(); return w.goal;
}
/* The second quick-add button (the first is the serving): 500 ml until the person sets another. Read without
   writing; the setter attaches it. */
const WATER_SERVE2=500;  // @source S19 — a bottle, in millilitres
function waterServe2(){const v=Math.round(+(ST.water&&ST.water.serve2));return v>0&&v<=2000?v:WATER_SERVE2}
function setWaterServe2(ml){
  const w=waterState(), v=Math.round(+ml||0);
  w.serve2=(v>0&&v<=2000)?v:WATER_SERVE2;
  save(); return w.serve2;
}
function setWaterServe(ml){
  const w=waterState(), v=Math.round(+ml||0);
  w.serve=(v>0&&v<=2000)?v:WATER_SERVE;
  save(); return w.serve;
}

/* Each tap is an entry of its own (Ivan, 14 Dec: «з відкатом назад, щоб можна мінусувати було воду і
   налаштовувати» — a way back, and today's entries in the settings, each one deletable). A day's total used
   to be one number in `log`, so a tap could not be named, listed or taken back after a reload, and two devices
   that both logged water on the same day kept only one device's number. An entry is a record of something that
   happened: {id, date, ml, t (when it was logged, ms)}. It is removed by its tombstone (dropRec('water'))
   and nothing else, and the merge joins the two devices' lists by id, so both sides' glasses count.
   `log` stays as it was for the days logged before entries were kept: a day's total is what `log` holds for it
   plus its entries. Nothing is moved out of `log`, so no total that was ever shown changes. */
const waterEnts=()=>Array.isArray(ST.water&&ST.water.ent)?ST.water.ent:[];
/* The day's entries, newest first — a sorted copy: a read never reorders the state. */
function waterEntries(d){
  const day=d||today();
  return waterEnts().map(function(e,i){return{e:e,i:i}})
    .filter(function(x){return x.e&&x.e.date===day&&x.e.ml>0})
    .sort(function(a,b){return((b.e.t||0)-(a.e.t||0))||(b.i-a.i)})
    .map(function(x){return x.e});
}
const waterOf=d=>{
  const day=d||today(), base=waterState().log[day]||0;
  return Math.min(WATER_MAX,base+waterEntries(day).reduce(function(a,e){return a+e.ml},0));
};
/* Add one entry: never above the cap, so a tap cut short by it records what the day really gained, and
   undoing it takes back exactly that. Returns the entry, or null when nothing went in. */
function waterAdd(ml,d){
  const w=waterState(), day=d||today(), v=Math.round(+ml||0);
  const add=Math.min(v,WATER_MAX-waterOf(day));
  if(!(add>0))return null;
  if(!Array.isArray(w.ent))w.ent=[];
  const e={id:'w'+uid(),date:day,ml:add,t:Date.now()};
  w.ent.push(e);
  save();
  return e;
}
/* The total after the tap, as before: the push action (ui/pulse-ui.js) reads it. A negative amount takes back
   the newest entries until that much is gone — never below zero. */
function addWater(ml,d){
  const day=d||today(), v=Math.round(+ml||0);
  if(v>0){waterAdd(v,day);return waterOf(day)}
  let left=-v;
  while(left>0&&waterOf(day)>0){const back=waterUndoAmount(day);undoWater(day);left-=back}
  return waterOf(day);
}
/* Remove one entry: off the list, and its tombstone in the same breath (a merge joins lists by id, so without it
   the other device hands the entry straight back). */
function waterDrop(id){
  const w=waterState();
  if(!Array.isArray(w.ent))return false;
  const n=w.ent.length;
  w.ent=w.ent.filter(function(e){return!(e&&e.id===id)});
  dropRec('water',id);
  save();
  return w.ent.length<n;
}
/* What the back arrow would take: the newest entry of the day, or — on a day logged before entries were kept —
   one serving of its old total, as the button always did (never more than is there). */
function waterUndoAmount(d){
  const day=d||today(), es=waterEntries(day);
  if(es.length)return es[0].ml;
  const have=waterState().log[day]||0;
  return Math.min(waterState().serve,have);
}
/* The back arrow (Vanshvab, 14 Dec: «I added 500 and it took away 250»): it takes back exactly the last tap, and
   tapped again walks back through the day's entries one by one. It never goes below zero. Returns the amount
   taken back. */
function undoWater(d){
  const day=d||today(), es=waterEntries(day);
  if(es.length){const e=es[0];waterDrop(e.id);return e.ml}
  const w=waterState(), have=w.log[day]||0;
  if(!have)return 0;
  const back=Math.min(w.serve,have), next=have-back;
  if(next)w.log[day]=next; else delete w.log[day];
  save();
  return back;
}
function clearWater(d){const w=waterState();delete w.log[d||today()];save()}

/* The unit the person drinks by, chosen in the water sheet: 'ml' or 'floz'
   (US fluid ounces). Everything is stored in ml; only what is shown and typed
   goes through these two. */
const WATER_OZ=29.5735;
/* a reading does not write: no stored unit means ml */
const waterUnit=()=>ST.water&&ST.water.unit==='floz'?'floz':'ml';
function setWaterUnit(u){const w=waterState();w.unit=u==='floz'?'floz':'ml';save();return w.unit}
const waterFrom=ml=>waterUnit()==='floz'?Math.round(ml/WATER_OZ):Math.round(ml);
const waterToMl=v=>{const x=+v;return isFinite(x)&&x>0?Math.round(waterUnit()==='floz'?x*WATER_OZ:x):0};

/* The last n days, oldest first, each with what the goal was that day. The
   goal is today's: the app does not keep a history of goals, and inventing
   one would make an old day look hit or missed on a rule that was not in
   force then. Said once here rather than in three screens. */
function waterDays(n){
  const g=waterGoal(), out=[];
  for(let i=(n||7)-1;i>=0;i--){
    const d=addDays(today(),-i);
    out.push({date:d,ml:waterOf(d),goal:g});
  }
  return out;
}
/* The week as the card draws it: the last seven dates ending today, each
   with whether anything was logged at all and whether the day is over.
   A day with no entry is "no data", not "0 ml": the log keeps no zeros
   (addWater deletes a day brought back to nothing), so an empty day is one
   nobody wrote down, and counting it as a miss would be a verdict on a
   number that does not exist. */
function waterWeek(){
  const t=today();
  return waterDays(7).map(function(x){
    return{date:x.date,ml:x.ml,has:x.ml>0,closed:dayClosed(x.date),today:x.date===t};
  });
}
/* The line under the week: the average over the days that have an entry and
   are over, against the goal, and on how many of them the goal was reached.
   Today joins once its bedtime has passed (dayClosed). Null with no goal or
   no such day — too little data is silence. */
function waterSummary(){
  const g=waterGoal(); if(!(g>0))return null;
  const days=waterWeek().filter(function(x){return x.has&&x.closed});
  if(!days.length)return null;
  const tot=days.reduce(function(a,x){return a+x.ml},0);
  return{n:days.length,avg:tot/days.length,hit:days.filter(function(x){return x.ml>=g}).length,goal:g};
}
/* Is water being logged well enough to be worth naming as a candidate when
   the scale does not agree with the food? Four of the last seven days with
   anything in them — below that the log itself is the gap, not the water. */
function waterTracked(){
  if(!waterOn())return false;
  return waterDays(7).filter(function(x){return x.ml>0}).length>=4;
}
/* The day with the largest gap to the goal, for that same note. */
function waterShortfall(){
  const g=waterGoal(); if(!(g>0)||!waterTracked())return null;
  const days=waterDays(7).filter(function(x){return x.ml>0});
  let worst=null;
  days.forEach(function(x){
    const gap=g-x.ml;
    if(gap>g*0.25&&(!worst||gap>worst.gap))worst={date:x.date,gap:Math.round(gap),ml:x.ml};
  });
  return worst;
}
