/* OVERHUMAN — POST /api/import/structure on the real Worker (worker/import-ai.js)
   Through the shipped Worker over the real schema (test/worker-harness.js).
   The two providers are stood in at the network, answering in their own
   published envelopes (Anthropic Messages, OpenAI-style chat completions —
   the same shapes test/worker-ai.test.js uses), and what they "say" is the
   real program and the real history in the reader's JSON shape
   (test/import-fixtures.js). The picture sent is a real JPEG from the
   fixtures.

   What is guarded:
     - the order of work: no session 401, a bad body 400, then limits, then a call
     - which model reads what (Ivan's decision): picture → deepseek-flash,
       text → deepseek-v4-pro, and claude-haiku-5-5 when that one fails,
       times out, refuses, or answers with something that does not pass the check
     - pictures go out in each provider's own format
     - an answer is checked before it is returned or cached; a refused one is
       never served from the cache
     - nothing about the keys or the upstream reaches the client

     node test/worker-import.test.js
*/
const fs=require('fs'),path=require('path');
const {boot}=require('./worker-harness.js');
const {PROGRAM,WORKOUTS}=require('./import-fixtures.js');
const JPG='data:image/jpeg;base64,'+fs.readFileSync(path.join(__dirname,'fixtures','avatar-32.jpg')).toString('base64');

let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

/* The stand-in upstreams. PLAN[who] is what that provider does next: a
   string is its reply text, a number an HTTP status, 'timeout' an abort. */
let PLAN={}, CALLS=[];
function net(url,init){
  const who=/anthropic\.com/.test(url)?'claude':(/deepseek\.com/.test(url)?'deepseek':null);
  if(!who)return Promise.reject(new Error('unexpected host '+url));
  const body=JSON.parse(init.body);
  CALLS.push({who,body,headers:init.headers});
  const p=PLAN[who];
  if(p==='timeout'){const e=new Error('aborted');e.name='AbortError';return Promise.reject(e)}
  if(typeof p==='number')return Promise.resolve(new Response('{"error":{"message":"upstream said no"}}',{status:p}));
  /* As the real models behave (both think unless told not to):
     Claude Haiku 5.5 refuses a non-default temperature/top_p/top_k with a 400,
     and runs adaptive thinking when the request does not switch it off; the
     thinking is paid out of max_tokens, and a long read stops on max_tokens
     after a thinking block (empty text under the default display "omitted")
     before any text (platform.claude.com/docs/en/build-with-claude/thinking).
     DeepSeek's thinking mode is on by default; its reasoning arrives as
     reasoning_content, and when it spends max_tokens content is empty and
     finish_reason is "length". */
  if(who==='claude'&&(('temperature' in body&&body.temperature!==1)||('top_p' in body&&body.top_p!==0.99)||'top_k' in body||('temperature' in body&&'top_p' in body)))
    return Promise.resolve(new Response(JSON.stringify({type:'error',error:{type:'invalid_request_error',message:'temperature: must be 1 for this model'}}),{status:400}));
  const thinks=!(body.thinking&&body.thinking.type==='disabled');
  const env=who==='claude'
    ?(thinks?{content:[{type:'thinking',thinking:'',signature:'EqQBCkYIBRgCIkD'}],stop_reason:'max_tokens',usage:{input_tokens:3000,output_tokens:body.max_tokens}}
      :{content:[{type:'text',text:p}],stop_reason:'end_turn',usage:{input_tokens:3000,output_tokens:1500}})
    :(thinks?{choices:[{message:{role:'assistant',content:'',reasoning_content:'The user pasted a program. Let me go through each day...'},finish_reason:'length'}],usage:{prompt_tokens:3000,completion_tokens:body.max_tokens}}
      :{choices:[{message:{role:'assistant',content:p},finish_reason:'stop'}],usage:{prompt_tokens:3000,completion_tokens:1500}});
  return Promise.resolve(new Response(JSON.stringify(env),{status:200,headers:{'content-type':'application/json'}}));
}
const KEYS={AI_IMPORT_KEY:'sk-ant-secret-1',AI_IMPORT_MODEL:'claude-haiku-5-5',DEEPSEEK_API_KEY:'sk-ds-secret-2',DEEPSEEK_MODEL:'deepseek-chat'};
async function stand(env){
  const S=await boot({net,env:Object.assign({},KEYS,env||{})});
  return Object.assign(S,{me:S.user('ivan')});
}
const P=JSON.stringify(PROGRAM), Wk=JSON.stringify(WORKOUTS);

