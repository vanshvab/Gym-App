/* Which tests can a change alter? — the selection behind `run-tests.js --changed`.

   A test that drives the app in a browser loads every script, so "it read the
   file" says nothing: two pushes touching two different screens both "touch"
   ~180 of the 254 tests, and a catch-up after a rebase re-ran them all (15-20
   minutes under the push lock, 11 Dec). What a test really depends on is the
   code it EXECUTED. So:

   - The trace (scripts/trace/coverage.cjs) records, for every page a test
     opens, which functions of each app script ran (V8 coverage), and
     scripts/trace/reads.cjs marks the files the test's web server only SERVED
     apart from those the test itself read.
   - A change is cut into UNITS (unitsOfChange): the top-level function a
     changed line sits in, by name; anything else at the top level — a table, a
     constant, a call made at load — is '*', the whole file.
   - A test is touched by a change of a served, covered script only when '*'
     is among the units or one of the changed functions ran in it. Every other
     file it depends on counts whole, as before (node reads, html, css, json,
     a test without complete coverage).

   Why it is enough after a rebase (both sides, see run-tests.js): a run of the
   merged tree differs from the run this session already had only from the
   first executed function the other side changed — and that function, run in
   our tree, is in our coverage. The one way round it: the other side's NEW
   code calling a function we changed, which our run never reached. So where
   the other side's added lines in function h name a function this commit
   changed, h counts as changed by this commit too (bridge): every test that
   ran h runs again. The nightly full run (--weekdays) still runs everything.

   No parser (scripts/vendor/acorn.js missing) or a file that does not parse →
   '*': the old, whole-file answer. Never less safe than before. */
'use strict';
const fs=require('fs'),path=require('path');
let acorn=null;try{acorn=require('./vendor/acorn.js')}catch(e){}

/* [{from,to,name}] — line ranges of the top-level statements; name for a
   function declaration or a const/let/var bound to a function, '*' otherwise. */
function topUnits(src){
  if(!acorn)return null;
  let ast;try{ast=acorn.parse(src,{ecmaVersion:'latest',sourceType:'script',locations:true,allowHashBang:true})}
  catch(e){try{ast=acorn.parse(src,{ecmaVersion:'latest',sourceType:'module',locations:true})}catch(e2){return null}}
  return ast.body.map(s=>{
    let name='*';
    if(s.type==='FunctionDeclaration'&&s.id)name=s.id.name;
    else if(s.type==='VariableDeclaration'&&s.declarations.length===1){
      const d=s.declarations[0];
      if(d.id.type==='Identifier'&&d.init&&/^(Arrow)?FunctionExpression$/.test(d.init.type))name=d.id.name;
    }
    /* A const/let/var whose value is built without running anything (no call,
       no new, no assignment, no function run at load): it changes no test by
       itself — only the functions that read it, and those are units of their own. */
    const decl=s.type==='VariableDeclaration'?s.declarations.filter(d=>d.id.type==='Identifier').map(d=>d.id.name):[];
    const pure=name==='*'&&s.type==='VariableDeclaration'&&decl.length===s.declarations.length&&s.declarations.every(d=>!d.init||inert(d.init));
    return{from:s.loc.start.line,to:s.loc.end.line,name,decl:pure?decl:null};
  });
}
function inert(n){
  if(!n||typeof n!=='object')return true;
  if(Array.isArray(n))return n.every(inert);
  if(/^(CallExpression|NewExpression|TaggedTemplateExpression|AssignmentExpression|UpdateExpression|AwaitExpression|YieldExpression|ImportExpression)$/.test(n.type))return false;
  if(/^(ArrowFunctionExpression|FunctionExpression)$/.test(n.type))return true;   // defined, not run
  return Object.keys(n).every(k=>k==='loc'||k==='start'||k==='end'||k==='type'||inert(n[k]));
}
/* The units the given lines of src fall in. Lines between statements (blank,
   comments) change nothing that runs; a file that does not parse is '*'. */
