/* OVERHUMAN — the cycle where the rest of the app shows it (rule E)

   The four places a logged cycle reaches outside its own screen, each on real
   data put together: the real Period Calendar history (through the real
   reader into the real private store) and the real weigh-ins
   (hevy-bodyweight-anon.json), with the clock frozen.
     the weight chart   a red mark on a first day, a grey one on a weigh-in
                        taken on a water day — sorted again here by hand;
     the Today strip    one card: the cycle day and what comes next;
     the tape check-in  a sentence under a check-in taken on a water day;
     the weekly report  a sentence when the week held water days.
   And the boundary: nothing for someone who has not said she has a cycle,
   and no date in anything handed out.

     node test/cycle-app-links.test.js                                       */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const REAL=path.join(__dirname,'fixtures','real');
const initSqlJs=require(path.join(ROOT,'vendor','sqljs-1.17.0','sql-wasm.js'));
const FILES=['core/dates.js','core/store.js','core/lang.js','data/strings/cycle.js','core/private.js','data/zip.js','domain/cycle.js','data/cycle-import.js','ui/screen-cycle.js'];
function boot(nowIso,lang){
  const mem={}, RealDate=Date, fixed=new RealDate(nowIso+'T12:00:00').getTime();
  class FDate extends RealDate{constructor(...a){a.length?super(...a):super(fixed)} static now(){return fixed}}
  const ctx={console,Math,Date:FDate,JSON,Object,Array,String,Number,Error,Promise,Uint8Array,DataView,Intl,
    Blob,Response,TextDecoder,DecompressionStream,isFinite,isNaN,Infinity,
    navigator:{languages:[lang==='en'?'en-GB':'uk-UA']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    loadScript:()=>{throw new Error('no')}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  /* The real store: the cycle is kept in ST.cycle and written through save() (core/private.js). */
  vm.runInContext(src+'\n;ST.settings.lang='+JSON.stringify(lang||'')+';globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get PRIV(){return PRIV},get ST(){return ST}};',ctx);
  return ctx.__api;
}
const tests=[];let pass=0,fail=0;
const t=(n,f)=>tests.push([n,f]);
function ok(c,l){if(!c)throw new Error(l||'assertion failed')}
function is(g,w,l){if(JSON.stringify(g)!==JSON.stringify(w))throw new Error((l||'')+' got '+JSON.stringify(g)+', want '+JSON.stringify(w))}
const D=s=>new Date(s+'T12:00:00Z'), S=d=>d.toISOString().slice(0,10);
function plus(s,n){const d=D(s);d.setUTCDate(d.getUTCDate()+n);return S(d)}
let SQL, BYTES;
async function her(nowIso,lang,opts){
  const A=boot(nowIso,lang||'en');
  const r=await A.cyiRead(BYTES,{sql:SQL});
  if(!(opts&&opts.noCycle)){A.setCycle(true);
    r.periods.forEach(p=>{A.addPeriod(p.start);if(p.end){A.PRIV.ends[p.start]=p.end}});}
  return{A,r};
}
const BW=JSON.parse(fs.readFileSync(path.join(REAL,'hevy-bodyweight-anon.json'),'utf8')).weighins;

t('weight chart: a first-day mark in the cycle\'s own colour (it was red, the colour that judges: audit C19), a grey one on each water-day weigh-in',async()=>{
  const {A,r}=await her('2026-04-26');
  /* the real weigh-ins, the last on 26 Apr; and one more placed on the first day itself, 25 Apr */
  const pts=BW.map(w=>({date:plus('2026-04-26',-w.daysAgo),v:w.kg})).reverse().concat([]);
  pts.splice(pts.length-1,0,{date:'2026-04-25',v:83});
  const starts=r.periods.map(p=>p.start);
  const want=[];
  pts.forEach((p,i)=>{
    if(starts.indexOf(p.date)>=0)want.push({i:i,c:'var(--cy-bar)'});
    else if(starts.some(s=>{for(let k=-5;k<=1;k++)if(plus(s,k)===p.date)return true;return false}))want.push({i:i,c:'var(--fg-3)'});
  });
  is(A.cycleMarks(pts),want);
  ok(want.some(m=>m.c==='var(--cy-bar)')&&want.some(m=>m.c==='var(--fg-3)'),'both kinds of mark should be on this data: '+JSON.stringify(want));
});
t('Cycle tile on Today: day 2 is the period; later the next period as a range of days, in both languages',async()=>{
  let {A}=await her('2026-04-26');
  let c=A.cycleTile(); is([c.id,c.value,c.sub],['cycle','Day 2','Period']);
  ({A}=await her('2026-05-10'));
  /* forecast 5 Jun, range 24 May – 17 Jun (41 ±12, 80 % prediction interval: sample SD 8.404 of the 12 kept cycles × t(0.90, 11) 1.363 × √(13/12) = 11.92 → ±12 (audit F9)); from 10 May: 14 and 38 days; line 16/41 (no ring: Ivan, 14 Dec, no circles in the cycle; audit C8) */
  c=A.cycleTile(); is([c.value,c.sub],['Day 16','Next period in 14–38 days']);
  ok(Math.abs(c.viz.line-16/41)<1e-12&&c.viz.ring===undefined,'line '+c.viz.line);
  ({A}=await her('2026-05-10','uk'));
  is(A.cycleTile().sub,'Наступні місячні через 14–38 днів');
  ({A}=await her('2026-05-28'));
  is(A.cycleTile().sub,'Next period within 20 days');          // range already open (24 May), ends 17 Jun
  ({A}=await her('2026-06-20'));
  is(A.cycleTile().sub,'15 days past the forecast');           // due 5 Jun, range to 17 Jun
  /* the figure is the cycle screen's own: the forecast's day */
  is(A.cycleTile().value,'Day '+A.cycPredict(A.cycleModelNow(),'2026-06-20').day);
});
t('tape check-in: a note only on a water day',async()=>{
  const {A}=await her('2026-05-10');
  ok(A.cycleTapeNote('2026-04-21').length>0,'21 Apr is 4 days before 25 Apr');
  is(A.cycleTapeNote('2026-04-19'),'','19 Apr is 6 days before');
  is(A.cycleTapeNote('2026-04-27'),'','27 Apr is day 3');
  is([A.cycleIsWaterDay('2026-04-21'),A.cycleIsWaterDay('2026-04-19'),A.cycleIsWaterDay()],[true,false,false],'the yes/no for the check-in');
});
t('weekly report: the week of 20–26 Apr held 7 water days; 4–10 May none',async()=>{
  const {A}=await her('2026-05-10');
  is(A.cycleWeekNote('2026-04-20','2026-04-26'),'7 days of this week were just before or at the start of a period: water can lift the scale, so the weight is read with care.');
  is(A.cycleWeekNote('2026-05-04','2026-05-10'),'');
  const w=A.cycWeekContext(A.cycleModelNow(),A.cycPredict(A.cycleModelNow(),'2026-05-10'),'2026-04-20','2026-04-26');
  is([w.luteal,w.period,w.water],[5,2,7]);                      // 20–24 Apr luteal, 25–26 Apr period
});
t('nothing for someone who has not said she has a cycle, and no date handed out',async()=>{
  const {A}=await her('2026-05-10','en',{noCycle:true});
  is([A.cycleMarks([{date:'2026-04-25',v:1}]),A.cycleTile(),A.cycleTapeNote('2026-04-25'),A.cycleWeekNote('2026-04-20','2026-04-26')],[[],null,'','']);
  const B=(await her('2026-05-10')).A;
  ok(!/\d{4}-\d{2}-\d{2}/.test(JSON.stringify(B.cycleTile())+B.cycleWeekNote('2026-04-20','2026-04-26')+B.cycleTapeNote('2026-04-21')),'a date in what is handed out');
});

(async()=>{
  SQL=await initSqlJs({locateFile:f=>path.join(ROOT,'vendor','sqljs-1.17.0',f)});
  BYTES=new Uint8Array(fs.readFileSync(path.join(REAL,'period-calendar-deidentified.pc')));
  for(const [n,f] of tests){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
