/* OVERHUMAN — numbers are written the language's way, never with toFixed()
   What the audit found (V1, V2): Ukrainian screens with "84,4 кг" in one place
   and "84.4" in the next, "2.1 год" beside "2,1", and "-1.2%" with a hyphen
   where a real minus belongs. The cause was toFixed() and bare numbers glued
   into text: toFixed() knows one decimal mark and no minus sign.

   The rule: text a person reads gets its numbers from fmtNum / fmtFix /
   fmtSigned (core/lang.js, Intl in the interface language). toFixed() is for
   markup — coordinates, widths, opacity — and for rounding a number that stays
   a number.

   This file holds two checks that do not need a browser:
     1. the formatters themselves, against hand-written expectations;
     2. the source: a toFixed() on a line that also carries a Ukrainian
        literal, or inside esc()/tr()/t(), is a number being written as text.
   test/ui-uk.test.js and test/ui-en.test.js check what actually reaches the
   screen: no decimal point in Ukrainian, no hyphen standing for a minus.

     node test/numbers.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');

let pass=0,fail=0;
function test(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+':\n  '+e.message);fail++}}
function is(a,b,m){if(a!==b)throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

function boot(lang){
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,RegExp,Intl,isNaN,isFinite,Error,
    localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
  vm.createContext(ctx);
  vm.runInContext(['core/dates.js','core/store.js','core/drafts.js','core/lang.js'].map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+
    ';ST.settings.lang='+JSON.stringify(lang)+';globalThis.A={fmtNum,fmtFix,fmtSigned};',ctx);
  return ctx.A;
}
const uk=boot('uk'), en=boot('en');

test('fmtFix keeps the decimals asked for, with the language\'s mark',()=>{
  is(uk.fmtFix(2.5,1),'2,5'); is(en.fmtFix(2.5,1),'2.5');
  is(uk.fmtFix(84,1),'84,0','a fixed count of decimals, like toFixed'); is(en.fmtFix(0.125,2),'0.13');
  is(uk.fmtFix(1234.5,0),'1\u00a0235','rounded, and grouped with a no-break space');
});
test('fmtSigned: a plus, a real minus (U+2212), and no sign on a zero',()=>{
  is(uk.fmtSigned(1.2,1),'+1,2'); is(uk.fmtSigned(-0.3,1),'−0,3'); is(en.fmtSigned(-0.3,1),'−0.3');
  is(en.fmtSigned(0,1),'0.0'); is(en.fmtSigned(-0.04,1),'0.0','what rounds to zero is not "−0.0"');
  is(en.fmtSigned(-12),'−12'); is(en.fmtSigned(2.25),'+2.25','up to two decimals when none are asked for');
  if(/-/.test(uk.fmtSigned(-5,0)))throw new Error('a hyphen-minus came out');
});

/* fmtNum keeps one formatter per language and pattern (perf-budget, 20 Dec: a new Intl.NumberFormat per
   number was a sixth of the old-design Progress draw). A kept formatter must never answer for another
   language or another pattern: the language switched in the same page, the decimals asked differently. */
test('a kept number formatter answers only for its own language and pattern',()=>{
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,RegExp,Intl,isNaN,isFinite,Error,
    localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
  vm.createContext(ctx);
  vm.runInContext(['core/dates.js','core/store.js','core/drafts.js','core/lang.js'].map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+
    ';globalThis.A={fmtNum,fmtFix,set:l=>{ST.settings.lang=l}};',ctx);
  const A=ctx.A;
  A.set('en'); is(A.fmtNum(1234.5),'1,234.5'); is(A.fmtFix(2.5,1),'2.5'); is(A.fmtNum(1.23456),'1.23','two decimals at most');
  A.set('uk'); is(A.fmtNum(1234.5),'1\u00a0234,5','the language switched: the English formatter is not reused');
  is(A.fmtFix(2.5,1),'2,5'); is(A.fmtFix(2.5,0),'3','another pattern, another formatter'); is(A.fmtNum(1.23456),'1,23');
  A.set('en'); is(A.fmtNum(1234.5),'1,234.5','and back');
});

test('no toFixed() writes a number into text',()=>{
  const bad=[];
  (function walk(d){fs.readdirSync(d).forEach(f=>{const p=path.join(d,f);
    if(fs.statSync(p).isDirectory()){if(f!=='vendor')walk(p);return}
    if(!f.endsWith('.js'))return;
    const rel=path.relative(ROOT,p);
    const src=fs.readFileSync(p,'utf8').replace(/\/\*[\s\S]*?\*\//g,m=>m.replace(/[^\n]/g,' '));
    src.split('\n').forEach((line,i)=>{
      if(line.indexOf('toFixed(')<0)return;
      const code=line.replace(/(^|[^:'"\\])\/\/.*$/,'$1');
      /* A Ukrainian literal on the same line, or the number going through
         esc() / tr() / t() — both mean it is printed for a person. */
      const cyr=/(['"])(?:(?!\1).)*[\u0400-\u04FF](?:(?!\1).)*\1/.test(code);
      const printed=/\b(?:esc|tr|t)\([^()]*\.toFixed\(/.test(code);
      if(cyr||printed)bad.push(rel+':'+(i+1)+'  '+code.trim().slice(0,110));
    });
  })})(ROOT);
  if(bad.length)throw new Error(bad.length+' toFixed() in text — use fmtNum / fmtFix / fmtSigned:\n  '+bad.join('\n  '));
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
