#!/usr/bin/env node
/* OVERHUMAN — run one job of the batch programme on the Message Batches API.

     node scripts/batch/run.js --job <id> --mode pilot|full [--batch-id <id>]
                               [--run-id <n>] [--wait-min 300] [--extra-md file]
                               [--state <file>] [--dry]

   Called by .github/workflows/batch.yml, the only place the key exists
   (secret ANTHROPIC_BATCH_KEY → ANTHROPIC_API_KEY on that one step). Ivan,
   15 Dec: "Never print, log or commit the key." So this file never reads the
   key itself (the SDK reads it from the environment), prints only counts, ids,
   token totals and cost, and gives every child process an environment
   without it.

   Steps:
     1. the job's items (real repo data), the pilot's 10 or all; its $0 part
        (prepare); the requests;
     2. the ledger: docs/batch/ledger.json here, merged with the copy on the
        branch batch/ledger (pushed by every run, so a PR nobody merged still
        counts); refused when spent + this run's ceiling > $90;
     3. the batch is created and entered in the ledger at its ceiling at once;
        with --batch-id an existing batch is resumed instead (a run that timed
        out), never resubmitted;
     4. polled every 60 s until it ends, or until --wait-min: then the state is
        written and the workflow says how to resume;
     5. the results are streamed, keyed by custom_id; errored, expired,
        canceled, refused, cut off and unparseable items are listed as
        failures; a job with a second stage (stores) sends its second batch;
     6. the real cost replaces the ceiling in the ledger; the report, the
        proposals and the ledger are written under docs/batch/; the PR body
        (cost line first) and a state file for the workflow are written.
   --dry builds everything up to the requests and prints the ceiling, with no
   network: it is how the pilot and full costs in the report were worked out. */
'use strict';
const fs=require('fs'),path=require('path'),cp=require('child_process');
const L=require('./lib.js');
const ROOT=path.join(__dirname,'..','..');
const JOBS={catalogue:require('./jobs/catalogue.js'),strings:require('./jobs/strings.js'),sources:require('./jobs/sources.js'),
  stores:require('./jobs/stores.js'),food:require('./jobs/food.js'),formulas:require('./jobs/formulas.js'),texts:require('./jobs/texts.js'),
  technique:require('./jobs/technique.js'),video:require('./jobs/video.js'),photos:require('./jobs/photos.js'),
  review:require('./jobs/review.js')};
const ALIAS={muscles:'catalogue'};
const REPO=process.env.GITHUB_REPOSITORY||'vanshvab/gym-app';
const LEDGER_FILE='docs/batch/ledger.json', LEDGER_BRANCH='batch/ledger';

const log=s=>console.log('[batch] '+s);
const arg=(a,f,d)=>{const i=a.indexOf(f);return i>=0&&a[i+1]!==undefined&&!a[i+1].startsWith('--')?a[i+1]:d};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* children never see the key */
const childEnv=()=>{const e=Object.assign({},process.env);delete e.ANTHROPIC_API_KEY;delete e.ANTHROPIC_AUTH_TOKEN;delete e.OPENAI_API_KEY;return e};
const gh=(args,input)=>cp.execFileSync('gh',args,{env:childEnv(),input,stdio:['pipe','pipe','pipe']}).toString();
/* An API error, without its body: status, type and request id. */
const apiErr=e=>'API error'+(e&&e.status?' '+e.status:'')+(e&&e.error&&e.error.error&&e.error.error.type?' '+e.error.error.type:'')+(e&&e.requestID?' (request '+e.requestID+')':'');

function jobOf(id){const j=JOBS[ALIAS[id]||id];if(!j)throw new Error('unknown job '+id+' (jobs: '+Object.keys(JOBS).concat(Object.keys(ALIAS)).join(', ')+')');return j}
function select(job,items,mode){return mode==='pilot'?(job.pilot?job.pilot(items):L.pilotOf(items)):items}
/* The items a request is sent for: all, or those the job can send (a video
   oEmbed no longer serves, a photo of a folded movement, are reported by script). */
const toSend=(job,sel)=>job.sendable?sel.filter(job.sendable):sel;
function requestsOf(job,sel){
  const reqs=toSend(job,sel).map(it=>job.buildRequest(it)), ids=new Set();
  for(const r of reqs){if(!/^[A-Za-z0-9_-]{1,64}$/.test(r.custom_id))throw new Error('bad custom_id '+r.custom_id);
    if(ids.has(r.custom_id))throw new Error('custom_id twice: '+r.custom_id);ids.add(r.custom_id)}
  return reqs;
}
/* The ceiling of a whole run: the first batch, plus the second stage if any. */
function ceilingRun(job,sel,reqs){
  const c=L.ceilingOf(job,reqs);
  if(job.stage2Ceiling){const c2=L.ceilingOf(job,job.stage2Ceiling(sel));c.usd+=c2.usd;c.inTok+=c2.inTok;c.outTok+=c2.outTok}
  return c;
}

