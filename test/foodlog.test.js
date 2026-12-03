/* OVERHUMAN — the food log by hour, and the words the dictionary must not touch

   WHAT THIS CHECKS
     - an entry carries the clock it was logged at, and an entry given an
       explicit time keeps that one;
     - the day splits into hours, entries inside an hour come out in order,
       and the ones with no time at all are handed back separately rather
       than being guessed into an hour or dropped — every entry imported from
       another app, and everything logged before entries had a clock, is one
       of those;
     - text the person typed survives the English build. The dictionary is
       applied by one regex over the whole rendered page, so a product called
       "Вівсянка з молоком" used to come out as "Вівсянка of молоком"; usr()
       fences it off.

   WHAT IT CANNOT CATCH: whether every place that prints the person's own
   words actually calls usr(). That is a sweep, not an assertion — the food
   names are done, the rest is in BACKLOG.
*/
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','public','js');
const rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}
  catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function eq(a,b,m){if(a!==b)throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function ok(c,m){if(!c)throw new Error(m||'expected true')}

/* ---------- the log ---------- */
const ST={food:{log:[],recent:[],custom:[],days:{},goals:{kcal:0,p:0,c:0,f:0}}};
const food=new Function('ST','today','uid','clamp','save',
  'return (function(){'+rd('domain/food.js')+
  ';return{addFood:addFood,hourFood:hourFood,sumFood:sumFood,dayTotals:dayTotals,minsNow:minsNow}})()')
  (ST,()=>'2026-12-03',(function(){let n=0;return function(){return'id'+(++n)}})(),
   (v,a,b)=>Math.max(a,Math.min(b,v)),()=>{});

const PER={kcal:100,p:10,c:10,f:2};
t('an entry logged without a time takes the clock off the wall',function(){
  food.addFood({date:'2026-12-03',name:'a',g:100,per:PER});
  const e=ST.food.log[0];
  eq(typeof e.t,'number','no time on the entry');
  ok(e.t>=0&&e.t<=1439,'time out of the day: '+e.t);
  ok(Math.abs(e.t-food.minsNow())<=1,'not the time it was logged at');
});
t('an explicit time is the one kept',function(){
  food.addFood({date:'2026-12-03',t:8*60+10,name:'b',g:100,per:PER});
  eq(ST.food.log[1].t,490);
});
t('a time outside the day is brought back into it',function(){
  food.addFood({date:'2026-12-03',t:5000,name:'c',g:100,per:PER});
  eq(ST.food.log[2].t,1439);
});
t('the day splits into hours, in order inside each',function(){
  ST.food.log=[
    {id:'1',date:'2026-12-03',t:13*60+30,name:'late lunch',g:100,per:PER},
    {id:'2',date:'2026-12-03',t:13*60+5, name:'early lunch',g:100,per:PER},
    {id:'3',date:'2026-12-03',t:8*60,    name:'breakfast',g:100,per:PER}
  ];
  const f=food.hourFood('2026-12-03');
  eq(Object.keys(f.by).sort().join(),'13,8');
  eq(f.by[13].map(x=>x.name).join('|'),'early lunch|late lunch','not sorted inside the hour');
  eq(f.none.length,0);
});
t('an entry with no clock is handed back, not guessed at and not dropped',function(){
  ST.food.log=[
    {id:'1',date:'2026-12-03',name:'imported',g:100,per:PER},          /* no t at all */
    {id:'2',date:'2026-12-03',t:null,name:'also imported',g:100,per:PER},
    {id:'3',date:'2026-12-03',t:9*60,name:'logged here',g:100,per:PER}
  ];
  const f=food.hourFood('2026-12-03');
  eq(f.none.length,2,'the undated entries went somewhere else');
  eq(Object.keys(f.by).join(),'9');
  /* and they still count towards the day */
  eq(food.dayTotals('2026-12-03').kcal,300,'an entry with no clock fell out of the totals');
});
t('a list of entries adds up',function(){
  eq(food.sumFood([{g:200,per:PER},{g:50,per:PER}]).kcal,250);
  eq(food.sumFood([]).kcal,0);
  eq(food.sumFood(null).kcal,0);
});

/* ---------- the words the dictionary must not touch ---------- */
/* i18n.js folds the exercise-name table into the dictionary at load; the
   table itself is not what is under test here, so it comes in empty. */
const ST2={settings:{lang:'en'}};
/* i18n.js folds several tables from other files into the dictionary as it
   loads — exercise names, the length words, and more of them over time. None
   of that is what is under test here, so it runs in a context that answers
   any name it has never heard of with an empty object, and the file loads
   whole without this test having to be told about each new table. */
const vm=require('vm');
const boot=function(lang){
  const real={ST:ST2,esc:function(s){return String(s)},LANGUAGE:function(){return lang},
    Object:Object,Array:Array,String:String,Math:Math,JSON:JSON,RegExp:RegExp,console:console,Date:Date,Intl:Intl};
  const ctx=new Proxy(real,{
    has:function(){return true},
    /* An empty array answers both shapes the file uses on a table it folds
       in: Object.keys(x) and x.forEach. */
    get:function(t,k){ if(k in t)return t[k]; return [] }
  });
  return vm.runInNewContext(rd('data/i18n.js')+';({tr:tr,usr:usr,DICT:DICT})',
    vm.createContext(ctx));
};
const i18n=boot('en');

t('the dictionary still translates the interface',function(){
  const k=Object.keys(i18n.DICT).find(x=>x==='Щоденник');
  ok(k,'the diary heading is not in the dictionary');
  eq(i18n.tr('Щоденник'),'Diary');
});
t("a product the person named keeps its name in English",function(){
  const out=i18n.tr('<span>'+i18n.usr('Вівсянка з молоком')+'</span>');
  eq(out,'<span>Вівсянка з молоком</span>');
});
t('the interface around a product name is still translated',function(){
  const out=i18n.tr('<b>Щоденник</b> '+i18n.usr('Вівсянка з молоком')+' <b>Щоденник</b>');
  eq(out,'<b>Diary</b> Вівсянка з молоком <b>Diary</b>');
});
t('the fences never reach the page, in either language',function(){
  const s='<span>'+i18n.usr('Курка з рисом')+'</span>';
  ok(i18n.tr(s).indexOf('\u0001')<0&&i18n.tr(s).indexOf('\u0002')<0,'a fence was printed in English');
  ST2.settings.lang='uk';
  const uk=boot('uk');
  eq(uk.tr('<span>'+uk.usr('Курка з рисом')+'</span>'),'<span>Курка з рисом</span>');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
