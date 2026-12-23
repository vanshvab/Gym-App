/* OVERHUMAN — the recipe catalogue's arithmetic: what a portion holds, which labels are true of it, how hard it is

   Every number comes from the foods (FOOD_BASE) and the grams (data/recipes.js); nothing is typed in. Shares of
   energy are counted as protein 4, carbohydrate 4 and fat 9 kcal a gram, so they do not move with the water a dish
   loses in the pan. A recipe carries a level only while it passes that level's gates
   (test/recipe-rules.test.js walks all of them).

   Layer rule: files under domain/ and core/ never touch the DOM. */

/* From what share of the energy (hp, lc, lf) or grams of fibre per 100 kcal (hf) a label is shown. @source S310 */
const RECIPE_LABEL={hp:.30,lc:.25,lf:.20,hf:3};
/* What a recipe of a level must pass, per portion: protein's least share of the energy, its least grams in a meal and
   in a snack or a sweet, fat's largest share, free sugars' largest share, kcal per 100 g at most. @source S311 */
const RECIPE_GATE={
  strict:  {p:.30,meal:30,snack:20,f:.25,free:0,  dens:100},
  balanced:{p:.25,meal:30,snack:20,f:.35,free:.05,dens:null},
  flexible:{p:.20,meal:20,snack:10,f:null,free:.10,dens:null}};
/* Easy: at most this many minutes and foods, one thing on the heat. Over the last figure it takes skill. @source S312 */
const RECIPE_DIFF={easyMin:20,easyFoods:6,hardMin:45};
const RECIPE_TAGS=['hp','lc','lf','ns','hf'];

const recipeById=id=>RECIPES.find(function(r){return r.id===id})||null;
const recipeIsMeal=r=>r.meal==='breakfast'||r.meal==='lunch'||r.meal==='dinner';
const recipeMin=r=>r.prep+r.cook;
/* One portion: grams, energy, macros, fibre, free sugars, and the shares of the energy (sp, sc, sf, sfree). An item is
   [food id, grams], or [food id, grams, the person's own food in its place] (recipeNow). A figure the own food does
   not give leaves everything worked out from it null, never a smaller number. */
function recipeMacros(r){
  const m=baseTotals(r.items.map(function(x){return{base:x[0],food:x[2],g:x[1]}}));
  const e=m.p==null||m.c==null||m.f==null?0:m.p*4+m.c*4+m.f*9;
  const of=function(v,k,all){return v==null||!(all>0)?null:v*k/all};
  return Object.assign(m,{sp:of(m.p,4,e),sc:of(m.c,4,e),sf:of(m.f,9,e),sfree:of(m.free,4,e),dens:of(m.kcal,100,m.g),fib100:of(m.fiber,100,m.kcal)});
}
const recipeMin0=(v,lim)=>v!=null&&v>=lim, recipeMax0=(v,lim)=>v!=null&&v<=lim;   // an unknown figure passes nothing
/* The foods in it that are sold with or without sugar added: what they hold depends on the product bought. */
const recipeSugarUnsure=r=>r.items.map(function(x){return x[2]?x[2].base:x[0]}).filter(function(b){return RECIPE_SUGAR_UNSURE.indexOf(b)>=0});
/* The labels that are true of it, in RECIPE_TAGS order. */
function recipeTags(r){
  const m=recipeMacros(r), L=RECIPE_LABEL;
  const is={hp:recipeMin0(m.sp,L.hp),lc:recipeMax0(m.sc,L.lc),lf:recipeMax0(m.sf,L.lf),hf:recipeMin0(m.fib100,L.hf),
    ns:m.free===0&&!m.freeSugar&&!recipeSugarUnsure(r).length};
  return RECIPE_TAGS.filter(function(k){return is[k]});
}
/* The gates of its level it does not pass, or that nobody can tell; an honest catalogue gives [] for every recipe. */
function recipeFails(r){
  const m=recipeMacros(r), G=RECIPE_GATE[r.level], out=[];
  if(!recipeMin0(m.sp,G.p))out.push('protein share');
  if(!recipeMin0(m.p,recipeIsMeal(r)?G.meal:G.snack))out.push('protein grams');
  if(G.f!=null&&!recipeMax0(m.sf,G.f))out.push('fat share');
  if(!recipeMax0(m.sfree,G.free))out.push('free sugars');
  if(G.dens!=null&&!recipeMax0(m.dens,G.dens))out.push('energy density');
  return out;
}
/* easy | medium | hard, read off the time, the foods with energy and what the cooking takes: two things on the heat,
   a batter or a sauce that has to come together, or the oven, is medium at least. */
