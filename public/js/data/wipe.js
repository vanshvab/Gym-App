/* OVERHUMAN — counting and erasing what the app keeps (domain/wipe.js names the kinds; ui/screen-wipe.js asks)

   WHERE. The records of a signed-in person who keeps a copy are one set of data on every device, so:
     'acc'    here, in the account's copy and on the other devices. The erasing travels as a mark, ST.wiped[kind] = when:
              a push replaces the account's copy, and a copy or a device that has not seen the mark is cleared by it where
              the two meet (wipeSettle, called by data/sync.js on everything that arrives). A tombstone per record would
              also stop the same file from being imported again, and there are limits to how many are kept.
              What a device wrote after the mark stays (domain/wipe.js wipeLater).
     'phone'  everything, on this phone only: what is waiting goes to the account first, then the session ends and the
              phone starts over (signOut, ui/account.js). Nothing is marked, so nothing is erased anywhere else.
     'here'   there is no copy in an account: this phone and nothing else.
   One kind "only on this phone" does not exist for what the account keeps: the next sync would bring it back. */

/* Is there a copy in an account this phone speaks to? */
const wipeCopy=()=>signedIn()&&syncAllowed();
/* The kinds an account's copy never has: files' charts, and the cycle and the gear without a yes of their own. */
function wipeLocalOnly(k){
  if(k==='rides')return true;
  return k==='cycle'?syncCycHere()&&wipeCopy():false;
}

/* ---------- what is there ---------- */
/* The names of the pictures the phone's owner has here; null while the store cannot be read. */
const wipePics=()=>photoKeys().catch(()=>null);
/* {kind: [[string key, how many], …]} — what is counted of each kind, with nothing at zero. `pics` from wipePics. */
function wipeCounts(pics){
  const p=ST.profile||{}, f=ST.food||{}, len=x=>Array.isArray(x)?x.length:0, keys=o=>o&&typeof o==='object'?Object.keys(o):[];
  const live=o=>keys(o).filter(k=>o[k]&&!o[k].off).length, pic=k=>(pics||[]).filter(x=>wipePicKind(x)===k).length;
  const water=new Set(keys((ST.water||{}).log).concat(((ST.water||{}).ent||[]).map(x=>x&&x.date).filter(Boolean)));
  const C={
    work:[['work',len(ST.sessions)],['act',len(ST.activities)+len(ST.mind)]],
    plans:[['prog',len(ST.mesos)],['cal',live(ST.cal)],['ex',len(ST.customEx)]],
    food:[['food',len(f.log)],['own',len(f.custom)]],
    water:[['days',water.size]],
    body:[['kg',len(p.bw)],['tape',len(p.ms)]],
    photos:[['pic',pic('photos')]],
    cycle:[['per',len(PRIV.periods)],['cyc',keys(PRIV.days).length]],
    supps:[['supp',suppMine().length]],
    watch:[['days',keys(ST.daily).length]],
    rides:[['ride',pic('rides')]],
    pain:[['pain',len(p.inj)+len(p.limb)],['sore',len(ST.soreLog)]],
    gyms:[['gym',gymIds().length&&(p.gym||p.gyms)?gymIds().length:0],['gear',gearThings().length]],
    me:[]
  };
  Object.keys(C).forEach(k=>{C[k]=C[k].filter(x=>x[1]>0)});
  return C;
}
/* Something of the kind that no count above names: a note, a goal, a list of answers. */
function wipeAny(k){
  if(k==='me')return true;
  if(k==='rides'||k==='photos'&&!(ST.profile.bp||[]).length)return false;
  if(k==='cycle')return hasPrivate();
  const b=blank(), bare=v=>v==null||v===''||v===0||v===false||(typeof v==='object'&&!Object.keys(v).some(x=>!bare(v[x])));
  const cut=wipeState(Object.assign({},ST),[k]), was=x=>JSON.stringify(x);
  return Object.keys(cut).concat(Object.keys(ST)).some(f=>{
    const own=WIPE_STATE[f]; if(own==='*'||!own)return false;
    if(typeof own==='string')return own===k&&!bare(ST[f])&&was(ST[f])!==was(b[f]);
    return Object.keys(ST[f]||{}).some(x=>(own[x]||own['*'])===k&&!bare(ST[f][x])&&was(ST[f][x])!==was((b[f]||{})[x]));
  });
}

/* ---------- the mark that travels ---------- */
const wipeMarks=s=>syncRec(s)&&syncRec(s.wiped)?s.wiped:{};
/* Two copies meet: each is cleared of what the other was told to erase later. Run on whatever arrives from the account,
   and between two tabs, before anything is compared or joined, so nothing downstream sees an erased record as one that
   went missing. `server` is changed in place; so is the phone's own state, with what it remembers outside it. */
