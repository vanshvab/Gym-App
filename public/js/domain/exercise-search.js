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
  return hasOwn(EXN,e.id)?EXN[e.id][0]:e.name;
}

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
const SEARCH_SYN=[['присед','присид'],['ягодич','сидничн'],['ягодиц','сидничн'],['подтягив','пидтягув'],['отжиман','видживан'],
  ['тренажор','тренажер'],['ноги','ноги']];
const MUS_WORDS={
  chest:'груди грудні chest pecs pectorals',back:'спина спини найширші lats back',traps:'трапеції трапеція traps trapezius',
  neck:'шия шиї neck',sdelt:'середні дельти плечі плече delts shoulders side lateral',rdelt:'задні дельти плечі плече delts shoulders rear',
  fdelt:'передні дельти плечі плече delts shoulders front',biceps:'біцепс biceps',triceps:'трицепс triceps',
  forearm:'передпліччя хват forearm forearms grip',quads:'квадрицепс квадріцепс ноги quads quadriceps legs',
  hams:'задня поверхня стегна підколінні ноги hamstrings hams legs',glutes:'сідниці сідничні ягодиці glutes butt',
  calves:'литки литка calves calf',abs:'прес живіт кор abs core abdominals'};

/* One entry per movement, rebuilt only when its name, muscles or equipment change. */
const _SIDX=new Map();
function exWords(e){
  const k=e.id+'|'+e.name+'|'+(e.pri||[]).join()+'|'+e.eq;
  const hit=_SIDX.get(e.id);
  if(hit&&hit.k===k)return hit;
  const uk=hasOwn(EXN,e.id)?EXN[e.id]:null;
  const split=s=>fold(s).split(' ').filter(Boolean);
  const names=split(e.name).concat(uk?split(uk[0]):[]);
  const alias=[];
  if(uk&&uk[1])uk[1].split(',').forEach(a=>alias.push(fold(a)));
  const kw=[];
  (e.pri||[]).forEach(m=>{if(hasOwn(MUS_WORDS,m))split(MUS_WORDS[m]).forEach(w=>kw.push(w))});
  split(e.eq||'').concat(hasOwn(EQ_UK,e.eq||'')?split(EQ_UK[e.eq]):[]).forEach(w=>kw.push(w));
  const o={k,names,nEn:split(e.name).length,nUk:uk?split(uk[0]).length:99,alias,aliasWords:[].concat(...alias.map(a=>a.split(' '))),kw,
    full:fold(e.name),fullUk:uk?fold(uk[0]):'',compact:fold(e.name).replace(/ /g,'')+'|'+(uk?fold(uk[0]).replace(/ /g,''):'')};
  _SIDX.set(e.id,o);
  return o;
}
/* Query words, each with the spellings it may stand for: the word itself, its
   Russian-to-Ukrainian synonyms, an English plural without its s, and — for the
   longer words, where Ukrainian endings differ — the word with its last one or
   two letters removed, so «присідань» still finds «присідання». */
function queryVariants(t){
  const base=[t];
  SEARCH_SYN.forEach(p=>{if(t.startsWith(p[0]))base.push(p[1]+t.slice(p[0].length))});
  const v=base.slice();
  base.forEach(b=>{
    if(/^[a-z]+$/.test(b)){if(b.length>3&&b.endsWith('s')&&!b.endsWith('ss'))v.push(b.slice(0,-1))}
    else if(/[а-я]/.test(b)){if(b.length>=6)v.push(b.slice(0,-1));if(b.length>=8)v.push(b.slice(0,-2))}
  });
  return v;
}
const starts=(words,v)=>words.some(w=>w.startsWith(v));
/* One edit apart: a letter swapped, dropped, added, or two transposed.
   A phone's autocorrect does this to gym words constantly — "Overhead"
   becomes "Overheard", which is a real word, so nothing flags it and the
   search simply finds nothing. Short words are excluded: at three letters
   one edit reaches too far, and "row" would match "raw" and "bow". */
function oneEdit(a,b){
  if(a===b)return true;
  const la=a.length, lb=b.length;
  if(la<4||lb<4||Math.abs(la-lb)>1)return false;
  let i=0,j=0,e=0;
  while(i<la&&j<lb){
    if(a.charAt(i)===b.charAt(j)){i++;j++;continue}
    if(++e>1)return false;
    if(la===lb){
      if(a.charAt(i+1)===b.charAt(j)&&a.charAt(i)===b.charAt(j+1)){i+=2;j+=2;continue}
      i++;j++;
    } else if(la>lb) i++; else j++;
  }
  return e+(la-i)+(lb-j)<=1;
}
/* Points for one query word against one movement; 0 means it does not match.
   The near-miss pass is only reached when the whole query found nothing at
   all, and it scores low, so a typo never outranks a real match. */
