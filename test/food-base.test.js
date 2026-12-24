/* OVERHUMAN — the base foods against USDA and Matvaretabellen

   Source of truth: test/fixtures/real/usda-sr-legacy.txt, the USDA SR Legacy
   rows recorded from the official download (its header gives the file and its
   SHA-256). Every expected value below is read from that file or worked out by
   hand, never from data/foods.js or from what the code returns.

   What is held:
     - every row is the USDA row its fdcId names: description word for word,
       kcal exact, protein/carbohydrate/fat to one decimal, sugars, fibre,
       saturated fat to two, sodium exact; a nutrient USDA left empty is absent
     - the energy adds up: kcal = USDA's own Atwater factors × P, C, F (±5 %),
       and 4/4/9 within 15 % for every row USDA gives no factors for
     - sugars ≤ carbohydrate, fibre ≤ carbohydrate, saturated ≤ fat
     - free sugars flagged on exactly the foods that are sugar, honey, syrup,
       jam, juice, chocolate or ketchup
     - every food is found by its English and its Ukrainian name
     - the ingredients the recipe spec needs are all there
     - baseAmount / baseTotals: two recipes worked by hand, then 2 000 random
       ones against a sum computed straight from the fixture
     - old state → normalizeFood → sync: recents and favourites follow the
       corrected rows, diary entries stay as logged, nothing else moves

     node test/food-base.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function near(a,b,tol,m){if(a==null||b==null||Math.abs(a-b)>tol)throw new Error((m||'')+' expected '+b+' ±'+tol+', got '+a)}

/* ---------- the recorded USDA rows ---------- */
const SR={};
fs.readFileSync(path.join(__dirname,'fixtures','real','usda-sr-legacy.txt'),'utf8').split('\n').filter(l=>l&&l[0]!=='#').forEach(l=>{
  const c=l.split('|'), v=c[2].split(',').map(x=>x===''?null:+x);
  SR[c[0]]={d:c[1],kcal:v[0],p:v[1],c:v[2],f:v[3],sugars:v[4],added:v[5],fiber:v[6],sat:v[7],sodium:v[8],
    k:c[3]?c[3].split(',').map(Number):null,portions:c[4]?c[4].split('~').map(x=>x.split(';')):[]};
});

/* USDA FNDDS, recorded the same way. */
fs.readFileSync(path.join(__dirname,'fixtures','real','usda-fndds.txt'),'utf8').split('\n').filter(l=>l&&l[0]!=='#').forEach(l=>{
  const c=l.split('|'), v=c[2].split(',').map(x=>x===''?null:+x);
  if(SR[c[0]])throw new Error('fdcId '+c[0]+' in both files');
  SR[c[0]]={d:c[1],kcal:v[0],p:v[1],c:v[2],f:v[3],sugars:v[4],added:v[5],fiber:v[6],sat:v[7],sodium:v[8],k:null,portions:c[4].split('~').map(x=>x.split(';'))};
});
/* ---------- Matvaretabellen, as downloaded ---------- */
const MV={};
JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','matvaretabellen.json'),'utf8')).foods.forEach(x=>{
  const n={};x.constituents.forEach(k=>{n[k.nutrientId]=k});
  MV[x.foodId]={name:x.foodName,n:n,portions:x.portions,kcal:x.calories.quantity,p:n.Protein.quantity,c:n.Karbo.quantity,f:n.Fett.quantity,
    sugars:n['Mono+Di']?n['Mono+Di'].quantity:null,fiber:n.Fiber?n.Fiber.quantity:null,sodium:n.Na?n.Na.quantity:null};
});
const srcOf=x=>x.mvt?MV[x.mvt]:SR[x.fdc];

/* ---------- the app, in plain Node ---------- */
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js',
  'domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/plan-edit.js',
  'domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js','domain/food.js','data/foods.js','domain/food-base.js',
  'domain/nutrients.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','data/api.js','data/sync.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,Promise,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    navigator:{languages:['en-US']},document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    setTimeout:()=>0,clearTimeout(){},render(){},renderBg(){},toast(){},tr:s=>s,esc:s=>String(s),$:()=>null,LOC:()=>'en-GB',
    fetch:()=>Promise.reject(new Error('offline'))};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return ctx.__api;
}
const X=boot();
/* B: the USDA rows, held to USDA below; N: the Matvaretabellen rows, held to their own table. */
const ALL=X.FOOD_BASE, B=ALL.filter(x=>!x.mvt), N=ALL.filter(x=>x.mvt), by=id=>ALL.find(x=>x.base===id);
/* The 69 foods the base had before 11 Dec keep the units they had; the rows added since
   take their household units from their own USDA portions, and that is checked. */
