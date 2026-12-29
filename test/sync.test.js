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

/* ---------- D1, enough of it ----------
   node:sqlite answers in the same tick, and real D1 does not: every
   statement is a round trip, so two requests that arrive together
   interleave between their statements. A mock that cannot interleave hides
   exactly the bugs worth finding here, so `hook` lets a test put that
   latency back where it matters. */
function d1(){
  const db=new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(path.join(ROOT,'schema.sql'),'utf8'));
  let hook=null;
  const wait=async(kind,sql)=>{if(hook)await hook(kind,sql)};
  const stmt=(sql,args=[])=>({
    bind:(...a)=>stmt(sql,a),
    first:async()=>{await wait('first',sql);return db.prepare(sql).get(...args)||null},
    all:async()=>{await wait('all',sql);return{results:db.prepare(sql).all(...args)}},
    run:async()=>{await wait('run',sql);db.prepare(sql).run(...args);return{success:true}},
    _run:()=>db.prepare(sql).run(...args)
  });
  return{db,prepare:sql=>stmt(sql),
    hook:f=>{hook=f},
    batch:async list=>{await wait('batch','');db.exec('BEGIN');
      try{list.forEach(s=>s._run());db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}};
}

/* ---------- a device ---------- */
function device(worker,env,token,o){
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
  /* domain/water.js as well: its entries are written and removed by its own functions, never by hand here */
  const src=['public/js/core/dates.js','public/js/core/store.js','public/js/core/private.js','public/js/data/api.js','public/js/data/sync.js','public/js/domain/water.js','public/js/data/consent.js']
    .map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  vm.runInContext(src+'\n;globalThis.__x={get ST(){return ST},set ST(v){ST=v},syncNow,save,CL,dropRec,isGone,PRIV:()=>PRIV,psave:typeof psave!=="undefined"?psave:null,'+
    'waterAdd,waterDrop,undoWater,waterOf,setWaterOn,addPeriod,removePeriod,setPrivDay,privDay,setCycle,hasCycle,ploadPrivate,privAskDue,consentSet,consentLoad,setPregnant};',ctx);
  const X=ctx.__x; X.mem=mem;
  if(token){X.CL().token=token;X.CL().user={handle:'ivan',name:'Ivan'};const v=(o&&o.v)||'2';X.CL().consent={sync:{granted:true,at:1,v},ai:{granted:true,at:1,v},cycle:o&&o.cycle===false?null:{granted:true,at:1,v:'1'}};X.save()}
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

/* Every place that removes a record has to write the deletion down, or the
   other device hands it straight back. Found by looking for the shape a
   removal has — an array of records reassigned to a filter of itself — and
   checking that dropRec() is called nearby. A new delete button that forgets
   it fails here rather than months later on somebody's second phone. */
t('nothing is removed from a synced list without writing the deletion down',()=>{
  const dir=path.join(ROOT,'public','js');
  const files=[];
  (function walk(d){for(const f of fs.readdirSync(d)){
    const p=path.join(d,f);
    if(fs.statSync(p).isDirectory())walk(p);else if(f.endsWith('.js'))files.push(p);
  }})(dir);
  /* The lists whose records are joined by id when two devices merge. */
  const LISTS=/(ST\.sessions|ST\.customEx|ST\.mesos|ST\.food\.log|ST\.food\.custom|s\.custom|f\.log)\s*=\s*[^;]*\.filter\(/;
  const bad=[];
  for(const p of files){
    const src=fs.readFileSync(p,'utf8'), lines=src.split('\n');
    lines.forEach(function(line,i){
      if(!LISTS.test(line))return;
      /* An upsert puts the record back in the same statement; that is not a
         removal. And the tombstone may be written a line or two before. */
      if(/\[\s*\w+\s*\]\.concat|concat\(/.test(line))return;
      const near=lines.slice(Math.max(0,i-3),i+2).join('\n');
      if(!/dropRec\(/.test(near))bad.push(path.relative(ROOT,p)+':'+(i+1)+'  '+line.trim().slice(0,70));
    });
  }
  ok(!bad.length,'a record is removed with no tombstone, so it returns on the next merge:\n   '+bad.join('\n   '));
});

(async()=>{
  const worker=(await import(path.join(ROOT,'worker','index.js'))).default;
  async function world(wo){
    const DB=d1(), env={DB,ASSETS:{fetch:()=>new Response('')}};
    const token=crypto.randomBytes(32).toString('hex');
    DB.db.prepare('INSERT INTO users (id,email,handle,name,created_at) VALUES (?,?,?,?,?)').run('u1','i@x.no','ivan','Ivan',1);
    require('./adult-seed.js')(DB.db,'u1');
    /* An account that said yes to keeping a copy (worker/consent.js; the gate itself: test/worker-consent.test.js). */
    DB.db.prepare('INSERT INTO consents (user_id,kind,granted,at,v) VALUES (?,?,1,1,?)').run('u1','sync','1');
    /* and to keeping the cycle in it, its own consent (GDPR Art. 9; the gate: test/worker-consent.test.js) */
    if(!(wo&&wo.cycle===false))DB.db.prepare('INSERT INTO consents (user_id,kind,granted,at,v) VALUES (?,?,1,1,?)').run('u1','cycle','2');   // wording 2: it names a pregnancy (28 Dec)
    DB.db.prepare('INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)')
      .run(crypto.createHash('sha256').update(token).digest('hex'),'u1',1,Date.now()+1e10);
    return{env,DB,token,dev:o=>device(worker,env,token,o)};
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
    /* Deleted the way the app deletes: the record goes and a tombstone is
       written in the same breath (dropRec, the rule at the top of
       core/store.js). That is what makes it a deletion rather than a loss —
       a record that simply stops being in a pushed state is now put back
       (syncKeepHistory), because that is how a December check-in
       disappeared. test/history-survives.test.js holds the other side. */
    A.ST.sessions=A.ST.sessions.filter(s=>s.id!=='a1'); A.dropRec('sess','a1'); A.save();
    await A.syncNow(false);
    await B.syncNow(true); is(ids(B),['a2','b1'],'a workout deleted on one device must not come back');
  });

  /* Meditation (domain/sport-modes.js, Ivan 21 Dec) keeps its sessions in ST.mind, a record of something that
     happened: removed by a tombstone and nothing else (mindRm: filter, dropRec('mind'), save). By hand: A logs
     m1 and m2; B pulls both; A deletes m1; B, not yet told, logs m3 and pushes; both end with m2 and m3. */
  t('a meditation session deleted on one device stays gone on the other, and the other\'s new one stays',async()=>{
    const W=await world(), A=W.dev(), B=W.dev(), mids=X=>(X.ST.mind||[]).map(m=>m.id).sort();
    A.ST.mind=[{id:'m1',date:'2026-12-20',dur:10,src:'timer'},{id:'m2',date:'2026-12-21',dur:15,src:'manual'}]; A.save(); await A.syncNow(true);
    await B.syncNow(true); is(mids(B),['m1','m2'],'B after the first pull');
    A.ST.mind=A.ST.mind.filter(m=>m.id!=='m1'); A.dropRec('mind','m1'); A.save(); await A.syncNow(false);
    B.ST.mind.push({id:'m3',date:'2026-12-21',dur:5,src:'timer'}); B.save(); await B.syncNow(false);
    is(mids(B),['m2','m3'],'B after merging: the session deleted on A came back');
    await A.syncNow(true); is(mids(A),['m2','m3'],'A after the next pull');
    /* the other way round: deleted on B and not yet pushed, while A pushes a state that still has it */
    B.ST.mind=B.ST.mind.filter(m=>m.id!=='m2'); B.dropRec('mind','m2'); B.save();
    A.ST.mind[0].note='calm'; A.save(); await A.syncNow(false);
    await B.syncNow(true); is(mids(B),['m3'],'B after pulling A\'s state that still had m2');
    B.ST.mind[0].note='later'; B.save(); await B.syncNow(false); await A.syncNow(true); is(mids(A),['m3'],'A still holding m2 when B\'s state arrives: the deletion is honoured');
  });

  /* The account's copy, as the server holds it. */
  const stored=W=>{
    const row=W.DB.db.prepare('SELECT enc FROM user_state').get();
    const data=W.DB.db.prepare('SELECT data FROM user_state_parts ORDER BY part').all().map(r=>r.data).join('');
    return row.enc==='gzip64'?require('zlib').gunzipSync(Buffer.from(data,'base64')).toString():data;
  };
  /* GDPR art. 9: the cycle goes into the account only with its own explicit consent (Ivan and the
     coordinator, 20 Dec; first decided 15 Dec for the copy's wording 1, which said the cycle never leaves
     the phone). Under either wording of the copy it stays on the phone until that yes — then it travels
     like the rest. */
  for(const w of ['1','2'])
  t('cycle synced although consent said it never leaves the phone (copy wording '+w+', no cycle yes)',async()=>{
    const W=await world({cycle:false}), A=W.dev({v:w,cycle:false}), B=W.dev({v:w,cycle:false});
    W.DB.db.prepare('UPDATE consents SET v=? WHERE user_id=?').run(w,'u1');
    A.ST.sessions=[sess('a1','2016-12-20')]; A.save();
    A.setCycle(true); A.addPeriod('2019-08-22'); A.addPeriod('2019-09-19'); A.setPrivDay('2019-09-19',{flow:2});
    A.removePeriod('2019-08-22'); A.addPeriod('2019-08-22');
    is(A.PRIV().periods,['2019-08-22','2019-09-19'],'kept on the phone');
    is(A.ST.cycle.periods.length,0,'in the state that is pushed');
    ok(A.privAskDue(),'the question is not due');
    await A.syncNow(true);
    let json=stored(W);
    ok(json.indexOf('a1')>=0,'nothing was pushed at all, so this proves nothing');
    ok(json.indexOf('2019-09-19')<0&&json.indexOf('2019-08-22')<0&&!/"cyc(day)?:/.test(json),'a cycle date reached the account under wording 1');
    await B.syncNow(true); is([B.PRIV().periods,B.hasCycle()],[[],false],'the cycle reached the other device');
    /* She says yes to keeping the cycle in the account. */
    await A.consentSet('cycle',true); await A.syncNow(true);
    is(A.mem['overhuman.private.v1'],undefined,'the phone-only copy stayed after the move');
    json=stored(W);
    ok(json.indexOf('2019-09-19')>=0&&json.indexOf('2019-08-22')>=0,'accepted, and still not in the account');
    await B.consentLoad(); await B.syncNow(true);
    is([B.PRIV().periods,B.privDay('2019-09-19'),B.hasCycle()],[['2019-08-22','2019-09-19'],{flow:2},true]);
    ok(!A.privAskDue(),'asked again after accepting');
  });

  /* Ivan, 15 Dec: «дані цифри ми переносимо між пристроями і все має бути збережено». First days of
     the made-up Period Calendar backup (test/fixtures/made/period-calendar.pc). */
  t('a period marked on the phone shows on the laptop, with its day log and the answer',async()=>{
    const W=await world(), A=W.dev(), B=W.dev();
    A.setCycle(true); A.addPeriod('2019-08-22'); A.addPeriod('2019-09-19');
    A.PRIV().ends['2019-09-19']='2019-09-23'; A.psave(); A.setPrivDay('2019-09-19',{flow:2,pain:1});
    await A.syncNow(true);
    await B.syncNow(true);
    is([B.hasCycle(),B.PRIV().periods,B.PRIV().ends['2019-09-19'],B.privDay('2019-09-19')],
       [true,['2019-08-22','2019-09-19'],'2019-09-23',{flow:2,pain:1}]);
    /* and back the other way, joined with what A adds meanwhile */
    B.addPeriod('2019-07-21'); await B.syncNow(false);
    A.setPrivDay('2019-08-23',{flow:3}); await A.syncNow(false);
    await B.syncNow(true);
    is(A.PRIV().periods,['2019-07-21','2019-08-22','2019-09-19'],'A');
    is(B.PRIV().periods,['2019-07-21','2019-08-22','2019-09-19'],'B');
    is(B.privDay('2019-08-23'),{flow:3});
  });

  /* 28 Dec, the pregnancy mark (domain/cycle.js pregNow). The mark of a file sits on a period, and the store kept only
     `true`: a mark taken off on one phone came straight back from the other. Her answer is a stamped value of its own
     (cycle.pg), so "not pregnant" travels and a device that never heard of it cannot hand the old state back. */
  t('"This is not right" on the phone still stands after the laptop, which never heard of it, pushes its old copy',async()=>{
    const W=await world(), A=W.dev(), B=W.dev();
    A.setCycle(true); A.addPeriod('2016-12-24'); A.PRIV().preg['2016-12-24']=true; A.psave(); await A.syncNow(true);
    await B.syncNow(true); is(B.PRIV().preg,{'2016-12-24':true},'ASSUMPTION BROKEN: the mark did not reach the laptop');
    A.setPregnant(false); const said=A.PRIV().pg.since; await A.syncNow(false);
    /* the laptop changes something else first, from the copy that still has no answer */
    const C=W.dev(); C.ST.cycle=JSON.parse(JSON.stringify(B.ST.cycle)); C.addPeriod('2016-11-01'); await C.syncNow(false);
    await B.syncNow(true); await A.syncNow(true);
    is([A.PRIV().pg,B.PRIV().pg],[{on:false,since:said},{on:false,since:said}],'the answer was lost on one of them');
    is(B.PRIV().periods,['2016-11-01','2016-12-24'],'and the other change was kept');
    /* switched on again on the laptop, later: the later word wins on both */
    await new Promise(r=>setTimeout(r,5)); B.setPregnant(true); await B.syncNow(false); await A.syncNow(true);
    is(A.PRIV().pg.on,true,'the later answer did not travel');
  });
  t('"Pregnancy" switched on without the cycle\'s own yes stays on the phone: nothing of it is in the account',async()=>{
    const W=await world({cycle:false}), A=W.dev({cycle:false}), B=W.dev({cycle:false});
    A.ST.sessions=[sess('a1','2016-12-20')]; A.save();
    A.setCycle(true); A.setPregnant(true);
    is(A.PRIV().pg.on,true,'ASSUMPTION BROKEN: not kept on the phone'); is(A.ST.cycle.pg,undefined,'in the state that is pushed');
    await A.syncNow(true);
    const json=stored(W);
    ok(json.indexOf('a1')>=0,'nothing was pushed at all, so this proves nothing');
    ok(!/"pg"|preg/.test(json),'her word on a pregnancy reached the account without the cycle\'s consent');
    await B.syncNow(true); is(B.PRIV().pg,null,'and the other device');
  });

  t('a period removed on one device stays removed on the other, and a later edit wins whole',async()=>{
    const W=await world(), A=W.dev(), B=W.dev();
    A.setCycle(true); ['2019-06-16','2019-07-21','2019-08-22'].forEach(d=>A.addPeriod(d)); await A.syncNow(true);
    await B.syncNow(true); is(B.PRIV().periods.length,3);
    B.removePeriod('2019-07-21'); await B.syncNow(false);
    await A.syncNow(true); is(A.PRIV().periods,['2019-06-16','2019-08-22'],'A after the pull');
    /* A device that never heard of the removal pushes its old copy: the tombstone still holds. */
    const C=W.dev(); C.ST.cycle=JSON.parse(JSON.stringify(A.ST.cycle)); C.addPeriod('2019-09-19'); await C.syncNow(false);
    await B.syncNow(true); is(B.PRIV().periods,['2019-06-16','2019-08-22','2019-09-19'],'B');
    /* Marked again after it was removed: a new decision, so it stands. */
    A.addPeriod('2019-07-21'); await A.syncNow(false); await B.syncNow(true);
    ok(B.PRIV().periods.indexOf('2019-07-21')>=0,'a first day marked again after the removal did not travel');
    /* Both change the same day before either has heard of the other: the later answer is taken whole,
       on both, not this device's own because it is this device's. */
    A.setPrivDay('2019-08-22',{flow:1}); await A.syncNow(false); await B.syncNow(true);
    A.setPrivDay('2019-08-22',{flow:2}); await new Promise(r=>setTimeout(r,5));
    B.setPrivDay('2019-08-22',{flow:3,pain:2}); await B.syncNow(false);
    await A.syncNow(false); await B.syncNow(true);
    is(A.privDay('2019-08-22'),{flow:3,pain:2},'A'); is(B.privDay('2019-08-22'),{flow:3,pain:2},'B');
  });

  t('the old device-only cycle store reaches the account after the update',async()=>{
    const W=await world(), A=W.dev(), B=W.dev();
    A.mem['overhuman.private.v1']=JSON.stringify({v:1,cycle:{has:true,asked:'2019-05-02'},
      periods:['2019-05-10','2019-06-16'],ends:{'2019-05-10':'2019-05-14'},days:{'2019-06-16':{flow:2}},ask:true});
    A.ploadPrivate(); await A.syncNow(true);
    await B.syncNow(true);
    is([B.hasCycle(),B.PRIV().periods,B.PRIV().ends,B.privDay('2019-06-16')],
       [true,['2019-05-10','2019-06-16'],{'2019-05-10':'2019-05-14'},{flow:2}]);
  });

  /* 24 Dec 2026, with the switch that was never kept: a device whose copy still said "on" and had news of its own
     put the reminders back on, and the other one's were asked for again. */
  t('supplement reminders switched off on one device stay off when the other one, behind, syncs a change of its own',async()=>{
    const W=await world(), A=W.dev(), B=W.dev();
    A.ST.supps={stack:[{id:'vitd',time:'09:00'}],log:{},custom:[],remind:true}; A.save(); await A.syncNow(true); await B.syncNow(true);
    is(B.ST.supps.remind,true); B.ST.supps.remind=false; B.save(); await B.syncNow(false);
    A.ST.settings.probe=1; A.save(); await A.syncNow(false); is(A.ST.supps.remind,false,'A'); await B.syncNow(true); is(B.ST.supps.remind,false,'B');
  });
  /* Ivan, 14 Dec: «з відкатом назад, щоб можна мінусувати було воду» — water is taken back with the arrow or
     deleted from the day's entries. An entry is a record: one taken back on the phone must stay gone on the
     laptop that still had it, and two devices that both logged a glass on the same day keep both glasses.
     By hand: A logs 250 and 500 (750); B takes the 500 back (250); A, not yet told, logs another 250 and
     merges: 250 + 250 = 500 on both — not 1000 (the 500 back) and not 250 (A's glass lost). */
  t('a glass of water taken back on one device stays gone on the other, and both devices\' glasses count',async()=>{
    const W=await world(), A=W.dev(), B=W.dev(), day='2026-12-14';
    A.setWaterOn(true); A.waterAdd(250,day); A.waterAdd(500,day); await A.syncNow(true);
    await B.syncNow(true); is(B.waterOf(day),750,'B after the first pull');
    is(B.undoWater(day),500,'the arrow takes the newest entry'); await B.syncNow(false);
    is(B.waterOf(day),250,'B after the arrow');
    A.waterAdd(250,day); await A.syncNow(false);
    is(A.waterOf(day),500,'A after merging: the 500 taken back on B came back, or A\'s own glass was lost');
    await B.syncNow(true); is(B.waterOf(day),500,'B after the next pull');
    is(B.undoWater(day),250,'B walks back the glass logged on A');is(B.undoWater(day),250);is(B.undoWater(day),0,'never below zero');
    is(B.waterOf(day),0);await B.syncNow(false);await A.syncNow(true);is(A.waterOf(day),0,'A after B emptied the day');
  });

  /* Ivan's report: the routine lived in two places with different numbers and
     neither followed the other. Now it is one record, ST.profile.day, stamped
     with `at` when the person changes it (domain/day.js dayEdit), so the other
     device takes the newer routine whole — every hour, the meals, the training
     days, the weekend — and an app-made guess (the migration, no `at`) never
     beats an answer. */
  t('My day: one routine, the newer answer wins whole on every device',async()=>{
    const W=await world(), A=W.dev();
    const phone={wk:{wake:450,meals:[480,780,1110,1260],sleep:1380},we:null,train:{days:[0,2,4],at:1080},at:1000};
    A.ST.profile.day=JSON.parse(JSON.stringify(phone)); A.save(); await A.syncNow(true);
    /* The laptop ran the migration on its own old settings: a different guess, no stamp. */
    const B=W.dev();
    B.ST.profile.day={wk:{wake:420,meals:[450,1200],sleep:1320},we:null,train:{days:[1,3],at:1140}}; B.save();
    await B.syncNow(true);
    is(B.ST.profile.day.wk.wake,450,'the answer on the phone beats the laptop\'s guess');
    is(B.ST.profile.day.train.days,[0,2,4]);
    is(B.ST.profile.day.wk.meals.length,4,'meals come whole, not joined with the guess');
    /* Then the laptop answers: weekend hours, a later wake. Newer — it wins on the phone. */
    B.ST.profile.day={wk:{wake:480,meals:[510,780,1110,1260],sleep:1380},we:{wake:570,meals:[600,900,1200],sleep:30},train:{days:[0,2,4,5],at:1020},at:2000};
    B.save(); await B.syncNow(true);
    await A.syncNow(true);
    is(A.ST.profile.day.wk.wake,480,'the later change reaches the other device');
    is(A.ST.profile.day.we&&A.ST.profile.day.we.sleep,30,'with its weekend part');
    is(A.ST.profile.day.train.days,[0,2,4,5]);
    /* And switching the weekend off again travels as a value (null), not as a missing field. */
    A.ST.profile.day=Object.assign({},A.ST.profile.day,{we:null,at:3000}); A.save(); await A.syncNow(true);
    await B.syncNow(true);
    is(B.ST.profile.day.we,null,'turning the weekend off is not undone by the copy that still has it');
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

  t('the session token and a workout in progress stay on the device',async()=>{
    const W=await world(), A=W.dev();
    A.ST.draft={started:1}; A.ST.sessions=[sess('a1','2026-11-01')]; A.save();
    await A.syncNow(true);
    const row=W.DB.db.prepare('SELECT enc FROM user_state').get();
    const data=W.DB.db.prepare('SELECT data FROM user_state_parts ORDER BY part').all().map(r=>r.data).join('');
    const json=row.enc==='gzip64'?require('zlib').gunzipSync(Buffer.from(data,'base64')).toString():data;
    ok(json.indexOf(W.token)<0,'the token must not be uploaded');
    ok(!('draft' in JSON.parse(json))&&!('cloud' in JSON.parse(json)),'draft and cloud must not be uploaded');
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

  /* "I have chosen the rate three times today."

     The phase card says "no rate has been chosen yet" while a flag sits on
     the phase. Choosing a rate removed that flag — with `delete` — and
     saved. The save is real; the flag came back anyway.

     It comes back in the merge. syncMerge copies the other side's keys
     first and then overwrites with this side's, so a key this device no
     longer has is simply taken from the other side. A deletion is not a
     value, so it cannot win, and once the account's copy carries the flag
     it is handed back on every sync, for ever. Hence three times in a day,
     and hence the rule this test fixes in place: a choice the lifter made
     is never stored as the ABSENCE of a field. */
  t('a choice made here is not undone by what the account still holds',async()=>{
    const W=await world(), A=W.dev();
    A.ST.food.phase={id:'p1',kind:'cut',preset:'std',pct:0.6,start:'2026-11-01',fresh:true};
    A.save(); await A.syncNow(true);                       // the account now holds the un-aimed phase

    /* The lifter chooses a rate on this device. */
    A.ST.food.phase={id:'p1',kind:'cut',preset:'slow',pct:0.4,start:'2026-11-01',
      fresh:false,at:Date.now()};                          // what startPhase() writes
    A.save(); await A.syncNow(true);

    ok(!A.ST.food.phase.fresh,'the rate was chosen and the card must stop asking for it');
    is(A.ST.food.phase.preset,'slow');

    /* Another device pulls and sees the choice. */
    const B=W.dev(); await B.syncNow(true);
    ok(!B.ST.food.phase.fresh,'the account handed the "not chosen yet" state back');
    is(B.ST.food.phase.preset,'slow','and with it the old rate');
  });

  /* An import checked on one phone and finished on the other. Finishing it
     used to write impDraft = null; null is an absence to the merge, so the
     first phone's older draft won and the finished import came back to be
     checked — and built — a second time. Finishing writes a stamped empty
     draft (screen-progimport.js piKeep), which a newer decision always is. */
  t('an import finished on one device is not handed back to be checked again',async()=>{
    const kept=X=>X.ST.impDraft&&X.ST.impDraft.wdraft||null;
    const draft={kind:'workouts',date:null,items:[{date:'2026-03-29',title:'D1',on:true,exercises:[]}]};
    for(const finisher of ['first','second']){
      const W=await world(), A=W.dev();
      A.ST.impDraft={at:Date.now()-60000,draft:null,wdraft:draft}; A.save(); await A.syncNow(true);
      const B=W.dev(); await B.syncNow(true);
      ok(kept(B),'the draft did not reach the second device');
      const [done,stale]=finisher==='first'?[A,B]:[B,A];
      /* both change before either syncs again, and each sends its own (a save sends, syncSoon):
         the second send is refused and the two states really meet in the merge */
      done.ST.impDraft={at:Date.now(),draft:null,wdraft:null}; done.save();                       // finished here
      stale.ST.settings.rest=120; stale.save(); await stale.syncNow(false);                          // the other got there first
      await done.syncNow(false); await stale.syncNow(true); await done.syncNow(true);
      is([kept(done),kept(stale)],[null,null],'finished on the '+finisher+' phone, and the draft came back: ');
      const C=W.dev(); await C.syncNow(true);
      is(kept(C),null,'and on a third');
    }
  });

  /* The same thing when the two really did diverge: a device that still
     holds the un-aimed phase changed something of its own while the rate
     was being chosen elsewhere. Its write is refused, the two states are
     merged, and this is where the old flag used to be read straight back
     off the stale side — a deletion cannot win against a value, and a
     field-by-field merge had no way to tell Tuesday's phase from today's. */
  t('a rate chosen on one device survives a device that diverged',async()=>{
    const W=await world(), A=W.dev();
    A.ST.food.phase={id:'p1',kind:'cut',preset:'std',pct:0.6,start:'2026-11-01',fresh:true};
    A.save(); await A.syncNow(true);

    const C=W.dev(); await C.syncNow(true);                 // C now holds the un-aimed phase
    ok(C.ST.food.phase.fresh,'C should start from the un-aimed phase');

    A.ST.food.phase={id:'p1',kind:'cut',preset:'slow',pct:0.4,start:'2026-11-01',
      fresh:false,at:Date.now()};                           // the rate is chosen on A
    A.save(); await A.syncNow(true);

    C.ST.profile.name='Ivan';                               // C changed something of its own meanwhile
    C.save(); await C.syncNow(false);                       // refused, merged, sent again

    ok(!C.ST.food.phase.fresh,'the stale device put "not chosen yet" back');
    is(C.ST.food.phase.preset,'slow','the stale device put the old rate back');
    is(C.ST.profile.name,'Ivan','and its own change was lost in the bargain');

    await A.syncNow(true);                                  // it must not travel back either
    ok(!A.ST.food.phase.fresh,'"no rate chosen yet" came back to the device that chose it');
    is(A.ST.food.phase.preset,'slow','the chosen rate was overwritten by the old one');
    is(A.ST.profile.name,'Ivan','the other device\'s change should still arrive');
  });

  /* The same bug one level up, and the reason it kept coming back after the
     phase itself was stamped.

     The phase is a decision and merges whole, by its stamp. `profile.goal`
     is the same decision written down a second time, and it merges field by
     field with no stamp at all — so after a sync a device can hold today's
     phase beside the other device's goal. curPhase() then sees a phase whose
     kind does not match the goal, archives it, and opens a new one with no
     rate. The card asks again, and the next merge does it again.

     Two names for one decision is the defect; the test is that they cannot
     disagree. */
  /* P0, 14 Dec (seen live): a target typed by hand is the person's own — the
     style is 'manual' (domain/nutrition.js setManualTargets). The style is a
     plain value of food, tracked per field like the targets themselves, so
     her second device shows her number as hers, and a device that still holds
     the older 'auto' never flips it back. */
  t('targets typed by hand stay hers on the other device; an older device never flips them back to auto',async()=>{
    const W=await world(), A=W.dev();
    A.ST.food.style='auto';A.save();await A.syncNow(true);
    const B=W.dev();await B.syncNow(true);                  // B holds 'auto' from before
    is(B.ST.food.style,'auto');
    B.ST.food.style='macros';B.save();                      // B answers first, offline (an older answer)
    await new Promise(r=>setTimeout(r,5));
    A.ST.food.goals={kcal:1500,p:120,c:150,f:45};A.ST.food.style='manual';  // what setManualTargets writes, later
    A.save();await A.syncNow(true);
    await B.syncNow(true);                                  // B, holding its older answer, syncs after
    is([B.ST.food.style,B.ST.food.goals.kcal],['manual',1500],'her later answer reached the other device and won');
    await A.syncNow(true);
    is([A.ST.food.style,A.ST.food.goals.kcal],['manual',1500],'the older device did not flip it back');
  });

  /* The other way round: she typed a target on A while offline, then chose
     automatic targets on B, later, and B synced first. The later
     answer is B's, so A must take 'auto' — not push its older 'manual' over it. */
  t('the later answer on the style wins in both directions, whichever device syncs first',async()=>{
    const W=await world(), A=W.dev();
    A.ST.food.style='macros';A.save();await A.syncNow(true);  // both start on the shared style
    const B=W.dev();await B.syncNow(true);
    A.ST.food.goals={kcal:1500,p:120,c:150,f:45};A.ST.food.style='manual';A.save();   // A, offline, earlier
    await new Promise(r=>setTimeout(r,5));
    B.ST.food.style='auto';B.ST.food.goals={kcal:2100,p:150,c:220,f:60};B.save();await B.syncNow(true);  // B, later, synced first
    await A.syncNow(true);
    is([A.ST.food.style,A.ST.food.goals.kcal],['auto',2100],'A took the later answer');
    await B.syncNow(true);
    is([B.ST.food.style,B.ST.food.goals.kcal],['auto',2100],'and did not push its older one over it');
  });

  t('a goal left on another device does not throw away the phase chosen here',async()=>{
    const W=await world(), A=W.dev();
    A.ST.profile.goal='cut';
    A.ST.food.phase={id:'p0',kind:'cut',preset:'std',pct:0.6,start:'2026-10-01',fresh:false,at:1000};
    A.save(); await A.syncNow(true);

    const C=W.dev(); await C.syncNow(true);                 // C holds the cut goal and phase

    /* The cut is over: Ivan switches to a bulk on his phone and aims it. */
    A.ST.profile.goal='bulk';
    A.ST.food.phase={id:'p1',kind:'bulk',preset:'slow',pct:0.25,start:'2026-12-01',fresh:false,at:Date.now()};
    A.save(); await A.syncNow(true);

    /* The laptop had changed something of its own, so the two are merged. */
    C.ST.profile.name='Ivan'; C.save(); await C.syncNow(false);

    is(C.ST.food.phase.kind,'bulk','the new phase was thrown away');
    is(C.ST.profile.goal,C.ST.food.phase.kind,
      'the goal and the phase disagree — which is what makes curPhase() open a fresh phase with no rate');
    ok(!C.ST.food.phase.fresh,'a fresh phase with no rate was opened behind the lifter\'s back');
    is(C.ST.food.phase.preset,'slow','and the rate went with it');
  });

  /* The stamp decides only between two stamped records, and only by time.
     Everything else merges as it always did. */
  t('a stamp never beats a newer one, and unstamped records merge as before',()=>{
    const src=fs.readFileSync(path.join(ROOT,'public','js','data','sync.js'),'utf8');
    const i=src.indexOf('const syncAt='), j=src.indexOf('/* One active mesocycle');
    const merge=new Function(src.slice(i,j)+';return syncMerge')();

    const old={preset:'std',fresh:true,at:1000}, now={preset:'slow',fresh:false,at:2000};
    is(merge(old,now,undefined).preset,'slow','the older decision won');
    is(merge(now,old,undefined).preset,'slow','the older decision won from the other side');
    is(merge(old,now,undefined).fresh,false,'half of one decision joined to half of the other');

    /* A record the app built by itself carries no stamp and must not beat
       one the lifter set, from either side. */
    is(merge({preset:'std',fresh:true},now,undefined).preset,'slow','an unstamped copy beat a decision');
    is(merge(now,{preset:'std',fresh:true},undefined).preset,'slow','an unstamped copy beat a decision');

    /* Neither stamped: field by field, this side first, exactly as before. */
    const m=merge({a:1},{a:2,b:3},undefined);
    is([m.a,m.b],[1,3],'an unstamped merge changed shape');

    /* Equal stamps: two devices decided in the same millisecond. Both must
       come out with the same answer, whichever is this device — "this device
       wins" kept each phone's own answer and they never agreed again. The
       record whose JSON sorts later wins: {"v":"there"} > {"v":"here"}. */
    is(merge({v:'here',at:5},{v:'there',at:5},undefined).v,'there','this device');
    is(merge({v:'there',at:5},{v:'here',at:5},undefined).v,'there','the other device');
  });

  /* Two devices pushing at the same moment from the same revision.

     The server read the current revision, compared it with the base the
     client sent, and then wrote — three steps, nothing holding them
     together. Two pushes that arrive together both read rev N, both find
     their base matches, and both write rev N+1. The second overwrites the
     first, and because both clients are told they are at N+1, neither ever
     sees a conflict: whatever the first device had written is gone and
     nothing will ever merge it back.

     One of the two has to be refused. Which one does not matter — the
     refused client merges and pushes again, which is what 409 is for. */
  t('two devices pushing from the same revision cannot both win',async()=>{
    const W=await world(), A=W.dev();
    A.ST.sessions=[sess('a1','2026-11-01')]; A.save(); await A.syncNow(true);
    const rev=A.CL().rev;
    ok(rev>0,'the account was never seeded');

    const put=function(tag){
      return worker.fetch(new Request('https://overhuman.app/api/state',{
        method:'POST',headers:{'content-type':'application/json',cookie:'oh_token='+W.token,
          authorization:'Bearer '+W.token},
        body:JSON.stringify({base:rev,enc:'json',data:JSON.stringify({sessions:[sess(tag,'2026-11-02')]})})
      }),W.env);
    };
    /* Both requests read the current revision before either writes — which
       is what happens whenever two devices push within a round trip of each
       other, and is the only way to tell whether the check and the write
       are actually held together. */
    let seen=0, firstRead=null;
    W.DB.hook(async function(kind,sql){
      if(kind==='first'&&/SELECT rev FROM user_state/.test(sql)){
        if(++seen===1)firstRead=new Promise(r=>setTimeout(r,30));
        else if(firstRead)return;
      }
      if(kind==='batch'&&firstRead){const f=firstRead;firstRead=null;await f}
    });
    const [r1,r2]=await Promise.all([put('x1'),put('x2')]);
    W.DB.hook(null);
    const codes=[r1.status,r2.status].sort();
    is(codes,[200,409],'both writes were accepted, so one device\'s state was overwritten with no conflict to merge: got '+codes.join(','));

    /* And what is stored is one whole state, not halves of two. */
    const after=await (await worker.fetch(new Request('https://overhuman.app/api/state',{
      headers:{authorization:'Bearer '+W.token}}),W.env)).json();
    is(after.rev,rev+1,'the revision moved by more than one write');
    const held=JSON.parse(after.data);
    is((held.sessions||[]).length,1,'the stored state is a mixture of the two writes');
  });

  /* Turning something OFF is an answer, and it has to travel.

     syncMerge could not carry one. null lost to anything; a value equal to
     the blank state's lost, because that guard exists to stop an untouched
     account beating a filled-in device; '' lost for the same reason. So
     switching the water tracker off, clearing a height typed in wrongly, or
     putting the daily target back to "not set" all came back on the next
     sync — the app undoing what the person had just done.

     The guard is right about an UNTOUCHED value and wrong about a cleared
     one. The difference is not the value, it is whether anybody decided it,
     which is what the stamp records. */
  t('switching something off survives the account that still has it on',async()=>{
    const W=await world(), A=W.dev();
    A.ST.water={on:true,goal:3000,serve:250,log:{'2026-12-01':500}};
    A.ST.profile.height=181; A.ST.food.goals={kcal:2600,p:190,c:250,f:70};
    A.save(); await A.syncNow(true);

    const C=W.dev(); await C.syncNow(true);                 // C holds all of it switched on

    /* Ivan switches the water tracker off, clears the height he mistyped,
       and puts the calorie target back to "not set". */
    A.ST.water.on=false; A.ST.water.goal=0;
    A.ST.profile.height=null;
    A.ST.food.goals.kcal=0;
    A.save(); await A.syncNow(true);

    C.ST.profile.name='Ivan'; C.save(); await C.syncNow(false);   // both sides changed: merged

    is(C.ST.water.on,false,'the water tracker switched itself back on');
    is(C.ST.water.goal,0,'the goal came back');
    is(C.ST.profile.height,null,'the mistyped height came back');
    is(C.ST.food.goals.kcal,0,'the old calorie target came back');
    /* And the history inside those same records is still joined, not
       replaced: a decision about the settings is not a decision to throw
       away what was logged. */
    is(Object.keys(C.ST.water.log||{}).length,1,'the water log was thrown away with the setting');
    is(C.ST.profile.name,'Ivan','this device\'s own change was lost');
  });

  /* "Add a warm-up and cool-down?" is asked once on any device (Ivan, 15 Dec:
     «питання не повторюється»). A "no" given on the phone is a value, false,
     and it has to reach the laptop and beat the laptop's earlier "yes", or
     the laptop would go on adding the blocks — or ask again. */
  t('a "no" to warm-up and cool-down blocks reaches the other device and is not asked again there',async()=>{
    const W=await world(), A=W.dev();
    A.save(); await A.syncNow(true);
    const C=W.dev(); await C.syncNow(true);
    is(C.ST.settings.warmCool,undefined,'the laptop starts unanswered');
    C.ST.settings.warmCool=true; C.save(); await C.syncNow(true);   // first a yes on the laptop
    await A.syncNow(true);
    is(A.ST.settings.warmCool,true,'the yes did not reach the phone');
    A.ST.settings.warmCool=false; A.save(); await A.syncNow(true);  // then a no on the phone
    C.ST.profile.name='Ivan'; C.save(); await C.syncNow(false);    // both sides changed: merged
    is(C.ST.settings.warmCool,false,'the laptop kept its older yes over the newer no');
  });

  /* Ivan, 22 Dec, a drink of one's own: its caffeine, what had no figure, and its parts in millilitres are fields of
     the drink, so they arrive with it on the phone that had an older version, and with the glass in the diary. */
  t('Bumblebee made stronger on one phone keeps its caffeine and its parts on the other, both having changed something',async()=>{
    const W=await world(), A=W.dev();
    const dish=(at,caf,g)=>({id:'d1',at,name:'Bumblebee',src:'recipe',drink:1,liquid:true,per:{kcal:40,p:0.6,c:9,f:0.2},
      nut:{caffeine:caf},nutGap:['sodium'],units:[{n:'склянка',g:230}],parts:[{name:'Espresso',g,ml:1,per:{kcal:9,p:0.1,c:1.7,f:0.2}}],cook:{w:null,s:1}});
    A.ST.food.custom=[dish(1000,27.65,30)]; A.save(); await A.syncNow(true);
    const C=W.dev(); await C.syncNow(true);
    A.ST.food.custom=[dish(2000,55.3,60)];
    A.ST.food.log=[{id:'g1',at:2000,date:'2026-12-22',t:620,name:'Bumblebee',g:230,drink:1,per:{kcal:40,p:0.6,c:9,f:0.2},nut:{caffeine:55.3},nutGap:['sodium']}];
    A.save(); await A.syncNow(true);
    C.ST.profile.name='Ivan'; C.save(); await C.syncNow(false);
    is(C.ST.food.custom,[dish(2000,55.3,60)],'the drink');
    is(C.ST.food.log.map(e=>[e.drink,e.nut.caffeine,e.nutGap]),[[1,55.3,['sodium']]],'the glass');
    is(C.ST.profile.name,'Ivan');
  });

  /* Deleting something is a decision too, and it has to travel.

     Arrays are joined by id, so anything the other device still has comes
     straight back: a meal deleted because it was logged twice, a food of
     your own you got rid of, an exercise you no longer use. Only imported
     activities were protected, by a list of their ids in ST.extGone — one
     mechanism for one kind of record, and nothing for the rest.

     A deletion cannot be stored as the absence of a row, for the same
     reason a cleared setting cannot be stored as a missing field: an
     absence loses to anything that still exists. It has to be written
     down. */
  /* 28 Dec: whoever said yes to the older list is asked again. The yes put this phone back to revision 0, so it counted as
     new to the account, whose older answers then went over everything changed here and not sent yet. */
  for(const other of [false,true])t('changed just before the yes to the copy is said again: a name, a height, a setting and a deletion hold'+(other?', and what the other phone answered later stands':''),async()=>{
    const W=await world(), A=W.dev(), C=W.dev(), tick=()=>new Promise(r=>setTimeout(r,5));
    A.ST.profile.name='Anna';A.ST.profile.height=170;A.ST.settings.unit='kg';A.ST.settings.rest=150;
    A.ST.sessions=[sess('s1','2026-11-01'),sess('s2','2026-11-03')];A.save();await A.syncNow(true);await C.syncNow(true);
    is([C.ST.profile.name,C.ST.profile.height,ids(C)],['Anna',170,['s1','s2']],'the other phone at the start');
    await tick();
    A.ST.profile.name='Vera';A.ST.profile.height=181;A.ST.settings.unit='lb';A.ST.settings.rest=90;
    A.dropRec('sess','s2');A.ST.sessions=A.ST.sessions.filter(x=>x.id!=='s2');A.save();
    if(other){await tick();C.ST.profile.height=183;C.ST.settings.rest=120;C.save();await C.syncNow(false)}
    await A.consentSet('sync',true);await A.syncNow(true);await C.syncNow(true);
    const N=W.dev();await N.syncNow(true);                   // what the account holds, as a new phone sees it
    const want=['Vera',other?183:181,'lb',other?120:90,['s1']];
    for(const [who,X] of [['this phone',A],['the other phone',C],['the account',N]])
      is([X.ST.profile.name,X.ST.profile.height,X.ST.settings.unit,X.ST.settings.rest,ids(X)],want,who);
  });

  t('the copy was turned off on the other phone, and this one says yes before it hears of it: the copy is made again, whole',async()=>{
    const W=await world(), A=W.dev(), C=W.dev();
    A.ST.profile.name='Anna';A.ST.sessions=[sess('s1','2026-11-01')];A.save();await A.syncNow(true);await C.syncNow(true);
    await C.consentSet('sync',false);
    await A.consentSet('sync',true);await A.syncNow(true);
    const N=W.dev();await N.syncNow(true);
    is([N.ST.profile.name,ids(N)],['Anna',['s1']],'the account');is([A.ST.profile.name,ids(A)],['Anna',['s1']],'this phone');
  });

  t('a record deleted here does not come back from the other device',async()=>{
    const W=await world(), A=W.dev();
    A.ST.sessions=[sess('s1','2026-11-01'),sess('s2','2026-11-03')];
    A.ST.food.log=[{id:'f1',date:'2026-11-01',name:'Havregryn',g:80,per:{kcal:370,p:13,c:60,f:7}},
                   {id:'f2',date:'2026-11-01',name:'Havregryn',g:80,per:{kcal:370,p:13,c:60,f:7}}];
    A.ST.customEx=[{id:'x1',name:'Mina egna',pri:['chest'],sec:[],eq:'dumbbell'}];
    A.ST.food.custom=[{id:'c1',name:'Min gröt',per:{kcal:120,p:5,c:20,f:2}}];
    A.save(); await A.syncNow(true);

    const C=W.dev(); await C.syncNow(true);                 // C holds all four
    is(C.ST.food.log.length,2,'C should start with both meals');

    /* The same meal was logged twice, the exercise is not used any more,
       and one of the workouts was a mistake. */
    A.dropRec('food','f2'); A.ST.food.log=A.ST.food.log.filter(x=>x.id!=='f2');
    A.dropRec('ex','x1');   A.ST.customEx=[];
    A.dropRec('sess','s2'); A.ST.sessions=A.ST.sessions.filter(x=>x.id!=='s2');
    A.dropRec('foodCustom','c1'); A.ST.food.custom=[];
    A.save(); await A.syncNow(true);

    C.ST.profile.name='Ivan'; C.save(); await C.syncNow(false);   // both changed: merged

    is(C.ST.food.log.map(x=>x.id),['f1'],'the duplicate meal came back');
    is(C.ST.customEx.length,0,'the deleted exercise came back');
    is(C.ST.sessions.map(x=>x.id),['s1'],'the deleted workout came back');
    is((C.ST.food.custom||[]).length,0,'the deleted food of your own came back');
    is(C.ST.profile.name,'Ivan','and this device\'s own change was lost');

    /* It travels the other way too: back to the device that deleted it. */
    await A.syncNow(true);
    is(A.ST.food.log.map(x=>x.id),['f1'],'the other device handed the deleted meal back');
    is(A.ST.sessions.map(x=>x.id),['s1'],'the other device handed the deleted workout back');
  });

  /* Ivan, 7 December: "supplements like creatine spam again and again even
     if I unselect them. I don't have omega-3, I take the tick off, and after
     a while it is back."

     The stack is a list of what the person chose to take. Arrays are merged
     by joining them on id, so a supplement removed here is simply taken back
     off the copy that still has it — and a tick cannot be un-ticked by
     removing a row, because nothing says the removal was meant.

     A tombstone is the wrong tool for a tick: a tombstone is forever, and
     this is a switch the person flips both ways. So the whole list is one
     answer, stamped when it changes, and the side that answered later wins
     it entire — off included. Both directions are checked below, because a
     tombstone would pass the first half and fail the second.

     The removal here is written exactly as suppRemove() writes it
     (domain/supplements.js), and the check under this one fails if that
     stops being true, so this stand-in cannot drift away from the app. */
  t('a supplement taken off the list stays off on the other device',async()=>{
    const W=await world(), A=W.dev(), B=W.dev();
    A.ST.supps={stack:[{id:'creatine',dose:'5 g',time:'09:00',days:'all',auto:true},
                       {id:'omega3',  dose:'2 g',time:'09:00',days:'all',auto:true}],log:{}};
    A.save(); await A.syncNow(true);
    await B.syncNow(true);
    is(B.ST.supps.stack.map(x=>x.id),['creatine','omega3'],'the stack reached the second device');

    /* The tick comes off on the phone. */
    B.ST.supps.stack=B.ST.supps.stack.filter(x=>x.id!=='omega3'); B.save();
    await B.syncNow(false);

    /* And meanwhile the other device has ticked today's creatine as taken —
       which is what makes this happen at all. A plain pull takes the
       account's copy and the removal arrives; a device with something of its
       own to send pushes from an older revision, the two states are merged,
       and a merge JOINS the two lists. That is the "after a while it is
       back": any day Ivan ticks a supplement before the sync catches up. */
    A.ST.supps.log={'2026-12-07':{creatine:true}}; A.save();
    await A.syncNow(false);
    is(A.ST.supps.stack.map(x=>x.id),['creatine'],'omega-3 came back after the tick was taken off');
    await B.syncNow(true);
    is(B.ST.supps.stack.map(x=>x.id),['creatine'],'omega-3 was handed back to the device that removed it');

    /* And it must be possible to take it again — the thing a tombstone
       would make impossible for ever. */
    A.ST.supps.stack.push({id:'omega3',dose:'2 g',time:'09:00',days:'all',auto:true}); A.save();
    await A.syncNow(false);
    await B.syncNow(true);
    is(B.ST.supps.stack.map(x=>x.id).sort(),['creatine','omega3'],'a supplement taken again did not travel');
  });

  /* The stamp is taken by comparing the list with what it was at the last
     save, so what is kept for that comparison must be a copy. A screen that
     removes a tick with splice() changes the list in place, and a baseline
     holding the same array would change with it and report that nothing had
     happened — the removal would travel without a time on it and lose the
     next merge. Written with splice on purpose: it is the shape that breaks
     it, and nothing stops the next writer using it. */
  t('a tick removed in place is still stamped, so it still wins the merge',async()=>{
    const W=await world(), A=W.dev(), B=W.dev();
    A.ST.supps={stack:[{id:'creatine',dose:'5 g',time:'09:00',days:'all',auto:true},
                       {id:'omega3',  dose:'2 g',time:'09:00',days:'all',auto:true}],log:{}};
    A.save(); await A.syncNow(true); await B.syncNow(true);

    A.ST.supps.stack.splice(1,1); A.save();            // in place, not a filter
    await A.syncNow(false);
    B.ST.supps.log={'2026-12-07':{creatine:true}}; B.save();
    await B.syncNow(false);                            // 409 here: the two are merged
    is(B.ST.supps.stack.map(x=>x.id),['creatine'],'a tick removed in place was not stamped, so the merge undid it');
  });

  t('the other lists that hold a person\'s choices behave the same way',async()=>{
    const W=await world(), A=W.dev(), B=W.dev();
    A.ST.food.fav=[{name:'Skyr'},{name:'Oats'}];
    A.ST.profile.gym={eq:{},no:['hack-squat','pec-deck'],asked:true};
    A.ST.profile.inj=[{id:'i1',area:'knee',how:'tweak'},{id:'i2',area:'shoulder',how:'tweak'}];
    /* A list that sits at the top of the state rather than inside a section:
       its path is one name long, which is its own case in the code. */
    A.ST.friends=[{id:'f1',handle:'knut'},{id:'f2',handle:'maria'}];
    A.save(); await A.syncNow(true);
    await B.syncNow(true);
    is(B.ST.food.fav.map(x=>x.name),['Skyr','Oats'],'favourites reached the second device');

    B.ST.food.fav=B.ST.food.fav.filter(x=>x.name!=='Oats');
    B.ST.profile.gym.no=B.ST.profile.gym.no.filter(x=>x!=='pec-deck');
    B.ST.profile.inj=B.ST.profile.inj.filter(x=>x.id!=='i2');
    B.ST.friends=B.ST.friends.filter(x=>x.id!=='f2');
    B.save(); await B.syncNow(false);
    /* The other device has something of its own to send, so the two states
       are merged rather than one taken whole — see the test above. */
    A.ST.sessions=[sess('a1','2026-12-06')]; A.save();
    await A.syncNow(false);
    is(A.ST.food.fav.map(x=>x.name),['Skyr'],'a favourite came back after it was removed');
    is(A.ST.profile.gym.no,['hack-squat'],'a machine marked as back in the gym was marked missing again');
    is(A.ST.profile.inj.map(x=>x.id),['i1'],'an injury that healed came back');
    is(A.ST.friends.map(x=>x.id),['f1'],'a friend who was removed came back');
  });

  /* The stand-ins above are only honest while the app removes these the same
     way. Each of these writers is a plain filter with no tombstone — which
     is what makes the list a pick list rather than a history. */
  t('the pick lists are still removed by a plain filter',()=>{
    const want=[
      ['public/js/domain/supplements.js','function suppRemove','s.stack=s.stack.filter'],
      ['public/js/domain/food.js',       'function toggleFav', 'ST.food.fav=was?l.filter'],
    ];
    want.forEach(function([f,head,shape]){
      const src=fs.readFileSync(path.join(ROOT,f),'utf8');
      const i=src.indexOf(head);
      ok(i>=0,f+' no longer holds '+head);
      const near=src.slice(i,i+260);
      ok(near.indexOf(shape)>=0,f+': '+head+' no longer removes with '+shape);
      ok(near.indexOf('dropRec(')<0,f+': '+head+' now writes a tombstone, so the pick-list rule is the wrong one for it');
    });
  });

  /* The set timer's interval beep is one answer per movement (Ivan, 15 Dec:
     «кожні 30-40 секунд щоб воно робило Пік»): switched off on one phone, it
     must not come back on from the phone that still has it on. */
  t('an interval beep switched off on one device stays off after the other syncs',async()=>{
    const W=await world(), A=W.dev();
    A.ST.settings.ibeep={s_plank:30,s_stretching:40}; A.save(); await A.syncNow(true);
    const B=W.dev(); await B.syncNow(true);
    is((B.ST.settings.ibeep||{}).s_plank,30,'the beep did not reach the second device');
    A.ST.settings.ibeep=Object.assign({},A.ST.settings.ibeep,{s_plank:0}); A.save();     // off here
    /* meanwhile the other phone picks 20 s for another movement, and gets there first */
    B.ST.settings.ibeep=Object.assign({},B.ST.settings.ibeep,{s_stretching:20}); B.save(); await B.syncNow(false);
    await A.syncNow(false); await B.syncNow(true); await A.syncNow(true);
    is([A.ST.settings.ibeep.s_plank,B.ST.settings.ibeep.s_plank],[0,0],'off came back on: ');
    is([A.ST.settings.ibeep.s_stretching,B.ST.settings.ibeep.s_stretching],[20,20],'the other movement\'s choice was lost: ');
  });

  /* Hiding blocks (ui/card-edit.js, Ivan 20 Dec): each block is one answer, written as cardSet writes it — the
     whole map replaced with the one key changed, false for hidden. A block hidden on one phone stays hidden
     when the other phone, which still shows it, syncs; and turned back on later, on stays on. */
  t('a block hidden on one phone stays hidden after the other syncs, and the later answer wins',async()=>{
    const W=await world(), A=W.dev();
    const set=(D,k,v)=>{D.ST.settings.cards=Object.assign({},D.ST.settings.cards||{},{[k]:v});D.save()};
    set(A,'fat',true); set(A,'tpain',true); await A.syncNow(true);
    const B=W.dev(); await B.syncNow(true);
    is((B.ST.settings.cards||{}).fat,true,'the answer did not reach the second device');
    set(A,'fat',false);                                          // hidden here
    /* meanwhile the other phone hides a tile, and gets there first */
    set(B,'tpain',false); await B.syncNow(false);
    await A.syncNow(false); await B.syncNow(true); await A.syncNow(true);
    is([A.ST.settings.cards.fat,B.ST.settings.cards.fat],[false,false],'a hidden block came back: ');
    is([A.ST.settings.cards['tpain'],B.ST.settings.cards['tpain']],[false,false],'the other phone\'s hidden tile was lost: ');
    set(B,'fat',true); await B.syncNow(false);                   // shown again, later
    await A.syncNow(true);
    is(A.ST.settings.cards.fat,true,'the later answer (shown again) did not win: ');
  });

  /* Ivan, 15 Dec: «Якщо людина увела що це правильно. Ти апка запам'ятовує і
     не питає більше». "It is correct" about a kind of strange set on a movement
     (ST.oddOk, domain/validate.js oddConfirm) is a decision: it reaches the
     other device, a stale device does not take it away, and the later answer
     wins whole. Keys and records written the way oddConfirm writes them. */
  t('a weight confirmed on one phone is not questioned on the other',async()=>{
    const W=await world(), A=W.dev(), B=W.dev();
    A.ST.sessions=[sess('a1','2026-11-01')]; A.save(); await A.syncNow(true);
    await B.syncNow(true);
    const k='s_assisted_pull_up|step', t1=Date.now();
    A.ST.oddOk=Object.assign({},A.ST.oddOk); A.ST.oddOk[k]={ok:true,at:t1}; A.save();
    await A.syncNow(true);
    /* B changed something of its own meanwhile, from the older revision */
    B.ST.sessions=B.ST.sessions.concat([sess('b1','2026-11-02')]); B.save();
    await B.syncNow(true);
    is(B.ST.oddOk&&B.ST.oddOk[k],{ok:true,at:t1},'the answer did not reach the other phone');
    /* a device whose own state went backwards (a restored backup) pushes without it */
    await A.syncNow(true);
    A.ST.oddOk={}; A.ST.sessions=A.ST.sessions.concat([sess('a2','2026-11-03')]); A.save();
    await A.syncNow(false);                                  // a push replaces the account's copy
    const C=W.dev(); await C.syncNow(true);
    is(C.ST.oddOk&&C.ST.oddOk[k],{ok:true,at:t1},'a stale device took the answer away from the account');
    /* answering again later, either way, is the newer decision and wins whole */
    await B.syncNow(true);
    B.ST.oddOk=Object.assign({},B.ST.oddOk); B.ST.oddOk[k]={ok:false,at:t1+1000}; B.save();
    await B.syncNow(true); await C.syncNow(true);
    is(C.ST.oddOk[k],{ok:false,at:t1+1000},'the later answer did not win');
  });

  t('a planned workout moved on one phone and skipped on another: the later decision stands, on every phone',async()=>{
    const W=await world(), A=W.dev(), B=W.dev(), e=(at,x)=>Object.assign({id:'c1',at,off:false,date:'2026-12-18',skip:false},x);
    A.ST.sessions=[sess('a1','2026-11-01')]; A.ST.cal={c1:e(1000)}; A.save(); await A.syncNow(true);
    await B.syncNow(true); is(B.ST.cal&&B.ST.cal.c1,e(1000),'the plan did not reach the other phone');
    A.ST.cal={c1:e(2000,{date:'2026-12-20'})}; A.save();
    B.ST.cal={c1:e(3000,{skip:true})}; B.save();
    await A.syncNow(true); await B.syncNow(true); await A.syncNow(true);
    is([A.ST.cal.c1,B.ST.cal.c1],[e(3000,{skip:true}),e(3000,{skip:true})],'the two phones disagree');
    /* switched off; a phone gone back to an old copy pushes: it does not come back */
    A.ST.cal={c1:e(4000,{off:true})}; A.save(); await A.syncNow(true); await B.syncNow(true);
    B.ST.cal={}; B.ST.sessions=B.ST.sessions.concat([sess('b2','2026-11-03')]); B.save(); await B.syncNow(false);
    const C=W.dev(); await C.syncNow(true);
    is(C.ST.cal.c1,e(4000,{off:true}),'a stale phone brought the workout back');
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
