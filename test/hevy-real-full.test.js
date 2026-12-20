/* OVERHUMAN — the owner's full real Hevy export through the real importers
   (test/fixtures/real/hevy-ivan-full-anon.csv, hevy-measures-anon.csv; made by
   scripts/hevy-anon.js, dates moved back 210 days).
   Expected numbers were counted straight from the raw exports with a separate
   script (python csv): 4164 rows = 4018 sets + 146 timed blocks, 145 workouts
   on 145 different days; set types normal 3031 / warmup 915 / dropset 57 /
   failure 15; 731 sets carry an RPE; measurements: 47 dates, 43 with a weight,
   8 with tape (4 carry both), and the 14 tape columns on the first tape day.
     node test/hevy-real-full.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
 'domain/activities.js','domain/programs.js','domain/rebuild.js','domain/session-time.js','domain/coach.js','domain/swap.js','domain/weekly.js','domain/stats.js','domain/draft.js',
 'domain/import-formats.js','domain/imports.js','data/strings/ai.js','data/ai-limit.js','data/import.js','data/import-ai.js','data/hevy.js','data/strings/food.js'];

/* Every boot gets its own recorders. The async tests here are started
   together and interleave, so one shared array makes a test's assertions
   depend on which other test happened to be mid-await — the result is a
   suite that passes or fails by timing. `io` belongs to the context it was
   made for. */
function boot(){
  const mem={};
  const io={sent:[],toasts:[],reply:null,signed:true};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    /* core/lang.js reads the device: Ukrainian, as these tests were written */
    Intl,navigator:{languages:['uk-UA']},
    /* the sheet is the UI's; here it is only a sink so the import can finish */
    sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},
    /* the cloud client: here it only records what the import would have sent */
    api:async(path,opts)=>{
      const rec={path,body:opts&&opts.body};
      io.sent.push(rec);
      const r=io.reply;
      if(r instanceof Error)throw r;
      return r},
    /* Signed in by default, which is what the assistant needs; a test that
       cares flips it. And every toast is kept, because "the person pressed a
       thing and nothing happened" is the failure being guarded against. */
    signedIn:()=>io.signed,
    toast:(msg,o)=>{io.toasts.push({msg,sub:o&&o.sub})}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  ctx.__api.io=io;
  /* The app cleans the state up once, where it arrives — app.js does it
     right after load(). Booting the same way here keeps these tests
     measuring the app rather than a state nobody ever normalised. */
  try{ctx.__api.normalizeFood()}catch(e){}
  return ctx.__api;
}

let pass=0,fail=0;
const LATER=[];
function t(name,fn){
  const yes=()=>{pass++;console.log('PASS '+name)}, no=e=>{fail++;console.log('FAIL '+name+': '+e.message)};
  try{const r=fn();if(r&&typeof r.then==='function')LATER.push(r.then(yes,no));else yes()}
  catch(e){no(e)}
}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}


const REAL=path.join(__dirname,'fixtures','real');
const WK=fs.readFileSync(path.join(REAL,'hevy-ivan-full-anon.csv'),'utf8');
const MS=fs.readFileSync(path.join(REAL,'hevy-measures-anon.csv'),'utf8');

t('the full real workout export imports every workout, set, warm-up and RPE',()=>{
  const A=boot();
  const res=A.hevyImport(WK);
  is(res.added,145,'workouts added: ');
  is(A.ST.sessions.length,145,'sessions in the state: ');
  const all=[];A.ST.sessions.forEach(s=>s.entries.forEach(e=>e.sets.forEach(x=>all.push(x))));
  const timed=all.filter(x=>x.sec), sets=all.filter(x=>!x.sec);
  is(timed.length,146,'timed blocks (Warm Up, cardio): ');
  is(sets.length,4018,'sets: ');
  is(sets.filter(x=>x.warm).length,915,'warm-up sets: ');
  /* Hevy's RPE is the app's reps in reserve, 10 - RPE: 8 -> 2, 10 -> 0. Counts per
     RPE value taken from the raw export: 10:144 9.5:43 9:118 8.5:49 8:202 7.5:30 7:127 6:18 */
  const byRir={};sets.forEach(x=>{if(x.rir!==''&&x.rir!=null)byRir[x.rir]=(byRir[x.rir]||0)+1});
  /* a half RPE is a half rep in reserve (audit T15, wave 2): 9.5 -> 0.5, 8.5 -> 1.5,
     7.5 -> 2.5, each value with its own count from the export above */
  const inOrder=o=>Object.fromEntries(Object.entries(o).sort((a,b)=>a[0]-b[0]));   /* the half values are not array-index keys: compare them in one order */
  is(inOrder(byRir),{0:144,0.5:43,1:118,1.5:49,2:202,2.5:30,3:127,4:18},'reps in reserve from RPE: ');
  /* What Ivan saw (audit 2, H3 and H6, 15 Dec): the 57 "dropset" rows arrived with no drop
     mark, and the 144 sets at RPE 10 were marked as failed reps. Hevy's own set types in the
     raw export: dropset 57, failure 15 — those, and only those. */
  is(sets.filter(x=>x.drop).length,57,'drop sets keep their type: ');
  is(sets.filter(x=>x.fail).length,15,'failure is Hevy\'s "failure" type, not RPE 10: ');
});

t('importing the full export a second time adds nothing',()=>{
  const A=boot();
  A.hevyImport(WK);
  const again=A.hevyImport(WK);
  is(again.added,0,'second import adds: ');
  is(again.skipped,145,'second import skips: ');
  is(A.ST.sessions.length,145,'sessions after: ');
});

t('the full real measurement export is read whole, every body column',()=>{
  const A=boot();
  const res=A.measureImport(MS);
  is(res.bad||0,0,'unreadable dates: ');
  is(A.ST.profile.bw.length,43,'weight days: ');
  is(A.ST.profile.ms.length,8,'tape days: ');
  /* first tape day of the raw file (19 Jan 2026, moved back 210 d = 23 Jun 2025):
     neck 40, shoulder 127, chest 117, biceps 37.5/37.5, forearms 33/33,
     abdomen 91, waist 87, hips 102, thighs 61/61, calves 38/39 */
  const m=A.ST.profile.ms.find(x=>x.date==='2025-06-23');
  ok(m,'the first tape day is missing');
  const want={neck:40,shoulder:127,chest:117,bicepL:37.5,bicepR:37.5,forearmL:33,forearmR:33,
    abdomen:91,waist:87,hips:102,thighL:61,thighR:61,calfL:38,calfR:39};
  Object.keys(want).forEach(k=>is(m[k],want[k],k+': '));
  /* a day that has both a weight and tape keeps both (1 Mar 2026 -> 3 Aug 2025: 87 kg, waist 86) */
  const both=A.ST.profile.ms.find(x=>x.date==='2025-08-03');
  ok(both&&both.waist===86&&both.chest===117.5,'tape of the 1 Mar day');
  ok(A.ST.profile.bw.some(b=>b.date==='2025-08-03'&&b.kg===87),'weight of the 1 Mar day');
  /* 25 Oct 2026 has a weight and only the abdomen: the other columns stay empty, not zero */
  const part=A.ST.profile.ms.find(x=>x.date==='2026-03-29');
  ok(part&&part.abdomen===87&&part.waist==null,'a partial tape day must not invent numbers');
});

Promise.all(LATER).then(()=>{
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
});
