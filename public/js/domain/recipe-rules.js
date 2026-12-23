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
/* One portion: grams, energy, macros, fibre, free sugars, and the shares of the energy (sp, sc, sf, sfree). */
function recipeMacros(r){
  const m=baseTotals(r.items.map(function(x){return{base:x[0],g:x[1]}}));
  const e=m.p*4+m.c*4+m.f*9;
  return Object.assign(m,{sp:m.p*4/e,sc:m.c*4/e,sf:m.f*9/e,sfree:m.free*4/e,dens:m.kcal/m.g*100,fib100:m.fiber/m.kcal*100});
}
/* The foods in it that are sold with or without sugar added: what they hold depends on the product bought. */
const recipeSugarUnsure=r=>r.items.map(function(x){return x[0]}).filter(function(b){return RECIPE_SUGAR_UNSURE.indexOf(b)>=0});
/* The labels that are true of it, in RECIPE_TAGS order. */
function recipeTags(r){
  const m=recipeMacros(r), L=RECIPE_LABEL;
  const is={hp:m.sp>=L.hp,lc:m.sc<=L.lc,lf:m.sf<=L.lf,hf:m.fib100>=L.hf,
    ns:!m.freeSugar&&!recipeSugarUnsure(r).length};
  return RECIPE_TAGS.filter(function(k){return is[k]});
}
/* The gates of its level it does not pass; an honest catalogue gives [] for every recipe. */
function recipeFails(r){
  const m=recipeMacros(r), G=RECIPE_GATE[r.level], out=[];
  if(m.sp<G.p)out.push('protein share');
  if(m.p<(recipeIsMeal(r)?G.meal:G.snack))out.push('protein grams');
  if(G.f!=null&&m.sf>G.f)out.push('fat share');
  if(m.sfree>G.free)out.push('free sugars');
  if(G.dens!=null&&m.dens>G.dens)out.push('energy density');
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
/* The recipes a choice leaves: {meal, level, tags, fav}; an empty part asks for nothing. */
function recipeFind(q){
  return RECIPES.filter(function(r){
    if(q.meal&&r.meal!==q.meal||q.level&&r.level!==q.level||q.fav&&!recipeFav(r.id))return false;
    if(!q.tags||!q.tags.length)return true;
    const has=recipeTags(r);
    return q.tags.every(function(k){return has.indexOf(k)>=0});
  });
}
