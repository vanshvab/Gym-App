#!/usr/bin/env node
/* The merge queue behind scripts/ship.sh — first come, first served, in batches.

   Why (11 Dec): about twenty sessions pushed through one lock with no order,
   and every session re-ran tests after every other session's push: about three
   pushes an hour, finished work waiting for hours.

   The queue lives on origin, because sessions share nothing else: the branch
   `queue_branch` (scripts/ship.conf) holds one file, queue.json. That branch
   only ever moves forward (no delete, no force — the sessions' proxy refuses
   both); every change is a commit on top of the last, and a change that lost
   a race is built again on the newer one. A submitted commit becomes a parent
   of the queue commit that lists it, so whoever runs the queue can fetch it.

     queue.json = { next, tickets:[{n,id,who,head,base,subject,at}],
                    holder:{id,who,at}|null, results:{id:{state,at,sha,log}} }

   One session at a time HOLDS the queue (holder, its beat every minute; a
   holder silent for SHIP_QUEUE_STALE seconds, 600 by default, is taken over).
   The holder takes every ticket queued at that moment, in ticket order, and:
     1. puts them on the newest main, in order, in a worktree of its own —
        a ticket that does not apply is dropped with the conflict as its log;
     2. moves the cache version past main's;
     3. runs the FULL suite once on the whole batch;
     4. green: pushes the batch to main — every push has passed the full suite;
        red: finds the first ticket whose prefix makes the failing tests fail
        (bisection, only those tests), drops it with its log, and goes back
        to 1 with the rest — the full suite runs again before anything goes;
     5. records each ticket's result and lets go.
   While it holds the queue it also holds the old lock (lock_branch), so a
   session still running an older ship.sh cannot push between its test and its push.

     node scripts/ship-queue.js submit    queue HEAD (commits on top of origin/main), wait
                                          for its result, run the queue when it is your turn
     node scripts/ship-queue.js status    print the queue                (scripts/ship.sh status)
     node scripts/ship-queue.js cancel N  take ticket #N out (a session that was stopped while
                                          queued; its author sees "cancelled")

   Settings (real values otherwise): SHIP_QUEUE_POLL (15 s), SHIP_QUEUE_STALE
   (600 s), SHIP_QUEUE_BEAT (60 s), SHIP_QUEUE_WAIT (14400 s), SHIP_TEST_CMD
   (node scripts/run-tests.js), SHIP_QUEUE_REMOTE (origin). */
'use strict';
const fs=require('fs'),os=require('os'),path=require('path'),{execFileSync,spawn}=require('child_process');

const ROOT=path.resolve(__dirname,'..');
const conf=(()=>{const o={};try{for(const l of fs.readFileSync(path.join(ROOT,'scripts','ship.conf'),'utf8').split('\n')){const m=l.match(/^(\w+)=(.*)$/);if(m)o[m[1]]=m[2].trim()}}catch(e){}return o})();
const REMOTE=process.env.SHIP_QUEUE_REMOTE||'origin';
const QB=conf.queue_branch||'ship-queue', QREF='refs/heads/'+QB, LOCAL='refs/ship-queue/tip';
const LOCK=conf.lock_branch||'';
const POLL=+(process.env.SHIP_QUEUE_POLL||15)*1000, STALE=+(process.env.SHIP_QUEUE_STALE||600)*1000;
const BEAT=+(process.env.SHIP_QUEUE_BEAT||60)*1000, WAIT=+(process.env.SHIP_QUEUE_WAIT||14400)*1000;
const TEST_CMD=process.env.SHIP_TEST_CMD||'node scripts/run-tests.js';
const ME=`${os.hostname()}-${process.pid}-${Date.now()}`;
const WHO=process.env.CLAUDE_SESSION_URL||`${os.hostname()}:${process.pid}`;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const log=s=>console.log('[queue] '+s);