const FOOD_OLD=new Set('rice-w-c rice-w-r rice-b-c buck-c buck-r oats-r oats-c pasta-c pasta-r quinoa-c bulgur-c cous-c millet-c bread-ww bread-w ricecake pot-boil pot-bake spot-bake egg-raw egg-boil egg-fry egg-scr egg-white chk-raw chk-cook chk-thigh turkey-c beef90-r beef90-c pork-tend salmon-r salmon-c cod-r cod-c tuna-can shrimp-c milk-32 milk-1 milk-0 gy-0 gy-full cottage cheddar mozz banana apple orange blueb strawb avocado broc spinach tomato cucumber carrot lentil-c chick-c bean-c tofu pb almond walnut olive-oil butter honey sugar darkchoc coffee'.split(' '));
const FOOD_NEW=new Set(B.map(x=>x.base).filter(id=>!FOOD_OLD.has(id)));
const r1=v=>Math.round(v*10)/10, r2=v=>Math.round(v*100)/100;

/* ---------- 1. every row is its USDA row ---------- */
t('the base is bigger than the 69 foods it started with, and every id is unique',()=>{
  if(B.length<200)throw new Error('only '+B.length+' foods');
  eq(new Set(ALL.map(x=>x.base)).size,ALL.length);
});
t('every row names a recorded USDA row, with its description word for word',()=>{
  eq(B.filter(x=>!SR[x.fdc]||SR[x.fdc].d!==x.q).map(x=>x.base),[]);
});
t('kcal exact, protein / carbohydrate / fat to one decimal of USDA',()=>{
  const bad=[];
  B.forEach(x=>{const s=SR[x.fdc];
    if(x.per.kcal!==s.kcal)bad.push(x.base+' kcal');
    ['p','c','f'].forEach(k=>{if(Math.abs(x.per[k]-r1(s[k]))>1e-9)bad.push(x.base+' '+k+' '+x.per[k]+'≠'+r1(s[k]))});
  });
  eq(bad,[]);
});
t('sugars, fibre, saturated fat to two decimals, sodium exact; what USDA did not measure is absent, never 0',()=>{
  const bad=[];
  B.forEach(x=>{const s=SR[x.fdc];
    ['sugars','added','fiber','sat','sodium'].forEach(k=>{
      const want=s[k]==null?undefined:(k==='sodium'?s[k]:r2(s[k]));
      if(x.nut[k]!==want)bad.push(x.base+' '+k+' '+x.nut[k]+'≠'+want);
    });
    Object.keys(x.nut).forEach(k=>{if(X.BASE_NUT_KEYS.indexOf(k)<0)bad.push(x.base+' stray '+k)});
  });
  eq(bad,[]);
});
t('the nutrient keys are the ones domain/nutrients.js reads, in its units',()=>{
  const n={};X.NUTRIENTS.forEach(d=>{n[d.k]=d.u});
  eq(X.BASE_NUT_KEYS.map(k=>n[k]),['g','g','g','g','mg']);
});
t('rows that were wrong before the check (11 Dec) now say what USDA says',()=>{
  /* Typed from older tables: 588 kcal for peanut butter, 209 for a roasted thigh. */
  eq([by('pb').per,by('chk-thigh').per,by('beef90-c').per],[
    {kcal:598,p:22.2,c:22.3,f:51.4},{kcal:179,p:24.8,c:0,f:8.2},{kcal:230,p:28.5,c:0,f:12}]);
  /* Cooked oatmeal pointed at the dry oats row, and rolled oats at "Oats": both now name the row whose numbers they carry. */
  eq([by('oats-r').fdc,by('oats-c').fdc,by('tofu').fdc,by('tuna-can').fdc],[173904,173905,172475,171986]);
});

/* ---------- 1b. every Norwegian row is its Matvaretabellen row ---------- */
/* Our key ← their nutrient and the unit it must be in: written from their nutrient list, not from the code. */
const FROM={sugars:['Mono+Di','g'],added:['Sukker','g'],fiber:['Fiber','g'],sat:['Mettet','g'],sodium:['Na','mg'],starch:['Stivel','g'],mono:['Enumet','g'],poly:['Flerum','g'],
  trans:['Trans','g'],o3:['Omega-3','g'],ala:['C18:3n-3AlfaLinolensyre','g'],epa:['C20:5n-3Eikosapentaensyre','g'],dha:['C22:6n-3Dokosaheksaensyre','g'],o6:['Omega-6','g'],chol:['Kolest','mg'],
  b1:['Vit B1','mg'],b2:['Vit B2','mg'],b3:['Niacin','mg'],b6:['Vit B6','mg'],b12:['Vit B12','µg'],folate:['Folat','µg'],vita:['Vit A','RAE'],vitc:['Vit C','mg'],vitd:['Vit D','µg'],vite:['Vit E','mg-ATE'],
  calcium:['Ca','mg'],copper:['Cu','mg'],iron:['Fe','mg'],magnesium:['Mg','mg'],phosphorus:['P','mg'],potassium:['K','mg'],selenium:['Se','µg'],zinc:['Zn','mg'],alcohol:['Alko','g'],water:['Vann','g']};
