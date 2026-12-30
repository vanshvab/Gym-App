/* OVERHUMAN — the nutrients beyond the four
   Fibre, sugars, the kinds of fat, amino acids, vitamins and minerals, per
   100 g, for the detail screen of a food. Two sources fill them:

     Open Food Facts  `nutriments`, every value in grams per 100 g whatever
                      the nutrient (vitamin C 0.012 means 12 mg), and only
                      what the maker printed — usually fibre, sugars,
                      saturates and salt, rarely more.
     USDA FoodData    `foodNutrients`, keyed by the nutrient numbers of the
     Central          SR tables, in their own units. The full profile:
                      amino acids, every vitamin and mineral. This is the
                      database MacroFactor's generic foods come from.

   Stored in the unit the row is shown in (mg, mcg or g), so the screen never
   converts. A nutrient the source did not give is absent, not zero: "0 mg
   vitamin C" and "nobody measured it" are different statements.

   THE DAILY REFERENCES are the US/Canadian DRIs for adults (RDA, or AI where
   there is no RDA; for sodium the chronic-disease reduction intake), with the
   male figure where the sexes differ unless the profile says female, and
   the 19-50 figure unless the age (NUT_AGE) says another. Amino
   acids are the WHO/FAO/UNU 2007 requirements per kilogram of bodyweight,
   times the trend weight. They are a reference line, not a target the app
   steers by — the engine steers by kcal and protein only.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/
/* @source S70 */
const NUTRIENTS=[
  /* key, uk name, en name, unit, group, OFF key, FDC number(s), DRI male, DRI female */
  ['fiber','Клітковина','Fiber','g','carb','fiber','291',38,25],
  ['starch','Крохмаль','Starch','g','carb','starch','209'],
  ['sugars','Цукри','Sugars','g','carb','sugars','269'],
  ['added','Доданий цукор','Added sugars','g','carb','added-sugars','539'],
  ['sat','Насичені','Saturated','g','fat','saturated-fat','606'],
  ['mono','Мононенасичені','Monounsaturated','g','fat','monounsaturated-fat','645'],
  ['poly','Поліненасичені','Polyunsaturated','g','fat','polyunsaturated-fat','646'],
  ['trans','Трансжири','Trans fat','g','fat','trans-fat','605'],
  ['o3','Омега-3','Omega-3','g','fat','omega-3-fat','',1.6,1.1],
  ['ala','Омега-3 ALA','Omega-3 ALA','g','fat','alpha-linolenic-acid','851|619',1.6,1.1],
  ['epa','Омега-3 EPA','Omega-3 EPA','g','fat','eicosapentaenoic-acid','629'],
  ['dha','Омега-3 DHA','Omega-3 DHA','g','fat','docosahexaenoic-acid','621'],
  ['o6','Омега-6','Omega-6','g','fat','omega-6-fat','',17,12],
  ['chol','Холестерин','Cholesterol','mg','fat','cholesterol','601'],
  ['cys','Цистеїн','Cysteine','g','amino','cysteine','507',4.1],
  ['his','Гістидин','Histidine','g','amino','histidine','512',10],
  ['ile','Ізолейцин','Isoleucine','g','amino','isoleucine','503',20],
  ['leu','Лейцин','Leucine','g','amino','leucine','504',39],
  ['lys','Лізин','Lysine','g','amino','lysine','505',30],
  ['met','Метіонін','Methionine','g','amino','methionine','506',10.4],
  ['phe','Фенілаланін','Phenylalanine','g','amino','phenylalanine','508',15],
  ['thr','Треонін','Threonine','g','amino','threonine','502',15],
  ['trp','Триптофан','Tryptophan','g','amino','tryptophan','501',4],
  ['tyr','Тирозин','Tyrosine','g','amino','tyrosine','509',10],
  ['val','Валін','Valine','g','amino','valine','510',26],
  ['b1','B1, тіамін','B1, Thiamine','mg','vit','vitamin-b1','404',1.2,1.1],
  ['b2','B2, рибофлавін','B2, Riboflavin','mg','vit','vitamin-b2','405',1.3,1.1],
  ['b3','B3, ніацин','B3, Niacin','mg','vit','vitamin-pp','406',16,14],
  ['b5','B5, пантотенова кислота','B5, Pantothenic acid','mg','vit','pantothenic-acid','410',5,5],
  ['b6','B6, піридоксин','B6, Pyridoxine','mg','vit','vitamin-b6','415',1.3,1.3],
  ['b12','B12, кобаламін','B12, Cobalamin','mcg','vit','vitamin-b12','418',2.4,2.4],
  ['folate','Фолат','Folate','mcg','vit','vitamin-b9','435|417',400,400],
  ['vita','Вітамін A','Vitamin A','mcg','vit','vitamin-a','320',900,700],
  ['vitc','Вітамін C','Vitamin C','mg','vit','vitamin-c','401',90,75],
  ['vitd','Вітамін D','Vitamin D','mcg','vit','vitamin-d','328',15,15],
  ['vite','Вітамін E','Vitamin E','mg','vit','vitamin-e','323',15,15],
  ['vitk','Вітамін K','Vitamin K','mcg','vit','vitamin-k','430',120,90],
  ['calcium','Кальцій','Calcium','mg','min','calcium','301',1000,1000],
  ['copper','Мідь','Copper','mg','min','copper','312',0.9,0.9],
  ['iron','Залізо','Iron','mg','min','iron','303',8,18],
  ['magnesium','Магній','Magnesium','mg','min','magnesium','304',420,320],
  ['manganese','Марганець','Manganese','mg','min','manganese','315',2.3,1.8],
  ['phosphorus','Фосфор','Phosphorus','mg','min','phosphorus','305',700,700],
  ['potassium','Калій','Potassium','mg','min','potassium','306',3400,2600],
  ['selenium','Селен','Selenium','mcg','min','selenium','317',55,55],
  ['sodium','Натрій','Sodium','mg','min','sodium','307',2300,2300],
  ['zinc','Цинк','Zinc','mg','min','zinc','309',11,8],
  ['alcohol','Алкоголь','Alcohol','g','other','alcohol','221'],
  ['caffeine','Кофеїн','Caffeine','mg','other','caffeine','262'],
  ['choline','Холін','Choline','mg','other','choline','421',550,425],
  ['water','Вода','Water','g','other','water','255']
].map(function(r){return{k:r[0],uk:r[1],en:r[2],u:r[3],grp:r[4],off:r[5],fdc:r[6]?r[6].split('|'):[],m:r[7],w:r[8]}});
const NUT_GROUPS=[['carb','Вуглеводи детально'],['fat','Жири детально'],['amino','Білок: амінокислоти'],
  ['vit','Вітаміни'],['min','Мінерали'],['other','Інше']];
