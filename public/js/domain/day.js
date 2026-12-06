/* OVERHUMAN — my day: the one routine every time in the app is read from

   When the person gets up, when they eat (how many times, and when), which
   weekdays they train and at what hour, when they go to sleep — weekdays and
   weekends apart. It used to live twice, with different numbers: the meal
   settings (first meal, last meal, sleep, training) and the supplements'
   "My day" (wake, train, bed), and neither knew about the other. Now it is one
   record, ST.profile.day, and everything that needs a time asks dayFor(date):
   the meal plan, the supplement times ("before training", "before bed"), the
   training-day and water pushes, the measurement reminder.

   Shape (all times in minutes from midnight):
     { wk:{wake, meals:[…], sleep},     Monday–Friday
       we:{…} | null,                   Saturday–Sunday; null = like weekdays
       train:{days:[0…6], at},          weekdays as 0 = Monday … 6 = Sunday
       at }                             when the person last changed it

   `at` makes the merge between devices take the newer routine whole
   (data/sync.js syncMerge), so a change on the phone is not half-undone by an
   older copy on the laptop. Only a change the person made is stamped — the
   migration below is the app's own guess and carries no `at`, so the first real
   answer on any device wins over it.

   Layer rule: files under domain/ and core/ never touch the DOM. */

const DAY_DEFAULTS={
  wk:{wake:7*60+30,meals:[8*60,13*60,18*60+30,21*60],sleep:23*60},
  we:null,
  train:{days:[0,2,4],at:18*60}
};
const DAY_MEALS_MIN=1, DAY_MEALS_MAX=8;
const dayMin=v=>{const n=Math.round(+v);return isFinite(n)?((n%1440)+1440)%1440:null};
const dayHHMM=m=>{m=dayMin(m);return m==null?'':String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
const dayClone=o=>JSON.parse(JSON.stringify(o));

/* A part of the day that is whole: three numbers that make sense, meals sorted
   and inside the waking day where they can be. Anything missing is filled from
   the defaults, so a half-written record from an old version still reads. */
function dayPart(p,base){
  const b=base||DAY_DEFAULTS.wk, o=p&&typeof p==='object'?p:{};
  const wake=dayMin(o.wake)!=null?dayMin(o.wake):b.wake;
  const sleep=dayMin(o.sleep)!=null?dayMin(o.sleep):b.sleep;
  let meals=Array.isArray(o.meals)?o.meals.map(dayMin).filter(x=>x!=null):b.meals.slice();
  if(!meals.length)meals=b.meals.slice();
  meals=meals.slice(0,DAY_MEALS_MAX);
  /* Sorted along the waking day, so a 00:30 snack after a 23:00 dinner stays last. */
  const rel=m=>((m-wake)%1440+1440)%1440;
  meals.sort((a,c)=>rel(a)-rel(c));
  return{wake,meals,sleep};
}

/* Reading the routine does not create it (CLAUDE.md: a reading does not write).
   Nobody filled in → the defaults. */
function dayState(){
  const d=ST.profile&&ST.profile.day;
  const src=d&&typeof d==='object'?d:{};
  const wk=dayPart(src.wk);
  const we=src.we&&typeof src.we==='object'?dayPart(src.we,wk):null;
  const t=src.train&&typeof src.train==='object'?src.train:{};
  const days=Array.isArray(t.days)?t.days.map(Number).filter(x=>x>=0&&x<=6&&x===Math.round(x)):DAY_DEFAULTS.train.days.slice();
  const tat=dayMin(t.at)!=null?dayMin(t.at):DAY_DEFAULTS.train.at;
  return{wk,we,train:{days:[...new Set(days)].sort((a,b)=>a-b),at:tat},set:!!(d&&d.at)};
}
/* The same record, attached and ready to be written to — and stamped, because
   only a person's change comes through here. */
function dayEdit(){
  const p=ST.profile||(ST.profile={});
  const cur=dayState();
  const rec={wk:cur.wk,we:cur.we,train:cur.train,at:Date.now()};
  p.day=rec;
  return rec;
}

/* 0 = Monday … 6 = Sunday, for a 'YYYY-MM-DD'. */
function dayWd(d){const x=new Date(d+'T00:00:00');return (x.getDay()+6)%7}
const dayIsWeekend=d=>dayWd(d)>=5;

/* The routine of one date: its hours, and the training time if it is a
   training day (null otherwise). */
function dayFor(date){
  const s=dayState(), d=date||today();
  const part=dayIsWeekend(d)&&s.we?s.we:s.wk;
  const tr=s.train.days.indexOf(dayWd(d))>=0?s.train.at:null;
  return{wake:part.wake,meals:part.meals.slice(),sleep:part.sleep,train:tr,weekend:dayIsWeekend(d)};
}
const dayTrainDays=()=>dayState().train.days.slice();
const dayTrainAt=()=>dayState().train.at;

/* ---------- the times other parts of the app take from it ---------- */

/* Water: four glasses spread through the waking day — the first two and a half
   hours after getting up, the last three hours before sleep (no one wants to
   wake at night for the toilet), rounded to the half hour. */
function dayWaterSlots(date){
  const d=dayFor(date);
  let len=((d.sleep-d.wake)%1440+1440)%1440; if(len<6*60)len=16*60;
  const a=d.wake+150, b=d.wake+len-180, out=[];
  for(let i=0;i<4;i++){const m=a+(b-a)*i/3;out.push(dayHHMM(Math.round(m/30)*30))}
  return [...new Set(out)];
}
/* The morning pushes (training day, measurement day): an hour after getting
   up, on the hour — awake, not yet out of the door. */
function dayMorningHour(date){return Math.min(21,Math.max(6,Math.ceil((dayFor(date).wake+60)/60)))}

/* Is this day over, so that what was logged on it is the whole of it? A past
   date is; a date ahead is not; today is over once the bedtime in My day has
   passed. A bedtime after midnight (sleep earlier on the clock than waking)
   falls on the next date, so today stays open until midnight. A tally of
   "days at the goal" counts only closed days: an evening still to come is not
   a missed goal. `now` (minutes since midnight) is passed in by the tests. */
function dayClosed(date,now){
  const t=today();
  if(date<t)return true;
  if(date>t)return false;
  const d=dayFor(date), m=now!=null?now:minsNow();
  return d.sleep>d.wake&&m>=d.sleep;
}

/* Is meal k of this date already in the diary? Each meal owns the stretch of
   the day from halfway after the meal before it to halfway before the next
   (from waking for the first, to sleep for the last), so lunch logged at 13:40
   for a 13:00 meal counts, and so does one logged early at 12:20. A meal the
   person already logged needs no reminder. */
function dayMealWindow(meals,k,wake,sleep){
  const rel=m=>((m-wake)%1440+1440)%1440;
  const a=k>0?(rel(meals[k-1])+rel(meals[k]))/2:0;
  const b=k<meals.length-1?(rel(meals[k])+rel(meals[k+1]))/2:Math.max(rel(sleep)||1440,rel(meals[k])+1);
  return[a,b,rel];
}
function dayMealLogged(date,k){
  const d=dayFor(date), log=(ST.food&&ST.food.log)||[];
  if(!(k>=0&&k<d.meals.length))return false;
  const w=dayMealWindow(d.meals,k,d.wake,d.sleep), rel=w[2];
  return log.some(e=>e&&e.date===date&&isFinite(e.t)&&rel(e.t)>=w[0]&&rel(e.t)<w[1]);
}

/* ---------- the two old copies, read once into the new record ----------
   Runs where state arrives (app.js at boot, sync.js after a pull), never on a
   read. The meal settings were the ones in Settings, so their hours win where
   both said something; the supplements' wake time is the only place a wake time
   existed. Training days start as the weekdays actually trained in the last six
   weeks. No `at`: this is the app's guess, not the person's answer. */
function dayMigrate(){
  const p=ST.profile||(ST.profile={});
  if(p.day&&typeof p.day==='object')return false;
  const st=ST.settings||{}, meal=st.meal&&typeof st.meal==='object'?st.meal:null, sp=ST.supps&&typeof ST.supps==='object'?ST.supps:null;
  const hm=t=>{const m=/^(\d{1,2}):(\d{2})$/.exec(String(t||''));return m?(+m[1])*60+(+m[2]):null};
  const D=DAY_DEFAULTS.wk;
  const sleep=meal&&dayMin(meal.sleep)!=null?dayMin(meal.sleep):(sp&&hm(sp.bed)!=null?hm(sp.bed):D.sleep);
  const first=meal&&dayMin(meal.first)!=null?dayMin(meal.first):null;
  const last=meal&&dayMin(meal.last)!=null?dayMin(meal.last):null;
  const wake=sp&&hm(sp.wake)!=null?hm(sp.wake):(first!=null?first-30:D.wake);
  const n=Math.max(2,Math.min(DAY_MEALS_MAX,Math.round(+st.meals)||4));
  const f=first!=null?first:wake+30, l=last!=null?last:sleep-120;
  let span=((l-f)%1440+1440)%1440; if(span<60)span=10*60;
  const meals=[];for(let i=0;i<n;i++)meals.push(dayMin(Math.round((f+span*i/(n-1))/5)*5));
  const tat=meal&&meal.train!=null&&dayMin(meal.train)!=null?dayMin(meal.train):(sp&&hm(sp.train)!=null?hm(sp.train):DAY_DEFAULTS.train.at);
  let days=DAY_DEFAULTS.train.days.slice();
  if(typeof weekdayHabit==='function'&&typeof trainDaysPerWeek==='function'){
    const cnt=weekdayHabit();
    if(cnt.some(x=>x>0)){
      const k=trainDaysPerWeek();
      days=[0,1,2,3,4,5,6].filter(i=>cnt[i]>0).sort((a,b)=>cnt[b]-cnt[a]||a-b).slice(0,k).sort((a,b)=>a-b);
    }
  }
  p.day={wk:{wake:dayMin(wake),meals,sleep},we:null,train:{days,at:tat}};
  return true;
}
