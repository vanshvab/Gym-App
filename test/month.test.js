/* OVERHUMAN — the month a report is written about

   The data: a Hevy export (test/fixtures/made/hevy-full.csv), imported through the real adapter.
   Every expected value below is counted a second time in this file, straight
   from the imported sessions, or worked out from the calendar by hand — none
   of it is read off what the code returns.

   What it holds:
     a month's first and last day, and how many weeks it is averaged over
       (a landmark is a weekly number, so a month's sets held against one
       without dividing would put every muscle over the ceiling);
     the totals, in the shape the shared tiles already draw, with the month
       before left out when nothing was trained in it;
     a cell per day, with the weekday the first one falls on, because a
       calendar drawn one column out is worse than no calendar;
     the run of weeks with training in them, counted only over weeks that
       have ended;
     the exercises that carried the month, by working sets, cardio out;
     the records: sets from the month that are still the heaviest ever at
       their rep count.

     node test/month.test.js                                                */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','core/lang.js',
  'domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js',
  'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js',
  'domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/compare.js','domain/stats.js','domain/month.js','domain/import-formats.js','domain/imports.js','data/import.js','data/hevy.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,Map,RegExp,Intl,isNaN,isFinite,Error,
    parseFloat,parseInt,render:()=>{},toast:()=>{},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,'public','js',f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))
  throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const A=boot();
const csv=fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-nine.csv'),'utf8');
ok(A.importCommit([A.importInspect('workouts.csv',csv)],{}),'the Hevy adapter refused the file');
/* A block of minutes or kilometres with no muscle, as the catalogue books it (track dur / dist). */
const BLOCK=en=>{const e=A.CAT.find(x=>x.id===en.exId);return !!e&&(e.track==='dur'||e.track==='dist')};
const SS=A.ST.sessions.slice();
ok(SS.length>=5,'the fixture carried only '+SS.length+' sessions');

/* The month the fixture actually holds the most of. */
const count={};
SS.forEach(s=>{const k=s.date.slice(0,7);count[k]=(count[k]||0)+1});
const YM=Object.keys(count).sort((a,b)=>count[b]-count[a])[0];
const DAYS_IN={'01':31,'02':28,'03':31,'04':30,'05':31,'06':30,'07':31,'08':31,'09':30,'10':31,'11':30,'12':31};
const leap=y=>(y%4===0&&y%100!==0)||y%400===0;
const daysOf=ym=>(ym.slice(5)==='02'&&leap(+ym.slice(0,4)))?29:DAYS_IN[ym.slice(5)];

t('the month runs from its first day to its last, and knows how many weeks that is',function(){
  const r=A.monthRange(YM);
  const n=daysOf(YM);
  is([r.from,r.to],[YM+'-01',YM+'-'+String(n).padStart(2,'0')],'the month '+YM+':');
  is(r.days,n,'days in '+YM+':');
  is(A.monthWeeks(YM),n/7,'weeks it is averaged over:');
  /* February 2028 is a leap year with 29 days; February 2026 has 28. */
  is(A.monthRange('2028-02').days,29,'February 2028:');
  is(A.monthRange('2026-02').days,28,'February 2026:');
  is(A.monthRange('2026-01').prev.ym,'2025-12','the month before January 2026:');
  is(A.monthRange('2026-12').prev.ym,'2026-11','the month before December:');
  /* Nonsense falls back to this month rather than throwing at a screen. */
  is(A.monthRange('oops').ym,A.ymOf(A.today()),'a month that is not a month:');
});

t('the totals are the month\'s own, counted again here',function(){
  const r=A.monthRange(YM), s=A.monthSummary(YM);
  const mine=SS.filter(x=>x.date>=r.from&&x.date<=r.to);
  is(s.cur.sessions,mine.length,'sessions in '+YM+':');
  /* A working set as the app defines one (isWork, domain/stimulus.js): done,
     not a warm-up, not marked odd, and with something on it — reps, seconds
     or kilometres, because a plank and a row are both sets that were done.
     Kilograms are weight × reps, and two dumbbells are two weights (Ivan, 23 Dec: «у тоннажі всюди рахувати обидві»);
     the pairs of this month's history, read off it by hand — its wrist curl is one dumbbell. */
  const PAIR=['s_incline_dumbbell_curl','s_lateral_raise','s_hammer_curl','s_dumbbell_bench_press','s_incline_dumbbell_press'];
  /* "Sets" leaves out a block of minutes or kilometres with no muscle, as the catalogue
     books it (Warm Up is minutes, track dur; audit T6); its kilograms are none anyway. */
  let sets=0, kg=0;
  mine.forEach(x=>(x.entries||[]).forEach(en=>(en.sets||[]).forEach(q=>{
    if(!q||!q.done||q.warm||q.odd||!(q.reps>0||q.sec>0||q.km>0))return;
    if(!BLOCK(en))sets++; if(q.w>0&&q.reps>0)kg+=q.w*q.reps*(PAIR.indexOf(en.exId)>=0?2:1);
  })));
  is(s.cur.sets,sets,'working sets in '+YM+':');
  is(s.cur.volume,Math.round(kg),'kilograms lifted in '+YM+':');
  is([s.from,s.to],[r.from,r.to],'the span the summary reports:');
});

t('a month with nothing before it is not compared with nothing',function(){
  const first=SS.map(s=>s.date).sort()[0].slice(0,7);
  const s=A.monthSummary(first);
  is(s.prev,null,'the first month of the record has a month before it to compare with');
  ok(s.cur.sessions>0,'the first month holds no sessions, so this proves nothing');
});

