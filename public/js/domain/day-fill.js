/* OVERHUMAN — Fill the rest of the day (Ivan, 21 Dec 2026: «Погоджую, подобається», variant v3)
   What is left of today's calories and protein, made up from the foods the
   person eats anyway: their own diary, never a meal plan. Nothing is written
   until they tap "Add all to diary"; the card only reads.

   The rules (docs/redesign/nutrition-ideas-2026-12-21.md, section 2, and the v3
   notes that replace the older chips, "another set" and "lock"):
     candidates   a food logged on at least 3 different days of the last 28;
                  its usual portion is the median of what was logged, its slot
                  the meal it is eaten in most often (S170).
     when         today only, a target, at least 250 kcal left, a meal ahead
                  that is still empty, not under 18, the target not under the
                  floor of a cut (S170).
     the set      small sets of 1–3 foods per meal ahead, portions ½, 1 or 1½
                  of the usual, in 10 g; protein first (a shortfall counts
                  twice), then calories, then fat and carbohydrate. A set is
                  taken when calories are within ±10 % of what is left and
                  protein is at least 90 % of it. At most 2000 sets of foods
                  are tried, always in the same order (S177).
     the meals    each meal ahead has its share of the calories and protein
                  left, from the person's own split, and no meal goes 30 %
                  over it; every main meal carries a protein food, lent by
                  another main meal when it has none; fruit alone is never a
                  main meal; fruit and a ready dish are never put above their
                  usual portion (S220–S222; 22 Dec: a day whose lunch was 75 %
                  of its calories and whose dinner was fruit).
     a change     the row the person set stays as they set it; if the total
                  leaves the band, the fewest other rows move in 10 g steps
                  within ½–1½ of their usual portion, protein first (S177).
     pairs        a vegetable and the fat it is always cooked in are one row (S170).
     roles        protein, fat, vegetable or carbohydrate by where the calories
                  come from (S170), for "Replace with".
     remove       "Remove for today" puts a food aside for 3 days (S170).
     the pack     "Finish the pack" is offered only for a product whose pack
                  size Open Food Facts gave, when what would be left is a scrap:
                  at most a quarter of the pack and half the usual portion (S178).

   Layer rule: files under domain/ and core/ never touch the DOM. */

/* The span the foods are read from (Ivan, 21 Dec: «якщо дуже мало даних… використовувати всі дані, які є.
   Якщо часто і одне те саме, то можна робити вибірку останній там тиждень»; the person may choose it). */
const DFILL_WINS=[7,14,28];     // @source S179 — the spans Auto tries, shortest first, before all time
const DFILL_WIN_LOGGED=7;       // @source S179 — Auto takes a span only with this many logged days in it
const DFILL_WIN_FOODS=8;        // @source S179 — and this many regular foods
const DFILL_REG_SHARE=0.3;      // @source S179 — a regular food is on 30 % of the span's logged days
const DFILL_REG_MIN=2;          // @source S179 — and on 2 of them at least
const DFILL_WIN_CHOICES=['auto','7','14','28','all'];
const DFILL_MIN_FOODS=6;        // @source S170 — fewer candidates than this: silence
const DFILL_MIN_KCAL=250;       // @source S170 — less left than this: no card
const DFILL_LATE_MIN=30;        // @source S170 — a meal counts as ahead until 30 min after its time
const DFILL_PAIR_SHARE=0.5;     // @source S170 — the fat is logged with the vegetable on half its days
const DFILL_PAIR_DAYS=3;        // @source S170 — and on at least 3 of them
const DFILL_ROLE_P=0.4;         // @source S170 — protein: 40 % of the calories or more
const DFILL_ROLE_F=0.6;         // @source S170 — fat: 60 % of the calories or more
const DFILL_ROLE_VEG=80;        // @source S170 — vegetable or fruit: under 80 kcal per 100 g, carbohydrate first
const DFILL_SKIP_DAYS=3;        // @source S170 — "Remove for today": today and the next two days
const DFILL_PART_P=0.5;         // @source S170 — a partial set is shown only with half the protein left
const DFILL_KCAL_TOL=0.1;       // @source S177 — calories within ±10 % of what is left
const DFILL_P_MIN=0.9;          // @source S177 — protein at least 90 % of what is left
const DFILL_STEPS=[0.5,1,1.5];  // @source S177 — the portions a set is built from, of the usual
const DFILL_MAX_TRIES=2000;     // @source S177 — sets of foods tried, at most
const DFILL_SLOT_MAX=6;         // @source S177 — candidates per meal the search looks at
const DFILL_PER_SLOT=3;         // @source S177 — foods in one meal, at most
const DFILL_STEP_G=10;          // @source S177 — portions and moves are in 10 g
const DFILL_PACK_LEFT=0.25;     // @source S178 — what would be left: at most a quarter of the pack
const DFILL_PACK_PORTION=0.5;   // @source S178 — and at most half the usual portion
const DFILL_MEAL_OVER=0.3;      // @source S220 — a meal may go this far over its share of what is left
const DFILL_MEAL_EVEN=0.25;     // @source S220 — a main meal's weight stays this close to the average main meal's
const DFILL_MEAL_SNACK=0.4;     // @source S220 — a snack with no usual size yet counts as this much of a main meal
const DFILL_BEFORE=300;         // @source S223 — offered from this many minutes before the day's last meal
const DFILL_PF_G=15;            // @source S221 — a protein food: its usual portion brings this much protein
const DFILL_PF_SHARE=0.2;       // @source S221 — and this share of its calories is protein
const DFILL_P_BASE=0.3;         // @source S221 — with little protein left, a surplus is weighed against this share of the calories left
const DFILL_LEND=3;             // @source S221 — foods lent to a meal that has none of that kind, at most
const DFILL_FRUIT_P=0.15;       // @source S222 — a food named after a fruit is one only under this share of protein
const DFILL_FRUIT_F=0.3;        // @source S222 — and this share of fat (an apple pie, a banana protein bar are not)

/* ---------- small arithmetic ---------- */
const dfillR=g=>Math.max(DFILL_STEP_G,Math.round(g/DFILL_STEP_G)*DFILL_STEP_G);
function dfillOf(per,g){const k=g/100;
  return{kcal:macroOr0(per&&per.kcal)*k,p:macroOr0(per&&per.p)*k,c:macroOr0(per&&per.c)*k,f:macroOr0(per&&per.f)*k}}
