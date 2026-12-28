/* OVERHUMAN — your own supplement: what one serving holds, read from its label

   Ivan, 20 Dec: «якщо людина додає свій кастомний якийсь supplement, повинна бути
   кнопочка, з камерою відсканувати, і AI потім все розставить … щоб відповідно все
   правильно рахувалося». The read is checked on the phone (suppLabelRead), the
   serving is what the dose counts in (suppServings), caffeine goes to the caffeine
   card, energy and macros to the day — only on a day with food logged, never twice.

   The label is the Supplement Facts panel photographed for the pictures
   (scratchpad supp-custom/raw/label.jpg): Serving Size 1 Scoop (12 g), 30 servings;
   Calories 5, Total Carbohydrate 1 g, Beta-Alanine 3.2 g, L-Citrulline 6 g,
   Creatine Monohydrate 1.5 g (under glare), Caffeine Anhydrous 200 mg, L-Theanine 100 mg.
   No recorded Claude reply exists for this new route yet (no key in the sandbox):
   the reply below is written to the shape the prompt asks for, with the printed
   figures, and the model's doubt on the glared row. Expected values are the
   printed figures and arithmetic done by hand in each test.

     node test/supp-label.test.js                                              */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js',
  'domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/exercise-videos.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js',
  'domain/food.js','data/foods.js','domain/food-label.js','domain/food-base.js','domain/nutrients.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js',
  'domain/energy.js','domain/endur-stats.js','domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js',
  'domain/session-time.js','domain/coach.js','domain/swap.js','domain/weekly.js','domain/compare.js','domain/stats.js','domain/draft.js','domain/day.js',
  'domain/supplements.js','domain/supp-safety.js','domain/recovery.js',
  'data/strings/coach.js','data/strings/cmp.js','data/strings/mus.js','data/strings/food.js','data/strings/supp.js',
  /* the card and its sheet, drawn as strings (no DOM: kit.js guards its listeners) */
  'ui/icons.js','ui/kit.js','ui/screen-supps.js'];
const GARMIN=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','garmin-ivan-anon.json'),'utf8'));

function boot(nowIso){
  const NOW=new Date(nowIso).getTime();
  class FDate extends Date{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return NOW}}
  const mem={};
  const ctx={console,Math,Date:FDate,JSON,Object,Array,String,Number,Intl,RegExp,isFinite,isNaN,parseFloat,parseInt,
    navigator:{languages:['en-US']},
    sheet(h){ctx.__sheet=h},tr:s=>s,uiFormDef(){},document:{addEventListener(){},querySelector(){return null}},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v},__sheetOf(){return globalThis.__sheet}};',ctx);
  try{ctx.__api.normalizeFood()}catch(e){}
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const DAY='2026-12-15';
const REPLY=JSON.stringify({name:'Pre-workout Fruit Punch',form:'powder',serving:{amount:1,unit:'scoop',grams:12},servings:30,
  items:[{name:'Calories',amount:5,unit:'kcal',conf:0.95},{name:'Total Carbohydrate',amount:1,unit:'g',conf:0.9},{name:'Beta-Alanine',amount:3.2,unit:'g',conf:0.95},
   {name:'L-Citrulline',amount:6,unit:'g',conf:0.85},{name:'Creatine Monohydrate',amount:1.5,unit:'g',conf:0.4},{name:'Caffeine Anhydrous',amount:200,unit:'mg',conf:0.97},
   {name:'L-Theanine',amount:100,unit:'mg',conf:0.93}],conf:{name:0.9,serving:0.95}});
const own=(A,o)=>A.suppSaveCustom(Object.assign({n:'Pre-workout Fruit Punch',amount:1,unit:'scoops',form:'powder',sched:{kind:'daily',start:DAY},times:['17:00']},o||{}));

