/* No test waits on a promise with page.waitForFunction.

   Playwright takes a predicate that returns a promise as already answered:
   waitForFunction(() => new Promise(r => setTimeout(() => r(false), 100)))
   resolved after ~128 ms with the answer false (checked 14 Dec, Playwright
   1.63). So such a wait does not wait. test/net-safe.test.js waited that way
   for the service worker to become active; under load in CI the page reloaded
   before it was, and "the service worker is in control" went red on main
   (ec71fe0, 14 Dec) while passing alone. Wait on a promise with
   page.evaluate(() => promise) instead (net-safe now uses
   navigator.serviceWorker.ready).

     node test/wait-for-function.test.js */
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}

/* The first argument of every waitForFunction call: from "(" to the comma that
   closes it at depth 0. */
function firstArgs(src){
  const out=[];let i=0;
  while((i=src.indexOf('waitForFunction(',i))>=0){
    let j=i+'waitForFunction('.length,d=0,q=null;const s=j;
    for(;j<src.length;j++){const c=src[j];
      if(q){if(c==='\\'){j++;continue}if(c===q)q=null;continue}
      if(c==='"'||c==="'"||c==='`'){q=c;continue}
      if('([{'.includes(c))d++;else if(')]}'.includes(c)){if(d===0)break;d--}
      else if(c===','&&d===0)break;
    }
    out.push({at:src.slice(0,i).split('\n').length,arg:src.slice(s,j)});i=j;
  }
  return out;
}
const promiseLike=a=>/^\s*async\b/.test(a)||/\.then\s*\(/.test(a)||/\bnew Promise\b/.test(a)||/\bawait\b/.test(a);

t('the check itself: it sees a promise predicate and lets a plain one through',()=>{
  const bad=firstArgs("await pg.waitForFunction(()=>navigator.serviceWorker.getRegistration().then(r=>!!(r&&r.active)),null,{timeout:1})");
  const good=firstArgs("await pg.waitForFunction(()=>!!(navigator.serviceWorker&&navigator.serviceWorker.controller),null,{timeout:1})");
  if(!(bad.length===1&&promiseLike(bad[0].arg)))throw new Error('missed the old net-safe wait');
  if(!(good.length===1&&!promiseLike(good[0].arg)))throw new Error('flagged a plain predicate');
});
t('no test or helper waits on a promise with waitForFunction',()=>{
  const found=[];
  for(const f of fs.readdirSync(path.join(ROOT,'test')).filter(f=>/\.(c|m)?js$/.test(f))){
    if(f==='wait-for-function.test.js')continue;
    for(const c of firstArgs(fs.readFileSync(path.join(ROOT,'test',f),'utf8')))if(promiseLike(c.arg))found.push('test/'+f+':'+c.at);
  }
  if(found.length)throw new Error('waits that do not wait (use page.evaluate(() => promise)): '+found.join(', '));
});

console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
