/* The AI layer: who answers, and what it is allowed to cost.

   Run against the real worker file, not a copy of it — the functions are
   lifted out of worker/index.js so that a change there either keeps these
   true or breaks them.

   What matters here is the behaviour that only shows up when something goes
   wrong: a provider having a bad day, a stolen session, a loop in our own
   code. None of that is visible in a happy-path test, and all of it costs
   real money. */
const fs=require('fs');
const src=fs.readFileSync('worker/index.js','utf8');
function lift(name){
  const i=src.indexOf('function '+name+'(');
  if(i<0)throw new Error('no '+name);
  let d=0,j=src.indexOf('{',i);
  for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(!d){j=k;break}}}
  /* keep the async keyword if it is there */
  const pre=src.slice(Math.max(0,i-6),i);
  return (pre.endsWith('async ')?'async ':'')+src.slice(i,j+1);
}
function constOf(name){
  const re=new RegExp('const '+name+'\\s*=\\s*','g'), m=re.exec(src);
  if(!m)throw new Error('no const '+name);
  let i=m.index+m[0].length, d=0, j=i;
  for(;j<src.length;j++){const c=src[j];
    if(c==='{'||c==='[')d++;
    else if(c==='}'||c===']'){d--;if(!d){j++;break}}
    else if(c===';'&&!d)break;}
  return 'const '+name+' = '+src.slice(i,j)+';';
}

/* ---------- D1: the real schema on SQLite (test/worker-harness.js) ----------
   A regex stand-in used to live here; it knew INSERT and SELECT and nothing
   else, so the reservation a call now makes (INSERT, then UPDATE or DELETE)
   could not even be expressed. `rows` reads the real table; pushing a row
   writes one, for tests that set up a history. */
const {d1}=require('./worker-harness');
function makeDB(){
  const D=d1();
  Object.defineProperty(D,'rows',{get(){
    const arr=D.db.prepare('SELECT * FROM ai_calls ORDER BY created_at').all();
    arr.push=r=>D.db.prepare('INSERT INTO ai_calls (id,user_id,kind,created_at,provider,model,tok_in,tok_out,usd) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(r.id||('h'+Math.random()),r.user_id,r.kind,r.created_at,r.provider||'',r.model||'',r.tok_in|0,r.tok_out|0,r.usd||0);
    return arr;
  }});
  Object.defineProperty(D,'cache',{get(){
    const o={};D.db.prepare('SELECT hash,text,created_at FROM ai_cache').all().forEach(r=>o[r.hash]={text:r.text,created_at:r.created_at});return o}});
  return D;
}
/* Every provider's reply is scripted, so a test can say "Claude is down". */
let PLAN={};
const CALLS=[];
async function fakeFetch(url,opt){
  const who=/anthropic/.test(url)?'claude':'deepseek';
  CALLS.push({who,body:opt&&opt.body,headers:opt&&opt.headers});
  const p=PLAN[who];
  if(!p)return{ok:true,status:200,json:async()=>claudeBody('{"cols":{}}')};
  if(p==='timeout'){const e=new Error('aborted');e.name='AbortError';throw e}
  if(typeof p==='number')return{ok:false,status:p,json:async()=>({})};
  return{ok:true,status:200,json:async()=>(who==='claude'?claudeBody(p):dsBody(p))};
}
const claudeBody=t=>({content:[{type:'text',text:t}],usage:{input_tokens:1000,output_tokens:200}});
const dsBody=t=>({choices:[{message:{content:t}}],usage:{prompt_tokens:1000,completion_tokens:200}});

const SETUP=[constOf('AI_UP'),constOf('AI_PRICE'),constOf('AI_PRICE_FALLBACK'),
  'const AI_TIMEOUT=50;',
  'const aiNum=(v,d)=>{const n=parseFloat(v);return isFinite(n)&&n>=0?n:d};',
  'let aiReady=false;',
  lift('aiLimits'),lift('aiProviders'),lift('aiCost'),lift('aiTables'),
  lift('aiRoom'),lift('aiReserve'),lift('aiSettle'),lift('aiRelease'),lift('aiContent'),lift('aiCall'),lift('aiPlanReady'),lift('aiAsk'),lift('aiHash')].join('\n');
/* worker/ai-guard.js is an ES module the lifted functions import; it is
   loaded when the run starts (below) and reached through GUARD. */
const GUARD={};
const API=new Function('now','uid','crypto','fetch','setTimeout','clearTimeout','AbortController','TextEncoder','aiGuard','aiBudgetWatch',
  SETUP+';return{aiLimits,aiProviders,aiCost,aiRoom,aiAsk,aiHash,aiCall}')(
  ()=>Date.now(), ()=>'id'+Math.random(), require('crypto').webcrypto, fakeFetch,
  setTimeout, clearTimeout, AbortController, TextEncoder,
  (...a)=>GUARD.aiGuard(...a), (...a)=>GUARD.aiBudgetWatch(...a));

const ENV=o=>Object.assign({
  AI_IMPORT_KEY:'sk-claude', AI_IMPORT_MODEL:'claude-haiku-5-5',
  DEEPSEEK_API_KEY:'sk-ds', DEEPSEEK_MODEL:'deepseek-flash',
  AI_PROVIDERS:'claude,deepseek'},o||{});
const ME={id:'u1'};

let pass=0,fail=0;
function t(n,f){return f().then(()=>{console.log('PASS '+n);pass++},
  e=>{console.log('FAIL '+n+': '+e.message);fail++})}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);
  if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

