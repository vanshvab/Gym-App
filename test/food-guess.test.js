/* OVERHUMAN — a dish or a product the food list does not have, worked out (public/js/domain/food-guess.js)

   Ivan, 30 Dec 2026: «коли я фоткаю якісь роли чи булочку чи biff wok та інше. Воно не знаходить нічого», «Людина може
   перерахувати частину чи всі інгредієнти і вони мають бути використатись і правильно розподілитись з реалістичним %»,
   «Можна уточнювати питаннями… Типу на олії, чи з цукром». Expected numbers are worked out by hand beside each check.
     node test/food-guess.test.js   */
const fs=require('fs'),path=require('path'),vm=require('vm');const ROOT=path.join(__dirname,'../public/js');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(x,m){if(!x)throw new Error(m||'not true')}
function is(a,b,m){a=JSON.stringify(a);b=JSON.stringify(b);if(a!==b)throw new Error((m||'')+' got '+a+' want '+b)}
const near=(a,b,d,m)=>ok(Math.abs(a-b)<=d,(m||'')+' got '+a+' want '+b);
const c={console};vm.createContext(c);
for(const f of ['core/dates.js','domain/nutrients.js','domain/food.js','data/foods.js','domain/food-base.js','domain/food-basic.js','data/food-say.js','domain/food-say.js','domain/food-guess.js','data/foods-more.js'])
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8').replace(/^(const|let) /gm,'var '),c);
c.clamp=(x,a,b)=>Math.min(b,Math.max(a,x));c.ST={food:{recent:[],fav:[],custom:[],log:[]},settings:{}};c.LANGUAGE=()=>'en';c.t=k=>k;c.foodMoreReady();
const per=(kcal,p,f,cc)=>({kcal,p,f,c:cc}), part=(name,en,g,x,own)=>({name,names:[en],g,own:own||0,per:x});
const ROLL={name:'Philadelphia',n:['Philadelphia roll'],g:240,per:per(180,8,7,21),parts:[part('rice','sushi rice, cooked',120,per(150,2.7,.3,33)),part('salmon','salmon, raw',60,per(200,20,13,0)),part('cheese','cream cheese',45,per(340,6,34,4)),part('cucumber','cucumber',15,per(15,.7,.1,3.6))]};
const WOK=()=>({name:'Beef wok',n:['beef stir-fry with noodles'],g:350,per:per(150,9,5,17),parts:[part('beef','beef sirloin, cooked',100,per(200,27,9,0),2),part('noodles','egg noodles, cooked',140,per(138,4.5,2,25),1),part('sauce','zzwoksauce',60,per(80,2,1,16))]});

t('a roll the list does not have is a dish of its ingredients, not "cabbage rolls"',()=>{
  const r=c.guessFood(ROLL);ok(r&&r.food,'nothing');is(r.parts.map(p=>[p.name,p.g]),[['rice',120],['salmon',60],['cheese',45],['cucumber',15]]);is(r.g,240);
  near(r.food.per.kcal*2.4,r.parts.reduce((a,p)=>a+p.kcal,0),2,'the dish is the sum of its parts');is(r.food.ai,1);
});
t('beef said to be 100 g stays 100 g; the others share the rest in their proportion',()=>{
  const r=c.guessFood(WOK());   // 250 g left for noodles 140 and sauce 60: x 1.25 = 175 and 75
  is(r.parts.map(p=>p.g),[100,175,75]);is(r.g,350);
});
t('grams said that leave no realistic room for the rest win over the total: 340 g of beef in a 350 g dish',()=>{
  const w=WOK();w.parts[0].g=340;const r=c.guessFood(w);is(r.parts.map(p=>p.g),[340,140,60]);is(r.g,540);
});
t('every ingredient the person named is in the dish, also one the list has never heard of: its own figures count',()=>{
  const w=WOK();w.parts[2].own=1;const r=c.guessFood(w);is(r.parts.map(p=>p.name),['beef','noodles','sauce']);near(r.parts[2].kcal,60,.1,'75 g at 80 kcal');
});
t('a plain food the list has is counted from the list; one it does not have, from the estimate',()=>{
  is(c.baseById(c.guessFood({name:'Banana',n:['banana'],g:118,per:per(89,1.1,.3,23)}).base).en.toLowerCase().includes('banana'),true);
  const b=c.guessFood({name:'Zzbun',n:['zzbun'],g:80,per:per(330,8,10,52)});is([b.food.per.kcal,b.g,b.parts],[330,80,[]]);
});
t('figures that contradict each other: 10 g protein, 20 g fat and 40 g carbs are 380 kcal, not 100; wine keeps its alcohol',()=>{
  is(c.guessPer(per(100,10,20,40)).kcal,380);is(c.guessPer(per(85,.1,0,2.6)).kcal,85);is(c.guessPer({kcal:100}),null);
});
t('figures read off the pack are taken as printed, though the list has a food of that name',()=>{
  const r=c.guessFood({name:'Brand banana drink',n:['banana'],g:330,per:per(61,.5,.4,14),label:true});ok(!r.base);is([r.food.per.kcal,r.g],[61,330]);
});
t('"sugar, white" is sugar, not sweet white rusks of the same energy',()=>{is(c.guessBase(['sugar, white'],per(387,0,0,100),.5).en,'Sugar')});
t('coffee with milk, 24 kcal, is not the black coffee of the list, 1 kcal',()=>{const r=c.guessFood({name:'Coffee with milk',n:['coffee'],g:240,per:per(24,1.3,1.3,1.9)});ok(!r.base);is(r.food.per.kcal,24)});
const OIL={q:'Fried in?',at:'',on:0,opts:[{t:'no oil',g:0},{t:'oil',g:10,name:'oil',names:['olive oil'],per:per(884,0,100,0)}]};
t('a question answered: 10 g of oil are added, the others keep their grams, about 88 kcal more',()=>{
  const a={...ROLL,ask:[OIL]}, q=c.guessAsks(a);is(q.map(x=>[x.q,x.on,x.opts.map(o=>Math.round(o.kcal))]),[['Fried in?',0,[0,88]]]);
  is(c.guessAnswer(a,{}),a);is(c.guessAnswer(a,{0:0}),a,'the answer already counted changes nothing');
  const was=c.guessFood(a), r=c.guessFood(c.guessAnswer(a,{0:1}));is(r.g,250);is(r.parts.map(p=>p.g),[120,60,45,15,10]);
  near(r.food.per.kcal*r.g/100-was.food.per.kcal*was.g/100,88.4,3);
});
t('an answer about an ingredient replaces it, or takes it out, and the places of the others do not move',()=>{
  const q={q:'Cheese?',at:'cheese',on:0,opts:[{t:'cream',g:45,name:'cheese',names:['cream cheese'],per:per(340,6,34,4)},{t:'none',g:0},{t:'light',g:45,name:'light cheese',names:['zzlight'],per:per(150,10,9,7)}]}, a={...ROLL,ask:[q]};
  const none=c.guessFood(c.guessAnswer(a,{0:1}));is(none.parts.map(p=>[p.j,p.g]),[[0,120],[1,60],[3,15]]);is(none.g,195);
  is(c.guessFood(c.guessAnswer(a,{0:2})).parts[2].name,'light cheese');
});
t('coffee with sugar: the list\'s coffee stays, 8 g of sugar are put into it',()=>{
  const a={name:'Coffee',n:['coffee, brewed'],g:240,per:per(1,.1,0,0),ask:[{q:'Sugar?',at:'',on:0,opts:[{t:'no',g:0},{t:'2 tsp',g:8,name:'sugar',names:['sugar, white'],per:per(387,0,0,100)}]}]};
  ok(c.guessFood(a).base,'without an answer it is the list\'s coffee');const r=c.guessFood(c.guessAnswer(a,{0:1}));is(r.g,248);near(r.food.per.kcal*2.48,33.4,2);   // 2.4 + 31
});
t('a question that changes next to nothing is not put: a teaspoon of milk, 3 kcal',()=>{is(c.guessAsks({ask:[{q:'Milk?',at:'',on:0,opts:[{t:'no',g:0},{t:'yes',g:5,name:'milk',names:['milk'],per:per(61,3.2,3.3,4.8)}]}]}),[])});

