/* OVERHUMAN — no ":has(…) *" in the stylesheet.

   Ivan, 15 Dec, on the logger's set pad: «клавіатура не буде лагати… треба,
   щоб воно працювало бездоганно». It lagged: each key took 200–390 ms on a
   slowed phone, because every value typed anywhere made Chrome recalculate
   the style of the whole page (1698 elements on the logger, 15–25 ms a key).
   The cause was one rule in index.html,
     :is(.lrow,…):has(> .iconbtn.del, …) *{touch-action:pan-y}
   A universal "*" after :has() means "everything inside an element that has
   X", and the browser cannot tell which of them a change touches, so it
   restyles them all. The same rule on the row alone costs nothing
   (test/logger-pad-speed.test.js measures the count in the browser).

   This reads the stylesheet and fails on a selector where :has(…) is followed
   by a combinator and "*". */
const fs=require('fs'),path=require('path');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}

const html=fs.readFileSync(path.join(__dirname,'..','public','index.html'),'utf8');
const css=(html.match(/<style[^>]*>[\s\S]*?<\/style>/g)||[]).join('\n').replace(/\/\*[\s\S]*?\*\//g,'');
/* Each selector list: the text before a "{" back to the previous "}" or "{" or ";". */
function selectors(src){
  const out=[];let depth=0,start=0;
  for(let i=0;i<src.length;i++){const c=src[i];
    if(c==='{'){const s=src.slice(start,i).trim();if(s&&!s.startsWith('@'))out.push(s);start=i+1;depth++}
    else if(c==='}'){start=i+1;depth--}
    else if(c===';')start=i+1;
  }
  return out;
}
/* Where each :has( closes, then what follows it. */
function hasThenStar(sel){
  let i=0;
  while((i=sel.indexOf(':has(',i))>=0){
    let d=0,j=i+4;
    for(;j<sel.length;j++){if(sel[j]==='(')d++;else if(sel[j]===')'){d--;if(!d)break}}
    const rest=sel.slice(j+1).split(',')[0];
    if(/(^|[\s>~+)])\s*\*/.test(rest))return true;
    i=j;
  }
  return false;
}

t('the checker finds the rule that made the pad lag, and lets the row alone pass',()=>{
  if(!hasThenStar(':is(.lrow,.foodrow):has(> .iconbtn.del, > * > .iconbtn.del) *'))throw new Error('missed the old rule');
  if(!hasThenStar('.a:has(.b) > *'))throw new Error('missed a child *');
  if(hasThenStar(':is(.lrow,.foodrow):has(> .iconbtn.del, > * > .iconbtn.del)'))throw new Error('flagged the row alone');
  if(hasThenStar('.island:has(.iact):not(:has(.itext b)) .ibody'))throw new Error('flagged a named descendant');
});
t('no selector in index.html restyles everything inside a :has() match',()=>{
  const bad=[];
  selectors(css).forEach(list=>{if(list.includes(':has(')&&hasThenStar(list))bad.push(list.replace(/\s+/g,' ').slice(0,160))});
  if(bad.length)throw new Error(bad.length+':\n    '+bad.join('\n    '));
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
