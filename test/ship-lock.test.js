/* The push queue (scripts/ship-lock.sh, used by scripts/ship.sh when
   lock_branch is set): one push at a time across every session.

   Why it exists: ten sessions pushing to main overtook each other, and each
   overtaken push re-ran its tests against the newer main — chats stood one
   and a half to two hours on a push (10 Dec).

   Checked against a real bare repository with real, simultaneous processes —
   the same git commands that run against GitHub:
     - two sessions asking at once: exactly one holds the lock, the other
       waits, and gets it only once the first lets go;
     - letting go only ever moves the branch forward to "free" (the sessions'
       proxy refuses to delete a branch: 11 Dec a lock nobody could release
       stopped every push), and never frees a lock taken over from us;
     - origin refusing the lock push itself (no right to push) stops at once
       instead of waiting the whole limit;
     - a lock left by a session that died is taken over once it is stale,
       and a fresh one is not;
     - waiting has an end: no turn within the limit is a failure, not a hang.

     node test/ship-lock.test.js */
const {spawn,execFileSync}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const LOCK=path.join(__dirname,'..','scripts','ship-lock.sh');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ship-lock-'));
const git=(cwd,...a)=>execFileSync('git',a,{cwd,encoding:'utf8',env:GENV}).trim();
const GENV=Object.assign({},process.env,{GIT_AUTHOR_NAME:'t',GIT_AUTHOR_EMAIL:'t@t',GIT_COMMITTER_NAME:'t',GIT_COMMITTER_EMAIL:'t@t',GIT_TERMINAL_PROMPT:'0',GIT_CONFIG_COUNT:'1',GIT_CONFIG_KEY_0:'push.negotiate',GIT_CONFIG_VALUE_0:'false'});
const origin=path.join(dir,'origin.git');
execFileSync('git',['init','-q','--bare',origin]);
const clone=name=>{const d=path.join(dir,name);execFileSync('git',['clone','-q',origin,d],{env:GENV,stdio:'ignore'});return d};
const A=clone('a'), B=clone('b');
const held=()=>{try{return git(A,'ls-remote',origin,'refs/heads/ship-lock').split('\t')[0]}catch(e){return ''}};
/* What origin's lock says: "free", "held", or "" when there is no branch at all. */
const state=()=>{const t=held();if(!t)return '';
  const subj=execFileSync('git',['--git-dir',origin,'log','-1','--format=%s',t],{encoding:'utf8'}).trim();
  return /^ship lock free/.test(subj)?'free':'held'};
const parentOf=sha=>execFileSync('git',['--git-dir',origin,'log','-1','--format=%P',sha],{encoding:'utf8'}).trim();

/* Runs the script in a clone; resolves with {code, out, err, at} when it exits. */
function run(cwd,args,env){
  return new Promise(res=>{
    const p=spawn('bash',[LOCK].concat(args),{cwd,env:Object.assign({},GENV,{SHIP_LOCK_POLL:'1'},env||{})});
    let out='',err='';p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>err+=d);
    /* A script that never stops waiting is a failure here, not a hung test. */
    const kill=setTimeout(()=>{err+='\n(killed: still running after 30 s)';p.kill('SIGKILL')},30000);
    p.on('close',code=>{clearTimeout(kill);res({code,out:out.trim(),err:err.trim(),at:Date.now()})});
  });
}
/* A lock made by hand, dated `age` seconds ago, as a session that died would leave it. */
let planted=0;
function plantLock(age){
  const empty=git(A,'mktree');
  const when=String(Math.floor(Date.now()/1000)-age)+' +0000';
  const sha=execFileSync('git',['commit-tree',empty,'-m','ship lock left behind '+(++planted)],{cwd:A,encoding:'utf8',
    env:Object.assign({},GENV,{GIT_COMMITTER_DATE:when,GIT_AUTHOR_DATE:when})}).trim();
  git(A,'push','-q','-f',origin,sha+':refs/heads/ship-lock');
  return sha;
}
function clearLock(){if(held())git(A,'push','-q',origin,'--delete','refs/heads/ship-lock')}

