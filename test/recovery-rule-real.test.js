/* OVERHUMAN — one rule per watch reading, on Ivan's own history (audit of 15 Dec 2026)

   Ivan, 15 Dec: «Перевір всі правила кілька разів. Чи всі данні рахуються вірно», then
   «Всі неточності чи помилки теж виправити по всіх аналізах». The Health audit found:

   F5   On 15 Dec the recovery card said "Better take it easy" in red about today, from a
        reading of 3 Dec — twelve days old.
   F6   Five places each decided "HRV low" and "short night" their own way (−10/−20 % of a
        30-day mean; −5/−10 % of 14 days against 60; −8 %; ln − 1 SD over 7 days; over 30).
        Now one: domain/activities.js hrvState / rhrState / sleepState (S02, S40), read by the
        card, How to improve, Patterns, the logger hint and the night offer.
   F7   Patterns measured the load by Hevy sets only: a week of eleven rides was "the usual
        load (sets a week: 0)". Now Load (domain/train-load.js): gym and cardio together.
   F13  For a push user the week ended today, so today's unfinished steps were its worst day.
   F18  Sleep "usually 7:06" on 3 Dec: the 30-day mean was rounded to 0.1 h first. Right 7:08.
   F20  A "30-day norm" of three nights coloured HRV and resting pulse.

   Hand numbers (Python, statistics, sample SD n−1) on the fixture's days, which are the real
   dates − 210 (3 Dec 2026 = fixture 7 May 2026). The 30 days before 3 Dec:
     sleep: 30 nights of 3 h or more, mean 427.67 min (7 h 08), median 425.5, mean − SD 363.7;
            that night 316 min → under 6 h: a short night (bad)
     HRV:   30 nights, ln mean → 44.10 ms, − 1 SD 37.74, − 2 SD 32.30; that night 34 → low (warn)
     rest HR: 30 days, mean 59.87, + 1 SD 61.46; that morning 60 → usual (ok)
     Body Battery on waking 32 → Garmin's 26–50 band (warn)
   Verdict by the card's own rule: a short night and two more signals → "easy".

     node test/recovery-rule-real.test.js                                            */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js'), REAL=path.join(__dirname,'fixtures','real');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const ALL=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]);
/* every core, domain and data file in the page's order, then the two screens under test */
const FILES=ALL.filter(f=>!/^ui\//.test(f)&&f!=='app.js').concat(['ui/screen-activities.js','ui/sleep-fix.js','ui/screen-garmin.js']);
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];

