/* OVERHUMAN — which picture a food gets
   A food name, in whatever language the shop or the database wrote it, mapped
   to one of the illustrations in data/food-icons.js. The names that come in
   are Norwegian shop names ("Coop Kjøttdeig Av Svin 9%"), English database
   names ("Chicken Breast Grilled"), Ukrainian and Russian packet names
   ("КРУПА МАННА"), so every rule carries all four.

   Order matters: the first rule that matches wins, and the specific ones come
   first — "appelsinjuice" is a juice before it is an orange, "kyllingpålegg"
   is chicken, "sjokolademelk" is milk, not chocolate. Anything that matches
   nothing gets the plate, which is what MacroFactor does too.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/
const FOOD_KIND_RULES=[
  /* drinks first: a juice, a shake or a coffee is named after what is in it */
  ['potable-water',/\b(water|vann|farris|imsdal)\b|(^| )вода( |$)|mineralvann|sparkling/],
  ['hot-beverage',/coffee|kaffe|espresso|cappuccino|latte|americano|кава|кофе/],
  ['teacup-without-handle',/\btea\b|\bte\b|чай|matcha/],
  ['beverage-box',/juice|\bjus\b|smoothie|сік|сок|nektar|nectar/],
  ['cup-with-straw',/shake|protein ?drikk|protein ?drink|isolate|whey|cola|pepsi|fanta|sprite|brus|soda|energy ?drink|red ?bull|monster|burn\b|протеїн|протеин/],
  ['beer-mug',/\b(beer|øl|pils|lager|ipa|пиво)\b/],
  ['wine-glass',/\b(wine|vin|вино)\b/],
  ['glass-of-milk',/milk|melk|молок|кефір|кефир|kefir|ряжанк|biola|cultura/],

  /* dairy and eggs */
  ['egg',/\begg|eggs|\begg\b|яйц|яєц|яйк|omelet|омлет/],
  ['bowl-with-spoon',/yog|yoghurt|jogurt|йогурт|skyr|kvarg|quark|cottage|сир кисломол|творог|кисломол|\boat|havre|грануол|granola|müsli|musli|muesli|porridge|grøt|вівсян|овсян|frokostbland|cereal|пластів|хлоп/],
  ['cheese-wedge',/chees|\bost\b|ostehøvel|norvegia|jarlsberg|mozzarel|parmes|cheddar|feta|brie|gouda|(^| )сир( |$)|сыр|halloumi|ricotta|mascarpone|brunost|geitost/],
  ['butter',/butter|smør|масло вершк|сливочн|margarin|bremykt/],

  /* meat and fish */
  ['bacon',/bacon|бекон|sidefles/],
  ['poultry-leg',/chicken|kylling|курк|куриц|(^| )кур( |$)|курят|turkey|kalkun|індич|индей|\bduck\b/],
  ['fish',/fish|fisk|риб|рыб|salmon|laks|лосос|сьомг|cod|torsk|тріск|треск|tuna|tunfisk|тунец|тунець|makrell|mackerel|скумбр|\bsei\b|seifil|hyse|haddock|ørret|trout|sild|herring|оселед|сельд/],
  ['shrimp',/shrimp|prawn|reker|креветк/],
  ['crab',/crab|krabbe|краб/],
  ['cut-of-meat',/kjøttdeig|kjøttboll|kjøttkak|minced|\bmince\b|ground (beef|pork|meat)|beef|storfe|okse|яловичин|говядин|pork|svin|свинин|biff|steak|стейк|entrecote|indrefil|lamb|lam\b|баранин|\bham\b|skinke|шинк|ветчин|kebab|karbonade|фарш|м'ясо|мясо|meat|kjøtt/],
  ['meat-on-bone',/ribbe|ribs|ребр|pinnekjøtt|wienerpølse|pølse|sausage|ковбас|колбас|сосис|salami|салямі|салями/],

  /* grains and dishes */
  ['spaghetti',/pasta|spaghetti|spagetti|макарон|спагет|penne|fusilli|lasagn|nudl|noodle|локшин|лапш|tortellin|ravioli/],
  ['curry-rice',/curry|карі|карри|tikka|masala/],
  ['cooked-rice',/\brice\b|\bris\b|рис|risotto|basmati|jasmin|bulgur|булгур|couscous|кускус|quinoa|кіноа|киноа|крупа|гречк|buckwheat|bokhvete|манн|semolin|perlegryn|перлов|пшон|millet/],
  ['pizza',/pizza|піца|пицц|grandiosa/],
  ['hamburger',/burger|бургер/],
  ['taco',/taco|тако/],
  ['burrito',/burrito|wrap|буріто|буррито|tortilla|тортил|lefse|lompe/],
  ['sandwich',/sandwich|сендвіч|сэндвич|бутерброд|toast|тост|baguett.*fyll/],
  ['sushi',/sushi|суші|суши|maki|nigiri/],
  ['dumpling',/dumpling|вареник|пельмен|gyoza|dim ?sum/],
  ['pancakes',/pancake|pannekake|млинц|блин|оладк|сирник|сырник|lapper/],
  ['waffle',/waffle|vaffel|вафл/],
  ['croissant',/croissant|круасан|круассан|wienerbrød|bolle|булоч|kanelbolle|skolebrød/],
  ['bagel',/bagel|бейгл/],
  ['baguette-bread',/baguett|багет|ciabatta|чіабат/],
  ['bread',/bread|brød|хліб|хлеб|loaf|rundstykk|knekkebrød|crispbread|fullkorn|grovbrød|рисові хлібці|хлібц|wasa|kneip/],
  ['flatbread',/flatbread|naan|pita|піта|лаваш|lavash/],
  ['steaming-bowl',/soup|suppe|суп|борщ|borsch|бульйон|бульон|broth|ramen|pho\b/],
  ['pot-of-food',/stew|gryte|рагу|chili|chilli|плов|plov|lapskaus|toro|middag|dinner|ready meal|ferdigrett|fjordland/],
  ['green-salad',/salad|salat|салат|bowl/],

  /* fruit */
  ['banana',/banan/],
  ['red-apple',/apple|eple|яблу|яблок/],
  ['tangerine',/orange|appelsin|апельсин|mandarin|мандарин|clementin|klementin|grapefruit|грейпфрут/],
  ['lemon',/lemon|sitron|лимон|lime\b|лайм/],
  ['grapes',/grape|drue|виноград|rosin|raisin|родзинк|изюм/],
  ['strawberry',/strawberr|jordbær|полуниц|клубник/],
  ['blueberries',/blueberr|blåbær|чорниц|черник|berries|bær\b|ягід|ягод|bringebær|raspberr|малин/],
  ['pear',/pear|pære|груш/],
  ['peach',/peach|fersken|персик|nectarin|nektarin|apricot|aprikos|абрикос/],
  ['cherries',/cherr|kirsebær|вишн|черешн/],
  ['watermelon',/watermelon|vannmelon|кавун|арбуз/],
  ['melon',/melon|диня|дыня/],
  ['pineapple',/pineapple|ananas|ананас/],
  ['mango',/mango|манго/],
  ['kiwi-fruit',/kiwi|ківі|киви/],
  ['coconut',/coconut|kokos|кокос/],
  ['avocado',/avocado|avokado|авокадо|guacamole/],

  /* vegetables */
  ['tomato',/tomat|томат|помідор|помидор|ketchup|кетчуп/],
  ['roasted-sweet-potato',/sweet ?potato|søtpotet|батат/],
  ['potato',/potato|potet|картопл|картофел|fries|pommes|chips|чіпс|чипс|\bmos\b/],
  ['carrot',/carrot|gulrot|морква|морков/],
  ['ear-of-corn',/\bcorn\b|mais|кукурудз|кукуруз/],
  ['broccoli',/broccol|brokkoli|брокол|cauliflower|blomkål|цвітна капуст/],
  ['cucumber',/cucumber|agurk|огір|огур|zucchini|squash|кабач/],
  ['leafy-green',/spinach|spinat|шпинат|lettuce|ruccola|rucola|kale|grønnkål|kål\b|cabbage|капуст|vegetable|grønnsak|овоч|овощ/],
  ['bell-pepper',/paprika|bell pepper|перець болг|перец болг|солодкий перець/],
  ['hot-pepper',/chili|jalape|чилі/],
  ['onion',/onion|løk|цибул|лук/],
  ['garlic',/garlic|hvitløk|часник|чеснок/],
  ['mushroom',/mushroom|sopp|champignon|гриб|печериц/],
  ['eggplant',/eggplant|aubergine|баклажан/],
  ['olive',/olive|oliven|олив|маслин/],
  ['pea-pod',/\bpea|erter|горох|горошок|edamame/],
  ['beans',/bean|bønn|квасол|фасол|lentil|linser|сочевиц|чечевиц|chickpea|kikert|нут|hummus|хумус/],

  /* nuts, sweets, snacks */
  ['peanuts',/peanut|peanøtt|арахіс|арахис|\bnut|nøtt|горіх|орех|mandel|almond|мигдал|миндал|cashew|кеш'ю|кешью|walnut|valnøtt/],
  ['chocolate-bar',/chocolate|sjokolade|шоколад|kvikk lunsj|freia|snickers|mars\b|twix|bounty|kitkat|protein ?bar|proteinbar|батончик|bar\b/],
  ['cookie',/cookie|kjeks|печив|печень|biscuit|oreo|digestive|cracker|крекер/],
  ['doughnut',/donut|doughnut|smultring|пончик/],
  ['birthday-cake',/cake|kake|торт|тістеч|пирожн/],
  ['pie',/pie\b|pai\b|пиріг|пирог/],
  ['soft-ice-cream',/ice ?cream|iskrem|морозив|мороженое|gelato/],
  ['candy',/candy|godteri|smågodt|цукерк|конфет|gummy|seigmenn|marshmallow/],
  ['honey-pot',/honey|honning|(^| )мед( |$)|мёд|syrup|sirup|jam\b|syltetøy|варення|варенье|nutella|peanut butter|peanøttsmør/],
  ['popcorn',/popcorn|попкорн/],
  ['pretzel',/pretzel|крендел/],
  ['shallow-pan-of-food',/tofu|тофу/],
  ['candy',/\bsugar|цукор|сахар|sukker/],
  ['salt',/\bsalt|сіль|соль|spice|krydder|спеці|специ/]
];

/* Lower-case, ø/æ/å kept (the rules use them), punctuation to spaces so that
   "9%" or "«КРУПА»" do not glue words together. */
function foodKindText(s){
  return String(s==null?'':s).toLowerCase().replace(/[«»"“”„()\[\],.;:!?%/+*]+/g,' ').replace(/\s+/g,' ').trim();
}
/* The illustration key for a food name. The name is read with its brand in
   front of it, as the app stores it ("Coop · Kjøttdeig"), and a brand rarely
   matches anything, so it does no harm; a brand that IS the food (Fjordland
   ready meals) is in the rules on purpose. */
function foodKind(name){
  const s=foodKindText(name);
  if(!s)return'fork-and-knife';
  for(let i=0;i<FOOD_KIND_RULES.length;i++)if(FOOD_KIND_RULES[i][1].test(s))return FOOD_KIND_RULES[i][0];
  return'fork-and-knife';
}
