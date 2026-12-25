/* scripts/ship-pr.sh — shipping through a pull request instead of a push to main.

   What could go wrong for the person: a session's unfinished work lost while
   the branch is cut (a stash, a reset and a rebase run on their checkout); a
   PR that carries old main instead of the newest; a PR left open with nobody
   told why it does not merge; a broken file sent to the queue.

   Here against a real bare repository (file://, so --depth works as against
   GitHub) and a stand-in for `gh` that answers the REST routes the script
   uses with GitHub's own shapes and its real refusal ("Auto merge is not
   allowed for this repository", HTTP 422 — the answer seen on PR #1, 11 Dec,
   before the repository allowed auto-merge). GraphQL is never called: the
   sessions' proxy refuses it (403), so a `gh pr …` sneaking back in fails here.

     node test/ship-pr.test.js */
const {spawnSync,execFileSync}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ship-pr-'));
const GENV=Object.assign({},process.env,{GIT_AUTHOR_NAME:'Claude',GIT_AUTHOR_EMAIL:'noreply@anthropic.com',GIT_COMMITTER_NAME:'Claude',GIT_COMMITTER_EMAIL:'noreply@anthropic.com',
  GIT_TERMINAL_PROMPT:'0',GIT_CONFIG_COUNT:'2',GIT_CONFIG_KEY_0:'push.negotiate',GIT_CONFIG_VALUE_0:'false',GIT_CONFIG_KEY_1:'commit.gpgsign',GIT_CONFIG_VALUE_1:'false'});
const git=(cwd,...a)=>execFileSync('git',a,{cwd,encoding:'utf8',env:GENV}).trim();
const origin=path.join(dir,'origin.git'), URL='file://'+origin;
execFileSync('git',['init','-q','--bare','-b','main',origin]);

/* A repository shaped like ours: the script and the merge driver it configures. */
const seed=path.join(dir,'seed');
execFileSync('git',['init','-q','-b','main',seed]);
fs.mkdirSync(path.join(seed,'scripts'));fs.mkdirSync(path.join(seed,'public'));fs.mkdirSync(path.join(seed,'test'));
for(const f of ['ship-pr.sh','commit-authors.js','merge-lists.js','preflight.js','run-tests.js','test-impact.js'])fs.copyFileSync(path.join(ROOT,'scripts',f),path.join(seed,'scripts',f));
fs.writeFileSync(path.join(seed,'public','app.js'),'var a=1;\n');
/* The pre-flight's list, with one guard shaped like test/globals.test.js: no top-level
   name declared twice in public/domain — two PRs each green alone can be red together. */
fs.mkdirSync(path.join(seed,'public','domain'));fs.writeFileSync(path.join(seed,'public','domain','base.js'),'var base=1;\n');
fs.writeFileSync(path.join(seed,'scripts','preflight-tests.txt'),'# the seed\'s pre-flight\ntest/domain-globals.test.js\n');
fs.writeFileSync(path.join(seed,'test','domain-globals.test.js'),`const fs=require('fs'),seen={};let bad=0;
for(const f of fs.readdirSync('public/domain'))for(const m of fs.readFileSync('public/domain/'+f,'utf8').matchAll(/^var (\\w+)/gm)){
  if(seen[m[1]]){console.log('FAIL '+m[1]+' declared in '+seen[m[1]]+' and '+f);bad=1}seen[m[1]]=f}
console.log((1-bad)+' passed, '+bad+' failed');process.exit(bad)
`);
git(seed,'add','-A');git(seed,'commit','-q','-m','root');git(seed,'push','-q',URL,'main');

