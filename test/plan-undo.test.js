/* OVERHUMAN — every change of a plan can be taken back (domain/plan-undo.js), and a movement goes to another day whole
   The state after "undo" is compared with a copy of the whole state made before the change, never with what the code says.

     node test/plan-undo.test.js                                                  */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/week-flow.js','domain/plan-edit.js','domain/plan-undo.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js'];
function boot(){
  const mem={},ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['uk-UA']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{if(ctx.full)throw new Error('QuotaExceededError');mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST},set ST(v){ST=v}};',ctx);
  ctx.__api.disk=on=>{ctx.full=on};return ctx.__api;
}
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+(e.stack||e).split('\n').slice(0,2).join(' '))}};
const sort=x=>Array.isArray(x)?x.map(sort):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sort(x[k])])):x;
const J=x=>JSON.stringify(sort(x));
const is=(a,b,l)=>{if(J(a)!==J(b))throw new Error((l||'')+' got '+J(a).slice(0,300)+' want '+J(b).slice(0,300))};
const EX=['Dumbbell Bench Press','Cable Fly','Lat Pulldown','Incline Dumbbell Press','Seated Cable Row','Lateral Raise','Barbell Curl','Leg Press'];
function plan(){
  const B=boot(), id=n=>B.CAT.find(e=>e.name===n).id;
  const m=B.newMeso({name:'T',weeks:5,days:[
    {name:'A',slots:[{exId:id(EX[0]),sets:3},{exId:id(EX[1]),sets:2},{exId:id(EX[2]),sets:3}]},
    {name:'B',slots:[{exId:id(EX[3]),sets:3},{exId:id(EX[4]),sets:3}]},{name:'C',slots:[{exId:id(EX[7]),sets:4}]}]});
  B.activateMeso(m);
  ['s0','s1','s2'].forEach((s,i)=>B.ST.sessions.push({id:s,date:B.addDays(B.today(),-3+i),mesoId:m.id,week:1,dayIdx:i,dayName:'x',entries:[]}));
  B.ST.sessions.push({id:'other',date:B.today(),mesoId:'else',week:1,dayIdx:1,entries:[]});
  B.save();return{B,m,id};
}
/* All the state a person has, without the clock of the notes. */
const all=B=>{const s=JSON.parse(JSON.stringify({m:B.ST.mesos,s:B.ST.sessions,d:B.ST.draft,n:B.ST.profile.exNote||{}}));Object.values(s.n).forEach(x=>{delete x.at});return J(s)};

