/* OVERHUMAN — reads kept between draws (stMemo / stMemoOf, core/store.js)

   Why: on a long history (hundreds of watch activities, years of days) the Food
   tab's strip of 42 days asked each day's kind of training, and every answer
   walked 7 weeks of activities again — 42 × the load of the same weeks, 220 ms
   of a 265 ms draw on a phone at 4× CPU slowdown (claude/qa/perf-2026-12-11.md).
   Health walked every session's best sets on each draw the same way.

   What is held, on test/fixtures/made/garmin.json (dates moved
   forward so the history ends yesterday, as on the phone) and the
   measurement export:
   - every kept answer is the answer worked out afresh, and no edit leaves a
     stale one behind, whichever way it arrives: a save, a list that grew
     without one, the state or a section replaced (a sync), the next day;
   - the reference values are computed here independently, by the rule the
     code's own comments state (third-highest maximum of 24 months; the weigh-in
     nearest the date; endurance minutes = bike + run + swim), never read off
     the code under test;
   - the work: a 42-day strip reads each activity's load once, not once per
     day it is asked about (the regression this file was written for).

     node test/st-memo.test.js                                                 */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const DT=fs.readFileSync(path.join(__dirname,'domain.test.js'),'utf8');
const FILES=eval(DT.slice(DT.indexOf('const FILES=')+12,DT.indexOf('];',DT.indexOf('const FILES='))+1))
  .concat(['domain/thresholds.js','domain/train-load.js']);
const MADE=path.join(__dirname,'fixtures','made');
const FIX=JSON.parse(fs.readFileSync(path.join(MADE,'garmin.json'),'utf8'));
const MEAS=fs.readFileSync(path.join(MADE,'hevy-measures.csv'),'utf8');

/* The clock the page reads, movable: the next-day case moves it. */
let NOW=Date.now();
class FakeDate extends Date{constructor(...a){if(a.length)super(...a);else super(NOW)} static now(){return NOW}}

