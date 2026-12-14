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

/* 35 ml per kg of bodyweight, which is the middle of the range the usual
   references give for an adult who trains (EFSA's adequate intake works out
   near 30 for a sedentary adult; training and sweat push it up). It is a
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
function setWaterServe(ml){
  const w=waterState(), v=Math.round(+ml||0);
  w.serve=(v>0&&v<=2000)?v:WATER_SERVE;
  save(); return w.serve;
}

const waterOf=d=>waterState().log[d||today()]||0;
/* Add or take away. Never goes below zero, and never above the cap: the
   undo button and a mis-tap must not be able to leave a day in a state the
   rest of the app has to guard against. */
function addWater(ml,d){
  const w=waterState(), day=d||today(), v=Math.round(+ml||0);
  if(!v)return waterOf(day);
  const prev=w.log[day]||0, next=Math.max(0,Math.min(WATER_MAX,prev+v));
  if(next)w.log[day]=next; else delete w.log[day];
  if(next>prev)(WATER_ADDED[day]||(WATER_ADDED[day]=[])).push(next-prev);
  save();
  return next;
}
/* What each tap put in, per day, newest last — so the undo button takes back
   exactly that (Vanshvab, 14 Dec: «I added 500 and it took away 250»). It used
   to take away one serving whatever the last tap was. The amount recorded is
   what the day actually gained, so a tap cut short by the cap is undone by
   what it really added. Kept in memory only: it is how this screen walks
   back its own taps, not a decision, and it must not travel to another
   device or rewrite the log's history. After a reload there is nothing to
   walk back, and the button falls back to one serving, as before. */
const WATER_ADDED={};
function undoWater(d){
  const day=d||today(), s=WATER_ADDED[day], have=waterOf(day);
  if(!have){if(s)s.length=0;return 0}
  const back=s&&s.length?s.pop():waterState().serve;
  return addWater(-Math.min(back,have),day);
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
