/* OVERHUMAN — foods from outside sources
   What a reply from Open Food Facts or USDA FoodData Central becomes: one
   food in the shape the rest of the app reads (name, per 100 g, units, the
   nutrients, where it came from). Only mapping — fetching is the search
   screen's business, so this can be checked on recorded replies
   (test/food-trust.test.js, test/fixtures/real/off-products.json).
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* Fields asked of Open Food Facts for every product. */
/* The picture fields are asked for where the service is known to take them
   (the product call and the old search), not of the new search service. */
const OFF_IMG_FIELDS=',image_front_small_url,image_small_url';
const OFF_FIELDS='code,product_name,product_name_nb,product_name_en,brands,nutriments,quantity,product_quantity,serving_quantity,serving_size,countries_tags,categories_tags';
/* A number the source actually gave, or null. A missing field is "unknown",
   never 0: "0 g protein" on a product whose protein nobody entered is a
   quiet lie that the day's totals then repeat. */
function knownNum(v){
  if(v==null||v==='')return null;
  v=+v; return isFinite(v)&&v>=0?v:null;
}
const offNum=(n,k)=>knownNum((n||{})[k]);
/* Open Food Facts sends some names HTML-escaped ("&quot;", "&amp;"). They are
   text here, drawn through esc() like any other, so they are decoded once,
   where they arrive. Only entities — never markup — exist in these fields. */
const OFF_ENT={amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '};
function offText(v){
  return String(v==null?'':v).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,function(m,e){
    if(e[0]==='#'){const c=e[1]==='x'||e[1]==='X'?parseInt(e.slice(2),16):parseInt(e.slice(1),10);return c>0&&c<0x110000?String.fromCodePoint(c):m}
    const k=OFF_ENT[e.toLowerCase()];return k!=null?k:m;
  });
}
/* Can these numbers be true? Per 100 g, at most 100 g of nutrients and at most
   900 kcal (pure fat is 9 x 100) — more is a lost decimal point, or the
   figures of a whole packet, and nothing honest can be counted from it.
   Energy is then set against what the macros can make (the EU's factors:
   4 kcal per g of protein and carbohydrate, 9 per g of fat, 7 per g of
   alcohol, fibre 2 instead of 4): the lowest and the highest that gives. A
   shopper's entry outside that range by a quarter is offered, with what the
   macros do make, so the page can say so. The range is wide on purpose:
   sugar alcohols and rounding live inside it, and a wrong warning is worse
   than none. Unknown macros (null) are not judged. */
function offFits(per,fib,alc){
  const p=per.p,c=per.c,f=per.f;
  if(per.kcal>900||[p,c,f].some(function(x){return x!=null&&x>100})||(p||0)+(c||0)+(f||0)>105)return{impossible:true};
  if(p==null||c==null||f==null)return null;
  const a=7*(alc||0), fb=Math.min(fib||0,c);
  const lo=4*p+4*(c-fb)+2*fb+9*f+a, hi=4*p+4*c+9*f+a;
  if(per.kcal>hi*1.25+15||per.kcal<lo*0.7-15)return{chk:{by:Math.round((lo+hi)/2),was:per.kcal}};
  return{};
}
/* A picture is shown only from Open Food Facts' own image host, over https,
   with nothing in the address that could end an attribute (the CSP allows
   that one host and nothing else). */
function offImage(u){
  return typeof u==='string'&&/^https:\/\/images\.openfoodfacts\.org\/[\w\/.\-]{1,200}$/.test(u)?u:undefined;
}
function offFood(p){
  const n=p.nutriments||{};
  /* Energy is kcal; the database also keeps kJ (energy_100g). A kcal field
     that holds the kJ figure (the two within 1 % of each other, where a food
     has 4.184 times more kJ than kcal) is that slip: read it from the kJ. */
  const kj=+n.energy_100g, kc=+n['energy-kcal_100g'];
  const kcal=kc>50&&kj>0&&Math.abs(kc-kj)<=kc*0.01?kj/4.184:(kc||(kj?kj/4.184:0));
  const name=offText(p.product_name_nb||p.product_name||p.product_name_en||'').trim();
  /* The search service returns brands as tags: "xx:grante", where the two
     letters are a language and "xx" means none. The tag is not a name. */
  let brand=offText(Array.isArray(p.brands)?p.brands[0]||'':String(p.brands||'').split(',')[0]).trim();
  brand=brand.replace(/^[a-z]{2}:/,'').replace(/-/g,' ').trim();
  if(brand&&brand===brand.toLowerCase())brand=brand.replace(/(^|\s)\S/g,c=>c.toUpperCase());
  if(!name||!(kcal>0))return null;
  const per={kcal:Math.round(kcal),p:offNum(n,'proteins_100g'),c:offNum(n,'carbohydrates_100g'),f:offNum(n,'fat_100g')};
  const fit=offFits(per,offNum(n,'fiber_100g'),offNum(n,'alcohol_100g'));
  if(fit&&fit.impossible)return null;
  /* The brand goes in front once: many products already start with it. */
  const full=brand&&name.toLowerCase().indexOf(brand.toLowerCase())!==0?brand+' · '+name:name;
  /* A packet's own units: the portion its label is written for, and the
     whole packet. A packet measured in ml can be logged in ml (taken as 1 g
     per ml — close for milk, juice and drinks, which is what is sold that way). */
  const units=[];
  if(+p.serving_quantity>0)units.push({n:'порція'+(p.serving_size?' ('+String(p.serving_size).slice(0,20)+')':''),g:+p.serving_quantity});
  if(+p.product_quantity>0)units.push({n:'упаковка ('+Math.round(+p.product_quantity)+(/ml|l\b/i.test(p.quantity||'')?' мл':' г')+')',g:+p.product_quantity});
  if(/\d\s*(ml|cl|dl|l)\b/i.test(p.quantity||''))units.push({n:'мл',g:1});
  /* What the packet says it is decides whether it opens in millilitres
     (isLiquidFood): its categories, then its size. */
  const liq=liquidFromCategories(p.categories_tags);
  const food={name:full,brand:brand||null,code:p.code||null,src:'off',units:units,nut:nutFromOFF(n),per:per};
  if(fit&&fit.chk)food.chk=fit.chk;
  const img=offImage(p.image_front_small_url||p.image_small_url);
  if(img)food.img=img;
  if(p.quantity)food.pack=String(p.quantity).slice(0,30);
  if(liq!==null)food.liquid=liq;
  const dk=typeof drinkOfTags==='function'?drinkOfTags(p.categories_tags):null;
  if(dk)food.dk=dk;
  return food;
}
/* A USDA answer row → a food. */
function usdaFood(f){
  const m=nutFromFDC((f.nut||[]).map(x=>({nutrientNumber:x.n,value:x.v})));
  if(!(m.per.kcal>0))return null;
  return{name:f.name,en:f.name,fdc:f.fdc,src:'usda',nut:m.nut,units:f.units||[],
    per:{kcal:Math.round(m.per.kcal),p:knownNum(m.per.p),c:knownNum(m.per.c),f:knownNum(m.per.f)}};
}
