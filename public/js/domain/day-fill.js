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
function dfillPen(t,L,n){
  const lp=Math.max(L.p,1), dp=(t.p<L.p?2:1)*Math.abs(t.p-L.p)/lp;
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
  return out;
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
    g:dfillR(c.usual*m),pair:c.pair?{k:c.pair.k,name:c.pair.name,per:c.pair.per,code:c.pair.code,nut:c.pair.nut,usual:c.pair.usual}:null,
    g2:c.pair?c.pair.usual:0};
}
/* The portions of one set of foods: start at the usual one, then twice over
   each food try ½, 1 and 1½ and keep what comes closest. Sums of numbers
   while it looks; rows only for the answer. */
function dfillUnit(c,m){
  const g=dfillR(c.usual*m), a=dfillOf(c.per,g);
  if(c.pair){const b=dfillOf(c.pair.per,c.pair.usual);a.kcal+=b.kcal;a.p+=b.p;a.c+=b.c;a.f+=b.f}
  return a;
}
function dfillFit(items,L){
  const n=items.length, opt=items.map(function(x){return DFILL_STEPS.map(function(m){return dfillUnit(x.c,m)})});
  const one=DFILL_STEPS.indexOf(1), at=items.map(function(){return one});
  const sum=function(){const t={kcal:0,p:0,c:0,f:0};
    for(let i=0;i<n;i++){const u=opt[i][at[i]];t.kcal+=u.kcal;t.p+=u.p;t.c+=u.c;t.f+=u.f}return t};
  let tot=sum(), pen=dfillPen(tot,L,n);
  for(let pass=0;pass<2;pass++){
    let moved=false;
    for(let i=0;i<n;i++)for(let j=0;j<DFILL_STEPS.length;j++){
      if(j===at[i])continue;
      const was=at[i]; at[i]=j;
      const t=sum(), p=dfillPen(t,L,n);
      if(p<pen-1e-12){pen=p;tot=t;moved=true}else at[i]=was;
    }
    if(!moved)break;
  }
  return{rows:null,items:items,at:at.slice(),pen:pen,tot:tot};
}
const dfillFitRows=fit=>fit.items.map(function(x,i){return dfillRow(x.c,x.slot,DFILL_STEPS[fit.at[i]])});
/* Every set of foods, fewest first: each meal ahead gets 1..3 of its own
   candidates. Generated lazily, in the same order every time. */
function* dfillCombos(per){
  const S=per.length;
  for(let size=S;size<=S*DFILL_PER_SLOT;size++){
    const pick=[];
    yield* (function* rec(i,left){
      if(i===S){if(left===0)yield pick.slice();return}
      const rest=S-i-1;
      for(const sub of per[i]){
        const n=sub.length;
        if(n>left-rest||left-n>rest*DFILL_PER_SLOT)continue;
        pick.push(sub);yield* rec(i+1,left-n);pick.pop();
      }
    })(0,size);
  }
}
/* The order foods are tried in a meal: favourite first, then the days logged, then the most recent. */
function dfillRank(a,b){
  return (b.fav?1:0)-(a.fav?1:0)||b.days-a.days||(a.lastD<b.lastD?1:a.lastD>b.lastD?-1:0)||(a.k<b.k?-1:a.k>b.k?1:0);
}
/* The search is the one costly step and a draw asks for it on every render:
   the last answer is kept against everything it was computed from. */
let DFILL_MEMO=null;
function dfillSearch(cands,slots,L,skip){
  const key=JSON.stringify([slots.map(function(s){return s.id+'@'+s.t}),[L.kcal,L.p,L.c,L.f],Object.keys(skip).sort(),
    cands.map(function(c){return[c.k,c.usual,c.slot,c.days,c.fav,c.lastD,c.role,c.per.kcal,c.per.p,c.per.c,c.per.f,c.pair&&c.pair.k]})]);
  if(DFILL_MEMO&&DFILL_MEMO.key===key)return DFILL_MEMO.val;
  const val=dfillSearchRun(cands,slots,L,skip);
  DFILL_MEMO={key:key,val:val};
  return val;
}
function dfillSearchRun(cands,slots,L,skip){
  const per=[], used=[];
  slots.forEach(function(s){
    const list=cands.filter(function(c){return c.slot===s.id&&!skip[c.k]})
      .sort(dfillRank)
      /* a fat that is always cooked into a vegetable is not offered on its own */
      .filter(function(c){return!(c.role==='fat'&&cands.some(function(a){return a.pair&&a.pair.k===c.k}))})
      .slice(0,DFILL_SLOT_MAX)
      .map(function(c){return skip[c.pair&&c.pair.k]?Object.assign({},c,{pair:null}):c});
    if(list.length){per.push(dfillSubsets(list,DFILL_PER_SLOT));used.push(s)}
  });
  if(!per.length)return{best:null,part:null,tries:0,slots:[]};
  let best=null, part=null, tries=0;
  for(const combo of dfillCombos(per)){
    if(tries>=DFILL_MAX_TRIES)break;
    tries++;
    const items=[];
    combo.forEach(function(sub,i){sub.forEach(function(c){items.push({c:c,slot:used[i].id})})});
    const fit=dfillFit(items,L);
    if(dfillInBand(fit.tot,L)){if(!best||fit.pen<best.pen-1e-12)best=fit}
    else if(fit.tot.kcal<=(1+DFILL_KCAL_TOL)*L.kcal&&(!part||fit.tot.p>part.tot.p+1e-9))part=fit;
  }
  if(best)best.rows=dfillFitRows(best);
  if(part)part.rows=dfillFitRows(part);
  return{best:best,part:part,tries:tries,slots:used};
}

