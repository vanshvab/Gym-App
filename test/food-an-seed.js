/* Four weeks of logged food for one drawing of Food › Analytics (the strip and the screens its tiles open), used by the
   layout and accessibility lints: the shared lifter fixture has weigh-ins but no food, so Expenditure and Energy
   balance would only ever be measured empty. The days are the owner's own complete ones, 7–10 Dec 2026
   (fixtures/real/food-week-ivan.json), laid in turn; the wrapped render() takes them out again once it has drawn. */
const fs=require('fs'),path=require('path');
const FOOD=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','food-week-ivan.json'),'utf8'));
const D4=['2026-12-07','2026-12-08','2026-12-09','2026-12-10'].map(d=>FOOD.days[d]);
/* go: the code that opens the screen, run with the food in */
const foodAnOnce=go=>"(function(){var D="+JSON.stringify(D4)+",r0=render;for(var i=1;i<=28;i++){var x=D[i%4];"+
  "ST.food.log.push({id:'an-lint-'+i,date:addDays(today(),-i),t:720,name:'day',g:100,per:{kcal:x.kcal,p:x.p,c:x.c,f:x.f},meal:'M'})}"+
  "render=function(){render=r0;r0.apply(this,arguments);ST.food.log=ST.food.log.filter(function(x){return String(x.id).indexOf('an-lint-')!==0})}})();"+go;
/* The same food for a tile's own screen, in the state for as long as that screen is in the stack: redrawn, or come back
   to, it is still the screen that was opened. Taken out after one drawing, the second drawing was the short "What is
   missing" screen, and screen-stability read the clamped scroll as a jump (PR 363). It goes with the first drawing of
   any other stack, or with foodAnOff, which the next entries here call. */
const foodAnOff="if(window.__anOff)window.__anOff();";
const foodAnWhile=k=>foodAnOff+"(function(){var D="+JSON.stringify(D4)+",r0=render;for(var i=1;i<=28;i++){var x=D[i%4];"+
  "ST.food.log.push({id:'an-lint-'+i,date:addDays(today(),-i),t:720,name:'day',g:100,per:{kcal:x.kcal,p:x.p,c:x.c,f:x.f},meal:'M'})}"+
  "window.__anOff=function(){window.__anOff=null;render=r0;ST.food.log=ST.food.log.filter(function(x){return String(x.id).indexOf('an-lint-')!==0})};"+
  "render=function(){if(!NAV.some(function(n){return n.screen==='foodAn'})&&window.__anOff)window.__anOff();r0.apply(this,arguments)}})();"+
  "TAB='food';NAV=[{screen:'foodAn',params:{k:'"+k+"'}}]";
const AN_LINT=[
  {id:'food-an',root:'.anstrip',go:foodAnOnce("NAV=[];TAB='food'")},
  {id:'foodan-exp',go:foodAnWhile('exp')},
  {id:'foodan-bal',go:foodAnWhile('bal')},
  {id:'foodan-none',go:foodAnOff+"TAB='food';NAV=[{screen:'foodAn',params:{k:'exp'}}]"},
  {id:'foodan-trend',go:foodAnOff+"TAB='food';NAV=[{screen:'foodAn',params:{k:'trend'}}]"},
  {id:'foodan-goal',go:foodAnOff+"TAB='food';NAV=[{screen:'foodAn',params:{k:'goal'}}]"}];
module.exports={foodAnOnce,AN_LINT,D4};
