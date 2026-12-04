/* OVERHUMAN — can the food numbers be trusted?

   One file for the food tracker's correctness: what opens in millilitres,
   what a missing number from Open Food Facts becomes, which products are
   implausible, how millilitres turn into grams. Each check is named after
   what the person saw, and its expected value is worked out by hand or from
   the packet / the published source — never read off what the code returns.

     node test/food-trust.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

const ctx={ST:{food:{log:[],recent:[],custom:[],fav:[],days:{},goals:{kcal:0,p:0,c:0,f:0}}},
  today:()=>'2026-12-05',uid:(()=>{let n=0;return()=>'id'+(++n)})(),clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),save:()=>{},console};
vm.createContext(ctx);
['domain/food.js','domain/food-base.js','domain/nutrients.js','domain/food-sources.js']
  .forEach(f=>vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8').replace(/^(const|let) /gm,'var '),ctx));
const X=ctx;
const firstUnit=f=>X.foodUnits(f)[0].n;
/* Real Open Food Facts product replies (api/v2/product/<code>), recorded
   5 Dec 2026; nutriments kept to the per-100 g / per-serving fields. */
const OFF=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','off-products.json'),'utf8'));
const offOf=code=>X.offFood(Object.assign({code:code},OFF[code]));

/* ---------- F1: what opens in millilitres ---------- */

/* Ivan opened each of these and got "мл": a chocolate bar, two powders,
   dried milk and a bowl — all solid, all named with a drink's word inside. */
t('chocolate, cocoa powder, milk powder, dried milk and a smoothie bowl open in grams',()=>{
  ['Freia Melkesjokolade','Kakaopulver','Melkepulver','Сухе молоко','Smoothie bowl',
   'Milk chocolate','Молочний шоколад','Tørrmelk','Dried milk','Kakao-pulver','Какао-порошок']
    .forEach(n=>eq(firstUnit({name:n}),'г',n));
});
/* The fix must not cost the drinks: the same words, the other way round. */
t('milk, chocolate milk, kefir, juice and coffee still open in millilitres',()=>{
  ['Tine Lettmelk','Sjokolademelk','Шоколадне молоко','Chocolate milk','Kefir','Кефір 2,5%',
   'Appelsinjuice','Coca-Cola Zero','Кава чорна','Iskaffe latte','Protein shake']
    .forEach(n=>eq(firstUnit({name:n}),'мл',n));
});
/* Short words still are whole words: tea in steak, water in watermelon. */
/* Found by this file on the base list: cooked in water, canned in water,
   made from whole milk — the drink is how it was made, not what it is. */
t('tuna in water, oatmeal on water and Greek yogurt of whole milk open in grams',()=>{
  const by=id=>X.FOOD_BASE.find(x=>x.base===id);
  ['oats-c','tuna-can','gy-full'].forEach(id=>eq(firstUnit(by(id)),'г',id));
  ['Grøt med melk','Cornflakes with milk','Каша на молоці'].forEach(n=>eq(firstUnit({name:n}),'г',n));
  ['Kaffe med melk','Кава з молоком','Te med melk'].forEach(n=>eq(firstUnit({name:n}),'мл',n));
});
t('steak and watermelon are not drinks',()=>{
  ['Steak','Watermelon','Isbergsalat'].forEach(n=>eq(firstUnit({name:n}),'г',n));
});
/* Data beats the name: a packet's size and its category say what it is. */
t('a packet sold by weight is solid and one sold by volume is a drink, whatever it is called',()=>{
  eq(firstUnit({name:'Kakao',pack:'250 g'}),'г','cocoa sold by the gram');
  eq(firstUnit({name:'Kakao',pack:'1 l'}),'мл','cocoa drink sold by the litre');
  eq(firstUnit({name:'Proteinbar Milk',pack:'0,33 l'}),'мл','a name that looks solid, a packet in litres');
  eq(firstUnit({name:'Melk',pack:'1 kg'}),'г');
});
t('Open Food Facts categories: dry before drink, nothing said is null',()=>{
  eq(X.liquidFromCategories(['en:dairies','en:milks','en:dried-milks']),false,'dried milk sits under milks');
  eq(X.liquidFromCategories(['en:beverages','en:cocoa-and-chocolate-powders']),false,'cocoa powder sits under beverages');
  eq(X.liquidFromCategories(['en:snacks','en:sweet-snacks','en:cocoa-and-its-products','en:chocolates','en:milk-chocolates']),false);
  eq(X.liquidFromCategories(['en:dairies','en:milks','en:semi-skimmed-milks']),true);
  eq(X.liquidFromCategories(['en:plant-based-foods-and-beverages','en:beverages','en:fruit-juices']),true);
  eq(X.liquidFromCategories(['en:snacks']),null);
  eq(X.liquidFromCategories([]),null);
  eq(X.liquidFromCategories(undefined),null);
});
t('a category verdict wins over the name and the millilitre unit',()=>{
  eq(firstUnit({name:'Melkesjokolade melk',liquid:false}),'г');
  eq(firstUnit({name:'Kvarg',liquid:true}),'мл');
});
/* The same question on real replies. Search replies carry no categories at
   all (search.openfoodfacts.org does not index them) and often no size —
   Freia Melkesjokolade comes with neither, so its name has to be read right. */
t('real Open Food Facts packets open in the right unit',()=>{
  eq(firstUnit(offOf('7622202249785')),'г','Freia Melkesjokolade: no size, no category');
  eq(firstUnit(offOf('5712873998203')),'г','Kakaopulver 250 g, en:cocoa-powders');
  eq(firstUnit(offOf('7038010042881')),'мл','Tine Lettmelk, en:milks-liquid-and-powder is milk');
  eq(firstUnit(offOf('4260686521343')),'г','Smoothie Bowl 400g, en:meals');
  eq(firstUnit(offOf('7039010019811')),'г','Grandiosa 520 g');
  eq(X.liquidFromCategories(OFF['7038010001833'].categories_tags),true,'Laktoseredusert lettmelk');
  eq(X.liquidFromPack(OFF['7038010001833'].quantity),null,'"ml" with no number says nothing');
  eq(X.liquidFromPack('5.8 oz'),false); eq(X.liquidFromPack('12 fl oz'),true);
});
t('the base list: milk and olive oil carry their own density, rice does not open in ml',()=>{
  const by=id=>X.FOOD_BASE.find(x=>x.base===id);
  eq(X.foodUnits(by('milk-32'))[0],{n:'мл',g:1.03});
  eq(X.foodUnits(by('olive-oil'))[0],{n:'мл',g:0.91});
  X.FOOD_BASE.filter(x=>/rice|oat|chocolate|cocoa/i.test(x.en)).forEach(x=>eq(firstUnit(x),'г',x.en));
});
/* The kept copy of a food remembers what decided it, so a recent or a
   favourite opens the same way it did on the search screen. */
t('recents and favourites keep the packet size and the category verdict',()=>{
  const c=X.foodCore({name:'Freia Melkesjokolade',per:{kcal:535,p:7.5,c:57,f:30},pack:'200 g',liquid:false});
  eq([c.pack,c.liquid],['200 g',false]);
});

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
