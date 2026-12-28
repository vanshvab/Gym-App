/* OVERHUMAN — Location on two devices (domain/geo.js, data/sync.js).

   One account, two devices, each its own storage, talking to the real Worker over an in-memory
   D1 (node:sqlite) with the real schema.sql — the harness of test/sync.test.js. What is checked
   is what the person would see on the second phone: the place set on one is on the other; "Show
   local offers" turned off stays off when the other device, which never heard of it, changes the
   city and pushes; the app's guess never beats a choice; "Remove location" travels; a device
   holding an older copy cannot hand the old place back.

     node test/location-sync.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
process.removeAllListeners('warning');
const {DatabaseSync}=require('node:sqlite');
const ROOT=path.join(__dirname,'..');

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

/* One clock for both devices, moved by hand: two decisions are never in the same millisecond. */
let NOW=Date.UTC(2026,11,14,9,0,0);
class Clock extends Date{constructor(...a){a.length?super(...a):super(NOW)} static now(){return NOW}}
const tick=ms=>{NOW+=ms||1000};

function device(worker,env,token){
  const mem={};
  const ctx={console,Math,Date:Clock,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,isFinite,RegExp,Promise,Intl,
    Blob,Response,CompressionStream,DecompressionStream,Uint8Array,btoa,atob,setTimeout:()=>0,clearTimeout(){},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},toast(){},tr:s=>s,esc:s=>String(s),$:()=>null,sheet(){},closeSheet(){},LOC:()=>'en-GB',
    fetch:(u,o)=>worker.fetch(new Request('https://overhuman.app'+u,o),env)};
  vm.createContext(ctx);
  const src=['public/js/core/dates.js','public/js/core/store.js','public/js/core/private.js','public/js/data/api.js','public/js/data/sync.js',
    'public/js/data/tz-country.js','public/js/domain/geo.js']
    .map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  vm.runInContext(src+'\n;globalThis.__x={get ST(){return ST},set ST(v){ST=v},syncNow,save,CL,'+
    'locSetPlace,locClear,locGuess,locChecked,locPrefSet,locPlace,localOffersOn,locPref,locShared};',ctx);
  const X=ctx.__x;
  X.CL().token=token;X.CL().user={handle:'ivan',name:'Ivan'};X.CL().consent={sync:{granted:true,at:1,v:'1'},ai:{granted:true,at:1,v:'1'}};X.save();
  return X;
}

