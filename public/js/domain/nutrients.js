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
