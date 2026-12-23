/* OVERHUMAN — the food search finds the food however it is typed

   Ivan, 21 Dec: «чи працює воно все адекватно, чи воно підбирає коли ти
   пишеш слова з тайпу… іншу варіацію слова… це одне і те ж саме, але люди
   можуть по-іншому це писати.»

   Each line is a query as people type it and the basic foods (data/foods.js
   ids) or recorded shop products (test/fixtures/real/off-products.json codes)
   it means. The meaning was written by hand from the food list, before the
   search was run, never read off its output. A hit is the food among the
   first three rows the screen draws — what a phone shows above the
   keyboard — composed the way screen-food.js composes them: the person's own
   foods (8), then the basic foods (12), and "did you mean" when neither has
   anything. The brand lines have the recorded shop products in the person's
   recents, as after logging them once; every other line is a fresh phone.

   BATTERY was written first and the search tuned against it; HELD_OUT was
   written afterwards and not tuned against, so its rate says how the search
   does on queries nobody fitted it to. Lines with no food expected name a
   food the base does not have: nothing may be offered as if it were found
   by its name. Before this change the battery hit 207 of 262 (79 %), the
   held-out lines 50 of 65 (77 %).

   On 23 Dec the longer list (data/foods-more.js) joined, and the lines are
   read against both as the screen shows them. Four lines also name the food
   that is now their plain answer: french fries, sparkling water, berries,
   olives for "oliv".

     node test/food-search-corpus.test.js          the check
     node test/food-search-corpus.test.js -v       every line that misses   */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const c={console};vm.createContext(c);
for(const f of ['domain/nutrients.js','domain/food.js','data/foods.js','domain/food-base.js','domain/food-sources.js','data/foods-more.js'])
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8').replace(/^(const|let) /gm,'var '),c);
c.foodMoreReady();
const OFF=require('./fixtures/real/off-products.json');
const SHOP=Object.values(OFF).map(p=>c.offFood(p)).filter(Boolean);
const VERBOSE=process.argv.includes('-v');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}

const CHK='chk-raw|chk-cook', CHKALL='chk-raw|chk-cook|chk-thigh|thigh-r', BUCK='buck-c|buck-r',
 RICE='rice-w-c|rice-w-r|rice-b-c|rice-b-r', RICEC='rice-w-c|rice-b-c', OATS='oats-r|oats-c',
 EGG='egg-raw|egg-boil|egg-fry|egg-scr', COTT='cottage|cottage-1|cottage-0', YOG='yog-0|yog-lf|gy-0|gy-full',
 GY='gy-0|gy-full', MILK='milk-32|milk-1|milk-0|milk-2', CHEESE='cheddar|mozz|mozz-ps|feta|parmesan',
 POT='pot-boil|pot-bake|pot-raw', SALMON='salmon-r|salmon-c', BEEF='beef90-r|beef90-c|beef95-r|beef85-r',
 BROC='broc|broc-raw|broc-fro', STRAWB='strawb|strawb-fro', BLUEB='blueb|blueb-fro', COD='cod-r|cod-c',
 BREAD='bread-ww|bread-w|bread-rye', PASTA='pasta-c|pasta-r|pastaww-r|pastaww-c', SHRIMP='shrimp-c|shrimp-r',
 TURKEY='turkey-c|turkey-r|turkey-gr|turkey-deli', CHICKP='chick-c|chick-can', RASPB='raspb|raspb-fro',
 TINE='7038010042881|7038010001833', FREIA='7622202249785|milkchoc';

