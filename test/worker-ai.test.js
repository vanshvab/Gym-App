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
/* Every reply is scripted, by model or by provider, so a test can say
   "Haiku is down". A request to any host but Anthropic (and Resend, for the
   owner's letter) is recorded as 'other' and answered as if it worked, so a
   call that should never have left shows up in CALLS. */
let PLAN={};
const CALLS=[];
const MAILS=[];
async function fakeFetch(url,opt){
  /* Resend, for the letter to Ivan when the day's spend passes the signal. */
  if(/resend\.com/.test(url)){MAILS.push(JSON.parse(opt.body));return{ok:true,status:200,json:async()=>({id:'m'})}}
  const who=/^https:\/\/api\.anthropic\.com\//.test(url)?'claude':'other';
  const model=(()=>{try{return JSON.parse(opt.body).model}catch(e){return ''}})();
  CALLS.push({who,url,model,body:opt&&opt.body,headers:opt&&opt.headers});
  const p=model in PLAN?PLAN[model]:PLAN[who];
  if(!p)return{ok:true,status:200,json:async()=>claudeBody('{"cols":{}}')};
  if(p==='timeout'){const e=new Error('aborted');e.name='AbortError';throw e}
  if(typeof p==='number')return{ok:false,status:p,json:async()=>({})};
  return{ok:true,status:200,json:async()=>claudeBody(p)};
}
const claudeBody=t=>({content:[{type:'text',text:t}],usage:{input_tokens:1000,output_tokens:200}});
/* Two Anthropic models in a fixed plan, as a route with its own plan names them. */
const TWO=[{up:'claude',model:'claude-haiku-5-5'},{up:'claude',model:'claude-sonnet-5-5'}];

const SETUP=[constOf('AI_UP'),constOf('AI_PRICE'),constOf('AI_PRICE_FALLBACK'),constOf('AI_IMG_TOKENS'),lift('aiTextTokens'),constOf('AI_STRONG'),constOf('aiTier'),constOf('AI_NO_THINK'),constOf('AI_FALLBACK'),constOf('AI_NO_FALLBACK'),
  'const AI_TIMEOUT=50;',
  'const aiNum=(v,d)=>{const n=parseFloat(v);return isFinite(n)&&n>=0?n:d};',
  lift('aiLimits'),lift('aiProviders'),lift('aiCost'),lift('aiTables'),lift('aiMake'),
  lift('aiFallbackOf'),lift('aiJob'),lift('aiTransient'),lift('aiRoom'),lift('aiGuardRoom'),lift('aiReserve'),lift('aiRetake'),lift('aiSettle'),lift('aiRelease'),lift('aiContent'),lift('aiCall'),lift('aiPlanReady'),lift('aiAsk'),lift('aiHash')].join('\n');
/* worker/ai-guard.js is an ES module the lifted functions import; it is
   loaded when the run starts (below) and reached through GUARD. */
