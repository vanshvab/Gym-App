/* OVERHUMAN — a merge between two devices never invents, doubles or rolls back a record
   (integration audit A5, claude/qa/algo-audit-integration.md).

   Two devices, each with its own storage and the whole app's domain, talking to the real
   Worker over an in-memory D1 built from schema.sql — the setup of test/sync.test.js, with
   every domain file loaded so the app's own writers run (startPlan, setPlanned, the Hevy
   import, garminApply). Data: the exports in test/fixtures/made/.

   What each case expects is worked out by hand from the fixture, never read off the merge.

     node test/sync-integrity.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
process.removeAllListeners('warning');
const {DatabaseSync}=require('node:sqlite');
const ROOT=path.join(__dirname,'..');
const JS=path.join(ROOT,'public','js');
const REAL=path.join(__dirname,'fixtures','real'), MADE=path.join(__dirname,'fixtures','made');

/* The app's own scripts exactly as index.html loads them, in its order — every core, domain and
   data file, whatever is added there later (a new data file is picked up without touching this
   test). Screens (ui/) and app.js are left out: they draw. The one screen file whose writer is
   under test (garminApply) comes after them, as it does in the page. */
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const ALL=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]);
const BASE=ALL.filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const EXTRA=['ui/screen-garmin.js'];
const SRC=BASE.concat(EXTRA).map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];

function d1(){
  const db=new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(path.join(ROOT,'schema.sql'),'utf8'));
  const stmt=(sql,args=[])=>({bind:(...a)=>stmt(sql,a),
    first:async()=>db.prepare(sql).get(...args)||null,
    all:async()=>({results:db.prepare(sql).all(...args)}),
    run:async()=>{db.prepare(sql).run(...args);return{success:true}},
    _run:()=>db.prepare(sql).run(...args)});
  return{db,prepare:sql=>stmt(sql),batch:async l=>{db.exec('BEGIN');try{l.forEach(s=>s._run());db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}};
}
/* A device. `mem` given: the same storage opened again — the app restarted. */
function device(worker,env,token,mem0){
  const mem=Object.assign({},mem0||{}), on={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,
    Blob,Response,CompressionStream,DecompressionStream,Uint8Array,btoa,atob,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},URL,TextEncoder,TextDecoder,
    navigator:{languages:['en-US'],onLine:true},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){}}},
    window:{addEventListener(t,f){(on[t]=on[t]||[]).push(f)}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},renderBg(){},toast(){},tr:s=>s,$:()=>null,sheet(){},closeSheet(){},
    fetch:(u,o)=>worker.fetch(new Request('https://overhuman.app'+u,o),env)};
  vm.createContext(ctx);
  vm.runInContext(SRC+'\n;globalThis.__x={'+NAMES.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  const X=ctx.__x; X.mem=mem;
  /* boot as app.js does: load, clean up where the state arrives; then the page's load event */
  X.load(); try{X.normalizeFood()}catch(e){}
  if(!mem0){X.CL().token=token;X.CL().user={handle:'ivan',name:'Ivan'};
    X.CL().consent={sync:{granted:true,at:1,v:'1'},ai:{granted:true,at:1,v:'1'}};X.save()}
  X.loaded=()=>{(on.load||[]).forEach(f=>{try{f()}catch(e){}})};
  return X;
}
async function world(){
  const worker=(await import(path.join(ROOT,'worker','index.js'))).default;
  const DB=d1(), env={DB,ASSETS:{fetch:()=>new Response('')}};
  const token=crypto.randomBytes(32).toString('hex');
  DB.db.prepare('INSERT INTO users (id,email,handle,name,created_at) VALUES (?,?,?,?,?)').run('u1','i@x.no','ivan','Ivan',1);
  require('./adult-seed.js')(DB.db,'u1');
  DB.db.prepare('INSERT INTO consents (user_id,kind,granted,at,v) VALUES (?,?,1,1,?)').run('u1','sync','1');
  DB.db.prepare('INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)')
    .run(crypto.createHash('sha256').update(token).digest('hex'),'u1',1,Date.now()+1e10);
  return{dev:m=>device(worker,env,token,m)};
}
/* B is behind: it has not pulled since A changed something, and saves anything of its own.
   Its push meets a newer revision, the two copies are merged and the result goes out. */