t('Matvaretabellen rows: kcal exact, macros to one decimal, every nutrient to two in the unit the app shows, none missing and none made up',()=>{
  const bad=[], UN={mcg:['µg','RAE'],mg:['mg','mg-ATE'],g:['g']}, unit={};X.NUTRIENTS.forEach(d=>{unit[d.k]=d.u});
  N.forEach(x=>{const s=MV[x.mvt]; if(!s){bad.push(x.base+' not recorded');return}
    if(x.fdc||x.q)bad.push(x.base+' names a USDA food too');
    if(x.per.kcal!==s.kcal)bad.push(x.base+' kcal');
    ['p','c','f'].forEach(k=>{if(Math.abs(x.per[k]-r1(s[k]))>1e-9)bad.push(x.base+' '+k)});
    Object.keys(x.nut).forEach(k=>{if(!FROM[k])bad.push(x.base+' stray '+k)});
    Object.keys(FROM).forEach(k=>{const r=s.n[FROM[k][0]], want=r?r2(r.quantity):undefined;
      if(x.nut[k]!==want)bad.push(x.base+' '+k+' '+x.nut[k]+'≠'+want);
      if(r&&(r.unit!==FROM[k][1]||UN[unit[k]].indexOf(r.unit)<0))bad.push(x.base+' '+k+' in '+r.unit+', the app shows '+unit[k])});
  });
  eq(bad,[]); if(N.length<50)throw new Error('only '+N.length);
});
t('Matvaretabellen: energy 4 P + 4 C + 9 F + 2 fibre within 5 % (3 kcal below 60), its carbohydrate being without fibre; nothing past 100 g',()=>{
  eq(N.filter(x=>{const s=MV[x.mvt], e=4*s.p+4*s.c+9*s.f+2*(s.fiber||0);return Math.abs(e-s.kcal)>Math.max(3,s.kcal*0.05)}).map(x=>x.base),[]);
  eq(N.filter(x=>x.per.p+x.per.c+x.per.f+(x.nut.fiber||0)>100.5||x.nut.sat>x.per.f+0.05||x.nut.sugars>x.per.c+0.05||x.nut.added>x.nut.sugars+0.05).map(x=>x.base),[]);
});
t('Matvaretabellen: a unit is one of the food’s own portions',()=>{
  const OK={'шт':/^stk/,'скибка':/^skive$/,'порція':/^(porsjon|pr brødskive|beger)$/,'ст. л.':/^spiseskje$/,'склянка':/^glass$/};
  eq(N.filter(x=>x.units.some(u=>!MV[x.mvt].portions.some(p=>OK[u.n]&&OK[u.n].test(p.portionName)&&p.quantity===u.g))).map(x=>x.base),[]);
});
t('Matvaretabellen: the free sugar of a dish is the added sugar the table measured: 100 g of cinnamon bun 13.8 g, brown cheese none',()=>{
  near(X.baseTotals([{base:'cinbun',g:100}]).free,13.8,1e-9);near(X.baseTotals([{base:'brunost',g:100}]).free,0,1e-9);
});
t('a Norwegian food says whose numbers they are, never asks USDA, and keeps its source in recents',()=>{
  eq([X.baseNeedsProfile(by('brunost')),X.foodCore(by('brunost')).mvt,X.foodCore(by('brunost')).fdc],[false,'01.186',undefined]);
  const old=Object.assign(JSON.parse(JSON.stringify(by('brunost'))),{per:{kcal:1,p:1,c:1,f:1},nut:{sugars:1},g:16}), f={recent:[old],fav:[]};
  if(!X.baseRefresh(f))throw new Error('a corrected row does not reach recents');
  eq([f.recent[0].per.kcal,f.recent[0].nut.calcium,f.recent[0].g,X.baseRefresh(f)],[410,518,16,0]);
});
t('Ukrainian and Norwegian foods are found the way people type them; what no source has is not offered under its name',()=>{
  const f=q=>X.foodMatches(q,ALL).slice(0,3).map(x=>x.base);
  eq([['сало','salo'],['вареники','varenyky'],['голубці','holubtsi'],['деруни','deruny'],['млинці','crepes'],['блины','crepes'],['квашена капуста','sauerkraut'],['солоний огірок','pickle'],
    ['ковбаса','kielbasa'],['колбаса','kielbasa'],['кровянка','bloodsaus'],['зельц','headcheese'],['сметана','sourcream'],['згущенка','condmilk'],['перловка','barley-c'],['манка','semolina'],
    ['хрін','horseradish'],['хрен','horseradish'],['котлети','meatcake'],['сосиски','frankfurter'],['пюре','mash'],['вишня','cherry-sour'],['смородина','blackcur'],['кріп','dill'],['укроп','dill'],
    ['brunost','brunost'],['брюност','brunost'],['brown cheese','brunost'],['knekkebrød','knekkebrod'],['knekkebrod','knekkebrod'],['lefse','lefse'],['lompe','lompe'],['makrell i tomat','mackerel-tom'],
    ['fiskekaker','fishcake'],['fårikål','farikal'],['farikal','farikal'],['lapskaus','lapskaus'],['kjøttkaker','meatcake'],['leverpostei','liverpate'],['røkelaks','salmon-sm'],['gulost','gulost'],
    ['jarlsberg','jarlsberg'],['pannekaker','crepes'],['vafler','waffle'],['risgrøt','ricepudding'],['skyr','skyr-fl'],['kulturmelk','cultmilk'],['tyttebær','lingon'],['kaviar','codroe'],['sursild','herring-pk'],
    ['оселедець','herring-r'],['pinnekjøtt','pinnekjott'],['ribbe','belly-r']].filter(q=>f(q[0]).indexOf(q[1])<0).map(q=>q[0]+' → '+f(q[0])),[]);
  eq(X.foodMatches('вареники',ALL).map(x=>x.base),['varenyky']);   // not every «варений» food after it
  eq(['борщ','сирники','ряжанка'].filter(q=>X.foodMatches(q,ALL).length),[]);
});