const NUT_SCALE={g:1,mg:1000,mcg:1e6};
const nutR2=v=>Math.round(v*100)/100;

/* Open Food Facts → {key: value in the row's unit}. */
function nutFromOFF(n){
  const out={}; n=n||{};
  NUTRIENTS.forEach(function(d){
    let v=n[d.off+'_100g'];
    if(v==null||v==='')return;
    v=+v; if(!isFinite(v)||v<0)return;
    out[d.k]=nutR2(v*NUT_SCALE[d.u]);
  });
  /* Sodium is often printed only as salt (salt = sodium × 2.5). */
  if(out.sodium==null&&n.salt_100g!=null&&isFinite(+n.salt_100g))out.sodium=nutR2(+n.salt_100g/2.5*1000);
  return out;
}
/* USDA → the same shape. The search answer has `nutrientNumber` and `value`;
   the detail answer nests it as `nutrient.number` and `amount`. Units in the
   SR tables are already the row's units for everything listed (vitamin A as
   RAE in mcg, vitamin D in mcg, folate as DFE). */
function nutFromFDC(list){
  const by={};
  (list||[]).forEach(function(x){
    const num=String(x.nutrientNumber||(x.nutrient&&x.nutrient.number)||'');
    const v=x.value!=null?x.value:x.amount;
    if(num&&v!=null&&isFinite(+v))by[num]=+v;
  });
  const out={};
  NUTRIENTS.forEach(function(d){
    for(let i=0;i<d.fdc.length;i++)if(by[d.fdc[i]]!=null){out[d.k]=nutR2(by[d.fdc[i]]);break}
  });
  /* Omega-3 and -6 are not one number in the SR tables: summed from the
     parts that are there (ALA+EPA+DPA+DHA; linoleic+arachidonic). */
  const has=k=>by[k]!=null, sum=ks=>ks.reduce((t,k)=>t+(by[k]||0),0);
  if(has('851')||has('619')||has('629')||has('621'))
    out.o3=nutR2((has('851')?by['851']:(by['619']||0))+sum(['629','631','621']));
  const o6=['675','618','855','620'].filter(k=>by[k]!=null);
  if(o6.length)out.o6=nutR2((by['675']!=null?by['675']:(by['618']||0))+(by['855']!=null?by['855']:(by['620']||0)));
  const macro={kcal:by['208']!=null?by['208']:(by['957']!=null?by['957']:by['958']),p:by['203'],f:by['204'],c:by['205']};
  return{nut:out,per:macro};
}
/* The daily reference for a row, or null where there is none. `ctx` carries
   what it depends on: sex, trend bodyweight in kg, the day's kcal target. */
function nutRef(d,ctx){
  ctx=ctx||{};
  if(d.grp==='amino'){const w=+ctx.kg||75;return d.m?nutR2(d.m*w/1000):null}
  /* Fibre: one reference everywhere (audit N11; Ivan, 15 Dec: «так, роби
     професійно») — the day's fibre target (dietMacros: NNR 2023, 3 g per MJ and
     never under 35 g for a man, 25 g for a woman), or with no target that
     daily least. It used to be 14 g per 1000 kcal of the day (29 g on a rest
     day, 37 on a training day) beside a target of 35 and a table row of 38. */
  if(d.k==='fiber'){
    if(+ctx.fib>0)return Math.round(+ctx.fib);
    if(typeof dietSex==='function')return dietSex(ctx.female?'f':(ctx.sex||'m')).fibre;
  }
  const age=+ctx.age;
  if(age>0){
    const hit=NUT_AGE.find(function(r){return r[0]===d.k&&age>=r[1]&&age<=r[2]&&(r[3]==='*'||r[3]===(ctx.female?'f':'m'))});
    if(hit)return hit[4];
  }
  const v=ctx.female&&d.w!=null?d.w:d.m;
  return v==null?null:v;
}
/* Where the adult figure above (19-50) is not the one for this age:
   [key, from, to, 'm' | 'f' | '*', figure] — the NIH tables for 19-30, 51-70
   and 71 and over. Under 19 they differ more and the app is for adults. */
/* @source S70 */
const NUT_AGE=[
  ['magnesium',19,30,'m',400],['magnesium',19,30,'f',310],
  ['iron',51,200,'f',8],
  ['calcium',51,200,'f',1200],['calcium',71,200,'m',1200],
  ['b6',51,200,'m',1.7],['b6',51,200,'f',1.5],
  ['vitd',71,200,'*',20]
];
const nutName=d=>(typeof LANGUAGE==='function'&&LANGUAGE()==='en')?d.en:d.uk;

