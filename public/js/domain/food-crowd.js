/* OVERHUMAN — shared corrections of a product's numbers (Ivan, 20 Dec 2026)

   «якщо… один користувач змінює чи додає, редагує це один раз, воно змінюється
   лише для неї. Якщо два користувача вводять одні ті самі дані на 100 грам,
   воно стає правилом… 2 людини, 3 людини, напевно» — and later «Людину не
   питати… якщо вона внесла зміну, вона вноситься всюди», and that nothing may be
   kept about who corrected a product or why (his words in worker/food-fix.js).

   The rules, decided by the coordinator on those words, live here so the phone
   and the Worker decide with the same values (as domain/moderation.js does):

   - A person's own correction applies to them at once (their own copy of the
     food, ST.food.custom) and always counts as a contribution: nobody is asked.
   - It becomes everyone's value when FIX_AGREE_N different contributors give
     values within FIX_AGREE_TOL of each other, per 100 g, for the same product
     and nutrient, and the numbers they sent add up to their energy
     (fixEnergyOk). Past diary entries are never recalculated.
   - Only a value a person typed counts: an estimate (from the calories, from
     similar foods, or from Claude) stays theirs and is never sent (fixSendable).
   - A contributor counts only if, at the moment they send, the account is an
     adult's, at least FIX_MIN_AGE_DAYS old and has food on FIX_MIN_FOOD_DAYS
     days (fixEligible). Nothing about that is stored.
   - Contributors are told apart only by an opaque token the Worker makes per
     (account, product) with a secret key; the tokens are deleted when the
     product's value is decided either way, or after FIX_TOKEN_DAYS.
   - A shared value is rolled back automatically when FIX_AGREE_N new
     contributors disagree with it (fixReview), and can be rolled back by hand.

   Pure functions: no DOM, no storage, no clock of their own. */

const FIX_NUTRIENTS=['kcal','p','c','f'];
const FIX_AGREE_N=3;          // @source S120 — different contributors
const FIX_AGREE_TOL=0.05;     // @source S120 — ±5 % of their median, per 100 g
/* EU Regulation 1169/2011 Annex XIV: kcal per gram of protein, carbohydrate,
   fat and fibre — the factors a European label is computed with. */
const FIX_KCAL_PER_G={p:4,c:4,f:9,fib:2};   // @source S121
const FIX_KCAL_TOL=0.10;      // @source S121 — the energy may differ by 10 % …
const FIX_KCAL_MIN=5;         // @source S121 — … or by 5 kcal, whichever is more
const FIX_MIN_AGE_DAYS=14;    // @source S122
const FIX_MIN_FOOD_DAYS=3;    // @source S122
const FIX_TOKEN_DAYS=90;      // @source S123
/* The most a gram figure per 100 g can be, and the most energy (pure fat is 900). */
const FIX_MAX_G=100;          // @source S121
const FIX_MAX_KCAL=900;       // @source S121

const fixNum=v=>v!=null&&v!==''&&isFinite(+v)?+v:null;

/* A product the shared base can name: a barcode (digits only, 8 to 14), or a
   generic food of our own catalogue ("b:" and its id). Anything else — a dish,
   a food typed in by name — is the person's alone. */
function fixProduct(food){
  if(!food)return null;
  const c=String(food.code==null?'':food.code).replace(/\D/g,'');
  if(c.length>=8&&c.length<=14)return c;
  if(food.base&&/^[a-z0-9-]{1,40}$/.test(food.base))return'b:'+food.base;
  return null;
}

/* Do the numbers add up by the EU factors? null when a macro is unknown. */
function fixEnergyOk(per){
  const p=fixNum(per&&per.p),c=fixNum(per&&per.c),f=fixNum(per&&per.f),k=fixNum(per&&per.kcal);
  if(p==null||c==null||f==null||k==null)return null;
  const fib=fixNum(per.fib)||0, F=FIX_KCAL_PER_G;
  const e=F.p*p+F.c*c+F.f*f+F.fib*Math.min(fib,c);
  return Math.abs(k-e)<=Math.max(k*FIX_KCAL_TOL,FIX_KCAL_MIN);
}

/* What may leave the phone for a correction: the product and the four numbers
   per 100 g, nothing else — no name, no reason, no time, no account. null when
   it cannot be a contribution: no shared product, a value out of range, an
   energy that does not add up, or numbers that are an estimate (`est`). */
function fixSendable(food,per,est){
  if(est)return null;
  const product=fixProduct(food); if(!product)return null;
  const out={product:product};
  for(const k of FIX_NUTRIENTS){
    const v=fixNum(per&&per[k]);
    if(v==null||v<0||v>(k==='kcal'?FIX_MAX_KCAL:FIX_MAX_G))return null;
    out[k]=Math.round(v*10)/10;
  }
  if(out.p+out.c+out.f>FIX_MAX_G+5)return null;
  if(!fixEnergyOk(Object.assign({fib:per&&per.fib},out)))return null;
  return out;
}

