/* The merge queue (scripts/ship-queue.js) on a scratch repository.
   @serial: its holders beat every 2 s and are taken over when stale; on two loaded cores a beat came late and the batch of four split (14 Dec, green alone)

   What went wrong (11 Dec, P0): about twenty sessions pushed through one lock
   with no order, each re-running tests after every other push — three pushes
   an hour, finished design work waiting for hours. Here three clones of a
   small real repository (bare origin, the real ship-queue.js, ship-lock.sh and
   ship-push.sh) queue three commits while the queue is held, so they form one
   batch; the middle one breaks a test:
     - they are served first come, first served (#1, #2, #3);
     - the batch gets the FULL suite, turns red, the culprit is found by
       running only the failing test on prefixes, dropped, and the rest gets
       the full suite again before anything is pushed — two full runs, no gate
       skipped;
     - main gets the two green commits, in ticket order, with one cache-version
       bump, and passes the full suite;
     - the red commit's author gets exit 1 and the failing test's log, the
       others exit 0; nothing of the red commit reaches main;
     - status prints the results;
     - the old lock is taken while the batch is tested and is free afterwards;
       while the holder waits for it, the queue's beat goes on (a blocking wait
       once stopped it, and the queue looked dead after 600 s).

   13 Dec (P0, main got nothing for two hours): a batch is at most four tickets,
   and a holder killed mid-batch leaves its full-suite verdict on the queue branch
   for the holder that takes over (see the end of this file).

     node test/ship-queue.test.js */
const fs=require('fs'),os=require('os'),path=require('path'),{execFileSync,spawn}=require('child_process');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function check(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'shipq-'));
const RUNS=path.join(dir,'full-runs.log');
const ENV=Object.assign({},process.env,{GIT_AUTHOR_NAME:'t',GIT_AUTHOR_EMAIL:'t@t',GIT_COMMITTER_NAME:'t',GIT_COMMITTER_EMAIL:'t@t',
  GIT_TERMINAL_PROMPT:'0',GIT_CONFIG_COUNT:'2',GIT_CONFIG_KEY_0:'commit.gpgsign',GIT_CONFIG_VALUE_0:'false',GIT_CONFIG_KEY_1:'push.negotiate',GIT_CONFIG_VALUE_1:'false',
  SHIP_QUEUE_POLL:'1',SHIP_QUEUE_BEAT:'2',SHIP_QUEUE_STALE:'60',SHIP_LOCK_POLL:'1',
  SHIP_TEST_CMD:'node scripts/mini-run.js',MINI_RUNS:RUNS,CLAUDE_SESSION_URL:''});
const git=(cwd,...a)=>execFileSync('git',a,{cwd,encoding:'utf8',env:ENV}).trim();
const write=(d,f,s)=>{fs.mkdirSync(path.dirname(path.join(d,f)),{recursive:true});fs.writeFileSync(path.join(d,f),s)};

/* ---- the scratch repository: the real queue scripts, a tiny test runner with the same contract */
const origin=path.join(dir,'origin.git');
execFileSync('git',['init','-q','--bare','-b','main',origin]);
const seed=path.join(dir,'seed');execFileSync('git',['init','-q','-b','main',seed]);
for(const f of ['ship-queue.js','ship-lock.sh','ship-push.sh'])write(seed,'scripts/'+f,fs.readFileSync(path.join(ROOT,'scripts',f),'utf8'));
write(seed,'scripts/ship.conf','lock_branch=ship-lock\nqueue_branch=ship-queue\n');
/* Same contract as scripts/run-tests.js: no arguments = every test (logged as a full run),
   file arguments = those only; FAILED_OUT gets the failing files; exit 1 when red. */