(async()=>{
await t('a program pasted from an AI chat is read, not refused as "the reader\'s answer made no sense"',async()=>{
  /* Ivan, 14 Dec: «Не розпізнає навіть звичайний текст з аі» … «Імпорт має
     працювати бездоганно! Завжди!». Both models spent the 6000-token budget
     thinking and returned no JSON: the route answered {off,reason:'shape'}. */
  const AI_CHAT='Here is your 3-day full-body program:\n\n**Day 1 — Push**\n1. Bench press — 4 x 6-8, RIR 2\n2. Overhead press — 3 x 8-10\n\n**Day 2 — Pull**\n1. Barbell row — 4 x 8\n2. Pull-ups — 3 x AMRAP\n\nRest 2-3 min between sets.';
  for(const first of ['deepseek','claude']){
    const S=await stand(); CALLS=[];
    PLAN=first==='deepseek'?{deepseek:P}:{deepseek:503,claude:P};
    const r=await S.call('POST','import/structure',{kind:'program',text:AI_CHAT},S.me);
    is([r.status,r.data.ok,r.data.reason],[200,true,undefined],first+': ');
    const asked=CALLS.filter(c=>c.who===first)[0].body;
    is(asked.thinking,{type:'disabled'},first+' asked with thinking off: ');
    is(asked.max_tokens,6000,'the cost limit is unchanged: ');
    ok(!('temperature' in asked)||first==='deepseek','no temperature to Claude');
  }
});
await t('no session: 401, and no provider is asked',async()=>{
  const S=await stand(); CALLS=[];
  is((await S.call('POST','import/structure',{text:'Bench 3x8'})).status,401);
  is(CALLS.length,0);
});
await t('a body that is not text or pictures is a bad request, before anything is spent',async()=>{
  const S=await stand(); CALLS=[];
  const bad=[{},{text:''},{text:'   '},{kind:'diary',text:'x'},{text:'x'.repeat(20001)},{text:42},
    {images:[JPG,JPG,JPG,JPG,JPG]},{images:['data:image/gif;base64,R0lGOD']},{images:['http://evil.example/a.jpg']},
    {images:'not a list'},'[1,2]','null','{"text":'];
  for(const b of bad){const r=await S.call('POST','import/structure',b,S.me);is(r.status,400,JSON.stringify(b).slice(0,40)+': ')}
  is(CALLS.length,0,'no upstream call: ');
  is(S.DB.db.prepare('SELECT COUNT(*) n FROM ai_calls').get().n,0,'nothing counted: ');
});
await t('no keys: honestly off, nothing counted',async()=>{
  const S=await stand({AI_IMPORT_KEY:'',DEEPSEEK_API_KEY:''}); CALLS=[];
  const r=await S.call('POST','import/structure',{text:'Bench 3x8'},S.me);
  is([r.status,r.data],[200,{off:true,reason:'unset'}]); is(CALLS.length,0);
});
await t('a picture goes to deepseek-flash, as an image part, asking for JSON',async()=>{
  const S=await stand(); CALLS=[]; PLAN={deepseek:P};
  const r=await S.call('POST','import/structure',{kind:'program',images:[JPG]},S.me);
  is([r.status,r.data.ok,r.data.model],[200,true,'deepseek-flash']);
  is(r.data.value.days.map(d=>d.items.length),[10,7,9,7,8,7],'the real program, checked: ');
  is(r.data.flags,{});
  const c=CALLS[0];
  is([c.who,c.body.model,c.body.response_format],['deepseek','deepseek-flash',{type:'json_object'}]);
  const parts=c.body.messages[0].content;
  is(parts.map(x=>x.type),['text','image_url']); is(parts[1].image_url.url,JPG);
  ok(/Copy, never invent/.test(parts[0].text),'the transcription rules are in the prompt');
});
await t('text goes to deepseek-v4-pro',async()=>{
  const S=await stand(); CALLS=[]; PLAN={deepseek:Wk};
  const r=await S.call('POST','import/structure',{kind:'workouts',text:'29 Mar 2026 Upper\nBench Press (Barbell) 60kg x 10'},S.me);
  is([r.data.ok,r.data.model,CALLS[0].body.model],[true,'deepseek-v4-pro','deepseek-v4-pro']);
  is(typeof CALLS[0].body.messages[0].content,'string','plain text content: ');
  is(r.data.value.kind,'workouts');
});
for(const [what,ds] of [['answers with prose','Sorry, the image is too blurry to read.'],['answers with the wrong kind',Wk],
  ['times out','timeout'],['is down (503)',503],['refuses the picture (400)',400]]){
  await t('deepseek '+what+': claude-haiku-5-5 reads it instead',async()=>{
    const S=await stand(); CALLS=[]; PLAN={deepseek:ds,claude:P};
    const r=await S.call('POST','import/structure',{kind:'program',images:[JPG]},S.me);
    is([r.data.ok,r.data.model],[true,'claude-haiku-5-5']);
    is(CALLS.map(c=>c.who),['deepseek','claude'],'in order, once each: ');
    const cl=CALLS[1].body;
    is(cl.model,'claude-haiku-5-5');
    is(cl.messages[0].content.map(x=>x.type),['image','text'],'Anthropic image block first: ');
    is(cl.messages[0].content[0].source,{type:'base64',media_type:'image/jpeg',data:JPG.split(',')[1]});
    ok(!('response_format' in cl),'no OpenAI-only field sent to Anthropic');
  });
}
await t('when the paid reply was refused, the call still counts — with what both cost',async()=>{
  const S=await stand(); CALLS=[]; PLAN={deepseek:'not json',claude:P};
  await S.call('POST','import/structure',{kind:'program',text:'D1 Bench 3x8'},S.me);
  const row=S.DB.db.prepare('SELECT provider,model,tok_in,tok_out,usd FROM ai_calls').get();
  is([row.provider,row.model,row.tok_in,row.tok_out],['claude','claude-haiku-5-5',6000,3000]);
  /* deepseek-v4-pro 3000×1.32 + 1500×3.96 per M, then haiku 3000×0.10 + 1500×0.50 per M */
  const want=(3000*1.32+1500*3.96+3000*0.10+1500*0.50)/1e6;
  ok(Math.abs(row.usd-want)<1e-9,'usd '+row.usd+' want '+want);
});
await t('both fail the check: off with a reason, nothing cached, next try asks again',async()=>{
  const S=await stand(); CALLS=[]; PLAN={deepseek:'{"kind":"program","days":[{"name":"D1","items":"x"}]',claude:'{"nope":1}'};
  const r=await S.call('POST','import/structure',{kind:'program',text:'D1 Bench 3x8'},S.me);
  is(r.data,{off:true,reason:'shape',limit:null,retry:null});
  is(S.DB.db.prepare('SELECT COUNT(*) n FROM ai_cache').get().n,0,'a refused answer is not cached: ');
  CALLS=[]; PLAN={deepseek:P};
  is((await S.call('POST','import/structure',{kind:'program',text:'D1 Bench 3x8'},S.me)).data.ok,true);
  is(CALLS.length,1);
});
/* A bought guide read in parts (data/program-import.js): most of its pages
   are prose. Reading one is a true answer — no exercises — not a failure:
   it is not sent on to the second model, and the phone hears 'empty'. */
await t('a part with no exercises is "empty": one model asked, not two',async()=>{
  const S=await stand(); CALLS=[]; PLAN={deepseek:'{"kind":"program","name":"","days":[],"unknownText":[]}',claude:P};
  const r=await S.call('POST','import/structure',{kind:'program',text:'Chapter 2. Sleep well and eat enough protein.'},S.me);
  is(r.data,{off:true,reason:'empty'});
  is(CALLS.map(c=>c.who),['deepseek'],'the second model is not asked: ');
  const n=S.DB.db.prepare('SELECT COUNT(*) n FROM ai_calls').get().n;
  is(n,1,'counted once: ');
});
/* "The reader didn't answer" (Ivan, 11 Dec): a 26-page PDF's text went in
   one request and the 400 said nothing the phone could use. Too long now
   has its own code, and the limit with it. */
await t('text past the limit: 400 import.too_long with the limit, nothing spent',async()=>{
  const S=await stand(); CALLS=[];
  const r=await S.call('POST','import/structure',{kind:'auto',text:'Bench 3x8\n'.repeat(4000)},S.me);
  is([r.status,r.data],[400,{error:{code:'import.too_long',max:20000}}]);
  const b=await S.call('POST','import/structure',{kind:'diary',text:'x'},S.me);
  is([b.status,b.data],[400,{error:{code:'import.bad_body'}}],'any other bad body: ');
  is(CALLS.length,0);
});
await t('the same picture twice is one call',async()=>{
  const S=await stand(); CALLS=[]; PLAN={deepseek:P};
  await S.call('POST','import/structure',{kind:'program',images:[JPG]},S.me);
  const r=await S.call('POST','import/structure',{kind:'program',images:[JPG]},S.me);
  is([r.data.ok,r.data.cached,CALLS.length],[true,true,1]);
});
await t('over a ceiling: off with which one and when, no provider asked',async()=>{
  const S=await stand({AI_BURST_MIN:'0'}); CALLS=[]; PLAN={deepseek:P};
  const r=await S.call('POST','import/structure',{text:'D1 Bench 3x8'},S.me);
  is([r.data.off,r.data.reason,r.data.limit,CALLS.length],[true,'limit','burst',0]);
  ok(r.data.retry>0,'with when: '+r.data.retry);
});
await t('no key, no upstream message and no model reply ever reaches the client on failure',async()=>{
  const S=await stand(); CALLS=[]; PLAN={deepseek:401,claude:'Sorry, I cannot help with that.'};
  const r=await S.call('POST','import/structure',{text:'D1 Bench 3x8'},S.me);
  const txt=JSON.stringify(r.data);
  ok(!/sk-|secret|upstream said no|Sorry/.test(txt),'leaked: '+txt);
  is(CALLS[0].headers.authorization,'Bearer sk-ds-secret-2','the key goes only to its own upstream: ');
  is(CALLS[1].headers['x-api-key'],'sk-ant-secret-1');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
})();
