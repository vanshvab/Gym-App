/* OVERHUMAN — food log
   Daily totals and the food diary itself.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- food ---------- */
/* The diary by day, put together once between edits (stMemo): Food and Health ask for some hundred days in one draw, and
   each asked walked the whole diary — a year of it is 2000 entries (speed check, 24 Dec). An entry added or a list put in
   place of the old one is seen without a save too. */
function foodByDay(){
  const L=ST.food.log, make=()=>{const m=new Map();L.forEach(f=>{const l=m.get(f.date);if(l)l.push(f);else m.set(f.date,[f])});return{L,m}};
  if(typeof stMemo!=='function')return make().m;
  const v=stMemo('foodByDay',[L.length],make);
  return(v.L===L?v:make()).m;
}
const dayFood=d=>(foodByDay().get(d)||[]).slice();
/* The day's food, and what supplements of one's own add to it (suppIntakeDay,
   domain/nutrients.js: only on a day with food logged, never twice). */
const dayTotals=d=>{const t=sumFood(dayFood(d));
  const s=typeof suppIntakeDay==='function'?suppIntakeDay(d):null;
  if(s&&s.items.length){t.kcal+=s.kcal;t.p+=s.p;t.c+=s.c;t.f+=s.f}
  return t};
/* Food put down for later is a plan, not yet eaten (Ivan, 31 Dec 2026, of a dinner written at 13:20 for 20:00 that was
   counted as eaten at once): the entries of a day still to come, and today's more than FOOD_AHEAD minutes from now. A
   dinner written down a little before its usual hour has been eaten. dayTotals holds both: what is left is left after the
   plan too. */
const FOOD_AHEAD=60;                           // @source S1186
const foodIsAhead=e=>!!e&&(e.date>today()||e.date===today()&&typeof e.t==='number'&&e.t>minsNow()+FOOD_AHEAD);
/* {n, kcal, p, c, f} of the day's plan; dayEaten is the day without it. */
function dayAhead(d){const l=d<today()?[]:dayFood(d).filter(foodIsAhead);return Object.assign({n:l.length},sumFood(l))}
function dayEaten(d){const t=dayTotals(d), a=dayAhead(d);if(a.n)['kcal','p','c','f'].forEach(function(k){t[k]=Math.max(0,t[k]-a[k])});return t}
/* Eaten already: the entries take the present time and stay in their meal. -> what was, for restoreMoved. */
function foodAteNow(ids){
  const es=ids.map(foodEntry).filter(foodIsAhead).filter(function(e){return e.date===today()}); if(!es.length)return null;
  const ms=foodMeals(today()), at=stampAt(), was=es.map(function(e){return{id:e.id,t:e.t,mid:e.mid==null?null:e.mid,o:e.o==null?null:e.o}});
  es.forEach(function(e){const m=mealOfEntry(e,ms);e.t=minsNow();e.mid=m;e.at=at});
  save();
  return was;
}
/* ---------- the same as last time ----------
   An empty meal and what was in it the last time, yesterday first, a week back at most: {date, items, tot} or null. Rows
   of an import that name no food are not repeated. */
const REPEAT_BACK=7;                           // @source S1188
function mealLast(d,mid){
  for(let i=1;i<=REPEAT_BACK;i++){
    const day=addDays(d,-i), g=dayMeals(day).find(function(x){return x.id===mid}), l=g?g.items.filter(function(e){return!foodNameless(e)&&foodAmountOk(e.g)}):[];
    if(l.length)return{date:day,items:l,tot:sumFood(l)};
  }
  return null;
}
/* The empty meals of a day that can be filled so. Today only those whose time has come (FOOD_AHEAD before it); an older
   day than yesterday is left alone. */
function mealsToRepeat(d){
  if(d<addDays(today(),-1))return[];
  const now=minsNow();
  return dayMeals(d).filter(function(g){return!g.none&&!g.items.length&&!(d===today()&&g.t>now+FOOD_AHEAD)}).map(function(g){
    const l=mealLast(d,g.id);return l?{meal:g,last:l}:null}).filter(Boolean);
}
/* The meal again: new entries, each at its own time of that day, or now when that is still to come today. */
function mealRepeat(d,mid){
  const l=mealLast(d,mid); if(!l)return[];
  return l.items.map(function(e){
    const t=typeof e.t==='number'?e.t:null, g=dayMeals(d).find(function(x){return x.id===mid});
    const at=t!=null?t:g.t;
    return copyFood(e.id,{g:e.g,qty:e.qty,unit:e.unit,date:d,t:d===today()?Math.min(at,minsNow()):at,mid:mid})}).filter(Boolean);
}
/* ---------- a meal nobody wrote down ----------
   The main meals of a day (breakfast, lunch, dinner) with nothing in them: ['b','l','d']. None once the day holds most of
   its calories, or food with no hour: then nothing says a meal is missing. */
function mealsUnlogged(d){
  const g=dayMeals(d), goal=+dayTargets(d).kcal||0;
  if(g.some(function(m){return m.none})||goal>0&&dayTotals(d).kcal>=DAY_ONE*goal)return[];
  return g.filter(function(m){return/^[bld]$/.test(m.id)&&!m.items.length}).map(function(m){return m.id});
}
/* The person keeps the diary: food on this many of the 7 days before today. Nobody else is reminded of it. */
const GAP_DAYS=3, GAP_AFTER=60, GAP_FROM=19*60, GAP_TO=21*60+30;  // @source S1187
const diaryKept=()=>{let n=0;for(let i=1;i<=7;i++)if(dayFood(addDays(today(),-i)).length)n++;return n>=GAP_DAYS};
/* When the evening's reminder comes: an hour after the day's last meal, between 19:00 and 21:30. */
function gapTime(d){const m=foodMeals(d);return clamp((m.length?m[m.length-1].t:GAP_FROM)+GAP_AFTER,GAP_FROM,GAP_TO)}
/* ---------- a barcode, looked up at home first ----------
   A code is compared by its digits with leading zeros dropped: a scanner may
   read a 13-digit EAN as the 12-digit UPC-A it extends ("0" in front), and
   the same tin must not be "not found" because of it. */
const codeKey=c=>String(c==null?'':c).replace(/\D/g,'').replace(/^0+/,'');
/* ---------- what a code on a packet holds ----------
   A retail barcode (EAN-13/8, UPC) holds the product number, the GTIN, and
   nothing else. Fresh meat, fish and ready meals increasingly carry a GS1
   DataMatrix or a QR code instead or as well: the GTIN plus the batch, the
   use-by date, the weight. Norfersk Karbonadedeig (Ivan, 7 Dec) has only a
   DataMatrix. gtinFrom() takes what any of them read as and returns the
   product number to look up, or null when the code holds none (a QR with a
   recipe link):
     "7020097009833"                                  plain digits, as read
     "(01)07020097009833(17)261215(10)L4521"          GS1 DataMatrix / QR, HRI text
     "\u001d0107020097009833172612151…"               the same, raw, FNC1 as GS
     "]d2010702009700983317…"                          raw with the symbology id
     "https://id.gs1.org/01/07020097009833/10/L4521"  GS1 Digital Link (any domain;
                                                      "gtin" is the long name of 01)
   A GTIN-14 that starts with 0 is the GTIN-13 on the shelf (the leading 0
   only pads it): 07020097009833 → 7020097009833. Inside GS1 data the check
   digit must hold — a misread digit is no product, not a wrong one. */
function gtinCheckOk(d){
  if(!/^\d{8}$|^\d{12,14}$/.test(d))return false;
  let sum=0;
  for(let i=d.length-2,w=3;i>=0;i--,w=4-w)sum+=(+d[i])*w;
  return (10-sum%10)%10===+d[d.length-1];
}
function gtinShelf(d){return d.length===14&&d[0]==='0'?d.slice(1):d}
function gtinFrom(text){
  let s=String(text==null?'':text).trim().replace(/^\][A-Za-z]\d/,'');
  if(/^\d{6,14}$/.test(s))return gtinShelf(s);
  let m=/\(01\)\s*(\d{14})/.exec(s);
  if(!m)m=/^[\u001d]?01(\d{14})/.exec(s);
  if(!m&&/^https?:\/\//i.test(s)){
    const path=s.replace(/^https?:\/\/[^/]+/i,'').split(/[?#]/)[0].split('/').filter(Boolean);
    for(let i=0;i<path.length-1;i++){
      if((path[i]==='01'||path[i].toLowerCase()==='gtin')&&/^\d{8,14}$/.test(path[i+1])){m=[0,('00000000000000'+path[i+1]).slice(-14)];break}
    }
  }
  if(!m||!gtinCheckOk(m[1]))return null;
  return gtinShelf(m[1]);
}
/* The person's own copy of a product wins over everything: a food they made
   or corrected, then a favourite, then a recent one, then the newest logged
   entry with that code. Only when none has it does the search go out to
   Open Food Facts — and the tin Ivan had in Recent was "not found". */
function foodByCode(code){
  const k=codeKey(code); if(k.length<6)return null;
  const f=ST.food||{}, hit=x=>x&&x.code&&codeKey(x.code)===k&&x.per&&+x.per.kcal>0;
  const lists=[f.custom,f.fav,f.recent];
  for(const l of lists){const x=(l||[]).find(hit);if(x)return foodCore(x)}
  const logged=(f.log||[]).filter(hit).sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
  return logged?foodCore(logged):null;
}

/* A macro is unknown when the source did not give it (null, see
   domain/food-sources.js). Sums add what is known; foodGaps() says how many
   entries are missing each one, so a screen can say the total is short. */
const macroKnown=v=>v!=null&&v!==''&&isFinite(+v);
const macroOr0=v=>macroKnown(v)?+v:0;
function foodGaps(list){
  const g={p:0,c:0,f:0,n:0};
  (list||[]).forEach(function(x){
    let any=false;
    ['p','c','f'].forEach(function(k){if(!macroKnown(x.per&&x.per[k])){g[k]++;any=true}});
    if(any)g.n++;
  });
  return g;
}
/* Minutes since midnight, which is how an entry carries its clock: one small
   number, no time zone and no parsing, and it sorts. */
const minsNow=()=>{const n=new Date();return n.getHours()*60+n.getMinutes()};
/* The most one entry can hold: 5 kg of a food, or 5 l of a drink. That is
   past anything eaten at one sitting (a whole big watermelon is about that),
   so more is a typing slip, not a meal — "100" left in the box with "250"
   typed after it made 100 250 g. Refused and said, never trimmed to fit. */
const FOOD_MAX_G=5000;
const foodAmountOk=g=>isFinite(g)&&+g>0&&+g<=FOOD_MAX_G;
function addFood(o){
  if(!foodAmountOk(o.g))return false;
  const t=(o.t==null||!isFinite(o.t))?minsNow():clamp(Math.round(o.t),0,1439);
  const e={id:uid(),date:o.date||today(),t:t,name:o.name,g:o.g,per:o.per,meal:o.meal||'Прийом',code:o.code||null};
  /* The amount as the person entered it — "2 шт", "1 порція" — next to the
     grams everything is computed from. Grams stay the truth. */
  if(o.unit&&o.unit!=='г'&&+o.qty>0){e.qty=+o.qty;e.unit=String(o.unit).slice(0,30)}
  if(o.nut&&Object.keys(o.nut).length)e.nut=o.nut;
  /* From a dish or a drink of one's own: which nutrients some part gave no figure for (partsNut, domain/nutrients.js). */
  if(Array.isArray(o.nutGap))e.nutGap=o.nutGap;
  if(o.drink)e.drink=1;
  if(o.dk)e.dk=o.dk;   // the kind of drink its packet's categories say (drinkOfTags, domain/food-kind.js)
  if(o.rcp)e.rcp=o.rcp;   // the catalogue's recipe it came from (rcpDish, ui/screen-recipes.js)
  if(o.mid)e.mid=String(o.mid).slice(0,40);
  if(o.ai&&Array.isArray(o.parts)&&o.parts.length>1)e.parts=o.parts;   // a dish AI took apart: what is in it can be put right later
  ST.food.log.push(e);
  /* The portion goes with it, so the + beside a recent food logs what was
     eaten last time rather than an abstract 100 g. */
  const key=foodKey(o);
  if(!foodNameless(o))ST.food.recent=recentKeep([Object.assign(foodCore(o),{g:o.g,qty:e.qty||null,unit:e.unit||null})]
    .concat(ST.food.recent.filter(x=>foodKey(x)!==key)));
  if(ST.food.fav)ST.food.fav.forEach(function(x){if(foodKey(x)===key){x.g=o.g;x.qty=e.qty||null;x.unit=e.unit||null}});
  save();
  return e;
}

/* ---------- changing a diary entry ----------
   A person edits an entry's amount, unit, day or time, or copies it to
   another day; both are DECISIONS, so the entry carries `at` and the merge
   (data/sync.js) takes the newer one whole. Grams stay the truth: unit and
   qty are only how the amount was said, and a plain-grams entry writes them
   as null (a field cannot be deleted across devices). */
const foodEntry=id=>(ST.food.log||[]).find(function(f){return f.id===id})||null;
/* What the form said, checked: null when it cannot be an entry. */
function foodPatch(o){
  if(!o||!foodAmountOk(o.g))return null;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(o.date||'')))return null;
  const p={g:Math.round(o.g*10)/10,date:o.date,qty:null,unit:null};
  if(o.unit&&o.unit!=='г'&&+o.qty>0){p.qty=+o.qty;p.unit=String(o.unit).slice(0,30)}
  if(o.t!=null&&isFinite(o.t))p.t=clamp(Math.round(o.t),0,1439);
  /* A meal given as null is a value too: the entry follows its time again. */
  if(o.mid!==undefined)p.mid=o.mid?String(o.mid).slice(0,40):null;
  return p;
}
/* What a dish AI took apart is made of, at the entry's weight; an entry from before it kept its parts finds them on the
   food in the recents. null: nothing to take apart. */
