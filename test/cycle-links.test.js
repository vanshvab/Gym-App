/* OVERHUMAN — the cycle as the rest of the app sees it

   domain/cycle.js answers three questions for the other domains, and each is
   checked here on real data put together: the real Period Calendar history
   (test/fixtures/real/period-calendar-deidentified.pc, through the real
   reader) with real weigh-ins (hevy-bodyweight-anon.json) and a real watch
   history (garmin-ivan-anon.json, resting pulse and HRV, 2023-10 … 2026-05,
   which overlaps the cycle history day for day).

     cycPhaseOn     which phase a day was in — worked by hand for one cycle,
                    and checked against the calendar's own fertile and
                    ovulation marks on every day of ten years;
     cycWaterSpans  the days a weigh-in carries water — every real weigh-in
                    sorted a second time here by plain date stepping;
     cycPattern     a difference between her luteal and follicular days,
                    cycle by cycle — the paired t worked again here; silence
                    on too few cycles, a found +3 when 3 is added to the
                    luteal days of the real pulse.

     node test/cycle-links.test.js                                           */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const REAL=path.join(__dirname,'fixtures','real');
const initSqlJs=require(path.join(ROOT,'vendor','sqljs-1.17.0','sql-wasm.js'));
function boot(){
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Error,Promise,Uint8Array,DataView,
    Blob,Response,TextDecoder,DecompressionStream,isFinite,Infinity,loadScript:()=>{throw new Error('no')}};
  vm.createContext(ctx);
  const src=['data/zip.js','domain/cycle.js','data/cycle-import.js'].map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':'+n).join(',')+'};',ctx);
  return ctx.__api;
}
const A=boot();
const tests=[];let pass=0,fail=0;
const t=(n,f)=>tests.push([n,f]);
function ok(c,l){if(!c)throw new Error(l||'assertion failed')}
function is(g,w,l){if(JSON.stringify(g)!==JSON.stringify(w))throw new Error((l||'')+' got '+JSON.stringify(g)+', want '+JSON.stringify(w))}
/* plain date stepping, not day numbers */
const D=s=>new Date(s+'T12:00:00Z'), S=d=>d.toISOString().slice(0,10);
function plus(s,n){const d=D(s);d.setUTCDate(d.getUTCDate()+n);return S(d)}