/* ---------- 2. the numbers hold together ---------- */
t('energy: USDA’s own Atwater factors × P, C, F give the kcal within 5 % (2 kcal below 40)',()=>{
  const bad=[];
  B.forEach(x=>{const s=SR[x.fdc];if(!s.k)return;
    const e=s.k[0]*s.p+s.k[2]*s.c+s.k[1]*s.f, tol=Math.max(2,s.kcal*0.05);
    if(Math.abs(e-x.per.kcal)>tol)bad.push(x.base+' '+x.per.kcal+' vs '+e.toFixed(1));
  });
  eq(bad,[]);
});
t('energy: 4 P + 4 C + 9 F within 15 % for every row USDA gives no factors for (2 kcal below 40)',()=>{
  /* Balsamic vinegar: part of its energy is acetic acid, in none of the three. */
  const bad=[];
  B.forEach(x=>{if(SR[x.fdc].k||x.base==='balsamic')return;
    const e=4*x.per.p+4*x.per.c+9*x.per.f, tol=Math.max(2,x.per.kcal*0.15);
    if(Math.abs(e-x.per.kcal)>tol)bad.push(x.base+' '+x.per.kcal+' vs '+e.toFixed(1));
  });
  eq(bad,[]);
});
t('sugars ≤ carbohydrate, fibre ≤ carbohydrate, saturated ≤ fat, added ≤ sugars',()=>{
  /* USDA measures sugars in a lab and works carbohydrate out by difference, so in milk and
     cream the two disagree by up to 0.26 g (whole milk: sugars 5.05, carbohydrate 4.8). Up to
     0.3 g is that; more would be a slip. */
  const bad=[], e=0.05;
  B.forEach(x=>{const n=x.nut;
    if(n.sugars!=null&&n.sugars>x.per.c+0.3)bad.push(x.base+' sugars');
    if(n.fiber!=null&&n.fiber>x.per.c+e)bad.push(x.base+' fiber');
    if(n.sat!=null&&n.sat>x.per.f+e)bad.push(x.base+' sat');
    if(n.added!=null&&n.sugars!=null&&n.added>n.sugars+e)bad.push(x.base+' added');
  });
  eq(bad,[]);
});
t('no value is negative or past 100 g in 100 g; sodium under 40 g',()=>{
  eq(B.filter(x=>[x.per.p,x.per.c,x.per.f].concat(['sugars','fiber','sat'].map(k=>x.nut[k]||0)).some(v=>v<0||v>100)||(x.nut.sodium||0)>40000).map(x=>x.base),[]);
});