t('every day of the month has a cell, on the right weekday',function(){
  const d=A.monthDays(YM), r=A.monthRange(YM);
  is(d.length,r.days,'cells in '+YM+':');
  is(d[0].date,r.from,'the first cell:');
  is(d[d.length-1].date,r.to,'the last cell:');
  /* Monday is 0. Worked out from the date itself, not from the code. */
  const js=new Date(r.from+'T12:00:00').getDay();      // 0 = Sunday
  is(d[0].wd,(js+6)%7,'the weekday the month starts on:');
  /* The days that were trained are exactly the days the records hold. */
  const trained=d.filter(x=>x.trained).map(x=>x.date);
  const real=[...new Set(SS.filter(s=>s.date.slice(0,7)===YM).map(s=>s.date))].sort();
  is(trained,real,'the days marked as trained:');
  d.filter(x=>x.trained).forEach(function(x){
    const n=SS.filter(s=>s.date===x.date).reduce((a,s)=>a+(s.entries||[]).reduce((b,en)=>
      b+(BLOCK(en)?0:(en.sets||[]).filter(q=>q&&q.done&&!q.warm&&!q.odd&&(q.reps>0||q.sec>0||q.km>0)).length),0),0);
    is(x.sets,n,x.date+' sets:');
    ok(x.id,x.date+' has no workout to open');
  });
});

t('the streak is the longest run of weeks with training in the month',function(){
  const n=A.monthStreak(YM), r=A.monthRange(YM);
  const end=r.to<A.today()?r.to:A.today();
  /* Walked here week by week, counting the longest unbroken run. A week
     that has not finished yet cannot have been missed, so it is left out. */
  let run=0, want=0;
  for(let ws=A.weekStart(r.from);ws<=A.weekStart(end);ws=A.addDays(ws,7)){
    const to=A.addDays(ws,6);
    if(to>end&&to>A.today())break;
    const any=SS.some(s=>s.date>=ws&&s.date<=to&&s.date<=end);
    run=any?run+1:0;
    if(run>want)want=run;
  }
  is(n,want,'the longest run of weeks with training in '+YM+':');
  ok(n>=1,'the busiest month has no week with training in it');
});

t('the top exercises are the ones with the most working sets, cardio out',function(){
  const top=A.monthTopEx(YM,5), r=A.monthRange(YM);
  ok(top.length,'no exercise came back for '+YM);
  /* Counted again: sets per exercise id, skipping anything that is not
     hypertrophy volume (a timed block, a treadmill). */
  const by={};
  SS.filter(s=>s.date>=r.from&&s.date<=r.to).forEach(s=>(s.entries||[]).forEach(en=>{
    const ex=A.exById(en.exId);
    if(!ex||!A.exCountsVolume(ex))return;
    const n=(en.sets||[]).filter(q=>q&&q.done&&!q.warm&&!q.odd&&(q.reps>0||q.sec>0||q.km>0)).length;
    if(n)by[en.exId]=(by[en.exId]||0)+n;
  }));
  const want=Object.keys(by).sort((a,b)=>by[b]-by[a]).slice(0,5);
  is(top.map(x=>x.sets),want.map(k=>by[k]),'the sets of the top five:');
  for(let i=1;i<top.length;i++)ok(top[i-1].sets>=top[i].sets,'the list is not in order');
  top.forEach(function(x){
    ok(x.days>=1&&x.days<=r.days,x.id+' was done on '+x.days+' days of a '+r.days+'-day month');
    ok(x.kg>=0,x.id+' carries no kilograms');
  });
});

t('the records are sets from the month that still stand',function(){
  const prs=A.monthPRs(YM), r=A.monthRange(YM);
  const work=q=>q&&q.done&&!q.warm&&!q.odd&&q.reps>0&&q.w>0;
  prs.forEach(function(p){
    ok(p.date>=r.from&&p.date<=r.to,'a record dated '+p.date+' is outside '+YM);
    /* The heaviest ever done at those reps, anywhere in the record. */
    let best=0;
    SS.forEach(s=>(s.entries||[]).forEach(en=>{
      if(en.exId!==p.id)return;
      (en.sets||[]).forEach(q=>{if(work(q)&&q.reps===p.reps&&q.w>best)best=q.w});
    }));
    is(p.w,best,p.id+' at '+p.reps+' reps: the record the month claims');
    /* And it beat what stood before the month, which is what makes it new. */
    let was=0;
    SS.filter(s=>s.date<r.from).forEach(s=>(s.entries||[]).forEach(en=>{
      if(en.exId!==p.id)return;
      (en.sets||[]).forEach(q=>{if(work(q)&&q.reps===p.reps&&q.w>was)was=q.w});
    }));
    ok(p.w>was,p.id+' at '+p.reps+' reps was already '+was+' kg before '+YM);
  });
  /* One line per exercise and rep count, not one per set. */
  const keys=prs.map(p=>p.id+':'+p.reps);
  is(keys.length,[...new Set(keys)].length,'the same lift and rep count is reported twice');
  for(let i=1;i<prs.length;i++)ok(prs[i-1].date>=prs[i].date,'the records are not newest first');
});

t('nothing here writes to the state',function(){
  const before=JSON.stringify(A.ST);
  A.monthRange(YM);A.monthSummary(YM);A.monthDays(YM);A.monthStreak(YM);A.monthTopEx(YM,5);A.monthPRs(YM);
  is(JSON.stringify(A.ST)===before,true,'reading the month changed the stored state');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
