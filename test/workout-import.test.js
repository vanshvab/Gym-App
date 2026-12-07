/* OVERHUMAN — logged workouts read off a page, into the history (data/workout-import.js)
   What is guarded, each against the real export it came from:
     - Ivan's nine real workouts (test/fixtures/real/hevy-ivan-anon.csv), read
       perfectly, land as nine sessions with every set the file has — counted
       straight off the CSV, not off what the code returns;
     - a warm-up block keeps the time the page shows (Hevy's "Warm Up",
       duration_seconds) and is never given sets, reps or a made-up time;
     - a warm-up set stays a warm-up set;
     - a set with no RIR or RPE on the page is stored with none, so it teaches
       MRV nothing; an RPE that is written becomes RIR = 10 − RPE;
     - a workout with no date is not given today's: one question for all;
     - the same page imported twice adds nothing the second time;
     - one undo takes the whole read back, and it all survives a reload.

     node test/workout-import.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const F=require('./import-fixtures.js');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/lang.js','core/store.js','core/drafts.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/training.js','domain/food.js','domain/import-formats.js','domain/imports.js','data/hevy.js',
 'domain/set-spec.js','domain/import-structure.js','data/ex-match.js','data/new-exercise.js','data/strings/imp.js','data/workout-import.js'];
function boot(mem){
  mem=mem||{};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,isFinite,RegExp,Set,Map,Intl,
    navigator:{languages:['en-US']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    LOC:()=>'en-US',tr:s=>s,esc:s=>String(s),toast(){},render(){},sheet(){},closeSheet(){},$:()=>null};
  vm.createContext(ctx);
  vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+
    ';load();globalThis.A={checkWorkoutsStructure,workoutsDraft,workoutsUnsettled,workoutsMarkDupes,workoutsWrite,undoImport,exById,exTrack,save,load,get ST(){return ST}};',ctx);
  return ctx.A;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message+(process.env.STACK?'\n'+e.stack:''))}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const clone=o=>JSON.parse(JSON.stringify(o));

/* ---------- the truth, straight off the CSV ---------- */
const parseCSV=new Function(fs.readFileSync(path.join(ROOT,'domain/imports.js'),'utf8').match(/^function parseCSV[\s\S]*?\n\}/m)[0]+';return parseCSV')();
const ROWS=parseCSV(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-anon.csv'),'utf8'));
const H=ROWS[0], C=k=>H.indexOf(k), DATA=ROWS.slice(1).filter(r=>r.length>5);
const CSV={
  workouts:new Set(DATA.map(r=>r[C('title')]+r[C('start_time')])).size,
  lifted:DATA.filter(r=>r[C('weight_kg')]!==''||r[C('reps')]!=='').length,
  warm:DATA.filter(r=>r[C('set_type')]==='warmup').length,
  timedSec:DATA.filter(r=>r[C('weight_kg')]===''&&r[C('reps')]===''&&r[C('duration_seconds')]!=='').map(r=>+r[C('duration_seconds')]).sort((a,b)=>a-b),
};

/* read the way the app reads a model's reply: through the checker */
function readAll(A,src){
  const c=A.checkWorkoutsStructure(JSON.stringify(src||F.WORKOUTS));
  ok(c.ok,'checker refused: '+c.reason);
  return A.workoutsDraft(c.value,c.flags);
}
/* settle what a person would: confirm every close match with its first candidate */
function settle(A,dr){
  A.workoutsUnsettled(dr).forEach(u=>{if(u[0]!=='ex')return;const e=dr.items[u[1]].exercises[u[2]];e.exId=e.cands[0];e.how='exact'});
}
const allSets=st=>st.sessions.reduce((n,s)=>n+s.entries.reduce((m,e)=>m+e.sets.length,0),0);

t('the CSV has what this test relies on',()=>{
  is([CSV.workouts,CSV.lifted,CSV.timedSec.length],[9,173,6]); ok(CSV.warm>0,'no warm-up sets');
});
t('a warm-up block keeps the time the page shows, and no sets',()=>{
  const A=boot(), c=A.checkWorkoutsStructure(JSON.stringify(F.WORKOUTS));
  const blocks=[].concat.apply([],c.value.items.map(w=>w.exercises)).filter(e=>/^warm up$/i.test(e.name));
  is(blocks.map(e=>e.track),CSV.timedSec.map(()=>'dur'));
  is(blocks.map(e=>Math.round(e.minutes*60)).sort((a,b)=>a-b),CSV.timedSec);
  ok(blocks.every(e=>!e.sets.length),'a warm-up got sets');
  ok(!Object.keys(c.flags).some(k=>c.flags[k].indexOf('no-sets')>=0&&/\.e\d+$/.test(k)&&blocks.length),'a time block flagged as having no sets');
});
t('the time comes from the row\'s own words when the model gives no number',()=>{
  const A=boot();
  const c=A.checkWorkoutsStructure({kind:'workouts',items:[{date:'2026-04-05',title:'x',exercises:[
    {raw:'Warm Up 12 min',name:'Warm Up',sets:[]},{raw:'Treadmill 20 хв 2,5 км',name:'Treadmill',sets:[]},{raw:'Warm Up',name:'Warm Up',sets:[]}]}]});
  is(c.value.items[0].exercises.map(e=>[e.track,e.minutes,e.km==null?null:e.km]),[['dur',12,null],['dist',20,2.5],['dur',null,null]]);
});
t('nine real workouts land as nine sessions with every set of the file',()=>{
  const A=boot(), dr=readAll(A);
  ok(dr.items.every(w=>w.date),'a real workout lost its date');
  settle(A,dr);
  is(A.workoutsUnsettled(dr),[],'still unsettled: ');
  const r=A.workoutsWrite(dr);
  is([r.added,r.skipped,A.ST.sessions.length],[CSV.workouts,0,CSV.workouts]);
  const lifted=A.ST.sessions.reduce((n,s)=>n+s.entries.filter(e=>!/^dur|dist$/.test(A.exTrack(A.exById(e.exId)))).reduce((m,e)=>m+e.sets.length,0),0);
  is(lifted,CSV.lifted,'lifted sets: ');
  is(A.ST.sessions.reduce((n,s)=>n+s.entries.reduce((m,e)=>m+e.sets.filter(x=>x.warm).length,0),0),CSV.warm,'warm-up sets: ');
  ok(A.ST.sessions.every(s=>s.src==='photo'&&s.imp===r.batch),'session not tagged with its import');
});
t('a warm-up is written as its real time, never a made-up one',()=>{
  const A=boot(), dr=readAll(A); settle(A,dr); A.workoutsWrite(dr);
  const secs=[]; A.ST.sessions.forEach(s=>s.entries.forEach(e=>{const tk=A.exTrack(A.exById(e.exId));if(tk==='dur'||tk==='dist')e.sets.forEach(x=>secs.push(x.sec))}));
  is(secs.sort((a,b)=>a-b),CSV.timedSec);
  const B=boot(), src=clone(F.WORKOUTS); src.items.forEach(w=>w.exercises.forEach(e=>{delete e.minutes}));
  const d2=readAll(B,src); settle(B,d2); B.workoutsWrite(d2);
  const none=[]; B.ST.sessions.forEach(s=>s.entries.forEach(e=>{const tk=B.exTrack(B.exById(e.exId));if(tk==='dur')e.sets.forEach(x=>none.push(x.sec))}));
  is(none,CSV.timedSec.map(()=>0),'no time on the page, no time stored: ');
});
t('no RIR or RPE on the page: stored with none; an RPE written becomes 10 − RPE',()=>{
  const A=boot(), src=clone(F.WORKOUTS);
  src.items[0].exercises.forEach(e=>e.sets.forEach(s=>{if(s.type==='normal')s.rpe=8}));
  const dr=readAll(A,src); settle(A,dr); A.workoutsWrite(dr);
  const first=A.ST.sessions.find(s=>s.date===src.items[0].date);
  const work=[].concat.apply([],first.entries.map(e=>e.sets)).filter(x=>!x.warm&&x.reps>0);
  ok(work.length&&work.every(x=>x.rir===2),'RPE 8 should be RIR 2: '+JSON.stringify(work.map(x=>x.rir)));
  const rest=A.ST.sessions.filter(s=>s!==first);
  ok(rest.every(s=>s.entries.every(e=>e.sets.every(x=>x.rir===''))),'a set with nothing written got a reserve');
});
t('workouts with no date: one question for all, nothing written until it is answered',()=>{
  const A=boot(), src=clone(F.WORKOUTS); src.items.forEach(w=>w.date=null);
  const dr=readAll(A,src); settle(A,dr);
  is(A.workoutsUnsettled(dr).filter(u=>u[0]==='date').length,CSV.workouts);
  is(A.workoutsWrite(dr),null,'wrote without a date: ');
  is(A.ST.sessions.length,0);
  dr.date='2026-04-05'; A.workoutsMarkDupes(dr);
  is(A.workoutsUnsettled(dr),[]);
  const r=A.workoutsWrite(dr);
  ok(r.added>0&&A.ST.sessions.every(s=>s.date==='2026-04-05'),'not on the asked day');
});
t('the same page imported twice adds nothing the second time',()=>{
  const A=boot(), d1=readAll(A); settle(A,d1); A.workoutsWrite(d1);
  const d2=readAll(A); settle(A,d2); A.workoutsMarkDupes(d2);
  ok(d2.items.every(w=>w.dupe&&!w.on),'a workout already in the history was not recognised');
  const r=A.workoutsWrite(d2);
  is([r.added,A.ST.sessions.length],[0,CSV.workouts]);
  d2.items.forEach(w=>w.on=true);                 /* the person ticks them back on */
  const r2=A.workoutsWrite(d2);
  is([r2.added,A.ST.sessions.length],[0,CSV.workouts],'the import key still stops a second copy: ');
});
t('one undo takes the whole read back, and it survives a reload',()=>{
  const mem={}, A=boot(mem), dr=readAll(A); settle(A,dr); const r=A.workoutsWrite(dr);
  const B=boot(mem);
  is([B.ST.sessions.length,allSets(B.ST)],[CSV.workouts,CSV.lifted+CSV.timedSec.length],'after reload: ');
  B.undoImport(r.batch); B.save();
  is(boot(mem).ST.sessions.length,0,'after undo and reload: ');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exitCode=fail?1:0;