function git(args,opt){return execFileSync('git',args,Object.assign({cwd:ROOT,encoding:'utf8',stdio:['pipe','pipe','pipe'],maxBuffer:1e8},opt||{}))}
const tryGit=(a,o)=>{try{return git(a,o)}catch(e){return null}};

/* ---------- the shared state on origin ---------- */
const EMPTY=()=>({next:1,tickets:[],holder:null,results:{}});
function fetchState(){
  const tip=(tryGit(['ls-remote',REMOTE,QREF])||'').split('\t')[0].trim();
  if(!tip)return{tip:'',st:EMPTY()};
  git(['fetch','-q',REMOTE,`+${QREF}:${LOCAL}`]);
  const raw=tryGit(['show',tip+':queue.json']);
  let st=EMPTY();try{if(raw)st=Object.assign(EMPTY(),JSON.parse(raw))}catch(e){}
  return{tip,st};
}
/* Change the state: fn(state) edits it in place (return false to change
   nothing); built on the newest tip, retried when another session won the race.
   extra: commits to make reachable from the queue (a submitted HEAD). */
async function mutate(fn,subject,extra){
  for(let i=0;i<60;i++){
    const {tip,st}=fetchState();
    if(fn(st)===false)return st;
    const blob=git(['hash-object','-w','--stdin'],{input:JSON.stringify(st,null,1)+'\n'}).trim();
    const tree=git(['mktree'],{input:`100644 blob ${blob}\tqueue.json\n`}).trim();
    const parents=(tip?['-p',tip]:[]).concat(...(extra||[]).map(x=>['-p',x]));
    const c=git(['commit-tree',tree,...parents,'-m',subject]).trim();
    try{git(['push','-q',REMOTE,`${c}:${QREF}`]);return st}
    catch(e){
      const now=(tryGit(['ls-remote',REMOTE,QREF])||'').split('\t')[0].trim();
      if(now===tip)throw new Error('origin refuses the queue branch: '+String(e.stderr||e.message).trim().split('\n').slice(-3).join(' | '));
      await sleep(200+Math.random()*800);   // someone else changed it first: build on theirs
    }
  }
  throw new Error('the queue kept changing under this session (60 tries)');
}
const alive=h=>h&&Date.now()-h.at<STALE;
function trimResults(st){const ids=Object.keys(st.results).sort((a,b)=>st.results[b].at-st.results[a].at);for(const id of ids.slice(50))delete st.results[id]}

/* ---------- status ---------- */
function status(){
  const {st}=fetchState(), now=Date.now(), age=t=>Math.round((now-t)/1000)+' s';
  console.log(st.holder?`holder: ${st.holder.who} — last beat ${age(st.holder.at)} ago${alive(st.holder)?'':' (stale: will be taken over)'}`:'holder: none');
  console.log(st.tickets.length?`queued (${st.tickets.length}), first in first out:`:'queued: nothing');
  for(const t of st.tickets)console.log(`  #${t.n}  ${t.head.slice(0,7)}  ${age(t.at)}  ${t.who}  ${t.subject.slice(0,70)}`);
  const res=Object.entries(st.results).sort((a,b)=>b[1].at-a[1].at).slice(0,10);
  if(res.length)console.log('last results:');
  for(const [id,r] of res)console.log(`  ${r.state.padEnd(8)} ${age(r.at)} ago  ${r.subject?r.subject.slice(0,60):id}${r.sha?'  → '+r.sha.slice(0,7):''}`);
}

/* ---------- running the queue ---------- */
function run(cmd,cwd,env){
  return new Promise(res=>{
    const p=spawn('bash',['-c',cmd],{cwd,env:Object.assign({},process.env,env||{}),stdio:['ignore','pipe','pipe']});
    let out='',so='';p.stdout.on('data',d=>{out+=d;so+=d;process.stdout.write(d)});p.stderr.on('data',d=>{out+=d;process.stderr.write(d)});
    p.on('close',code=>res({code,out,so}));
  });
}
function version(file){try{const m=fs.readFileSync(file,'utf8').match(/overhuman-v(\d+)/);return m?+m[1]:null}catch(e){return null}}

