/* The first thing you eat today.

   Two things are worth guarding here, and they pull against each other.

   The app must speak when the day starts on a sweet or an energy drink,
   because that is the day it was asked to catch. And it must stay silent
   everywhere else — on fruit, on nuts, on oil in a pan, on a sweet after
   breakfast — because a warning that fires on an apple is a warning that
   gets ignored within a week, and then the one that mattered is ignored
   too. The table below is mostly the silent cases for that reason.

   Every figure is per 100 g from real foods: USDA for the generics, label
   values for the branded ones. */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','public','js','domain','food-junk.js'),'utf8');
const A=new Function('return (function(){'+src+';return{junkKind,junkFirst,junkFirstTip}})()')();

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const kind=(name,g,kcal,p,c,f)=>A.junkKind({kcal:kcal,p:p,c:c,f:f},g,name);

/* name, grams, kcal, p, c, f, what it should be called.
   The portions are the ones a person actually logs: one bar, one can, a
   handful, a tablespoon. */
const FOODS=[
  /* ---- must be caught: this is the day he described ---- */
  ['Snickers',50,491,7.5,60,24,'dense'],
  ['Haribo',40,343,6.9,77,0.5,'dense'],
  ['Молочний шоколад',30,535,7.6,59,30,'dense'],
  ['Чипси',50,536,6.6,53,34,'dense'],
  ['Печиво',50,474,5.7,64,22,'dense'],
  ['Мед',60,304,0.3,82,0,'dense'],
  ['Red Bull',500,45,0,11,0,'liquid'],
  ['Red Bull',250,45,0,11,0,'liquid'],
  ['Coca-Cola',330,42,0,10.6,0,'liquid'],
  ['Сік апельсиновий',500,46,0.7,10.4,0.2,'liquid'],

  /* ---- must stay silent: real food, or too little to matter ---- */
  ['Яблуко',182,52,0.3,13.8,0.2,''],
  ['Банан',150,89,1.1,22.8,0.3,''],
  ['Кавун',500,30,0.6,7.6,0.2,''],
  ['Сік апельсиновий',250,46,0.7,10.4,0.2,''],
  ['Овсянка',80,389,16.9,66.3,6.9,''],
  ['Мигдаль',28,579,21.2,21.6,49.9,''],
  ['Арахісова паста',32,588,25.1,20,50,''],
  ['Олія оливкова',13.5,884,0,0,100,''],
  ['Масло вершкове',5,717,0.9,0.1,81.1,''],
  ['Молоко',500,61,3.2,4.8,3.3,''],
  ['Курка',150,165,31,0,3.6,''],
  ['Сир',200,98,13,3.4,4.3,''],
  ['Рис варений',200,130,2.7,28,0.3,''],
  ['Хліб',60,265,9,49,3.2,''],
  ['Кава чорна',237,1,0.1,0,0,''],
  ['Цукор',8,387,0,100,0,''],
  ['Мед',21,304,0.3,82,0,''],
  /* A croissant is 406 kcal with 8 g of protein and 46 g of carbs: under
     every threshold by a little, and genuinely between bread and cake. It
     stays silent on purpose. An app that keeps quiet in the grey zone is
     believed when it finally speaks. */
  ['Круасан',60,406,8.2,45.8,21,''],
];
FOODS.forEach(function(r){
  t((r[6]||'nothing said about')+' — '+r[0]+' '+r[1]+' г',function(){
    is(kind(r[0],r[1],r[2],r[3],r[4],r[5]),r[6]);
  });
});

/* Cooking fat is the other near miss. Butter on bread and oil in a pan are
   energy-dense and hold no protein at all, and they are not breakfast —
   they are what breakfast is cooked in. Sugar gets no such allowance: 40 g
   of sweets is already the thing this file exists for. */
t('butter and oil in cooking amounts say nothing',function(){
  is(kind('Масло вершкове',20,717,0.9,0.1,81.1),'','20 g on bread');
  is(kind('Олія оливкова',27,884,0,0,100),'','two tablespoons in a pan');
});

/* Dried fruit is 75–79 g of sugar in 100 g and only 282–299 kcal, which
   slips under the sweet threshold. It must not then be called a drink
   instead: raisins are food, badly chosen for breakfast perhaps, but the
   app has nothing true to say about them and says nothing. */
t('a dry food is never called a drink',function(){
  is(kind('Родзинки',100,299,3.1,79,0.5),'');
  is(kind('Фініки',100,282,2.5,75,0.4),'');
});