let pass=0,fail=0;
const T=[];
const t=(name,fn)=>T.push([name,fn]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const place=X=>{const p=X.locPlace();return p?[p.country,p.city,p.source]:null};
const sess=(id,date)=>({id,date,name:'Day '+id,entries:[]});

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
    return{env,DB,dev:()=>device(worker,env,token)};
  }
  /* Both devices start from one account that already holds a workout: combined data, not an empty state. */
  async function two(){
    const W=await world(), A=W.dev(), B=W.dev();
    A.ST.sessions=[sess('a1','2026-12-01')]; A.save(); await A.syncNow(true); await B.syncNow(true);
    return{W,A,B};
  }

  t('the city set on the phone is on the laptop, with its history beside it',async()=>{
    const {A,B}=await two();
    tick(); A.locSetPlace({country:'NO',city:'Oslo',cityUk:'Осло',cityId:3143244,source:'list'}); await A.syncNow(false);
    await B.syncNow(true);
    is(place(B),['NO','Oslo','list']);
    is(B.ST.sessions.map(s=>s.id),['a1'],'the workout history came along untouched');
  });

  /* No switch on screen since 15 Dec (Ivan: part of the terms); an "off" already stored is put in the state as it is. */
  t('an offers "off" already stored survives the other device changing the city and pushing',async()=>{
    const {A,B}=await two();
    tick(); A.locSetPlace({country:'NO',city:'Oslo',source:'list'}); await A.syncNow(false); await B.syncNow(true);
    tick(); A.ST.profile.locOffers={on:false,at:Date.now()}; A.save(); await A.syncNow(false);   // the phone: offers off, from the state
    tick(); B.locSetPlace({country:'NO',city:'Bergen',source:'list'});      // the laptop, not synced since: a new city
    await B.syncNow(false);                                                 // 409, merged, sent again
    is(B.localOffersOn(),false,'the laptop turned offers back on');
    is(place(B),['NO','Bergen','list'],'the newer city lost');
    await A.syncNow(true);
    is([A.localOffersOn(),place(A)],[false,['NO','Bergen','list']],'the phone after the next sync');
  });

  t('turned back on is a decision too, and the later one wins either way',async()=>{
    const {A,B}=await two();
    tick(); A.locPrefSet('offers',false); await A.syncNow(false); await B.syncNow(true);
    is(B.localOffersOn(),false);
    tick(); B.locPrefSet('offers',true); await B.syncNow(false); await A.syncNow(true);
    is(A.localOffersOn(),true,'turned on again on the laptop');
  });

  t('the app\'s guess on a new device never beats a place the person chose',async()=>{
    const {A,B}=await two();
    tick(); A.locSetPlace({country:'UA',city:'Kyiv',source:'list'}); await A.syncNow(false);
    /* B has not pulled yet; it guesses from a Norwegian connection and pushes. */
    tick(); ok(B.locGuess('NO',NOW),'B guessed'); await B.syncNow(false);
    is(place(B),['UA','Kyiv','list'],'the guess replaced the choice');
    await A.syncNow(true); is(place(A),['UA','Kyiv','list']);
  });

  t('"Remove location" travels, and is not guessed over afterwards',async()=>{
    const {A,B}=await two();
    tick(); A.locSetPlace({country:'NO',city:'Oslo',source:'list'}); await A.syncNow(false); await B.syncNow(true);
    tick(); A.locClear(); await A.syncNow(false); await B.syncNow(true);
    is(place(B),null,'the laptop still shows the place');
    is(B.ST.profile.loc.source,'none');
    ok(!B.locGuess('NO',NOW),'a guess over a removal');
  });

  t('a device holding an older copy cannot hand the old place back',async()=>{
    const {A,B}=await two();
    tick(); A.locSetPlace({country:'NO',city:'Oslo',source:'list'}); await A.syncNow(false); await B.syncNow(true);
    const stale=JSON.parse(JSON.stringify(B.ST.profile.loc));
    tick(); B.locSetPlace({country:'SE',city:'Stockholm',source:'list'}); await B.syncNow(false);
    /* The phone resumes a tab from before: its own copy goes back to Oslo, and it pushes. */
    tick(); A.ST.profile.loc=stale; A.save(); await A.syncNow(false);
    await B.syncNow(true);
    is(place(B),['SE','Stockholm','list'],'the older place came back');
  });

  /* A push replaces the account's copy. A phone restoring an old backup file — Bergen, offers on —
     must not write that over the place and the switch decided since; nor may the laptop, which
     changed nothing and so takes the account's copy whole, take the old one. */
  t('a restored old backup does not undo the place and the offers switch on the other device',async()=>{
    const {A,B}=await two();
    tick(); A.locSetPlace({country:'NO',city:'Bergen',source:'list'}); await A.syncNow(false);
    const old=JSON.parse(JSON.stringify(A.ST.profile.loc));
    tick(); A.locSetPlace({country:'NO',city:'Oslo',source:'list'}); tick(); A.locPrefSet('offers',false); await A.syncNow(false);
    await B.syncNow(true); is([place(B),B.localOffersOn()],[['NO','Oslo','list'],false],'before the restore');
    /* the restore: the file's state replaces this phone's, sent as the newer one (ui/screen-profile.js doImport) */
    tick(); A.ST.profile.loc=old; delete A.ST.profile.locOffers; A.CL().hash=null; A.save(); await A.syncNow(false);
    await B.syncNow(true);
    is([place(B),B.localOffersOn()],[['NO','Oslo','list'],false],'the laptop took the old place or offers back on');
  });

  t('what is sent to the account holds no coordinates',async()=>{
    const {W,A}=await two();
    tick(); A.locSetPlace({country:'NO',city:'Oslo',source:'gps',lat:59.9111,lon:10.7528,accuracy:35}); await A.syncNow(false);
    const row=W.DB.db.prepare('SELECT enc FROM user_state').get();
    const data=W.DB.db.prepare('SELECT data FROM user_state_parts ORDER BY part').all().map(r=>r.data).join('');
    const json=row.enc==='gzip64'?require('zlib').gunzipSync(Buffer.from(data,'base64')).toString():data;
    const loc=JSON.parse(json).profile.loc;
    is(Object.keys(loc).sort(),['at','checkedAt','city','cityId','cityUk','confirmed','country','source']);
    ok(!/59\.91|10\.75|accuracy/.test(json),'a coordinate reached the server');
  });

  t('the network country comes from the Worker, which stores nothing',async()=>{
    const W=await world();
    const tok=crypto.randomBytes(32).toString('hex');
    W.DB.db.prepare('INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)')
      .run(crypto.createHash('sha256').update(tok).digest('hex'),'u1',1,Date.now()+1e10);
    const ask=async cf=>{const q=new Request('https://overhuman.app/api/location/guess',{headers:{authorization:'Bearer '+tok}});
      if(cf)Object.defineProperty(q,'cf',{value:cf});
      const r=await worker.fetch(q,W.env);return[r.status,(await r.json()).country]};
    is(await ask({country:'NO'}),[200,'NO']);
    is(await ask({country:'XX'}),[200,''],'unknown');
    is(await ask({country:'T1'}),[200,''],'Tor');
    is(await ask(null),[200,''],'no cf at all (a local run)');
    const r=await worker.fetch(new Request('https://overhuman.app/api/location/guess'),W.env);
    is(r.status,401,'without a session');
  });

  for(const [name,fn] of T){
    try{await fn();pass++;console.log('PASS '+name)}
    catch(e){fail++;console.log('FAIL '+name+': '+(e.stack||e.message).split('\n').slice(0,3).join(' | '))}
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