/* Put the tickets on main in order in the worktree; return what applied. */
function apply(wt,tickets){
  const w=(a,o)=>git(a,Object.assign({cwd:wt},o||{}));
  w(['checkout','-q','--detach',`${REMOTE}/main`]);
  const ok=[], dropped=[];
  for(const t of tickets){
    const commits=w(['rev-list','--reverse',`${t.base}..${t.head}`]).trim().split('\n').filter(Boolean);
    const start=w(['rev-parse','HEAD']).trim();
    let err=null;
    for(const c of commits){
      try{w(['cherry-pick','--allow-empty','--keep-redundant-commits',c])}
      catch(e){err=String(e.stdout||'')+String(e.stderr||'');tryGit(['cherry-pick','--abort'],{cwd:wt});break}
    }
    if(err){w(['reset','-q','--hard',start]);dropped.push({t,log:'Does not apply on main ('+w(['rev-parse','--short',`${REMOTE}/main`]).trim()+'):\n'+err.slice(-3000)})}
    else ok.push({t,tip:w(['rev-parse','HEAD']).trim()});
  }
  return{ok,dropped};
}
/* The cache version past main's, in the last commit of the batch. */
function bump(wt){
  const sw=path.join(wt,'public','sw.js');if(!fs.existsSync(sw))return null;
  const rem=+(git(['show',`${REMOTE}/main:public/sw.js`],{cwd:wt}).match(/overhuman-v(\d+)/)||[0,0])[1];
  const cur=version(sw);const n=cur>rem?cur:Math.max(cur,rem)+1;
  if(n!==cur){fs.writeFileSync(sw,fs.readFileSync(sw,'utf8').replace(/overhuman-v\d+/g,'overhuman-v'+n));git(['commit','-q','--amend','--no-edit','public/sw.js'],{cwd:wt})}
  return n;
}
async function failingIn(wt,files){
  const out=path.join(os.tmpdir(),'shipq-failed-'+process.pid+'.json');try{fs.unlinkSync(out)}catch(e){}
  const r=await run(TEST_CMD+(files?' '+files.join(' '):''),wt,{FAILED_OUT:out});
  let bad=[];try{bad=JSON.parse(fs.readFileSync(out,'utf8'))}catch(e){}
  if(r.code!==0&&!bad.length)bad=[{file:'(the test run itself)',line:'exit '+r.code,out:r.out.slice(-3000)}];
  return bad;
}