const GUARD={};
/* worker/lib/ (sha256, once) is an ES module too, reached through LIB. */
const LIB={};
/* worker/ai-fault.js: what a refusal from Anthropic was, and the owner's letter. */
const FAULT={};
/* worker/ai-think.js: the switch that turns a model's thinking off. */
const THINK={};
const API=new Function('now','uid','crypto','fetch','setTimeout','clearTimeout','AbortController','TextEncoder','aiGuard','aiBudgetWatch','guardLimits','aiNewAccount','aiSpentByAge','sha256','once','consentGranted','aiFeatOff','planRefuses','aiTimes',
  'aiMinor','MINOR_SYSTEM','minorScreen','minorSignal','minorLog',
  'noThink','aiFault','aiFaultOf','aiKeyAlarm','aiKeyOk','aiSeat','aiSeatMove','aiMonthOver','aiVendor',
  SETUP+';return{aiLimits,aiProviders,aiCost,aiRoom,aiAsk,aiHash,aiCall,aiTier}')(
  ()=>Date.now(), ()=>'id'+Math.random(), require('crypto').webcrypto, fakeFetch,
  setTimeout, clearTimeout, AbortController, TextEncoder,
  (...a)=>GUARD.aiGuard(...a), (...a)=>GUARD.aiBudgetWatch(...a), (...a)=>GUARD.guardLimits(...a),
  (...a)=>GUARD.aiNewAccount(...a), (...a)=>GUARD.aiSpentByAge(...a),
  (...a)=>LIB.sha256Hex(...a), (...a)=>LIB.once(...a),
  /* The person here has consented to AI (the gate itself: test/worker-consent.test.js). */
  async()=>true,
  /* ... and has not turned this one feature off (that gate: test/worker-ai-feat.test.js). */
  async()=>false,
  /* ... and has Pro (that gate: test/worker-billing.test.js). */
  async()=>false,
  /* ... on Pro, not Max: the month's room once (Max's three times: test/worker-billing.test.js). */
  async()=>1,
  /* ... and is an adult: the under-18 rules have their own test (test/age-16.test.js). */
  async()=>'', '', ()=>'', ()=>'', async()=>{},
  /* worker/ai-fault.js, the real module (loaded below, reached through FAULT) */
  (...a)=>THINK.noThink(...a), (...a)=>FAULT.aiFault(...a), (...a)=>FAULT.aiFaultOf(...a), (...a)=>FAULT.aiKeyAlarm(...a), (...a)=>FAULT.aiKeyOk(...a),
  /* the account's month (test/worker-ai-month.test.js) */
  (...a)=>GUARD.aiSeat(...a), (...a)=>GUARD.aiSeatMove(...a), (...a)=>GUARD.aiMonthOver(...a), (...a)=>GUARD.aiVendor(...a));

const ENV=o=>Object.assign({
  AI_IMPORT_KEY:'sk-claude', AI_IMPORT_MODEL:'claude-haiku-5-5',
  AI_PROVIDERS:'claude'},o||{});
/* Stray settings naming a provider the code does not know, with a key and a
   model, second in the order. The code must send it nothing. */
const OLD={AI_PROVIDERS:'claude,other',OTHER_API_KEY:'sk-other',OTHER_MODEL:'other-model'};
const ME={id:'u1'};

let pass=0,fail=0;
function t(n,f){return f().then(()=>{console.log('PASS '+n);pass++},
  e=>{console.log('FAIL '+n+': '+e.message);fail++})}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);
  if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

