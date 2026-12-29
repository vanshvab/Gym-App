/* OVERHUMAN — phones of one account for the sync tests: each a storage and a clock of its own in a context of its own,
   the app's own store and sync, the real worker over an in-memory D1 with the real schema.
     const {world,pair,round,signIn}=await require('./sync-phones.js')({out:'syncNow,save,CL', after:'more source', old:'an older sync.js'})
   W.dev({out:1}) is a phone nobody has signed in on, {old:1} one on the older version, {fast:ms} one with a fast clock,
   {mem} one started again on that storage.                                                                            */
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
process.removeAllListeners('warning');
const {DatabaseSync}=require('node:sqlite');
const ROOT=path.join(__dirname,'..'), read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');

function d1(){
  const db=new DatabaseSync(':memory:');db.exec(read('schema.sql'));
  const res=r=>({success:true,meta:{changes:Number(r.changes)}});
  const stmt=(sql,args=[])=>({bind:(...a)=>stmt(sql,a),first:async()=>db.prepare(sql).get(...args)||null,
    all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>res(db.prepare(sql).run(...args)),_run:()=>/^\s*(SELECT|WITH|PRAGMA)\b/i.test(sql)?null:db.prepare(sql).run(...args),_all:()=>db.prepare(sql).all(...args)});
  return{db,prepare:sql=>stmt(sql),batch:async l=>{db.exec('BEGIN');try{const o=l.map(s=>{const r=s._run();return r?res(r):{success:true,results:s._all()}});db.exec('COMMIT');return o}catch(e){db.exec('ROLLBACK');throw e}}};
}
const REST=['public/js/core/dates.js','public/js/core/store.js','public/js/core/private.js','public/js/data/api.js'].map(read).join('\n;\n');

function phone(K,worker,W,o){
  o=o||{};
  const mem=o.mem||{}, off=o.fast||0, count={push:0};
  class D extends Date{constructor(...a){if(a.length)super(...a);else super(W.now+off)}static now(){return W.now+off}}
  const ctx={console,Math,Date:D,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,isFinite,RegExp,Promise,Intl,
    Blob,Response,CompressionStream,DecompressionStream,Uint8Array,btoa,atob,setTimeout:()=>0,clearTimeout(){},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},window:{addEventListener(){}},
    location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},toast(){},tr:s=>s,t:k=>k,$:()=>null,sheet(){},closeSheet(){},LOC:()=>'en-GB',learnState:()=>ctx.__x.ST.learn,
    fetch:(u,q)=>{if(q&&q.method==='POST'&&/state$/.test(u))count.push++;return worker.fetch(new Request('https://overhuman.app'+u,q),W.env)}};
  vm.createContext(ctx);
  vm.runInContext(REST+'\n;'+(o.old?K.old:K.sync||read('public/js/data/sync.js'))+'\n;'+(K.after||'')+'\n;'+read('public/js/data/consent.js')+'\n;globalThis.__x={get ST(){return ST},set ST(v){ST=v},syncBaseline,'+K.out+'};',ctx);
  const X=ctx.__x;X.mem=mem;X.count=count;
  if(!o.mem&&!o.out)signIn(X,W);
  if(o.mem)X.load();
  X.syncBaseline();
  return X;
}
function signIn(X,W){X.CL().token=W.token;X.CL().user={id:'u1',handle:'t',name:'T'};X.CL().consent={sync:{granted:true,at:1,v:'2'},cycle:{granted:true,at:1,v:'2'}};X.save()}

module.exports=async function(K){
  const worker=(await import(path.join(ROOT,'worker','index.js'))).default;
  function world(){
    const DB=d1(), W={env:{DB,ASSETS:{fetch:()=>new Response('')}},token:crypto.randomBytes(32).toString('hex'),now:Date.parse('2026-12-14T09:00:00Z')};
    DB.db.prepare('INSERT INTO users (id,email,handle,name,created_at) VALUES (?,?,?,?,?)').run('u1','t@example.invalid','t','T',1);
    for(const k of ['sync','cycle','gear'])DB.db.prepare('INSERT INTO consents (user_id,kind,granted,at,v) VALUES (?,?,1,1,?)').run('u1',k,k==='cycle'?'2':'1');   // the cycle's current wording: it names a pregnancy (worker/consent.js CYCLE_PG_V)
    require('./adult-seed.js')(DB.db,'u1');
    DB.db.prepare('INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)').run(crypto.createHash('sha256').update(W.token).digest('hex'),'u1',1,Date.now()+1e10);
    W.dev=o=>{const X=phone(K,worker,W,o);X.W=W;return X};
    W.tick=(d,m)=>{W.now+=(d||0)*864e5+(m||1)*60000};
    return W;
  }
  /* Two phones on one account, both up to date. */
  async function pair(a,b){
    const W=world(), A=W.dev(a);
    A.ST.sessions=[{id:'s1',date:'2026-12-10',name:'Day',entries:[]}];A.save();W.tick();await A.syncNow(true);
    const B=W.dev(b);W.tick();await B.syncNow(true);W.tick();
    return{W,A,B};
  }
  const round=async(W,...l)=>{for(const X of l){W.tick();await X.syncNow(true)}};
  return{world,pair,round,signIn};
};
module.exports.read=read;
