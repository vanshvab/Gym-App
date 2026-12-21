/* OVERHUMAN — run.js's path for a job whose provider is OpenAI (the "review"
   job: the second opinion). The same steps and the same ledger as a Claude
   run, so one $90 stop covers both providers (Ivan, 21 Dec):
     1. refused unless the model's batch price is confirmed in lib.js PRICES;
     2. refused when spent + this run's ceiling > $90 (both providers' runs);
     3. the batch file is uploaded, the batch created, entered in the ledger at
        its ceiling at once, or resumed with --batch-id, never sent twice;
     4. polled every 60 s until it ends or the job's time runs out;
     5. the output and error files read; the real cost replaces the ceiling;
     6. the report under docs/batch/review/, for publish.sh.
   Logs carry counts, ids, token totals and cost; never the key, never a
   request or an answer. */
'use strict';
const fs=require('fs'),path=require('path');
const L=require('./lib.js'), O=require('./openai.js');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

async function run(o){
  const R=require('./run.js'), {job,mode,sel,reqs,ceil,runId,resume,deadline,done}=o, log=R.log;
  const price=L.PRICES[job.model];
  if(!price||price.provider!=='openai'||price.confirmed!==true){
    const why='refused: the batch price of '+job.model+' is not confirmed in scripts/batch/lib.js PRICES (read OpenAI\'s pricing page, set it, confirmed:true)';
    log(why);return done({status:'refused',why});
  }
  let ledger=L.mergeLedgers(R.readLocalLedger(),R.readRemoteLedger().ledger);
  const base={job:job.id,mode,run_id:runId,commit:process.env.GITHUB_SHA||'',date:new Date().toISOString(),provider:'openai',model:job.model,stage:1};
  let batchId=resume;
  try{
    if(!resume){
      const chk=L.capCheck(ledger,ceil.usd);
      log('programme: $'+chk.spent.toFixed(2)+' spent, this run at most $'+chk.estimate.toFixed(2)+', $'+chk.after.toFixed(2)+' of $'+L.CAP_USD);
      if(!chk.ok){log(chk.why);return done({status:'refused',why:chk.why,spent:chk.spent,estimate:chk.estimate})}
      batchId=(await O.createBatch(reqs.map(r=>r.line))).id;
      log('created '+batchId+' with '+reqs.length+' requests');
      ledger=R.upsert(ledger,Object.assign({},base,{batch_id:batchId,status:'submitted',estimate_usd:+ceil.usd.toFixed(2)}));
      R.writeLedger(ledger); R.pushLedger(ledger,'batch ledger: '+job.id+' '+mode+' submitted '+batchId);
    }else if(!ledger.runs.find(r=>r.batch_id===batchId)){
      ledger=R.upsert(ledger,Object.assign({},base,{batch_id:batchId,status:'submitted',estimate_usd:+ceil.usd.toFixed(2)}));
      R.writeLedger(ledger); R.pushLedger(ledger,'batch ledger: '+job.id+' resumed '+batchId);
    }
    let b;
    for(;;){
      b=await O.getBatch(batchId); const n=b.request_counts||{};
      log(batchId+' '+b.status+': completed '+n.completed+', failed '+n.failed+' of '+n.total);
      if(O.ENDED.has(b.status))break;
      if(Date.now()+60000>deadline)return done({status:'timeout',batch_id:batchId,stage:1});
      await sleep(60000);
    }
    const lines=(await O.fileLines(b.output_file_id)).concat(await O.fileLines(b.error_file_id));
    const res=O.parseOpenAI(lines,d=>job.validate(d),job.model);
    const got=new Set(lines.map(l=>l.custom_id));
    for(const r of reqs)if(!got.has(r.custom_id))res.failed.push({id:r.custom_id,reason:'no answer (batch '+b.status+')'});
    const entry=ledger.runs.find(r=>r.batch_id===batchId);
    ledger=R.upsert(ledger,Object.assign({},entry,{status:'ended',tokens:res.usage,cost_usd:+L.costOfAll(res.usage).toFixed(4),ended:new Date().toISOString(),failed:res.failed.length}));
    R.writeLedger(ledger); R.pushLedger(ledger,'batch ledger: '+job.id+' '+mode+' ended '+batchId);
    const total=L.spentCents(ledger)/100, line=L.costLine(res.usage,total), over=total>L.CAP_USD;
    log('cost: '+line);
    const rep=job.report(sel,res), dir=path.join(R.ROOT,'docs/batch',job.id); fs.mkdirSync(dir,{recursive:true});
    const stem=mode+'-'+runId, rel=p=>path.relative(R.ROOT,p);
    const md=['# Batch '+job.id+' '+mode+': proposals','','**Cost:** '+line,'',
      over?'**STOP: the programme total is over Ivan\'s $'+L.CAP_USD+' stop. No further batch runs; the workflow refuses them.**\n':null,
      'Run '+runId+'; OpenAI batch '+batchId+'; commit '+(process.env.GITHUB_SHA||'').slice(0,8)+'. Items: '+sel.length+', '+job.order+'.','',
      'Nothing in this PR changes the app: it holds proposals only. Ivan approves each one.','',
      res.failed.length?'## Failures ('+res.failed.length+')\n\n'+res.failed.map(f=>'- `'+f.id+'`: '+f.reason).join('\n'):'## Failures\n\nnone','',rep.markdown].filter(x=>x!==null).join('\n');
    const mdFile=path.join(dir,stem+'.md'), jsFile=path.join(dir,stem+'.json');
    fs.writeFileSync(mdFile,md+'\n');
    fs.writeFileSync(jsFile,JSON.stringify({job:job.id,mode,run_id:runId,batch_id:batchId,provider:'openai',model:job.model,cost:res.usage,failures:res.failed,proposals:rep.proposals,answers:rep.answers},null,1)+'\n');
    const bodyFile=o.stateFileBody||path.join(R.ROOT,'.batch-review.body.md');
    fs.writeFileSync(bodyFile,(md.length>60000?md.slice(0,60000)+'\n\n… cut here: the whole report is '+rel(mdFile)+' in this PR.':md)+'\n');
    return done({status:'done',batch_id:batchId,cost_line:line,over_cap:over,files:[rel(mdFile),rel(jsFile),R.LEDGER_FILE],body:bodyFile,
      title:'Batch '+job.id+' '+mode+': proposals',failures:res.failed.length,proposals:rep.proposals.length});
  }catch(e){
    log(String(e&&e.message||e).split('\n')[0].slice(0,200)); R.writeLedger(ledger);
    return done({status:'error',why:String(e&&e.message||'error').split('\n')[0].slice(0,200),batch_id:batchId||''});
  }
}
module.exports={run};
