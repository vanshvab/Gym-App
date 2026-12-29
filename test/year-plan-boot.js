/* The domain of the app with a clock, for test/year-plan.test.js: a man of 181 cm born in 1990 who weighed 84 kg on each of
   the last 30 days. Not a test file. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/age-policy.js','domain/muscles.js','domain/catalog.js',
  'domain/exercise-names.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/deload.js','domain/session.js','domain/training.js','domain/food.js','domain/diet.js',
  'domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js','domain/activities.js','domain/thresholds.js','domain/train-load.js',
  'domain/workout-build.js','domain/swim-drills.js','domain/calendar.js','domain/prep.js','domain/cycle.js','domain/year-plan.js','domain/nutrients.js','data/strings/food.js','data/api.js','data/sync.js'];
const SRC=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
function boot(day){
  let NOW=new Date(day+'T12:00:00').getTime(); const mem={};
  class D extends Date{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return NOW}}
  const ctx={console,Math,Date:D,JSON,Object,Array,String,Number,Intl,navigator:{languages:['en-US']},setTimeout:()=>0,clearTimeout(){},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  vm.runInContext(SRC+'\n;globalThis.__api={'+NAMES.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST},set ST(v){ST=v},get PRIV(){return PRIV},set PRIV(v){PRIV=v}};',ctx);
  const A=ctx.__api; A.clock=d=>{NOW=new Date(d+'T12:00:00').getTime()};
  return A;
}
/* o.kg the weight, o.kind and o.preset the phase, o.start its first day (today), o.bf body fat, o.born, o.height */
function person(day,o){
  o=o||{};const A=boot(day), P=A.ST.profile, kg=o.kg||84;
  P.sex=o.sex||'m';P.height=o.height===undefined?181:o.height;P.born=o.born===undefined?1990:o.born;P.goal=o.kind||'cut';
  for(let i=0;i<30;i++)A.addBW(kg,A.addDays(day,-i));
  A.normalizeFood();
  if(o.bf)P.bf=[{date:day,pct:o.bf}];
  A.startPhase({kind:o.kind||'cut',preset:o.preset||'rec',weeks:o.weeks,start:o.start||day});
  A.ST.food.plan={tdee:o.tdee||2700,n:1,held:0,date:day,kcal:0,floor:null};
  A.save();return A;
}
module.exports={boot,person};
