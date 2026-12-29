/* The consents the account keeps (worker/consent.js; legal R3, App Store
   5.1.2(i)) — against the real Worker and the real schema.

   Expected, from the agreed behaviour (not read off the code):
     - an account starts with no answer: {sync:null, ai:null, bodyai:null, plan:null, cycle:null,gear:null};
     - the cycle has its own consent (GDPR Art. 9; Ivan and the coordinator, 20 Dec): without it the copy
       is stored without a period, a logged day, the cycle's answers or a tombstone naming one, the rest of
       the state kept — JSON or gzip alike ({left:['cycle']}) — and withdrawing it takes the cycle out of the stored copy
       as a new revision, leaving everything else as it was;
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
  is((await W.call('GET','consents',undefined,a)).data,{sync:null,ai:null,bodyai:null,plan:null,cycle:null,gear:null,safety:null});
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

/* The journal. Expected from GDPR Art. 7(1), not read off the code: a yes, its withdrawal and a second yes under new
   wording are three answers, each still there with its own time and version; a stranger's are not shown; an answer
   written inside a feature's request is one line, however often the feature runs; all of it goes with the account. */
t('every answer stays in the journal: a yes, its withdrawal and a new yes are three lines, the person’s own only',async()=>{
  const W=await boot(), a=W.user('anna','Anna',{consent:false}), b=W.user('bo','Bo',{consent:false});
  const g1=(await W.call('POST','consents',{kind:'ai',granted:true,v:'1'},a)).data;
  const g2=(await W.call('POST','consents',{kind:'ai',granted:false,v:'1'},a)).data;
  const g3=(await W.call('POST','consents',{kind:'ai',granted:true,v:'2'},a)).data;
  await W.call('POST','consents',{kind:'sync',granted:true,v:'4'},b);
  const r=await W.call('GET','consents?log=1',undefined,a);
  is(r.status,200);
  is(r.data.log.map(x=>[x.kind,x.granted,x.v]),[['ai',true,'1'],['ai',false,'1'],['ai',true,'2']]);
  is(r.data.log.map(x=>x.at),[g1.at,g2.at,g3.at],'the journal’s times are not the answers’ own');
  is((await W.call('GET','consents',undefined,a)).data.ai,{granted:true,at:g3.at,v:'2'},'the record no longer holds the latest answer');
  is((await W.call('GET','consents?log=1',undefined,b)).data.log.map(x=>x.kind),['sync'],'another person’s answers were shown');
  is((await W.call('GET','consents?log=1')).status,401);
  is((await W.call('POST','consents',{kind:'nope',granted:true},a)).status,400);
  is(W.DB.db.prepare('SELECT COUNT(*) n FROM consent_log WHERE user_id=?').get(a.id).n,3,'a refused answer was written down');
});

t('a consent given inside a feature’s own request is written down once, and not over an answer on record',async()=>{
  const W=await boot(), a=W.user('anna','Anna',{consent:false});
  const {consentNote}=await import('../worker/consent.js');
  await consentNote(W.env,a.id,'bodyai','1');
  await consentNote(W.env,a.id,'bodyai','1');
  const rows=()=>W.DB.db.prepare("SELECT granted,v FROM consent_log WHERE user_id=? AND kind='bodyai' ORDER BY rowid").all(a.id);
  is(rows(),[{granted:1,v:'1'}]);
  await W.call('POST','consents',{kind:'bodyai',granted:false,v:'1'},a);
  await consentNote(W.env,a.id,'bodyai','1');
  is(rows(),[{granted:1,v:'1'},{granted:0,v:'1'}],'a note was written over a withdrawal');
});

const gz=text=>require('zlib').gzipSync(Buffer.from(text)).toString('base64');
const CYC={sessions:[{id:'s1',date:'2026-12-08'}],cycle:{has:{has:true,at:1},ask:null,periods:[{id:'2026-11-20',date:'2026-11-20',at:1}],days:[{id:'2026-11-21',date:'2026-11-21',flow:2,at:1}]},
  gone:{'cyc:2026-10-01':1,'ses:x':1}};
