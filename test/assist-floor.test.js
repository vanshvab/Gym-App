/* OVERHUMAN — an assisted set never has a load of zero or less (ASST_FLOOR, S165; brains audit 21 Dec 2026)

   On an assisted pull-up the weight logged is the help the machine gives, so the load on the body is
   the bodyweight part less the help (domain/load.js). Help at or above the lifter's own weight is a
   logging mistake — the machine would lift them off the floor — and the engine divides by load, so the
   load is held at 0.1 × the bodyweight part instead of reaching zero or going negative.

   The newest weigh-in of a made-up person, 77.2 kg (test/fixtures/made/bodyweight.json),
   and the catalogue's assisted pull-up, bodyweight share 1 (catalog.js BWF). By hand:
     50 kg of help   77.2 − 50   = 27.2 kg
     77.2 kg of help 77.2 − 77.2 = 0     → held at 0.1 × 77.2 = 7.72 kg
     90 kg of help   77.2 − 90   = −12.8 → held at 7.72 kg

     node test/assist-floor.test.js                                                                   */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/coach.js','domain/swap.js','domain/recovery.js',
  'domain/week-flow.js','domain/deload.js','domain/learn.js','domain/learn-obs.js','domain/muscle-rest.js','domain/day-ready.js','domain/fit.js','domain/snow-runs.js','domain/act-merge.js','domain/garmin.js',
  'domain/import-formats.js','domain/imports.js','data/import.js','data/import-ai.js','data/hevy.js'];

function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['uk-UA']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},
    api:async()=>null,signedIn:()=>false,toast(){}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return{api:ctx.__api,mem};
}

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
const near=(a,b,label)=>{if(!(Math.abs(a-b)<1e-9))throw new Error((label||'')+' got '+a+', want '+b)};
const W=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','made','bodyweight.json'),'utf8')).weighins;
const {api:B}=boot();
const day=B.today(), kg=W.find(x=>x.daysAgo===0).kg;
B.ST.profile.bw=[{date:day,kg}];
const ex=B.exById('s_assisted_pull_up');

t('precondition: the weigh-in and the catalogue\'s assisted pull-up',()=>{
  near(kg,77.2,'weigh-in');near(ex.bwf,1,'bodyweight share');if(!ex.asst)throw new Error('not an assisted movement');
});
t('50 kg of help on an assisted pull-up at 77.2 kg is a load of 27.2 kg',()=>{
  near(B.loadOf({w:50,reps:8},ex.id,day),27.2);
});
t('help equal to bodyweight is held at a tenth of it, 7.72 kg, not a load of zero',()=>{
  near(B.loadOf({w:77.2,reps:8},ex.id,day),7.72);
});
t('more help than bodyweight, 90 kg, is held at 7.72 kg, never a negative load',()=>{
  near(B.loadOf({w:90,reps:8},ex.id,day),7.72);
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
