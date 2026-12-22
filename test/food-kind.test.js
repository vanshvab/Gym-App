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
['domain/food-kind.js','data/foods.js','domain/food-base.js'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8').replace(/^(const|let) /gm,'var '),ctx));
const K=ctx.foodKind;

/* kind → names: English, Ukrainian (with a plural or case), Norwegian. */
const TABLE={
  'banana':['Banana','Банан','Банани','Banan','Bananer'],
  'red-apple':['Apple','Яблуко','Яблука','Eple','Epler'],
  /* Ivan, 22 Dec: «лимон і лайм, там різниці майже немає»; a food that shared
     another food's picture has its own now, so its names moved to it */
  'orange':['Orange','Апельсин','Appelsin'],
  'tangerine':['Mandarin','Мандарини','Mandariner','Clementines'],
  'grapefruit':['Grapefruit','Грейпфрут','Грейпфрути'],
  'pomelo':['Pomelo','Помело','Помела','Помело, сире'],
  'lemon':['Lemon','Лимон','Sitron'],
  'lime':['Lime','Лайм','Лайми','Limes'],
  'green-apple':['Green apple','Зелене яблуко','Яблуко зелене','Granny Smith','Grønt eple'],
  'apricot':['Apricot','Абрикоси','Aprikos'],
  'blackberry':['Blackberries','Ожина','Bjørnebær'],
  'dates':['Dates','Фініки','Dadler'],
  'raisins':['Raisins','Родзинки','Rosiner'],
  'tomato-cherry':['Cherry tomatoes','Помідори чері','Cherrytomater'],
  'can-tomato':['Canned tomatoes','Томатна паста','Hakkede tomater'],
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
  'egg':['Egg','Яйця','Яйце, сире','Egg, whole, raw'],
  'egg-boiled':['Egg, boiled','Egg, hard-boiled','Яйце варене','Kokt egg'],
  'egg-fried':['Fried egg','Яєчня','Яйце, смажене','Speilegg'],
  'omelette':['Omelette','Омлет','Eggerøre'],
  'egg-white':['Egg white, raw','Яєчний білок','Eggehvite'],
  'egg-yolk':['Egg yolk','Яєчний жовток','Eggeplomme'],
  'eggplant':['Eggplant','Баклажан','Aubergine'],
  'yogurt-cup':['Greek yoghurt','Йогурт грецький','Yoghurt naturell'],
  'cheese-wedge':['Cheddar cheese','Сир твердий','Ost','Norvegia'],
  'mozzarella':['Mozzarella','Моцарела'],
  'feta':['Feta cheese','Сир фета','Бринза','Fetaost'],
  'parmesan':['Parmesan cheese','Пармезан','Parmesan'],
  'ricotta':['Ricotta','Рікота'],
  'brunost':['Brown cheese (brunost)','Brunost'],
  'butter':['Butter','Масло вершкове','Вершкове масло','Smør'],
  'poultry-leg':['Chicken thigh','Куряче стегно','Курка','Kylling'],
  'chicken-breast':['Chicken breast, raw','Куряче філе, сире','Kyllingfilet'],
  'chicken-grilled':['Chicken breast, cooked','Куряче філе, готове','Курка гриль','Grillet kylling'],
  'turkey':['Turkey breast','Індичка','Kalkun'],
  'liver':['Chicken liver','Печінка куряча','Leverpostei'],
  'fish':['Salmon','Лосось','Laks','Ørret','Риба'],
  'shrimp':['Shrimp','Креветки','Reker'],
  'cut-of-meat':['Beef','Яловичина','Biff'],
  'mince':['Beef mince','Ground beef 90% lean, raw','Фарш яловичий','Kjøttdeig av storfe'],
  'pork':['Pork tenderloin','Свиняча вирізка, готова','Свинина','Svinekjøtt'],
  'ham':['Ham, sliced','Шинка нарізана','Kokt skinke'],
  'bacon':['Bacon','Бекон','Bacon'],
  'spaghetti':['Spaghetti','Макарони','Спагеті','Pasta'],
  'cooked-rice':['White rice, cooked','Рис білий, варений','Рис','Ris','Basmati'],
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
  'beans':['Beans','Квасоля','Bønner'],
  'chickpeas':['Chickpeas','Нут','Kikerter'],
  'lentils':['Lentils','Сочевиця','Linser'],
  'hummus':['Hummus','Хумус'],
  'peanuts':['Peanuts','Арахіс','Peanøtter'],
  'almonds':['Almonds','Мигдаль','Mandler'],
  'walnuts':['Walnuts','Волоські горіхи','Valnøtter'],
  'cashews':['Cashews','Кешʼю','Кешью','Cashewnøtter'],
  'hazelnuts':['Hazelnuts','Фундук','Hasselnøtter'],
  'nuts':['Mixed nuts','Горіхи','Nøtter'],
  'chocolate-bar':['Milk chocolate','Шоколад','Sjokolade'],
  'cookie':['Cookies','Печиво','Kjeks'],
  'soft-ice-cream':['Ice cream','Морозиво','Iskrem'],
  'honey-pot':['Honey','Мед','Honning'],
  'milk-carton':['Milk','Молоко','Молоко 2,5%','Молока','Melk','Lettmelk','Mjølk'],
  'milk-plant':['Almond milk','Вівсяне молоко','Соєве молоко','Havremelk'],
  'kefir':['Kefir','Кефір','Ряжанка','Kefir'],
  'juice-bottle':['Multivitamin juice','Сік мультифруктовий','Fruktdrikk med spirulinaekstrakt','Напій фруктовий'],
  'coffee-togo':['Coffee to go','Кава з собою','Latte to go'],
  /* Ivan, 8 Dec: each drink its own picture */
  'tea':['Green tea','Чай зелений','Чай','Grønn te'],
  'espresso':['Espresso','Еспресо','Ristretto'],
  'espresso-double':['Double espresso','Подвійний еспресо','Dobbel espresso'],
  'cappuccino':['Cappuccino','Капучино'],
  'latte':['Latte','Лате','Caffe latte'],
  'iced-coffee':['Iced coffee','Айс лате','Iskaffe'],
  'americano':['Coffee','Americano','Кава','Американо','Kaffe','Filterkaffe'],
  'americano-milk':['Coffee with milk','Американо з молоком','Кава з молоком','Kaffe med melk'],
  'cocoa':['Hot chocolate','Cocoa','Какао','Kakao'],
  'matcha':['Matcha','Матча'],
  'matcha-latte':['Matcha latte','Матча лате','Лате з матчею'],
  'beer-mug':['Beer','Пиво','Øl','Clausthaler','Alkoholfritt øl'],
  'bottle-water':['Water','Вода','Vann'],
  'steaming-bowl':['Chicken soup','Суп','Юшка','Suppe','Fiskesuppe'],
  /* Ivan, 8 Dec: "немає іконки сиру Філадельфія чи молока" and the
     Ukrainian and Norwegian table — our own drawings, data/food-icons.js */
  'borscht':['Borscht','Борщ','Борщ червоний','Borsjtsj'],
  'varenyky':['Pierogi','Вареники з картоплею','Вареник','Vareniki'],
  'pelmeni':['Pelmeni','Пельмені','Пельменів'],
  'holubtsi':['Cabbage rolls','Голубці','Голубців','Kålruletter'],
  'nalysnyky':['Crepes','Налисники з сиром','Налисник'],
  'syrnyky':['Syrniki','Сирники','Сирників'],
  'deruny':['Potato pancakes','Деруни','Дерунів','Potetkaker'],
  'cutlet':['Meatballs','Котлети курячі','Котлета','Тефтелі','Kjøttkaker','Kjøttboller','Karbonader'],
  'fish-cakes':['Fish cakes','Рибні котлети','Fiskekaker','Fiskeboller'],
  'gratin':['Gratin','Запіканка','Fiskegrateng','Lasagne'],
  'skewer':['Skewer','Шашлик','Шашлик свинячий','Grillspyd'],
  'skewer-chicken':['Chicken skewer','Шашлик з курки','Курячий шашлик','Kyllingspyd'],
  'skewer-veg':['Grilled vegetables','Овочі гриль','Grillgrønnsaker'],
  /* Ivan, 8 Dec: "соки, шашлики, салати" */
  'juice-orange':['Orange juice','Апельсиновий сік','Сік апельсиновий','Appelsinjuice'],
  'juice-apple':['Apple juice','Яблучний сік','Сік яблучний','Eplejuice'],
  'juice-tomato':['Tomato juice','Томатний сік','Сік томатний','Tomatjuice'],
  'juice-berry':['Cranberry juice','Морс журавлиний','Вишневий сік','Tranebærjuice'],
  'compote':['Compote','Компот','Узвар','Kompott'],
  'salad-olivier':['Olivier salad','Олів’є','Салат олів’є','Potetsalat','Rekesalat'],
  'salad-vinaigrette':['Beetroot salad','Вінегрет','Буряковий салат','Rødbetsalat'],
  'salad-shuba':['Herring under a fur coat','Оселедець під шубою','Шуба'],
  'salad-greek':['Greek salad','Грецький салат','Овочевий салат','Gresk salat'],
  'salad-caesar':['Caesar salad','Салат Цезар','Цезар з куркою','Kyllingsalat'],
  'salad-coleslaw':['Coleslaw','Капустяний салат','Морква по-корейськи','Kålsalat'],
  'salo':['Salo','Сало','Spekk'],
  'sausage':['Sausages','Сосиски молочні','Сардельки','Grillpølser','Wienerpølse'],
  'stuffed-flatbread':['Khachapuri','Хачапурі','Чебурек'],
  'shawarma':['Shawarma','Шаурма','Шаверма','Gyros'],
  'kebab':['Kebab','Кебаб','Kebab i pita','Döner'],
  'bonbon':['Sweets','Цукерки','Цукерка','Шоколадні цукерки','Godteri'],
  'sushi-rolls':['California roll','Роли Філадельфія','Рол','Maki'],
  'buckwheat':['Buckwheat','Гречка','Гречана каша','Bokhvete'],
  'millet':['Millet','Пшоно','Пшоняна каша','Hirse'],
  'bulgur':['Bulgur','Булгур'],
  'couscous':['Couscous','Кускус'],
  'quinoa':['Quinoa','Кіноа'],
  'barley':['Pearl barley','Перлова крупа','Ячна каша','Byggryn'],
  'semolina':['Semolina','Манна каша','Манка','Semulje'],
  'polenta':['Polenta','Кукурудзяна каша','Банош'],
  'white-fish':['Cod','Тріска','Хек','Минтай','Torsk','Seifilet','Hyse'],
  'tuna-steak':['Tuna steak','Стейк тунця','Філе тунця','Tunfisk loin'],
  'fish-silver':['Herring','Оселедець','Sild'],
  'mackerel':['Mackerel','Скумбрія','Makrell'],
  'veal':['Veal','Телятина','Kalvekjøtt'],
  'kovbasa':['Salami','Ковбаса','Ковбаса копчена','Servelat'],
  'seeds':['Sunflower seeds','Насіння соняшнику','Solsikkefrø'],
  'pumpkin-seeds':['Pumpkin seeds','Гарбузове насіння','Gresskarkjerner'],
  'chia':['Chia','Насіння чіа','Chiafrø'],
  'dried-fruit':['Dried fruit','Курага','Чорнослив','Tørket frukt'],
  'plum':['Plum','Слива','Сливи','Plomme'],
  'pomegranate':['Pomegranate','Гранат','Granateple'],
  'fig':['Fig','Інжир','Fiken'],
  'persimmon':['Persimmon','Хурма','Kaki'],
  'raspberry':['Raspberries','Малина','Bringebær'],
  'currant':['Blackcurrant','Смородина','Solbær','Rips'],
  'gooseberry':['Gooseberries','Аґрус','Stikkelsbær'],
  'cranberry':['Cranberries','Журавлина','Брусниця','Tyttebær'],
  'pumpkin':['Pumpkin','Гарбуз','Gresskar'],
  'beetroot':['Beetroot','Буряк','Буряки','Rødbete'],
  'radish':['Radish','Редиска','Reddik'],
  'cabbage':['Cabbage','Капуста','Капуста білокачанна','Hodekål','Kål'],
  'asparagus':['Asparagus','Спаржа','Asparges'],
  'zucchini':['Zucchini','Кабачок','Кабачки','Squash'],
  'celery':['Celery','Селера','Selleri'],
  'green-beans':['Green beans','Квасоля стручкова','Aspargesbønner'],
  'cream-cheese':['Philadelphia Light','Cream cheese','Вершковий сир','Kremost','Smøreost'],
  'sour-cream':['Sour cream','Сметана 15%','Сметани','Lettrømme'],
  'cottage-cheese':['Cottage cheese','Сир кисломолочний 5%','Творог','Hytteost'],
  'cream-carton':['Whipping cream','Вершки 10%','Kremfløte','Matfløte'],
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
/* Ivan, 21 Dec: the oatmeal on his list showed a water bottle — the base
   food's English name is "Oatmeal, cooked with water", and the water rule
   came first. What a food is cooked in or made with names it only when the
   words before "with", "in", "на" or the first comma name nothing. */
t('the oatmeal shows a bowl, not a water bottle: "Oatmeal, cooked with water" in all three of its names',()=>{
  const got=['Oatmeal, cooked with water','Вівсянка на воді, зварена','Havregrøt, kokt på vann','Oatmeal with milk'].map(K);
  if(got.some(k=>k!=='bowl-with-spoon'))throw new Error(got.join());
});
t('the base\'s own oatmeal row: its picture is the bowl',()=>{
  const o=ctx.FOOD_BASE.find(x=>x.base==='oats-c');
  if(!o||K(o.en)!=='bowl-with-spoon')throw new Error(o&&K(o.en));
});
t('"Greek yogurt, whole milk" is a yoghurt, not a carton of milk',()=>{if(K('Greek yogurt, whole milk')!=='yogurt-cup')throw new Error(K('Greek yogurt, whole milk'))});
t('what is itself the drink keeps its picture: water with bubbles, coffee with milk, tuna in water, a whole milk',()=>{
  const want={'Vann med kullsyre':'bottle-water','Mineral water with lemon':'bottle-water','Coffee with milk':'americano-milk',
    'Kaffe med melk':'americano-milk','Tuna, canned in water':'can-tuna','Milk, whole':'milk-carton','Melk med sjokoladesmak':'milk-carton'};
  const bad=Object.keys(want).filter(n=>K(n)!==want[n]).map(n=>n+' -> '+K(n));
  if(bad.length)throw new Error(bad.join('; '));
});
t('a name that is no food at all still gets the plate (the rules do not catch everything)',()=>{
  if(K('Xyzzy 42')!=='fork-and-knife')throw new Error(K('Xyzzy 42'));
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
