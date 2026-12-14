/* Claude Code hooks of this repo (.claude/settings.json, .claude/hooks/).
   - no-push-main.js refuses a direct push to main (main takes only PRs with a
     green `ci`, claude/decisions/2026-12-14-ci-gate.md); a push of any other
     branch, ship-pr.sh's pr/… branches included, goes through.
   - cyr-lint.js reports Cyrillic in public/js/ui and public/js/domain that
     test/cyrillic-literals.baseline.json does not hold (CLAUDE.md, rule 0).
   - .gitignore keeps settings.json, agents/ and hooks/ and ignores the rest of
     .claude/ (settings.local.json, worktrees).
   Expected verdicts are written by hand from each command.

     node test/claude-hooks.test.js
*/
const fs=require('fs'),path=require('path'),os=require('os'),{execSync}=require('child_process');
const ROOT=path.join(__dirname,'..');
const {verdict}=require('../.claude/hooks/no-push-main.js');
const {check}=require('../.claude/hooks/cyr-lint.js');
let pass=0,fail=0;
function test(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+':\n  '+e.message);fail++}}
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'oh-hooks-'));
const git=(cwd,c)=>execSync('git '+c,{cwd,stdio:['ignore','pipe','ignore']}).toString();
const onMain=path.join(tmp,'on-main'), onBranch=path.join(tmp,'on-branch');
[onMain,onBranch].forEach(d=>{fs.mkdirSync(d);git(d,'init -q -b main')});
git(onBranch,'checkout -q -b claude/some-work');

const blocked=[
  'git push origin main','git push -u origin main','git push origin HEAD:main','git push origin +main',
  'git push origin HEAD:refs/heads/main','git push --force origin main','cd /x && git push origin main',
  'git -C /repo push origin main','git push --all origin','git push --mirror origin',
  'gh api -X PATCH repos/vanshvab/gym-app/git/refs/heads/main -f sha=abc',
  'timeout 60 git push origin main','GIT_TRACE=1 git push origin main','git commit -qm "wip" ; git push origin main',
];
const allowed=[
  'git push -u origin claude/zen-hawking-qe6zry','git push origin HEAD:refs/heads/pr/fix-1214-101010',
  'git push origin main-fix','git push origin domain','scripts/ship-pr.sh "Push the fix to main through a PR"',
  'git status && git log --oneline -3','gh api repos/vanshvab/gym-app/git/refs/heads/main',
  'scripts/ship-pr.sh "Setup: allowlists; a hook refuses a direct git push to main (main takes only PRs)." .gitignore .claude',
  "git commit -m 'fix && git push origin main later'",
];
blocked.forEach(c=>test('push hook refuses: '+c,()=>{ if(!verdict(c,onBranch))throw new Error('let through') }));
allowed.forEach(c=>test('push hook lets through: '+c,()=>{ const v=verdict(c,onBranch); if(v)throw new Error('refused: '+v) }));
test('push hook: a bare git push is refused on main, allowed on another branch',()=>{
  if(!verdict('git push',onMain))throw new Error('bare push on main let through');
  if(!verdict('git push -u origin',onMain))throw new Error('push with remote only, on main, let through');
  if(verdict('git push',onBranch))throw new Error('bare push on a branch refused');
});
test('push hook: run as Claude Code runs it — exit 2 and a reason on stderr',()=>{
  const r=require('child_process').spawnSync('node',[path.join(ROOT,'.claude/hooks/no-push-main.js')],
    {input:JSON.stringify({tool_name:'Bash',tool_input:{command:'git push origin main'},cwd:onBranch})});
  if(r.status!==2)throw new Error('exit '+r.status);
  if(!/ship-pr\.sh/.test(r.stderr.toString()))throw new Error('stderr does not say how to ship: '+r.stderr);
  const ok=require('child_process').spawnSync('node',[path.join(ROOT,'.claude/hooks/no-push-main.js')],
    {input:JSON.stringify({tool_name:'Bash',tool_input:{command:'git push origin pr/x'},cwd:onBranch})});
  if(ok.status!==0)throw new Error('a branch push exits '+ok.status);
});

