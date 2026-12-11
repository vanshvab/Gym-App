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
const GENV=Object.assign({},process.env,{GIT_AUTHOR_NAME:'t',GIT_AUTHOR_EMAIL:'t@t',GIT_COMMITTER_NAME:'t',GIT_COMMITTER_EMAIL:'t@t',
  GIT_TERMINAL_PROMPT:'0',GIT_CONFIG_COUNT:'2',GIT_CONFIG_KEY_0:'push.negotiate',GIT_CONFIG_VALUE_0:'false',GIT_CONFIG_KEY_1:'commit.gpgsign',GIT_CONFIG_VALUE_1:'false'});
const git=(cwd,...a)=>execFileSync('git',a,{cwd,encoding:'utf8',env:GENV}).trim();
const origin=path.join(dir,'origin.git'), URL='file://'+origin;
execFileSync('git',['init','-q','--bare','-b','main',origin]);

/* A repository shaped like ours: the script and the merge driver it configures. */
const seed=path.join(dir,'seed');
execFileSync('git',['init','-q','-b','main',seed]);
fs.mkdirSync(path.join(seed,'scripts'));fs.mkdirSync(path.join(seed,'public'));fs.mkdirSync(path.join(seed,'test'));
for(const f of ['ship-pr.sh','merge-lists.js'])fs.copyFileSync(path.join(ROOT,'scripts',f),path.join(seed,'scripts',f));
fs.writeFileSync(path.join(seed,'public','app.js'),'var a=1;\n');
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
  process.stdout.write('{"message":"Auto merge is not allowed for this repository"}');
  console.error('gh: Auto merge is not allowed for this repository (HTTP 422)');process.exit(1)}
if(route==='repos/vanshvab/gym-app/pulls/7'){
  console.log(JSON.stringify({number:7,state:'closed',merged:true,mergeable_state:'unknown',auto_merge:null,
    html_url:'https://github.com/vanshvab/gym-app/pull/7',head:{sha:'0'.repeat(40)}}));process.exit(0)}
if(/check-runs/.test(route)){console.log(JSON.stringify({total_count:0,check_runs:[]}));process.exit(0)}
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

t('nothing to ship is said, not pushed',()=>{
  const E=fresh();const r=ship(E,['--no-wait','Nothing','public']);
  ok(r.code===1&&/nothing to ship/.test(r.out),'exit '+r.code+'\n'+r.out);
});

fs.rmSync(dir,{recursive:true,force:true});
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
