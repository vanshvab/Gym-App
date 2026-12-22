/* OVERHUMAN — the generic foods: the data
   Rice cooked and raw, eggs boiled and fried, chicken breast raw and roasted,
   the vegetables, berries, sauces and powders recipes are made of: the foods a
   scanner can never find because they have no barcode. domain/food-base.js
   turns these rows into FOOD_BASE and holds the arithmetic.

   SOURCE. Every number is USDA FoodData Central, SR Legacy (April 2018),
   public domain (CC0). Each row carries its fdcId, so any figure can be
   checked at https://fdc.nal.usda.gov/food-details/<fdcId>/nutrients, and
   test/fixtures/real/usda-sr-legacy.txt holds the USDA rows as recorded from
   the official download; test/food-base.test.js compares every row with it.
   Nothing here is estimated, averaged or typed from a label.

   COLUMNS
     id     stable, never reused: diaries, recents and recipes point at it
     cat    grain | potato | egg | meat | dairy | veg | legume | fat | other
     fdc    USDA fdcId of the row the numbers come from
     en     English name (the source language of the app)
     uk     Ukrainian name
     no     Norwegian name (search only)
     k      more words people search with (input only, never shown)
     per    per 100 g: kcal, protein g, carbohydrate g, fat g — one decimal
     nut    per 100 g, in the units of domain/nutrients.js: sugars g, fiber g,
            sat (saturated fat) g, sodium mg; `added` sugars g where USDA gives
            it. A nutrient USDA did not measure is ABSENT, never 0.
     units  household units with grams each, from the same USDA row's
            portions (a ml unit is that row's cup weight / 236.6 ml)
     free   1 = the food is itself a free sugar (WHO 2015: sugars added to
            food, honey, syrups, fruit juice) or is made with added sugar
            (chocolate, jam, ketchup). Whole fruit, milk and plain dairy are 0.
     q      the USDA description of that fdcId, word for word

   Unit names are the ones the dictionary already carries (склянка = cup …).
   Cooked and raw are separate foods, never one food with a toggle: the same
   100 g of rice is 130 kcal cooked and 365 raw.
*/
const U_EGG_L={n:'шт (велике)',g:50};
/* The categories the food screen offers as chips, in order: key and the
   Ukrainian name the screen passes through tr(). `other` (sauces, spices,
   powders, water) has no chip yet: its foods are found by search. The names
   in both languages are in FOOD_CAT_NAMES for whoever draws that chip. */
const FOOD_CATS=[['grain','Крупи й хліб'],['potato','Картопля'],['egg','Яйця'],['meat','Мʼясо й риба'],
  ['dairy','Молочне'],['veg','Фрукти й овочі'],['legume','Бобові'],['fat','Жири, горіхи, солодке']];
const FOOD_CAT_NAMES={grain:{en:'Grains & bread',uk:'Крупи й хліб'},potato:{en:'Potatoes',uk:'Картопля'},
  egg:{en:'Eggs',uk:'Яйця'},meat:{en:'Meat & fish',uk:'Мʼясо й риба'},dairy:{en:'Dairy',uk:'Молочне'},
  veg:{en:'Fruit & veg',uk:'Фрукти й овочі'},legume:{en:'Legumes',uk:'Бобові'},fat:{en:'Fats, nuts, sweets',uk:'Жири, горіхи, солодке'},
  other:{en:'Sauces, spices & other',uk:'Соуси, спеції та інше'}};