(async()=>{
  Object.assign(GUARD,await import(require('path').join(__dirname,'..','worker','ai-guard.js')));
  Object.assign(FAULT,await import(require('path').join(__dirname,'..','worker','ai-fault.js')));
  Object.assign(THINK,await import(require('path').join(__dirname,'..','worker','ai-think.js')));
  Object.assign(LIB,await import(require('path').join(__dirname,'..','worker','lib','crypto.js')),await import(require('path').join(__dirname,'..','worker','lib','db.js')));

await t('with nothing configured the layer is simply absent',async()=>{
  const env=Object.assign(ENV(OLD),{DB:makeDB(),AI_IMPORT_KEY:''});
  is(API.aiProviders(env),[],'no keys, no providers');
  is(await API.aiAsk(env,ME,'import','hi'),{off:true,reason:'unset'});
});

await t('a provider with a key but no model is skipped, not tried',async()=>{
  const env=Object.assign(ENV({AI_IMPORT_MODEL:''}),{DB:makeDB()});
  is(API.aiProviders(env),[],'half-configured is not configured');
});

await t('Claude answers, and it is the only one asked',async()=>{
  PLAN={claude:'{"cols":{"a":"b"}}'};CALLS.length=0;
  const env=Object.assign(ENV(OLD),{DB:makeDB()});
  const r=await API.aiAsk(env,ME,'import','hi');
  is([r.provider,r.model],['claude','claude-haiku-5-5']);
  is(CALLS.map(c=>c.who),['claude']);
});

/* AI requests go to Anthropic and nowhere else. When Claude answers 429, 5xx
   or times out, the call is {off}, the feature shows its rule-made answer, and
   nothing is counted — whatever other provider the settings name. */
await t('AI fallback sent the request to a host other than Anthropic',async()=>{
  for(const bad of [429,500,503,'timeout']){
    PLAN={claude:bad};CALLS.length=0;
    const DB=makeDB();
    const r=await API.aiAsk(Object.assign(ENV(OLD),{DB}),ME,'explain','hi');
    /* A bad minute hands over once to the backup model, at Anthropic too
       (Haiku → Sonnet, AI_FALLBACK; test/worker-ai-fallback.test.js); our own
       deadline does not. */
    is(CALLS.map(c=>c.url+' '+c.model),bad==='timeout'?['https://api.anthropic.com/v1/messages claude-haiku-5-5']
      :['https://api.anthropic.com/v1/messages claude-haiku-5-5','https://api.anthropic.com/v1/messages claude-sonnet-5-5'],'Claude '+bad+', and nobody but Claude after it: ');
    is([r.off,r.reason],[true,'down'],'Claude '+bad+': ');
    /* A call cut at our deadline was sent and is usually billed: it stays on
       the ledger as Claude's, at its estimate. Anything else is taken back. */
    is(DB.rows.map(x=>x.provider),bad==='timeout'?['claude']:[],'the ledger after Claude '+bad+': ');
  }
  /* An unknown provider alone in the order is not a provider at all. */
  PLAN={};CALLS.length=0;
  is(await API.aiAsk(Object.assign(ENV(Object.assign({},OLD,{AI_PROVIDERS:'other'})),{DB:makeDB()}),ME,'explain','hi'),{off:true,reason:'unset'});
  is(CALLS.length,0,'no request at all');
  is(API.aiProviders(ENV(OLD)),['claude']);
  /* A route's own plan that names it is cut to the steps that exist. */
  PLAN={claude:'{"cols":{}}'};CALLS.length=0;
  const r=await API.aiAsk(Object.assign(ENV(OLD),{DB:makeDB()}),ME,'import','hi',{plan:[{up:'other',model:'other-model'},{up:'claude',model:'claude-haiku-5-5'}]});
  is([r.provider,CALLS.map(c=>c.url)],['claude',['https://api.anthropic.com/v1/messages']]);
});

await t('in a plan of two Claude models, 429, 5xx and a timeout hand over to the next',async()=>{
  for(const bad of [429,500,503,'timeout']){
    PLAN={'claude-haiku-5-5':bad,'claude-sonnet-5-5':'{"cols":{}}'};CALLS.length=0;
    const env=Object.assign(ENV(),{DB:makeDB(),AI_STRONG_DAY:'1000'});
    const r=await API.aiAsk(env,ME,'import','hi',{plan:TWO});
    is(r.model,'claude-sonnet-5-5','haiku '+bad+' should fall through');
    is(CALLS.map(c=>c.model),['claude-haiku-5-5','claude-sonnet-5-5'],'in order, once each');
  }
});

await t('a 400 does not: the next one would refuse it too',async()=>{
  PLAN={'claude-haiku-5-5':400,'claude-sonnet-5-5':'{"cols":{}}'};CALLS.length=0;
  const env=Object.assign(ENV(),{DB:makeDB(),AI_STRONG_DAY:'1000'});
  const r=await API.aiAsk(env,ME,'import','hi',{plan:TWO});
  is(r.off,true);is(r.reason,'refused');
  is(CALLS.map(c=>c.model),['claude-haiku-5-5'],'money is not spent twice on the same bad request');
});

await t('every model down is reported, not thrown',async()=>{
  PLAN={claude:500};
  const env=Object.assign(ENV(),{DB:makeDB()});
  is(await API.aiAsk(env,ME,'import','hi'),{off:true,reason:'down'});
});

await t('the caller cannot tell which model answered, beyond being told',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const a=await API.aiAsk(Object.assign(ENV(),{DB:makeDB()}),ME,'import','hi');
  PLAN={'claude-haiku-5-5':503,'claude-sonnet-5-5':'{"cols":{}}'};
  const b=await API.aiAsk(Object.assign(ENV(),{DB:makeDB(),AI_STRONG_DAY:'1000'}),ME,'import','hi',{plan:TWO});
  is(b.model,'claude-sonnet-5-5');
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
  ok(!('authorization' in CALLS[0].headers),'and in no other header');
});

await t('an import read and every other question ask with thinking off',async()=>{
  /* Ivan, 14 Dec: «Не розпізнає навіть звичайний текст з аі». Both import
     models think by default and spend the answer's max_tokens doing it. The
     documented switch on each is {thinking:{type:'disabled'}}; Claude Haiku 5.5
     refuses any non-default temperature, so none is sent. */
  for(const who of ['claude']){
    PLAN={[who]:'{"cols":{}}'};CALLS.length=0;
    await API.aiAsk(Object.assign(ENV({AI_PROVIDERS:who}),{DB:makeDB()}),ME,'import','hi');
    const b=JSON.parse(CALLS[0].body);
    is(b.thinking,{type:'disabled'},who+' import: ');
    ok(!('temperature' in b)&&!('top_p' in b)&&!('top_k' in b),who+': no sampling parameter');
    CALLS.length=0;
    await API.aiAsk(Object.assign(ENV({AI_PROVIDERS:who}),{DB:makeDB()}),ME,'explain','hi');
    is(JSON.parse(CALLS[0].body).thinking,{type:'disabled'},who+' explain (27 Dec: "why" came back empty on the live app): ');
  }
});

/* ---------- the ceilings (Ivan, 7 Dec: none on the everyday models) ----------
   Every expected number below is the policy as Ivan worded it, worked out
   here from the rows the test writes — not read off aiRoom. */
const MIN=60*1000, HOUR=60*MIN, DAY=24*HOUR;
/* History spaced 10 minutes apart: never a burst, however many there are. */
function history(DB,n,model,user,spacing){
  const t0=Date.now();
  for(let i=0;i<n;i++)DB.db.prepare('INSERT INTO ai_calls (id,user_id,kind,created_at,provider,model,tok_in,tok_out,usd,tier) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run('h'+i+Math.random(),user||'u1','import',t0-(i+1)*(spacing||10*MIN)%DAY,'claude',model,0,0,0.0001,/sonnet|opus/.test(model)?'strong':'light');
}
await t('the everyday models have no allowance: the 120th Haiku call of the day goes through',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB(); await API.aiAsk(Object.assign(ENV(),{DB}),ME,'import','warm');   /* tables */
  history(DB,119,'claude-haiku-5-5','u1',11*MIN);
  const r=await API.aiAsk(Object.assign(ENV(),{DB}),ME,'import','q');
  ok(!r.off,'refused: '+JSON.stringify(r));
});
await t('Sonnet and up: a generous allowance a day, and the answer says when the next one is free',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB(); const env=Object.assign(ENV({AI_STRONG_DAY:'30'}),{DB});
  await API.aiAsk(env,ME,'import','warm');
  history(DB,30,'claude-sonnet-5-5','u1',20*MIN);
  const strong=[{up:'claude',model:'claude-sonnet-5-5'}];
  const r=await API.aiAsk(env,ME,'bodyfat','q',{plan:strong});
  is([r.off,r.reason,r.limit],[true,'limit','strong']);
  /* the 30th strong call back is the one that has to leave the 24 h window:
     written 30 × 20 min ago, so it leaves in 24 h − 600 min = 840 min */
  const want=DAY-30*20*MIN;
  ok(Math.abs(r.retry-want)<5000,'retry '+r.retry+' want ~'+want);
  ok(!(await API.aiAsk(env,ME,'import','light')).off,'a light model is not touched by the strong allowance');
});
await t('a route that may end on a strong model counts against the strong allowance from the start',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB(); const env=Object.assign(ENV({AI_STRONG_DAY:'1'}),{DB});
  await API.aiAsk(env,ME,'import','warm');
  history(DB,1,'claude-sonnet-5-5','u1',20*MIN);
  const r=await API.aiAsk(env,ME,'import','q',{plan:[{up:'claude',model:'claude-haiku-5-5'},{up:'claude',model:'claude-sonnet-5-5'}]});
  is(r.limit,'strong','a light first step let a strong fallback past its allowance');
});
await t('a script, not a person: past the guard\'s calls a minute, refused with a minute to wait',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB(); const env=Object.assign(ENV({AI_BURST_MIN:'10'}),{DB});
  await API.aiAsk(env,ME,'import','warm');            /* one call just now */
  history(DB,9,'claude-haiku-5-5','u1',3*1000);        /* nine more in the last 27 s: ten in the minute */
  const r=await API.aiAsk(env,ME,'import','q');
  is([r.reason,r.limit],['limit','burst']);
  /* the wait is when the minute frees, not a flat minute: the tenth call
     back was made 27 s ago (9 × 3 s), so one leaves the window in 60 − 27 = 33 s */
  ok(Math.abs(r.retry-33000)<2500,'retry '+r.retry+' want ~33000');
});
/* "Try again in 1 hour" for a minute's burst (11 Dec). A long PDF is read
   three parts at once; when the guard refuses two of them together, each
   releases its reservation. The refusal and its wait used to be read in two
   separate counts, and a sibling's release landing between them brought the
   second count down to the limit — which read as the HOUR window. Here the
   sibling's reservation is deleted right after the guard first reads the
   account's calls, exactly where that release fell. */
