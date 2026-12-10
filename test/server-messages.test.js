/* OVERHUMAN — a message the server sends has its English
   The worker answers a bad request in Ukrainian ("Запит закороткий") and the
   app shows that text to the person, through tr(). With no line for it in the
   dictionary, someone using the app in English reads Ukrainian — or, worse,
   "Hevy now не відповідає". Step 4 of the language plan (error CODES, text on
   the client) belongs to the server chat; until it lands this holds the line.

   Every Cyrillic literal handed to bad()/json()/err…( ) in worker/*.js goes
   through the real tr() in English and must come out without Cyrillic.
   A message with a number glued in ("… до N зображень") is skipped here: it is
   a misuse of the API that no screen can send.

     node test/server-messages.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const mem={};
const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,Intl,
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
  navigator:{languages:['en']}};
vm.createContext(ctx);
const files=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js','domain/training.js','data/i18n.js'];
vm.runInContext(files.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n')+'\n;ST.settings.lang="en";globalThis.__tr=tr;',ctx);
const tr=ctx.__tr;

const CYR=/[Ѐ-ӿ]/;
const CALL=/\b(bad|json|err|error|fail)[A-Za-z]*\(\s*(?:[^'"`()]*?,\s*)?(['"`])((?:(?!\2).)*[Ѐ-ӿ](?:(?!\2).)*)\2/g;
let pass=0,fail=0;
const seen=[];
fs.readdirSync(path.join(ROOT,'worker')).filter(f=>f.endsWith('.js')).forEach(f=>{
  fs.readFileSync(path.join(ROOT,'worker',f),'utf8').split('\n').forEach((line,i)=>{
    if(/^\s*(\/\/|\*|\/\*)/.test(line))return;
    let m; CALL.lastIndex=0;
    while((m=CALL.exec(line))){
      if(/\$\{/.test(m[3])||/^\s*\+/.test(line.slice(m.index+m[0].length)))continue;   // a number glued in
      seen.push({where:'worker/'+f+':'+(i+1),s:m[3]});
    }
  });
});
const left=seen.filter(x=>CYR.test(tr(x.s)));
if(!seen.length){fail++;console.log('FAIL read no server messages at all - the pattern no longer matches the worker')}
else if(!left.length){pass++;console.log('PASS '+seen.length+' server messages all have English')}
else{fail++;console.log('FAIL '+left.length+' server messages reach English readers in Ukrainian:');
  left.slice(0,15).forEach(x=>console.log('     '+x.where+'  '+x.s.slice(0,70)+'  ->  '+tr(x.s).slice(0,70)))}
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