(async()=>{
  Object.assign(GUARD,await import(require('path').join(__dirname,'..','worker','ai-guard.js')));

await t('with nothing configured the layer is simply absent',async()=>{
  const env=Object.assign(ENV(),{DB:makeDB(),AI_IMPORT_KEY:'',DEEPSEEK_API_KEY:''});
  is(API.aiProviders(env),[],'no keys, no providers');
  is(await API.aiAsk(env,ME,'import','hi'),{off:true,reason:'unset'});
});

await t('a provider with a key but no model is skipped, not tried',async()=>{
  const env=Object.assign(ENV({DEEPSEEK_MODEL:''}),{DB:makeDB()});
  is(API.aiProviders(env),['claude'],'half-configured is not configured');
});

await t('the order is a variable, and the first one answers',async()=>{
  PLAN={claude:'{"cols":{"a":"b"}}'};CALLS.length=0;
  const env=Object.assign(ENV(),{DB:makeDB()});
  const r=await API.aiAsk(env,ME,'import','hi');
  is(r.provider,'claude');
  is(CALLS.map(c=>c.who),['claude'],'the second was never called');
  /* reversed without touching a line of code */
  PLAN={deepseek:'{"cols":{}}'};CALLS.length=0;
  const env2=Object.assign(ENV({AI_PROVIDERS:'deepseek,claude'}),{DB:makeDB()});
  const r2=await API.aiAsk(env2,ME,'import','hi');
  is(r2.provider,'deepseek');
  is(r2.model,'deepseek-flash');
});

await t('429, 5xx and a timeout hand over to the next provider',async()=>{
  for(const bad of [429,500,503,'timeout']){
    PLAN={claude:bad,deepseek:'{"cols":{}}'};CALLS.length=0;
    const env=Object.assign(ENV(),{DB:makeDB()});
    const r=await API.aiAsk(env,ME,'import','hi');
    is(r.provider,'deepseek','claude '+bad+' should fall through');
    is(CALLS.map(c=>c.who),['claude','deepseek'],'in order, once each');
  }
});

await t('a 400 does not: the next one would refuse it too',async()=>{
  PLAN={claude:400,deepseek:'{"cols":{}}'};CALLS.length=0;
  const env=Object.assign(ENV(),{DB:makeDB()});
  const r=await API.aiAsk(env,ME,'import','hi');
  is(r.off,true);is(r.reason,'refused');
  is(CALLS.map(c=>c.who),['claude'],'money is not spent twice on the same bad request');
});

await t('every provider down is reported, not thrown',async()=>{
  PLAN={claude:500,deepseek:503};
  const env=Object.assign(ENV(),{DB:makeDB()});
  is(await API.aiAsk(env,ME,'import','hi'),{off:true,reason:'down'});
});

await t('the caller cannot tell who answered, beyond being told',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const a=await API.aiAsk(Object.assign(ENV(),{DB:makeDB()}),ME,'import','hi');
  PLAN={deepseek:'{"cols":{}}'};
  const b=await API.aiAsk(Object.assign(ENV({AI_PROVIDERS:'deepseek'}),{DB:makeDB()}),ME,'import','hi');
  is(Object.keys(a).sort(),Object.keys(b).sort(),'one shape from both');
});

await t('a key never appears in what comes back',async()=>{
  PLAN={claude:400};
  const r=await API.aiAsk(Object.assign(ENV(),{DB:makeDB()}),ME,'import','hi');
  ok(!JSON.stringify(r).includes('sk-'),'no key in the answer: '+JSON.stringify(r));
  PLAN={claude:'{"cols":{}}'};
  const ok2=await API.aiAsk(Object.assign(ENV(),{DB:makeDB()}),ME,'import','hi');
  ok(!JSON.stringify(ok2).includes('sk-'),'nor in a successful one');
});

await t('the key goes in the header the provider expects, and only there',async()=>{
  PLAN={claude:'{"cols":{}}'};CALLS.length=0;
  await API.aiAsk(Object.assign(ENV(),{DB:makeDB()}),ME,'import','hi');
  is(CALLS[0].headers['x-api-key'],'sk-claude','Claude takes x-api-key');
  ok(!String(CALLS[0].body).includes('sk-'),'never in the body');
  PLAN={deepseek:'{"cols":{}}'};CALLS.length=0;
  await API.aiAsk(Object.assign(ENV({AI_PROVIDERS:'deepseek'}),{DB:makeDB()}),ME,'import','hi');
  is(CALLS[0].headers.authorization,'Bearer sk-ds','DeepSeek takes a bearer token');
  ok(!String(CALLS[0].body).includes('sk-'),'never in the body');
});

/* ---------- the ceilings ---------- */
await t('a stolen session runs out of calls for the day',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB();
  const env=Object.assign(ENV({AI_USER_DAY:'3'}),{DB});
  for(let i=0;i<3;i++)ok(!(await API.aiAsk(env,ME,'import','q'+i)).off,'call '+i+' allowed');
  const r=await API.aiAsk(env,ME,'import','q4');
  is(r,{off:true,reason:'limit',limit:'userDay'});
  is(DB.rows.length,3,'and the fourth was never sent');
});

