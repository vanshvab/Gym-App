/* OVERHUMAN — the longer list of foods (public/js/data/foods-more.js)

   Ivan, 23 Dec: «розширь базу продуктів, всі можливі способи».

   Every number of every row is compared with the row its publisher printed
   (test/fixtures/real/food-tables.txt: the tables' own headings, their own
   units and decimal commas, and the hash of each file they came from). The
   headings are read here and turned into nutrients and units again, by this
   file's own table: nothing is taken from the script that made the list.

   Then the search: 221 queries written before the list was looked at
   (test/fixtures/food-queries.txt); the basics alone answered 106 of them.
   Then the running app: the list is fetched when Food opens, a drink is found
   outside the coffee maker, and a dish logged from it survives a reload with
   all its figures.

     node test/foods-more.test.js            -v prints the queries that miss */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js'), FIX=path.join(__dirname,'fixtures');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function none(bad,m){if(bad.length)throw new Error((m||'')+bad.length+' wrong: '+bad.slice(0,12).join('; '))}
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error('expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

function load(more){
  const c={console};vm.createContext(c);
  for(const f of ['domain/nutrients.js','domain/food.js','domain/food-kind.js','data/foods.js','domain/food-base.js','domain/food-sources.js','data/foods-more.js'])
    vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8').replace(/^(const|let) /gm,'var '),c);
  if(more!==false)c.foodMoreReady();
  return c;
}
const X=load(), MORE=X.FOOD_MORE, by=id=>MORE.find(x=>x.base===id);

/* ---------- the published rows ---------- */
/* heading (its beginning) -> [our nutrient, times]. BLS prints B6, copper and manganese in µg; the app keeps them in mg. */
const HEAD={
  N:{kcal:'kcal',Protein:'p',Karbo:'c',Fett:'f','Mono+Di':'sugars',Sukker:'added',Fiber:'fiber',Mettet:'sat',Na:'sodium',Stivel:'starch',Enumet:'mono',Flerum:'poly',
    Trans:'trans','Omega-3':'o3','C18:3n-3AlfaLinolensyre':'ala','C20:5n-3Eikosapentaensyre':'epa','C22:6n-3Dokosaheksaensyre':'dha','Omega-6':'o6',Kolest:'chol',
    'Vit B1':'b1','Vit B2':'b2',Niacin:'b3','Vit B6':'b6','Vit B12':'b12',Folat:'folate','Vit A':'vita','Vit C':'vitc','Vit D':'vitd','Vit E':'vite',Ca:'calcium',Cu:'copper',
    Fe:'iron',Mg:'magnesium',P:'phosphorus',K:'potassium',Se:'selenium',Zn:'zinc',Alko:'alcohol',Vann:'water'},
  /* FDC nutrient numbers: fdc.nal.usda.gov, "Nutrient" supporting table */
  F:{208:'kcal',203:'p',205:'c',204:'f',269:'sugars',291:'fiber',606:'sat',307:'sodium',645:'mono',646:'poly',619:'ala',629:'epa',621:'dha',601:'chol',404:'b1',405:'b2',406:'b3',
    415:'b6',418:'b12',435:'folate',320:'vita',401:'vitc',328:'vitd',323:'vite',430:'vitk',301:'calcium',312:'copper',303:'iron',304:'magnesium',305:'phosphorus',306:'potassium',
    317:'selenium',309:'zinc',221:'alcohol',262:'caffeine',421:'choline',255:'water'},
  B:{ENERCC:'kcal',PROT625:'p',CHO:'c',FAT:'f',SUGAR:'sugars',FIBT:'fiber',FASAT:'sat',NA:'sodium',STARCH:'starch',FAMS:'mono',FAPU:'poly',FAPUN3:'o3','F18:3CN3':'ala','F20:5CN3':'epa',
    'F22:6CN3':'dha',FAPUN6:'o6',CHORL:'chol',THIA:'b1',RIBF:'b2',NIA:'b3',PANTAC:'b5',VITB6:['b6',1000],VITB12:'b12',FOL:'folate',VITAA:'vita',VITC:'vitc',VITD:'vitd',VITE:'vite',
    VITK:'vitk',CA:'calcium',CU:['copper',1000],FE:'iron',MG:'magnesium',MN:['manganese',1000],P:'phosphorus',K:'potassium',ZN:'zinc',ALC:'alcohol',WATER:'water'},
  C:{'Energy, Regulation EU':'kcal','Protein (g':'p','Carbohydrate (g':'c','Fat (g':'f','Sugars (g':'sugars','Fibres (g':'fiber','FA saturated (g':'sat','Sodium (mg':'sodium','Starch (g':'starch',
    'FA mono (g':'mono','FA poly (g':'poly','FA 18:3 c9,c12,c15 (n-3) (g':'ala','FA 20:5 5c,8c,11c,14c,17c (n-3) EPA (g':'epa','FA 22:6 4c,7c,10c,13c,16c,19c (n-3) DHA (g':'dha',
    'Cholesterol (mg':'chol','Vitamin B1 or Thiamin (mg':'b1','Vitamin B2 or Riboflavin (mg':'b2','Vitamin B3 or Niacin (mg':'b3','Vitamin B5 or Pantothenic acid (mg':'b5',
    'Vitamin B6 (mg':'b6','Vitamin B12 (µg':'b12','Vitamin B9 or total folates (µg':'folate','Vitamin C (mg':'vitc','Vitamin D (µg':'vitd','Vitamin E (mg':'vite','Calcium (mg':'calcium',
    'Copper (mg':'copper','Iron (mg':'iron','Magnesium (mg':'magnesium','Manganese (mg':'manganese','Phosphorus (mg':'phosphorus','Potassium (mg':'potassium','Selenium (µg':'selenium',
    'Zinc (mg':'zinc','Alcohol (g':'alcohol','Water (g':'water'},
  S:{'Energy, kilocalories (kcal)':'kcal','Protein (g)':'p','Carbohydrates, available (g)':'c','Fat, total (g)':'f','Sugars (g)':'sugars','Dietary fibres (g)':'fiber','Fatty acids, saturated (g)':'sat',
    'Sodium (Na) (mg)':'sodium','Starch (g)':'starch','Fatty acids, monounsaturated (g)':'mono','Fatty acids, polyunsaturated (g)':'poly','Alpha-linolenic acid (g)':'ala',
    'Eicosapentaenoic acid EPA (g)':'epa','Docosahexaenoic acid (DHA) (g)':'dha','Cholesterol (mg)':'chol','Vitamin B1 (thiamine) (mg)':'b1','Vitamin B2 (riboflavin) (mg)':'b2','Niacin (mg)':'b3',
    'Pantothenic acid (mg)':'b5','Vitamin B6 (pyridoxine) (mg)':'b6','Vitamin B12 (cobalamin) (µg)':'b12','Folate (µg)':'folate','Vitamin A activity, RAE (µg)':'vita','Vitamin C (ascorbic acid) (mg)':'vitc',
    'Vitamin D (calciferol) (µg)':'vitd','Vitamin E (α-tocopherol) (mg)':'vite','Potassium (K) (mg)':'potassium','Calcium (Ca) (mg)':'calcium','Magnesium (Mg) (mg)':'magnesium',
    'Phosphorus (P) (mg)':'phosphorus','Iron (Fe) (mg)':'iron','Selenium (Se) (µg)':'selenium','Zinc (Zn) (mg)':'zinc','Alcohol (g)':'alcohol','Water (g)':'water'}};
/* A figure as printed: "1,5" is 1.5; "", "-", "traces", "< 0,3" are no figure. */
const figure=s=>/^-?\d+([.,]\d+)?$/.test(s)?+s.replace(',','.'):null;
const halfUp=(v,d)=>{const k=10**d;return Math.floor(v*k+.5)/k};
const SRC={}, SRCS={}, unread=[];
{
  let L=null,cols=null;
  fs.readFileSync(path.join(FIX,'real','food-tables.txt'),'utf8').split('\n').forEach(l=>{
    if(!l||l[0]==='#')return;
    if(l.startsWith('@source ')){const a=l.slice(8).split('|');L=a[0];SRCS[L]={name:a[1],file:a[2],hash:a[3]};return}
    if(l.startsWith('@cols ')){
      cols=l.slice(6).split('\t').map(h=>{
        const k=L==='B'?HEAD.B[h.split(' ')[0]]:L==='C'?HEAD.C[Object.keys(HEAD.C).find(p=>h.startsWith(p))]:HEAD[L][h];
        if(!k)unread.push(L+' '+h);
        return Array.isArray(k)?k:[k,1];
      });return}
    const a=l.split('\t'), row={name:a[1],v:{},g:(a[cols.length+2]||'').split(';').filter(Boolean).map(p=>{const i=p.lastIndexOf('=');return{n:p.slice(0,i),g:+p.slice(i+1)}})};
    cols.forEach((k,i)=>{const f=figure(a[i+2]||'');if(f!=null)row.v[k[0]]=f/k[1]});
    SRC[L.toLowerCase()+a[0]]=row;
  });
}
const RAW={};X.FOOD_MORE_ROWS.forEach(r=>{RAW[r[0]]=r});

(async()=>{
t('the published rows are here: five tables, each with the hash of its file, and every heading is read',()=>{
  eq(Object.keys(SRCS).sort().join(''),'BCFNS');
  none(Object.keys(SRCS).filter(k=>!/^[0-9a-f]{64}$/.test(SRCS[k].hash)||!SRCS[k].file));none(unread,'headings ');
});
t('about a thousand foods, each with its own published row, and none of them a food the basics already have',()=>{
  if(MORE.length<1000||MORE.length>1200)throw new Error(String(MORE.length));
  none(MORE.filter(x=>!SRC[x.base]).map(x=>x.base+' '+x.en),'no published row: ');
  eq(new Set(MORE.map(x=>x.base)).size,MORE.length);
  const have=new Set();X.FOOD_BASE.forEach(x=>{have.add(x.en.toLowerCase());have.add(x.name.toLowerCase());if(x.fdc)have.add('f'+x.fdc);if(x.mvt)have.add('n'+x.mvt)});
  none(MORE.filter(x=>have.has(x.en.toLowerCase())||have.has(x.name.toLowerCase())||have.has(x.base)).map(x=>x.en),'twice: ');
  ['en','name'].forEach(k=>{const seen={};none(MORE.filter(x=>{const n=x[k].toLowerCase(),was=seen[n];seen[n]=1;return was}).map(x=>x[k]),'one name for two foods: ')});
});
t('every figure is its own row\'s: energy to 1 kcal, the macros to 0.1 g, the rest to 0.01 — and what the table does not give is absent, never 0',()=>{
  const bad=[];let n=0;
  MORE.forEach(x=>{
    const s=SRC[x.base].v, want={}, got={};
    Object.keys(s).forEach(k=>{want[k]=halfUp(s[k],k==='kcal'?0:/^[pcf]$/.test(k)?1:2)});
    Object.assign(got,x.per,x.nut);
    new Set(Object.keys(want).concat(Object.keys(got))).forEach(k=>{n++;if(want[k]!==got[k])bad.push(x.base+' '+x.en+' '+k+' '+got[k]+', published '+want[k])});
  });
  if(n<35000)throw new Error('only '+n+' figures compared');none(bad);
});
t('every portion is one the table weighs, under its own name',()=>{
  const OK={n:{'шт':/^stk$/,'скибка':/^skive$/,'порція':/^(porsjon|pr brødskive|beger)$/,'ст. л.':/^spiseskje$/,'склянка':/^glass$/},
    f:{'порція':/^Quantity not specified$/,'скибка':/^1 (regular |medium |medium\/regular )?slice$/,'склянка':/^1 cup$/}};
  none([].concat(...MORE.map(x=>x.units.filter(u=>!SRC[x.base].g.some(p=>OK[x.base[0]]&&OK[x.base[0]][u.n]&&OK[x.base[0]][u.n].test(p.n)&&halfUp(p.g,2)===u.g)).map(u=>x.en+' '+u.n+' '+u.g))));
});
/* Regulation (EU) 1169/2011, Annex XIV: protein and carbohydrate 4, fat 9, alcohol 7, fibre 2 kcal/g. USDA's carbohydrate
   already holds the fibre. */
t('the energy is the energy of what is in it, so no row was read against another column',()=>{
  const off=MORE.filter(x=>{
    const v=SRC[x.base].v, e=4*v.p+4*v.c+9*v.f+7*(v.alcohol||0)+(X.FOOD_TABLES[x.base[0]].fibre?0:2*(v.fiber||0));
    return Math.abs(e-v.kcal)>Math.max(4,v.kcal*.08)});
  /* The one that is off: braised sauerkraut, 29 kcal printed against 25 — its lactic acid (3 kcal/g) is in none of the five. */
  eq(off.map(x=>x.base+' '+x.en),['bX530353 Braised sauerkraut']);
});
t('names: English without Cyrillic, Ukrainian without a Russian letter, no brand, no table shorthand',()=>{
  none(MORE.filter(x=>/[\u0400-\u04ff]/.test(x.en+x.no)||!/^[A-Z\u00c0-\u00de]/.test(x.en)).map(x=>x.en));
  none(MORE.filter(x=>/[ыэъё]/i.test(x.name)||!/^[А-ЯІЇЄҐ]/.test(x.name)).map(x=>x.name));
  none(MORE.filter(x=>/NFS|NS as to|,.*,.*,|\bw\/|%.*%/.test(x.en)).map(x=>x.en));
  const cats=new Set(Object.keys(X.FOOD_CAT_NAMES||{}));if(cats.size)none(MORE.filter(x=>!cats.has(x.cat)&&!/^(dish|sweet|drink)$/.test(x.cat)).map(x=>x.cat));
});
t('free sugar: the measured added sugar where the table has it, all the sugar of a sweet or a juice, and "not known" for a dish of a table that does not measure it',()=>{
  const free=x=>X.baseAmount(X.foodCore(x),100).free;
  const pick=(re,L)=>MORE.find(x=>x.base[0]===L&&re.test(x.en));
  const cola=by('n13.045');eq(free(cola),SRC['n13.045'].v.added);
  const juice=MORE.find(x=>x.base[0]==='n'&&/juice/i.test(x.en)&&x.cat==='drink');eq(free(juice),juice.nut.sugars);
  const naan=pick(/^Burrito with beef and cheese$/,'f')||MORE.find(x=>x.base[0]==='f'&&x.cat==='dish');eq(free(naan),null);
  none(MORE.filter(x=>x.base[0]!=='n'&&x.cat==='dish'&&free(x)!==null).map(x=>x.en));
  /* a copy kept in recents whose list has not loaded: not known, never 0 */
  eq(load(false).baseAmount(X.foodCore(naan),100).free,null);
});
t('a food keeps where its figures come from: its table and code go with it into the diary and recents, and a stale copy is brought up to its row',()=>{
  const bls=MORE.find(x=>x.base[0]==='b'), core=X.foodCore(bls);
  eq([core.base,core.tab,core.nut.sodium,core.per.kcal],[bls.base,'bls',bls.nut.sodium,bls.per.kcal]);
  const old=JSON.parse(JSON.stringify(core));old.per.kcal=1;old.nut={};
  const food={recent:[old],favs:[],custom:[]};X.baseRefresh(food);
  eq([food.recent[0].per.kcal,food.recent[0].nut.sodium],[bls.per.kcal,bls.nut.sodium]);
});
t('a drink whose table gives no caffeine is known by its id in both languages; coffee whitener is no coffee',()=>{
  const k=(id,l)=>{const x=by(id),r=X.cafTypical({base:x.base,name:x[l]});return r&&r.k};
  eq(['en','name'].map(l=>['n13.064','n13.080','n13.079','n13.042','n01.177'].map(id=>k(id,l))),Array(2).fill(['energy','latte','filter','green',null]));
});

/* ---------- the search ---------- */
const Q=fs.readFileSync(path.join(FIX,'food-queries.txt'),'utf8').split('\n').filter(l=>l&&l[0]!=='#').map(l=>{const [lang,q,...r]=l.split('|');return{lang,q,re:new RegExp(r.join('|'),'i')}});
const rate=c=>{const miss=[];Q.forEach(x=>{if(!c.baseFind(x.q).slice(0,3).some(f=>x.re.test(f.en)))miss.push(x.lang+' '+x.q)});return miss};
t('221 foods people look for: at least 198 are among the first three rows (before this list 106 were)',()=>{
  eq(Q.length,221);const m=rate(X);console.log('  found '+(221-m.length)+' of 221');if(process.argv.includes('-v'))console.log('  '+m.join('; '));
  if(221-m.length<198)throw new Error(221-m.length+': '+m.join('; '));
});
t('cola, an energy drink, a latte, beer and tea are found in the food search itself, in three languages',()=>{
  const want={'cola':/^Cola/,'кола':/^Cola/,'energy drink':/^Energy drink/,'енергетик':/^Energy drink/,'energidrikk':/^Energy drink/,'latte':/^Latte/,'лате':/^Latte/,'пиво':/^Beer/,'øl':/^Beer/,'чай':/tea/i};
  none(Object.keys(want).filter(q=>!want[q].test((X.baseFind(q)[0]||{en:'nothing'}).en)).map(q=>q+' -> '+((X.baseFind(q)[0]||{}).en)));
});
t('the plain food comes first: "молоко" milk, "курка" a breast, "картопля" potato, "bread" bread, "ost" cheese — all basics',()=>{
  const want={'молоко':/^Milk/,'курка':/^Chicken breast/,'картопля':/^Potato/,'яйце':/^Egg/,'bread':/^Bread/,'ost':/cheese/i,'рис':/^Rice/,'борошно':/flour/};
  none(Object.keys(want).filter(q=>{const x=X.baseFind(q)[0];return!x||x.more||!want[q].test(x.en)}).map(q=>q+' -> '+(X.baseFind(q)[0]||{}).en));
});
t('one word shows no more than two of a kind before the other kinds; a longer query keeps its order',()=>{
  /* what "kind" means, by hand: the first words of the English name before a comma, "with", "in", "and" or "(" */
  const kind=x=>x.en.toLowerCase().split(/,| with | in | and | \(/)[0];
  ['піца','суп','cake','burger','морозиво','salat'].forEach(q=>{
    const m=X.baseFind(q).filter(x=>x.more), n={}, kinds=new Set(m.map(kind));
    const head=m.slice(0,m.filter(x=>{n[kind(x)]=(n[kind(x)]||0)+1;return n[kind(x)]<=2}).length), h={};
    head.forEach(x=>{h[kind(x)]=(h[kind(x)]||0)+1});
    if(kinds.size<2||Math.max(...Object.values(h))>2)throw new Error(q+': '+head.map(x=>x.en).join(' | '));
  });
  eq(X.baseFind('pizza with ham').map(x=>x.base),X.foodMatches('pizza with ham',X.FOOD_ALL).map(x=>x.base));
});
t('a food no table has is not answered with another: no syrnyky, khalva or ryazhanka is made up',()=>{
  none(['сирники','халва','ряжанка','пельмені','холодець'].filter(q=>X.baseFind(q).length).map(q=>q+' -> '+X.baseFind(q)[0].en));
});

/* ---------- the running app ---------- */
const HTML=fs.readFileSync(path.join(ROOT,'..','index.html'),'utf8'), SW=fs.readFileSync(path.join(ROOT,'..','sw.js'),'utf8');
t('a number alone names no food: "xbox 12" does not bring a wine of 12 %, while "milk 1" and "tine yoghurt" still find theirs',()=>{
  eq(['test 12','xbox 12','qwrt 12 40'].map(q=>X.baseFind(q).map(x=>x.name)),[[],[],[]]);
  for(const q of ['milk 1','tine yoghurt','beer 4.7'])if(!X.baseFind(q).length)throw new Error('nothing for '+q);
});
t('the app starts without the list and still has it offline: no script tag, a line in the service worker\'s LAZY',()=>{
  if(HTML.includes('foods-more'))throw new Error('index.html loads it at start');
  if(!/const LAZY = \[[^\]]*'\.\/js\/data\/foods-more\.js'/.test(SW))throw new Error('not kept offline');
});
const {boot}=require('./probe.js');
const P=await boot({lang:'uk',seed:'none',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'}});
const pg=P.page, calls=[];
await pg.route(/openfoodfacts|food\/usda/,r=>r.fulfill({status:200,contentType:'application/json',body:'{"hits":[],"products":[],"foods":[]}'}));
pg.on('request',r=>{if(/foods-more/.test(r.url()))calls.push(r.url())});
const atStart=await pg.evaluate(()=>FOOD_MORE.length);
await pg.evaluate(()=>{NAV=[];setTab('food');render();openSearch('food')});
await pg.waitForFunction(()=>FOOD_MORE.length>1000,null,{timeout:15000});
await pg.fill('#sq','піца');await P.settled();
const rows=await pg.evaluate(()=>[...document.querySelectorAll('#slocal')].map(e=>e.innerText).join('\n'));
t('Food fetches the list once, not the start of the app, and «піца» shows pizzas',()=>{
  eq([atStart,calls.length],[0,1]);if(!/Піца маргарита/i.test(rows))throw new Error(rows.slice(0,300));
});
await pg.fill('#sq','кола');await P.settled();
const cola=await pg.evaluate(()=>FPICK[0]&&FPICK[0].base);
t('«кола» in the food search brings a cola, not only when making a drink',()=>eq(cola,'n13.045'));
/* logged, then the app closed and opened */
const before=await pg.evaluate(()=>{const x=baseById('n03.511')||FOOD_MORE.find(f=>f.base[0]==='f'&&f.cat==='dish');
  addFood(Object.assign(foodCore(x),{name:x.name,g:250}));const e=ST.food.log[ST.food.log.length-1];return{base:x.base,name:x.name,e:JSON.parse(JSON.stringify(e)),day:dayTotals(today()).kcal}});
await pg.route(/foods-more/,r=>r.abort());   // the diary must stand without the list
await pg.reload();await pg.waitForFunction(()=>typeof ST!=='undefined'&&ST&&ST.food&&ST.food.log);
const after=await pg.evaluate(()=>({more:FOOD_MORE.length,e:ST.food.log[ST.food.log.length-1],day:dayTotals(today()).kcal,recent:(ST.food.recent||[])[0]}));
t('a dish logged from the list is in the diary after a reload with every figure, before the list is fetched again',()=>{
  const s=SRC[before.base].v;
  eq(after.more,0);eq(after.e.name,before.name);eq(after.e.per.kcal,Math.round(s.kcal));
  eq([after.e.nut.sodium,after.e.nut.iron],[halfUp(s.sodium,2),halfUp(s.iron,2)]);
  if(Math.abs(after.day-s.kcal*2.5)>2)throw new Error('the day says '+after.day+', 250 g are '+s.kcal*2.5);
  eq([after.recent.base,after.recent.name],[before.base,before.name]);
});
t('the page raised no error',()=>{if(P.errors&&P.errors.length)throw new Error(P.errors.join(' | '))});
await P.close();
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+(e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
