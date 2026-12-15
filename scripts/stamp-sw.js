#!/usr/bin/env node
/* Give every deploy its own service-worker cache name.

   A phone only fetches the new app when sw.js changes byte for byte, so each
   deploy needs a cache name of its own. ship.sh used to bump the number in the
   commit. Through pull requests that cannot work: two PRs that both bump
   'overhuman-v463' either conflict (different numbers) or merge into the same
   number (equal ones), and then the second deploy reaches nobody. So the build
   stamps it instead: wrangler.toml [build] runs this before every
   `wrangler deploy`, and on Cloudflare Workers Builds (WORKERS_CI=1) the name
   becomes 'overhuman-v<N>-<commit>' — the repo's number plus the deployed
   commit, which also shows in Settings as the version. Anywhere else (a
   session's `wrangler dev`, tests) it changes nothing, so no checkout is ever
   left dirty.

     node scripts/stamp-sw.js            stamps only on Workers Builds
     node scripts/stamp-sw.js --force    stamps here too (to try it)
     SW_FILE=… node scripts/stamp-sw.js  another file (the test)

   The same build id also goes on every script index.html loads, twice:
   `js/kit.js?v=<id>` in the page, and a last line, the comment `overhuman-build <id>`,
   in the file itself. A phone then can never run one version's screen with
   another version's kit (15 Dec, mid-workout: «Can't find variable: uiStep» —
   a new screen-train.js beside an old kit.js). The address names the version,
   so no cache can answer it with an older file; and the worker reads the line
   before it keeps or serves a file, so a file that arrives stale under the new
   address is refused rather than run (public/sw.js, buildOk). PUB_DIR=… names
   another copy of public/ (the test); with SW_FILE alone the app is not
   touched. */
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const ROOT=path.join(__dirname,'..');
const FILE=process.env.SW_FILE||path.join(ROOT,'public','sw.js');
const LINE=/const CACHE = 'overhuman-v(\d+)(?:-[0-9a-f]+)?';/;

function commit(env){
  const sha=(env.WORKERS_CI_COMMIT_SHA||'').trim();
  if(/^[0-9a-f]{7,40}$/i.test(sha))return sha.slice(0,7).toLowerCase();
  try{return execFileSync('git',['rev-parse','--short=7','HEAD'],{cwd:ROOT,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}
  catch(e){return Date.now().toString(16).slice(-7)}   // no git at all: still unique per build
}
function stamp(src,id){
  const m=LINE.exec(src);
  if(!m)throw new Error("sw.js has no line const CACHE = 'overhuman-vN'; — nothing to stamp");
  return src.replace(LINE,`const CACHE = 'overhuman-v${m[1]}-${id}';`);
}
const MARK=id=>'/* overhuman-build '+id+' */';
const SRC=/<script src="([^"?#]+)(?:\?v=[0-9a-z]+)?">/g;
/* index.html with ?v=<id> on every local script; returns the new html and the
   files it names (relative to public/). */
function stampHtml(html,id){
  const files=[];
  const out=String(html).replace(SRC,(m,u)=>{
    if(/^(?:[a-z]+:)?\/\//i.test(u))return m;
    files.push(u.replace(/^\.?\//,''));
    return '<script src="'+u+'?v='+id+'">';
  });
  if(!files.length)throw new Error('index.html loads no local script — nothing to stamp');
  return {html:out,files};
}
/* A script with the build's last line; an older stamp is replaced, never stacked. */
function stampJs(src,id){
  return String(src).replace(/\n?\/\* overhuman-build [0-9a-z]+ \*\/\n?$/,'')+'\n'+MARK(id)+'\n';
}
function stampApp(pub,id){
  const idx=path.join(pub,'index.html');
  const {html,files}=stampHtml(fs.readFileSync(idx,'utf8'),id);
  for(const f of files){const p=path.join(pub,f);fs.writeFileSync(p,stampJs(fs.readFileSync(p,'utf8'),id))}
  fs.writeFileSync(idx,html);
  return files;
}
module.exports={stamp,commit,LINE,MARK,stampHtml,stampJs,stampApp};
if(require.main!==module)return;

if(process.env.WORKERS_CI!=='1'&&!process.argv.includes('--force')){
  console.log('stamp-sw: not a Workers Builds deploy — sw.js left as it is');
  return;
}
const ID=commit(process.env);
const before=fs.readFileSync(FILE,'utf8'), after=stamp(before,ID);
const PUB=process.env.PUB_DIR||(process.env.SW_FILE?'':path.join(ROOT,'public'));
const files=PUB?stampApp(PUB,ID):[];
fs.writeFileSync(FILE,after);
console.log('stamp-sw: '+LINE.exec(after)[0]+(PUB?' · '+files.length+' scripts carry ?v='+ID:''));
