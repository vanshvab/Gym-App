/* OVERHUMAN — "Days with food logged: 0 of the last 14" while today has 702 kcal.

   QA report 10 Dec (№3): Food → Analytics → Expenditure said 0 of 14 next to
   "Food log 1/7". Not a misread: the measurement takes finished days only —
   a breakfast averaged in as a whole day pulls intake down until dinner
   (measureNeeds). But the sentence did not say so, and read as a bug.
   Now it says the 14 are finished days and, when today already has food,
   that today counts from tomorrow. Expected words are the keys' own text;
   702 = 300 g × 234 kcal/100 g (by hand). */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const DT=fs.readFileSync(path.join(__dirname,'domain.test.js'),'utf8');
const FILES=eval(DT.slice(DT.indexOf('const FILES=')+12,DT.indexOf('];',DT.indexOf('const FILES='))+1));
function boot(lang){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:[lang]},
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
const W={'uk-UA':{days:'Днів із записаною їжею: 0 із 14 останніх завершених',today:'Сьогодні (702 ккал) ще не враховано'},
         'en-US':{days:'Days with food logged: 0 of the last 14 finished days',today:'Today (702 kcal so far) is not counted yet'}};
Object.keys(W).forEach(function(lang){
  const A=boot(lang);
  A.ST.food.log=[];A.addFood({name:'Вівсянка',g:300,per:{kcal:234,p:8,c:40,f:5}});
  const n=A.measureNeeds(14), txt=A.measureNeedsText(n).join(' ');
  t(lang+': today has 702 kcal and is not one of the 14: the sentence says the 14 are finished days',function(){
    ok(n.food===0,'precondition: no finished day with food, got '+n.food);
    ok(txt.indexOf(W[lang].days)>=0,txt);
  });
  t(lang+': …and that today counts from tomorrow',function(){ok(txt.indexOf(W[lang].today)>=0,txt)});
  A.ST.food.log=[];
  t(lang+': nothing logged today: no line about today',function(){
    const s=A.measureNeedsText().join(' ');ok(s.indexOf(W[lang].today.slice(0,8))<0,s);
  });
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
