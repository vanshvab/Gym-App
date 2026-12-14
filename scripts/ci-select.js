#!/usr/bin/env node
/* Which tests a pull request runs on GitHub (.github/workflows/ci.yml, job plan).

     node scripts/ci-select.js --map DIR [--head REV] [--base REV] [--out FILE]

   DIR holds the impact map of the newest full run on main (job impact-map):
   deps.json and fns.json — run-tests.js's traces (.git/test-deps.json and
   .git/test-fns.json of every shard, merged) — and sha, the main commit they
   were taken on. Prints one JSON line {mode, reason, files, changed} and writes
   it to FILE too:

     mode "full"  every test: the map is missing or not an ancestor of HEAD, a
                  file that every test leans on changed (FULL below), or the
                  selection is most of the suite anyway
     mode "some"  the tests whose traced run could see the change (below)
     mode "none"  nothing any test reads or runs changed (docs, notes)

   The selection is the one ship.sh already trusts for its re-runs
   (scripts/test-impact.js): a change is cut into the top-level functions it
   touches; a test is picked when it read a changed file whole, or ran a
   changed function, or has no trace at all (a new test), or is itself
   changed. The change is everything from the map's commit to HEAD — main's
   own commits since the map AND the PR — so the map being a few merges old
   costs tests, never safety.

   A PR that changes only notes (--base: the main it is merged into; in CI
   HEAD^1 of the pull_request merge commit). When the PR's OWN change —
   base..head, not main's drift since the map — is nothing but notes (NOTES
   below: docs/, claude/, *.md, *.txt, never code, never a FULL or shared
   file), only the tests that read one of those notes run: a test whose trace
   holds the file (or its folder), and any test whose source names the file
   (a test new since the map has no trace; an old one may have started
   reading the note since). None of them: mode "none", and "ci" is green with no
   shard run. Why not count main's drift here too (14 Dec): while main had no
   green full run the map stayed old, every docs PR inherited main's code
   changes since and ran the whole suite (#25, #28, #33, #35, #37). Main's own
   commits are tested by main's own full run (never cancelled) and its alarm;
   a note no test reads cannot change what main's tests say. A PR with any
   code in it still counts main's drift, as before.

   Never skip what the change could break (coordinator / Ivan, 14 Dec): when
   unsure, run more. Red stays red (rule D): the shards decide, this only
   picks. The push to main and the nightly run are always the full suite. */
'use strict';
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const impact=require('./test-impact.js');
const ROOT=path.resolve(__dirname,'..');

/* A change to any of these can break any test: the whole suite runs.
   Shared core, sync, kit, strings, worker (coordinator, 14 Dec), the files
   every zone edits (docs/team/owners.md, zone "shared"), and the test
   machinery itself — a change to how tests run is tested by all of them. */
const FULL=[
  /^public\/js\/core\//, /^public\/js\/data\/sync\.js$/, /^public\/js\/ui\/kit\.js$/,
  /^public\/js\/data\/strings\//, /^public\/js\/data\/i18n\.js$/, /^worker\//,
  /^public\/index\.html$/, /^public\/sw\.js$/, /^public\/js\/app\.js$/, /^public\/[^/]+\.css$/,
  /^wrangler\.toml$/, /^schema\.sql$/, /^\.gitattributes$/,
  /^\.github\//, /^scripts\/run-tests\.js$/, /^scripts\/test-impact\.js$/, /^scripts\/trace\//,
  /^scripts\/ci-[^/]+$/, /^scripts\/vendor\//,
  /^test\/(?![^/]*\.test\.js$)[^/]+\.(c|m)?js$/,      // a test helper (probe.js, sweep.js …), not a test
];
/* Notes: files nothing executes. A note a test reads (CLAUDE.md, owners.md,
   docs/science/sources.md, docs/redesign/ia.md …) still picks that test. */
