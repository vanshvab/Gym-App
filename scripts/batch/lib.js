/* OVERHUMAN — the batch programme's pure parts (no network, no key).

   Ivan, 15 Dec: "Stop the whole programme at $90 spent." "Run a pilot of 10
   items first." "Never print, log or commit the key." Results arrive as
   proposals in a pull request; nothing here changes the app.

   Everything that decides money lives here so test/batch-programme.test.js
   can check it by hand: the prices, the cost of a run, the ceiling a run may
   cost before it is sent, the ledger and its $90 stop, the pilot selection,
   and reading the results file of a batch.                                  */
'use strict';

/* Message Batches prices, US$ per million tokens: half the standard price
   (claude-api skill, models.md: Sonnet 5.5 $2 / $10, Opus 5.5 $4 / $20;
   batches.md: "50% cost reduction on all token usage"). Cache reads on these
   two models are 0.05 × the input price, a 5-minute cache write 1.25 ×
   (prompt-caching.md). Haiku 5.5: $0.10 / $0.50 for a prompt of 100K tokens
   or fewer (models.md), so $0.05 / $0.25 in a batch; its cache read is taken
   at 0.1 × input, the rate of every other model. Every Haiku prompt here is
   far under 100K. A web search is $10 per 1,000 searches and is not
   halved in a batch (Anthropic's pricing page; the skill does not list it). */
const PRICES={
  'claude-haiku-5-5': {in:0.05,out:0.25,cacheRead:0.005,cacheWrite:0.0625},
  'claude-sonnet-5-5':{in:1,out:5,cacheRead:0.05,cacheWrite:1.25},
  'claude-opus-5-5':  {in:2,out:10,cacheRead:0.10,cacheWrite:2.50},
};
/* The second opinion (Ivan, 21 Dec: OpenAI reviews what Claude proposes; one
   $90 stop for both providers). OpenAI's Batch API is half its standard price.
   The model and its batch price are NOT confirmed: the docs (developers.openai.com)
   could not be read from the session that wrote this, and the public lists
   disagree on the current names. Read the pricing page, put the model's id and
   its batch $ per million tokens here, and set confirmed:true; until then
   run-openai.js refuses to send anything. */
const OPENAI_MODEL='gpt-6.2-sol';
PRICES[OPENAI_MODEL]={in:1,out:5,cacheRead:0.1,cacheWrite:0,provider:'openai',confirmed:false};
const SEARCH_USD=0.01;
const CAP_USD=90;            // Ivan: "Stop the whole programme at $90 spent."
const ACCOUNT_LIMIT_USD=100; // the account's own monthly limit; ours stops first
const PILOT_N=10;            // Ivan: "Run a pilot of 10 items first."

const cents=x=>Math.round(x*100);
const usd=c=>'$'+(c/100).toFixed(2);
const fmtInt=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,',');

/* Sum the usage of every result into one total. */
function addUsage(t,u){
  t=t||{input:0,output:0,cacheRead:0,cacheWrite:0,searches:0};
  if(!u)return t;
  t.input+=u.input_tokens||0; t.output+=u.output_tokens||0;
  t.cacheRead+=u.cache_read_input_tokens||0; t.cacheWrite+=u.cache_creation_input_tokens||0;
  t.searches+=(u.server_tool_use&&u.server_tool_use.web_search_requests)||0;
  return t;
}

/* Cost of a usage total on one model, in US$ (unrounded). */
function costOf(model,t){
  const p=PRICES[model]; if(!p)throw new Error('no batch price for model '+model);
  return (t.input*p.in+t.output*p.out+t.cacheRead*p.cacheRead+t.cacheWrite*p.cacheWrite)/1e6+t.searches*SEARCH_USD;
}

/* A run's usage per model: {model: total}. */
const costOfAll=by=>Object.keys(by||{}).reduce((s,m)=>s+costOf(m,by[m]),0);
/* "N in × $x + M out × $y = $Z; programme total $T of $90" — one group of
   terms per model when a run used two. */
function costLine(by,programmeTotal){
  const parts=[];
  for(const model of Object.keys(by||{})){
    const p=PRICES[model], t=by[model], name=model.replace(/^claude-/,'');
    parts.push(fmtInt(t.input)+' in × $'+p.in+' + '+fmtInt(t.output)+' out × $'+p.out+' per MTok ('+name+')');
    if(t.cacheRead)parts.push(fmtInt(t.cacheRead)+' cache read × $'+p.cacheRead+'/MTok');
    if(t.cacheWrite)parts.push(fmtInt(t.cacheWrite)+' cache write × $'+p.cacheWrite+'/MTok');
    if(t.searches)parts.push(t.searches+' web searches × $'+SEARCH_USD);
  }
  return (parts.join(' + ')||'0 tokens')+' = '+usd(cents(costOfAll(by)))+'; programme total '+usd(cents(programmeTotal))+' of $'+CAP_USD;
}

