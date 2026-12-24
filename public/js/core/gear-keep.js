/* OVERHUMAN — where the gear is kept: with the account, or on this phone only (domain/gear.js, ui/screen-gear.js)
   Layer rule: files under core/ never touch the DOM.

   Ivan's side, 24 Dec: the question is asked when a person first opens Gear, and until it is answered the gear stays on
   the phone. So the account's copy has it only with a yes of its own (consent kind 'gear'), beside the yes to the copy.

   The gear is in ST all the time: the screens, the backup file and the distances read one place. What changes is what the
   sync does with it. Without the yes data/sync.js leaves it out of what is sent, and what arrives does not replace it.

   Signing out empties ST, since the account holds everything in it. Not this: so what the account does not have is put
   aside under the owner's id first, and is back when that owner signs in here again. One owner's is never another's. */
const GEARKEEP_KEY='overhuman.gear.v1';
const gearAny=g=>!!g&&typeof g==='object'&&['item','use','def','name'].some(k=>g[k]&&typeof g[k]==='object'&&Object.keys(g[k]).length>0);
/* On this phone only: the account keeps a copy, and the gear has no yes. */
function gearHere(){
  const c=ST&&ST.cloud&&ST.cloud.consent, s=c&&c.sync, g=c&&c.gear;
  return!!(s&&s.granted&&!(g&&g.granted));
}
/* Is the question due: a copy in the account, and no answer about the gear, yes or no. */
function gearAskDue(){const c=ST&&ST.cloud&&ST.cloud.consent;return gearHere()&&!c.gear}
/* Two copies in one: of each record the later decision, whole. Neither is changed. */
function gearJoin(a,b){
  const out={}; [a,b].forEach(g=>{if(gearAny(g))Object.keys(g).forEach(k=>{const m=out[k]=out[k]||{};
    Object.keys(g[k]||{}).forEach(id=>{const x=g[k][id];if(!m[id]||((x&&x.at)||0)>(m[id].at||0))m[id]=x})})});
  return out;
}
/* A workout a connected service brought is gone (its tombstone, ST.gone): the choice made on it goes too, because its key is
   that service's id. Taken out, not switched off: the id itself has to go. Told by the tombstone, so every device does it by
   itself and none hands it back; `dec` is what the sync remembers of past decisions, which would. How many went. */
function gearSweep(st,dec){
  const gone=st&&st.gone||{}, use=st&&st.gear&&st.gear.use, dead=x=>!!x&&typeof x==='object'&&!!x.act&&!!gone['act:'+x.act]; let n=0;
  if(use&&typeof use==='object')Object.keys(use).forEach(k=>{if(dead(use[k])){delete use[k];n++}});
  if(dec&&typeof dec==='object')Object.keys(dec).forEach(k=>{if(k.indexOf('gear.use.')===0&&dead(dec[k]))delete dec[k]});
  return n;
}
function gearKeepRead(){try{const o=JSON.parse(localStorage.getItem(GEARKEEP_KEY)||'{}');return o&&typeof o==='object'&&!Array.isArray(o)?o:{}}catch(e){return{}}}
function gearKeepWrite(all){
  try{if(Object.keys(all).length)localStorage.setItem(GEARKEEP_KEY,JSON.stringify(all));else localStorage.removeItem(GEARKEEP_KEY);return true}
  catch(e){return false}
}
/* Before this owner's state leaves the phone. False: storage refused, so nothing may be emptied yet. */
function gearPutAside(owner){
  if(!owner||!gearHere()||!gearAny(ST.gear))return true;
  const all=gearKeepRead(); all[owner]=gearJoin(all[owner],ST.gear); return gearKeepWrite(all);
}
/* The state on the phone is this owner's now: what was put aside for them is back in it. True when there was any. */
function gearTakeBack(owner){
  const all=gearKeepRead(); if(!owner||!gearAny(all[owner]))return false;
  ST.gear=gearJoin(ST.gear,all[owner]); if(!save()||SAVEHOLD)return true;      // not written yet: what was put aside stays, and joins again
  delete all[owner];gearKeepWrite(all);return true;
}
/* "Clear everything": every owner's. */
function gearKeepWipe(){try{localStorage.removeItem(GEARKEEP_KEY)}catch(e){}}
