/* OVERHUMAN — the recipe catalogue tells the truth about its dishes

   Expected values are worked out by hand from the USDA rows of data/foods.js, per 100 g: kcal, protein, carbs, fat.

   Chicken with brown rice and broccoli
     chicken, raw    180 g  120 22.5 0    2.6    216.0  40.500  0      4.680
     brown rice, raw  50 g  367 7.5  76.3 3.2    183.5   3.750 38.150  1.600
     broccoli, raw   150 g   34 2.8  6.6  0.4     51.0   4.200  9.900  0.600
     red pepper       80 g   26 1    6    0.3     20.8   0.800  4.800  0.240
     olive oil         5 g  884 0    0    100     44.2   0      0      5.000
     lemon juice      10 g   22 0.4  6.9  0.2      2.2   0.040  0.690  0.020
                                                 517.7  49.290 53.540 12.140
     energy 4/4/9: 197.16 + 214.16 + 109.26 = 520.58 → protein 37.9 %, carbs 41.1 %, fat 21.0 %

   Greek yogurt with honey and walnuts
     whole yogurt    200 g   97 9    4    5      194.00 18.000  8.000 10.000
     honey             7 g  304 0.3  82.4 0       21.28  0.021  5.768  0
     walnuts          15 g  654 15.2 13.7 65.2    98.10  2.280  2.055  9.780
                                                 313.38 20.301 15.823 19.780
     energy 81.204 + 63.292 + 178.02 = 322.516; the honey's sugar 82.12 % of 7 g = 5.748 g = 22.99 kcal → 7.1 %

     node test/recipe-rules.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function near(a,b,e,m){if(!(Math.abs(a-b)<=e))throw new Error((m||'')+' expected '+b+' ± '+e+', got '+a)}
const none=a=>{if(a.length)throw new Error(a.join('; '))};

const html=fs.readFileSync(path.join(ROOT,'..','index.html'),'utf8');
const FILES=[...html.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1])
  .filter(f=>/^(core|domain)\//.test(f)||f==='data/foods.js'||f==='data/recipes.js'||f==='data/strings/recipes.js');
const mem={}, c={console,Math,Date,JSON,Object,Array,String,Number,RegExp,Intl,setTimeout:()=>0,clearTimeout(){},
  localStorage:{getItem:k=>mem[k]||null,setItem:(k,v)=>{mem[k]=v},removeItem:k=>{delete mem[k]}}};
c.globalThis=c;c.window=c;vm.createContext(c);
vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n'),c);
const ev=s=>{const x=vm.runInContext(s,c);return x===undefined?x:JSON.parse(JSON.stringify(x))};
const R=ev('RECIPES'), M=id=>ev('recipeMacros(recipeById("'+id+'"))');

t('the catalogue is whole: 36 dishes, six for each meal, twelve for each level, no id twice',()=>{
  eq(R.length,36);eq(new Set(R.map(r=>r.id)).size,36);
  ['breakfast','snack1','lunch','snack2','dinner','sweets'].forEach(k=>eq(R.filter(r=>r.meal===k).length,6,k));
  ['strict','balanced','flexible'].forEach(k=>eq(R.filter(r=>r.level===k).length,12,k));
});
t('every ingredient is a food the app has, with a sane amount',()=>{
  const have=ev('FOOD_BASE.map(x=>x.base)');
  none([].concat(...R.map(r=>r.items.filter(x=>have.indexOf(x[0])<0||!(x[1]>0&&x[1]<=400)).map(x=>r.id+': '+x))));
});
t('chicken with rice and broccoli: 517.7 kcal, 49.3 g protein, 53.5 g carbs, 12.1 g fat a portion',()=>{
  const m=M('chicken-rice-broccoli');
  near(m.kcal,517.7,.01);near(m.p,49.29,.001);near(m.c,53.54,.001);near(m.f,12.14,.001);
  near(m.sp,.3787,.0001);near(m.sc,.4114,.0001);near(m.sf,.2099,.0001);eq(m.sfree,0);
});
t('yogurt with honey: the honey is the only free sugar, 7.1 % of the energy',()=>{
  const m=M('yogurt-honey-walnut');
  near(m.kcal,313.38,.01);near(m.p,20.301,.001);near(m.f,19.78,.001);near(m.sfree,.0713,.0001);
});

/* The gates and labels once more, written from the brief (claude/tasks/recipes.md §2 and §4) and summed here from the
   food rows, so a wrong sum or a loosened gate in the app does not agree with itself. */