function entryParts(e){
  if(!e)return null;
  const l=e.parts||((ST.food.recent||[]).find(function(x){return x.ai&&Array.isArray(x.parts)&&foodKey(x)===foodKey(e)})||{}).parts;
  return Array.isArray(l)&&l.length>1?partsAt(l,e.g):null;
}
/* The parts brought to a total of g grams, in the same proportion. */
function partsAt(l,g){
  const w=l.reduce(function(a,p){return a+ +p.g},0), k=w>0&&g>0?g/w:1;
  return l.map(function(p){return Object.assign({},p,{g:Math.round(p.g*k*10)/10})});
}
/* The entry's figures counted again from its parts; the food in the recents follows, so the next time it is right. */
function entryRecount(e,parts){
  const f=recipeFood({name:e.name,items:partsAt(parts,e.g)}); if(!f)return;
  ['per','nut','nutGap','parts'].forEach(function(k){e[k]=f[k]});
  (ST.food.recent||[]).forEach(function(x){if(x.ai&&foodKey(x)===foodKey(e))['per','nut','nutGap','parts','units'].forEach(function(k){x[k]=f[k]})});
}
function editFood(id,o){
  const e=foodEntry(id), p=foodPatch(o);
  if(!e||!p)return null;
  Object.assign(e,p,{at:stampAt()});
  if(o.parts)entryRecount(e,o.parts);
  save();
  return e;
}
/* The same food again, as a new entry (its own id), on the day and at the
   time the form says. */
function copyFood(id,o){
  const e=foodEntry(id), p=foodPatch(o);
  if(!e||!p)return null;
  const c=Object.assign({},e,p,{id:uid(),at:stampAt()});
  if(o.parts)entryRecount(c,o.parts);
  ST.food.log.push(c);
  save();
  return c;
}
/* Undo of a delete: the entry comes back under a NEW id, because the old one
   is already in the tombstones (and may be on the other device by now). */
function restoreFood(e){
  if(!e||!foodAmountOk(e.g))return null;
  const c=Object.assign({},e,{id:uid(),at:stampAt()});
  ST.food.log.push(c);
  save();
  return c;
}

/* Undo of an Add: the entry goes, its id into the tombstones like any other
   removal. The recents keep the food — it was still looked at and chosen. */
function undoAddFood(e){
  if(!e)return;
  dropRec('food',e.id);
  ST.food.log=ST.food.log.filter(function(f){return f.id!==e.id});
  save();
}

/* ---------- my dishes ----------
   A dish is an own food (ST.food.custom, src 'recipe') that keeps its parts.
   It has an id, so renaming it changes the one dish rather than leaving a
   second one under the old name on the other device, and it carries `at`
   (a person's decision), so the merge takes the newer version whole.
   Deleting it leaves a tombstone, like any synced record. */
const isDish=x=>!!(x&&x.src==='recipe'&&Array.isArray(x.parts));
function dishList(){return(ST.food.custom||[]).filter(isDish)}
function dishById(id){return id?(ST.food.custom||[]).find(function(x){return x.id===id})||null:null}
/* f: what recipeFood made; id: the dish being changed, or null for a new one.
   extra: {id} an id chosen beforehand (the photo is stored under it before the
   dish is), {ph} 1 / 0 whether a photo of the dish is on this device — a value,
   never a missing field, so a removal can travel. */
function saveDish(f,id,extra){
  if(!f)return null;
  const own=ST.food.custom||[], old=dishById(id), ex=extra||{};
  const d=Object.assign({},f,{id:old?old.id:(ex.id||uid()),at:stampAt()});
  if(ex.ph!=null)d.ph=ex.ph?1:0; else if(old&&old.ph!=null)d.ph=old.ph;
  ST.food.custom=[d].concat(own.filter(function(x){return x!==old&&!(x.id==null&&foodKey(x)===foodKey(d))})).slice(0,200);
  save();
  return d;
}
function dupDish(id,name){
  const o=dishById(id); if(!o)return null;
  const d=Object.assign(JSON.parse(JSON.stringify(o)),{id:uid(),at:stampAt(),name:String(name||o.name).slice(0,80)});
  if(d.ph!=null)d.ph=0;                       // the picture stays on the dish it was taken for
  ST.food.custom=[d].concat(ST.food.custom||[]).slice(0,200);
  save();
  return d;
}
function delDish(id){
  const o=dishById(id); if(!o)return false;
  dropRec('foodCustom',o.id);
  ST.food.custom=(ST.food.custom||[]).filter(function(x){return x!==o});
  const k=foodKey(o);
  if(Array.isArray(ST.food.fav))ST.food.fav=ST.food.fav.filter(function(x){return foodKey(x)!==k});
  save();
  return true;
}

/* ---------- a recipe: one food made of several ----------
   Ingredients with their weights, the weight after cooking (water leaves, so
   100 g of the finished dish is not 100 g of what went in) and how many
   servings it makes. The result is an ordinary own food with its energy and
   macros PER 100 g OF THE FINISHED DISH, so logging 250 g of it is the same as
   logging any other food. A macro that one ingredient does not give stays
   unknown for the whole dish (null, shown as a dash), never counted as 0.
   `parts` keeps what went in, so the recipe can be opened and changed.
   Everything beyond the four (caffeine, fibre, vitamins) comes from the parts
   by one rule, partsNut (domain/nutrients.js), per 100 g of the finished dish.
   A drink of one's own (Ivan, 22 Dec: «еспресо з 200 грам апельсинового соку…
   Bumblebee») is a dish with `drink`: nothing cooks away, it is measured in
   millilitres and drunk by the glass. A part that is a liquid says what a
   millilitre of it weighs (`ml`). */
const RECIPE_MAX_G=20000;
const DRINK_GLASS='склянка';   // cyr-ok the stored name of a glass, as the base list has it (data, shown through tr)
function recipeFood(o){
  o=o||{};
  const name=String(o.name||'').trim().slice(0,80);
  const items=(o.items||[]).filter(function(i){return i&&i.per&&foodAmountOk(i.g)});
  if(!name||!items.length)return null;
  const raw=items.reduce(function(a,i){return a+ +i.g},0);
  const cooked=+o.cookedG>0?+o.cookedG:0;
  const w=cooked||raw;
  if(!(w>0)||w>RECIPE_MAX_G||raw>RECIPE_MAX_G)return null;
  const per={};
  ['kcal','p','c','f'].forEach(function(k){
    per[k]=items.some(function(i){return !macroKnown(i.per[k])})?null
      :Math.round(items.reduce(function(a,i){return a+ +i.per[k]*i.g/100},0)/w*1000)/10;
  });
  /* a drink can be energy-free: a cola zero over ice */
  if(!(per.kcal>0)&&!(o.drink&&per.kcal===0))return null;
  const servings=clamp(Math.round(+o.servings)||1,1,50);
  const parts=items.map(function(i){
    const x={name:String(i.name||'').slice(0,80),g:Math.round(+i.g*10)/10,per:{kcal:i.per.kcal,p:i.per.p,c:i.per.c,f:i.per.f}};
    if(i.nut&&Object.keys(i.nut).length)x.nut=Object.assign({},i.nut);
    if(Array.isArray(i.nutGap)&&i.nutGap.length)x.nutGap=i.nutGap.slice();
    if(+i.ml>0)x.ml=+i.ml;
    if(i.base)x.base=i.base;
    if(i.of)x.of=i.of;   // the ingredient of our recipe it stands for (domain/recipe-rules.js)
    return x});
  const n=typeof partsNut==='function'?partsNut(items,w):{nut:{},gap:[]};
  if(o.drink){
    const vol=parts.reduce(function(a,x){return a+x.g/(x.ml||1)},0);
    return{name:name,src:'recipe',drink:1,liquid:true,code:null,per:per,nut:n.nut,nutGap:n.gap,
      units:[{n:DRINK_GLASS,g:Math.round(w/servings*10)/10},{n:'мл',g:Math.round(w/vol*1000)/1000}],   // cyr-ok the stored name of the millilitre unit (data)
      parts:parts,cook:{w:null,s:servings}};
  }
  return{name:name,src:'recipe',code:null,per:per,nut:n.nut,nutGap:n.gap,
    /* The whole dish is a unit of its own (eat it all, or a part in grams);
       a dish of several servings also has "порція". */
    units:[{n:'уся страва',g:Math.round(w*10)/10}].concat(servings>1?[{n:'порція',g:Math.round(w/servings*10)/10}]:[]),
    parts:parts,
    cook:{w:cooked||null,s:servings}};
}

