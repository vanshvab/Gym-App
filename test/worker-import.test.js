/* OVERHUMAN — POST /api/import/structure on the real Worker (worker/import-ai.js)
   Through the shipped Worker over the real schema (test/worker-harness.js).
   Anthropic is stood in at the network, answering in its published Messages
   envelope (the same shape test/worker-ai.test.js uses), and what it "says" is the
   real program and the real history in the reader's JSON shape
   (test/import-fixtures.js). The picture sent is a real JPEG from the
   fixtures.

   What is guarded:
     - the order of work: no session 401, a bad body 400, then limits, then a call
     - which model reads it: claude-haiku-5-5, picture or text; AI requests go
       only to Anthropic (Ivan, 20 Dec), so a read that fails, times out, is
       refused or does not pass the check is {off}, and nothing goes elsewhere
     - pictures go out in Anthropic's own format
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

/* The stand-in upstream. PLAN.claude is what it does next: a string is its
   reply text, a number an HTTP status, 'timeout' an abort. A request to any
   other host is recorded as 'other' and refused, so a stray one shows. */
let PLAN={}, CALLS=[];
function net(url,init){
  const who=/^https:\/\/api\.anthropic\.com\//.test(url)?'claude':'other';
  const body=JSON.parse(init.body);
  CALLS.push({who,url,body,headers:init.headers});
  if(who!=='claude')return Promise.reject(new Error('unexpected host '+url));
  const p=PLAN[who];
  if(p==='timeout'){const e=new Error('aborted');e.name='AbortError';return Promise.reject(e)}
  if(typeof p==='number')return Promise.resolve(new Response('{"error":{"message":"upstream said no"}}',{status:p}));
  /* As the real models behave (both think unless told not to):
     Claude Haiku 5.5 refuses a non-default temperature/top_p/top_k with a 400,
     and runs adaptive thinking when the request does not switch it off; the
     thinking is paid out of max_tokens, and a long read stops on max_tokens
     after a thinking block (empty text under the default display "omitted")
     before any text (platform.claude.com/docs/en/build-with-claude/thinking). */
  if(who==='claude'&&(('temperature' in body&&body.temperature!==1)||('top_p' in body&&body.top_p!==0.99)||'top_k' in body||('temperature' in body&&'top_p' in body)))
    return Promise.resolve(new Response(JSON.stringify({type:'error',error:{type:'invalid_request_error',message:'temperature: must be 1 for this model'}}),{status:400}));
  const thinks=!(body.thinking&&body.thinking.type==='disabled');
  const env=thinks?{content:[{type:'thinking',thinking:'',signature:'EqQBCkYIBRgCIkD'}],stop_reason:'max_tokens',usage:{input_tokens:3000,output_tokens:body.max_tokens}}
    :{content:[{type:'text',text:p}],stop_reason:'end_turn',usage:{input_tokens:3000,output_tokens:1500}};
  return Promise.resolve(new Response(JSON.stringify(env),{status:200,headers:{'content-type':'application/json'}}));
}
/* Claude's settings, with a stray key and model for a provider the code does
   not know named second in the order: the route must send it nothing. */
const KEYS={AI_IMPORT_KEY:'sk-ant-secret-1',AI_IMPORT_MODEL:'claude-haiku-5-5',OTHER_API_KEY:'sk-other-secret-2',OTHER_MODEL:'other-model',AI_PROVIDERS:'claude,other'};
async function stand(env){
  const S=await boot({net,env:Object.assign({},KEYS,env||{})});
  return Object.assign(S,{me:S.user('ivan')});
}
const P=JSON.stringify(PROGRAM), Wk=JSON.stringify(WORKOUTS);