/* What one row comes to: the food at its grams, and the fat cooked with it. */
function dfillRowTot(r){
  const a=dfillOf(r.per,r.g);
  if(r.pair){const b=dfillOf(r.pair.per,r.g2);a.kcal+=b.kcal;a.p+=b.p;a.c+=b.c;a.f+=b.f}
  return a;
}
function dfillTot(rows){
  const t={kcal:0,p:0,c:0,f:0};
  (rows||[]).forEach(function(r){const x=dfillRowTot(r);t.kcal+=x.kcal;t.p+=x.p;t.c+=x.c;t.f+=x.f});
  return t;
}
/* Within the target: calories ±10 % of what is left, protein at least 90 % of it. */
function dfillInBand(t,L){
  if(Math.abs(t.kcal-L.kcal)>DFILL_KCAL_TOL*L.kcal)return false;
  return!(L.p>0)||t.p>=DFILL_P_MIN*L.p;
}
/* How far a set is from what is left: a protein shortfall counts twice, then
   calories, then a quarter each for carbohydrate and fat; a small cost per
   food so the simpler of two equal sets wins. */
/* A surplus of protein is weighed against 30 % of the calories left when less
   protein than that is left: with the protein nearly eaten, a normal dinner is
   not a mistake (22 Dec: 5 g left made the plan half a tomato and yogurt). */
const dfillPBase=L=>Math.max(L.p,DFILL_P_BASE*L.kcal/4,1);
function dfillPen(t,L,n){
  const lp=t.p<L.p?Math.max(L.p,1):dfillPBase(L), dp=(t.p<L.p?2:1)*Math.abs(t.p-L.p)/lp;
  return dp+Math.abs(t.kcal-L.kcal)/Math.max(L.kcal,1)+
    0.25*(Math.abs(t.c-L.c)/Math.max(Math.abs(L.c),1)+Math.abs(t.f-L.f)/Math.max(Math.abs(L.f),1))+0.01*(n||0);
}

/* ---------- what a food is for ---------- */
function dfillRole(per){
  const p=4*macroOr0(per&&per.p), c=4*macroOr0(per&&per.c), f=9*macroOr0(per&&per.f), e=p+c+f;
  if(!(e>0))return'carb';
  if(p/e>=DFILL_ROLE_P)return'protein';
  if(f/e>=DFILL_ROLE_F)return'fat';
  if(macroOr0(per.kcal)<DFILL_ROLE_VEG&&c>=p&&c>=f)return'veg';
  return'carb';
}

/* What a food is on a plate, by its picture (domain/food-kind.js) and its numbers. A food given a picture of its own
   there is added here too: when the orange stopped borrowing the mandarin's, it stopped being a fruit (22 Dec). */
const DFILL_FRUIT=/^(plum|pomegranate|fig|persimmon|raspberry|currant|gooseberry|cranberry|banana|pineapple|red-apple|tangerine|lemon|grapes|strawberry|cherries|blueberries|pear|peach|watermelon|melon|mango|kiwi-fruit|dried-fruit|dates|raisins|green-apple|orange|lime|grapefruit|pomelo|grapes-green|blackberry|apricot)$/;
const DFILL_READY=/^(hamburger|pizza|taco|burrito|sandwich|sushi|sushi-rolls|shawarma|kebab|stuffed-flatbread|dumpling|varenyky|pelmeni|holubtsi|deruny|nalysnyky|syrnyky|gratin|curry-rice|pot-of-food|borscht|steaming-bowl|salad-[a-z]+|pancakes|waffle|croissant|pie|doughnut|birthday-cake)$/;
/* What is also eaten in the morning: a breakfast with foods of its own is lent only these. */
const DFILL_MORNING=/^(egg|egg-boiled|egg-fried|egg-white|egg-yolk|egg-quail|omelette|mozzarella|ricotta|feta|parmesan|brie|brunost|cheese-slices|kefir|yogurt-cup|cottage-cheese|cheese-wedge|powder-tub|shaker|glass-of-milk|syrnyky)$/;
/* A ready dish is asked of every rule, not of the picture alone: a chicken burger gets a chicken's picture. */
function dfillReady(name){
  const s=foodKindText(name);
  return FOOD_KIND_RULES.some(function(r){return DFILL_READY.test(r[0])&&r[1].test(s)});
}
function dfillPlate(name,per,usual){
  const kind=foodKind(name), p=4*macroOr0(per&&per.p), f=9*macroOr0(per&&per.f), e=p+4*macroOr0(per&&per.c)+f;
  return{fruit:DFILL_FRUIT.test(kind)&&e>0&&p/e<DFILL_FRUIT_P&&f/e<DFILL_FRUIT_F,ready:dfillReady(name),morning:DFILL_MORNING.test(kind),
    prot:e>0&&p/e>=DFILL_PF_SHARE&&macroOr0(per.p)*usual/100>=DFILL_PF_G};
}
const dfillMain=id=>id==='b'||id==='l'||id==='d';

/* ---------- what is left today ---------- */
function dfillRemain(d){
  const g=dayTargets(d), t=dayTotals(d);
  if(!g||!(g.kcal>0))return null;
  return{kcal:g.kcal-t.kcal,p:(+g.p||0)-t.p,c:(+g.c||0)-t.c,f:(+g.f||0)-t.f,goal:g.kcal};
}
/* The meals still ahead: not more than 30 min past, and nothing logged in them yet. */
function dfillSlots(d,now){
  const groups=dayMeals(d), out=[];
  groups.forEach(function(g){
    if(g.none||typeof g.t!=='number')return;
    if(g.t<now-DFILL_LATE_MIN||g.items.length)return;
    out.push({id:g.id,t:g.t,name:g.name||null});
  });
  return out;
}

/* Late enough to speak of the rest of the day: from five hours before its last meal, by the person's own
   meal times (My day), so a morning is never told to finish it. */
function dfillLate(d,now){
  const m=foodMeals(d).filter(function(x){return typeof x.t==='number'});
  return m.length>0&&now>=Math.max.apply(null,m.map(function(x){return x.t}))-DFILL_BEFORE;
}

/* ---------- "Remove for today" ----------
   ST.food.fillSkip = [{k, until}] — a list of ticks (SYNC_PICKS): the whole
   list is one answer, stamped as it changes. A food comes back by itself the
   day after `until`. Reading filters and never writes; the expired ones are
   dropped by the next write. */