/* ---------- favourites ----------
   A food is the same food when it has the same barcode, or — with no barcode
   — the same name. That is the key recents already de-duplicate on. */
/* What is kept of a food wherever it is remembered — recents, favourites,
   own foods: what it is and where it came from, never the log entry's date. */
function foodCore(o){
  const c={name:o.name,per:o.per,code:o.code||null};
  ['units','nut','src','q','base','en','fdc','mvt','tab','brand','pack','liquid','parts','cook','chk','img','nutGap','drink','dk','rcp','ai'].forEach(function(k){if(o[k]!=null)c[k]=o[k]});
  return typeof dishNutOf==='function'?dishNutOf(c):c;
}
/* The units a food can be weighed in. Grams always; then whatever the food
   brings — an egg, a portion, a packet, a ml — each with its weight. */
/* A drink is measured in millilitres, the way the carton says it: milk,
   kefir, juice, a shake, coffee. What the food's own data says decides, in
   this order: its category (`liquid`, set from Open Food Facts), a millilitre
   unit it carries, the size its packet is sold in ("1 l" is a drink, "200 g"
   is not). Only a food that says none of this — the base list, an own food —
   is judged by its name.

   The name alone was wrong on real packets: "Freia Melkesjokolade",
   "Kakaopulver", "Melkepulver", "Сухе \\u043c\\u043e\\u043b\\u043e\\u043aо" and "Smoothie bowl" opened in
   millilitres because they contain a drink's word. So a name is a drink only
   when its LAST drink word comes after its last solid word — "Sjokolademelk"
   and "Шоколадне молоко" are milk, "Melkesjokolade" and "Milk chocolate" are
   chocolate — and never when it says the thing is dried or a powder. */
/* First group: inside a word — Norwegian and Ukrainian build drinks into
   compounds ("lettmelk", "appelsinjuice", "молоко"). Second: whole words only,
   short ones that hide inside food names (tea in steak, water in watermelon). */
const FOOD_LIQUID_RE=/(melk|mjølk|juice|drikk|saft|smoothie|kefir|kakao|lemonade|молок|кефір|ряжанк|айран|смузі|напій|напої|какао|лимонад|капучино|cappuccino)|(?<!\p{L})(milk|drink|cola|soda|water|coffee|kaffe|tea|te|beer|øl|wine|vin|latte|shake|сік|кава|чай|вода|пиво|\\u0432\\u0438\\u043d\\u043e|лате|шейк|кола)(?!\p{L})/giu;
/* What a drink's word can be the first half of: chocolate, a powder, a bowl,
   a bar, ice cream, a pudding. Inside a word, so compounds count. */
const FOOD_SOLID_RE=/(sjokolade|chocolate|шоколад|pulver|powder|порошок|bowl|боул|батончик|pudding|пудинг|морозиво|iskrem)|(?<!\p{L})(bar|is|ice\s+cream)(?!\p{L})/giu;
/* Says the thing is dried, wherever it stands: "Сухе молоко", "tørrmelk",
   "dried milk", "milk powder" (the powder is caught above). */
const FOOD_DRY_RE=/tørr|(?<!\p{L})(сух\p{L}*|dried|dry|dehydrated)(?!\p{L})/iu;
function lastMatchEnd(re,s){
  let end=-1; re.lastIndex=0;
  for(const m of s.matchAll(re))end=m.index+m[0].length;
  return end;
}
/* Only the head of a name says what the thing is. After the first comma comes
   how it is made ("Tuna, canned in water", "Greek yogurt, whole milk"), and
   after a preposition what it is made with ("Grøt med melk", "Oats with
   water", "Кава з молоком" — still coffee). */
const FOOD_WITH_RE=/(?<!\p{L})(with|in|med|i|på|на|у|в|з|із|зі)(?!\p{L})[\s\S]*$/iu;
function nameHead(s){return String(s||'').split(/,\s*(?=\p{L})/u)[0].replace(FOOD_WITH_RE,'')}
function liquidByName(s){
  if(FOOD_DRY_RE.test(s))return false;
  s=nameHead(s);
  const wet=lastMatchEnd(FOOD_LIQUID_RE,s);
  return wet>=0&&wet>lastMatchEnd(FOOD_SOLID_RE,s);
}
/* Open Food Facts' categories → true (a drink), false (sold dry or solid)
   or null (they do not say). A dried milk is filed under milks and a cocoa
   powder under beverages, so the dry tags are read first. */
function liquidFromCategories(tags){
  const t=(Array.isArray(tags)?tags:[]).map(function(x){return String(x).toLowerCase()});
  if(!t.length)return null;
  /* Whole tags only: Open Food Facts files plain milk under
     "en:milks-liquid-and-powder", which is not a powder. */
  if(t.some(function(x){return /^en:(dried-[\w-]+|dehydrated-[\w-]+|[\w-]*powders?|instant-beverages|beverage-preparations|[\w-]*chocolates|chocolate-bars|[\w-]*bars|ice-creams[\w-]*|desserts)$/.test(x)&&x!=='en:milks-liquid-and-powder'}))return false;
  if(t.some(function(x){return /^en:(beverages|milks|dairy-drinks|plant-based-milks|waters|juices|fruit-juices|sodas|coffees|teas|alcoholic-beverages|kefirs|drinkable-yogurts|fermented-milk-drinks)$/.test(x)}))return true;
  return null;
}
/* "1 l", "33 cl", "12 fl oz" → true; "200 g", "1 kg", "5.8 oz" → false;
   anything else ("ml" with no number, as real Tine packets carry) → null. */
function liquidFromPack(s){
  s=String(s==null?'':s);
  if(/\d\s*(ml|cl|dl|l|liter|litre|fl\.?\s*oz)(?!\p{L})/iu.test(s))return true;
  if(/\d\s*(g|kg|gr|gram|oz|lb)(?!\p{L})/iu.test(s))return false;
  return null;
}
function isLiquidFood(x){
  if(!x)return false;
  if(typeof x.liquid==='boolean')return x.liquid;
  if(((x.units)||[]).some(function(u){return u&&u.n==='мл'}))return true;
  const pack=liquidFromPack(x.pack);
  if(pack!==null)return pack;
  return liquidByName(x.name)||liquidByName(x.en);
}
/* How much a millilitre weighs, from the measures USDA publishes: a cup is
   236.588 ml, a fl oz 29.5735, a tablespoon 14.7868, a teaspoon 4.92892.
   Grams of the measure over its millilitres, to three places, or null — a
   measure with no volume ("slice"), or one that works out outside what a
   liquid can weigh (0.5 to 1.8 g/ml), is some other food's measure. */
const ML_OF={cup:236.588,'fl oz':29.5735,tbsp:14.7868,tablespoon:14.7868,tsp:4.92892,teaspoon:4.92892};
function densityFromPortions(units){
  const list=Array.isArray(units)?units:[];
  for(let i=0;i<list.length;i++){
    const u=list[i]||{}, w=String(u.n||'').toLowerCase().replace(/^[\d.,/\s]+/,'').replace(/\..*$/,'').replace(/s$/,'').trim();
    const ml=ML_OF[w], g=+u.g;
    if(!ml||!(g>0))continue;
    const d=Math.round(g/ml*1000)/1000;
    if(d>=0.5&&d<=1.8)return d;
  }
  return null;
}
/* What a millilitre of a drink weighs where the food's figures are per 100 g
   (USDA, the base list): its own measures, else the water-like drinks'
   published densities by what it is — milk 1.03 (244 g a cup), juice and soft
   drinks 1.04, cream 1.01, wine 0.99; beer, tea, coffee, broth, water 1. A
   packet from Open Food Facts or a label is per 100 ml already: 1. */
function liquidDensity(x){
  if(!x||!(x.fdc||x.base||x.src==='usda'))return 1;
  const own=densityFromPortions(x.units);
  if(own)return own;
  const n=String((x.en||x.name)||'').toLowerCase().split(',')[0];
  /* The Ukrainian stems (milk, juice, cream, wine) are \\u escapes: this file
     keeps no Cyrillic outside its printed phrases (test/i18n-coverage.test.js). */
  const w=function(re){return new RegExp('(?<!\\p{L})(?:'+re+')','iu').test(n)};
  if(w('milk|melk|\\u043c\\u043e\\u043b\\u043e\\u043a'))return 1.03;
  if(w('juice|nectar|soda|cola|lemonade|\\u0441\\u0456\\u043a|\\u043d\\u0435\\u043a\\u0442\\u0430\\u0440|\\u043b\\u0438\\u043c\\u043e\\u043d\\u0430\\u0434'))return 1.04;
  if(w('cream|fl\u00f8te|\\u0432\\u0435\\u0440\\u0448\\u043a'))return 1.01;
  if(w('wine|vin\\b|\\u0432\\u0438\\u043d\\u043e'))return 0.99;
  return 1;
}
function foodUnits(x){
  /* A drink starts in millilitres (its own density when it brings one,
     what it is otherwise); grams stay one tap away. */
  const ml=isLiquidFood(x)?(((x.units||[]).find(function(u){return u&&u.n==='мл'&&+u.g>0}))||{n:'мл',g:liquidDensity(x)}):null;
  const out=ml?[{n:'мл',g:+ml.g},{n:'г',g:1}]:[{n:'г',g:1}], seen=ml?{'мл':1,'г':1}:{'г':1};
  ((x&&x.units)||[]).forEach(function(u){
    if(!u||!u.n||!(+u.g>0)||seen[u.n])return;
    seen[u.n]=1;out.push({n:String(u.n).slice(0,30),g:+u.g});
  });
  return out;
}
function foodKey(x){return x&&x.code?'c:'+x.code:x&&x.base?'b:'+x.base:'n:'+String(x&&x.name||'').trim().toLowerCase()}
/* ---------- foods from an imported diary ----------
   A row of an imported file that names no food — a day's total, a meal's sum —
   is stored under this name, so its calories count for the day. It is not a
   food: nobody eats 100 g of a day. Told apart by the name alone, so entries
   imported before this rule are known too. */
const foodNoName=app=>'Запис із '+app;   // cyr-ok the stored name of a nameless imported row, matched, never a new text
const foodNameless=x=>!!x&&!x.code&&!x.base&&String(x.name||'').indexOf(foodNoName(''))===0;
/* The recents hold the last 40 foods logged here, then the foods of the
   imported diaries (`imp`), which are never the ones pushed out by a new one. */
