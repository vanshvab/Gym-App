/* OVERHUMAN — what the app keeps, by kind, and how one kind is taken out (ui/screen-wipe.js, data/wipe.js)

   Ivan, 28 Dec: «якщо вона стирає все, то треба показувати, що це все … або обирати можливість, що стирати».

   Everything the app stores belongs to exactly one kind, written here and nowhere else: each part of the state, each key
   of localStorage, each database and each photo's name. test/wipe-kinds.test.js reads the code for stores and fails on
   one that has no kind, so a new one cannot be left behind by "Erase data".

   '*' is bookkeeping that speaks of every kind (tombstones, times, the list of imports, half-typed forms): the lines of
   an erased kind are taken out of it, and the rest stays.

   Pure: a state in, the same state without a kind out. No DOM, no storage, no network. */

const WIPE_KINDS=['work','plans','food','water','body','photos','cycle','supps','watch','rides','pain','gyms','me'];
/* The state. A section written as an object is split: its fields by name, '*' for the rest of them. */
const WIPE_STATE={
  v:'*',cloud:'*',gone:'*',stamps:'*',synclog:'*',imports:'*',forms:'*',wiped:'*',
  sessions:'work',draft:'work',draftIn:'work',activities:'work',extGone:'work',mind:'work',oddOk:'work',exNotes:'work',recap:'work',weekly:'work',thr:'work',learn:'work',
  mesos:'plans',planDraft:'plans',impDraft:'plans',plans:'plans',stw:'plans',cal:'plans',calSent:'plans',prep:'plans',customEx:'plans',exOv:'plans',exAliases:'plans',
  trails:'rides',food:'food',phlog:'food',water:'water',supps:'supps',cycle:'cycle',daily:'watch',sleepFix:'watch',soreLog:'pain',injuries:'pain',gear:'gyms',
  profile:{bw:'body',ms:'body',bf:'body',bfAi:'body',goalW:'body',bp:'photos',inj:'pain',limb:'pain',injBack:'pain',events:'pain',marks:'pain',
    gym:'gyms',gyms:'gyms',gymCur:'gyms',swim:'gyms',lm:'work',lmSet:'work',exNote:'work',swapRun:'work','*':'me'},
  settings:'me',importMaps:'me',friends:'me',onboard:'me',invite:'me'
};
/* What stays when the settings go: how this phone looks, and where the reading of a connected service stopped. Without
   the second the service's records would all be fetched again, and what was erased would be back by itself. */
const WIPE_KEEP=['lang','theme','textSize','garminOn','garminAt','garminPurgedA','garminPurgedH','linksOn'];
/* Tombstones, by the word before the colon (GONE_KINDS, core/store.js). */
const WIPE_GONE={sess:'work',act:'work',mind:'work',meso:'plans',ex:'plans',food:'food',foodCustom:'food',water:'water',bfai:'body',cyc:'cycle',cycday:'cycle',supp:'supps',ava:'me',impmap:'me',imp:'*'};
/* The lists the sync's journal names (SYNC_HISTORY, data/sync.js). */
const WIPE_LOG={'sessions':'work','activities':'work','meditation':'work','measurements':'body','weigh-ins':'body','body-fat readings':'body','photo body-fat':'body',
  'photo days':'photos','soreness check-ins':'pain','food entries':'food','water entries':'water','period first days':'cycle','cycle days':'cycle'};
/* Half-typed forms, by the word before the colon (uiFormDef). */
const WIPE_FORMS={say:'food',se:'work',slog:'work',srun:'work',cm:'me',checkin:'food',me:'food',fe:'food',fc:'food',rc:'food',nf:'food',cafmore:'food',yearper:'food',yearorder:'food',water:'water',rfkit:'food',
  ms:'body',so:'supps',si:'supps',sr:'supps',gymname:'gyms',gymfee:'gyms',gear:'gyms',gearpart:'gyms',gearswap:'gyms',gearrem:'gyms',
  pf:'plans',pt:'plans',pl:'plans',sb:'plans',splan:'plans',bikeThr:'plans',swimThr:'plans',splanTune:'plans',splanDays:'plans',splanEvent:'plans',splanSeason:'plans',seaAdd:'plans',msp:'plans',nx:'plans',
  thr:'work',thrT:'work',pid:'me',profabout:'me',periods:'me',pset:'me',ownapi:'me',onboard:'me',signin:'me',gift:'me',liveadd:'me'};
/* Outside the state: localStorage and sessionStorage keys, databases, and the pictures' database by the start of the name.
   'all' goes with "Everything" and with nothing less: the state itself, and a copy of it that could not be read. */