function dfillSkips(d){
  const l=ST.food&&Array.isArray(ST.food.fillSkip)?ST.food.fillSkip:[];
  d=d||today();
  return l.filter(function(x){return x&&x.k&&String(x.until||'')>=d});
}
const dfillSkipped=(k,d)=>dfillSkips(d).some(function(x){return x.k===k});
/* The day a food put aside today is offered again. */
const dfillBackOn=d=>addDays(d||today(),DFILL_SKIP_DAYS);
function dfillSkipAdd(k){
  const d=today(), was=(ST.food.fillSkip||[]).slice();
  const keep=dfillSkips(d).filter(function(x){return x.k!==k});
  ST.food.fillSkip=keep.concat([{k:k,until:addDays(d,DFILL_SKIP_DAYS-1)}]);
  save();
  return was;
}
/* Put the list back as it was (the island's Undo), or [] to bring all back. */
function dfillSkipSet(list){ST.food.fillSkip=Array.isArray(list)?list.slice():[];save()}

/* ---------- the candidates ---------- */
function dfillMedian(a){const s=a.slice().sort(function(x,y){return x-y}), n=s.length;return n?(n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2):0}
/* The span the foods come from: the person's choice (ST.settings.fillWin, 'auto' unless chosen), and Auto
   takes the shortest of 7, 14 and 28 days that has DFILL_WIN_LOGGED logged days and DFILL_WIN_FOODS regular
   foods in it, else all time. A food is regular in a span when it is on DFILL_REG_SHARE of its logged days and
   on DFILL_REG_MIN of them at least. Reads only. */
function dfillWinOf(){
  const v=ST.settings&&ST.settings.fillWin;
  return DFILL_WIN_CHOICES.indexOf(v)>=0?v:'auto';
}
function dfillWinSet(v){
  if(DFILL_WIN_CHOICES.indexOf(v)<0)return;
  ST.settings.fillWin=v;DFILL_MEMO=null;save();
}
/* The diary to day d, read once: per food its entries, and the days anything was logged. */
function dfillScan(d){
  const by={}, days={};
  (ST.food.log||[]).forEach(function(e){
    if(!e||foodNameless(e)||e.date>d||!(+e.g>0)||!e.per||!macroKnown(e.per.kcal))return;
    days[e.date]=1;
    (by[foodKey(e)]=by[foodKey(e)]||[]).push(e);
  });
  return{by:by,days:Object.keys(days).sort()};
}
const dfillRegN=logged=>Math.max(DFILL_REG_MIN,DFILL_REG_SHARE*logged);
function dfillSpan(sc,d,w){
  const from=w==='all'?'':addDays(d,-(w-1));
  const logged=sc.days.filter(function(x){return x>=from}).length, need=dfillRegN(logged);
  let foods=0;
  Object.keys(sc.by).forEach(function(k){
    const n={};sc.by[k].forEach(function(e){if(e.date>=from)n[e.date]=1});
    if(Object.keys(n).length>=need-1e-9)foods++;
  });
  return{win:w,from:from,logged:logged,foods:foods};
}
/* Which span, and why: {win, from, logged, foods, auto, total} — total: the logged days of all time. */
function dfillWindow(d,sc){
  sc=sc||dfillScan(d);
  const ch=dfillWinOf(), total=sc.days.length;
  if(ch!=='auto')return Object.assign(dfillSpan(sc,d,ch==='all'?'all':+ch),{auto:false,total:total});
  for(const w of DFILL_WINS){
    const s=dfillSpan(sc,d,w);
    if(s.logged>=DFILL_WIN_LOGGED&&s.foods>=DFILL_WIN_FOODS)return Object.assign(s,{auto:true,total:total});
  }
  return Object.assign(dfillSpan(sc,d,'all'),{auto:true,total:total});
}
/* Where the foods come from (Ivan, 21 Dec: «більше треба, щоб туди йшло і favorites, і продукти, які я
   використовую, в принципі, дуже часто»): the person's favourites, and the foods regular in the span
   (dfillWindow). Their usual amount and meal are those of the span; a favourite not in it takes those of its
   whole history, and one never logged its saved amount and the next meal ahead (`first`). In a meal they are
   tried favourite first, then by the days logged in the span, then the most recent (dfillRank). */
function dfillCands(d,first){
  const sc=dfillScan(d), W=dfillWindow(d,sc), from=W.from, need=dfillRegN(W.logged), mealsOf={};
  const mealOn=function(e){
    const ms=mealsOf[e.date]||(mealsOf[e.date]=foodMeals(e.date));
    return mealOfEntry(e,ms);
  };
  const fav={};
  (Array.isArray(ST.food.fav)?ST.food.fav:[]).forEach(function(x){if(x&&x.per&&macroKnown(x.per.kcal))fav[foodKey(x)]=x});
  const top=function(o){let slot=null,best=-1;Object.keys(o).sort().forEach(function(s){if(o[s]>best){best=o[s];slot=s}});return slot};
  const out=[];
  Object.keys(sc.by).sort().forEach(function(k){
    const all=sc.by[k], inW=all.filter(function(e){return e.date>=from}), f=!!fav[k];
    const dw={};inW.forEach(function(e){dw[e.date]=1});
    const days=Object.keys(dw).length;
    if(!f&&days<need-1e-9)return;
    const src=inW.length?inW:all, slots={}, meals={};
    let last=null;
    src.forEach(function(e){
      const m=mealOn(e);
      if(m){slots[m]=(slots[m]||0)+1;(meals[e.date]=meals[e.date]||{})[m]=1}
      if(!last||e.date>last.date||(e.date===last.date&&(e.t||0)>=(last.t||0)))last=e;
    });
    out.push({k:k,name:last.name,per:last.per,code:last.code||null,nut:last.nut||null,usual:dfillR(dfillMedian(src.map(function(e){return+e.g}))),
      slot:top(slots)||first||null,days:days,fav:f,lastD:last.date,role:dfillRole(last.per),meals:meals,pair:null});
  });
  Object.keys(fav).sort().forEach(function(k){
    const x=fav[k];
    if(sc.by[k]||!(+x.g>0)||!first)return;
    out.push({k:k,name:x.name,per:x.per,code:x.code||null,nut:x.nut||null,usual:dfillR(+x.g),
      slot:first,days:0,fav:true,lastD:'',role:dfillRole(x.per),meals:{},pair:null});
  });
  /* A vegetable and the fat it is cooked in, logged in the same meal on at
     least half the vegetable's days (and 3 of them), are one row. */
  out.forEach(function(a){
    if(a.role!=='veg')return;
    let best=null,bn=0;
    out.forEach(function(b){
      if(b.role!=='fat')return;
      let n=0;
      Object.keys(a.meals).forEach(function(day){const bm=b.meals[day];if(!bm)return;
        if(Object.keys(a.meals[day]).some(function(m){return bm[m]}))n++});
      if(n>bn){bn=n;best=b}
    });
    const ad=Object.keys(a.meals).length;
    if(best&&bn>=DFILL_PAIR_DAYS&&bn>=DFILL_PAIR_SHARE*ad)a.pair=best;
  });
  out.forEach(function(c){c.is=dfillPlate(c.name,c.per,c.usual)});
  return out;
}

