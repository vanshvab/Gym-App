/* OVERHUMAN — a tap that opened «That screen could not be drawn» (28 Dec 2026)

   On Body composition the pill «Photos 18 Nov → 22 Dec» was written go('bfai'); the screen is bfAi. Every name a tap
   opens is read here off the code — go('x'), splGo('x'), navEntry('x'), a stack entry {screen:'x'} — and must be one
   viewFor() (app.js) answers to, with a view some file defines.
     node test/route-names.test.js                                                                                   */
const fs=require('fs'),path=require('path');
const JS=path.join(__dirname,'..','public','js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m)}

const files=[];
(function walk(d){for(const f of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,f.name);
  if(f.isDirectory()){if(f.name!=='vendor')walk(p)}else if(/\.js$/.test(f.name))files.push([path.relative(JS,p),fs.readFileSync(p,'utf8')])}})(JS);
const app=files.find(f=>f[0]==='app.js')[1];
const from=app.indexOf('function viewFor('), router=app.slice(from,app.indexOf('\n}',from));
const KNOWN=new Set([...router.matchAll(/cur\.screen===?'(\w+)'/g)].map(m=>m[1]));

/* Two files hold a small go() of their own inside one function, with words that are no screens. A word is let through
   only in its file, and only while that own go() is there. */
const OWN={'ui/screen-train.js':['one','both'],'ui/screen-cal.js':['now','pick','edit']};
/* The names a text opens. A quote may be escaped (\') where the call is written inside a string. */
const opens=src=>[...src.matchAll(/(?<![\w.$])(?:go|splGo|navEntry)\(\s*\\?['"](\w+)\\?['"]/g),...src.matchAll(/\bscreen:\s*\\?['"](\w+)\\?['"]\s*[,}]/g)].map(m=>m[1]);
const bad=(name,src)=>opens(src).filter(x=>!KNOWN.has(x)&&!((OWN[name]||[]).includes(x)&&/const go=\w+=>/.test(src)));

t('the reader sees the calls it is about: every way a route is written, and a wrong one is caught',()=>{
  ok(KNOWN.size>150&&KNOWN.has('bfAi')&&!KNOWN.has('bfai'),'ASSUMPTION BROKEN: viewFor() read as '+KNOWN.size+' screens');
  const all=files.reduce((n,f)=>n+opens(f[1]).length,0);ok(all>300,'ASSUMPTION BROKEN: only '+all+' calls read');
  for(const s of ["go('bfai')","onclick=\"go(\\'bfai\\')\"","go(\"bfai\",{a:1})","splGo('bfai','run')","NAV=[{screen:'bfai',params:{}}]"])ok(bad('x.js',s).join()==='bfai','not caught: '+s);
});
t('every screen a tap opens is one the app has',()=>{
  const l=[];files.forEach(([n,s])=>bad(n,s).forEach(x=>l.push(n+": '"+x+"'")));
  ok(!l.length,'nothing answers to '+l.join(', '));
});
t('every view the router calls is defined',()=>{
  const all=files.map(f=>f[1]).join('\n'), miss=[...new Set([...router.matchAll(/return (\w+)\(/g)].map(m=>m[1]))]
    .filter(f=>!new RegExp('(function |const |let )'+f+'\\b').test(all));
  ok(!miss.length,'no such function: '+miss.join(', '));
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
