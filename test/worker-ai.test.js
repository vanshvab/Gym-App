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

/* ---------- a tiny stand-in for D1 and the network ---------- */
function makeDB(){
  const rows=[], cache={};
  return{rows,cache,
    batch:async()=>{},
    prepare(sql){
      const st={sql,args:[],
        bind(...a){st.args=a;return st},
        async run(){
          if(/INSERT INTO ai_calls/.test(sql)){
            const a=st.args;
            rows.push({id:a[0],user_id:a[1],kind:a[2],created_at:a[3],
              provider:a[4],model:a[5],tok_in:a[6],tok_out:a[7],usd:a[8]});
          }else if(/INTO ai_cache/.test(sql)){
            cache[st.args[0]]={text:st.args[2],created_at:st.args[3]};
          }
          return{};
        },
        async first(){
          const a=st.args;
          if(/FROM ai_cache/.test(sql)){
            const c=cache[a[0]];
            return c&&c.created_at>a[1]?{text:c.text}:null;
          }
          if(/SUM\(created_at/.test(sql)){
            const mine=rows.filter(r=>r.user_id===a[0]&&r.created_at>a[2]);
            return{d:mine.filter(r=>r.created_at>a[1]).length,m:mine.length};
          }
          if(/SUM\(usd\)/.test(sql))
            return{usd:rows.filter(r=>r.created_at>a[0]).reduce((s,r)=>s+(r.usd||0),0)};
          return null;
        }};
      st.run=st.run.bind(st);
      return st;
    }};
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
  lift('aiRoom'),lift('aiLog'),lift('aiCall'),lift('aiAsk'),lift('aiHash')].join('\n');
const API=new Function('now','uid','crypto','fetch','setTimeout','clearTimeout','AbortController','TextEncoder',
  SETUP+';return{aiLimits,aiProviders,aiCost,aiRoom,aiAsk,aiHash,aiCall}')(
  ()=>Date.now(), ()=>'id'+Math.random(), require('crypto').webcrypto, fakeFetch,
  setTimeout, clearTimeout, AbortController, TextEncoder);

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

console.log('');
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
})();