let R,M;
t('the history comes through the real reader',async()=>{
  is([R.periods.length,R.periods[R.periods.length-1].start],[58,'2026-04-25']);
});
t('phases of one real cycle, by hand: 17 Mar – 24 Apr 2026',()=>{
  /* first days 17 Mar and 25 Apr (39 days); no logged end (period −6) → her usual period, 6 days;
     the luteal phase is the 12 days before 25 Apr, 13–24 Apr (12.4 on average, Bull 2019), ovulation the day
     before it, 12 Apr; fertile 7–12 Apr; follicular 23 Mar – 6 Apr */
  const want={'2026-03-17':'period','2026-03-22':'period','2026-03-23':'follicular','2026-04-06':'follicular',
    '2026-04-07':'fertile','2026-04-12':'fertile','2026-04-13':'luteal','2026-04-24':'luteal'};
  Object.keys(want).forEach(d=>is(A.cycPhaseOn(M,null,d),want[d],d));
  /* a pause of 794 days has no phases */
  is(A.cycPhaseOn(M,null,'2018-01-01'),null,'inside the 794-day gap');
});
t('phases agree with the calendar on every day of ten years',()=>{
  const p=A.cycPredict(M,'2026-05-10');
  const cal=A.cycCalendar(M,p,'2016-01-01','2026-09-30',[]);
  let checked=0;
  for(let d='2016-01-01';d<='2026-09-30';d=plus(d,1)){
    const ph=A.cycPhaseOn(M,p,d), c=cal[d]||{};
    if(ph==='fertile'){ok(c.fertile,d+' fertile by phase, not in the calendar');checked++}
    if(c.ovulation&&ph!==null)ok(ph==='fertile',d+' ovulation in the calendar, phase '+ph);
    if(c.period==='predicted')ok(ph==='expected'||ph===null,d+' forecast period, phase '+ph);
  }
  ok(checked>300,'too few fertile days compared: '+checked);
});
t('every real weigh-in is sorted into water or not, the same as by hand',()=>{
  const bw=JSON.parse(fs.readFileSync(path.join(REAL,'hevy-bodyweight-anon.json'),'utf8')).weighins;
  /* the last weigh-in placed on 26 Apr 2026, the day after the last first day */
  const dates=bw.map(w=>plus('2026-04-26',-w.daysAgo));
  const spans=A.cycWaterSpans(M,A.cycPredict(M,'2026-04-26'));
  const starts=R.periods.map(p=>p.start);
  const byHand=d=>starts.some(s=>{for(let k=-5;k<=1;k++)if(plus(s,k)===d)return true;return false});
  const got=dates.filter(d=>A.cycWaterOn(spans,d)), want=dates.filter(byHand);
  is(got,want);
  /* by hand for two: 26 Apr is day 2 of the 25 Apr period → water; 18 Apr is 7 days before it → not */
  ok(A.cycWaterOn(spans,'2026-04-26')&&!A.cycWaterOn(spans,'2026-04-18'),'26 Apr water, 18 Apr not');
  ok(want.length>0&&want.length<dates.length,'the fixture should hold both kinds: '+want.length+'/'+dates.length);
});
t('while she is late, the water window runs to today',()=>{
  const p=A.cycPredict(M,'2026-06-20');                 // due 5 Jun, range 25 May – 19 Jun (test/cycle-import.test.js): late
  ok(p.late>0,'should be late');
  const sp=A.cycWaterSpans(M,p).filter(s=>s.forecast)[0];
  is([sp.from,sp.to],['2026-05-20','2026-06-21']);      // range start 25 May − 5; today + 1
});
/* paired t, worked here */
const T95=[0,12.706,4.303,3.182,2.776,2.571,2.447,2.365,2.306,2.262,2.228,2.201,2.179,2.160,2.145,2.131,2.120,2.110,2.101,2.093,2.086];
function paired(values){
  const by={};
  Object.keys(values).forEach(d=>{
    const ph=A.cycPhaseOn(M,null,d); if(ph!=='luteal'&&ph!=='follicular')return;
    const s=R.periods.map(p=>p.start).filter(x=>x<=d).pop();
    (by[s]=by[s]||{luteal:[],follicular:[]})[ph].push(values[d]);
  });
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
  const d=Object.values(by).filter(c=>c.luteal.length>=3&&c.follicular.length>=3).map(c=>mean(c.luteal)-mean(c.follicular));
  if(d.length<3)return{n:d.length};
  const m=mean(d), sd=Math.sqrt(d.reduce((a,x)=>a+(x-m)**2,0)/(d.length-1)), h=T95[Math.min(d.length-1,20)]*sd/Math.sqrt(d.length);
  return{n:d.length,m,lo:m-h,hi:m+h};
}
const G=JSON.parse(fs.readFileSync(path.join(REAL,'garmin-ivan-anon.json'),'utf8')).days;
const series=k=>{const o={};Object.keys(G).forEach(d=>{if(G[d][k]>0)o[d]=G[d][k]});return o};
t('a pattern in real pulse and HRV is the paired t worked by hand',()=>{
  ['rhr','hrv'].forEach(k=>{
    const v=series(k), got=A.cycPattern(M,v), want=paired(v);
    ok(want.n>=5,k+': the overlap should give several cycles, got '+want.n);
    is(got.cycles,want.n,k+' cycles');
    ok(Math.abs(got.diff-want.m)<1e-9&&Math.abs(got.lo-want.lo)<1e-9&&Math.abs(got.hi-want.hi)<1e-9,k+' numbers');
    is(got.found,want.lo>0||want.hi<0,k+' found');
  });
});
t('the interval holds for every number of cycles: real pulse cut at each first day',()=>{
  const v=series('rhr'), starts=R.periods.map(p=>p.start);
  const seen={};
  starts.forEach(cut=>{
    const sub={};Object.keys(v).forEach(d=>{if(d<cut)sub[d]=v[d]});
    const want=paired(sub), got=A.cycPattern(M,sub);
    is(got.cycles,want.n,'cut '+cut);
    if(want.n<3){is([got.found,got.why],[false,'few'],'cut '+cut+' with '+want.n+' cycles');seen.few=1;return}
    seen[want.n]=1;
    ok(Math.abs(got.lo-want.lo)<1e-9&&Math.abs(got.hi-want.hi)<1e-9,'cut '+cut+' interval');
  });
  ok(seen.few&&seen[3]&&seen[6]&&seen[10],'cuts should cover 0–2, 3, 6 and 10 cycles: '+Object.keys(seen));
});
t('3 bpm added to the luteal days of the real pulse is found, as about +3',()=>{
  const v=series('rhr'), base=A.cycPattern(M,v);
  Object.keys(v).forEach(d=>{if(A.cycPhaseOn(M,null,d)==='luteal')v[d]+=3});
  const r=A.cycPattern(M,v);
  ok(r.found,'not found: '+JSON.stringify(r));
  ok(Math.abs(r.diff-(base.diff+3))<1e-9,'diff '+r.diff+' vs '+(base.diff+3));
});
t('too little data is silence',()=>{
  const bw=JSON.parse(fs.readFileSync(path.join(REAL,'hevy-bodyweight-anon.json'),'utf8')).weighins, v={};
  bw.forEach(w=>v[plus('2026-04-26',-w.daysAgo)]=w.kg);
  const r=A.cycPattern(M,v);
  is([r.found,r.why],[false,'few'],'nine weigh-ins');
  /* and a found difference smaller than the asked minimum is not said */
  const p=series('rhr');Object.keys(p).forEach(d=>{if(A.cycPhaseOn(M,null,d)==='luteal')p[d]+=3});
  is(A.cycPattern(M,p,{min:10}).found,false,'below the minimum');
});

(async()=>{
  const SQL=await initSqlJs({locateFile:f=>path.join(ROOT,'vendor','sqljs-1.17.0',f)});
  R=await A.cyiRead(new Uint8Array(fs.readFileSync(path.join(REAL,'period-calendar-deidentified.pc'))),{sql:SQL});
  M=A.cycModel(R.periods);
  for(const [n,f] of tests){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