function wipeSettle(server,tab){
  if(!syncRec(server))return server;
  /* A phone this account has never been on: what is here was written outside it, so its erasing does not speak of that,
     and a mark made outside it does not speak of the account. */
  if(!tab&&syncFirst()){if(server.wiped)ST.wiped=Object.assign({},server.wiped);else delete ST.wiped;return server}
  const mine=wipeMarks(ST), theirs=wipeMarks(server);
  const newer=(a,b)=>WIPE_KINDS.filter(k=>(+a[k]||0)>(+b[k]||0));
  /* One mark, one moment: kinds erased together are taken out together. */
  const runs=(from,ks,fn)=>{const by={};ks.forEach(k=>{(by[from[k]]=by[from[k]]||[]).push(k)});Object.keys(by).sort((a,b)=>a-b).forEach(T=>fn(by[T],+T))};
  const here=newer(theirs,mine), there=newer(mine,theirs);
  if(!here.length&&!there.length)return server;
  runs(mine,there,(ks,T)=>wipeState(server,ks,T));
  if(here.length){
    runs(theirs,here,(ks,T)=>wipeState(ST,ks,T,{young:wipeYoungNow()}));
    wipeForget(here);
    syncBaseReset();
    /* The pictures and the charts here are of what was erased: the same moment holds for them. */
    WIPEOWE=WIPEOWE.concat(here);
  }
  const both=Object.assign({},theirs); there.forEach(k=>{both[k]=mine[k]});
  server.wiped=both; ST.wiped=Object.assign({},both);
  return server;
}
const wipeYoungNow=()=>{const a=ageNow();return a!=null&&a<18};
/* What this phone remembers of the erased kinds beside the state, to defend it (data/sync.js): the newest decisions and
   how long each history was. Left as they were, both would put the records back. */
function wipeForget(ks){
  const c=CL(), on={}; ks.forEach(k=>{on[k]=1});
  if(syncRec(c.dec))Object.keys(c.dec).forEach(k=>{if(on[wipeKindOf(k)])delete c.dec[k]});
  if(syncRec(c.hist)){const now=syncHistMark(ST);Object.keys(c.hist).forEach(k=>{if(on[WIPE_LOG[k]]){if(now[k])c.hist[k]=now[k];else delete c.hist[k]}})}
  if(on.work)c.synced={};
}
/* What another device erased and this phone still has outside the state; settled once the state is written. */
let WIPEOWE=[];
function wipeSettled(){
  if(!WIPEOWE.length)return Promise.resolve();
  const ks=WIPEOWE; WIPEOWE=[];
  const days={}; (ST.profile.bp||[]).forEach(x=>{if(x&&x.date)days[x.date]=1});
  const acts0={}; acts().forEach(a=>actExts(a).forEach(x=>{acts0[x]=1}));
  /* A photo of a day still in the list, and a chart of a ride still here, are newer than the erasing. */
  return wipeStores(ks,id=>wipePicKind(id)==='photos'?!!days[String(id).slice(3,13)]:wipePicKind(id)==='rides'&&!!acts0[String(id).slice(5)]);
}
saveHook('after',function(ok){if(ok&&WIPEOWE.length)wipeSettled().catch(function(){})});

/* ---------- outside the state ---------- */
/* Everything of these kinds in localStorage and the databases. `keep(id)`: a picture that stays. `all`: every owner's,
   for "Everything" on the phone; else the pictures of the phone's owner. False when the photos' store refused. */
async function wipeStores(ks,keep,all){
  const on={}; ks.forEach(k=>{on[k]=1}); let ok=true;
  if(on.cycle&&!all){PLOCAL=pblank();try{localStorage.removeItem(pkeyOf(POWN));localStorage.removeItem(pkeyOf(POWN)+'.broken')}catch(e){}}
  if(on.gyms&&!all){const g=gymSpotRead();delete g[POWN];gymSpotWrite(g);const r=gearKeepRead();delete r[syncOwner()];gearKeepWrite(r)}
  if(on.me){
    seenWipe();
    /* The shared patterns are kept under this phone's own code: taken back first, or nobody could (data/research.js). */
    if(researchCid(false))await researchRevoke().catch(function(){});
    ['overhuman.claudeask','overhuman.doclang'].forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});
    try{await sndWipe()}catch(e){}
    if(!all&&typeof wxForget==='function')wxForget();       // the place of the forecast (core/weather-place.js)
    /* The Bluetooth devices this phone remembers (data/trainer.js), each let go of. */
    if(typeof trnKnown==='function'){trnKnown().forEach(x=>trnForget(x.id));try{localStorage.removeItem(TRN_KEY)}catch(e){}}
  }
  try{
    await photoJoin();
    const own=photoOwner(), pre=own?'@'+own+'/':'';
    const ids=(await photoTx('readonly',s=>s.getAllKeys())||[]).map(String).filter(k=>{
      if(all)return true;
      const mine=pre?k.indexOf(pre)===0:k.charAt(0)!=='@'; if(!mine)return false;
      const id=k.slice(pre.length); return on[wipePicKind(id)]&&!(keep&&keep(id));
    });
    if(ids.length)await photoTx('readwrite',s=>{ids.forEach(k=>s.delete(k));return null});
    if(on.rides)Object.keys(TRACEHAVE).forEach(k=>{delete TRACEHAVE[k]});
    /* My map's tracks are the rides' places, kept apart from the photos (data/map-store.js). */
    if(on.rides&&typeof trackWipe==='function')await trackWipe(!!all).catch(function(){});
  }catch(e){ok=false}
  return ok;
}
/* Every personal key of localStorage and sessionStorage but the state's own: every owner's, a broken copy, the marks. */
function wipeKeysAll(){
  privWipeStores();
  [typeof localStorage!=='undefined'?localStorage:null,typeof sessionStorage!=='undefined'?sessionStorage:null].forEach(function(box){
    if(!box)return;
    try{
      const ks=[]; for(let i=0;i<box.length;i++)ks.push(box.key(i));
      ks.forEach(k=>{if(k&&k!==KEY&&(k===RCID_KEY?!researchCid(false):/^(overhuman|meso|oh_)/.test(k)))box.removeItem(k)});
    }catch(e){}
  });
}