(async()=>{
  await t('two sessions asking at once: one holds the lock, the other waits for it',async()=>{
    clearLock();
    const pa=run(A,['acquire','ship-lock']), pb=run(B,['acquire','ship-lock']);
    const first=await Promise.race([pa.then(r=>['a',r]),pb.then(r=>['b',r])]);
    ok(first[1].code===0&&/^[0-9a-f]{40}$/.test(first[1].out),'the first did not get the lock: '+JSON.stringify(first[1]));
    ok(held()===first[1].out,'origin does not hold the winner\'s lock');
    /* Three polls later the other is still waiting: it never got the lock as well. */
    let other=null;(first[0]==='a'?pb:pa).then(r=>other=r);
    await sleep(3500);
    ok(other===null,'the second session got the lock while the first held it: '+JSON.stringify(other));
    const let_go=Date.now();
    const rel=await run(first[0]==='a'?A:B,['release','ship-lock',first[1].out]);
    ok(rel.code===0,'release failed');
    const second=await (first[0]==='a'?pb:pa);
    ok(second.code===0&&/^[0-9a-f]{40}$/.test(second.out),'the second never got the lock: '+JSON.stringify(second));
    ok(second.at>=let_go,'the second got it before the first let go');
    ok(second.out!==first[1].out&&held()===second.out,'origin does not hold the second session\'s lock');
    ok(/waiting for the push queue/.test(second.err),'the waiting session did not say it was waiting');
    await run(first[0]==='a'?B:A,['release','ship-lock',second.out]);
    ok(state()==='free','the lock is not free after both let go: '+state());
    ok(parentOf(held())===second.out,'letting go did not build on the holder\'s own commit');
  });

  await t('letting go frees only our own lock, never one taken over from us',async()=>{
    clearLock();
    const ours=plantLock(0), theirs=plantLock(0);   // ours was taken over: origin now holds theirs
    ok(ours!==theirs&&held()===theirs,'setup: origin should hold the newer lock');
    await run(A,['release','ship-lock',ours]);
    ok(held()===theirs&&state()==='held','releasing our old sha freed the lock another session holds');
    await run(A,['release','ship-lock',theirs]);
    ok(state()==='free'&&parentOf(held())===theirs,'releasing the held sha did not free it');
    /* A free lock is taken again at once — and the branch was never deleted on the way. */
    const r=await run(B,['acquire','ship-lock'],{SHIP_LOCK_WAIT:'3'});
    ok(r.code===0&&held()===r.out&&state()==='held','a free lock was not taken: '+JSON.stringify(r));
    clearLock();
  });

  await t('the queue never deletes or forces the branch: both are refused by the sessions\' proxy',async()=>{
    const s=fs.readFileSync(LOCK,'utf8').split('\n').filter(l=>!/^\s*#/.test(l)).join('\n');
    ok(!/--delete|\s-d\s|--force|\s-f\s|\+\$sha|"\+\$new/.test(s.replace(/"\+\$ref:refs\/ship-lock\/tip"/,'')),'ship-lock.sh deletes or forces a branch on origin');
  });

  await t('origin refusing the lock push itself stops at once instead of waiting',async()=>{
    clearLock();
    const hook=path.join(origin,'hooks','pre-receive');
    fs.writeFileSync(hook,'#!/bin/sh\necho "Permission to vanshvab/gym-app.git denied to session (403)" >&2\nexit 1\n',{mode:0o755});
    try{
      const t0=Date.now();
      const r=await run(B,['acquire','ship-lock'],{SHIP_LOCK_WAIT:'20'});
      ok(r.code===1&&r.out==='','it should fail without a lock: '+JSON.stringify(r));
      ok(/STOP: the push queue cannot be taken/.test(r.err)&&/denied/.test(r.err),'git\'s refusal was not shown: '+r.err);
      ok(Date.now()-t0<8000,'it waited instead of stopping');
    }finally{fs.unlinkSync(hook)}
  });

  await t('a lock left by a session that died is taken over once stale, a fresh one is not',async()=>{
    clearLock();
    const old=plantLock(600);                        // ten minutes old
    const fresh=await run(B,['acquire','ship-lock'],{SHIP_LOCK_STALE:'1200',SHIP_LOCK_WAIT:'3'});
    ok(fresh.code===1&&held()===old,'a 10-minute-old lock was taken over with a 20-minute limit');
    const r=await run(B,['acquire','ship-lock'],{SHIP_LOCK_STALE:'300',SHIP_LOCK_WAIT:'5'});
    ok(r.code===0&&held()===r.out&&r.out!==old,'a lock older than the limit was not taken over');
    ok(/took over a lock left for 6\d\ds/.test(r.err),'the takeover was not reported with the lock\'s age: '+r.err);
    clearLock();
  });

  await t('a holder that beats is never taken over, however long it holds; one that stopped is',async()=>{
    clearLock();
    const old=plantLock(600);                               // held 10 minutes ago…
    const b=await run(A,['beat','ship-lock',old]);          // …and still alive
    ok(b.code===0&&held()===b.out&&state()==='held'&&parentOf(b.out)===old,'the beat did not move the lock forward: '+JSON.stringify(b));
    const r=await run(B,['acquire','ship-lock'],{SHIP_LOCK_STALE:'300',SHIP_LOCK_WAIT:'3'});
    ok(r.code===1&&held()===b.out,'a lock that beat a moment ago was taken over as stale');
    /* A beat on a lock that was taken over fails and changes nothing. */
    const theirs=plantLock(0);
    const late=await run(A,['beat','ship-lock',b.out]);
    ok(late.code===1&&held()===theirs,'a beat moved a lock another session holds');
    await run(A,['release','ship-lock',b.out]);
    ok(held()===theirs,'the old holder freed a lock taken over from it');
    clearLock();
  });

  await t('waiting has an end: no turn within the limit stops with a message',async()=>{
    clearLock();plantLock(0);
    const t0=Date.now();
    const r=await run(B,['acquire','ship-lock'],{SHIP_LOCK_WAIT:'2'});
    ok(r.code===1&&r.out==='','it should give up without a lock: '+JSON.stringify(r));
    ok(/STOP: waited 2s/.test(r.err),'no STOP message: '+r.err);
    ok(Date.now()-t0<15000,'it waited far past its limit');
    clearLock();
  });

  await t('ship.sh takes its turn through the queue and always lets go',async()=>{
    const s=fs.readFileSync(path.join(__dirname,'..','scripts','ship.sh'),'utf8');
    ok(/lock_sha=\$\(bash scripts\/ship-lock\.sh acquire "\$lock_branch"\)/.test(s),'ship.sh does not acquire through ship-lock.sh');
    ok(/trap release EXIT/.test(s)&&/ship-lock\.sh release "\$lock_branch" "\$lock_sha"/.test(s),'ship.sh does not release on exit');
    ok(s.indexOf('ship-lock.sh acquire')<s.indexOf('# ---- 3. push'),'the lock is taken after the push started');
    /* The release runs to its end whatever came before it: under set -e the
       wait on the killed beat loop (143) ended the trap and the lock stayed held. */
    const rel=s.slice(s.indexOf('release() {'),s.indexOf('trap release EXIT'));
    ok(/^\s*set \+e/m.test(rel.split('\n').slice(1).filter(l=>!/^\s*#/.test(l))[0]||''),'release() does not start with set +e');
    /* And for real: the trap with a killed beat loop still lets go. */
    const sh='set -euo pipefail\nbeat_pid=""\n'+rel.replace(/unpark/,'true').replace(/\[ -n "\$lock_file" \][^\n]*\n/,'').replace(/\[ -n "\$lock_sha" \] && bash[^\n]*/,'echo RELEASED')+
      'trap release EXIT\n( while sleep 30; do :; done ) & beat_pid=$!\nlock_sha=x\nexit 0\n';
    const out=execFileSync('bash',['-c',sh],{encoding:'utf8'});
    ok(/RELEASED/.test(out),'the EXIT trap stopped before letting go of the lock');
    /* The holder beats while it holds, and lets go of the newest beat. */
    const beat=+(s.match(/SHIP_LOCK_BEAT:-(\d+)/)||[])[1], stale=+(fs.readFileSync(LOCK,'utf8').match(/SHIP_LOCK_STALE:-(\d+)/)||[])[1];
    ok(beat>0&&stale>=3*beat,'a held lock may be taken over between two beats: beat '+beat+' s, stale '+stale+' s');
    ok(/ship-lock\.sh beat "\$lock_branch"/.test(s)&&/lock_sha=\$\(cat "\$lock_file"\)/.test(s),'ship.sh does not keep its lock alive, or releases a stale sha');
  });

  fs.rmSync(dir,{recursive:true,force:true});
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
