/* OVERHUMAN — an import taken back stays taken back on every device (audit 2, G1, 15 Dec)
   Two devices, each its own storage, talking to the real Worker over an
   in-memory D1, as test/sync.test.js does. Device A imports a Hevy
   measurements export and a Garmin archive (test/fixtures/made), both
   devices sync, A takes the imports back, both sync again.

   What the person saw: "Undo this import" worked until the next sync, then
   all 41 weigh-ins, the 9 days of tape, 580 activities and 942 nights came
   back for good — weigh-ins, tape and the watch's days have no id a
   tombstone could name, and activities were removed with no tombstone.
   Counted by hand from the fixtures: 43 dates in the measurements file,
   41 of them with a weight, 9 with tape; 580 activities and 942 days in the
   Garmin fixture.
     node test/import-undo-sync.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
process.removeAllListeners('warning');
const {DatabaseSync}=require('node:sqlite');
const ROOT=path.join(__dirname,'..');
const FIX=path.join(ROOT,'test','fixtures','real'), MADE=path.join(ROOT,'test','fixtures','made');

function d1(){
  const db=new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(path.join(ROOT,'schema.sql'),'utf8'));
  const stmt=(sql,args=[])=>({
    bind:(...a)=>stmt(sql,a),
    first:async()=>db.prepare(sql).get(...args)||null,
    all:async()=>({results:db.prepare(sql).all(...args)}),
    run:async()=>{db.prepare(sql).run(...args);return{success:true}},
    _run:()=>db.prepare(sql).run(...args)
  });
  return{db,prepare:sql=>stmt(sql),
    batch:async list=>{db.exec('BEGIN');try{list.forEach(s=>s._run());db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}};
}
const FILES=['core/dates.js','core/store.js','core/private.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
 'domain/activities.js','domain/programs.js','domain/rebuild.js','domain/session-time.js','domain/coach.js','domain/swap.js','domain/weekly.js','domain/stats.js','domain/draft.js',
 'domain/import-formats.js','domain/imports.js','data/strings/ai.js','data/ai-limit.js','data/import.js','data/import-ai.js','data/hevy.js','data/strings/food.js',
 'domain/sport-map.js','domain/snow-runs.js','domain/act-merge.js','domain/garmin.js','data/garmin.js','data/api.js','data/sync.js'];
function device(worker,env,token){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,Promise,Intl,
    navigator:{languages:['en-GB']},
    Blob,Response,CompressionStream,DecompressionStream,Uint8Array,btoa,atob,setTimeout:()=>0,clearTimeout(){},setInterval(){},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},
    window:{addEventListener(){}},addEventListener(){},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},renderBg(){},toast(){},tr:s=>s,esc:s=>String(s),$:()=>null,sheet(){},closeSheet(){},LOC:()=>'en-GB',
    fetch:(u,o)=>worker.fetch(new Request('https://overhuman.app'+u,o),env)};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,'public','js',f),'utf8')).join('\n;\n');
  vm.runInContext(src+'\n;globalThis.__x={get ST(){return ST},syncNow,save,CL,measureImport,undoImport,importCommit,garminImportFile,importsLive};',ctx);
  const X=ctx.__x;
  X.CL().token=token;X.CL().user={handle:'ivan',name:'Ivan'};X.CL().consent={sync:{granted:true,at:1,v:'1'},ai:{granted:true,at:1,v:'1'}};X.save();
  return X;
}

let pass=0,fail=0;
const T=[];
const t=(name,fn)=>T.push([name,fn]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const MEASURES=fs.readFileSync(path.join(MADE,'hevy-measures.csv'),'utf8');
const G=JSON.parse(fs.readFileSync(path.join(MADE,'garmin.json'),'utf8'));
/* the parcel as the archive reader hands it over: records without the ids the store gives them */
const parcel=()=>({acts:G.acts.map(a=>{const c=Object.assign({},a);delete c.id;delete c.src;delete c.imp;return c}),
  days:JSON.parse(JSON.stringify(G.days)),from:G.from,to:G.to,n:{}});

