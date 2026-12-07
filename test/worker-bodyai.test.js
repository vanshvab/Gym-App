/* OVERHUMAN — body fat from photos (worker/body-ai.js), through the real
   Worker over the real schema (test/worker-harness.js).

   Claude is the one thing stood in: the network answers the way the
   Anthropic Messages API does — the same envelope (id, type, role, model,
   content blocks, stop_reason, usage), the same status codes for a refused
   or overloaded request, and an abort for a timeout. What the model SAYS
   inside the envelope is written here per case, since no recorded reply of
   this new prompt exists yet; the first real one from overhuman.app should
   replace the "leaner" reply below (see the report of the commit).

   The photos are real JPEGs (test/fixtures, Chrome's encoder).

     node test/worker-bodyai.test.js                                        */
const fs=require('fs'),path=require('path');
const H=require('./worker-harness.js');

let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const JPG=fs.readFileSync(path.join(__dirname,'fixtures','avatar-256.jpg')).toString('base64');
const PNG=fs.readFileSync(path.join(__dirname,'..','public','icon-180.png')).toString('base64');
const YEAR=new Date().getUTCFullYear();

/* The Messages API, as it answers. */
let REPLY=null; const SENT=[];
const envelope=(text,model)=>({id:'msg_01XFDUDYJgAACzvnptvVoYEL',type:'message',role:'assistant',model:model||'claude-sonnet-5-5',
  content:[{type:'text',text}],stop_reason:'end_turn',stop_sequence:null,usage:{input_tokens:3412,output_tokens:61}});
async function net(url,init){
  if(!/^https:\/\/api\.anthropic\.com\/v1\/messages$/.test(url))throw new Error('unexpected host '+url);
  SENT.push({url,headers:init.headers,body:JSON.parse(init.body)});
  if(REPLY==='timeout'){const e=new Error('The operation was aborted');e.name='AbortError';throw e}
  if(typeof REPLY==='number')return new Response(JSON.stringify({type:'error',error:{type:REPLY===529?'overloaded_error':'invalid_request_error',message:'x'}}),{status:REPLY});
  return new Response(JSON.stringify(envelope(REPLY,JSON.parse(init.body).model)),{status:200,headers:{'content-type':'application/json'}});
}
const GOOD=(o)=>JSON.stringify(Object.assign({refuse:null,range_low:14,range_high:18,confidence:'medium',comparable:null,trend:null,notes:[]},o||{}));