t('the label is read into its figures: each ingredient in its own unit, the serving, the pack, the form',()=>{
  const A=boot(DAY+'T12:00:00Z'), r=A.suppLabelRead('Here it is:\n```json\n'+REPLY+'\n```');
  ok(r,'read');
  is(r.name,'Pre-workout Fruit Punch');is(r.form,'powder');is(r.serving,{amount:1,unit:'scoops',g:12});is(r.servings,30);
  is(r.items.map(x=>[x.k,x.amt,x.unit]),[['kcal',5,'kcal'],['carbs',1,'g'],['betaAlanine',3.2,'g'],['citrulline',6,'g'],['creatine',1.5,'g'],['caffeine',200,'mg'],['theanine',100,'mg']]);
});
t('the figure the model was unsure of (glare on the creatine row, 0.4) is marked to check; the clear ones are not',()=>{
  const A=boot(DAY+'T12:00:00Z'), r=A.suppLabelRead(REPLY);
  is(r.items.filter(x=>x.low).map(x=>x.k),['creatine']);
});
t('a known ingredient is said in its own unit: 0.2 g caffeine is 200 mg, 3200 mg beta-alanine is 3.2 g',()=>{
  const A=boot(DAY+'T12:00:00Z');
  const r=A.suppLabelRead(JSON.stringify({items:[{name:'Caffeine',amount:0.2,unit:'g',conf:1},{name:'Beta Alanine',amount:3200,unit:'mg',conf:1}]}));
  is(r.items.map(x=>[x.k,x.amt,x.unit]),[['caffeine',200,'mg'],['betaAlanine',3.2,'g']]);
});
t('a misread is marked, never trimmed: caffeine 1500 mg a serving is over the 1200 mg bound (S119)',()=>{
  const A=boot(DAY+'T12:00:00Z'), r=A.suppLabelRead(JSON.stringify({items:[{name:'Caffeine',amount:1500,unit:'mg',conf:0.99}]}));
  is([r.items[0].amt,r.items[0].low],[1500,true]);
});
t('a blend in mg is not energy: "Energy Blend 300 mg" stays an ingredient of its own',()=>{
  const A=boot(DAY+'T12:00:00Z'), r=A.suppLabelRead(JSON.stringify({items:[{name:'Energy Blend',amount:300,unit:'mg',conf:0.9}]}));
  is(r.items[0].k,null);is(r.items[0].amt,300);
});
t('not a reading: prose, no panel, a figure that is not a number',()=>{
  const A=boot(DAY+'T12:00:00Z');
  ok(A.suppLabelRead('I cannot see a label.')===null,'prose');
  ok(A.suppLabelRead('{"items":[]}')===null,'no panel');
  is(A.suppLabelRead(JSON.stringify({name:'X',items:[{name:'Caffeine',amount:'lots',unit:'mg'}]})).items,[]);
});
t('saved: the caffeine row is the record\'s caf, the rows keep their units, the label\'s serving is kept',()=>{
  const A=boot(DAY+'T12:00:00Z');
  const d=own(A,{ing:[{k:'caffeine',n:'Caffeine',amt:200,unit:'mg'},{n:'Beta-Alanine',amt:'3,2',unit:'g'}],srv:{amount:1,unit:'scoops',g:12}});
  ok(d,'saved');is(d.caf,200);is(d.ing.map(x=>[x.k,x.amt]),[['caffeine',200],['betaAlanine',3.2]]);is(d.srv,{amount:1,unit:'scoops',g:12});
});
t('refused, not mended: a row with no amount, caffeine over the bound',()=>{
  const A=boot(DAY+'T12:00:00Z');
  is(A.suppCustomError({n:'X',sched:{kind:'prn'},ing:[{n:'Beta-Alanine',amt:'',unit:'g'}]}),'ing');
  is(A.suppCustomError({n:'X',sched:{kind:'prn'},ing:[{k:'caffeine',n:'Caffeine',amt:1500,unit:'mg'}]}),'caf');
});
t('two scoops of a one-scoop serving are two servings: 2 × 200 mg = 400 mg on the caffeine card',()=>{
  const A=boot(DAY+'T12:00:00Z');
  const d=own(A,{amount:2,ing:[{k:'caffeine',n:'Caffeine',amt:200,unit:'mg'}],srv:{amount:1,unit:'scoops',g:12}});
  A.suppMark(d.id,DAY,true);
  is(A.caffeineDay(DAY).mg,400);
});
t('without the label\'s serving the dose is one serving: 2 capsules of a typed 200 mg stay 200 mg',()=>{
  const A=boot(DAY+'T12:00:00Z');
  const d=own(A,{amount:2,unit:'caps',form:'capsule',ing:[{k:'caffeine',n:'Caffeine',amt:200,unit:'mg'}]});
  A.suppMark(d.id,DAY,true);
  is(A.caffeineDay(DAY).mg,200);
});
t('a caffeine row counts on the caffeine card whatever the product is called ("C4" has no caffeine in its name)',()=>{
  const A=boot(DAY+'T12:00:00Z');
  const d=own(A,{n:'C4',ing:[{k:'caffeine',n:'Caffeine',amt:150,unit:'mg'}]});
  A.suppMark(d.id,DAY,true);
  is(A.caffeineDay(DAY).mg,150);
});
/* A protein powder: one scoop = 120 kcal, 24 g protein, 3 g carbs, 1.5 g fat (typed). Lunch: 100 g of a food at
   200 kcal, 10 g protein, 20 g carbs, 5 g fat per 100 g. By hand: 200 + 120 = 320 kcal, 10 + 24 = 34 g protein,
   20 + 3 = 23 g carbs, 5 + 1.5 = 6.5 → 7 g fat (sumFood rounds each total). */
