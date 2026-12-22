/* OVERHUMAN — a real-shaped diary for "Fill the rest of the day" (domain/day-fill.js)
   Three weeks of the base foods (data/foods.js, USDA SR Legacy) the way a lifter
   eats them: seven meals rotating over five sittings a day, today with the first
   two already logged. Entries are what addFood() writes (name, grams, per 100 g,
   nutrients, time) — no `base` key, as on a real phone.

   DFILL_SEED is code run inside the page; it returns the entries it made (ids
   'dfl-…') so a lint can take them out again after one drawing. */
const MENU=[[['oats-r',80],['milk-1',250],['banana',120],['whey',30]],[['chk-cook',200],['rice-w-c',250],['broc',150],['olive-oil',10]],
  [['gy-0',250],['blueb',100],['almond',25]],[['salmon-c',180],['pot-boil',300],['spinach',80]],[['egg-boil',150],['bread-ww',70],['cheddar',30]],
  [['beef90-c',180],['pasta-c',250],['tomato',150]],[['cottage',200],['apple',180]]];
const TIMES=[480,780,960,1140,1260];
/* The targets of the picture Ivan approved: 2310 kcal, P 217, C 246, F 51. */
const GOALS={kcal:2310,p:217,c:246,f:51,fib:35};
const DFILL_SEED='(function(){var MENU='+JSON.stringify(MENU)+',TIMES='+JSON.stringify(TIMES)+',T0=today(),out=[],n=0;'+
  'for(var i=20;i>=0;i--){var d=addDays(T0,-i);'+
  'var meals=i===0?MENU.slice(0,2):MENU.filter(function(m,j){return(j+i)%7!==6}).slice(0,5);'+
  'meals.forEach(function(m,mi){m.forEach(function(x){var b=baseById(x[0]);if(!b)return;'+
  'var e={id:"dfl-"+(n++),date:d,t:TIMES[mi]||1200,name:LANGUAGE()==="en"?b.en:b.name,g:x[1],per:Object.assign({},b.per),nut:Object.assign({},b.nut),meal:"x"};'+
  'ST.food.log.push(e);out.push(e)})})}return out})()';
/* For one drawing only (the lints): the diary is in the state while the screen
   is drawn and taken out again once it is, like the espresso of 'food-caffeine'.
   `then` runs after the drawing (a sheet, the wheel), still with the diary in. */
function dfillOnce(then,pre){
  return "NAV=[];TAB='food';FDAY=null;DFILL_OPEN=null;DFILL_PEND=null;(function(){var g0=ST.food.goals,r0v=ST.food.recent,add="+DFILL_SEED+",r0=render;"+
    "ST.food.goals="+JSON.stringify(GOALS)+";"+
    // Draw the afternoon diary at 15:30, including the wheel or sheet it opens.
    // Keep the browser's frame clock running for the stability measurements.
    "render=function(){render=r0;var plan=dfillPlan;try{"+
    "dfillPlan=function(d,o){return plan(d,Object.assign({now:930},o))};"+(pre||'')+";"+
    "r0.apply(this,arguments);"+(then||'')+"}finally{dfillPlan=plan;"+
    "ST.food.log=ST.food.log.filter(function(x){return add.indexOf(x)<0});ST.food.goals=g0;ST.food.recent=r0v}}})()";
}
/* The Greek yogurt as a scanned product with a 500 g pack (Open Food Facts gives the
   size: food.pack) and 50 g more left in the current pack than the set suggests —
   Ivan's case (500 g jar, 300 g left, 250 g suggested). Runs after DFILL_SEED with
   the targets in, `add` holding its entries. */
const DFILL_PACK="(function(){var y=add.filter(function(e){return /yogurt|йогурт/i.test(e.name)}),s=0,P=500;"+
  "y.forEach(function(e){e.code='5701234567892';s+=e.g});"+
  "var pl=dfillPlan(today()),r=pl&&pl.rows.find(function(x){return /yogurt|йогурт/i.test(x.name)});if(!r)return;"+
  "var left=r.g+50;if(left>P)P=1000;var run=P-left;"+
  "y[y.length-1].g+=((run-s%P)+P)%P;"+
  "ST.food.recent=[{name:y[0].name,per:y[0].per,code:'5701234567892',pack:P+' g'}].concat(ST.food.recent||[])})()";
module.exports={DFILL_PACK,MENU,TIMES,GOALS,DFILL_SEED,dfillOnce};