/* ---------- caffeine in the day's food ----------
   Ivan, 15 Dec: coffee or an energy drink is logged as ordinary food, in any
   meal, scanned or typed ("espresso today"); under the water card the day
   shows only the caffeine total and the time of the last dose — no separate
   caffeine entry («Да-да-да, було б чудово»).

   Where an entry's caffeine comes from, in this order:
     1. its own caffeine figure (`nut.caffeine`, mg per 100 g) — USDA nutrient
        262 or Open Food Facts `caffeine_100g`; 0 there means measured none;
     2. a typical figure for what it is (CAF_TYPICAL), by the base food it is
        or by its name — barcode data rarely carries caffeine;
     3. nothing: an entry that is neither is not counted.
   A dish or a drink of one's own is what its parts are: 1 and 2 are asked of
   each part (partsNut), not of the name it was given.
   Decaf, herbal tea and foods that are only flavoured with coffee are never
   given a typical figure.

   The limits are EFSA's 2015 opinion (CAF_EFSA); "late" is the same rule the
   supplements' caffeine note uses (CAF_SLEEP_GAP, cafLate) — one copy.     */
/* EFSA NDA Panel 2015: up to 400 mg a day and single doses up to 200 mg are
   of no safety concern for healthy adults; 3 mg per kg a day for children
   and adolescents.
   @source S115 */
const CAF_EFSA={day:400,dose:200,teenPerKg:3};
/* In pregnancy 200 mg a day: Mattilsynet («Maksimal anbefalt mengde under graviditeten er 200 mg daglig»),
   the NHS and EFSA 2015 give the same figure.
   @source S532 */
const CAF_PREG=200;
/* The day's figure in force: the day's line and its colour read this, never CAF_EFSA.day itself. */
const cafDayLimit=()=>typeof pregNow==='function'&&pregNow()?CAF_PREG:CAF_EFSA.day;
/* The last caffeine at least 8 hours before the usual bedtime, and the
   difference in sleep the Patterns card needs before it says anything.
   @source S116 */
const CAF_SLEEP_GAP=8*60, CAF_SLEEP_DIFF=20;
/* Pepsi Max / Zero has more than the other colas, mg per 100 g.
   @source S240 */
const CAF_PEPSI0=12;
/* Typical caffeine of what is drunk, when the food itself does not say.
   per100: mg per 100 g (≈ 100 ml); shot: mg per espresso shot, one shot to
   each `cup` grams of the drink (a 180 ml cappuccino or a 350 ml latte is one
   shot, a 470 ml one is two). base: the base foods (data/foods.js) it is.
   First match wins: milk drinks before plain espresso, instant before brewed,
   green tea before tea. The drinks of the longer list (data/foods-more.js)
   whose table gives no caffeine are named by id: «Енергетичний напій» and
   "Energy drink" are one food, whatever the language reads.
   @source S117 */
const CAF_TYPICAL=[
  {k:'energy',  per100:32, base:['n13.064','n13.065'], rx:/red ?bull|monster energy|(^| )monster( |$)|\bburn\b|celsius|nocco|battery|energy ?drink|energidrikk|енергетик|энергетик/},
  {k:'pepsi0',  per100:CAF_PEPSI0, rx:/\bpepsi (maxx?|zero)\b|(^| )пепсі (без цукру|макс|зеро|max|zero)( |$)/},
  {k:'cola',    per100:10, rx:/\b(coca|cola|pepsi)\b|coca-cola|(^| )(кола|пепсі)( |$)/},
  {k:'latte',   shot:63, cup:240, base:['n13.080','n13.081','n13.144'], rx:/latte|cappuccino|flat ?white|macchiato|cortado|mocha|лате|латте|капучино|макіато|флет ?вайт|(^| )раф( |$)/},
  {k:'americano',shot:63, cup:240, rx:/americano|американо|lungo|лунго/},
  {k:'espresso',per100:212, rx:/espresso|ristretto|doppio|еспресо|эспрессо|ристрет/},
  {k:'instant', per100:26, rx:/(instant|розчинн|растворим|pulverkaffe|nescaf).*(coffee|кава|кофе|kaffe)|(coffee|кава|кофе|kaffe).*(instant|розчинн|растворим)|pulverkaffe|nescaf/},
  {k:'filter',  per100:40, base:['coffee','n13.079'], rx:/coffee|kaffe|(^| )кава( |$)|(^| )кофе( |$)|кава чорна|фільтр-кава|cold brew/},
  {k:'green',   per100:12, base:['n13.042'], rx:/green tea|grønn te|зелений чай|зеленый чай|sencha|сенча/},
  {k:'black',   per100:20, rx:/\btea\b|(^| )te( |$)|(^| )чай|(^| )чаю/}
];
/* Never a typical figure: decaf, herbal and fruit "teas", iced tea of
   unknown strength, and foods that are flavoured with coffee or cola. */
