/* The pause while the database moves to another Cloudflare account (worker/index.js MOVE_PAUSE, SETUP.md section 6):
   a record written to the old database after it was copied is lost, and a reminder sent by both accounts comes twice.
   The real Worker over the real schema (test/worker-harness.js).   node test/move-pause.test.js */
process.removeAllListeners('warning');
const path=require('path');
const {boot,ROOT}=require('./worker-harness');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
/* Counts every statement sent to the database. */
function watch(S){let n=0;const P=S.DB.prepare,B=S.DB.batch;
  S.DB.prepare=(...a)=>{n++;return P.apply(S.DB,a)};if(B)S.DB.batch=(...a)=>{n++;return B.apply(S.DB,a)};return()=>n}
(async()=>{
  const S=await boot(), u=S.user('ana'), body={base:0,enc:'json',data:'{"settings":{}}'};
  const rows=()=>S.DB.db.prepare('SELECT COUNT(*) n FROM user_state_rev').get().n;
  const worker=(await import(path.join(ROOT,'worker','index.js'))).default;
  const sent=watch(S);
  await t('on pause nothing a phone sends reaches the database, and the answer is an empty 503',async()=>{
    S.env.MOVE_PAUSE='1';
    for(const [m,p,b] of [['POST','state',body],['GET','state'],['POST','garmin/webhook',{}],['GET','no-such-path']]){
      const r=await S.call(m,p,b,u);
      is([r.status,r.data,r.headers.get('retry-after')],[503,'','300'],m+' '+p);
    }
    for(const p of ['/login?t=x','/mcp','/oauth/token','/.well-known/oauth-authorization-server'])
      is((await S.fetchRaw(new Request('https://overhuman.app'+p))).status,503,p);
    is(sent(),0,'statements sent:');
  });
  await t('on pause the page itself still opens, with its security headers',async()=>{
    const r=await S.fetchRaw(new Request('https://overhuman.app/'));
    is([r.status,await r.text(),!!r.headers.get('content-security-policy')],[200,'asset',true]); is(sent(),0);
  });
  await t('on pause the reminders do not run',async()=>{
    const w=[];await worker.scheduled({},S.env,{waitUntil:p=>w.push(p)});
    is([w.length,sent()],[0,0]);
  });
  await t('off pause (the secret gone, empty or 0) the same record is kept',async()=>{
    for(const v of ['0','',undefined]){
      if(v===undefined)delete S.env.MOVE_PAUSE;else S.env.MOVE_PAUSE=v;
      is((await S.call('GET','state',undefined,u)).status,200,'MOVE_PAUSE='+v);
    }
    const r=await S.call('POST','state',body,u);
    is(r.status,200,JSON.stringify(r.data)); is(rows(),1,'the state of one person:');
    const w=[];await worker.scheduled({},S.env,{waitUntil:p=>w.push(Promise.resolve(p).catch(()=>{}))});
    is(w.length>0,true,'the reminders run again'); await Promise.all(w);
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
