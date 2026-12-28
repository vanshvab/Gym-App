/* OVERHUMAN — a supplement of the ready list, set by the person as they take it.

   Ivan, 28 Dec 2026: «грами, міліграми, ложки, неважливо, яке в них мірило, повинно бути прописано там, і людина повинна
   кастомізувати це максимально під себе»; «воно має не відрізнятися від того, що є зараз». Expected, by hand:
     - every field is kept as typed, survives a reload, a backup file and the merge of two devices;
     - what was entered before that day (a dose as text, an hour, days, a reminder, ticks) reads the same after it;
     - 2,5 · 1/2 · ½ · 1½ are amounts; a spoon is never turned into milligrams; 2000 IU of vitamin D is 50 µg (÷ 40);
     - "Set it back" returns the list's values and keeps the note.
     node test/supp-ready.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const DT=fs.readFileSync(path.join(__dirname,'domain.test.js'),'utf8');
const FILES=[...new Set(eval(DT.slice(DT.indexOf('const FILES=')+12,DT.indexOf('];',DT.indexOf('const FILES='))+1))
  .concat(['domain/age-policy.js','data/strings/supp.js','domain/nutrients.js','domain/supplements.js','domain/supp-safety.js','data/sync.js']))];
function boot(lang,state,born){
  const mem={};
  const ctx={console,Math,JSON,Object,Array,String,Number,Date,Intl,navigator:{languages:['en-US']},document:{addEventListener(){}},addEventListener(){},setTimeout:()=>0,clearTimeout(){},CL:()=>({}),
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  ctx.window=ctx;vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async )?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.ageNow=()=>'+(born||30)+';globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  try{ctx.__api.normalizeFood()}catch(e){}
  const A=ctx.__api;A.ST.settings.lang=lang||'en';if(state)A.ST.supps=JSON.parse(JSON.stringify(state));
  return A;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const FULL={name:'Now Magnesium',amount:2,unit:'caps',times:['21:45','08:30'],amts:[null,{amount:0.5,unit:'own',uo:'cup'}],days:'wd',wd:['1','3','5'],food:'with',note:'after breakfast'};
const read=(A,id)=>{const x=A.suppEntryOf(id);return[A.suppName(id),A.suppDoseText(id),A.suppAmtText(A.suppAmt(id,1)),x.times,x.days,x.wd,x.food,x.note]};

/* The state as the app of 27 Dec wrote it. */
const OLD={stack:[{id:'creatine',dose:'5 г',time:'08:15',days:'all',auto:true},{id:'magnesium',dose:'2 капсули Now',time:'21:10',days:'train',auto:false},
  {id:'ashwagandha',dose:'300–600 мг',time:'22:00',days:'all',auto:true},{id:'c1',time:'09:00',days:'all',auto:false}],
  custom:[{id:'c1',custom:true,n:'My zinc',amount:15,unit:'mg',form:'tablet',sched:{kind:'daily'},at:5}],
  log:{'2026-12-26':{creatine:true,magnesium:false},'2026-12-27':{creatine:true,c1:true}},remind:true,rem:{}};
