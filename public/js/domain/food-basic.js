/* OVERHUMAN — the basic foods by group, with the portion a person takes
   Ivan, 22 Dec: «зробити слайдером… з категоріями, тобто напої… по фруктах, овочах, по продуктах саме цільних… dairy і
   grains, там breads, eggs». The screen is ui/basic-foods.js.

   A group is a rule over the catalogue (data/foods.js), so a new row lands in its group by itself, and every row is in
   at least one (test/basic-foods.test.js). Drinks take the caffeine card's list (CAF_DRINKS, @source S118) as it is,
   logged under the same names, so their caffeine is counted by the card.
   A portion is what this person had last time; else the first household unit of the USDA row (an egg, a slice, a cup);
   else 100 g, the amount the row is described in. Nothing here is a number of its own.

   Layer rule: files under domain/ never touch the DOM. */
const BASIC_FRUIT=/^(banana|apple$|orange$|mandarin|blueb|strawb|raspb|blackb|mango|pineapple|kiwi|pear|grapes|dates|raisins|cherries|watermelon|lemon|lime|avocado$|redcurrant|blackcur|cloudberry|lingon$|cherry-sour|cranberry|berrymix|clementine|grapefruit|nectarine|pomegranate|persimmon|fig)/;
/* The drinks in runs, one switch each (Ivan, 22 Dec: «напої треба якось його згрупувати»). The caffeine card's own groups
   (grp) carry its drinks, so one added there lands in its run by itself; base are rows of the catalogue. */
const BASIC_RUNS=[
  {k:'coffee',grp:'coffee',base:[]},
  {k:'tea',   grp:'tea',   base:['herbal-tea']},
  {k:'juice', grp:null,    base:['orange-j','apple-j']},
  {k:'milk',  grp:null,    base:['milk-32','milk-1','kefir','almondmilk','soymilk']},
  {k:'soda',  grp:'soda',  base:[]},
  {k:'water', grp:null,    base:['water','sparkling']}
];
const basicCat=c=>function(x){return x.cat===c&&!/^(coffee|water|sparkling|herbal-tea|orange-j|apple-j)$/.test(x.base)};
const BASIC_GROUPS=[
  {k:'drinks'},
  {k:'fruit', is:function(x){return x.cat==='veg'&&BASIC_FRUIT.test(x.base)}},
  /* potatoes with the vegetables (Ivan, 22 Dec) */
  {k:'veg',   is:function(x){return(basicCat('veg')(x)||x.cat==='potato')&&!BASIC_FRUIT.test(x.base)}},
  {k:'meat',  is:basicCat('meat')},
  /* eggs with the dairy, first (Ivan, 22 Dec: «може його закинути в якусь наявну категорію… там тільки яйця») */
  {k:'dairy', is:function(x){return x.cat==='egg'||x.cat==='dairy'}},
  {k:'grain', is:basicCat('grain')},
  {k:'legume',is:basicCat('legume')},
  {k:'fat',   is:basicCat('fat')},
  {k:'other', is:basicCat('other')}
];
/* The piece a food is counted in: its first unit that is not a measure of weight or volume. */
const basicUnit=x=>foodUnits(x).find(function(u){return u.n!=='г'&&u.n!=='мл'})||null; /* cyr-ok the stored unit names */
/* One food to pick, by key: b:<base id> or d:<drink of CAF_DRINKS>.
   x the food as every list has it; unit and ug the unit and its grams (null, 1 = grams); q0 the usual amount in it;
   step what one more is. */
function basicItem(key){
  const id=String(key).slice(2);
  if(key[0]==='d'){
    const d=cafDrink(id); if(!d||d.base)return null;
    return{k:key,d:id,x:{name:cafDrinkName(d),per:d.per},unit:null,ug:d.g,q0:1,step:1};
  }
  const b=baseById(id); if(!b)return null;
  const o={k:key,b:id,x:b,unit:null,ug:1,q0:100,step:50}, u=basicUnit(b);
  if(u){o.unit=u.n;o.ug=u.g;o.q0=1;o.step=1}
  const r=(ST.food&&ST.food.recent||[]).find(function(f){return foodKey(f)==='b:'+id});
  if(r&&+r.g>0){
    if(u&&r.unit===u.n&&+r.qty>0)o.q0=+r.qty;
    else{o.unit=null;o.ug=1;o.q0=+r.g;o.step=50}
  }
  return o;
}
/* The basics this person logs most, the 60 days before today (the caffeine card's own window, cafDrinkUse): today is
   left out, so a food never moves under the finger that has just added it. Empty with no history. */