/* cyr-lint on a copy of the scanner and the real baseline, so nothing is written into public/js */
const lr=path.join(tmp,'lint');
['scripts','test','public/js/ui','public/js/domain','public/js/data'].forEach(d=>fs.mkdirSync(path.join(lr,d),{recursive:true}));
fs.copyFileSync(path.join(ROOT,'scripts/cyr-scan.js'),path.join(lr,'scripts/cyr-scan.js'));
fs.copyFileSync(path.join(ROOT,'test/cyrillic-literals.baseline.json'),path.join(lr,'test/cyrillic-literals.baseline.json'));
const put=(f,s)=>{fs.writeFileSync(path.join(lr,f),s);return f};
test('cyr-lint: new Ukrainian in a screen is reported',()=>{
  const n=check(put('public/js/ui/screen-hooktest.js','const a="Привіт"; const b=t("x.y");'),lr).length;
  if(n!==1)throw new Error('got '+n+' want 1');
});
test('cyr-lint: new Ukrainian in domain code is reported',()=>{
  const n=check(put('public/js/domain/hooktest.js','function f(){return `Вага ${w} кг`}'),lr).length;
  if(n!==2)throw new Error('got '+n+' want 2');
});
test('cyr-lint: English, a comment and a cyr-ok line are not reported',()=>{
  const n=check(put('public/js/ui/screen-hooktest2.js','// коментар\nconst a="Hello"; const r=/[а-я]/; const u="Ук"; // cyr-ok letter test\n'),lr).length;
  if(n!==0)throw new Error('got '+n+' want 0');
});
test('cyr-lint: data/ and files outside ui/ and domain/ are not its business',()=>{
  const n=check(put('public/js/data/hooktest.js','const a="Привіт";'),lr).length;
  if(n!==0)throw new Error('got '+n+' want 0');
});
test('cyr-lint: old text the baseline holds is not reported (a real legacy file)',()=>{
  const base=JSON.parse(fs.readFileSync(path.join(ROOT,'test/cyrillic-literals.baseline.json'),'utf8')).files;
  const f=Object.keys(base).find(k=>/^ui\//.test(k)&&fs.existsSync(path.join(ROOT,'public/js',k)));
  if(!f)throw new Error('no legacy ui file left in the baseline — rewrite this check');
  fs.mkdirSync(path.dirname(path.join(lr,'public/js',f)),{recursive:true});
  fs.copyFileSync(path.join(ROOT,'public/js',f),path.join(lr,'public/js',f));
  const bad=check('public/js/'+f,lr);
  if(bad.length)throw new Error(f+': '+bad.slice(0,3).join(' | '));
});

test('settings.json wires both hooks',()=>{
  const s=JSON.parse(fs.readFileSync(path.join(ROOT,'.claude/settings.json'),'utf8'));
  const pre=JSON.stringify((s.hooks||{}).PreToolUse||[]), post=JSON.stringify((s.hooks||{}).PostToolUse||[]);
  if(!/"matcher":"Bash"/.test(pre)||!/no-push-main\.js/.test(pre))throw new Error('PreToolUse Bash -> no-push-main.js missing');
  if(!/Edit/.test(post)||!/Write/.test(post)||!/cyr-lint\.js/.test(post))throw new Error('PostToolUse Edit|Write -> cyr-lint.js missing');
});
test('.gitignore keeps settings.json, agents/, hooks/ and ignores the rest of .claude/',()=>{
  const ign=f=>{try{execSync('git check-ignore -q --no-index '+f,{cwd:ROOT,stdio:'ignore'});return true}catch(e){return false}};
  ['.claude/settings.json','.claude/agents/qa.md','.claude/hooks/x.js'].forEach(f=>{if(ign(f))throw new Error(f+' is ignored')});
  ['.claude/settings.local.json','.claude/worktrees/a/file.js'].forEach(f=>{if(!ign(f))throw new Error(f+' is not ignored')});
});

fs.rmSync(tmp,{recursive:true,force:true});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