/* ---------- the share of each meal ----------
   Which part of what is left each meal ahead should bring: by what the meal
   usually comes to in the span (the median of the days it was logged), a main
   meal kept within 25 % of the average main meal so that a week of huge
   lunches does not plan another. A meal with no usual size yet counts as an
   average main meal (a snack as 0.4 of one); a meal the person does not eat
   — a week logged, it on fewer than 30 % of the days, no food of its own —
   has no share. Returns {id: share}, summing to 1 over the meals planned. */
function dfillShares(d,slots,cands){
  const sc=dfillScan(d), W=dfillWindow(d,sc), by={}, msOf={}, w={};
  Object.keys(sc.by).forEach(function(k){sc.by[k].forEach(function(e){
    if(e.date<W.from||e.date===d)return;
    const m=mealOfEntry(e,msOf[e.date]||(msOf[e.date]=foodMeals(e.date)));if(!m)return;
    const x=by[m]=by[m]||{};x[e.date]=(x[e.date]||0)+macroOr0(e.per.kcal)*e.g/100;
  })});
  slots.forEach(function(s){
    const v=Object.values(by[s.id]||{});
    if(v.length>=dfillRegN(W.logged)-1e-9)w[s.id]=dfillMedian(v);
    else if(W.logged>=DFILL_WIN_LOGGED&&!cands.some(function(c){return c.slot===s.id}))w[s.id]=0;
    else w[s.id]=null;
  });
  const known=function(main){return slots.filter(function(s){return w[s.id]>0&&(!main||dfillMain(s.id))}).map(function(s){return w[s.id]})};
  const mains=known(true), all=known(false);
  const mean=mains.length?mains.reduce(function(a,b){return a+b},0)/mains.length:all.length?Math.max.apply(null,all):1;
  let sum=0;
  slots.forEach(function(s){
    if(w[s.id]==null)w[s.id]=dfillMain(s.id)?mean:mean*DFILL_MEAL_SNACK;
    else if(w[s.id]>0&&dfillMain(s.id))w[s.id]=Math.min(mean*(1+DFILL_MEAL_EVEN),Math.max(mean*(1-DFILL_MEAL_EVEN),w[s.id]));
    sum+=w[s.id];
  });
  const out={};
  slots.forEach(function(s){out[s.id]=sum>0?w[s.id]/sum:1/slots.length});
  return out;
}
/* The protein goes evenly between the main meals ahead, whatever their size;
   a snack brings its share. */
function dfillPShares(share){
  const m=Object.keys(share).filter(function(id){return dfillMain(id)&&share[id]>0}), out=Object.assign({},share);
  const sum=m.reduce(function(a,id){return a+share[id]},0);
  m.forEach(function(id){out[id]=sum/m.length});
  return out;
}
/* The most a meal may come to: its share and 30 % on top, but a meal as small
   as the card's own 250 kcal is never too big. */
function dfillLimits(share,L){
  const out={};
  Object.keys(share).forEach(function(id){out[id]=Math.max(DFILL_MIN_KCAL,(1+DFILL_MEAL_OVER)*share[id]*L.kcal)});
  return out;
}

/* ---------- which foods a meal is offered ----------
   Its own (the meal they are eaten in most), then what other main meals lend
   it: a protein food when it has none, and, between lunch and dinner, a side
   when it has none. A breakfast with foods of its own is lent only what is
   eaten in the morning (eggs, dairy, protein powder). */
function dfillOffer(cands,id,skip){
  const own=cands.filter(function(c){return c.slot===id&&!skip[c.k]}).sort(dfillRank)
    /* a fat that is always cooked into a vegetable is not offered on its own */
    .filter(function(c){return!(c.role==='fat'&&cands.some(function(a){return a.pair&&a.pair.k===c.k}))});
  let lent=[];
  if(dfillMain(id)){
    const big=x=>x==='l'||x==='d', meal=own.some(function(c){return!c.is.fruit});
    const side=c=>(c.role==='carb'||c.role==='veg')&&!c.is.fruit&&!c.is.ready&&!c.is.prot;
    const from=function(ok){return cands.filter(function(c){return c.slot!==id&&!skip[c.k]&&ok(c)})
      .sort(function(a,b){return(big(b.slot)?1:0)-(big(a.slot)?1:0)||dfillRank(a,b)}).slice(0,DFILL_LEND)};
    if(!own.some(function(c){return c.is.prot}))
      lent=from(function(c){return c.is.prot&&(id==='b'&&meal?c.is.morning:dfillMain(c.slot))});
    if(big(id)&&!own.some(side))lent=lent.concat(from(function(c){return side(c)&&big(c.slot)}));
  }
  return{own:own,lent:lent};
}

/* ---------- the search ---------- */
/* Subsets of 1..max of a list, smallest first, in order. */
function dfillSubsets(list,max){
  const out=[];
  for(let n=1;n<=Math.min(max,list.length);n++){
    (function rec(start,acc){
      if(acc.length===n){out.push(acc.slice());return}
      for(let i=start;i<list.length;i++){acc.push(list[i]);rec(i+1,acc);acc.pop()}
    })(0,[]);
  }
  return out;
}
/* Rows of a set: one food (and its fat) at a share of its usual portion. */
function dfillRow(c,slot,m){
  return{k:c.k,name:c.name,per:c.per,code:c.code,nut:c.nut,usual:c.usual,role:c.role,slot:slot,fav:!!c.fav,
    g:dfillR(c.usual*m),whole:!!(c.is&&(c.is.fruit||c.is.ready)),prot:!!(c.is&&c.is.prot),pair:c.pair?{k:c.pair.k,name:c.pair.name,per:c.pair.per,code:c.pair.code,nut:c.pair.nut,usual:c.pair.usual}:null,
    g2:c.pair?c.pair.usual:0};
}
/* The portions a food may take: fruit and a ready dish never above the usual one. */
const dfillStepsOf=c=>c.is&&(c.is.fruit||c.is.ready)?DFILL_STEPS.filter(function(m){return m<=1}):DFILL_STEPS;
function dfillUnit(c,m){
  const g=dfillR(c.usual*m), a=dfillOf(c.per,g);
  if(c.pair){const b=dfillOf(c.pair.per,c.pair.usual);a.kcal+=b.kcal;a.p+=b.p;a.c+=b.c;a.f+=b.f}
  return a;
}
/* The portions of one set of foods: start at the usual one, then twice over
   each food try its other steps and keep what comes closest. How close: the
   day (dfillPen), and for each meal how far it is from its share of the
   calories and of the protein, each counted half. A meal over its limit costs
   more than anything else, so it is left only when no portion helps.
   Sums of numbers while it looks; rows only for the answer.
   G: {L, ids, share, pshare, lim} — the meals this set is judged on. */
