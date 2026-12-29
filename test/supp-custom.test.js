/* OVERHUMAN — "Your own" supplements and medicines: the schedule, the dose, the
   stock, the injection site.

   What Ivan saw (7 Dec): he added "Reta, 2 mg, 09:00" — taken in fact 2 mg
   ONCE A WEEK — and the app could only say "every day" or "on training days",
   with the dose as free text. People add things like this; the form must hold
   what they actually do. Expected values are worked out by hand below.

   Start date for every schedule here: Monday 2026-12-07.
     every 7 days       → due 07.12, 14.12, 21.12; not 08.12 or 13.12
     every Monday       → due 14.12 (Mon); not 15.12 (Tue)
     cycle 2 on / 1 off → days 0–13 due (07.12–20.12), 14–20 off (21.12–27.12),
                          21–34 due again (28.12 …)
     as needed          → never due, never reminded; a dose can still be logged
     twice a day 08:00 + 20:00 → two slots; the day counts as taken after two ticks
   Stock, in the dose's own unit:
     10 mg left, 2 mg once a week → 2/7 mg a day → 10 / (2/7) = 35 days
     20 capsules, 1 capsule twice a day → 2 a day → 10 days
     each tick takes one dose off, an untick puts it back
   Injection site rotation: the next site after "abdomen left" is "abdomen right". */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/lang.js','core/private.js','data/strings/supp.js','domain/supplements.js','domain/supp-safety.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['uk-UA']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const S='2026-12-07';

