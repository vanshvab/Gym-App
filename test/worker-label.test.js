/* The label route on the real worker: POST /api/food/label

   Step 1 asks DeepSeek, step 2 asks Claude, each in its own documented
   image format; each step is reserved, counted and cached on its own; nothing
   else reads labels (no Workers AI). The providers are replaced by fakes that
   answer in each API's own envelope — Anthropic's messages reply and the
   OpenAI-style chat completion DeepSeek returns — and fail the way they do
   (429, 5xx, a hang). The models' real answers on Ivan's photos are in
   test/label-golden.test.js.

     node test/worker-label.test.js
*/
const {boot}=require('./worker-harness');
let pass=0,fail=0;
const T=[];const t=(n,f)=>T.push([n,f]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const IMG='data:image/jpeg;base64,'+Buffer.from('a label photo').toString('base64');
const ANSWER=JSON.stringify({basis:'g',per100:{kj:607,kcal:144,fat:4.0,sat:1.0,carbs:0,sugar:0,fiber:null,protein:27,salt:1.0},
  portion:{size:60,unit:'g',values:{kj:364,kcal:86,fat:2.4,sat:0.6,carbs:0,sugar:0,fiber:null,protein:16,salt:0.6}},name:'King Oscar Tunfisk',pack:null,confidence:{}});
const ENV={AI_IMPORT_KEY:'sk-claude',AI_IMPORT_MODEL:'claude-haiku-5-5',DEEPSEEK_API_KEY:'sk-ds',DEEPSEEK_MODEL:'deepseek-flash',AI_PROVIDERS:'claude,deepseek'};

/* A provider fake: plan[who] is a reply text, a status number, or 'hang'. */
function net(plan,seen){
  return async(url,opt)=>{
    const who=/anthropic/.test(String(url))?'claude':/deepseek/.test(String(url))?'deepseek':'other';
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
       {"type":"error","error":{"type","message"}}, DeepSeek/OpenAI
       {"error":{"message","type","code"}}. */
    if(p&&typeof p==='object')return new Response(JSON.stringify(who==='claude'?{type:'error',error:{type:p.type,message:p.message}}
      :{error:{message:p.message,type:p.type,param:null,code:p.type}}),{status:p.status,headers:{'content-type':'application/json'}});
    const env=who==='claude'?{content:[{type:'text',text:p}],usage:{input_tokens:1700,output_tokens:300}}
      :{choices:[{message:{role:'assistant',content:p}}],usage:{prompt_tokens:1700,completion_tokens:300}};
    return new Response(JSON.stringify(env),{status:200,headers:{'content-type':'application/json'}});
  };
}

t('step 1 asks DeepSeek with the picture as an image_url part, and answers with its text',async()=>{
  const seen=[];const W=await boot({net:net({deepseek:ANSWER},seen),env:ENV}),me=W.user('ivan');
  const r=await W.call('POST','food/label',{image:IMG,step:1},me);
  is(r.status,200); is([r.data.provider,r.data.model],['deepseek','deepseek-flash']); is(r.data.text,ANSWER);
  is(seen.map(s=>s.who),['deepseek'],'one call, to DeepSeek only');
  const c=seen[0].body.messages[0].content;
  ok(c.some(x=>x.type==='image_url'&&x.image_url.url===IMG),'the photo as image_url');
  ok(c.some(x=>x.type==='text'&&/ROW SHIFT/.test(x.text)&&/per100/.test(x.text)),'the strict prompt with the row-shift rule');
  is(seen[0].body.temperature,0); is(seen[0].body.response_format,{type:'json_object'});
  /* DeepSeek thinks by default (effort high) and the reasoning spends the 700-token answer and the 25 s:
     the documented switch is {thinking:{type:'disabled'}} (api-docs.deepseek.com/guides/thinking_mode). */
  is(seen[0].body.thinking,{type:'disabled'},'thinking off for a label read');
});
t('step 2 asks Claude with an Anthropic base64 image block',async()=>{
  const seen=[];const W=await boot({net:net({claude:ANSWER},seen),env:ENV}),me=W.user('ivan');
  const r=await W.call('POST','food/label',{image:IMG,step:2},me);
  is([r.data.provider,r.data.model],['claude','claude-haiku-5-5']);
  const img=seen[0].body.messages[0].content.find(x=>x.type==='image');
  is(img.source,{type:'base64',media_type:'image/jpeg',data:Buffer.from('a label photo').toString('base64')});
  is(seen[0].headers['anthropic-version'],'2023-06-01');
  ok(!('temperature' in seen[0].body)&&!('top_p' in seen[0].body)&&!('top_k' in seen[0].body),'no sampling parameter: Haiku 5.5 refuses them');
  is(r.data.text,ANSWER,'read, not refused');
});
t('nothing else is asked: no Workers AI, even when its binding is there',async()=>{
  let ran=0;const seen=[];
  const W=await boot({net:net({deepseek:ANSWER},seen),env:Object.assign({AI:{run:async()=>{ran++;return{response:'Energy 100 kcal'}}}},ENV)}),me=W.user('ivan');
  await W.call('POST','food/label',{image:IMG,step:1},me);
  is(ran,0);
});
t('a provider that is down or rate-limited gives {off:"down"} and costs nothing; the phone then asks step 2',async()=>{
  for(const bad of [503,429]){
    const seen=[];const W=await boot({net:net({deepseek:bad},seen),env:ENV}),me=W.user('ivan');
    const r=await W.call('POST','food/label',{image:IMG,step:1},me);
    is([r.data.off,r.data.reason,r.data.provider,r.data.status],[true,'down','deepseek',bad],String(bad));
    is(W.DB.db.prepare('SELECT COUNT(*) n FROM ai_calls').get().n,0,'released, not counted: '+bad);
  }
});
/* A call cut at our deadline was sent, and the provider bills it as a rule:
   it is counted at its reservation. DeepSeek flash is $0.30 in and $1.20 out
   per 1M tokens; the reservation is at least the picture (1 600 tokens in)
   and the 700 tokens asked for: 0.0016 × 0.30 + 0.0007 × 1.20
   = $0.00048 + $0.00084 = $0.00132, plus the prompt's own tokens. */
t('a label read that times out is counted at its estimate, not released',async()=>{
  const seen=[];const W=await boot({net:net({deepseek:'hang'},seen),env:ENV}),me=W.user('ivan');
  const r=await W.call('POST','food/label',{image:IMG,step:1},me);
  is([r.data.off,r.data.reason,r.data.provider,r.data.status],[true,'slow','deepseek',0]);
  const rows=W.DB.db.prepare('SELECT provider,model,tok_in,tok_out,usd FROM ai_calls').all();
  is(rows.length,1,'a timed-out call left no row');
  is([rows[0].provider,rows[0].model,rows[0].tok_in,rows[0].tok_out],['deepseek','deepseek-flash',0,0]);
  ok(rows[0].usd>=0.00132&&rows[0].usd<0.01,'counted at '+rows[0].usd);
});
t('each step is cached on its own, by the picture: the same photo again costs nothing',async()=>{
  const seen=[];const W=await boot({net:net({deepseek:ANSWER,claude:ANSWER},seen),env:ENV}),me=W.user('ivan');
  await W.call('POST','food/label',{image:IMG,step:1},me);
  const again=await W.call('POST','food/label',{image:IMG,step:1},me);
  is(again.data.cached,true); is(seen.length,1,'step 1 answered from the cache');
  await W.call('POST','food/label',{image:IMG,step:2},me);
  is(seen.map(s=>s.who),['deepseek','claude'],'step 2 is a different question');
  is(W.DB.db.prepare("SELECT COUNT(*) n FROM ai_calls WHERE kind='label'").get().n,2,'two real calls counted');
  const row=W.DB.db.prepare("SELECT provider,model,tok_in,tok_out,usd FROM ai_calls WHERE provider='deepseek'").get();
  is([row.model,row.tok_in,row.tok_out],['deepseek-flash',1700,300]); ok(row.usd>0,'its cost is on the ledger');
});
t('an answer that is not the asked-for JSON is returned but not cached',async()=>{
  const seen=[];const W=await boot({net:net({deepseek:'I cannot see a table here.'},seen),env:ENV}),me=W.user('ivan');
  await W.call('POST','food/label',{image:IMG,step:1},me);
  await W.call('POST','food/label',{image:IMG,step:1},me);
  is(seen.length,2,'asked again: a refusal is not kept for a month');
});
t('bad input is 400 before any money is spent; no session is 401',async()=>{
  const seen=[];const W=await boot({net:net({deepseek:ANSWER},seen),env:ENV}),me=W.user('ivan');
  is((await W.call('POST','food/label',{image:IMG,step:1})).status,401);
  is((await W.call('POST','food/label',{image:'http://x/y.jpg',step:1},me)).status,400);
  is((await W.call('POST','food/label',{image:'data:image/gif;base64,AAAA',step:1},me)).status,400);
  is((await W.call('POST','food/label',{image:IMG,step:3},me)).status,400);
  is((await W.call('POST','food/label',{},me)).status,400);
  is(seen.length,0);
});
t('no keys: {off:"unset"}, so the phone says it cannot read labels here',async()=>{
  const seen=[];const W=await boot({net:net({},seen),env:{}}),me=W.user('ivan');
  is((await W.call('POST','food/label',{image:IMG,step:1},me)).data,{off:true,reason:'unset',provider:'deepseek'});
});
/* What Ivan saw on 7 Dec: a clear label, "the table could not be read", and
   no way to tell why. A provider that refuses the request now says so, with
   its status and its error type (never its message), so the phone can show it.
   Except Claude refusing the ACCOUNT (key, credit, spend limit): that cause
   goes to the owner's letter only (Ivan, 15 Dec: «лише мені, не
   користувачам, бо не професійно»; worker/ai-fault.js), so the phone hears
   'provider' with no status and no text. A 4xx is not billed: neither call
   stays on the ledger — a refusal kept as 'reserved' was 9 Dec's bug. */
t('a provider that refuses (4xx) says who, the status and its error type, never its message on screen or in the log; a refused Claude key says nothing of the cause; neither stays on the ledger',async()=>{
  const seen=[];const W=await boot({net:net({deepseek:{status:400,type:'invalid_request_error',message:'image input is not supported by this model'},
    claude:{status:401,type:'authentication_error',message:'invalid x-api-key sk-ant-***abcd'}},seen),env:ENV}),me=W.user('ivan');
  const logs=[],keep={log:console.log,warn:console.warn,error:console.error};
  ['log','warn','error'].forEach(k=>{console[k]=(...a)=>logs.push(a.map(String).join(' '))});
  let a,b;
  try{a=await W.call('POST','food/label',{image:IMG,step:1},me);b=await W.call('POST','food/label',{image:IMG,step:2},me)}
  finally{Object.assign(console,keep)}
  is([a.data.reason,a.data.provider,a.data.status,a.data.why],['refused','deepseek',400,'invalid_request_error']);
  is([b.data.reason,b.data.provider,b.data.status,b.data.why],['provider','claude',0,'']);
  const all=JSON.stringify([a.data,b.data])+'\n'+logs.join('\n');
  for(const m of ['not supported','x-api-key','sk-ant'])ok(all.indexOf(m)<0,'the provider\'s message got out: '+m);
  ok(logs.some(l=>/400/.test(l))&&logs.some(l=>/401/.test(l)),'the status is not logged: '+logs.join(' | '));
  is(W.DB.db.prepare("SELECT COUNT(*) n FROM ai_calls WHERE kind='label'").get().n,0,'a refused call stayed on the ledger');
});
t('an answer wrapped in a sentence still counts and is cached',async()=>{
  const seen=[];const W=await boot({net:net({claude:'Here is the declaration:\n'+ANSWER+'\nHope this helps.'},seen),env:ENV}),me=W.user('ivan');
  await W.call('POST','food/label',{image:IMG,step:2},me);
  const again=await W.call('POST','food/label',{image:IMG,step:2},me);
  is(again.data.cached,true); is(seen.length,1);
});
t('twelve label photos at once (a script, not a hand) pass no more than the burst ceiling',async()=>{
  const seen=[];const W=await boot({net:net({deepseek:ANSWER},seen),env:Object.assign({},ENV,{AI_BURST_MIN:'4'})}),me=W.user('ivan');
  const img=i=>'data:image/png;base64,'+Buffer.from('label photo '+i).toString('base64');
  const out=await Promise.all(Array.from({length:12},(_,i)=>W.call('POST','food/label',{image:img(i),step:1},me)));
  const read=out.filter(r=>r.status===200&&r.data.text).length, limited=out.filter(r=>r.data&&r.data.reason==='limit').length;
  ok(read<=4,'read no more than the ceiling: '+read); is(read+limited,12);
  is(W.DB.db.prepare('SELECT COUNT(*) n FROM ai_calls WHERE user_id=?').get(me.id).n,read,'the ledger matches');
});
/* Ivan, 7 Dec: a limit is never the reason a label is not read. The cheap
   models carry no daily allowance (row 81), so a day ceiling of 4 and a
   tiny budget turn nothing away below the abuse guard's burst. */
t('label photos under the burst ceiling are all read whatever the day allowance says',async()=>{
  const seen=[];const W=await boot({net:net({deepseek:ANSWER},seen),env:Object.assign({AI_USER_DAY:'1',AI_STRONG_DAY:'1'},ENV)}),me=W.user('ivan');
  const img=i=>'data:image/png;base64,'+Buffer.from('under '+i).toString('base64');
  const out=[];for(let i=0;i<8;i++)out.push(await W.call('POST','food/label',{image:img(i),step:1},me));
  is(out.filter(r=>r.status===200&&r.data.text).length,8,'all read');
});

(async()=>{
  for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
  console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
})();