await t('a burst refused while a sibling part lets go says minutes, not an hour',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB(); const env=Object.assign(ENV({AI_BURST_MIN:'10'}),{DB});
  await API.aiAsk(env,ME,'import','warm');            /* one call just now */
  history(DB,8,'claude-haiku-5-5','u1',3*1000);        /* eight more, 3…24 s ago */
  DB.db.prepare("INSERT INTO ai_calls (id,user_id,kind,created_at,provider,model,tok_in,tok_out,usd,tier) VALUES ('sib','u1','import',?,'reserved','claude-haiku-5-5',0,0,0.0001,'light')").run(Date.now());
  /* the sibling part lets go once the guard has looked */
  const prep=DB.prepare.bind(DB); let gone=false;
  DB.prepare=sql=>{const st=prep(sql);
    if(gone||!/FROM ai_calls WHERE user_id = \?1/.test(sql)||/^\s*(INSERT|DELETE|UPDATE)/.test(sql))return st;
    const wrap=b=>{const x=Object.create(b);
      const after=async v=>{if(!gone){gone=true;DB.db.prepare("DELETE FROM ai_calls WHERE id='sib'").run()}return v};
      x.first=(...a)=>b.first(...a).then(after);x.all=(...a)=>b.all(...a).then(after);x.bind=(...a)=>wrap(b.bind(...a));return x};
    return wrap(st)};
  const r=await API.aiAsk(env,ME,'import','q');
  is([r.reason,r.limit],['limit','burst']);
  /* ten others in the minute when it was refused: the sibling and the warm
     call just now, and eight 3…24 s back; the tenth leaves in 60 − 24 = 36 s */
  ok(gone,'the sibling never let go — the test did not reach the race');
  ok(r.retry<60000,'told to wait '+Math.round(r.retry/60000)+' min');
  ok(Math.abs(r.retry-36000)<2500,'retry '+r.retry+' want ~36000');
});
/* One import job = one request for the per-minute guard (Ivan, 12 Dec): a
   guide read in 20 parts does not wait a minute between rounds. Every other
   ceiling still counts each call. */