function boot(){
  const mem={};
  const ctx={console,Math,Date:FakeDate,JSON,Object,Array,String,Number,Intl,navigator:{languages:['uk-UA']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  try{ctx.__api.normalizeFood()}catch(e){}
  ctx.__api.ctx=ctx;
  return ctx.__api;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
function is(got,want,label){if(JSON.stringify(got)!==JSON.stringify(want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}
const clone=x=>JSON.parse(JSON.stringify(x));

/* Dates: the watch days end on FIX.to; moved forward whole days so it ends yesterday. */
const DAY=864e5, isoU=ms=>new Date(ms).toISOString().slice(0,10);
const localToday=()=>{const d=new Date(NOW);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const SHIFT=Math.round((Date.parse(localToday()+'T00:00:00Z')-DAY-Date.parse(FIX.to+'T00:00:00Z'))/DAY);
const mv=d=>isoU(Date.parse(d+'T00:00:00Z')+SHIFT*DAY);
const ACTS=FIX.acts.map((a,i)=>Object.assign({},a,{id:'r'+i,date:mv(a.date)}));
const DAYS=Object.fromEntries(Object.entries(FIX.days).map(([d,v])=>[mv(d),v]));
/* weigh-ins straight from the measurement export: "13 May 2025, 00:00",88 */
const MON={Jan:1,Feb:2,Mar:3,Apr:4,May:5,Jun:6,Jul:7,Aug:8,Sep:9,Oct:10,Nov:11,Dec:12};
const BW=MEAS.split('\n').slice(1).map(l=>l.match(/^"(\d+) (\w{3}) (\d{4}), [\d:]+",([\d.]*)/)).filter(m=>m&&m[4])
  .map(m=>({date:mv(m[3]+'-'+String(MON[m[2]]).padStart(2,'0')+'-'+m[1].padStart(2,'0')),kg:+m[4]}))
  .sort((a,b)=>a.date<b.date?1:-1);           // newest first, as ST.profile.bw is kept

const A=boot();
function load(){
  A.ST=A.blank(); A.ST.sessions=[]; A.ST.mesos=[]; A.ST.thr={}; A.ST.profile={bw:clone(BW)};
  A.ST.activities=clone(ACTS); A.ST.daily=clone(DAYS);
  A.ST.food.goals={kcal:2400,p:180,c:250,f:70,fib:30};
  A.ST.sessions.push({id:'s1',date:A.addDays(A.today(),-3),entries:[]});   // a recent session: the strip has a schedule
}
const strip=()=>{const out=[];for(let i=34;i>=-7;i--)out.push(A.dayTargets(A.addDays(A.today(),-i)));return out};
const fresh=()=>{const out={};for(let i=34;i>=-7;i--){const d=A.addDays(A.today(),-i),ws=A.weekStart(d);out[d]=A.fuelWeekKindsCalc(ws)[d].kind}return out};
const kept=()=>{const out={};for(let i=34;i>=-7;i--){const d=A.addDays(A.today(),-i);out[d]=A.dayKindOf(d)}return out};

t('the fixture is what it says: 580 activities, 942 days ending yesterday, 41 weigh-ins',()=>{
  load();
  is(A.ST.activities.length,580); is(Object.keys(A.ST.daily).length,942); is(BW.length,41);
  is(Object.keys(A.ST.daily).sort().pop(),A.addDays(A.today(),-1),'last day');
});

t('a 42-day strip reads each activity\'s load once, not once per day asked (was 42 × 7 weeks)',()=>{
  load();
  let calls=0; const real=A.ctx.loadOfAct;
  A.ctx.loadOfAct=function(){calls++;return real.apply(this,arguments)};
  try{
    strip();
    /* by hand: the strip covers 35 days back and 7 ahead = 7 Monday-weeks
       at most (6 when the days line up); each week's kinds read 6 weeks
       back, so at most the activities in 13 weeks before the end; each once. */
    const from=A.addDays(A.weekStart(A.addDays(A.today(),-34)),-42);
    const inRange=A.ST.activities.filter(a=>a.dur>0&&a.date>=from).length;
    ok(calls<=inRange,'loadOfAct called '+calls+' times for '+inRange+' activities in range');
    calls=0; strip(); is(calls,0,'the second strip reads nothing again');
  }finally{A.ctx.loadOfAct=real}
});

t('the kept day kinds are the fresh ones for every day of the strip',()=>{
  load(); is(kept(),fresh());
});

t('an activity added and saved moves the day at once',()=>{
  load(); const before=kept();
  const d=A.addDays(A.today(),-2);
  A.ST.activities.push({id:'n1',type:'bike',date:d,dur:300,hr:150}); A.save();
  is(kept(),fresh()); is(kept()[d],'long','300 minutes on a bike is a long day (FUEL.END_LONG 240)');
  ok(before[d]!=='long','precondition: it was not long before');
});

t('without a save: an activity pushed, the list replaced, the state replaced (a sync) — never the old answer',()=>{
  load(); kept();
  const d=A.addDays(A.today(),-2);
  A.ST.activities.push({id:'n2',type:'run',date:d,dur:250});
  is(kept()[d],'long','pushed, no save');
  A.ST.activities=A.ST.activities.filter(a=>a.id!=='n2');
  is(kept(),fresh(),'list replaced');
  const s=clone(A.ST); s.activities.push({id:'n3',type:'swim',date:d,dur:245}); A.ST=s;
  is(kept()[d],'long','state replaced');
});

t('the next day: a memory of yesterday is not used',()=>{
  load(); const d0=A.today(); kept();
  const was=NOW; NOW+=DAY;
  try{ ok(A.today()!==d0,'the clock moved'); is(kept(),fresh()) }
  finally{ NOW=was }
  is(kept(),fresh(),'and back again');
});

t('edited in place and saved (same length, same list): the new number counts at once',()=>{
  load(); const d=A.addDays(A.today(),-2), y=A.addDays(A.today(),-1);
  A.ST.activities.push({id:'e1',type:'run',date:d,dur:30}); A.save();
  is(kept()[d],fresh()[d]); ok(kept()[d]!=='long','precondition: 30 minutes is not long');
  A.ST.activities.find(a=>a.id==='e1').dur=260; A.save();
  is(kept()[d],'long','260 minutes after the edit');
  const before=A.bwOn(y); A.ST.profile.bw[0].kg=before+5; A.ST.profile.bw[0].date=y; A.save();
  is(A.bwOn(y),before+5,'a weigh-in edited in place');
});

t('a list replaced by an edited copy of the same length, no save (a sync): the copy is read',()=>{
  load(); const d=A.addDays(A.today(),-2);
  A.ST.activities.push({id:'e2',type:'run',date:d,dur:30}); A.save(); kept();
  A.ST.activities=A.ST.activities.map(a=>a.id==='e2'?Object.assign({},a,{dur:260}):a);
  is(kept()[d],'long');
});

t('a planned day passes: tomorrow\'s training becomes yesterday\'s rest when nothing was done',()=>{
  load(); const tm=A.addDays(A.today(),1), ws=A.weekStart(tm);
  for(let i=0;i<7;i++)A.setPlanDay(A.addDays(ws,i),A.addDays(ws,i)===tm); A.save();
  ok(!A.ST.activities.some(a=>a.date===tm),'precondition: nothing on that day');
  is(A.fuelWeekKinds(ws)[tm],'train','ahead: the plan says train');
  const was=NOW; NOW+=2*DAY;
  try{ is(A.fuelWeekKinds(ws)[tm],A.fuelWeekKindsCalc(ws)[tm].kind); is(A.fuelWeekKinds(ws)[tm],'rest','passed with no load: rest') }
  finally{ NOW=was }
});

t('what is handed out is a copy: changing it changes nothing kept',()=>{
  load(); const ws=A.weekStart(A.today());
  const k=A.fuelWeekKinds(ws); Object.keys(k).forEach(d=>{k[d]='zzz'});
  ok(!Object.values(A.fuelWeekKinds(ws)).includes('zzz'));
  const p=A.recoveryPatterns('week',0); p.forEach(x=>{x.t='zzz'});
  ok(!A.recoveryPatterns('week',0).some(x=>x.t==='zzz'));
});

t('third-highest maximum of 24 months, for every activity date: as the rule says',()=>{
  load();
  /* independent: every activity with a maximum, on or before the date and
     under 730 days before it, sorted, the third */
  const ref=date=>{const l=ACTS.filter(a=>a.hrMax>0&&a.date<=date&&(Date.parse(date)-Date.parse(a.date))/DAY<730).map(a=>a.hrMax).sort((a,b)=>b-a);return l.length>=3?l[2]:null};
  const dates=[...new Set(ACTS.map(a=>a.date))];
  dates.forEach(d=>{const r=A.hrMaxSeen(d);is(r?r.v:null,ref(d),d)});
});

t('the weigh-in nearest a date, for every day of the history: as the rule says',()=>{
  load();
  const ref=date=>{let best=BW[0],bd=Infinity;BW.forEach(x=>{const g=Math.abs(Date.parse(x.date+'T00:00:00')-Date.parse(date+'T00:00:00'));if(g<bd){bd=g;best=x}});return best.kg};
  const first=BW[BW.length-1].date;
  for(let d=A.addDays(first,-20);d<=A.today();d=A.addDays(d,3))is(A.bwOn(d),ref(d),d);
  A.ST.profile.bw.unshift({date:A.today(),kg:70}); A.save();
  is(A.bwOn(A.today()),70,'a weigh-in added and saved counts at once');
});

t('endurance minutes of a day: bike + run + swim, for every day of the history',()=>{
  load();
  const SP={bike:'bike',spin:'bike',run:'run',treadmill:'run',swim:'swim'};
  const ref={};ACTS.forEach(a=>{const sp=A.actSport(a.type);if(['bike','run','swim'].includes(sp)&&a.dur>0)ref[a.date]=(ref[a.date]||0)+a.dur});
  let n=0;Object.keys(DAYS).forEach(d=>{const r=ref[d]||0;ok(Math.abs(A.fuelEndurMin(d)-r)<1e-9,d+' '+A.fuelEndurMin(d)+' vs '+r);if(r)n++});
  ok(n>100,'the history has endurance days to check: '+n);
});

t('recovery findings kept are the fresh ones, and move with a saved night',()=>{
  load();
  is(A.recoveryPatterns('month',0),A.recoveryPatternsCalc('month',0));
  const y=A.addDays(A.today(),-1);
  A.ST.daily[y]=Object.assign({},A.ST.daily[y],{hrv:5,rhr:95}); A.save();
  is(A.recoveryPatterns('week',0),A.recoveryPatternsCalc('week',0),'after a save');
});

t('reading writes nothing to the state',()=>{
  load(); const before=JSON.stringify(A.ST);
  strip(); A.recoveryPatterns('week',0); A.bwOn(A.today()); A.hrMaxSeen(A.today());
  is(JSON.stringify(A.ST)===before,true);
});

console.log('\n'+pass+' passed, '+fail+' failed');
if(fail)process.exit(1);