/* The stand-in for gh: REST only, GitHub's answers, every call logged. */
const bin=path.join(dir,'bin');fs.mkdirSync(bin);
const LOG=path.join(dir,'gh.log'), STATE=path.join(dir,'gh.json');
fs.writeFileSync(path.join(bin,'gh'),`#!/usr/bin/env node
const fs=require('fs');const a=process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(LOG)},JSON.stringify(a)+'\\n');
let st={};try{st=JSON.parse(fs.readFileSync(${JSON.stringify(STATE)},'utf8'))}catch(e){}
const save=()=>fs.writeFileSync(${JSON.stringify(STATE)},JSON.stringify(st));
if(a[0]!=='api'){console.error('unknown command: gh '+a.join(' ')+' (GraphQL is closed to the sessions)');process.exit(1)}
const route=a.find(x=>/^repos\\//.test(x))||'', put=a.includes('PUT'), fields=a.filter((x,i)=>a[i-1]==='-f');
const jq=a[a.indexOf('--jq')+1];
if(route==='repos/vanshvab/gym-app'){console.log('vanshvab/gym-app');process.exit(0)}
if(/\\/pulls\\?state=open/.test(route)){console.log(st.pr&&route.includes(st.head)?String(st.pr):'');process.exit(0)}
if(route==='repos/vanshvab/gym-app/pulls'&&fields.length){
  st.pr=7;fields.forEach(f=>{const i=f.indexOf('=');st[f.slice(0,i)]=f.slice(i+1)});save();
  console.log(jq==='.number'?'7':JSON.stringify({number:7}));process.exit(0)}
if(/\\/ccr\\/auto_merge$/.test(route)&&put){
  if(process.env.GH_AUTOMERGE==='on'){st.auto=fields;save();console.log('{}');process.exit(0)}
  if(process.env.GH_AUTOMERGE==='error'){console.error('gh: HTTP 502: Bad Gateway (https://api.github.com/repos/vanshvab/gym-app/pulls/7/ccr/auto_merge)');process.exit(1)}
  process.stdout.write('{"message":"Auto merge is not allowed for this repository"}');
  console.error('gh: Auto merge is not allowed for this repository (HTTP 422)');process.exit(1)}
if(route==='repos/vanshvab/gym-app/pulls/7'){
  if(process.env.GH_MAIN_MOVES&&!st.moved){   /* another session lands on main while this PR merges */
    const cp=require('child_process'),d=process.env.GH_MAIN_MOVES;
    require('fs').writeFileSync(d+'/public/app.js','var a=9;\\n');
    cp.execFileSync('git',['commit','-qam','moved'],{cwd:d});cp.execFileSync('git',['push','-q','origin','main'],{cwd:d});
    st.moved=1;save();
  }
  if(process.env.GH_PR_OPEN){console.log(JSON.stringify({number:7,state:'open',merged:false,mergeable_state:'blocked',auto_merge:{merge_method:'squash'},
    created_at:'2026-12-14T13:00:00Z',html_url:'https://github.com/vanshvab/gym-app/pull/7',head:{sha:'0'.repeat(40)}}));process.exit(0)}
  console.log(JSON.stringify({number:7,state:'closed',merged:true,mergeable_state:'unknown',auto_merge:null,
    html_url:'https://github.com/vanshvab/gym-app/pull/7',head:{sha:'0'.repeat(40)}}));process.exit(0)}
/* main's own CI, the shapes GitHub sent for run 50772114722 (21 Dec, red in test 2/10) */
if(/actions\\/workflows\\/ci\\.yml\\/runs/.test(route)){
  const red=process.env.GH_MAIN==='red';
  console.log(JSON.stringify({total_count:3,workflow_runs:[
    {id:3,event:'push',status:'completed',conclusion:'cancelled',created_at:'2026-12-21T12:22:52Z',html_url:'https://github.com/vanshvab/Gym-App/actions/runs/3'},
    {id:2,event:'pull_request',status:'completed',conclusion:'failure',created_at:'2026-12-21T11:00:00Z',html_url:'https://github.com/vanshvab/Gym-App/actions/runs/2'},
    {id:50772114722,event:'push',status:'completed',conclusion:red?'failure':'success',created_at:'2026-12-21T09:39:47Z',html_url:'https://github.com/vanshvab/Gym-App/actions/runs/50772114722'}]}));
  process.exit(0)}
if(/actions\\/runs\\/50772114722\\/jobs/.test(route)){   /* --jq .jobs[] over every page */
  [{id:156683973869,name:'test 2/10',conclusion:'failure'},{id:156683973870,name:'test 3/10',conclusion:'success'},{id:156717342396,name:'ci',conclusion:'failure'}]
    .forEach(j=>console.log(JSON.stringify(j)));process.exit(0)}
if(/check-runs\\/\\d+\\/annotations$/.test(route)){
  const ann={'156683973869':[{annotation_level:'warning',title:'',message:'Node.js 20 is deprecated.'},{annotation_level:'failure',title:'',message:'Process completed with exit code 1.'},
    {annotation_level:'failure',title:'Test failed',message:'test/goal-minor-plan-mark.test.js'}]}[route.match(/check-runs\\/(\\d+)/)[1]]||[];
  console.log(JSON.stringify(ann));process.exit(0)}
if(/check-runs/.test(route)){
  if(process.env.GH_CHECKS==='page2fail'){   /* 101 check runs: the failure is on GitHub's second page */
    const okRun=i=>({id:i,name:'check '+i,status:'completed',conclusion:'success',html_url:'u'+i});
    const page1=Array.from({length:100},(_,i)=>okRun(i)), bad={id:100,name:'test 6/6',status:'completed',conclusion:'failure',html_url:'https://github.com/x/job/100'};
    if(a.includes('--paginate'))[...page1,bad].forEach(r=>console.log(JSON.stringify(r)));   /* --jq .check_runs[] over every page */
    else console.log(JSON.stringify({total_count:101,check_runs:page1}));
    process.exit(0)}
  console.log(JSON.stringify({total_count:0,check_runs:[]}));process.exit(0)}
if(/actions\\/runs/.test(route)){console.log(JSON.stringify({workflow_runs:[]}));process.exit(0)}
console.error('unexpected route '+route);process.exit(1);
`,{mode:0o755});