function unitsAt(src,lines,before){
  if(!lines.length)return[];
  const u=topUnits(src);if(!u)return['*'];
  /* A NEW inert declaration counts by its name; a changed one is still '*'
     (functions that ran read the old value). `before`: names in the old file. */
  const old=before===undefined?null:new Set((topUnits(before)||[]).flatMap(x=>x.decl||[x.name]));
  const out=new Set();
  for(const n of lines){const s=u.find(x=>n>=x.from&&n<=x.to);if(!s)continue;
    if(s.decl&&old&&s.decl.every(d=>!old.has(d)))s.decl.forEach(d=>out.add(d));else out.add(s.name)}
  return[...out];
}
/* For one side of a change (commits a..b): {file: [units]} for every .js file,
   null for other files (they count whole). `git` is a function(...args)→stdout. */
function unitsOfChange(git,a,b,files){
  const out={};
  for(const f of files){
    if(!/\.(c|m)?js$/.test(f)){out[f]=null;continue}
    const diff=git('diff','-U0','--no-color',a,b,'--',f);
    const oldL=[],newL=[];
    for(const m of diff.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)){
      const os=+m[1],oc=m[2]==null?1:+m[2],ns=+m[3],nc=m[4]==null?1:+m[4];
      for(let i=0;i<oc;i++)oldL.push(os+i);
      for(let i=0;i<nc;i++)newL.push(ns+i);
    }
    const show=rev=>{try{return git('show',rev+':'+f)}catch(e){return null}};
    const before=show(a), after=show(b);
    if(before==null||after==null){out[f]=['*'];continue}    // added or removed whole: count it whole
    out[f]=[...new Set(unitsAt(before,oldL).concat(unitsAt(after,newL,before)))];
  }
  return out;
}
/* Their new code calling what we changed: for each unit of theirs (a..b)
   whose added lines name a function in `ours` ({file:[units]}), that unit is
   added to a copy of ours — so the tests that ran it count as touched by us. */
function bridge(git,a,b,files,ours){
  const mine=new Set(Object.values(ours).filter(Boolean).flat().filter(n=>n!=='*'));
  const out={};for(const k in ours)out[k]=ours[k]&&ours[k].slice();
  if(!mine.size)return out;
  for(const f of files){
    if(!/\.(c|m)?js$/.test(f))continue;
    const diff=git('diff','-U0','--no-color',a,b,'--',f);let after=null,n=0;
    for(const l of diff.split('\n')){
      const h=l.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);if(h){n=+h[1];continue}
      if(!/^\+(?!\+\+)/.test(l))continue;
      const line=n++;
      if(!(l.match(/[A-Za-z_$][\w$]*/g)||[]).some(w=>mine.has(w)))continue;
      if(after==null){try{after=git('show',b+':'+f)}catch(e){after=''}}
      out[f]=[...new Set((out[f]||[]).concat(unitsAt(after,[line])))];
    }
  }
  return out;
}
/* Could this change alter what this test sees?
   changed: [file] (whole files) or {file:[units]|null}; fns: the test's
   coverage {complete, served:[file], fn:{file:[names]}} or undefined. */
function affected(test,changed,deps,fns){
  const d=deps[test];
  if(!d)return true;                                   // never traced: run it
  const set=new Set(d), dirs=d.filter(x=>x.endsWith('/'));
  const units=Array.isArray(changed)?null:changed;
  const files=units?Object.keys(units):changed;
  const fn=fns&&fns.complete?fns:null, served=new Set(fn?fn.served:[]);
  return files.some(c=>{
    if(c===test)return true;
    if(!(set.has(c)||dirs.some(dir=>c.startsWith(dir)&&!c.slice(dir.length).includes('/'))))return false;
    const u=units&&units[c];
    if(!u||!fn||!served.has(c)||!fn.fn[c])return true;   // read whole, or nothing finer known
    return u.includes('*')||u.some(n=>fn.fn[c].includes(n));
  });
}
module.exports={topUnits,unitsAt,unitsOfChange,bridge,affected};