const FOOD_ROWS=[
  ['rice-w-c','grain',168878,'Rice, white, cooked','Рис білий, варений','Ris, hvit, kokt','відварений готовий',[130,2.7,28.2,0.3],{sugars:0.05,fiber:0.4,sat:0.08,sodium:1},[{n:'склянка',g:158}],0,'Rice, white, long-grain, regular, enriched, cooked'],
  ['rice-w-r','grain',168877,'Rice, white, raw','Рис білий, сухий','Ris, hvit, rå','сирий крупа',[365,7.1,80,0.7],{sugars:0.12,fiber:1.3,sat:0.18,sodium:5},[{n:'ст. л.',g:12}],0,'Rice, white, long-grain, regular, raw, enriched'],
  ['rice-b-c','grain',169704,'Rice, brown, cooked','Рис бурий, варений','Ris, brun, kokt','коричневий нешліфований',[123,2.7,25.6,1],{sugars:0.24,fiber:1.6,sat:0.26,sodium:4},[{n:'склянка',g:195}],0,'Rice, brown, long-grain, cooked (Includes foods for USDA\'s Food Distribution Program)'],
  ['buck-c','grain',170686,'Buckwheat groats, cooked','Гречка, варена','Bokhvete, kokt','гречана каша',[92,3.4,19.9,0.6],{sugars:0.9,fiber:2.7,sat:0.13,sodium:4},[{n:'склянка',g:168}],0,'Buckwheat groats, roasted, cooked'],
  ['buck-r','grain',170685,'Buckwheat groats, raw','Гречка, суха','Bokhvete, rå','крупа',[346,11.7,75,2.7],{fiber:10.3,sat:0.59,sodium:11},[{n:'ст. л.',g:12}],0,'Buckwheat groats, roasted, dry'],
  ['oats-r','grain',173904,'Oats, rolled, dry','Вівсяні пластівці, сухі','Havregryn','геркулес вівсянка',[379,13.2,67.7,6.5],{sugars:0.99,fiber:10.1,sat:1.11,sodium:6},[{n:'склянка',g:81},{n:'ст. л.',g:5}],0,'Cereals, oats, regular and quick, not fortified, dry'],
  ['oats-c','grain',173905,'Oatmeal, cooked with water','Вівсянка на воді, зварена','Havregrøt, kokt på vann','каша porridge',[71,2.5,12,1.5],{sugars:0.27,fiber:1.7,sat:0.31,sodium:4},[{n:'склянка',g:234}],0,'Cereals, oats, regular and quick, unenriched, cooked with water (includes boiling and microwaving), without salt'],
  ['pasta-c','grain',169737,'Pasta, cooked','Макарони, варені','Pasta, kokt','спагеті паста',[158,5.8,30.9,0.9],{sugars:0.56,fiber:1.8,sat:0.18,sodium:1},[{n:'склянка',g:140}],0,'Pasta, cooked, enriched, without added salt'],
  ['pasta-r','grain',169736,'Pasta, dry','Макарони, сухі','Pasta, tørr','спагеті паста',[371,13,74.7,1.5],{sugars:2.67,fiber:3.2,sat:0.28,sodium:6},[],0,'Pasta, dry, enriched'],
  ['quinoa-c','grain',168917,'Quinoa, cooked','Кіноа, варена','Quinoa, kokt','',[120,4.4,21.3,1.9],{sugars:0.87,fiber:2.8,sat:0.23,sodium:7},[{n:'склянка',g:185}],0,'Quinoa, cooked'],
  ['bulgur-c','grain',170287,'Bulgur, cooked','Булгур, варений','Bulgur, kokt','',[83,3.1,18.6,0.2],{sugars:0.1,fiber:4.5,sat:0.04,sodium:5},[{n:'склянка',g:182}],0,'Bulgur, cooked'],
  ['cous-c','grain',169700,'Couscous, cooked','Кускус, варений','Couscous, kokt','',[112,3.8,23.2,0.2],{sugars:0.1,fiber:1.4,sat:0.03,sodium:5},[{n:'склянка',g:157}],0,'Couscous, cooked'],
  ['millet-c','grain',168871,'Millet, cooked','Пшоно, варене','Hirse, kokt','пшенична каша',[119,3.5,23.7,1],{sugars:0.13,fiber:1.3,sat:0.17,sodium:2},[{n:'склянка',g:174}],0,'Millet, cooked'],
  ['bread-ww','grain',172688,'Bread, whole-wheat','Хліб цільнозерновий','Grovbrød','житній',[252,12.5,42.7,3.5],{sugars:4.34,fiber:6,sat:0.72,sodium:455},[{n:'скибка',g:32}],0,'Bread, whole-wheat, commercially prepared'],
  ['bread-w','grain',174924,'Bread, white','Хліб білий','Loff, hvitt brød','батон',[266,8.9,49.4,3.3],{sugars:5.67,fiber:2.7,sat:0.7,sodium:490},[{n:'скибка',g:25}],0,'Bread, white, commercially prepared (includes soft bread crumbs)'],
  ['ricecake','grain',170250,'Rice cakes','Рисові хлібці','Riskaker','галети',[387,8.2,81.5,2.8],{sugars:0.88,fiber:4.2,sat:0.57,sodium:26},[{n:'шт',g:9}],0,'Snacks, rice cakes, brown rice, plain, unsalted'],
  ['pot-boil','potato',170438,'Potato, boiled','Картопля, варена','Potet, kokt','відварна',[87,1.9,20.1,0.1],{sugars:0.91,fiber:1.8,sat:0.03,sodium:4},[{n:'шт (середня)',g:136}],0,'Potatoes, boiled, cooked in skin, flesh, without salt'],
  ['pot-bake','potato',170093,'Potato, baked','Картопля, запечена','Potet, bakt','печена',[93,2.5,21.2,0.1],{sugars:1.18,fiber:2.2,sat:0.03,sodium:10},[{n:'шт (середня)',g:173}],0,'Potatoes, baked, flesh and skin, without salt'],
  ['spot-bake','potato',168483,'Sweet potato, baked','Батат, запечений','Søtpotet, bakt','солодка картопля',[90,2,20.7,0.2],{sugars:6.48,fiber:3.3,sat:0.05,sodium:36},[{n:'шт',g:114}],0,'Sweet potato, cooked, baked in skin, flesh, without salt'],
  ['egg-raw','egg',171287,'Egg, whole, raw','Яйце, сире','Egg, rått','куряче',[143,12.6,0.7,9.5],{sugars:0.37,fiber:0,sat:3.13,sodium:142},[U_EGG_L,{n:'шт (середнє)',g:44}],0,'Egg, whole, raw, fresh'],
  ['egg-boil','egg',173424,'Egg, hard-boiled','Яйце, варене','Egg, kokt','круто зварене відварне',[155,12.6,1.1,10.6],{sugars:1.12,fiber:0,sat:3.27,sodium:124},[U_EGG_L,{n:'шт (середнє)',g:44}],0,'Egg, whole, cooked, hard-boiled'],
  ['egg-fry','egg',173423,'Egg, fried','Яйце, смажене','Egg, stekt','яєчня глазунья',[196,13.6,0.8,14.8],{sugars:0.4,fiber:0,sat:4.32,sodium:207},[{n:'шт',g:46}],0,'Egg, whole, cooked, fried'],
  ['egg-scr','egg',172187,'Egg, scrambled','Омлет / яєчня-бовтанка','Eggerøre','скрембл omelette omelet omelett',[149,10,1.6,11],{sugars:1.39,fiber:0,sat:3.33,sodium:145},[{n:'з 1 яйця',g:61}],0,'Egg, whole, cooked, scrambled'],
  ['egg-white','egg',172183,'Egg white, raw','Яєчний білок','Eggehvite','білки',[52,10.9,0.7,0.2],{sugars:0.71,fiber:0,sat:0,sodium:166},[{n:'з 1 яйця',g:33}],0,'Egg, white, raw, fresh'],
  ['chk-raw','meat',171077,'Chicken breast, raw','Куряче філе, сире','Kyllingfilet, rå','грудка курка курятина',[120,22.5,0,2.6],{sugars:0,fiber:0,sat:0.56,sodium:45},[],0,'Chicken, broiler or fryers, breast, skinless, boneless, meat only, raw'],
  ['chk-cook','meat',171477,'Chicken breast, cooked','Куряче філе, готове','Kyllingfilet, stekt','грудка запечена смажена варена курка курятина',[165,31,0,3.6],{sugars:0,fiber:0,sat:1.01,sodium:74},[],0,'Chicken, broilers or fryers, breast, meat only, cooked, roasted'],
  ['chk-thigh','meat',172388,'Chicken thigh, cooked','Куряче стегно, готове','Kyllinglår, stekt','без шкіри курка',[179,24.8,0,8.2],{sugars:0,fiber:0,sat:2.31,sodium:106},[{n:'шт',g:52}],0,'Chicken, broilers or fryers, thigh, meat only, cooked, roasted'],
  ['turkey-c','meat',171496,'Turkey breast, cooked','Індичка, грудка, готова','Kalkunbryst, stekt','філе',[147,30.1,0,2.1],{sugars:0,fiber:0,sat:0.59,sodium:99},[],0,'Turkey, whole, breast, meat only, cooked, roasted'],
  ['beef90-r','meat',174030,'Ground beef 90% lean, raw','Фарш яловичий 10%, сирий','Kjøttdeig storfe 10%, rå','',[176,20,0,10],{sugars:0,fiber:0,sat:3.93,sodium:66},[],0,'Beef, ground, 90% lean meat / 10% fat, raw'],
  ['beef90-c','meat',171794,'Ground beef 90% lean, cooked','Фарш яловичий 10%, готовий','Kjøttdeig storfe 10%, stekt','',[230,28.5,0,12],{sugars:0,fiber:0,sat:4.71,sodium:87},[],0,'Beef, ground, 90% lean meat / 10% fat, crumbles, cooked, pan-browned'],
  ['pork-tend','meat',168250,'Pork tenderloin, cooked','Свиняча вирізка, готова','Svinefilet, stekt','',[143,26.2,0,3.5],{sugars:0,fiber:0,sat:1.2,sodium:57},[],0,'Pork, fresh, loin, tenderloin, separable lean only, cooked, roasted'],
  ['salmon-r','meat',175167,'Salmon, raw','Лосось, сирий','Laks, rå','сьомга',[208,20.4,0,13.4],{sugars:0,fiber:0,sat:3.05,sodium:59},[],0,'Fish, salmon, Atlantic, farmed, raw'],
  ['salmon-c','meat',175168,'Salmon, cooked','Лосось, готовий','Laks, stekt','сьомга запечена',[206,22.1,0,12.4],{sugars:0,fiber:0,sat:2.4,sodium:61},[],0,'Fish, salmon, Atlantic, farmed, cooked, dry heat'],
  ['cod-r','meat',171955,'Cod, raw','Тріска, сира','Torsk, rå','риба',[82,17.8,0,0.7],{sugars:0,fiber:0,sat:0.13,sodium:54},[],0,'Fish, cod, Atlantic, raw'],
  ['cod-c','meat',171956,'Cod, cooked','Тріска, готова','Torsk, kokt','риба',[105,22.8,0,0.9],{sugars:0,fiber:0,sat:0.17,sodium:78},[],0,'Fish, cod, Atlantic, cooked, dry heat'],
  ['tuna-can','meat',171986,'Tuna, canned in water','Тунець консервований у воді','Tunfisk i vann','консерва',[116,25.5,0,0.8],{sugars:0,fiber:0,sat:0.23,sodium:50},[{n:'банка (злитий)',g:112}],0,'Fish, tuna, light, canned in water, without salt, drained solids'],
  ['shrimp-c','meat',175180,'Shrimp, cooked','Креветки, варені','Reker, kokte','',[99,24,0.2,0.3],{sat:0.06,sodium:111},[],0,'Crustaceans, shrimp, cooked'],
  ['milk-32','dairy',171265,'Milk, whole','Молоко 3,2%','Helmelk','',[61,3.2,4.8,3.3],{sugars:5.05,fiber:0,sat:1.87,sodium:43},[{n:'мл',g:1.03},{n:'склянка',g:244}],0,'Milk, whole, 3.25% milkfat, with added vitamin D'],
  ['milk-1','dairy',170872,'Milk, 1% fat','Молоко 1%','Lettmelk','нежирне',[42,3.4,5,1],{sugars:5.2,fiber:0,sat:0.63,sodium:44},[{n:'мл',g:1.03},{n:'склянка',g:244}],0,'Milk, lowfat, fluid, 1% milkfat, with added vitamin A and vitamin D'],
  ['kefir','dairy',170904,'Kefir, low-fat','Кефір 1%','Kefir','кисломолочний',[41,3.8,4.5,0.9],{sugars:4.61,fiber:0,sat:0.66,sodium:40},[{n:'мл',g:1.03},{n:'склянка',g:243}],0,'Kefir, lowfat, plain, LIFEWAY'],
  ['milk-0','dairy',171269,'Milk, skim','Молоко знежирене','Skummet melk','0%',[34,3.4,5,0.1],{sugars:5.09,fiber:0,sat:0.06,sodium:42},[{n:'мл',g:1.03},{n:'склянка',g:245}],0,'Milk, nonfat, fluid, with added vitamin A and vitamin D (fat free or skim)'],
  ['gy-0','dairy',170894,'Greek yogurt, nonfat','Грецький йогурт 0%','Gresk yoghurt 0%','',[59,10.2,3.6,0.4],{sugars:3.24,fiber:0,sat:0.12,sodium:36},[{n:'стакан',g:170}],0,'Yogurt, Greek, plain, nonfat (Includes foods for USDA\'s Food Distribution Program)'],
  ['gy-full','dairy',171304,'Greek yogurt, whole milk','Грецький йогурт класичний','Gresk yoghurt','',[97,9,4,5],{sugars:4,fiber:0,sat:2.4,sodium:35},[{n:'стакан',g:170}],0,'Yogurt, Greek, plain, whole milk'],
  ['cottage','dairy',172182,'Cottage cheese 2%','Сир кисломолочний 2%','Cottage cheese','творог зернистий',[81,10.5,4.8,2.3],{sugars:4,fiber:0,sat:1.24,sodium:308},[{n:'склянка',g:226}],0,'Cheese, cottage, lowfat, 2% milkfat'],
  ['cheddar','dairy',173414,'Cheddar cheese','Сир твердий (чедер)','Cheddar','ost gulost norvegia jarlsberg',[403,22.9,3.4,33.3],{sugars:0.48,fiber:0,sat:18.87,sodium:653},[{n:'скибка',g:21}],0,'Cheese, cheddar (Includes foods for USDA\'s Food Distribution Program)'],
  ['mozz','dairy',170845,'Mozzarella','Моцарела','Mozzarella','',[299,22.2,2.4,22.1],{sugars:0,fiber:0,sat:13.9,sodium:486},[],0,'Cheese, mozzarella, whole milk'],
  ['banana','veg',173944,'Banana','Банан','Banan','',[89,1.1,22.8,0.3],{sugars:12.23,fiber:2.6,sat:0.11,sodium:1},[{n:'шт (середній)',g:118}],0,'Bananas, raw'],
  ['apple','veg',171688,'Apple','Яблуко','Eple','',[52,0.3,13.8,0.2],{sugars:10.39,fiber:2.4,sat:0.03,sodium:1},[{n:'шт (середнє)',g:182}],0,'Apples, raw, with skin (Includes foods for USDA\'s Food Distribution Program)'],
  ['orange','veg',169097,'Orange','Апельсин','Appelsin','',[47,0.9,11.8,0.1],{sugars:9.35,fiber:2.4,sat:0.02,sodium:0},[{n:'шт',g:131}],0,'Oranges, raw, all commercial varieties'],
  ['mandarin','veg',169105,'Mandarin','Мандарин','Mandarin','tangerine clementin клементин klementin',[53,0.8,13.3,0.3],{sugars:10.58,fiber:1.8,sat:0.04,sodium:2},[{n:'шт',g:88}],0,'Tangerines, (mandarin oranges), raw'],
  ['blueb','veg',171711,'Blueberries','Чорниці','Blåbær','лохина',[57,0.7,14.5,0.3],{sugars:9.96,fiber:2.4,sat:0.03,sodium:1},[{n:'склянка',g:148}],0,'Blueberries, raw'],
  ['strawb','veg',167762,'Strawberries','Полуниці','Jordbær','клубніка',[32,0.7,7.7,0.3],{sugars:4.89,fiber:2,sat:0.02,sodium:1},[{n:'склянка',g:152}],0,'Strawberries, raw'],
  ['avocado','veg',171705,'Avocado','Авокадо','Avokado','',[160,2,8.5,14.7],{sugars:0.66,fiber:6.7,sat:2.13,sodium:7},[{n:'шт',g:150}],0,'Avocados, raw, all commercial varieties'],
  ['broc','veg',169967,'Broccoli, boiled','Броколі, варена','Brokkoli, kokt','',[35,2.4,7.2,0.4],{sugars:1.39,fiber:3.3,sat:0.08,sodium:41},[{n:'склянка',g:156}],0,'Broccoli, cooked, boiled, drained, without salt'],
  ['spinach','veg',168462,'Spinach, raw','Шпинат','Spinat','',[23,2.9,3.6,0.4],{sugars:0.42,fiber:2.2,sat:0.06,sodium:79},[{n:'склянка',g:30}],0,'Spinach, raw'],
  ['tomato','veg',170457,'Tomato','Помідор','Tomat','томат',[18,0.9,3.9,0.2],{sugars:2.63,fiber:1.2,sat:0.03,sodium:5},[{n:'шт',g:123}],0,'Tomatoes, red, ripe, raw, year round average'],
  ['cucumber','veg',168409,'Cucumber','Огірок','Agurk','',[15,0.7,3.6,0.1],{sugars:1.67,fiber:0.5,sat:0.04,sodium:2},[{n:'шт',g:300}],0,'Cucumber, with peel, raw'],
  ['carrot','veg',170393,'Carrot','Морква','Gulrot','',[41,0.9,9.6,0.2],{sugars:4.74,fiber:2.8,sat:0.03,sodium:69},[{n:'шт',g:61}],0,'Carrots, raw'],
  ['lentil-c','legume',172421,'Lentils, boiled','Сочевиця, варена','Linser, kokte','',[116,9,20.1,0.4],{sugars:1.8,fiber:7.9,sat:0.05,sodium:2},[{n:'склянка',g:198}],0,'Lentils, mature seeds, cooked, boiled, without salt'],
  ['chick-c','legume',173757,'Chickpeas, boiled','Нут, варений','Kikerter, kokte','',[164,8.9,27.4,2.6],{sugars:4.8,fiber:7.6,sat:0.27,sodium:7},[{n:'склянка',g:164}],0,'Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, without salt'],
  ['bean-c','legume',173735,'Black beans, boiled','Квасоля чорна, варена','Svarte bønner, kokte','',[132,8.9,23.7,0.5],{sugars:0.32,fiber:8.7,sat:0.14,sodium:1},[{n:'склянка',g:172}],0,'Beans, black, mature seeds, cooked, boiled, without salt'],
  ['tofu','legume',172475,'Tofu, firm','Тофу твердий','Tofu','',[144,17.3,2.8,8.7],{fiber:2.3,sat:1.26,sodium:14},[],0,'Tofu, raw, firm, prepared with calcium sulfate'],
  ['pb','fat',172470,'Peanut butter','Арахісова паста','Peanøttsmør','масло',[598,22.2,22.3,51.4],{sugars:10.49,fiber:5,sat:10.33,sodium:17},[{n:'ст. л.',g:16}],0,'Peanut butter, smooth style, without salt'],
  ['almond','fat',170567,'Almonds','Мигдаль','Mandler','горіхи',[579,21.2,21.6,49.9],{sugars:4.35,fiber:12.5,sat:3.8,sodium:1},[{n:'жменя',g:28}],0,'Nuts, almonds'],
  ['walnut','fat',170187,'Walnuts','Волоські горіхи','Valnøtter','горіх грецькі',[654,15.2,13.7,65.2],{sugars:2.61,fiber:6.7,sat:6.13,sodium:2},[{n:'жменя',g:28}],0,'Nuts, walnuts, english'],
  ['olive-oil','fat',171413,'Olive oil','Олія оливкова','Olivenolje','',[884,0,0,100],{sugars:0,fiber:0,sat:13.81,sodium:2},[{n:'ст. л.',g:13.5},{n:'ч. л.',g:4.5},{n:'мл',g:0.91}],0,'Oil, olive, salad or cooking'],
  ['butter','fat',173410,'Butter','Масло вершкове','Smør','',[717,0.9,0.1,81.1],{sugars:0.06,fiber:0,sat:51.37,sodium:643},[{n:'ч. л.',g:5}],0,'Butter, salted'],
  ['honey','fat',169640,'Honey','Мед','Honning','',[304,0.3,82.4,0],{sugars:82.12,fiber:0.2,sat:0,sodium:4},[{n:'ч. л.',g:7},{n:'ст. л.',g:21}],1,'Honey'],
  ['sugar','fat',169655,'Sugar','Цукор','Sukker','',[387,0,100,0],{sugars:99.8,fiber:0,sat:0,sodium:1},[{n:'ч. л.',g:4}],1,'Sugars, granulated'],
  ['darkchoc','fat',170273,'Dark chocolate 70–85%','Чорний шоколад 70–85%','Mørk sjokolade 70–85%','',[598,7.8,45.9,42.6],{sugars:23.99,fiber:10.9,sat:24.49,sodium:20},[{n:'долька',g:10}],1,'Chocolate, dark, 70-85% cacao solids'],
  ['coffee','fat',171890,'Coffee, black','Кава чорна','Kaffe, svart','американо фільтр',[1,0.1,0,0],{sugars:0,fiber:0,sat:0,sodium:2},[{n:'мл',g:1},{n:'чашка',g:237}],0,'Beverages, coffee, brewed, prepared with tap water'],
  /* New — grains and bread */
  ['rice-b-r','grain',169703,'Rice, brown, raw','Рис бурий, сухий','Ris, brun, rå','коричневий нешліфований сирий крупа',[367,7.5,76.3,3.2],{sugars:0.66,fiber:3.6,sat:0.59,sodium:5},[{n:'склянка',g:185}],0,'Rice, brown, long-grain, raw (Includes foods for USDA\'s Food Distribution Program)'],
  ['pastaww-r','grain',169738,'Whole-wheat pasta, dry','Макарони цільнозернові, сухі','Fullkornspasta, tørr','спагеті паста',[352,13.9,73.4,2.9],{sugars:2.74,fiber:9.2,sat:0.43,sodium:6},[{n:'склянка',g:95}],0,'Pasta, whole-wheat, dry (Includes foods for USDA\'s Food Distribution Program)'],
  ['pastaww-c','grain',168910,'Whole-wheat pasta, cooked','Макарони цільнозернові, варені','Fullkornspasta, kokt','спагеті паста',[149,6,30.1,1.7],{sugars:0.75,fiber:3.9,sat:0.24,sodium:4},[{n:'склянка',g:117}],0,'Pasta, whole-wheat, cooked (Includes foods for USDA\'s Food Distribution Program)'],
  ['ricenood-r','grain',169742,'Rice noodles, dry','Рисова локшина, суха','Risnudler, tørre','вермішель фунчоза',[364,6,80.2,0.6],{sugars:0.12,fiber:1.6,sat:0.15,sodium:182},[],0,'Rice noodles, dry'],
  ['ricenood-c','grain',168914,'Rice noodles, cooked','Рисова локшина, варена','Risnudler, kokte','вермішель фунчоза',[108,1.8,24,0.2],{sugars:0.03,fiber:1,sat:0.02,sodium:19},[{n:'склянка',g:176}],0,'Rice noodles, cooked'],
  ['tortilla-ww','grain',174081,'Tortilla, whole-wheat','Тортилья цільнозернова','Tortilla, fullkorn','лаваш коржик',[310,9.8,45.9,9.8],{sugars:2.44,fiber:9.8,sat:4.88,sodium:617},[{n:'шт',g:41}],0,'Tortillas, ready-to-bake or -fry, whole wheat'],
  ['tortilla-w','grain',167535,'Tortilla, wheat','Тортилья пшенична','Tortilla, hvete','лаваш коржик',[297,8,49.3,7.6],{sugars:2.66,fiber:2.4,sat:1.23,sodium:742},[{n:'шт',g:49}],0,'Tortillas, ready-to-bake or -fry, flour, shelf stable'],
  ['pita-ww','grain',174916,'Pita, whole-wheat','Піта цільнозернова','Pitabrød, fullkorn','пита',[262,9.8,55.9,1.7],{sugars:2.87,fiber:6.1,sat:0.21,sodium:421},[{n:'шт',g:64}],0,'Bread, pita, whole-wheat'],
  ['pita-w','grain',174915,'Pita, white','Піта біла','Pitabrød, hvitt','пита',[275,9.1,55.7,1.2],{sugars:1.3,fiber:2.2,sat:0.17,sodium:536},[{n:'шт',g:60}],0,'Bread, pita, white, enriched'],
  ['bread-rye','grain',172684,'Bread, rye','Хліб житній','Rugbrød','чорний',[259,8.5,48.3,3.3],{sugars:3.85,fiber:5.8,sat:0.63,sodium:603},[{n:'скибка',g:32}],0,'Bread, rye'],
  ['flour-w','grain',168894,'Wheat flour, white','Борошно пшеничне','Hvetemel','мука',[364,10.3,76.3,1],{sugars:0.27,fiber:2.7,sat:0.16,sodium:2},[{n:'склянка',g:125}],0,'Wheat flour, white, all-purpose, enriched, bleached'],
  ['flour-ww','grain',168893,'Wheat flour, whole-grain','Борошно цільнозернове','Sammalt hvetemel','мука',[340,13.2,72,2.5],{sugars:0.41,fiber:10.7,sat:0.43,sodium:2},[{n:'склянка',g:120}],0,'Wheat flour, whole-grain (Includes foods for USDA\'s Food Distribution Program)'],
  ['oatbran','grain',168872,'Oat bran','Вівсяні висівки','Havrekli','отруби',[246,17.3,66.2,7],{sugars:1.45,fiber:15.4,sat:1.33,sodium:4},[{n:'склянка',g:94}],0,'Oat bran, raw'],
  ['quinoa-r','grain',168874,'Quinoa, raw','Кіноа, суха','Quinoa, rå','крупа',[368,14.1,64.2,6.1],{fiber:7,sat:0.71,sodium:5},[{n:'склянка',g:170}],0,'Quinoa, uncooked'],
  ['cous-r','grain',169699,'Couscous, dry','Кускус, сухий','Couscous, tørr','крупа',[376,12.8,77.4,0.6],{fiber:5,sat:0.12,sodium:10},[{n:'склянка',g:173}],0,'Couscous, dry'],
  ['bulgur-r','grain',170688,'Bulgur, dry','Булгур, сухий','Bulgur, tørr','крупа',[342,12.3,75.9,1.3],{sugars:0.41,fiber:12.5,sat:0.23,sodium:17},[{n:'склянка',g:140}],0,'Bulgur, dry'],
  ['bun','grain',172796,'Burger bun','Булочка для бургера','Hamburgerbrød','булка бургер',[279,9.8,50.1,3.9],{sugars:7.28,fiber:1.8,sat:0.84,sodium:494},[{n:'шт',g:44}],0,'Rolls, hamburger or hotdog, plain'],
  ['cornstarch','grain',169698,'Cornstarch','Крохмаль кукурудзяний','Maisstivelse','maizena maisenna',[381,0.3,91.3,0.1],{sugars:0,fiber:0.9,sat:0.01,sodium:9},[],0,'Cornstarch'],
  /* Potatoes */
  ['pot-raw','potato',170026,'Potato, raw','Картопля, сира','Potet, rå','бульба',[77,2.1,17.5,0.1],{sugars:0.82,fiber:2.1,sat:0.03,sodium:6},[{n:'шт (середня)',g:213}],0,'Potatoes, flesh and skin, raw'],
  ['spot-raw','potato',168482,'Sweet potato, raw','Батат, сирий','Søtpotet, rå','солодка картопля',[86,1.6,20.1,0.1],{sugars:4.18,fiber:3,sat:0.02,sodium:55},[{n:'шт',g:130}],0,'Sweet potato, raw, unprepared (Includes foods for USDA\'s Food Distribution Program)'],
  ['fries-oven','potato',170118,'Oven fries, frozen','Картопля фрі для духовки','Ovnspommes frites','фрі заморожена',[168,2.7,28.7,5.2],{sugars:0.28,fiber:2.6,sat:1.03,sodium:32},[],0,'Potatoes, french fried, all types, salt not added in processing, frozen, oven-heated'],
  /* Eggs */
  ['egg-yolk','egg',172184,'Egg yolk, raw','Яєчний жовток','Eggeplomme','жовтки',[322,15.9,3.6,26.5],{sugars:0.56,fiber:0,sat:9.55,sodium:48},[{n:'шт',g:17}],0,'Egg, yolk, raw, fresh'],
  /* Meat and fish */
  ['thigh-r','meat',173627,'Chicken thigh, raw','Куряче стегно, сире','Kyllinglår, rått','без шкіри курка',[121,19.7,0,4.1],{sugars:0,fiber:0,sat:1.1,sodium:95},[{n:'шт',g:149}],0,'Chicken, broilers or fryers, dark meat, thigh, meat only, raw'],
  ['turkey-r','meat',171098,'Turkey breast, raw','Індичка, грудка, сира','Kalkunbryst, rå','філе',[114,23.7,0.1,1.5],{sugars:0.05,fiber:0,sat:0.29,sodium:113},[],0,'Turkey, whole, breast, meat only, raw'],
  ['turkey-gr','meat',172850,'Ground turkey 93% lean, raw','Фарш з індички 7%, сирий','Kalkunkjøttdeig 7%, rå','',[150,18.7,0,8.3],{sugars:0,fiber:0,sat:2.17,sodium:69},[],0,'Turkey, ground, 93% lean, 7% fat, raw'],
  ['beef95-r','meat',171790,'Ground beef 95% lean, raw','Фарш яловичий 5%, сирий','Kjøttdeig storfe 5%, rå','пісний',[137,21.4,0,5],{sugars:0,fiber:0,sat:2.18,sodium:66},[],0,'Beef, ground, 95% lean meat / 5% fat, raw'],
  ['beef85-r','meat',171796,'Ground beef 85% lean, raw','Фарш яловичий 15%, сирий','Kjøttdeig storfe 15%, rå','',[215,18.6,0,15],{sugars:0,fiber:0,sat:5.72,sodium:66},[],0,'Beef, ground, 85% lean meat / 15% fat, raw (Includes foods for USDA\'s Food Distribution Program)'],
  ['sirloin-r','meat',174763,'Beef sirloin steak, raw','Яловичий стейк (філе), сирий','Biff (ytrefilet), rå','яловичина стейк',[135,21.9,0,4.6],{sugars:0,fiber:0,sat:1.71,sodium:57},[],0,'Beef, top sirloin, steak, separable lean only, trimmed to 1/8" fat, choice, raw'],
  ['pork-tend-r','meat',168249,'Pork tenderloin, raw','Свиняча вирізка, сира','Svinefilet, rå','свинина',[109,21,0,2.2],{sugars:0,fiber:0,sat:0.7,sodium:53},[],0,'Pork, fresh, loin, tenderloin, separable lean only, raw'],
  ['shrimp-r','meat',175179,'Shrimp, raw','Креветки, сирі','Reker, rå','',[85,20.1,0,0.5],{sat:0.1,sodium:119},[],0,'Crustaceans, shrimp, raw'],
  ['tilapia-r','meat',175176,'Tilapia, raw','Тилапія, сира','Tilapia, rå','риба філе',[96,20.1,0,1.7],{sugars:0,fiber:0,sat:0.59,sodium:52},[{n:'шт',g:116}],0,'Fish, tilapia, raw'],
  ['mackerel-r','meat',175119,'Mackerel, raw','Скумбрія, сира','Makrell, rå','риба макрель',[205,18.6,0,13.9],{sugars:0,fiber:0,sat:3.26,sodium:90},[{n:'шт',g:112}],0,'Fish, mackerel, Atlantic, raw'],
  ['herring-r','meat',175116,'Herring, raw','Оселедець, сирий','Sild, rå','риба',[158,18,0,9],{sugars:0,fiber:0,sat:2.04,sodium:90},[],0,'Fish, herring, Atlantic, raw'],
  ['saithe-r','meat',175129,'Saithe (pollock), raw','Сайда, сира','Sei, rå','риба минтай',[92,19.4,0,1],{sugars:0,fiber:0,sat:0.14,sodium:86},[],0,'Fish, pollock, Atlantic, raw'],
  ['haddock-r','meat',171964,'Haddock, raw','Пікша, сира','Hyse, rå','риба',[74,16.3,0,0.5],{sugars:0,fiber:0,sat:0.09,sodium:213},[],0,'Fish, haddock, raw'],
  ['trout-r','meat',173717,'Rainbow trout, raw','Форель, сира','Ørret, rå','риба',[141,19.9,0,6.2],{sugars:0,fiber:0,sat:1.38,sodium:51},[{n:'шт',g:79}],0,'Fish, trout, rainbow, farmed, raw'],
  ['tuna-r','meat',175159,'Tuna steak, raw','Тунець, сирий','Tunfisk, fersk','риба стейк',[109,24.4,0,0.5],{sugars:0,fiber:0,sat:0.17,sodium:45},[],0,'Fish, tuna, fresh, yellowfin, raw'],
  ['ham','meat',173864,'Ham, sliced','Шинка нарізана','Skinke, skivet','ковбаса',[164,16.6,3.6,8.8],{sugars:1,fiber:1.3,sat:0.5,sodium:814},[{n:'скибка',g:28}],0,'Ham, sliced, regular (approximately 11% fat)'],
  ['turkey-deli','meat',172941,'Turkey breast, sliced deli','Індичка нарізана (філе)','Kalkunpålegg','шинка ковбаса',[106,14.8,2.2,3.8],{sugars:0.91,fiber:0,sat:0.91,sodium:898},[{n:'скибка',g:16}],0,'Turkey breast, sliced, prepackaged'],
  /* Dairy and protein powders */
  ['cottage-1','dairy',173417,'Cottage cheese 1%','Сир кисломолочний 1%','Cottage cheese mager','творог зернистий нежирний',[72,12.4,2.7,1],{sugars:2.72,fiber:0,sat:0.65,sodium:406},[{n:'склянка',g:226}],0,'Cheese, cottage, lowfat, 1% milkfat'],
  ['cottage-0','dairy',172181,'Cottage cheese, nonfat','Сир кисломолочний 0%','Cottage cheese, fettfri','творог знежирений',[72,10.3,6.7,0.3],{sugars:1.85,fiber:0,sat:0.17,sodium:372},[{n:'склянка',g:145}],0,'Cheese, cottage, nonfat, uncreamed, dry, large or small curd'],
  ['ricotta','dairy',171248,'Ricotta, part-skim','Рікота напівзнежирена','Ricotta, delvis skummet','',[138,11.4,5.1,7.9],{sugars:0.31,fiber:0,sat:4.93,sodium:99},[],0,'Cheese, ricotta, part skim milk'],
  ['feta','dairy',173420,'Feta cheese','Сир фета','Fetaost','бринза',[265,14.2,3.9,21.5],{sugars:0,fiber:0,sat:13.3,sodium:1139},[],0,'Cheese, feta'],
  ['parmesan','dairy',170848,'Parmesan cheese','Пармезан','Parmesan','сир твердий',[392,35.8,3.2,25],{sugars:0.11,fiber:0,sat:14.85,sodium:1175},[],0,'Cheese, parmesan, hard'],
  ['creamch-lf','dairy',169079,'Cream cheese, low fat','Вершковий сир, легкий','Kremost, lett','крем-сир філадельфія',[208,7.9,6.7,16.7],{sugars:3.3,fiber:0,sat:10,sodium:317},[{n:'ст. л.',g:15}],0,'Cheese, cream, low fat'],
  ['creamch','dairy',173418,'Cream cheese','Вершковий сир','Kremost','крем-сир філадельфія',[350,6.2,5.5,34.4],{sugars:3.76,fiber:0,sat:20.21,sodium:314},[{n:'ст. л.',g:14.5}],0,'Cheese, cream'],
  ['mozz-ps','dairy',170847,'Mozzarella, part-skim','Моцарела напівзнежирена','Mozzarella, lett','',[254,24.3,2.8,15.9],{sugars:1.13,fiber:0,sat:10.11,sodium:619},[],0,'Cheese, mozzarella, part skim milk'],
  ['yog-0','dairy',170887,'Yogurt, plain, skim','Йогурт натуральний 0%','Yoghurt naturell, mager','кисломолочний',[56,5.7,7.7,0.2],{sugars:7.68,fiber:0,sat:0.12,sodium:77},[{n:'склянка',g:245}],0,'Yogurt, plain, skim milk'],
  ['yog-lf','dairy',170886,'Yogurt, plain, low-fat','Йогурт натуральний 1,5%','Yoghurt naturell, lett','кисломолочний',[63,5.3,7,1.6],{sugars:7.04,fiber:0,sat:1,sodium:70},[{n:'склянка',g:245}],0,'Yogurt, plain, low fat'],
  ['milk-2','dairy',171267,'Milk, 2% fat','Молоко 2%','Melk 2 %','',[50,3.3,4.8,2],{sugars:5.06,fiber:0,sat:1.26,sodium:47},[{n:'мл',g:1.03},{n:'склянка',g:244}],0,'Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D'],
  ['cream-h','dairy',170859,'Heavy cream','Вершки жирні','Kremfløte','вершки 35% сливки',[340,2.8,2.8,36.1],{sugars:2.92,fiber:0,sat:23.03,sodium:27},[{n:'ст. л.',g:15},{n:'мл',g:1.01}],0,'Cream, fluid, heavy whipping'],
  ['sourcream-rf','dairy',171256,'Sour cream, reduced fat','Сметана зі зниженою жирністю','Lett rømme','сметана',[135,2.9,4.3,12],{sugars:0.16,fiber:0,sat:7.47,sodium:89},[{n:'ст. л.',g:15}],0,'Cream, sour, reduced fat, cultured'],
  ['whey','dairy',173180,'Whey protein powder','Протеїн сироватковий (порошок)','Myseproteinpulver','протеїн вей whey сироватка мірна ложка',[352,78.1,6.3,1.6],{sugars:0,fiber:3.1,sat:0.78,sodium:156},[{n:'порція',g:32}],0,'Beverages, Protein powder whey based'],
  ['almondmilk','dairy',174832,'Almond milk, unsweetened','Мигдальне молоко без цукру','Mandelmelk, usøtet','рослинне',[15,0.4,1.3,1],{sugars:0.81,fiber:0.2,sat:0.08,sodium:72},[{n:'мл',g:1.11},{n:'склянка',g:262}],0,'Beverages, almond milk, unsweetened, shelf stable'],
  ['soymilk','dairy',175215,'Soy milk, unsweetened','Соєве молоко без цукру','Soyamelk, usøtet','рослинне',[33,2.9,1.7,1.6],{sugars:0.41,fiber:0.5,sat:0.21,sodium:37},[{n:'мл',g:1.03},{n:'склянка',g:243}],0,'Soymilk (all flavors), unsweetened, with added calcium, vitamins A and D'],
  ['coconutmilk','dairy',170173,'Coconut milk, canned','Кокосове молоко','Kokosmelk','консерва',[197,2,2.8,21.3],{sat:18.92,sodium:13},[{n:'ст. л.',g:15}],0,'Nuts, coconut milk, canned (liquid expressed from grated meat and water)'],
  /* Vegetables */
  ['broc-raw','veg',170379,'Broccoli, raw','Броколі, сира','Brokkoli, rå','',[34,2.8,6.6,0.4],{sugars:1.7,fiber:2.6,sat:0.11,sodium:33},[{n:'склянка',g:91}],0,'Broccoli, raw'],
  ['broc-fro','veg',169968,'Broccoli, frozen','Броколі заморожена','Brokkoli, fryst','',[26,2.8,4.8,0.3],{sugars:1.35,fiber:3,sat:0.04,sodium:24},[{n:'склянка',g:156}],0,'Broccoli, frozen, chopped, unprepared'],
  ['onion','veg',170000,'Onion','Цибуля','Løk','ріпчаста',[40,1.1,9.3,0.1],{sugars:4.24,fiber:1.7,sat:0.04,sodium:4},[{n:'склянка',g:160},{n:'ст. л.',g:10}],0,'Onions, raw'],
  ['garlic','veg',169230,'Garlic','Часник','Hvitløk','зубчик',[149,6.4,33.1,0.5],{sugars:1,fiber:2.1,sat:0.09,sodium:17},[{n:'шт',g:3},{n:'ч. л.',g:2.8}],0,'Garlic, raw'],
  ['pepper-red','veg',170108,'Bell pepper, red','Перець солодкий червоний','Paprika, rød','болгарський',[26,1,6,0.3],{sugars:4.2,fiber:2.1,sat:0.06,sodium:4},[{n:'шт (середній)',g:119}],0,'Peppers, sweet, red, raw'],
  ['pepper-green','veg',170427,'Bell pepper, green','Перець солодкий зелений','Paprika, grønn','болгарський',[20,0.9,4.6,0.2],{sugars:2.4,fiber:1.7,sat:0.06,sodium:3},[{n:'шт (середній)',g:119}],0,'Peppers, sweet, green, raw'],
  ['zucchini','veg',169291,'Zucchini','Кабачок','Squash','цукіні',[17,1.2,3.1,0.3],{sugars:2.5,fiber:1,sat:0.08,sodium:8},[{n:'шт (середній)',g:196}],0,'Squash, summer, zucchini, includes skin, raw'],
  ['mushroom','veg',169251,'Mushrooms, white','Печериці','Sjampinjonger','гриби шампіньйони',[22,3.1,3.3,0.3],{sugars:1.98,fiber:1,sat:0.05,sodium:5},[{n:'склянка',g:70}],0,'Mushrooms, white, raw'],
  ['cauli','veg',169986,'Cauliflower','Цвітна капуста','Blomkål','',[25,1.9,5,0.3],{sugars:1.91,fiber:2,sat:0.13,sodium:30},[{n:'склянка',g:107}],0,'Cauliflower, raw'],
  ['greenbean','veg',169961,'Green beans','Стручкова квасоля','Aspargesbønner','зелена квасоля',[31,1.8,7,0.2],{sugars:3.26,fiber:2.7,sat:0.05,sodium:6},[{n:'склянка',g:100}],0,'Beans, snap, green, raw'],
  ['asparagus','veg',168389,'Asparagus','Спаржа','Asparges','',[20,2.2,3.9,0.1],{sugars:1.88,fiber:2.1,sat:0.04,sodium:2},[],0,'Asparagus, raw'],
  ['cabbage','veg',169975,'Cabbage','Капуста білокачанна','Hodekål','',[25,1.3,5.8,0.1],{sugars:3.2,fiber:2.5,sat:0.03,sodium:18},[],0,'Cabbage, raw'],
  ['kale','veg',168421,'Kale','Капуста кале','Grønnkål','кейл',[35,2.9,4.4,1.5],{sugars:0.99,fiber:4.1,sat:0.18,sodium:53},[{n:'склянка',g:21}],0,'Kale, raw'],
  ['romaine','veg',169247,'Romaine lettuce','Салат ромен','Romanosalat','листя',[17,1.2,3.3,0.3],{sugars:1.19,fiber:2.1,sat:0.04,sodium:8},[{n:'склянка',g:47}],0,'Lettuce, cos or romaine, raw'],
  ['rocket','veg',169387,'Rocket (arugula)','Рукола','Ruccola','руккола салат листя',[25,2.6,3.7,0.7],{sugars:2.05,fiber:1.6,sat:0.09,sodium:27},[{n:'склянка',g:20}],0,'Arugula, raw'],
  ['iceberg','veg',169248,'Iceberg lettuce','Салат айсберг','Isbergsalat','листя',[14,0.9,3,0.1],{sugars:1.97,fiber:1.2,sat:0.02,sodium:10},[{n:'склянка',g:72}],0,'Lettuce, iceberg (includes crisphead types), raw'],
  ['peas-fro','veg',170016,'Green peas, frozen','Горошок зелений заморожений','Erter, frosne','горох',[77,5.2,13.6,0.4],{sugars:5,fiber:4.5,sat:0.07,sodium:108},[{n:'склянка',g:134}],0,'Peas, green, frozen, unprepared (Includes foods for USDA\'s Food Distribution Program)'],
  ['corn-can','veg',169214,'Sweet corn, canned','Кукурудза консервована','Mais, hermetisk','',[67,2.3,14.3,1.2],{sugars:4.44,fiber:2,sat:0.25,sodium:205},[{n:'склянка',g:164}],0,'Corn, sweet, yellow, canned, whole kernel, drained solids'],
  ['corn-fro','veg',168398,'Sweet corn, frozen','Кукурудза заморожена','Mais, fryst','',[88,3,20.7,0.8],{sugars:2.5,fiber:2.1,sat:0.12,sodium:3},[],0,'Corn, sweet, yellow, frozen, kernels cut off cob, unprepared (Includes foods for USDA\'s Food Distribution Program)'],
  ['celery','veg',169988,'Celery','Селера стеблова','Stangselleri','',[14,0.7,3,0.2],{sugars:1.34,fiber:1.6,sat:0.04,sodium:80},[{n:'шт',g:40}],0,'Celery, raw'],
  ['beet','veg',169145,'Beetroot, raw','Буряк, сирий','Rødbete, rå','бурак',[43,1.6,9.6,0.2],{sugars:6.76,fiber:2.8,sat:0.03,sodium:78},[{n:'шт',g:82}],0,'Beets, raw'],
  ['beet-c','veg',169146,'Beetroot, boiled','Буряк, варений','Rødbete, kokt','бурак',[44,1.7,10,0.2],{sugars:7.96,fiber:2,sat:0.03,sodium:77},[{n:'шт',g:50}],0,'Beets, cooked, boiled, drained'],
  ['eggplant','veg',169228,'Eggplant','Баклажан','Aubergine','синій',[25,1,5.9,0.2],{sugars:3.53,fiber:3,sat:0.03,sodium:2},[],0,'Eggplant, raw'],
  ['tom-can','veg',170051,'Tomatoes, canned','Томати консервовані','Tomater, hermetiske','помідори в соку',[16,0.8,3.5,0.3],{sugars:2.55,fiber:1.9,sat:0.03,sodium:115},[],0,'Tomatoes, red, ripe, canned, packed in tomato juice'],
  ['tom-crush','veg',170501,'Tomatoes, crushed, canned','Томати подрібнені консервовані','Knuste tomater','помідори пюре',[32,1.6,7.3,0.3],{sugars:4.4,fiber:1.9,sat:0.04,sodium:186},[],0,'Tomatoes, crushed, canned'],
  ['tom-paste','veg',170459,'Tomato paste','Томатна паста','Tomatpuré','концентрат',[82,4.3,18.9,0.5],{sugars:12.18,fiber:4.1,sat:0.1,sodium:59},[{n:'ст. л.',g:16}],0,'Tomato products, canned, paste, without salt added (Includes foods for USDA\'s Food Distribution Program)'],
  ['pumpkin','veg',168448,'Pumpkin','Гарбуз','Gresskar','',[26,1,6.5,0.1],{sugars:2.76,fiber:0.5,sat:0.05,sodium:1},[],0,'Pumpkin, raw'],
  ['spinach-fro','veg',169287,'Spinach, frozen','Шпинат заморожений','Spinat, fryst','',[29,3.6,4.2,0.6],{sugars:0.65,fiber:2.9,sat:0.04,sodium:74},[],0,'Spinach, frozen, chopped or leaf, unprepared (Includes foods for USDA\'s Food Distribution Program)'],
  ['veg-mix-fro','veg',170471,'Mixed vegetables, frozen','Овочева суміш заморожена','Grønnsaksblanding, fryst','овочі',[72,3.3,13.5,0.5],{fiber:4,sat:0.1,sodium:47},[],0,'Vegetables, mixed, frozen, unprepared'],
  ['ginger','veg',169231,'Ginger root','Імбир','Ingefær','корінь',[80,1.8,17.8,0.8],{sugars:1.7,fiber:2,sat:0.2,sodium:13},[{n:'ч. л.',g:2}],0,'Ginger root, raw'],
  /* Fruit and berries */
  ['lemon','veg',167746,'Lemon','Лимон','Sitron','',[29,1.1,9.3,0.3],{sugars:2.5,fiber:2.8,sat:0.04,sodium:2},[{n:'шт',g:58}],0,'Lemons, raw, without peel'],
  ['lemon-j','veg',167747,'Lemon juice','Лимонний сік','Sitronsaft','сік лимона',[22,0.4,6.9,0.2],{sugars:2.52,fiber:0.3,sat:0.04,sodium:1},[{n:'мл',g:1.03}],0,'Lemon juice, raw'],
  ['lime','veg',168155,'Lime','Лайм','Lime','',[30,0.7,10.5,0.2],{sugars:1.69,fiber:2.8,sat:0.02,sodium:2},[{n:'шт',g:67}],0,'Limes, raw'],
  ['blueb-fro','veg',173950,'Blueberries, frozen','Чорниці заморожені','Blåbær, frosne','лохина ягоди',[51,0.4,12.2,0.6],{sugars:8.45,fiber:2.7,sat:0.05,sodium:1},[{n:'склянка',g:155}],0,'Blueberries, frozen, unsweetened (Includes foods for USDA\'s Food Distribution Program)'],
  ['strawb-fro','veg',168173,'Strawberries, frozen','Полуниці заморожені','Jordbær, frosne','клубніка ягоди',[35,0.4,9.1,0.1],{sugars:4.56,fiber:2.1,sat:0.01,sodium:2},[{n:'склянка',g:149}],0,'Strawberries, frozen, unsweetened (Includes foods for USDA\'s Food Distribution Program)'],
  ['raspb','veg',167755,'Raspberries','Малина','Bringebær','ягоди',[52,1.2,11.9,0.7],{sugars:4.42,fiber:6.5,sat:0.02,sodium:1},[{n:'склянка',g:123}],0,'Raspberries, raw'],
  ['raspb-fro','veg',168209,'Raspberries, frozen','Малина заморожена','Bringebær, frosne','ягоди',[56,1.2,12.6,0.8],{sugars:6.54,fiber:4.3,sat:0.06,sodium:4},[{n:'склянка',g:140}],0,'Raspberries, frozen, red, unsweetened'],
  ['blackb','veg',173946,'Blackberries','Ожина','Bjørnebær','ягоди',[43,1.4,9.6,0.5],{sugars:4.88,fiber:5.3,sat:0.01,sodium:1},[{n:'склянка',g:144}],0,'Blackberries, raw'],
  ['mango','veg',169910,'Mango','Манго','Mango','',[60,0.8,15,0.4],{sugars:13.66,fiber:1.6,sat:0.09,sodium:1},[{n:'склянка',g:165}],0,'Mangos, raw'],
  ['pineapple','veg',169124,'Pineapple','Ананас','Ananas','',[50,0.5,13.1,0.1],{sugars:9.85,fiber:1.4,sat:0.01,sodium:1},[{n:'склянка',g:165}],0,'Pineapple, raw, all varieties'],
  ['kiwi','veg',168153,'Kiwi','Ківі','Kiwi','',[61,1.1,14.7,0.5],{sugars:8.99,fiber:3,sat:0.03,sodium:3},[{n:'шт',g:69}],0,'Kiwifruit, green, raw'],
  ['pear','veg',169118,'Pear','Груша','Pære','',[57,0.4,15.2,0.1],{sugars:9.75,fiber:3.1,sat:0.02,sodium:1},[{n:'шт (середня)',g:178}],0,'Pears, raw'],
  ['grapes','veg',174683,'Grapes','Виноград','Druer','',[69,0.7,18.1,0.2],{sugars:15.48,fiber:0.9,sat:0.05,sodium:2},[{n:'склянка',g:151}],0,'Grapes, red or green (European type, such as Thompson seedless), raw'],
  ['dates','veg',168191,'Dates, Medjool','Фініки','Dadler','сухофрукти',[277,1.8,75,0.2],{sugars:66.47,fiber:6.7,sodium:1},[{n:'шт',g:24}],0,'Dates, medjool'],
  ['raisins','veg',168165,'Raisins','Родзинки','Rosiner','ізюм сухофрукти',[299,3.3,79.3,0.3],{sugars:65.18,fiber:4.5,sat:0.09,sodium:26},[],0,'Raisins, dark, seedless (Includes foods for USDA\'s Food Distribution Program)'],
  ['cherries','veg',171719,'Cherries, sweet','Черешня','Kirsebær','вишня',[63,1.1,16,0.2],{sugars:12.82,fiber:2.1,sat:0.04,sodium:0},[],0,'Cherries, sweet, raw'],
  ['watermelon','veg',167765,'Watermelon','Кавун','Vannmelon','',[30,0.6,7.6,0.2],{sugars:6.2,fiber:0.4,sat:0.02,sodium:1},[],0,'Watermelon, raw'],
  ['orange-j','veg',169098,'Orange juice','Апельсиновий сік','Appelsinjuice','фреш',[45,0.7,10.4,0.2],{sugars:8.4,fiber:0.2,sat:0.02,sodium:1},[{n:'мл',g:1.05},{n:'склянка',g:248}],1,'Orange juice, raw (Includes foods for USDA\'s Food Distribution Program)'],
  ['apple-j','veg',173933,'Apple juice, unsweetened','Яблучний сік','Eplejuice','',[46,0.1,11.3,0.1],{sugars:9.62,fiber:0.2,sat:0.02,sodium:4},[{n:'мл',g:1.05},{n:'склянка',g:248}],1,'Apple juice, canned or bottled, unsweetened, without added ascorbic acid'],
  /* Legumes */
  ['kidney-can','legume',174285,'Kidney beans, canned','Квасоля червона консервована','Kidneybønner, hermetiske','',[124,8,21.5,1.1],{sugars:3.8,fiber:5.5,sat:0.18,sodium:231},[{n:'банка (злитий)',g:266}],0,'Beans, kidney, red, mature seeds, canned, drained solids'],
  ['chick-can','legume',173800,'Chickpeas, canned','Нут консервований','Kikerter, hermetiske','',[139,7.1,22.5,2.8],{sugars:4.01,fiber:6.4,sat:0.21,sodium:246},[{n:'банка (злитий)',g:253}],0,'Chickpeas (garbanzo beans, bengal gram), mature seeds, canned, drained solids'],
  ['lentil-r','legume',172420,'Lentils, dry','Сочевиця, суха','Linser, tørre','крупа',[352,24.6,63.4,1.1],{sugars:2.03,fiber:10.7,sat:0.15,sodium:6},[{n:'склянка',g:192}],0,'Lentils, raw'],
  ['edamame','legume',168410,'Edamame, frozen','Едамаме заморожені','Edamame, frosne','соя боби',[109,11.2,7.6,4.7],{sugars:2.48,fiber:4.8,sodium:6},[{n:'склянка',g:118}],0,'Edamame, frozen, unprepared'],
  ['hummus','legume',174289,'Hummus','Хумус','Hummus','',[237,7.8,15,17.8],{sugars:0.62,fiber:5.5,sat:2.56,sodium:426},[{n:'ст. л.',g:15}],0,'Hummus, commercial'],
  ['tofu-soft','legume',172449,'Tofu, soft','Тофу мʼякий','Tofu, myk','',[61,7.2,1.2,3.7],{sugars:0.7,fiber:0.2,sat:0.53,sodium:8},[],0,'Tofu, soft, prepared with calcium sulfate and magnesium chloride (nigari)'],
  ['tempeh','legume',174272,'Tempeh','Темпе','Tempeh','',[192,20.3,7.6,10.8],{sat:2.54,sodium:9},[],0,'Tempeh'],
  ['pinto-c','legume',175200,'Pinto beans, boiled','Квасоля пінто, варена','Pintobønner, kokte','',[143,9,26.2,0.7],{sugars:0.34,fiber:9,sat:0.14,sodium:1},[{n:'склянка',g:171}],0,'Beans, pinto, mature seeds, cooked, boiled, without salt'],
  ['whitebean-can','legume',175204,'White beans, canned','Квасоля біла консервована','Hvite bønner, hermetiske','',[114,7.3,21.2,0.3],{sugars:0.29,fiber:4.8,sat:0.07,sodium:340},[{n:'склянка',g:262}],0,'Beans, white, mature seeds, canned'],
  /* Nuts, seeds, fats, sweets */
  ['chia','fat',170554,'Chia seeds','Насіння чіа','Chiafrø','',[486,16.5,42.1,30.7],{fiber:34.4,sat:3.33,sodium:16},[],0,'Seeds, chia seeds, dried'],
  ['flax','fat',169414,'Flaxseed','Насіння льону','Linfrø','лляне',[534,18.3,28.9,42.2],{sugars:1.55,fiber:27.3,sat:3.66,sodium:30},[{n:'ст. л.',g:10.3}],0,'Seeds, flaxseed'],
  ['pumpkinseed','fat',170556,'Pumpkin seeds','Гарбузове насіння','Gresskarkjerner','',[559,30.2,10.7,49.1],{sugars:1.4,fiber:6,sat:8.66,sodium:7},[{n:'жменя',g:28.35}],0,'Seeds, pumpkin and squash seed kernels, dried'],
  ['sunflower','fat',170562,'Sunflower seeds','Насіння соняшника','Solsikkekjerner','семечки',[584,20.8,20,51.5],{sugars:2.62,fiber:8.6,sat:4.46,sodium:9},[],0,'Seeds, sunflower seed kernels, dried'],
  ['peanuts','fat',173806,'Peanuts, dry-roasted','Арахіс смажений','Peanøtter, tørrristet','горіхи',[587,24.4,21.3,49.7],{sugars:4.9,fiber:8.4,sat:7.72,sodium:6},[{n:'жменя',g:28.35}],0,'Peanuts, all types, dry-roasted, without salt'],
  ['cashew','fat',170162,'Cashews','Кешʼю','Cashewnøtter','горіхи кешью',[553,18.2,30.2,43.9],{sugars:5.91,fiber:3.3,sat:7.78,sodium:12},[{n:'жменя',g:28.35}],0,'Nuts, cashew nuts, raw'],
  ['hazelnut','fat',170581,'Hazelnuts','Фундук','Hasselnøtter','лісові горіхи',[628,15,16.7,60.8],{sugars:4.34,fiber:9.7,sat:4.46,sodium:0},[{n:'жменя',g:28.35}],0,'Nuts, hazelnuts or filberts'],
  ['almondbutter','fat',168588,'Almond butter','Мигдальна паста','Mandelsmør','',[614,21,18.8,55.5],{sugars:4.43,fiber:10.3,sat:4.15,sodium:7},[{n:'ст. л.',g:16}],0,'Nuts, almond butter, plain, without salt added'],
  ['coconut','fat',170170,'Coconut, desiccated','Кокосова стружка','Kokosmasse','кокос',[660,6.9,23.7,64.5],{sugars:7.35,fiber:16.3,sat:57.22,sodium:37},[],0,'Nuts, coconut meat, dried (desiccated), not sweetened'],
  ['sesame','fat',170150,'Sesame seeds','Кунжут','Sesamfrø','',[573,17.7,23.5,49.7],{sugars:0.3,fiber:11.8,sat:6.96,sodium:11},[{n:'ст. л.',g:9}],0,'Seeds, sesame seeds, whole, dried'],
  ['tahini','fat',170189,'Tahini','Тахіні','Tahini','кунжутна паста',[595,17,21.2,53.8],{sugars:0.49,fiber:9.3,sat:7.53,sodium:115},[{n:'ст. л.',g:15}],0,'Seeds, sesame butter, tahini, from roasted and toasted kernels (most common type)'],
  ['canola-oil','fat',172336,'Rapeseed (canola) oil','Олія ріпакова','Rapsolje','олія',[884,0,0,100],{sugars:0,fiber:0,sat:7.37,sodium:0},[{n:'ст. л.',g:14},{n:'ч. л.',g:4.5}],0,'Oil, canola'],
  ['coconut-oil','fat',171412,'Coconut oil','Олія кокосова','Kokosolje','олія',[892,0,0,99.1],{sugars:0,fiber:0,sat:82.48,sodium:0},[{n:'ст. л.',g:13.6},{n:'ч. л.',g:4.5}],0,'Oil, coconut'],
  ['avocado-oil','fat',173573,'Avocado oil','Олія авокадо','Avokadoolje','олія',[884,0,0,100],{fiber:0,sat:11.56,sodium:0},[{n:'ст. л.',g:14},{n:'ч. л.',g:4.5}],0,'Oil, avocado'],
  ['maple','fat',169661,'Maple syrup','Кленовий сироп','Lønnesirup','сироп',[260,0,67,0.1],{sugars:60.46,fiber:0,sat:0.01,sodium:12},[{n:'ст. л.',g:20}],1,'Syrups, maple'],
  ['jam','fat',169641,'Jam','Джем','Syltetøy','варення конфітюр',[278,0.4,68.9,0.1],{sugars:48.5,fiber:1.1,sat:0.01,sodium:32},[{n:'ст. л.',g:20}],1,'Jams and preserves'],
  ['cocoa','fat',169593,'Cocoa powder, unsweetened','Какао-порошок без цукру','Kakaopulver, usøtet','какао',[228,19.6,57.9,13.7],{sugars:1.75,fiber:37,sat:8.07,sodium:21},[{n:'ст. л.',g:5.4}],0,'Cocoa, dry powder, unsweetened'],
  ['milkchoc','fat',167587,'Milk chocolate','Молочний шоколад','Melkesjokolade','шоколад',[535,7.7,59.4,29.7],{sugars:51.5,fiber:3.4,sat:18.51,sodium:79},[],1,'Candies, milk chocolate'],
  /* Sauces, seasonings and other (searchable; no category chip yet) */
  ['soy-sauce','other',174277,'Soy sauce','Соєвий соус','Soyasaus','соус',[53,8.1,4.9,0.6],{sugars:0.4,fiber:0.8,sat:0.07,sodium:5493},[{n:'ст. л.',g:16},{n:'ч. л.',g:5.3}],0,'Soy sauce made from soy and wheat (shoyu)'],
  ['soy-sauce-ls','other',172473,'Soy sauce, low sodium','Соєвий соус зі зниженим вмістом солі','Soyasaus, lett','соус',[57,9.1,5.6,0.3],{sugars:0.5,fiber:0.7,sat:0.04,sodium:3598},[{n:'ст. л.',g:14.2},{n:'ч. л.',g:4.5}],0,'Soy sauce made from soy and wheat (shoyu), low sodium'],
  ['mustard','other',172234,'Mustard','Гірчиця','Sennep','соус',[60,3.7,5.8,3.3],{sugars:0.92,fiber:4,sat:0.21,sodium:1104},[{n:'ч. л.',g:5}],0,'Mustard, prepared, yellow'],
  ['ketchup','other',168556,'Ketchup','Кетчуп','Ketsjup','соус',[101,1,27.4,0.1],{sugars:21.27,fiber:0.3,sat:0.01,sodium:907},[{n:'ст. л.',g:17}],1,'Catsup'],
  ['salsa','other',174524,'Salsa','Сальса','Salsa','соус',[29,1.5,6.6,0.2],{sugars:4.01,fiber:1.9,sat:0.02,sodium:711},[],0,'Sauce, salsa, ready-to-serve'],
  ['mayo','other',171009,'Mayonnaise','Майонез','Majones','соус',[680,1,0.6,74.9],{sugars:0.57,fiber:0,sat:11.7,sodium:635},[{n:'ст. л.',g:13.8}],0,'Salad dressing, mayonnaise, regular'],
  ['mayo-light','other',173594,'Mayonnaise, light','Майонез легкий','Lettmajones','соус',[238,0.4,9.2,22.2],{sugars:3.56,fiber:0,sat:3.45,sodium:827},[{n:'ст. л.',g:15}],0,'Salad dressing, mayonnaise, light'],
  ['balsamic','other',172241,'Balsamic vinegar','Бальзамічний оцет','Balsamicoeddik','соус',[88,0.5,17,0],{sugars:14.95,sat:0,sodium:23},[{n:'ст. л.',g:16}],0,'Vinegar, balsamic'],
  ['pesto','other',171580,'Pesto','Песто','Pesto','соус',[426,5,6.1,42.4],{sugars:1.92,fiber:1.7,sat:7.36,sodium:998},[],0,'Sauce, pesto, ready-to-serve, shelf stable'],
  ['broth-veg','other',171583,'Vegetable broth','Бульйон овочевий','Grønnsaksbuljong','суп',[5,0.2,0.9,0.1],{sugars:0.55,fiber:0,sat:0.03,sodium:296},[{n:'мл',g:0.93},{n:'склянка',g:221}],0,'Soup, vegetable broth, ready to serve'],
  ['broth-chk','other',174536,'Chicken broth','Бульйон курячий','Kyllingbuljong','суп',[6,0.6,0.4,0.2],{sugars:0.43,fiber:0,sat:0.01,sodium:371},[{n:'мл',g:1.05},{n:'склянка',g:249}],0,'Soup, chicken broth, ready-to-serve'],
  ['cinnamon','other',171320,'Cinnamon, ground','Кориця мелена','Kanel','спеції',[247,4,80.6,1.2],{sugars:2.17,fiber:53.1,sat:0.35,sodium:10},[{n:'ч. л.',g:2.6}],0,'Spices, cinnamon, ground'],
  ['gelatin','other',169599,'Gelatin powder','Желатин','Gelatin','',[335,85.6,0,0.1],{sugars:0,fiber:0,sat:0.07,sodium:196},[],0,'Gelatins, dry powder, unsweetened'],
  ['water','other',173647,'Water','Вода','Vann','tap still mineral',[0,0,0,0],{sugars:0,fiber:0,sat:0,sodium:4},[{n:'мл',g:1},{n:'склянка',g:237}],0,'Beverages, water, tap, drinking'],
  ['sparkling','other',174842,'Sparkling water','Вода газована','Kullsyrevann','mineral club soda seltzer farris мінеральна содова',[0,0,0,0],{sugars:0,fiber:0,sat:0,sodium:21},[{n:'мл',g:1},{n:'склянка',g:237}],0,'Beverages, carbonated, club soda'],
  ['herbal-tea','other',173232,'Herbal tea','Травʼяний чай','Urtete','mint chamomile rooibos мʼята ромашка каркаде',[1,0,0.2,0],{sugars:0,fiber:0,sat:0,sodium:1},[{n:'мл',g:1},{n:'склянка',g:237}],0,'Beverages, tea, herb, other than chamomile, brewed']
];
/* ---------- how people type a food: the search vocabulary ----------
   Read by foodMatches() and foodSuggest() in domain/food.js. Input only:
   nothing here is ever shown. Ivan, 21 Dec: «чи підбирає коли ти пишеш слова
   з тайпу… іншу варіацію слова… це одне і те ж саме, але люди можуть
   по-іншому це писати».

   fold      letters the Ukrainian and Russian spellings of one word differ
             by, collapsed for the comparison only («сыр» meets «сир»,
             «мёд» meets «мед»). й and ї already lose their marks in foldText.
   vowels    a four-letter word ending in one of these is also tried without
             it: «рису» finds «рис», «eple» finds «eple»'s plural.
   translit  Ukrainian or Russian typed in Latin letters («grechka»,
             «tvorog», «yaytse»), longest spellings first.
   back      the other way: an English word typed in Cyrillic («чікен»),
             used only for "did you mean".
   syn       words that name the same food, one group per line. Each entry
             is the start of a word: a query word that begins with one of
             them («курицею») also looks for every other entry of its group.
             Entries of three letters or fewer match whole words only, so
             «сир» never reaches «сирий». Russian spellings people still
             type, British and American English, Norwegian.
   apart     words that make another food of the one they stand beside:
             cottage cheese is not what "cheese" or "ost" asks for, nor milk
             chocolate what "melk" asks for (Ivan's searches, 21 Dec). A
             food whose name, in the alphabet the query is typed in, holds
             one (anywhere in a word: "melkesjokolade") comes after the
             foods that do not, unless the query holds it too. Ukrainian
             «сир» is both cheese and «сир кисломолочний», so the Ukrainian
             name of cottage cheese is not marked. */
