/* What a person reads when an AI ceiling was reached (data/ai-limit.js).

   Ivan's rule (7 Dec): where a limit does trigger, a human sentence and WHEN
   it can be tried again. The Worker sends {limit, retry:ms} (aiRoom); the
   phone turns it into "try again in 5 minutes / at 14:30 / tomorrow at 09:10".
   Every expected sentence below is written out by hand from the strings and
   the Ukrainian plural rule (1 хвилину, 2–4 хвилини, 5–20 хвилин, 21 хвилину). */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
function boot(lang){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,isFinite,RegExp,Intl,
    navigator:{languages:[lang==='en'?'en-US':'uk-UA']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=['core/lang.js','data/strings/ai.js','data/ai-limit.js'].map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  vm.runInContext(src+';globalThis.__a={aiLimitText,aiLimitWhen};',ctx);
  return ctx.__a;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const uk=boot('uk'), en=boot('en');
const MIN=60000;
/* 10:00 local on a fixed day, so "later today" and "tomorrow" are known. */
const NOON=new Date(2026,11,7,10,0,0).getTime();

t('the month: used up, or too little left for this, and the day it renews',()=>{
  const NY=new Date(2027,0,1,0,0,0).getTime()-NOON;                       /* 7 Dec 10:00 -> 1 January */
  is(en.aiLimitText({limit:'month',left:0,retry:NY},NOON),'You’ve used this month’s AI. It renews on 1 January. Everything else works without it.');
  is(uk.aiLimitText({limit:'month',left:0,retry:NY},NOON),'AI на цей місяць використано. Оновиться 1 січня. Усе інше працює й без нього.');
  is(en.aiLimitText({limit:'month',left:7,retry:NY},NOON),'7% of this month’s AI is left, and this needs more. It renews on 1 January. Everything else works without it.');
  is(uk.aiLimitText({limit:'month',left:7,retry:NY},NOON),'Цього місяця лишилося 7% AI, а тут потрібно більше. Оновиться 1 січня. Усе інше працює й без нього.');
  /* the evening before: a time, not a date */
  const eve=new Date(2026,11,31,22,0,0).getTime();
  is(en.aiLimitText({limit:'month',left:0,retry:3*60*MIN},eve),'You’ve used this month’s AI. It renews tomorrow at 01:00. Everything else works without it.');
});
t('within the hour: "in N minutes", with the Ukrainian plural',()=>{
  is(uk.aiLimitText({limit:'burst',retry:1*MIN},NOON),'Забагато запитів до AI поспіль. Спробуй через 1 хвилину.');
  is(uk.aiLimitText({limit:'burst',retry:3*MIN},NOON),'Забагато запитів до AI поспіль. Спробуй через 3 хвилини.');
  is(uk.aiLimitText({limit:'burst',retry:5*MIN},NOON),'Забагато запитів до AI поспіль. Спробуй через 5 хвилин.');
  is(uk.aiLimitText({limit:'burst',retry:21*MIN},NOON),'Забагато запитів до AI поспіль. Спробуй через 21 хвилину.');
  is(en.aiLimitText({limit:'burst',retry:1*MIN},NOON),'Too many AI requests in a row. Try again in 1 minute.');
  is(en.aiLimitText({limit:'burst',retry:45*MIN},NOON),'Too many AI requests in a row. Try again in 45 minutes.');
});
t('a part of a minute is a whole one, and never "in 0 minutes"',()=>{
  is(uk.aiLimitWhen(61*1000,NOON),'через 2 хвилини');
  is(uk.aiLimitWhen(0,NOON),'через 1 хвилину');
  is(uk.aiLimitWhen(undefined,NOON),'через 1 хвилину');
});
t('later today: the clock time; past midnight: tomorrow',()=>{
  /* 10:00 + 4 h 30 min = 14:30 the same day; + 23 h 10 min = 09:10 tomorrow */
  is(uk.aiLimitText({limit:'strong',retry:(4*60+30)*MIN},NOON),'Детальні аналізи на сьогодні використано. Знову можна о 14:30.');
  is(uk.aiLimitText({limit:'strong',retry:(23*60+10)*MIN},NOON),'Детальні аналізи на сьогодні використано. Знову можна завтра о 09:10.');
  is(en.aiLimitText({limit:'strong',retry:(4*60+30)*MIN},NOON),'Today’s detailed analyses are used up. More at 14:30.');
});
t('each ceiling has its own sentence; an unknown one reads as a burst',()=>{
  is(uk.aiLimitText({limit:'breaker',retry:60*MIN},NOON),'AI зараз на паузі — решта працює за правилами. Знову о 11:00.');
  is(en.aiLimitText({limit:'share',retry:2*MIN},NOON),'Far more AI use today than anyone makes by hand. Try again in 2 minutes.');
  is(en.aiLimitText({limit:'userDay',retry:2*MIN},NOON),'Too many AI requests in a row. Try again in 2 minutes.');
  is(en.aiLimitText(null,NOON),'Too many AI requests in a row. Try again in 1 minute.');
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
