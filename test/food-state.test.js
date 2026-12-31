/* OVERHUMAN — dry or cooked, raw or ready; and a search that answers with the food meant

   Ivan, 31 Dec 2026, «Все крім 6» to: «Вівсянка 80 г» goes in cooked, 57 kcal, while 80 g of dry flakes are about 303;
   «паста» brings a cod roe paste first; «гречана каша з молоком» finds nothing. The kcal are USDA's own per 100 g, times
   the grams, worked out beside each check.
     node test/food-state.test.js   */
const fs=require('fs'),path=require('path'),vm=require('vm');const ROOT=path.join(__dirname,'../public/js');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(x,m){if(!x)throw new Error(m||'not true')}
function is(a,b,m){a=JSON.stringify(a);b=JSON.stringify(b);if(a!==b)throw new Error((m||'')+' got '+a+' want '+b)}
const c={console};vm.createContext(c);
for(const f of ['core/dates.js','domain/nutrients.js','domain/food.js','data/foods.js','domain/food-base.js','domain/food-basic.js','data/food-say.js','domain/food-say.js','domain/food-state.js','data/foods-more.js'])
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8').replace(/^(const|let) /gm,'var '),c);
c.clamp=(x,a,b)=>Math.min(b,Math.max(a,x));c.ST={food:{recent:[],fav:[],custom:[],log:[]},settings:{}};c.LANGUAGE=()=>'en';c.t=k=>k;c.foodMoreReady();
const tw=b=>c.foodTwin(c.baseById(b)), ids=q=>c.baseFind(q).map(x=>x.base);

t('oats, buckwheat, rice, pasta and chicken have the two rows of one food',()=>{
  is(tw('oats-c'),{cold:'oats-r',ready:'oats-c',kind:'dry'});is(tw('buck-r'),{cold:'buck-r',ready:'buck-c',kind:'dry'});
  is(tw('rice-w-c').cold,'rice-w-r');is(tw('pasta-c').cold,'pasta-r');is(tw('chk-raw'),{cold:'chk-raw',ready:'chk-cook',kind:'raw'});
});
t('every pair is one food twice: the dry one holds more energy, and both are in the list',()=>{
  const by=c.foodTwins();let n=0;
  for(const k in by){const p=by[k],a=c.baseById(p.cold),b=c.baseById(p.ready);ok(a&&b&&a!==b,k);n++;if(p.kind==='dry')ok(a.per.kcal>b.per.kcal,k+' '+a.per.kcal+' '+b.per.kcal);
    ok(a.en.split(/[ ,]/)[0].replace(/s$/,'')===b.en.split(/[ ,]/)[0].replace(/s$/,'')||p.cold==='oats-r',a.en+' / '+b.en)}
  ok(n>=40,'only '+n);
});
t('no question where it changes nothing: salmon 208 and 206, broccoli 34 and 35, a banana, a food with a barcode',()=>{
  is([tw('salmon-r'),tw('broc'),tw('banana')],[null,null,null]);is(c.foodTwin({base:'oats-c',code:'7038010001833'}),null);
});
t('it opens on the one logged last; nothing logged, nothing remembered',()=>{
  is(c.foodTwinLast(tw('oats-c')),null);
  c.ST.food.recent=[{base:'banana'},{base:'oats-r'},{base:'oats-c'}];is(c.foodTwinLast(tw('oats-c')),'oats-r');
  c.ST.food.recent=[{base:'oats-c'},{base:'oats-r'}];is(c.foodTwinLast(tw('oats-c')),'oats-c');c.ST.food.recent=[];
});
t('the words decide first, in three languages; a cheese and a ramen say nothing of it',()=>{
  is(['гречка суха 80 г','сухої гречки','сире куряче філе','варений рис','курка гриль','гречка'].map(x=>c.foodTwinSaid(x,'uk')),['cold','cold','cold','ready','ready',null]);
  is(['80 g dry oats','raw chicken','cooked rice','oats'].map(x=>c.foodTwinSaid(x,'en')),['cold','cold','ready',null]);
  is(['tørr ris','rå kylling','kokt ris','ramen'].map(x=>c.foodTwinSaid(x,'no')),['cold','cold','ready',null]);
  is(c.foodTwinSaid('сироватка, сироп','uk'),null);
});
t('one word means the everyday food first: pasta, a burger, sushi, shawarma, quark',()=>{
  is(ids('паста')[0],'pasta-c');is(ids('pasta')[0],'pasta-c');is(ids('бургер')[0],'n03.308');ok(/^n04\.33/.test(ids('суші')[0]),ids('суші')[0]);is(ids('шаурма')[0],'n03.508');is(ids('сирок').slice(0,2),['kvarg','cottage']);
});
t('nothing is lost and the other words keep their foods: the roe paste is still there, parsnip is parsnip',()=>{
  ok(ids('паста').includes('codroe'));is(new Set(ids('паста')).size,ids('паста').length);is(ids('пастернак')[0],'parsnip');is(ids('томатна паста')[0],'tom-paste');
  ok(!ids('сирок').some(b=>/^(rice|buck|egg)/.test(b)),'a raw food for a curd bar');
});
t('"buckwheat with milk" is buckwheat and milk; one unknown word, or one food, is no pair',()=>{
  const p=c.foodApart('гречана каша з молоком',3);is(p.map(x=>x.l[0].base),['buck-c','milk-32']);
  is(c.foodApart('buckwheat and milk',3).length,2);is(c.foodApart('гречка',3),null);is(c.foodApart('гречка з zzxqw',3),null);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