/* The battery. */
const BATTERY=[
 ['exact','гречка',BUCK],['exact','рис',RICE],['exact','банан','banana'],['exact','яблуко','apple'],
 ['exact','Куряче філе',CHK],['exact','chicken breast',CHK],['exact','banana','banana'],['exact','oats',OATS],
 ['exact','Вівсяні пластівці','oats-r'],['exact','avocado','avocado'],['exact','молоко',MILK],
 ['exact','Cottage cheese',COTT],['exact','Greek yogurt',GY],['exact','salmon',SALMON],['exact','тунець','tuna-can|tuna-r'],
 ['exact','egg',EGG],['exact','яйце',EGG],['exact','сир',CHEESE+'|'+COTT],['exact','cheese',CHEESE],['exact','milk',MILK],

 ['typo','грчка',BUCK],['typo','гречкка',BUCK],['typo','бананн','banana'],['typo','chiken',CHKALL],
 ['typo','chiken brest',CHK],['typo','bannana','banana'],['typo','avacado','avocado'],['typo','brocoli',BROC],
 ['typo','yougurt',YOG],['typo','yoghrt',YOG],['typo','cottage chese',COTT],['typo','oatmeel',OATS],
 ['typo','salmn',SALMON],['typo','куряче філле',CHK],['typo','моцарелла','mozz|mozz-ps'],['typo','авакадо','avocado'],
 ['typo','брокколі',BROC],['typo','спаггеті',PASTA],['typo','kyling',CHKALL],['typo','havregrin','oats-r'],
 ['typo','jordbar',STRAWB],['typo','bluberries',BLUEB],['typo','tomatoe','tomato'],['typo','gerchka',BUCK],

 ['layout','uhtxrf',BUCK],['layout',',fyfy','banana'],['layout','vjkjrj',MILK],['layout','zqwt',EGG],
 ['layout','rehrf',CHKALL],['layout','ifyfy','banana'],['layout','ифтфтф','banana'],['layout','сршслут',CHKALL],
 ['layout','ьшдл',MILK],['layout','щфеі',OATS],['layout','fdjrfljj','avocado'],['layout','kjcjcm',SALMON],

 ['translit','grechka',BUCK],['translit','kuryache file',CHK],['translit','kurka',CHKALL],['translit','tvorog',COTT],
 ['translit','moloko',MILK],['translit','yaytse',EGG],['translit','yaitsa',EGG],['translit','syr',CHEESE+'|'+COTT],
 ['translit','kartoplia',POT],['translit','vivsianka',OATS],['translit','losos',SALMON],['translit','ovsyanka',OATS],
 ['translit','smetana','sourcream-rf'],['translit','чікен',CHKALL],['translit','брокколи',BROC],['translit','йогурт',YOG],

 ['russian','творог',COTT],['russian','курица',CHKALL],['russian','куриное филе',CHK],['russian','куриная грудка',CHK],
 ['russian','яйцо',EGG],['russian','яйца',EGG],['russian','сыр',CHEESE+'|'+COTT],['russian','картофель',POT],
 ['russian','картошка',POT],['russian','огурец','cucumber'],['russian','морковь','carrot'],['russian','свекла','beet|beet-c'],
 ['russian','лук','onion'],['russian','чеснок','garlic'],['russian','овсянка',OATS],['russian','рис отварной',RICEC],
 ['russian','говяжий фарш',BEEF],['russian','масло сливочное','butter'],['russian','оливковое масло','olive-oil'],
 ['russian','арахисовая паста','pb'],['russian','грецкие орехи','walnut'],['russian','клубника',STRAWB],
 ['russian','черника',BLUEB],['russian','семга',SALMON],['russian','треска',COD],['russian','индейка',TURKEY],
 ['russian','сахар','sugar'],['russian','мёд','honey'],['russian','яблоко','apple'],['russian','творожный сыр','creamch|creamch-lf|'+COTT],

 ['synonym','греча',BUCK],['synonym','buckwheat',BUCK],['synonym','гречана каша','buck-c'],['synonym','курятина',CHKALL],
 ['synonym','chicken',CHKALL],['synonym','куряча грудка',CHK],['synonym','кисломолочний сир',COTT],
 ['synonym','сир кисломолочний',COTT],['synonym','yoghurt',YOG],['synonym','yogurt',YOG],['synonym','сьомга',SALMON],
 ['synonym','лохина',BLUEB],['synonym','геркулес','oats-r'],['synonym','aubergine','eggplant'],['synonym','courgette','zucchini'],
 ['synonym','цукіні','zucchini'],['synonym','arugula','rocket'],['synonym','garbanzo',CHICKP],['synonym','prawns',SHRIMP],
 ['synonym','minced beef',BEEF],['synonym','mince',BEEF+'|turkey-gr'],['synonym','porridge','oats-c'],
 ['synonym','rolled oats','oats-r'],['synonym','oat flakes','oats-r'],['synonym','макрель','mackerel-r'],
 ['synonym','протеїн','whey'],['synonym','protein powder','whey'],['synonym','арахісове масло','pb'],
 ['synonym','french fries','fries-oven|n06.738|bX654042'],['synonym','scrambled eggs','egg-scr'],['synonym','omelette','egg-scr'],
 ['synonym','яєчня','egg-fry|egg-scr'],['synonym','вершкове масло','butter'],['synonym','олія','olive-oil|canola-oil|coconut-oil|avocado-oil'],
 ['synonym','квасоля','bean-c|kidney-can|whitebean-can|pinto-c'],['synonym','ground beef',BEEF],['synonym','curd',COTT],
 ['synonym','sparkling water','water|sparkling'],['synonym','oatmeal','oats-c|oats-r'],['synonym','spaghetti',PASTA],

 ['forms','яйця',EGG],['forms','яєчко',EGG],['forms','яєць',EGG],['forms','яєчний білок','egg-white'],['forms','білки','egg-white'],
 ['forms','бананів','banana'],['forms','банани','banana'],['forms','яблука','apple'],['forms','помідори','tomato|tom-can'],
 ['forms','огірки','cucumber'],['forms','гречки',BUCK],['forms','рису',RICE],['forms','курки',CHKALL],['forms','сиру',CHEESE+'|'+COTT],
 ['forms','мигдалю','almond'],['forms','горіхи','walnut|almond|peanuts|cashew|hazelnut'],['forms','eggs',EGG],['forms','bananas','banana'],
 ['forms','apples','apple'],['forms','potatoes',POT],['forms','tomatoes','tomato|tom-can'],['forms','strawberry',STRAWB],
 ['forms','blueberry',BLUEB],['forms','raspberry',RASPB],['forms','cherry','cherries'],['forms','almond','almond'],
 ['forms','walnut','walnut'],['forms','lentil','lentil-c|lentil-r'],['forms','chickpea',CHICKP],['forms','peanut','peanuts|pb'],
 ['forms','egg white','egg-white'],['forms','варена гречка','buck-c'],['forms','гречку',BUCK],['forms','полуницю',STRAWB],
 ['forms','картоплю',POT],['forms','грибів','mushroom'],['forms','полуниця',STRAWB],['forms','potato',POT],

 ['order','філе куряче',CHK],['order','breast chicken',CHK],['order','rice cooked',RICEC],['order','cooked rice',RICEC],
 ['order','варений рис',RICEC],['order','рис варений',RICEC],['order','kokt ris',RICEC],['order','yoghurt gresk',GY],
 ['order','йогурт грецький',GY],['order','baked potato','pot-bake'],['order','яйце варене','egg-boil'],['order','варене яйце','egg-boil'],
 ['order','boiled egg','egg-boil'],['order','kokt egg','egg-boil'],['order','fried egg','egg-fry'],['order','stekt egg','egg-fry'],

 ['brand','tine lettmelk',TINE+'|milk-1'],['brand','lettmelk tine',TINE+'|milk-1'],['brand','freia melkesjokolade',FREIA],
 ['brand','melkesjokolade freia',FREIA],['brand','freia sjokolade',FREIA],['brand','philadelphia light','5700419083360|creamch-lf'],
 ['brand','king oscar tunfisk','7027110111870|tuna-can'],['brand','grandiosa pizza','7039010019811'],['brand','grandiosa','7039010019811'],
 ['brand','tine melk',TINE+'|'+MILK],['brand','q lettmelk',TINE+'|milk-1'],['brand','tunfisk king oscar','7027110111870|tuna-can'],
 ['brand','barilla spaghetti',PASTA],['brand','prior egg',EGG],['brand','first price kyllingfilet',CHK],['brand','q-meieriene lettmelk',TINE+'|milk-1'],
 ['brand','norvegia','cheddar'],['brand','jarlsberg','cheddar'],['brand','tine yoghurt naturell',YOG],['brand','gilde kjøttdeig',BEEF],

 ['partial','греч',BUCK],['partial','кур',CHKALL],['partial','chick',CHKALL+'|'+CHICKP],['partial','bana','banana'],
 ['partial','avoc','avocado|avocado-oil'],['partial','брок',BROC],['partial','kyll',CHKALL],['partial','havre','oats-r|oats-c|oatbran'],
 ['partial','моца','mozz|mozz-ps'],['partial','яйц',EGG],['partial','моло',MILK],['partial','salm',SALMON],['partial','лосо',SALMON],
 ['partial','мигд','almond|almondmilk|almondbutter'],['partial','blueb',BLUEB],['partial','сьом',SALMON],

 ['norwegian','kylling',CHKALL],['norwegian','kyllingfilet',CHK],['norwegian','kyllingbryst',CHK],['norwegian','havregryn','oats-r'],
 ['norwegian','havregrøt','oats-c'],['norwegian','egg',EGG],['norwegian','melk',MILK],['norwegian','ost',CHEESE],['norwegian','laks',SALMON],
 ['norwegian','torsk',COD],['norwegian','brød',BREAD],['norwegian','brod',BREAD],['norwegian','ris',RICE],['norwegian','potet',POT],
 ['norwegian','poteter',POT],['norwegian','eple','apple'],['norwegian','epler','apple'],['norwegian','smør','butter'],['norwegian','smor','butter'],
 ['norwegian','rømme','sourcream-rf'],['norwegian','kjøttdeig',BEEF],['norwegian','kjottdeig',BEEF],['norwegian','skinke','ham'],
 ['norwegian','gulrot','carrot'],['norwegian','gulrøtter','carrot'],['norwegian','agurk','cucumber'],['norwegian','makrell','mackerel-r'],
 ['norwegian','sild','herring-r'],['norwegian','jordbær',STRAWB],['norwegian','ost','cheddar|mozz|mozz-ps|feta|parmesan']
];