const CAF_NOT=/decaf|koffeinfri|caffeine[- ]free|без кофеїну|без кофеина|herbal|трав.?ян|\burte|rooibos|ройбуш|ромашк|чебрец|м.ят|mint|fruit tea|фруктов|каркаде|hibiscus|іван-чай|иван-чай|ice ?tea|iced tea|\biste\b|холодний чай|cake|kake|торт|тістеч|ice ?cream|iskrem|морозиво|морозива|мороже|yog|йогурт|candy|цукер|конфет|choc|шокол|sjokolade|biscuit|cookie|kjeks|печиво|печива|pudding|пудинг|протеїн|protein|marinade|соус|sauce|сироп|syrup|beans|зерн|ground|мелен|whitener|вершки для кави/;
const cafText=s=>String(s==null?'':s).toLowerCase().replace(/[«»"“”„()\[\],.;:!?%/+*]+/g,' ').replace(/\s+/g,' ').trim();
/* The base food an entry is, by its id when it carries one, else by its name
   in any of the base list's languages. */
function cafBaseId(e){
  if(e&&e.base)return e.base;
  if(typeof FOOD_BASE==='undefined'||!e||!e.name)return null;
  return cafNames().get(cafText(e.name))||null;
}
/* Every name of the base list, cleaned once: asked for each entry of the diary, it cleaned some thousand names each time.
   Two foods under one name: the first in the list, as before. */
let CAF_NAMES=null;
function cafNames(){
  if(!CAF_NAMES){CAF_NAMES=new Map();FOOD_BASE.forEach(function(x){[x.name,x.en,x.no].forEach(function(s){const n=s&&cafText(s);if(n&&!CAF_NAMES.has(n))CAF_NAMES.set(n,x.base)})})}
  return CAF_NAMES;
}
/* The typical row for an entry, or null. */
function cafTypical(e){
  if(!e)return null;
  const base=cafBaseId(e);
  if(base){const r=CAF_TYPICAL.find(function(x){return x.base&&x.base.indexOf(base)>=0});if(r)return r}
  const s=cafText(e.name);
  if(!s||CAF_NOT.test(s))return null;
  return CAF_TYPICAL.find(function(x){return x.rx.test(s)})||null;
}
/* ---------- what a dish or a drink holds beyond the four ----------
   One rule for everything made of parts (Ivan, 22 Dec: «еспресо з 200 грам
   апельсинового соку… і як останнє, що ти
   пив в кофеїн»): each part's own figure, else the base list's for the same
   food, else — for caffeine — the typical figure of that part. The sum is over
   the finished weight. A nutrient some part has no figure for is in `gap`: what
   is known is the least there is, never the whole, and never a silent zero.
   A decaf part is not coffee: the caffeine is then not guessed from the dish's
   name either. -> {nut:{key: per 100 g of the dish}, gap:[key]} */
const CAF_DECAF=/decaf|koffeinfri|caffeine[- ]free|без кофеїну|без кофеина/;
/* Base-list drinks and what goes into one with no caffeine at all: a measured
   none, so a coffee with milk is not "at least" its coffee (sources.md, S241). */
const CAF_NONE_BASE=['water','milk-32','milk-2','milk-1','milk-0','almondmilk','soymilk','cream-h','orange-j','apple-j','lemon-j'];
function partFigures(p,deep){
  let gap=Array.isArray(p.nutGap)?p.nutGap:[];
  const s=cafText(p.name), b=typeof FOOD_BASE!=='undefined'&&FOOD_BASE.find(function(x){
    return p.base?x.base===p.base:x.per.kcal===(p.per||{}).kcal&&[x.name,x.en,x.no].some(function(n){return n&&cafText(n)===s})});
  const nut=Object.assign({},b?b.nut:null,p.nut);
  if(nut.caffeine==null&&b&&CAF_NONE_BASE.indexOf(b.base)>=0)nut.caffeine=0;
  if(nut.caffeine==null){const c=cafOfEntry(p,deep+1);if(c){nut.caffeine=c.mg/p.g*100;if(c.part)gap=gap.concat('caffeine')}}
  return{nut:nut,gap:gap};
}
function partsNut(parts,w,deep){
  const list=(parts||[]).filter(function(p){return p&&+p.g>0}).map(function(p){return{p:p,f:partFigures(p,deep||0)}});
  const nut={}, gap=[];
  if(!(w>0))return{nut:nut,gap:gap};
  NUTRIENTS.forEach(function(d){
    const has=list.filter(function(x){const v=x.f.nut[d.k];return v!=null&&isFinite(+v)});
    if(!has.length){
      if(d.k==='caffeine'&&list.some(function(x){return CAF_DECAF.test(cafText(x.p.name))}))gap.push(d.k);
      return;
    }
    nut[d.k]=nutR2(has.reduce(function(a,x){return a+ +x.f.nut[d.k]*x.p.g/100},0)/w*100);
    if(has.length<list.length||has.some(function(x){return x.f.gap.indexOf(d.k)>=0}))gap.push(d.k);
  });
  return{nut:nut,gap:gap};
}
/* The parts of a dish that have no caffeine figure of any kind, by name. */
const partsNoCaf=parts=>(parts||[]).filter(function(p){return p&&+p.g>0&&partFigures(p,0).nut.caffeine==null}).map(function(p){return p.name});
const dishW=x=>(x.cook&&+x.cook.w)||(x.parts||[]).reduce(function(a,p){return a+(+p.g||0)},0);
/* A dish saved before its parts' nutrients were kept, with them worked out
   from the parts. A copy: a read writes nothing. */
function dishNutOf(x){
  if(!isDish(x)||Array.isArray(x.nutGap))return x;
  const n=partsNut(x.parts,dishW(x));
  return Object.assign({},x,{nut:n.nut,nutGap:n.gap});
}
/* The dish an entry was logged from: its name and its numbers both. An entry
   logged before 22 Dec carries neither its parts nor their nutrients. */
function dishOfEntry(e){
  if(!e)return null;
  if(isDish(e))return e;
  if(e.code||!e.per||typeof ST==='undefined'||!ST.food)return null;
  const k=foodKey(e);
  return(ST.food.custom||[]).find(function(x){
    return isDish(x)&&foodKey(x)===k&&['kcal','p','c','f'].every(function(m){return x.per[m]===e.per[m]})})||null;
}
/* Is a dish a drink? Said so when it was made, or most of its weight is. */
function dishDrink(x){
  if(!isDish(x))return false;
  if(x.drink)return true;
  let all=0,wet=0;
  x.parts.forEach(function(p){const g=+p.g||0;all+=g;if(isLiquidFood(p)||cafTypical(p))wet+=g});
  return wet*2>all;
}
/* Milligrams of caffeine in one entry and where the figure came from:
   {mg, src:'own'|'parts'|'typical', k} or null when nothing is known; `part`
   when some part of the dish has no figure. */
function cafOfEntry(e,deep){
  const g=+(e&&e.g); if(!(g>0))return null;
  const own=e.nut&&e.nut.caffeine, made=Array.isArray(e.nutGap), gap=made&&e.nutGap.indexOf('caffeine')>=0;
  if(own!=null&&own!==''&&isFinite(+own)&&+own>=0)return Object.assign({mg:+own*g/100,src:made?'parts':'own',k:null},gap?{part:true}:null);
  if(gap)return null;
  const dish=!made&&!((deep||0)>2)?dishOfEntry(e):null;
  if(dish){
    const n=partsNut(dish.parts,dishW(dish),deep||0), part=n.gap.indexOf('caffeine')>=0;
    if(n.nut.caffeine!=null)return Object.assign({mg:n.nut.caffeine*g/100,src:'parts',k:null},part?{part:true}:null);
    if(part)return null;
  }
  const r=cafTypical(e); if(!r)return null;
  const mg=r.shot?r.shot*Math.max(1,Math.round(g/r.cup)):r.per100*g/100;
  return{mg:mg,src:'typical',k:r.k,shots:r.shot?Math.max(1,Math.round(g/r.cup)):null};
}
const NUTR_REF='bripolnoxtasbq5s4';
const cafHM=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
/* When an entry was had: its own time, else the time of the meal it was put
   in; null when it carries neither (an import with no clock). */
function cafWhen(e,meals){
  if(typeof e.t==='number'&&isFinite(e.t)&&e.t>=0&&e.t<=1439)return Math.round(e.t);
  if(e.mid&&meals){const m=meals.find(function(x){return x.id===e.mid});if(m&&typeof m.t==='number')return m.t}
  return null;
}
/* The day's caffeine: {mg, last:'HH:MM'|null, lastMin, items:[{id, name, mg,
   t, src, k}]} — items in the order they were had, only those with caffeine.
   A read: it writes nothing. */
function caffeineDay(d){
  d=d||today();
  const log=(typeof dayFood==='function'?dayFood(d):[]);
  let meals=null;
  const items=[];
  log.forEach(function(e){
    const c=cafOfEntry(e); if(!c||!(c.mg>0))return;
    if(meals==null&&e.mid&&!(typeof e.t==='number'))meals=typeof foodMeals==='function'?foodMeals(d):[];
    items.push({id:e.id,name:e.name,mg:Math.round(c.mg),t:cafWhen(e,meals),src:c.src,k:c.k,shots:c.shots||null,kind:typeof drinkKind==='function'?drinkKind(e):'other'});
    if(c.part)items[items.length-1].part=true;
  });
  /* Pills and pre-workouts ticked in Supplements (Ivan, 20 Dec: «кофеїн таблетками… предтрен… повинен дружити з
     карточкою кофеїну»): read from the supplement's own record, never copied into the food log, so one dose is
     counted once and removing it anywhere removes the same tick. */
  cafSuppDoses(d).forEach(function(x){items.push(x)});
  items.sort(function(a,b){return(a.t==null?-1:a.t)-(b.t==null?-1:b.t)});
  const mg=Math.round(items.reduce(function(s,x){return s+x.mg},0));
  const timed=items.filter(function(x){return x.t!=null});
  const lastMin=timed.length?timed[timed.length-1].t:null;
  return{mg:mg,last:lastMin==null?null:cafHM(lastMin),lastMin:lastMin,items:items};
}
/* The usual bedtime of a day (My day), minutes; 23:00 without one. */
function cafBed(d){
  if(typeof dayFor==='function'){const s=dayFor(d||today()).sleep;if(typeof s==='number'&&isFinite(s))return s}
  return 1380;
}
/* Is a dose at `t` (minutes) less than 8 hours before bedtime `bed`? A
   bedtime after midnight (00:30) counts as that night's, not the morning's,
   and so does a dose taken after midnight before such a bedtime. */
function cafLate(t,bed){
  if(t==null||bed==null||!isFinite(t)||!isFinite(bed))return false;
  const b=bed<12*60?bed+1440:bed, x=b>=1440&&t<b-1440?t+1440:t;
  return b-x<CAF_SLEEP_GAP;
}
/* How late the last dose is: {late, hours before bed} for a day, or null. */
function caffeineLate(d){
  const c=caffeineDay(d); if(c.lastMin==null)return null;
  const bed=cafBed(d), b=bed<12*60?bed+1440:bed;
  return{late:cafLate(c.lastMin,bed),before:b-c.lastMin,bed:cafHM(bed%1440),last:c.last};
}

/* ---------- caffeine from Supplements ----------
   A supplement counts as caffeine when it says how much: the catalogue's own
   caffeine by its dose ("200 mg"), a record of one's own by its `caf` (mg a
   serving, asked in its form when the name is caffeine or a pre-workout), or a
   plain caffeine pill dosed in mg, whose dose is its caffeine. A dose is
   counted when it is ticked as taken, at the time of its slot. */
const CAF_SUPP_RX=/caffeine|koffein|кофеїн|кофеин|pre-?workout|pre-?train|предтрен|передтрен/i;
const CAF_PRE_RX=/pre-?workout|pre-?train|предтрен|передтрен/i;
/* One serving above this is a typing slip, not a dose: the FDA says toxic
   effects such as seizures can be seen from about 1,200 mg taken quickly.
   Refused and said, never trimmed. @source S119 */
const CAF_ODD=1200;
const cafMgOk=v=>v!=null&&v!==''&&isFinite(+v)&&+v>0&&+v<=CAF_ODD;
function cafSuppMg(id,k){
  const def=typeof suppDef==='function'?suppDef(id):null; if(!def)return null;
  if(def.custom){
    /* caf is one serving; a dose of 2 scoops is two (suppServings, domain/supplements.js) */
    if(cafMgOk(def.caf))return +def.caf*(typeof suppServings==='function'?suppServings(def)*suppShare(id,k):1);
    const n=String(def.n||'');
    if(def.unit==='mg'&&CAF_SUPP_RX.test(n)&&!CAF_PRE_RX.test(n)&&cafMgOk(def.amount))return +def.amount*suppShare(id,k);
    return null;
  }
  if(def.id!=='caffeine')return null;
  /* the person's own amount, or the starting one of the list; only a weight says how much caffeine there is */
  const x=suppMine().find(function(y){return y.id===id}), a=suppAmt(id,k), g=a?suppIngIn(a.amount,a.unit,'mg'):null;
  if(a)return cafMgOk(g)?g:null;
  const m=/(\d+(?:[.,]\d+)?)\s*(?:mg|мг)/i.exec(String((x&&x.dose)||''));
  const v=m?+m[1].replace(',','.'):null;
  return cafMgOk(v)?v:null;
}
/* The supplements in the stack that carry caffeine, with mg a dose (null when
   a pre-workout has not said yet). */
function cafSuppMine(){
  if(typeof suppMine!=='function')return[];
  return suppMine().filter(function(x){const d=suppDef(x.id);return d&&(d.id==='caffeine'||(d.custom&&(CAF_SUPP_RX.test(String(d.n||''))||cafMgOk(d.caf))))})
    .map(function(x){return{id:x.id,mg:cafSuppMg(x.id)}});
}
/* The doses of a day ticked as taken: slot k of the day is taken when k is
   under the day's count (domain/supplements.js suppMark). As needed (no slot):
   counted, with no time. */
function cafSuppDoses(d){
  if(typeof suppMine!=='function')return[];
  const out=[];
  suppMine().forEach(function(x){
    if(!cafSuppMg(x.id))return;
    const n=suppDoneCount(x.id,d), slots=suppSlots(x), def=suppDef(x.id);
    for(let k=0;k<n;k++){
      const tm=hm(slots[k]!=null?slots[k]:''), mg=cafSuppMg(x.id,k)||0;
      out.push({id:'s:'+x.id+':'+k,sid:x.id,name:suppName(x.id),cat:!def.custom&&!x.name,mg:Math.round(mg),t:tm,src:'supp',k:null,shots:null});
    }
  });
  return out;
}

/* ---------- energy and macros a supplement adds ----------
   A protein powder or a pre-workout with calories, ticked as taken, adds what
   its servings hold to the day (Ivan, 20 Dec: «щоб відповідно все правильно
   рахувалося»). Two guards keep the food arithmetic whole:
     - only on a day with food logged: a day nobody logged stays a day with
       nothing logged, so it never reads as a day of low intake
       (domain/food.js dayCounted, the expenditure);
     - not when the same product is in the day's food log by name: it is
       counted once, as food.
   kcal, p, c, f as sumFood() gives them; items say where each came from. */
function suppIntakeDay(d){
  const out={kcal:0,p:0,c:0,f:0,items:[]};
  if(typeof suppMine!=='function'||!ST.food||!Array.isArray(ST.food.log))return out;
  const eaten=dayFood(d);
  if(!eaten.length)return out;
  const names=eaten.map(function(x){return String(x.name||'').trim().toLowerCase()}).filter(Boolean);
  suppMine().forEach(function(x){
    const def=suppDef(x.id); if(!def||!def.custom||!Array.isArray(def.ing)||!def.ing.length)return;
    const n=suppDoneCount(x.id,d); if(!n)return;
    const nm=String(def.n||'').trim().toLowerCase();
    if(nm&&names.some(function(e){return e===nm||e.indexOf(nm)>=0||nm.indexOf(e)>=0}))return;
    let shr=0;for(let i=0;i<n;i++)shr+=suppShare(x.id,i);
    const k=shr*suppServings(def), g=function(key){return(suppIngAmt(def,key)||0)*k};
    const it={id:x.id,name:def.n,kcal:g('kcal'),p:g('protein'),c:g('carbs'),f:g('fat')};
    if(!(it.kcal||it.p||it.c||it.f))return;
    out.kcal+=it.kcal;out.p+=it.p;out.c+=it.c;out.f+=it.f;out.items.push(it);
  });
  ['kcal','p','c','f'].forEach(function(k){out[k]=Math.round(out[k])});
  return out;
}

/* Energy of the sugar-free ones, kcal per 100 g.
   @source S241 */
const CAF_ZERO={cola:0,energy:2};
/* ---------- caffeine added in one tap (Ivan, 20 Dec) ----------
   The drinks the card and its "More" screen log, each one portion. Each is
   logged as an ordinary food entry under its name, so its caffeine comes out
   of CAF_TYPICAL exactly as for a typed one — the figure on the button is the
   figure counted. per: kcal, protein, carbs, fat per 100 g. Milk drinks are
   one espresso shot (30 g) with whole milk to the cup. Regular and sugar-free
   are rows of their own, and an energy drink says its size (Ivan, 22 Dec:
   «zero чи regular… energy drink regular, чи small, large»).
   @source S118 */
const CAF_DRINKS=[
  {id:'espresso',  grp:'coffee',g:30, per:{kcal:9,p:0.1,c:1.7,f:0.2}},
  {id:'espresso2', grp:'coffee',g:60, per:{kcal:9,p:0.1,c:1.7,f:0.2}},
  {id:'coffee',    grp:'coffee',g:237,base:'coffee'},
  {id:'americano', grp:'coffee',g:240,per:{kcal:1,p:0.1,c:0,f:0}},
  {id:'cappuccino',grp:'coffee',g:180,per:{kcal:52.3,p:2.6,c:4.3,f:2.7}},
  {id:'latte',     grp:'coffee',g:240,per:{kcal:54.5,p:2.8,c:4.4,f:2.9}},
  {id:'latte2',    grp:'coffee',g:470,per:{kcal:54.4,p:2.8,c:4.4,f:2.9}},
  {id:'tea',       grp:'tea',   g:237,per:{kcal:1,p:0,c:0.3,f:0}},
  {id:'green',     grp:'tea',   g:237,per:{kcal:1,p:0.2,c:0,f:0}},
  {id:'cola',      grp:'soda',  g:330,per:{kcal:37,p:0.1,c:9.6,f:0}},
  {id:'cola0',     grp:'soda',  g:330,per:{kcal:CAF_ZERO.cola,p:0,c:0,f:0}},
  {id:'pepsi0',    grp:'soda',  g:330,per:{kcal:CAF_ZERO.cola,p:0,c:0,f:0}},
  {id:'energy',    grp:'soda',  g:250,per:{kcal:46,p:0,c:11,f:0}},
  {id:'energy2',   grp:'soda',  g:500,per:{kcal:46,p:0,c:11,f:0}},
  {id:'energy0',   grp:'soda',  g:250,per:{kcal:CAF_ZERO.energy,p:0,c:0,f:0}},
  {id:'energy02',  grp:'soda',  g:500,per:{kcal:CAF_ZERO.energy,p:0,c:0,f:0}}
];
/* the card's three until the diary knows better (cafQuickList) */
const CAF_QUICK=['espresso','coffee','energy'];
/* the most drinks the card's strip holds
   @source S242 */
const CAF_QUICK_MAX=8;
/* the name keys, each written out whole (test/strings.test.js) */
const CAF_D_KEY={espresso:'food.cafD_espresso',espresso2:'food.cafD_espresso2',americano:'food.cafD_americano',cappuccino:'food.cafD_cappuccino',
  latte:'food.cafD_latte',latte2:'food.cafD_latte2',tea:'food.cafD_tea',green:'food.cafD_green',cola:'food.cafD_cola',energy:'food.cafD_energy',energy2:'food.cafD_energy2',
  cola0:'food.cafD_cola0',pepsi0:'food.cafD_pepsi0',energy0:'food.cafD_energy0',energy02:'food.cafD_energy02'};
/* the names a drink was logged under before 22 Dec: an entry keeps the name it was given */
const CAF_WAS_KEY={cola:'food.cafWas_cola',energy:'food.cafWas_energy',energy2:'food.cafWas_energy2'};
const cafDrink=id=>CAF_DRINKS.find(function(x){return x.id===id})||null;
/* The name it is logged under, in the reader's language. */
function cafDrinkName(d){
  if(d.base&&typeof baseById==='function'){const b=baseById(d.base);if(b)return baseName(b)}
  return t(CAF_D_KEY[d.id]);
}
function cafDrinkMg(d){const c=cafOfEntry({name:cafDrinkName(d),g:d.g});return c?Math.round(c.mg):0}
/* How often each drink was logged in the last 60 days, by its name in either
   language: the "More" screen puts the most used first. A read. */
/* Which drink of More an entry is, by its name in either language (a coffee logged in Ukrainian is still the
   coffee after the language changes) -> its id, or null. */
function cafDrinkHay(){
  return CAF_DRINKS.map(function(d){
    const b=d.base&&typeof baseById==='function'?baseById(d.base):null;
    const of=function(k){const e=typeof STR!=='undefined'&&k?STR[k]:null;return e?[e.en,e.uk]:[]};
    return{id:d.id,hay:(b?[b.name,b.en,b.no]:of(CAF_D_KEY[d.id]).concat(of(CAF_WAS_KEY[d.id]))).filter(Boolean).map(cafText)};
  });
}
function cafDrinkOf(e,hay){
  if(!e)return null;
  const s=cafText(e.name), hit=(hay||cafDrinkHay()).find(function(x){return x.hay.indexOf(s)>=0});
  return hit?hit.id:null;
}
/* How often each drink was logged in the 60 days before today: More's order. Today is left out so a tap on
   the list never moves the row under the finger (Ivan, 20 Dec, variant W: «+» stays on the list). */
function cafDrinkUse(){
  const from=addDays(today(),-60), to=today(), n={}, hay=cafDrinkHay();
  (ST.food&&ST.food.log||[]).forEach(function(e){
    if(!e||e.date<from||e.date>=to)return;
    const id=cafDrinkOf(e,hay);
    const k=id||(e.code?null:foodKey(e));                     // one's own drink goes by its name
    if(k)n[k]=(n[k]||0)+1;
  });
  return n;
}
/* ---------- drinks of one's own (Ivan, 22 Dec) ----------
   The dishes that are drinks and hold caffeine, each with one glass of it: the
   Add caffeine list's first group and the card's strip read this. */
const cafDishMg=(x,g)=>{const c=cafOfEntry(Object.assign({},x,{g:g}));return c?Math.round(c.mg):0};
function cafMine(){
  return dishList().filter(dishDrink).map(function(x){const g=lastPortion(x);return{dish:x,g:g,mg:cafDishMg(x,g)}})
    .filter(function(o){return o.mg>0});
}
/* One's own drink logged: the dish as it is now, one glass or the amount of `was`. */
function cafDishAdd(id,date,was){
  const x=dishById(id); if(!isDish(x))return null;
  const g=was?was.g:lastPortion(x), u=was?null:(x.units||[]).find(function(v){return +v.g===g});
  return addFood(Object.assign(foodCore(x),{date:date||today(),g:g,qty:was?was.qty:u?1:null,unit:was?was.unit:u?u.n:null}))||null;
}
/* A food entry that is a drink with caffeine: on the list, known by what it is,
   one's own drink, or a liquid that says its own caffeine (a scanned can).
   Caffeine typed in as a number is an amount, not a drink. */
function cafIsDrink(e,id){
  if(id)return true;
  const c=cafOfEntry(e); if(!c||!(Math.round(c.mg)>0))return false;
  if(c.src==='typical')return true;
  if(e.nut&&+e.nut.caffeine>=100000)return false;
  return !!e.drink||dishDrink(dishOfEntry(e))||isLiquidFood(e)||e.unit==='мл'||!!cafTypical(e);   // cyr-ok the stored name of the millilitre unit (data)
}
/* The card's strip: what this person drinks (22 Dec: «тут мають бути рекомендації того, що ти найчастіше
   п'єш»). Every drink with caffeine logged in the 60 days before today, the list's own, one's own or one found
   by search or barcode, the most often first, the later one first on a tie; the one drunk last is always among
   them. The usual three and one's own drinks not drunk yet fill what is left, up to CAF_QUICK_MAX.
   Today's taps do not count, so a tap never moves the card under the finger — but a drink the diary did not
   know before today stands first: it was just made (Ivan, 22 Dec: «і як останнє, що ти пив»).
   -> [{id:<drink of the list>} | {id:null, e:<its latest entry>, dish:<one's own drink as it is now>}] */
function cafQuickList(){
  const from=addDays(today(),-60), to=today(), hay=cafDrinkHay(), by={}, now={};
  const mine={};cafMine().forEach(function(o){mine[foodKey(o.dish)]=o});
  (ST.food&&ST.food.log||[]).forEach(function(e){
    if(!e||e.date<from||e.date>to||!foodAmountOk(e.g))return;
    const id=cafDrinkOf(e,hay); if(!cafIsDrink(e,id))return;
    const k=id||'n:'+cafText(e.name), at=e.date+String(1e4+(+e.t||0));
    if(e.date===to){if(!id&&!now[k])now[k]={id:null,at:at,e:e};return}
    const g=by[k]||(by[k]={id:id,n:0,at:'',e:e});
    g.n++; if(at>=g.at){g.at=at;g.e=e}
  });
  const newer=function(a,b){return a.at<b.at?1:a.at>b.at?-1:0};
  const all=Object.keys(by).map(function(k){return by[k]}).sort(function(a,b){return b.n-a.n||newer(a,b)});
  const fresh=Object.keys(now).filter(function(k){return!by[k]}).map(function(k){return now[k]}).sort(newer);
  const top=fresh.concat(all).slice(0,CAF_QUICK_MAX), last=all.slice().sort(newer)[0];
  if(last&&top.indexOf(last)<0)top[top.length-1]=last;
  const out=top.map(function(g){
    if(g.id)return{id:g.id};
    const o=mine[foodKey(g.e)];
    return o?{id:null,e:g.e,dish:o.dish}:{id:null,e:g.e}});
  CAF_QUICK.forEach(function(id){if(out.length<CAF_QUICK_MAX&&!out.some(function(x){return x.id===id}))out.push({id:id})});
  Object.keys(mine).forEach(function(k){
    if(out.length<CAF_QUICK_MAX&&!out.some(function(x){return x.dish===mine[k].dish}))out.push({id:null,e:null,dish:mine[k].dish})});
  return out;
}
/* A drink from the diary once more, at this minute: the same food, the same amount; one's own drink as it is
   made now. */
function cafAgain(entryId,date){
  const e=(ST.food.log||[]).find(function(x){return x.id===entryId}); if(!e)return null;
  const own=e.code?null:dishList().find(function(x){return foodKey(x)===foodKey(e)});
  if(own&&dishDrink(own))return cafDishAdd(own.id,date,e);
  return addFood({date:date||today(),name:e.name,g:e.g,per:Object.assign({},e.per),nut:e.nut?Object.assign({},e.nut):null,
    nutGap:e.nutGap,drink:e.drink,dk:e.dk,rcp:e.rcp,qty:e.qty,unit:e.unit,code:e.code,mid:e.mid})||null;
}

/* The day's entries of each drink, newest first: what the back arrow on More takes, one at a time, like the
   Water card's (Ivan, 20 Dec: «така сама функція повинна бути як з водичкою»). -> {drinkId:[entry,...]} */
function cafDrinkDay(d){
  const day=d||today(), hay=cafDrinkHay(), out={};
  (ST.food&&ST.food.log||[]).forEach(function(e,i){
    if(!e||e.date!==day)return;
    const id=cafDrinkOf(e,hay)||(e.code?null:foodKey(e));     // one's own drink goes by its name
    if(id)(out[id]=out[id]||[]).push({e:e,i:i});
  });
  Object.keys(out).forEach(function(k){
    out[k]=out[k].sort(function(a,b){return((b.e.t||0)-(a.e.t||0))||(b.i-a.i)}).map(function(x){return x.e});
  });
  return out;
}
/* Log one drink at the time it is added. The entry is the person's, like any
   other: the food log holds it, and Undo / remove go through the food log. */
function cafDrinkAdd(id,date){
  const d=cafDrink(id); if(!d)return null;
  const b=d.base&&typeof baseById==='function'?baseById(d.base):null;
  const per=b?b.per:d.per;
  const o={date:date||today(),name:cafDrinkName(d),g:d.g,per:Object.assign({},per)};
  if(b&&b.nut)o.nut=Object.assign({},b.nut);
  return addFood(o)||null;
}
/* Caffeine as a number, for anything not on the list: an entry of pure
   caffeine (100 000 mg per 100 g), its grams the milligrams / 1000, said as
   "200 mg". */
function cafOwnAdd(mg,date){
  if(!cafMgOk(mg))return null;
  mg=Math.round(+mg);
  return addFood({date:date||today(),name:t('food.cafOwnName'),g:mg/1000,qty:mg,unit:t('food.cafUnitMg'),
    per:{kcal:0,p:0,c:0,f:0},nut:{caffeine:100000}})||null;
}
/* Is the caffeine card on? On until the person switches it off. */
const cafCardOn=()=>!(ST.settings&&ST.settings.cafCard===false);

