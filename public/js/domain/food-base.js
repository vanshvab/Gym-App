/* OVERHUMAN — the foods every lifter eats, ready without a database
   Rice cooked and raw, eggs boiled and fried, chicken breast raw and roasted:
   the generic foods a scanner can never find because they have no barcode,
   and that a shop database only has as somebody's branded packet. MacroFactor
   answers "варений рис" with a generic entry; this is that list.

   Every figure is per 100 g from the USDA SR Legacy tables (the dataset
   MacroFactor's generic foods come from), rounded to one decimal. The `q`
   field is the USDA description: the detail screen looks it up to show the
   full profile — fibre, amino acids, vitamins, minerals — which is not
   copied here because it would be a second copy of USDA to keep right.

   `u` is the household units a person actually counts in, with grams each:
   an egg, a cup, a tablespoon, a ml. Cooked and raw are separate foods, never
   one food with a toggle: the same 100 g of rice is 130 kcal cooked and 365
   raw, and logging one as the other is the most common error in a food log.

   Names: uk, en, no — matched by foodMatches() in any order, diacritics
   folded, so "рис варений", "varenyi" won't match but "cooked rice",
   "ris kokt" and "рис" all do. Extra words in `k` catch the other ways
   people say it.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/
const U_EGG_L={n:'шт (велике)',g:50};
/* Section rows ('#key','name') set the category of the foods under them. */
const FOOD_CATS=[];let FOOD_CAT='';
const FOOD_BASE=[
  ['#grain','Крупи й хліб'],
  ['rice-w-c','Рис білий, варений','Rice, white, cooked','Ris, hvit, kokt','відварений готовий',130,2.7,28.2,0.3,[{n:'склянка',g:158}],'Rice, white, long-grain, regular, enriched, cooked'],
  ['rice-w-r','Рис білий, сухий','Rice, white, raw','Ris, hvit, rå','сирий крупа',365,7.1,80,0.7,[{n:'ст. л.',g:12}],'Rice, white, long-grain, regular, raw, enriched'],
  ['rice-b-c','Рис бурий, варений','Rice, brown, cooked','Ris, brun, kokt','коричневий нешліфований',123,2.7,25.6,1,[{n:'склянка',g:195}],'Rice, brown, long-grain, cooked'],
  ['buck-c','Гречка, варена','Buckwheat groats, cooked','Bokhvete, kokt','гречана каша',92,3.4,19.9,0.6,[{n:'склянка',g:168}],'Buckwheat groats, roasted, cooked'],
  ['buck-r','Гречка, суха','Buckwheat groats, raw','Bokhvete, rå','крупа',346,11.7,74.9,2.7,[{n:'ст. л.',g:12}],'Buckwheat groats, roasted, dry'],
  ['oats-r','Вівсяні пластівці, сухі','Oats, rolled, dry','Havregryn','геркулес вівсянка',379,13.2,67.7,6.5,[{n:'склянка',g:81},{n:'ст. л.',g:5}],'Oats'],
  ['oats-c','Вівсянка на воді, зварена','Oatmeal, cooked with water','Havregrøt, kokt på vann','каша',71,2.5,12,1.5,[{n:'склянка',g:234}],'Cereals, oats, regular and quick, not fortified, dry'],
  ['pasta-c','Макарони, варені','Pasta, cooked','Pasta, kokt','спагеті паста',158,5.8,30.9,0.9,[{n:'склянка',g:140}],'Pasta, cooked, enriched, without added salt'],
  ['pasta-r','Макарони, сухі','Pasta, dry','Pasta, tørr','спагеті паста',371,13,74.7,1.5,[],'Pasta, dry, enriched'],
  ['quinoa-c','Кіноа, варена','Quinoa, cooked','Quinoa, kokt','',120,4.4,21.3,1.9,[{n:'склянка',g:185}],'Quinoa, cooked'],
  ['bulgur-c','Булгур, варений','Bulgur, cooked','Bulgur, kokt','',83,3.1,18.6,0.2,[{n:'склянка',g:182}],'Bulgur, cooked'],
  ['cous-c','Кускус, варений','Couscous, cooked','Couscous, kokt','',112,3.8,23.2,0.2,[{n:'склянка',g:157}],'Couscous, cooked'],
  ['millet-c','Пшоно, варене','Millet, cooked','Hirse, kokt','пшенична каша',119,3.5,23.7,1,[{n:'склянка',g:174}],'Millet, cooked'],
  ['bread-ww','Хліб цільнозерновий','Bread, whole-wheat','Grovbrød','житній',247,13,41.3,3.4,[{n:'скибка',g:32}],'Bread, whole-wheat, commercially prepared'],
  ['bread-w','Хліб білий','Bread, white','Loff, hvitt brød','батон',266,7.6,50.6,3.3,[{n:'скибка',g:25}],'Bread, white, commercially prepared'],
  ['ricecake','Рисові хлібці','Rice cakes','Riskaker','галети',387,8.2,81.5,2.8,[{n:'шт',g:9}],'Snacks, rice cakes, brown rice, plain'],
  ['#potato','Картопля'],
  ['pot-boil','Картопля, варена','Potato, boiled','Potet, kokt','відварна',87,1.9,20.1,0.1,[{n:'шт (середня)',g:136}],'Potatoes, boiled, cooked in skin, flesh, without salt'],
  ['pot-bake','Картопля, запечена','Potato, baked','Potet, bakt','печена',93,2.5,21.2,0.1,[{n:'шт (середня)',g:173}],'Potatoes, baked, flesh and skin, without salt'],
  ['spot-bake','Батат, запечений','Sweet potato, baked','Søtpotet, bakt','солодка картопля',90,2,20.7,0.2,[{n:'шт',g:114}],'Sweet potato, cooked, baked in skin, flesh, without salt'],
  ['#egg','Яйця'],
  ['egg-raw','Яйце, сире','Egg, whole, raw','Egg, rått','куряче',143,12.6,0.7,9.5,[U_EGG_L,{n:'шт (середнє)',g:44}],'Egg, whole, raw, fresh'],
  ['egg-boil','Яйце, варене','Egg, hard-boiled','Egg, kokt','круто зварене відварне',155,12.6,1.1,10.6,[U_EGG_L,{n:'шт (середнє)',g:44}],'Egg, whole, cooked, hard-boiled'],
  ['egg-fry','Яйце, смажене','Egg, fried','Egg, stekt','яєчня глазунья',196,13.6,0.8,14.8,[{n:'шт',g:46}],'Egg, whole, cooked, fried'],
  ['egg-scr','Омлет / яєчня-бовтанка','Egg, scrambled','Eggerøre','скрембл omelette omelet omelett',149,10,1.6,11,[{n:'з 1 яйця',g:61}],'Egg, whole, cooked, scrambled'],
  ['egg-white','Яєчний білок','Egg white, raw','Eggehvite','білки',52,10.9,0.7,0.2,[{n:'з 1 яйця',g:33}],'Egg, white, raw, fresh'],
  ['#meat','Мʼясо й риба'],
  ['chk-raw','Куряче філе, сире','Chicken breast, raw','Kyllingfilet, rå','грудка курка курятина',120,22.5,0,2.6,[],'Chicken, broiler or fryers, breast, skinless, boneless, meat only, raw'],
  ['chk-cook','Куряче філе, готове','Chicken breast, cooked','Kyllingfilet, stekt','грудка запечена смажена варена курка курятина',165,31,0,3.6,[],'Chicken, broilers or fryers, breast, meat only, cooked, roasted'],
  ['chk-thigh','Куряче стегно, готове','Chicken thigh, cooked','Kyllinglår, stekt','без шкіри курка',209,26,0,10.9,[{n:'шт',g:52}],'Chicken, broilers or fryers, thigh, meat only, cooked, roasted'],
  ['turkey-c','Індичка, грудка, готова','Turkey breast, cooked','Kalkunbryst, stekt','філе',147,30.1,0,2.1,[],'Turkey, all classes, breast, meat only, cooked, roasted'],
  ['beef90-r','Фарш яловичий 10%, сирий','Ground beef 90% lean, raw','Kjøttdeig storfe 10%, rå','',176,20,0,10,[],'Beef, ground, 90% lean meat / 10% fat, raw'],
  ['beef90-c','Фарш яловичий 10%, готовий','Ground beef 90% lean, cooked','Kjøttdeig storfe 10%, stekt','',217,26.1,0,11.7,[],'Beef, ground, 90% lean meat / 10% fat, crumbles, cooked, pan-browned'],
  ['pork-tend','Свиняча вирізка, готова','Pork tenderloin, cooked','Svinefilet, stekt','',143,26.2,0,3.5,[],'Pork, fresh, loin, tenderloin, separable lean only, cooked, roasted'],
  ['salmon-r','Лосось, сирий','Salmon, raw','Laks, rå','сьомга',208,20.4,0,13.4,[],'Fish, salmon, Atlantic, farmed, raw'],
  ['salmon-c','Лосось, готовий','Salmon, cooked','Laks, stekt','сьомга запечена',206,22.1,0,12.4,[],'Fish, salmon, Atlantic, farmed, cooked, dry heat'],
  ['cod-r','Тріска, сира','Cod, raw','Torsk, rå','риба',82,17.8,0,0.7,[],'Fish, cod, Atlantic, raw'],
  ['cod-c','Тріска, готова','Cod, cooked','Torsk, kokt','риба',105,22.8,0,0.9,[],'Fish, cod, Atlantic, cooked, dry heat'],
  ['tuna-can','Тунець консервований у воді','Tuna, canned in water','Tunfisk i vann','консерва',116,25.5,0,0.8,[{n:'банка (злитий)',g:112}],'Fish, tuna, light, canned in water, drained solids'],
  ['shrimp-c','Креветки, варені','Shrimp, cooked','Reker, kokte','',99,24,0.2,0.3,[],'Crustaceans, shrimp, cooked'],
  ['#dairy','Молочне'],
  ['milk-32','Молоко 3,2%','Milk, whole','Helmelk','',61,3.2,4.8,3.3,[{n:'мл',g:1.03},{n:'склянка',g:244}],'Milk, whole, 3.25% milkfat, with added vitamin D'],
  ['milk-1','Молоко 1%','Milk, 1% fat','Lettmelk','нежирне',42,3.4,5,1,[{n:'мл',g:1.03},{n:'склянка',g:244}],'Milk, lowfat, fluid, 1% milkfat, with added vitamin A and vitamin D'],
  ['milk-0','Молоко знежирене','Milk, skim','Skummet melk','0%',34,3.4,5,0.1,[{n:'мл',g:1.03},{n:'склянка',g:245}],'Milk, nonfat, fluid, with added vitamin A and vitamin D (fat free or skim)'],
  ['gy-0','Грецький йогурт 0%','Greek yogurt, nonfat','Gresk yoghurt 0%','',59,10.2,3.6,0.4,[{n:'стакан',g:170}],'Yogurt, Greek, plain, nonfat'],
  ['gy-full','Грецький йогурт класичний','Greek yogurt, whole milk','Gresk yoghurt','',97,9,4,5,[{n:'стакан',g:170}],'Yogurt, Greek, plain, whole milk'],
  ['cottage','Сир кисломолочний 2%','Cottage cheese 2%','Cottage cheese','творог зернистий',81,10.5,4.8,2.3,[{n:'склянка',g:226}],'Cheese, cottage, lowfat, 2% milkfat'],
  ['cheddar','Сир твердий (чедер)','Cheddar cheese','Cheddar','',403,24.9,1.3,33.1,[{n:'скибка',g:21}],'Cheese, cheddar'],
  ['mozz','Моцарела','Mozzarella','Mozzarella','',300,22.2,2.2,22.4,[],'Cheese, mozzarella, whole milk'],
  ['#veg','Фрукти й овочі'],
  ['banana','Банан','Banana','Banan','',89,1.1,22.8,0.3,[{n:'шт (середній)',g:118}],'Bananas, raw'],
  ['apple','Яблуко','Apple','Eple','',52,0.3,13.8,0.2,[{n:'шт (середнє)',g:182}],'Apples, raw, with skin'],
  ['orange','Апельсин','Orange','Appelsin','',47,0.9,11.8,0.1,[{n:'шт',g:131}],'Oranges, raw, all commercial varieties'],
  ['blueb','Чорниці','Blueberries','Blåbær','лохина',57,0.7,14.5,0.3,[{n:'склянка',g:148}],'Blueberries, raw'],
  ['strawb','Полуниці','Strawberries','Jordbær','клубніка',32,0.7,7.7,0.3,[{n:'склянка',g:152}],'Strawberries, raw'],
  ['avocado','Авокадо','Avocado','Avokado','',160,2,8.5,14.7,[{n:'шт',g:150}],'Avocados, raw, all commercial varieties'],
  ['broc','Броколі, варена','Broccoli, boiled','Brokkoli, kokt','',35,2.4,7.2,0.4,[{n:'склянка',g:156}],'Broccoli, cooked, boiled, drained, without salt'],
  ['spinach','Шпинат','Spinach, raw','Spinat','',23,2.9,3.6,0.4,[{n:'склянка',g:30}],'Spinach, raw'],
  ['tomato','Помідор','Tomato','Tomat','томат',18,0.9,3.9,0.2,[{n:'шт',g:123}],'Tomatoes, red, ripe, raw, year round average'],
  ['cucumber','Огірок','Cucumber','Agurk','',15,0.7,3.6,0.1,[{n:'шт',g:300}],'Cucumber, with peel, raw'],
  ['carrot','Морква','Carrot','Gulrot','',41,0.9,9.6,0.2,[{n:'шт',g:61}],'Carrots, raw'],
  ['#legume','Бобові'],
  ['lentil-c','Сочевиця, варена','Lentils, boiled','Linser, kokte','',116,9,20.1,0.4,[{n:'склянка',g:198}],'Lentils, mature seeds, cooked, boiled, without salt'],
  ['chick-c','Нут, варений','Chickpeas, boiled','Kikerter, kokte','',164,8.9,27.4,2.6,[{n:'склянка',g:164}],'Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, without salt'],
  ['bean-c','Квасоля чорна, варена','Black beans, boiled','Svarte bønner, kokte','',132,8.9,23.7,0.5,[{n:'склянка',g:172}],'Beans, black, mature seeds, cooked, boiled, without salt'],
  ['tofu','Тофу твердий','Tofu, firm','Tofu','',144,17.3,2.8,8.7,[],'Tofu, firm, prepared with calcium sulfate and magnesium chloride (nigari)'],
  ['#fat','Жири, горіхи, солодке'],
  ['pb','Арахісова паста','Peanut butter','Peanøttsmør','',588,25.1,20,50,[{n:'ст. л.',g:16}],'Peanut butter, smooth style, without salt'],
  ['almond','Мигдаль','Almonds','Mandler','горіхи',579,21.2,21.6,49.9,[{n:'жменя',g:28}],'Nuts, almonds'],
  ['walnut','Волоські горіхи','Walnuts','Valnøtter','горіх',654,15.2,13.7,65.2,[{n:'жменя',g:28}],'Nuts, walnuts, english'],
  ['olive-oil','Олія оливкова','Olive oil','Olivenolje','',884,0,0,100,[{n:'ст. л.',g:13.5},{n:'ч. л.',g:4.5},{n:'мл',g:0.91}],'Oil, olive, salad or cooking'],
  ['butter','Масло вершкове','Butter','Smør','',717,0.9,0.1,81.1,[{n:'ч. л.',g:5}],'Butter, salted'],
  ['honey','Мед','Honey','Honning','',304,0.3,82.4,0,[{n:'ч. л.',g:7},{n:'ст. л.',g:21}],'Honey'],
  ['sugar','Цукор','Sugar','Sukker','',387,0,100,0,[{n:'ч. л.',g:4}],'Sugars, granulated'],
  ['darkchoc','Чорний шоколад 70–85%','Dark chocolate 70–85%','Mørk sjokolade 70–85%','',598,7.8,45.9,42.6,[{n:'долька',g:10}],'Chocolate, dark, 70-85% cacao solids'],
  ['coffee','Кава чорна','Coffee, black','Kaffe, svart','американо фільтр',1,0.1,0,0,[{n:'мл',g:1},{n:'чашка',g:237}],'Beverages, coffee, brewed, prepared with tap water']
].map(function(r){
  if(r[0].charAt(0)==='#'){FOOD_CAT=r[0].slice(1);FOOD_CATS.push([FOOD_CAT,r[1]]);return null}
  return{cat:FOOD_CAT,base:r[0],name:r[1],en:r[2],no:r[3],k:r[4],per:{kcal:r[5],p:r[6],c:r[7],f:r[8]},units:r[9],q:r[10],src:'base'};
}).filter(Boolean);
/* What foodMatches() searches for a base food: every name it has. */
const baseHay=x=>[x.name,x.en,x.no,x.k].join(' ');
/* The display name in the reader's language. */
function baseName(x){
  if(!x.base)return x.name;
  return (typeof LANGUAGE==='function'&&LANGUAGE()==='en')?x.en:x.name;
}