const stored=(W,a)=>{
  const m=W.DB.db.prepare('SELECT rev,enc FROM user_state WHERE user_id=?').get(a.id);
  const d=W.DB.db.prepare('SELECT data FROM user_state_parts WHERE user_id=? ORDER BY part').all(a.id).map(r=>r.data).join('');
  return {rev:m.rev,o:JSON.parse(m.enc==='gzip64'?require('zlib').gunzipSync(Buffer.from(d,'base64')).toString():d)};
};
t('the cycle stays out of the copy without its own consent; with it, it is kept; withdrawn, it is taken out',async()=>{
  for(const enc of ['json','gzip64']){
    const W=await boot(), a=W.user('anna','Anna',{consent:false});
    const body=(o,base)=>({base:base||0,enc,data:enc==='json'?JSON.stringify(o):gz(JSON.stringify(o))});
    await W.call('POST','consents',{kind:'sync',granted:true,v:'2'},a);
    const EMPTY={has:null,ask:null,periods:[],days:[]}, S=CYC.sessions;
    let rev=0;
    for(const [what,o,want] of [['a period',CYC,{sessions:S,gone:{'ses:x':1}}],
      ['only the stamped answer',{sessions:S,cycle:Object.assign({},EMPTY,{has:{has:true,at:1}})},{sessions:S}],
      ['only a tombstone',{sessions:S,gone:{'cycday:2026-11-21':1}},{sessions:S,gone:{}}]]){
      const r=await W.call('POST','state',body(o,rev),a);
      is([r.status,r.data.rev,r.data.left],[200,++rev,['cycle']],enc+', '+what);
      is(stored(W,a).o,want,enc+', '+what+': the copy');
    }
    const plain=await W.call('POST','state',body({sessions:S,cycle:EMPTY},rev++),a);
    is([plain.status,plain.data.left],[200,undefined],enc+': an empty cycle is nothing of it');
    is((await W.call('POST','state',{base:rev,enc,data:'{"sessions":['},a)).data.error,'consent.state',enc+': a state nobody can read');
    await W.call('POST','consents',{kind:'cycle',granted:true,v:'1'},a);
    const on=await W.call('POST','state',body(CYC,rev++),a);
    is([on.status,on.data.left],[200,undefined],enc+': with the cycle consent');
    is(stored(W,a).o,CYC,enc+': the copy with the consent');
    const off=await W.call('POST','consents',{kind:'cycle',granted:false,v:'1'},a);
    is([off.status,off.data.granted],[200,false]);
    const s=stored(W,a);
    is([s.rev,s.o.cycle,s.o.sessions,s.o.gone],[++rev,undefined,CYC.sessions,{'ses:x':1}],enc+': the copy after the withdrawal');
    is((await W.call('POST','state',body(CYC,rev),a)).data.left,['cycle'],enc+': sent again after the withdrawal');
    is(stored(W,a).o,{sessions:S,gone:{'ses:x':1}},enc+': the copy after it was sent again');
    const c=(await W.call('GET','consents',undefined,a)).data;
    is([c.sync.granted,c.cycle.granted],[true,false]);
  }
});

t('nothing reaches an AI provider without the ai consent; with it the request goes',async()=>{
  let out=0;
  const net=async(url)=>{out++;
    if(/anthropic/.test(String(url)))return new Response(JSON.stringify({content:[{type:'text',text:'{"pick":[{"id":"dips","why":"works the same muscles"}]}'}],usage:{input_tokens:10,output_tokens:10}}),{status:200,headers:{'content-type':'application/json'}});
    throw new Error('network unavailable in tests')};
  const W=await boot({net,env:{AI_IMPORT_KEY:'sk-test',AI_IMPORT_MODEL:'claude-haiku-5-5',AI_PROVIDERS:'claude'}});
  const a=W.user('anna','Anna',{consent:false});
  const r0=await W.call('POST','ai/swap',{from:'bench',lang:'en',cands:[{id:'incline_db',why:['same','eq']},{id:'dips',why:['part']},{id:'pushup',why:['family']}]},a);
  is(out,0,'a request left for an AI provider without consent');
  ok(r0.data&&r0.data.off&&r0.data.reason==='consent','not told why: '+JSON.stringify(r0.data));
  await W.call('POST','consents',{kind:'ai',granted:true},a);
  await W.call('POST','ai/swap',{from:'bench',lang:'en',cands:[{id:'incline_db',why:['same','eq']},{id:'dips',why:['part']},{id:'pushup',why:['family']}]},a);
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
  is((await W.call('GET','consents',undefined,b)).data,{sync:null,ai:null,bodyai:null,plan:null,cycle:null,gear:null,safety:null});
  is((await W.call('POST','state',STATE,b)).status,403);
});

(async()=>{
  for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail?1:0);
})();