function dfillFit(items,G){
  const S=G.ids.length, L=G.L, lk=Math.max(L.kcal,1), lp=dfillPBase(L), at=[];
  const si=items.map(function(x){return G.ids.indexOf(x.slot)});
  const opt=items.map(function(x,i){const st=dfillStepsOf(x.c);at[i]=st.indexOf(1);return x.c.u||st.map(function(m){return dfillUnit(x.c,m)})});
  const mk=new Array(S).fill(0), mp=new Array(S).fill(0), tot={kcal:0,p:0,c:0,f:0};
  const add=function(i,j,q){const u=opt[i][j];mk[si[i]]+=q*u.kcal;mp[si[i]]+=q*u.p;tot.kcal+=q*u.kcal;tot.p+=q*u.p;tot.c+=q*u.c;tot.f+=q*u.f};
  items.forEach(function(x,i){add(i,at[i],1)});
  const isOver=s=>mk[s]>G.lim[G.ids[s]]+1e-6;
  const cost=function(){
    let x=dfillPen(tot,L,items.length);
    /* outside the band costs on top, so a set that can be within the target is not left just outside it */
    if(S>1)x+=3*(Math.max(0,Math.abs(tot.kcal-L.kcal)/lk-DFILL_KCAL_TOL)+(L.p>0?Math.max(0,DFILL_P_MIN-tot.p/L.p):0));
    for(let s=0;s<S;s++){
      const id=G.ids[s];
      if(S>1)x+=0.5*(Math.abs(mk[s]-G.share[id]*L.kcal)/lk+Math.abs(mp[s]-G.pshare[id]*L.p)/lp);
      if(isOver(s))x+=10*(1+(mk[s]-G.lim[G.ids[s]])/lk);
    }
    return x;
  };
  let pen=cost();
  for(let pass=0;pass<2;pass++){
    let moved=false;
    for(let i=0;i<items.length;i++)for(let j=0;j<opt[i].length;j++){
      if(j===at[i])continue;
      const was=at[i];add(i,was,-1);add(i,j,1);
      const p=cost();
      if(p<pen-1e-12){pen=p;at[i]=j;moved=true}else{add(i,j,-1);add(i,was,1)}
    }
    if(!moved)break;
  }
  const meals={};G.ids.forEach(function(id,s){meals[id]={kcal:mk[s],p:mp[s]}});
  return{rows:null,items:items,at:at,pen:pen,tot:tot,meals:meals,over:G.ids.some(function(id,s){return isOver(s)})};
}
const dfillFitRows=fit=>fit.items.map(function(x,i){return dfillRow(x.c,x.slot,dfillStepsOf(x.c)[fit.at[i]])});
/* The order foods are tried in a meal: favourite first, then the days logged, then the most recent. */
function dfillRank(a,b){
  return (b.fav?1:0)-(a.fav?1:0)||b.days-a.days||(a.lastD<b.lastD?1:a.lastD>b.lastD?-1:0)||(a.k<b.k?-1:a.k>b.k?1:0);
}
/* The search is the one costly step and a draw asks for it on every render:
   the last answer is kept against everything it was computed from. */
let DFILL_MEMO=null;
function dfillSearch(cands,slots,L,skip,share){
  const key=JSON.stringify([share,slots.map(function(s){return s.id+'@'+s.t}),[L.kcal,L.p,L.c,L.f],Object.keys(skip).sort(),
    cands.map(function(c){return[c.k,c.usual,c.slot,c.days,c.fav,c.lastD,c.role,c.per.kcal,c.per.p,c.per.c,c.per.f,c.pair&&c.pair.k]})]);
  if(DFILL_MEMO&&DFILL_MEMO.key===key)return DFILL_MEMO.val;
  const val=dfillSearchRun(cands,slots,L,skip,share);
  DFILL_MEMO={key:key,val:val};
  return val;
}
/* Meal by meal first, then the day. For each meal its sets of 1–3 foods are
   fitted to its own share and the best few kept — the best set of every protein
   food first, so that one food wanted by two meals leaves both a second choice;
   how few is what keeps the day under DFILL_MAX_TRIES. Then every day made of
   those sets is fitted whole. A food is in the day once.
   best: in the band, no meal over its limit, no lunch or dinner without
   protein (a breakfast without it only when nothing better is found).
   part: the closest day when there is none, never with a meal over its limit. */
