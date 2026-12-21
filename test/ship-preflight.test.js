/* The pre-flight of scripts/ship-pr.sh (scripts/preflight.js, its list in
   scripts/preflight-tests.txt).

   What the person saw (Ivan, 21 Dec): «все постійно падає, і воно знову
   запускає ті перевірки довгі». PRs #286, #294 and #299 each went red on CI
   20-40 minutes after the push because a new domain/ file was not in
   ARCHITECTURE.md — docs-match-code.test.js, a test that takes a fifth of a
   second. The pre-flight runs those fast tests before anything is pushed.

   Here:
   - the list: every file exists, none drives a browser, all of it under a minute;
   - the defect put back: this tree with one domain file that ARCHITECTURE.md
     does not name, committed aside (a temporary index — the checkout is not
     touched), is stopped, by docs-match-code and by nothing else;
   - nothing is skipped quietly: a listed file that is not there, and a test
     that says SKIP, are failures.

     node test/ship-preflight.test.js */
const {spawnSync,execFileSync}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const git=(args,env)=>execFileSync('git',args,{cwd:ROOT,encoding:'utf8',env:Object.assign({},process.env,env||{}),stdio:['pipe','pipe','pipe']}).trim();
const LIST=fs.readFileSync(path.join(ROOT,'scripts/preflight-tests.txt'),'utf8').split('\n').map(l=>l.replace(/#.*/,'').trim()).filter(Boolean);

t('the list: real test files, none of them drives a browser',()=>{
  ok(LIST.length>=10,'only '+LIST.length+' listed');
  for(const f of LIST){
    ok(/^test\/[\w.-]+\.test\.js$/.test(f),'not a test file: '+f);
    ok(fs.existsSync(path.join(ROOT,f)),'listed but missing: '+f);
    const src=fs.readFileSync(path.join(ROOT,f),'utf8');
    ok(!/require\(['"]\.\/probe(\.js)?['"]\)|require\(['"]playwright/.test(src),f+' boots a browser: it belongs to CI, not to the pre-flight');
  }
  /* the failures of 21 Dec, each guarded */
  for(const f of ['docs-match-code','strings','science-sources','cyrillic-literals'])ok(LIST.includes('test/'+f+'.test.js'),f+' is not in the pre-flight');
});

/* This tree as it is on disk (shipped or not), plus one domain file nobody named. */
function commitAside(extra){
  const idx=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'pf-idx-')),'index');
  const env={GIT_INDEX_FILE:idx};
  git(['read-tree','HEAD'],env);
  git(['add','-A','--','.'],env);
  for(const [file,text] of Object.entries(extra)){
    const blob=execFileSync('git',['hash-object','-w','--stdin'],{cwd:ROOT,input:text,encoding:'utf8'}).trim();
    git(['update-index','--add','--cacheinfo','100644,'+blob+','+file],env);
  }
  const tree=git(['write-tree'],env);
  fs.rmSync(path.dirname(idx),{recursive:true,force:true});
  return git(['commit-tree',tree,'-p','HEAD','-m','pre-flight test'],{GIT_AUTHOR_NAME:'t',GIT_AUTHOR_EMAIL:'t@t',GIT_COMMITTER_NAME:'t',GIT_COMMITTER_EMAIL:'t@t'});
}
const preflight=rev=>{
  const r=spawnSync(process.execPath,['scripts/preflight.js','--rev',rev],{cwd:ROOT,encoding:'utf8',timeout:170000});
  return{code:r.status,out:(r.stdout||'')+(r.stderr||'')};
};

const defect=preflight(commitAside({'public/js/domain/zz-preflight-unnamed.js':'/* a new domain file ARCHITECTURE.md does not name */\n'}));
t('a domain file missing from ARCHITECTURE.md stops it: exit 1, docs-match-code named, nothing else red',()=>{
  ok(defect.code===1,'exit '+defect.code+'\n'+defect.out.slice(-3000));
  const red=(defect.out.match(/^FAILED (\S+)/gm)||[]).map(l=>l.slice(7));
  ok(red.length===1&&red[0]==='test/docs-match-code.test.js','red: '+red.join(', ')+'\n'+defect.out.slice(-3000));
  ok(/zz-preflight-unnamed/.test(defect.out),'the file is named in what it prints');
  const m=defect.out.match(/pre-flight: (\d+) test files, (\d+) passed, 1 failed \(([\d.]+) s\)/);
  ok(m&&+m[1]===LIST.length,'summary: '+(m&&m[0]));
  ok(+m[3]<60,'the whole list took '+m[3]+' s; it must stay under a minute');
});

t('nothing is skipped quietly: a listed file that is not there and a test that says SKIP are red',()=>{
  const list=['test/no-such-guard.test.js','test/zz-says-skip.test.js','test/globals.test.js'].join('\n')+'\n';
  const r=preflight(commitAside({'scripts/preflight-tests.txt':list,'test/zz-says-skip.test.js':'console.log("SKIP: no browser here")\n'}));
  ok(r.code===1,'exit '+r.code+'\n'+r.out);
  ok(/FAILED test\/no-such-guard\.test\.js/.test(r.out)&&/FAILED test\/zz-says-skip\.test\.js/.test(r.out),r.out);
  ok(/3 test files, 1 passed, 2 failed/.test(r.out),r.out);
});

t('the worktrees it made are gone',()=>{
  ok(!/preflight-/.test(git(['worktree','list'])),git(['worktree','list']));
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