t('a brand: the shop\'s product of that brand and name, not another flavour, brand or one with other calories',()=>{
  const x=(name,brand,k)=>({name,brand,per:per(k,10,2,12)}), a={name:'Fjordzz proteinbowl kylling',brand:'Fjordzz',n:['chicken protein bowl'],g:350,per:per(110,10,2,12)};
  const L=[x('Proteinbowl kylling','Annenzz',110),x('Laksemiddag','Fjordzz',110),x('Proteinbowl kylling','Fjordzz',240),x('Fjordzz Proteinbowl kylling','Fjordzz',108)];
  is(c.guessShop(L,a),L[3]);is(c.guessShop(L.slice(0,3),a),null);is(c.guessShop(L,{...a,brand:''}),null);
});
t('eaten before: the dish of the same name with its last grams; another dish, or a list food, is not offered',()=>{
  const a={name:'Біф вок із рисом',n:['beef wok'],g:400,per:per(150,9,5,17)}, m=(name,g,k,o)=>({name,g,per:per(k,9,5,17),...o});
  const mine=[m('Рис',150,150),m('Вок з куркою',300,150),m('Біф вок',420,146)];is(c.guessUsual(a,mine).g,420);
  is(c.guessUsual(a,mine.slice(0,2)),null);is(c.guessUsual(a,[m('Біф вок',420,300)]),null,'twice the calories is not the same dish');is(c.guessUsual(a,[m('Біф вок',420,146,{base:'x'})]),null);
});
/* «Пропиши може більше умов коли haiku треба переключити на sonnet» */
t('when the cheaper model is not enough, each reason; a banana and a menu are not a reason',()=>{
  const B={names:['banana'],g:118,sure:.95,per:per(89,1.1,.3,23)}, h=f=>c.guessHard({foods:Array.isArray(f)?f:[{...B,...f}]});
  is(h({}),'');is(c.guessHard({foods:[],menu:[{name:'x'}]}),'');is(c.guessHard({off:true,reason:'limit'}),'');
  is(c.guessHard({off:true,reason:'shape'}),'broken');is(h([]),'nothing');is(c.guessHard({foods:[],hard:true}),'dish');is(h(Array(5).fill(B)),'many');is(h({parts:ROLL.parts}),'dish');
  is(h({sure:.5}),'unsure');is(h({names:['banana, fried']}),'fat');is(h({g:900}),'heavy');is(h({per:per(20,10,20,40)}),'figures');is(h({names:['zzfruit']}),'unlisted');
  is(h([{...B,g:700},{...B,g:700}]),'big','1 246 kcal');is(h({names:['zzdrink'],label:true}),'','read off a pack: nothing to look up');
});
t('known to be hard before asking: a note to a photo, a dish with its ingredients listed; a list of foods and a time of day are not',()=>{
  is([['fried in oil',''],['',''],['','beef wok: beef 100 g, noodles'],['','two eggs, toast'],['','at 8:30 porridge']].map(x=>c.guessAhead(x[0],x[1])),[true,false,true,false,false]);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