function basicOften(){
  const from=addDays(today(),-60), to=today(), n={}, hay=cafDrinkHay(), by={};
  FOOD_BASE.forEach(function(b){by[b.name]=by[b.en]='b:'+b.base});
  (ST.food&&ST.food.log||[]).forEach(function(e){
    if(!e||e.date<from||e.date>=to)return;
    let k=by[e.name]||null;
    if(!k){const id=cafDrinkOf(e,hay),d=id&&cafDrink(id);k=d?(d.base?'b:'+d.base:'d:'+id):null}
    if(k)n[k]=(n[k]||0)+1;
  });
  return Object.keys(n).sort(function(a,b){return n[b]-n[a]}).slice(0,16);
}
/* The drinks of one run. */
function basicRunKeys(k){
  const r=BASIC_RUNS.find(function(x){return x.k===k}); if(!r)return[];
  return CAF_DRINKS.filter(function(d){return r.grp&&d.grp===r.grp}).map(function(d){return d.base?'b:'+d.base:'d:'+d.id})
    .concat(r.base.map(function(b){return'b:'+b}));
}
/* The keys of a group, ready to eat first; dry, raw and frozen after. */
function basicKeys(g){
  if(g==='drinks')return[].concat.apply([],BASIC_RUNS.map(function(r){return basicRunKeys(r.k)}));
  const G=BASIC_GROUPS.find(function(x){return x.k===g}); if(!G)return[];
  const late=x=>/\b(raw|dry|frozen)\b/i.test(x.en)&&x.base!=='egg-white', all=FOOD_BASE.filter(G.is), egg=x=>x.cat==='egg';
  const ready=l=>l.filter(function(x){return!late(x)}).concat(l.filter(late));
  return ready(all.filter(egg)).concat(ready(all.filter(function(x){return!egg(x)}))).map(function(x){return'b:'+x.base});
}
/* The groups in the person's order (Ivan, 22 Dec: «щоб вона могла налаштувати сама собі послідовність»):
   ST.settings.basicOrder, a list of keys, one answer synced whole (SYNC_PICKS); empty is the usual order. A group the
   stored list does not know, added to the app since, stands after the one it follows by default. */
function basicOrder(){
  const all=BASIC_GROUPS.map(function(g){return g.k}), s=ST.settings&&ST.settings.basicOrder;
  const out=(Array.isArray(s)?s:[]).filter(function(k,i,a){return all.indexOf(k)>=0&&a.indexOf(k)===i});
  if(!out.length)return all;
  all.forEach(function(k,i){if(out.indexOf(k)<0)out.splice(i?out.indexOf(all[i-1])+1:0,0,k)});
  return out;
}
const basicOrderOwn=()=>basicOrder().some(function(k,i){return k!==BASIC_GROUPS[i].k});
/* The order as the person left it; the usual one is stored as an empty list, a value that travels. */
function basicOrderSet(ids){
  const usual=BASIC_GROUPS.every(function(g,i){return ids[i]===g.k});
  ST.settings.basicOrder=usual?[]:ids.slice();save();
}
/* The group on screen: the one chosen last, else the first in the person's order. */
function basicGroup(){
  const g=viewOf('food.basics','');
  return BASIC_GROUPS.some(function(x){return x.k===g})?g:basicOrder()[0];
}
/* The run of drinks on screen: the one chosen last, else the first. */
function basicRun(){
  const r=viewOf('food.basicsRun','');
  return BASIC_RUNS.some(function(x){return x.k===r})?r:BASIC_RUNS[0].k;
}
