/* OVERHUMAN — the caffeine card draws each drink as what it is

   Ivan, 22 Dec: «напої попередні… Вони всі мають значок кави… якщо це кава, це повинен бути значок кави. Якщо це
   енергетик, це повинен бути значок енергетика. Якщо це щось інше, це повинно бути значок інше. Бо Battery Original
   вони показують як кава. А це енергетик». A drink that carried its own caffeine figure (a scanned can, a USDA row)
   had no kind at all, and what had no kind was drawn as a coffee.

   The kinds below are worked out by hand from what each product is: names as the packets, Open Food Facts and USDA
   SR Legacy write them, and the app's own drinks. No name comes from anyone's diary.

     node test/drink-icons.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))};
const ctx={console,uiFormDef(){},tr:s=>s,sheet(){},Intl,RegExp,isNaN,parseInt,navigator:{languages:['en-US']},Math,Date,JSON,Object,Array,String,Number,isFinite,parseFloat,Map,Set,
  localStorage:{getItem:()=>null,setItem(){},removeItem(){}},document:{addEventListener(){},querySelector(){return null}},window:{addEventListener(){}}};
vm.createContext(ctx);
['core/lang.js','core/dates.js','core/store.js','domain/food.js','domain/food-kind.js','data/foods.js','domain/food-base.js','domain/nutrients.js',
 'domain/food-label.js','domain/supplements.js','domain/food-sources.js','data/strings/food.js','ui/kit.js','ui/icons.js','ui/screen-supps.js']
  .forEach(f=>vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8').replace(/^(const|let) /gm,'var '),ctx,{filename:f}));
const X=ctx;X.ST.food=Object.assign({log:[],custom:[],recent:[],fav:[]},X.ST.food);
const icon=x=>X.drinkIcon(x);
/* a record as the diary keeps a scanned drink: its own caffeine per 100 ml */
const rec=(name,caf,o)=>Object.assign({name,g:250,per:{kcal:20,p:0,c:5,f:0},nut:{caffeine:caf},unit:'мл',qty:250},o);

const NAMES={
  espresso:['Espresso','Еспресо','Beverages, coffee, brewed, espresso, restaurant-prepared','Beverages, coffee, brewed, espresso, restaurant-prepared, decaffeinated','Double espresso','Подвійний еспресо','Ristretto','Dobbel espresso'],
  cappuccino:['Cappuccino','Капучино','Cortado','Latte macchiato','TINE · IsKaffe Cappuccino'.replace('IsKaffe ','')],
  coffee:['Beverages, coffee, brewed, prepared with tap water','Beverages, coffee, instant, regular, prepared with water','Coffee, black','Кава чорна','Кава з молоком','Americano','Американо','Latte','Лате','Подвійне лате','Flat white',
    'Tine · Iskaffe Latte','Friele · Frokostkaffe','Evergood · Kaffe','Starbucks · Caffè Latte','Emmi · Caffè Latte','Better Fresh Coffee','Cold brew','Jacobs · Кава розчинна','Protein iskaffe','Nescafé · Coffee'],
  tea:['Black tea','Чорний чай','Green tea','Зелений чай','Beverages, tea, black, brewed, prepared with tap water','Lipton · Ice Tea Peach','Lipton · Iste Fersken','Sort te','Club-Mate','Yerba mate'],
  matcha:['Matcha','Матча','Matcha latte','Матча лате'],
  energy:['Battery Original','Battery · Energy Drink No Calories','Red Bull','Red Bull Energy Drink Sugarfree','Beverages, Energy drink, RED BULL','Ред Булл','Monster Energy Ultra White','Monster · Java Mean Bean Coffee','Burn Original','NOCCO · Caribbean','NOCCO BCAA Mango',
    'Celsius · Sparkling Orange','Rockstar · Original','Non Stop','NON STOP Energy','Нон Стоп','Pit Bull','Pitbull Energy','Піт Булл','Hell Energy','Hell · Classic','HELL Strong Apple','Power King','Shark Energy','Prime Energy','Reign Total Body Fuel · Reign Energy',
    'Energidrikk uten sukker','Енергетик малий, 250 мл','Енергетичний напій','Red Bull · Iced Coffee Edition','S-Budget · Energy'],
  cola:['Coca-Cola','Coca-Cola Zero Sugar','Кола без цукру','Кола / Пепсі, звичайна','Pepsi Max','Пепсі без цукру','Dr Pepper','Diet Coke','Beverages, carbonated, cola, regular'],
  cocoa:['Hot chocolate','Какао','Kakao med melk'],
  preworkout:['Pre-workout','C4 Pre Workout Icy Blue','Передтрен','PWO','Caffeine 200 mg','Кофеїн 200 мг','Koffeintabletter'],
  food:['Dark chocolate','Mørk sjokolade 70 %','Темний шоколад','Шоколад з кавою','Protein bar Coffee','Barebells · Protein bar Latte','Coffee cake','Coffee ice cream','Кавовий йогурт'],
  other:['Better Fresh','Vitamin Well Awake','Guarana Antarctica','Joe & the Juice · Power shot','Kombucha','Milkshake','Щось незнане']
};
const ICONS={espresso:'cafCup',cappuccino:'cafCup',coffee:'cafMug',tea:'cafMug',matcha:'cafMug',cocoa:'cafMug',energy:'cafBolt',cola:'glass',preworkout:'pill',food:'food',other:'bottle'};

