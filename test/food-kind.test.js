/* OVERHUMAN — every kind of food gets its picture in every language

   Ivan, 7 Dec: "Немає картинки банана" — "Банан, 80 г" showed the plate,
   because the banana rule was Latin only. And "Bama · Fruktdrikk med
   spirulinaekstrakt" (a juice drink) got the plate too. Names arrive in
   English (USDA, OFF), Ukrainian (our base, his own foods) and Norwegian
   (shop packets), in singular, plural and the case a packet uses, so each
   kind below is checked in all three, written by hand from how the word is
   actually spelt — not read off the rules.

     node test/food-kind.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
const ctx={};vm.createContext(ctx);
['domain/food-kind.js','domain/food-base.js'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8').replace(/^(const|let) /gm,'var '),ctx));
const K=ctx.foodKind;

/* kind → names: English, Ukrainian (with a plural or case), Norwegian. */
const TABLE={
  'banana':['Banana','Банан','Банани','Banan','Bananer'],
  'red-apple':['Apple','Яблуко','Яблука','Eple','Epler'],
  'tangerine':['Orange','Апельсин','Мандарини','Appelsin','Mandariner'],
  'lemon':['Lemon','Лимон','Sitron'],
  'grapes':['Grapes','Виноград','Druer'],
  'strawberry':['Strawberries','Полуниця','Jordbær'],
  'blueberries':['Blueberries','Чорниця','Blåbær'],
  'pear':['Pear','Груша','Pære'],
  'peach':['Peach','Персик','Fersken'],
  'cherries':['Cherries','Вишні','Kirsebær'],
  'watermelon':['Watermelon','Кавун','Vannmelon'],
  'pineapple':['Pineapple','Ананас','Ananas'],
  'mango':['Mango','Манго','Mango'],
  'kiwi-fruit':['Kiwi','Ківі','Kiwi'],
  'avocado':['Avocado','Авокадо','Avokado'],
  'egg':['Egg, boiled','Яйце варене','Яйця','Яєчний білок','Egg','Eggehvite'],
  'yogurt-cup':['Greek yoghurt','Йогурт грецький','Yoghurt naturell'],
  'cheese-wedge':['Cheddar cheese','Сир твердий','Моцарела','Mozzarella','Ost','Norvegia'],
  'butter':['Butter','Масло вершкове','Smør'],
  'poultry-leg':['Chicken breast, raw','Куряче філе, сире','Куряче стегно','Курка','Kyllingfilet','Kalkun'],
  'fish':['Salmon','Лосось','Laks','Torsk','Риба'],
  'shrimp':['Shrimp','Креветки','Reker'],
  'cut-of-meat':['Beef mince','Яловичина','Свиняча вирізка, готова','Свинина','Kjøttdeig av storfe','Svinekjøtt'],
  'bacon':['Bacon','Бекон','Bacon'],
  'spaghetti':['Spaghetti','Макарони','Спагеті','Pasta'],
  'cooked-rice':['White rice, cooked','Рис білий, варений','Гречка','Ris','Bokhvete'],
  'bowl-with-spoon':['Oats','Вівсянка','Вівсяні пластівці','Havregryn'],
  'bread':['Bread','Хліб','Brød','Grovbrød'],
  'pizza':['Pizza','Піца','Pizza'],
  'hamburger':['Hamburger','Бургер','Husetsburger'],
  'pancakes':['Pancakes','Млинці','Pannekaker'],
  'potato':['Potato','Картопля','Poteter'],
  'roasted-sweet-potato':['Sweet potato','Батат','Søtpotet'],
  'carrot':['Carrot','Морква','Gulrot','Gulrøtter'],
  'tomato':['Tomato','Помідор','Помідори','Tomat','Tomater'],
  'cucumber':['Cucumber','Огірок','Огірки','Agurk'],
  'broccoli':['Broccoli','Броколі','Brokkoli'],
  'onion':['Onion','Цибуля','Løk'],
  'garlic':['Garlic','Часник','Hvitløk'],
  'mushroom':['Mushrooms','Гриби','Sopp'],
  'bell-pepper':['Bell pepper','Перець болгарський','Paprika'],
  'beans':['Beans','Квасоля','Bønner','Нут','Kikerter'],
  'peanuts':['Peanuts','Арахіс','Горіхи','Peanøtter','Mandler'],
  'chocolate-bar':['Milk chocolate','Шоколад','Sjokolade'],
  'cookie':['Cookies','Печиво','Kjeks'],
  'soft-ice-cream':['Ice cream','Морозиво','Iskrem'],
  'honey-pot':['Honey','Мед','Honning'],
  'milk-carton':['Milk','Молоко','Melk','Lettmelk'],
  'glass-of-milk':['Kefir','Кефір','Kefir'],
  'juice-bottle':['Orange juice','Сік апельсиновий','Appelsinjuice','Fruktdrikk med spirulinaekstrakt','Напій фруктовий'],
  'coffee-togo':['Coffee','Кава','Kaffe'],
  'teacup-without-handle':['Green tea','Чай зелений','Grønn te'],
  'beer-mug':['Beer','Пиво','Øl','Clausthaler','Alkoholfritt øl'],
  'bottle-water':['Water','Вода','Vann'],
  'steaming-bowl':['Chicken soup','Суп','Борщ','Suppe'],
  'green-salad':['Salad','Салат','Salat'],
  'oil-bottle':['Olive oil','Олія оливкова','Olivenolje'],
  'olive':['Olives','Оливки','Oliven'],
};
t('every kind reads its picture in English, Ukrainian and Norwegian (singular, plural, case)',()=>{
  const bad=[];
  for(const k in TABLE)TABLE[k].forEach(n=>{const g=K(n);if(g!==k)bad.push(n+' → '+g+' (want '+k+')')});
  if(bad.length)throw new Error(bad.length+' wrong:\n    '+bad.join('\n    '));
});
t('no food in the app\'s own base gets the plate, in either of its names',()=>{
  const bad=[];
  (ctx.FOOD_BASE||[]).forEach(x=>['name','en'].forEach(f=>{if(x[f]&&K(x[f])==='fork-and-knife')bad.push(x[f])}));
  if(bad.length)throw new Error(bad.join(' | '));
});
t('a name that is no food at all still gets the plate (the rules do not catch everything)',()=>{
  if(K('Xyzzy 42')!=='fork-and-knife')throw new Error(K('Xyzzy 42'));
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
