/* OVERHUMAN — "Erase data" knows every place the app keeps something (Ivan, 28 Dec: «якщо вона стирає все, то треба
   показувати, що це все»). domain/wipe.js gives each store one kind; this reads the code for stores and fails on one that
   has none, so a new one cannot be left behind.

     node test/wipe-kinds.test.js                                                                                      */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
const none=(l,m)=>{if(l.length)throw new Error(m+': '+l.join(', '))};
const files=[];(function walk(d){fs.readdirSync(d,{withFileTypes:true}).forEach(e=>{const p=path.join(d,e.name);if(e.isDirectory()){if(e.name!=='vendor')walk(p)}else if(/\.js$/.test(e.name))files.push(p)})})(path.join(ROOT,'js'));
const src=files.filter(f=>!/domain\/wipe\.js$/.test(f)).map(f=>[path.relative(ROOT,f),fs.readFileSync(f,'utf8').replace(/\/\*[\s\S]*?\*\//g,' ').replace(/(^|[^:'"])\/\/[^\n]*/g,'$1')]);
const all=src.map(x=>x[1]).join('\n');
const C={console,Date};vm.createContext(C);
vm.runInContext(fs.readFileSync(path.join(ROOT,'js/core/store.js'),'utf8').match(/function blank\(\)\{return\{[\s\S]*?\n\}\}/)[0]+'\n'+fs.readFileSync(path.join(ROOT,'js/domain/wipe.js'),'utf8')+
  '\nthis.X={WIPE_KINDS,WIPE_STATE,WIPE_KEYS,WIPE_DBS,WIPE_PICS,WIPE_GONE,WIPE_LOG,WIPE_FORMS,WIPE_KEEP,blank}',C);
const X=C.X, uniq=l=>[...new Set(l)].sort(), grab=(re,s)=>uniq([...(s||all).matchAll(re)].map(m=>m[1]));

/* Fields of the profile that are the person's own data and go with "Profile and settings". A new field belongs here or, when it
   is one of the other kinds, in WIPE_STATE.profile. */
const ME=['locCoach','locOffers','sports','name','goal','sex','born','bday','height','avatar','level','aim','mobility','focus','locShare','nameAt','event','week','bio','avaIn','avaMine','pron','day','loc'];

t('every part of the state has a kind',()=>{
  const used=grab(/\bST\.([a-zA-Z]+)\b/g).concat(Object.keys(X.blank()));
  none(uniq(used).filter(k=>X.WIPE_STATE[k]===undefined),'no kind in WIPE_STATE');
});
t('every field of the profile written by the app has a kind',()=>{
  const w=grab(/\bST\.profile\.([a-zA-Z]+)\b/g).concat(Object.keys(X.blank().profile));
  w.push(...grab(/\['profile','([a-zA-Z]+)'/g));       // and what the sync decides about by name
  none(uniq(w).filter(k=>!X.WIPE_STATE.profile[k]&&ME.indexOf(k)<0),'neither in WIPE_STATE.profile nor in ME here');
});
t('every key of localStorage and sessionStorage has a kind',()=>{
  /* what is written goes under a constant or a function of one; each constant's text is looked up */
  const lits=uniq([...all.matchAll(/['"]((?:overhuman\.|oh_|meso\.)[A-Za-z0-9._]+)['"]/g)].map(m=>m[1])).filter(k=>!/^overhuman\.app/.test(k)&&k!=='overhuman.');
  none(lits.filter(k=>!X.WIPE_KEYS[k]&&!/^oh_[a-z]+$/.test(k)||X.WIPE_KEYS[k]===''),'no kind in WIPE_KEYS');
  const args=uniq([...all.matchAll(/(?:local|session)Storage\.setItem\(([^,]+),/g)].map(m=>m[1].trim()));
  const text=a=>{const id=a.replace(/\+'\.broken'$/,'').replace(/^pkeyOf\(.*$/,'PKEY'), m=new RegExp('\\b'+id.replace(/\W/g,'')+"\\s*=\\s*'([^']+)'").exec(all);return id==='key'?'overhuman.private.v1':m?m[1]:''};
  if(args.length<12)throw new Error('the scan found only '+args.length+' writes');
  none(args.filter(a=>!X.WIPE_KEYS[text(a)]),'written under a key with no kind');
});
t('every database has a kind, and every sort of picture',()=>{
  const dbs=uniq([...all.matchAll(/indexedDB\.open\(([^,)]+)/g)].map(m=>/^'/.test(m[1])?m[1].slice(1,-1):(new RegExp('\\b'+m[1]+"\\s*=\\s*'([^']+)'").exec(all)||[])[1]||m[1]));
  if(dbs.length<2)throw new Error('databases found: '+dbs);
  none(dbs.filter(d=>!X.WIPE_DBS[d]),'no kind in WIPE_DBS');
  /* a bare `id` is the last one written above it */
  const ids=uniq([...all.matchAll(/photoPut\((.{1,40}?),/g)].filter(m=>!/function photoPut|=>/.test(m[0])).map(m=>{
    if(m[1]!=='id')return m[1]; const b=[...all.slice(Math.max(0,m.index-1500),m.index).matchAll(/\bid=('[^']+')/g)].pop(); return b?b[1]:'id'})), seen=[];
  if(ids.length<7)throw new Error('sorts of picture found: '+ids);
  /* an id is a text's start, or a small function / constant that returns one */
  const head=a=>{const lit=/^\(?'([^']+)'/.exec(a);if(lit)return lit[1];const n=/^[a-zA-Z]+/.exec(a)[0];
    const hits=[...all.matchAll(new RegExp('\\b'+n+"\\s*=\\s*(?:\\(?[a-z,]*\\)?=>)?'([^']+)'",'g'))].map(m=>m[1]).filter(x=>/[-_:]$/.test(x));return hits.length?hits:''};
  ids.forEach(a=>[].concat(head(a)).forEach(h=>{const k=h&&Object.keys(X.WIPE_PICS).find(p=>h.indexOf(p)===0);if(!k)seen.push(a+' ('+h+')')}));
  none(seen,'no kind in WIPE_PICS');
});
t('tombstones, the journal and half-typed forms are split by kind',()=>{
  none(grab(/dropRec\('([a-zA-Z]+)'/g).filter(k=>!X.WIPE_GONE[k]),'tombstones with no kind');
  const store=fs.readFileSync(path.join(ROOT,'js/core/store.js'),'utf8'), g=/GONE_KINDS\s*=\s*\[([^\]]+)\]/.exec(store);
  if(g)none(grab(/'([a-zA-Z]+)'/g,g[1]).filter(k=>!X.WIPE_GONE[k]),'GONE_KINDS with no kind');
  none(grab(/uiFormDef\('([a-zA-Z]+)/g).filter(k=>!X.WIPE_FORMS[k]),'forms with no kind');
  const sync=fs.readFileSync(path.join(ROOT,'js/data/sync.js'),'utf8'), h=/SYNC_HISTORY\s*=\s*\[([\s\S]*?)\n\];/.exec(sync);
  if(!h)throw new Error('SYNC_HISTORY not found');
  const names=uniq([...h[1].matchAll(/'([a-z][a-z -]+)'/g)].map(m=>m[1])).filter(n=>/s$|fat$/.test(n)&&/[ -]|sessions|activities|measurements/.test(n));
  if(names.length<8)throw new Error('lists found: '+names);
  none(names.filter(n=>!X.WIPE_LOG[n]),'lists of the journal with no kind');
});
t('every kind named is a real one, and every kind has a name and a row',()=>{
  const ok=k=>k==='*'||k==='all'||X.WIPE_KINDS.indexOf(k)>=0, vals=[];
  Object.values(X.WIPE_STATE).forEach(v=>typeof v==='object'?vals.push(...Object.values(v)):vals.push(v));
  ['WIPE_KEYS','WIPE_DBS','WIPE_PICS','WIPE_GONE','WIPE_LOG','WIPE_FORMS'].forEach(n=>vals.push(...Object.values(X[n])));
  none(uniq(vals.filter(v=>!ok(v))),'unknown kinds');
  const s=fs.readFileSync(path.join(ROOT,'js/data/strings/wipe.js'),'utf8');
  none(X.WIPE_KINDS.filter(k=>!new RegExp("\\n  'kind\\."+k+"':\\s*\\[").test(s)),'no name');
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