(async()=>{
await t('a program pasted from an AI chat is read, not refused as "the reader\'s answer made no sense"',async()=>{
  /* Ivan, 14 Dec: «Не розпізнає навіть звичайний текст з аі» … «Імпорт має
     працювати бездоганно! Завжди!». The model spent the 6000-token budget
     thinking and returned no JSON: the route answered {off,reason:'shape'}. */
  const AI_CHAT='Here is your 3-day full-body program:\n\n**Day 1 — Push**\n1. Bench press — 4 x 6-8, RIR 2\n2. Overhead press — 3 x 8-10\n\n**Day 2 — Pull**\n1. Barbell row — 4 x 8\n2. Pull-ups — 3 x AMRAP\n\nRest 2-3 min between sets.';
  const S=await stand(); CALLS=[]; PLAN={claude:P};
  const r=await S.call('POST','import/structure',{kind:'program',text:AI_CHAT},S.me);
  is([r.status,r.data.ok,r.data.reason],[200,true,undefined]);
  const asked=CALLS[0].body;
  is(asked.thinking,{type:'disabled'},'asked with thinking off: ');
  is(asked.max_tokens,6000,'the cost limit is unchanged: ');
  ok(!('temperature' in asked),'no temperature to Claude');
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
  const S=await stand({AI_IMPORT_KEY:''}); CALLS=[];
  const r=await S.call('POST','import/structure',{text:'Bench 3x8'},S.me);
  is([r.status,r.data],[200,{off:true,reason:'unset'}]); is(CALLS.length,0);
});
await t('a picture goes to claude-haiku-5-5, as an Anthropic image block',async()=>{
  const S=await stand(); CALLS=[]; PLAN={claude:P};
  const r=await S.call('POST','import/structure',{kind:'program',images:[JPG]},S.me);
  is([r.status,r.data.ok,r.data.model],[200,true,'claude-haiku-5-5']);
  is(r.data.value.days.map(d=>d.items.length),[10,7,9,7,8,7],'the real program, checked: ');
  is(r.data.flags,{});
  const c=CALLS[0];
  is([CALLS.length,c.who,c.body.model],[1,'claude','claude-haiku-5-5']);
  const parts=c.body.messages[0].content;
  is(parts.map(x=>x.type),['image','text'],'Anthropic image block first: ');
  is(parts[0].source,{type:'base64',media_type:'image/jpeg',data:JPG.split(',')[1]});
  ok(/Copy, never invent/.test(parts[1].text),'the transcription rules are in the prompt');
  ok(!('response_format' in c.body),'no field another API takes');
});
await t('text goes to claude-haiku-5-5',async()=>{
  const S=await stand(); CALLS=[]; PLAN={claude:Wk};
  const r=await S.call('POST','import/structure',{kind:'workouts',text:'29 Mar 2026 Upper\nBench Press (Barbell) 60kg x 10'},S.me);
  is([r.data.ok,r.data.model,CALLS[0].body.model],[true,'claude-haiku-5-5','claude-haiku-5-5']);
  is(typeof CALLS[0].body.messages[0].content,'string','plain text content: ');
  is(r.data.value.kind,'workouts');
});
/* AI requests go to Anthropic and nowhere else: a read Claude cannot give
   is {off} — the phone offers to try again or to build by hand — and nothing
   is sent on to anyone else, whatever the settings still say. */
for(const [what,cl,why] of [['answers with prose','Sorry, the image is too blurry to read.','shape'],['answers with the wrong kind',Wk,'shape'],
  ['times out','timeout','down'],['is down (503)',503,'down'],['refuses the picture (400)',400,'refused']]){
  await t('AI fallback sent the request to a host other than Anthropic: claude '+what+', and nothing goes elsewhere',async()=>{
    const S=await stand(); CALLS=[]; PLAN={claude:cl};
    const r=await S.call('POST','import/structure',{kind:'program',images:[JPG]},S.me);
    is([r.data.off,r.data.reason],[true,why]);
    /* A bad minute (503) hands the read once to the backup model, Anthropic's
       too (Haiku → Sonnet, worker/index.js AI_FALLBACK); the rest do not. */
    is(CALLS.map(c=>c.url),cl===503?['https://api.anthropic.com/v1/messages','https://api.anthropic.com/v1/messages']:['https://api.anthropic.com/v1/messages'],'to Anthropic only: ');
  });
}
await t('when the paid reply was refused, the call still counts — with what it cost',async()=>{
  const S=await stand(); CALLS=[]; PLAN={claude:'not json'};
  await S.call('POST','import/structure',{kind:'program',text:'D1 Bench 3x8'},S.me);
  const row=S.DB.db.prepare('SELECT provider,model,tok_in,tok_out,usd FROM ai_calls').get();
  is([row.provider,row.model,row.tok_in,row.tok_out],['claude','claude-haiku-5-5',3000,1500]);
  /* haiku 3000×0.10 + 1500×0.50 per M = $0.0003 + $0.00075 */
  const want=(3000*0.10+1500*0.50)/1e6;
  ok(Math.abs(row.usd-want)<1e-9,'usd '+row.usd+' want '+want);
});
await t('a reply that fails the check: off with a reason, nothing cached, next try asks again',async()=>{
  const S=await stand(); CALLS=[]; PLAN={claude:'{"kind":"program","days":[{"name":"D1","items":"x"}]'};
  const r=await S.call('POST','import/structure',{kind:'program',text:'D1 Bench 3x8'},S.me);
  is(r.data,{off:true,reason:'shape',limit:null,retry:null});
  is(S.DB.db.prepare('SELECT COUNT(*) n FROM ai_cache').get().n,0,'a refused answer is not cached: ');
  CALLS=[]; PLAN={claude:P};
  is((await S.call('POST','import/structure',{kind:'program',text:'D1 Bench 3x8'},S.me)).data.ok,true);
  is(CALLS.length,1);
});
/* A bought guide read in parts (data/program-import.js): most of its pages
   are prose. Reading one is a true answer — no exercises — not a failure,
   and the phone hears 'empty'. */
await t('a part with no exercises is "empty", asked once and counted once',async()=>{
  const S=await stand(); CALLS=[]; PLAN={claude:'{"kind":"program","name":"","days":[],"unknownText":[]}'};
  const r=await S.call('POST','import/structure',{kind:'program',text:'Chapter 2. Sleep well and eat enough protein.'},S.me);
  is(r.data,{off:true,reason:'empty'});
  is(CALLS.map(c=>c.who),['claude'],'asked once: ');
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
  const S=await stand(); CALLS=[]; PLAN={claude:P};
  await S.call('POST','import/structure',{kind:'program',images:[JPG]},S.me);
  const r=await S.call('POST','import/structure',{kind:'program',images:[JPG]},S.me);
  is([r.data.ok,r.data.cached,CALLS.length],[true,true,1]);
});
await t('over a ceiling: off with which one and when, no provider asked',async()=>{
  const S=await stand({AI_BURST_MIN:'0'}); CALLS=[]; PLAN={claude:P};
  const r=await S.call('POST','import/structure',{text:'D1 Bench 3x8'},S.me);
  is([r.data.off,r.data.reason,r.data.limit,CALLS.length],[true,'limit','burst',0]);
  ok(r.data.retry>0,'with when: '+r.data.retry);
});
await t('no key, no upstream message and no model reply ever reaches the client on failure',async()=>{
  for(const cl of [401,'Sorry, I cannot help with that.']){
    const S=await stand(); CALLS=[]; PLAN={claude:cl};
    const r=await S.call('POST','import/structure',{text:'D1 Bench 3x8'},S.me);
    const txt=JSON.stringify(r.data);
    ok(r.data.off,'off: '+txt);
    ok(!/sk-|secret|upstream said no|Sorry/.test(txt),'leaked: '+txt);
    is(CALLS[0].headers['x-api-key'],'sk-ant-secret-1','the key goes only to its own upstream: ');
    ok(!('authorization' in CALLS[0].headers)&&!JSON.stringify(CALLS[0].body).includes('sk-'),'and nowhere else in the request');
  }
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
})();