function recentKeep(list){return list.filter(x=>!x.imp).slice(0,40).concat(list.filter(x=>x.imp).slice(0,200))}
/* The foods of the imported diaries, in the recents as the person's own: the
   search and the list read them there. The ones eaten on the most days first,
   each with its last amount; a food logged here is not repeated. Built from
   the diary where state arrives (normalizeFood), after an import and after its
   undo, never on a read — the same answer on every device. Returns whether
   the list changed. */
function recentImported(f){
  if(!f||!Array.isArray(f.recent)||!Array.isArray(f.log))return false;
  const own=f.recent.filter(x=>x&&!x.imp&&!foodNameless(x)), have={}, by={};
  own.forEach(x=>{have[foodKey(x)]=1});
  f.log.forEach(e=>{
    if(!e||!e.per||!macroKnown(e.per.kcal)||!foodAmountOk(e.g)||!String(e.name||'').trim()||foodNameless(e))return;
    const k=foodKey(e); if(have[k])return;
    const o=by[k]||(by[k]={days:{},last:null,imp:false});
    if(e.imp)o.imp=true;
    o.days[e.date]=1;
    if(!o.last||e.date>o.last.date||(e.date===o.last.date&&(e.t||0)>=(o.last.t||0)))o.last=e;
  });
  const add=Object.keys(by).filter(k=>by[k].imp).map(k=>({k,n:Object.keys(by[k].days).length,e:by[k].last}))
    .sort((a,b)=>b.n-a.n||(a.e.date<b.e.date?1:a.e.date>b.e.date?-1:0)||(a.k<b.k?-1:1))
    .map(x=>{const c={name:x.e.name,per:Object.assign({},x.e.per),code:x.e.code||null};if(x.e.nut)c.nut=Object.assign({},x.e.nut);
      return Object.assign(c,{g:x.e.g,qty:x.e.qty||null,unit:x.e.unit||null,imp:true})});
  const next=recentKeep(own.concat(add));
  if(JSON.stringify(next)===JSON.stringify(f.recent))return false;
  f.recent=next; return true;
}
function favList(){if(!Array.isArray(ST.food.fav))ST.food.fav=[];return ST.food.fav}
function isFav(x){const k=foodKey(x);return favList().some(function(f){return foodKey(f)===k})}
/* Returns whether the food is a favourite after the toggle. */
function toggleFav(x){
  const k=foodKey(x), l=favList(), was=l.some(function(f){return foodKey(f)===k});
  ST.food.fav=was?l.filter(function(f){return foodKey(f)!==k})
    :[Object.assign(foodCore(x),{g:x.g||null,qty:x.qty||null,unit:x.unit||null})].concat(l).slice(0,60);
  save();
  return !was;
}
/* The portion a one-tap add uses: the last one logged, else 100 g. */
/* A dish never eaten before: one serving, or the whole dish when it makes one. */
function lastPortion(x){
  if(x&&+x.g>0)return +x.g;
  if(isDish(x)){const u=(x.units||[]).find(function(v){return v.n==='порція'})||(x.units||[])[0];if(u&&+u.g>0)return +u.g}
  return 100;
}

/* ---------- searching what is already on the phone ----------
   Brand and product name are one string here ("Fjordland · Proteinbowl"),
   so a query matches when every word of it is somewhere in that string, in
   any order: "proteinbowl fjordland", "fjord bowl" and "kylling fjordland"
   all find it. Diacritics are folded so "kjottdeig" finds "kjøttdeig". */
