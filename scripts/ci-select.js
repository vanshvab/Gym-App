#!/usr/bin/env node
/* Which tests a pull request runs on GitHub, and on how many machines
   (.github/workflows/ci.yml, job plan).

     node scripts/ci-select.js --map DIR [--head REV] [--base REV] [--out FILE]

   DIR holds the impact map of the newest full run on main (job impact-map):
   deps.json and fns.json — run-tests.js's traces (.git/test-deps.json and
   .git/test-fns.json of every shard, merged) —, durations.json (how long each
   test took there) and sha, the main commit they were taken on. Prints one
   JSON line {mode, reason, files, changed, why, shards} and writes it to FILE:

     mode "full"  every test: no map, a map this commit does not descend from,
                  a change to the test machinery itself (FULL below), or a
                  selection that is nearly the whole suite anyway
     mode "some"  the tests whose traced run could see the change (below)
     mode "none"  only notes changed, and no test reads them
     shards       the picked tests split for the machines: as many as the work
                  needs (TARGET_S each), MAX_SHARDS at most — not ten for one test

   What a pull request is tested for is ITS OWN change: base..head, where base
   is the main it is merged into (--base; in CI HEAD^1 of the pull_request
   merge commit). Until 28 Dec the change was everything since the map's
   commit, main's own commits included, and three kinds of file meant the whole
   suite by themselves; in three days 155 of 158 pull requests ran all 834
   tests, two at a time on the account's 20 machines, and waited for each
   other for hours. Main's own commits are main's to test: its full run after
   every merge (never cancelled), the nightly one and their alarm.

   The pick (scripts/test-impact.js): the change is cut into the functions it
   touches — a text, a CSS rule and a table are followed to the functions that
   use them — and a test is picked when it ran one of them, read a changed file
   itself, mentions a changed class, key or table, is new or changed, has no
   trace, or is on the list every pull request runs (ALWAYS below).

   The map is a few merges old. A test's trace says what it ran THEN, so:
   - a function main has changed since (map..base) whose new lines name what
     this pull request changes counts as changed here too (bridge, to a
     fixpoint) — a test that ran it may now reach the change;
   - a test main has changed or added since runs: its trace is of another test;
   - the test machinery changed on main since the map: every test, until main's
     next full run has drawn a new map.

   Never skip what the change could break (coordinator / Ivan, 14 Dec): when
   unsure, run more — whatever cannot be followed is "every test that loads
   it", said in `why`. Red stays red (rule D): the shards decide, this only
   picks. The push to main and the nightly run are always the full suite. */
'use strict';
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const impact=require('./test-impact.js');
const shard=require('./ci-shard.js');
const ROOT=path.resolve(__dirname,'..');

/* The test machinery: a change to how tests are picked, run or served is
   tested by all of them. (Until 28 Dec this list also held the app's shared
   files — core, sync, kit, strings, index.html, app.js, the worker, every test
   helper and the files owners.md calls shared. They are followed like any
   other file now: a helper picks the tests that read it, the worker the tests
   that load it, a kit function the tests that ran it.) */
const FULL=[
  /^\.github\//, /^\.gitattributes$/,
  /^scripts\/run-tests\.js$/, /^scripts\/test-impact\.js$/, /^scripts\/trace\//,
  /^scripts\/ci-[^/]+$/, /^scripts\/vendor\//,
];
/* Notes: files nothing executes. A note a test reads (CLAUDE.md, owners.md,
   docs/science/sources.md, docs/redesign/ia.md …) still picks that test. */
