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
     SW_FILE=… node scripts/stamp-sw.js  another file (the test) */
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
module.exports={stamp,commit,LINE};
if(require.main!==module)return;

if(process.env.WORKERS_CI!=='1'&&!process.argv.includes('--force')){
  console.log('stamp-sw: not a Workers Builds deploy — sw.js left as it is');
  return;
}
const before=fs.readFileSync(FILE,'utf8'), after=stamp(before,commit(process.env));
fs.writeFileSync(FILE,after);
console.log('stamp-sw: '+LINE.exec(after)[0]);
