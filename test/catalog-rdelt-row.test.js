/* OVERHUMAN — the single-arm dumbbell row counts toward rear delts
   (Ivan, 14 Dec: "Про забуту дельту - виправи")

   What the lifter saw: rear-delt volume came up half a set short for every
   set of a single-arm dumbbell row. Its catalogue row listed only the biceps
   as assisting; every other row (Barbell, Pendlay, Chest Supported, Seated
   Cable, Single Arm Machine, Single Arm Cable, Bent Over Dumbbell) lists the
   rear delts and the biceps.

   Real catalogue (domain/catalog.js) through the real volumeOf() (training.js).
   Expected values by hand: 3 work sets, back the target → back 3 direct;
   rear delts and biceps assist, half a set each (Pelland et al. 2024, the
   rule in training.js) → 3 × 0.5 = 1.5 each.

     node test/catalog-rdelt-row.test.js                                      */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['en-US']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},
    api:async()=>null,signedIn:()=>false,toast(){}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};

const A=boot();
const ex=A.exById('s_single_arm_dumbbell_row');
ok(ex,'ASSUMPTION BROKEN: s_single_arm_dumbbell_row is in the catalogue');
ok(A.exCountsVolume(ex),'ASSUMPTION BROKEN: the row counts as volume');

t('single-arm dumbbell row counts toward rear delts',()=>{
  const set=()=>({done:true,reps:10,kg:30});
  const s={date:'2026-12-14',entries:[{exId:'s_single_arm_dumbbell_row',sets:[set(),set(),set()]}]};
  const v=A.volumeOf([s]);
  is(v.dir.back,3,'back direct');
  is(v.ind.rdelt,1.5,'rear delt indirect');
  is(v.ind.biceps,1.5,'biceps indirect');
});

t('the single-arm dumbbell row is booked like the single-arm machine row',()=>{
  is(ex.pri,A.exById('s_single_arm_machine_row').pri,'target');
  is(ex.sec,A.exById('s_single_arm_machine_row').sec,'assisting');
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
