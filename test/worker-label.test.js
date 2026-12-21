/* The label route on the real worker: POST /api/food/label

   Claude Haiku reads the label, in Anthropic's documented image format; the
   read is reserved, counted and cached; nothing else reads labels (no
   Workers AI: AI requests go only to Anthropic). `step` 2, which a phone with the older script still sends, is
   the same question and is answered from the same cache entry. Anthropic is
   replaced by a fake that answers in its own envelope and fails the way it
   does (429, 5xx, a hang). The models' real answers on Ivan's photos are in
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
/* Claude's settings, with a stray key and model for a provider the code does
   not know named second in the order: the route must send it nothing. */
const ENV={AI_IMPORT_KEY:'sk-claude',AI_IMPORT_MODEL:'claude-haiku-5-5',OTHER_API_KEY:'sk-other',OTHER_MODEL:'other-model',AI_PROVIDERS:'claude,other'};

/* A provider fake: plan[who] is a reply text, a status number, or 'hang'.
   Any host but Anthropic is 'other' and is seen, so a stray request shows. */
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
    /* An error in Anthropic's documented envelope {"type":"error","error":{"type","message"}}. */
    if(p&&typeof p==='object')return new Response(JSON.stringify({type:'error',error:{type:p.type,message:p.message}}),{status:p.status,headers:{'content-type':'application/json'}});
    const env={content:[{type:'text',text:p}],usage:{input_tokens:1700,output_tokens:300}};
    return new Response(JSON.stringify(env),{status:200,headers:{'content-type':'application/json'}});
  };
}

t('AI fallback sent the request to a host other than Anthropic',async()=>{
  /* Every step goes to Anthropic, even with another provider's key and model
     in the settings, and when Claude is down nothing is sent on to anyone. */
  for(const step of [1,2]){
    const seen=[];const W=await boot({net:net({claude:ANSWER},seen),env:ENV}),me=W.user('ivan');
    const r=await W.call('POST','food/label',{image:IMG,step},me);
    is([r.data.provider,r.data.model,r.data.text],['claude','claude-haiku-5-5',ANSWER],'step '+step+': ');
    is(seen.map(s=>s.who),['claude'],'step '+step+': one call, to Anthropic only');
  }
  for(const bad of [503,429,'hang']){
    const seen=[];const W=await boot({net:net({claude:bad},seen),env:ENV}),me=W.user('ivan');
    const r=await W.call('POST','food/label',{image:IMG,step:1},me);
    is(r.data.off,true,String(bad));
    /* A bad minute (503, 429) hands the read once to the backup model at
       Anthropic (Haiku → Sonnet, worker/index.js AI_FALLBACK); our own
       deadline does not. Nothing ever goes to another host. */
    is(seen.map(s=>s.who+':'+s.body.model),bad==='hang'?['claude:claude-haiku-5-5']:['claude:claude-haiku-5-5','claude:claude-sonnet-5-5'],'Claude '+bad+', and nobody but Claude after it: ');
  }
});
t('the read asks Claude with an Anthropic base64 image block',async()=>{
  const seen=[];const W=await boot({net:net({claude:ANSWER},seen),env:ENV}),me=W.user('ivan');
  const r=await W.call('POST','food/label',{image:IMG,step:1},me);
  is([r.data.provider,r.data.model],['claude','claude-haiku-5-5']);
  const c=seen[0].body.messages[0].content;
  const img=c.find(x=>x.type==='image');
  is(img.source,{type:'base64',media_type:'image/jpeg',data:Buffer.from('a label photo').toString('base64')});
  ok(c.some(x=>x.type==='text'&&/ROW SHIFT/.test(x.text)&&/per100/.test(x.text)),'the strict prompt with the row-shift rule');
  is(seen[0].headers['anthropic-version'],'2023-06-01');
  ok(!('temperature' in seen[0].body)&&!('top_p' in seen[0].body)&&!('top_k' in seen[0].body),'no sampling parameter: Haiku 5.5 refuses them');
  is(r.data.text,ANSWER,'read, not refused');
});
t('nothing else is asked: no Workers AI, even when its binding is there',async()=>{
  let ran=0;const seen=[];
  const W=await boot({net:net({claude:ANSWER},seen),env:Object.assign({AI:{run:async()=>{ran++;return{response:'Energy 100 kcal'}}}},ENV)}),me=W.user('ivan');
  await W.call('POST','food/label',{image:IMG,step:1},me);
  is(ran,0);
});
t('a provider that is down or rate-limited gives {off:"down"} and costs nothing',async()=>{
  for(const bad of [503,429]){
    const seen=[];const W=await boot({net:net({claude:bad},seen),env:ENV}),me=W.user('ivan');
    const r=await W.call('POST','food/label',{image:IMG,step:1},me);
    is([r.data.off,r.data.reason,r.data.provider,r.data.status],[true,'down','claude',bad],String(bad));
    is(W.DB.db.prepare('SELECT COUNT(*) n FROM ai_calls').get().n,0,'released, not counted: '+bad);
  }
});
/* A call cut at our deadline was sent, and the provider bills it as a rule:
   it is counted at its reservation. Claude Haiku 5.5 is $0.10 in and $0.50
   out per 1M tokens; the reservation is at least the picture (1 600 tokens
   in) and the 700 tokens asked for: 0.0016 × 0.10 + 0.0007 × 0.50
   = $0.00016 + $0.00035 = $0.00051, plus the prompt's own tokens. */
