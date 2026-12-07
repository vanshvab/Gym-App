/* OVERHUMAN — what the person chose to look at

   Ivan's rule: every choice is kept. A tab, a period, a metric, a sort, a
   scanner mode — the person picked it, so it is a choice, and a choice that
   lives in a `let` at the top of a screen file is gone the moment iOS stops
   the app in the background. Coming back to the weekday tab after choosing
   the weekend one is the same complaint as a supplement coming back: the app
   did not remember what it was told.

   One layer for all of them, so a screen needs one line instead of its own
   storage:

     viewOf('food.weight','consumed')    what it is now, or the default
     viewSet('food.weight','eaten')      keeps it and saves

   Reading does not write. The record is attached by the writer, like every
   other lazily-created part of the state (mwEdit, suppEdit, gymEdit) — a
   read that writes changes the state's hash and makes the sync carry news
   nobody made.

   These are settings, not history, so they travel like every other setting:
   ['settings','view'] is in SYNC_FIELDS, which stamps each key as it is
   answered and gives the merge whichever device answered later.

   The key is '<screen>.<what>' so two screens cannot take each other's. The
   value is a short string or a number — what a chip row or a segmented
   control can hold. Anything bigger is not a view choice; it is data.

   Layer rule: core/ never touches the DOM, and this does not. */

const VIEW_MAX=40;                       // a key's value: a chip label, not a document

function viewAll(){
  const s=ST.settings, v=s&&s.view;
  return v&&typeof v==='object'&&!Array.isArray(v)?v:null;
}
/* What is on screen now. `def` is returned both when nobody has chosen and
   when what is stored is not a value this layer keeps — an old build, a
   hand-edited backup — so a screen can trust what it gets back. */
function viewOf(key,def){
  const v=viewAll(); if(!v)return def;
  const x=v[key];
  if(typeof x==='number'&&isFinite(x))return x;
  if(typeof x==='string'&&x.length<=VIEW_MAX)return x;
  return def;
}
/* Keep it. Returns what is now stored, so a caller can use it straight away.

   A choice is a VALUE, never a missing field (the rule at the top of
   core/store.js): going back to the first tab writes that tab, it does not
   delete the key, because a delete cannot travel to the other device. */
function viewSet(key,val){
  const s=ST.settings||(ST.settings={});
  if(!s.view||typeof s.view!=='object'||Array.isArray(s.view))s.view={};
  const v=(typeof val==='number'&&isFinite(val))?val:String(val==null?'':val).slice(0,VIEW_MAX);
  s.view[key]=v;
  save();
  return v;
}