const FOOD_SEARCH={
  fold:{'і':'и','ы':'и','є':'е','э':'е','ґ':'г','ь':'','ъ':''},
  vowels:'aeiouyåøæаеєиіїоуюяыэ',
  translit:[['shch','щ'],['sch','щ'],['zh','ж'],['kh','х'],['ch','ч'],['sh','ш'],['ts','ц'],['ya','я'],['ia','я'],
    ['yu','ю'],['iu','ю'],['ye','е'],['yo','е'],['yi','и'],['a','а'],['b','б'],['v','в'],['w','в'],['g','г'],['h','г'],
    ['d','д'],['e','е'],['z','з'],['i','и'],['y','и'],['j','и'],['k','к'],['l','л'],['m','м'],['n','н'],['o','о'],
    ['p','п'],['r','р'],['s','с'],['t','т'],['u','у'],['f','ф'],['c','к'],['q','к'],['x','кс']],
  back:[['щ','sch'],['ж','zh'],['х','h'],['ч','ch'],['ш','sh'],['ц','ts'],['ю','yu'],['я','ya'],['є','ye'],['ї','yi'],
    ['а','a'],['б','b'],['в','v'],['г','g'],['ґ','g'],['д','d'],['е','e'],['з','z'],['и','i'],['і','i'],['й','y'],
    ['к','k'],['л','l'],['м','m'],['н','n'],['о','o'],['п','p'],['р','r'],['с','s'],['т','t'],['у','u'],['ф','f'],
    ['ы','y'],['э','e'],['ё','e'],['ь',''],['ъ','']],
  syn:[
    'курк куряч курятин курин куриц курочк курят chicken kylling',
    'філе филе fillet filet',
    'грудк breast bryst',
    'стегн бедр бедрышк thigh lår',
    'яйц яєц яєчк яич egg',
    'білок білк белок белк',
    'жовток жовтк желток желтк yolk plomme',
    'греч buckwheat bokhvet',
    'вівсян овсян овес геркулес oat havre',
    'пластівц хлопь flake',
    'макарон спагет spaghett macaroni',
    'локшин лапш вермиш noodle nudler',
    'хліб хлеб bread brød',
    'картопл картоф картошк бульб potat potet',
    'батат søtpotet',
    'огір огур cucumber agurk',
    'помідор томат tomat',
    'морков моркв carrot gulrot gulrøt',
    'буряк бурак свекл свёкл beet rødbet',
    'цибул лук onion løk',
    'часник чеснок garlic hvitløk',
    'капуст cabbage kål',
    'цвітн цветн cauliflower blomkål',
    'кабачок кабачк цукін цукин zucchini courgette squash',
    'баклажан eggplant aubergine',
    'гриб печериц шампін шампин mushroom sjampinjong',
    'горош горох pea erter',
    'квасол фасол bean bønne',
    'нут chickpea garbanzo kikert',
    'сочевиц чечевиц lentil linse',
    'кукуруд кукуруз corn mais',
    'полуниц клубник клубніка strawberr jordbær',
    'чорниц черник лохин голубик blueberr blåbær',
    'малин raspberr bringebær',
    'вишн черешн cherr kirsebær',
    'яблук яблок apple eple',
    'груш pear pære',
    'виноград grape drue',
    'родзинк изюм ізюм raisin rosin',
    'лосос сьомг семг salmon laks',
    'тріск треск cod torsk',
    'тунец тунц tuna tunfisk',
    'скумбри макрел mackerel makrell',
    'оселед сельд селедк herring sild',
    'креветк shrimp prawn reke reker',
    'індич индейк индюш turkey kalkun',
    'ялович говяж говядин beef storfe',
    'свинин свиняч pork svin',
    'фарш mince minced ground kjøttdeig',
    'шинк ветчин ham skinke',
    'молок milk melk mjølk',
    'сир cheese ost',
    'творог творож cottage curd',
    'йогурт yogurt yoghurt yoghourt jogurt',
    'сметан rømme',
    'вершк сливк cream fløte',
    'масл олія олії oil olje',
    'вершков сливочн butter smør',
    'оливк оливков olive oliven',
    'горіх орех nut nøtt',
    'мигдал миндал almond mandel',
    'арахіс арахис peanut peanøtt',
    'насінн семечк семен seed frø',
    'протеїн протеин whey сироватк сыворотк protein',
    'цукор сахар sugar sukker',
    'мед honey honning',
    'вода water vann',
    'варен відвар отвар boiled cooked kokt kokte',
    'смажен жарен fried stekt',
    'запечен печен baked bakt',
    'сирий сира сире сирі сыро raw rå',
    'заморож frozen fryst frosne',
    'консерв canned hermetisk'],
  apart:['cottage hytteost творог','chocolate sjokolad шоколад']
};
