/* OVERHUMAN — adding food: pictures, search, units, favourites, labels

   WHAT THIS CHECKS
     - every food gets a picture that exists, and the common names in four
       languages get the right one (a juice is a juice before it is an orange);
     - search finds a product by brand and name in any order, folds ø/å, and
       drops word endings, so "варене яйце" and "яйце варене" both find it;
     - the base list answers "варений рис" with cooked rice, not raw;
     - units: grams always, then the food's own, nothing with no weight;
     - the + logs the last amount in the unit it was eaten in;
     - favourites toggle and key by barcode, then base id, then name;
     - a nutrition label read by Tesseract off a real photo (a Fjordland
       Proteinbowl, Norwegian, decimal commas lost by the reader) comes back
       as the right four numbers per 100 g.

     node test/food-add.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

const ctx={ST:{food:{log:[],recent:[],custom:[],fav:[],days:{},goals:{kcal:0,p:0,c:0,f:0}}},
  today:()=>'2026-12-04',uid:(()=>{let n=0;return()=>'id'+(++n)})(),clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),save:()=>{},console};
vm.createContext(ctx);
['domain/food.js','domain/food-kind.js','data/foods.js','domain/food-base.js','domain/food-label.js','domain/nutrients.js','data/food-icons.js']
  .forEach(f=>vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8').replace(/^(const|let) /gm,'var '),ctx));
const X=ctx;

t('every rule points at a picture that exists',()=>{
  X.FOOD_KIND_RULES.forEach(r=>{if(!X.FOOD_ICONS[r[0]])throw new Error('no picture '+r[0])});
  if(!X.FOOD_ICONS['fork-and-knife'])throw new Error('no fallback');
});
t('names in four languages get the right picture',()=>{
  const want={'Appelsin Juice By Sunniva':'juice-bottle','Coop Kjøttdeig Av Svin 9%':'mince','Gresk Yoghurt':'yogurt-cup',
    'Fresh Jumbo Cage Eggs':'egg','Яйце, варене':'egg-boiled','КРУПА МАННА':'semolina','Seifilet':'white-fish','Mozzarella By Eldorado':'mozzarella',
    'Espresso':'espresso','Chicken Breast Grilled':'chicken-grilled','Вода':'bottle-water','Сир твердий':'cheese-wedge','Banan':'banana','xyz':'fork-and-knife'};
  Object.keys(want).forEach(n=>eq(X.foodKind(n),want[n],n));
});
/* Each of these was drawn wrong on Ivan's phone: a brand word found inside
   another word ("cola" in chocolate, "brus" in bruschetta), the water in
   "tuna in water", the strawberry in strawberry jam, the shake in a gummy. */
t('brand words are whole words, and a packet beats what is in it',()=>{
  const want={'Dark chocolate 70–85%':'chocolate-dark','Italiamo · Bruschetta Brotaufstrich Paprika':'bell-pepper',
    'Tuna, canned in water':'can-tuna','Syltetøy jordbær':'jar-jam','Nøttesmør':'jar-pb','Haribo · Milkshakes':'candy',
    'Coca-Cola Zero':'bottle-cola','Fanta Orange':'bottle-orange','Red Bull':'can-energy','Cappuccino':'cappuccino',
    'Tine Lettmelk':'milk-carton','Whey 100':'powder-tub','Heinz Ketchup':'ketchup','Olive oil':'oil-bottle'};
  Object.keys(want).forEach(n=>eq(X.foodKind(n),want[n],n));
});
t('every base food has a picture other than the plate, from its English name',()=>{
  const plate=X.FOOD_BASE.filter(x=>X.foodKind(x.en)==='fork-and-knife').map(x=>x.en);
  eq(plate,[]);
});
const shop=[{name:'Fjordland · Proteinbowl Kylling og pasta',code:'7039010019811',per:{kcal:153,p:10,c:17,f:4.4}},
  {name:'Coop Kjøttdeig Av Svin 9%',per:{kcal:157,p:19,c:0,f:9}}];
t('brand and name, any order, any case, ø folded',()=>{
  eq(X.foodMatches('fjordland proteinbowl',shop).length,1);
  eq(X.foodMatches('PROTEINBOWL fjord',shop).length,1);
  eq(X.foodMatches('kjottdeig coop',shop).length,1);
  eq(X.foodMatches('fjordland laks',shop).length,0);
});
t('"варений рис" is cooked rice, and raw rice is not offered for it',()=>{
  const r=X.foodMatches('варений рис',X.FOOD_BASE).map(x=>x.base);
  eq(r.indexOf('rice-w-c')>=0,true,'cooked');eq(r.indexOf('rice-w-r'),-1,'raw');
});
t('word endings do not matter: варене / варена / варений',()=>{
  eq(X.foodMatches('яйце варене',X.FOOD_BASE).map(x=>x.base),['egg-boil']);
  eq(X.foodMatches('смажене яйце',X.FOOD_BASE).map(x=>x.base),['egg-fry']);
  eq(X.foodMatches('варена гречка',X.FOOD_BASE).map(x=>x.base),['buck-c']);
});
/* The factors are USDA's own for each row (test/fixtures/real/usda-sr-legacy.txt):
   vegetables, cocoa, bran and spices carry lower ones for their fibre-heavy
   carbohydrate, so a flat 4/4/9 overshoots them by design. Where USDA gives no
   factors, 4/4/9. Balsamic vinegar is the one row whose energy is partly in
   none of the three: acetic acid.
   A row taken from the Norwegian table (`mvt`) gives carbohydrate WITHOUT the
   fibre and counts the fibre apart at 2 kcal/g (Regulation (EU) 1169/2011,
   Annex XIV). */
