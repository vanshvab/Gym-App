/* Phones fetch a new app only when sw.js changes. Through pull requests the
   cache number in the commit stops changing per deploy (two PRs either
   conflict on it or repeat it), so scripts/stamp-sw.js stamps the deployed
   commit into it on Cloudflare's build. What the person would see if it broke:
   the app never updating after a merge — or, if the stamp leaked into a
   session's checkout, a dirty sw.js on every `wrangler dev`. */
const fs=require('fs'),path=require('path'),os=require('os'),{execFileSync}=require('child_process');
const {stamp,commit,LINE}=require('../scripts/stamp-sw.js');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m)}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const SW=fs.readFileSync(path.join(ROOT,'public/sw.js'),'utf8');
const N=/const CACHE = 'overhuman-v(\d+)';/.exec(SW)[1];

t('the real sw.js gets the deployed commit after its number',()=>{
  const out=stamp(SW,'abc1234');
  ok(out.includes(`const CACHE = 'overhuman-v${N}-abc1234';`),'stamped line missing');
  is(out.length,SW.length+8,'only the line changes');
  is(out.replace(`-abc1234'`,`'`),SW,'nothing else moves');
});

t('two commits give two cache names, the same commit the same one',()=>{
  ok(stamp(SW,'1111111')!==stamp(SW,'2222222'),'different commits must differ');
  is(stamp(SW,'1111111'),stamp(SW,'1111111'));
});

t('stamping a stamped file replaces the stamp, never stacks it',()=>{
  is(stamp(stamp(SW,'1111111'),'2222222'),stamp(SW,'2222222'));
});

t('the commit comes from Workers Builds, short and lower case',()=>{
  is(commit({WORKERS_CI_COMMIT_SHA:'ABCDEF0123456789abcdef0123456789abcdef01'}),'abcdef0');
  ok(/^[0-9a-f]{7}$/.test(commit({})),'falls back to git');
  ok(/^[0-9a-f]{7}$/.test(commit({WORKERS_CI_COMMIT_SHA:'not a sha'})),'junk ignored');
});

t('a file without the line is an error, not a silent no-op',()=>{
  let threw=false;try{stamp('const X = 1;','abc1234')}catch(e){threw=true}
  ok(threw,'must throw');
});

/* The script as Cloudflare runs it, on a copy. */
function run(env,file){
  return execFileSync(process.execPath,[path.join(ROOT,'scripts/stamp-sw.js')],
    {env:Object.assign({PATH:process.env.PATH},env,{SW_FILE:file}),encoding:'utf8'});
}
t('on Workers Builds the file is stamped; anywhere else it is left alone',()=>{
  const f=path.join(os.tmpdir(),'sw-stamp-'+process.pid+'.js');
  fs.writeFileSync(f,SW);run({},f);is(fs.readFileSync(f,'utf8'),SW,'no WORKERS_CI: untouched');
  run({WORKERS_CI:'1',WORKERS_CI_COMMIT_SHA:'0123456789abcdef'},f);
  ok(fs.readFileSync(f,'utf8').includes(`'overhuman-v${N}-0123456'`),'WORKERS_CI=1: stamped');
  fs.unlinkSync(f);
});

t('Settings still shows a version: the app strips only "overhuman-"',()=>{
  const app=fs.readFileSync(path.join(ROOT,'public/js/app.js'),'utf8');
  ok(/APPVER\.replace\('overhuman-',''\)/.test(app),'app.js shows the cache name minus overhuman-');
  is(`overhuman-v${N}-abc1234`.replace('overhuman-',''),`v${N}-abc1234`);
});

t('both Cloudflare environments run the stamp before deploying',()=>{
  const w=fs.readFileSync(path.join(ROOT,'wrangler.toml'),'utf8');
  ok(/^\[build\]\s*\ncommand = "node scripts\/stamp-sw\.js"/m.test(w),'[build] for the new account');
  ok(/^\[env\.legacy\.build\]\s*\ncommand = "node scripts\/stamp-sw\.js"/m.test(w),'[env.legacy.build] for the live site');
  ok(LINE.test(SW),'the committed sw.js matches the line the stamp looks for');
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
