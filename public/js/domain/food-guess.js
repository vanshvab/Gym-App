/* OVERHUMAN — a food the list does not have, worked out from what AI said of it

   Ivan, 30 Dec 2026: dishes and products the list does not have are found too, a dish by its ingredients or by «приблизну
   вагу та кбжв», «Людина може перерахувати частину чи всі інгредієнти і вони мають бути
   використатись і правильно розподілитись з реалістичним %».

   In: one food as worker/meal.js gives it, {n: its English names, name, g, per, parts:[{name,names,g,own,per}], said}, and
   partG, the grams the person set part by part. In this order, the surer source first:
     1. the food itself in the app's list, where its name and its energy both agree with what AI saw
     2. a dish: its ingredients, each counted from the list where the list has it, else from AI's figures
     3. a plain food the list does not have: AI's figures per 100 g, put right where they contradict each other
   Every ingredient the person named is in the dish. One named with its amount keeps it exactly; the rest of the dish is
   shared among the others in the proportion AI gave.

   Layer rule: files under domain/ never touch the DOM. */
const GUESS_NEAR={part:.35,kcal:15};           // @source S1180 the same food: energy within 35 % or 15 kcal of what AI saw
const GUESS_WORDS=.5;                          // @source S1180 how many of the words of an ingredient's name its row must have
const GUESS_FIT={part:.25,kcal:20,wet:15};     // @source S1181 energy against 4/9/4; under 15 g of macros the rest may be alcohol
const GUESS_SHARE={lo:.5,hi:2};                // @source S1182 how far the unsaid ingredients may be stretched to a total

const GUESS_HARD={sure:.7,foods:5,kcal:900,g:800};   // @source S1183 when the first answer is read once more by the stronger model

const GUESS_ASK=25;                            // @source S1184 a question is put when its answers are this many kcal apart

/* AI's figures for 100 g, with the energy its own macros make where the two disagree. null when there are none. */
function guessPer(v){
  if(!v||!['kcal','p','f','c'].every(function(k){return typeof v[k]==='number'&&v[k]>=0}))return null;
  const own=4*v.p+9*v.f+4*v.c, off=Math.abs(v.kcal-own)>Math.max(GUESS_FIT.kcal,GUESS_FIT.part*own);
  const drink=v.kcal>own&&v.p+v.f+v.c<GUESS_FIT.wet;   // wine, beer, spirits: their energy is alcohol's
  return{kcal:Math.round(off&&!drink?own:v.kcal),p:v.p,c:v.c,f:v.f};
}
const guessNear=(per,ai)=>['kcal','p','c','f'].every(function(k){return per&&macroKnown(per[k])})&&!!ai&&Math.abs(per.kcal-ai.kcal)<=Math.max(GUESS_NEAR.kcal,GUESS_NEAR.part*ai.kcal);
/* How many of the words of a name its row of the list has, 0 to 1; the way it was cooked is no word of it. */
function guessWords(name,x){
  const wd=function(s){return(String(s||'').toLowerCase().replace(SAY_COOKED,' ').match(/[a-z]{3,}/g)||[]).filter(function(w){return!/^(with|and|the|cooked|ready|eat|plain|fresh|hard|soft|large|small|medium|slices?|sliced|pieces?|black|white|brewed|skinless|boneless)$/.test(w)})};
  const has=wd(x.en), W=wd(name);
  return W.length?W.filter(function(w){return has.some(function(h){return h===w||h===w+'s'||w===h+'s'||h===w+'es'||w===h+'es'})}).length/W.length:0;
}
/* The row of the list these names mean, or null. need: how many of the words it must have. A raw or dry row is no answer for
   food named as eaten: raw beef holds a third less than the fried beef of a wok. */