function dfillSearchRun(cands,slots,L,skip,share){
  const lim=dfillLimits(share,L), pshare=dfillPShares(share), planned=slots.filter(function(s){return share[s.id]>0}), used=[], per=[], needs=[];
  planned.forEach(function(s){
    const of=dfillOffer(cands,s.id,skip), own=of.own.slice(0,DFILL_SLOT_MAX), main=dfillMain(s.id), h=share[s.id];
    if(!own.some(function(c){return c.is.prot})){const p=of.own.find(function(c){return c.is.prot});if(p)own[own.length-1]=p}
    const list=own.concat(of.lent).map(function(c){const x=Object.assign({},c,skip[c.pair&&c.pair.k]?{pair:null}:null);
      x.u=dfillStepsOf(x).map(function(m){return dfillUnit(x,m)});return x});   // what each portion comes to, worked out once
    const G={L:{kcal:h*L.kcal,p:pshare[s.id]*L.p,c:h*L.c,f:h*L.f},ids:[s.id],lim:lim};   // one meal: only its own day
    if(main)needs.push(s.id);
    const fits=dfillSubsets(list,DFILL_PER_SLOT)
      .filter(function(sub){return!main||sub.some(function(c){return!c.is.fruit})})
      .map(function(sub,i){return{sub:sub,i:i,prot:sub.filter(function(c){return c.is.prot}).map(function(c){return c.k}).join('|'),
        fit:dfillFit(sub.map(function(c){return{c:c,slot:s.id}}),G)}})
      .filter(function(x){return!x.fit.over})
      .sort(function(a,b){return a.fit.pen-b.fit.pen||a.i-b.i});
    if(!fits.length)return;
    const seen={}, first=[], rest=[];
    fits.forEach(function(x){if(seen[x.prot])rest.push(x);else{seen[x.prot]=1;first.push(x)}});
    used.push(s);per.push(first.concat(rest).map(function(x){return x.sub}));
  });
  if(!per.length)return{best:null,part:null,tries:0,slots:[],share:share,lim:lim,needs:needs};
  const keep=Math.max(1,Math.floor(Math.pow(DFILL_MAX_TRIES,1/per.length)+1e-9));
  const G={L:L,ids:used.map(function(s){return s.id}),share:share,pshare:pshare,lim:lim};
  /* a main meal with a share and nothing to put in it: the day cannot be whole */
  const bare=planned.some(function(s){return dfillMain(s.id)&&used.indexOf(s)<0});
  let best=null, part=null, tries=0;
  (function rec(i,items,has){
    if(i===per.length){
      tries++;
      const fit=dfillFit(items,G);
      if(fit.over)return;
      const lack=needs.filter(function(id){return dfillLacks(fit,id,pshare[id]*L.p)}).length;
      fit.pen+=lack;
      const short=needs.some(function(id){return !(fit.meals[id]&&fit.meals[id].kcal>0)||(id!=='b'&&dfillLacks(fit,id,pshare[id]*L.p))});   // a breakfast may go without
      if(!short&&!bare&&dfillInBand(fit.tot,L)){if(!best||fit.pen<best.pen-1e-12)best=fit}
      /* a partial day is offered from half the protein left: a set that reaches it goes before one that is only closer */
      else if(fit.tot.kcal<=(1+DFILL_KCAL_TOL)*L.kcal){
        fit.half=fit.tot.p>=DFILL_PART_P*L.p;
        if(!part||(fit.half&&!part.half)||(fit.half===part.half&&fit.pen<part.pen-1e-12))part=fit;
      }
      return;
    }
    /* the first `keep` sets that use nothing an earlier meal took; with none, the meal stays empty and the day is a partial one */
    let n=0;
    for(const sub of per[i]){
      if(n>=keep)break;
      if(sub.some(function(c){return has[c.k]}))continue;
      n++;
      const h=Object.assign({},has);sub.forEach(function(c){h[c.k]=1});
      rec(i+1,items.concat(sub.map(function(c){return{c:c,slot:used[i].id}})),h);
    }
    if(!n)rec(i+1,items,has);
  })(0,[],{});
  if(best)best.rows=dfillFitRows(best);
  if(part)part.rows=dfillFitRows(part);
  return{best:best,part:part,tries:tries,slots:used,share:share,lim:lim,needs:needs};
}
/* A main meal without protein: no protein food in it, and what the rest brings is under 90 % of its part. */
const dfillLacks=(fit,id,of)=>!fit.items.some(function(x){return x.slot===id&&x.c.is.prot})&&fit.meals[id]&&fit.meals[id].p<DFILL_P_MIN*of;
/* What a partial day is missing, and where: the meal furthest under its share
   of the protein (of the calories, when the protein is there), a meal left
   empty or a main meal with no protein food first. {slot, by:'p'|'kcal', has, of}. */
function dfillGap(rows,s,slots,L){
  const m={}, tot=dfillTot(rows), ps=dfillPShares(s.share);
  rows.forEach(function(r){const x=dfillRowTot(r), y=m[r.slot]=m[r.slot]||{kcal:0,p:0,prot:false};y.kcal+=x.kcal;y.p+=x.p;y.prot=y.prot||!!r.prot});
  const lacks=function(id){return id!=='b'&&s.needs.indexOf(id)>=0&&m[id]&&!m[id].prot&&m[id].p<DFILL_P_MIN*ps[id]*L.p};
  const by=tot.p<DFILL_P_MIN*L.p||s.needs.some(lacks)?'p':'kcal';
  let best=null;
  slots.forEach(function(x){
    if(!(s.share[x.id]>0))return;
    const of=(by==='p'?ps:s.share)[x.id]*L[by], has=m[x.id]?m[x.id][by]:0;
    const v=(of-has)+(!m[x.id]&&dfillMain(x.id)?2:lacks(x.id)?1:0)*L[by];
    if(!best||v>best.v+1e-9)best={slot:x.id,by:by,has:has,of:of,v:v};
  });
  return best;
}

/* ---------- a row the person changed ----------
   The rows in `fixed` stay as set. In the band: nothing else moves. Out of it:
   the fewest other rows move, 10 g at a time within ½–1½ of their usual
   portion — a protein row first when protein is short, else a carbohydrate or
   fat row, the same meal first — to the amount closest to what is left.
   Returns the rows, what moved ({k: grams before}) and whether it fits. */
function dfillOpts(r){
  const lo=dfillR(r.usual*DFILL_STEPS[0]), hi=dfillR(r.usual*(r.whole?1:DFILL_STEPS[DFILL_STEPS.length-1])), out=[];
  for(let g=lo;g<=hi;g+=DFILL_STEP_G)if(g!==r.g)out.push(g);
  return out;
}
function dfillAdjust(rows,fixed,L,near,lim){
  rows=rows.map(function(r){return Object.assign({},r)});
  const t0=dfillTot(rows);
  if(dfillInBand(t0,L))return{rows:rows,moved:{},ok:true};
  const short=L.p>0&&t0.p<DFILL_P_MIN*L.p;
  const metric=function(t){return short?Math.abs(t.p-L.p)+Math.abs(t.kcal-L.kcal)/1e4:Math.abs(t.kcal-L.kcal)};
  const free=rows.map(function(r,i){return i}).filter(function(i){return!fixed[rows[i].k]});
  const want=function(i){return short?rows[i].role==='protein':(rows[i].role==='carb'||rows[i].role==='fat')};
  const same=function(i){return near?rows[i].slot===near:true};
  const groups=[free.filter(function(i){return want(i)&&same(i)}),free.filter(function(i){return want(i)&&!same(i)}),
    free.filter(function(i){return!want(i)&&same(i)}),free.filter(function(i){return!want(i)&&!same(i)})];
  /* No row moves up in a meal that this would take over its limit (`lim`). */
  const inMeal={};rows.forEach(function(r){inMeal[r.slot]=(inMeal[r.slot]||0)+dfillRowTot(r).kcal});
  const over=function(i,g,extra){
    if(!lim||!(lim[rows[i].slot]>0)||g<=rows[i].g)return false;
    return inMeal[rows[i].slot]+(extra||0)+macroOr0(rows[i].per.kcal)*(g-rows[i].g)/100>lim[rows[i].slot]+1e-6;
  };
  const tryRow=function(i,base,extra){
    let best=null;
    dfillOpts(rows[i]).forEach(function(g){
      if(over(i,g,extra))return;
      const d=dfillOf(rows[i].per,g), o=dfillOf(rows[i].per,rows[i].g);
      const t={kcal:base.kcal-o.kcal+d.kcal,p:base.p-o.p+d.p,c:base.c-o.c+d.c,f:base.f-o.f+d.f};
      if(!dfillInBand(t,L))return;
      const m=metric(t);
      if(!best||m<best.m-1e-9)best={i:i,g:g,m:m};
    });
    return best;
  };
  for(const grp of groups){
    let best=null;
    grp.forEach(function(i){const b=tryRow(i,t0);if(b&&(!best||b.m<best.m-1e-9))best=b});
    if(best){const was=rows[best.i].g;rows[best.i].g=best.g;const mv={};mv[rows[best.i].k]=was;return{rows:rows,moved:mv,ok:true}}
  }
  /* Two rows, when one is not enough. */
  const order=[].concat.apply([],groups);
  let best=null;
  for(let a=0;a<order.length;a++)for(let b=a+1;b<order.length;b++){
    const i=order[a], j=order[b], oi=dfillOf(rows[i].per,rows[i].g);
    dfillOpts(rows[i]).concat([rows[i].g]).forEach(function(gi){
      const di=dfillOf(rows[i].per,gi);
      const base={kcal:t0.kcal-oi.kcal+di.kcal,p:t0.p-oi.p+di.p,c:t0.c-oi.c+di.c,f:t0.f-oi.f+di.f};
      if(gi===rows[i].g||over(i,gi))return;
      const bj=tryRow(j,base,rows[i].slot===rows[j].slot?di.kcal-oi.kcal:0);
      if(bj&&(!best||bj.m<best.m-1e-9))best={i:i,gi:gi,j:j,gj:bj.g,m:bj.m};
    });
  }
  if(best){
    const mv={};mv[rows[best.i].k]=rows[best.i].g;mv[rows[best.j].k]=rows[best.j].g;
    rows[best.i].g=best.gi;rows[best.j].g=best.gj;
    return{rows:rows,moved:mv,ok:true};
  }
  return{rows:rows,moved:{},ok:false};
}