t('entered before: names, doses, hours, days, ticks and reminders read as they did, and reading writes nothing',()=>{
  const A=boot('uk',OLD);
  is(OLD.stack.map(x=>A.suppDoseText(x.id)),['5 г','2 капсули Now','300–600 мг','15 мг']);
  is(OLD.stack.map(x=>A.suppSlots(A.suppEntryOf(x.id))),[['08:15'],['21:10'],['22:00'],['09:00']]);
  is(OLD.stack.map(x=>A.suppName(x.id)),['Креатин','Магній (гліцинат)','Ашваганда','My zinc']);
  is([A.suppTaken('creatine','2026-12-26'),A.suppTaken('magnesium','2026-12-26'),A.suppTaken('c1','2026-12-27'),A.suppTaken('c1','2026-12-26')||null],[true,false,true,null]);
  is(['creatine','ashwagandha','c1'].map(i=>A.suppRem(i).on),[true,true,true]);
  const s=A.suppSchedule();ok(['creatine','ashwagandha','c1'].every(i=>s.some(x=>x.id===i)));
  is(JSON.parse(JSON.stringify(A.ST.supps)),OLD);
});
t('entered before, then only the note is added: the typed dose, the hour and the days stay',()=>{
  const A=boot('uk',OLD);
  is(A.suppReadySave('magnesium',{name:'',amount:null,unit:'mg',times:['21:10'],days:'train',food:'',note:'x'}),true);
  const x=A.suppEntryOf('magnesium');is([A.suppDoseText('magnesium'),x.time,x.days,x.auto,x.note],['2 капсули Now','21:10','train',false,'x']);
  is(A.ST.supps.log,OLD.log);
});
t('a second time added after today\'s tick: the first dose stays ticked, the second is asked for',()=>{
  const A=boot('en');A.suppAdd('creatine');A.suppMark('creatine',null,true);
  A.suppReadySave('creatine',{amount:5,unit:'g',times:['08:00','20:00'],days:'all'});
  const d=A.today();is(A.suppSchedule().filter(x=>x.date===d).map(x=>[x.time,x.taken]),[['08:00',true],['20:00',false]]);
  A.suppMark('creatine',null,true);is(A.suppSchedule().filter(x=>x.date===d).map(x=>x.taken),[true,true]);
});
t('every field of a ready one is the person\'s; an hour of its own amount keeps it when the hours are put in order',()=>{
  const A=boot('en');A.suppAdd('magnesium');is(A.suppReadySave('magnesium',FULL),true);
  const x=A.suppEntryOf('magnesium');
  is(x.times,['08:30','21:45']);is([x.days,x.wd,x.food,x.note],['wd',[1,3,5],'with','after breakfast']);
  is([A.suppName('magnesium'),A.suppAmtText(A.suppAmt('magnesium',0)),A.suppAmtText(A.suppAmt('magnesium',1))],['Now Magnesium','0.5 × cup','2 capsules']);
  /* Mon 28 Dec 2026 … Sun 3 Jan 2027 */
  is([28,29,30,31].map(n=>A.suppDue(x,'2026-12-'+n)).concat(['01','02','03'].map(n=>A.suppDue(x,'2027-01-'+n))),[true,false,true,false,true,false,false]);
});
t('kept through a backup file and through the merge, whichever device answered later',()=>{
  const A=boot('en');A.suppAdd('magnesium');A.suppReadySave('magnesium',FULL);const was=read(A,'magnesium');
  const B=boot('en',A.ST.supps);is(read(B,'magnesium'),was);
  const c=()=>JSON.parse(JSON.stringify(A.ST)), a=c(), b=c();
  a.supps.stack=[{id:'magnesium',dose:'',amount:null,time:'22:00',days:'all',auto:true}];
  const T=Date.now();a.stamps=Object.assign({},a.stamps,{'supps.stack':T-9000});b.stamps=Object.assign({},b.stamps,{'supps.stack':T-1000});
  [A.syncJoin(a,b),A.syncJoin(b,a)].forEach(m=>is(read(boot('en',m.supps),'magnesium'),was));
});
t('"Set it back": the values of the list, the note kept',()=>{
  const A=boot('en');A.suppAdd('magnesium');is(A.suppChanged('magnesium'),false);A.suppReadySave('magnesium',FULL);is(A.suppChanged('magnesium'),true);
  A.suppReadyReset('magnesium');const x=A.suppEntryOf('magnesium');
  is([A.suppChanged('magnesium'),A.suppDoseText('magnesium'),x.days,x.times,x.time===A.suppIdeal('magnesium'),x.note],[false,'200–250 mg','all',[x.time],true,'after breakfast']);
});
t('a dose typed as text before is read as a figure only when it is one figure and a unit',()=>{
  const A=boot('uk');
  is(['5 г','200 mg','2000 МО','2,5 мл','50 мкг','3 µg'].map(x=>{const a=A.suppAmtRead(x);return[a.amount,a.unit]}),[[5,'g'],[200,'mg'],[2000,'iu'],[2.5,'ml'],[50,'mcg'],[3,'mcg']]);
  is(['200–250 мг','2 капсули','1 tsp','мг',''].map(A.suppAmtRead),[null,null,null,null,null]);
});
t('amounts as people type them; what is not an amount is refused, an empty one is not an error',()=>{
  const A=boot('en');
  is(['2','2.5','2,5','1/2','½','1½','1 000','0,25',''].map(A.suppNum),[2,2.5,2.5,.5,.5,1.5,1000,.25,null]);
  ok(['abc','1/0','2-3','--'].every(x=>Number.isNaN(A.suppNum(x))));
  const base={times:['09:00'],days:'all'}, e=o=>A.suppReadyError(Object.assign({},base,o));
  is([e({amount:null}),e({amount:0,unit:'mg'}),e({amount:-1,unit:'mg'}),e({amount:NaN,unit:'mg'}),e({amount:1,unit:'pinch'}),e({amount:1,unit:'own',uo:' '}),e({amount:1,unit:'own',uo:'pinch'}),e({times:[]}),e({days:'wd',wd:[]})],
    ['','amount','amount','amount','amount','uo','','times','days']);
});
t('the words of each unit at 1, 2, 5, 21 and a half',()=>{
  const U=boot('uk'),E=boot('en'),w=(A,u)=>[1,2,5,21,.5].map(n=>A.suppUnitText(n,u));
  is(w(U,'caps'),['1 капсула','2 капсули','5 капсул','21 капсула','0,5 капсули']);
  is(w(U,'tsp'),['1 чайна ложка','2 чайні ложки','5 чайних ложок','21 чайна ложка','0,5 чайної ложки']);
  is(w(U,'tbsp'),['1 столова ложка','2 столові ложки','5 столових ложок','21 столова ложка','0,5 столової ложки']);
  is(w(U,'sachet'),['1 пакетик','2 пакетики','5 пакетиків','21 пакетик','0,5 пакетика']);
  is(w(E,'tabs'),['1 tablet','2 tablets','5 tablets','21 tablets','0.5 tablets']);
  is([U.suppUnitText(3,'own','щіпка'),E.suppUnitText(3,'own','pinch')],['3 × щіпка','3 × pinch'],'a word of their own is never declined');
});
t('a limit is compared only where the unit allows it',()=>{
  const A=boot('en'), set=(id,amount,unit,times)=>{A.suppAdd(id);A.suppReadySave(id,{amount,unit,times:times||['09:00'],days:'all'});return A.suppOver(id)};
  is(set('magnesium',250,'mg'),null);is(set('magnesium',251,'mg'),{v:251,max:250,unit:'mg'});is(set('magnesium',0.3,'g'),{v:300,max:250,unit:'mg'});
  is(set('magnesium',150,'mg',['09:00','21:00']),{v:300,max:250,unit:'mg'},'two hours add up');
  is([set('magnesium',9,'caps'),set('magnesium',9,'tbsp')],[null,null],'capsules and spoons are not guessed');
  is(set('vitd',3200,'iu'),null);is(set('vitd',3240,'iu'),{v:81,max:80,unit:'mcg'});
});
t('no advice: nothing is written on an entry just added, and its hour follows the day until one is chosen',()=>{
  const A=boot('en');A.suppAdd('creatine');const x=A.suppEntryOf('creatine');is([x.dose,x.amount,x.auto],['',null,true]);
  A.suppReadySave('creatine',{amount:null,times:[A.suppIdeal('creatine')],days:'all'});is(A.suppEntryOf('creatine').auto,true);
  A.suppReadySave('creatine',{amount:null,times:['13:13'],days:'all'});is(A.suppEntryOf('creatine').auto,false);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
