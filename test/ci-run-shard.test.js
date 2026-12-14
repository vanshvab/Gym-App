/* scripts/ci-run-shard.sh — the step every CI shard runs. Regression for the
   Graphify finding on PR #2 (14 Dec): `run-tests.js | tee log && exit 0` under
   GitHub's default `bash -e` (no pipefail) took tee's exit status, so a red
   test left the shard green and the gate let it through.

   Here the real script runs the real scripts/run-tests.js on the fixtures in
   test/fixtures/ci-selftest (a failing test, one that exits 0 but reports a
   failure, a passing one) — the same files the workflow's selftest job uses —
   and a mutant with the old pipe proves the checks would have caught it.

     node test/ci-run-shard.test.js */
const {spawnSync}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const SCRIPT=path.join(ROOT,'scripts','ci-run-shard.sh');
const FX='test/fixtures/ci-selftest/';
function run(files,script){
  const r=spawnSync('bash',[script||SCRIPT].concat(files),{cwd:ROOT,encoding:'utf8',timeout:120000,
    env:Object.assign({},process.env,{JOBS:'2',SKIP_DEPS_WRITE:'1'})});
  return {code:r.status,out:(r.stdout||'')+(r.stderr||'')};
}

t('a failing test makes the shard red',()=>{
  const r=run([FX+'red.js']);ok(r.code!==0,'exit '+r.code+'\n'+r.out);
  ok(/::error title=Test failed::test\/fixtures\/ci-selftest\/red\.js/.test(r.out),'the failing file is named for GitHub');
});
t('a test that exits 0 but reports "1 failed" is red',()=>{
  const r=run([FX+'lying.js']);ok(r.code!==0,'exit '+r.code+'\n'+r.out);
});
t('one failing test among passing ones is red',()=>{
  const r=run([FX+'green.js',FX+'red.js']);ok(r.code!==0,'exit '+r.code);
});
t('an empty shard is red, never "nothing failed"',()=>{
  const r=run([]);ok(r.code!==0,'exit '+r.code);
});
t('a passing test is green, and its durations line names only the files it ran',()=>{
  const r=run([FX+'green.js']);ok(r.code===0,'exit '+r.code+'\n'+r.out);
  const m=/^CI-DURATIONS (\{.*\})$/m.exec(r.out);ok(m,'no CI-DURATIONS line');
  const d=JSON.parse(m[1]);ok(Object.keys(d).every(k=>k===FX+'green.js'),'other files in the line: '+Object.keys(d).join(' '));
});
/* The mutation that was live on PR #2: status from the pipe, no pipefail. The
   test above must catch it — prove it does by running that version. */
t('the old pipe (tee status, no pipefail) would be caught by this test',()=>{
  const src=fs.readFileSync(SCRIPT,'utf8');
  const mut=src.replace('set -uo pipefail','set -u').replace('code=${PIPESTATUS[0]}','code=$?');
  ok(mut!==src,'mutation did not apply — keep this test in step with the script');
  const f=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'ci-shard-mut-')),'ci-run-shard.sh');
  fs.writeFileSync(f,mut.replace('cd "$(dirname "$0")/.."','cd '+JSON.stringify(ROOT)));
  const r=run([FX+'red.js'],f);
  // with only the status mutated the summary check still holds the line; drop it too, as the old step had none
  const mut2=mut.replace(/if \[ "\$code" -eq 0 \] && .*?; then/,'if [ "$code" -eq 0 ]; then');
  fs.writeFileSync(f,mut2.replace('cd "$(dirname "$0")/.."','cd '+JSON.stringify(ROOT)));
  const r2=run([FX+'red.js'],f);
  ok(r2.code===0,'the old step should have passed a red test (exit '+r2.code+') — the mutation no longer reproduces the bug');
  ok(r.code!==0,'status from the pipe alone is still caught by the summary check');
});
t('the workflow runs every step with pipefail and the shard through this script',()=>{
  const y=fs.readFileSync(path.join(ROOT,'.github','workflows','ci.yml'),'utf8');
  ok(/^defaults:\s*\n\s*run:\s*\n\s*shell: bash\s*$/m.test(y),'defaults.run.shell: bash');
  ok(!/run-tests\.js[^\n]*\|\s*tee[^\n]*&&\s*exit 0/.test(y),'the old `| tee … && exit 0` is back');
  ok(/scripts\/ci-run-shard\.sh "\$\{files\[@\]\}"/.test(y),'shard step calls ci-run-shard.sh');
  for(const f of ['red.js','lying.js','green.js'])ok(y.includes(FX+f),'selftest job uses '+f);
});

console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