/* ---------- the ledger: here and on its own branch ---------- */
function readLocalLedger(){try{return JSON.parse(fs.readFileSync(path.join(ROOT,LEDGER_FILE),'utf8'))}catch(e){return {cap:L.CAP_USD,runs:[]}}}
function readRemoteLedger(){
  try{const j=JSON.parse(gh(['api','repos/'+REPO+'/contents/'+LEDGER_FILE+'?ref='+encodeURIComponent(LEDGER_BRANCH)]));
    return {ledger:JSON.parse(Buffer.from(j.content,'base64').toString('utf8')),sha:j.sha}}
  catch(e){return {ledger:null,sha:null}}
}
function pushLedger(ledger,msg){
  try{
    let sha=null;
    try{sha=JSON.parse(gh(['api','repos/'+REPO+'/contents/'+LEDGER_FILE+'?ref='+encodeURIComponent(LEDGER_BRANCH)])).sha}
    catch(e){ /* no branch yet: cut it from main */
      const main=JSON.parse(gh(['api','repos/'+REPO+'/git/ref/heads/main'])).object.sha;
      gh(['api','-X','POST','repos/'+REPO+'/git/refs','-f','ref=refs/heads/'+LEDGER_BRANCH,'-f','sha='+main]);
    }
    const body={message:msg,branch:LEDGER_BRANCH,content:Buffer.from(JSON.stringify(ledger,null,1)+'\n').toString('base64')};
    if(sha)body.sha=sha;
    gh(['api','-X','PUT','repos/'+REPO+'/contents/'+LEDGER_FILE,'--input','-'],JSON.stringify(body));
    log('ledger pushed to '+LEDGER_BRANCH);return true;
  }catch(e){log('WARNING: the ledger could not be pushed to '+LEDGER_BRANCH+' ('+String(e.message).split('\n')[0].slice(0,120)+'); it is still written to '+LEDGER_FILE);return false}
}
function writeLedger(ledger){fs.mkdirSync(path.join(ROOT,'docs/batch'),{recursive:true});fs.writeFileSync(path.join(ROOT,LEDGER_FILE),JSON.stringify(ledger,null,1)+'\n')}
function upsert(ledger,entry){ledger.runs=ledger.runs.filter(r=>r.batch_id!==entry.batch_id).concat([entry]);return L.mergeLedgers(ledger)}

/* ---------- the API ---------- */
function client(){
  const A=require('@anthropic-ai/sdk'), Anthropic=A.default||A.Anthropic||A;
  return new Anthropic({maxRetries:4});
}
async function waitEnded(c,id,deadline){
  for(;;){
    const b=await c.messages.batches.retrieve(id), n=b.request_counts||{};
    log(id+' '+b.processing_status+': processing '+n.processing+', succeeded '+n.succeeded+', errored '+n.errored+', expired '+n.expired+', canceled '+n.canceled);
    if(b.processing_status==='ended')return b;
    if(Date.now()+60000>deadline)return null;
    await sleep(60000);
  }
}
async function resultsOf(c,id){const lines=[];for await(const r of await c.messages.batches.results(id))lines.push(r);return lines}