/* Written after the search was tuned, and not tuned against. */
const HELD_OUT=[
 ['typo','bannan','banana'],['typo','avokado','avocado'],['typo','brokoli','broc|broc-raw|broc-fro'],['typo','спінат','spinach|spinach-fro'],
 ['typo','морква','carrot'],['typo','tomtao','tomato'],['typo','cucmber','cucumber'],['typo','ананс','pineapple'],['typo','огрок','cucumber'],
 ['typo','straberry','strawb|strawb-fro'],['typo','kyllingfillet',CHK],['typo','laksk',SALMON],
 ['layout','jdtc','oats-r|oats-c'],['layout','pthyj',''],['layout','vfrfhjys',PASTA],['layout','nde,f',''],
 ['translit','ryba','cod-r|cod-c|tilapia-r|mackerel-r|herring-r|saithe-r|haddock-r|trout-r|tuna-r'],['translit','kava','coffee'],['translit','chasnyk','garlic'],
 ['translit','tsybulia','onion'],['translit','svynyna','pork-tend|pork-tend-r'],['translit','indychka',TURKEY],['translit','kapusta','cabbage'],
 ['russian','говядина','sirloin-r|'+BEEF],['russian','свинина','pork-tend|pork-tend-r'],['russian','рыба','cod-r|cod-c|tilapia-r|mackerel-r|herring-r|saithe-r|haddock-r|trout-r|tuna-r|tuna-can'],
 ['russian','курага',''],['russian','фасоль','bean-c|kidney-can|whitebean-can|pinto-c'],['russian','горошек','peas-fro'],['russian','кукуруза','corn-can|corn-fro'],
 ['russian','цветная капуста','cauli'],['russian','подсолнечное масло',''],['russian','сливки','cream-h'],['russian','шампиньоны','mushroom'],
 ['synonym','granola',''],['synonym','scallops',''],['synonym','bell pepper','pepper-red|pepper-green'],['synonym','sweet potato','spot-bake|spot-raw'],
 ['synonym','кукурудза','corn-can|corn-fro'],['synonym','чорний хліб','bread-rye'],['synonym','whole milk','milk-32'],['synonym','skim milk','milk-0'],
 ['synonym','hard boiled egg','egg-boil'],['synonym','ground turkey','turkey-gr'],['synonym','minced turkey','turkey-gr'],['synonym','pollock','saithe-r'],
 ['forms','курячого філе',CHK],['forms','яйцями',EGG],['forms','бананом','banana'],['forms','вівсянки',OATS],['forms','картоплею',POT],
 ['forms','berries','berrymix|blueb|strawb|raspb|blackb|blueb-fro|strawb-fro|raspb-fro'],['forms','oranges','orange'],['forms','avocados','avocado'],
 ['forms','grønnsaker','veg-mix-fro'],['forms','bønner','bean-c|kidney-can|whitebean-can|pinto-c|greenbean'],
 ['order','oil olive','olive-oil'],['order','масло оливкове','olive-oil'],['order','білок яєчний','egg-white'],['order','yoghurt naturell',YOG],
 ['partial','гречк',BUCK],['partial','tun','tuna-can|tuna-r'],['partial','oliv','olive-oil|olives'],['partial','кіно','quinoa-c|quinoa-r'],
 ['norwegian','grovbrød','bread-ww'],['norwegian','kokosmelk','coconutmilk'],['norwegian','sei','saithe-r'],['norwegian','hyse','haddock-r'],
 ['norwegian','lettmelk','milk-1'],['norwegian','helmelk','milk-32'],['norwegian','kalkun',TURKEY],['norwegian','pølse',''],['norwegian','fiskekaker','']
];