write(seed,'scripts/mini-run.js',`const fs=require('fs'),{spawnSync}=require('child_process');
const files=process.argv.slice(2).length?process.argv.slice(2):fs.readdirSync('test').map(f=>'test/'+f);
if(process.argv.length===2)fs.appendFileSync(process.env.MINI_RUNS,'full '+spawnSync('git',['log','--format=%s','-1']).stdout.toString().trim()+'\\n');
const bad=[];for(const f of files){const r=spawnSync(process.execPath,[f],{encoding:'utf8'});if(r.status!==0)bad.push({file:f,line:'exit '+r.status,out:r.stdout+r.stderr})}
if(process.env.FAILED_OUT)fs.writeFileSync(process.env.FAILED_OUT,JSON.stringify(bad));
console.log(files.length+' test files, '+(files.length-bad.length)+' passed, '+bad.length+' failed');process.exit(bad.length?1:0);`);
write(seed,'lib.js','exports.add=(a,b)=>a+b;\n');
write(seed,'public/sw.js','const CACHE="overhuman-v7";\n');
write(seed,'test/add.test.js',`if(require('../lib.js').add(2,3)!==5){console.log('FAIL add(2,3) should be 5');process.exit(1)}\n`);
write(seed,'test/files.test.js',`const fs=require('fs');for(const f of fs.readdirSync('.').filter(f=>/^note-/.test(f)))if(!fs.readFileSync(f,'utf8').trim()){console.log('FAIL empty '+f);process.exit(1)}\n`);
git(seed,'add','-A');git(seed,'commit','-q','-m','base');git(seed,'push','-q',origin,'main');
const clone=name=>{const d=path.join(dir,name);execFileSync('git',['clone','-q','-b','main',origin,d],{env:ENV,stdio:'ignore'});return d};
const A=clone('a'),B=clone('b'),C=clone('c');
write(A,'note-a.txt','from A\n');git(A,'add','-A');git(A,'commit','-q','-m','A: a note');
write(B,'lib.js','exports.add=(a,b)=>a-b;\n');git(B,'add','-A');git(B,'commit','-q','-m','B: breaks add');
write(C,'note-c.txt','from C\n');git(C,'add','-A');git(C,'commit','-q','-m','C: another note');

/* ---- hold the queue so the three tickets form one batch, then let go */
/* Writes the queue state as the test wants it, built on the newest tip and tried again when a waiting session
   wrote first (13 Dec: on a loaded machine a submitter's write landed in between and the push was refused). */
const setHolder=h=>{
  for(let i=0;;i++){
    const tipLine=execFileSync('git',['ls-remote',origin,'refs/heads/ship-queue'],{encoding:'utf8'}).split('\t')[0].trim();
    let st={next:1,tickets:[],holder:null,results:{}};
    if(tipLine){git(seed,'fetch','-q',origin,'+refs/heads/ship-queue:refs/q');st=JSON.parse(git(seed,'show','refs/q:queue.json'))}
    st.holder=h;
    const blob=execFileSync('git',['hash-object','-w','--stdin'],{cwd:seed,input:JSON.stringify(st),encoding:'utf8'}).trim();
    const tree=execFileSync('git',['mktree'],{cwd:seed,input:`100644 blob ${blob}\tqueue.json\n`,encoding:'utf8'}).trim();
    const c=git(seed,'commit-tree',tree,...(tipLine?['-p',tipLine]:[]),'-m','test holder');
    try{git(seed,'push','-q',origin,c+':refs/heads/ship-queue');return}catch(e){if(i>=30)throw e}
  }
};
/* A holder the test keeps alive for as long as it needs, whatever the machine's load: its beat is in the future,
   so no waiting session takes the queue before the test lets go (13 Dec: 60 s of "alive" ran out on a loaded
   machine while three tickets were still being queued, and a waiter took the queue early). */
const HELD=()=>({id:'someone-else',who:'test',at:Date.now()+3600e3});
const submit=d=>new Promise(res=>{
  const p=spawn(process.execPath,['scripts/ship-queue.js','submit'],{cwd:d,env:ENV});
  let out='';p.stdout.on('data',x=>out+=x);p.stderr.on('data',x=>out+=x);
  p.on('close',code=>res({code,out}));
});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const waitQueued=async n=>{for(let i=0;i<240;i++){try{git(seed,'fetch','-q',origin,'+refs/heads/ship-queue:refs/q');if(JSON.parse(git(seed,'show','refs/q:queue.json')).tickets.length>=n)return}catch(e){}await sleep(250)}throw new Error('tickets not queued')};