await t('and over weeks, by the month',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB();
  /* five calls spread over a fortnight: under the daily ceiling every day */
  const day=24*3600*1000;
  for(let i=0;i<5;i++)DB.rows.push({user_id:'u1',kind:'import',created_at:Date.now()-(i+1)*2*day,usd:0.0001});
  const env=Object.assign(ENV({AI_USER_DAY:'20',AI_USER_MONTH:'5'}),{DB});
  is(await API.aiAsk(env,ME,'import','q'),{off:true,reason:'limit',limit:'userMonth'});
});

await t('one person cannot spend the whole day for everyone',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB();
  DB.rows.push({user_id:'someone-else',kind:'import',created_at:Date.now()-1000,usd:0.49});
  const env=Object.assign(ENV({AI_DAY_USD:'0.50'}),{DB});
  /* still room for a cent */
  ok(!(await API.aiAsk(env,ME,'import','q')).off,'under the budget it goes through');
  DB.rows.push({user_id:'someone-else',kind:'import',created_at:Date.now()-1000,usd:0.02});
  is(await API.aiAsk(env,ME,'import','q2'),{off:true,reason:'limit',limit:'budget'},
    'over it, nobody gets served');
});

await t('what a call cost is written down, so the budget can be counted',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB();
  await API.aiAsk(Object.assign(ENV(),{DB}),ME,'import','hi');
  const row=DB.rows[0];
  is(row.provider,'claude');is(row.model,'claude-haiku-5-5');
  is(row.tok_in,1000);is(row.tok_out,200);
  /* 1000 in at $0.10/M + 200 out at $0.50/M */
  is(Math.round(row.usd*1e6)/1e6,0.0002,'the arithmetic is the published price');
});

await t('an unknown model is assumed dear rather than free',async()=>{
  ok(API.aiCost('something-new',1e6,0)>=1,'a model with no price must not count as zero');
});

/* ---------- the cache ---------- */
await t('the same question is paid for once',async()=>{
  PLAN={claude:'{"cols":{"a":"b"}}'};
  const DB=makeDB();
  const env=Object.assign(ENV(),{DB});
  const h=await API.aiHash('same picture');
  const a=await API.aiAsk(env,ME,'vision','q',{hash:h});
  ok(!a.cached,'first time it is asked');
  const b=await API.aiAsk(env,ME,'vision','q',{hash:h});
  is(b.cached,true,'second time it is remembered');
  is(b.text,a.text,'and it is the same answer');
  is(DB.rows.length,1,'one call on the ledger, not two');
});