async function conflict(A,B,changeOnA){
  changeOnA(A); A.save(); await A.syncNow(false);
  B.ST.settings.rest=(+B.ST.settings.rest||150)+5; B.save(); await B.syncNow(false);
  await A.syncNow(true);
}

let pass=0,fail=0; const T=[];
const t=(n,f)=>T.push([n,f]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* ---------- 26 Dec 2026: thousands of records deleted at once ---------- */
t('5000 records deleted in one go all stay deleted; only long-past marks are let go',async()=>{
  const W=await world(), A=W.dev(), n=5000, year=Date.now()-400*864e5;
  for(let i=0;i<4000;i++)A.goneAll()['food:old'+i]=year;
  for(let i=0;i<n;i++)A.dropRec('food','f'+i);
  const g=A.goneAll();
  is(Object.keys(g).filter(k=>/^food:f/.test(k)).length,n,'fresh marks kept: ');
  ok(Object.keys(g).length<n+4000,'the year-old ones were let go');
});

/* ---------- P0: a merge never doubles what is inside a record ---------- */
const slotsPerDay=m=>m.days.map(d=>d.slots.length);
t('a plan changed on one device keeps its movements once after a merge (no bench press planned twice)',async()=>{
  const W=await world(), A=W.dev();
  const m=A.programMeso('ul4'); A.activateMeso(m); A.save(); await A.syncNow(true);
  const B=W.dev(); await B.syncNow(true);
  const before=slotsPerDay(A.ST.mesos.find(x=>x.active));            // the plan as the library wrote it
  ok(before.length===4&&before.every(n=>n>0),'precondition: a 4-day plan');
  await conflict(A,B,X=>{const mm=X.ST.mesos.find(x=>x.active);X.setPlanned(mm,0,0,1,X.plannedSets(mm,0,0,1)+1)});
  for(const [n,X] of [['A',A],['B',B]])is(slotsPerDay(X.ST.mesos.find(x=>x.active)),before,n+' movements per day: ');
});
t('a logged workout corrected on one device keeps its sets once after a merge',async()=>{
  const W=await world(), A=W.dev();
  A.hevyImport(fs.readFileSync(path.join(MADE,'hevy-full.csv'),'utf8')); A.save(); await A.syncNow(true);
  const B=W.dev(); await B.syncNow(true);
  /* the workout of 13 Apr 2026, 18:46: 7 exercises, 26 rows (python over the CSV) */
  const pick=X=>X.ST.sessions.find(s=>s.started===A.ST.sessions.find(x=>x.date==='2026-04-13').started);
  const shape=X=>{const s=pick(X);return[s.entries.length,s.entries.reduce((n,e)=>n+e.sets.length,0)]};
  is(shape(A),[7,26],'precondition, as in the file: ');
  await conflict(A,B,X=>{const s=pick(X);const en=s.entries.find(e=>e.sets.some(x=>!x.warm&&x.reps>0));
    en.sets.find(x=>!x.warm&&x.reps>0).reps+=1});
  for(const [n,X] of [['A',A],['B',B]])is(shape(X),[7,26],n+' exercises, sets: ');
});
/* ---------- P1-1: an older copy never overwrites a newer change (rule 8) ---------- */
t('sets raised in the plan on one device are not undone by a device that was behind',async()=>{
  const W=await world(), A=W.dev();
  const m=A.programMeso('ul4'); A.activateMeso(m); A.save(); await A.syncNow(true);
  const B=W.dev(); await B.syncNow(true);
  const was=A.plannedSets(A.ST.mesos.find(x=>x.active),0,0,1);
  await conflict(A,B,X=>{const mm=X.ST.mesos.find(x=>x.active);X.setPlanned(mm,0,0,1,was+1)});
  for(const [n,X] of [['A',A],['B',B]])is(X.plannedSets(X.ST.mesos.find(x=>x.active),0,0,1),was+1,n+' planned sets: ');
});
t('a weigh-in corrected on one device is not put back by a device that was behind',async()=>{
  /* made-up weigh-ins, placed to end today; the newest is 77.2 kg */
  const BW=JSON.parse(fs.readFileSync(path.join(MADE,'bodyweight.json'),'utf8')).weighins;
  const W=await world(), A=W.dev();
  BW.forEach(w=>A.addBW(w.kg,A.addDays(A.today(),-w.daysAgo))); await A.syncNow(true);
  const B=W.dev(); await B.syncNow(true);
  is(B.ST.profile.bw.find(x=>x.date===B.today()).kg,77.2,'precondition: ');
  await conflict(A,B,X=>X.addBW(82.4,X.today()));          // typed again: 82.4
  for(const [n,X] of [['A',A],['B',B]])is(X.ST.profile.bw.find(x=>x.date===X.today()).kg,82.4,n+' today\'s weight: ');
  for(const [n,X] of [['A',A],['B',B]])is(X.ST.profile.bw.length,BW.length,n+' weigh-ins: ');
});
/* ---------- P0-3: one activity from a watch, one record ---------- */
t('a ride fetched from Garmin on two devices before they sync is counted once',async()=>{
  const G=JSON.parse(fs.readFileSync(path.join(MADE,'garmin.json'),'utf8'));
  const rides=G.acts.filter(a=>a.type==='bike').slice(-3);              // three real rides, as Garmin sent them
  const rec=rides.map(a=>({kind:'activity',source:'garmin_starter',data:a}));
  const W=await world(), A=W.dev(); A.ST.profile.name='Ivan'; A.save(); await A.syncNow(true);
  const B=W.dev(); await B.syncNow(true);
  A.garminApply(rec); B.garminApply(rec);
  await A.syncNow(false); await B.syncNow(false); await A.syncNow(true); await B.syncNow(true);
  const d=rides[2].date, minutes=rides.filter(r=>r.date===d).reduce((n,r)=>n+r.dur,0);   // from the fixture
  for(const [n,X] of [['A',A],['B',B]]){
    is(X.ST.activities.length,3,n+' activities: ');
    is(X.ST.activities.map(a=>a.id).sort(),A.ST.activities.map(a=>a.id).sort(),n+' the same records on both: ');
    is(X.fuelEndurMin(d),minutes,n+' endurance minutes on '+d+': ');
  }
});

/* ---------- P1-2: the first change after a start is stamped ---------- */
t('the first change after the app is opened again is not lost to the account\'s older copy',async()=>{
  const W=await world(), A=W.dev();
  A.ST.profile.name='Ivan'; A.ST.profile.height=181; A.ST.water={on:true,goal:2500,serve:250,log:{}}; A.save(); await A.syncNow(true);
  const B0=W.dev(); await B0.syncNow(true);
  const B=W.dev(B0.mem); B.loaded();                          // the same phone, the app opened again, offline
  B.ST.water.on=false; B.ST.profile.height=null; B.save();      // the first thing done: water off, height cleared
  A.ST.settings.rest=100; A.save(); await A.syncNow(false);     // the other device moved on meanwhile
  await B.syncNow(false); await A.syncNow(true);
  for(const [n,X] of [['A',A],['B',B]])is([X.ST.water.on,X.ST.profile.height],[false,null],n+' water on, height: ');
});

/* ---------- P1-3: a new phone keeps what it imported before signing in ---------- */
t('a Garmin archive imported on a new phone before signing in keeps its days',async()=>{
  const G=JSON.parse(fs.readFileSync(path.join(MADE,'garmin.json'),'utf8'));
  const W=await world(), A=W.dev(); A.hevyImport(fs.readFileSync(path.join(MADE,'hevy-nine.csv'),'utf8')); A.save(); await A.syncNow(true);
  const B=W.dev(); B.CL().rev=0; B.CL().hash=null;                 // a phone that has never synced
  const days=Object.keys(G.days).slice(0,60), acts=G.acts.slice(0,50);
  B.ST.activities=acts.map((a,i)=>Object.assign({id:'g'+i},a,{src:'Garmin',imp:'b1'}));
  days.forEach(d=>{B.ST.daily[d]=Object.assign({},G.days[d],{src:'Garmin',imp:'b1'})});
  B.ST.imports=[{id:'b1',v:2,kind:'garmin',name:'garmin.zip',at:1,sessions:[],ex:[],bw:[],ms:[],msf:[],food:[],
    acts:B.ST.activities.map(a=>a.id),daily:days.slice(),was:{bw:[],ms:[],food:[],daily:[]}}];
  B.save(); await B.syncNow(true);
  is([B.ST.activities.length,Object.keys(B.ST.daily).length,B.ST.imports.length>=1],[50,60,true],'activities, days, the import: ');
  is(B.ST.sessions.length,A.ST.sessions.length,'and the account\'s workouts arrived: ');
});

/* ---------- 26 Dec 2026: food an import had displaced, put back by its undo ---------- */
t('food put back by undoing an import stays, on this phone and on a new one, after the sync',async()=>{
  const W=await world(), A=W.dev(), day='2026-12-01', per=k=>({kcal:k,p:100,c:200,f:50});
  const ids=X=>X.ST.food.log.map(x=>x.id).sort();
  A.ST.food.log.push({id:'o1',date:day,name:'Oats',g:100,per:per(500),meal:'x',src:'Yazio',t:500},
                     {id:'o2',date:day,name:'Rice',g:100,per:per(700),meal:'x',src:'Yazio',t:800});
  A.save(); await A.syncNow(true);
  const b=A.newImportBatch('food','f.csv',{app:'MacroFactor'});
  A.importApply({app:'MacroFactor',n:{},acts:{bw:[],ms:[],foodDrop:[day],food:[{date:day,name:'Day',g:100,per:per(2500),t:null}]}},b);
  A.save(); await A.syncNow(false);
  is([A.ST.food.log.length,A.ST.food.log[0].name],[1,'Day'],'precondition: the file took the day: ');
  A.undoImport(b.id); await A.syncNow(false);
  is(ids(A),['o1','o2'],'this phone: ');
  const B=W.dev(); await B.syncNow(true);
  is(ids(B),['o1','o2'],'a new phone: ');
  await conflict(A,B,X=>{X.ST.settings.unit=X.ST.settings.unit});
  for(const [n,X] of [['A',A],['B',B]])is(ids(X),['o1','o2'],n+' after a merge: ');
  /* put back is not for ever: deleting one of them afterwards still travels */
  A.ST.food.log=A.ST.food.log.filter(x=>x.id!=='o1'); await new Promise(r=>setTimeout(r,5)); A.dropRec('food','o1'); A.save(); await A.syncNow(false);
  await B.syncNow(true); await conflict(A,B,()=>{});
  is([ids(A),ids(B)],[['o2'],['o2']],'deleted afterwards: ');
});

/* ---------- 26 Dec 2026: no deficit under 18, also when the state holds a cut as the goal and no phase ---------- */
t('at 17 a stored goal of a cut with no phase opens maintenance, not a deficit; an adult keeps the cut',async()=>{
  const W=await world(), y=new Date().getFullYear();
  const open=(born)=>{const A=W.dev(), P=A.ST.profile;
    P.sex='m';P.height=181;P.born=born;P.bday=born+'-01-01';P.goal='cut';
    for(let i=30;i>=0;i--)A.addBW(85,A.addDays(A.today(),-i));
    A.ST.food.phase=null; A.phaseAgeCheck(); const ph=A.curPhase(); return{A,kind:ph.kind}};
  const teen=open(y-17), adult=open(y-30);
  ok(teen.A.ageMinorNow(),'precondition: known to be under 18');
  is([teen.kind,teen.A.ST.profile.goal],['maintain','maintain'],'17: ');
  is([adult.kind,adult.A.ST.profile.goal],['cut','cut'],'30: ');
});

if(require.main===module)setImmediate(async()=>{
  for(const [n,f] of T){try{await f();pass++;console.log('PASS '+n)}
    catch(e){fail++;console.log('FAIL '+n+': '+(e.stack||e.message).split('\n').slice(0,3).join(' | '))}}
  console.log(pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
});