(async()=>{
  const worker=(await import(path.join(ROOT,'worker','index.js'))).default;
  async function world(){
    const DB=d1(), env={DB,ASSETS:{fetch:()=>new Response('')}};
    const token=crypto.randomBytes(32).toString('hex');
    DB.db.prepare('INSERT INTO users (id,email,handle,name,created_at) VALUES (?,?,?,?,?)').run('u1','i@x.no','ivan','Ivan',1);
    require('./adult-seed.js')(DB.db,'u1');
    DB.db.prepare('INSERT INTO consents (user_id,kind,granted,at,v) VALUES (?,?,1,1,?)').run('u1','sync','1');
    DB.db.prepare('INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)')
      .run(crypto.createHash('sha256').update(token).digest('hex'),'u1',1,Date.now()+1e10);
    return{dev:()=>device(worker,env,token)};
  }

  t('weigh-ins and tape taken back on one device do not come back from the other after a sync',async()=>{
    const W=await world(), A=W.dev();
    A.measureImport(MEASURES);
    is([A.ST.profile.bw.length,A.ST.profile.ms.length],[41,9],'the file holds 41 weigh-ins and 9 days of tape');
    await A.syncNow(true);
    const B=W.dev(); await B.syncNow(true);
    is([B.ST.profile.bw.length,B.ST.profile.ms.length],[41,9],'B starts with the import');

    const id=A.ST.imports[0].id, r=A.undoImport(id);
    is([r.bw,r.ms],[41,9],'undo takes out what the file brought');
    await A.syncNow(true);
    is([A.ST.profile.bw.length,A.ST.profile.ms.length],[0,0],'A: after its own sync');
    await B.syncNow(true);
    is([B.ST.profile.bw.length,B.ST.profile.ms.length],[0,0],'B: the undone weigh-ins and tape came back');
    /* both changed something since: a merge, not a take-whole */
    B.ST.profile.name='Sam'; B.save(); A.ST.profile.height=181; A.save();
    await A.syncNow(false); await B.syncNow(false); await A.syncNow(false);
    is([A.ST.profile.bw.length,A.ST.profile.ms.length],[0,0],'A: a later merge with B put them back');
    is([B.ST.profile.bw.length,B.ST.profile.ms.length],[0,0],'B: a later merge put them back');
    /* the entry is kept, marked, so the same undo can be run again */
    const b=A.ST.imports.find(x=>x.id===id);
    ok(b&&b.undone,'the ledger entry is kept and marked undone');
    is(A.importsLive().length,0,'nothing of it is left, so the list does not offer it');
  });

  t('a Garmin archive taken back on one device does not come back from the other after a sync',async()=>{
    const W=await world(), A=W.dev();
    const res=A.importCommit([A.garminImportFile('export.zip',parcel())],{});
    is([A.ST.activities.length,Object.keys(A.ST.daily).length],[580,942],'the archive holds 580 activities and 942 days');
    await A.syncNow(true);
    const B=W.dev(); await B.syncNow(true);
    is([B.ST.activities.length,Object.keys(B.ST.daily).length],[580,942],'B starts with the archive');
    const r=A.undoImport(res.results[0].batch);
    is([r.acts,r.days],[580,942],'undo takes out what the archive brought');
    await A.syncNow(true); await B.syncNow(true);
    is([B.ST.activities.length,Object.keys(B.ST.daily).length],[0,0],'B: the undone archive came back');
    B.ST.profile.name='Sam'; B.save(); A.ST.profile.height=181; A.save();
    await A.syncNow(false); await B.syncNow(false); await A.syncNow(false);
    is([A.ST.activities.length,Object.keys(A.ST.daily).length],[0,0],'A: a later merge put the archive back');
    /* and the same archive can still be imported again */
    A.importCommit([A.garminImportFile('export.zip',parcel())],{});
    is(A.ST.activities.length,580,'importing the archive again after undo brings it back');
  });

  for(const [name,fn] of T){
    try{await fn();pass++;console.log('PASS '+name)}
    catch(e){fail++;console.log('FAIL '+name+': '+(e.stack||e.message).split('\n').slice(0,3).join(' | '))}
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