const WIPE_KEYS={'overhuman.v1':'all','overhuman.v1.broken':'all','meso.v1':'all','overhuman.private.v1':'cycle','overhuman.gymplaces.v1':'gyms','overhuman.gear.v1':'gyms',
  'overhuman.photos.give':'photos','overhuman.tracks.gone':'rides','overhuman.seen.v1':'me','overhuman.ui':'me','overhuman.tabs':'me','overhuman.doclang':'me','overhuman.claudeask':'me','oh_research_cid':'me','overhuman.swreload':'me','overhuman.sensors':'me','overhuman.weather.v1':'me','overhuman.family.v1':'me','overhuman.family.link':'me'};
/* overhuman-maps: My map's tracks (rides, taken out by trackWipe in data/wipe.js) beside the towns' street files, which are nobody's. */
const WIPE_DBS={'overhuman-photos':'*','overhuman-maps':'rides','overhuman-sounds':'me'};
const WIPE_PICS={'bp-':'photos','ride:':'rides','rt-':'rides','live:':'work','gym-':'gyms','gear-':'gyms','dish:':'food','ava-':'me','avabig-':'me','w_':'work'};
const wipePicKind=id=>{const k=Object.keys(WIPE_PICS).find(p=>String(id).indexOf(p)===0);return k?WIPE_PICS[k]:'all'};

/* The kind of a place in the state, 'profile.bw' or 'food.log'. */
function wipeKindOf(path){
  const p=String(path).split('.'), k=WIPE_STATE[p[0]];
  return k&&typeof k==='object'?(k[p[1]]||k['*']):k||'me';
}
/* The kind of a time in ST.stamps: 'water.on', 'pick:food.fav', 'rec:bw:d:2026-12-01'. */
function wipeStampKind(k){
  const m=/^(pick|rec):(.*)$/.exec(k);
  if(!m)return wipeKindOf(k);
  return m[1]==='pick'?wipeKindOf(m[2]):{mesos:'plans',bw:'body'}[m[2].split(':')[0]]||'*';
}

/* ---------- what was written after the erasing ----------
   An erase made on one phone reaches the others through the account (data/wipe.js). What another phone wrote after that
   moment was not there to be chosen, so it stays: known by the record's own time, else by its day. */
const WIPE_TIMES=['at','end','started','start','made','t0','when'];
const wipeDay=T=>{const d=new Date(T),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())};
function wipeLater(x,T){
  if(!x||typeof x!=='object')return false;
  const ts=WIPE_TIMES.map(k=>x[k]).filter(v=>typeof v==='number'&&v>1e12);
  if(ts.length)return ts.some(v=>v>T);
  if(typeof x.date!=='string')return false;
  const hm=/^\d\d:\d\d/.test(x.time||x.t||'')?String(x.time||x.t).slice(0,5):'';
  /* a food entry's `t` is minutes of the day */
  if(typeof x.t==='number'&&x.t<=1440&&x.date===wipeDay(T)){const d=new Date(T);return x.t>d.getHours()*60+d.getMinutes()}
  if(hm&&x.date===wipeDay(T)){const d=new Date(x.date+'T'+hm+':00').getTime();return d>T}
  return x.date>wipeDay(T);
}
const wipeRec=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
/* The value without what the erasing covers; `b` is what a new app has there. T null: all of it goes. */
function wipeVal(v,b,T,path,stamps){
  const fresh=()=>b===undefined?undefined:JSON.parse(JSON.stringify(b));
  if(T==null||v==null)return fresh();
  if(Array.isArray(v)){
    if(+stamps['pick:'+path]>T)return v;
    const l=v.filter(x=>wipeLater(x,T));
    return l.length?l:fresh();
  }
  if(!wipeRec(v))return +stamps[path]>T?v:fresh();
  if(typeof v.at==='number')return wipeLater(v,T)?v:fresh();
  const out=wipeRec(b)?fresh():{};
  Object.keys(v).forEach(k=>{
    const r=/^\d{4}-\d\d-\d\d$/.test(k)&&k>wipeDay(T)?v[k]:wipeVal(v[k],wipeRec(b)?b[k]:undefined,T,path+'.'+k,stamps);
    if(r!==undefined)out[k]=r;
  });
  return Object.keys(out).length||wipeRec(b)?out:undefined;
}
/* Own exercises that what stays still points at: a workout must not lose the name of its movement. */
function wipeExUsed(st){
  const u={}; (function walk(x){if(Array.isArray(x))x.forEach(walk);else if(x&&typeof x==='object')for(const k in x){if(k==='exId')u[x[k]]=1;else walk(x[k])}})([st.sessions,st.draft]);
  return u;
}
/* Takes the kinds `ids` out of the state `st`, in place; nothing shared with another copy is changed inside. `T` as above;
   absent, everything of the kind goes. `o.young`: the date of birth of someone under 18 stays, for it decides what the app
   may do. `o.all`: every kind, so nothing is held back for another. */