async function main(){
  const a=process.argv.slice(2);
  const job=jobOf(arg(a,'--job')), mode=arg(a,'--mode','pilot'), dry=a.includes('--dry');
  if(mode!=='pilot'&&mode!=='full')throw new Error('--mode pilot|full');
  const runId=arg(a,'--run-id',String(Date.now())), resume=arg(a,'--batch-id','');
  const waitMin=+arg(a,'--wait-min','300'), stateFile=arg(a,'--state',path.join(ROOT,'.batch-state.json'));
  const deadline=Date.now()+waitMin*60000;
  const state={job:job.id,mode,run_id:runId};
  const done=s=>{Object.assign(state,s);fs.writeFileSync(stateFile,JSON.stringify(state,null,1)+'\n');log('state: '+state.status)};

  const items=job.items(ROOT), sel=select(job,items,mode), reqs=requestsOf(job,sel);
  const n=job.keyCount?job.keyCount(sel)+' keys/rows in '+sel.length+' requests':sel.length+' items';
  const ceil=ceilingRun(job,sel,reqs);
  log(job.id+' '+mode+': '+n+'; models '+[...new Set(reqs.map(r=>r.params.model))].join(', ')+'; ceiling '+L.fmtInt(ceil.inTok)+' in + '+L.fmtInt(ceil.outTok)+' out'+(ceil.searches?' + '+ceil.searches+' searches':'')+' = $'+ceil.usd.toFixed(2));
  if(dry){console.log(JSON.stringify({job:job.id,mode,requests:reqs.length,items:sel.length,ceiling:ceil}));return}
  /* A job that looks at fetched pictures is not sent without them. */
  const notReady=job.ready?job.ready(sel):'';
  if(notReady){log(notReady);return done({status:'error',why:notReady})}

  /* the second opinion goes to OpenAI: its own runner, the same ledger and stop */
  if(job.provider==='openai')return require('./run-openai.js').run({job,mode,sel,reqs,ceil,runId,resume,deadline,done,stateFileBody:stateFile+'.body.md'});
  const prep=job.prepare?job.prepare(sel):{markdown:''};
  const remote=readRemoteLedger();
  let ledger=L.mergeLedgers(readLocalLedger(),remote.ledger);
  const c=client();
  let batchId=resume, entry=ledger.runs.find(r=>r.batch_id===resume), stage=1, parent=null;
  const date=new Date().toISOString();
  const base={job:job.id,mode,run_id:runId,commit:process.env.GITHUB_SHA||'',date};

  if(!resume){
    const chk=L.capCheck(ledger,ceil.usd);
    log('programme: $'+chk.spent.toFixed(2)+' spent, this run at most $'+chk.estimate.toFixed(2)+', $'+chk.after.toFixed(2)+' of $'+L.CAP_USD);
    if(!chk.ok){log(chk.why);return done({status:'refused',why:chk.why,spent:chk.spent,estimate:chk.estimate})}
    try{batchId=(await c.messages.batches.create({requests:reqs})).id}catch(e){log(apiErr(e));return done({status:'error',why:apiErr(e)})}
    log('created '+batchId+' with '+reqs.length+' requests');
    entry=Object.assign({},base,{batch_id:batchId,stage:1,model:job.model,status:'submitted',estimate_usd:+ceil.usd.toFixed(2)});
    ledger=upsert(ledger,entry); writeLedger(ledger); pushLedger(ledger,'batch ledger: '+job.id+' '+mode+' submitted '+batchId);
  }else{
    if(!entry){ /* resumed but never entered: enter it at its ceiling */
      entry=Object.assign({},base,{batch_id:batchId,stage:1,model:job.model,status:'submitted',estimate_usd:+ceil.usd.toFixed(2)});
      ledger=upsert(ledger,entry); writeLedger(ledger); pushLedger(ledger,'batch ledger: '+job.id+' resumed '+batchId);
    }
    stage=entry.stage||1; parent=entry.parent||null;
    log('resuming '+batchId+' (stage '+stage+')');
  }

  /* stage 1 (or the stage being resumed) */
  const modelOf=new Map(reqs.map(r=>[r.custom_id,r.params.model]));
  let res1,res2=null,b2=null;
  const finish=async(id,validate)=>{
    const b=await waitEnded(c,id,deadline); if(!b)return null;
    const lines=await resultsOf(c,id);
    return L.parseResults(lines,validate,cid=>modelOf.get(cid));
  };
  try{
    if(stage===1){
      res1=await finish(batchId,(d)=>job.validate(d));
      if(!res1)return done({status:'timeout',batch_id:batchId,stage:1});
      ledger=upsert(ledger,Object.assign({},entry,{status:'ended',tokens:res1.usage,cost_usd:+L.costOfAll(res1.usage).toFixed(4),ended:new Date().toISOString(),failed:res1.failed.length}));
      if(job.stage2){
        const r2=job.stage2(sel,res1); r2.forEach(r=>modelOf.set(r.custom_id,r.params.model));
        const c2=L.ceilingOf(job,r2);
        b2=(await c.messages.batches.create({requests:r2})).id; log('created '+b2+' (stage 2) with '+r2.length+' request(s)');
        ledger=upsert(ledger,Object.assign({},base,{batch_id:b2,stage:2,parent:batchId,model:job.finalModel,status:'submitted',estimate_usd:+c2.usd.toFixed(2)}));
        writeLedger(ledger); pushLedger(ledger,'batch ledger: '+job.id+' '+mode+' stage 2 '+b2);
        res2=await finish(b2,d=>job.validate2(d));
        if(!res2){writeLedger(ledger);return done({status:'timeout',batch_id:b2,stage:2})}
        ledger=upsert(ledger,Object.assign({},ledger.runs.find(r=>r.batch_id===b2),{status:'ended',tokens:res2.usage,cost_usd:+L.costOfAll(res2.usage).toFixed(4),ended:new Date().toISOString(),failed:res2.failed.length}));
      }
    }else{ /* stage 2 resumed: the first batch's results are read again (kept 29 days) */
      res1=L.parseResults(await resultsOf(c,parent),d=>job.validate(d),cid=>modelOf.get(cid));
      b2=batchId; res2=await finish(b2,d=>job.validate2(d));
      if(!res2)return done({status:'timeout',batch_id:b2,stage:2});
      ledger=upsert(ledger,Object.assign({},entry,{status:'ended',tokens:res2.usage,cost_usd:+L.costOfAll(res2.usage).toFixed(4),ended:new Date().toISOString(),failed:res2.failed.length}));
      batchId=parent;
    }
  }catch(e){log(apiErr(e));writeLedger(ledger);return done({status:'error',why:apiErr(e),batch_id:batchId})}
  writeLedger(ledger); pushLedger(ledger,'batch ledger: '+job.id+' '+mode+' ended '+batchId);

  /* the cost of this run, every model it used */
  const by={}; for(const r of [res1,res2])if(r)for(const m of Object.keys(r.usage))by[m]=L.addUsage(by[m],{input_tokens:r.usage[m].input,output_tokens:r.usage[m].output,
    cache_read_input_tokens:r.usage[m].cacheRead,cache_creation_input_tokens:r.usage[m].cacheWrite,server_tool_use:{web_search_requests:r.usage[m].searches}});
  const total=L.spentCents(ledger)/100, line=L.costLine(by,total);
  log('cost: '+line);
  const over=total>L.CAP_USD;

  const rep=job.report(sel,res1,res2), failed=res1.failed.concat(res2?res2.failed:[]);
  const extra=arg(a,'--extra-md','');
  const dir=path.join(ROOT,'docs/batch',job.id); fs.mkdirSync(dir,{recursive:true});
  const stem=mode+'-'+runId, rel=p=>path.relative(ROOT,p);
  const md=['# Batch '+job.id+' '+mode+': proposals','',
    '**Cost:** '+line,'',
    over?'**STOP: the programme total is over Ivan\'s $'+L.CAP_USD+' stop. No further batch runs; the workflow refuses them.**':null,over?'':null,
    'Run '+runId+'; batch '+batchId+(b2?' then '+b2+' (stage 2)':'')+'; commit '+(process.env.GITHUB_SHA||'').slice(0,8)+'. Items: '+n+', '+job.order+'.'+(job.web?' Web: '+job.web+'.':''),'',
    'The account\'s own monthly limit is $'+L.ACCOUNT_LIMIT_USD+'; the programme stops itself at $'+L.CAP_USD+'.','',
    'Nothing in this PR changes the app: it holds proposals only. Ivan approves each one.','',
    failed.length?'## Failures ('+failed.length+')\n\n'+failed.map(f=>'- `'+f.id+'`: '+f.reason).join('\n'):'## Failures\n\nnone','',
    prep.markdown||null,prep.markdown?'':null, rep.markdown,'', extra&&fs.existsSync(extra)?fs.readFileSync(extra,'utf8'):null].filter(x=>x!==null).join('\n');
  const mdFile=path.join(dir,stem+'.md'), jsFile=path.join(dir,stem+'.json');
  fs.writeFileSync(mdFile,md+'\n');
  fs.writeFileSync(jsFile,JSON.stringify({job:job.id,mode,run_id:runId,batch_id:batchId,stage2_batch_id:b2,cost:by,failures:failed,proposals:rep.proposals,...(rep.answers?{answers:rep.answers}:{})},null,1)+'\n');
  const body=md.length>60000?md.slice(0,60000)+'\n\n… cut here: the whole report is '+rel(mdFile)+' in this PR.':md;
  const bodyFile=stateFile+'.body.md'; fs.writeFileSync(bodyFile,body+'\n');
  done({status:'done',batch_id:batchId,stage2_batch_id:b2,cost_line:line,over_cap:over,files:[rel(mdFile),rel(jsFile),LEDGER_FILE],body:bodyFile,
    title:'Batch '+job.id+' '+mode+': proposals',failures:failed.length,proposals:Array.isArray(rep.proposals)?rep.proposals.length:null});
}
/* exported before main runs: the review job reads the other jobs back through this module */
module.exports={JOBS,ALIAS,jobOf,select,toSend,requestsOf,ceilingRun,main,ROOT,LEDGER_FILE,readLocalLedger,readRemoteLedger,pushLedger,writeLedger,upsert,log};
if(require.main===module)main().catch(e=>{console.error('[batch] failed: '+(e&&e.status?apiErr(e):String(e&&e.message||e).split('\n')[0]));process.exit(1)});