const NOTES=[/^docs\//, /^claude\//, /\.md$/i, /\.txt$/i];
const CODE=/\.(c|m)?js$|\.json$|\.html?$|\.css$|\.sh$|\.ya?ml$|\.sql$|\.toml$/i;
const isNote=f=>NOTES.some(r=>r.test(f))&&!CODE.test(f);
const isFull=f=>FULL.some(r=>r.test(f));
/* Over this share of the suite it is the suite: say so, and let the result
   stand as a full run. */
const MOST=0.9;
/* A machine's worth of tests, in seconds as scripts/ci-shard.js times a shard
   (four files at a time, the @serial ones alone); and the most machines one
   run takes. Sixteen of the account's 20: until 28 Dec the whole suite ran on
   ten, and by then a shard took 22 of its 25 minutes (1,325 s on PR 676, the
   plan's weights said half), so a shard with one red test — run once more
   alone for its output — went past the limit and showed as "cancelled"
   instead of red. Sixteen puts a full shard near 13 minutes; a full run is
   now main's and the rare pull request's, so it seldom meets another. */
const TARGET_S=480, MAX_SHARDS=16;

/* The tests every pull request with code in it runs, whatever it touches
   (scripts/ci-always.txt): the repo-wide guards of the pre-flight and the two
   sweeps that draw every screen and sheet in both languages — a script that
   throws while loading is seen there even when no picked test loads it. */
function always(root){
  const read=f=>{try{return fs.readFileSync(path.join(root,f),'utf8').split('\n').map(l=>l.replace(/#.*/,'').trim()).filter(Boolean)}catch(e){return[]}};
  return[...new Set(read('scripts/ci-always.txt').flatMap(l=>l.startsWith('@')?read(l.slice(1)):[l]))];
}

/* The decision, from facts only — git through `git(...args)`, the map as read. */
function select({git,tests,map,head,root,base}){
  const all=tests.slice().sort(), have=new Set(all);
  const full=(reason,changed)=>({mode:'full',reason,files:all,changed:changed||[],why:[]});
  if(!map||!map.sha||!map.deps)return full('no impact map from a full run on main yet');
  try{git('merge-base','--is-ancestor',map.sha,head)}catch(e){return full('the impact map ('+String(map.sha).slice(0,7)+') is not an ancestor of this commit')}
  const names=(a,b)=>git('diff','--name-only','--no-renames',a,b).split('\n').filter(Boolean);
  base=base||map.sha;
  const own=names(base,head);
  if(!own.length)return{mode:'none',reason:'nothing changed',files:[],changed:[],why:[]};
  const hot=own.filter(isFull);
  if(hot.length)return full('changes the test machinery: '+hot.slice(0,5).join(', ')+(hot.length>5?' …':''),own);
  if(own.every(isNote)){
    const readers=all.filter(t=>(map.deps[t]&&impact.affected(t,own,map.deps))||named(git,head,t,own));
    if(!readers.length)return{mode:'none',reason:'only notes changed and no test reads them ('+own.length+' file(s): '+own.slice(0,3).join(', ')+(own.length>3?' …':'')+')',files:[],changed:own,why:[]};
    return{mode:'some',reason:'only notes changed; '+readers.length+' test(s) read them',files:readers,changed:own,why:[]};
  }
  /* main since the map */
  const drift=base===map.sha?[]:names(map.sha,base);
  const moved=drift.filter(isFull);
  if(moved.length)return full('the test machinery changed on main since the impact map ('+moved.slice(0,3).join(', ')+'): main\'s next full run draws a new one',own);
  const why=[];
  /* how many tests ran one of these functions: which of a rule's classes to follow it by */
  const reach=u=>all.reduce((n,t)=>n+(Object.keys(u).some(f=>impact.affected(t,{[f]:u[f]},map.deps,(map.fns||{})[t]))?1:0),0);
  let units=impact.unitsOfChange(git,base,head,own,{why,reach});
  for(let i=0;i<8&&drift.length;i++){
    const more=impact.bridge(git,map.sha,base,drift,units), size=u=>Object.values(u).reduce((s,x)=>s+(x?x.length:0),0)+Object.keys(u).length;
    if(size(more)===size(units))break;
    units=more;
  }
  const stale=new Set(drift.filter(f=>have.has(f)));
  const must=new Set(always(root).filter(t=>have.has(t)));
  const picked=all.filter(t=>must.has(t)||stale.has(t)||impact.affected(t,units,map.deps,(map.fns||{})[t]));
  const seen=picked.filter(t=>!must.has(t)).length;
  if(!picked.length)return{mode:'none',reason:'no test reads or runs what changed ('+own.length+' file(s))',files:[],changed:own,why};
  if(picked.length>all.length*MOST)return Object.assign(full(picked.length+' of '+all.length+' tests could see the change',own),{why});
  return{mode:'some',reason:seen+' of '+all.length+' tests could see the change'+(must.size?', and the '+must.size+' every pull request runs':''),files:picked,changed:own,why};
}

/* The machines: the picked tests cut into as many shards as the work needs.
   durations: {test: ms} measured on main's last full run (the map), over
   scripts/ci-weights.json for a test that run did not have. */
function shards(root,files,durations){
  if(!files.length)return[];
  const known=Object.assign({},shard.readWeights(),durations||{});
  const w=shard.weigher(root,known,shard.allTests(root));
  const one=shard.ciPlan(root,files,1,w)[0].ms/1000;
  const n=Math.max(1,Math.min(MAX_SHARDS,files.length,Math.ceil(one/TARGET_S)));
  return shard.ciPlan(root,files,n,w).filter(s=>s.files.length).map(s=>({s:Math.round(s.ms/1000),files:s.files}));
}

/* How long each picked test is known to take, for its time limit on the shard
   (scripts/ci-run-shard.sh; run-tests.js gives three times it). The split
   reads main's last measured times, so the limit must too. The larger of that
   and the committed weight: one quick reading never shortens a limit. */
function knownTimes(files,durations,weights){
  const w=weights||shard.readWeights(), out={};
  for(const f of files){const ms=Math.max(w[f]||0,(durations||{})[f]||0);if(ms>0)out[f]=Math.round(ms)}
  return out;
}

/* Does a test's source name one of the files —
   by path, by name, or as quoted path parts ('docs','team','owners.md')?
   When unsure it does: a test that cannot be read counts as a reader. */
function named(git,head,test,files){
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
    let durations={};try{durations=JSON.parse(fs.readFileSync(path.join(dir,'durations.json'),'utf8'))}catch(e){}
    return /^[0-9a-f]{7,40}$/.test(sha)&&deps&&typeof deps==='object'?{sha,deps,fns,durations}:null;
  }catch(e){return null}
}
/* Several shards' traces into one map: each shard traced only its own tests.
   A shard's durations count only for the tests it ran (the others in its file
   are the weights it was seeded with). */
function mergeMaps(parts){
  const deps={},fns={},durations={};
  for(const p of parts){
    Object.assign(deps,p.deps||{});Object.assign(fns,p.fns||{});
    for(const t in p.durations||{})if(p.durations[t]>0)durations[t]=Math.round(p.durations[t]);
  }
  return Object.keys(durations).length?{deps,fns,durations}:{deps,fns};
}

module.exports={select,shards,knownTimes,readMap,mergeMaps,isNote,always,FULL,MOST,TARGET_S,MAX_SHARDS};
if(require.main!==module)return;

const a=process.argv.slice(2), arg=k=>{const i=a.indexOf(k);return i<0?null:a[i+1]};
if(a[0]==='--merge'){
  /* node scripts/ci-select.js --merge OUTDIR SHA DIR…  (each DIR: test-deps.json, test-fns.json, test-durations-own.json) */
  const [out,sha,...dirs]=a.slice(1);
  const parts=dirs.map(d=>{const r=f=>{try{return JSON.parse(fs.readFileSync(path.join(d,f),'utf8'))}catch(e){return{}}};return{deps:r('test-deps.json'),fns:r('test-fns.json'),durations:r('test-durations-own.json')}});
  const m=mergeMaps(parts);
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'deps.json'),JSON.stringify(m.deps));
  fs.writeFileSync(path.join(out,'fns.json'),JSON.stringify(m.fns));
  fs.writeFileSync(path.join(out,'durations.json'),JSON.stringify(m.durations||{}));
  fs.writeFileSync(path.join(out,'sha'),sha+'\n');
  console.log(`impact map for ${sha.slice(0,7)}: ${Object.keys(m.deps).length} tests traced, ${Object.keys(m.durations||{}).length} timed, from ${dirs.length} shard(s)`);
  return;
}
const git=(...x)=>execFileSync('git',x,{cwd:ROOT,encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:1e9});
const tests=shard.allTests(ROOT);
const map=readMap(arg('--map'));
/* --full: no pick (the push to main, the nightly run, a run by hand) — only the split. */
const r=a.includes('--full')?{mode:'full',reason:arg('--full')||'the whole suite',files:tests,changed:[],why:[]}
  :select({git,tests,map,head:arg('--head')||'HEAD',base:arg('--base'),root:ROOT});
r.shards=shards(ROOT,r.files,map&&map.durations);
r.known=knownTimes(r.files,map&&map.durations);
const line=JSON.stringify(r);
if(arg('--out'))fs.writeFileSync(arg('--out'),line+'\n');
console.log(line);