function recipeDiff(r){
  const D=RECIPE_DIFF, min=recipeMin(r), foods=r.items.filter(function(x){return x[0]!=='water'}).length;
  if(min>D.hardMin)return'hard';
  const plain=r.tech.length<=1&&!r.tech.some(function(k){return k==='oven'||k==='batter'||k==='sauce'});
  return min<=D.easyMin&&foods<=D.easyFoods&&plain?'easy':'medium';
}
/* The grams of an ingredient as a whole number of pieces, slices or spoons; null where that would be wrong by
   more than a tenth, or where the food is not counted (RECIPE_COUNT). */
function recipeCount(base,g){
  const c=RECIPE_COUNT[base], b=c&&baseById(base), u=b&&b.units[c[0]];
  if(!u)return null;
  const n=Math.round(g/u.g);
  return n>0&&Math.abs(n*u.g-g)<=g/10?{n:n,word:c[1]}:null;
}
/* The hearts: ST.food.rfav {recipe id: 1 or 0}. Off is a value, so it travels (['food','rfav'] in SYNC_FIELDS). */
const recipeFav=id=>!!(ST.food&&ST.food.rfav&&ST.food.rfav[id]);
function recipeFavSet(id,on){
  if(!recipeById(id))return;
  if(!isRec(ST.food.rfav))ST.food.rfav={};
  ST.food.rfav[id]=on?1:0;
  save();
}
/* ---------- a product of one's own in place of an ingredient ----------
   ST.food.rswap {"recipe id/food id": {at, f}}: f is the food as the recents keep one (foodCore), null once the
   recipe's own product is back, which is a value, so it travels. Each key is one decision (['food','rswap','*'] in
   SYNC_DECISIONS). The catalogue never changes, and the grams stay the recipe's. */
const recipeSwapKey=(id,base)=>id+'/'+base;
/* What can stand in a recipe: a named food whose energy is known. A macro may be unknown (null). */
const recipeFoodOk=f=>isRec(f)&&!!String(f.name||'').trim()&&isRec(f.per)&&macroKnown(f.per.kcal)&&+f.per.kcal>=0;
/* The food chosen, as it is now: a base row and a product the person has corrected since are read where they live. */
function recipeSwap(id,base){
  const x=ST.food&&isRec(ST.food.rswap)?ST.food.rswap[recipeSwapKey(id,base)]:null, f=x&&x.f;
  if(!recipeFoodOk(f))return null;
  const b=f.base&&!f.code?baseById(f.base):null; if(b)return b;
  const k=foodKey(f);
  return(ST.food.custom||[]).find(function(y){return foodKey(y)===k&&recipeFoodOk(y)})||f;
}
/* f null, or the recipe's own food: back to the recipe. */
function recipeSwapSet(id,base,f){
  const r=recipeById(id);
  if(!r||!r.items.some(function(x){return x[0]===base})||f&&!recipeFoodOk(f))return false;
  if(!isRec(ST.food.rswap))ST.food.rswap={};
  ST.food.rswap[recipeSwapKey(id,base)]={at:stampAt(),f:f&&!(f.base===base&&!f.code)?foodCore(f):null};
  save();
  return true;
}
/* The recipe with the person's products in it: the same record, for every function above. */
function recipeNow(r){
  if(!r.items.some(function(x){return recipeSwap(r.id,x[0])}))return r;
  return Object.assign({},r,{items:r.items.map(function(x){const f=recipeSwap(r.id,x[0]);return f?[x[0],x[1],f]:x})});
}
/* Where state arrives (normalizeFood): what is no decision goes, a food nobody can count becomes "the recipe's own". */
function recipeSwapTidy(f){
  if(f.rswap===undefined)return;
  if(!isRec(f.rswap)){f.rswap={};return}
  Object.keys(f.rswap).forEach(function(k){
    const x=f.rswap[k];
    if(!isRec(x)||typeof x.at!=='number'||!isFinite(x.at))delete f.rswap[k];
    else if(x.f!==null&&!recipeFoodOk(x.f))x.f=null;
  });
}
/* Up to three recent foods that could stand in for an ingredient: the same kind of food by its name (yogurt for
   yogurt), then the same group where one is as good as another (a berry for a berry), without `cur`, the one standing
   there now. `last` is the last diary day. */
