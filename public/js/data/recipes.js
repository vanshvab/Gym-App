/* OVERHUMAN — the recipe catalogue: 36 dishes of our own

   The set, its grams and its levels are claude/tasks/recipes.md §10. Nothing about energy or macros is written
   here: domain/recipe-rules.js works every number out of FOOD_BASE (data/foods.js), so a corrected food corrects
   its recipes. Names, the line under them and the cooking steps are in data/strings/recipes.js, written by us from
   the ingredients; no text or structure is taken from any site.

     id      stable, never reused: hearts and picture files point at it
     level   strict | balanced | flexible — the recipe passes that level's gates (RECIPE_GATE)
     meal    breakfast | snack1 | lunch | snack2 | dinner | sweets
     prep, cook   minutes;  wait 'night' = then it stands in the fridge overnight
     tech    what the cooking takes; recipeDiff() reads the difficulty off it
     trace   spices and herbs to taste: under 5 kcal a portion, so not counted
     img     the picture public/img/recipes/<id>.webp (1200 x 900), <id>-m.webp (720 x 540) and <id>-s.webp (480 x 360): a real photo and its
             author, or an AI illustration and its tool, as the table "Recipe pictures" in LICENSES.md records
     items   [food id in FOOD_BASE, grams for ONE portion], in the state the food's name says (raw meat, dry rice) */
