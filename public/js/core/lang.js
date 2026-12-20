/* OVERHUMAN — the interface language, and text by key
   Layer rule: files under domain/ and core/ never touch the DOM.

   English is the source language. Every string is written in English first and
   Ukrainian is its translation, side by side in one entry:

     strings('food',{
       add:        ['Add food', 'Додати їжу'],
       items:      {en:{one:'{n} item', other:'{n} items'},
                    uk:{one:'{n} продукт', few:'{n} продукти', many:'{n} продуктів', other:'{n} продукту'}},
     });
     t('food.add')            → 'Add food' / 'Додати їжу'
     t('food.items',{n:21})   → '21 items' / '21 продукт'

   A sentence with a number or a name in it is ONE key with a placeholder, never
   pieces glued together: the word order differs between the languages, and a
   glued sentence is how "Cancel імпорт" happened. The number is formatted for
   the language (1.5 → "1,5" in Ukrainian), and the plural form is picked by
   Intl.PluralRules, so 1 / 2–4 / 5+ / 11–14 / 21 are the language's own rules,
   not ours. A missing Ukrainian falls back to the English — never to a mix.

   The old way still works next to this one: data/i18n.js translates rendered
   Ukrainian into English phrase by phrase (tr()). Screens move to keys one at a
   time; tr() leaves English text alone, so a migrated screen passes through it
   untouched. */

/* ---------- which language ---------- */

/* Languages written in Cyrillic. A person whose phone is set to one of them
   reads Ukrainian far more easily than English, so they get Ukrainian; every
   other language gets English. Serbian counts unless it says it is the Latin
   script. */
const CYRILLIC_LANGS=['uk','ru','be','bg','sr','mk','kk','ky','tg','tt','ba','cv','mn','os','ab','ce','sah','bua','rue'];

/* The language a new person gets, from the languages the device lists.
   Ukrainian anywhere in the list wins (a phone set to English with Ukrainian
   second is still a Ukrainian reader). Otherwise the device's FIRST language
   decides: Cyrillic → Ukrainian, anything else → English. Nothing listed →
   English. `langs` is passed in by the tests; the app reads the device. */
function detectLang(langs){
  try{
    let l=langs;
    if(l==null){
      const nav=typeof navigator!=='undefined'?navigator:null;
      l=nav?(nav.languages&&nav.languages.length?nav.languages:[nav.language||'']):[];
    }
    l=Array.prototype.map.call(l||[],x=>String(x||'').trim().toLowerCase()).filter(Boolean);
    if(l.some(x=>x.split(/[-_]/)[0]==='uk'))return'uk';
    if(!l.length)return'en';
    const parts=l[0].split(/[-_]/);
    if(parts.indexOf('latn')>0)return'en';
    return CYRILLIC_LANGS.indexOf(parts[0])>=0?'uk':'en';
  }catch(e){ return'en' }
}
/* The choice made in the settings always wins over the device. */
function LANGUAGE(){ const s=typeof ST!=='undefined'&&ST.settings; return(s&&(s.lang==='uk'||s.lang==='en')&&s.lang)||detectLang() }
function LOC(){ return LANGUAGE()==='en'?'en-GB':'uk-UA' }

/* ---------- the strings ---------- */

/* Every key, as 'area.name' → {en, uk}. Filled by strings() from the files in
   data/strings/, one file per area of the app. */
const STR={};

/* Register an area's strings. An entry is [en, uk] or {en, uk}; either value
   may be a plural object. English is required — an entry without it is a bug
   and is refused here, loudly, at load. */
function strings(area,table){
  Object.keys(table).forEach(function(name){
    const v=table[name], key=area+'.'+name;
    const e=Array.isArray(v)?{en:v[0],uk:v[1]}:{en:v.en,uk:v.uk};
    if(e.en==null||e.en==='')throw new Error('string '+key+' has no English');
    if(Object.prototype.hasOwnProperty.call(STR,key))throw new Error('string '+key+' is defined twice');
    STR[key]=e;
  });
}

/* Plural category of n in the interface language: 'one', 'few', 'many' or
   'other'. Intl knows the rules; the formats object is built once per language. */
