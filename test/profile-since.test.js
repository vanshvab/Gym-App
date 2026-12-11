/* OVERHUMAN — the profile line "Member since …" is one keyed sentence
   QA 10 Dec, no. 2: the English profile read "of 14 November 2026" because the
   line was the word "з" glued to a date, and "з" translates to "of".
   The line is now one key, profile.since, with the date as a placeholder, the
   date written by fmtDate in the interface language.

   Expected texts are written by hand: English "Member since 14 November 2026"
   (day month year, as en-GB writes it), Ukrainian "З нами з 14 листопада 2026"
   (genitive month, the trailing "р." that Intl adds is dropped by the screen).

     node test/profile-since.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const PUB=path.join(__dirname,'..','public'),ROOT=path.join(PUB,'js');
let pass=0,fail=0;
function test(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+':\n  '+e.message);fail++}}
function is(a,b,m){if(a!==b)throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const html=fs.readFileSync(path.join(PUB,'index.html'),'utf8');
function boot(lang){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,RegExp,Intl,isNaN,isFinite,Error,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const files=fs.readdirSync(path.join(ROOT,'data','strings')).filter(f=>f.endsWith('.js'));
  const order=files.sort((a,b)=>html.indexOf('js/data/strings/'+a)-html.indexOf('js/data/strings/'+b));
  const src=['core/dates.js','core/store.js','core/drafts.js','core/lang.js'].concat(order.map(f=>'data/strings/'+f))
    .map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  vm.runInContext(src+';ST.settings.lang='+JSON.stringify(lang)+';globalThis.A={t,fmtDate};',ctx);
  return ctx.A;
}
const D={day:'numeric',month:'long',year:'numeric'};
const line=A=>A.t('profile.since',{date:A.fmtDate('2026-11-14',D).replace(/\s*р\.$/,'')});

test('English: "Member since 14 November 2026", never "of …"',()=>is(line(boot('en')),'Member since 14 November 2026'));
test('Ukrainian: "З нами з 14 листопада 2026"',()=>is(line(boot('uk')),'З нами з 14 листопада 2026'));
test('the screen builds the line from the key, not from the word "з" and a date',()=>{
  const s=fs.readFileSync(path.join(ROOT,'ui','screen-profile.js'),'utf8');
  if(!/t\('profile\.since'/.test(s))throw new Error("screen-profile.js does not use t('profile.since')");
  if(/esc\(tr\('з'\)\)\s*\+\s*' '\s*\+\s*new Date/.test(s))throw new Error('the glued "з" + date is back');
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
