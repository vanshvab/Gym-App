/* The app builds no code from strings: no eval(), no new Function(), no
   setTimeout/setInterval with a string. The Content-Security-Policy
   (worker/headers.js) does not allow it, so such code would not fail loudly —
   it would silently do nothing on every phone. A wheel's callback ran through
   new Function until 2026-12-07, and the way back to a parent sheet through (0,eval)(…) until
   2026-12-23, which this scan did not know; this keeps the next one out.

   Vendored libraries are left out: pdf.js checks whether it may and falls back. */
const fs=require('fs'),path=require('path');
const PUB=path.join(__dirname,'..','public');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
const files=[];
(function walk(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);
  if(fs.statSync(p).isDirectory()){if(f!=='vendor')walk(p)}else if(f.endsWith('.js'))files.push(p)}})(PUB);
const strip=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:'"\\])\/\/.*$/gm,'$1');   // comments are not code
const BAD=[[/(^|[^\w.$])eval\s*\)?\s*\(/,'eval('],[/\b(?:window|globalThis|self)\s*\.\s*eval\b/,'window.eval'],[/\bnew\s+Function\s*\(/,'new Function('],[/\bset(?:Timeout|Interval)\s*\(\s*['"`]/,'setTimeout/setInterval with a string']];
t('the scan reads the app (and skips only vendor/)',()=>{if(files.length<80)throw new Error('only '+files.length+' files')});
t('no code is built from a string anywhere in the app',()=>{
  const hits=[];
  for(const f of files){const src=strip(fs.readFileSync(f,'utf8')).split('\n');
    src.forEach((l,i)=>BAD.forEach(([re,what])=>{if(re.test(l))hits.push(path.relative(PUB,f)+':'+(i+1)+' '+what)}))}
  if(hits.length)throw new Error(hits.join('; '));
});
t('the scan catches what it is for',()=>{
  const probe=["new Function('v',fn)(v)","x=eval(s)","(0,eval)(js)","window.eval(s)","setTimeout('go()',10)"];
  probe.forEach(p=>{if(!BAD.some(([re])=>re.test(p)))throw new Error('missed: '+p)});
  if(BAD.some(([re])=>re.test('const r=retrieval(s); obj.eval2(x)')))throw new Error('a false hit');
});
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
