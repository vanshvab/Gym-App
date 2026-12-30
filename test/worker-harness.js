/* The real Worker over a real schema — the stand used by the server tests.

   worker/index.js is imported as the module that ships. D1 is node:sqlite
   loaded from the real schema.sql, so a column that does not exist, a
   constraint, or SQLite's limit on bound parameters fails here the way it
   fails in production. It reports meta.changes like D1 does, because
   several guarantees ("only if still pending", "only if the rev is still
   N") are built on how many rows an UPDATE touched.

   Nothing outside the account is reachable: fetch() throws, as it does when
   the network or a provider is down, so a route that leans on one has to
   answer with a reason instead of a 500.                                   */
const fs=require('fs'),path=require('path'),crypto=require('crypto');
process.removeAllListeners('warning');
const {DatabaseSync}=require('node:sqlite');
const ROOT=path.join(__dirname,'..');

/* sql: what the database is made from — schema.sql unless a test stands in
   an older database ('' is an empty one, as a new D1 is), or a node:sqlite
   database the test has already shaped. */
function d1(sql){
  const db=sql instanceof DatabaseSync?sql:new DatabaseSync(':memory:');
  if(!(sql instanceof DatabaseSync))db.exec(sql==null?fs.readFileSync(path.join(ROOT,'schema.sql'),'utf8'):sql);
  const meta=r=>({success:true,meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}});
  /* D1 binds at most 100 parameters per statement (SQLite's own default is
     32766): a query that builds `IN (?1,…,?120)` works here only if it would
     work there. The error text is D1's. */
  const D1_MAX_PARAMS=100;
  const stmt=(sql,args=[])=>({
    sql,
    bind:(...a)=>{if(a.length>D1_MAX_PARAMS)throw new Error('D1_ERROR: too many SQL variables at offset 0: SQLITE_ERROR');return stmt(sql,a)},
    first:async col=>{const r=db.prepare(sql).get(...args)||null;return col&&r?r[col]:r},
    all:async()=>({results:db.prepare(sql).all(...args),success:true}),
    run:async()=>meta(db.prepare(sql).run(...args)),
    _run:()=>{
      const s=db.prepare(sql);
      return /^\s*(SELECT|WITH|PRAGMA)\b/i.test(sql)?{results:s.all(...args),success:true}:meta(s.run(...args));
    }
  });
  return{db,prepare:sql=>stmt(sql),
    exec:async sql=>{db.exec(sql);return{count:1}},
    batch:async list=>{db.exec('BEGIN');try{const out=list.map(s=>s._run());db.exec('COMMIT');return out}
                       catch(e){db.exec('ROLLBACK');throw e}}};
}

