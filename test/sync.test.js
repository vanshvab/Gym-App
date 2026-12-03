/* OVERHUMAN — one account, several devices
   Two devices, each its own browser storage, talking to the real Worker over
   an in-memory D1 (node:sqlite). What is checked is what the lifter sees: a
   second device starts where the first one is, a change on one reaches the
   other, a deletion travels, two devices that changed things at once lose
   nothing, and the session token and a workout in progress stay on the device.

     node test/sync.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
process.removeAllListeners('warning');
const {DatabaseSync}=require('node:sqlite');
const ROOT=path.join(__dirname,'..');

/* ---------- D1, enough of it ---------- */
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

/* ---------- a device ---------- */
function device(worker,env,token){
  const mem={};
  const listeners={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,Promise,
    Blob,Response,CompressionStream,DecompressionStream,Uint8Array,btoa,atob,setTimeout:()=>0,clearTimeout(){},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},
    window:{addEventListener(t,f){listeners[t]=f}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},toast(){},tr:s=>s,esc:s=>String(s),$:()=>null,sheet(){},closeSheet(){},LOC:()=>'en-GB',
    fetch:(u,o)=>worker.fetch(new Request('https://overhuman.app'+u,o),env)};
  vm.createContext(ctx);
  const src=['public/js/core/dates.js','public/js/core/store.js','public/js/core/private.js','public/js/data/api.js','public/js/data/sync.js']
    .map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  vm.runInContext(src+'\n;globalThis.__x={get ST(){return ST},set ST(v){ST=v},syncNow,save,CL,PRIV:()=>PRIV,psave:typeof psave!=="undefined"?psave:null};',ctx);
  const X=ctx.__x;
  if(token){X.CL().token=token;X.CL().user={handle:'ivan',name:'Ivan'};X.save()}
  return X;
}
const sess=(id,date)=>({id,date,name:'Day '+id,entries:[]});

