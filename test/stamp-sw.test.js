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

/* 15 Dec, mid-workout: «Can't find variable: uiStep» — a new screen-train.js
   ran beside an old kit.js. The deploy now names its build on every script
   address and inside every script, so the worker can refuse a mixed set. */
const {stampHtml,stampJs,MARK}=require('../scripts/stamp-sw.js');
const HTML=fs.readFileSync(path.join(ROOT,'public/index.html'),'utf8');
t('every local script in index.html gets ?v=<build>, nothing else in the page moves',()=>{
  const {html,files}=stampHtml(HTML,'abc1234');
  const n=(HTML.match(/<script src="/g)||[]).length;
  is(files.length,n,'all '+n+' scripts');
  is((html.match(/<script src="[^"]+\?v=abc1234">/g)||[]).length,n,'each address carries the build');
  is(html.replace(/\?v=abc1234/g,''),HTML,'only the addresses change');
  ok(files.includes('js/ui/kit.js')&&files.includes('js/ui/screen-train.js'),'kit.js and screen-train.js among them');
});
t('a restamp replaces the build on the address and in the file, never stacks it',()=>{
  is(stampHtml(stampHtml(HTML,'1111111').html,'2222222').html,stampHtml(HTML,'2222222').html);
  const js='function uiStep(){}\n';
  is(stampJs(stampJs(js,'1111111'),'2222222'),stampJs(js,'2222222'));
  ok(stampJs(js,'2222222').trimEnd().endsWith(MARK('2222222')),'the last line names the build');
  ok(stampJs(js,'2222222').startsWith(js),'the code itself is untouched');
});
t('on Workers Builds the copy of public/ is stamped whole; with SW_FILE alone the app is not touched',()=>{
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'pub-stamp-'));
  fs.mkdirSync(path.join(d,'js/ui'),{recursive:true});
  fs.writeFileSync(path.join(d,'index.html'),'<body><script src="js/ui/kit.js"></script><script src="js/ui/screen-train.js"></script></body>');
  fs.writeFileSync(path.join(d,'js/ui/kit.js'),'function uiStep(){}\n');
  fs.writeFileSync(path.join(d,'js/ui/screen-train.js'),'uiStep();\n');
  const sw=path.join(d,'sw.js');fs.writeFileSync(sw,SW);
  const realIdx=fs.readFileSync(path.join(ROOT,'public/index.html'),'utf8');
  run({WORKERS_CI:'1',WORKERS_CI_COMMIT_SHA:'0123456789abcdef'},sw);
  is(fs.readFileSync(path.join(ROOT,'public/index.html'),'utf8'),realIdx,'SW_FILE alone: the real index.html untouched');
  is(fs.readFileSync(path.join(d,'index.html'),'utf8').indexOf('?v='),-1,'SW_FILE alone: no app stamped');
  execFileSync(process.execPath,[path.join(ROOT,'scripts/stamp-sw.js')],
    {env:{PATH:process.env.PATH,WORKERS_CI:'1',WORKERS_CI_COMMIT_SHA:'0123456789abcdef',SW_FILE:sw,PUB_DIR:d},encoding:'utf8'});
  ok(fs.readFileSync(path.join(d,'index.html'),'utf8').includes('<script src="js/ui/kit.js?v=0123456"></script>'),'address stamped');
  ok(fs.readFileSync(path.join(d,'js/ui/kit.js'),'utf8').trimEnd().endsWith('/* overhuman-build 0123456 */'),'file stamped');
  ok(fs.readFileSync(sw,'utf8').includes(`'overhuman-v${N}-0123456'`),'the worker carries the same build');
  fs.rmSync(d,{recursive:true,force:true});
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