/* ---------- 3. flags, categories, units ---------- */
t('free sugars: flagged on sugar, honey, syrup, jam, juice, chocolate and ketchup, and on nothing else',()=>{
  const want=B.filter(x=>/^(Sugars,|Honey|Syrups|Jams|Orange juice|Apple juice|Chocolate|Candies|Catsup|Milk, canned, condensed, sweetened)/.test(SR[x.fdc].d)).map(x=>x.base).sort();
  eq(B.filter(x=>x.freeSugar).map(x=>x.base).sort(),want);
  eq(want.length,10);   // condensed milk with sugar joined on 22 Dec
  eq(N.filter(x=>x.freeSugar).map(x=>x.base),[]);
});
t('every food has a category that has a name in both languages; the chips are the eight there were',()=>{
  eq(ALL.filter(x=>!X.FOOD_CAT_NAMES[x.cat]||!X.FOOD_CAT_NAMES[x.cat].en||!X.FOOD_CAT_NAMES[x.cat].uk).map(x=>x.base),[]);
  eq(X.FOOD_CATS.map(c=>c[0]),['grain','potato','egg','meat','dairy','veg','legume','fat']);
});
t('units: names the dictionary already translates, grams from the row’s own USDA portion',()=>{
  const dict=fs.readFileSync(path.join(ROOT,'data','i18n.js'),'utf8'), bad=[];
  B.forEach(x=>x.units.forEach(u=>{
    if(dict.indexOf(JSON.stringify(u.n)+':')<0)bad.push(x.base+' name '+u.n);
    if(!(u.g>0))bad.push(x.base+' grams');
    if(u.n==='мл'){
      /* A millilitre is the row's cup (236.6 ml), fluid ounce (29.57 ml) or litre. */
      const p=SR[x.fdc].portions, cup=p.find(q=>/^(cup|serving 8 fl oz)$/.test(q[1])&&+q[0]===1), oz=p.find(q=>q[1]==='fl oz'), lt=p.find(q=>q[1]==='liter');
      const d=cup?(+cup[2]/(cup[1]==='cup'?236.588:236.588)):oz?+oz[2]/29.574:lt?+lt[2]/1000:null;
      if(d!=null&&Math.abs(d-u.g)>0.011)bad.push(x.base+' ml '+u.g+' vs '+d.toFixed(3));
    }else if(x.base>''&&SR[x.fdc].portions.length&&FOOD_NEW.has(x.base)){
      /* a unit is one of the row's portions, whole (whey: "0.33 cup" is the 32 g scoop) or per one of it ("3 cloves" 9 g → 3 g);
         a US cup is 8 fl oz, for the drinks USDA weighs by the ounce alone (8 × 29.6 g = 237 g, as its own water row says) */
      if(!SR[x.fdc].portions.some(q=>Math.abs(+q[2]-u.g)<0.06||Math.abs(+q[2]/+q[0]-u.g)<0.06||
        (u.n==='склянка'&&q[1]==='fl oz'&&Math.round(8*q[2]/q[0])===u.g)))bad.push(x.base+' '+u.n+' '+u.g+' is no USDA portion');
    }
  }));
  eq(bad,[]);
});

t('mandarin, kefir, herbal tea and sparkling water: found by the words people type, in both languages, each a portion of its own',()=>{
  const f=q=>X.foodMatches(q,ALL).map(x=>x.base), has=(q,id)=>f(q).indexOf(id)>=0;
  eq([['mandarin','mandarin'],['tangerine','mandarin'],['мандарин','mandarin'],['клементин','mandarin'],['clementine','mandarin'],['kefir','kefir'],['кефір','kefir'],
    ['herbal tea','herbal-tea'],['травʼяний чай','herbal-tea'],['ромашка','herbal-tea'],['sparkling','sparkling'],['газована','sparkling']].filter(q=>!has(q[0],q[1])),[]);
  eq(['mandarin','kefir','herbal-tea','sparkling'].map(id=>by(id).units.filter(u=>u.n!=='мл').map(u=>[u.n,u.g])),
    [[['шт',88]],[['склянка',243]],[['склянка',237]],[['склянка',237]]]);
  /* one medium mandarin by hand: 53 × 0.88 = 46.6 kcal, 13.3 × 0.88 = 11.7 g carbohydrate */
  const m=X.baseTotals([{base:'mandarin',g:88}]);near(m.kcal,46.64,1e-6);near(m.c,11.704,1e-6);
});

