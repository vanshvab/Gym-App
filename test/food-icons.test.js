/* OVERHUMAN — the food pictures tell the foods apart

   Ivan, 22 Dec: «щоб вони відрізнялися візуально, бо лимон і лайм, там різниці
   майже немає … помело, воно буде відрізнятися від апельсину? Яблуко від
   помідора майже не відрізняється … Молоко від йогурта».

     - every pair he named, and the neighbours on the same shelf, are two
       pictures, in Ukrainian and in English, and the two differ in SHAPE: a
       colour-blind person tells them apart too, so the check is made in grey;
     - every picture is one well-formed SVG, with no id (the same picture
       stands on a page many times), inside its 32×32 box and of the set's size;
     - no id that was ever in the set is gone: a food keeps its picture.

     node test/food-icons.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
let pass=0,fail=0;
async function t(name,fn){try{await fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
const ctx={};vm.createContext(ctx);
['domain/food-kind.js','data/foods.js','domain/food-base.js','data/food-icons.js'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8').replace(/^(const|let) /gm,'var '),ctx));
const K=ctx.foodKind,F=ctx.FOOD_ICONS;

/* the shelves a person confuses: within one, every name is its own picture */
const SHELVES=[
  ['Лимон','Лайм','Апельсин','Мандарин','Грейпфрут','Помело','Хурма','Абрикос'],
  ['Lemon','Lime','Orange','Mandarin','Grapefruit','Pomelo','Persimmon','Apricot'],
  ['Яблуко','Зелене яблуко','Помідор','Персик','Гранат'],['Apple','Green apple','Tomato','Peach','Pomegranate'],
  ['Молоко','Йогурт','Кефір','Сметана','Вершки','Мигдальне молоко'],['Milk','Yogurt','Kefir','Sour cream','Heavy cream','Almond milk'],
  ['Еспресо','Подвійний еспресо','Американо','Кава з молоком','Капучино','Лате'],['Espresso','Double espresso','Americano','Coffee with milk','Cappuccino','Latte'],
  ['Сир твердий','Моцарела','Фета','Пармезан','Рікота','Вершковий сир','Сир кисломолочний'],
  ['Хліб білий','Хліб житній','Хліб цільнозерновий','Рисові хлібці'],
  ['Гречка','Пшоно','Булгур','Кускус','Кіноа','Перловка','Рис білий','Рис бурий','Вівсянка'],
  ['Мигдаль','Кешʼю','Фундук','Волоські горіхи','Арахіс','Фісташки'],
  ['Лосось','Тунець','Тріска','Оселедець','Скумбрія'],
  ['Олія оливкова','Олія соняшникова','Олія кокосова','Олія авокадо'],
  ['Огірок','Кабачок','Баклажан'],['Броколі','Цвітна капуста','Капуста'],['Цукор','Цукерки','Сіль']];

/* the set as it was before 22 Dec, id by id */
const OLD='egg cheese-wedge bread baguette-bread croissant bagel pancakes waffle flatbread cooked-rice rice-ball curry-rice spaghetti steaming-bowl pot-of-food shallow-pan-of-food green-salad sandwich hamburger pizza taco burrito stuffed-flatbread falafel sushi dumpling cut-of-meat meat-on-bone poultry-leg bacon fish shrimp fried-shrimp oyster squid crab lobster glass-of-milk butter honey-pot red-apple green-apple banana tangerine lemon grapes strawberry blueberries pear peach cherries melon watermelon pineapple mango kiwi-fruit coconut avocado tomato potato roasted-sweet-potato carrot ear-of-corn broccoli cucumber leafy-green bell-pepper hot-pepper onion garlic mushroom eggplant olive pea-pod beans peanuts chestnut chocolate-bar cookie doughnut cupcake birthday-cake shortcake pie ice-cream soft-ice-cream candy popcorn pretzel hot-beverage teacup-without-handle beverage-box cup-with-straw bubble-tea potable-water wine-glass beer-mug tumbler-glass cocktail-glass bowl-with-spoon fork-and-knife salt sheaf-of-rice ginger-root bento-box bottle-cola bottle-orange bottle-lime bottle-water can-soda can-energy coffee-togo espresso latte milk-carton shaker juice-bottle yogurt-cup protein-bar jar-jam jar-pb oil-bottle ketchup can-tuna cereal-box powder-tub borscht varenyky pelmeni holubtsi nalysnyky syrnyky deruny cutlet fish-cakes gratin salo sausage skewer skewer-chicken skewer-veg cream-cheese sour-cream cottage-cheese cream-carton juice-orange juice-apple juice-tomato juice-berry compote salad-greek salad-caesar salad-olivier salad-vinaigrette salad-shuba salad-coleslaw shawarma kebab bonbon sushi-rolls buckwheat millet bulgur quinoa barley semolina polenta white-fish tuna-steak fish-silver veal kovbasa seeds plum pomegranate fig persimmon raspberry currant gooseberry cranberry dried-fruit pumpkin beetroot radish cabbage asparagus zucchini celery green-beans americano americano-milk cocoa tea matcha matcha-latte'.split(' ');