/* What the screen draws for a query, in order (screen-food.js, searchDef('food').body). */
/* The rows of the two lists as the screen takes them (screen-food.js body): twelve basics, then six of the longer list or
   as many as make twelve. */
function onScreen(q){
  const a=c.baseFind(q), nb=Math.min(12,a.filter(x=>!x.more).length);let lb=nb, lm=Math.max(6,12-nb);
  return a.filter(x=>x.more?lm-->0:lb-->0);
}
function shown(q,mine){
  const m=c.foodMatches(q,mine), b=onScreen(q);
  if(!m.length&&!b.length&&q.trim().length>=3)return c.foodSuggest(q,mine.concat(c.FOOD_ALL)).foods;
  return m.slice(0,8).concat(b);
}
const id=x=>x.base||x.code;
const top3=(cat,q)=>shown(q,cat==='brand'?SHOP:[]).slice(0,3).map(id);
function rate(lines){
  const per={}, miss=[];
  lines.filter(l=>l[2]).forEach(function(l){
    const rows=top3(l[0],l[1]), hit=rows.some(r=>l[2].split('|').includes(r));
    per[l[0]]=per[l[0]]||[0,0]; per[l[0]][1]++; if(hit)per[l[0]][0]++; else miss.push(l[0]+' "'+l[1]+'" -> ['+rows.join(', ')+']');
  });
  let h=0,n=0; Object.keys(per).forEach(k=>{h+=per[k][0];n+=per[k][1]});
  return{per,miss,h,n};
}
function report(name,r){
  console.log(name+': '+r.h+'/'+r.n+' ('+Math.round(100*r.h/r.n)+' %) — '+Object.keys(r.per).map(k=>k+' '+r.per[k][0]+'/'+r.per[k][1]).join(', '));
  if(VERBOSE&&r.miss.length)console.log('  '+r.miss.join('\n  '));
}
const B=rate(BATTERY), H=rate(HELD_OUT);
report('battery',B); report('held out',H);