/* ---------- 4. search ---------- */
t('every food is found by its whole English name and its whole Ukrainian name',()=>{
  const bad=[];
  ALL.forEach(x=>{
    if(!X.foodMatches(x.en,ALL).some(y=>y.base===x.base))bad.push('en '+x.en);
    if(!X.foodMatches(x.name,ALL).some(y=>y.base===x.base))bad.push('uk '+x.name);
  });
  eq(bad,[]);
});
t('the words people type: onion / цибуля, whey / протеїн, zucchini / кабачок, cocoa powder / какао',()=>{
  const f=q=>X.foodMatches(q,ALL).map(x=>x.base);
  eq([f('onion'),f('цибуля'),f('whey'),f('протеїн'),f('zucchini'),f('кабачок'),f('cocoa powder'),f('какао')],
    /* the leek is «цибуля-порей» and the shallot «цибуля-шалот» (both added 23 Dec); the onion stays first */
    [['onion','onion-spring','leek','shallot'],['onion','onion-spring','leek','shallot'],['whey'],['whey'],['zucchini'],['zucchini'],['cocoa'],['cocoa']]);
});

/* ---------- 5. what the recipes need ---------- */
t('every ingredient of the 36 recipes is in the base (claude/tasks/recipes.md §10, 11 Dec 23:40)',()=>{
  /* The 42 base ids §10 already uses, then its 26 new ingredients by the row chosen for each.
     "Frozen berry mix" of the first list has no USDA row; the 36 dishes no longer need it. */
  const used=['egg-raw','egg-white','egg-boil','spinach','tomato','oats-r','blueb','gy-0','gy-full','strawb','cottage','cucumber',
    'chk-raw','chk-cook','rice-w-r','rice-b-c','broc','olive-oil','shrimp-c','banana','milk-0','milk-1','cod-r','tuna-can','apple',
    'bread-ww','bread-w','bean-c','avocado','carrot','pb','beef90-r','butter','honey','walnut','cheddar','turkey-c','mozz','salmon-r',
    'pasta-r','darkchoc','pot-boil'];
  const added={whey:'whey',water:'water','cottage 1 %':'cottage-1','broccoli raw':'broc-raw','brown rice raw':'rice-b-r',
    'potato raw':'pot-raw','bell pepper':'pepper-red',garlic:'garlic',onion:'onion','soy sauce':'soy-sauce','lemon juice':'lemon-j',
    lettuce:'romaine',rocket:'rocket','canned tomatoes':'tom-crush','chia seeds':'chia','wheat tortilla':'tortilla-w',parmesan:'parmesan',
    'burger bun':'bun','cocoa powder':'cocoa','beetroot cooked':'beet-c','green cabbage':'cabbage',mushrooms:'mushroom',
    raspberries:'raspb',blackberries:'blackb','sweet corn':'corn-can','lean beef steak':'sirloin-r'};
  eq(used.length,42); eq(Object.keys(added).length,26);
  eq(used.concat(Object.values(added)).filter(id=>!by(id)),[]);
  /* the rows the spec asked to be checked for added sugar: USDA gives no added-sugar figure for any of them,
     and none is a sugar, syrup, juice, chocolate or ketchup row */
  eq(['pb','bun','tom-crush','corn-can'].map(id=>[by(id).nut.added,by(id).freeSugar]),[[undefined,false],[undefined,false],[undefined,false],[undefined,false]]);
});
t('the units the recipe page counts in: a clove of garlic, a tortilla, a bun, a scoop of powder',()=>{
  /* USDA portions: garlic clove 3 g, tortilla 49 g, roll 44 g, whey 0.33 cup 32 g */
  const u=(id,n)=>(by(id).units.find(x=>x.n===n)||{}).g;
  eq([u('garlic','шт'),u('tortilla-w','шт'),u('bun','шт'),u('whey','порція')],[3,49,44,32]);
});