(async()=>{
await t('lemon and lime, apple and tomato, milk and yoghurt: no two foods of one shelf share a picture',()=>{
  const bad=[];
  SHELVES.forEach(s=>{const seen={};s.forEach(n=>{const k=K(n);if(k==='fork-and-knife')bad.push(n+' has none');if(seen[k])bad.push(n+' = '+seen[k]+' ('+k+')');seen[k]=n})});
  if(bad.length)throw new Error(bad.join('; '));
});
await t('a food never borrows a wrong picture: eggplant is no egg, sugar no sweet, broth no leg, oil no fruit',()=>{
  const want={'Eggplant':'eggplant','Sugar':'sugar','Цукор':'sugar','Chicken broth':'steaming-bowl','Avocado oil':'oil-avocado','Олія кокосова':'oil-coconut',
    'Almond butter':'jar-almond','Tofu, firm':'tofu','Cherry tomatoes':'tomato-cherry','Стейк рибай':'cut-of-meat','Grapefruit':'grapefruit'};
  const bad=Object.keys(want).filter(n=>K(n)!==want[n]).map(n=>n+' -> '+K(n));if(bad.length)throw new Error(bad.join('; '));
});
await t('a basic food has the same picture by its Ukrainian and its English name',()=>{
  const bad=ctx.FOOD_BASE.filter(x=>K(x.en)!==K(x.uk||x.name)).map(x=>x.en+': '+K(x.en)+' / '+K(x.uk||x.name));
  if(bad.length)throw new Error(bad.join('; '));
});
await t('every rule has its picture, and no picture of the old set is gone',()=>{
  const bad=ctx.FOOD_KIND_RULES.map(r=>r[0]).concat(OLD).filter(k=>!F[k]);
  if(OLD.length!==196)throw new Error('the old list has '+OLD.length);
  if(bad.length)throw new Error(bad.join(', '));
});
await t('no picture carries an id, a gradient or a link out',()=>{
  const bad=Object.keys(F).filter(k=>/\bid=|url\(|href|<image|<script|style=/.test(F[k]));if(bad.length)throw new Error(bad.join(', '));
});
await t('the file is what design/food-icons/build.js writes: a drawing is changed there',()=>{
  const c={};vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(ROOT,'data/food-icons.js'),'utf8').split('Object.assign(FOOD_ICONS,').pop().replace(/^/,'V=(').replace(/;\s*$/,''),c);
  const D=path.join(__dirname,'..','design','food-icons'),S={};
  ['fruit','drinks','dairy','grain','veg','protein','pantry','ramen'].forEach(f=>Object.assign(S,require(path.join(D,f+'.js'))));
  const a=Object.keys(S),bad=a.filter(k=>S[k]!==c.V[k]).concat(Object.keys(c.V).filter(k=>!(k in S)));
  if(a.length<100)throw new Error('only '+a.length+' drawings read');if(bad.length)throw new Error(bad.join(', '));
});
let chromium;try{({chromium}=require('playwright'))}catch(e){}
if(!chromium){console.log('SKIP the drawn checks: no playwright');fail++}
else{
  const b=await chromium.launch(),p=await b.newPage();
  /* all pictures on one sheet, at 2 px a unit, each with 8 units of room round
     its box: one drawing to read back, not three hundred */
  const ink=await p.evaluate(async F=>{const out={},Q=96,N=20,ks=[];let doc='';
    for(const k in F){const x=new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+F[k]+'</svg>','image/svg+xml');
      if(x.getElementsByTagName('parsererror').length){out[k]=null;continue}
      const n=ks.push(k)-1;doc+='<svg x="'+n%N*Q+'" y="'+(n/N|0)*Q+'" width="'+Q+'" height="'+Q+'" viewBox="-8 -8 48 48">'+F[k]+'</svg>'}
    const W=N*Q,H=Math.ceil(ks.length/N)*Q,cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d',{willReadFrequently:true});
    const im=new Image();im.src=URL.createObjectURL(new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'">'+doc+'</svg>'],{type:'image/svg+xml'}));await im.decode();x.drawImage(im,0,0);
    const D=x.getImageData(0,0,W,H).data;
    ks.forEach((k,n)=>{let a=Q,c=-1,t=Q,e=-1;const g=[];
      for(let Y=0;Y<Q;Y++)for(let X=0;X<Q;X++){const i=(((n/N|0)*Q+Y)*W+n%N*Q+X)*4,A=D[i+3];
        if(A>60){a=Math.min(a,X);c=Math.max(c,X);t=Math.min(t,Y);e=Math.max(e,Y)}
        g.push(Math.round((.299*D[i]+.587*D[i+1]+.114*D[i+2])*A/255+28*(1-A/255)))}
      out[k]={box:[a/2-8,t/2-8,(c+1)/2-8,(e+1)/2-8],g}});
    return out},Object.assign({},F));
  await b.close();
  await t('every picture is well-formed SVG',()=>{const bad=Object.keys(ink).filter(k=>!ink[k]);if(bad.length)throw new Error(bad.join(', '))});
  await t('every picture fills its box to the same size and never runs out of it',()=>{
    const bad=[];Object.keys(ink).forEach(k=>{if(!ink[k])return;const v=ink[k].box,m=Math.max(v[2]-v[0],v[3]-v[1]);
      if(m<25.5||v[0]<-.5||v[1]<-.5||v[2]>32.5||v[3]>32.5)bad.push(k+' '+v.map(n=>n.toFixed(1)).join(' '))});
    if(bad.length)throw new Error(bad.join('; '));
  });
  /* the mean difference in grey (0..255) over the 32×32 box of the picture */
  const grey=(a,c)=>{let s=0;for(let y=16;y<80;y++)for(let x=16;x<80;x++)s+=Math.abs(ink[a].g[y*96+x]-ink[c].g[y*96+x]);return s/4096};
  await t('without colour the pairs he named are still two pictures',()=>{
    const bad=[];[['lemon','lime'],['red-apple','tomato'],['orange','pomelo'],['orange','tangerine'],['orange','grapefruit'],['orange','persimmon'],['milk-carton','yogurt-cup'],['milk-carton','kefir'],['espresso','americano'],['espresso','espresso-double'],['americano','latte']]
      .forEach(([a,c])=>{const d=grey(a,c);if(d<20)bad.push(a+' / '+c+' '+d.toFixed(1))});
    if(bad.length)throw new Error(bad.join('; '));
  });
}
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