async function serve(){
  tryGit(['worktree','prune']);   // left behind by a holder that was stopped
  const wt=fs.mkdtempSync(path.join(os.tmpdir(),'shipq-wt-'));
  git(['worktree','add','-q','--detach',wt,'HEAD']);
  let lockSha='', lockTimer=null;
  const beat=setInterval(()=>{mutate(st=>{if(!st.holder||st.holder.id!==ME)return false;st.holder.at=Date.now()},'ship queue: beat').catch(()=>{})},BEAT);
  try{
    if(LOCK){
      log('taking the old lock too ('+LOCK+'), so an older ship.sh cannot push in between');
      /* Waited for without blocking: the queue's beat keeps going meanwhile (a
         synchronous wait stopped it, and the queue looked dead after 600 s). */
      const r=await run('bash scripts/ship-lock.sh acquire '+LOCK,ROOT);
      lockSha=r.code===0?r.so.trim().split('\n').pop().trim():'';
      if(!lockSha)throw new Error('could not take the old lock ('+LOCK+')');
      lockTimer=setInterval(()=>{try{lockSha=execFileSync('bash',[path.join(ROOT,'scripts','ship-lock.sh'),'beat',LOCK,lockSha],{cwd:ROOT,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}catch(e){}},120000);
    }
    const {st}=fetchState();
    let batch=st.tickets.slice().sort((a,b)=>a.n-b.n);
    const results={};
    for(let round=1;batch.length&&round<=8;round++){
      git(['fetch','-q',REMOTE,'main']);git(['fetch','-q',REMOTE,`+${QREF}:${LOCAL}`]);
      log(`round ${round}: ${batch.length} ticket(s) — ${batch.map(t=>'#'+t.n).join(' ')}`);
      const {ok,dropped}=apply(wt,batch);
      for(const d of dropped){results[d.t.id]={state:'dropped',log:d.log};log(`#${d.t.n} dropped: does not apply`)}
      batch=ok.map(x=>x.t);
      if(!batch.length)break;
      const v=bump(wt);
      log(`full suite on the batch of ${batch.length}${v?' (v'+v+')':''}`);
      const bad=await failingIn(wt,null);
      if(!bad.length){
        /* Still ours? A taken-over holder must not push. */
        const {st:now}=fetchState();
        if(!now.holder||now.holder.id!==ME)throw new Error('the queue was taken over while testing; nothing pushed');
        const p=await run('bash scripts/ship-push.sh '+REMOTE,wt);
        if(p.code===0){
          const head=git(['rev-parse','HEAD'],{cwd:wt}).trim();
          ok.forEach((x,i)=>{results[x.t.id]={state:'pushed',sha:i===ok.length-1?head:x.tip}});
          log(`pushed ${batch.length} ticket(s) to main: ${head.slice(0,7)}`);
          batch=[];break;
        }
        if(p.code===10){log('main moved under the batch: putting it on the newer main again');continue}
        for(const t of batch)results[t.id]={state:'refused',log:p.out.slice(-3000)};
        batch=[];break;
      }
      const files=bad.map(b=>b.file).filter(f=>/^test\//.test(f));
      log('red: '+bad.map(b=>b.file).join(', '));
      /* Which ticket? Prefix tips, without the bump: main alone, then halves. */
      const tips=ok.map(x=>x.tip), at=k=>k===0?git(['rev-parse',`${REMOTE}/main`]).trim():tips[k-1];
      /* Only the failing files that exist at that point: a test a ticket adds cannot fail
         before it (12 Dec: a new test missing on main was read as "main itself fails"
         and blocked the whole batch). None there = it passes there. */
      const failsAt=async k=>{git(['checkout','-q','--detach',at(k)],{cwd:wt});
        const here=files.filter(f=>tryGit(['cat-file','-e',at(k)+':'+f],{cwd:wt})!==null);
        if(files.length&&!here.length)return false;
        return(await failingIn(wt,here.length?here:null)).length>0};
      if(!files.length||await failsAt(0)){
        const why=files.length?'main itself fails '+files.join(', ')+' — nothing in this batch is to blame':'the test run failed as a whole';
        for(const t of batch)results[t.id]={state:'blocked',log:why+'\n\n'+bad.map(b=>b.file+' | '+b.line+'\n'+b.out).join('\n\n').slice(-6000)};
        log('STOP: '+why);batch=[];break;
      }
      if(!await failsAt(tips.length)){log('the failure did not come back on its own: running the full suite again');continue}
      let lo=0,hi=tips.length;              // passes at lo, fails at hi
      while(hi-lo>1){const mid=(lo+hi)>>1;if(await failsAt(mid))hi=mid;else lo=mid}
      const culprit=batch[hi-1];
      results[culprit.id]={state:'dropped',log:'Makes these tests fail on main with the tickets before it:\n'+bad.map(b=>b.file+' | '+b.line+'\n'+b.out).join('\n\n').slice(-6000)};
      log(`#${culprit.n} dropped: its tests fail — the rest goes through the full suite again`);
      batch=batch.filter(t=>t!==culprit);
    }
    for(const t of batch)results[t.id]={state:'blocked',log:'the batch did not settle in 8 rounds'};
    await mutate(st=>{
      const subj=id=>(st.tickets.find(t=>t.id===id)||{}).subject;
      for(const id in results)st.results[id]=Object.assign({at:Date.now(),subject:subj(id)},results[id]);
      st.tickets=st.tickets.filter(t=>!results[t.id]);
      if(st.holder&&st.holder.id===ME)st.holder=null;
      trimResults(st);
    },'ship queue: results');
  }catch(e){
    await mutate(st=>{if(!st.holder||st.holder.id!==ME)return false;st.holder=null},'ship queue: holder lets go').catch(()=>{});
    throw new Error('running the queue failed, the tickets stay queued for the next holder: '+e.message);
  }finally{
    clearInterval(beat);if(lockTimer)clearInterval(lockTimer);
    if(lockSha)try{execFileSync('bash',[path.join(ROOT,'scripts','ship-lock.sh'),'release',LOCK,lockSha],{cwd:ROOT,stdio:'ignore'})}catch(e){}
    tryGit(['worktree','remove','--force',wt]);
  }
}

async function submit(){
  git(['fetch','-q',REMOTE,'main']);
  const head=git(['rev-parse','HEAD']).trim(), base=git(['merge-base','HEAD',`${REMOTE}/main`]).trim();
  if(head===base){log('nothing to push');return 0}
  const subject=git(['log','-1','--format=%s',head]).trim();
  const id=ME;let n=0;
  await mutate(st=>{n=st.next++;st.tickets.push({n,id,who:WHO,head,base,subject,at:Date.now()})},'ship queue: #'+'? '+subject.slice(0,60),[head]);
  log(`queued as #${n} (${head.slice(0,7)}): ${subject.slice(0,70)}`);
  const t0=Date.now();let said='';
  for(;;){
    const {st}=fetchState();
    const r=st.results[id];
    if(r){
      if(r.state==='pushed'){log(`#${n} is in main: ${r.sha.slice(0,7)}`);return 0}
      log(`#${n} ${r.state}:`);console.log(r.log||'');return 1;
    }
    if(!st.tickets.some(t=>t.id===id))throw new Error('ticket #'+n+' left the queue without a result');
    if(!alive(st.holder)){
      let won=false;
      await mutate(s=>{if(alive(s.holder))return false;s.holder={id:ME,who:WHO,at:Date.now()};won=true},'ship queue: '+WHO+' holds it');
      if(won){log((st.holder?'took over a silent queue':'running the queue')+' — this session tests and pushes the batch');await serve();continue}
    }
    const ahead=st.tickets.filter(t=>t.n<n).length, msg=`waiting: ${ahead} ticket(s) ahead, holder ${st.holder?st.holder.who:'none'}`;
    if(msg!==said){log(msg);said=msg}
    if(Date.now()-t0>WAIT)throw new Error('waited '+WAIT/1000+' s; the ticket stays queued — run ship.sh again to wait for it');
    await sleep(POLL);
  }
}

async function cancel(n){
  let found=null;
  await mutate(st=>{found=st.tickets.find(t=>t.n===n);if(!found)return false;
    st.tickets=st.tickets.filter(t=>t!==found);
    st.results[found.id]={state:'cancelled',at:Date.now(),subject:found.subject,log:'taken out of the queue by '+WHO};trimResults(st)},'ship queue: cancel #'+n);
  log(found?`#${n} taken out: ${found.subject.slice(0,70)}`:`no ticket #${n} in the queue`);
  return found?0:1;
}

if(require.main===module){
  const cmd=process.argv[2];
  (cmd==='status'?Promise.resolve(status()).then(()=>0):cmd==='submit'?submit():cmd==='cancel'?cancel(+process.argv[3]):Promise.reject(new Error('usage: ship-queue.js submit|status|cancel N')))
    .then(c=>process.exit(c||0),e=>{console.error('STOP: '+e.message);process.exit(1)});
}
module.exports={EMPTY,alive};
