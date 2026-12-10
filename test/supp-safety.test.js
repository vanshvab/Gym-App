/* OVERHUMAN — what is known about a substance of one's own, and what to watch.

   Ivan, 7 Dec: "if people do it, let them do it right, so they do not harm
   themselves." Harm reduction inside a line that does not move: no dose, no
   step-up schedule, no "how often to inject" for a prescription medicine, a
   peptide or an unapproved compound — the person enters the doctor's; the app
   reminds and records. Expected values below come from the labels and by hand:
     - "Reta" / "ретатрутид" → GLP-1 class, investigational (not approved by
       the FDA, checked 7 Dec 2026), usually an injection; grey market applies
     - "Ozempic" → GLP-1, prescription; "vitamin K2" is not in the list
     - a GLP-1 medicine beside insulin → the hypoglycaemia note (both labels)
     - two GLP-1 medicines → the duplicate note
     - with the stack check switched off (counsel, L1) → no stack notes
     - a ticked red flag is reported; taking the tick off travels (false, not
       a missing key)
     - losing weight fast on a GLP-1 medicine: the owner's real weigh-ins
       (test/fixtures/real/hevy-bodyweight-anon.json) give −1.6357 % a week,
       worked out by hand in test/weight-pace.test.js; that is past 1 % →
       the protein note, rounded to 1.64. Without a GLP-1 medicine → silent.
     - nothing in the class table can hold a dose: its fields are red,
       contra, common, muscle, grey, src and nothing else. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
/* the domain the way the app loads it: the list from test/domain.test.js */
const DT=fs.readFileSync(path.join(__dirname,'domain.test.js'),'utf8');
const FILES=eval(DT.slice(DT.indexOf('const FILES=')+12,DT.indexOf('];',DT.indexOf('const FILES='))+1))
  .concat(['data/strings/supp.js','domain/supplements.js','domain/supp-safety.js']);
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['uk-UA']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  try{ctx.__api.normalizeFood()}catch(e){}
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const add=(A,n,info,o)=>A.suppSaveCustom(Object.assign({n,amount:null,unit:'mg',form:'injection',sched:{kind:'every',every:7,start:A.today()},times:['09:00'],info},o||{}));