/* A rough token count, on the high side: UTF-8 bytes / 3. English runs about
   4 characters a token and Ukrainian about 2 bytes a character, so this
   over-counts both, which is the safe side for a spending stop. */
const roughTokens=s=>Math.ceil(Buffer.byteLength(typeof s==='string'?s:JSON.stringify(s),'utf8')/3);

/* The most a run can cost before it is sent: every request's input counted
   roughly, plus the job's own allowance for what server tools add to the
   input, and every request writing its whole max_tokens (thinking included). */
function ceilingOf(job,requests){
  let inTok=0,outTok=0,searches=0,u=0;
  for(const r of requests){
    const p=PRICES[r.params.model]; if(!p)throw new Error('no batch price for model '+r.params.model);
    /* An image is counted by its pixels, never by its base64 bytes; an image the
       job will send but has not fetched yet (a --dry run) at the most one can cost. */
    const img=imageBlocks(r.params.messages), missing=Math.max(0,(job.imagesPerRequest||0)-img.length);
    const i=roughTokens({system:r.params.system,messages:withoutImageData(r.params.messages),tools:r.params.tools,f:r.params.output_config})+
      img.reduce((s,b)=>s+imageTokens(b),0)+missing*IMAGE_TOKENS_MAX+(job.extraInputPerRequest||0);
    const o=r.params.max_tokens, s=(r.params.tools||[]).some(t=>t.name==='web_search')?(job.searchesPerRequest||0):0;
    inTok+=i; outTok+=o; searches+=s; u+=(i*p.in+o*p.out)/1e6+s*SEARCH_USD;
  }
  return {inTok,outTok,searches,usd:u};
}

/* ---------- images (the video and photos jobs) ----------
   Image tokens ≈ width × height / 750 (Anthropic's vision docs), and at most
   4,784 for one image on the high-resolution models (long edge up to 2,576 px;
   claude-api skill, model-migration.md). A YouTube hqdefault thumbnail is
   480 × 360 = 231 tokens. Unknown size: the most. */
const IMAGE_TOKENS_MAX=4784;
function imageBlocks(messages){
  const out=[];
  for(const m of messages||[])if(Array.isArray(m.content))for(const b of m.content)if(b&&b.type==='image')out.push(b);
  return out;
}
function withoutImageData(messages){
  return (messages||[]).map(m=>Array.isArray(m.content)?Object.assign({},m,{content:m.content.map(b=>b&&b.type==='image'?{type:'image'}:b)}):m);
}
/* Width and height of a JPEG from its SOF marker, or null. */
function jpegSize(buf){
  if(!buf||buf.length<4||buf[0]!==0xFF||buf[1]!==0xD8)return null;
  let i=2;
  while(i+9<buf.length){
    if(buf[i]!==0xFF){i++;continue}
    const mk=buf[i+1]; if(mk===0xD8||mk===0x01||(mk>=0xD0&&mk<=0xD7)){i+=2;continue}
    const len=buf.readUInt16BE(i+2);
    if(mk>=0xC0&&mk<=0xCF&&mk!==0xC4&&mk!==0xC8&&mk!==0xCC)return {h:buf.readUInt16BE(i+5),w:buf.readUInt16BE(i+7)};
    i+=2+len;
  }
  return null;
}
function imageTokens(b){
  const src=b&&b.source; if(!src||src.type!=='base64')return IMAGE_TOKENS_MAX;
  const d=jpegSize(Buffer.from(src.data,'base64')); if(!d)return IMAGE_TOKENS_MAX;
  const k=Math.min(1,2576/Math.max(d.w,d.h));
  return Math.min(IMAGE_TOKENS_MAX,Math.ceil(Math.round(d.w*k)*Math.round(d.h*k)/750));
}

/* ---------- the ledger ----------
   docs/batch/ledger.json: {cap, runs:[{job, mode, batch_id, model, status,
   tokens, cost_usd, estimate_usd, date, run_id}]}. A run is entered as
   "submitted" with its ceiling the moment its batch exists, so a second run
   cannot spend the same money; when it ends its real cost replaces the
   ceiling. Two copies are merged by batch id, the ended entry winning. */
