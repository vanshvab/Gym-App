/* OVERHUMAN — the foods every lifter eats, ready without a database
   The rows live in data/foods.js (USDA, one fdcId each; Matvaretabellen, one mvt id). This file
   turns them into FOOD_BASE, the shape every food in the app has, and holds
   the arithmetic on them: the nutrients of an amount, the totals of a list of
   ingredients (a recipe), and the refresh of foods kept in recents and
   favourites when a base row is corrected.

   MacroFactor answers "варений рис" with a generic entry; this is that list.
   Names: uk, en, no — matched by foodMatches() in any order, diacritics
   folded, so "cooked rice", "ris kokt" and "рис" all find rice. Extra words in
   `k` catch the other ways people say it.

   Unknown is not zero. A nutrient USDA did not measure is absent from the
   row, and every total that would need it is null, never a smaller number
   that looks measured.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/
/* The categories (FOOD_CATS, FOOD_CAT_NAMES) are with the rows, in data/foods.js. */
/* The nutrients a base row carries beside the four, in domain/nutrients.js
   keys and units: sugars g, added sugars g, fiber g, saturated fat g, sodium mg. */
const BASE_NUT_KEYS=['sugars','added','fiber','sat','sodium'];
/* The rows come from data/foods.js. A page, worker or test harness that loads
   this file without that one gets this sentence instead of a bare
   "FOOD_ROWS is not defined" (12 Dec: a new sync test stopped there).
   test/food-rows-loaded.test.js holds every loader to the order. */
if(typeof FOOD_ROWS==='undefined')throw new Error('data/foods.js must be loaded before domain/food-base.js');
const FOOD_BASE=FOOD_ROWS.map(function(r){
  const x={cat:r[1],base:r[0],en:r[3],name:r[4],no:r[5],k:r[6],
    per:{kcal:r[7][0],p:r[7][1],c:r[7][2],f:r[7][3]},nut:Object.assign({},r[8]),units:r[9],
    freeSugar:r[10]===1,src:'base'};
  /* Whose row it is: USDA's, which can be asked for the full profile, or Matvaretabellen's, which came with it. */
  if(r[12])x.mvt=r[12];else{x.fdc=r[2];x.q=r[11]}
  return x;
});
const FOOD_BASE_BY={};
FOOD_BASE.forEach(function(x){FOOD_BASE_BY[x.base]=x});
const baseById=id=>FOOD_BASE_BY[id]||null;
/* ---------- the longer list, loaded when Food opens ----------
   data/foods-more.js: dishes, bakery, sweets, drinks and the plain foods past the basics. A row's id begins with its
   table's letter. `fibre`: the table's carbohydrate includes fibre (USDA); the European tables count it without. */
const FOOD_TABLES={n:{k:'mvt',fibre:false},f:{k:'fdc',fibre:true},b:{k:'bls',fibre:false},c:{k:'ciqual',fibre:false},s:{k:'swiss',fibre:false}};
const FOOD_MORE=[];
/* Everything the search reads: the basics, then the longer list once it is here. */
const FOOD_ALL=FOOD_BASE.slice();
/* Called when the file has loaded. Brings the copies kept in recents and favourites up to their rows, as normalizeFood()
   does for the basics when the state arrives. */
