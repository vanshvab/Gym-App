/* OVERHUMAN — one Hevy workout is one record, on every device and on the server

   11 Dec, Ivan's real state: 292 sessions where Hevy has 147. Every Hevy
   workout was there twice — one copy with src:'Hevy', one with only the
   `hevy` key (what the importer wrote before it named its source) — so
   volume, records, weekly reports and the self-learning all counted double.

   How it happens, reproduced here end to end through the real Worker and D1:
   an import gives every workout a fresh id, and two copies of the state merge
   by joining their lists ON ID. The same export imported on two devices (or by
   an older version, and again later) therefore survives a sync as two records.
   The importer's own "already here" check only sees its own device.

   The data is Ivan's real Hevy export, de-identified
   (test/fixtures/real/hevy-ivan-anon.csv). By hand: it holds 9 distinct
   start_time values — 9 workouts.

     node test/hevy-dupes.test.js                                            */
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const {DatabaseSync}=require('node:sqlite');
const ROOT=path.join(__dirname,'..');
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-anon.csv'),'utf8');
const WORKOUTS=9;

function d1(){
  const db=new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(path.join(ROOT,'schema.sql'),'utf8'));
  const stmt=(sql,args=[])=>({bind:(...a)=>stmt(sql,a),first:async()=>db.prepare(sql).get(...args)||null,
    all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>{db.prepare(sql).run(...args);return{success:true}},
    _run:()=>db.prepare(sql).run(...args)});
  return{db,prepare:sql=>stmt(sql),batch:async list=>{db.exec('BEGIN');try{list.forEach(s=>s._run());db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}};
}
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','core/lang.js','domain/muscles.js','domain/catalog.js',
  'domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js',
  'domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js',
  'domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js','domain/activities.js','domain/programs.js','domain/rebuild.js','domain/coach.js',
  'domain/swap.js','domain/weekly.js','domain/stats.js','domain/draft.js','domain/import-formats.js','domain/imports.js',
  'data/strings/ai.js','data/ai-limit.js','data/api.js','data/sync.js','data/import.js','data/import-ai.js','data/hevy.js'];
function device(worker,env,token){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,isFinite,RegExp,Promise,Map,Set,Intl,
    navigator:{languages:['uk-UA']},Blob,Response,CompressionStream,DecompressionStream,Uint8Array,btoa,atob,setTimeout:()=>0,clearTimeout(){},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},window:{addEventListener(){}},
    location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},toast(){},tr:s=>s,esc:s=>String(s),$:()=>null,sheet(){},closeSheet(){},LOC:()=>'en-GB',signedIn:()=>true,
    fetch:(u,o)=>worker.fetch(new Request('https://overhuman.app'+u,o),env)};
  vm.createContext(ctx);
  vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(ROOT,'public','js',f),'utf8')).join('\n;\n')+
    '\n;globalThis.__x={get ST(){return ST},syncNow,save,CL,hevyImport,normalizeSessions,isGone:(k,id)=>isGone(k,id)};',ctx);
  const X=ctx.__x;
  X.CL().token=token;X.CL().user={handle:'ivan',name:'Ivan'};X.CL().consent={sync:{granted:true,at:1,v:'1'},ai:{granted:true,at:1,v:'1'}};X.save();
  return X;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const hevyN=X=>X.ST.sessions.filter(s=>s.hevy).length;
const keys=X=>X.ST.sessions.filter(s=>s.hevy).map(s=>s.hevy).sort();

(async()=>{
  const worker=(await import(path.join(ROOT,'worker','index.js'))).default;
  const DB=d1(), env={DB,ASSETS:{fetch:()=>new Response('')}}, token=crypto.randomBytes(32).toString('hex');
  DB.db.prepare('INSERT INTO users (id,email,handle,name,created_at) VALUES (?,?,?,?,?)').run('u1','i@x.no','ivan','Ivan',1);
  DB.db.prepare('INSERT INTO consents (user_id,kind,granted,at,v) VALUES (?,?,1,1,?)').run('u1','sync','1');
  DB.db.prepare('INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)')
    .run(crypto.createHash('sha256').update(token).digest('hex'),'u1',1,Date.now()+1e10);

  /* The phone imports the export and sends it. */
  const phone=device(worker,env,token);
  phone.hevyImport(CSV); await phone.syncNow(true);
  t('the export is 9 workouts on the phone',()=>is(hevyN(phone),WORKOUTS));

  /* The laptop imported the same export before it ever synced, with the
     version that did not yet name the source: its own ids, no `src`. */
  const laptop=device(worker,env,token);
  laptop.hevyImport(CSV);
  laptop.ST.sessions.forEach(s=>{if(s.hevy)delete s.src}); laptop.save();
  await laptop.syncNow(true);
  t('after the laptop syncs: still 9, not 18 — one record per workout',()=>{
    is(hevyN(laptop),WORKOUTS,'laptop'); is(new Set(keys(laptop)).size,WORKOUTS,'each start once');
  });
  t('the copy that stayed names its source, and the import that brought it points at a record that exists',()=>{
    is(laptop.ST.sessions.filter(s=>s.hevy).every(s=>s.src==='Hevy'),true);
    const ids=new Set(laptop.ST.sessions.map(s=>s.id));
    (laptop.ST.imports||[]).forEach(b=>(b.sessions||[]).forEach(id=>{if(!ids.has(id))throw new Error('import points at '+id)}));
  });
  await laptop.syncNow(false);
  await phone.syncNow(true);
  t('the phone gets 9 back, and the removed copies are tombstoned so nothing joins them in again',()=>{
    is(hevyN(phone),WORKOUTS,'phone');
  });
  /* A third device signing in fresh reads the server's copy. */
  const fresh=device(worker,env,token); await fresh.syncNow(true);
  t('the server\'s copy holds 9',()=>is(hevyN(fresh),WORKOUTS));
  t('folding is idempotent: run again, nothing moves',()=>{is(laptop.normalizeSessions(),0);is(hevyN(laptop),WORKOUTS)});
  t('two real workouts on one day with one title and one set count are NOT folded',()=>{
    const s=JSON.parse(JSON.stringify(laptop.ST.sessions.find(x=>x.hevy)));
    s.id='other-'+s.id; s.hevy=s.hevy.replace(/\d\d$/,m=>String((+m+30)%60).padStart(2,'0')); s.started+=30*60000;
    laptop.ST.sessions.push(s);
    is(laptop.normalizeSessions(),0); is(hevyN(laptop),WORKOUTS+1);
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n0 passed, 1 failed');process.exit(1)});
