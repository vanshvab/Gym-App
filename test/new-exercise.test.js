/* OVERHUMAN — an exercise the catalogue does not have (data/new-exercise.js)
   What is guarded:
     - a proposal can only name muscles the app counts and equipment and
       types the catalogue uses — a model cannot invent a muscle;
     - nothing is made without the person's confirmation;
     - an exercise that already exists (catalogue, or the person's own by
       either name) is offered, never made a second time;
     - what is made survives a reload, and the next import matches it exactly.

   The clean case is the real catalogue itself: every entry, written as a
   proposal, must pass untouched — it is what a perfect proposal looks like.
   Each broken case is a real entry with one field made wrong.

     node test/new-exercise.test.js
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
  vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+
    ';load();globalThis.A={CAT,EXN,MUS,checkNewExercise,proposeNewExercise,makeConfirmedExercise,newExerciseTwin,matchExercise,programDraft,draftUnsettled,draftConfirmNew,piMakeMissing,save,get ST(){return ST}};',ctx);
  return ctx.A;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const asProp=(A,e)=>({uk:A.EXN[e.id]?A.EXN[e.id][0]:'',en:e.name,pri:e.pri,sec:e.sec,eq:e.eq,t:e.t});

t('every real catalogue entry, written as a proposal, passes untouched',()=>{
  const A=boot(), list=A.CAT.filter(e=>e.t!=='other'&&e.pri.length);
  ok(list.length>500,'catalogue entries: '+list.length);
  const bad=list.map(e=>({e,c:A.checkNewExercise(asProp(A,e))})).filter(x=>!x.c.ok||x.c.dropped.length||
    JSON.stringify([x.c.value.pri,x.c.value.sec,x.c.value.eq,x.c.value.t])!==JSON.stringify([x.e.pri,x.e.sec.filter(k=>x.e.pri.indexOf(k)<0),x.e.eq,x.e.t]));
  is(bad.map(x=>x.e.id+':'+JSON.stringify(x.c.dropped||x.c.reason)).slice(0,5),[],'entries changed or flagged: ');
});
t('a muscle, equipment or type the app does not have is dropped and named',()=>{
  const A=boot(), base=asProp(A,A.CAT[0]);
  let c=A.checkNewExercise(Object.assign({},base,{pri:['lats','chest'],sec:['chest','triceps','spleen']}));
  is([c.value.pri,c.value.sec],[['chest'],['triceps']]); ok(c.dropped.indexOf('pri')>=0&&c.dropped.indexOf('sec')>=0);
  c=A.checkNewExercise(Object.assign({},base,{eq:'rope',t:'push',catalogId:'s_x'}));
  is([c.value.eq,c.value.t],['other','compound']); ok(['eq','t','catalogId'].every(k=>c.dropped.indexOf(k)>=0),JSON.stringify(c.dropped));
  is(A.checkNewExercise(Object.assign({},base,{pri:['chest','back','quads','hams']})).value.pri.length,2,'at most two main muscles: ');
  is(A.checkNewExercise({pri:['chest']}).reason,'name');
  is(A.checkNewExercise('Bench').reason,'shape'); is(A.checkNewExercise([1]).reason,'shape');
  ok(A.checkNewExercise(Object.assign({},base,{en:'x'.repeat(500)})).value.en.length===80);
});
t('a model that names only muscles the app does not count is not used; the rules fill in',()=>{
  const A=boot();
  const p=A.proposeNewExercise('Zercher Squat on Bosu Ball',{en:'Zercher Squat',pri:['quadriceps femoris'],eq:'barbell'});
  is([p.source,p.value.pri],['rules',['quads']]);
  const q=A.proposeNewExercise('Zercher Squat on Bosu Ball',{uk:'Присідання Зерхера',en:'Zercher Squat',pri:['quads'],sec:['glutes','abs'],eq:'barbell',t:'compound'});
  is([q.source,q.value.pri,q.value.sec,q.value.t],['ai',['quads'],['glutes','abs'],'compound']);
});
t('an exercise that already exists is offered, never made twice',()=>{
  const A=boot();
  ok(A.proposeNewExercise('Bench Press (Barbell)').twin,'the catalogue has it');
  const made=[];
  const ex=A.makeConfirmedExercise(Object.assign(A.proposeNewExercise('Zercher Squat on Bosu Ball',
    {uk:'Присідання Зерхера на босу',en:'Zercher Squat on Bosu Ball',pri:['quads'],eq:'barbell'}),{ok:true}),made);
  is(made.length,1);
  is(A.proposeNewExercise('присідання ЗЕРХЕРА на босу').twin.id,ex.id,'found by its Ukrainian name: ');
  const again=A.makeConfirmedExercise(Object.assign(A.proposeNewExercise('Zercher squat on bosu ball'),{ok:true}),made);
  is([again.id,made.length,A.ST.customEx.length],[ex.id,1,1],'no second copy: ');
});
t('nothing is made until the person confirms; then it is theirs and matched exactly next time',()=>{
  const mem={}; let A=boot(mem);
  const dr=A.programDraft({name:'P',days:[{name:'D1',items:[{name:'Zercher Squat on Bosu Ball',sets:3,repLow:6,repHigh:8}]}]});
  is([dr.days[0].items[0].how,!!dr.days[0].items[0].prop],['none',true]);
  is(A.draftUnsettled(dr),[[0,0]],'the row waits: ');
  is(A.piMakeMissing(dr).length,0,'not made unconfirmed: ');
  is(A.ST.customEx.length,0);
  A.draftConfirmNew(dr.days[0].items[0]);
  is(A.draftUnsettled(dr),[]);
  const made=A.piMakeMissing(dr);
  is(made.length,1); ok(dr.days[0].items[0].exId===made[0].id);
  A=boot(mem);                                                     // reload
  const r=A.matchExercise('Zercher Squat on Bosu Ball');
  is([r.status,r.ex&&r.ex.id],['exact',made[0].id],'after a reload: ');
  is(A.ST.customEx[0].pri,['quads']);
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