const NOTES=[/^docs\//, /^claude\//, /\.md$/i, /\.txt$/i];
const CODE=/\.(c|m)?js$|\.json$|\.html?$|\.css$|\.sh$|\.ya?ml$|\.sql$|\.toml$/i;
const isNote=f=>NOTES.some(r=>r.test(f))&&!CODE.test(f);
/* Over this share of the suite the split costs more than it saves: run all. */
const MOST=0.5;

function sharedFiles(root){
  try{
    const txt=fs.readFileSync(path.join(root,'docs','team','owners.md'),'utf8');
    const m=txt.match(/```owners\n([\s\S]*?)```/);if(!m)return[];
    return m[1].split('\n').map(l=>l.replace(/#.*/,'').trim().split(/\s+/)).filter(p=>p[0]==='shared'&&p[1]).map(p=>p[1]);
  }catch(e){return[]}
}
function globRe(pat){
  let s='';
  for(let i=0;i<pat.length;i++){const c=pat[i];
    if(c==='*'&&pat[i+1]==='*'){s+='.*';i++}else if(c==='*')s+='[^/]*';else s+=c.replace(/[.+?^${}()|[\]\\]/g,'\\$&')}
  return new RegExp('^'+s+'$');
}

/* The decision, from facts only — git through `git(...args)`, the map as read. */
function select({git,tests,map,head,root,base}){
  const all=tests.slice().sort();
  const full=(reason,changed)=>({mode:'full',reason,files:all,changed:changed||[]});
  if(!map||!map.sha||!map.deps)return full('no impact map from a full run on main yet');
  try{git('merge-base','--is-ancestor',map.sha,head)}catch(e){return full('the impact map ('+String(map.sha).slice(0,7)+') is not an ancestor of this commit')}
  const shared=sharedFiles(root).map(globRe);
  const hotFile=f=>FULL.some(r=>r.test(f))||shared.some(r=>r.test(f));
  if(base){
    const own=git('diff','--name-only','--no-renames',base,head).split('\n').filter(Boolean);
    if(own.length&&own.every(f=>isNote(f)&&!hotFile(f))){
      const readers=all.filter(t=>(map.deps[t]&&impact.affected(t,own,map.deps))||names(git,head,t,own));
      if(!readers.length)return{mode:'none',reason:'the PR changes only notes no test reads ('+own.length+' file(s): '+own.slice(0,3).join(', ')+(own.length>3?' …':'')+')',files:[],changed:own};
      return{mode:'some',reason:'the PR changes only notes; '+readers.length+' test(s) read them',files:readers,changed:own};
    }
  }
  const changed=git('diff','--name-only','--no-renames',map.sha,head).split('\n').filter(Boolean);
  const hot=changed.filter(hotFile);
  if(hot.length)return full('changes a file every test leans on: '+hot.slice(0,5).join(', ')+(hot.length>5?' …':''),changed);
  if(!changed.length)return{mode:'none',reason:'nothing changed since the impact map',files:[],changed};
  const units=impact.unitsOfChange(git,map.sha,head,changed);
  const fns=map.fns||{};
  const picked=all.filter(t=>impact.affected(t,units,map.deps,fns[t]));
  if(picked.length>all.length*MOST)return full(picked.length+' of '+all.length+' tests could see the change — the whole suite is as quick',changed);
  if(!picked.length)return{mode:'none',reason:'no test reads or runs what changed ('+changed.length+' file(s))',files:[],changed};
  return{mode:'some',reason:picked.length+' of '+all.length+' tests could see the change',files:picked,changed};
}

/* Does a test's source name one of the files —
   by path, by name, or as quoted path parts ('docs','team','owners.md')?
   When unsure it does: a test that cannot be read counts as a reader. */
function names(git,head,test,files){
  let src;try{src=git('show',head+':'+test)}catch(e){return true}
  return files.some(f=>{
    const parts=f.split('/'), base=parts[parts.length-1];
    return src.includes(f)||src.includes(base)||src.includes(parts.map(p=>"'"+p+"'").join(','));
  });
}

function readMap(dir){
  if(!dir)return null;
  try{
    const sha=fs.readFileSync(path.join(dir,'sha'),'utf8').trim();
    const deps=JSON.parse(fs.readFileSync(path.join(dir,'deps.json'),'utf8'));
    let fns={};try{fns=JSON.parse(fs.readFileSync(path.join(dir,'fns.json'),'utf8'))}catch(e){}
    return /^[0-9a-f]{7,40}$/.test(sha)&&deps&&typeof deps==='object'?{sha,deps,fns}:null;
  }catch(e){return null}
}
/* Several shards' traces into one map: each shard traced only its own tests. */
function mergeMaps(parts){
  const deps={},fns={};
  for(const p of parts){Object.assign(deps,p.deps||{});Object.assign(fns,p.fns||{})}
  return{deps,fns};
}

module.exports={select,readMap,mergeMaps,isNote,FULL,MOST};
if(require.main!==module)return;

const a=process.argv.slice(2), arg=k=>{const i=a.indexOf(k);return i<0?null:a[i+1]};
if(a[0]==='--merge'){
  /* node scripts/ci-select.js --merge OUTDIR SHA DIR…  (each DIR: test-deps.json, test-fns.json) */
  const [out,sha,...dirs]=a.slice(1);
  const parts=dirs.map(d=>{const r=f=>{try{return JSON.parse(fs.readFileSync(path.join(d,f),'utf8'))}catch(e){return{}}};return{deps:r('test-deps.json'),fns:r('test-fns.json')}});
  const m=mergeMaps(parts);
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'deps.json'),JSON.stringify(m.deps));
  fs.writeFileSync(path.join(out,'fns.json'),JSON.stringify(m.fns));
  fs.writeFileSync(path.join(out,'sha'),sha+'\n');
  console.log(`impact map for ${sha.slice(0,7)}: ${Object.keys(m.deps).length} tests traced, from ${dirs.length} shard(s)`);
  return;
}
const git=(...x)=>execFileSync('git',x,{cwd:ROOT,encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:1e8});
const tests=fs.readdirSync(path.join(ROOT,'test')).filter(f=>f.endsWith('.test.js')).map(f=>'test/'+f);
const r=select({git,tests,map:readMap(arg('--map')),head:arg('--head')||'HEAD',base:arg('--base'),root:ROOT});
const line=JSON.stringify(r);
if(arg('--out'))fs.writeFileSync(arg('--out'),line+'\n');
console.log(line);
