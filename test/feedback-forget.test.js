/* OVERHUMAN — deleting a workout takes back what its answers did to the plan (audit TRK-5, P1)

   What the lifter saw: a finished workout's answers (pump, soreness, load)
   added a set to next week; the workout was deleted from history, and next
   week still had the set. The plan kept a change made by a workout that no
   longer exists.

   applyFeedback (domain/meso.js) now writes down what it changed (m.fx: the
   muscles' state before and after, every planned set count it moved, in the
   order the workouts were read), and feedbackForget(sid), called where a
   workout is deleted (ui/screen-profile.js), puts the plan back and reads the
   later workouts again, in the order they were first read, each seeing only
   the workouts logged when it was first read.

   Real data: the owner's Hevy export through the real importer; his 28 Oct–4 Nov
   week is week 1 of a five-week block, 11–15 Nov week 2 (as rp-week-sets).
   Expected values by hand (the neck add, from RP's table, as rp-week-sets).

     node test/feedback-forget.test.js                                      */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js',
 'domain/import-formats.js','domain/imports.js','data/strings/ai.js','data/ai-limit.js','data/import.js','data/import-ai.js','data/hevy.js','data/strings/food.js',
 'data/api.js','data/sync.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,isFinite,RegExp,Error,Map,Set,Promise,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['en-US']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},window:{addEventListener(){}},
    location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},setTimeout:()=>0,clearTimeout(){},
    fetch:()=>Promise.reject(new Error('no network in this test')),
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
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');

const W1=[['2025-10-28',0],['2025-10-30',1],['2025-11-01',2],['2025-11-03',3],['2025-11-04',4],['2025-10-31',5]];
const W2=[['2025-11-11',0],['2025-11-12',1],['2025-11-15',2],['2025-11-13',5]];
const NAMES=['Upper Heavy','Lower Heavy','Upper Light','Lower Light','Arms','Weak Points'];
function block(){
  const A=boot();A.hevyImport(CSV);
  A.ST.sessions=A.ST.sessions.filter(s=>s.date<='2025-11-15');
  const at=d=>{const s=A.ST.sessions.find(x=>x.date===d);ok(s,'ASSUMPTION BROKEN: no real session on '+d);return s};
  const days=W1.map(([d,i])=>({name:NAMES[i],slots:at(d).entries.filter(e=>A.exCountsVolume(A.exById(e.exId))).map(e=>({exId:e.exId,sets:A.workSets(e).length}))}));
  const m=A.newMeso({name:'b',days,weeks:5,startRIR:3,endRIR:0});
  A.ST.mesos.push(m);m.active=true;
  const put=(s,w,di)=>{s.mesoId=m.id;s.week=w;s.dayIdx=di};
  W1.forEach(([d,i])=>put(at(d),1,i));W2.forEach(([d,i])=>put(at(d),2,i));
  return{A,m,at};
}
/* Every muscle the session trains answered "healed well, good pump" (RP's 2s): +1 set for the week. */
const feed=(A,m,s)=>{s.fb={};s.entries.forEach(e=>{const x=A.exById(e.exId);x&&x.pri.forEach(k=>s.fb[k]={sore:1,pump:1})});return A.applyFeedback(m,s)};
const plan=m=>JSON.stringify(m.days.map(d=>d.slots.map(s=>s.ws)));
/* The delete, as ui/screen-profile.js does it: tombstone, out of the list, then the plan. */
const del=(A,id)=>{A.dropRec('sess',id);A.ST.sessions=A.ST.sessions.filter(s=>s.id!==id);return A.feedbackForget(id)};
const live=mus=>Object.keys(mus||{}).filter(k=>mus[k]).sort();

t('delete a workout whose feedback added sets: next week\'s planned sets are back to what they were',()=>{
  /* 11 Nov, Upper Heavy, every muscle "healed well, good pump". By hand (as rp-week-sets): neck and front of
     the neck have no slot on Upper Heavy; the plan trains them on Weak Points, so each gains one set there from
     week 3: 3 -> 4. Deleting the workout puts them back to 3, and every other planned number with them. */
  const{A,m,at}=block(), before=plan(m), w3=A.plannedDirect(m,3);
  is([w3.neck,w3.neckflex],[3,3],'ASSUMPTION BROKEN: week-3 neck sets before ');
  const s=at('2025-11-11'); feed(A,m,s);
  const w3b=A.plannedDirect(m,3);
  is([w3b.neck,w3b.neckflex],[4,4],'the workout added its sets: ');
  is(del(A,s.id),true,'rolled back: ');
  const w3c=A.plannedDirect(m,3);
  is([w3c.neck,w3c.neckflex],[3,3],'week-3 neck sets after the delete: ');
  is(plan(m),before,'every planned number: ');
  is(live(m.mus),[],'no muscle keeps a state the deleted workout set: ');
});