t('a label read that times out is counted at its estimate, not released',async()=>{
  const seen=[];const W=await boot({net:net({claude:'hang'},seen),env:ENV}),me=W.user('ivan');
  const r=await W.call('POST','food/label',{image:IMG,step:1},me);
  is([r.data.off,r.data.reason,r.data.provider,r.data.status],[true,'slow','claude',0]);
  const rows=W.DB.db.prepare('SELECT provider,model,tok_in,tok_out,usd FROM ai_calls').all();
  is(rows.length,1,'a timed-out call left no row');
  is([rows[0].provider,rows[0].model,rows[0].tok_in,rows[0].tok_out],['claude','claude-haiku-5-5',0,0]);
  ok(rows[0].usd>=0.00051&&rows[0].usd<0.01,'counted at '+rows[0].usd);
});
t('a read is cached by the picture: the same photo again, or an older phone\'s step 2, costs nothing',async()=>{
  const seen=[];const W=await boot({net:net({claude:ANSWER},seen),env:ENV}),me=W.user('ivan');
  await W.call('POST','food/label',{image:IMG,step:1},me);
  const again=await W.call('POST','food/label',{image:IMG,step:1},me);
  is(again.data.cached,true); is(seen.length,1,'step 1 answered from the cache');
  const two=await W.call('POST','food/label',{image:IMG,step:2},me);
  is([two.data.cached,two.data.text],[true,ANSWER]); is(seen.length,1,'step 2 is the same question, answered from the cache');
  is(W.DB.db.prepare("SELECT COUNT(*) n FROM ai_calls WHERE kind='label'").get().n,1,'one real call counted');
  /* 1 700 in × $0.10 + 300 out × $0.50 per 1M = $0.00017 + $0.00015 = $0.00032 */
  const row=W.DB.db.prepare("SELECT provider,model,tok_in,tok_out,usd FROM ai_calls WHERE kind='label'").get();
  is([row.provider,row.model,row.tok_in,row.tok_out],['claude','claude-haiku-5-5',1700,300]); ok(Math.abs(row.usd-0.00032)<1e-9,'its cost is on the ledger: '+row.usd);
});
t('an answer that is not the asked-for JSON is returned but not cached',async()=>{
  const seen=[];const W=await boot({net:net({claude:'I cannot see a table here.'},seen),env:ENV}),me=W.user('ivan');
  await W.call('POST','food/label',{image:IMG,step:1},me);
  await W.call('POST','food/label',{image:IMG,step:1},me);
  is(seen.length,2,'asked again: a refusal is not kept for a month');
});
t('bad input is 400 before any money is spent; no session is 401',async()=>{
  const seen=[];const W=await boot({net:net({claude:ANSWER},seen),env:ENV}),me=W.user('ivan');
  is((await W.call('POST','food/label',{image:IMG,step:1})).status,401);
  is((await W.call('POST','food/label',{image:'http://x/y.jpg',step:1},me)).status,400);
  is((await W.call('POST','food/label',{image:'data:image/gif;base64,AAAA',step:1},me)).status,400);
  is((await W.call('POST','food/label',{image:IMG,step:3},me)).status,400);
  is((await W.call('POST','food/label',{},me)).status,400);
  is(seen.length,0);
});
t('no keys: {off:"unset"}, so the phone says it cannot read labels here',async()=>{
  const seen=[];const W=await boot({net:net({},seen),env:{}}),me=W.user('ivan');
  is((await W.call('POST','food/label',{image:IMG,step:1},me)).data,{off:true,reason:'unset',provider:'claude'});
  /* An unknown provider's key and model alone are no provider at all. */
  const W2=await boot({net:net({},seen),env:{OTHER_API_KEY:'sk-other',OTHER_MODEL:'other-model',AI_PROVIDERS:'other'}});
  is((await W2.call('POST','food/label',{image:IMG,step:1},W2.user('ivan'))).data,{off:true,reason:'unset',provider:'claude'});
  is(seen.length,0,'no request at all');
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
  const seen=[];const W=await boot({net:net({claude:{status:400,type:'invalid_request_error',message:'image input is not supported by this model'}},seen),env:ENV}),me=W.user('ivan');
  const logs=[],keep={log:console.log,warn:console.warn,error:console.error};
  ['log','warn','error'].forEach(k=>{console[k]=(...a)=>logs.push(a.map(String).join(' '))});
  let a,b,W2;
  try{
    a=await W.call('POST','food/label',{image:IMG,step:1},me);
    /* the harness's network is one at a time: the second stand-in is booted after the first call */
    W2=await boot({net:net({claude:{status:401,type:'authentication_error',message:'invalid x-api-key sk-ant-***abcd'}},[]),env:ENV});
    b=await W2.call('POST','food/label',{image:IMG,step:1},W2.user('ivan'));
  }
  finally{Object.assign(console,keep)}
  is([a.data.reason,a.data.provider,a.data.status,a.data.why],['refused','claude',400,'invalid_request_error']);
  is([b.data.reason,b.data.provider,b.data.status,b.data.why],['provider','claude',0,'']);
  const all=JSON.stringify([a.data,b.data])+'\n'+logs.join('\n');
  for(const m of ['not supported','x-api-key','sk-ant'])ok(all.indexOf(m)<0,'the provider\'s message got out: '+m);
  ok(logs.some(l=>/400/.test(l))&&logs.some(l=>/401/.test(l)),'the status is not logged: '+logs.join(' | '));
  is(W.DB.db.prepare("SELECT COUNT(*) n FROM ai_calls WHERE kind='label'").get().n+W2.DB.db.prepare("SELECT COUNT(*) n FROM ai_calls WHERE kind='label'").get().n,0,'a refused call stayed on the ledger');
});
t('an answer wrapped in a sentence still counts and is cached',async()=>{
  const seen=[];const W=await boot({net:net({claude:'Here is the declaration:\n'+ANSWER+'\nHope this helps.'},seen),env:ENV}),me=W.user('ivan');
  await W.call('POST','food/label',{image:IMG,step:2},me);
  const again=await W.call('POST','food/label',{image:IMG,step:2},me);
  is(again.data.cached,true); is(seen.length,1);
});
t('twelve label photos at once (a script, not a hand) pass no more than the burst ceiling',async()=>{
  const seen=[];const W=await boot({net:net({claude:ANSWER},seen),env:Object.assign({},ENV,{AI_BURST_MIN:'4'})}),me=W.user('ivan');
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
  const seen=[];const W=await boot({net:net({claude:ANSWER},seen),env:Object.assign({AI_USER_DAY:'1',AI_STRONG_DAY:'1'},ENV)}),me=W.user('ivan');
  const img=i=>'data:image/png;base64,'+Buffer.from('under '+i).toString('base64');
  const out=[];for(let i=0;i<8;i++)out.push(await W.call('POST','food/label',{image:img(i),step:1},me));
  is(out.filter(r=>r.status===200&&r.data.text).length,8,'all read');
});

(async()=>{
  for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
  console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
})();