(async()=>{
  setHolder(HELD());
  const pa=submit(A);await waitQueued(1);
  const pb=submit(B);await waitQueued(2);
  const pc=submit(C);await waitQueued(3);
  /* An older ship.sh holds the old lock for a few seconds when the queue is taken. */
  const lockTip=()=>execFileSync('git',['ls-remote',origin,'refs/heads/ship-lock'],{encoding:'utf8'}).split('\t')[0].trim();
  const empty=execFileSync('git',['mktree'],{cwd:seed,input:'',encoding:'utf8'}).trim();
  const held=git(seed,'commit-tree',empty,'-m','ship lock held by an older ship.sh');
  git(seed,'push','-q',origin,held+':refs/heads/ship-lock');
  setHolder(null);                                   // the queue is free: one of them takes the batch
  await sleep(6000);
  git(seed,'push','-q',origin,git(seed,'commit-tree',empty,'-p',held,'-m','ship lock free (test)')+':refs/heads/ship-lock');
  const [ra,rb,rc]=await Promise.all([pa,pb,pc]);
  fs.writeFileSync(path.join(dir,'outputs.txt'),[ra.out,rb.out,rc.out].join('\n-----\n'));

  const work=clone('check');
  const log=git(work,'log','--format=%s','main').split('\n');

  check('first come first served: tickets #1, #2, #3 in the order they were queued',()=>{
    ok(/queued as #1/.test(ra.out)&&/queued as #2/.test(rb.out)&&/queued as #3/.test(rc.out),'ticket numbers: '+[ra,rb,rc].map(r=>(r.out.match(/queued as #\d/)||['?'])[0]));
  });
  check('main gets the two green commits in ticket order, and nothing of the red one',()=>{
    is(log.slice(0,3),['C: another note','A: a note','base']);
    is(fs.readFileSync(path.join(work,'lib.js'),'utf8'),'exports.add=(a,b)=>a+b;\n','the red change reached main');
  });
  check('one cache-version bump for the whole batch, past main\'s',()=>{
    ok(/overhuman-v8"/.test(fs.readFileSync(path.join(work,'public/sw.js'),'utf8')),'sw.js: '+fs.readFileSync(path.join(work,'public/sw.js'),'utf8'));
  });
  check('the full suite ran on the batch, again after the red commit was dropped — and main passes it',()=>{
    const runs=fs.readFileSync(RUNS,'utf8').trim().split('\n');
    is(runs.length,2,'full runs: '+runs.join(' / '));
    const r=require('child_process').spawnSync(process.execPath,['scripts/mini-run.js','test/add.test.js','test/files.test.js'],{cwd:work,encoding:'utf8'});
    ok(r.status===0,'main is red: '+r.stdout);
  });
  check('the red commit\'s author gets exit 1 and the failing test\'s log; the others get exit 0',()=>{
    is([ra.code,rb.code,rc.code],[0,1,0],'exit codes');
    ok(/#2 dropped/.test(rb.out)&&/test\/add\.test\.js/.test(rb.out)&&/add\(2,3\) should be 5/.test(rb.out),'B was not told why: '+rb.out.slice(-600));
    ok(/is in main/.test(ra.out)&&/is in main/.test(rc.out),'A or C was not told it landed');
  });
  check('while the holder waits for the old lock, the queue keeps beating',()=>{
    git(seed,'fetch','-q',origin,'+refs/heads/ship-queue:refs/q','+refs/heads/ship-lock:refs/l');
    const freed=+git(seed,'log','-1','--format=%ct','--grep=free (test)','refs/l');
    const beats=git(seed,'log','--format=%ct %s','refs/q').split('\n').filter(l=>/ship queue: beat/.test(l)).map(l=>+l.split(' ')[0]).filter(t=>t<=freed);
    ok(beats.length>=2,'beats while the old lock was held: '+beats.length);
  });
  check('status prints the results and an empty queue; the old lock is free',()=>{
    const s=execFileSync(process.execPath,['scripts/ship-queue.js','status'],{cwd:A,env:ENV,encoding:'utf8'});
    ok(/queued: nothing/.test(s)&&/holder: none/.test(s),'status: '+s);
    ok(/pushed .*A: a note/.test(s)&&/pushed .*C: another note/.test(s)&&/dropped .*B: breaks add/.test(s),'results: '+s);
    git(seed,'fetch','-q',origin,'+refs/heads/ship-lock:refs/l');
    ok(/^ship lock free/.test(git(seed,'log','-1','--format=%s','refs/l')),'the old lock was left held');
  });
  check('a ticket can be taken out, and its author is told',()=>{
    const r=require('child_process').spawnSync(process.execPath,['scripts/ship-queue.js','cancel','99'],{cwd:A,env:ENV,encoding:'utf8'});
    ok(r.status===1&&/no ticket #99/.test(r.stdout),'cancelling a missing ticket: '+r.stdout);
  });
  /* 12 Dec: a ticket ADDS a test that fails with an earlier ticket of the batch. The test
     is missing on main, so "main fails it" is false: bisect, drop only the adding ticket. */
  {
    const D=clone('d'),E=clone('e');
    write(D,'lib.js','exports.plus=(a,b)=>a+b;exports.add=exports.plus;\n');git(D,'add','-A');git(D,'commit','-q','-m','D: rename add');
    write(E,'test/new.test.js',`if(typeof require('../lib.js').sum!=='function'){console.log('FAIL no sum');process.exit(1)}\n`);
    git(E,'add','-A');git(E,'commit','-q','-m','E: adds a test of sum');
    setHolder(HELD());
    const pd=submit(D);await sleep(1500);const pe=submit(E);await sleep(1500);setHolder(null);
    const [rd,re]=await Promise.all([pd,pe]);
    const w2=clone('check2');
    check('a failing test a ticket added is never "main fails": only that ticket is dropped',()=>{
      is([rd.code,re.code],[0,1],'exit codes: '+re.out.slice(-300));
      ok(!/blocked/.test(re.out)&&/dropped/.test(re.out),'E was not dropped alone: '+re.out.slice(-300));
      is(git(w2,'log','-1','--format=%s'),'D: rename add');
    });
  }
  /* 13 Dec, P0: main got nothing for two hours. A holder (a ship.sh run inside a chat) took a
     batch of ten tickets, was stopped after 72 min mid-batch, and the next holder began the same
     batch from zero. (1) a batch is at most four tickets; (2) a holder that is killed after the
     full suite went red leaves the verdict on the queue branch, and the holder that takes over
     reads it instead of running the full suite again, then finds and drops the culprit. */
  {
    const cl=['f1','f2','f3','f4','f5'].map(n=>{const d=clone(n);write(d,'note-'+n+'.txt',n+'\n');git(d,'add','-A');git(d,'commit','-q','-m','F: note '+n);return d});
    fs.writeFileSync(RUNS,'');
    setHolder(HELD());
    const ps=[];for(const [i,d] of cl.entries()){ps.push(submit(d));await waitQueued(i+1)}
    setHolder(null);
    const rs=await Promise.all(ps);
    const runs=fs.readFileSync(RUNS,'utf8').trim().split('\n');
    check('a batch is at most four tickets: five green tickets go in two batches, four then one',()=>{
      is(rs.map(r=>r.code),[0,0,0,0,0],'exit codes');
      is(runs,['full F: note f4','full F: note f5'],'full runs (each names the tip it tested)');
    });
  }
  {
    /* 20 s: long enough that a live holder on a loaded machine (a beat every 2 s) is never taken
       over (13 Dec: 4 s was, inside a merge-queue batch), short enough to wait for after the kill. */
    const STALE_ENV=Object.assign({},ENV,{SHIP_QUEUE_STALE:'20',SHIP_LOCK_STALE:'20'});
    const X=clone('x'),Y=clone('y');
    write(X,'note-x.txt','x\n');git(X,'add','-A');git(X,'commit','-q','-m','X: a note');
    write(Y,'lib.js','exports.add=(a,b)=>a*b;\n');git(Y,'add','-A');git(Y,'commit','-q','-m','Y: breaks add');
    fs.writeFileSync(RUNS,'');
    const sub=d=>{const p=spawn(process.execPath,['scripts/ship-queue.js','submit'],{cwd:d,env:STALE_ENV,detached:true});
      const r={p,out:'',code:null,done:null};r.done=new Promise(res=>{p.stdout.on('data',x=>r.out+=x);p.stderr.on('data',x=>r.out+=x);p.on('close',c=>{r.code=c;res(r)})});return r};
    setHolder(HELD());
    const rx=sub(X);await waitQueued(1);const ry=sub(Y);await waitQueued(2);
    git(seed,'fetch','-q',origin,'+refs/heads/ship-queue:refs/q');
    const before=new Set(Object.keys(JSON.parse(git(seed,'show','refs/q:queue.json')).verdicts||{}));
    setHolder(null);
    let st=null,killed=null;
    for(let i=0;i<960&&!killed;i++){
      await sleep(250);
      try{git(seed,'fetch','-q',origin,'+refs/heads/ship-queue:refs/q');st=JSON.parse(git(seed,'show','refs/q:queue.json'))}catch(e){continue}
      if(Object.keys(st.verdicts||{}).some(k=>/^full:/.test(k)&&!before.has(k))&&st.holder){
        const pid=+String(st.holder.who).split(':').pop();
        killed=[rx,ry].find(r=>r.p.pid===pid);
        if(killed)process.kill(-killed.p.pid,'SIGKILL');
      }
    }
    const other=[rx,ry].find(r=>r!==killed);
    const ro=await other.done;await sleep(300);
    const runs=fs.readFileSync(RUNS,'utf8').trim().split('\n');
    const w3=clone('check3');
    git(seed,'fetch','-q',origin,'+refs/heads/ship-queue:refs/q');st=JSON.parse(git(seed,'show','refs/q:queue.json'));
    const res=Object.values(st.results).filter(r=>/^[XY]:/.test(r.subject||''));
    check('the holder that is killed after the full suite leaves its verdict; the next one does not run it again',()=>{
      ok(killed,'no holder was found to kill');
      ok(/already failed/.test(ro.out),'the second holder ran the suite again: '+ro.out.slice(-1500)+' RUNS '+runs.join(' / '));
      is(runs,['full Y: breaks add','full X: a note'],'full runs');
    });
    check('it then drops the culprit and pushes the rest; both results are on the queue, nothing is left queued',()=>{
      is(git(w3,'log','-1','--format=%s'),'X: a note');
      ok(!/a\*b/.test(fs.readFileSync(path.join(w3,'lib.js'),'utf8')),'the red change reached main');
      is(res.map(r=>r.subject.slice(0,1)+':'+r.state).sort(),['X:pushed','Y:dropped']);
      is(st.tickets.length,0,'tickets left');
    });
  }
  /* 13 Dec, 22:41: a loaded holder judged three timing tests red on main and blocked a good ticket as "main
     itself fails"; its author had to submit it again. Main's exact tree had passed the full suite when it was
     pushed, so that run was not to be trusted: nobody is blocked, the ticket stays queued, the session steps
     aside, and a later run on a machine that can judge pushes it. */
  {
    const MARK=path.join(dir,'machine-is-loaded');
    const FENV=Object.assign({},ENV,{LOAD_MARK:MARK,SHIP_QUEUE_COOLDOWN:'3'});
    const subF=d=>new Promise(res=>{const p=spawn(process.execPath,['scripts/ship-queue.js','submit'],{cwd:d,env:FENV});let out='';p.stdout.on('data',x=>out+=x);p.stderr.on('data',x=>out+=x);p.on('close',code=>res({code,out}))});
    const T=clone('timing');
    write(T,'test/timing.test.js',`if(require('fs').existsSync(process.env.LOAD_MARK||'')){console.log('FAIL over budget on a loaded machine');process.exit(1)}\n`);
    git(T,'add','-A');git(T,'commit','-q','-m','T: a timing test');
    const rt=await subF(T);
    const Z=clone('zeta');write(Z,'note-z.txt','z\n');git(Z,'add','-A');git(Z,'commit','-q','-m','Z: a good ticket');
    fs.writeFileSync(MARK,'');
    const pz=subF(Z);
    let st=null,stepped=false;
    for(let i=0;i<400&&!stepped;i++){await sleep(250);
      try{git(seed,'fetch','-q',origin,'+refs/heads/ship-queue:refs/q');st=JSON.parse(git(seed,'show','refs/q:queue.json'))}catch(e){continue}
      stepped=!st.holder&&st.tickets.some(t=>t.subject==='Z: a good ticket')&&Object.values(st.verdicts||{}).some(v=>v.state==='doubt');
    }
    fs.unlinkSync(MARK);
    const rz=await pz;
    git(seed,'fetch','-q',origin,'+refs/heads/ship-queue:refs/q');st=JSON.parse(git(seed,'show','refs/q:queue.json'));
    const zres=Object.values(st.results).filter(r=>r.subject==='Z: a good ticket').map(r=>r.state);
    check('main red on a machine that cannot judge, although main\'s tree passed: nobody is blocked, the ticket waits',()=>{
      is(rt.code,0,'the timing test reached main');
      ok(stepped,'the ticket did not stay queued with the holder stepping aside: '+rz.out.slice(-800));
      ok(/not trusted/.test(rz.out),'no word of why: '+rz.out.slice(-800));
      ok(!zres.includes('blocked'),'the good ticket was blocked');
    });
    check('a later run that can judge pushes it',()=>{
      is(rz.code,0,'exit code: '+rz.out.slice(-800));
      is(zres,['pushed']);
    });
  }
  /* 14 Dec: three waiters freed at once each "won" the queue and all three tested the same batch. A waiter set
     its won flag inside the change, its push lost the race, and on the retry it saw the winner and changed nothing —
     but the flag from the lost run stayed true. Here origin refuses the waiter's "holds it" push once and, in the
     same moment, takes another session's live holder: the waiter must keep waiting, not run the queue. */
  {
    const W=clone('waiter');write(W,'note-w.txt','w\n');git(W,'add','-A');git(W,'commit','-q','-m','W: a note');
    const FLAG=path.join(dir,'race-once');
    /* The other session's holder, ready as a commit on a side ref of origin: the hook makes it the queue's tip. */
    setHolder(HELD());
    git(seed,'fetch','-q',origin,'+refs/heads/ship-queue:refs/q');
    const st=JSON.parse(git(seed,'show','refs/q:queue.json'));
    const hook=path.join(origin,'hooks','pre-receive');
    fs.writeFileSync(hook,`#!/bin/sh
while read old new ref; do
  if [ "$ref" = refs/heads/ship-queue ] && [ -f ${JSON.stringify(FLAG)} ] && git log -1 --format=%s "$new" | grep -q 'holds it$'; then
    rm -f ${JSON.stringify(FLAG)}
    # The other session's write lands while this push is refused. A hook may not move a ref inside git's quarantine,
    # so it is written as a separate git, outside it (the holder's commit is already in origin, on a side ref).
    env -u GIT_QUARANTINE_PATH -u GIT_OBJECT_DIRECTORY -u GIT_ALTERNATE_OBJECT_DIRECTORIES git update-ref refs/heads/ship-queue "$(git rev-parse refs/race/holder)"
    exit 1
  fi
done
exit 0
`);fs.chmodSync(hook,0o755);
    const pw=submit(W);await waitQueued(1);
    git(seed,'fetch','-q',origin,'+refs/heads/ship-queue:refs/q');
    const st2=JSON.parse(git(seed,'show','refs/q:queue.json'));st2.holder={id:'raced-in',who:'other session',at:Date.now()+3600e3};
    const blob=execFileSync('git',['hash-object','-w','--stdin'],{cwd:seed,input:JSON.stringify(st2),encoding:'utf8'}).trim();
    const tree=execFileSync('git',['mktree'],{cwd:seed,input:`100644 blob ${blob}\tqueue.json\n`,encoding:'utf8'}).trim();
    git(seed,'push','-q',origin,git(seed,'commit-tree',tree,'-p',git(seed,'rev-parse','refs/q'),'-m','raced-in holds it')+':refs/race/holder');
    fs.writeFileSync(FLAG,'');setHolder(null);                     // the waiter tries to take it, and loses the race
    for(let i=0;i<240&&fs.existsSync(FLAG);i++)await sleep(250);
    const raced=!fs.existsSync(FLAG);
    await sleep(5000);                                             // the waiter's retry has run; it must still be waiting
    git(seed,'fetch','-q',origin,'+refs/heads/ship-queue:refs/q');
    const mid=JSON.parse(git(seed,'show','refs/q:queue.json'));
    fs.rmSync(hook);setHolder(null);                               // the other session lets go: now the waiter runs it
    const rw=await pw;
    check('a waiter whose "I hold it" lost the race does not run the queue beside the winner',()=>{
      ok(raced,'the race was never played (the hook did not fire)');
      is(mid.holder&&mid.holder.id,'raced-in','the holder after the race');
      const before=rw.out.split('took over').join('running the queue').split('running the queue');
      ok(!/round 1/.test(before[0]),'it ran a round while the other session held the queue: '+rw.out.slice(0,600));
      is(rw.out.split('running the queue').length+rw.out.split('took over').length-2,1,'it ran the queue more than once or never: '+rw.out.slice(0,600));
    });
    check('and once the other session lets go, it runs the queue and lands',()=>{is(rw.code,0,rw.out.slice(-400));ok(/is in main/.test(rw.out),rw.out.slice(-300))});
  }
  if(fail)console.log('outputs: '+path.join(dir,'outputs.txt'));else fs.rmSync(dir,{recursive:true,force:true});
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL the run: '+e.stack);process.exit(1)});