function guessBase(names,per,need){
  for(const n of names||[]){
    const l=sayNamed(n), h=n.split(',')[0];
    /* and by the name before the comma: the search answers "sugar, white" with sweet white rusks */
    const b=(h===n?l:l.concat(sayNamed(h))).map(baseById).find(function(x){return x&&(!SAY_RAW.test(x.en)||SAY_RAW.test(n))&&guessNear(x.per,per)&&guessWords(n,x)>=need});
    if(b)return b;
  }
  return null;
}
/* Grams of the ingredients of a dish of g grams. */
function guessShares(parts,g){
  const sum=function(l){return l.reduce(function(a,p){return a+ +p.g},0)}, free=parts.filter(function(p){return p.own!==2});
  const k=free.length?(g-(sum(parts)-sum(free)))/sum(free):1, ok=k>=GUESS_SHARE.lo&&k<=GUESS_SHARE.hi;
  return parts.map(function(p){return Math.round((p.own===2||!ok?+p.g:p.g*k)*10)/10});
}
/* -> {base} a food of the list | {food, g, parts:[{j,name,g,own,kcal}]} worked out | null. */
function guessFood(a){
  const per=guessPer(a.per), name=String(a.name||(a.n||[])[0]||'').trim().slice(0,80); if(!per||!name)return null;
  /* read off the pack: that is the food, and no row of the list is nearer to it */
  if(a.label&&!a.asked&&!a.partG)return{food:{name:name,en:a.n[0],src:'custom',ai:1,code:null,per:per},g:a.g,parts:[]};
  const parts=(a.parts||[]).length>1?a.parts:null, listed=!!parts&&(!!a.partG||!!a.asked||parts.some(function(p){return p.own}));
  /* It must be that very food: "chicken shawarma wrap" is no chicken salad wrap. Ingredients listed by the person are the
     dish, whatever the list has under its name. */
  const b=listed?null:guessBase(parts?a.n.slice(0,1):a.n,per,1);
  if(b)return{base:b.base};
  if(!parts)return{food:{name:name,en:a.n[0],src:'custom',ai:1,code:null,per:per},g:a.g,parts:[]};
  const gs=a.partG||guessShares(parts,a.g), rows=[];
  parts.forEach(function(p,j){
    const x=guessPer(p.per), b=x&&guessBase(p.names,x,GUESS_WORDS), g=+gs[j]; if(!(g>0)||!x)return;
    rows.push({j:j,own:p.own,name:p.name,g:g,kcal:(b||{per:x}).per.kcal*g/100,item:Object.assign({name:p.name,g:g,per:b?b.per:x},b?{nut:b.nut||{},base:b.base}:{})});
  });
  const f=recipeFood({name:name,items:rows.map(function(r){return r.item})}); if(!f)return null;
  return{food:Object.assign(f,{en:a.n[0],ai:1}),g:Math.round(rows.reduce(function(s,r){return s+r.g},0)*10)/10,
    parts:rows.map(function(r){return{j:r.j,own:r.own,name:r.name,g:r.g,kcal:r.kcal}})};
}
/* The words of a name in any language, by their first four letters, so an ending does not matter; the brand is no word of it. */
const guessStems=(s,brand)=>{const b=brand?guessStems(brand):[];return[...new Set((String(s||'').toLowerCase().match(/[\p{L}\p{M}]{3,}/gu)||[]).map(function(w){return w.slice(0,4)}))].filter(function(w){return b.indexOf(w)<0})};
/* How many of the words of the shorter name the other one has, 0 to 1. */
function guessAlike(a,b){const s=a.length<=b.length?a:b, l=s===a?b:a;return s.length?s.filter(function(w){return l.indexOf(w)>=0}).length/s.length:0}
/* The product of the shops' list that a food with a brand is, or null: the same brand, the same name, and energy that agrees.
   Ivan, 30 Dec, of exact figures for brands: «Все впроваджуємо». */
function guessShop(list,a){
  const per=guessPer(a.per), B=guessStems(a.brand); if(!per||!B.length)return null;
  const W=guessStems(a.name,a.brand).concat(guessStems((a.n||[])[0],a.brand)); let best=null, top=0;
  (list||[]).forEach(function(x){
    const own=guessStems((x.brand||'')+' '+x.name), n=guessStems(x.name,a.brand);
    if(!B.every(function(w){return own.indexOf(w)>=0})||!guessNear(x.per,per))return;
    const k=n.length?n.filter(function(w){return W.indexOf(w)>=0}).length/n.length:0;
    if(k>top){top=k;best=x}
  });
  return top>=GUESS_WORDS?best:null;
}
/* A food this person has eaten before that looks like this one, with the amount of the last time, or null: offered beside the
   estimate, never put in its place without a tap. */