function foldText(s){
  return String(s==null?'':s).toLowerCase()
    .replace(/ø/g,'o').replace(/æ/g,'ae').replace(/å/g,'a')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
/* The search vocabulary (data/foods.js FOOD_SEARCH) with its words folded
   the way a query is, built once. foods.js loads after this file, so it is
   read when the first search runs, never at load. */
let FSV=null;
function foodVocab(){
  if(FSV)return FSV;
  /* Before foods.js has loaded there is nothing to keep: plain folding only. */
  if(typeof FOOD_SEARCH==='undefined')return{fold:{},vowels:'aeiouy',translit:[],back:[],syn:[],apart:[]};
  const V=FOOD_SEARCH;
  FSV={fold:V.fold,vowels:V.vowels,translit:V.translit,back:V.back,syn:[],apart:[]};
  const groups=function(l){return(l||[]).map(function(g){return g.split(' ').map(foodFold).filter(Boolean)})};
  FSV.syn=groups(V.syn);FSV.apart=groups(V.apart);FSV.own=(V.own||[]).map(foodFold);
  return FSV;
}
/* The spelling two words are compared in: foldText, apostrophes gone ("кешʼю"
   is one word), and the letters Ukrainian and Russian spell one word with
   collapsed ("сыр" and "сир", "мёд" and "мед"). For comparing only. */
function foodFold(s){
  const f=foldText(String(s==null?'':s).replace(/['\u2019\u02bc`]/g,''));
  const m=foodVocab().fold;
  return f.replace(/[^\x00-\x7f]/g,function(ch){return Object.prototype.hasOwnProperty.call(m,ch)?m[ch]:ch});
}
/* Latin letters read as Ukrainian or Russian ("grechka" is "гречка"), and
   Cyrillic read as English ("чікен" is "chiken"). '' when there is nothing to turn. */
function foodTranslit(w,pairs){
  let s=String(w||'');
  (pairs||[]).forEach(function(p){s=s.split(p[0]).join(p[1])});
  return s===w?'':s;
}
/* The other forms of one query word: the word without its ending (Ukrainian
   cases, English and Norwegian plurals), the Cyrillic it spells when it was
   typed in Latin, and every word its synonym group gives. Each carries how
   much it is worth: the word as typed 1, its own stem .9, anything else .8.
   `plain`: the word as it is spelt only, never read in the other alphabet. */
function wordForms(w,plain){
  const V=foodVocab(), out=[], has={};
  const add=function(v,wt){if(v&&!(v in has)){has[v]=1;out.push({v:v,wt:wt})}};
  const stems=function(x,wt){
    const n=x.length;
    if(/^[a-z]+$/.test(x)){
      if(n>=5&&/ies$/.test(x))add(x.slice(0,-3)+'y',wt);
      if(n>=5&&/(oes|ses|xes|ches|shes)$/.test(x))add(x.slice(0,-2),wt);
      if(n>=4&&/s$/.test(x)&&!/ss$/.test(x))add(x.slice(0,-1),wt);
    }
    if(n>=6)add(x.slice(0,-2),wt);
    if(n>=6&&!/^[a-z]+$/.test(x))add(x.slice(0,-3),wt);
    if(n>=5)add(x.slice(0,-1),wt);
    if(n===4&&V.vowels.indexOf(x[3])>=0)add(x.slice(0,-1),wt);
  };
  add(w,1);
  const own=(V.own||[]).find(function(r){return w.indexOf(r)===0});
  if(own){add(own,.9);return out}
  stems(w,.9);
  if(!plain&&/^[a-z]{3,}$/.test(w)){const c=foodFold(foodTranslit(w,V.translit));if(c&&c!==w){add(c,.8);stems(c,.8)}}
  /* Synonyms of the word and of each form found so far. */
  out.slice().forEach(function(f){
    V.syn.forEach(function(g){
      if(!g.some(function(m){return m.length<=3?f.v===m:f.v.indexOf(m)===0}))return;
      g.forEach(function(m){add(m,.8)});
    });
  });
  return out;
}
/* How well one form fits one word of a name: the whole word 4, its
   beginning 3, inside a compound ("melk" in "lettmelk") 1.5. A form of three
   letters or fewer that is not the word as typed must be the whole word. */
function formFit(f,h){
  /* "almond" is the whole of "almonds", "oat" of "oats". */
  if(h===f.v||h===f.v+'s'||h===f.v+'es')return 4*f.wt;
  if(f.v.length<=3&&f.wt<1)return 0;
  if(h.indexOf(f.v)===0)return 3*f.wt;
  if(f.wt>=.9&&f.v.length>=3&&h.indexOf(f.v)>0)return 1.5*f.wt;
  return 0;
}
/* A food's words, folded once and kept while its names stay the same. The
   names it is called by come first; `k` (the other ways people say it) and
   the brand count for a little less. */
const FOOD_WITH=/ (?:with|med|із|з|зі) /i;   // cyr-ok the word "with" in a food's name, read, never shown
const FIDX=typeof WeakMap!=='undefined'?new WeakMap():null;
function foodIndex(x,hay){
  const main=hay?[hay(x)]:[x.name,x.en||'',x.no||''], more=hay?[]:[x.k||'',x.brand||''];
  const sig=main.join('|')+'|'+more.join('|');
  const old=FIDX&&FIDX.get(x); if(old&&old.sig===sig)return old;
  const split=function(s){return foodFold(s).split(' ').filter(Boolean)};
  const o={sig:sig,heads:[],whole:[],words:[],names:[]};
  main.forEach(function(s){
    const ws=split(s); if(!ws.length)return;
    o.names.push({cyr:/[\u0400-\u04ff]/.test(s),ws:ws});
    o.heads.push(ws[0]);
    o.whole.push(ws.join(' '),foodFold(String(s).split(',')[0]));
    /* What a dish is made WITH counts for less than what it is: «курка» is a chicken before it is a burger with chicken. */
    const own=x&&x.more?split(String(s).split(FOOD_WITH)[0]).length:ws.length;
    ws.forEach(function(w,i){o.words.push([w,i<own?1:.75])});
  });
  more.forEach(function(s){split(s).forEach(function(w){o.words.push([w,.85])})});
  if(FIDX&&x&&typeof x==='object')FIDX.set(x,o);
  return o;
}
/* What a whole word of a name scores at least, by a synonym of the query's word (formFit): below it the word only begins
   so, or stands in `k` by a synonym. Derived from formFit's own weights, 4 x .8.
   @source S313 */
const FIT_WHOLE=3.2;
/* The distinct words of a list, sorted, so a form finds the words it begins
   by halving instead of by reading every food, each with the foods that hold it. The basic foods never change:
   theirs is built once. */
const FVOC=typeof WeakMap!=='undefined'?new WeakMap():null;
let FVLAST=null;   // the last mixed list (own foods and the base): the same foods under the same names are not read again
function listVocab(list,items){
  const fixed=FVOC&&items.length&&items.every(function(it){return it.x&&it.x.src==='base'});
  const old=fixed?FVOC.get(list):FVLAST; if(old&&old.n===items.length&&(fixed||items.every(function(it,n){return it.ix===old.ix[n]})))return old;
  const set=new Map();
  items.forEach(function(it,n){it.ix.words.forEach(function(p){let l=set.get(p[0]);if(!l)set.set(p[0],l=[]);l.push(n,p[1])})});
  const o={n:items.length,set:set,sorted:Array.from(set.keys()).sort()};
  if(fixed)FVOC.set(list,o);else if(items.length>200){o.ix=items.map(function(it){return it.ix});FVLAST=o}
  return o;
}
/* What each word of the list scores for one query word: the best of its forms. */
function fitTable(forms,voc){
  const t=new Map(), S=voc.sorted;
  const put=function(w,s){if(s>(t.get(w)||0))t.set(w,s)};
  forms.forEach(function(f){
    [f.v,f.v+'s',f.v+'es'].forEach(function(w){if(voc.set.has(w))put(w,formFit(f,w))});
    if(f.v.length<=3&&f.wt<1)return;
    let lo=0,hi=S.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(S[mid]<f.v)lo=mid+1;else hi=mid}
    for(;lo<S.length&&S[lo].indexOf(f.v)===0;lo++)if(S[lo]!==f.v)put(S[lo],formFit(f,S[lo]));
    if(f.wt>=.9&&f.v.length>=3)S.forEach(function(h){if(h.indexOf(f.v)>0)put(h,formFit(f,h))});
  });
  return t;
}
/* How a query word fits each food: its best word, a word of `k` worth a little less. Read from the words found to the
   foods that hold them, so a letter typed costs what it matches, not the length of the list. */
function wordFits(table,voc){
  const out=new Float64Array(voc.n);
  table.forEach(function(s,w){const l=voc.set.get(w);for(let i=0;i<l.length;i+=2){const v=s*l[i+1];if(v>out[l[i]])out[l[i]]=v}});
  return out;
}
/* Every word of the query must be found, in any of its forms; the foods are
   then ordered by how well: the name itself typed first ("рис" brings rice
   before rice cakes, "egg" eggs before eggplant), then a name whose first
   word is the query's first, then the words whole before the words begun,
   and among equals the order of the list. In the list of basic foods, which
   has no brands, a word that is no food and no typo of one ("tine
   lettmelk", "barilla spaghetti") is left out, so the generic food is still
   found; a word one typo away is not left out — "did you mean" corrects it. */
function foodMatches(q,list,hay){
  let words=foodFold(q).split(' ').filter(Boolean);
  /* A lone letter beside other words is a brand's initial ("q lettmelk") or a
     slip, never the food; a digit stays ("milk 1"). */
  const long=words.filter(function(w){return w.length>1||/\d/.test(w)});
  if(long.length)words=long;
  if(!words.length)return[];
  const forms=words.map(wordForms);
  const items=[], seen={};
  (list||[]).forEach(function(x,i){
    const k=foodKey(x); if(seen[k])return; seen[k]=1;
    items.push({x:x,i:i,ix:foodIndex(x,hay)});
  });
  const voc=listVocab(list,items), fits=forms.map(function(f){return wordFits(fitTable(f,voc),voc)});
  let use=words.map(function(){return true});
  const known=words.map(function(w,j){return fits[j].some(function(v){return v>0})});
  const latin=function(w){return /^[a-z0-9]+$/.test(w)};
  const basic=words.length>1&&items.length&&items.every(function(it){return it.x&&it.x.src==='base'});
  /* A number names no food: with the other word left out, "xbox 12" would answer with a wine of 12 %. */
  const named=function(ok){return ok.some(function(v,j){return v&&/\D/.test(words[j])})};
  const loose=basic&&named(known)&&!known.every(Boolean);
  if(loose){
    let vocab=null;
    use=words.map(function(w,j){
      if(known[j])return true;
      /* Only a word in Latin letters can be a brand here: a Ukrainian or
         Russian word that names no basic food ("подсолнечное") is a food the
         list does not have, and is not dropped to show another. */
      if(!latin(w))return true;
      if(w.length<3)return false;
      vocab=vocab||foodPost(items.map(function(it){return it.x}));
      return wordsNear(vocab,w).length>0;
    });
  }
  const qf=words.join(' ');
  /* Another food made of this one: a name holding a word of an `apart` group
     the query does not hold ("Cottage cheese" for "cheese", "Melkesjokolade"
     for "melk") comes after the foods named by the query alone. The names
     read are those in the query's alphabet (data/foods.js says why). */
  const apart=foodVocab().apart.filter(function(g){
    return!forms.some(function(fs){return fs.some(function(f){return g.some(function(m){return f.v.indexOf(m)>=0})})});
  });
  const qcyr=/[\u0400-\u04ff]/.test(String(q));
  const other=function(ix){
    let ns=ix.names.filter(function(n){return n.cyr===qcyr}); if(!ns.length)ns=ix.names;
    return ns.some(function(n){return n.ws.some(function(w){return apart.some(function(g){return g.some(function(m){return w.indexOf(m)>=0})})})});
  };
  /* The basics keep their order; a food of the longer list (`more`, domain/food-base.js) stands after the last basic that
     answers the query as well as it does: "торт" is a cake before it is a tortilla, "курка" a breast before a curry. */
  const tiers=function(out){
    const base=out.filter(function(o){return!o.x.more}), more=out.filter(function(o){return o.x.more}), res=[];
    const cls=function(o){return o.o?3:o.c};
    let i=0;
    for(let c=0;c<4;c++){
      let end=i; for(let k=i;k<base.length;k++)if(cls(base[k])<=c)end=k+1;
      res.push.apply(res,base.slice(i,end).concat(more.filter(function(o){return cls(o)===c})));i=end;
    }
    return res;
  };
  const rank=function(use){
    let out=[];
    items.forEach(function(it,n){
      let s=0;
      for(let j=0;j<words.length;j++){if(!use[j])continue;if(!fits[j][n])return;s+=fits[j][n]}
      const all=it.ix.whole.indexOf(qf)>=0; if(all)s+=6;
      const first=forms[use.indexOf(true)]||[];
      if(first.some(function(f){return f.wt>=.9&&it.ix.heads.some(function(h){return h===f.v||(f.wt===1&&h.indexOf(f.v)===0)})}))s+=1;
      out.push({x:it.x,s:s,i:it.i,o:apart.length&&other(it.ix)?1:0,
        /* how the name answers: 0 it is the query, 1 every word of the query is a whole word of it, 2 some only begin one */
        c:all?0:fits.every(function(f,j){return!use[j]||f[n]>=FIT_WHOLE})?1:2});
    });
    out.sort(function(a,b){return a.o-b.o||b.s-a.s||a.i-b.i});
    if(out.some(function(o){return o.x.more}))out=tiers(out);
    return out.map(function(o){return o.x});
  };
  let found=rank(use);
  /* A word kept as a likely typo that "did you mean" cannot place either
     ("tine" is one letter from "lime", but no food is called "lime yoghurt"),
     or held only inside another word ("tine" in "clementine"), is a brand
     after all: the food is found without it. */
  const firm=fits.map(function(f){return f.some(function(v){return v>1.5})});
  if(!found.length&&basic&&named(firm)&&use.some(function(u,j){return u&&!firm[j]&&latin(words[j])})&&!foodSuggest(q,list).foods.length)
    found=rank(words.map(function(w,j){return firm[j]||!latin(w)}));
  return found;
}
/* ---------- "did you mean" ----------
   When nothing matches, the query is most often a typo ("грчка"), a word
   typed on the wrong keyboard ("uhtxrf" for "гречка"), or a form the list
   does not hold. Each query word is held against the words of the foods'
   names in every language, by edit distance (an adjacent swap counts as one)
   with a prefix allowed — "кури" finds "куряче" — and the foods whose names
   come closest are offered, with the corrected query when there is one.
   Nothing is offered that is further than a typo away (SUG_ONE below):
   a food the base does not have is left to the shop search, not answered
   with the nearest word ("granola" is not canola oil). The query is also
   read in the other alphabet: "gerchka" as "герчка", "чікен" as "chiken". */
const KB_EN='qwertyuiop[]asdfghjkl;\'zxcvbnm,.', KB_UK='\u0439\u0446\u0443\u043a\u0435\u043d\u0433\u0448\u0449\u0437\u0445\u0457\u0444\u0456\u0432\u0430\u043f\u0440\u043e\u043b\u0434\u0436\u0454\u044f\u0447\u0441\u043c\u0438\u0442\u044c\u0431\u044e';   // the Ukrainian layout, key for key (escaped: a keyboard, not a phrase)
function kbSwap(s){
  return String(s).split('').map(function(ch){const lo=ch.toLowerCase();
    let i=KB_EN.indexOf(lo);if(i>=0)return KB_UK[i];i=KB_UK.indexOf(lo);return i>=0?KB_EN[i]:ch}).join('');
}
/* How many edits a typo may carry: one in a word of up to SUG_ONE letters,
   two up to SUG_TWO, three beyond. Read on the other keyboard or in the other
   alphabet, a word shorter than SUG_READ letters must be a food word
   exactly; a mistyped beginning counts from SUG_BEGIN letters. */
// @source S160
const SUG_ONE=7, SUG_TWO=11, SUG_READ=6, SUG_BEGIN=5;
const sugCap=w=>w.length<=SUG_ONE?1:w.length<=SUG_TWO?2:3;
/* How far one query word is from a name word: whole, or as its beginning
   (as many letters as were typed). One table answers both — the beginning is
   a column of the whole word's — and its three rows are reused: a search
   holds one word against a thousand on every letter typed, and new arrays
   each time were most of the work. An adjacent swap counts as one edit. */
let edRows=[new Int32Array(64),new Int32Array(64),new Int32Array(64)];
function wordDist(a,b){
  const cap=sugCap(a), n=a.length, m=b.length;
  const whole=Math.abs(n-m)<=cap, pre=m>n;
  if(!whole&&!pre)return cap+1;
  /* The beginning may be a letter or two longer than what was typed:
     "kyling" begins "kyllingbryst", one letter short of "kylling". */
  const L=whole?m:Math.min(m,n+cap);
  if(edRows[0].length<=L)edRows=[new Int32Array(L+16),new Int32Array(L+16),new Int32Array(L+16)];
  let p2=edRows[0],p=edRows[1],c=edRows[2];
  for(let j=0;j<=L;j++)p[j]=j;
  for(let i=1;i<=n;i++){c[0]=i;let lo=i;const ai=a.charCodeAt(i-1);
    for(let j=1;j<=L;j++){
      const bj=b.charCodeAt(j-1);
      let v=p[j]+1;const l=c[j-1]+1;if(l<v)v=l;const d=p[j-1]+(ai===bj?0:1);if(d<v)v=d;
      if(i>1&&j>1&&ai===b.charCodeAt(j-2)&&a.charCodeAt(i-2)===bj&&p2[j-2]+1<v)v=p2[j-2]+1;
      c[j]=v;if(v<lo)lo=v}
    if(lo>cap)return cap+1;const t=p2;p2=p;p=c;c=t}
  let d=cap+1;
  if(whole&&p[m]<d)d=p[m];
  /* A beginning is a guess at what is being typed, so a mistyped one counts
     only from five letters: "сало" is not the start of "солодка", nor "кутя"
     of "куряче", nor "борщ" of "борошно". */
  if(pre)for(let j=n;j<=L;j++)if(p[j]<d&&(p[j]===0||n>=SUG_BEGIN))d=p[j];
  return d;
}
/* Every food's words: [folded, as written], at least two letters, kept
   while its names stay the same. */
const FWDS=typeof WeakMap!=='undefined'?new WeakMap():null;
function foodWords(x){
  const src=[x.name,x.en||'',x.no||'',x.k||'',x.brand||''].join(' ');
  const old=FWDS&&FWDS.get(x); if(old&&old.src===src)return old.o;
  const o=[];
  src.toLowerCase().split(/[^\p{L}\p{N}\u02bc'\u2019]+/u).forEach(function(raw){
    const v=foodFold(raw); if(v.length>=2)o.push([v,raw.replace(/['\u2019\u02bc]/g,'')])});
  if(FWDS&&x&&typeof x==='object')FWDS.set(x,{src:src,o:o});
  return o;
}
/* Every word of a list, first spelling first, and the foods that hold each: [food's place, word's place, …]. The last
   two lists (the basics, and everything) are kept while their foods and names are the same, so typing on does not read
   them all again. */
let FPOST=[];
function foodPost(xs){
  const ws=xs.map(foodWords);
  const kept=FPOST.find(function(k){return k.ws.length===ws.length&&ws.every(function(w,i){return w===k.ws[i]})});
  if(kept)return kept;
  const post=new Map(), list=[];
  ws.forEach(function(o,i){o.forEach(function(w,at){let l=post.get(w[0]);if(!l){post.set(w[0],l=[]);list.push(w)}l.push(i,at)})});
  const made={ws:ws,list:list,near:new Map(),
    words:list.map(function(w){return{w:w[0],l:post.get(w[0]),has:letterMask(w[0])}})};
  FPOST=[made].concat(FPOST.slice(0,1));
  return made;
}
/* The letters of a word as bits. Two letters may share one: it only ever lets a word through to the count. */
function letterMask(w){let m=0;for(let i=0;i<w.length;i++)m|=1<<(w.charCodeAt(i)&31);return m}
/* The words of a list near enough to a query word: [distance, the foods that hold it]. Kept with the list, since the
   search and "did you mean" ask for the same word. Most words of a long list miss too many of its letters, and are
   passed over before anything is counted. */
function wordsNear(P,q){
  let r=P.near.get(q); if(r)return r;
  const cap=sugCap(q), n=q.length, mask=letterMask(q); r=[];
  P.words.forEach(function(v){
    const m=v.w.length; if(m<n-cap)return;
    let x=mask&~v.has, miss=0; while(x&&miss<=cap){x&=x-1;miss++} if(miss>cap)return;
    const d=wordDist(q,v.w); if(d<=cap)r.push([d,v.l]);
  });
  if(P.near.size>300)P.near.clear();
  P.near.set(q,r);
  return r;
}
const foodWordList=items=>foodPost(items.map(function(it){return it.x})).list;
let FSUG_IN=false;
function foodSuggest(q,list){
  const V=foodVocab(), raw=String(q||'');
  /* The query as the other keyboard or the other alphabet would have typed
     it, as written, each also held against the names letter by letter. */
  const other=[kbSwap(raw).toLowerCase(),foodTranslit(foldText(raw),V.translit),foodTranslit(foldText(raw),V.back)];
  const typed=foodFold(raw);
  const tries=[typed].concat(other.map(foodFold)).filter(function(x,i,a){return x&&a.indexOf(x)===i});
  /* Each food's words once, and each distance once per query word. */
  const foods=[], seen={};
  (list||[]).forEach(function(x){const k=foodKey(x);if(seen[k])return;seen[k]=1;foods.push({x:x,i:foods.length,words:foodWords(x)})});
  const post=foodPost(foods.map(function(F){return F.x}));   // a word is held against the query once, however many foods share it
  let best=null;
  tries.forEach(function(fq){
    const qw=fq.split(' ').filter(function(w){return w.length>=2});
    if(!qw.length)return;
    const scored=[];
    /* Read on the other keyboard or in the other alphabet, a short word
       must then be a food word exactly: "sushi" read as «суші» is not a
       typo of «сухі», "skyr" as «скир» not of «сир». */
    const exact=fq!==typed;
    /* For each query word, the foods that hold a word near enough: [distance, which of the food's words]. */
    const held=qw.map(function(w){
      const cap=exact&&w.length<SUG_READ?0:sugCap(w), at=new Map();
      wordsNear(post,w).forEach(function(v){
        const e=v[0], l=v[1]; if(e>cap)return;
        for(let i=0;i<l.length;i+=2){const o=at.get(l[i]);if(!o||e<o[0]||(e===o[0]&&l[i+1]<o[1]))at.set(l[i],[e,l[i+1]])}
      });
      return at;
    });
    held[0].forEach(function(o,n){
      if(!held.every(function(h){return h.has(n)}))return;
      const F=foods[n], of=held.map(function(h){return h.get(n)});
      scored.push({x:F.x,i:F.i,d:of.reduce(function(s,p){return s+p[0]},0),fix:of.map(function(p){return F.words[p[1]][1]})});
    });
    /* Among equals the list's own order: the person's foods first, then the
       basic foods as they are ordered (chicken breast before chicken broth). */
    scored.sort(function(a,b){return a.d-b.d||a.i-b.i});
    /* A reading in the other alphabet or on the other keyboard is itself a
       change, so it counts one more than its letters: a typo in the
       alphabet typed is preferred to an exact word in the other one
       ("брокколі" is «броколі», not Norwegian "brokkoli"; "brocoli" is
       broccoli, not «броколі»). */
    const cost=scored.length?scored[0].d+(exact?1:0):0;
    if(scored.length&&(!best||cost<best.cost))best={q:fq,list:scored,cost:cost};
  });
  if(!best){
    /* No typo comes near. Read on the other keyboard it may simply be a
       food under one of its names ("jdtc" is "овес", oats): that reading is
       offered as the correction. (Not the other alphabet: read as Cyrillic,
       an English word half-matches all sorts of Ukrainian ones.) */
    if(!FSUG_IN){
      FSUG_IN=true;
      try{
        const o=other[0];
        if(o&&foodFold(o)!==foodFold(raw)){const m=foodMatches(o,list);if(m.length)return{fix:o,foods:m.slice(0,6)}}
      }finally{FSUG_IN=false}
    }
    return{fix:null,foods:[]};
  }
  const top=best.list[0], fix=top.fix.join(' ');
  /* Only the nearest: one edit further is already another food. */
  let near=best.list.filter(function(s){return s.d===top.d}).map(function(s){return s.x});
  /* "straberry" is one letter from "strawberry", which only the longer list has word for word (jam, yoghurt): the basics
     that word finds, "Strawberries", stand first. */
  if(fix&&near[0].more)near=foodMatches(fix,list).filter(function(x){return!x.more}).concat(near).filter(function(x,i,a){return a.indexOf(x)===i});
  return{fix:fix&&foldText(fix)!==foldText(q)?fix:null,foods:near.slice(0,6)};
}
/* ---------- what the shop search is asked ----------
   Open Food Facts matches the words it is sent and corrects nothing, so a
   typo or the other keyboard reached it as typed and it answered with
   nothing, or with the wrong products. The shop is asked what the person
   meant, read the way this phone's search reads it:
   - nothing on the phone matches as typed, and "did you mean" places it
     (a typo, the other keyboard, the other alphabet): its correction —
     "chiken" asks for "chicken", "uhtxrf" for "гречка";
   - it matches, but a word in Latin letters names a food only as Ukrainian
     or Russian typed in Latin ("grechka", "tvorog"): that word as the
     foods spell it, in Cyrillic, the alphabet those packets are named in;
   - anything else, a brand above all ("tine lettmelk", "granola"), as typed.
   `list` is what the phone searched: the person's foods and the basic foods. */
function foodShopQuery(q,list){
  const raw=String(q==null?'':q).trim().replace(/\s+/g,' ');
  if(!raw)return raw;
  if(!foodMatches(raw,list).length){
    const s=foodSuggest(raw,list);
    return s.fix&&s.foods.length?s.fix:raw;
  }
  const items=[], seen={};
  (list||[]).forEach(function(x){const k=foodKey(x);if(seen[k])return;seen[k]=1;items.push({x:x,ix:foodIndex(x)})});
  const voc=listVocab(list,items), V=foodVocab();
  const fits=function(forms){let y=false;fitTable(forms,voc).forEach(function(v){if(v>0)y=true});return y};
  let spell=null;
  /* Each Latin word: whether it is found as spelt, and its Cyrillic reading —
     the food word that reading is, else the reading itself when only its
     synonyms are found ("ovsyanka" is «овсянка»; the foods say «вівсянка»). */
  const toks=raw.split(' ').map(function(tok){
    const w=foodFold(tok);
    if(!/^[a-z]{3,}$/.test(w))return{tok:tok};
    const c=foodTranslit(w,V.translit), cf=c&&foodFold(c);
    if(!cf||!fits(wordForms(w).filter(function(f){return/[^\x00-\x7f]/.test(f.v)})))return{tok:tok,own:fits(wordForms(w,true))};
    /* A typo of a word in Latin letters is that word ("brocoli" is
       broccoli), not its reading in Cyrillic. */
    const own=fits(wordForms(w,true));
    if(!own){const s=foodSuggest(tok,list);if(s.fix&&s.foods.length&&/^[\x00-\x7f]+$/.test(s.fix))return{tok:s.fix,own:true}}
    /* the reading and its own stems, not its synonyms */
    let best='', bs=0;
    fitTable(wordForms(cf,true).filter(function(f){return f.wt>=.9}),voc)
      .forEach(function(v,word){if(v>bs||(v===bs&&v>0&&word.length<best.length)){bs=v;best=word}});
    if(best&&!spell){spell={};foodWordList(items).forEach(function(p){if(!(p[0] in spell))spell[p[0]]=p[1]})}
    return{tok:tok,own:own,cyr:best?spell[best]||best:c};
  });
  /* Read in Cyrillic when some word is found only that way ("grechka");
     then every word that has a Cyrillic reading goes with it ("kuryache
     file" asks for «куряче філе»), and the rest stays as typed (a brand). */
  if(!toks.some(function(t){return t.cyr&&!t.own}))return toks.map(function(t){return t.tok}).join(' ');
  return toks.map(function(t){return t.cyr||t.tok}).join(' ');
}
/* A day split into the hours it was eaten in. Entries written before the log
   carried a clock, and every entry imported from another app, have no time at
   all — they are not guessed at and not dropped: they come back under `none`
   and the screen gives them a row of their own. */
function hourFood(d){
  const by={}, none=[];
  dayFood(d).forEach(function(f){
    const t=f.t;
    if(typeof t!=='number'||!isFinite(t)||t<0||t>1439){none.push(f);return}
    const h=Math.floor(t/60);
    (by[h]=by[h]||[]).push(f);
  });
  Object.keys(by).forEach(function(h){by[h].sort(function(a,b){return a.t-b.t})});
  return {by:by,none:none};
}
/* ---------- meals: the day's entries in groups ----------
   The meals are the ones in My day (domain/day.js): its first meal is
   breakfast, its last is dinner, the one nearest one o'clock is lunch and
   the rest are snacks. ST.food.meals holds what the person changed: a meal
   renamed ({id, name, at}), one of their own added ({id, name, t, at}), or
   one put away ({id, off:true, at}) — values, never a deleted field, so the
   choice travels between devices; `at` makes the merge take the newer
   decision whole.
   An entry belongs to the meal it was put in (e.mid); one never put
   anywhere goes to the meal nearest its time — read, never written. Its
   place inside the meal is e.o, else its time. */
const MEAL_LUNCH=13*60;
/* Which meal each time of a day is: the first is breakfast, the last dinner, the one nearest to 13:00 lunch, the rest
   snacks. The one answer for the diary, My day and When to eat, so a meal has one name wherever it is written. */
function mealSlots(list){
  let times=(list||[]).filter(function(x){return typeof x==='number'&&isFinite(x)}).sort(function(a,b){return a-b});
  if(!times.length)times=[8*60,MEAL_LUNCH,19*60];
  if(times.length===1)return[{id:'b',t:times[0]}];
  let li=-1, sn=0;
  if(times.length>2){let best=1e9;for(let i=1;i<times.length-1;i++){const dd=Math.abs(times[i]-MEAL_LUNCH);if(dd<best){best=dd;li=i}}}
  return times.map(function(x,i){return{id:i===0?'b':i===times.length-1?'d':i===li?'l':'s'+(++sn),t:x}});
}
/* The same meals beside the times as they stand in the list given (My day keeps them from waking on, so a 00:30 meal
   is its last): [{id, name, t}], `name` only where the person gave one. */
function mealsNamed(list){
  const left=mealSlots(list), own=Array.isArray(ST.food&&ST.food.meals)?ST.food.meals:[];
  return(list||[]).map(function(m){
    const s=left.splice(left.findIndex(function(x){return x.t===m}),1)[0], rec=own.find(function(x){return x&&x.id===s.id});
    return{id:s.id,t:m,name:rec&&rec.name||null};
  });
}
/* A meal of My day was moved, added or taken away: each name the person gave stays with its meal. `was` is
   mealsNamed() from before, each with `to`, its time now (null: gone). */
function mealNamesKeep(was,list){
  const now=mealsNamed(list), rest=was.filter(function(w){return w.to!=null});
  now.forEach(function(n){
    const i=rest.findIndex(function(w){return w.to===n.t}), w=i>=0?rest.splice(i,1)[0]:null, name=w?w.name:null;
    if((n.name||null)!==(name||null))mealSet(n.id,{name:name});
  });
}
function foodMeals(d){
  const base=mealSlots(typeof dayFor==='function'?dayFor(d||today()).meals:null);
  const own=Array.isArray(ST.food.meals)?ST.food.meals:[];
  const byId={};own.forEach(function(r){if(r&&r.id)byId[r.id]=r});
  const out=base.map(function(b){const r=byId[b.id]||{};return{id:b.id,t:b.t,name:r.name||null,off:!!r.off}});
  own.forEach(function(r){if(r&&r.id&&!out.some(function(x){return x.id===r.id})&&typeof r.t==='number')out.push({id:r.id,t:r.t,name:r.name||null,off:!!r.off,own:true})});
  return out.filter(function(x){return!x.off}).sort(function(a,b){return a.t-b.t});
}
function mealOfEntry(e,meals){
  if(e&&e.mid&&meals.some(function(m){return m.id===e.mid}))return e.mid;
  const t=typeof e.t==='number'&&isFinite(e.t)?e.t:null;
  if(t==null||!meals.length)return meals.length?meals[0].id:null;
  let best=meals[0], dd=1e9;
  meals.forEach(function(m){const x=Math.abs(m.t-t);if(x<dd){dd=x;best=m}});
  return best.id;
}
const entryPlace=e=>typeof e.o==='number'&&isFinite(e.o)?e.o:(typeof e.t==='number'?e.t:0);
/* The day as meals, each with its entries in order and what they come to. */
function dayMeals(d){
  const meals=foodMeals(d), by={}, none=[];
  meals.forEach(function(m){by[m.id]=[]});
  /* What came with no clock and was never put in a meal (an import, an old
     entry) stays apart, at the top, rather than being guessed into one. */
  dayFood(d).forEach(function(e){
    const timed=typeof e.t==='number'&&isFinite(e.t)&&e.t>=0&&e.t<=1439;
    if(!timed&&!(e.mid&&by[e.mid])){none.push(e);return}
    const id=mealOfEntry(e,meals);if(id&&by[id])by[id].push(e)});
  const out=meals.map(function(m){
    const items=by[m.id].slice().sort(function(a,b){return entryPlace(a)-entryPlace(b)||(a.t||0)-(b.t||0)});
    return Object.assign({},m,{items:items,tot:sumFood(items)});
  });
  return none.length?[{id:'_none',t:null,name:null,none:true,items:none,tot:sumFood(none)}].concat(out):out;
}
/* The hours of a day as blocks: what stands at one hour of one meal. The one answer to "which foods are in this
   block" for the hours' cards, their sums, a move and a copy; the meals and what is in them are dayMeals', so an
   hour and a meal's card can never disagree. Two meals at one hour are two blocks. An entry with no clock that was
   put in a meal stands with that meal; one in no meal stays under `none`. `head`: the block begins its meal (the
   block before it is another meal's), so it carries the meal's name and sum. */
function hourBlocks(d){
  const by={}, all=[]; let none=[];
  dayMeals(d).forEach(function(g){
    if(g.none){none=g.items;return}
    const timed=function(e){return typeof e.t==='number'&&isFinite(e.t)&&e.t>=0&&e.t<=1439};
    const ts=g.items.filter(timed).map(function(e){return e.t}), base=ts.length?Math.min.apply(null,ts):g.t, here={};
    g.items.map(function(e){return{e:e,t:timed(e)?e.t:base}}).sort(function(a,b){return a.t-b.t}).forEach(function(x){
      const h=Math.floor(x.t/60);
      if(!here[h]){here[h]={h:h,mid:g.id,t:x.t,items:[],meal:g};all.push(here[h])}
      here[h].items.push(x.e);
    });
  });
  let last=null;
  all.sort(function(a,b){return a.h-b.h||a.t-b.t}).forEach(function(b){
    b.head=b.mid!==last;last=b.mid;b.tot=sumFood(b.items);
    (by[b.h]=by[b.h]||[]).push(b);
  });
  return{by:by,none:none};
}
/* Put an entry into a meal at a place (index among that meal's entries).
   Moving to another meal takes that meal's time, as Ivan asked; a move
   inside a meal keeps the time. Both are the person's decision: `at`. */
function moveFood(id,mid,index){
  const e=(ST.food.log||[]).find(function(f){return f.id===id}); if(!e)return null;
  const groups=dayMeals(e.date), g=groups.find(function(x){return x.id===mid}); if(!g)return null;
  const from=mealOfEntry(e,groups);
  const rest=g.items.filter(function(x){return x!==e});
  const i=Math.max(0,Math.min(rest.length,index==null?rest.length:index));
  rest.splice(i,0,e);
  const now=Date.now();
  rest.forEach(function(x,k){
    const o=(k+1)*10;
    if(x===e){x.mid=mid;x.o=o;if(from!==mid)x.t=g.items.length&&g.items[0]!==e?g.items[0].t:g.t;x.at=now}
    else if(x.o!==o||x.mid!==mid){x.o=o;x.mid=mid;x.at=now}
  });
  save();
  return e;
}
/* An entry dragged to another time on the hours. Its meal follows the
   time again (mid and its place cleared as values, so the clearing travels). */
function retimeFood(id,t){
  const e=(ST.food.log||[]).find(function(f){return f.id===id}); if(!e||!isFinite(t))return null;
  e.t=clamp(Math.round(t),0,1439);e.mid=null;e.o=null;e.at=stampAt();
  save();
  return e;
}
/* A whole block of entries moved together (Ivan, 22 Dec: «весь блок теж затиснути і мати змогу перенести»).
   ids in the order they are read; the earliest goes to o.t and the others keep their distance from it, the
   whole block pulled back if its end would pass midnight. o.mid: the meal joined, or null to follow the time;
   o.into: placed after what that meal already holds. The same entries, changed and stamped — never deleted and
   added again, which a second phone would double. Returns what was, for restoreMoved. */
function moveFoods(ids,o){
  const es=ids.map(foodEntry).filter(Boolean); if(!es.length||!o||!isFinite(o.t))return null;
  const timed=es.filter(function(e){return typeof e.t==='number'&&isFinite(e.t)}).map(function(e){return e.t});
  const lo=timed.length?Math.min.apply(null,timed):0, hi=timed.length?Math.max.apply(null,timed):0;
  const start=clamp(Math.round(o.t),0,1439-(hi-lo)), at=stampAt(), was=[];
  const g=o.into&&o.mid?dayMeals(es[0].date).find(function(x){return x.id===o.mid}):null;
  const note=function(e){was.push({id:e.id,t:e.t==null?null:e.t,mid:e.mid==null?null:e.mid,o:e.o==null?null:e.o})};
  if(g)g.items.filter(function(e){return es.indexOf(e)<0}).concat(es).forEach(function(e,k){
    const p=(k+1)*10;
    if(es.indexOf(e)<0){if(e.o!==p||e.mid!==o.mid){note(e);e.o=p;e.mid=o.mid;e.at=at}}
    else{note(e);e.o=p}
  });
  else es.forEach(function(e){note(e);e.o=null});
  es.forEach(function(e){e.t=start+(typeof e.t==='number'&&isFinite(e.t)?e.t-lo:0);e.mid=o.mid||null;e.at=at});
  save();
  return was;
}
/* Undo of a block's move: each entry back at its own time, meal and place — a new decision, so it travels. */
function restoreMoved(was){
  const at=stampAt();
  was.forEach(function(w){const e=foodEntry(w.id);if(e){e.t=w.t;e.mid=w.mid;e.o=w.o;e.at=at}});
  save();
}
/* Rename a meal, add one of your own, or put one away. */
function mealSet(id,patch){
  if(!Array.isArray(ST.food.meals))ST.food.meals=[];
  let r=ST.food.meals.find(function(x){return x.id===id});
  if(!r){r={id:id||('m'+uid()),name:null,off:false};ST.food.meals.push(r)}
  if(patch.name!==undefined)r.name=String(patch.name||'').trim().slice(0,40)||null;
  if(patch.t!==undefined&&isFinite(patch.t))r.t=clamp(Math.round(patch.t),0,1439);
  if(patch.off!==undefined)r.off=!!patch.off;
  r.at=stampAt();
  save();
  return r;
}

/* What one list of entries comes to. */
function sumFood(list){
  const t={kcal:0,p:0,c:0,f:0};
  (list||[]).forEach(function(x){const k=x.g/100;
    t.kcal+=macroOr0(x.per.kcal)*k;t.p+=macroOr0(x.per.p)*k;t.c+=macroOr0(x.per.c)*k;t.f+=macroOr0(x.per.f)*k});
  Object.keys(t).forEach(function(k){t[k]=Math.round(t[k])});
  return t;
}

/* `counted` is false for a day judged incomplete (below). Whoever averages
   these days must skip such a day exactly as it skips an empty one. */
function foodDays(n){
  const out=[];for(let i=n-1;i>=0;i--){const d=addDays(today(),-i),t=dayTotals(d);out.push(Object.assign({date:d,counted:dayCounted(d,t.kcal)},t))}
  return out;
}

/* ============================================================
   Is a logged day a whole day?

   A food log that came from another app carries the days its owner tracked
   properly and the days he logged breakfast and forgot the rest. The second
   kind is not a day of low intake; it is a day with most of its food missing.
   Averaged in as intake it drags measured expenditure down by exactly what
   was not written, and the engine's one claim is that it measures.

   So every imported day is judged, the judgement is stored with its reason in
   ST.food.days, and a day judged incomplete takes no part in any statistic:
   it is treated exactly as a day with nothing logged. It is not deleted. The
   judgement is a guess, deleting cannot be undone, and leaving the day out of
   the arithmetic gives the same figures as deleting it would.

   THE RULE. A day is compared with what a full day looks like for this person
   at that time of the year — never with a table, a formula or a calorie
   target:

     ref   the upper quartile of the logged days nearest to it: up to DAY_POOL
           days, none further than DAY_NEAR days away, the day itself included.
           The upper quartile and not the median, because the error only goes
           one way: forgetting removes food and never adds it. In the weeks
           someone drifts away from tracking, half of the days are fragments
           and the median is a fragment too; the upper quartile still stands
           when up to three days in four are short.
     low   total below DAY_LOW of ref: more than two fifths of a normal day is
           not there.
     one   everything was logged in one sitting (within SITTING_MIN minutes)
           and the total is below DAY_ONE of ref. A day entered in one go is
           either a day planned in advance, and then it comes out at the usual
           level, or it is one meal. Only for sources that carry a time.

   Fewer than DAY_MIN logged days nearby: no reference, no judgement, the day
   counts ("noref"). Such a day cannot reach the expenditure maths anyway —
   that needs seven logged days in fourteen, and seven is more than DAY_MIN.

   WHAT IT GETS WRONG, and it is not a little:
   - A real low day — ill, travelling, fasting on purpose — looks the same as
     a day half-logged, and is left out. For someone who weighs food and hits
     a target (day-to-day spread around 5-10 %) that almost never happens: 60 %
     of ref is four or more standard deviations down. For someone who eats by
     appetite (spread around 23 %, Beaton 1979) about one honest day in eleven
     falls under the line, and leaving those out pushes mean intake up by
     roughly 4 %.
   - A day missing one meal of four sits near 75 % of ref and passes. The rule
     catches the day that is mostly missing, not the forgotten snack. What it
     lets through is left to the check-in, which holds the plan when the scale
     contradicts the log (diet.js, `contra`).
   - When tracking was abandoned for good, the last days have no full day near
     them to be compared with, and several fragments in a row can pass for a
     low-intake week.
   That is why the person can overrule any single day, in either direction,
   and why the screens that show a judged day say it is a judgement.

   On the history this was set against the days fall into two groups with
   nothing between them: about half of ref or less, and about three quarters
   or more. Any DAY_LOW from 0.52 to 0.73 draws the same line there.
   ============================================================ */
const DAY_LOW=0.6, DAY_ONE=0.85, DAY_NEAR=28, DAY_POOL=14, DAY_MIN=5, SITTING_MIN=60;

/* Whole days since 1970 for a 'YYYY-MM-DD' — arithmetic on the parts, no
   clock and no time zone. */
function dayNum(d){const p=String(d).split('-');return Math.round(Date.UTC(+p[0],+p[1]-1,+p[2])/86400000)}
function quantile(sorted,q){
  if(!sorted.length)return 0;
  const i=(sorted.length-1)*q, lo=Math.floor(i), hi=Math.ceil(i);
  return sorted[lo]+(sorted[hi]-sorted[lo])*(i-lo);
}
/* {date: kcal} -> {date: ref or null}. Pure. */
function typicalDays(totals){
  const ds=Object.keys(totals).filter(d=>totals[d]>0).map(d=>({d:d,n:dayNum(d),k:totals[d]})).sort((a,b)=>a.n-b.n);
  const out={};
  ds.forEach((x,i)=>{
    const near=[];
    for(let j=i;j>=0&&x.n-ds[j].n<=DAY_NEAR;j--)near.push(ds[j]);
    for(let j=i+1;j<ds.length&&ds[j].n-x.n<=DAY_NEAR;j++)near.push(ds[j]);
    near.sort((a,b)=>Math.abs(a.n-x.n)-Math.abs(b.n-x.n));
    const pool=near.slice(0,DAY_POOL).map(y=>y.k).sort((a,b)=>a-b);
    out[x.d]=pool.length>=DAY_MIN?Math.round(quantile(pool,0.75)):null;
  });
  return out;
}
/* 'HH:MM' -> minutes, or null. */
/* An entry's clock is already minutes (addFood, and an import since audit N1); text "HH:MM" is read too. */
function clockMin(t){if(typeof t==='number')return isFinite(t)&&t>=0&&t<=1439?Math.round(t):null;const m=/^(\d{1,2}):(\d{2})/.exec(String(t||''));return m?(+m[1])*60+(+m[2]):null}
/* Sittings: an entry belongs to the sitting that began no more than
   SITTING_MIN minutes before it. Anchored on the first entry, not chained —
   chained, an evening of snacks every forty minutes is one three-hour meal.
   Returns the anchor (in minutes) of each time given, in the order given;
   null in, null out. */
function sittings(mins){
  const order=mins.map((m,i)=>[m,i]).filter(x=>x[0]!=null).sort((a,b)=>a[0]-b[0]);
  const out=mins.map(()=>null); let anchor=null;
  order.forEach(x=>{if(anchor==null||x[0]-anchor>SITTING_MIN)anchor=x[0];out[x[1]]=anchor});
  return out;
}
function sittingCount(mins){
  const a=sittings(mins).filter(x=>x!=null);
  if(!a.length)return null;
  const seen={};a.forEach(x=>seen[x]=1);return Object.keys(seen).length;
}
function judgeDay(kcal,sits,ref){
  if(!(ref>0))return{ok:true,why:'noref'};
  if(kcal<ref*DAY_LOW)return{ok:false,why:'low'};
  if(sits===1&&kcal<ref*DAY_ONE)return{ok:false,why:'one'};
  return{ok:true,why:null};
}
/* Judge a set of days against a pool. `days` is {date:{kcal,sits}}; `pool`
   is {date:kcal} of everything logged around them. Pure — the import uses it
   to say what it will exclude before anything is written. */
function judgeDays(days,pool){
  const ref=typicalDays(pool), out={};
  Object.keys(days).forEach(d=>{
    const x=days[d], j=judgeDay(x.kcal,x.sits,ref[d]);
    out[d]={ok:j.ok,why:j.why,kcal:Math.round(x.kcal),ref:ref[d]||null,n:x.sits==null?null:x.sits};
  });
  return out;
}
/* Re-judge every imported day in the log. Called after an import and after an
   undo: a new source changes what "a full day nearby" is. The person's own
   word on a day (by:'me') is never touched. Today is neither judged nor part
   of anybody's reference — it is still being eaten. */
function judgeFoodDays(){
  const f=ST.food, t=today(), old=(f.days&&typeof f.days==='object')?f.days:{};
  const tot={}, mins={}, src={};
  f.log.forEach(x=>{
    if(!x||!x.per||x.date>=t)return;
    tot[x.date]=(tot[x.date]||0)+(+x.per.kcal||0)*(+x.g||0)/100;
    (mins[x.date]=mins[x.date]||[]).push(clockMin(x.t));
    if(x.src)src[x.date]=x.src;
  });
  const pool={};
  Object.keys(tot).forEach(d=>{const m=old[d];if(!(m&&m.by==='me'&&!m.ok))pool[d]=tot[d]});
  const days={};
  Object.keys(src).forEach(d=>{if(!(old[d]&&old[d].by==='me'))days[d]={kcal:tot[d],sits:sittingCount(mins[d])}});
  const next=judgeDays(days,pool);
  Object.keys(next).forEach(d=>{next[d].by='rule';next[d].src=src[d]});
  Object.keys(old).forEach(d=>{if(old[d]&&old[d].by==='me'&&tot[d]>0)next[d]=old[d]});
  f.days=next;
  return next;
}
/* Does this day take part in the statistics? The one question every average
   and every count of logged days has to ask. A day with no judgement counts,
   as it always did. One judged by the rule and then changed by hand — a meal
   added, an entry removed — is measured again against the same reference
   instead of being held to a verdict about food that is no longer the food. */
function dayCounted(d,kcal){
  const m=ST.food.days&&ST.food.days[d];
  if(!m)return true;
  if(m.by==='me')return !!m.ok;
  if(kcal==null)kcal=dayTotals(d).kcal;
  if(m.ref>0&&Math.abs(kcal-m.kcal)>1)return kcal>=m.ref*DAY_LOW;
  return !!m.ok;
}
/* The person's word on one day, either way. */
function setDayCounted(d,yes){
  const f=ST.food; if(!f.days||typeof f.days!=='object')f.days={};
  const m=f.days[d]||{kcal:dayTotals(d).kcal,ref:null,n:null,why:null};
  f.days[d]=Object.assign({},m,{ok:!!yes,by:'me'});
  return save();
}
/* Back to the rule's own judgement. */
function clearDayMark(d){
  if(ST.food.days&&ST.food.days[d])delete ST.food.days[d];
  judgeFoodDays();
  return save();
}
/* Days that are in the log and out of the statistics, newest first. The
   totals are added up in one pass: every imported day has a judgement, and
   asking dayTotals() for each walks the whole log once per day. */
function excludedDays(){
  const m=ST.food.days||{}, t=today(), tot={};
  ST.food.log.forEach(x=>{if(x&&x.per&&m[x.date])tot[x.date]=(tot[x.date]||0)+(+x.per.kcal||0)*(+x.g||0)/100});
  return Object.keys(m).filter(d=>d<t&&tot[d]>0&&!dayCounted(d,Math.round(tot[d]))).sort().reverse()
    .map(d=>Object.assign({date:d},m[d],{kcal:Math.round(tot[d])}));
}
/* Delete whole days from the log. Not undoable, and the caller says so. */
function dropFoodDays(dates){
  const D={}; dates.forEach(d=>D[d]=1);
  const before=ST.food.log.length;
  ST.food.log.forEach(function(x){if(D[x.date])dropRec('food',x.id)});
  ST.food.log=ST.food.log.filter(x=>!D[x.date]);
  dates.forEach(d=>{if(ST.food.days)delete ST.food.days[d]});
  judgeFoodDays(); save();
  return{days:dates.length,items:before-ST.food.log.length};
}