t('a weekly medicine is due every 7 days from its start, nowhere between',function(){
  const A=boot(), d=A.suppSaveCustom({n:'Reta',amount:2,unit:'mg',form:'injection',sched:{kind:'every',every:7,start:S},times:['09:00']});
  ok(d&&d.id,'saved');
  is(['2026-12-07','2026-12-08','2026-12-13','2026-12-14','2026-12-21'].map(x=>A.suppDueOn(d.id,x)),[true,false,false,true,true]);
  is(A.suppDoseText(d.id),'2 мг');
});
t('weekdays: every Monday',function(){
  const A=boot(), d=A.suppSaveCustom({n:'X',amount:1,unit:'caps',sched:{kind:'weekdays',days:[1],start:S},times:['08:00']});
  is([A.suppDueOn(d.id,'2026-12-14'),A.suppDueOn(d.id,'2026-12-15')],[true,false]);
});
t('a cycle of 2 weeks on, 1 week off',function(){
  const A=boot(), d=A.suppSaveCustom({n:'C',amount:5,unit:'g',sched:{kind:'cycle',on:2,off:1,start:S},times:['08:00']});
  is(['2026-12-07','2026-12-20','2026-12-21','2026-12-27','2026-12-28'].map(x=>A.suppDueOn(d.id,x)),[true,true,false,false,true]);
});
t('nothing is due before the start date',function(){
  const A=boot(), d=A.suppSaveCustom({n:'L',amount:1,unit:'mg',sched:{kind:'daily',start:'2026-12-10'},times:['08:00']});
  is([A.suppDueOn(d.id,'2026-12-09'),A.suppDueOn(d.id,'2026-12-10')],[false,true]);
});
t('as needed: never due and never in the reminders, but a dose can be logged',function(){
  const A=boot(), d=A.suppSaveCustom({n:'P',amount:400,unit:'mg',sched:{kind:'prn'},times:[]});
  ok(!A.suppDueOn(d.id,A.today()),'due');
  ok(!A.suppSchedule().some(x=>x.id===d.id),'in reminders');
  A.suppMark(d.id,A.today(),true);is(A.suppDoneCount(d.id,A.today()),1);
});
t('twice a day: two reminder slots, the day is taken after two ticks, each slot knows its own state',function(){
  const A=boot(), d=A.suppSaveCustom({n:'Om',amount:1,unit:'caps',sched:{kind:'daily',start:A.today()},times:['20:00','08:00','08:00']});
  const today=A.today(), slots=A.suppSchedule().filter(x=>x.id===d.id&&x.date===today);
  is(slots.map(x=>x.time),['08:00','20:00'],'sorted, no duplicate');
  A.suppMark(d.id,today,true);
  is(A.suppSchedule().filter(x=>x.id===d.id&&x.date===today).map(x=>x.taken),[true,false]);
  ok(A.suppTaken(d.id,today)!==true,'one of two is not the day');
  A.suppMark(d.id,today,true);ok(A.suppTaken(d.id,today)===true,'two of two');
  A.suppMark(d.id,today,false);is(A.suppDoneCount(d.id,today),1,'untick takes one back');
});
t('stock in the dose unit: 10 mg left, 2 mg weekly = 35 days; 20 caps twice a day = 10 days',function(){
  const A=boot();
  const a=A.suppSaveCustom({n:'R',amount:2,unit:'mg',sched:{kind:'every',every:7,start:S},times:['09:00'],stock:{left:10}});
  is(A.suppStock(a.id).days,35);
  const b=A.suppSaveCustom({n:'O',amount:1,unit:'caps',sched:{kind:'daily',start:S},times:['08:00','20:00'],stock:{left:20}});
  is(A.suppStock(b.id).days,10);
});
t('a tick takes a dose off the stock and an untick puts it back',function(){
  const A=boot(), d=A.suppSaveCustom({n:'R',amount:2,unit:'mg',sched:{kind:'daily',start:A.today()},times:['09:00'],stock:{left:10}});
  A.suppMark(d.id,A.today(),true);is(A.suppStock(d.id).left,8);
  A.suppMark(d.id,A.today(),false);is(A.suppStock(d.id).left,10);
});
t('as needed with stock: the amount left, no days estimate',function(){
  const A=boot(), d=A.suppSaveCustom({n:'P',amount:1,unit:'tabs',sched:{kind:'prn'},times:[],stock:{left:12}});
  is(A.suppStock(d.id),{left:12,days:null,low:false});
});
t('the stock runs low at 7 days or fewer',function(){
  const A=boot(), d=A.suppSaveCustom({n:'O',amount:1,unit:'caps',sched:{kind:'daily',start:S},times:['08:00'],stock:{left:7}});
  is(A.suppStock(d.id).low,true);
  const e=A.suppSaveCustom({n:'Q',amount:1,unit:'caps',sched:{kind:'daily',start:S},times:['08:00'],stock:{left:8}});
  is(A.suppStock(e.id).low,false);
});
t('injection site rotation: each tick moves to the next site, an untick goes back',function(){
  const A=boot(), d=A.suppSaveCustom({n:'R',amount:2,unit:'mg',form:'injection',rotate:true,sched:{kind:'daily',start:A.today()},times:['09:00']});
  is(A.suppNextSite(d.id),'abdL');
  A.suppMark(d.id,A.today(),true);is(A.suppNextSite(d.id),'abdR');
  A.suppMark(d.id,A.today(),false);is(A.suppNextSite(d.id),'abdL');
  const e=A.suppSaveCustom({n:'K',amount:1,unit:'caps',form:'capsule',rotate:true,sched:{kind:'daily',start:S},times:['09:00']});
  is(A.suppNextSite(e.id),null,'only injections rotate');
});
t('a change is a decision stamped with when it was made, and editing keeps the id and the ticks',function(){
  const A=boot(), d=A.suppSaveCustom({n:'R',amount:2,unit:'mg',sched:{kind:'daily',start:A.today()},times:['09:00']});
  ok(d.at>0,'stamped');
  A.suppMark(d.id,A.today(),true);
  const at=d.at, e=A.suppSaveCustom({n:'R',amount:2.5,unit:'mg',sched:{kind:'daily',start:A.today()},times:['10:00'],note:'з їжею'},d.id);
  is(e.id,d.id);ok(e.at>=at,'restamped');is(A.suppDoseText(d.id),'2,5 мг');is(e.note,'з їжею');
  is(A.suppDoneCount(d.id,A.today()),1,'the tick survives the edit');
  is(A.suppMine().find(x=>x.id===d.id).times,['10:00']);
});
t('bad input is refused, not stored: no name, a zero or negative dose, an unknown unit, every 0 days, no weekday',function(){
  const A=boot(), base={n:'R',amount:2,unit:'mg',sched:{kind:'daily',start:S},times:['09:00']};
  is(A.suppSaveCustom(Object.assign({},base,{n:'  '})),null);
  is(A.suppSaveCustom(Object.assign({},base,{amount:0})),null);
  is(A.suppSaveCustom(Object.assign({},base,{amount:-1})),null);
  is(A.suppSaveCustom(Object.assign({},base,{unit:'kg'})),null);
  is(A.suppSaveCustom(Object.assign({},base,{sched:{kind:'every',every:0,start:S}})),null);
  is(A.suppSaveCustom(Object.assign({},base,{sched:{kind:'weekdays',days:[],start:S}})),null);
  is(A.suppSaveCustom(Object.assign({},base,{times:['25:00']})),null);
  is(A.suppCustom().length,0);
});
t('the dose may be left empty (for "from my doctor", filled in later), the rest still saves',function(){
  const A=boot(), d=A.suppSaveCustom({n:'R',amount:null,unit:'mg',sched:{kind:'daily',start:S},times:['09:00']});
  ok(d,'saved');is(A.suppDoseText(d.id),'');
});
t('removing it leaves a tombstone, so another device cannot bring it back',function(){
  const A=boot(), d=A.suppSaveCustom({n:'R',amount:2,unit:'mg',sched:{kind:'daily',start:S},times:['09:00']});
  A.suppDropCustom(d.id);
  ok(!A.suppCustom().some(x=>x.id===d.id)&&!A.suppMine().some(x=>x.id===d.id),'still there');
  ok(JSON.stringify(A.ST.gone||{}).indexOf(d.id)>=0,'no tombstone');
});
t('an old record (dose as text, days all/train) still reads and is still due',function(){
  const A=boot();
  A.ST.supps={stack:[{id:'c_old',dose:'2 mg',time:'09:00',days:'all',auto:false}],log:{},custom:[{id:'c_old',n:'Reta',dose:'2 mg',at:'own',days:'all',effect:'chronic',on:'energy',custom:true,g:'own',why:'',tip:''}]};
  ok(A.suppDueOn('c_old',A.today()),'due');is(A.suppDoseText('c_old'),'2 mg');
  is(A.suppSchedule().filter(x=>x.id==='c_old'&&x.date===A.today()).map(x=>x.time),['09:00']);
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
