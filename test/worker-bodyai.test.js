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
let REPLY=null, DELAY=0; const SENT=[];
const envelope=(text,model)=>({id:'msg_01XFDUDYJgAACzvnptvVoYEL',type:'message',role:'assistant',model:model||'claude-sonnet-5-5',
  content:[{type:'text',text}],stop_reason:'end_turn',stop_sequence:null,usage:{input_tokens:3412,output_tokens:61}});
async function net(url,init){
  if(!/^https:\/\/api\.anthropic\.com\/v1\/messages$/.test(url))throw new Error('unexpected host '+url);
  SENT.push({url,headers:init.headers,body:JSON.parse(init.body)});
  if(DELAY)await new Promise((res,rej)=>{const to=setTimeout(res,DELAY);if(init.signal)init.signal.addEventListener('abort',()=>{clearTimeout(to);const e=new Error('The operation was aborted');e.name='AbortError';rej(e)})});
  /* REPLY may be a list: one answer per call, the last one repeating. */
  const R=Array.isArray(REPLY)?(REPLY.length>1?REPLY.shift():REPLY[0]):REPLY;
  if(R==='timeout'){const e=new Error('The operation was aborted');e.name='AbortError';throw e}
  if(typeof R==='number')return new Response(JSON.stringify({type:'error',error:{type:R===529?'overloaded_error':'invalid_request_error',message:'x'}}),{status:R});
  return new Response(JSON.stringify(envelope(R,JSON.parse(init.body).model)),{status:200,headers:{'content-type':'application/json'}});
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
    is(r.status,200); is(r.data,{refuse:null,lo:14,hi:18,pt:16,confidence:'medium',comparable:null,trend:null,notes:[]});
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
    is(r.data,{refuse:null,lo:13,hi:17,pt:15,confidence:'medium',comparable:true,trend:'leaner',notes:[]});
    is(SENT[SENT.length-1].body.messages[0].content.filter(x=>x.type==='image').length,2);
  });
  /* A check-in is up to three photos in ONE request. Variants of the real JPEG
     (one base64 character changed in the body) tell the photos apart. */
  const VAR=(c)=>JPG.slice(0,3000)+c+JPG.slice(3001);
  const FR=VAR('A'),SI=VAR('B'),BA=VAR('C'),OF=VAR('D'),OS=VAR('E');
  ok([FR,SI,BA,OF,OS].every(x=>x!==JPG&&x.length===JPG.length)&&new Set([FR,SI,BA,OF,OS]).size===5,'variants are not distinct');
  const imgsOf=(s)=>s.body.messages[0].content.filter(x=>x.type==='image').map(x=>x.source.data);
  const textOf=(s)=>s.body.messages[0].content.find(x=>x.type==='text').text;
  const sysOf=(s)=>{const x=s.body.system;return typeof x==='string'?x:Array.isArray(x)?x.map(b=>b.text||'').join('\n'):''};
  const set=(o)=>({consent:true,sex:'f',born:1995,height:168,now:o.now,prev:o.prev});
  await t('a set of three photos is ONE call: front, side, back in that order, named in the prompt, one ledger row',async function(){
    REPLY=GOOD(); const rows=()=>W.DB.db.prepare("SELECT COUNT(*) n FROM ai_calls WHERE kind='bodyfat_photo' AND provider='claude'").get().n;
    const n=SENT.length, before=rows();
    const r=await post(set({now:{back:BA,front:FR,side:SI}}));      // sent in a scrambled key order on purpose
    is([r.status,r.data.lo,r.data.hi],[200,14,18]); is(SENT.length-n,1,'calls to Claude');
    const s=SENT[SENT.length-1]; is(imgsOf(s),[FR,SI,BA]);
    ok(/Image 1: front view\. Image 2: side view\. Image 3: back view\./.test(textOf(s)),textOf(s).slice(0,400));
    ok(/a woman, \d+ years old, 168 cm tall/.test(textOf(s)),'who');
    is(rows()-before,1,'ledger rows for one estimate');
  });
  await t('an earlier set and a new one: earlier photos first, each image named EARLIER or NOW',async function(){
    REPLY=GOOD({comparable:true,trend:'same'});
    const r=await post(set({now:{front:FR,side:SI,back:BA},prev:{front:OF,side:OS}}));
    is([r.data.comparable,r.data.trend],[true,'same']);
    const s=SENT[SENT.length-1]; is(imgsOf(s),[OF,OS,FR,SI,BA]);
    ok(textOf(s).indexOf('Image 1: EARLIER, front view. Image 2: EARLIER, side view. Image 3: NOW, front view. Image 4: NOW, side view. Image 5: NOW, back view.')>=0,textOf(s).slice(0,500));
  });
  await t('a missing angle is simply left out: one side photo goes alone and the prompt says it is a single angle',async function(){
    REPLY=GOOD(); const r=await post(set({now:{side:SI}})); is(r.status,200);
    const s=SENT[SENT.length-1]; is(imgsOf(s),[SI]); ok(/single angle/.test(textOf(s))&&/Image 1: side view\./.test(textOf(s)),textOf(s).slice(0,300));
  });
  await t('a bad set is a 400 with a code, never a call: an unknown angle, an empty set, a PNG or a broken photo inside a set',async function(){
    const n=SENT.length;
    for(const [b,code] of [[set({now:{top:FR}}),'bodyai.body'],[set({now:{}}),'bodyai.photo'],[set({now:{front:PNG}}),'bodyai.photo'],
        [set({now:{front:FR,side:'%%%'}}),'bodyai.photo'],[set({now:{front:FR},prev:{}}),'bodyai.photo'],[set({now:{front:FR},prev:{back:PNG}}),'bodyai.photo'],
        [set({now:'x'.repeat(10)}),'bodyai.body'],[set({now:[FR]}),'bodyai.photo']]){
      const r=await post(b); is([r.status,r.data.error],[400,code],JSON.stringify(b).slice(0,60));
    }
    is(SENT.length,n,'a refused request reached Claude');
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
  const rows=()=>W.DB.db.prepare("SELECT COUNT(*) n FROM ai_calls WHERE kind='bodyfat_photo'").get().n;
  const lastRow=()=>W.DB.db.prepare("SELECT model,tok_in,tok_out,usd,tier,provider FROM ai_calls WHERE kind='bodyfat_photo' ORDER BY created_at DESC, rowid DESC LIMIT 1").get();
  /* Each attempt was answered, so each was paid for. Published prices per 1M
     tokens: Sonnet $2 in, $10 out; Opus $10 in, $50 out. Every reply here is
     3412 in and 61 out:
       Sonnet 0.003412 × 2 + 0.000061 × 10 = 0.006824 + 0.00061 = 0.007434
       Opus   0.003412 × 10 + 0.000061 × 50 = 0.03412 + 0.00305 = 0.03717
       two Sonnet and one Opus = 0.014868 + 0.03717 = $0.052038 */
  await t('a reply that is never the shape asked for, from any of the three attempts: "unclear", never shown, and the three paid attempts are ONE ledger row with their cost',async function(){
    for(const x of ['You look lean, about 15%.',GOOD({range_low:10,range_high:30}),GOOD({confidence:'sure'}),'{"refuse":"ugly"}',GOOD({range_low:null})]){
      REPLY=x; const n=SENT.length, before=rows(); const r=await post(req());
      is(r.data,{off:true,reason:'bodyai.unclear'},x.slice(0,30)); is(SENT.length-n,3,'attempts: sonnet, sonnet again, opus');
      is(rows()-before,1,'the paid attempts left no row');
      const row=lastRow(); is([row.provider,row.model,row.tok_in,row.tok_out,row.tier],['claude','claude-opus-5-5',3*3412,3*61,'failed']);
      ok(Math.abs(row.usd-0.052038)<1e-9,'cost '+row.usd);
    }
  });
  await t('a ```json fence or a sentence around the object is read; a range a point past the ends is pulled back, not thrown away',async function(){
    REPLY='```json\n'+GOOD()+'\n```'; is((await post(req())).data.lo,14);
    REPLY='Here is my estimate: '+GOOD({range_low:15,range_high:19})+' Hope it helps.'; is((await post(req())).data.lo,15);
    REPLY=GOOD({range_low:2,range_high:6}); const r=await post(req()); is([r.data.lo,r.data.hi],[3,7],'2–6 → 3–6 → widened to four points from 3');
  });
  await t('an unreadable first answer: the same model is asked again, told why, and the estimate is ONE ledger row with the tokens of both',async function(){
    REPLY=['Sorry, I cannot tell.',GOOD({range_low:12,range_high:16})]; const n=SENT.length, before=rows();
    const r=await post(req()); is([r.status,r.data.lo,r.data.hi],[200,12,16]); is(SENT.length-n,2);
    is(SENT[n].body.model,'claude-sonnet-5-5'); is(SENT[n+1].body.model,'claude-sonnet-5-5');
    ok(!/previous answer could not be used/.test(textOf(SENT[n])),'the first prompt already carries the retry note');
    ok(/previous answer could not be used \(it was not a JSON object\)/.test(textOf(SENT[n+1])),textOf(SENT[n+1]).slice(-300));
    is(rows()-before,1,'ledger rows'); const row=lastRow(); is([row.tok_in,row.tok_out],[6824,122],'3412+3412 in, 61+61 out');
  });
  await t('two unreadable answers: the stronger model gets the photos, and is the one that is written down',async function(){
    REPLY=['no','still no',GOOD({range_low:11,range_high:15})]; const n=SENT.length;
    const r=await post(req()); is([r.data.lo,r.data.hi],[11,15]); is(SENT.length-n,3);
    is(SENT[n+2].body.model,'claude-opus-5-5'); is(lastRow().model,'claude-opus-5-5');
    is(imgsOf(SENT[n+2]),imgsOf(SENT[n]),'the stronger model saw other photos');
  });
  await t('a soft refusal of a normal photo (no_body / not_photo) goes straight to the stronger model, which can estimate',async function(){
    for(const k of ['no_body','not_photo']){
      REPLY=[JSON.stringify({refuse:k,range_low:null,range_high:null}),GOOD({range_low:13,range_high:17})]; const n=SENT.length;
      const r=await post(req()); is([r.data.lo,r.data.hi],[13,17],k); is(SENT.length-n,2); is(SENT[n+1].body.model,'claude-opus-5-5');
    }
    ok(/shirtless|ordinary progress photos/.test(sysOf(SENT[SENT.length-1])+textOf(SENT[SENT.length-1])),'the prompt does not say a bare chest is normal');
  });
  await t('if the stronger model refuses too, the refusal is passed on; minor and several_people are never second-guessed',async function(){
    REPLY=[JSON.stringify({refuse:'no_body'}),JSON.stringify({refuse:'no_body'})]; let n=SENT.length;
    is((await post(req())).data,{refuse:'no_body'}); is(SENT.length-n,2);
    for(const k of ['minor','several_people']){REPLY=JSON.stringify({refuse:k}); n=SENT.length; is((await post(req())).data,{refuse:k}); is(SENT.length-n,1,k)}
  });
  await t('Claude down or overloaded: a reason, never a 500, and the call is not counted',async function(){
    for(const x of [529,500]){
      REPLY=x; const before=W.DB.db.prepare("SELECT COUNT(*) n FROM ai_calls WHERE kind='bodyfat_photo'").get().n;
      const r=await post(req()); is([r.status,r.data.reason],[200,'bodyai.down'],String(x));
      is(W.DB.db.prepare("SELECT COUNT(*) n FROM ai_calls WHERE kind='bodyfat_photo'").get().n,before,'counted a call that never happened');
    }
  });
  /* A timed-out attempt was sent; the provider bills it as a rule. It is
     counted at its estimate (#190's reserve: an image is 1600 tokens, the
     brief and the request with the retry line are a token per 3.5 characters)
     and the 1000 asked for out. One photo, so x = 1600 + ⌈chars / 3.5⌉ in:
       Sonnet x × 2/1M + 0.001 × 10 = 0.000002·x + 0.01
       Opus   x × 10/1M + 0.001 × 50 = 0.00001·x + 0.05
       three attempts timed out: 2 Sonnet + 1 Opus = 0.000014·x + 0.07
     (with the old 600 tokens of text, x = 2200: $0.1008). */
  await t('a body-fat estimate that times out is counted at its estimate, and the person hears "down"',async function(){
    const M=await import('../worker/body-ai.js');
    const chars=M.BODYAI_SYSTEM.length+M.bodyAiPrompt(M.bodyAiBody(req(),new Date().getUTCFullYear()),'x').length;
    const x=1600+Math.ceil(chars/3.5), usd=0.000014*x+0.07;
    ok(chars>9000,'the brief and the request are '+chars+' characters');
    REPLY='timeout'; const n=SENT.length, before=rows();
    const r=await post(req()); is([r.status,r.data.reason],[200,'bodyai.down']); is(SENT.length-n,3);
    is(rows()-before,1,'a timed-out call left no row');
    const row=lastRow(); is([row.tok_in,row.tok_out,row.tier],[0,0,'failed']);
    ok(Math.abs(row.usd-usd)<1e-9,'cost '+row.usd+', expected '+usd);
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
  const W4=await H.boot({net,env:{AI_IMPORT_KEY:'sk-test',AI_STRONG_DAY:'2'}});
  const w=W4.user('unlucky');
  await t('failed estimates do not use up the allowance: three failures, then two good ones still go through',async function(){
    REPLY='nonsense'; for(let i=0;i<3;i++)is((await W4.call('POST','ai/bodyfat-photo',req(),w)).data.reason,'bodyai.unclear');
    REPLY=GOOD(); is((await W4.call('POST','ai/bodyfat-photo',req(),w)).status,200); is((await W4.call('POST','ai/bodyfat-photo',req(),w)).status,200);
    is((await W4.call('POST','ai/bodyfat-photo',req(),w)).status,429);
  });

  /* ---------- the prompt: a specialist's brief, read back by the reader ---------- */
  await t('the brief is a system prompt: role, per-sex reference looks, zones, distortions, honesty about error',async function(){
    REPLY=GOOD(); await post(req()); const sys=sysOf(SENT[SENT.length-1]);
    ok(sys.length>1500,'no real system prompt ('+sys.length+' chars)');
    ok(/body.composition/i.test(sys)&&/progress photos/i.test(sys),'no role');
    ok(/MEN/.test(sys)&&/WOMEN/.test(sys),'no per-sex calibration');
    ok(/vein|vascular/i.test(sys)&&/upper abs|upper-abdominal|top two/i.test(sys)&&/soft|rounded/i.test(sys),'men reference looks missing');
    ok(/8 to 10 points higher/i.test(sys),'women are not shifted against men');
    for(const z of ['abdomen','flanks','lower back','chest','arms','shoulders','thighs','face'])ok(new RegExp(z,'i').test(sys),'zone '+z+' missing');
    for(const x of ['flex','pump','overhead|top light|downward light','wide-angle|wide angle','filter','distance','clothing'])ok(new RegExp(x,'i').test(sys),'distortion '+x+' missing');
    ok(/error|margin/i.test(sys)&&/cannot say|can't say|not possible to say/i.test(sys),'no rule for a change smaller than the error');
    ok(/never.{0,40}(looks|attractive)/i.test(sys),'looks are not ruled out');
    for(const r of ['no_body','several_people','not_photo','minor'])ok(sys.indexOf(r)>=0,'refusal '+r+' lost');
  });
  await t('a comparison asks for comparability first, then change by zone; a single set never mentions an earlier one',async function(){
    REPLY=GOOD(); await post(req()); const one=textOf(SENT[SENT.length-1]);
    REPLY=GOOD({comparable:true,trend:'same'}); await post(req({prev:JPG})); const two=textOf(SENT[SENT.length-1]);
    ok(/comparable/i.test(two)&&/before/i.test(two)&&/zone/i.test(two),'comparison order not asked: '+two.slice(0,200));
    ok(!/EARLIER/.test(one),'a single set talks about an earlier one');
  });
  await t('context travels as numbers: weight, weekly change, waist, neck, abdomen; absurd numbers are dropped',async function(){
    REPLY=GOOD(); await post(req({kg:82.4,kgWeek:-0.45,waist:84,neck:38,abdomen:86}));
    const x=textOf(SENT[SENT.length-1]);
    ok(/82\.4 kg/.test(x)&&/-0\.45 kg per week/.test(x)&&/waist 84 cm/.test(x)&&/neck 38 cm/.test(x)&&/abdomen 86 cm/.test(x),'context missing: '+x);
    ok(/do not (copy|derive)|not copy/i.test(x+sysOf(SENT[SENT.length-1])),'does not say the estimate is visual');
    REPLY=GOOD(); const r=await post(req({kg:5,kgWeek:99,waist:'x',neck:-3,abdomen:900})); is(r.status,200);
    const y=textOf(SENT[SENT.length-1]); ok(!/weight|waist|neck|abdomen/i.test(y.split('Rules')[0]+y.slice(0,0)) || !/ 5 kg|99 kg|900 cm|-3 cm/.test(y),'absurd context reached the model: '+y);
  });
  await t('the answer carries a point inside the range; a point outside, or none, becomes the middle',async function(){
    REPLY=GOOD({point:15.4}); is((await post(req())).data.pt,15.4);
    REPLY=GOOD({point:30}); is((await post(req())).data.pt,16);
    REPLY=GOOD({point:'x'}); is((await post(req())).data.pt,16);
    REPLY=GOOD({range_low:15,range_high:16,point:15.5}); const r=(await post(req())).data; is([r.lo,r.hi,r.pt],[14,18,15.5],'a 1-point range is widened');
  });
  await t('zones come before the range in the schema and are read leniently',async function(){
    REPLY=GOOD({zones:[{z:'abdomen',v:'soft',c:'high'},{z:'flanks',v:'x'},7,null]}); is((await post(req())).status,200);
    REPLY=GOOD({zones:'nonsense'}); is((await post(req())).data.lo,14);
    const txt=sysOf(SENT[SENT.length-1])+textOf(SENT[SENT.length-1]);
    ok(txt.indexOf('"zones"')>=0&&txt.indexOf('"zones"')<txt.indexOf('"range_low"'),'zones are not asked first');
  });
  await t('photo quality per angle turns into the app\'s own tip codes; bad values are dropped',async function(){
    REPLY=GOOD({quality:{front:{light:'dark',frame:'ok',pose:'flexed',background:'busy'},side:{light:'harsh',frame:'close',pose:'tilted'},back:{light:'ok',frame:'partial',pose:'ok',background:'ok'},hand:{light:'dark'}}});
    const r=(await post(req())).data;
    for(const c of ['too_dark','pump_or_flex','busy_background','harsh_light','too_close','tilted','partial_body'])ok(r.notes.indexOf(c)>=0,c+' not derived: '+r.notes);
    is(r.notes.length,new Set(r.notes).size,'duplicates');
    REPLY=GOOD({quality:{front:{light:'spooky',frame:5}}}); is((await post(req())).data.notes,[]);
  });
  await t('tips: only the app\'s codes, at most three, in the order given',async function(){
    REPLY=GOOD({tips:['too_dark','looks_great','tilted','busy_background','blurry']});
    ok((await post(req())).data.notes.indexOf('looks_great')<0,'a made-up code got through');
    REPLY=GOOD({tips:['too_dark','tilted','busy_background','blurry'],notes:[]}); is((await post(req())).data.notes,['too_dark','tilted','busy_background']);
  });
  await t('room to think, and one prompt version for the worker and the app (the cache key)',async function(){
    REPLY=GOOD(); await post(req()); ok(SENT[SENT.length-1].body.max_tokens>=900,'max_tokens '+SENT[SENT.length-1].body.max_tokens);
    const M=await import('../worker/body-ai.js'); const pf=fs.readFileSync(path.join(__dirname,'..','public','js','domain','photofat.js'),'utf8');
    const m=/PF_PROMPT\s*=\s*(\d+)/.exec(pf); ok(m,'the app has no prompt version'); is(+m[1],M.BODYAI.promptV,'worker and app disagree on the prompt version');
  });

  await t('the attempts share one time budget, so the app never gives up on a call the Worker is still paying for',async function(){
    const M=await import('../worker/body-ai.js'), keep={b:M.BODYAI.budget,m:M.BODYAI.minLeft};
    try{
      M.BODYAI.budget=120; M.BODYAI.minLeft=30; DELAY=100; REPLY='no json at all';
      let n=SENT.length, before=rows(); const r=await post(req());
      is(SENT.length-n,1,'a second attempt was started with 20 ms of the budget left'); is(r.data,{off:true,reason:'bodyai.unclear'}); is(rows()-before,1,'the paid attempt was not counted');
      /* an attempt that hangs is cut at what is left of the budget, not at the full 30 s */
      M.BODYAI.budget=100; M.BODYAI.minLeft=10; DELAY=900; n=SENT.length; const t0=Date.now(); const r2=await post(req());
      ok(Date.now()-t0<600,'the hanging attempt ran '+(Date.now()-t0)+' ms'); is(SENT.length-n,1); is(r2.data,{off:true,reason:'bodyai.down'});
      is(rows()-before,2,'the attempt cut at the deadline was not counted');
    }finally{DELAY=0;M.BODYAI.budget=keep.b;M.BODYAI.minLeft=keep.m}
    ok(keep.b>=60000&&keep.b<=80000,'the real budget must leave room under the app\'s 90 s limit: '+keep.b);
  });
  const W2=await H.boot({net,env:{}});
  await t('no key configured: off with a reason, nothing sent',async function(){
    const n=SENT.length; const r=await W2.call('POST','ai/bodyfat-photo',req(),W2.user('x'));
    is(r.data,{off:true,reason:'bodyai.unset'}); is(SENT.length,n);
  });

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