/* Whether an account counts, checked when it sends and not kept:
   cls is the age class of worker/age.js ('adult' only), ageDays how old the
   account is, foodDays on how many days it logged food. */
function fixEligible(o){
  return!!o&&o.cls==='adult'&&+o.ageDays>=FIX_MIN_AGE_DAYS&&+o.foodDays>=FIX_MIN_FOOD_DAYS;
}

function fixMedian(a){
  const s=a.slice().sort(function(x,y){return x-y}), n=s.length;
  return n%2?s[n>>1]:(s[n/2-1]+s[n/2])/2;
}
/* The largest group of contributors who agree: for each value, those within
   FIX_AGREE_TOL of it; then the group's median must hold them all. One token
   is one contributor: only its latest value counts. rows: [{tok,v}] in the
   order they came. Returns {v,n,toks} or null when fewer than FIX_AGREE_N agree. */
function fixAgree(rows){
  const last={};
  (rows||[]).forEach(function(r){const v=fixNum(r&&r.v);if(r&&r.tok&&v!=null)last[r.tok]=v});
  const toks=Object.keys(last); let best=null;
  toks.forEach(function(t0){
    const c=last[t0];
    const grp=toks.filter(function(t){return Math.abs(last[t]-c)<=Math.max(Math.abs(c)*FIX_AGREE_TOL,0.05)});
    if(grp.length<FIX_AGREE_N)return;
    const m=fixMedian(grp.map(function(t){return last[t]}));
    if(!grp.every(function(t){return Math.abs(last[t]-m)<=Math.max(Math.abs(m)*FIX_AGREE_TOL,0.05)}))return;
    if(!best||grp.length>best.toks.length)best={v:Math.round(m*10)/10,n:grp.length,toks:grp};
  });
  return best;
}

/* One product and nutrient: what the shared value becomes.
   shared  the value everyone has now (a number) or null
   rows    the pending contributions [{tok,v}]
   → {act:'keep'} | {act:'set',v,n} (a new agreed value; its tokens go) |
     {act:'drop',n} (FIX_AGREE_N contributors disagree with the shared value
     and not with each other's: back to the source's number; tokens go). */
function fixReview(shared,rows){
  const agree=fixAgree(rows);
  const s=fixNum(shared);
  const near=function(v){return s!=null&&Math.abs(v-s)<=Math.max(Math.abs(s)*FIX_AGREE_TOL,0.05)};
  if(agree&&!near(agree.v))return{act:'set',v:agree.v,n:agree.n};
  if(s!=null){
    const last={}; (rows||[]).forEach(function(r){const v=fixNum(r&&r.v);if(r&&r.tok&&v!=null)last[r.tok]=v});
    const off=Object.keys(last).filter(function(t){return!near(last[t])});
    if(off.length>=FIX_AGREE_N)return{act:'drop',n:off.length};
  }
  return{act:'keep'};
}

/* A token older than FIX_TOKEN_DAYS is deleted. day and today are YYYY-MM-DD:
   a contribution keeps no time finer than its day. */
function fixExpired(day,today){
  const d=Date.parse(day+'T00:00:00Z'), t=Date.parse(today+'T00:00:00Z');
  return!isFinite(d)||!isFinite(t)||(t-d)/86400000>FIX_TOKEN_DAYS;
}

/* THE selector every module reads a food's numbers through (rule E): the
   person's own value first, then the shared one, then the source's. own and
   shared are {kcal,p,c,f} with null for what they do not set. Returns the
   numbers and, per nutrient, where each came from ('own' | 'shared' | 'src'),
   so a screen can say «уточнено спільнотою» without knowing the rules. */
function fixPer(per,shared,own){
  const out={}, from={};
  FIX_NUTRIENTS.forEach(function(k){
    const o=fixNum(own&&own[k]), s=fixNum(shared&&shared[k]), src=fixNum(per&&per[k]);
    if(o!=null){out[k]=o;from[k]='own'}
    /* A shared value the same as the source's (within the agreement's 5 %)
       changes nothing and is not marked: those who fixed the protein sent the
       other three numbers too, unchanged. */
    else if(s!=null&&!(src!=null&&Math.abs(s-src)<=Math.max(Math.abs(src)*FIX_AGREE_TOL,0.05))){out[k]=s;from[k]='shared'}
    else{out[k]=src;from[k]='src'}
  });
  return{per:out,from:from};
}

if(typeof module!=='undefined'&&module.exports)
  module.exports={FIX_NUTRIENTS,FIX_AGREE_N,FIX_AGREE_TOL,FIX_KCAL_PER_G,FIX_KCAL_TOL,FIX_KCAL_MIN,FIX_MIN_AGE_DAYS,
    FIX_MIN_FOOD_DAYS,FIX_TOKEN_DAYS,FIX_MAX_G,FIX_MAX_KCAL,fixProduct,fixEnergyOk,fixSendable,fixEligible,fixAgree,fixReview,fixExpired,fixPer};
