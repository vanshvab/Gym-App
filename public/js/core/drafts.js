/* OVERHUMAN — what was typed and not yet saved.

   Ivan filled in a measurement check-in, left the app to take the photo, and
   came back to an empty form. Everything he had typed was gone. iOS stops a
   PWA that goes to the background, and picking a photo or opening the camera
   often reloads the page, so "it is still on the screen" is not a place to
   keep anything.

   So a form keeps what is in it as it is being filled, exactly the way every
   other choice is kept: through save() in core/store.js, which is the one
   layer that writes. Nothing here reaches the DOM — ui/form-draft.js does
   that and calls this.

   ST.forms is a record per form:  {'<form id>': {at, f:{'<field id>': value}}}

   Three decisions worth knowing:

   `at` is when the person last typed, so a draft can go stale on its own
   rather than offering to resume something from a month ago.

   A draft is NOT synced (data/sync.js keeps 'forms' in SYNC_SKIP). Half-typed
   fields are not a decision anybody made; carrying them to the other device
   would make two phones argue over an unfinished sentence, and the field a
   person is in the middle of typing is the one thing they have not chosen
   yet.

   It is dropped, not blanked, when the form is saved. The rule that a cleared
   choice is written as a value rather than removed is about choices that
   travel between devices; a draft never leaves this one, and a draft that is
   kept as an empty husk would offer to resume a form with nothing in it. */

/* How long an unfinished form is worth offering to go back to. Long enough to
   cover a weekend away from the app; short enough that it is still the thing
   the person remembers starting. */
const FORM_KEEP_DAYS=14;

const formsAll=()=>(ST.forms&&typeof ST.forms==='object')?ST.forms:{};
/* A draft with nothing in it is not a draft: every field was cleared again,
   or an older version wrote an empty record. */
const formHas=r=>!!(r&&r.f&&Object.keys(r.f).some(function(k){
  const v=r.f[k]; return v===true||(typeof v==='string'&&v!=='')||(typeof v==='number'&&!isNaN(v));
}));
const formFresh=r=>!!(r&&r.at>0&&Date.now()-r.at<FORM_KEEP_DAYS*864e5);

/* A pure read: no writing, no clearing — this is called while a screen is
   being drawn (test/reads-dont-write.test.js). Stale and empty records are
   invisible here and are cleared at boot by normalizeFormDrafts(). */
function formDraftOf(id){
  const r=formsAll()[id];
  return formHas(r)&&formFresh(r)?r:null;
}
/* Every form with something in it, the one typed into last first. */
function formDraftList(){
  const all=formsAll();
  return Object.keys(all).filter(function(id){return formDraftOf(id)})
    .sort(function(a,b){return (all[b].at||0)-(all[a].at||0)})
    .map(function(id){return{id:id,at:all[id].at,f:all[id].f}});
}
/* Keep what is in the form now. `f` is field id → value, as the form stands;
   it replaces whatever was there, so a field cleared by hand is kept cleared.
   An empty form drops its draft instead of keeping a husk of one. */
function formDraftPut(id,f){
  if(!id)return false;
  if(!ST.forms||typeof ST.forms!=='object')ST.forms={};
  const r={at:Date.now(),f:f||{}};
  if(!formHas(r)){ if(!ST.forms[id])return false; delete ST.forms[id]; return save() }
  const was=ST.forms[id];
  /* Nothing new typed: do not touch the state. A write with the same content
     changes the state's hash and makes the sync carry news nobody made. */
  if(was&&JSON.stringify(was.f)===JSON.stringify(r.f))return true;
  ST.forms[id]=r;
  return save();
}
/* The start-up question has been put about this draft; formDraftPut writes a
   fresh record, so typing again clears the mark. */
function formDraftAsked(id){
  const r=ST.forms&&ST.forms[id]; if(!r||r.asked)return false;
  r.asked=true;return save();
}
/* Saved, or thrown away on purpose. */
function formDraftDrop(id){
  if(!ST.forms||!ST.forms[id])return false;
  delete ST.forms[id];
  return save();
}
/* Called once at boot, where state ARRIVES, like the other normalisers:
   stale and empty records go, and anything an older version left that is not
   shaped like a draft goes with them. Returns true when it changed the state,
   so the caller saves once. */
/* A draft of the entry or meal editor holding none of that editor's own
   fields (fe_…, me_…) was written by another screen's typing while the
   editor was already gone (ui/form-draft.js, formWhere) — the amount of a
   food that was in fact added. It is not anything the person left unsaved. */
function formForeign(id,r){
  const p=String(id).split(':')[0];
  if(p!=='fe'&&p!=='me')return false;
  return !Object.keys((r&&r.f)||{}).some(function(k){return k.indexOf(p+'_')===0});
}
function normalizeFormDrafts(){
  if(!ST.forms||typeof ST.forms!=='object'||Array.isArray(ST.forms)){
    const had=ST.forms!==undefined&&!(ST.forms&&typeof ST.forms==='object'&&!Array.isArray(ST.forms));
    ST.forms={};
    return had;
  }
  let moved=false;
  Object.keys(ST.forms).forEach(function(id){
    const r=ST.forms[id];
    if(!formHas(r)||!formFresh(r)||formForeign(id,r)){delete ST.forms[id];moved=true}
  });
  return moved;
}