t('a movement goes to another day with its sets of every week, reps, rest and note',()=>{
  const{B,m}=plan(), sl=m.days[0].slots[1]; Object.assign(sl,{ws:[2,3,3,4,5],dl:2,repLow:9,repHigh:14,rest:105,note:'seat 4',ss:'g1',pa:1});
  const n=m.days[0].slots.length+m.days[1].slots.length, at=B.planSlotToDay(m,0,1,1);
  is(at,2);is(m.days[0].slots.map(s=>B.exById(s.exId).name),[EX[0],EX[2]]);
  const{exId,ws,dl,repLow,repHigh,rest,note,ss,pa}=m.days[1].slots[2];
  is([B.exById(exId).name,ws,dl,repLow,repHigh,rest,note,ss===undefined,pa===undefined],[EX[1],[2,3,3,4,5],2,9,14,105,'seat 4',true,true]);
  is(m.days[0].slots.length+m.days[1].slots.length,n);
  is([B.planSlotToDay(m,0,0,0),B.planSlotToDay(m,0,9,1),B.planSlotToDay(m,0,0,9)],[-1,-1,-1],'nowhere to go');
});
t('a week opened again gives the held sets back to the movement they were taken from, wherever it stands now',()=>{
  for(const way of ['move','day','drop']){
    const{B,m,id}=plan(); m.skip={1:{days:[0],mus:[],prev:{'0.0':6,'0.2':7,'1.0':5},at:1}};m.closed={1:1};
    if(way==='move')B.planMoveSlot(m,0,0,2);else if(way==='day')B.planSlotToDay(m,0,0,1);else B.planDropSlot(m,0,1);
    const got={};Object.entries(m.skip[1].prev).forEach(([k,v])=>{const[d,s]=k.split('.');got[B.exById(m.days[d].slots[s].exId).name]=v});
    is(got,{[EX[0]]:6,[EX[2]]:7,[EX[3]]:5},way);
  }
});
t('a day moved, a movement sent to another day, a day deleted: undo gives back exactly what was',()=>{
  for(const[n,f]of[['day moved',(B,m)=>B.planMoveDay(m,2,0)],['movement to a day',(B,m)=>B.planSlotToDay(m,0,1,2)],['day deleted',(B,m)=>B.planDropDay(m,1)],['movement removed',(B,m)=>B.planDropSlot(m,0,0)],
    ['day copied',(B,m)=>B.planCopyDay(m,0,'A2')],['sets',(B,m)=>B.setPlannedFrom(m,0,0,2,7)],['renamed',(B,m)=>B.planRename(m,'Z')],['swapped',(B,m,id)=>B.planSwapSlot(m,0,0,id(EX[6]))]]){
    const{B,m,id}=plan(), was=all(B); B.planEditStep(m,()=>f(B,m,id)); const now=all(B);
    if(now===was)throw new Error(n+': nothing changed, so this checks nothing');
    is(B.planGoBack(m,true),'ok',n);if(all(B)!==was)throw new Error(n+': not the same');
    is(B.planGoBack(m,true),'none',n);is(B.planGoBack(m,false),'ok',n);if(all(B)!==now)throw new Error(n+': redo is not the same');
  }
});
t('the workout under way and the logged ones follow the day there and back',()=>{
  const{B,m}=plan(); B.ST.draft={id:'live',mesoId:m.id,week:2,dayIdx:1,entries:[]};
  B.planEditStep(m,()=>B.planDropDay(m,1));is([B.ST.draft.dayIdx,B.ST.sessions.map(s=>s.dayIdx)],[-1,[0,-1,1,1]]);
  is(B.planGoBack(m,true),'ok');is([B.ST.draft.dayIdx,B.ST.sessions.map(s=>s.dayIdx)],[1,[0,1,2,1]]);
});
t('a note of the person comes back with the plan',()=>{
  const{B,m}=plan(), sl=m.days[0].slots[0]; B.exNotePut(sl.exId,'seat 4',[]);sl.note='seat 4';B.save(); const was=all(B);
  B.planEditStep(m,()=>{B.exNotePlanTyped(sl.exId,B.exNoteBase(sl.exId),'seat 4','seat 5');B.planSetNote(m,0,0,'seat 5')});
  is([B.ST.profile.exNote[sl.exId].v,m.days[0].slots[0].note],['seat 5','seat 5']);
  is(B.planGoBack(m,true),'ok');is(B.ST.profile.exNote[sl.exId].v,'seat 4');is(all(B),was);
});
t('changed since by something else: nothing is undone, and the older steps are let go',()=>{
  for(const f of [(B,m)=>B.setPlannedFrom(m,1,0,1,6),(B,m)=>B.ST.sessions.push({id:'new',mesoId:m.id,week:2,dayIdx:0,entries:[]}),(B,m)=>{B.ST.draft={id:'l',mesoId:m.id,dayIdx:0,entries:[]}}]){
    const{B,m}=plan(); B.planEditStep(m,()=>B.planMoveDay(m,0,1)); f(B,m); const now=all(B);
    is(B.planGoBack(m,true),'moved');is(all(B),now,'untouched');is([B.planCanUndo(m.id),B.planCanRedo(m.id)],[false,false]);
  }
});
t('the same plan with its fields in another order (a merged state) is still the same plan',()=>{
  const{B,m}=plan(), was=all(B); B.planEditStep(m,()=>B.planMoveDay(m,0,1));
  const flip=x=>Array.isArray(x)?x.map(flip):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).reverse().map(k=>[k,flip(x[k])])):x;
  B.ST=flip(JSON.parse(JSON.stringify(B.ST))); const m2=B.ST.mesos.find(x=>x.id===m.id);
  is(B.planGoBack(m2,true),'ok');is(all(B),was);
});
t('what changed nothing is no step; a new change ends what could be redone',()=>{
  const{B,m}=plan(); B.planEditStep(m,()=>B.planMoveDay(m,1,1));is(B.planCanUndo(m.id),false);
  B.planEditStep(m,()=>B.planRename(m,'X'));B.planGoBack(m,true);is(B.planCanRedo(m.id),true);B.planEditStep(m,()=>B.planRename(m,'Y'));is(B.planCanRedo(m.id),false);
});
t('a save the browser refused is said, not hidden',()=>{
  const{B,m}=plan(); B.planEditStep(m,()=>B.planRename(m,'X')); B.disk(true); is(B.planGoBack(m,true),'fail'); B.disk(false);
});
/* 200 random runs of up to 12 changes, taken back one by one: every state on the way is met again, in reverse. */
t('any run of changes is walked back through the very same states, and forward again',()=>{
  let seed=7; const R=n=>{seed=(seed*1103515245+12345)%2147483648;return Math.floor(seed/65536)%n};
  let steps=0;
  for(let run=0;run<200;run++){
    const{B,m,id}=run%20?globalThis.__p:(globalThis.__p=plan()); B.PLAN_STEPS[m.id]={u:[],r:[]};
    const seen=[all(B)];
    for(let i=0;i<2+R(11);i++){
      const d=R(m.days.length), n=m.days[d].slots.length, s=n?R(n):0, d2=R(m.days.length);
      const f=[()=>B.planMoveDay(m,d,d2),()=>B.planSlotToDay(m,d,s,d2),()=>B.planDropSlot(m,d,s),()=>B.planAddSlot(m,d,id(EX[R(EX.length)])),()=>n&&B.setPlannedFrom(m,d,s,1+R(6),1+R(8)),
        ()=>B.planCopyDay(m,d,'c'+i),()=>B.planDropDay(m,d),()=>B.planAddDay(m,'n'+i),()=>n&&B.planMoveSlot(m,d,s,R(n)),()=>B.planSetReps(m,d,s,1+R(20),1+R(20)),()=>B.planSetRest(m,d,s,R(600)),()=>B.planRenameDay(m,d,'r'+R(99))][R(12)];
      const u=B.planSteps(m.id).u.length; B.planEditStep(m,f); if(B.planSteps(m.id).u.length>u){seen.push(all(B));steps++}
    }
    for(let i=seen.length-2;i>=0;i--){is(B.planGoBack(m,true),'ok');if(all(B)!==seen[i])throw new Error('run '+run+' step '+i)}
    for(let i=1;i<seen.length;i++){is(B.planGoBack(m,false),'ok');if(all(B)!==seen[i])throw new Error('forward '+run+' step '+i)}
  }
  if(steps<500)throw new Error('only '+steps+' changes were made');
});
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