/* The wording of the copy's question the app asks today. */
const SYNC_V=/CONSENT_V=\{sync:'(\d+)'/.exec(fs.readFileSync(path.join(ROOT,'public','js','data','consent.js'),'utf8'))[1];

let worker=null, below=null;
/* {gate:false}: the same Worker with the one 18+ check at its door taken out (worker/router.js ageGate), so that the limits
   under it, which no request can reach through it any more, still answer a test. Only in this process, never in the code. */
const DOOR='ageGate: (env, me) => ageGate(env, me.id, stateProfile),';
async function ungated(){
  require('module').registerHooks({load(url,ctx,next){
    const r=next(url,ctx); if(!url.endsWith('/worker/index.js?ungated'))return r;
    const s=typeof r.source==="string"?r.source:Buffer.from(r.source).toString("utf8"); if(s.split(DOOR).length!==2)throw new Error('the 18+ check is not where the harness knows it (worker/index.js ROUTER_HOOKS)');
    return Object.assign({},r,{source:s.replace(DOOR,"ageGate: () => '',")});
  }});
  return (await import(require('url').pathToFileURL(path.join(ROOT,'worker','index.js')).href+'?ungated')).default;
}
const DOWN=async()=>{throw new Error('network unavailable in tests')};
let NET=DOWN;
async function boot(opts){
  /* No provider is reachable from a test: the network is down, unless a test
     stands one in with opts.net(url, init) → Response. */
  NET=(opts&&opts.net)||DOWN;
  if(!worker){
    globalThis.fetch=(...a)=>NET(...a);
    worker=(await import(path.join(ROOT,'worker','index.js'))).default;
  }
  if(opts&&opts.gate===false&&!below)below=await ungated();
  const serve=opts&&opts.gate===false?below:worker;
  const DB=d1(opts&&opts.schema);
  const env=Object.assign({DB,ASSETS:{fetch:()=>new Response('asset')}},(opts&&opts.env)||{});
  const waits=[];
  const ctx={waitUntil:p=>waits.push(Promise.resolve(p).catch(()=>{}))};
  let n=0;
  /* A real account: a users row and a session whose token is only stored hashed.
     It has said yes to both consents (worker/consent.js) — the account every
     test before them stood for, which kept a copy and used AI. A test about
     the consents themselves passes {consent:false}. The rows are written the
     way the consent route writes them (schema.sql's own table), the copy's under its current wording
     (CONSENT_V.sync, data/consent.js), which asks nothing again; {syncV:'1'} is a yes to an older one. */
  function user(handle,name,o){
    const id='u'+(++n), token=crypto.randomBytes(32).toString('hex');
    DB.db.prepare('INSERT INTO users (id,email,handle,name,created_at) VALUES (?,?,?,?,?)')
      .run(id,handle+'@example.no',handle,name||handle,1);
    DB.db.prepare('INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)')
      .run(crypto.createHash('sha256').update(token).digest('hex'),id,1,Date.now()+1e10);
    if(!(o&&o.consent===false))['sync','ai'].forEach(k=>DB.db.prepare('INSERT INTO consents (user_id,kind,granted,at,v) VALUES (?,?,1,1,?)').run(id,k,k==='sync'?String((o&&o.syncV)||SYNC_V):'1'));
    /* ... and is an adult on record (worker/age.js: the app is 18+). A test about age passes {born:2009} or {bday:'2009-05-01'}, or
       {age:false} for an account that never answered. */
    if(!(o&&o.age===false)){
      const bday=o&&o.bday||null, born=bday?+bday.slice(0,4):(o&&o.born)||1990;
      DB.db.prepare('INSERT INTO account_age (user_id,decl,born,bday,at) VALUES (?,?,?,?,1)').run(id,o&&o.decl===0?0:1,born,bday);
    }
    return{id,handle,token};
  }
  /* body: an object is sent as JSON; a string is sent as it is, so a
     caller can send "null", "[]", a half-written object or nothing. */
  async function call(method,p,body,who,headers){
    const h=Object.assign({},headers||{});
    if(who)h.authorization='Bearer '+who.token;
    const init={method,headers:h};
    if(body!==undefined){init.body=typeof body==='string'?body:JSON.stringify(body);
      if(!h['content-type'])h['content-type']='application/json'}
    /* Cloudflare's own reading of the connection (request.cf), which a Request made here has not: headers {cf:{country}} */
    const cf=h.cf;delete h.cf;
    const req=new Request('https://overhuman.app/api/'+p,init);if(cf)Object.defineProperty(req,'cf',{value:cf});
    const res=await serve.fetch(req,env,ctx);
    let data=null;const text=await res.text();try{data=JSON.parse(text)}catch(e){data=text}
    return{status:res.status,data,headers:res.headers};
  }
  /* Signing in as the app does: a new address answers {fresh, key}, and the account is made with the date of birth
     (POST auth/new). `res` is that first answer; what comes back is the session, or the refusal. */
  async function join(res,bday,headers){
    res=await res; if(!res.data||!res.data.fresh)return res;
    return call('POST','auth/new',{key:res.data.key,bday:bday||'1990-05-01'},null,headers);
  }
  /* The owner (worker/admin.js roleOf): an account like any other whose made-up
     id the stand's OWNER_USER_ID secret then holds — what `wrangler secret put
     OWNER_USER_ID` does in production. */
  function owner(handle,name,o){const u=user(handle,name,o);env.OWNER_USER_ID=u.id;return u}
  return{env,DB,user,owner,call,join,settle:()=>Promise.all(waits),fetchRaw:(req)=>serve.fetch(req,env,ctx)};
}

module.exports={boot,d1,ROOT,SYNC_V};