function mergeLedgers(...ls){
  const by=new Map();
  for(const l of ls)for(const r of (l&&l.runs)||[]){
    const k=r.batch_id||('?'+r.date+r.job);
    const o=by.get(k);
    if(!o||(o.status!=='ended'&&r.status==='ended'))by.set(k,r);
  }
  return {cap:CAP_USD,runs:[...by.values()].sort((a,b)=>String(a.date).localeCompare(String(b.date)))};
}
/* What the programme has spent, in cents: real cost of the ended runs, the
   ceiling of those still running. */
function spentCents(l){
  return ((l&&l.runs)||[]).reduce((s,r)=>s+cents(r.status==='ended'?(r.cost_usd||0):(r.estimate_usd||0)),0);
}
/* May a run with this ceiling be sent? Refused when spent + ceiling > $90. */
function capCheck(l,estimateUsd){
  const spent=spentCents(l), est=cents(estimateUsd), after=spent+est;
  return {ok:after<=cents(CAP_USD),spent:spent/100,estimate:est/100,after:after/100,
    why:after<=cents(CAP_USD)?'':'refused: '+usd(spent)+' spent + '+usd(est)+' this run at most = '+usd(after)+', over the $'+CAP_USD+' stop'};
}

/* The pilot: the first 10 items in the job's own stated order. */
const pilotOf=items=>items.slice(0,PILOT_N);

/* ---------- reading results ----------
   One line of the results file per request (batches.md): result.type is
   succeeded, errored, canceled or expired. A succeeded one still fails here
   when it stopped for a refusal, at max_tokens, or paused (a server-tool loop
   that a batch cannot resume), or when its text is not the JSON asked for. */
function textOf(message){
  return (message.content||[]).filter(b=>b.type==='text').map(b=>b.text).join('');
}
/* The answer's JSON: the whole text (structured outputs), else the last
   ```json fence, else the last {...} span. */
function extractJson(text){
  const s=String(text||'').trim();
  try{return JSON.parse(s)}catch(e){}
  const f=[...s.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)];
  for(let i=f.length-1;i>=0;i--){try{return JSON.parse(f[i][1])}catch(e){}}
  const a=s.lastIndexOf('{'); if(a<0)return undefined;
  for(let i=a;i>=0;i=s.lastIndexOf('{',i-1)){
    try{return JSON.parse(s.slice(i,s.lastIndexOf('}')+1))}catch(e){}
    if(i===0)break;
  }
  return undefined;
}
function parseResults(lines,validate,modelOf){
  const ok=[],failed=[], by={};
  for(const line of lines){
    const r=typeof line==='string'?JSON.parse(line):line;
    const id=r.custom_id, res=r.result||{};
    if(res.type!=='succeeded'){
      const e=res.error&&res.error.error;
      failed.push({id,reason:res.type+(e?' ('+e.type+')':'')});continue;
    }
    const m=res.message, model=(modelOf&&modelOf(id))||m.model; by[model]=addUsage(by[model],m.usage);
    if(m.stop_reason==='refusal'){failed.push({id,reason:'refusal'+(m.stop_details&&m.stop_details.category?' ('+m.stop_details.category+')':'')});continue}
    if(m.stop_reason==='max_tokens'){failed.push({id,reason:'max_tokens: the answer was cut off'});continue}
    if(m.stop_reason==='pause_turn'){failed.push({id,reason:'pause_turn: the server-tool loop paused; a batch cannot resume it'});continue}
    const data=extractJson(textOf(m));
    if(data===undefined){failed.push({id,reason:'no JSON in the answer'});continue}
    const bad=validate?validate(data,id):'';
    /* a failed answer is still paid for: its usage is counted above */
    if(bad){failed.push({id,reason:'invalid answer: '+bad});continue}
    ok.push({id,data,usage:m.usage});
  }
  return {ok,failed,usage:by};
}

/* custom_id: 1–64 of [A-Za-z0-9_-] (Message Batches). */
const safeId=s=>String(s).replace(/[^A-Za-z0-9_-]+/g,'_').slice(0,64);

/* A markdown table cell. */
const cell=s=>String(s==null?'':s).replace(/\|/g,'\\|').replace(/\r?\n/g,' ');

module.exports={PRICES,OPENAI_MODEL,SEARCH_USD,CAP_USD,ACCOUNT_LIMIT_USD,PILOT_N,cents,usd,fmtInt,addUsage,costOf,costOfAll,costLine,
  roughTokens,ceilingOf,IMAGE_TOKENS_MAX,imageBlocks,withoutImageData,jpegSize,imageTokens,mergeLedgers,spentCents,capCheck,pilotOf,textOf,extractJson,parseResults,safeId,cell};