const JOB='3f2a9c1e-77aa-4b1e-9d2c-0b5e6f7a8c9d';
await t('one job of 20 parts inside a minute: none refused by the minute guard (10)',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB(); const env=Object.assign(ENV({AI_BURST_MIN:'10'}),{DB});
  const out=[]; for(let i=0;i<20;i++)out.push(await API.aiAsk(env,ME,'import','part '+i,{job:JOB}));
  is(out.filter(r=>r.off).map(r=>r.limit),[],'refused: ');
  is(DB.db.prepare("SELECT COUNT(*) n FROM ai_calls WHERE job='import:'||?").get(JOB).n,20,'every call is still in the ledger: ');
});
await t('another job in the same minute: the guard still holds (nine other requests + one job = ten)',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB(); const env=Object.assign(ENV({AI_BURST_MIN:'10'}),{DB});
  for(let i=0;i<5;i++)await API.aiAsk(env,ME,'import','part '+i,{job:JOB});      /* one request */
  history(DB,9,'claude-haiku-5-5','u1',3*1000);                                    /* nine more, 3…27 s back */
  const r=await API.aiAsk(env,ME,'import','other',{job:'9b1d2c3e-0000-4000-8000-123456789abc'});
  is([r.reason,r.limit],['limit','burst']);
  const same=await API.aiAsk(env,ME,'import','part 6',{job:JOB});
  ok(!same.off,'a part of the job already counted was refused: '+JSON.stringify(same));
});
await t('a job is capped at 30 calls a minute (AI_BURST_JOB): the 31st waits',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB(); const env=Object.assign(ENV({AI_BURST_MIN:'10'}),{DB});
  const out=[]; for(let i=0;i<31;i++)out.push(await API.aiAsk(env,ME,'import','p'+i,{job:JOB}));
  is(out.slice(0,30).filter(r=>r.off).length,0); is([out[30].reason,out[30].limit],['limit','burst']);
  ok(out[30].retry<=60000&&out[30].retry>50000,'wait '+out[30].retry);
});
await t('the money still counts every part: the breaker stops a job mid-way',async()=>{
  PLAN={claude:'{"cols":{}}'};
  /* a Haiku part costs 1000 × 0.10 + 200 × 0.50 per million = $0.0002: twenty are $0.004, past a $0.002 breaker */
  const DB=makeDB(); const env=Object.assign(ENV({AI_BURST_MIN:'10',AI_DAY_USD_MAX:'0.002'}),{DB});
  const out=[]; for(let i=0;i<20;i++)out.push(await API.aiAsk(env,ME,'import','part '+i,{job:JOB}));
  const first=out.findIndex(r=>r.off);
  ok(first>0&&first<20,'never stopped, or stopped at once: '+first);
  is(out[first].limit,'breaker');
});
await t('a job id that is not one (too short, odd characters) is ignored: the minute counts each call',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB(); const env=Object.assign(ENV({AI_BURST_MIN:'10'}),{DB});
  const out=[]; for(let i=0;i<11;i++)out.push(await API.aiAsk(env,ME,'import','x'+i,{job:'a b'}));
  is(out.slice(0,10).filter(r=>r.off).length,0); is(out[10].limit,'burst');
});
await t('the hour\'s guard: the wait is until the oldest call that counts leaves the hour',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB(); const env=Object.assign(ENV({AI_BURST_MIN:'10',AI_BURST_HOUR:'120'}),{DB});
  await API.aiAsk(env,ME,'import','warm');            /* one call just now */
  history(DB,120,'claude-haiku-5-5','u1',25*1000);     /* 120 more, 25 s apart: 25 s … 50 min back */
  const r=await API.aiAsk(env,ME,'import','q');
  is([r.reason,r.limit],['limit','burst']);
  /* 121 others in the hour, three in the minute; the 120th newest is the
     119th history call, 119 × 25 s = 2975 s back: it leaves in 3600 − 2975 = 625 s */
  ok(Math.abs(r.retry-625000)<2500,'retry '+r.retry+' want ~625000');
});
await t('the app\'s budget is a signal: past it people are still served, and the letter says so',async()=>{
  PLAN={claude:'{"cols":{}}'}; MAILS.length=0;
  const DB=makeDB(); const env=Object.assign(ENV({AI_DAY_USD:'0.50',AI_USER_SHARE:'1000',RESEND_API_KEY:'re_test'}),{DB});
  await API.aiAsk(env,ME,'import','warm');
  DB.rows.push({user_id:'someone-else',kind:'import',created_at:Date.now()-1000,usd:0.60});
  ok(!(await API.aiAsk(env,ME,'import','q1')).off,'over the signal, still served');
  ok(!(await API.aiAsk(env,ME,'import','q2')).off,'and again');
  /* the letter itself is the guard's (test/ai-guard.test.js reads it); here:
     claimed once for the day, at the 100 % mark */
  const marks=DB.db.prepare("SELECT k FROM owner_alerts WHERE k LIKE 'budget:1:%'").all();
  is(marks.length,1,'one 100 % letter claimed for the day, not one per call');
});
await t('only the breaker refuses, for a loop in our own code',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB(); const env=Object.assign(ENV({AI_DAY_USD:'2',AI_DAY_USD_MAX:'25'}),{DB});
  await API.aiAsk(env,ME,'import','warm');
  DB.rows.push({user_id:'loop',kind:'import',created_at:Date.now()-1000,usd:25});
  const r=await API.aiAsk(env,ME,'import','q');
  is([r.reason,r.limit],['limit','breaker']); ok(r.retry>0,'with a time to try again');
});
await t('which models are strong: Sonnet, Opus and up by name; Haiku is not',async()=>{
  is(['claude-sonnet-5-5','claude-opus-5-5','claude-mythos-5-2','claude-haiku-5-5'].map(API.aiTier),
    ['strong','strong','strong','light']);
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
  is([d.strongDay,d.dayUsd,d.dayUsdMax,d.maxTokens],[30,2,25,600]);
  const set=API.aiLimits({AI_STRONG_DAY:'5',AI_DAY_USD:'0.05',AI_MAX_TOKENS:'200'});
  is([set.strongDay,set.dayUsd,set.maxTokens],[5,0.05,200]);
  /* nonsense falls back rather than becoming NaN, which would compare false
     against every ceiling and quietly disable all of them */
  const junk=API.aiLimits({AI_STRONG_DAY:'soon',AI_DAY_USD_MAX:'-3'});
  is([junk.strongDay,junk.dayUsdMax],[30,25],'a bad value is not an unlimited one');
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
  const r=require('./worker-route-table.js').routeFor(require('./worker-route-table.js').routeTable(src),'POST','ai/explain');
  ok(r&&r.auth==='user','the explain route is not registered for a signed-in POST');
  ok(/typeof brief\.code !== 'string'/.test(src),'a body with no verdict code is accepted');
  ok(/aiExplainFault\(r\.text, given\)/.test(src),'the reply is returned without being checked');
  ok(/reason: fault/.test(src),'a rejected reply is not reported as rejected, so the client cannot fall back');
  ok(/valid: txt => !aiExplainFault\(txt, given\)/.test(src),'a reply the route refuses still goes into the cache');
});
await t('and it is metered and cached like every other AI call',async function(){
  const route=require('./worker-route-table.js').routeFor(require('./worker-route-table.js').routeTable(src),'POST','ai/explain').src;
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
   person (or a loop) could spend many times the ceiling in one burst.
   Each call is now reserved before it is made. Expected: no more than the
   ceiling (AI_BURST) go through, the rest are refused as 'limit'. */
await t('a burst of requests at once cannot pass the ceiling',async()=>{
  PLAN={claude:'{"cols":{}}'};
  const DB=makeDB();
  const env=Object.assign(ENV({AI_BURST:'5'}),{DB});
  const out=await Promise.all(Array.from({length:12},(_,i)=>API.aiAsk(env,ME,'import','q'+i)));
  const went=out.filter(r=>!r.off).length, refused=out.filter(r=>r.off&&r.reason==='limit').length;
  ok(went<=5,'no more than the ceiling went through: '+went);
  is(went+refused,12,'every other one was refused as a limit');
  is(DB.rows.length,went,'the ledger holds exactly the calls that were made');
  ok(DB.rows.every(r=>r.provider==='claude'&&r.usd>0),'each settled with its real provider and cost');
});
await t('a call nobody could answer leaves nothing on the ledger',async()=>{
  PLAN={claude:503};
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