/* The bar: what this change reached, less a margin for a food added to the
   base that outranks another. Before it the battery stood at 79 %, and with
   the fix taken back every line below fails. */
t('the battery: at least 97 % of the queries bring the food meant into the first three rows',()=>{
  if(B.h<0.97*B.n)throw new Error(B.h+'/'+B.n+'; missed: '+B.miss.join('; '))});
t('each kind of query on its own: at least 90 % (typos, layout, Latin letters, Russian, synonyms, forms, order, brands, half words, Norwegian)',()=>{
  const low=Object.keys(B.per).filter(k=>B.per[k][0]<0.9*B.per[k][1]);
  if(low.length)throw new Error(low.map(k=>k+' '+B.per[k][0]+'/'+B.per[k][1]).join(', '))});
t('the held-out queries: at least 90 %',()=>{if(H.h<0.9*H.n)throw new Error(H.h+'/'+H.n+'; missed: '+H.miss.join('; '))});

/* Exact still comes first: the name typed whole is the first row. */
const first=q=>{const m=c.foodMatches(q,c.FOOD_BASE);return m.length?id(m[0]):null};
t('a food\'s whole name typed brings that food first ("Куряче філе, сире", "Rice, white, cooked", "Bokhvete, kokt", "Egg, scrambled")',()=>{
  const got=['Куряче філе, сире','Rice, white, cooked','Bokhvete, kokt','Egg, scrambled'].map(first);
  if(got.join()!=='chk-raw,rice-w-c,buck-c,egg-scr')throw new Error(got.join())});