/* A protein shake is sugar-sweet and energy-dense and must never be caught:
   the protein answers before anything else is looked at. This is also what
   makes the one name-based rule safe — a shake never reaches it. */
t('a whey shake is not junk however it is named',function(){
  is(kind('Protein cola shake',300,45,8,6,1),'');
  is(kind('Whey isolate',30,373,80,8,3),'');
});

/* The name may only ever ADD a case. A sweet called a health food still
   meets the thresholds; a drink called nothing in particular needs the
   full 45 g of sugar before anybody says a word. */
t('a lying name does not save a dense sweet',function(){
  is(kind('Fitness Protein Bio Bar',50,480,6,62,22),'dense');
});
t('an unnamed drink is judged by its sugar alone',function(){
  is(kind('Напій',250,45,0,11,0),'','a 27 g glass with no telling name');
  is(kind('Напій',500,45,0,11,0),'liquid','54 g of sugar needs no name');
});

/* The gate. */
t('nothing is said when the day already has food in it',function(){
  const o={name:'Snickers',g:50,per:{kcal:491,p:7.5,c:60,f:24}};
  ok(A.junkFirst(o,{before:0,protein:180,meals:4}),'the empty day must warn');
  is(A.junkFirst(o,{before:1,protein:180,meals:4}),null,'a sweet after breakfast is his own business');
});
t('nothing is said about real food on an empty day',function(){
  is(A.junkFirst({name:'Овсянка',g:80,per:{kcal:389,p:16.9,c:66.3,f:6.9}},{before:0}),null);
});
t('a broken entry says nothing rather than throwing',function(){
  is(A.junkFirst(null,{before:0}),null);
  is(A.junkFirst({name:'x',g:0,per:{kcal:500,p:0,c:90,f:0}},{before:0}),null);
  is(kind('x',100,0,0,0,0),'');
});

/* What it actually says. The rules the wording has to keep: plain words, the
   real consequence, the number he is short of — and no moralising, because
   he logged the food honestly and the app's job is to be worth reading. */
t('the message carries the calories and the protein he owes',function(){
  const r=A.junkFirst({name:'Snickers',g:50,per:{kcal:491,p:7.5,c:60,f:24}},
    {before:0,protein:180,meals:4});
  is(r.k,'warn');
  ok(/245|246/.test(r.d),'the portion\'s calories are missing: '+r.d);
  ok(/45 г білка/.test(r.d),'the protein a real meal owes is missing: '+r.d);
});
t('the message works when no goals are set yet',function(){
  const r=A.junkFirst({name:'Red Bull',g:500,per:{kcal:45,p:0,c:11,f:0}},{before:0});
  ok(r&&r.d.length>40,'still has to say something useful');
  ok(!/NaN|undefined|null/.test(r.d),'a missing goal leaked into the text: '+r.d);
  ok(!/0 г білка/.test(r.d),'an unset goal must not be printed as zero: '+r.d);
});
t('the drink and the sweet are not told the same thing',function(){
  const a=A.junkFirstTip({kind:'liquid',kcal:200}), b=A.junkFirstTip({kind:'dense',kcal:200});
  ok(a.t!==b.t&&a.d!==b.d,'one message for both would fit neither');
});
t('it tells him what to do, not that he is bad',function(){
  ['liquid','dense'].forEach(function(k){
    const d=A.junkFirstTip({kind:k,kcal:300,protein:180,meals:4}).d;
    ok(/[Пп]оїж|поїсти/.test(d),'the instruction he asked for is missing: '+d);
    ok(!/шкідлив|отрут|не можна|соромно|жир(?!н)/i.test(d),'moralising crept in: '+d);
  });
});
/* No surname, no year, no "synthesis" — the same rule the meal advice is
   held to, for the same reason. */
t('no citations in words meant for a person',function(){
  const all=[A.junkFirstTip({kind:'liquid',kcal:200,protein:180,meals:4}),
    A.junkFirstTip({kind:'dense',kcal:200,protein:180,meals:4})].map(function(x){return x.t+' '+x.d}).join(' ');
  ok(!/[A-Z][a-z]+,? 20[0-9][0-9]/.test(all),'a surname and a year are in advice meant for a person');
  ok(!/синтез|інсулінов|гліколіт/i.test(all),'a textbook word is in advice meant for a person');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