t('known names: Reta and ретатрутид are an investigational GLP-1 injection, Ozempic a prescription one, vitamin K2 is not listed',function(){
  const A=boot();
  is(A.suppKnown('Reta'),{key:'reta',cls:'glp1',status:'investigational',form:'injection'});
  is(A.suppKnown('ретатрутид').status,'investigational');
  is(A.suppKnown(' Ozempic ').status,'rx');
  is(A.suppKnown('Rybelsus').form,'tablet');
  is(A.suppKnown('vitamin K2'),null);
});
t('grey market: anything investigational or not approved',function(){
  const A=boot();
  ok(A.suppGrey({cls:'glp1',status:'investigational'}));ok(A.suppGrey({cls:'peptide',status:'unapproved'}));
  ok(!A.suppGrey({cls:'glp1',status:'rx'}));ok(!A.suppGrey({cls:'vitamin',status:'supplement'}));
});
t('a supplement may be prefilled (form, daily); a prescription or unapproved one may not',function(){
  const A=boot();
  ok(A.suppPrefillOk('supplement')&&A.suppPrefillOk('otc'));
  ok(!A.suppPrefillOk('rx')&&!A.suppPrefillOk('investigational')&&!A.suppPrefillOk('unapproved')&&!A.suppPrefillOk('unknown'));
});
t('GLP-1 beside insulin: the low blood sugar note, naming both',function(){
  const A=boot(); add(A,'Reta',{cls:'glp1',status:'investigational'}); add(A,'Lantus',{cls:'insulin',status:'rx'});
  const n=A.suppStackNotes(); is(n.map(x=>x.k),['hypoMix']); is(n[0].names.sort(),['Lantus','Reta']);
});
t('two GLP-1 medicines: the duplicate note',function(){
  const A=boot(); add(A,'Reta',{cls:'glp1',status:'investigational'}); add(A,'Ozempic',{cls:'glp1',status:'rx'});
  is(A.suppStackNotes().map(x=>x.k),['dupGlp1']);
});
t('one GLP-1 medicine alone: no stack note',function(){
  const A=boot(); add(A,'Reta',{cls:'glp1',status:'investigational'}); is(A.suppStackNotes(),[]);
});
t('the stack check is one switch (counsel, L1): off means no stack notes',function(){
  const src=fs.readFileSync(path.join(ROOT,'domain/supp-safety.js'),'utf8').replace('const SUPP_SAFETY_STACK=true;','const SUPP_SAFETY_STACK=false;');
  ok(/const SUPP_SAFETY_STACK=false;/.test(src),'the switch is where the docs say');
  const A=boot(); A.ST; // boot a copy with the switch off
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['uk-UA']},localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
  vm.createContext(ctx);
  vm.runInContext(['core/dates.js','core/store.js','core/lang.js','core/private.js','data/strings/supp.js','domain/supplements.js'].map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+'\n;'+src+
    ";suppSaveCustom({n:'R',amount:null,unit:'mg',form:'injection',sched:{kind:'daily',start:today()},times:['09:00'],info:{cls:'glp1',status:'rx'}});"+
    "suppSaveCustom({n:'L',amount:null,unit:'mg',form:'injection',sched:{kind:'daily',start:today()},times:['09:00'],info:{cls:'insulin',status:'rx'}});globalThis.N=suppStackNotes().length",ctx);
  is(ctx.N,0);
});
t('the side-effect diary: a red flag ticked is reported, and untick is kept as false',function(){
  const A=boot(), d=add(A,'Reta',{cls:'glp1',status:'investigational'});
  A.suppFxSet(d.id,A.today(),'abdpain',true); A.suppFxSet(d.id,A.today(),'nausea',true);
  is(A.suppFxRed(d.id,A.today()),['abdpain'],'nausea is common, not red');
  A.suppFxSet(d.id,A.today(),'abdpain',false);
  is(A.suppFxRed(d.id,A.today()),[]); is(A.ST.supps.fx[A.today()][d.id].abdpain,false);
});
t('losing 1.64 % a week on a GLP-1 medicine (real weigh-ins) brings the protein note; without one it is silent',function(){
  const FIX=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-bodyweight-anon.json'),'utf8'));
  const A=boot(); A.ST.profile.bw=[]; FIX.weighins.forEach(w=>A.addBW(w.kg,A.addDays(A.today(),-w.daysAgo)));
  is(A.suppFastLoss(),null,'no GLP-1 medicine yet');
  add(A,'Reta',{cls:'glp1',status:'investigational'});
  const f=A.suppFastLoss(); ok(f,'no note'); is(Math.round(f.pct*100)/100,1.64);
});
t('nothing in the class table can hold a dose',function(){
  const A=boot(), allowed=['red','contra','common','muscle','grey','src'];
  Object.keys(A.SUPP_CLASSES).forEach(k=>Object.keys(A.SUPP_CLASSES[k]).forEach(f=>ok(allowed.includes(f),k+'.'+f)));
  const src=fs.readFileSync(path.join(ROOT,'domain/supp-safety.js'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
  ok(!/\bdose\b|\bmg\b|titrat/i.test(src),'a dose word in the safety code');
});
t('every source is a page of a named authority',function(){
  const A=boot(); const s=A.suppSources('Reta',{cls:'glp1',status:'investigational'});
  is(s.map(x=>x.k),['lillyReta','drugsReta','dailymed','trials']);
  ok(s.every(x=>/^https:\/\/(dailymed\.nlm\.nih\.gov|clinicaltrials\.gov|www\.fda\.gov|lilly\.com|www\.drugs\.com)\//.test(x.u)),'host');
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