await t('a cached answer is not refused for a budget it does not touch',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB();
  const env=Object.assign(ENV({AI_DAY_USD:'1'}),{DB});
  const h=await API.aiHash('a picture');
  await API.aiAsk(env,ME,'vision','q',{hash:h});
  DB.rows.push({user_id:'x',kind:'import',created_at:Date.now(),usd:99});   /* budget blown */
  const r=await API.aiAsk(env,ME,'vision','q',{hash:h});
  is(r.cached,true,'it costs nothing, so it is still served');
});

await t('different pictures are different questions',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB();
  const env=Object.assign(ENV(),{DB});
  await API.aiAsk(env,ME,'vision','q',{hash:await API.aiHash('one')});
  await API.aiAsk(env,ME,'vision','q',{hash:await API.aiHash('two')});
  is(DB.rows.length,2);
  ok((await API.aiHash('one'))!==(await API.aiHash('two')));
  is((await API.aiHash('one')).length,64,'sha-256, written out');
});

/* ---------- the knobs ---------- */
await t('every ceiling is a variable with a sane default',async()=>{
  const d=API.aiLimits({});
  is([d.userDay,d.userMonth,d.dayUsd,d.maxTokens],[20,150,0.50,600]);
  const set=API.aiLimits({AI_USER_DAY:'5',AI_DAY_USD:'0.05',AI_MAX_TOKENS:'200'});
  is([set.userDay,set.dayUsd,set.maxTokens],[5,0.05,200]);
  /* nonsense falls back rather than becoming NaN, which would compare false
     against every ceiling and quietly disable all of them */
  const junk=API.aiLimits({AI_USER_DAY:'soon',AI_DAY_USD:'-3'});
  is([junk.userDay,junk.dayUsd],[20,0.50],'a bad value is not an unlimited one');
});

await t('a long input is cut before it is paid for',async()=>{
  PLAN={claude:'{"cols":{}}'};CALLS.length=0;
  const env=Object.assign(ENV({AI_IN_CHARS:'100'}),{DB:makeDB()});
  await API.aiAsk(env,ME,'import','x'.repeat(5000));
  const sent=JSON.parse(CALLS[0].body).messages[0].content;
  is(sent.length,100,'the prompt that left was the trimmed one');
});

await t('max_tokens is sent on every call',async()=>{
  PLAN={claude:'{"cols":{}}'};CALLS.length=0;
  await API.aiAsk(Object.assign(ENV({AI_MAX_TOKENS:'123'}),{DB:makeDB()}),ME,'import','hi');
  is(JSON.parse(CALLS[0].body).max_tokens,123);
});

/* ---------- explaining a verdict ----------
   The rules decide and the rules count. A model writes the sentence, and the
   one thing it must not do is produce a number: "you are about 40% below"
   reads as a measurement, and nobody measured it.

   The client checks this too (domain/explain.js, test/explain.test.js). It is
   checked here as well because the client can be modified and the Worker
   cannot, and because this is the half that spends the account's allowance. */
const AIG=new Function('return ('+lift('aiGivenNumbers')+')')();
const AII=new Function('return ('+lift('aiInventedNumber')+')')();

const BRIEF={code:'undermev',k:'warn',title:'Сетів менше за MEV',
  line:'2 групи · зроблене + план тижня',
  nums:[{l:'Груди',v:4,of:10,u:'сетів'},{l:'Біцепс',v:2,of:8,u:'сетів'}]};

