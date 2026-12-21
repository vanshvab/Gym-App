/* OVERHUMAN — exercise search, titles and your own exercises
   Finding a movement in either language, naming it for the screen, and making
   one of your own. Pure logic on plain objects; the screens call it.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- titles ----------
   The screens are written in Ukrainian and English is applied to the rendered
   output (data/i18n.js), so a title is the Ukrainian name where there is one:
   the translation layer turns it back into the English catalogue name. A custom
   exercise, or a built-in with no entry, is shown as typed. */
const hasOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function exTitle(x){
  const e=typeof x==='string'?exById(x):x;
  if(!e)return'—';
  /* A name the lifter gave a built-in is theirs, in either language. */
  if(e.ov&&ST.exOv&&ST.exOv[e.id]&&ST.exOv[e.id].name)return e.name;
  if(hasOwn(EXN,e.id))return EXN[e.id][0];
  return exOwnName(e,typeof LANGUAGE==='function'?LANGUAGE():'uk');
}
/* The name of a movement the lifter made, in one language. It carries an
   English and a Ukrainian name when both were given (the form, when it starts
   from a movement the watch named; an import that proposed both); otherwise
   the one name it was typed with stands in every language, never a mix. */
function exOwnName(e,lang){
  if(lang==='uk'&&e.custom&&e.uk)return e.uk;
  if(lang!=='uk'&&e.custom&&e.en)return e.en;
  return e.name;
}

/* A movement's name in a given language, straight from the catalogue — for
   anything that is not drawn through the translation layer: a push, a text
   built for the server, a screen on keys. English is the catalogue's own
   name; Ukrainian is the EXN name where there is one, else the English (never
   a mix). An exercise the lifter made keeps the name they typed, or the name
   they gave it in that language (exOwnName). `lang` defaults to the interface language. */
function exNameIn(x,lang){
  const e=typeof x==='string'?exById(x):x;
  if(!e)return'—';
  const l=lang||(typeof LANGUAGE==='function'?LANGUAGE():'en');
  return hasOwn(EXN,e.id)?(l==='uk'?EXN[e.id][0]:e.name):exOwnName(e,l);
}
/* Both at once, for a message that is worded later in the reader's language. */
function exNames(x){ return{en:exNameIn(x,'en'),uk:exNameIn(x,'uk')} }

/* ---------- folding ----------
   One spelling for the comparison, whatever was typed: lower case, no accents,
   and the letters that Ukrainian and Russian keyboards swap (і/и, ї/и, є/е,
   ґ/г, ы/и, э/е, ё/е) collapsed, soft sign and apostrophes dropped. «бицепс»
   and «біцепс» meet; so do «гантели» and «гантелі». */