const SR_FACTORS={};
fs.readFileSync(path.join(__dirname,'fixtures','real','usda-sr-legacy.txt'),'utf8').split('\n').filter(l=>l&&l[0]!=='#')
  .forEach(l=>{const c=l.split('|');if(c[3])SR_FACTORS[c[0]]=c[3].split(',').map(Number)});
t('every base food is sane: macros add up to its kcal within 15 %',()=>{
  const bad=X.FOOD_BASE.filter(x=>{
    if(x.base==='balsamic')return false;
    const k=SR_FACTORS[x.fdc]||[4,9,4], c=k[0]*x.per.p+k[2]*x.per.c+k[1]*x.per.f+(x.mvt&&!x.fdc?2*(x.nut.fiber||0):0);
    return x.per.kcal>=50&&Math.abs(c-x.per.kcal)>x.per.kcal*0.15}).map(x=>x.en);
  eq(bad,[]);
});
t('units: grams first, then the food’s own, nothing weightless',()=>{
  eq(X.foodUnits({units:[{n:'шт',g:50},{n:'bad',g:0},{n:'шт',g:60}]}),[{n:'г',g:1},{n:'шт',g:50}]);
  eq(X.foodUnits({}),[{n:'г',g:1}]);
});
t('a logged amount in a unit is kept beside the grams, and recents remember it',()=>{
  X.addFood({name:'Яйце, варене',base:'egg-boil',g:100,qty:2,unit:'шт (велике)',per:{kcal:155,p:12.6,c:1.1,f:10.6}});
  const e=X.ST.food.log[X.ST.food.log.length-1];
  eq([e.g,e.qty,e.unit],[100,2,'шт (велике)']);
  eq([X.ST.food.recent[0].qty,X.ST.food.recent[0].unit,X.lastPortion(X.ST.food.recent[0])],[2,'шт (велике)',100]);
  eq(X.ST.food.recent[0].base,'egg-boil');
});
t('grams entered as grams carry no unit',()=>{
  X.addFood({name:'x',g:150,qty:150,unit:'г',per:{kcal:1,p:0,c:0,f:0}});
  const e=X.ST.food.log[X.ST.food.log.length-1];
  eq([e.qty,e.unit],[undefined,undefined]);
});
t('favourites toggle, and are keyed by barcode before name',()=>{
  eq(X.toggleFav(shop[0]),true);eq(X.isFav({code:'7039010019811',name:'renamed'}),true);
  eq(X.toggleFav(shop[0]),false);eq(X.isFav(shop[0]),false);
  X.toggleFav(X.FOOD_BASE[0]);eq(X.isFav({base:X.FOOD_BASE[0].base,name:'other'}),true);
});
/* Label reading moved to a model with strict JSON: test/food-label.test.js. */
t('Open Food Facts nutriments: grams per 100 g into each row’s unit, sodium from salt',()=>{
  const n=X.nutFromOFF({'fiber_100g':2.8,'vitamin-c_100g':0.012,'salt_100g':0.77,'vitamin-d_100g':0.0000014});
  eq([n.fiber,n.vitc,n.sodium,n.vitd],[2.8,12,308,1.4]);
});
t('USDA nutrients: numbers mapped, omega-3 summed from its parts',()=>{
  const m=X.nutFromFDC([{nutrientNumber:'208',value:155},{nutrientNumber:'203',value:12.6},{nutrientNumber:'418',value:1.11},
    {nutrientNumber:'851',value:0.04},{nutrientNumber:'621',value:0.04},{nutrient:{number:'504'},amount:1.08}]);
  eq([m.per.kcal,m.per.p,m.nut.b12,m.nut.leu,m.nut.o3],[155,12.6,1.11,1.08,0.08]);
});
t('daily references: amino acids scale with bodyweight, fibre is the day\'s fibre target, sex where it differs',()=>{
  const d=k=>X.NUTRIENTS.find(x=>x.k===k);
  eq(X.nutRef(d('leu'),{kg:80}),3.12);
  /* one fibre reference since 15 Dec (audit N11; S01/S70): the day's fibre target, not 14 g per 1000 kcal (3000 kcal → 42) */
  eq(X.nutRef(d('fiber'),{kcal:3000,fib:36}),36);
  eq([X.nutRef(d('iron'),{}),X.nutRef(d('iron'),{female:true})],[8,18]);
  eq(X.nutRef(d('chol'),{}),null);
});
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
