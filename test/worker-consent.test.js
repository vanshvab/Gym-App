/* The consents the account keeps (worker/consent.js; legal R3, App Store
   5.1.2(i)) — against the real Worker and the real schema.

   Expected, from the agreed behaviour (not read off the code):
     - an account starts with no answer: {sync:null, ai:null, bodyai:null, plan:null};
     - without `sync` the server stores no copy (403 consent.sync); with it,
       it does; withdrawing it deletes the copy in the same step;
     - without `ai` nothing reaches an AI provider — not one request leaves —
       and the feature is told {off, reason:'consent'}; with it, the request goes;
     - bad input is 400, no session is 401, and the answers go with the account.

     node test/worker-consent.test.js                                         */
const {boot}=require('./worker-harness');

let pass=0,fail=0;const T=[];
const t=(n,f)=>T.push([n,f]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const STATE={base:0,enc:'json',data:JSON.stringify({sessions:[{id:'s1',date:'2026-12-08'}]})};

t('a new account has neither answer',async()=>{
  const W=await boot(), a=W.user('anna','Anna',{consent:false});
  is((await W.call('GET','consents',undefined,a)).data,{sync:null,ai:null,bodyai:null,plan:null});
});

t('no copy is kept without the sync consent; with it, it is; withdrawn, it is deleted',async()=>{
  const W=await boot(), a=W.user('anna','Anna',{consent:false});
  const r0=await W.call('POST','state',STATE,a);
  is([r0.status,r0.data.error],[403,'consent.sync']);
  is(W.DB.db.prepare('SELECT COUNT(*) n FROM user_state').get().n,0,'a copy was stored anyway');
  const g=await W.call('POST','consents',{kind:'sync',granted:true,v:'1'},a);
  is([g.status,g.data.kind,g.data.granted,g.data.v],[200,'sync',true,'1']);
  ok(g.data.at>0,'no time on the answer');
  is((await W.call('POST','state',STATE,a)).status,200);
  ok(W.DB.db.prepare('SELECT COUNT(*) n FROM user_state_parts WHERE user_id=?').get(a.id).n>0,'nothing stored with consent');
  is((await W.call('POST','consents',{kind:'sync',granted:false,v:'1'},a)).data.granted,false);
  is(['user_state','user_state_parts','user_state_rev'].map(x=>W.DB.db.prepare('SELECT COUNT(*) n FROM '+x+' WHERE user_id=?').get(a.id).n),[0,0,0],'the copy outlived the withdrawal');
  is((await W.call('GET','state',undefined,a)).data.rev||0,0);
  is((await W.call('POST','state',STATE,a)).status,403,'a withdrawn consent still lets a copy in');
  const c=(await W.call('GET','consents',undefined,a)).data;
  is([c.sync.granted,c.ai],[false,null]);
});

t('nothing reaches an AI provider without the ai consent; with it the request goes',async()=>{
  let out=0;
  const net=async(url)=>{out++;
    if(/anthropic/.test(String(url)))return new Response(JSON.stringify({content:[{type:'text',text:'{"status":"supplement","evidence":"strong","what":"An amino acid derivative stored in muscle.","side":[]}'}],usage:{input_tokens:10,output_tokens:10}}),{status:200,headers:{'content-type':'application/json'}});
    throw new Error('network unavailable in tests')};
  const W=await boot({net,env:{AI_IMPORT_KEY:'sk-test',AI_IMPORT_MODEL:'claude-haiku-5-5',AI_PROVIDERS:'claude'}});
  const a=W.user('anna','Anna',{consent:false});
  const r0=await W.call('POST','ai/supp-lookup',{name:'Kreatin monohydrat'},a);
  is(out,0,'a request left for an AI provider without consent');
  ok(r0.data&&r0.data.off&&r0.data.reason==='consent','not told why: '+JSON.stringify(r0.data));
  await W.call('POST','consents',{kind:'ai',granted:true},a);
  await W.call('POST','ai/supp-lookup',{name:'Kreatin monohydrat'},a);
  ok(out>0,'with consent nothing was asked');
});

t('bad answers are refused; no session is 401',async()=>{
  const W=await boot(), a=W.user('anna','Anna',{consent:false});
  is((await W.call('POST','consents',{kind:'ads',granted:true},a)).data.error,'consent.kind');
  is((await W.call('POST','consents',{kind:'ai',granted:'yes'},a)).data.error,'consent.granted');
  is((await W.call('POST','consents',{kind:'ai'},a)).data.error,'consent.granted');
  is((await W.call('POST','consents','',a)).status,400);
  is((await W.call('POST','consents','[]',a)).status,400);
  is((await W.call('GET','consents')).status,401);
  is((await W.call('POST','consents',{kind:'ai',granted:true})).status,401);
  is(W.DB.db.prepare('SELECT COUNT(*) n FROM consents').get().n,0,'something was stored');
});

t('one person\'s answer is not another\'s',async()=>{
  const W=await boot(), a=W.user('anna','Anna',{consent:false}), b=W.user('bjorn','Bjorn',{consent:false});
  await W.call('POST','consents',{kind:'sync',granted:true},a);
  is((await W.call('GET','consents',undefined,b)).data,{sync:null,ai:null,bodyai:null,plan:null});
  is((await W.call('POST','state',STATE,b)).status,403);
});

(async()=>{
  for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail?1:0);
})();