t('a whole word beats a word that only begins with it: "рис" is rice, not rice cakes; "egg" eggs, not eggplant; "сир" cheese, not raw rice',()=>{
  const got=['рис','egg','сир'].map(first);
  if(got.join()!=='rice-w-c,egg-raw,cottage')throw new Error(got.join())});
t('"сир" brings a cheese first, never a raw food ("сирий" begins with "сир")',()=>{
  const rows=c.foodMatches('сир',c.FOOD_BASE).slice(0,5).map(id);
  if(!rows.every(r=>/cottage|cheddar|mozz|feta|parmesan|creamch|ricotta/.test(r)))throw new Error(rows.join())});

/* Ivan, 21 Dec: "cheese" and "ost" brought cottage cheese first, and "melk"
   put milk chocolate second. Worked out by hand: for "cheese" every cheese
   named "… cheese" scores the same and the list's order decided; cottage
   cheese is another food (data/foods.js FOOD_SEARCH.apart), so it now comes
   after every plain cheese. For "melk", "Melk 2 %" holds the word whole and
   first, "Skummet melk" whole; milk chocolate ("Melkesjokolade") is another
   food and comes after every milk. */
const rows=(q,n)=>c.foodMatches(q,c.FOOD_BASE).slice(0,n).map(id);
for(const q of ['cheese','ost'])t('"'+q+'" brings a plain cheese first, cheddar (Norvegia), and every cottage cheese after the plain ones',()=>{
  const r=rows(q,20);
  if(r[0]!=='cheddar')throw new Error(r.join());
  const lastPlain=Math.max(...r.map((x,i)=>/^(cheddar|feta|parmesan|mozz)/.test(x)?i:-1));
  const firstCott=r.findIndex(x=>/^cottage/.test(x));
  if(firstCott>=0&&firstCott<lastPlain)throw new Error(r.join());
});
t('"melk" never puts milk chocolate in the top two: semi-skimmed, then skimmed',()=>{
  const r=rows('melk',2);
  if(r.join()!=='milk-2,milk-0')throw new Error(r.join());
});

/* Nothing is offered as found that is another food. */
t('a Russian or Ukrainian word for a food the base does not have is not dropped to show another: "подсолнечное масло" shows no butter',()=>{
  const r=shown('подсолнечное масло',[]).map(id);if(r.length)throw new Error(r.join())});
t('an unknown brand is left out only in the basic foods: "tine yoghurt naturell" shows yoghurt there, and nothing of a person\'s Tine milk',()=>{
  const b=c.foodMatches('tine yoghurt naturell',c.FOOD_BASE).slice(0,3).map(id), m=c.foodMatches('tine yoghurt naturell',SHOP).map(id);
  if(!b.length||!b.every(r=>/^(yog|gy)/.test(r))||m.length)throw new Error(b.join()+' / '+m.join())});
t('a typo is not dropped as a brand: "chiken brest" still goes to "did you mean" with the correction',()=>{
  const b=c.foodMatches('chiken brest',c.FOOD_BASE);const s=c.foodSuggest('chiken brest',c.FOOD_BASE);
  if(b.length||s.fix!=='chicken breast')throw new Error(b.map(id).join()+' / '+s.fix)});