const whey=A=>own(A,{n:'Whey Gold',amount:1,ing:[{k:'kcal',n:'Calories',amt:120,unit:'kcal'},{k:'protein',n:'Protein',amt:24,unit:'g'},
  {k:'carbs',n:'Carbohydrate',amt:3,unit:'g'},{k:'fat',n:'Fat',amt:1.5,unit:'g'}],srv:{amount:1,unit:'scoops',g:30}});
t('a protein powder ticked as taken adds its energy and macros to the day\'s totals',()=>{
  const A=boot(DAY+'T12:00:00Z');
  A.addFood({date:DAY,t:720,name:'Lunch',g:100,per:{kcal:200,p:10,c:20,f:5}});
  const d=whey(A);
  is(A.dayTotals(DAY),{kcal:200,p:10,c:20,f:5},'not taken yet');
  A.suppMark(d.id,DAY,true);
  is(A.dayTotals(DAY),{kcal:320,p:34,c:23,f:7});
});
t('a day with no food logged stays a day with nothing logged: the powder alone does not make it a low-intake day',()=>{
  const A=boot(DAY+'T12:00:00Z'), d=whey(A);
  A.suppMark(d.id,DAY,true);
  is(A.dayTotals(DAY),{kcal:0,p:0,c:0,f:0});
});
t('counted once: the same product also logged as food is not added again',()=>{
  const A=boot(DAY+'T12:00:00Z');
  A.addFood({date:DAY,t:720,name:'Whey Gold',g:30,per:{kcal:400,p:80,c:10,f:5}});
  const d=whey(A);A.suppMark(d.id,DAY,true);
  is(A.dayTotals(DAY),{kcal:120,p:24,c:3,f:2});
});
t('rule E, combined data: coffee from food and the pre-workout from Supplements make one caffeine figure, and the state travels as JSON',()=>{
  const A=boot(DAY+'T12:00:00Z');
  const base=A.FOOD_BASE.find(x=>x.base==='coffee');
  A.addFood({date:DAY,t:8*60,name:base.name,g:237,per:base.per});
  const d=own(A,{ing:[{k:'caffeine',n:'Caffeine',amt:200,unit:'mg'}],srv:{amount:1,unit:'scoops',g:12}});
  A.suppMark(d.id,DAY,true);
  const coffee=A.caffeineDay(DAY).items.filter(x=>x.src!=='supp').reduce((a,x)=>a+x.mg,0);
  is(A.caffeineDay(DAY).mg,coffee+200);
  const back=JSON.parse(JSON.stringify(A.ST.supps.custom));
  is(back[0].ing,d.ing);is(back[0].srv,d.srv);
});
t('a photo of a medicine: nothing is read from it, whatever else the answer holds (Ivan, 24 Dec)',()=>{
  const A=boot(DAY+'T12:00:00Z');
  is(A.suppLabelRead('{"medicine":true,"name":"X","form":"tablet","serving":{"amount":1,"unit":"tablet"},"items":[{"k":"zinc","n":"Zinc","amt":10,"unit":"mg","sure":0.9}]}'),{medicine:true,items:[]});
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