/* ---------- 6. the arithmetic ---------- */
t('sample 1 by hand: egg white 250, spinach 60, tomato 100, oats 40, blueberries 50, water 200',()=>{
  /* From the fixture rows:
     kcal   52×2.5 + 23×0.6 + 18×1 + 379×0.4 + 57×0.5 + 0       = 130 + 13.8 + 18 + 151.6 + 28.5 = 341.9
     P      10.9×2.5 + 2.9×0.6 + 0.9 + 13.2×0.4 + 0.7×0.5        = 27.25 + 1.74 + 0.9 + 5.28 + 0.35 = 35.52
     fibre  0 + 2.2×0.6 + 1.2 + 10.1×0.4 + 2.4×0.5 + 0           = 1.32 + 1.2 + 4.04 + 1.2 = 7.76
     sugars 0.71×2.5 + 0.42×0.6 + 2.63 + 0.99×0.4 + 9.96×0.5 + 0 = 1.775 + 0.252 + 2.63 + 0.396 + 4.98 = 10.033
     sodium 166×2.5 + 79×0.6 + 5 + 6×0.4 + 1×0.5 + 4×2          = 415 + 47.4 + 5 + 2.4 + 0.5 + 8 = 478.3 mg → salt 1.196 g */
  const s=X.baseTotals([{base:'egg-white',g:250},{base:'spinach',g:60},{base:'tomato',g:100},{base:'oats-r',g:40},{base:'blueb',g:50},{base:'water',g:200}]);
  near(s.kcal,341.9,1e-6);near(s.p,35.52,1e-6);near(s.fiber,7.76,1e-6);near(s.sugars,10.033,1e-6);near(s.sodium,478.3,1e-6);near(s.salt,1.19575,1e-6);
  eq([s.free,s.freeSugar,s.missing,s.g],[0,false,[],700]);
});
t('sample 6 by hand: banana 100, eggs 100, oats 40, cottage cheese 100, dark chocolate 10 — the chocolate’s sugar is free',()=>{
  /* kcal 89 + 143 + 379×0.4 + 81 + 598×0.1 = 89 + 143 + 151.6 + 81 + 59.8 = 524.4
     free sugars: only the chocolate's, 23.99 × 0.1 = 2.399 g; per serving of 2: 262.2 kcal, 1.1995 g */
  const items=[{base:'banana',g:100},{base:'egg-raw',g:100},{base:'oats-r',g:40},{base:'cottage',g:100},{base:'darkchoc',g:10}];
  const s=X.baseTotals(items), h=X.baseTotals(items,2);
  near(s.kcal,524.4,1e-6);near(s.free,2.399,1e-6);eq(s.freeSugar,true);
  near(h.kcal,262.2,1e-6);near(h.free,1.1995,1e-6);
});
t('unknown stays unknown: dry buckwheat has no sugars in USDA, so a dish with it has none to give; a missing id gives nothing',()=>{
  const s=X.baseTotals([{base:'buck-r',g:80},{base:'chk-raw',g:150}]);
  eq(s.sugars,null); near(s.kcal,346*0.8+120*1.5,1e-6);
  const m=X.baseTotals([{base:'chk-raw',g:150},{base:'no-such-food',g:10}]);
  eq([m.kcal,m.p,m.missing],[null,null,['no-such-food']]);
});
t('2 000 random recipes: every total equals the sum worked straight from the recorded rows (to the rounding of a row) and scales with servings',()=>{
  let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
  const keys={kcal:'kcal',p:'p',c:'c',f:'f'};
  for(let i=0;i<2000;i++){
    const n=1+Math.floor(rnd()*8), items=[];
    for(let j=0;j<n;j++)items.push({base:ALL[Math.floor(rnd()*ALL.length)].base,g:Math.round(rnd()*4000)/10});
    const sv=1+Math.floor(rnd()*4), s=X.baseTotals(items,sv);
    let gsum=0;
    Object.keys(keys).forEach(k=>{
      let want=0,tol=1e-9;
      items.forEach(it=>{const r=srcOf(by(it.base));want+=r[k]*it.g/100;tol+=(k==='kcal'?0:0.05)*it.g/100});
      near(s[k],want/sv,tol/sv+1e-9,'recipe '+i+' '+k);
    });
    ['fiber','sodium'].forEach(k=>{
      const anyNull=items.some(it=>srcOf(by(it.base))[k]==null);
      if(anyNull){eq(s[k],null,'recipe '+i+' '+k);return}
      let want=0,tol=1e-9;items.forEach(it=>{want+=srcOf(by(it.base))[k]*it.g/100;tol+=0.005*it.g/100});
      near(s[k],want/sv,tol/sv+1e-9,'recipe '+i+' '+k);
    });
    items.forEach(it=>{gsum+=it.g});near(s.g,gsum/sv,1e-6);
    const one=X.baseTotals(items,1);near(s.kcal*sv,one.kcal,1e-6);
  }
});
t('salt is sodium × 2.5 (EU 1169/2011): 400 mg sodium is 1 g of salt',()=>{
  eq([X.saltFromSodium(400),X.saltFromSodium(null)],[1,null]);
});
t('the food page fetches the full profile for a base food, and not for one that already has it',()=>{
  eq([X.baseNeedsProfile(by('oats-r')),X.baseNeedsProfile({fdc:1,nut:{fiber:1,vitc:2}}),X.baseNeedsProfile({nut:{fiber:1}}),X.baseNeedsProfile({nut:{}})],[true,false,false,true]);
});

/* ---------- 7. an old state: migration, then the other device ---------- */
/* What a device held before this change (the shapes addFood and foodCore write):
   peanut butter and the roasted thigh as they used to be in the base,
   one of them a favourite, one already opened on its page (full USDA profile),
   an own food and a scanned packet. */