(async function(){
  /* Fifty calls from one account in a few seconds is what a script does; the
     abuse guard (worker/ai-guard.js, test/ai-guard.test.js) would stop them
     after ten. This stand tests the reader, not the guard, so the guard's
     pace limits and the strong allowance are set out of reach here. */
  const W=await H.boot({net,env:{AI_IMPORT_KEY:'sk-test',AI_STRONG_DAY:'1000',AI_BURST_MIN:'1000',AI_BURST_HOUR:'1000'}});
  const ivan=W.user('ivan'), kid=W.user('kid'), one=W.user('one');
  const req=(o)=>Object.assign({consent:true,sex:'m',born:1995,height:181,pose:'front',now:JPG},o||{});
  const post=(b,who)=>W.call('POST','ai/bodyfat-photo',b,who||ivan);

  await t('no session: 401, and nothing is sent anywhere',async function(){
    const n=SENT.length; is((await W.call('POST','ai/bodyfat-photo',req())).status,401); is(SENT.length,n);
  });
  await t('without consent, without a pose, with a PNG or a broken photo: 400 with a code, nothing sent',async function(){
    const n=SENT.length;
    for(const [b,code] of [[req({consent:false}),'bodyai.consent'],[{},'bodyai.consent'],[req({consent:'yes'}),'bodyai.consent'],
      [req({pose:'top'}),'bodyai.body'],[req({sex:''}),'bodyai.body'],[req({born:null}),'bodyai.body'],
      [req({now:PNG}),'bodyai.photo'],[req({now:'%%%'}),'bodyai.photo'],[req({now:JPG.slice(0,100)}),'bodyai.photo'],[req({prev:PNG}),'bodyai.photo']]){
      const r=await post(b); is([r.status,r.data.error],[400,code],JSON.stringify(b).slice(0,50));
    }
    is(SENT.length,n,'a refused request reached Claude');
  });
  await t('under 18 by the year of birth: 403, nothing sent',async function(){
    const n=SENT.length; const r=await post(req({born:YEAR-17}),kid); is([r.status,r.data.error],[403,'bodyai.minor']); is(SENT.length,n);
  });

  await t('one photo: a range and a confidence, no trend; the picture went as an image block to Sonnet, with no personal text',async function(){
    REPLY=GOOD();
    const r=await post(req());
    is(r.status,200); is(r.data,{refuse:null,lo:14,hi:18,confidence:'medium',comparable:null,trend:null,notes:[]});
    const s=SENT[SENT.length-1];
    is(s.body.model,'claude-sonnet-5-5'); is(s.headers['x-api-key'],'sk-test');
    const c=s.body.messages[0].content;
    is(c.filter(x=>x.type==='image').length,1); is(c[0].source,{type:'base64',media_type:'image/jpeg',data:JPG});
    const txt=c.find(x=>x.type==='text').text;
    ok(/a man, \d+ years old, 181 cm tall/.test(txt),'the prompt does not carry sex, age and height: '+txt.slice(0,120));
    ok(!/ivan|@example/i.test(JSON.stringify(s.body)),'account details went to the model');
  });
  await t('two photos: earlier first; comparable and leaner come back as a trend',async function(){
    REPLY=GOOD({comparable:true,trend:'leaner',range_low:13,range_high:17});
    const r=await post(req({prev:JPG}));
    is(r.data,{refuse:null,lo:13,hi:17,confidence:'medium',comparable:true,trend:'leaner',notes:[]});
    is(SENT[SENT.length-1].body.messages[0].content.filter(x=>x.type==='image').length,2);
  });
  await t('not comparable: the trend is "unclear" whatever the model said, and the reasons come as codes',async function(){
    REPLY=GOOD({comparable:false,trend:'leaner',notes:['lighting_differs','pose_differs','looks great','x']});
    const r=await post(req({prev:JPG}));
    is([r.data.comparable,r.data.trend,r.data.notes],[false,'unclear',['lighting_differs','pose_differs']]);
  });
  await t('never one number: a 15–16 answer is widened to four points around its middle',async function(){
    REPLY=GOOD({range_low:15,range_high:16});
    const r=await post(req()); is([r.data.lo,r.data.hi],[14,18],'15.5 ± 2');
  });
  await t('a refusal (no body, several people, a minor) is passed on as its code with no numbers',async function(){
    for(const k of ['no_body','several_people','minor']){REPLY=JSON.stringify({refuse:k,range_low:null,range_high:null});
      const r=await post(req()); is(r.data,{refuse:k});}
  });
  await t('a reply that is not the shape asked for is not shown: prose, out of range, too wide, no confidence',async function(){
    for(const x of ['You look lean, about 15%.',GOOD({range_low:1,range_high:4}),GOOD({range_low:10,range_high:30}),GOOD({confidence:'sure'}),'{"refuse":"ugly"}']){
      REPLY=x; const r=await post(req()); is(r.data,{off:true,reason:'bodyai.shape'},x.slice(0,30));
    }
  });
  await t('Claude down, slow or overloaded: a reason, never a 500, and the call is not counted',async function(){
    for(const x of ['timeout',529,500]){
      REPLY=x; const before=W.DB.db.prepare("SELECT COUNT(*) n FROM ai_calls WHERE kind='bodyfat_photo'").get().n;
      const r=await post(req()); is([r.status,r.data.reason],[200,'bodyai.down'],String(x));
      is(W.DB.db.prepare("SELECT COUNT(*) n FROM ai_calls WHERE kind='bodyfat_photo'").get().n,before,'counted a call that never happened');
    }
  });
  await t('nothing of the photo is kept: no cache row, and the ledger holds only kind, model and tokens',async function(){
    is(W.DB.db.prepare('SELECT COUNT(*) n FROM ai_cache').get().n,0);
    const row=W.DB.db.prepare("SELECT * FROM ai_calls WHERE kind='bodyfat_photo' AND provider='claude' LIMIT 1").get();
    ok(row,'no ledger row'); is([row.model,row.tok_in,row.tok_out],['claude-sonnet-5-5',3412,61]);
    ok(!JSON.stringify(W.DB.db.prepare('SELECT * FROM ai_calls').all()).includes(JPG.slice(0,40)),'the photo is in the ledger');
  });

  /* Sonnet is a strong model, so the call counts against the shared strong
     allowance (AI_STRONG_DAY, generous by default) — no allowance of its own
     any more (Ivan, 7 Dec: "so people do not keep running into it"). */
  const W1=await H.boot({net,env:{AI_IMPORT_KEY:'sk-test'}});
  const u=W1.user('daily');
  await t('a second and a third photo the same day go through: no once-a-day allowance',async function(){
    REPLY=GOOD();
    for(let i=0;i<3;i++)is((await W1.call('POST','ai/bodyfat-photo',req(),u)).status,200,'photo '+(i+1));
  });
  const W3=await H.boot({net,env:{AI_IMPORT_KEY:'sk-test',AI_STRONG_DAY:'2'}});
  const v=W3.user('strong');
  await t('past the strong allowance: 429 bodyai.limit with when, and nothing is sent',async function(){
    REPLY=GOOD();
    is((await W3.call('POST','ai/bodyfat-photo',req(),v)).status,200);
    is((await W3.call('POST','ai/bodyfat-photo',req(),v)).status,200);
    const n=SENT.length; const r=await W3.call('POST','ai/bodyfat-photo',req(),v);
    is([r.status,r.data.error,r.data.limit],[429,'bodyai.limit','strong']); is(SENT.length,n);
    /* the earliest of the two was written seconds ago: free again in ~24 h */
    ok(r.data.retry>23.9*3600*1000&&r.data.retry<=24*3600*1000,'retry '+r.data.retry);
  });
  const W2=await H.boot({net,env:{}});
  await t('no key configured: off with a reason, nothing sent',async function(){
    const n=SENT.length; const r=await W2.call('POST','ai/bodyfat-photo',req(),W2.user('x'));
    is(r.data,{off:true,reason:'bodyai.unset'}); is(SENT.length,n);
  });

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