/* ---------- the person's own amounts for today ----------
   View choices (core/view.js), one per food, named after the food and holding
   the day they belong to, so tomorrow starts clean:
     'fill.g.<food key>'  → 'YYYY-MM-DD|130'      grams the person set
     'fill.sw.<food key>' → 'YYYY-MM-DD|<id>'     replaced with another food */
const dfillHash=s=>{let h=5381;s=String(s);for(let i=0;i<s.length;i++)h=((h*33)^s.charCodeAt(i))>>>0;return h.toString(36)};
function dfillViewDay(prefix,d){
  const v=typeof viewAll==='function'?viewAll():null, out={};
  if(!v)return out;
  Object.keys(v).forEach(function(key){
    if(key.indexOf(prefix)!==0)return;
    const m=/^(\d{4}-\d{2}-\d{2})\|(.+)$/.exec(String(v[key]));
    if(m&&m[1]===d)out[key.slice(prefix.length)]=m[2];
  });
  return out;
}
function dfillFixed(d){
  const raw=dfillViewDay('fill.g.',d||today()), out={};
  Object.keys(raw).forEach(function(k){const g=+raw[k];if(g>0&&g<=FOOD_MAX_G)out[k]=g});
  return out;
}
const dfillSwapsOf=d=>dfillViewDay('fill.sw.',d||today());
/* The food changed last: its meal is the first place the others move in. */
const dfillLast=d=>{const v=viewOf('fill.last','');const m=/^(\d{4}-\d{2}-\d{2})\|(.+)$/.exec(v);return m&&m[1]===(d||today())?m[2]:null};
function dfillSetGrams(k,g){viewSet('fill.last',today()+'|'+dfillHash(k));return viewSet('fill.g.'+k,today()+'|'+Math.round(g))}
/* A row set on its wheel(s): the fat of a pair first, so the food itself is the one changed last. */
function dfillSetRow(k,g,pk,g2){if(pk&&g2>0)viewSet('fill.g.'+pk,today()+'|'+Math.round(g2));return dfillSetGrams(k,g)}
function dfillSetSwap(k,k2){viewSet('fill.last',today()+'|'+dfillHash(k2));return viewSet('fill.sw.'+k,today()+'|'+dfillHash(k2))}

/* ---------- the card's whole answer ----------
   null: no card (silence). state 'ok': rows, totals, in the band or not.
   state 'off': no set fits — why, and the best partial one when it brings at
   least half the protein. o.now (minutes) for tests; o.moving: the food the
   person just changed (its meal moves first). */
function dfillPlan(d,o){
  o=o||{};
  d=d||today();
  if(d!==today())return null;
  if(typeof ageMinorNow==='function'&&ageMinorNow())return null;
  const L=dfillRemain(d);
  if(!L||L.kcal<DFILL_MIN_KCAL)return null;
  const floor=typeof dayFloor==='function'?dayFloor():0;
  if(floor>0&&L.goal<floor)return null;
  const now=o.now!=null?o.now:minsNow();
  const slots=dfillSlots(d,now);
  if(!slots.length)return null;
  const cands=dfillCands(d,slots[0].id);
  if(cands.length<DFILL_MIN_FOODS)return null;
  const skips=dfillSkips(d), skip={};
  skips.forEach(function(x){skip[x.k]=1});
  const s=dfillSearch(cands,slots,L,skip,dfillShares(d,slots,cands));
  if(!s.slots.length)return null;
  let base=s.best?s.best.rows:null, why=null;
  if(!s.best){
    why=skips.length?'skip':s.slots.length===1?'one':'protein';
    base=s.part&&L.p>0&&s.part.tot.p>=DFILL_PART_P*L.p?s.part.rows:null;
    if(!base&&!skips.length)return null;
    if(!base)base=[];
  }
  /* What the person changed: a food replaced, then their grams — in a partial set as well. */
  let rows=base.map(function(r){return Object.assign({},r)});
  const sw=dfillSwapsOf(d), fixed=Object.assign(dfillFixed(d),o.over||{}), mine={};
  rows=rows.map(function(r){
    const h=sw[r.k]; if(!h)return r;
    const of=dfillOffer(cands,r.slot,skip);
    const c=of.own.concat(of.lent).find(function(x){return dfillHash(x.k)===h&&!rows.some(function(y){return y.k===x.k})});
    if(!c)return r;
    const n=dfillRow(c,r.slot,1);n.was=r.name;n.wasK=r.k;mine[n.k]=1;return n;
  });
  rows.forEach(function(r){
    if(fixed[r.k]){r.g=fixed[r.k];mine[r.k]=1}
    if(r.pair&&fixed[r.pair.k]){r.g2=fixed[r.pair.k];mine[r.k]=1}
  });
  let moved={}, ok=dfillInBand(dfillTot(rows),L);
  if(!ok&&Object.keys(mine).length){
    const mk=o.moving||dfillLast(d), mr=mk?rows.find(function(r){return r.k===mk||dfillHash(r.k)===mk}):null;
    const a=dfillAdjust(rows,mine,L,mr?mr.slot:null,s.lim);
    rows=a.rows;moved=a.moved;ok=a.ok;
  }
  /* A partial set the person's own change brought within the target is a whole one. */
  if(why&&!(ok&&Object.keys(mine).length))
    return{state:'off',why:why,rows:rows,gap:rows.length?dfillGap(rows,s,slots,L):null,share:s.share,lim:s.lim,L:L,tot:dfillTot(rows),ok:false,skips:skips.length,slots:s.slots,moved:moved,mine:mine};
  return{state:'ok',rows:rows,share:s.share,lim:s.lim,L:L,tot:dfillTot(rows),ok:ok,skips:skips.length,slots:s.slots,moved:moved,mine:mine,tries:s.tries};
}
/* The same plan with one row at other grams, for the live line under the
   wheel: what it changes and what else would move. Writes nothing; the plan
   drawn after Done is the same computation with the grams stored. */