/* ---------- a row the person changed ----------
   The rows in `fixed` stay as set. In the band: nothing else moves. Out of it:
   the fewest other rows move, 10 g at a time within ½–1½ of their usual
   portion — a protein row first when protein is short, else a carbohydrate or
   fat row, the same meal first — to the amount closest to what is left.
   Returns the rows, what moved ({k: grams before}) and whether it fits. */
function dfillOpts(r){
  const lo=dfillR(r.usual*DFILL_STEPS[0]), hi=dfillR(r.usual*DFILL_STEPS[DFILL_STEPS.length-1]), out=[];
  for(let g=lo;g<=hi;g+=DFILL_STEP_G)if(g!==r.g)out.push(g);
  return out;
}
function dfillAdjust(rows,fixed,L,near){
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
  const tryRow=function(i,base){
    let best=null;
    dfillOpts(rows[i]).forEach(function(g){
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
      if(gi===rows[i].g)return;
      const bj=tryRow(j,base);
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
  const s=dfillSearch(cands,slots,L,skip);
  if(!s.slots.length)return null;
  if(!s.best){
    const why=skips.length?'skip':s.slots.length===1?'one':'protein';
    const part=s.part&&L.p>0&&s.part.tot.p>=DFILL_PART_P*L.p?s.part.rows:null;
    if(!part&&!skips.length)return null;
    return{state:'off',why:why,rows:part||[],L:L,tot:dfillTot(part||[]),ok:false,skips:skips.length,slots:s.slots,moved:{},mine:{}};
  }
  /* What the person changed: a food replaced, then their grams. */
  let rows=s.best.rows.map(function(r){return Object.assign({},r)});
  const sw=dfillSwapsOf(d), fixed=Object.assign(dfillFixed(d),o.over||{}), mine={};
  rows=rows.map(function(r){
    const h=sw[r.k]; if(!h)return r;
    const c=cands.find(function(x){return dfillHash(x.k)===h&&x.slot===r.slot&&!skip[x.k]&&!rows.some(function(y){return y.k===x.k})});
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
    const a=dfillAdjust(rows,mine,L,mr?mr.slot:null);
    rows=a.rows;moved=a.moved;ok=a.ok;
  }
  return{state:'ok',rows:rows,L:L,tot:dfillTot(rows),ok:ok,skips:skips.length,slots:s.slots,moved:moved,mine:mine,tries:s.tries};
}
/* The same plan with one row at other grams, for the live line under the
   wheel: what it changes and what else would move. Writes nothing; the plan
   drawn after Done is the same computation with the grams stored. */
function dfillPreview(k,g,g2){
  const plan=dfillPlan(today()); if(!plan||plan.state!=='ok')return null;
  const r=plan.rows.find(function(x){return x.k===k}); if(!r)return null;
  const over={};over[k]=g; if(r.pair&&g2!=null)over[r.pair.k]=g2;
  const p=dfillPlan(today(),{over:over,moving:k}); if(!p||p.state!=='ok')return null;
  const r2=p.rows.find(function(x){return x.k===k}), a=dfillRowTot(r), b=dfillRowTot(r2);
  return{plan:p,from:r.g,from2:r.g2,d:{kcal:b.kcal-a.kcal,p:b.p-a.p},before:plan};
}

/* ---------- "Replace with" ----------
   Up to 3 foods of the same role eaten in the same meal, not in the set and
   not put aside, best for the whole set first (at their usual portion). */
function dfillSwaps(plan,k){
  const r=plan.rows.find(function(x){return x.k===k}); if(!r)return[];
  const skip={};dfillSkips().forEach(function(x){skip[x.k]=1});
  const ahead=dfillSlots(today(),minsNow());
  return dfillCands(today(),ahead[0]&&ahead[0].id).filter(function(c){
    return c.slot===r.slot&&c.role===r.role&&c.k!==k&&!skip[c.k]&&!plan.rows.some(function(y){return y.k===c.k})})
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