function boot(y,m,d){
  const NOW=new Date(y,m-1,d,12,0,0).getTime();
  class FrozenDate extends Date{constructor(...a){a.length?super(...a):super(NOW)} static now(){return NOW}}
  const mem={};
  const ctx={console,Math,Date:FrozenDate,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,Error,
    Blob,Response,Uint8Array,TextEncoder,TextDecoder,URL,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},
    navigator:{languages:['en-US'],onLine:true},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){}}},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},renderBg(){},toast(){},tr:s=>s,$:()=>null,sheet(){},closeSheet(){},uiInfoGlyph:()=>'',icon:()=>''};
  vm.createContext(ctx);
  vm.runInContext(SRC+'\n;globalThis.__x={'+NAMES.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  const X=ctx.__x; X.load(); return X;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* ---------- the dates put back ---------- */
const SHIFT=210, MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const addD=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const shiftCsv=s=>s.replace(/"(\d{1,2}) (\w{3}) (\d{4}), (\d\d:\d\d)"/g,(m,d,mo,y,hm)=>{
  const dt=new Date(Date.UTC(+y,MON.indexOf(mo),+d));dt.setUTCDate(dt.getUTCDate()+SHIFT);
  return'"'+dt.getUTCDate()+' '+MON[dt.getUTCMonth()]+' '+dt.getUTCFullYear()+', '+hm+'"'});
const RAW=fs.readFileSync(path.join(REAL,'hevy-ivan-full-anon.csv'),'utf8'), CSV=shiftCsv(RAW);
const G=JSON.parse(fs.readFileSync(path.join(REAL,'garmin-ivan-anon.json'),'utf8'));
const ACTS=G.acts.map((a,i)=>Object.assign({},a,{id:'g'+i,date:addD(a.date,SHIFT)}));
const DAYS={}; Object.keys(G.days).forEach(d=>DAYS[addD(d,SHIFT)]=JSON.parse(JSON.stringify(G.days[d])));
const until=(A,day)=>{A.ST.daily={};Object.keys(DAYS).filter(d=>d<=day).forEach(d=>A.ST.daily[d]=JSON.parse(JSON.stringify(DAYS[d])))};

t('3 Dec 2026: sleep usually 7 h 08 (427.67 min, not 426 from 7.1 h), a short night; HRV 34 under 37.74 is low; resting HR usual; verdict easy',()=>{
  const A=boot(2026,12,3); until(A,'2026-12-03');
  const R=A.recoveryRead(), g=k=>R.metrics.find(m=>m.k===k);
  is([R.date,R.age,R.stale],['2026-12-03',0,false]);
  is([g('sleep').v,Math.round(g('sleep').base*100)/100,g('sleep').lvl],[316,427.67,'bad'],'sleep');
  is([g('hrv').v,Math.round(g('hrv').base*100)/100,g('hrv').lvl],[34,44.1,'warn'],'HRV');
  is([g('rhr').v,Math.round(g('rhr').base*100)/100,g('rhr').lvl],[60,59.87,'ok'],'resting HR');
  is([g('bb').v,g('bb').lvl],[32,'warn'],'Body Battery');
  is(R.verdict,'easy');
});

t('15 Dec 2026: the newest reading is 12 days old — the card is told it is stale and draws no verdict about today',()=>{
  const A=boot(2026,12,15); until(A,'2026-12-15');
  const R=A.recoveryRead();
  is([R.date,R.age,R.stale],['2026-12-03',12,true]);
  const h=A.recoveryCard(R.date,true);
  ok(!/class="recv (ok|warn|bad)"/.test(h),'a coloured verdict on a 12-day-old reading');
  ok(!/Better take it easy/.test(h),'"Better take it easy" about today from 3 Dec');
  ok(/3 Dec/.test(h),'the card does not name the day the reading is from');
  ok(!/<small class="(warn|bad)"/.test(h),'a reading of 3 Dec coloured as if it were today');
});

/* The same rule wherever a night is judged: an independent ln − 1 SD over the 30 days before
   (at least 14), written here from the rule's words, against the card, the logger hint and the
   night offer, on every real day with HRV. */
t('every real night: the card, the logger hint and the night offer call HRV low on the same days, by ln − 1 SD of the 30 days before',()=>{
  const A=boot(2026,12,15); until(A,'2026-12-15');
  const D=A.ST.daily, ds=Object.keys(D).sort(), bad=[]; let n=0, low=0;
  ds.forEach(d=>{
    if(!(+D[d].hrv>0))return;
    const prev=[];for(let i=1;i<=30;i++){const x=D[addD(d,-i)];if(x&&+x.hrv>0)prev.push(Math.log(+x.hrv))}
    if(prev.length<14)return; n++;
    const m=prev.reduce((a,b)=>a+b,0)/prev.length, sd=Math.sqrt(prev.reduce((a,b)=>a+(b-m)*(b-m),0)/(prev.length-1));
    const want=Math.log(+D[d].hrv)<m-sd; if(want)low++;
    const card=A.recoveryRead(d).metrics.find(x=>x.k==='hrv'), hint=A.dayReady(d), night=A.nightOf(d,true);
    const got=[card&&card.lvl!=='ok'&&card.lvl!=='none',hint.hrv&&hint.hrv.low,night.ok&&night.hrv?night.hrv.low:want];
    if(got.some(g=>g!==want))bad.push(d+': card/hint/night '+got.join('/')+' want '+want);
  });
  ok(n>400,'precondition: '+n+' nights');
  ok(low>20&&low<n/3,'precondition: low on '+low+' of '+n);
  ok(!bad.length,bad.length+' of '+n+' differ, e.g. '+bad.slice(0,3).join(' | '));
});

t('a new watch: three nights are no norm — HRV and resting HR are shown without a colour (F20)',()=>{
  const A=boot(2026,12,3);
  A.ST.daily={'2026-12-01':{hrv:50,rhr:55,sleep:{total:450}},'2026-12-02':{hrv:52,rhr:54,sleep:{total:440}},'2026-12-03':{hrv:36,rhr:66,sleep:{total:430}}};
  const R=A.recoveryRead(), g=k=>R.metrics.find(m=>m.k===k);
  is([g('hrv').lvl,g('hrv').base,g('rhr').lvl,g('rhr').base],['none',null,'none',null]);
  is([g('sleep').lvl,g('sleep').base],['ok',null],'7 h 10 is enough by the hours alone');
  is(R.verdict,'go');
});

/* F7. A week with low HRV and no gym sets, but rides every day: the load is not "the usual". */
function rideWeek(A){
  A.ST.profile.bday='1990-01-01'; A.ST.sessions=[];
  const T=A.today(), D={};
  for(let i=40;i>=1;i--)D[A.addDays(T,-i)]=i<=7?{sleep:{total:440},hrv:37,rhr:56}:{sleep:{total:440},hrv:45,rhr:56};
  A.ST.daily=D; A.ST.activities=[];
  for(let i=35;i>=8;i-=7)A.ST.activities.push({id:'r'+i,type:'bike',date:A.addDays(T,-i),dur:60,hr:130});
  for(let i=7;i>=1;i--)A.ST.activities.push({id:'q'+i,type:'bike',date:A.addDays(T,-i),dur:60,hr:130});
}
t('a week of seven rides and no gym sets, HRV low: the finding is the load (Load 7× the usual), not "the usual load, sets a week: 0"',()=>{
  const A=boot(2025,10,26); rideWeek(A);
  const F=A.recoveryPatterns('week',0), n=F[0];
  ok(n&&n.id==='heavy',F.map(x=>x.id+': '+x.t).join(' | '));
  const L=A.loadDays(A.addDays(A.today(),-7),A.addDays(A.today(),-1)), per=Object.keys(L).map(d=>L[d].total);
  ok(per.length===7&&per.every(v=>Math.abs(v-per[0])<1e-9),'precondition: seven equal ride days');
  const wk=Math.round(per[0]*7), us=Math.round(per[0]*4/4);
  ok(n.t.indexOf('Load '+wk+' a week against your usual '+us)===0,n.t);
  ok(!F.some(x=>/sets a week: 0/.test(x.t)),'the rides were invisible to the load');
});
t('26 Oct 2025: Patterns no longer says "the load is the usual (sets a week: 0) … it is the sleep, not the training"',()=>{
  const A=boot(2025,10,26);
  if(!A.importCommit([A.importInspect('workouts.csv',CSV)],{}))throw new Error('the real Hevy adapter refused the real file');
  A.ST.sessions=A.ST.sessions.filter(s=>s.date<='2025-10-26'); A.ST.activities=ACTS.filter(a=>a.date<='2025-10-26'); until(A,'2025-10-26');
  const F=A.recoveryPatterns('week',0);
  ok(F.length,'precondition: findings');
  ok(!F.some(x=>x.id==='sleepnotload'&&/\(Load 0 /.test(x.t)),F.map(x=>x.t).join(' | '));
  const L=A.loadDays('2025-10-20','2025-10-26');
  ok(Object.keys(L).length===7,'the eleven rides and the watch gym session carry Load on all seven days: '+Object.keys(L).length);
});

/* The old domain test's week, carried over: one session a week, then four. Each session is
   4 sets of bench (compound ×1.0) and 4 of back squat (lower body ×1.5) at RIR 2 (×1.00),
   3.0 a set (S07): 4×3 + 4×4.5 = 30 Load. Usual 4 weeks: 4 sessions → 30 a week; this week 120. */
t('the same numbers after a week with far more gym sets than usual: the finding is the load — Load 120 a week against your usual 30',()=>{
  const A=boot(2025,10,26), T=A.today(), id=n=>A.CAT.find(e=>e.name===n).id, D={};
  for(let i=40;i>=1;i--)D[A.addDays(T,-i)]=i<=7?{sleep:{total:440},hrv:37,rhr:60}:{sleep:{total:440},hrv:45,rhr:56};
  A.ST.daily=D; A.ST.activities=[]; A.ST.sessions=[];
  const lift=d=>A.ST.sessions.push({id:A.uid(),date:d,started:0,entries:[
    {exId:id('Bench Press'),sets:[1,2,3,4].map(()=>({w:80,reps:10,rir:2,done:true,warm:false}))},
    {exId:id('Back Squat'),sets:[1,2,3,4].map(()=>({w:104,reps:10,rir:2,done:true,warm:false}))}]});
  for(let i=35;i>=8;i-=7)lift(A.addDays(T,-i));
  for(let i=7;i>=1;i-=2)lift(A.addDays(T,-i));
  const n=A.recoveryPatterns('week',0)[0];
  ok(n&&n.id==='heavy',n&&n.id);
  ok(/^Load 120 a week against your usual 30, and HRV is 18% under your usual and your resting heart rate 4 bpm over it$/.test(n.t),n.t);
  ok(/deload/.test(n.p),n.p);
});

/* F13. A push user: today's 1,200 steps at 9 am and a stress of 70 so far. */
t('a push user at 9 am: today\'s 1,200 unfinished steps are not the week\'s worst day and do not pull its average down',()=>{
  const A=boot(2026,12,15); const T=A.today(), D={};
  for(let i=13;i>=1;i--)D[A.addDays(T,-i)]={sleep:{total:440},hrv:45,rhr:56,steps:8000,stress:30};
  D[T]={sleep:{total:430},hrv:46,rhr:55,steps:1200,stress:70,via:'garmin_starter'};
  A.ST.daily=D;
  const S=A.recoverySummary('week',0), g=k=>S.metrics.find(m=>m.k===k);
  is([S.to,g('steps').avg,g('steps').worst.v,g('steps').days],[T,8000,8000,6],'steps: the six whole days');
  is([g('stress').avg,g('stress').days],[30,6],'stress: the six whole days');
  is([g('sleep').days,g('hrv').days],[7,7],'the night of today still counts');
});

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