t('a word typed on the other keyboard that is a food under another name is offered as the correction: "jdtc" is "овес", oats',()=>{
  const s=c.foodSuggest('jdtc',c.FOOD_BASE);if(s.fix!=='овес'||!/^oat/.test(id(s.foods[0])))throw new Error(s.fix+' '+s.foods.map(id).join())});
t('the same query gives the same rows twice (the kept indexes change nothing)',()=>{
  const a=c.foodMatches('kylling',c.FOOD_BASE).map(id).join(), b=c.foodMatches('kylling',c.FOOD_BASE).map(id).join();
  if(a!==b||!a)throw new Error(a+' / '+b)});
t('a food renamed is found by its new name, not its old one (a kept index follows the name)',()=>{
  const x={name:'Bestemors grøt',src:'custom',per:{kcal:100,p:1,c:1,f:1}};
  const before=c.foodMatches('bestemors',[x]).length; x.name='Farmors grøt';
  const old=c.foodMatches('bestemors',[x]).length, now=c.foodMatches('farmors',[x]).length;
  if(before!==1||old!==0||now!==1)throw new Error([before,old,now].join())});

/* The same through the running app: typed into the real search field, the
   rows read in the order the screen drew them (FPICK, the screen's own list
   of what it drew). The shop and USDA are answered empty here: the rows
   checked are the phone's own, which come first. */
(async()=>{
  const {boot}=require('./probe.js');
  let P=null;
  try{P=await boot({lang:'en',seed:'none',page:{viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,serviceWorkers:'block'}})}
  catch(e){console.log('boot failed: '+e.message)}
  if(!P){fail++;console.log('FAIL the running app: no browser to boot');console.log('\n'+pass+' passed, '+fail+' failed');process.exit(1)}
  const pg=P.page;
  /* No live call leaves the machine: the shop is answered here (and the
     service worker, which page.route cannot see past, is off). */
  const outside=[];
  pg.on('request',r=>{if(/openfoodfacts|food\/usda/.test(r.url()))outside.push(r.url())});
  const routed=new Set();
  await pg.route(/openfoodfacts/,r=>(routed.add(r.request().url()),r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({hits:[],products:[]})})));
  await pg.route(/food\/usda/,r=>(routed.add(r.request().url()),r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({foods:[]})})));
  await pg.evaluate(()=>{NAV=[];setTab('food');render();openSearch('food')});
  await P.settled();
  if(!(await pg.evaluate(()=>NAV.length&&NAV[NAV.length-1].screen==='search'&&SEARCH_ID==='food'&&!!document.querySelector('#sq'))))
    throw new Error('ASSUMPTION BROKEN — the food search did not open');
  async function typed(q){
    await pg.fill('#sq','');await pg.type('#sq',q);await P.settled();
    return pg.evaluate(()=>({rows:FPICK.slice(0,3).map(x=>x.base||x.code),fix:(document.querySelector('.fsugq')||{}).textContent||''}));
  }
  const E=[['курица',CHKALL],['tvorog',COTT],['kylling',CHKALL],['yoghurt',YOG],['яєчко',EGG],['tine lettmelk','milk-1']];
  for(const [q,want] of E){
    const r=await typed(q);
    t('typed into the app: "'+q+'" shows the food meant in the first three rows',()=>{
      if(!r.rows.some(x=>want.split('|').includes(x)))throw new Error('rows '+r.rows.join(', '))});
  }
  const s=await typed('jdtc');
  t('typed into the app: "jdtc" offers "овес" as the correction, with oats under it',()=>{
    if(s.fix.trim()!=='овес'||!/^oat/.test(s.rows[0]||''))throw new Error(JSON.stringify(s))});
  const e=await typed('Rice, white, cooked');
  t('typed into the app: a whole name brings that food first',()=>{if(e.rows[0]!=='rice-w-c')throw new Error(e.rows.join())});
  await pg.waitForTimeout(800);
  t('every shop request was answered by the recording, none went out',()=>{
    const fetched=outside.filter(u=>!routed.has(u));if(fetched.length)throw new Error(fetched.join(', '))});
  t('the page raised no error',()=>{if(P.errors&&P.errors.length)throw new Error(P.errors.join(' | '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