function foodMoreReady(){
  if(FOOD_MORE.length||typeof FOOD_MORE_ROWS==='undefined')return;
  FOOD_MORE_ROWS.forEach(function(r){
    const T=FOOD_TABLES[r[0][0]], v=r[6], nut={};
    FOOD_MORE_NUT.forEach(function(k,i){if(v[i+4]!=null)nut[k]=v[i+4]});
    const x={cat:r[1],base:r[0],en:r[2],name:r[3],no:r[4],k:r[5],per:{kcal:v[0],p:v[1],c:v[2],f:v[3]},nut:nut,
      units:r[7].map(function(u){return{n:u[0],g:u[1]}}),freeSugar:r[8]===1,freeGap:r[8]===2,src:'base',more:1};
    if(T.k==='mvt')x.mvt=r[0].slice(1);else if(T.k==='fdc')x.fdc=+r[0].slice(1);else x.tab=T.k;
    FOOD_MORE.push(x);FOOD_ALL.push(x);FOOD_BASE_BY[x.base]=x;
  });
  if(typeof ST!=='undefined'&&ST&&ST.food)baseRefresh(ST.food);
}
/* The word index of the longer list, made `n` foods at a time so no letter typed waits for it. -> how many are left */
let FMWARM=0;
function foodMoreWarm(n){
  for(const to=Math.min(FOOD_ALL.length,FMWARM+n);FMWARM<to;FMWARM++){foodIndex(FOOD_ALL[FMWARM]);foodWords(FOOD_ALL[FMWARM])}
  if(FMWARM===FOOD_ALL.length)foodMatches('aa',FOOD_ALL);   // the list's own index of words, built by its first search
  return FOOD_ALL.length-FMWARM;
}
/* The kinds of one thing: "Pizza with ham" and "Pizza, vegan" are pizza. */
const foodFamily=x=>String(x.en||x.name).toLowerCase().split(/,| with | in | and | \(/)[0];
/* What a query finds here, basics first (foodMatches ranks them so). One word asks for a thing in general: the longer
   list then shows two of each kind before the rest of that kind. More words name the food, and the order stays. */
function baseFind(q){
  /* A shop's name in the query ("tine yoghurt naturell") is left out where the basics alone would leave it out, though
     some food of the longer list holds one of its words. */
  const found=foodLead(q,foodMatches(q,FOOD_ALL));
  if(/\S\s+\S/.test(String(q)))return found.length||!FOOD_MORE.length?found:foodMatches(q,FOOD_BASE);
  const n={}, first=[], rest=[];
  found.forEach(function(x){
    if(!x.more){first.push(x);return}
    const k=foodFamily(x);n[k]=(n[k]||0)+1;(n[k]>2?rest:first).push(x);
  });
  return first.concat(rest);
}
/* The everyday meaning of one word before the foods that only hold it in their name (data/foods.js FOOD_SEARCH.lead). */
function foodLead(q,found){
  const w=foodFold(q); if(w.length<4||w.indexOf(' ')>=0)return found;
  const l=(FOOD_SEARCH.lead||[]).find(function(g){return g[0].split(' ').some(function(s){const f=foodFold(s);return w.indexOf(f)===0&&w.length<=f.length+3})});
  if(!l)return found;
  const first=l[1].split(' ').map(baseById).filter(Boolean);
  return first.concat(found.filter(function(x){return first.indexOf(x)<0}));
}
/* "Buckwheat with milk" where the list has no such dish: the foods it is said to be made of, [{q, l: up to n foods}].
   null when the query is not two foods joined, or one of them is not known. */
function foodApart(q,n){
  const p=String(q||'').split(FOOD_JOIN).map(function(s){return s.trim()}).filter(Boolean);
  if(p.length<2||p.length>4)return null;
  const out=p.map(function(s){return{q:s,l:baseFind(s).slice(0,n||3)}});
  return out.every(function(x){return x.l.length})?out:null;
}
const FOOD_JOIN=/\s+(?:with|and|med|og|із|з|зі|та|і|й|с|и)\s+|\s*[,+]\s*/i;   // cyr-ok the words "with" and "and" in a query, read, never shown
/* What foodMatches() searches for a base food: every name it has. */
const baseHay=x=>[x.name,x.en,x.no,x.k].join(' ');
/* The display name in the reader's language. */
function baseName(x){
  if(!x.base)return x.name;
  return (typeof LANGUAGE==='function'&&LANGUAGE()==='en')?x.en:x.name;
}
/* Salt on an EU label is sodium × 2.5 (Reg. 1169/2011, Annex XIV): g of salt
   from mg of sodium. */
const saltFromSodium=mg=>mg==null||!isFinite(mg)?null:mg*2.5/1000;
/* Whether the food page still has to fetch the full USDA profile (vitamins,
   minerals, amino acids): a food that has only the few nutrients a base row
   carries, and that USDA can be asked about. */
function baseNeedsProfile(f){
  if(!f)return false;
  const ks=Object.keys(f.nut||{});
  if(!ks.length)return true;
  return!!(f.fdc||f.q)&&ks.every(function(k){return BASE_NUT_KEYS.indexOf(k)>=0});
}

/* ---------- the arithmetic ----------
   Both functions take a base food or its id and grams in the state the row
   names (raw rice is raw rice). Every value is per the amount given; a value
   the row does not have is null. A food of the person's own (a scanned packet, a dish) is read the same way. */
function baseAmount(food,g){
  const x=typeof food==='string'?baseById(food):food;
  if(!x||!(+g>=0))return null;
  const k=+g/100, out={g:+g};
  ['kcal','p','c','f'].forEach(function(n){out[n]=x.per[n]==null?null:x.per[n]*k});
  BASE_NUT_KEYS.forEach(function(n){out[n]=x.nut&&x.nut[n]!=null&&!(x.nutGap&&x.nutGap.indexOf(n)>=0)?x.nut[n]*k:null});
  out.salt=saltFromSodium(out.sodium);
  /* Free sugars (WHO 2015): all the sugars of a food that is itself a free
     sugar or made with added sugar, none of any other. For milk chocolate this
     also counts its milk sugar, a few grams in 50: the line errs high, never low. */
  /* Matvaretabellen measures added sugar on its own, so there it is the figure itself. */
  /* A packet does not say which of its sugars are free, so all of them count: high, never low; null when it gives none. */
  /* What the row says of its sugar is read off the row: a copy in recents does not carry it. A base food whose list has
     not loaded, or a dish of a table that does not measure added sugar, is not known (null), never 0. */
  const r=x.src==='base'?FOOD_BASE_BY[x.base]:x;
  out.free=!r||r.freeGap?null:x.src!=='base'||r.freeSugar?out.sugars:x.mvt?out.added:0;
  return out;
}
/* A list of ingredients — [{base:'oats-r', g:40}, …], or {food, g} for one that is no base row — summed, and divided by
   servings when given. `missing` names every base id that is not in the list
   of foods; a total that needed one of them is not given at all (null). */
function baseTotals(items,servings){
  const n=+servings>0?+servings:1, keys=['g','kcal','p','c','f'].concat(BASE_NUT_KEYS,['salt','free']);
  const sum={}, missing=[], unknown={};
  keys.forEach(function(k){sum[k]=0});
  (items||[]).forEach(function(it){
    const a=it&&baseAmount(it.food||it.base,it.g);
    if(!a){missing.push(it&&it.base);return}
    keys.forEach(function(k){if(a[k]==null)unknown[k]=1;else sum[k]+=a[k]});
  });
  keys.forEach(function(k){sum[k]=missing.length||unknown[k]?null:sum[k]/n});
  sum.missing=missing;
  sum.freeSugar=(items||[]).some(function(it){const x=it&&(it.food||baseById(it.base));return!!(x&&x.freeSugar)});
  return sum;
}

/* ---------- foods kept in recents and favourites ----------
   A recent or favourite base food is a copy of the row taken when it was
   logged. When a row is corrected against USDA, the copies are brought up to
   it: the numbers, the nutrients and the source, nothing the person chose
   (amount, unit, the place in the list). Diary entries are left exactly as
   they were logged: they are the record of what was eaten. Called where the
   state arrives (normalizeFood), so every device writes the same thing. */
function baseRefresh(food){
  let changed=0;
  ['recent','fav'].forEach(function(list){
    (Array.isArray(food&&food[list])?food[list]:[]).forEach(function(x){
      const b=x&&x.base&&!x.code?baseById(x.base):null;
      if(!b)return;
      const now={per:b.per,nut:b.nut};
      ['mvt','fdc','q','tab'].forEach(function(k){if(b[k])now[k]=b[k]});
      Object.keys(now).forEach(function(k){
        /* A profile fetched from USDA for the same row is fuller than the
           row's few nutrients: it is kept. */
        if(k==='nut'&&b.q&&!baseNeedsProfile(x)&&x.fdc===b.fdc)return;
        if(JSON.stringify(x[k])!==JSON.stringify(now[k])){x[k]=JSON.parse(JSON.stringify(now[k]));changed++}
      });
    });
  });
  return changed;
}