const FOLD_MAP={'і':'и','ї':'и','є':'е','ґ':'г','ё':'е','ы':'и','э':'е','ъ':'','ь':'','ʼ':'','’':'','\'':'','`':''};
function fold(s){
  return String(s==null?'':s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')
    .replace(/[іїєґёыэъьʼ’'`]/g,c=>FOLD_MAP[c])
    .replace(/[^a-zа-я0-9]+/g,' ').trim();
}
/* The words a Russian-speaking lifter types where the Ukrainian differs by more
   than the letters above. Each pair is [typed prefix, prefix it means]. */
/* Written against the folded spelling on BOTH sides, which is the whole
   point and also where this went wrong once: «отжиман» pointed at
   «видживан», but «віджимання» folds to «виджимання», so the pair never
   fired and a very common word found nothing at all. The test beside this
   file now types each left-hand side and insists something comes back. */
const SEARCH_SYN=[
  ['присед','присид'],['ягодич','сидничн'],['ягодиц','сидничн'],
  ['подтягив','пидтягув'],['отжиман','виджиман'],['тренажор','тренажер'],
  /* the verbs a Russian-speaking lifter types for the machines */
  ['сгибан','згинан'],['разгибан','розгинан'],['сведен','зведен'],['разведен','розведен'],
  /* positions and directions */
  ['наклон','нахил'],['стоя','стояч'],['сидя','сидяч'],['лежа','лежач'],
  ['средн','середн'],['передн','передн'],['задн','задн'],['узк','вузьк'],['широк','широк'],
  /* body parts whose words share no stem across the two languages */
  ['икр','литк'],['бедр','стегн'],['голен','гомилк'],['пресс','прес'],
  ['спин','спин'],['груд','груд'],['плеч','плеч'],
  /* lifts */
  ['становая','станов'],['становой','станов'],['подем','пидйом'],['выпад','випад'],
  ['отвед','видвед'],['присяд','присид'],
  ['ног','ниг']];   // cyr-ok search words: Russian «подъем ног» for «підйом ніг», matched, never shown
const MUS_WORDS={
  chest:'груди грудні chest pecs pectorals',back:'спина спини найширші lats back',traps:'трапеції трапеція traps trapezius',
  neck:'шия шиї neck',sdelt:'середні дельти плечі плече delts shoulders side lateral',rdelt:'задні дельти плечі плече delts shoulders rear',
  fdelt:'передні дельти плечі плече delts shoulders front',biceps:'біцепс biceps',triceps:'трицепс triceps',
  forearm:'передпліччя хват forearm forearms grip',quads:'квадрицепс квадріцепс ноги quads quadriceps legs',
  hams:'задня поверхня стегна підколінні ноги hamstrings hams legs',glutes:'сідниці сідничні ягодиці glutes butt',
  calves:'литки литка calves calf',abs:'прес живіт кор abs core abdominals'};
/* The front of the neck answers to the same words as the neck. */
MUS_WORDS.neckflex=MUS_WORDS.neck;
/* Audit 2 X20: six muscles had no words, so «obliques», «lower back» or «привідні» found only a
   movement with that word in its name. Search words, matched and never shown. */
MUS_WORDS.erectors='поперек розгиначі спини erectors lower back spinal';   // cyr-ok search words in the reader's language, matched, never shown
MUS_WORDS.cuff='ротаторна манжета ротатори rotator cuff rotators';       // cyr-ok search words in the reader's language, matched, never shown
MUS_WORDS.obliques='косі бічні obliques side abs core';                  // cyr-ok search words in the reader's language, matched, never shown
MUS_WORDS.adduct='привідні приводять внутрішня стегна adductors inner thigh'; // cyr-ok search words in the reader's language, matched, never shown
MUS_WORDS.abduct='відвідні відведення зовнішня стегна abductors outer hip';  // cyr-ok search words in the reader's language, matched, never shown
MUS_WORDS.tibialis='гомілка передня великогомілковий tibialis shin';        // cyr-ok search words in the reader's language, matched, never shown

/* One entry per movement, rebuilt only when its name, muscles or equipment change. */
const _SIDX=new Map();
function exWords(e){
  const k=e.id+'|'+e.name+'|'+(e.custom?e.uk||'':'')+'|'+(e.pri||[]).join()+'|'+e.eq;
  const hit=_SIDX.get(e.id);
  if(hit&&hit.k===k)return hit;
  /* a movement of the lifter's own is found by its Ukrainian name too */
  const uk=hasOwn(EXN,e.id)?EXN[e.id]:(e.custom&&e.uk&&e.uk!==e.name?[e.uk]:null);
  const split=s=>fold(s).split(' ').filter(Boolean);
  const names=split(e.name).concat(uk?split(uk[0]):[]);
  const alias=[];
  if(uk&&uk[1])uk[1].split(',').forEach(a=>alias.push(fold(a)));
  const kw=[];
  (e.pri||[]).forEach(m=>{if(hasOwn(MUS_WORDS,m))split(MUS_WORDS[m]).forEach(w=>kw.push(w))});
  split(e.eq||'').concat(hasOwn(EQ_UK,e.eq||'')?split(EQ_UK[e.eq]):[]).forEach(w=>kw.push(w));
  const o={k,names,nEn:split(e.name).length,nUk:uk?split(uk[0]).length:99,alias,aliasWords:[].concat(...alias.map(a=>a.split(' '))),kw,
    full:fold(e.name),fullUk:uk?fold(uk[0]):'',compact:fold(e.name).replace(/ /g,'')+'|'+(uk?fold(uk[0]).replace(/ /g,''):'')};
  /* the same, split once here rather than on every search of every movement */
  o.compacts=o.compact.split('|');
  o.stems=names.map(ukStem);
  o.heads=[split(e.name)[0]].concat(uk?[split(uk[0])[0]]:[]);
  o.aliasCompact=alias.map(a=>a.replace(/ /g,''));
  _SIDX.set(e.id,o);
  return o;
}
/* Query words, each with the spellings it may stand for: the word itself, its
   Russian-to-Ukrainian synonyms, an English plural without its s, and — for the
   longer words, where Ukrainian endings differ — the word with its last one or
   two letters removed, so «присідань» still finds «присідання». */
/* English gym words written in Cyrillic letters, which is how a great many
   people type them: «бенч», «дедлифт», «свитер», «кроссовер». No alias list
   can keep up with that, because it is not a different NAME — it is the same
   English word spelled in the other alphabet. Turning the letters back
   catches the whole class at once, and what the transliteration misses by a
   letter («дедлифт» gives "dedlift") the near-miss pass picks up.
   Multi-letter first, so ж does not become z before zh is tried. */
const TRANSLIT=[['щ','sch'],['ж','zh'],['ч','ch'],['ш','sh'],['ц','ts'],['ю','yu'],['я','ya'],
  ['х','h'],['а','a'],['б','b'],['в','v'],['г','g'],['д','d'],['е','e'],['з','z'],['и','i'],
  ['й','y'],['к','k'],['л','l'],['м','m'],['н','n'],['о','o'],['п','p'],['р','r'],['с','s'],
  ['т','t'],['у','u'],['ф','f']];
function translit(w){
  let s=w;
  TRANSLIT.forEach(p=>{s=s.split(p[0]).join(p[1])});
  return /^[a-z]+$/.test(s)?s:'';
}
/* Ukrainian and Russian say the same movement in many cases: «жиму»,
   «тягу верхнього блоку», «румунську тягу», «приседания со штангой». The
   names are written in one case, so the ending a word was typed with is taken
   off and the stem looked for (written on the folded spelling: і and й are и here).
   A stem keeps three letters at least. */
const UK_END=/(ами|ями|ого|его|ому|ему|ими|ия|ие|ою|ею|ои|еи|ии|ом|ем|ам|ям|ах|ях|ов|ев|ив|ую|юю|а|я|у|ю|и|е|о)$/;   // cyr-ok case endings matched against the folded query, never shown
/* A word without its case ending: «гантелі» and «гантелей», «блоку» and
   «блока» are one word, and count as the whole word, not as a part of it. */
function ukStem(w){
  const m=w.length>=4&&/^[а-я]+$/.test(w)&&w.match(UK_END);
  return m&&w.length-m[0].length>=3?w.slice(0,-m[0].length):w;
}
const _QV=new Map();
function queryVariants(t){
  const hit=_QV.get(t);
  if(hit)return hit;
  if(_QV.size>800)_QV.clear();
  const v=queryVariants0(t);
  _QV.set(t,v);
  return v;
}
function queryVariants0(t){
  const base=[t];
  SEARCH_SYN.forEach(p=>{if(t.startsWith(p[0]))base.push(p[1]+t.slice(p[0].length))});
  if(/^[а-я]+$/.test(t)&&t.length>=3){const l=translit(t);if(l&&l!==t)base.push(l)}
  const v=base.slice();
  base.forEach(b=>{
    if(/^[a-z]+$/.test(b)){
      /* English as it is typed in a gym: plural, and the verb for doing the
         lift. "ups" is three letters and had to be allowed through, which is
         why "pull ups" found a scapular pull-up and not the pull-up. */
      if(b.length>=5&&b.endsWith('ies'))v.push(b.slice(0,-3)+'y');   // flies -> fly
      if(b.length>=3&&b.endsWith('s')&&!b.endsWith('ss'))v.push(b.slice(0,-1));
      if(b.length>=6&&b.endsWith('ing'))v.push(b.slice(0,-3));       // benching -> bench
      if(b.length>=7&&b.endsWith('ing'))v.push(b.slice(0,-3)+'e');   // raising -> raise
    }
    else if(/[а-я]/.test(b)){
      if(b.length>=6)v.push(b.slice(0,-1));
      if(b.length>=8)v.push(b.slice(0,-2));
      const m=b.length>=4&&b.match(UK_END);
      if(m&&b.length-m[0].length>=3)v.push(b.slice(0,-m[0].length));
    }
    /* a letter pressed twice: "pull upp", «брусахх» */
    const sq=b.replace(/(.)\1+/g,'$1');
    if(sq!==b&&sq.length>=2)v.push(sq);
  });
  return v.filter((x,i)=>v.indexOf(x)===i);
}
const starts=(words,v)=>words.some(w=>w.startsWith(v));
/* A phone's autocorrect slips on gym words constantly — "Overhead" becomes
   "Overheard", which is a real word, so nothing flags it and the search
   simply found nothing. How many slips a typed word may carry and still be
   the word: none up to three letters, where one edit reaches too far ("row"
   would be "raw" and "bow"), one from four to seven, two from eight
   ("extnesoin" is two swapped pairs away from "extension"). Counted on what
   was typed. */
const typoBudget=w=>w.length>=8?2:w.length>=4?1:0;
/* At most k edits apart (restricted Damerau-Levenshtein: a letter swapped,
   dropped, added, or two neighbours transposed each count one). Rows are cut
   short as soon as every cell is over the budget. */
function editsWithin(a,b,k){
  if(a===b)return true;
  const la=a.length, lb=b.length;
  if(!k||Math.abs(la-lb)>k)return false;
  let p2=null, p1=[], cur;
  for(let j=0;j<=lb;j++)p1.push(j);
  for(let i=1;i<=la;i++){
    cur=[i]; let low=i;
    for(let j=1;j<=lb;j++){
      const c=a.charAt(i-1)===b.charAt(j-1)?0:1;
      let v=Math.min(p1[j]+1,cur[j-1]+1,p1[j-1]+c);
      if(p2&&i>1&&j>1&&a.charAt(i-1)===b.charAt(j-2)&&a.charAt(i-2)===b.charAt(j-1))v=Math.min(v,p2[j-2]+1);
      cur.push(v); if(v<low)low=v;
    }
    if(low>k)return false;
    p2=p1; p1=cur;
  }
  return p1[lb]<=k;
}
/* The word as a whole, within its budget. */
const nearWord=(n,v)=>n.length>=4&&editsWithin(n,v,typoBudget(v));
/* A query word may be a word not finished yet (every word already matches
   as a prefix in the strict pass), so a near miss is also looked for against
   the START of each name word: "extentio" is one letter off the first eight
   letters of "extension". Without this the search said "Nothing found" all
   the way through a word and found the movement only when its last letter
   was typed (a friend of Ivan's, 15 Dec: "triceps extentio"). Five letters
   at least, so a stub does not reach everything. */
function nearPrefix(n,v){
  const k=typoBudget(v);
  if(v.length<5||!k)return false;
  for(let l=v.length-k;l<=v.length+k;l++)if(n.length>=l&&editsWithin(n.slice(0,l),v,k))return true;
  return false;
}
/* Points for one query word against one movement; 0 means it does not match.
   The near-miss pass is only reached when the whole query found nothing at
   all, and it scores low, so a typo never outranks a real match. */
/* A three-letter word is too short for the budget above to reach anything
   safely, but a slip at its end is still the commonest one on a phone:
   «тяа» for «тяга», «ніх» for «ніг», "dek" for "deck". One edit, against a
   word of three or four letters that begins with the same two. Near-miss
   pass only. */
const nearShort=(n,v)=>v.length===3&&n.length>=3&&n.length<=4&&n.charAt(0)===v.charAt(0)&&n.charAt(1)===v.charAt(1)&&editsWithin(n,v,1);
/* The near misses of a query word are worked out once per search, against
   every word the catalogue uses, and each movement then only asks whether one
   of its words is among them. Comparing letters movement by movement did the
   same comparisons hundreds of times over: a long exact name, which leaves
   few strict matches and so reaches this pass, took 80 ms on a desktop. */
let _NEAR=null;
function nearBegin(all){
  const vocab=new Set();
  all.forEach(e=>{const x=exWords(e);x.names.forEach(n=>vocab.add(n));x.aliasWords.forEach(n=>vocab.add(n))});
  _NEAR={vocab:Array.from(vocab),byWord:new Map()};
}
function nearSets(w){
  let r=_NEAR.byWord.get(w);
  if(r)return r;
  r={w:new Set(),p:new Set()};
  const vs=queryVariants(w).filter(v=>v.length>=4);
  _NEAR.vocab.forEach(n=>{
    if(w.length===3){if(nearShort(n,w))r.w.add(n)}
    else if(vs.some(v=>nearWord(n,v)))r.w.add(n);
    else if(vs.some(v=>nearPrefix(n,v)))r.p.add(n);
  });
  _NEAR.byWord.set(w,r);
  return r;
}
function wordScore(w,x,fuzzy){
  let best=0;
  queryVariants(w).forEach((v,i)=>{
    const pen=i?4:0;
    if(x.names.indexOf(v)>=0)best=Math.max(best,100-pen);
    else if(x.stems.indexOf(ukStem(v))>=0&&/[а-я]/.test(v))best=Math.max(best,96);
    else if(starts(x.names,v))best=Math.max(best,80-pen);
    else if(starts(x.aliasWords,v))best=Math.max(best,60-pen);
    else if(starts(x.kw,v))best=Math.max(best,25-pen);
  });
  /* The near-miss pass compares the VARIANTS too, not just what was typed.
     Transliteration lands a letter short of the real word often enough that
     it is the main reason this pass exists for Cyrillic input: «дедлифт»
     becomes "dedlift", which is one insertion from "deadlift" — and matching
     the raw Cyrillic against an English alias could never find it. */
  if(!best&&fuzzy&&w.length>=3){
    const ns=nearSets(w), has=S=>S.size&&(x.names.some(n=>S.has(n))||x.aliasWords.some(n=>S.has(n)));
    if(has(ns.w))best=w.length===3?10:15;
    else if(has(ns.p))best=12;
  }
  return best;
}
/* Movements matching a query in either language, best first. Every word of the
   query has to match something: a name, an alias, the target muscle or the
   equipment. An empty query returns the list as it came. */
function searchEx(q,list){
  const all=list||allEx(), qf=fold(q);
  if(!qf)return all.slice();
  /* Strict first. Only when that finds little does the near-miss pass run,
     so an exact search is never diluted by words that are merely close, and
     the cost of comparing letters is paid only on a query that nearly failed. */
  const hit=searchPass(all,qf,false);
  if(hit.length>=5)return hit;
  /* A handful of strict matches is not proof the query was spelled right:
     «пуловер» found the EZ-bar pullover by its Ukrainian name and hid the
     dumbbell one, «пулловер», one letter away. So a short list is followed by
     the near misses, after every strict match — a typo still never outranks
     a real one. */
  const out=hit.slice(), seen=new Set(hit.map(e=>e.id));
  const add=r=>r.forEach(e=>{if(!seen.has(e.id)){seen.add(e.id);out.push(e)}});
  /* What was typed found nothing at all: it may be the right words in the
     wrong letters — the keyboard left on the other language, or Ukrainian
     spelled in Latin. Those readings are searched next, before any near miss
     of what was typed, because when one of them matches it is the movement. */
  const alts=hit.length?[]:exAltQueries(q,qf);
  alts.forEach(a=>add(searchPass(all,a,false)));
  if(out.length<5){
    nearBegin(all);
    try{
      add(searchPass(all,qf,true));
      if(out.length<5)alts.forEach(a=>add(searchPass(all,a,true)));
    }finally{_NEAR=null}
  }
  return out;
}
/* ---------- the right words in the wrong letters ----------
   The keyboard left on the other language: «жим лежачи» typed on the English
   layout arrives as ";bv kt;fxb", "bench press" on the Ukrainian one as
   «иутср зкуіі». The key is the same, so the letter is given back key by key —
   before folding, because «ж», «б», «ю», «х», «ї», «є» sit on ; , . [ ] '.
   The Russian layout differs from the Ukrainian on four keys (ы э ъ ё), read
   back too. */
const EX_KB_LAT='qwertyuiop[]asdfghjkl;\'zxcvbnm,.';
const EX_KB_UK='йцукенгшщзхїфівапролджєячсмитьбю';   // cyr-ok the Ukrainian keyboard, key for key with EX_KB_LAT, never shown
const EX_KB_RU='йцукенгшщзхъфывапролджэячсмитьбю';   // cyr-ok the Russian keyboard, key for key with EX_KB_LAT, never shown
function exKbSwap(q){
  const s=String(q==null?'':q).toLowerCase();
  const cyr=/[а-яёіїєґ]/.test(s), lat=/[a-z]/.test(s);
  if(lat&&!cyr)return s.replace(/[a-z;',.\[\]]/g,c=>EX_KB_UK.charAt(EX_KB_LAT.indexOf(c)));
  if(cyr&&!lat)return s.replace(/[а-яёіїєґ]/g,c=>{let i=EX_KB_UK.indexOf(c);if(i<0)i=EX_KB_RU.indexOf(c);return i<0?c:EX_KB_LAT.charAt(i)});
  return '';
}
/* Ukrainian or Russian spelled in Latin letters: "zhym lezhachy",
   "stanova tyaga", "podtyagivaniya". The other direction (English in
   Cyrillic, «бенч») is TRANSLIT above. Longest letter groups first; both the
   Ukrainian h and the Russian g are г. Folding then makes і and и one. */
const DETRANS=[['shch','щ'],['sch','щ'],['zh','ж'],['kh','х'],['ch','ч'],['sh','ш'],['ts','ц'],   // cyr-ok Latin read back as Cyrillic for the search, never shown
  ['yu','ю'],['ya','я'],['ye','е'],['yi','і'],['yo','йо'],['a','а'],['b','б'],['v','в'],['w','в'],   // cyr-ok Latin read back as Cyrillic for the search, never shown
  ['h','г'],['g','г'],['d','д'],['e','е'],['z','з'],['y','и'],['i','і'],['j','й'],['k','к'],['c','к'],   // cyr-ok Latin read back as Cyrillic for the search, never shown
  ['q','к'],['l','л'],['m','м'],['n','н'],['o','о'],['p','п'],['r','р'],['s','с'],['t','т'],['u','у'],   // cyr-ok Latin read back as Cyrillic for the search, never shown
  ['f','ф'],['x','кс']];   // cyr-ok Latin letters read back as Cyrillic for the search, never shown
function detranslit(qf){
  if(!/^[a-z ]+$/.test(qf))return '';
  let out='',i=0;
  while(i<qf.length){
    let hit=null;
    for(let j=0;j<DETRANS.length;j++)if(qf.startsWith(DETRANS[j][0],i)){hit=DETRANS[j];break}
    if(hit){out+=hit[1];i+=hit[0].length}else{out+=qf.charAt(i);i++}
  }
  return out;
}
function exAltQueries(q,qf){
  const out=[];
  const push=s=>{const f=fold(s);if(f&&f!==qf&&out.indexOf(f)<0)out.push(f)};
  push(exKbSwap(q));
  push(detranslit(qf));
  return out;
}
/* The little words between: «зведення в тренажері» against a name written
   «у тренажері», «приседания со штангой», "curl with dumbbells". Ukrainian
   swaps в and у, з and із, by sound alone, so such a word is not required
   to match — as long as some other word is left to search by. Folded
   spellings (із is из here). */
const EX_STOP=new Set(['в','у','з','из','зи','зо','с','со','на','до','для','по','пид','над','вид','от','за','о','об','при','и','й','та','with','the','of','on','a','an','for','and','to']);   // cyr-ok little words dropped from the query, never shown
function searchPass(all,qf,fuzzy){
  const typed=qf.split(' ');
  const kept=typed.filter(w=>!EX_STOP.has(w));
  const words=kept.length?kept:typed;
  /* called on its own (the import's matcher does), the near misses are set up here */
  const own=fuzzy&&!_NEAR;
  if(own)nearBegin(all);
  try{return searchScore(all,words,typed,qf,fuzzy)}finally{if(own)_NEAR=null}
}
function searchScore(all,words,typed,qf,fuzzy){
  /* The whole query, also in Latin letters. The bonuses below are the strong
     ones — they are what puts the movement a person actually meant at the
     top — and they compare the query as a PHRASE. Without this they never
     see «бенч», because the alias is written "bench": the word-level
     transliteration found the movement but could not promote it, so a lifter
     typing the single most common word for the lift got Bench Dip first. */
  const qfs=[qf];
  const lat=typed.map(w=>(/^[а-я]+$/.test(w)&&w.length>=3?(translit(w)||w):w)).join(' ');
  if(lat!==qf)qfs.push(lat);
  const qcs=qfs.map(s=>s.replace(/ /g,''));
  const out=[];
  all.forEach(e=>{
    const x=exWords(e);
    let sc=0, ok=true;
    for(let i=0;i<words.length;i++){const s=wordScore(words[i],x,fuzzy);if(!s){ok=false;break}sc+=s}
    if(!ok){
      /* «pullup» for "Pull Up", «хіптраст» for «Хіп-траст» */
      if(qcs.some(c=>c.length>=4&&x.compacts.some(n=>n.indexOf(c)>=0)))sc=50;
      else if(qcs.some(c=>c.length>=3&&x.aliasCompact.some(a=>a.indexOf(c)>=0)))sc=45;
      else return;
    }
    /* of two movements the words fit equally, the one with fewer words left over is the closer */
    sc-=Math.max(0,Math.min(x.nEn,x.nUk)-typed.length)*4;
    if(qfs.some(s=>x.full===s||x.fullUk===s))sc+=200;
    else if(qfs.some(s=>x.alias.indexOf(s)>=0))sc+=180;   // a name another app uses for exactly this movement
    /* The last word, for movements the query fits equally well. A movement
       the world has many names for is the one a bare word means: "curls" is
       the barbell curl, not the band curl, and the catalogue already knows
       which is which, because the names other apps use were written down for
       it. Small on purpose — it separates a tie, it never overturns a better
       match. */
    sc+=Math.min(x.alias.length,6)*3;
    /* The word a name starts with says what the movement IS: «жим лежачи» is
       a press done lying, «Жим гантелей лежачи», before «Французький жим
       лежачи», whose «жим» only describes it (the coordinator's check of
       #272, 21 Dec). Bigger than the alias tie-break, far below a word that
       does not match. */
    if(x.heads.indexOf(typed[0])>=0)sc+=20;
    out.push({e,sc});
  });
  out.sort((a,b)=>b.sc-a.sc||(a.e.name<b.e.name?-1:1));
  return out.map(o=>o.e);
}

/* ---------- narrowing a list ----------
   A query says what to look for; these say what to look among. Kept here,
   beside the search, because both pickers need the same answer and a test
   can then ask it without a screen.

   f.mus is a muscle key or a group key ("legs"); f.eq is an equipment key
   or a group key ("free"). Anything unrecognised narrows nothing, so a
   filter that is no longer in the data cannot empty the list silently.

   A movement is counted for the muscle it is PRIME MOVER for, which is the
   same rule the volume landmarks use (muscles.js): a chin-up is back work
   that the biceps help with, and listing it under biceps would promise
   direct work the engine does not count. */
function exMatchMus(e,k){
  if(!k)return true;
  /* '=back' is the muscle itself, not the group that has the same key. */
  if(k.charAt(0)==='=')return (e.pri||[]).indexOf(k.slice(1))>=0;
  const g=typeof musGroupBy==='function'?musGroupBy(k):null;
  const want=g?g.mus:[k];
  return (e.pri||[]).some(m=>want.indexOf(m)>=0);
}
function exMatchEq(e,k){
  if(!k)return true;
  /* '=machine' is that equipment alone, not the group that has the same key. */
  if(k.charAt(0)==='=')return e.eq===k.slice(1);
  const g=typeof eqGroupBy==='function'?eqGroupBy(k):null;
  const want=g?g.eq:[k];
  return want.indexOf(e.eq)>=0;
}
function filterEx(list,f){
  f=f||{};
  if(!f.mus&&!f.eq)return (list||[]).slice();
  return (list||[]).filter(e=>exMatchMus(e,f.mus)&&exMatchEq(e,f.eq));
}

/* ---------- what a set of this movement records ----------
     wr    weight x reps - the default
     reps  reps only, with an optional added weight (pull-ups, dips)
     time  a hold, in seconds, done a few times (plank, dead hang)
     dist  distance and time (treadmill, bike, rowing machine)
     dur   ONE block of time, in minutes (warm-up, cool-down, stretching,
           mobility) - no sets, no reps, no rest timer

   Ivan's plan showed "Warm Up - Reps 1-1, Rest 2:30". A warm-up is ten
   minutes, not one repetition with two and a half minutes of recovery
   after it. The kind was guessed from the name, and only for a movement
   the lifter had made himself; anything in the catalogue was weight x reps
   whatever it was. Guessing from a name is the wrong mechanism anyway - it
   cannot know what "Warm Up" is and it never will - so the catalogue now
   SAYS what each of these records, and the name patterns are left only for
   a movement that arrived from an import and matched nothing.

   dur and dist are not hypertrophy: trackVolume() says so once, and every
   count of sets, every landmark and every piece of advice reads it rather
   than listing the kinds again.                                           */
const EX_TRACKS=['wr','reps','time','dist','dur'];
const EX_HOLD_IDS={s_plank:1,s_side_plank:1,s_weighted_plank:1,s_hollow_hold:1,s_copenhagen_plank:1,
  s_weighted_side_plank:1,s_front_lever_hold:1,s_handstand_hold:1,s_dead_hang:1,s_wall_sit:1,
  s_isometric_neck_hold:1,s_l_sit_hold:1,s_reverse_plank:1,
  /* audit 2 X14: held, not repped — they were logged weight × reps */
  s_elevated_feet_plank:1,s_extended_plank:1,s_side_plank_with_leg_lift:1,s_spanish_squat:1};
const EX_DIST_RE=/\b(treadmill|cycling|bike|biking|cycle|spin|running|run|jog|jogging|walking|walk|hike|hiking|rowing machine|rower|erg|elliptical|cross trainer|stair ?master|stair climber|stepper|swim|swimming|skierg|ski erg|assault|airdyne|бігова|доріжка|велотренажер|велосипед|біг|ходьба|еліпс|гребний)\b/i;
const EX_HOLD_RE=/\b(plank|hold|dead hang|hang|wall sit|l-sit|hollow|планка|утримання|вис)\b/i;
/* One block of time: a warm-up, a cool-down, stretching, mobility. Matched
   only on a movement that came from an import with no catalogue entry. */
const EX_DUR_RE=/\b(warm[- ]?up|warmup|cool[- ]?down|cooldown|stretch|stretching|mobility|foam roll(ing)?|activation|prehab|rehab|розминка|розминку|заминка|розтяжка|розтягування|мобіліті|мобільність)\b/i;
function exTrack(ex){
  if(!ex)return'wr';
  if(EX_TRACKS.indexOf(ex.track)>=0)return ex.track;   // what the catalogue, or the lifter, says
  if(EX_HOLD_IDS[ex.id])return'time';
  if(!ex.custom)return'wr';
  const n=String(ex.name||'');
  if(EX_DUR_RE.test(n))return'dur';
  /* "Walking Lunge" and "Farmers Walk" are loaded movements: a weight in
     the name beats a word that sounds like cardio. */
  if(EX_DIST_RE.test(n)&&!/lunge|farmer|carry|crunch|raise|curl|press|row\b|squat|deadlift|випад/i.test(n))return'dist';
  if(EX_HOLD_RE.test(n))return'time';
  return'wr';
}
/* Can this movement be done with no added load at all — the lifter's own body
   is the weight? Then an empty weight box means "nothing added", not "forgot
   to type it", and a ticked set records 0 kg (Ivan, 15 Dec, a back extension
   with 15 reps and no kg was refused). The catalogue's equipment says so;
   an assisted movement logs the help, and help is not weight, so it keeps
   asking. Bars, dumbbells, machines, cables and plates keep asking too. */
const exNoLoadOk=ex=>!!(ex&&ex.eq==='bodyweight'&&!ex.asst);
/* Does a set of this kind count as hypertrophy volume? Cardio and a block
   of warming up do not: they belong in the session, not in the week's sets
   against MEV and MRV. */
const trackVolume=t=>t!=='dist'&&t!=='dur';
const exCountsVolume=ex=>trackVolume(exTrack(ex));
/* Does this kind have sets, reps and a rest timer at all? */
const trackHasSets=t=>t!=='dur';
const trackHasReps=t=>t==='wr'||t==='reps';
/* Slot defaults by kind: a run is one long effort, a hold a few short ones,
   a warm-up one block of ten minutes. */
function trackSlot(t){
  if(t==='dur')return{sets:1,sec:600};
  if(t==='dist')return{sets:1,sec:1800};
  if(t==='time')return{sets:3,sec:45};
  return null;
}
/* A set counts as done work by what its kind records. */
function setHasWork(s,t){
  if(t==='time'||t==='dur')return s.sec>0;
  if(t==='dist')return s.sec>0||s.km>0;
  return s.reps>0;
}

/* ---------- your own exercises ----------
   They live in ST.customEx, the same list the Hevy import fills, and read the
   same everywhere: exById finds them, so a plan, the volume landmarks and the
   progression view treat them as they treat a built-in. A custom movement never
   claims anything at long length (len 0). */
const EX_EQ=['barbell','dumbbell','machine','cable','smith','bodyweight','band','kettlebell','plate','other'];
const EX_NAME_MAX=60;
const exKey=s=>fold(s).replace(/ /g,'');
function cleanName(s){return String(s==null?'':s).replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,EX_NAME_MAX).trim()}
/* The existing movement that goes by this name, English or Ukrainian, or null. */
function findExByName(name,exceptId){
  const k=exKey(name); if(!k)return null;
  return allEx().find(e=>e.id!==exceptId&&(exKey(e.name)===k||(hasOwn(EXN,e.id)&&exKey(EXN[e.id][0])===k)||
    (e.custom&&e.uk&&exKey(e.uk)===k)))||
    /* the English name a movement had before the audit of 14 Dec renamed it (catalog.js `was`) */
    allEx().find(e=>e.id!==exceptId&&e.was&&exKey(e.was)===k)||
    /* a name folded into another movement (domain/exercise-merge.js) */
    (typeof exMergedByName==='function'?exMergedByName(name):null);
}
/* A cleaned exercise from form input, or {err}. err: 'name' (empty), 'muscle'
   (no target muscle that the landmarks know), 'dup' (with the one it matches). */
function buildCustomEx(o,exceptId){
  const name=cleanName(o&&o.name);
  if(!name)return{err:'name'};
  const track=EX_TRACKS.indexOf(o.track)>=0?o.track:'wr';
  const pri=[].concat(o.pri||[]).filter((k,i,a)=>hasOwn(MUS,k)&&a.indexOf(k)===i).slice(0,2);
  /* Cardio and a block of warming up need no target muscle: neither is
     counted against the landmarks. */
  if(!pri.length&&trackVolume(track))return{err:'muscle'};
  const sec=[].concat(o.sec||[]).filter((k,i,a)=>hasOwn(MUS,k)&&pri.indexOf(k)<0&&a.indexOf(k)===i).slice(0,4);
  /* A Ukrainian name beside the main one (the form asks for it when it starts
     from a movement the watch named in English): the main one is then the
     English. Without it both stay '' — a value, so an edit that clears it
     travels to the other device. */
  const ukRaw=cleanName(o&&o.uk), uk=ukRaw&&exKey(ukRaw)!==exKey(name)?ukRaw:'';
  const dup=findExByName(name,exceptId)||(uk?findExByName(uk,exceptId):null);
  if(dup)return{err:'dup',dup};
  const ex={name,uk,en:uk?name:'',pri,sec,eq:EX_EQ.indexOf(o.eq)>=0?o.eq:'other',t:o.t==='compound'?'compound':'isolation',len:0,custom:true,track};
  if(pri.indexOf('neck')>=0||pri.indexOf('neckflex')>=0)ex.rirMin=1;
  return{ex};
}
function addCustomEx(o){
  const r=buildCustomEx(o);
  if(r.err)return r;
  r.ex.id='u_'+uid();
  ST.customEx.push(r.ex);
  r.saved=save();
  return r;
}
/* Change a custom exercise in place. Its id, and so every logged set and every
   plan slot that points at it, stays. */
function updateCustomEx(id,o){
  const cur=ST.customEx.find(e=>e.id===id);
  if(!cur)return{err:'missing'};
  const r=buildCustomEx(o,id);
  if(r.err)return r;
  if(r.ex.track!==exTrack(cur)&&exHasHistory(id))return{err:'track'};
  ['name','pri','sec','eq','t','track'].forEach(k=>cur[k]=r.ex[k]);
  /* the two names are rewritten only by a form that showed both (o.uk given) */
  if(o&&o.uk!=null){cur.uk=r.ex.uk;cur.en=r.ex.en}
  else if(cur.en)cur.en=r.ex.name;                                   // one name shown, one name kept: never a stale English
  if(r.ex.rirMin)cur.rirMin=r.ex.rirMin; else delete cur.rirMin;
  r.ex=cur; r.saved=save();
  return r;
}

/* ---------- changing a built-in movement ----------
   A built-in cannot be edited in place — the catalogue is shared and fixed —
   so what the lifter changes is kept beside it (ST.exOv, see exById). Only
   what differs from the catalogue is stored; the same values as the catalogue
   store nothing. The form validates exactly as for one's own movement. */
const exHasHistory=id=>(ST.sessions||[]).some(s=>(s.entries||[]).some(en=>en.exId===id))||
  !!(ST.draft&&(ST.draft.entries||[]).some(en=>en.exId===id));
function exOvEdit(id,o){
  const base=CAT.find(e=>e.id===id); if(!base)return{err:'missing'};
  const r=buildCustomEx(o,id);
  if(r.err)return r;
  /* What a movement records cannot change under sets already logged. */
  if(r.ex.track!==exTrack(exById(id))&&exHasHistory(id))return{err:'track'};
  const rec={at:Date.now()};
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(r.ex.name!==base.name&&!(hasOwn(EXN,id)&&r.ex.name===EXN[id][0]))rec.name=r.ex.name;
  if(!same(r.ex.pri,base.pri))rec.pri=r.ex.pri;
  if(!same(r.ex.sec,base.sec||[]))rec.sec=r.ex.sec;
  if(r.ex.eq!==base.eq)rec.eq=r.ex.eq;
  if(r.ex.t!==base.t)rec.t=r.ex.t;
  if(r.ex.track!==exTrack(base))rec.track=r.ex.track;
  ST.exOv=ST.exOv||{};
  ST.exOv[id]=rec;
  return{ex:exById(id),saved:save()};
}
/* Back to the catalogue: an empty record, so the reset travels. */
function exOvReset(id){
  if(!CAT.some(e=>e.id===id))return false;
  ST.exOv=ST.exOv||{};
  ST.exOv[id]={at:Date.now()};
  return save();
}
const exOvActive=id=>!!(ST.exOv&&ST.exOv[id]&&EX_OV_FIELDS.some(k=>ST.exOv[id][k]!=null));

/* ---------- putting right what was stored before the kinds existed ----------

   Ivan's plan said "Warm Up — Reps 1–1, Rest 2:30", and that is in his saved
   mesocycle, not only on the screen. Every plan slot and every logged entry
   for a movement that is one block of time was written as weight × reps,
   because nothing knew any better when it was written.

   So it is put right once, where state arrives — the same place everything
   else is normalised. A slot becomes one block: the ten minutes trackSlot()
   suggests unless a duration was already recorded, one "set" in every week
   including the deload, and the repetitions cleared. A logged entry keeps
   whatever time it has and loses the reps and the weight, which were never
   anything a person entered for it.

   Returns how many it changed, so the caller can decide whether to save. */
function fixTimedRecords(st){
  st=st||(typeof ST!=='undefined'?ST:null);
  if(!st)return 0;
  let n=0;
  const kindOf=id=>exTrack(typeof exById==='function'?exById(id):null);

  (st.mesos||[]).forEach(function(m){
    (m.days||[]).forEach(function(d){
      (d.slots||[]).forEach(function(sl){
        if(!sl||!sl.exId)return;
        const tk=kindOf(sl.exId);
        if(trackHasSets(tk))return;
        const ts=trackSlot(tk)||{sets:1,sec:600};
        let hit=false;
        if(!(sl.sec>0)){sl.sec=ts.sec;hit=true}
        if(Array.isArray(sl.ws)&&sl.ws.some(function(x){return x!==1})){sl.ws=sl.ws.map(function(){return 1});hit=true}
        if(sl.dl!==1){sl.dl=1;hit=true}
        /* The repetitions are what showed as "1–1". A slot has no field to
           say "none", so they are put back to the catalogue's range and
           simply never drawn for this kind. */
        if(hit)n++;
      });
    });
  });

  const fixEntry=function(en){
    if(!en||!en.exId)return;
    const tk=kindOf(en.exId);
    if(trackHasSets(tk))return;
    const ts=trackSlot(tk)||{sets:1,sec:600};
    let hit=false;
    /* One block: if several were recorded, their time is one block's time. */
    if(Array.isArray(en.sets)&&en.sets.length>1){
      const sec=en.sets.reduce(function(a,s){return a+(+s.sec||0)},0);
      const done=en.sets.some(function(s){return s.done});
      en.sets=[Object.assign({},en.sets[0],{sec:sec||en.sets[0].sec||'',done:done})];
      hit=true;
    }
    (en.sets||[]).forEach(function(s){
      if(s.reps!==''&&s.reps!=null){s.reps='';hit=true}
      if(s.w!==''&&s.w!=null){s.w='';hit=true}
      if(s.rir!==''&&s.rir!=null){s.rir='';hit=true}
    });
    if(en.tgt&&(en.tgt.lo!=null||en.tgt.hi!=null||en.tgt.reps!=null||en.tgt.rir!=null)){
      en.tgt={w:null,reps:null,rir:null,sec:en.tgt.sec||ts.sec};hit=true;
    }
    if(hit)n++;
  };
  (st.sessions||[]).forEach(function(s){(s.entries||[]).forEach(fixEntry)});
  if(st.draft)(st.draft.entries||[]).forEach(fixEntry);
  return n;
}