let pass=0,fail=0;
const T=[];
const t=(name,fn)=>T.push([name,fn]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const ids=X=>X.ST.sessions.map(s=>s.id).sort();


/* ---------- what arrives must not delete what it does not mention ---------- */
t('a partial profile from another device does not wipe the weight history',()=>{
  /* syncApply used Object.assign, which is shallow: a state whose `profile`
     held only {name, goal} — an older device, a partial write, a hand-made
     backup — replaced the blank profile outright, and `bw`, `ms` and
     `events` went with it. Every weigh-in and every measurement vanished,
     and three tabs stopped drawing because they read arrays that were no
     longer there. Found by rendering the tabs of an empty account. */
  const src=fs.readFileSync(path.join(ROOT,'public','js','data','sync.js'),'utf8');
  const i=src.indexOf('const syncRec=');
  const j=src.indexOf('function syncApply');
  const fill=new Function(src.slice(i,j)+';return syncFill')();

  const blank={profile:{name:'',goal:'',bw:[],ms:[],events:[],lm:null},
               settings:{lang:'uk'},food:{log:[],goals:{}},mesos:[]};
  const got=fill(blank,{profile:{name:'Ivan',goal:'cut'}});
  is(got.profile.name,'Ivan','what arrived wins');
  is(got.profile.goal,'cut');
  is(got.profile.bw,[],'and what it never mentioned survives');
  is(got.profile.ms,[]);
  is(got.profile.events,[]);
  is(got.settings.lang,'uk','a whole branch it said nothing about is untouched');

  /* An array that DOES arrive is the whole answer: half of somebody's
     weigh-ins joined to half of this device's is a history neither had. */
  const two=fill({profile:{bw:[{date:'2026-01-01',kg:90}]}},
                 {profile:{bw:[{date:'2026-12-01',kg:84}]}});
  is(two.profile.bw.length,1,'arrays are replaced, never merged');
  is(two.profile.bw[0].kg,84);

  /* null and 0 and "" are answers too, and must not be read as absence. */
  const z=fill({profile:{lm:{pct:20},height:181,name:'Ivan'}},
               {profile:{lm:null,height:0,name:''}});
  is([z.profile.lm,z.profile.height,z.profile.name],[null,0,''],'a cleared value is a value');
});

(async()=>{
  const worker=(await import(path.join(ROOT,'worker','index.js'))).default;
  async function world(){
    const DB=d1(), env={DB,ASSETS:{fetch:()=>new Response('')}};
    const token=crypto.randomBytes(32).toString('hex');
    DB.db.prepare('INSERT INTO users (id,email,handle,name,created_at) VALUES (?,?,?,?,?)').run('u1','i@x.no','ivan','Ivan',1);
    DB.db.prepare('INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)')
      .run(crypto.createHash('sha256').update(token).digest('hex'),'u1',1,Date.now()+1e10);
    return{env,DB,token,dev:()=>device(worker,env,token)};
  }

  t('a second device starts where the first one is — data, profile, first run done',async()=>{
    const W=await world(), A=W.dev();
    A.ST.sessions=[sess('a1','2026-11-01'),sess('a2','2026-11-03')];
    A.ST.profile.name='Ivan'; A.ST.profile.born=2001; A.ST.profile.height=181;
    A.ST.onboard={done:true,auth:true,imp:true,you:true}; A.save();
    await A.syncNow(true);
    const B=W.dev(); B.ST.settings.lang='uk'; B.ST.onboard={done:false,auth:true}; B.save();
    await B.syncNow(true);
    is(ids(B),['a1','a2']); is(B.ST.profile.height,181); is(B.ST.profile.born,2001);
    ok(B.ST.onboard.done,'the first-run questions must not be asked again');
    is(B.ST.settings.lang,'uk','a fresh device keeps the language it was just set to');
  });

  /* The bug behind "my name is not remembered". A device that has typed a
     name and nothing else looks empty to syncEmpty, which counts records and
     not the profile — so the account's copy was taken whole and the name went
     with it. And even when the two are merged, an empty string on the account
     used to beat a real name here, because the guard in syncMerge only let
     null and undefined lose. */
  t('a name typed on a device is not wiped by an account that has none',async()=>{
    const W=await world(), A=W.dev();
    A.ST.sessions=[sess('a1','2026-11-01')]; A.save(); await A.syncNow(true);   // the account exists, no name
    const B=W.dev();                                                            // this phone, nothing on it
    B.ST.profile.name='\u0406\u0432\u0430\u043d'; B.save();
    await B.syncNow(true);
    is(B.ST.profile.name,'\u0406\u0432\u0430\u043d','a device holding only a name is not an empty device');
    await A.syncNow(true);
    is(A.ST.profile.name,'\u0406\u0432\u0430\u043d','and the name reaches the other device');
  });

  t('an empty field on the account never beats a filled one here',async()=>{
    const W=await world(), A=W.dev();
    A.ST.sessions=[sess('a1','2026-11-01')];
    A.ST.profile.goal='maintain';         // an answer, not the value blank() starts at
    A.save(); await A.syncNow(true);
    const B=W.dev();                      // never synced: the account wins every ANSWER
    B.ST.sessions=[sess('b1','2026-11-02')];
    B.ST.profile.name='\u0406\u0432\u0430\u043d'; B.ST.profile.goal='cut'; B.save();
    await B.syncNow(true);
    is(B.ST.profile.name,'\u0406\u0432\u0430\u043d','an empty name on the account overwrote a real one');
    is(B.ST.profile.goal,'maintain','a real answer on the account still wins a real answer here');
  });

  t('the phase and the targets survive the first pull',async()=>{
    const W=await world(), A=W.dev();
    A.ST.sessions=[sess('a1','2026-11-01')]; A.save(); await A.syncNow(true);   // the account: no phase, no targets
    const B=W.dev();                                                            // this phone: a phase chosen, nothing else
    B.ST.food.phase={kind:'cut',preset:'rec',pct:0.625,start:'2026-12-01',weeks:8,startW:84};
    B.ST.food.goals={kcal:2922,p:215,c:295,f:97};
    B.ST.profile.goal='cut';
    B.save();
    await B.syncNow(true);
    is((B.ST.food.phase||{}).kind,'cut','the phase was taken off the device');
    is(B.ST.food.goals.kcal,2922,'the targets were taken off the device');
    is(B.ST.profile.goal,'cut','the goal was taken off the device');
    await A.syncNow(true);
    is((A.ST.food.phase||{}).kind,'cut','and none of it reached the other device');
    is(A.ST.food.goals.kcal,2922);
  });

  t('a change on one device reaches the other, and so does a deletion',async()=>{
    const W=await world(), A=W.dev(), B=W.dev();
    A.ST.sessions=[sess('a1','2026-11-01'),sess('a2','2026-11-03')]; A.save(); await A.syncNow(true);
    await B.syncNow(true);
    B.ST.sessions.unshift(sess('b1','2026-11-05')); B.save(); await B.syncNow(false);
    await A.syncNow(true); is(ids(A),['a1','a2','b1']);
    A.ST.sessions=A.ST.sessions.filter(s=>s.id!=='a1'); A.save(); await A.syncNow(false);
    await B.syncNow(true); is(ids(B),['a2','b1'],'a workout deleted on one device must not come back');
  });

  t('two devices that changed things at once lose nothing',async()=>{
    const W=await world(), A=W.dev(), B=W.dev();
    A.ST.sessions=[sess('a1','2026-11-01')]; A.save(); await A.syncNow(true); await B.syncNow(true);
    A.ST.sessions.unshift(sess('ax','2026-11-06')); A.ST.profile.height=182; A.save();   // not sent yet
    B.ST.sessions.unshift(sess('by','2026-11-07')); B.save(); await B.syncNow(false);
    await A.syncNow(false);                       // 409, merge, send again
    is(ids(A),['a1','ax','by']); is(A.ST.profile.height,182);
    await B.syncNow(true); is(ids(B),['a1','ax','by']); is(B.ST.profile.height,182);
  });

  t('the session token, a workout in progress and the intimate store stay on the device',async()=>{
    const W=await world(), A=W.dev();
    A.ST.draft={started:1}; A.ST.sessions=[sess('a1','2026-11-01')]; A.save();
    await A.syncNow(true);
    const row=W.DB.db.prepare('SELECT enc FROM user_state').get();
    const data=W.DB.db.prepare('SELECT data FROM user_state_parts ORDER BY part').all().map(r=>r.data).join('');
    const json=row.enc==='gzip64'?require('zlib').gunzipSync(Buffer.from(data,'base64')).toString():data;
    ok(json.indexOf(W.token)<0,'the token must not be uploaded');
    ok(!('draft' in JSON.parse(json))&&!('cloud' in JSON.parse(json)),'draft and cloud must not be uploaded');
    ok(json.indexOf('overhuman.private')<0&&!('cycle' in JSON.parse(json)),'nothing from the intimate store');
    const B=W.dev(); await B.syncNow(true);
    ok(!B.ST.draft,'a workout in progress must not appear on another device');
  });

  t('years of food logs fit: stored in parts and read back whole',async()=>{
    const W=await world(), A=W.dev();
    const log=[]; for(let i=0;i<60000;i++)log.push({id:'f'+i,date:'2025-'+String(1+i%12).padStart(2,'0')+'-01',
      name:'Food '+crypto.randomBytes(6).toString('hex'),g:100+i%50,per:{kcal:i%900,p:i%40,c:i%70,f:i%30},meal:'Lunch'});
    A.ST.food.log=log; A.save(); await A.syncNow(true);
    const parts=W.DB.db.prepare('SELECT COUNT(*) n FROM user_state_parts').get().n;
    ok(parts>1,'expected several parts, got '+parts);
    const B=W.dev(); await B.syncNow(true);
    is(B.ST.food.log.length,60000); is(B.ST.food.log[59999].id,'f59999');
  });

  t('without a session there is no state to read or write',async()=>{
    const W=await world();
    const r=await worker.fetch(new Request('https://overhuman.app/api/state'),W.env);
    is(r.status,401);
  });

  for(const [name,fn] of T){
    try{await fn();pass++;console.log('PASS '+name)}
    catch(e){fail++;console.log('FAIL '+name+': '+(e.stack||e.message).split('\n').slice(0,3).join(' | '))}
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