function wordScore(w,x,fuzzy){
  let best=0;
  queryVariants(w).forEach((v,i)=>{
    const pen=i?4:0;
    if(x.names.indexOf(v)>=0)best=Math.max(best,100-pen);
    else if(starts(x.names,v))best=Math.max(best,80-pen);
    else if(starts(x.aliasWords,v))best=Math.max(best,60-pen);
    else if(starts(x.kw,v))best=Math.max(best,25-pen);
  });
  if(!best&&fuzzy&&w.length>=4&&
     (x.names.some(n=>oneEdit(n,w))||x.aliasWords.some(n=>oneEdit(n,w))))best=15;
  return best;
}
/* Movements matching a query in either language, best first. Every word of the
   query has to match something: a name, an alias, the target muscle or the
   equipment. An empty query returns the list as it came. */
function searchEx(q,list){
  const all=list||allEx(), qf=fold(q);
  if(!qf)return all.slice();
  /* Strict first. Only when that finds nothing does the near-miss pass run,
     so an exact search is never diluted by words that are merely close, and
     the cost of comparing letters is paid only on a query that failed. */
  const hit=searchPass(all,qf,false);
  return hit.length?hit:searchPass(all,qf,true);
}
function searchPass(all,qf,fuzzy){
  const words=qf.split(' '), qc=qf.replace(/ /g,'');
  const out=[];
  all.forEach(e=>{
    const x=exWords(e);
    let sc=0, ok=true;
    for(let i=0;i<words.length;i++){const s=wordScore(words[i],x,fuzzy);if(!s){ok=false;break}sc+=s}
    if(!ok){
      /* «pullup» for "Pull Up", «хіптраст» for «Хіп-траст» */
      if(qc.length>=4&&x.compact.split('|').some(c=>c.indexOf(qc)>=0))sc=50;
      else if(qc.length>=3&&x.alias.some(a=>a.replace(/ /g,'').indexOf(qc)>=0))sc=45;
      else return;
    }
    /* of two movements the words fit equally, the one with fewer words left over is the closer */
    sc-=Math.max(0,Math.min(x.nEn,x.nUk)-words.length)*4;
    if(x.full===qf||x.fullUk===qf)sc+=200;
    else if(x.alias.indexOf(qf)>=0)sc+=180;   // a name another app uses for exactly this movement
    out.push({e,sc});
  });
  out.sort((a,b)=>b.sc-a.sc||(a.e.name<b.e.name?-1:1));
  return out.map(o=>o.e);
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
  return allEx().find(e=>e.id!==exceptId&&(exKey(e.name)===k||(hasOwn(EXN,e.id)&&exKey(EXN[e.id][0])===k)))||null;
}
/* A cleaned exercise from form input, or {err}. err: 'name' (empty), 'muscle'
   (no target muscle that the landmarks know), 'dup' (with the one it matches). */
function buildCustomEx(o,exceptId){
  const name=cleanName(o&&o.name);
  if(!name)return{err:'name'};
  const pri=[].concat(o.pri||[]).filter((k,i,a)=>hasOwn(MUS,k)&&a.indexOf(k)===i).slice(0,2);
  if(!pri.length)return{err:'muscle'};
  const sec=[].concat(o.sec||[]).filter((k,i,a)=>hasOwn(MUS,k)&&pri.indexOf(k)<0&&a.indexOf(k)===i).slice(0,4);
  const dup=findExByName(name,exceptId);
  if(dup)return{err:'dup',dup};
  const ex={name,pri,sec,eq:EX_EQ.indexOf(o.eq)>=0?o.eq:'other',t:o.t==='compound'?'compound':'isolation',len:0,custom:true};
  if(pri.indexOf('neck')>=0)ex.rirMin=1;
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
  ['name','pri','sec','eq','t'].forEach(k=>cur[k]=r.ex[k]);
  if(r.ex.rirMin)cur.rirMin=r.ex.rirMin; else delete cur.rirMin;
  r.ex=cur; r.saved=save();
  return r;
}