function wipeState(st,ids,T,o){
  const on={}, b=blank(), stamps=wipeRec(st.stamps)?st.stamps:{}, all=ids.length===WIPE_KINDS.length; ids.forEach(k=>{on[k]=1}); o=o||{};
  const put=(box,k,v)=>{if(v===undefined)delete box[k];else box[k]=v};
  const used=on.plans&&!on.work?wipeExUsed(st):{}, exs=(st.customEx||[]).filter(e=>e&&used[e.id]);
  Object.keys(st).forEach(k=>{
    const own=WIPE_STATE[k]===undefined?'me':WIPE_STATE[k];
    if(own==='*')return;
    if(k==='settings'){
      if(!on.me)return;
      const was=st.settings||{}, s=wipeVal(was,b.settings,T,k,stamps)||{};
      WIPE_KEEP.forEach(f=>{if(was[f]!==undefined)s[f]=was[f]});
      st.settings=s; return;
    }
    /* Someone who erases one kind has been through the first run; after everything the app starts as new. */
    if(k==='onboard'){if(all&&T==null)st.onboard=null;return}
    if(typeof own==='string'){if(on[own])put(st,k,wipeVal(st[k],b[k],T,k,stamps));return}
    if(!wipeRec(st[k]))return;
    const box=Object.assign({},st[k]), base=b[k]||{};
    Object.keys(box).forEach(f=>{
      if(!on[own[f]||own['*']])return;
      if(o.young&&(f==='born'||f==='bday'))return;
      put(box,f,wipeVal(box[f],base[f],T,k+'.'+f,stamps));
    });
    st[k]=box;
  });
  exs.forEach(e=>{if(!st.customEx.some(x=>x.id===e.id))st.customEx.push(e)});
  wipeBooks(st,on,T,all);
  return st;
}
/* The bookkeeping, line by line. */
function wipeBooks(st,on,T,all){
  const old=at=>T==null||!(+at>T);
  if(wipeRec(st.gone)){const g={};Object.keys(st.gone).forEach(k=>{const w=WIPE_GONE[k.split(':')[0]];if(!((on[w]||all)&&old(st.gone[k])))g[k]=st.gone[k]});st.gone=g}
  if(wipeRec(st.stamps)){const s={};Object.keys(st.stamps).forEach(k=>{if(!((on[wipeStampKind(k)]||all)&&old(st.stamps[k])))s[k]=st.stamps[k]});st.stamps=s}
  if(Array.isArray(st.synclog))st.synclog=st.synclog.filter(e=>!(e&&(all||on[WIPE_LOG[e.kept||e.held]])&&old(e.at)));
  if(wipeRec(st.forms)){const f={};Object.keys(st.forms).forEach(k=>{if(!((all||on[WIPE_FORMS[k.split(':')[0]]||'me'])&&old((st.forms[k]||{}).at)))f[k]=st.forms[k]});st.forms=f}
  if(Array.isArray(st.imports))st.imports=st.imports.map(e=>wipeImport(e,on,T,all)).filter(Boolean);
}
/* One imported file: the lines about an erased kind, and what the file had displaced of it. A file nothing is left of goes. */
const WIPE_IMP={sessions:'work',acts:'work',filled:'work',ex:'plans',stw:'plans',bw:'body',ms:'body',msf:'body',food:'food',daily:'watch'};
const WIPE_WAS={sess:'work',bw:'body',ms:'body',food:'food',daily:'watch'};
function wipeImport(e,on,T,all){
  if(!wipeRec(e)||T!=null&&+(e.when||e.at)>T)return e;
  if(all)return null;
  const c=Object.assign({},e); let cut=false;
  Object.keys(WIPE_IMP).forEach(k=>{if(on[WIPE_IMP[k]]&&c[k]!==undefined){if(Array.isArray(c[k])?c[k].length:c[k])cut=true;if(Array.isArray(c[k]))c[k]=[];else delete c[k]}});
  if(wipeRec(c.was)){c.was=Object.assign({},c.was);Object.keys(WIPE_WAS).forEach(k=>{if(on[WIPE_WAS[k]]&&c.was[k]!==undefined)c.was[k]=[]})}
  if(wipeRec(c.claim))c.claim={acts:on.work?[]:c.claim.acts||[],days:on.watch?[]:c.claim.days||[]};
  if(!cut)return c;
  return Object.keys(WIPE_IMP).some(k=>Array.isArray(c[k])&&c[k].length)?c:null;
}