const RECIPES=[
  {id:'spinach-omelette',level:'strict',meal:'breakfast',prep:5,cook:8,tech:['pan'],steps:5,trace:['salt','pepper'],
    img:{kind:'photo',by:'Louis Hansel'},
    items:[['egg-raw',50],['egg-white',250],['spinach',60],['tomato',100]]},
  {id:'protein-oats',level:'strict',meal:'breakfast',prep:2,cook:8,tech:['boil'],steps:4,trace:['cinnamon','salt'],
    img:{kind:'photo',by:'Susan Wilkinson'},
    items:[['oats-r',50],['whey',32],['blueb',60],['banana',50],['chia',5],['water',250]]},
  {id:'yogurt-berries',level:'strict',meal:'snack1',prep:5,cook:0,tech:[],steps:3,trace:[],
    img:{kind:'photo',by:'Wesual Click'},
    items:[['gy-0',250],['strawb',100],['blueb',50]]},
  {id:'cottage-toast',level:'strict',meal:'snack1',prep:3,cook:3,tech:['toast'],steps:3,trace:['pepper','dill'],
    img:{kind:'photo',by:'Rafael Maggion'},
    items:[['cottage-1',150],['bread-ww',32],['tomato',60]]},
  {id:'chicken-rice-broccoli',level:'strict',meal:'lunch',prep:10,cook:30,tech:['boil','pan'],steps:5,trace:['salt','pepper','paprika'],
    img:{kind:'photo',by:'Sonny Mauricio'},
    items:[['chk-raw',180],['rice-b-r',50],['broc-raw',150],['pepper-red',80],['olive-oil',5],['lemon-j',10],['water',110]]},
  {id:'shrimp-stirfry',level:'strict',meal:'lunch',prep:10,cook:8,tech:['pan'],steps:4,trace:['pepper'],
    img:{kind:'photo',by:'Hanxiao Xu'},
    items:[['shrimp-c',200],['broc-raw',200],['pepper-red',100],['garlic',6],['soy-sauce-ls',15],['olive-oil',5]]},
  {id:'banana-shake',level:'strict',meal:'snack2',prep:3,cook:0,tech:['blend'],steps:3,trace:[],
    img:{kind:'photo',by:'Elena Leya'},
    items:[['banana',100],['milk-0',250],['whey',32]]},
  {id:'veg-yogurt-dip',level:'strict',meal:'snack2',prep:10,cook:0,tech:[],steps:3,trace:['salt','pepper'],
    img:{kind:'ai',by:'Canva AI'},
    items:[['gy-0',200],['cucumber',120],['carrot',80],['pepper-red',80],['garlic',3]]},
  {id:'cod-greens',level:'strict',meal:'dinner',prep:10,cook:10,tech:['boil','pan'],steps:5,trace:['salt','pepper','dill'],
    img:{kind:'ai',by:'Canva AI'},
    items:[['cod-r',250],['broc',200],['spinach',50],['tomato',150],['cucumber',100],['olive-oil',6],['lemon-j',10]]},
  {id:'tuna-salad',level:'strict',meal:'dinner',prep:5,cook:10,tech:['boil'],steps:4,trace:['salt','pepper'],
    img:{kind:'photo',by:'Farhad Ibrahimzade'},
    items:[['tuna-can',150],['egg-boil',50],['tomato',120],['rocket',40],['lemon-j',10]]},
  {id:'eggwhite-pancakes',level:'strict',meal:'sweets',prep:8,cook:12,tech:['batter','pan'],steps:5,trace:['cinnamon','salt'],
    img:{kind:'photo',by:'Yulia Khlebnikova'},
    items:[['egg-white',150],['oats-r',40],['banana',60],['gy-0',60],['strawb',60]]},
  {id:'baked-apple',level:'strict',meal:'sweets',prep:5,cook:30,tech:['oven'],steps:4,trace:['cinnamon'],
    img:{kind:'ai',by:'Canva AI'},
    items:[['apple',182],['gy-0',220]]},
  {id:'eggs-on-toast',level:'balanced',meal:'breakfast',prep:5,cook:10,tech:['pan'],steps:5,trace:['salt','pepper'],
    img:{kind:'photo',by:'amirali mirhashemian'},
    items:[['egg-raw',100],['egg-white',100],['bread-ww',64],['tomato',100],['mushroom',100]]},
  {id:'overnight-oats',level:'balanced',meal:'breakfast',prep:5,cook:0,tech:[],wait:'night',steps:4,trace:[],
    img:{kind:'photo',by:'Alisha Hieb'},
    items:[['oats-r',50],['gy-0',220],['milk-0',100],['blueb',50],['raspb',50]]},
  {id:'tuna-sandwich',level:'balanced',meal:'snack1',prep:7,cook:0,tech:[],steps:4,trace:['salt','pepper'],
    img:{kind:'photo',by:'Youjeen Cho'},
    items:[['bread-ww',64],['tuna-can',100],['gy-0',30],['tomato',50],['rocket',15]]},
  {id:'cottage-berries',level:'balanced',meal:'snack1',prep:3,cook:0,tech:[],steps:3,trace:[],
    img:{kind:'photo',by:'Lala Azizli'},
    items:[['cottage',200],['oats-r',20],['blackb',80]]},
  {id:'burrito-bowl',level:'balanced',meal:'lunch',prep:10,cook:20,tech:['boil','pan'],steps:6,trace:['salt','pepper','cumin','paprika'],
    img:{kind:'photo',by:'Andrew Relf'},
    items:[['chk-raw',160],['rice-w-r',60],['bean-c',80],['corn-can',50],['pepper-red',80],['gy-0',40],['lemon-j',10],['olive-oil',5]]},
  {id:'pork-potatoes',level:'balanced',meal:'lunch',prep:10,cook:35,tech:['oven','pan'],steps:5,trace:['salt','pepper'],
    img:{kind:'ai',by:'Canva AI'},
    items:[['pork-tend-r',180],['pot-raw',250],['carrot',100],['olive-oil',8]]},
  {id:'yogurt-bowl',level:'balanced',meal:'snack2',prep:5,cook:0,tech:[],steps:4,trace:[],
    img:{kind:'photo',by:'Esra Afşar'},
    items:[['gy-0',250],['banana',60],['strawb',80],['oats-r',20],['pb',10],['chia',5]]},
  {id:'berry-smoothie',level:'balanced',meal:'snack2',prep:4,cook:0,tech:['blend'],steps:3,trace:[],
    img:{kind:'photo',by:'Denis'},
    items:[['gy-0',200],['milk-1',150],['blueb',60],['raspb',60],['banana',60]]},
  {id:'chili',level:'balanced',meal:'dinner',prep:10,cook:25,tech:['sauce','pan'],steps:5,trace:['salt','cumin','paprika'],
    img:{kind:'ai',by:'Canva AI'},
    items:[['beef90-r',150],['bean-c',120],['tom-crush',200],['onion',60],['garlic',6],['pepper-red',80]]},
  {id:'chicken-curry',level:'balanced',meal:'dinner',prep:10,cook:25,tech:['sauce','pan'],steps:5,trace:['salt','curry'],
    img:{kind:'photo',by:'gabbiistudios'},
    items:[['chk-raw',170],['rice-w-r',60],['gy-0',60],['tom-crush',150],['onion',60],['garlic',6],['olive-oil',6]]},
  {id:'chia-pudding',level:'balanced',meal:'sweets',prep:7,cook:0,tech:[],wait:'night',steps:4,trace:[],
    img:{kind:'photo',by:'Milada Vigerova'},
    items:[['chia',25],['milk-0',150],['gy-0',150],['raspb',80]]},
  {id:'syrnyky',level:'balanced',meal:'sweets',prep:15,cook:12,tech:['batter','pan'],steps:5,trace:['salt'],
    img:{kind:'photo',by:'Masha Koko'},
    items:[['cottage-1',200],['egg-raw',50],['oats-r',30],['butter',5],['strawb',60],['blueb',30],['gy-0',50]]},
  {id:'avocado-egg-toast',level:'flexible',meal:'breakfast',prep:5,cook:5,tech:['pan'],steps:4,trace:['salt','pepper'],
    img:{kind:'photo',by:'Ben Kolde'},
    items:[['bread-ww',64],['avocado',50],['egg-raw',100],['lemon-j',5]]},
  {id:'shakshuka',level:'flexible',meal:'breakfast',prep:10,cook:18,tech:['sauce','pan'],steps:5,trace:['salt','cumin','paprika'],
    img:{kind:'photo',by:'Toa Heftiba'},
    items:[['egg-raw',150],['bread-ww',32],['tom-crush',250],['pepper-red',80],['onion',50],['garlic',6],['olive-oil',7]]},
  {id:'yogurt-honey-walnut',level:'flexible',meal:'snack1',prep:3,cook:0,tech:[],steps:3,trace:[],
    img:{kind:'ai',by:'Figma AI, gpt-image-2.5-flare'},
    items:[['gy-full',200],['honey',7],['walnut',15]]},
  {id:'quesadilla',level:'flexible',meal:'snack1',prep:5,cook:6,tech:['pan'],steps:4,trace:['paprika'],
    img:{kind:'photo',by:'Lottie Griffiths'},
    items:[['tortilla-w',49],['chk-cook',80],['cheddar',30],['pepper-red',50]]},
  {id:'caesar',level:'flexible',meal:'lunch',prep:10,cook:17,tech:['sauce','pan'],steps:4,trace:['salt','pepper'],
    img:{kind:'photo',by:'Orkun Orcan'},
    items:[['chk-raw',160],['romaine',150],['bread-w',25],['parmesan',15],['gy-0',40],['olive-oil',8],['lemon-j',10],['garlic',3]]},
  {id:'salmon-mash',level:'flexible',meal:'lunch',prep:10,cook:25,tech:['boil','pan'],steps:5,trace:['salt','pepper'],
    img:{kind:'photo',by:'jeff ahmadi'},
    items:[['salmon-r',150],['pot-raw',250],['milk-1',40],['spinach',80],['carrot',60],['olive-oil',5]]},
  {id:'caprese',level:'flexible',meal:'snack2',prep:5,cook:0,tech:[],steps:3,trace:['salt','pepper','basil'],
    img:{kind:'photo',by:'Bryony Elena'},
    items:[['mozz-ps',80],['tomato',200],['olive-oil',5]]},
  {id:'turkey-cheese-sandwich',level:'flexible',meal:'snack2',prep:5,cook:0,tech:[],steps:4,trace:['pepper'],
    img:{kind:'ai',by:'Figma AI, gpt-image-2.5-flare'},
    items:[['bread-ww',64],['turkey-c',60],['cheddar',21],['tomato',50],['romaine',20]]},
  {id:'bolognese',level:'flexible',meal:'dinner',prep:10,cook:27,tech:['sauce','boil'],steps:6,trace:['salt','pepper','oregano'],
    img:{kind:'photo',by:'Homescreenify'},
    items:[['beef90-r',120],['pasta-r',80],['tom-crush',200],['carrot',40],['onion',40],['garlic',3],['olive-oil',5],['parmesan',10]]},
  {id:'burger',level:'flexible',meal:'dinner',prep:10,cook:10,tech:['sauce','pan'],steps:5,trace:['salt','pepper'],
    img:{kind:'photo',by:'amirali mirhashemian'},
    items:[['beef90-r',130],['bun',44],['cheddar',21],['tomato',40],['romaine',20],['onion',15],['cucumber',20],['gy-0',30],['tom-paste',5]]},
  {id:'banana-pancakes',level:'flexible',meal:'sweets',prep:8,cook:12,tech:['batter','pan'],steps:5,trace:['cinnamon','salt','baking'],
    img:{kind:'ai',by:'Figma AI, gpt-image-2.5-flare'},
    items:[['banana',100],['egg-raw',100],['oats-r',40],['cottage',100],['darkchoc',10]]},
  {id:'choc-yogurt-mousse',level:'flexible',meal:'sweets',prep:10,cook:0,tech:['melt'],steps:4,trace:[],
    img:{kind:'photo',by:'Adam Bartoszewicz'},
    items:[['gy-full',200],['cocoa',10],['darkchoc',10],['strawb',80],['honey',5]]}
];
/* The meals in the order of a day; the catalogue has one row for each. */
const RECIPE_MEALS=['breakfast','snack1','lunch','snack2','dinner','sweets'];
const RECIPE_LEVELS=['strict','balanced','flexible'];
/* Amounts people count rather than weigh: food id → [its unit in FOOD_BASE by place, the word for it (recipes.u.*)]. */
const RECIPE_COUNT={'egg-raw':[0,'piece'],'egg-boil':[0,'piece'],'apple':[0,'piece'],'tortilla-w':[0,'piece'],'bun':[0,'piece'],
  'bread-ww':[0,'slice'],'bread-w':[0,'slice'],'cheddar':[0,'slice'],'garlic':[0,'clove'],'whey':[0,'scoop'],
  'honey':[0,'tsp'],'butter':[0,'tsp'],'soy-sauce-ls':[0,'tbsp']};
/* Foods sold with or without sugar added, for which USDA gives no added-sugar figure: a dish with one of them never says
   "No added sugar", because we cannot show that it is true. The last three lines are no ingredients of ours: a person may
   put them in (recipeSwap). */
const RECIPE_SUGAR_UNSURE=['bread-ww','bread-w','bun','tortilla-w','pb','tom-crush','tom-paste','corn-can','soy-sauce-ls','whey',
  'bread-rye','tortilla-ww','pita-ww','pita-w','ricecake','fries-oven','ham','turkey-deli','kielbasa','bloodsaus','tom-can','kidney-can',
  'chick-can','whitebean-can','hummus','almondbutter','peanuts','coconut','coconutmilk','soy-sauce','mustard','mayo','mayo-light','salsa',
  'balsamic','pesto','broth-veg','broth-chk','horseradish','pickle','sauerkraut','varenyky','holubtsi'];
