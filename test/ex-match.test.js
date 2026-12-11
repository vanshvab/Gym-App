/* OVERHUMAN — which catalogue exercise an imported name means (data/ex-match.js)
   The failure being guarded against is the silent one: an imported row lands
   on the wrong exercise and nobody is asked. So:
     - an exact match is only ever the same exercise (alias, Hevy's table,
       the catalogue's name) — never the best of a search;
     - a close match comes with candidates and NO exercise, and the plan
       cannot be built while one is unsettled;
     - the person's choice is kept as their alias and matched exactly next
       time, across a reload;
     - a model's candidate ids are taken only if the catalogue holds them.

   Names are real: every exercise title in Ivan's real Hevy history
   (test/fixtures/real/hevy-ivan-anon.csv), and the shorthand gym notes use
   (DB, BB, RDL). The expected catalogue entries were checked by hand against
   the catalogue (movement and equipment), not copied from the output.

     node test/ex-match.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/import-formats.js','domain/imports.js','data/hevy.js',
 'domain/set-spec.js','domain/program-text.js','data/ex-match.js','data/new-exercise.js','domain/program-format.js','data/program-import.js'];
function boot(mem){
  mem=mem||{};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,Set,Map,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    LOC:()=>'uk-UA',tr:s=>s,esc:s=>String(s),toast(){},render(){},sheet(){},closeSheet(){},$:()=>null};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  vm.runInContext(src+';load();globalThis.A={matchExercise,matchHevy,exById,allEx,exmKey,rememberExAlias,programDraft,draftUnsettled,draftSettle,draftToPlan,piMakeMissing,get ST(){return ST},set ST(v){ST=v}};',ctx);
  ctx.A.mem=mem;
  return ctx.A;
}
const parseCSV=new Function(fs.readFileSync(path.join(ROOT,'domain','imports.js'),'utf8').match(/^function parseCSV[\s\S]*?\n\}/m)[0]+';return parseCSV')();

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const nm=r=>r.ex?r.ex.name+'|'+r.ex.eq:null;

const ROWS=parseCSV(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-anon.csv'),'utf8'));
const TITLES=[...new Set(ROWS.slice(1).filter(r=>r.length>5).map(r=>r[ROWS[0].indexOf('exercise_title')]))];

t('the real Hevy titles land where the history import puts them',()=>{
  /* The history import (hevy.js, matchHevy) is the verified adapter for
     these names. A program naming the same exercise must land on the same
     entry, or one plan and one history would count two different movements. */
  const A=boot();
  is(TITLES.length,36,'titles in the real history: ');
  TITLES.forEach(tl=>{
    const r=A.matchExercise(tl), h=A.matchHevy(tl);
    if(h){is(r.status,'exact',tl+': ');is(r.ex.name,h.ex.name,tl+': ')}
    else ok(r.status!=='exact'||r.how!=='hevy',tl+' claimed by Hevy\'s table with no entry there');
  });
});
t('real titles, checked by hand: the right movement on the right equipment',()=>{
  const A=boot();
  is(nm(A.matchExercise('Bench Press (Barbell)')),'Bench Press|barbell');
  is(nm(A.matchExercise('Bench Press (Dumbbell)')),'Dumbbell Bench Press|dumbbell');
  is(nm(A.matchExercise('Shrug (Smith Machine)')),'Smith Machine Shrug|smith');
  is(nm(A.matchExercise('Standing Calf Raise (Smith)')),'Smith Machine Calf Raise|smith');
  is(nm(A.matchExercise('Cable Fly Crossovers')),'Cable Fly|cable');
});
t('gym shorthand is read as the words it stands for',()=>{
  const A=boot();
  is(nm(A.matchExercise('DB Bench Press')),'Dumbbell Bench Press|dumbbell');
  is(nm(A.matchExercise('Dumbbell Bench Press')),'Dumbbell Bench Press|dumbbell');
  is(nm(A.matchExercise('Incline DB Press')),'Incline Dumbbell Press|dumbbell');
  is(nm(A.matchExercise('BB Row')),'Barbell Row|barbell');
  is(nm(A.matchExercise('RDL')),'Romanian Deadlift|barbell');
});
t('a close name is a question, never an answer',()=>{
  const A=boot();
  const r=A.matchExercise('Жим лежачи');
  is([r.status,r.ex],['similar',null]);
  ok(r.cands.length>=1&&r.cands.length<=3,'one to three candidates');
  is(r.cands[0].name,'Bench Press','the barbell bench press is the first candidate for "жим лежачи": ');
  is(A.matchExercise('Zercher squat on bosu ball').status!=='exact',true);
  is(A.matchExercise('').status,'none');
});
t('a model\'s candidates count only when the catalogue holds them, and are never exact',()=>{
  const A=boot(), real=A.matchExercise('Bench Press (Barbell)').ex.id;
  const r=A.matchExercise('Zercher squat on bosu ball',{aiIds:['made_up_id',real,42,null]});
  is([r.status,r.cands.map(e=>e.id)[0]],['similar',real]);
  ok(r.cands.every(e=>A.exById(e.id)),'every candidate exists');
});
t('the plan cannot be built while a close match is unsettled',()=>{
  const A=boot();
  const dr=A.programDraft({name:'P',days:[{name:'D1',items:[
    {name:'Bench Press (Barbell)',sets:3,repLow:8,repHigh:12},
    {name:'Жим лежачи',sets:3,repLow:8,repHigh:12}]}]});
  is(dr.days[0].items.map(i=>[i.how,!!i.exId]),[['exact',true],['similar',false]]);
  is(A.draftUnsettled(dr),[[0,1]]);
  const made=A.piMakeMissing(dr);
  is(made.length,0,'a similar row does not quietly become a new exercise: ');
  is(A.draftToPlan(dr).days[0].slots.length,1,'only the settled row goes into the plan: ');
  A.draftSettle(dr.days[0].items[1],dr.days[0].items[1].cands[1]);
  is(A.draftUnsettled(dr),[]);
  is(A.draftToPlan(dr).days[0].slots.map(s=>s.exId)[1],dr.days[0].items[1].cands[1],'the person\'s choice, not the first candidate: ');
});
t('the person\'s choice is remembered, survives a reload, and is matched exactly next time',()=>{
  const mem={};
  let A=boot(mem);
  const pick=A.matchExercise('Dumbbell Bench Press').ex.id;
  ok(A.rememberExAlias('Жим лежачи — мій',pick));
  A=boot(mem);                                                     // a reload: a new context on the same storage
  const r=A.matchExercise('  жим   ЛЕЖАЧИ - мій ');
  is([r.status,r.how,r.ex&&r.ex.id],['exact','alias',pick]);
  ok(typeof A.ST.exAliases[A.exmKey('Жим лежачи — мій')].at==='number','the decision carries when it was made');
});
t('an alias to an exercise that no longer exists is ignored, not followed',()=>{
  const A=boot();
  A.ST.exAliases={[A.exmKey('Old one')]:{id:'u_gone',at:1}};
  is(A.matchExercise('Old one').status!=='exact'||A.matchExercise('Old one').how!=='alias',true);
  is(A.rememberExAlias('Something','u_gone'),false,'no alias to a missing exercise: ');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
