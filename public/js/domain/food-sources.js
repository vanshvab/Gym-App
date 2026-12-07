/* OVERHUMAN — foods from outside sources
   What a reply from Open Food Facts or USDA FoodData Central becomes: one
   food in the shape the rest of the app reads (name, per 100 g, units, the
   nutrients, where it came from). Only mapping — fetching is the search
   screen's business, so this can be checked on recorded replies
   (test/food-trust.test.js, test/fixtures/real/off-products.json).
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* Fields asked of Open Food Facts for every product. */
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
function offFood(p){
  const n=p.nutriments||{};
  const kcal=+n['energy-kcal_100g']||(+n.energy_100g?n.energy_100g/4.184:0);
  const name=offText(p.product_name_nb||p.product_name||p.product_name_en||'').trim();
  /* The search service returns brands as tags: "xx:grante", where the two
     letters are a language and "xx" means none. The tag is not a name. */
  let brand=offText(Array.isArray(p.brands)?p.brands[0]||'':String(p.brands||'').split(',')[0]).trim();
  brand=brand.replace(/^[a-z]{2}:/,'').replace(/-/g,' ').trim();
  if(brand&&brand===brand.toLowerCase())brand=brand.replace(/(^|\s)\S/g,c=>c.toUpperCase());
  if(!name||!(kcal>0))return null;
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
  const food={name:full,brand:brand||null,code:p.code||null,src:'off',units:units,nut:nutFromOFF(n),
    per:{kcal:Math.round(kcal),p:offNum(n,'proteins_100g'),c:offNum(n,'carbohydrates_100g'),f:offNum(n,'fat_100g')}};
  if(p.quantity)food.pack=String(p.quantity).slice(0,30);
  if(liq!==null)food.liquid=liq;
  return food;
}
/* A USDA answer row → a food. */
function usdaFood(f){
  const m=nutFromFDC((f.nut||[]).map(x=>({nutrientNumber:x.n,value:x.v})));
  if(!(m.per.kcal>0))return null;
  return{name:f.name,en:f.name,fdc:f.fdc,src:'usda',nut:m.nut,units:f.units||[],
    per:{kcal:Math.round(m.per.kcal),p:knownNum(m.per.p),c:knownNum(m.per.c),f:knownNum(m.per.f)}};
}