const PLURAL_RULES={};
function pluralCat(n,lang){
  const l=lang||LANGUAGE();
  const r=PLURAL_RULES[l]||(PLURAL_RULES[l]=new Intl.PluralRules(l==='en'?'en-GB':'uk-UA'));
  return r.select(Number(n));
}
/* A plural object picks its form; a missing form falls back to 'other', and
   Ukrainian 'other' (fractions: 1,5 кілограма) to 'few'. */
function pickForm(v,n,lang){
  if(v==null||typeof v!=='object')return v;
  if(n==null||isNaN(Number(n)))return v.other!=null?v.other:v.many;
  const c=pluralCat(n,lang);
  if(v[c]!=null)return v[c];
  if(c==='other'&&v.few!=null)return v.few;
  return v.other!=null?v.other:v.many;
}

/* A number as the language writes it: 1.5 → "1,5", 12500 → "12 500".
   One formatter per language and pattern, as fmtDateOf below: the old-design
   Progress tab made a new Intl.NumberFormat for each of its 111 numbers on
   every draw, about a sixth of the draw (perf-budget, 20 Dec). */
const FMTNUM={};
function fmtNum(n,opts){
  const x=Number(n);
  if(!isFinite(x))return String(n);
  const loc=LOC(), k=loc+'|'+(opts?JSON.stringify(opts):'');
  return(FMTNUM[k]||(FMTNUM[k]=new Intl.NumberFormat(loc,Object.assign({maximumFractionDigits:2},opts||{})))).format(x);
}
/* A fixed number of decimals, the language's way: toFixed() for the screen
   (fmtFix(2.5,1) → "2,5" / "2.5"). toFixed() itself is for markup only —
   coordinates, widths — never for text a person reads. */
function fmtFix(n,d){ return fmtNum(n,{minimumFractionDigits:d||0,maximumFractionDigits:d||0}) }
/* A change with its sign: "+1,2", "−0,3" (a real minus, U+2212, never a
   hyphen), "0" with none. `d` decimals, or up to two when left out. */
function fmtSigned(n,d){
  const x=Number(n); if(!isFinite(x))return String(n);
  const o=d==null?{}:{minimumFractionDigits:d,maximumFractionDigits:d};
  const a=fmtNum(Math.abs(x),o);
  return(Number(a.replace(/[^\d]/g,''))===0?'':(x>0?'+':'−'))+a;
}
/* A date as the language writes it. `d` is a Date, a timestamp or 'YYYY-MM-DD'
   (read as a local date, not UTC midnight). */
function fmtDate(d,opts){
  let x=d;
  if(typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)){const p=d.split('-');x=new Date(+p[0],+p[1]-1,+p[2])}
  else if(!(d instanceof Date))x=new Date(d);
  if(isNaN(x.getTime()))return'';
  return fmtDateOf(LOC(),opts||{day:'numeric',month:'short'}).format(x);
}
/* One formatter per language and pattern: making an Intl.DateTimeFormat costs
   far more than using one, and a strip of 42 days made two per day (perf, 11 Dec). */
const FMTDATE={};
function fmtDateOf(loc,opts){
  const k=loc+'|'+JSON.stringify(opts);
  return FMTDATE[k]||(FMTDATE[k]=new Intl.DateTimeFormat(loc,opts));
}

/* The text for a key in the interface language, with {placeholders} filled.
   A number in the params is formatted for the language; a string is put in as
   it is (escape it, or fence it with usr(), where the person typed it). An
   unknown key returns the key itself so it shows up on screen and in the tests
   instead of an empty gap. */
function t(key,params){
  const e=STR[key];
  if(!e)return key;
  const lang=LANGUAGE(), p=params||{};
  let v=lang==='uk'&&e.uk!=null&&e.uk!==''?pickForm(e.uk,p.n,'uk'):null;
  if(v==null||v==='')v=pickForm(e.en,p.n,'en');          // no Ukrainian (or no such form): the English, whole
  return String(v).replace(/\{(\w+)\}/g,function(m,k){
    if(!Object.prototype.hasOwnProperty.call(p,k)||p[k]==null)return m;
    return typeof p[k]==='number'?fmtNum(p[k]):String(p[k]);
  });
}
