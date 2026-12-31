/* OVERHUMAN — one food weighed dry or cooked, raw or ready

   Ivan, 31 Dec 2026, «Все крім 6» to a list whose first line was this: "oatmeal 80 g" went in cooked, 57 kcal, while
   80 g of dry flakes are 303. Both are rows of the food list; which one was on the scales only the person knows. So where
   the two are far apart the food carries a switch, and the one logged last is what it opens on.

   The two rows of a pair are found by their English names, the way the list writes them ("Buckwheat groats, raw" and
   "Buckwheat groats, cooked"); FTWIN_MORE holds the pairs named otherwise.

   Layer rule: files under domain/ never touch the DOM. */
const FTWIN_GAP=.15;                           // @source S1185 the switch stands where the two are at least this share apart
const FTWIN_MORE={'oats-r':'oats-c'};
const FTWIN_COLD=/,? ?\b(raw|dry|uncooked)\b/i, FTWIN_READY=/,? ?\b(cooked|boiled|roasted)\b.*$/i;
const FTWIN_CATS={grain:'dry',legume:'dry',meat:'raw'};
let FTWINS=null;   // {n: how long the list was, by: {base: the pair}}
function foodTwins(){
  if(FTWINS&&FTWINS.n===FOOD_ALL.length)return FTWINS.by;
  const by={}, ready={}, stem=function(x,re){return String(x.en||'').replace(re,'').replace(/[, ]+$/,'').toLowerCase()};
  FOOD_ALL.forEach(function(x){if(FTWIN_CATS[x.cat]&&FTWIN_READY.test(x.en)&&!FTWIN_COLD.test(x.en)){const s=stem(x,FTWIN_READY);if(!ready[s])ready[s]=x}});
  FOOD_ALL.forEach(function(x){
    if(!FTWIN_CATS[x.cat]||!FTWIN_COLD.test(x.en))return;
    const y=FTWIN_MORE[x.base]?baseById(FTWIN_MORE[x.base]):ready[stem(x,FTWIN_COLD)]; if(!y||by[y.base])return;
    const a=x.per.kcal, b=y.per.kcal; if(Math.abs(a-b)<FTWIN_GAP*Math.min(a,b))return;
    by[x.base]=by[y.base]={cold:x.base,ready:y.base,kind:FTWIN_CATS[x.cat]};
  });
  FTWINS={n:FOOD_ALL.length,by:by};
  return by;
}
/* A food's pair {cold, ready, kind: 'dry' | 'raw'} by its base id, or null. */
const foodTwin=x=>x&&x.base&&!x.code&&foodTwins()[x.base]||null;
/* The one of the two logged last, or null when neither has been. */
function foodTwinLast(tw){
  const r=(ST.food&&ST.food.recent||[]).find(function(f){return f&&!f.code&&(f.base===tw.cold||f.base===tw.ready)});
  return r?r.base:null;
}
/* What the words say of it: 'cold', 'ready' or null. The words of each language are in data/food-say.js, by their beginnings (whole when three letters
   or fewer: «rå» is no ramen). */
function foodTwinSaid(text,lang){
  const S=(FOOD_SAY[lang]||{}).state; if(!S)return null;
  const W=foodFold(text).split(' '), has=function(l){return l.some(function(s){const f=foodFold(s);return W.some(function(w){return w===f||f.length>3&&w.indexOf(f)===0&&w.length<=f.length+4})})};
  return has(S.cold)?'cold':has(S.ready)?'ready':null;
}
