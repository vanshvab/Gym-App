/* OVERHUMAN — a sentence about food, read into foods and amounts

   Ivan, 28 Dec 2026: «Окей, можна почати розробляти таку штуку» — "two eggs, toast and coffee" said, and it is in the
   diary. This file is the reading: text in, a list to look over out. It is spoken or typed, the reading is the same.
   Nothing here asks a server, and nothing is written: the screen (ui/screen-say.js) shows the list and the person adds it.

   sayRead(text, langs) -> {lang, when:{day, meal, t}, lines:[…]}
     day   how many days from today: 0 today, -1 yesterday, 1 tomorrow; a weekday, a date and "in two days" come out as
           the same number; null when not said
     part  m n e x: morning, midday, evening, before sleep; it gives the meal when no meal and no clock was said
     meal  b l d s, or null         t   minutes from midnight, or null
   A line: {said, state, o, q, guess, last, alts, part, need}
     state  'ok' a food is chosen; 'ask' several could be meant, alts are the choices; 'none' not known here
     o      the food in the shape the basics have ({k, x, unit, ug, q0, step}, domain/food-basic.js), q how many units
     guess  the amount was not said, or not in a measure this food has: the screen marks it
     last   that amount is the one eaten last time
     alts   the other foods it may be, best first
     part   the words that were heard beside the food and not understood
     need   what was said of the amount, kept until a food is chosen
     near   the name was not heard as it is written: found by its sound, so the line shows what was heard

   How it reads. The day, the meal and the clock come out first. Commas and "and" cut the rest into pieces; dictation
   leaves them out, so a run of words is also cut where a number begins and where the words split best into foods
   (sayCut: the longest names the base knows win). A name is known when every word of it is a word of the food, in any
   of its endings; words that only begin alike are not enough, so «кавун» is never coffee. The words lists are
   data/food-say.js. The person's own foods come before the base.

   Layer rule: files under domain/ never touch the DOM. */