t('delete the first of three workouts: the plan is the one the other two make on their own, read in the same order',()=>{
  /* Independent: a second block where the 11 Nov workout was never there, the other two read in the same order. */
  const X=block(), Y=block(), order=['2025-11-11','2025-11-12','2025-11-13'];
  order.forEach(d=>feed(X.A,X.m,X.at(d)));
  const gone=X.at('2025-11-11').id;
  Y.A.ST.sessions=Y.A.ST.sessions.filter(s=>s.date!=='2025-11-11');
  order.slice(1).forEach(d=>feed(Y.A,Y.m,Y.at(d)));
  ok(plan(X.m)!==plan(Y.m),'ASSUMPTION BROKEN: the 11 Nov workout changed nothing the others did not');
  is(del(X.A,gone),true);
  is(plan(X.m),plan(Y.m),'planned sets: ');
  is(JSON.stringify(X.A.plannedDirect(X.m,3)),JSON.stringify(Y.A.plannedDirect(Y.m,3)),'week 3 by muscle: ');
  const pick=M=>live(M.mus).map(k=>[k,M.mus[k].strikes||0,M.mus[k].mrv||0,M.mus[k].wk||null]);
  is(pick(X.m),pick(Y.m),'muscle state: ');
});

t('the workout read after the deleted one is read again, after it, on the plan without it',()=>{
  const X=block(), Y=block();
  Y.A.ST.sessions=Y.A.ST.sessions.filter(s=>s.date!=='2025-11-11');
  feed(Y.A,Y.m,Y.at('2025-11-12'));
  feed(X.A,X.m,X.at('2025-11-11'));feed(X.A,X.m,X.at('2025-11-12'));
  const gone=X.at('2025-11-11').id;
  del(X.A,gone);
  const r=X.m.fx[X.at('2025-11-12').id]; ok(r&&r.n===3,'read again, third: '+JSON.stringify(r&&r.n));
  is(X.m.fx[gone],false,'the deleted one\'s record is written false: ');
  is(plan(X.m),plan(Y.m));
});

t('delete the first workout of the block: a muscle the next one trained for the first time is not given a set',()=>{
  /* As the app logs them: each week-1 workout enters the history when it is finished and is read then. On 28 Oct
     side delts were trained first; on 31 Oct (Weak Points) they were trained again, so 31 Oct added a set. Delete
     28 Oct: 31 Oct is now the first time side delts were trained, and a first time adds nothing (RP: no earlier
     session to have been sore from). Read again, 31 Oct must not count 1 Nov, logged after it, as an earlier one.
     Independent: a block where 28 Oct never happened. */
  const order=W1.map(x=>x[0]).sort();
  const run=(B,dates)=>{const all=B.A.ST.sessions, wk=new Set(W1.concat(W2).map(([d])=>B.at(d).id));
    B.A.ST.sessions=all.filter(s=>!wk.has(s.id));
    return dates.map(d=>{const s=all.find(x=>x.date===d);B.A.ST.sessions.push(s);return feed(B.A,B.m,s)})};
  const X=block(), Y=block(), gone=X.at('2025-10-28').id;
  const r=run(X,order), sd=r[2].find(x=>x.k==='sdelt');
  ok(sd&&sd.why==='add'&&sd.d===1,'ASSUMPTION BROKEN: 31 Oct side delts '+JSON.stringify(sd));
  run(Y,order.slice(1));
  del(X.A,gone);
  is(plan(X.m),plan(Y.m),'planned sets: ');
  is(X.A.plannedDirect(X.m,2).sdelt,Y.A.plannedDirect(Y.m,2).sdelt,'week-2 side delts: ');
});

t('a set count changed by hand since the workout stays as it was typed',()=>{
  const{A,m,at}=block(), s=at('2025-11-11');
  feed(A,m,s);
  /* the Weak Points day carries the neck add; the lifter sets its first neck movement's week 3 to 6 by hand */
  const wp=m.days[5], si=wp.slots.findIndex(sl=>A.exById(sl.exId).pri.indexOf('neck')>=0);
  ok(si>=0,'ASSUMPTION BROKEN: no neck slot on Weak Points');
  wp.slots[si].ws[2]=6;
  del(A,s.id);
  is(wp.slots[si].ws[2],6,'the typed number: ');
});

t('a workout read before the record existed: deleting it changes nothing, as before',()=>{
  const{A,m,at}=block(), s=at('2025-11-11');
  feed(A,m,s); delete m.fx[s.id];                 // as a workout logged before this release
  const p=plan(m);
  is(del(A,s.id),false);
  is(plan(m),p);
});

t('the record travels with its mesocycle: merged with the other device\'s copy, both workouts\' records are there',()=>{
  const{A,m,at}=block();
  const a=JSON.parse(JSON.stringify(A.ST)), b=JSON.parse(JSON.stringify(A.ST));
  const ma=a.mesos.find(x=>x.id===m.id), mb=b.mesos.find(x=>x.id===m.id);
  ma.fx={s1:{n:1,mus:{},cells:[[0,0,2,3,4,'x']]}}; mb.fx={s2:{n:2,mus:{},cells:[]},s1:false};
  const out=A.syncMerge(a,b).mesos.find(x=>x.id===m.id);
  is(Object.keys(out.fx).sort(),['s1','s2']);
  is(out.fx.s1.cells,[[0,0,2,3,4,'x']],'a list inside the record is taken whole: ');
});

t('both places a workout is deleted call feedbackForget after the tombstone',()=>{
  const src=fs.readFileSync(path.join(ROOT,'ui','screen-profile.js'),'utf8');
  const dels=src.split('\n').filter(l=>/ST\.sessions=ST\.sessions\.filter\(\w=>\w\.id!==id\)/.test(l));
  is(dels.length,2,'ASSUMPTION BROKEN: delete lines ');
  dels.forEach(l=>ok(/feedbackForget\(id\)/.test(l),l.trim()));
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