let n=0;
function fresh(){
  const d=path.join(dir,'s'+(++n));
  execFileSync('git',['clone','-q','-b','main',URL,d],{env:GENV,stdio:'ignore'});
  try{fs.unlinkSync(STATE)}catch(e){}try{fs.unlinkSync(LOG)}catch(e){}
  return d;
}
function ship(cwd,args,env){
  const r=spawnSync('bash',[path.join(cwd,'scripts','ship-pr.sh')].concat(args),{cwd,encoding:'utf8',timeout:60000,
    env:Object.assign({},GENV,{PATH:bin+':'+process.env.PATH,SHIP_PR_DEADLINE:'20'},env||{})});
  return{code:r.status,out:(r.stdout||'')+(r.stderr||'')};
}
const remoteHas=(br,file)=>{try{return execFileSync('git',['--git-dir',origin,'show',br+':'+file],{encoding:'utf8'})}catch(e){return null}};
const branches=()=>git(path.join(dir,'seed'),'ls-remote','--heads',URL).split('\n').map(l=>l.split('\t')[1]).filter(Boolean);
const gh=()=>fs.existsSync(LOG)?fs.readFileSync(LOG,'utf8').trim().split('\n').map(l=>JSON.parse(l)):[];

/* Another session moved main meanwhile: the PR must start from it. */
const other=fresh();fs.writeFileSync(path.join(other,'public','other.js'),'var o=1;\n');
git(other,'add','-A');git(other,'commit','-q','-m','other');
const S=fresh();                 // cloned BEFORE the other session pushes: its main is old
git(other,'push','-q','origin','main');

fs.writeFileSync(path.join(S,'public','app.js'),'var a=2;\n');           // the work to ship
fs.writeFileSync(path.join(S,'notes.txt'),'my scratch, not shipped\n');   // outside the paths
fs.appendFileSync(path.join(S,'scripts','merge-lists.js'),'// half-done edit, outside the paths\n');  // a tracked file, outside the paths
const r1=ship(S,['--no-wait','Change a to 2','public']);