t('Battery Original shown as coffee: a can that says its own caffeine is an energy drink, on the card and in the day\'s list',()=>{
  is(icon(rec('Battery Original',32)),'cafBolt');
  X.ST.food.log=[Object.assign(rec('Battery Original',32),{id:'b1',date:X.today(),t:600})];
  is(X.caffeineDay(X.today()).items.map(x=>[x.src,x.kind]),[['own','energy']]);
});
t('every name is drawn as what it is, by the name alone and as a scanned record with its own caffeine',()=>{
  const bad=[];let n=0;
  Object.keys(NAMES).forEach(k=>NAMES[k].forEach(name=>{n++;
    [name,rec(name,20)].forEach((x,i)=>{const got=X.drinkKind(typeof x==='string'?{name:x}:x);
      if(got!==k)bad.push(name+(i?' (scanned)':'')+' -> '+got+', want '+k);
      else if(icon(typeof x==='string'?{name:x}:x)!==ICONS[k])bad.push(name+' icon '+icon(x))})}));
  if(n<60)throw new Error('only '+n+' names');
  if(bad.length)throw new Error(bad.length+' of '+n+': '+bad.join('; '));
});
t('nothing unknown is ever a coffee: made-up brands, an empty name, no name, a record with nothing but caffeine',()=>{
  ['Zorblax','Zorblax 330 ml','Qwerty Original','Нова марка','','   ','123'].concat([undefined,null]).forEach(n=>[{name:n},rec(n,8),rec(n,32),rec(n,60),rec(n,212)].forEach(x=>{
    const i=icon(x);if(i==='cafCup'||i==='cafMug')throw new Error(JSON.stringify(n)+' -> '+i)}));
});
t('the packet\'s categories come before the name, and travel with the food into the diary and the drink added again',()=>{
  const f=X.offFood({code:'5700000000001',product_name:'Tropical',brands:'X',quantity:'500 ml',categories_tags:['en:beverages','en:energy-drinks','en:coffees'],
    nutriments:{'energy-kcal_100g':20,proteins_100g:0,carbohydrates_100g:5,fat_100g:0}});
  is([f.dk,icon(f)],['energy','cafBolt']);
  const e=X.addFood(Object.assign({date:X.today(),t:600,g:500},f)); is(icon(e),'cafBolt','the entry');
  is(X.foodCore(f).dk,'energy','favourites and recents'); is(icon(X.cafAgain(e.id,X.today())),'cafBolt','again');
  is(icon({name:'Flat white',dk:'coffee'}),'cafMug'); is(icon({name:'Espresso',dk:'coffee'}),'cafCup','the name still says which coffee');
  is(X.drinkOfTags(['en:beverages']),null);
});
t('a brand that is also a word needs the packet\'s caffeine: "Hell" and "Shark"',()=>{
  is([icon(rec('Hell',32)),icon(rec('Shark',30))],['cafBolt','cafBolt']);
  ['Hell','Shark soup','Monster Munch','Monster cookies','Burn fat soup'].forEach(n=>is(X.foodKind(n)==='can-energy',false,n));
});
t('the card\'s own list keeps the icons it had, in both languages, and one\'s own drink keeps its glass',()=>{
  const want={espresso:'cafCup',espresso2:'cafCup',coffee:'cafMug',americano:'cafMug',cappuccino:'cafCup',latte:'cafMug',latte2:'cafMug',tea:'cafMug',green:'cafMug',
    cola:'glass',cola0:'glass',pepsi0:'glass',energy:'cafBolt',energy2:'cafBolt',energy0:'cafBolt',energy02:'cafBolt'};
  ['en','uk'].forEach(l=>{X.ST.settings.lang=l;is(X.CAF_DRINKS.map(d=>[d.id,icon({name:X.cafDrinkName(d)})]),X.CAF_DRINKS.map(d=>[d.id,want[d.id]]),l)});
  is(icon({name:'Bumblebee',drink:1}),'glass');
});
t('the diary, search and favourites draw the same kind as the card',()=>{
  is(X.foodPicKind(rec('Battery Original',32)),'can-energy'); is(X.foodPicKind(rec('Better Fresh',30)),'cup-with-straw'); is(X.foodPicKind({name:'Zorblax'}),'fork-and-knife');
  is(X.foodPicKind({name:'Tropical',dk:'energy'}),'can-energy');
});
t('looking writes nothing: an old record is read as it is',()=>{
  const e=rec('Battery Original',32),was=JSON.stringify(e);icon(e);X.foodPicKind(e);is(JSON.stringify(e),was);
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