/* ---------- the erasing ---------- */
/* The kinds `ks`, here or here and in the account ('acc'). Resolves to {pics: whether the photos went, owe: whether the
   account still has to hear of it}. "Only on this phone" for a person with a copy is wipePhone. */
async function wipeRun(ks,where){
  const all=ks.length===WIPE_KINDS.length, young=wipeYoungNow(), had=!!ST.settings.push, marked=where==='acc'?ks.filter(k=>k==='cycle'?!wipeLocalOnly(k):all||!wipeLocalOnly(k)):wipeCopy()?[]:ks;
  ks.forEach(k=>{if(k==='cycle'&&syncCycHere())PLOCAL=pblank()});
  wipeState(ST,ks,null,{young});
  if(marked.length){const T=stampAt(), w=Object.assign({},wipeMarks(ST));marked.forEach(k=>{w[k]=T});ST.wiped=w}
  wipeForget(ks);
  /* The mark speaks for all of it. Compared with what was there before, save() would write down each thing taken off by its
     name — the painful place included (profile.marks, data/sync.js). */
  syncBaseReset();
  save();
  const pics=await wipeStores(ks,null,all);
  if(all&&!signedIn()){wipeBare();return{pics,owe:false}}
  /* No copy is kept, or nobody is signed in: an account met later fills this phone as it would a new one, and the marks made
     here say nothing to it (wipeSettle, syncFirst). */
  if(!wipeCopy()){const c=CL();c.rev=0;c.mine=0;c.hash=null;save()}
  if(all){wipeKeysAll();save()}
  if(had&&ks.indexOf('me')>=0){try{await pushUnsubscribe()}catch(e){}}
  /* The reminders the server sends are worked out here: told at once that there is nothing left to remind of. */
  if(signedIn()){if(typeof suppSync==='function')suppSync();if(typeof planSync==='function')planSync(true);if(ks.indexOf('work')>=0&&typeof restSync==='function')restSync();if(ks.indexOf('me')>=0){avaPush();pvPush()}}
  let owe=false;
  if(where==='acc'){clearTimeout(SYNCT);SYNCT=null;await syncNow(false);owe=!syncSettled()}
  return{pics,owe};
}
/* Everything, on this phone only: the account has it all first, and then the phone starts over (ui/account.js signOut says
   why when it cannot, and nothing is erased). */
async function wipePhone(){
  if(!await signOut())return null;
  const pics=await wipeStores(WIPE_KINDS,null,true);
  wipeBare();
  return{pics,owe:false};
}
/* A phone that holds nothing and is nobody's. */
function wipeBare(){
  wipeState(ST,WIPE_KINDS,null); delete ST.wiped;
  ST.cloud={token:null,user:null,synced:{},email:'',rev:0,hash:null,owner:'',ownerName:''};
  wipeKeysAll(); syncBaseReset(); save();
}
/* Did another account leave something on this phone (its photos, its private records)? "Everything" erases that too. */
async function wipeOthers(){
  const own=syncOwner(); let ks=[];
  try{for(let i=0;i<localStorage.length;i++)ks.push(localStorage.key(i))}catch(e){}
  if(ks.some(k=>k&&k.indexOf(PKEY+'@')===0&&k!==PKEY+'@'+own&&!/\.broken$/.test(k)))return true;
  if(Object.keys(gymSpotRead()).concat(Object.keys(gearKeepRead())).some(o=>o&&o!==own))return true;
  try{return(await photoTx('readonly',s=>s.getAllKeys())||[]).map(String).some(k=>k.charAt(0)==='@'&&k.indexOf('@'+own+'/')!==0)}catch(e){return false}
}
