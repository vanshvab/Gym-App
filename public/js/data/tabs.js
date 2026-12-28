/* OVERHUMAN — the app open twice in one browser

   A computer keeps two tabs open. Each held the whole state in memory and every save() wrote it whole, so the tab that
   saved last put its older copy over what the other had just written: a program edited in one, a workout logged in the
   other, and the earlier of the two was gone (and offline no server was there to merge them back).

   Now every write leaves its mark beside the state (TAB_KEY: the last writes, newest first).
     · a tab that sees a newer mark takes the state as it stands: nothing of its own is unsaved, because every change is
       saved at once (core/store.js);
     · a tab that wrote before it saw the other's mark merges the two copies by the sync's own rules (data/sync.js: the
       later change of a record, a setting, a list of ticks; what was deleted stays deleted) and writes the result;
     · another account signed in, or none: the other tab's state is taken whole, never merged with this one's.
   What does not sync — a workout under way, what is being typed, an open invitation — belongs to the tab that changed it
   last. Nothing here is sent anywhere. */
const TAB_KEY='overhuman.tabs', TAB_MARKS=30, TAB_OWN=['draft','forms','invite'];
const tabRead=()=>{try{return(localStorage.getItem(TAB_KEY)||'').split(',').filter(Boolean)}catch(e){return[]}};
let TABAT=tabRead()[0]||'', TABOWED=null, TABDUE=0, TABWAS={}, TABWHO=null;
const tabOwn=s=>{const o={};TAB_OWN.forEach(k=>{o[k]=JSON.stringify((s&&s[k])==null?null:s[k])});return o};
const tabWho=c=>c?String(c.owner!=null&&c.owner!==''?c.owner:c.user&&c.user.id||''):'';
const tabNote=()=>{TABWAS=tabOwn(ST);TABWHO=tabWho(ST.cloud)};
function tabStored(){try{const s=JSON.parse(localStorage.getItem(KEY)||'null');return syncRec(s)?s:null}catch(e){return null}}

/* The other tab's state as it stands. */
function tabTake(s){ST=Object.assign(syncFill(blank(),s));syncBaseReset();tabNote()}
/* Both tabs wrote: one state of the two. */
function tabJoin(s){
  if(typeof wipeSettle==='function')wipeSettle(s,true);                  // erased in one tab, erased in both (data/wipe.js)
  const mine=ST, was=TABWAS, rest=o=>{const r=Object.assign({},o);['cloud'].concat(TAB_OWN).forEach(k=>{delete r[k]});return r};
  const a=rest(mine), b=rest(s), c=Object.assign({},s.cloud,mine.cloud), d=Object.assign({},s.cloud&&s.cloud.dec);
  SYNCTAB=true;
  let out;
  try{out=syncTidy(syncKeepHistory(syncKeepDecisions(syncJoin(a,b),a),a))}finally{SYNCTAB=false}
  /* The merged copy holds what both revisions held; what is sent next is compared with neither. */
  const mc=mine.cloud||{}, sc=s.cloud||{};
  c.rev=Math.max(+mc.rev||0,+sc.rev||0);c.hash=null;c.stampAt=Math.max(+mc.stampAt||0,+sc.stampAt||0);
  Object.keys(mc.dec||{}).forEach(k=>{if(!d[k]||(syncAt(mc.dec[k])||0)>=(syncAt(d[k])||0))d[k]=mc.dec[k]});c.dec=d;
  ST=Object.assign(syncFill(blank(),out),{cloud:c});
  const now=tabOwn(mine);
  TAB_OWN.forEach(k=>{const from=now[k]!==was[k]?mine:s;ST[k]=from[k]==null?blank()[k]:from[k]});
  syncRememberHistory(ST);syncBaseReset();
}
/* What another tab wrote, taken in. `owed`: the copy this tab has just written over, when both wrote at once. */
function tabSee(owed){
  const marks=tabRead(), s=owed||tabStored();
  if(!s||!owed&&(!marks.length||marks[0]===TABAT))return false;
  const seen=syncShown(), who=TABWHO==null?tabWho(ST.cloud):TABWHO, other=tabWho(s.cloud)!==who, line=!owed&&marks.indexOf(TABAT)>=0;
  if(other||line||!owed&&!TABAT){tabTake(s);TABAT=marks[0];if(owed)save()}
  else{tabJoin(s);TABAT=marks[0];save()}
  if(other)syncOwnerSee();
  if((other||syncShown()!==seen)&&typeof onTabNews==='function')onTabNews(other);      // the screen's side: ui/shell.js
  return true;
}
saveHook('before',function(){
  if(SAVEHOLD)return;
  if(tabRead()[0]&&tabRead()[0]!==TABAT&&!TABOWED)TABOWED=tabStored();      // written since this tab last looked: kept, and joined right after
});
saveHook('after',function(ok){
  if(SAVEHOLD||!ok)return;
  const id=Date.now().toString(36)+(typeof crypto!=='undefined'&&crypto.getRandomValues?crypto.getRandomValues(new Uint32Array(1))[0].toString(36):''), owed=TABOWED; TABOWED=null;
  try{localStorage.setItem(TAB_KEY,[id].concat(tabRead()).slice(0,TAB_MARKS).join(','));TABAT=id}catch(e){}
  if(owed){TABDUE++;setTimeout(function(){TABDUE--;tabSee(owed)},0)}      // never inside save(): its caller still holds the state it changed
  else if(!TABDUE)tabNote();                                              // until the join, what counts is what changed since before it
});
if(typeof addEventListener==='function'){
  addEventListener('storage',function(e){if(e.key===TAB_KEY)tabSee()});
  addEventListener('load',function(){if(TABWHO==null)tabNote()});
  addEventListener('focus',function(){tabSee()});
  addEventListener('pageshow',function(){tabSee()});
}