const RECIPE_LIKE=['fruit','veg','meat','legume'];
function recipeRecent(base,cur){
  const none='fork-and-knife', b=baseById(base); if(!b)return[];
  const kind=foodPicKind(b);
  const group=function(x){const g=x&&BASIC_GROUPS.find(function(y){return y.is&&y.is(x)});return g&&RECIPE_LIKE.indexOf(g.k)>=0?g.k:null}, G=group(b);
  const like=[], near=[];
  (ST.food.recent||[]).forEach(function(x){
    if(!recipeFoodOk(x)||foodNameless(x)||isDish(x)||foodKey(x)==='b:'+base||cur&&foodKey(x)===foodKey(cur))return;
    if(kind!==none&&foodPicKind(x)===kind)like.push(x);
    else if(G&&x.base&&!x.code&&group(baseById(x.base))===G)near.push(x);
  });
  return like.concat(near).slice(0,3).map(function(x){
    /* An entry keeps a base food's name in the language of that day, not its id. */
    const b=x.base&&!x.code?baseById(x.base):null, ks=[foodKey(x)].concat(b?[foodKey({name:b.name}),foodKey({name:b.en})]:[]);
    return{food:x,last:(ST.food.log||[]).reduce(function(a,e){return e&&e.date>a&&ks.indexOf(foodKey(e))>=0?e.date:a},'')};
  });
}
/* ---------- a recipe of one's own, made from one of ours ----------
   A dish like any other (ST.food.custom, saveDish in domain/food.js) that carries `rcp`, the recipe it was made from:
   the picture and the steps are read from there. Each of its parts says in `of` which ingredient it stands for; one
   without `of` was added. The parts are one portion. */
function recipeOfDish(d){return isDish(d)&&d.rcp&&!(d.cook&&(d.cook.w||d.cook.s>1))?recipeById(d.rcp):null}
/* The base row a part is, while its figures are still that row's. */
function recipePartBase(x){
  const b=x.base?baseById(x.base):null;
  return b&&['kcal','p','c','f'].every(function(k){return b.per[k]===x.per[k]})?b:null;
}
const recipePartKept=x=>{const b=x.of&&recipePartBase(x);return!!b&&b.base===x.of};
/* The recipe with these parts, for every function above. */
function recipeWith(r,parts){
  return Object.assign({},r,{items:parts.map(function(x){return recipePartKept(x)?[x.of,x.g]:[x.of||'',x.g,recipePartBase(x)||x]})});
}
/* Whether the parts are no longer the recipe's own, in its own grams. */
function recipeChanged(r,parts){
  return parts.length!==r.items.length||r.items.some(function(i){return!parts.some(function(x){return x.of===i[0]&&x.g===i[1]&&recipePartKept(x)})});
}
/* What a part is to the recipe: null its own, 'added', 'own' the person's product of the same kind (a yogurt for the
   yogurt), 'instead' another food. */
function recipePartMark(x){
  if(!x.of)return'added';
  if(recipePartKept(x))return null;
  const k=foodPicKind(baseById(x.of));
  return k!=='fork-and-knife'&&foodPicKind(x)===k?'own':'instead';
}
/* An ingredient the steps speak of is gone or another food stands in its place. */
const recipeStepsOff=(r,parts)=>r.items.some(function(i){return!parts.some(function(x){return x.of===i[0]&&recipePartKept(x)})});
/* The recipes a choice leaves: {meal, level, tags, fav}; an empty part asks for nothing. */
function recipeFind(q){
  return RECIPES.filter(function(r){
    if(q.meal&&r.meal!==q.meal||q.level&&r.level!==q.level||q.fav&&!recipeFav(r.id))return false;
    if(!q.tags||!q.tags.length)return true;
    const has=recipeTags(r);
    return q.tags.every(function(k){return has.indexOf(k)>=0});
  });
}