function dfillPreview(k,g,g2){
  const plan=dfillPlan(today()); if(!plan||!plan.rows.length)return null;
  const r=plan.rows.find(function(x){return x.k===k}); if(!r)return null;
  const over={};over[k]=g; if(r.pair&&g2!=null)over[r.pair.k]=g2;
  const p=dfillPlan(today(),{over:over,moving:k}); if(!p)return null;
  const r2=p.rows.find(function(x){return x.k===k}), a=dfillRowTot(r), b=dfillRowTot(r2);
  return{plan:p,from:r.g,from2:r.g2,d:{kcal:b.kcal-a.kcal,p:b.p-a.p},before:plan};
}

/* ---------- "Replace with" ----------
   Up to 3 foods of the same role that the meal is offered, not in the set and
   not put aside, best for the whole set first (at their usual portion). */
function dfillSwaps(plan,k){
  const r=plan.rows.find(function(x){return x.k===k}); if(!r)return[];
  const skip={};dfillSkips().forEach(function(x){skip[x.k]=1});
  const ahead=dfillSlots(today(),minsNow());
  const of=dfillOffer(dfillCands(today(),ahead[0]&&ahead[0].id),r.slot,skip);
  return of.own.concat(of.lent).filter(function(c){
    return c.role===r.role&&c.k!==k&&!plan.rows.some(function(y){return y.k===c.k})})
    .map(function(c){
      const n=dfillRow(c,r.slot,1), rows=plan.rows.map(function(y){return y.k===k?n:y});
      return{c:c,row:n,pen:dfillPen(dfillTot(rows),plan.L,rows.length)};
    })
    .sort(function(a,b){return a.pen-b.pen||(a.c.k<b.c.k?-1:1)}).slice(0,3);
}

/* ---------- "Finish the pack" ----------
   Only a product whose pack size Open Food Facts gave (food.pack, kept with
   the food in recents, favourites and own foods) and that has been logged
   since: what is left is the pack less what was logged since the current
   pack was started; a new pack starts when the running total reaches the
   size. Offered when what would be left after the row is a scrap. */
function dfillPackG(s){
  const m=/^\s*(\d+(?:[.,]\d+)?)\s*(kg|g|gr|l|dl|cl|ml)\.?\s*$/i.exec(String(s||''));
  if(!m)return 0;
  const v=parseFloat(m[1].replace(',','.')), u=m[2].toLowerCase();
  return Math.round(v*(u==='kg'||u==='l'?1000:u==='dl'?100:u==='cl'?10:1));
}
function dfillPackOf(code){
  const k=codeKey(code); if(k.length<6)return 0;
  const f=ST.food||{};
  for(const l of [f.custom,f.fav,f.recent]){
    const x=(l||[]).find(function(y){return y&&y.code&&codeKey(y.code)===k&&y.pack});
    if(x){const g=dfillPackG(x.pack);if(g>0)return g}
  }
  return 0;
}
function dfillPack(plan,k){
  const r=plan&&plan.rows.find(function(x){return x.k===k}); if(!r||!r.code)return null;
  const pack=dfillPackOf(r.code); if(!(pack>0))return null;
  const ck=codeKey(r.code), d=today();
  const log=(ST.food.log||[]).filter(function(e){return e&&e.code&&codeKey(e.code)===ck&&e.date<=d&&+e.g>0})
    .sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:(a.t||0)-(b.t||0)});
  let run=0, since=null;
  log.forEach(function(e){
    if(run===0)since=e.date;
    run+=+e.g;
    while(run>=pack){run-=pack;since=run>0?e.date:null}
  });
  if(!since||!(run>0))return null;
  const left=pack-run;
  if(r.g>=left){
    if(Math.round(r.g)!==Math.round(left))return null;
    return{done:true,pack:pack,left:left,since:since};
  }
  const rest=left-r.g, add=dfillOf(r.per,rest), tot={kcal:plan.tot.kcal+add.kcal,p:plan.tot.p+add.p};
  if(!(rest>0)||rest>DFILL_PACK_LEFT*pack||rest>DFILL_PACK_PORTION*r.usual)return null;
  if(tot.kcal>(1+DFILL_KCAL_TOL)*plan.L.kcal)return null;
  return{done:false,pack:pack,left:left,rest:rest,since:since,add:add,tot:tot,ok:dfillInBand({kcal:tot.kcal,p:tot.p,c:0,f:0},plan.L)};
}

/* ---------- "Add all to diary" ----------
   The entries the set becomes: ordinary diary entries at the time of their
   meal (a pair is two). The screen hands each to addFood(). */
function dfillEntries(plan){
  const byId={};(plan.slots||[]).forEach(function(s){byId[s.id]=s});
  const out=[];
  plan.rows.forEach(function(r){
    const s=byId[r.slot]; if(!s)return;
    out.push({date:today(),t:s.t,mid:s.id,name:r.name,g:r.g,per:r.per,code:r.code||null,nut:r.nut||null});
    if(r.pair&&r.g2>0)out.push({date:today(),t:s.t,mid:s.id,name:r.pair.name,g:r.g2,per:r.pair.per,code:r.pair.code||null,nut:r.pair.nut||null});
  });
  return out;
}