await t('the server allows exactly the numbers it handed over',async function(){
  const g=AIG(BRIEF);
  [4,10,2,8].forEach(function(n){ok(g[String(n)],n+' was given to the model and is refused back')});
  ok(g['1']&&g['2']&&g['3'],'a short numbered list must be allowed');
  ok(!g['40'],'a number nobody counted is allowed through');
});
await t('and catches the one the model made up',async function(){
  const g=AIG(BRIEF);
  is(AII('Груди: 4 з 10 сетів. Додай 2 сети.',g),'','a clean answer was rejected');
  is(AII('Ти на 40% нижче норми.',g),'40','an invented percentage passed the server');
  is(AII('Треба 15 сетів на тиждень.',g),'15','an invented target passed the server');
});
await t('the two halves agree, so neither can be the lenient one',async function(){
  const exp=fs.readFileSync('public/js/domain/explain.js','utf8');
  const C=new Function('return (function(){'+exp+';return{explainGiven,explainInvented}})()')();
  const brief=Object.assign({},BRIEF);
  ['Груди 4 з 10, додай 2 сети','Ти на 40% нижче','Треба 15 сетів','1. Сет 2. Ще 3. Перевір']
    .forEach(function(text){
      is(!!AII(text,AIG(brief)),!!C.explainInvented(text,brief),
        'client and server disagree about: '+text);
    });
});
await t('the route exists, is a POST, and refuses a body with no verdict',async function(){
  ok(/p === 'ai\/explain' && method === 'POST'/.test(src),'the explain route is not registered');
  ok(/typeof brief\.code !== 'string'/.test(src),'a body with no verdict code is accepted');
  ok(/aiExplainFault\(r\.text, given\)/.test(src),'the reply is returned without being checked');
  ok(/reason: fault/.test(src),'a rejected reply is not reported as rejected, so the client cannot fall back');
  ok(/valid: txt => !aiExplainFault\(txt, given\)/.test(src),'a reply the route refuses still goes into the cache');
});
await t('and it is metered and cached like every other AI call',async function(){
  const route=src.slice(src.indexOf("p === 'ai/explain'"),src.indexOf("p === 'ai/explain'")+3000);
  ok(/aiHash\(/.test(route),'no cache key, so the same question is paid for twice');
  ok(/aiAsk\(env, me, 'explain'/.test(route),'it does not go through aiAsk, so no limits and no logging');
  ok(/if \(r\.off\)/.test(route),'an unavailable model is not reported, so the client cannot fall back to the rules');
});

await t('an explanation is refused for an invented figure, length or markup',async function(){
  const AIF=new Function('aiInventedNumber','return ('+lift('aiExplainFault')+')')(AII);
  const g=AIG(BRIEF);
  is(AIF('Груди: 4 з 10 сетів. Додай 2 сети.',g),'','a clean answer was rejected');
  is(AIF('Треба 15 сетів.',g),'invented');
  is(AIF('слово '.repeat(101),g),'long');
  is(AIF('Дивись <b>тут</b>',g),'markup');
  is(AIF('Дивись https://x.io',g),'markup');
  is(AIF('   ',g),'empty');
});

/* ---------- B7: twenty requests at once, one ceiling ----------
   The ceiling was checked first and the call written to the ledger only after
   the provider answered. Requests that arrived together all saw room, so a
   person (or a loop) could spend many times the daily limit in one burst.
   Each call is now reserved before it is made. Expected: exactly the ceiling
   (AI_USER_DAY) go through, the rest are refused as 'limit'. */
await t('a burst of requests at once cannot pass the daily ceiling',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB();
  const env=Object.assign(ENV({AI_USER_DAY:'5'}),{DB});
  const out=await Promise.all(Array.from({length:12},(_,i)=>API.aiAsk(env,ME,'import','q'+i)));
  const went=out.filter(r=>!r.off).length, refused=out.filter(r=>r.off&&r.reason==='limit').length;
  ok(went<=5,'no more than the ceiling went through: '+went);
  is(went+refused,12,'every other one was refused as a limit');
  is(DB.rows.length,went,'the ledger holds exactly the calls that were made');
  ok(DB.rows.every(r=>r.provider==='claude'&&r.usd>0),'each settled with its real provider and cost');
});
await t('a call nobody could answer leaves nothing on the ledger',async()=>{
  PLAN={claude:503,deepseek:503};
  const DB=makeDB();
  const r=await API.aiAsk(Object.assign(ENV(),{DB}),ME,'import','q');
  is(r.reason,'down'); is(DB.rows.length,0,'the reservation is taken back');
});
await t('an answer the caller refuses is not cached, a good one is',async()=>{
  PLAN={claude:'nonsense'};
  const DB=makeDB();
  const env=Object.assign(ENV(),{DB});
  const h=await API.aiHash('explain me');
  const valid=txt=>txt.startsWith('{');
  const a=await API.aiAsk(env,ME,'explain','q',{hash:h,valid});
  ok(!a.cached&&a.text==='nonsense','the reply still comes back to the caller');
  ok(!DB.cache[h],'but it is not remembered');
  PLAN={claude:'{"why":"ok"}'};
  await API.aiAsk(env,ME,'explain','q',{hash:h,valid});
  ok(DB.cache[h],'a reply that passed is remembered');
  const c=await API.aiAsk(env,ME,'explain','q',{hash:h,valid});
  is(c.cached,true);
  is(DB.rows.length,2,'two paid calls, the third from the cache');
});

console.log('');
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
})();