const rows={};ev('BASE_ROWS_FOR_TEST=FOOD_BASE.map(b=>({b:b.base,per:b.per,nut:b.nut,free:!!b.freeSugar}))').forEach(x=>{rows[x.b]=x});
function own(r){
  const s={k:0,p:0,c:0,f:0,g:0,fib:0,free:0};
  r.items.forEach(([b,g])=>{const x=rows[b],k=g/100;s.k+=x.per.kcal*k;s.p+=x.per.p*k;s.c+=x.per.c*k;s.f+=x.per.f*k;s.g+=g;
    s.fib+=(x.nut&&x.nut.fiber||0)*k;s.free+=(x.free?(x.nut&&x.nut.sugars||0):(x.nut&&x.nut.added||0))*k});
  s.e=s.p*4+s.c*4+s.f*9;return s;
}
t('every recipe passes the gates of the level it carries',()=>{
  none([].concat(...R.map(r=>{
    const s=own(r), meal=['breakfast','lunch','dinner'].indexOf(r.meal)>=0, sp=s.p*4/s.e, sf=s.f*9/s.e, fr=s.free*4/s.e, bad=[];
    if(r.level==='strict'&&!(sp>=.30&&s.p>=(meal?30:20)&&sf<=.25&&s.free===0&&s.k/s.g<=1))bad.push(r.id);
    if(r.level==='balanced'&&!(sp>=.25&&s.p>=(meal?30:20)&&sf<=.35&&fr<=.05))bad.push(r.id);
    if(r.level==='flexible'&&!(sp>=.20&&s.p>=(meal?20:10)&&fr<=.10))bad.push(r.id);
    return bad;
  })));
  none(R.map(r=>r.id+': '+ev('recipeFails(recipeById("'+r.id+'"))').join()).filter(x=>!/: $/.test(x)));
});
t('a dish that does not fit its level is caught: honey in a strict one, oil in a balanced one, too little protein',()=>{
  eq(ev('recipeFails({level:"strict",meal:"snack1",items:[["gy-0",250],["honey",7]]})'),['free sugars']);
  eq(ev('recipeFails({level:"balanced",meal:"lunch",items:[["chk-raw",150],["olive-oil",30]]})'),['fat share']);
  eq(ev('recipeFails({level:"strict",meal:"snack1",items:[["apple",300]]})').slice(0,2),['protein share','protein grams']);
});
t('the gates stand where the brief puts them: chicken 100 g with 80 g of dry brown rice',()=>{
  /* protein 28.5 g (114.0 kcal), carbs 61.04 (244.16), fat 5.16 (46.44): 28.2 % protein; 413.6 kcal in 180 g */
  const f=l=>ev('recipeFails({level:"'+l+'",meal:"lunch",items:[["chk-raw",100],["rice-b-r",80]]})');
  eq([f('strict'),f('balanced'),f('flexible')],[['protein share','protein grams','energy density'],['protein grams'],[]]);
});
t('every label is true, and none that is true is left out',()=>{
  const unsure=ev('RECIPE_SUGAR_UNSURE');
  none(R.map(r=>{
    const s=own(r), want=[];
    if(s.p*4/s.e>=.30)want.push('hp'); if(s.c*4/s.e<=.25)want.push('lc'); if(s.f*9/s.e<=.20)want.push('lf');
    if(s.free===0&&!r.items.some(x=>unsure.indexOf(x[0])>=0))want.push('ns'); if(s.fib/s.k*100>=3)want.push('hf');
    const got=ev('recipeTags(recipeById("'+r.id+'"))');
    return JSON.stringify(got)===JSON.stringify(want)?'':r.id+' '+got+' for '+want;
  }).filter(Boolean));
});
t('"No added sugar" is never said of honey, chocolate, or a bought food that may hold some',()=>{
  const ns=R.filter(r=>ev('recipeTags(recipeById("'+r.id+'"))').indexOf('ns')>=0);
  if(!ns.length)throw new Error('no recipe has the label, so this checks nothing');
  none(ns.filter(r=>r.items.some(x=>/^(honey|choc|bread|bun|tortilla|soy-sauce|whey|tom-crush|tom-paste|pb$)/.test(x[0]))).map(r=>r.id));
});
t('how hard: thirteen minutes and one pan is easy, forty is not, an oven or a batter is never easy',()=>{
  const d=id=>ev('recipeDiff(recipeById("'+id+'"))');
  eq([d('spinach-omelette'),d('chicken-rice-broccoli'),d('baked-apple'),d('eggwhite-pancakes')],['easy','medium','medium','medium']);
  eq(ev('recipeDiff({prep:16,cook:30,tech:["pan"],items:[["chk-raw",100]]})'),'hard');
  ['oven','batter','sauce'].forEach(k=>eq(ev('recipeDiff({prep:5,cook:10,tech:["'+k+'"],items:[["apple",100]]})'),'medium',k));
  eq(ev('recipeDiff({prep:5,cook:10,tech:["pan"],items:[["apple",100]]})'),'easy');
});
t('grams said as pieces only where the piece is about that heavy',()=>{
  /* a large egg is 50 g, a slice of whole-wheat bread 32 g */
  eq([ev('recipeCount("egg-raw",100)'),ev('recipeCount("bread-ww",64)')],[{n:2,word:'piece'},{n:2,word:'slice'}]);
  eq([ev('recipeCount("chk-raw",180)'),ev('recipeCount("egg-raw",65)')],[null,null]);
});
t('every dish has its name, its line and its steps in English and Ukrainian, and no two share a name',()=>{
  const src=fs.readFileSync(path.join(ROOT,'data/strings/recipes.js'),'utf8'), get=(l,k)=>ev('(LANGUAGE=()=>"'+l+'",t("'+k+'"))');
  const bad=[], names={en:new Set(),uk:new Set()};
  R.forEach(r=>['en','uk'].forEach(l=>{
    ['name','sub'].concat(Array.from({length:r.steps},(_,i)=>'s'+(i+1))).forEach(k=>{
      const s=get(l,'recipes.r.'+r.id+'.'+k);
      if(!s||/recipes\.r\./.test(s)||/[Ѐ-ӿ]/.test(s)!==(l==='uk'))bad.push(l+' '+r.id+'.'+k);
    });
    names[l].add(get(l,'recipes.r.'+r.id+'.name'));
  }));
  none(bad);eq([names.en.size,names.uk.size],[36,36]);
  if(/[ыэъё]/i.test(src))throw new Error('a Russian letter in the texts');
});
t('the credit under a picture is the one LICENSES.md records, and the eight made with AI are marked',()=>{
  const lic=fs.readFileSync(path.join(__dirname,'..','LICENSES.md'),'utf8'), row={};
  lic.slice(lic.indexOf('## Recipe pictures')).split('\n').forEach(l=>{const x=l.split('|').map(s=>s.trim());if(x.length>4)row[x[1]]=x});
  none(R.filter(r=>{const x=row[r.id];return !x||(/^AI/.test(x[2])?'ai':'photo')!==r.img.kind||x[3].indexOf(r.img.by)<0}).map(r=>r.id));
  eq(R.filter(r=>r.img.kind==='ai').length,8);
});
t('the filter: a level and a label narrow together; a heart is kept as a value and taken back as 0',()=>{
  eq(ev('recipeFind({level:"strict",meal:"lunch"}).map(r=>r.id)'),['chicken-rice-broccoli','shrimp-stirfry']);
  ev('recipeFind({level:"flexible",tags:["lc","ns"]}).map(r=>r.id)').forEach(id=>eq(R.find(r=>r.id===id).level,'flexible'));
  eq(ev('recipeFind({level:"flexible",tags:["lc","ns"]}).map(r=>r.id)'),['caprese']);
  eq(ev('(recipeFavSet("chili",true),recipeFind({fav:1}).map(r=>r.id))'),['chili']);
  eq(ev('(recipeFavSet("chili",false),[ST.food.rfav.chili,recipeFind({fav:1}).length])'),[0,0]);
  eq(ev('(recipeFavSet("no-such",true),ST.food.rfav["no-such"]===undefined)'),true);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