const SAY_SLEEP=22*60;   // @source S495 "before bed", when no hour is said
let SAYV={};   // the lists of a language, folded once
const sayLow=s=>String(s||'').toLowerCase().replace(/['\u2019\u02bc`]/g,'');
function sayVocab(l){
  if(SAYV[l])return SAYV[l];
  const D=FOOD_SAY[l], seq=function(s){return sayTok(s).map(function(x){return x.w})};
  const list=function(a){return(a||[]).map(seq).filter(function(x){return x.length})}, set=function(a){const o={};(a||[]).forEach(function(w){o[sayLow(w)]=1});return o};
  const V={num:{},unit:[],join:set(D.join),with:set(D.with),less:set(D.less),skip:set(D.skip),not:set(D.not),half:set(D.half),soft:(D.soft||[]).map(foodFold),hard:(D.hard||[]).map(foodFold),
    ends:{'':1},halfAfter:list(D.halfAfter),halfTo:list(D.halfTo),halfPast:list(D.halfPast),at:set(D.at),am:list(D.am),pm:list(D.pm),hour:{},meal:{},day:{},part:{},bare:{},dadj:{},atPart:set(D.atPart),hourW:set(D.hourW),wday:{},mon:{},wpre:set(D.wpre.concat(D.wnext,D.wlast)),wnext:set(D.wnext),wlast:set(D.wlast),wadj:set(D.wnext.filter(function(x){return D.wpre.indexOf(x)<0})),th:set(D.th),thOnly:set(D.thOnly),rel:{},plain:[]};
  D.ends.split(' ').forEach(function(e){V.ends[foodFold(e)]=1});
  Object.keys(D.num).forEach(function(k){V.num[sayLow(k)]=D.num[k]});
  D.unit.forEach(function(u){u[1].split(' ').forEach(function(w){V.unit.push([seq(w.replace(/_/g,' ')),u[0]])})});
  V.unit.sort(function(a,b){return b[0].length-a[0].length});
  D.hours.forEach(function(ws,i){ws.forEach(function(w){V.hour[sayLow(w)]=i+1})});
  ['b','l','d','s'].forEach(function(k){V.meal[k]=list(D.meal[k])});
  Object.keys(D.day).forEach(function(k){V.day[k]=list(D.day[k])});
  Object.keys(D.part).forEach(function(k){V.part[k]=list(D.part[k])});
  Object.keys(D.dadj||{}).forEach(function(k){D.dadj[k].forEach(function(w){V.dadj[sayLow(w)]=+k})});
  Object.keys(D.bare||{}).forEach(function(k){V.bare[k]=list(D.bare[k])});
  D.wday.forEach(function(ws,i){ws.split(' ').forEach(function(w){V.wday[sayLow(w)]=i+1})});
  D.mon.forEach(function(w,i){V.mon[sayLow(w)]=i+1});
  Object.keys(D.rel).forEach(function(k){V.rel[k]=set(D.rel[k])});
  D.plain.forEach(function(p){p[0].split(' ').forEach(function(w){V.plain.push([w.split('_').map(foodFold),p[1].split('|')])})});
  return SAYV[l]=V;
}
/* The words of a text: {w: the word, raw, i, j: where it stood}, a comma or a full stop as {sep}. "2x200", "200г" and
   "кока-кола" come apart; the dot of "ст. л." ends nothing. */
function sayTok(text){
  const out=[], re=/\d+:\d\d|\d+\/\d+|\d+(?:[.,]\d+)?|[\u00bd\u00bc\u00be]|[\p{L}\p{M}'\u2019\u02bc`]+|[,;.!?\n&+]/gu;
  let m;
  while((m=re.exec(String(text||'')))){
    const s=m[0], prev=out[out.length-1];
    if(/^[,;.!?\n+]$/.test(s)){if(!(s==='.'&&prev&&!prev.sep&&prev.w.length<=2&&/\p{L}/u.test(prev.w)))out.push({sep:1,w:','});continue}
    out.push({w:sayLow(s),raw:s,i:m.index,j:m.index+s.length});
  }
  return out;
}
/* The longest phrase of a list standing at i, by length; 0 when none does. */
function sayAt(T,i,list){
  let n=0;
  (list||[]).forEach(function(p){if(p.length>n&&p.every(function(w,k){return T[i+k]&&!T[i+k].sep&&T[i+k].w===w}))n=p.length});
  return n;
}
function sayDigits(w){
  if(w==='\u00bd')return .5;if(w==='\u00bc')return .25;if(w==='\u00be')return .75;
  if(/^\d+\/\d+$/.test(w)){const p=w.split('/');return +p[1]?p[0]/p[1]:null}
  return/^\d+(?:[.,]\d+)?$/.test(w)?+w.replace(',','.'):null;
}
/* A number at i, in digits or in words ("two hundred fifty", "півтора", "half a") -> {n, len} or null. */
function sayNum(T,i,V,L){
  const x=T[i]; if(!x||x.sep)return null;
  const own=Object.prototype.hasOwnProperty, word=function(k){const y=T[k];return y&&!y.sep&&own.call(V.num,y.w)?V.num[y.w]:null};
  const half=function(k,n){const h=sayAt(T,k,V.halfAfter);return h?{n:n+.5,len:k+h-i}:{n:n,len:k-i}};
  if(V.half[x.w]){return{n:.5,len:word(i+1)===1&&L!=='uk'?2:1}}
  const d=sayDigits(x.w); if(d!=null)return half(i+1,d);
  let n=word(i); if(n==null)return null;
  let k=i+1, last=n;
  for(;;){
    let v=word(k), a=0;
    if(v==null&&last>=100&&T[k]&&T[k].w===(L==='en'?'and':L==='no'?'og':'')&&word(k+1)!=null&&word(k+1)>1){v=word(k+1);a=1}
    if(v==null)break;
    if(v===100&&last<10&&last>=1){n=last*100}
    else if(last===1&&L!=='uk'&&v>1){n=v}                     // "a couple", "et par"
    else if(v<last&&last>=20&&Number.isInteger(v)&&v>0&&(last>=100||v<10))n+=v;
    else break;
    last=v===100?100:v;k+=1+a;
  }
  if(L!=='uk'&&T[k]&&V.half[T[k].w]&&n===1)return{n:.5,len:k+1-i};   // "a half", "en halv"
  return half(k,n);
}
/* A measure at i -> {u, len} or null. */
function sayUnit(T,i,V){
  for(const p of V.unit)if(p[0].every(function(w,k){return T[i+k]&&!T[i+k].sep&&T[i+k].w===w}))return{u:p[1],len:p[0].length};
  return null;
}
/* An hour at i: "восьмій", "8", "8:30", "8 30" -> {t, len}. */
function sayHour(T,i,V,strict){
  const x=T[i]; if(!x||x.sep)return null;
  const c=/^(\d{1,2}):(\d\d)$/.exec(x.w); if(c&&+c[1]<24&&+c[2]<60)return{t:+c[1]*60+ +c[2],len:1};
  let h=V.hour[x.w]||null; const dig=/^\d{1,2}$/.test(x.w)&&+x.w<24;
  if(h==null&&dig&&!strict)h=+x.w;
  if(h==null)return null;
  /* a number with a measure or a food after it is an amount, not a clock */
  if(sayUnit(T,i+1,V))return null;
  const m=T[i+1]&&!T[i+1].sep?(/^\d\d$/.test(T[i+1].w)?+T[i+1].w:V.num[T[i+1].w]):null;
  return m>=10&&m<60&&!sayUnit(T,i+2,V)?{t:h*60+m,len:2}:{t:h*60,len:1};
}
/* The days from today to a date, whole. */
const sayGap=(y,m,d)=>Math.round((Date.UTC(y,m-1,d)-Date.parse(today()+'T00:00:00Z'))/864e5);
/* A day at i that is counted, not named: "in two days", "a week ago", "on Friday", "8 January", "the 8th" -> {day, len} or null.
   A weekday with nothing beside it is the nearest one: a diary is filled for the last days and planned for the next.
   A date is the nearest such date. */
function sayDayAt(T,i,V,L){
  const w=function(k){return T[k]&&!T[k].sep?T[k].w:''}, R=V.rel;
  /* so many days or weeks from now, or ago */
  const inn=R.in[w(i)]?1:0, a=inn||R.lead[w(i)]?1:0, n=sayNum(T,i+a,V,L), u=i+a+(n?n.len:0), v=w(u), many=n?n.n:1;
  if((R.days[v]||R.week[v])&&Number.isInteger(many)&&many>0&&many<100){
    const d=many*(R.week[v]?7:1);
    if(R.ago[w(u+1)])return{day:-d,len:u+2-i};
    if(inn)return{day:d,len:u+1-i};
  }
  /* a day of the week */
  let k=i, next=false, last=false, adj=false;
  while(V.wpre[w(k)]&&k<i+3){if(V.wnext[w(k)])next=true;if(V.wadj[w(k)])adj=true;if(V.wlast[w(k)])last=true;k++}
  if(V.wday[w(k)]){
    const now=new Date(today()+'T00:00:00Z').getUTCDay()||7, f=(V.wday[w(k)]-now+7)%7;
    return{day:last?(f||0)-7:next?f||(adj?7:0):f>3?f-7:f,len:k+1-i};
  }
  /* a date */
  k=i; while(V.wpre[w(k)]&&k<i+2)k++;
  if(L==='en'&&w(k)==='the')k++;
  const num=function(j){return/^\d{1,2}$/.test(w(j))&&+w(j)>=1&&+w(j)<=31?+w(j):0};
  let d=num(k), m=0, end=k+1;
  if(d){
    let th=false; if(V.th[w(end)]){th=V.thOnly[w(end)]||L==='en';end++;if(V.thOnly[w(end)]){th=true;end++}}
    let q=end; if(L==='en'&&w(q)==='of')q++;if(L==='no'&&T[q]&&T[q].sep)q++;
    if(V.mon[w(q)]){m=V.mon[w(q)];end=q+1}else if(!th)return null;
  }else if(L==='en'&&V.mon[w(k)]&&num(k+1)&&!sayUnit(T,k+2,V)){m=V.mon[w(k)];d=num(k+1);end=k+2;if(V.th[w(end)])end++}
  else return null;
  const Y=+today().slice(0,4), M=+today().slice(5,7);
  const may=(m?[Y-1,Y,Y+1].map(function(y){return[y,m]}):[-1,0,1].map(function(x){const z=M-1+x;return[Y+Math.floor(z/12),(z+12)%12+1]}))
    .filter(function(p){return d<=new Date(Date.UTC(p[0],p[1],0)).getUTCDate()}).map(function(p){return sayGap(p[0],p[1],d)});
  return may.length?{day:may.sort(function(x,y){return Math.abs(x)-Math.abs(y)})[0],len:end-i}:null;
}
/* The day, the meal and the clock, taken out of the words; each leaves a cut where it stood.
   Several meals in one sentence ("tomorrow for breakfast porridge, for lunch rice") -> when.list: {from, day, meal, t, …}
   each, from: the letter it begins at. Said after the food ("rice for lunch, salmon for dinner") each reaches back. */
function sayWhen(T,V,L){
  const when=SAY_NOWHEN(), out=[], S=[]; let dayEnd=-1, food=true, first=false;
  const cut=function(){if(out.length&&!out[out.length-1].sep)out.push({sep:1,w:','})};
  for(let i=0;i<T.length;){
    if(T[i].sep){out.push(T[i++]);continue}
    let n=0; const w={};
    for(const d in V.day){const k=sayAt(T,i,V.day[d]);if(k>n){n=k;w.day=+d}}
    if(!n&&i===dayEnd)for(const p in V.bare){const k=sayAt(T,i,V.bare[p]);if(k>n){n=k;w.part=p}}
    for(const p in V.part){const k=sayAt(T,i,V.part[p]);if(k>=n&&k){n=k;w.part=p}}
    if(!n&&V.dadj[T[i].w]!=null&&['b','l','d','s'].some(function(m){return sayAt(T,i+1,V.meal[m])})){n=1;w.day=V.dadj[T[i].w]}
    if(!n){const x=sayDayAt(T,i,V,L);if(x){n=x.len;w.day=x.day}}
    if(w.day!=null)dayEnd=i+n;
    if(!n)for(const m in V.meal){const k=sayAt(T,i,V.meal[m]);if(k>n){n=k;w.meal=m}}
    if(!n){
      const back=sayAt(T,i,V.halfTo), past=sayAt(T,i,V.halfPast), at=V.at[T[i].w]?1:0;
      let h=null, from=0, need=false;
      if(back){h=sayHour(T,i+back,V,true)||(at?sayHour(T,i+back,V):null);from=back;if(h)h.t-=30}
      else if(past){h=sayHour(T,i+past,V);from=past;if(h)h.t+=30}
      else if(at){
        const b=sayAt(T,i+1,V.halfTo), p=sayAt(T,i+1,V.halfPast);
        h=sayHour(T,i+1+b+p,V,/^[\u0432\u0443]$/.test(T[i].w));from=1+b+p;if(h&&b)h.t-=30;if(h&&p)h.t+=30;
      }else if(/^\d{1,2}:\d\d$/.test(T[i].w))h=sayHour(T,i,V);
      else if(V.atPart[T[i].w]){h=sayHour(T,i+1,V);from=1;need=true}
      if(h){
        let k=from+h.len; if(T[i+k]&&V.hourW[T[i+k].w])k++;
        w.t=h.t;w.half=h.t<=12*60+59;
        const p=sayAt(T,i+k,V.pm), a=p?0:sayAt(T,i+k,V.am);
        if(p){if(w.t<12*60)w.t+=12*60;w.half=false}
        if(a){if(w.t>=12*60)w.t-=12*60;w.half=false}
        if(need&&!p&&!a){delete w.t;delete w.half}else n=k+(p||a);
      }
    }
    if(n){
      if(!S.length)first=!food;
      if(food||!S.length)S.push(Object.assign(SAY_NOWHEN(),{from:T[i].i}));
      Object.assign(S[S.length-1],w,{to:T[i+n-1].j});Object.assign(when,w);
      food=false;cut();i+=n;continue;
    }
    if(!V.skip[T[i].w]&&!V.join[T[i].w])food=true;
    else if(!S.length&&out.every(function(x){return x.sep||V.skip[x.w]||V.join[x.w]}))food=false;
    out.push(T[i++]);
  }
  /* more than one meal, day or hour, each with its own food */
  const more=S.length>1&&['meal','day','part','t'].some(function(k){const v=S.map(function(x){return x[k]}).filter(function(x){return x!=null});return v.some(function(x){return x!==v[0]})});
  if(more){
    const after=!first&&!food; let day=null, end=0;
    const days=S.filter(function(x){return x.day!=null});
    S.forEach(function(x,i){
      if(x.day!=null)day=x.day;else x.day=days.length===1?days[0].day:day;
      if(after){const e=x.to;x.from=end;end=e}else if(!i)x.from=0;
      delete x.to;sayPart(x);
    });
    when.list=S;Object.assign(when,S[0]);delete when.from;
  }else sayPart(when);
  return{when:when,T:out};
}
const SAY_NOWHEN=()=>({day:null,meal:null,part:null,t:null,half:false});
/* "at eight, in the evening": the part of the day settles the clock; alone it names the meal */
function sayPart(w){
  const P=w.part; if(!P)return;
  if(w.t!=null&&w.half){const a=w.t%(12*60);w.t=P==='m'||P==='n'&&a>=10*60||P==='x'&&a<6*60?a:a+12*60;w.half=false}
  else if(w.t==null&&!w.meal){if(P==='x')w.t=SAY_SLEEP;else w.meal={m:'b',n:'l',e:'d'}[P]}
}
/* The one a food belongs to, by the letter it begins at. */
function sayWhenAt(when,i){
  let r=when; (when.list||[]).forEach(function(x){if(i!=null&&i>=x.from)r=x}); return r;
}
/* "At eight" with no morning or evening: the evening one for dinner, else the last eight o'clock that has passed.
   now: minutes of the day, or null for another day. */
function sayClock(when,now){
  if(when.t==null)return null;
  if(!when.half)return when.t;
  const a=when.t%(12*60), b=a+12*60;
  if(when.meal==='d')return b;
  if(when.meal==='b')return a;
  if(when.meal==='l')return a>=10*60?a:b;
  return now!=null&&b<=now?b:a;
}

/* ---------- a word and a food ---------- */
/* One word in two endings: what is left of each past the letters they share is an ending of the language. */
function saySame(a,b,V){
  if(a===b)return true;
  let p=0; while(p<a.length&&p<b.length&&a[p]===b[p])p++;
  /* the endings may begin alike too: «вареник-ів», «вареник-и» */
  return p>=3&&!!V.ends[a.slice(p)]&&!!V.ends[b.slice(p)]||p>=5&&!!V.ends[a.slice(p-1)]&&!!V.ends[b.slice(p-1)];
}
/* Whether every word of the query is a word of the food, and the food is what the first of them names. */
function sayFits(x,ws,V,joined){
  const ix=foodIndex(x), forms=ws.map(function(w){return wordForms(w,true)});
  const hit=function(j,h){
    if(saySame(ws[j],h,V))return true;
    return forms[j].some(function(f){return f.wt<.9&&f.v.length>=3&&h.indexOf(f.v)===0&&V.ends[h.slice(f.v.length)]});
  };
  if(!ws.every(function(w,j){return ix.words.some(function(p){return hit(j,p[0])})}))return false;
  /* what the food is, before a comma and before what it is made with: «торт» is a chocolate cake, «молоко» no rice pudding */
  const own=[x.name,x.en,x.no].map(function(n){return foodFold(String(n||'').split(',')[0].split(FOOD_WITH)[0].split(FOOD_IN)[0]).split(' ')});
  if(x.src==='base'&&!own.some(function(l){return l.some(function(h){return ws.some(function(w,j){return hit(j,h)})})}))return false;
  /* "chicken with rice" is a chicken curry with rice only when the curry was said */
  if(joined&&x.src==='base'&&![x.name,x.en,x.no].some(function(s){
    const own=foodFold(String(s||'').split(',')[0].split(FOOD_WITH)[0]).split(' ');
    return own[0]&&own.every(function(h){return V.with[h]||ws.some(function(w,j){return hit(j,h)})})}))return false;
  /* a dish made WITH the second food is not two foods said one after the other */
  if(x.more&&!joined&&ws.length>1&&FOOD_WITH.test(' '+(x.en||'')+' ')){
    const head=foodFold(String(x.en||'').split(FOOD_WITH)[0]+' '+String(x.name||'').split(FOOD_WITH)[0]+' '+String(x.no||'').split(FOOD_WITH)[0]).split(' ');
    if(!ws.every(function(w,j){return own.some(function(h){return hit(j,h)})}))return false;
  }
  return true;
}
const FOOD_IN=/ (?:on|in|i|p\u00e5|\u043d\u0430|\u0443|\u0432) /i;
const SAY_RAW=/\b(raw|dry|frozen|uncooked)\b/i;
function sayMine(){
  const f=ST.food||{}, own=f.custom||[], seen={};
  return(f.recent||[]).concat(f.fav||[],own).filter(function(x){
    const k=foodKey(x); if(!x||!x.per||foodNameless(x)||seen[k])return false;seen[k]=1;return true});
}
/* Any food in the shape of the basics' pick: a base food and a drink by their key, one of the person's own as it is. */
function sayItem(x){
  if(typeof x==='string')return basicItem(x);
  if(x.base&&!x.code&&baseById(x.base))return basicItem('b:'+x.base);
  const us=foodUnits(x), u=us.find(function(v){return v.n===x.unit&&v.g!==1});
  const o={k:'f:'+foodKey(x),x:x,unit:null,ug:1,q0:lastPortion(x),step:50};
  const v=u||(!(+x.g>0)?basicUnit(x):null);
  if(v){o.unit=v.n;o.ug=+v.g;o.q0=u&&+x.qty>0?+x.qty:1;o.step=1}
  return o;
}
/* What a run of words names -> {list: foods best first, sure} or null. */
function sayFind(words,V,memo){
  const key=words.map(function(w){return w.w}).join(' '); if(key in memo)return memo[key];
  const all=words.map(function(w){return foodFold(w.w)}).filter(Boolean), ws=words.filter(function(w){return!V.with[w.w]&&!V.less[w.w]}).map(function(w){return foodFold(w.w)});
  const joined=ws.length<all.length;
  const plain=V.plain.find(function(p){return p[0].length===all.length&&p[0].every(function(s,i){return all[i].indexOf(s)===0&&V.ends[all[i].slice(s.length)]})});
  const q=ws.join(' '), mine=foodMatches(q,memo.mine).filter(function(x){return sayFits(x,ws,V,joined)});
  let r=null;
  if(plain){
    const keys=plain[1], items=keys.map(sayItem).filter(Boolean), names=items.map(function(o){return o.k});
    const near=foodMatches(q,FOOD_BASE).filter(function(x){return!SAY_RAW.test(x.en)&&sayFits(x,ws,V)}).slice(0,4).map(sayItem);
    /* The person's own food of exactly this name, or, where the word means several, the one of them eaten last. */
    const eaten=mine.map(sayItem).filter(Boolean), exact=eaten.filter(function(o){return foodFold(baseName(o.x))===q});
    const last=keys.length>1?eaten.slice(0,1):exact.slice(0,1);
    const seen={}, list=last.concat(items,eaten.slice(0,2),near).filter(function(o){return o&&!seen[o.k]&&(seen[o.k]=1)});
    if(names.length)r={list:list,sure:!!last.length||keys.length===1};
  }else if(q.length>=3){
    const base=foodLead(q,foodMatches(q,FOOD_ALL)).slice(0,60).filter(function(x){return sayFits(x,ws,V,joined)});
    const ready=base.filter(function(x){return!SAY_RAW.test(x.en||'')}), cold=base.filter(function(x){return SAY_RAW.test(x.en||'')});
    const list=mine.slice(0,3).concat(ready,cold).map(sayItem).filter(Boolean), seen={};
    const uniq=list.filter(function(o){return!seen[o.k]&&(seen[o.k]=1)});
    /* One word that names foods far apart ("soup"): which of them is asked, unless one was eaten before. */
    const kc=ready.slice(0,8).map(function(x){return x.per.kcal}).filter(function(k){return k>0});
    const wide=ws.length===1&&!mine.length&&kc.length>=3&&Math.max.apply(null,kc)>SAY_WIDE*Math.min.apply(null,kc)&&foodFamily(ready[0]).split(' ').length>1;
    if(uniq.length)r={list:uniq,sure:!wide};
  }
  return memo[key]=r;
}
const SAY_SPAN=5, SAY_WIDE=2;  // @source S495
/* A run of words cut into foods: the cut that names the most words with the fewest foods. -> [{words, hit}] */
function sayCut(W,V,memo){
  const n=W.length, best=[{v:0,prev:-1,hit:null}];
  const link=function(w){return V.with[w.w]||V.less[w.w]};
  for(let j=1;j<=n;j++){
    best[j]={v:best[j-1].v,prev:j-1,hit:null};
    for(let i=Math.max(0,j-SAY_SPAN);i<j;i++){
      const span=W.slice(i,j);
      if(link(span[0])||link(span[span.length-1])||span[0].soft&&span.length>1)continue;
      const words=span.filter(function(w){return!w.soft}); if(!words.length)continue;
      const h=sayFind(words,V,memo); if(!h)continue;
      const c=words.filter(function(w){return!link(w)}).length, v=best[i].v+c-.3;
      if(v>best[j].v)best[j]={v:v,prev:i,hit:h};
    }
  }
  const out=[];
  for(let j=n;j>0;j=best[j].prev)out.unshift({words:W.slice(best[j].prev,j),hit:best[j].hit});
  return out;
}

/* ---------- how much ---------- */
/* What was said of the amount, on a food -> {o, q, guess, last}. `q`: {n, u} or null when nothing was said. */
function sayAmount(o0,q,beside){
  const x=o0.x, us=foodUnits(x), o=Object.assign({},o0), recent=(ST.food&&ST.food.recent||[]).some(function(f){return foodKey(f)===foodKey(x)});
  const out=function(unit,ug,n,guess){
    if(!foodAmountOk(n*ug))return usual();
    return{o:Object.assign(o,{unit:unit,ug:ug,step:unit===LIQ_ML?50:unit||o0.d?1:n*ug<100?10:50}),q:n,guess:!!guess,last:false};
  };
  const usual=function(k){
    /* A little of a drink beside another food ("coffee with milk") is a spoon of it, not a glass. */
    if(beside&&isLiquidFood(x)&&!recent){const m=us.find(function(u){return u.g>0&&u.n===FOOD_SAY_UNITS.tbsp[0]});
      return{o:Object.assign({},o0,{unit:null,ug:1,step:10}),q:Math.round(m?m.g:ML_OF.tbsp*liquidDensity(x)),guess:true,last:false}}
    /* A drink no table gives a cup for: a cup, not 100 g. */
    if(!recent&&!o0.unit&&!o0.d&&isLiquidFood(x))return{o:Object.assign({},o0,{unit:LIQ_ML,ug:foodUnits(x)[0].g,step:50}),q:Math.round(ML_OF.cup*(k||1)),guess:true,last:false};
    const n=o0.q0*(k||1);
    return{o:Object.assign({},o0),q:foodAmountOk(n*o0.ug)?n:o0.q0,guess:true,last:recent&&!k};
  };
  const has=function(names){for(const n of names||[]){const u=us.find(function(v){return v.n===n||v.n.indexOf(n+' ')===0});if(u)return u}return null};
  if(!q)return usual();
  const n=q.n==null?1:q.n;
  if(!(n>0))return usual();
  const ml=function(v,rough){const u=us.find(function(y){return y.n===LIQ_ML});return u?out(LIQ_ML,+u.g,Math.round(v),rough):out(null,1,Math.round(v),true)};
  if(q.u==='g')return out(null,1,n);
  if(q.u==='kg')return out(null,1,n*1000);
  if(q.u==='oz')return isLiquidFood(x)?ml(n*ML_OF['fl oz']):out(null,1,Math.round(n*28.35));
  if(q.u==='ml'||q.u==='dl'||q.u==='l')return ml(n*(q.u==='ml'?1:q.u==='dl'?100:1000));
  if(q.u){
    if(o0.d&&/^(glass|cup|portion|can|bottle|piece)$/.test(q.u))return out(null,o0.ug,n);
    const u=has(FOOD_SAY_UNITS[q.u]);
    if(u)return out(u.n,+u.g,n,q.u==='spoon'||(q.u==='piece'&&!/^\u0448\u0442/.test(u.n)));
    if(q.u==='tbsp'||q.u==='spoon'||q.u==='tsp')return ml(n*ML_OF[q.u==='tsp'?'tsp':'tbsp'],true);
    if((q.u==='glass'||q.u==='cup')&&isLiquidFood(x))return ml(n*ML_OF.cup,true);
    return usual(n);
  }
  if(o0.d)return n>=20?ml(n,true):out(null,o0.ug,n);
  /* A bare number: pieces where the food is counted, grams where it could not be a count. */
  if(n>=20)return out(null,1,n,true);
  const c=us.find(function(u){return u.g!==1&&u.n!==LIQ_ML&&FOOD_SAY_UNITS.spoons.indexOf(u.n)<0});
  return c?out(c.n,+c.g,n,!Number.isInteger(n)&&n>1):usual(n);
}
const LIQ_ML='\u043c\u043b';
/* A line given a food: the one chosen from its choices, or the first. */
function sayChoose(line,o){
  const a=sayAmount(o,line.need,line.beside);
  return Object.assign({},line,{state:'ok',o:a.o,q:a.q,guess:a.guess,last:a.last});
}

/* ---------- the reading ---------- */
function sayReadIn(text,L){
  const V=sayVocab(L), all=sayTok(text), W0=sayWhen(all,V,L), T=W0.T, lines=[], memo={mine:sayMine()};
  /* "I did not eat the bread": left out up to the next cut */
  const K=[]; let off=false;
  for(let i=0;i<T.length;i++){
    if(T[i].sep){off=false;K.push(T[i]);continue}
    if(V.not[T[i].w])off=true;
    if(!off)K.push(T[i]);
  }
  /* words -> numbers, measures, cuts and names */
  const E=[];
  for(let i=0;i<K.length;){
    const x=K[i];
    if(x.sep){E.push({k:'cut'});i++;continue}
    /* one word that is a half and its measure or food: «півсклянки», «півбанана» */
    if(L==='uk'&&x.w.length>5&&x.w.indexOf('\u043f\u0456\u0432')===0){
      const rest={w:x.w.slice(3),raw:x.raw.slice(3),i:x.i+3,j:x.j};
      if(sayUnit([rest],0,V)||sayFind([rest],V,memo)){K.splice(i,1,{w:'\u043f\u0456\u0432',raw:x.raw.slice(0,3),i:x.i,j:x.i+3},rest);continue}
    }
    const n=sayNum(K,i,V,L);
    if(n){const u=sayUnit(K,i+n.len,V);let len=n.len+(u?u.len:0);E.push({k:'q',n:n.n,u:u?u.u:null,i:x.i,j:K[i+len-1].j});i+=len;continue}
    const u=sayUnit(K,i,V);
    if(u&&(x.w.length>2||!/^(g|kg|ml|l|dl|oz)$/.test(u.u))){E.push({k:'q',n:null,u:u.u,i:x.i,j:K[i+u.len-1].j});i+=u.len;continue}
    if(V.join[x.w]||x.w==='&'){E.push({k:'cut'});i++;continue}
    const said=E.length&&E[E.length-1].k==='q'&&sayFind([x],V,memo);
    if(V.skip[x.w]&&!said){i++;continue}
    x.soft=!V.hard.some(function(s){return foodFold(x.w).indexOf(s)===0})&&V.soft.some(function(s){const f=foodFold(x.w);return f.indexOf(s)===0&&(V.ends[f.slice(s.length)]||/^(\u043d|\u0435\u043d)/.test(f.slice(s.length)))});
    E.push({k:'w',x:x});i++;
  }
  const chunks=[[]];
  E.forEach(function(e){if(e.k==='cut')chunks.push([]);else chunks[chunks.length-1].push(e)});
  const put=function(words,hit,q,beside){
    const real=words.filter(function(w){return w.raw});
    const l={said:text.slice(real[0].i,real[real.length-1].j).trim(),state:'none',o:null,q:null,guess:false,last:false,alts:[],part:'',need:q||null,beside:!!beside,from:real[0].i};
    if(hit){
      l.alts=hit.list.slice(0,4);
      if(hit.sure)Object.assign(l,sayChoose(l,hit.list[0]));else l.state='ask';
    }
    lines.push(l);return l;
  };
  chunks.forEach(function(C){
    if(!C.length)return;
    const lastQ=C[C.length-1].k==='q', post=C[0].k==='w'&&lastQ;
    let need=null;
    const back=function(q){
      const l=lines[lines.length-1]; if(!l||l.need||l.state==='none')return false;
      l.need=q;if(l.state==='ok')Object.assign(l,sayChoose(l,l.alts[0]));return true;
    };
    for(let i=0;i<C.length;){
      if(C[i].k==='q'){
        const q={n:C[i].n,u:C[i].u}, more=C[i+1]&&C[i+1].k==='w';
        if((!more||(post&&q.u&&q.n!=null&&i>0))&&!need&&back(q)){i++;continue}
        /* "2 glasses 200 ml": the nearer one counts; "a glass" after a number is its measure */
        need=need&&q.n==null?{n:need.n,u:q.u}:q;i++;continue;
      }
      let j=i; while(C[j]&&C[j].k==='w')j++;
      const run=C.slice(i,j).map(function(e){return e.x}); i=j;
      const cut=sayCut(run,V,memo);
      let lost=[], beside=false, before=[];
      const adj=function(w){return L!=='uk'||/^[a-z]+$/.test(w.w)||/(\u0438\u0439|\u0456\u0439|\u043e\u0433\u043e|\u043e\u043c\u0443|\u043e\u0457|\u043d\u0430|\u043d\u0435|\u043d\u0443|\u043d\u043e\u044e|\u043d\u0456|\u043d\u0438\u0445|\u043e\u0432\u0430|\u043e\u0432\u0435|\u0441\u044c\u043a\u0430|\u0441\u044c\u043a\u0435)$/.test(w.w)};
      const flush=function(){if(lost.length){const p=put(lost,null,need);if(need)need=null;p.words=lost.map(function(w){return w.w});p.miss=lost.filter(function(w){return w.raw});lost=[]}};
      for(let c=0;c<cut.length;c++){
        const p=cut[c], w=p.words[0];
        if(p.hit){
          if(lost.length&&lost.every(adj)){before=lost;lost=[]}else flush();
          const l=put(before.concat(p.words),p.hit,need,beside);need=null;beside=false;
          if(before.length){l.miss=before.filter(function(w){return w.raw});l.part=before.map(function(y){return y.raw}).join(' ');before=[]}
          continue;
        }
        if(V.less[w.w]){flush();const nx=cut[c+1], pv=lines[lines.length-1];
          if(nx){c++;if(pv&&c>1)pv.said=text.slice(pv.from,nx.words[nx.words.length-1].j).trim()}continue}   // "without sugar"
        if(V.with[w.w]){flush();beside=lines.length>0;continue}
        if(w.soft)continue;
        const prev=lines[lines.length-1];
        if(!lost.length&&prev&&prev.state!=='none'&&c>0&&/^[a-z]+$/.test(w.w)&&L==='uk'){prev.part=(prev.part?prev.part+' ':'')+w.raw;continue}   // a brand after its food
        lost.push(w);
      }
      flush();
    }
  });
  /* What is not known here, but is one slip away from what is: offered as a question, never taken. */
  lines.forEach(function(l){if(l.state==='none'&&L==='uk')sayEarLine(l,V,memo)});
  lines.forEach(function(l){
    if(l.state!=='none')return;
    const w=(l.words||[]).filter(function(y){return y.length>=3}); if(!w.length||w.length>2)return;
    const s=foodSuggest(w.join(' '),memo.mine.concat(FOOD_ALL)), q=foodFold(w.join(' '));
    if(!s.fix||wordDist(q,foodFold(s.fix))>1)return;
    if(q.length<5&&foodFold(s.fix)[0]!==q[0])return;   // a short word beginning otherwise is another word
    const hit=sayFind(sayTok(s.fix),V,{mine:memo.mine});
    if(hit){l.alts=hit.list.slice(0,3);l.state='ask';l.near=true}
  });
  lines.forEach(function(l){delete l.words});
  return{lang:L,when:W0.when,lines:lines};
}
/* ---------- a word written as it was heard ----------
   A recogniser writes the sound: «сирнеки», «греш ка», «кіфір». Two words are one to the ear when, with their endings
   off, they are the same after the letters Ukrainian speech runs together are made one: и/і/е, о/а, г/х/ґ, в/ф/у, a
   voiced and an unvoiced pair, a soft sign, a doubled letter. That match is taken, and the line says what was heard;
   one more letter apart is only offered. */
const SAY_EAR=[['[\u0449\u0447]','\u0448'],['\u0434\u0437','\u0437'],['\u0434\u0436','\u0436'],['[\u0456\u0457\u0435\u0454\u044d\u044b\u0451]','\u0438'],['[\u044f\u043e]','\u0430'],['\u044e','\u0443'],
  ['[\u0491\u0445]','\u0433'],['[\u0444\u0432]','\u0443'],['\u0431','\u043f'],['\u0434','\u0442'],['\u0437','\u0441'],['\u0436','\u0448'],['[\u044c\u0439\u044a]',''],['(.)\\1+','$1']].map(function(p){return[new RegExp(p[0],'g'),p[1]]});
const sayEar=w=>SAY_EAR.reduce(function(s,p){return s.replace(p[0],p[1])},w);
function sayStem(w,V){for(let n=Math.min(4,w.length-3);n>0;n--)if(V.ends[w.slice(-n)])return w.slice(0,-n);return w}
let SAYEARS=null;
/* The names' words of the person's own foods and of the lists, by their sound: {ear: [word, …]}. */
function sayEars(V,mine){
  const add=function(o,x){
    foodFold(String(x.name||'').split(',')[0]).split(' ').forEach(function(w){
      if(w.length<4||!/^[\u0400-\u04ff]+$/.test(w)||V.with[w]||V.less[w])return;
      const e=sayEar(sayStem(w,V)); if(e.length<3)return;
      const l=o[e]||(o[e]=[]); if(l.indexOf(w)<0&&l.length<6)l.push(w)});
    return o};
  const n=FOOD_ALL.length;
  if(!SAYEARS||SAYEARS.n!==n){SAYEARS={n:n,o:FOOD_ALL.reduce(add,{}),p:{},w:{}};FOOD_ALL.forEach(function(x){foodFold(x.name||'').split(' ').forEach(function(w){SAYEARS.w[w]=1})});V.plain.forEach(function(p){p[0].forEach(function(s){
    if(s.length>=4){const e=sayEar(sayStem(s,V)), l=SAYEARS.o[e]||(SAYEARS.o[e]=[]);if(e.length>=3&&l.indexOf(s)<0)l.unshift(s);const w=sayEar(s);SAYEARS.p[w]=1;if(w!==e)SAYEARS.o[w]=[s].concat(SAYEARS.o[w]||[])}})})}
  return[mine.reduce(add,{}),SAYEARS.o,SAYEARS.p];
}
/* The words not understood, with the word each sounds like: [{i, j, w}] places in the text. Two pieces are tried as one
   first («греш ка»), with the neighbour even when the neighbour is a word by itself («сир ники»). */
const sayWord=w=>!!(SAYEARS&&SAYEARS.w[w]);   // written so in the name of some food
function sayEarFix(text,miss,V,mine){
  const T=sayTok(text), maps=sayEars(V,mine).slice(0,2), out=[], used={};
  const full=function(x){return sayEar(foodFold(x))};
  const best=function(x,strict){
    const f=full(x), e=sayEar(sayStem(foodFold(x),V)); if(e.length<3||!/^[\u0400-\u04ff]+$/.test(x))return null;
    let r=null,top=9;
    maps.forEach(function(m){(m[e]||[]).concat(m[f]||[],m[f.slice(0,-1)]||[]).forEach(function(w){
      const g=full(w); let p=0;while(p<f.length&&f[p]===g[p])p++;
      const d=f.length+g.length-2*p; if(d<top){top=d;r=w}})});
    return r&&(strict?top===0||full(r).length>=5&&f.indexOf(full(r))===0&&f.length-full(r).length<2:top===0||e.length>=5&&top<=3||f.length>=5&&top<=1)?r:null};
  miss.forEach(function(m){
    const k=T.findIndex(function(x){return x.i===m.i}); if(k<0||used[k]||V.with[m.w]||V.less[m.w])return;
    for(const p of [[k-1,k],[k,k+1]]){
      const a=T[p[0]], b=T[p[1]];
      if(!a||!b||a.sep||b.sep||used[p[0]]||used[p[1]]||b.i-a.j!==1||a.w.length+b.w.length<5||V.with[a.w]||V.less[a.w]||V.join[a.w])continue;
      const w=best(a.w+b.w,true); if(w){out.push({i:a.i,j:b.j,w:w});used[p[0]]=used[p[1]]=1;return}
    }
    const w=best(m.w,false); if(w){out.push({i:m.i,j:m.j,w:w});used[k]=1}
  });
  return out.sort(function(a,b){return a.i-b.i});
}
/* The sentence read again with those words in it; what was heard stays on the line. */
function sayHeard(text,V){
  const A=sayReadIn(text,'uk'), miss=[].concat.apply([],A.lines.map(function(l){return l.miss||[]}));
  /* a word taken for a rare food that sounds as an everyday one does: «сирнеки» is no cheese fondue */
  const E=sayEars(V,[])[2];
  sayTok(text).forEach(function(x){
    if(x.sep||x.w.length<6||miss.some(function(m){return m.i===x.i}))return;
    const w=foodFold(x.w), e=sayEar(w); if(V.plain.some(function(p){return p[0].some(function(s){return w.indexOf(s)===0&&V.ends[w.slice(s.length)]})}))return;
    if([e,e.slice(0,-1)].some(function(k){return k.length>=5&&E[k]})&&!sayWord(w))miss.push(x)});
  if(!miss.length)return A;
  const F=sayEarFix(text,miss,V,sayMine()); if(!F.length)return A;
  let s='', at=0; const map=[];                       // [place in the new text, place in the old, letters that are the same]
  F.forEach(function(f){map.push([s.length,at,f.i-at]);s+=text.slice(at,f.i);f.n=s.length;s+=f.w;f.m=s.length;at=f.j});
  map.push([s.length,at,text.length-at]);s+=text.slice(at);
  const B=sayReadIn(s,'uk'), bad=function(R){return R.lines.filter(function(l){return l.state==='none'}).length};
  if(bad(B)>bad(A))return A;
  const old=function(p,end){for(const f of F)if(p>=f.n&&p<=f.m&&(p>f.n||!end))if(p<f.m||end)return end?f.j:f.i;
    for(let k=map.length-1;k>=0;k--)if(p>=map[k][0])return map[k][1]+p-map[k][0];return p};
  B.lines.forEach(function(l){
    const a=l.from, z=l.from+l.said.length;
    if(F.some(function(f){return f.n<z&&f.m>a}))l.near=true;
    l.said=text.slice(old(a),old(z,true)).trim();l.from=old(a);
  });
  return B;
}
/* One sound off, in a word long enough to say so: offered, never taken. */
function sayEarLine(l,V,memo){
  const w=(l.miss||[]).map(function(y){return y.w}); if(!w.length||w.length>2)return;
  const e=sayEar(sayStem(foodFold(w.join('')),V)); if(e.length<6)return;
  let best=null;
  sayEars(V,memo.mine).slice(0,2).forEach(function(m){for(const k in m)if(!best&&k[0]===e[0]&&Math.abs(k.length-e.length)<2&&k.length>=4&&sayOff1(e,k))best=m[k][0]});
  const h=best&&sayFind([{w:best}],V,memo);
  if(h){l.near=true;l.alts=h.list.slice(0,4);l.state='ask'}
}
/* One letter put in, left out or changed. */
function sayOff1(a,b){
  let i=0;while(i<a.length&&a[i]===b[i])i++;
  return a.slice(i+1)===b.slice(i+1)||a.slice(i)===b.slice(i+1)||a.slice(i+1)===b.slice(i);
}
/* The language a text is in is not always the one chosen: Cyrillic is Ukrainian, and Latin letters are read in each of
   the two others, the first given winning a tie. */
function sayRead(text,langs){
  const cyr=/[\u0400-\u04ff]/.test(String(text||''));
  const ls=cyr?['uk']:(langs||[]).concat(['en','no']).filter(function(l,i,a){return l!=='uk'&&FOOD_SAY[l]&&a.indexOf(l)===i});
  const T=sayTok(text).filter(function(x){return!x.sep});
  let best=ls[0], top=-1;
  ls.forEach(function(l){const n=sayKnows(T,sayVocab(l));if(n>top){top=n;best=l}});
  const R=best==='uk'?sayHeard(String(text||''),sayVocab('uk')):sayReadIn(String(text||''),best);
  R.lines.forEach(function(l){delete l.miss});
  return R;
}
/* How many of the words are words of this language's lists. */
function sayKnows(T,V){
  const own=Object.prototype.hasOwnProperty, phr=V.unit.map(function(u){return u[0]}).concat(V.halfAfter,V.halfPast,V.am,V.pm,V.meal.b,V.meal.l,V.meal.d,V.meal.s,V.day['0'],V.day['-1'],V.day['-2']);
  let n=0;
  for(let i=0;i<T.length;i++){
    const w=T[i].w, f=foodFold(w);
    if(V.join[w]||V.with[w]||V.less[w]||V.skip[w]||V.not[w]||V.half[w]||V.at[w]||own.call(V.num,w)||sayAt(T,i,phr)||
      V.plain.some(function(p){return p[0].some(function(s){return f.indexOf(s)===0&&V.ends[f.slice(s.length)]})}))n++;
  }
  return n;
}
/* A plain English name of a food (the AI's suggestion) -> the ids of the catalogue's foods it is, the nearest first. It names
   food as it was eaten, so a raw entry stands only where the name says raw, and the way of cooking gives way when no entry has it. */
const SAY_COOKED=/\b(cooked|grilled|baked|fried|roasted|steamed|boiled|stewed|toasted|braised|poached|sauteed|mashed)\b/i;
function sayNamed(name){
  const V=sayVocab('en'), en=function(b){const x=FOOD_BASE_BY[b];return x?String(x.en||x.name||''):''};
  const find=function(n){
    if(!n.trim())return[];
    const h=sayFind(sayTok(n).filter(function(x){return!x.sep}),V,{mine:[]});
    return(h&&h.list?h.list.map(function(o){return o.b}):foodMatches(n,FOOD_ALL).slice(0,3).map(function(x){return x.base})).filter(function(b){return b&&same(b)});
  };
  /* A whole word in common: the search finds "cheese" in "cheesecake", and that is another food. */
  const wd=function(t){return String(t).toLowerCase().match(/[a-z]{3,}/g)||[]}, W=wd(name.replace(SAY_COOKED,''));
  const same=function(b){return wd(en(b)).some(function(a){return W.some(function(w){return a===w||a.length>3&&w.length>3&&(a.indexOf(w)===0||w.indexOf(a)===0)&&Math.abs(a.length-w.length)<3})})};
  const raw=function(b){return/\braw\b/i.test(en(b))}, tries=[name,name.replace(SAY_COOKED,'cooked'),name.replace(SAY_COOKED,'').replace(/[\s,]+$/,''),name.split(FOOD_WITH)[0],name.split(',')[0]];
  let l=[];
  for(let i=0;i<tries.length&&!l.length;i++){l=find(tries[i]);if(!/\braw\b/i.test(name)&&l.length&&l.every(raw)&&i<2){const c=find(name.replace(SAY_COOKED,'').replace(/[\s,]+$/,'')+', cooked').filter(function(b){return!raw(b)});if(c.length)l=c}}
  const ready=l.filter(function(b){return!raw(b)});
  return(ready.length&&!/\braw\b/i.test(name)?ready:l).slice(0,2);
}