const OLD_PB={name:'Арахісова паста',per:{kcal:588,p:25.1,c:20,f:50},code:null,units:[{n:'ст. л.',g:16}],src:'base',q:'Peanut butter, smooth style, without salt',base:'pb',en:'Peanut butter',g:32,qty:2,unit:'ст. л.'};
const OLD_THIGH={name:'Куряче стегно, готове',per:{kcal:209,p:26,c:0,f:10.9},code:null,units:[{n:'шт',g:52}],src:'base',q:'Chicken, broilers or fryers, thigh, meat only, cooked, roasted',base:'chk-thigh',en:'Chicken thigh, cooked',g:150,qty:null,unit:null};
const FULL={fiber:5,sugars:10.49,vitc:0,iron:1.74,leu:1.5};
const OWN={name:'Мій хліб',per:{kcal:250,p:9,c:45,f:3},code:null,src:'custom',g:60};
const PACK={name:'Kesam',per:{kcal:93,p:7,c:3.6,f:6},code:'7038010001234',src:'off',nut:{sugars:3.6},g:100};
const LOG=[{id:'e1',date:'2026-12-01',t:480,name:'Арахісова паста',g:32,per:{kcal:588,p:25.1,c:20,f:50},meal:'Прийом',code:null,qty:2,unit:'ст. л.'}];
function oldFood(){return JSON.parse(JSON.stringify({recent:[OLD_PB,Object.assign({},OLD_THIGH,{fdc:172388,nut:FULL}),OWN,PACK],fav:[OLD_THIGH],log:LOG}))}

t('normalizeFood brings old recents and favourites up to the corrected rows, keeping amount and unit',()=>{
  X.ST.food=Object.assign(X.blank().food,oldFood());
  X.normalizeFood();
  const f=X.ST.food, pb=f.recent[0];
  eq(pb.per,{kcal:598,p:22.2,c:22.3,f:51.4});
  eq(pb.nut,{sugars:10.49,fiber:5,sat:10.33,sodium:17});
  eq([pb.fdc,pb.g,pb.qty,pb.unit,pb.name],[172470,32,2,'ст. л.','Арахісова паста']);
  eq(f.fav[0].per,{kcal:179,p:24.8,c:0,f:8.2});
  eq(f.fav[0].nut,{sugars:0,fiber:0,sat:2.31,sodium:106});
});
t('a profile already fetched from USDA for the same row is kept; numbers still follow the row',()=>{
  const th=X.ST.food.recent[1];
  eq(th.nut,FULL); eq(th.per,{kcal:179,p:24.8,c:0,f:8.2});
});
t('the diary entry, the own food and the scanned packet are exactly as they were',()=>{
  const f=X.ST.food;
  eq(f.log,LOG); eq(f.recent[2],OWN); eq(f.recent[3],PACK);
});
t('a second pass changes nothing (the migration is idempotent, so a reading draws no news)',()=>{
  const before=JSON.stringify(X.ST.food);
  eq(X.baseRefresh(X.ST.food),0); X.normalizeFood();
  eq(JSON.stringify(X.ST.food),before);
});
t('the other device sends the old state: after it arrives (syncApply) the recents are the corrected ones and the diary is whole',()=>{
  /* This device is migrated; the other device has not updated yet and pushes its old copy with one more diary entry. */
  const mine=JSON.parse(JSON.stringify(X.ST));
  const theirs=JSON.parse(JSON.stringify(X.ST));
  theirs.food=Object.assign({},theirs.food,oldFood());
  theirs.food.log=LOG.concat([{id:'e2',date:'2026-12-02',t:500,name:'Банан',g:118,per:{kcal:89,p:1.1,c:22.8,f:0.3},meal:'Прийом',code:null}]);
  X.syncApply(X.syncMerge(mine,theirs));
  const f=X.ST.food;
  eq(f.recent.find(x=>x.base==='pb').per,{kcal:598,p:22.2,c:22.3,f:51.4});
  eq(f.fav.find(x=>x.base==='chk-thigh').per,{kcal:179,p:24.8,c:0,f:8.2});
  eq(f.log.map(e=>e.id).sort(),['e1','e2']);
  eq(f.log.find(e=>e.id==='e1').per,{kcal:588,p:25.1,c:20,f:50});
});
t('normalizeFood really calls the refresh (wiring): an old copy arriving alone is corrected too',()=>{
  const st=JSON.parse(JSON.stringify(X.ST)); st.food=Object.assign({},st.food,{recent:[JSON.parse(JSON.stringify(OLD_PB))]});
  X.syncApply(st);
  eq(X.ST.food.recent[0].per.kcal,598);
});

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