t('until auto-merge is allowed it opens the PR, says why it stops, exits 3',()=>{
  ok(r1.code===3,'exit '+r1.code+'\n'+r1.out);
  ok(/PR #7 opened/.test(r1.out),'PR opened');
  ok(/ship with scripts\/ship\.sh/.test(r1.out),'tells the session to use ship.sh meanwhile');
});
const pr=JSON.parse(fs.readFileSync(STATE,'utf8'));
t('the branch carries the work on top of the NEWEST main, nothing else',()=>{
  ok(/^pr\/change-a-to-2-\d{4}-\d{6}$/.test(pr.head),'branch name '+pr.head);
  ok(branches().includes('refs/heads/'+pr.head),'branch pushed');
  ok(remoteHas(pr.head,'public/app.js')==='var a=2;\n','the change');
  ok(remoteHas(pr.head,'public/other.js')==='var o=1;\n','built on the main the other session pushed');
  ok(remoteHas(pr.head,'notes.txt')===null,'a file outside the paths stays out');
  ok(git(S,'log','--format=%s','origin/main..'+'HEAD')==='Change a to 2','one commit, the message given');
});
t('the PR targets main with the message as title; auto-merge asked as squash',()=>{
  ok(pr.base==='main'&&pr.title==='Change a to 2','base '+pr.base+' title '+pr.title);
  const calls=gh();
  ok(calls.some(c=>c.includes('PUT')&&/ccr\/auto_merge$/.test(c.find(x=>/^repos\//.test(x)))),'auto-merge asked');
  ok(calls.every(c=>c[0]==='api'&&!c.includes('graphql')),'REST only');
});
t('nothing the session had is lost',()=>{
  ok(fs.readFileSync(path.join(S,'notes.txt'),'utf8')==='my scratch, not shipped\n','scratch file kept');
  ok(fs.readFileSync(path.join(S,'public','app.js'),'utf8')==='var a=2;\n','the work is still in the tree');
  ok(/half-done edit/.test(fs.readFileSync(path.join(S,'scripts','merge-lists.js'),'utf8')),'an edit to a tracked file outside the paths kept');
  ok(!/half-done edit/.test(remoteHas(pr.head,'scripts/merge-lists.js')||''),'and not shipped');
  ok(git(S,'rev-parse','main')===git(S,'rev-parse','origin/main'),'local main follows origin again');
});

/* Commits this checkout made on main before shipping go onto the branch. */
const C=fresh();
fs.writeFileSync(path.join(C,'public','c.js'),'var c=1;\n');git(C,'add','-A');git(C,'commit','-q','-m','Local commit on main');
const r2=ship(C,['--no-wait','Ship it','public']);
t('commits already made on main move onto the branch, main returns to origin',()=>{
  ok(r2.code===3,'exit '+r2.code+'\n'+r2.out);
  const st=JSON.parse(fs.readFileSync(STATE,'utf8'));
  ok(remoteHas(st.head,'public/c.js')==='var c=1;\n','local commit carried');
  ok(st.title==='Local commit on main','the PR is named after its first commit: '+st.title);
  ok(git(C,'rev-parse','main')===git(C,'rev-parse','origin/main'),'local main reset to origin');
});

/* Checks that cost seconds stop a broken tree before anything leaves. */
const M=fresh();
fs.writeFileSync(path.join(M,'public','app.js'),'<<<<<<< ours\nvar a=3;\n=======\nvar a=4;\n>>>>>>> theirs\n');
const r3=ship(M,['--no-wait','Broken','public']);
t('conflict markers stop it before the push',()=>{
  ok(r3.code===1&&/conflict markers/.test(r3.out),'exit '+r3.code+'\n'+r3.out);
  ok(!gh().some(c=>c.includes('PUT')),'nothing queued');
});
const P=fresh();
fs.writeFileSync(path.join(P,'public','app.js'),'var a = ;\n');
const r4=ship(P,['--no-wait','Does not parse','public']);
t('a .js that does not parse stops it before the push',()=>{
  ok(r4.code===1&&/does not parse/.test(r4.out),'exit '+r4.code+'\n'+r4.out);
  ok(!branches().some(b=>/does-not-parse/.test(b)),'no branch pushed');
});

/* With auto-merge on, it waits for the verdict; merged returns the checkout to main. */
const W=fresh();
fs.writeFileSync(path.join(W,'public','w.js'),'var w=1;\n');
const r5=ship(W,['Add w','public'],{GH_AUTOMERGE:'on'});
t('queued, then merged: exit 0 and the checkout is back on main',()=>{
  ok(r5.code===0,'exit '+r5.code+'\n'+r5.out);
  ok(/queued/.test(r5.out)&&/merged:/.test(r5.out),r5.out);
  ok(git(W,'branch','--show-current')==='main','on main');
  const st=JSON.parse(fs.readFileSync(STATE,'utf8'));
  ok(JSON.stringify(st.auto)===JSON.stringify(['merge_method=squash']),'squash asked: '+JSON.stringify(st.auto));
});

/* A stranger under Contributors (25 Dec): a commit of #360 was signed x@x, and GitHub gave it to whoever holds that address. */
const signed=(who,msg)=>{const d=fresh();fs.writeFileSync(path.join(d,'public','app.js'),'var a=6;\n');
  execFileSync('git',['commit','-qam',msg||'wip'],{cwd:d,env:Object.assign({},GENV,who)});return d};
const FIX=/git rebase --rebase-merges --exec '([^']+)' origin\/main/;
for(const [what,who,msg,mail] of [
  ['author',{GIT_AUTHOR_NAME:'x',GIT_AUTHOR_EMAIL:'x@x'},'wip','x@x'],
  ['committer',{GIT_COMMITTER_NAME:'t',GIT_COMMITTER_EMAIL:'t@t'},'wip','t@t'],
  ['Co-authored-by',{},'wip\n\nCo-Authored-By: Claude <noreply@anthropic.com>\nco-authored-by: Some One <someone@example.com>','someone@example.com'],
  /* GitHub reads the number, not the name: another number is another person */
  ['author',{GIT_AUTHOR_EMAIL:'1+vanshvab@users.noreply.github.com'},'wip','1+vanshvab@users.noreply.github.com'],
])t('a commit with a foreign '+what+' <'+mail+'> is not pushed; the printed way out works',()=>{
  const d=signed(who,msg);
  /* a good commit on top: every commit of the branch is read, not the last one */
  fs.writeFileSync(path.join(d,'public','top.js'),'var top1=1;\n');
  const before=branches().length, r=ship(d,['--no-wait','Good on top','public']);
  ok(r.code===1&&r.out.includes(what+' <'+mail+'>')&&/nothing was pushed/.test(r.out),'exit '+r.code+'\n'+r.out);
  ok(branches().length===before&&!gh().some(c=>c.includes('-f')),'something left the machine');
  const cmd=FIX.exec(r.out);ok(cmd,'no way out printed:\n'+r.out);
  git(d,'rebase','-q','--rebase-merges','--exec',cmd[1],'origin/main');
  const r2=ship(d,['--no-wait','Again','public']);ok(r2.code===3,'after the fix: exit '+r2.code+'\n'+r2.out);
  const log=git(d,'log','--format=%ae %ce%n%B','origin/main..HEAD');
  ok(!log.includes(mail)&&/^wip$/m.test(log)&&/^Good on top$/m.test(log),'after the fix:\n'+log);
  if(msg!=='wip')ok(/Claude <noreply@anthropic\.com>/.test(log.split('wip')[1]),'our own Co-authored-by was dropped:\n'+log);
  const st=JSON.parse(fs.readFileSync(STATE,'utf8'));ok(remoteHas(st.head,'public/app.js')==='var a=6;\n','the work itself changed');
});
t('Ivan, GitHub and github-actions[bot] pass',()=>{
  const d=signed({GIT_AUTHOR_EMAIL:'96187803+vanshvab@users.noreply.github.com',GIT_COMMITTER_EMAIL:'noreply@github.com'},
    'wip\n\nCo-authored-by: github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>');
  const r=ship(d,['--no-wait','x','public']);ok(r.code===3,'exit '+r.code+'\n'+r.out);
});

t('nothing to ship is said, not pushed',()=>{
  const E=fresh();const r=ship(E,['--no-wait','Nothing','public']);
  ok(r.code===1&&/nothing to ship/.test(r.out),'exit '+r.code+'\n'+r.out);
});

/* Graphify findings on PR #2 (14 Dec), each red before its fix. */
t('only paths that do not exist: it stops, it never stages the whole checkout',()=>{
  const X=fresh();fs.writeFileSync(path.join(X,'public','stray.js'),'var s=1;\n');
  const r=ship(X,['--no-wait','Nothing here','no/such/dir']);
  ok(r.code===1&&/none of these paths exist/.test(r.out),'exit '+r.code+'\n'+r.out);
  ok(!branches().some(b=>/nothing-here/.test(b)),'no branch pushed');
});
t('a deleted file named as a path is shipped as a deletion',()=>{
  const D=fresh();fs.unlinkSync(path.join(D,'public','other.js'));fs.writeFileSync(path.join(D,'public','app.js'),'var a=5;\n');
  const r=ship(D,['--no-wait','Drop other','public/other.js','public/app.js']);
  ok(r.code===3,'exit '+r.code+'\n'+r.out);
  const st=JSON.parse(fs.readFileSync(STATE,'utf8'));
  ok(remoteHas(st.head,'public/other.js')===null,'public/other.js still on the branch');
  ok(remoteHas(st.head,'public/app.js')==='var a=5;\n','the other change');
});
t('local main with a merge commit: the branch carries both sides, nothing of origin replayed',()=>{
  const G=fresh();
  git(G,'checkout','-q','-b','side');fs.writeFileSync(path.join(G,'public','side.js'),'var s=1;\n');git(G,'add','-A');git(G,'commit','-q','-m','side');
  git(G,'checkout','-q','main');fs.writeFileSync(path.join(G,'public','mine.js'),'var m=1;\n');git(G,'add','-A');git(G,'commit','-q','-m','Mine');
  git(G,'merge','-q','--no-ff','--no-edit','side');
  const r=ship(G,['--no-wait','Ship merged','public']);
  ok(r.code===3,'exit '+r.code+'\n'+r.out);
  const st=JSON.parse(fs.readFileSync(STATE,'utf8'));
  ok(remoteHas(st.head,'public/side.js')==='var s=1;\n'&&remoteHas(st.head,'public/mine.js')==='var m=1;\n','both sides carried');
});
t('auto-merge refused for another reason (502): said as it is, not blamed on the ruleset',()=>{
  const A=fresh();fs.writeFileSync(path.join(A,'public','q.js'),'var q=1;\n');
  const r=ship(A,['--no-wait','Add q','public'],{GH_AUTOMERGE:'error'});
  ok(r.code===1,'exit '+r.code+'\n'+r.out);
  ok(/another reason than the repository settings/.test(r.out)&&!/not switched on yet/.test(r.out),r.out);
});
t('a failed check on the second page of check runs is seen: red, not waiting forever',()=>{
  const F=fresh();fs.writeFileSync(path.join(F,'public','f.js'),'var f=1;\n');
  const r=ship(F,['Add f','public'],{GH_AUTOMERGE:'on',GH_PR_OPEN:'1',GH_CHECKS:'page2fail'});
  ok(r.code===1&&/CI is red/.test(r.out)&&/test 6\/6/.test(r.out),'exit '+r.code+'\n'+r.out);
});
t('merged, but the checkout cannot follow main: said, exit 5, nothing lost',()=>{
  const H=fresh(), mover=fresh();
  fs.writeFileSync(path.join(H,'public','h.js'),'var h=1;\n');
  fs.writeFileSync(path.join(H,'public','app.js'),'var a=7; // my unfinished edit\n');   // not shipped, kept on the tree
  const r=ship(H,['Add h','public/h.js'],{GH_AUTOMERGE:'on',GH_MAIN_MOVES:mover});
  ok(r.code===5,'exit '+r.code+'\n'+r.out);
  ok(/could not move to the new main/.test(r.out)&&!/^merged: [0-9a-f]{7} /m.test(r.out),r.out);
  ok(/my unfinished edit/.test(fs.readFileSync(path.join(H,'public','app.js'),'utf8')),'the local edit is kept');
});

/* The pre-flight (Ivan, 21 Dec: «все постійно падає, і воно знову запускає ті перевірки довгі»). */
t('pre-flight red: it stops before the push, prints the failing lines, no branch, no PR',()=>{
  const B=fresh();fs.writeFileSync(path.join(B,'public','domain','twin.js'),'var base=2;\n');
  const r=ship(B,['--no-wait','Twin base','public']);
  ok(r.code===1&&/pre-flight is red/.test(r.out)&&/nothing was pushed/.test(r.out),'exit '+r.code+'\n'+r.out);
  ok(/FAILED test\/domain-globals\.test\.js/.test(r.out)&&/base declared in/.test(r.out),'the failing lines are printed\n'+r.out);
  ok(!branches().some(b=>/twin-base/.test(b)),'no branch pushed');
  ok(!gh().some(c=>c.some(x=>/\/pulls$/.test(x))),'no PR asked for');
});
t('pre-flight green: said, and the ship goes on',()=>{
  const B=fresh();fs.writeFileSync(path.join(B,'public','domain','fine.js'),'var fine=1;\n');
  const r=ship(B,['--no-wait','Fine','public']);
  ok(r.code===3&&/pre-flight: 1 test files, 1 passed, 0 failed/.test(r.out),'exit '+r.code+'\n'+r.out);
});
t('pre-flight runs on the work MERGED with the newest main, not on the branch alone',()=>{
  const B=fresh();fs.writeFileSync(path.join(B,'public','domain','mine.js'),'var mine=1;\n');
  const r1=ship(B,['--no-wait','Mine','public']);
  ok(r1.code===3,'first ship: exit '+r1.code+'\n'+r1.out);
  ok(/^pr\//.test(git(B,'branch','--show-current')),'left on its pr/ branch');
  const O=fresh();fs.writeFileSync(path.join(O,'public','domain','theirs.js'),'var dup=1;\n');   // green on main alone
  git(O,'add','-A');git(O,'commit','-q','-m','theirs');git(O,'push','-q','origin','main');
  fs.writeFileSync(path.join(B,'public','domain','mine2.js'),'var dup=2;\n');                    // green on the branch alone
  const r2=ship(B,['--no-wait','Mine again','public']);
  ok(r2.code===1&&/pre-flight is red/.test(r2.out)&&/dup declared in/.test(r2.out),'exit '+r2.code+'\n'+r2.out);
  ok(!remoteHas(git(B,'branch','--show-current'),'public/domain/mine2.js'),'the fix commit was not pushed');
});
t('main red on its latest full run: a warning naming the failing test, and the ship goes on',()=>{
  const R=fresh();fs.writeFileSync(path.join(R,'public','r.js'),'var r=1;\n');
  const r=ship(R,['--no-wait','Add r','public'],{GH_MAIN:'red'});
  ok(r.code===3,'the ship was not stopped: exit '+r.code+'\n'+r.out);
  ok(/WARNING: main itself is RED/.test(r.out)&&/actions\/runs\/50772114722/.test(r.out),r.out);
  ok(/^\s+test\/goal-minor-plan-mark\.test\.js$/m.test(r.out)&&!/Process completed/.test(r.out),'the failing test, and only it\n'+r.out);
});
t('main green (a newer cancelled run and a red PR run do not count): no warning',()=>{
  const G=fresh();fs.writeFileSync(path.join(G,'public','g.js'),'var g=1;\n');
  const r=ship(G,['--no-wait','Add g','public']);
  ok(r.code===3&&!/WARNING/.test(r.out),'exit '+r.code+'\n'+r.out);
});

fs.rmSync(dir,{recursive:true,force:true});
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