function guessUsual(a,mine){
  const per=guessPer(a.per), W=guessStems(a.name); if(!per||!W.length)return null;
  return(mine||[]).find(function(x){
    if(!(+x.g>0)||x.base&&!x.code||!guessNear(x.per,per))return false;
    const w=guessStems(x.name);return guessAlike(W,w)===1&&(Math.min(W.length,w.length)>1||W.length===w.length);
  })||null;
}
/* The questions about a food that are worth a tap: [{i, q, on, opts:[{t, kcal}]}]. */
function guessAsks(a){
  return(a.ask||[]).map(function(q,i){
    const o=q.opts.map(function(x){const p=x.g?guessPer(x.per):null;return{t:x.t,kcal:p?p.kcal*x.g/100:0}}), k=o.map(function(x){return x.kcal});
    return Math.max.apply(null,k)-Math.min.apply(null,k)>=GUESS_ASK?{i:i,q:q.q,on:q.on,opts:o}:null;
  }).filter(Boolean);
}
/* The same food with the questions answered; ans: {question: option}. What an answer names takes the place of the ingredient
   it is about, or is added, with its own grams; the other ingredients keep theirs and the food gets heavier or lighter by it.
   The places of the ingredients never move, so the grams set part by part still fit. */
function guessAnswer(a,ans){
  const Q=(a.ask||[]).map(function(q,i){return{q:q,k:ans?ans[i]:null}}).filter(function(x){return x.k!=null&&x.q.opts[x.k]&&x.k!==x.q.on});
  if(!Q.length)return a;
  const dish=(a.parts||[]).length>1, gs=dish?guessShares(a.parts,a.g):[a.g];
  const parts=(dish?a.parts:[{name:a.name||a.n[0],names:a.n,own:1,per:a.per}]).map(function(p,j){return Object.assign({},p,{g:gs[j]})});
  Q.forEach(function(x){
    const o=x.q.opts[x.k], was=x.q.at?parts.findIndex(function(p){return p.name===x.q.at}):-1;
    const p=o.g?{name:o.name,names:o.names,g:o.g,own:2,per:o.per}:null;
    if(was>=0)parts[was]=p||Object.assign({},parts[was],{g:0,own:2});else if(p)parts.push(p);
  });
  return Object.assign({},a,{parts:parts,asked:true,g:Math.round(parts.reduce(function(s,p){return s+p.g},0)*10)/10});
}
/* Why the first, cheaper model's answer is not enough, or ''. Ivan, 30 Dec: «Давай спершу пробувати дешевшу модель, на
   простіших елементах, якщо це якийсь фрукт … а для складного сонет», «Пропиши може більше умов коли haiku треба переключити
   на sonnet». r: what api/ai/meal answered. A food with no figures (an
   older server) is judged by the rest. */
const GUESS_FAT=/\b(fried|battered|breaded|crispy|tempura|sauce|dressing|gravy|mayo|mayonnaise|creamy|curry|glazed)\b/i;
/* Hard before anything is asked, so the stronger model is asked at once: a note to the photo changes what is seen on it, and
   "beef wok: beef 100 g, noodles" is a dish with its ingredients listed. */
const GUESS_LIST=/\D:\s*\S/;
const guessAhead=(note,text)=>!!String(note||'').trim()||GUESS_LIST.test(String(text||''));
function guessHard(r){
  if(r.off)return r.reason==='shape'?'broken':'';
  if((r.menu||[]).length)return'';                  // a menu: the dish is still to be picked
  if(r.hard)return'dish';
  const F=r.foods||[], H=GUESS_HARD;
  if(!F.length)return'nothing';
  if(F.length>=H.foods)return'many';
  for(const f of F){
    if((f.parts||[]).length)return'dish';
    if(!(f.sure>=H.sure))return'unsure';
    if(GUESS_FAT.test((f.names||[])[0]||''))return'fat';
    if(f.g>H.g)return'heavy';
    if(!f.per)continue;
    const per=guessPer(f.per); if(!per||per.kcal!==Math.round(f.per.kcal))return'figures';
    if(!f.label&&!guessBase((f.names||[]).slice(0,1),per,1))return'unlisted';
  }
  return F.reduce(function(a,f){return a+(f.per?f.per.kcal*f.g/100:0)},0)>H.kcal?'big':'';
}
