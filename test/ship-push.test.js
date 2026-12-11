/* One push of scripts/ship.sh (scripts/ship-push.sh) and its verdict.

   What went wrong (11 Dec): ship.sh threw away git's message and called every
   refused push "overtaken". A session whose access was read-only tried 20
   times, re-running tests between tries, for hours; a dry run passed because
   it only reads the branch list. So here, against a real bare repository with
   the same git commands as against GitHub:
     - a push that lands is 0;
     - a push behind a main that moved is 10 (overtaken: catch up, try again);
     - a push origin refuses for another reason (no right, a rule) is 1 at
       once, with git's own words and what to do — never "overtaken";
     - --check, before the tests: a remote that cannot be reached stops, a
       main that only moved meanwhile does not;
     - ship.sh retries only on 10 and stops on anything else.

     node test/ship-push.test.js */
const {spawnSync,execFileSync}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const PUSH=path.join(__dirname,'..','scripts','ship-push.sh');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ship-push-'));
const GENV=Object.assign({},process.env,{GIT_AUTHOR_NAME:'t',GIT_AUTHOR_EMAIL:'t@t',GIT_COMMITTER_NAME:'t',GIT_COMMITTER_EMAIL:'t@t',
  GIT_TERMINAL_PROMPT:'0',GIT_CONFIG_COUNT:'2',GIT_CONFIG_KEY_0:'push.negotiate',GIT_CONFIG_VALUE_0:'false',GIT_CONFIG_KEY_1:'commit.gpgsign',GIT_CONFIG_VALUE_1:'false'});
const git=(cwd,...a)=>execFileSync('git',a,{cwd,encoding:'utf8',env:GENV}).trim();
const origin=path.join(dir,'origin.git');
execFileSync('git',['init','-q','--bare','-b','main',origin]);
const seed=path.join(dir,'seed');
execFileSync('git',['init','-q','-b','main',seed]);git(seed,'commit','-q','--allow-empty','-m','root');git(seed,'push','-q',origin,'main');
const clone=name=>{const d=path.join(dir,name);execFileSync('git',['clone','-q','-b','main',origin,d],{env:GENV,stdio:'ignore'});return d};
const A=clone('a'), B=clone('b');
const commit=(d,m)=>{git(d,'pull','-q','--rebase','origin','main');fs.writeFileSync(path.join(d,m),m);git(d,'add',m);git(d,'commit','-q','-m',m);return git(d,'rev-parse','HEAD')};
const run=(cwd,args)=>{const r=spawnSync('bash',[PUSH].concat(args||[]),{cwd,env:GENV,encoding:'utf8',timeout:30000});return{code:r.status,out:(r.stdout||'')+(r.stderr||'')}};
const tipOf=()=>git(A,'ls-remote',origin,'refs/heads/main').split('\t')[0];
const hook=body=>{const h=path.join(origin,'hooks','pre-receive');fs.writeFileSync(h,'#!/bin/sh\n'+body+'\n',{mode:0o755});return()=>fs.unlinkSync(h)};

t('a push that lands is 0',()=>{
  const sha=commit(A,'a1');
  const r=run(A);
  ok(r.code===0,'exit '+r.code+': '+r.out);ok(tipOf()===sha,'origin main is not the pushed commit');
});

t('a push behind a main that moved meanwhile is overtaken (10), and says nothing',()=>{
  commit(A,'a2-base');run(A);
  git(B,'pull','-q','--rebase','origin','main');
  commit(B,'b1');ok(run(B).code===0,'setup: B should push');
  fs.writeFileSync(path.join(A,'a3'),'x');git(A,'add','a3');git(A,'commit','-q','-m','a3');   // A did not catch up
  const r=run(A);
  ok(r.code===10,'expected 10 (overtaken), got '+r.code+': '+r.out);
  ok(!/STOP/.test(r.out),'an overtaken push is not a stop: '+r.out);
});

t('a refusal that is not overtaking stops at once with git\'s words and what to do',()=>{
  git(A,'pull','-q','--rebase','origin','main');
  const undo=hook('echo "Permission to vanshvab/gym-app.git denied to claude-session (403)" >&2\nexit 1');
  try{
    commit(A,'a4');const before=tipOf();
    const r=run(A);
    ok(r.code===1,'expected 1 (refused), got '+r.code+' — a refusal must never be retried as "overtaken": '+r.out);
    ok(/STOP: the push was refused \(not overtaken\)/.test(r.out),'no STOP line: '+r.out);
    ok(/git: .*Permission to vanshvab\/gym-app\.git denied/.test(r.out),'git\'s own message is not shown: '+r.out);
    ok(/push access/.test(r.out),'no advice on push access: '+r.out);
    ok(tipOf()===before,'origin moved although the push was refused');
  }finally{undo()}
});

t('a rule GitHub enforces (a secret in the commit) is named as such',()=>{
  const undo=hook('echo "GH013: Repository rule violations found for refs/heads/main. Push cannot contain secrets" >&2\nexit 1');
  try{const r=run(A);ok(r.code===1&&/secret or a rule/.test(r.out),'not named: '+r.code+' '+r.out)}finally{undo()}
});

t('--check before the tests: no reachable remote stops, a main that only moved does not',()=>{
  git(A,'remote','add','gone',path.join(dir,'no-such-repo.git'));
  const r=run(A,['--check','gone']);
  ok(r.code===1&&/STOP: no push access/.test(r.out),'an unreachable remote passed the check: '+r.code+' '+r.out);
  commit(B,'b2');ok(run(B).code===0,'setup: B should push');   // A is now behind main
  const behind=run(A,['--check']);
  ok(behind.code===0,'being behind main stopped the check, but the catch-up comes later: '+behind.out);
});

t('ship.sh retries only an overtaken push and stops on any other refusal',()=>{
  const s=fs.readFileSync(path.join(__dirname,'..','scripts','ship.sh'),'utf8');
  ok(!/git push -q origin HEAD:main 2>\/dev\/null/.test(s),'ship.sh still pushes with git\'s message thrown away');
  ok(/bash scripts\/ship-push\.sh \|\| pushed=\$\?/.test(s),'ship.sh does not push through ship-push.sh');
  ok(/\[ "\$pushed" = 10 \] \|\| \{[^}]*exit 1; \}/.test(s),'ship.sh does not stop on a refusal that is not 10');
  ok(s.indexOf('ship-push.sh --check')>-1&&s.indexOf('ship-push.sh --check')<s.indexOf('node scripts/run-tests.js ||'),'access is not checked before the tests');
  ok(/deadline=/.test(s)&&/did not land before its deadline/.test(s),'the push loop has no deadline');
  /* A commit that already passed the whole suite is caught up, not tested whole again —
     but only that very commit with nothing else in the tree, and recorded only after green. */
  const rec=s.indexOf('> .git/ship-green'), full=s.indexOf('node scripts/run-tests.js ||');
  ok(rec>full,'the green record is written before the full run passed');
  ok(/\[ "\$g_head" = "\$\(git rev-parse HEAD\)" \]/.test(s)&&/git diff --quiet HEAD --/.test(s)&&/ls-files --others/.test(s),'the skip does not insist on the same commit and a clean tree');
  ok(/base=\$\(git rev-parse origin\/main\)\n\s*echo "\$\(git rev-parse HEAD\) \$base" > \.git\/ship-green/.test(s),'a catch-up does not move the green record');
});

fs.rmSync(dir,{recursive:true,force:true});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
