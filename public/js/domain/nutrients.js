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
   Decaf, herbal tea and foods that are only flavoured with coffee are never
   given a typical figure.

   The limits are EFSA's 2015 opinion (CAF_EFSA); "late" is the same rule the
   supplements' caffeine note uses (CAF_SLEEP_GAP, cafLate) — one copy.     */
/* EFSA NDA Panel 2015: up to 400 mg a day and single doses up to 200 mg are
   of no safety concern for healthy adults; 3 mg per kg a day for children
   and adolescents.
   @source S115 */
const CAF_EFSA={day:400,dose:200,teenPerKg:3};
/* The last caffeine at least 8 hours before the usual bedtime, and the
   difference in sleep the Patterns card needs before it says anything.
   @source S116 */
const CAF_SLEEP_GAP=8*60, CAF_SLEEP_DIFF=20;
/* Typical caffeine of what is drunk, when the food itself does not say.
   per100: mg per 100 g (≈ 100 ml); shot: mg per espresso shot, one shot to
   each `cup` grams of the drink (a 180 ml cappuccino or a 350 ml latte is one
   shot, a 470 ml one is two). base: the base foods (data/foods.js) it is.
   First match wins: milk drinks before plain espresso, instant before brewed,
   green tea before tea.
   @source S117 */
const CAF_TYPICAL=[
  {k:'energy',  per100:32, rx:/red ?bull|monster energy|(^| )monster( |$)|\bburn\b|celsius|nocco|battery|energy ?drink|energidrikk|енергетик|энергетик/},
  {k:'cola',    per100:10, rx:/\b(coca|cola|pepsi)\b|coca-cola|(^| )кола( |$)/},
  {k:'latte',   shot:63, cup:240, rx:/latte|cappuccino|flat ?white|macchiato|cortado|mocha|лате|латте|капучино|макіато|флет ?вайт|(^| )раф( |$)/},
  {k:'americano',shot:63, cup:240, rx:/americano|американо|lungo|лунго/},
  {k:'espresso',per100:212, rx:/espresso|ristretto|doppio|еспресо|эспрессо|ристрет/},
  {k:'instant', per100:26, rx:/(instant|розчинн|растворим|pulverkaffe|nescaf).*(coffee|кава|кофе|kaffe)|(coffee|кава|кофе|kaffe).*(instant|розчинн|растворим)|pulverkaffe|nescaf/},
  {k:'filter',  per100:40, base:['coffee'], rx:/coffee|kaffe|(^| )кава( |$)|(^| )кофе( |$)|кава чорна|фільтр-кава|cold brew/},
  {k:'green',   per100:12, rx:/green tea|grønn te|зелений чай|зеленый чай|sencha|сенча/},
  {k:'black',   per100:20, rx:/\btea\b|(^| )te( |$)|(^| )чай|(^| )чаю/}
];
/* Never a typical figure: decaf, herbal and fruit "teas", iced tea of
   unknown strength, and foods that are flavoured with coffee or cola. */
const CAF_NOT=/decaf|koffeinfri|caffeine[- ]free|без кофеїну|без кофеина|herbal|\burte|rooibos|ройбуш|ромашк|чебрец|м.ят|mint|fruit tea|фруктов|каркаде|hibiscus|іван-чай|иван-чай|ice ?tea|iced tea|\biste\b|холодний чай|cake|kake|торт|тістеч|ice ?cream|iskrem|морозиво|морозива|мороже|yog|йогурт|candy|цукер|конфет|choc|шокол|sjokolade|biscuit|cookie|kjeks|печиво|печива|pudding|пудинг|протеїн|protein|marinade|соус|sauce|сироп|syrup|beans|зерн|ground|мелен/;
const cafText=s=>String(s==null?'':s).toLowerCase().replace(/[«»"“”„()\[\],.;:!?%/+*]+/g,' ').replace(/\s+/g,' ').trim();
/* The base food an entry is, by its id when it carries one, else by its name
   in any of the base list's languages. */
function cafBaseId(e){
  if(e&&e.base)return e.base;
  if(typeof FOOD_BASE==='undefined'||!e||!e.name)return null;
  const n=cafText(e.name), b=FOOD_BASE.find(function(x){return[x.name,x.en,x.no].some(function(s){return s&&cafText(s)===n})});
  return b?b.base:null;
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
/* Milligrams of caffeine in one entry and where the figure came from:
   {mg, src:'own'|'typical', k} or null when nothing is known. */
function cafOfEntry(e){
  const g=+(e&&e.g); if(!(g>0))return null;
  const own=e.nut&&e.nut.caffeine;
  if(own!=null&&own!==''&&isFinite(+own)&&+own>=0)return{mg:+own*g/100,src:'own',k:null};
  const r=cafTypical(e); if(!r)return null;
  const mg=r.shot?r.shot*Math.max(1,Math.round(g/r.cup)):r.per100*g/100;
  return{mg:mg,src:'typical',k:r.k,shots:r.shot?Math.max(1,Math.round(g/r.cup)):null};
}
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
    items.push({id:e.id,name:e.name,mg:Math.round(c.mg),t:cafWhen(e,meals),src:c.src,k:c.k,shots:c.shots||null});
  });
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
