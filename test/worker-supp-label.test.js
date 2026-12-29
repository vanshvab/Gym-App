/* The supplement label route on the real worker: POST /api/ai/supp-label

   Ivan, 20 Dec: «кнопочка, з камерою відсканувати, і AI потім все розставить».
   The photo of a supplement's label goes to Anthropic and
   to no other host, even where another provider's key is in the settings: a
   medicine's label says something about health (privacy.html). The
   body is the picture and nothing else; the call is reserved, counted and
   cached by the picture like the food label's. Providers are the fakes of
   test/worker-label.test.js, answering in Anthropic's own envelope.

     node test/worker-supp-label.test.js
*/
const path=require('path');
const {boot}=require('./worker-harness');
let pass=0,fail=0;
const T=[];const t=(n,f)=>T.push([n,f]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const IMG='data:image/jpeg;base64,'+Buffer.from('a supplement label photo').toString('base64');
const ENV={AI_IMPORT_KEY:'sk-claude',AI_IMPORT_MODEL:'claude-haiku-5-5',OTHER_API_KEY:'sk-other',OTHER_MODEL:'other-model',AI_PROVIDERS:'claude,other'};

/* A provider fake: plan[who] is a reply text, a status number, or 'hang'.
   Any host but Anthropic's is 'other', answers too, and is seen, so a stray
   request shows. */
function net(plan,seen){
  return async(url,opt)=>{
    const who=/^https:\/\/api\.anthropic\.com\//.test(String(url))?'claude':'other';
    const body=opt&&opt.body?JSON.parse(opt.body):null; seen.push({who,body,headers:opt&&opt.headers});
    const p=plan[who];
    /* As the real Claude Haiku 5.5: a non-default temperature, top_p or top_k
       is a 400 invalid_request_error on every request
       (platform.claude.com/docs/en/build-with-claude/thinking). */
    if(who==='claude'&&body&&((('temperature' in body)&&body.temperature!==1)||(('top_p' in body)&&body.top_p!==0.99)||('top_k' in body)||(('temperature' in body)&&('top_p' in body))))
      return new Response(JSON.stringify({type:'error',error:{type:'invalid_request_error',message:'temperature: must be 1 for this model'}}),{status:400,headers:{'content-type':'application/json'}});
    if(p==='hang')return new Promise((_,no)=>{const s=opt&&opt.signal;if(s)s.addEventListener('abort',()=>{const e=new Error('aborted');e.name='AbortError';no(e)})});
    if(typeof p==='number')return new Response('{}',{status:p});
    /* An error in the provider's own documented envelope: Anthropic
       {"type":"error","error":{"type","message"}}, any other host
       {"error":{"message","type","code"}}. */
    if(p&&typeof p==='object')return new Response(JSON.stringify(who==='claude'?{type:'error',error:{type:p.type,message:p.message}}
      :{error:{message:p.message,type:p.type,param:null,code:p.type}}),{status:p.status,headers:{'content-type':'application/json'}});
    const env=who==='claude'?{content:[{type:'text',text:p}],usage:{input_tokens:1700,output_tokens:300}}
      :{choices:[{message:{role:'assistant',content:p}}],usage:{prompt_tokens:1700,completion_tokens:300}};
    return new Response(JSON.stringify(env),{status:200,headers:{'content-type':'application/json'}});
  };
}

const ANSWER=JSON.stringify({name:'Pre-workout Fruit Punch',form:'powder',serving:{amount:1,unit:'scoop',grams:12},servings:30,
  items:[{name:'Caffeine Anhydrous',amount:200,unit:'mg',conf:0.97},{name:'Creatine Monohydrate',amount:1.5,unit:'g',conf:0.4}],conf:{name:0.9,serving:0.95}});

t('the photo goes to Anthropic only, as an image block with the supplement prompt; no other host is asked',async()=>{
  const seen=[];const W=await boot({net:net({claude:ANSWER,other:ANSWER},seen),env:ENV}),me=W.user('ivan');
  const r=await W.call('POST','ai/supp-label',{image:IMG},me);
  is(r.status,200);is([r.data.provider,r.data.model],['claude','claude-haiku-5-5']);is(r.data.text,ANSWER);
  is(seen.map(s=>s.who),['claude']);
  const c=seen[0].body.messages[0].content;
  is(c.find(x=>x.type==='image').source,{type:'base64',media_type:'image/jpeg',data:Buffer.from('a supplement label photo').toString('base64')});
  ok(c.some(x=>x.type==='text'&&/Supplement Facts/.test(x.text)&&/PER ONE SERVING/.test(x.text)&&/Never guess/.test(x.text)),'the strict prompt');
});
t('Claude down: {off:"down"}, and still no other host',async()=>{
  const seen=[];const W=await boot({net:net({claude:503,other:ANSWER},seen),env:ENV}),me=W.user('ivan');
  const r=await W.call('POST','ai/supp-label',{image:IMG},me);
  /* the backup model is Anthropic's too (Haiku → Sonnet, worker/index.js AI_FALLBACK) */
  is([r.data.off,r.data.reason,r.data.provider],[true,'down','claude']);is(seen.map(s=>s.who+':'+s.body.model),['claude:claude-haiku-5-5','claude:claude-sonnet-5-5']);
});
t('cached by the picture: the same photo again costs nothing; counted as kind supplabel',async()=>{
  const seen=[];const W=await boot({net:net({claude:ANSWER},seen),env:ENV}),me=W.user('ivan');
  await W.call('POST','ai/supp-label',{image:IMG},me);
  const again=await W.call('POST','ai/supp-label',{image:IMG},me);
  is(again.data.cached,true);is(seen.length,1);
  is(W.DB.db.prepare("SELECT COUNT(*) n FROM ai_calls WHERE kind='supplabel'").get().n,1);
});
t('an answer with no items list is returned but not cached',async()=>{
  const seen=[];const W=await boot({net:net({claude:'I cannot see a label.'},seen),env:ENV}),me=W.user('ivan');
  await W.call('POST','ai/supp-label',{image:IMG},me);await W.call('POST','ai/supp-label',{image:IMG},me);
  is(seen.length,2);
});
t('bad input is 400 before anything is spent: not a picture, a gif, an extra field riding along; no session is 401',async()=>{
  const seen=[];const W=await boot({net:net({claude:ANSWER},seen),env:ENV}),me=W.user('ivan');
  is((await W.call('POST','ai/supp-label',{image:IMG})).status,401);
  is((await W.call('POST','ai/supp-label',{image:'http://x/y.jpg'},me)).status,400);
  is((await W.call('POST','ai/supp-label',{image:'data:image/gif;base64,AAAA'},me)).status,400);
  is((await W.call('POST','ai/supp-label',{image:IMG,name:'ivan'},me)).status,400);
  is((await W.call('POST','ai/supp-label',{},me)).status,400);
  is(seen.length,0);
});
t('Claude not set up: {off:"unset"} even with another provider ready',async()=>{
  const seen=[];const W=await boot({net:net({other:ANSWER},seen),env:{OTHER_API_KEY:'sk-other',OTHER_MODEL:'other-model',AI_PROVIDERS:'other'}}),me=W.user('ivan');
  const r=await W.call('POST','ai/supp-label',{image:IMG},me);
  is([r.data.off,r.data.reason],[true,'unset']);is(seen.length,0);
});

t('switched off, as it stands: a calm "not available" whatever is sent, no model asked, nothing kept; the phone and the server say the same',async()=>{
  const M=await import(path.join(__dirname,'..','worker','supp-lookup.js')),fs=require('fs');
  const phone=/^const SUPP_AI=\{label:(true|false)\};/m.exec(fs.readFileSync(path.join(__dirname,'..','public','js','domain','supplements.js'),'utf8'));
  is([String(SHIPPED),phone&&phone[1]],['false','false']);
  M.SUPP_AI.label=false;
  try{const seen=[];const W=await boot({net:net({claude:ANSWER,other:ANSWER},seen),env:ENV}),me=W.user('ivan');
    for(const b of [{image:IMG},{},{image:'x'}]){const r=await W.call('POST','ai/supp-label',b,me);is([r.status,r.data.off,r.data.reason],[200,true,'gone'])}
    is((await W.call('POST','ai/supp-label',{image:IMG})).status,401);
    is(seen.length,0);is(W.DB.db.prepare('SELECT COUNT(*) n FROM ai_calls').get().n,0);
  }finally{M.SUPP_AI.label=true}
});
t('the prompt: a medicine is not read, only said to be one; the older answers in the cache are not used',async()=>{
  const M=await import(path.join(__dirname,'..','worker','supp-lookup.js'));
  ok(/medicine/.test(M.SUPP_LABEL_PROMPT)&&/read nothing from it, not even its name/.test(M.SUPP_LABEL_PROMPT)&&!/or a medicine package/.test(M.SUPP_LABEL_PROMPT));
  is(M.SUPP_LABEL_V==='supplabel-1',false);
});
t('an app from before 24 Dec still asks for the look-up of a name: a calm "not available", no model asked, nothing kept',async()=>{
  const seen=[];const W=await boot({net:net({claude:ANSWER},seen),env:ENV}),me=W.user('ivan');
  const r=await W.call('POST','ai/supp-lookup',{name:'Vitamin K2',lang:'en'},me);
  is([r.status,r.data.off,r.data.reason],[200,true,'gone']);is(seen.length,0);
  is(W.DB.db.prepare('SELECT COUNT(*) n FROM ai_calls').get().n,0);
});

let SHIPPED;
(async()=>{
  /* The rest is the reader itself, kept for the day it is switched on (docs/parked/supp-ai.md). */
  const S=(await import(path.join(__dirname,'..','worker','supp-lookup.js'))).SUPP_AI;SHIPPED=S.label;S.label=true;
  for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
  console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
})();
