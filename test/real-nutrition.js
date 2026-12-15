/* OVERHUMAN — the owner's real history booted into the nutrition engine, for the
   nutrition regression tests (claude/qa/algo-audit-nutrition.md).

   Everything comes from test/fixtures/real/ and goes through the app's own
   importers: the full Hevy export (145 workouts) through hevyImport, the Garmin
   history as the state holds it after an import, and the weigh-ins of the Hevy
   measurement export. The fixtures keep their de-identified dates (all moved back
   by the same 210 days), so the clock is frozen on a fixture date instead of
   moving the data. The person is a man, 181 cm (as test/day-floor.test.js);
   no year of birth, so the resting formula takes the population age of 30.

   lifter(day, o)  → the domain API at 15:30 on `day`, Europe/Oslo
     o.goal         profile.goal and the phase ('cut' by default, recommended rate)
     o.phaseStart   the phase's first day (default 35 days before `day`)
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js'), REAL=path.join(__dirname,'fixtures','real');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js',
  'domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js',
  'domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js',
  'domain/bodyfat.js','domain/photofat.js','domain/nutrients.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js','domain/activities.js','domain/thresholds.js',
  'domain/train-load.js','domain/programs.js','domain/rebuild.js','domain/session-time.js','domain/coach.js','domain/swap.js',
  'domain/weekly.js','domain/explain.js','domain/stats.js','domain/draft.js','domain/day.js','domain/supplements.js','domain/water.js',
  'domain/import-formats.js','domain/imports.js','data/strings/ai.js','data/ai-limit.js','data/import.js','data/import-ai.js','data/hevy.js',
  'data/strings/coach.js','data/strings/mus.js','data/strings/food.js','data/strings/supp.js','data/strings/water.js'];

function boot(nowIso,lang){
  const NOW=new Date(nowIso).getTime();
  class FDate extends Date{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return NOW}}
  const mem={};
  const ctx={console,Math,Date:FDate,JSON,Object,Array,String,Number,Intl,RegExp,isFinite,isNaN,parseFloat,parseInt,
    navigator:{languages:[lang||'en-US']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    /* the importer's UI hooks: sinks, as in test/hevy-real-full.test.js */
    sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},api:async()=>null,signedIn:()=>false,toast(){}};
  vm.createContext(ctx);
  const src=FILES.filter(f=>fs.existsSync(path.join(ROOT,f))).map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  try{ctx.__api.normalizeFood()}catch(e){}
  return ctx.__api;
}
const MON={Jan:1,Feb:2,Mar:3,Apr:4,May:5,Jun:6,Jul:7,Aug:8,Sep:9,Oct:10,Nov:11,Dec:12};
/* [date, kg] of every weigh-in in the Hevy measurement export */
function weighins(){
  return fs.readFileSync(path.join(REAL,'hevy-measures-anon.csv'),'utf8').trim().split('\n').slice(1).map(l=>{
    const m=/^"(\d+) (\w+) (\d+),[^"]*",([\d.]*)/.exec(l); if(!m||!m[4])return null;
    return[m[3]+'-'+String(MON[m[2]]).padStart(2,'0')+'-'+String(m[1]).padStart(2,'0'),+m[4]];
  }).filter(Boolean);
}
const GARMIN=()=>JSON.parse(fs.readFileSync(path.join(REAL,'garmin-ivan-anon.json'),'utf8'));
const HEVY=()=>fs.readFileSync(path.join(REAL,'hevy-ivan-full-anon.csv'),'utf8');

function lifter(day,o){
  o=o||{};
  const A=boot(day+'T15:30:00',o.lang);
  const P=A.ST.profile;P.sex='m';P.height=181;
  P.bw=[];weighins().forEach(([d,kg])=>{if(d<=day)A.addBW(kg,d)});
  A.ST.activities=GARMIN().acts.filter(a=>a.date<=day);
  A.hevyImport(HEVY());
  A.ST.sessions=A.ST.sessions.filter(s=>s.date<=day);
  const goal=o.goal||'cut';
  P.goal=goal;A.curPhase();
  A.startPhase({kind:goal,preset:'rec',start:o.phaseStart||A.addDays(day,-35)});
  return A;
}
module.exports={lifter,boot,weighins,GARMIN};
