/* OVERHUMAN — a form remembers what is in it, everywhere.

   The rule (CLAUDE.md): a form or a sheet that takes typing keeps its fields
   on every change, and again the moment the page is hidden — iOS stops a PWA
   in the background, and picking a photo or opening the camera often reloads
   the page. After a restart the person is asked whether to carry on, and the
   draft goes when the form is saved.

   This is the one implementation of that. A form joins it with a single line
   after it is drawn:

       uiFormDraft('ms','#scrim')          // fills from the draft, then watches

   and tells the app how to reopen itself, once, where it is defined:

       uiFormDef('ms',{title:'…', open:function(f){ msSheet(f.ms_d||null) }});

   and says when it has been saved:

       uiFormDone('ms')

   Everything else is automatic: every input, select and textarea with an id
   inside the form's root is kept by its id, so a new field needs no wiring
   and cannot be forgotten. A field that must never be kept carries
   data-nodraft — a search box, a password, anything private enough that it
   should not outlive the screen.

   What it does NOT do: files. A picked photo is kept the moment it is picked
   (bpStore in ui/screen-body.js writes it to the device store and saves the
   day's poses), so photos already survive the restart that loses typing.
   Keeping the date field is what makes them come back with the form.

   The writing itself goes through formDraftPut in core/drafts.js, which goes
   through save(). Nothing here writes storage. */

const FORM_DEFS={};              // id → {title, open}  — filled where each form is defined
let FORMNOW=null;                // {id, root} the form on screen now
let FORMT=null;                  // the debounce timer

/* Keeping on every keystroke would write the whole state for each letter;
   keeping a quarter of a second after the last one is still "as it is typed"
   to a person, and the page being hidden flushes it at once. */
const FORM_WAIT=250;

/* quiet: the draft waits in its own place and is not asked about at the start (food said or typed; Ivan, 30 Dec: «Мені не
   потрібно запитувати про це знову») */
function uiFormDef(id,o){FORM_DEFS[id]=o||{}}
/* A form that exists once per thing it edits names its draft 'ms:2026-12-07',
   so two days of measurements never fill each other in. The part before the
   colon is what was registered. */
const uiFormDefOf=id=>FORM_DEFS[id]||FORM_DEFS[String(id).split(':')[0]]||null;

/* The fields of a form, by id, and whether any of them differs from what the
   form was DRAWN with — the same test the Save button uses (uiDirty in
   kit.js): `value` against `defaultValue`, which is the value attribute the
   screen rendered.

   That second part is the whole difference between a draft and a nuisance.
   A check-in opens with today's date already in it, so reading "every field
   that is not empty" made merely opening the form — and then locking the
   phone — look exactly like a half-filled one, and the app offered to carry
   on with a form nobody had touched. A field cleared by hand differs from
   what was drawn too, so clearing one is kept as the change it is.

   Checkboxes and radios keep whether they are on; everything else keeps its
   text. */
function uiFormFields(root){
  const box=typeof root==='string'?document.querySelector(root):root;
  if(!box)return null;
  const f={}; let dirty=false;
  [].forEach.call(box.querySelectorAll('input[id],select[id],textarea[id]'),function(el){
    if(el.hasAttribute('data-nodraft')||el.type==='file'||el.type==='password')return;
    if(el.type==='checkbox'||el.type==='radio'){
      if(uiFieldMoved(el))dirty=true;
      if(el.checked)f[el.id]=true;
      return;
    }
    if(uiFieldMoved(el))dirty=true;
    if(el.value!=='')f[el.id]=el.value;
  });
  return{f:f,dirty:dirty};
}

/* Put what is in the form now into the draft. Called from the input listener,
   and straight away when the page is hidden. */
function uiFormKeep(){
  if(!FORMNOW||formLeft())return false;
  if(FORMT){clearTimeout(FORMT);FORMT=null}
  const got=uiFormFields(FORMNOW.root);
  /* The form is gone from the screen — a sheet closed, a screen left. What
     was typed stays in the draft as it was; it is not re-read from nothing,
     which would wipe it. */
  if(!got)return false;
  /* Nothing differs from what the form was drawn with, and there is no draft
     already: nothing to carry on with. Once a draft DOES exist it keeps being
     written, because a form can be redrawn with what was typed already in it
     — the measurement sheet does exactly that when it shows a photo's menu
     (MSDRAFT in ui/screen-body.js) — and then "same as drawn" would mean
     "throw away what is saved". An empty form still drops its draft:
     formDraftPut does that, which is the person having undone their typing. */
  if(!got.dirty&&!formDraftOf(FORMNOW.id))return false;
  return formDraftPut(FORMNOW.id,got.f);
}

/* Fill a form from its draft. Values are set without firing events, so this
   neither counts as typing nor marks the form dirty: it is the form being
   drawn as the person left it. Returns the number of fields filled. */
function uiFormFill(id,root){
  const r=formDraftOf(id); if(!r)return 0;
  const box=typeof root==='string'?document.querySelector(root):root;
  if(!box)return 0;
  let n=0;
  Object.keys(r.f).forEach(function(k){
    const el=box.querySelector('#'+(window.CSS&&CSS.escape?CSS.escape(k):k));
    if(!el)return;
    const v=r.f[k];
    if(el.type==='checkbox'||el.type==='radio'){if(el.checked!==!!v){el.checked=!!v;n++}return}
    if(el.value!==String(v)){el.value=String(v);n++}
  });
  return n;
}

/* Where the person is: the screen on top and the tab. A form registered on one
   screen is over once this changes. Its root is a selector — '.k-screen' — and
   every screen has one, so a form left with Back and never saved went on
   catching the typing on the next screen: the amount on a food's page was
   kept as a draft of "Edit entry", and the app asked about an "Unsaved entry"
   that had in fact been added (Ivan, 8 Dec). */
function formWhere(){
  const top=typeof NAV!=='undefined'&&NAV.length?NAV[NAV.length-1]:null;
  return (top?top.screen+':'+NAV.length+':'+JSON.stringify(top.params||{}):'root')+'|'+(typeof TAB!=='undefined'?TAB:'');
}
function formLeft(){if(FORMNOW&&FORMNOW.at!==formWhere()){FORMNOW=null;return true}return false}
/* The one line a form calls after it is drawn: what was typed comes back, and
   from here on every change is kept. */
function uiFormDraft(id,root){
  const n=uiFormFill(id,root);
  FORMNOW={id:id,root:root,at:formWhere()};
  /* Anything already dirty — a filled draft — should offer its Save. */
  if(n&&typeof uiDirty==='function'){
    const box=typeof root==='string'?document.querySelector(root):root;
    const one=box&&box.querySelector('input[id],select[id],textarea[id]');
    if(one)try{uiDirty(one)}catch(e){}
  }
  return n;
}

/* Saved. The draft has done its job and goes; nothing is watching until the
   next form opens. */
function uiFormDone(id){
  if(FORMT){clearTimeout(FORMT);FORMT=null}
  if(FORMNOW&&FORMNOW.id===id)FORMNOW=null;
  return formDraftDrop(id);
}

/* ---------- carrying on after a restart ----------
   Offered once, when nothing else is on screen, and only for a form that has
   said how to reopen itself. Two buttons and no typing, so it is a popup
   (CLAUDE.md). "Discard" throws away something the person typed, so it says
   what it will do and is never the default. */
function uiFormResume(id){
  const r=formDraftOf(id), def=uiFormDefOf(id);
  formDraftAsked(id);
  closeSheet();
  if(!r||!def||typeof def.open!=='function')return;
  def.open(r.f,id);
}
function uiFormResumeDrop(id){closeSheet();formDraftDrop(id);if(typeof render==='function')render()}

function uiFormResumeAsk(){
  /* Once "Carry on" has been chosen the draft belongs to its form, which
     fills it in whenever it is opened; asking at every start about the same
     thing was the app nagging (Ivan, 8 Dec). New typing asks again. */
  /* A start that came back to the place the person left minutes ago has
     redrawn a form screen, which refilled itself from its draft: asking
     about it would be asking about what is in front of them (flows.md 4.4).
     A form in a sheet is not reopened, so its draft is still offered. */
  const onScreen=function(d){return typeof RESUMED!=='undefined'&&RESUMED&&
    Object.keys(d.f||{}).some(function(k){return /^[\w-]+$/.test(k)&&!!document.getElementById(k)})};
  const list=formDraftList().filter(function(d){const f=uiFormDefOf(d.id);return f&&!f.quiet&&!(formsAll()[d.id]||{}).asked&&!onScreen(d)});
  if(!list.length)return false;
  const d=list[0], def=uiFormDefOf(d.id);
  /* Something is already open — an onboarding step, an import being checked.
     A popup never opens over another, so the offer waits: the draft is still
     there, and opening the form itself brings it back. */
  const scrim=document.querySelector('#scrim');
  if(scrim&&scrim.classList.contains('on'))return false;
  sheet('<h3>'+esc(t('draft.askTitle'))+'</h3>'+
    '<p class="muted sm">'+esc(t('draft.askBody',{form:tr(def.title||'')}))+'</p>'+
    '<div class="row" style="margin-top:14px">'+
      '<button class="btn grow" onclick="uiFormResumeDrop(\''+esc(d.id)+'\')">'+esc(t('draft.discard'))+'</button>'+
      '<button class="btn primary grow" onclick="uiFormResume(\''+esc(d.id)+'\')">'+esc(t('draft.resume'))+'</button>'+
    '</div>');
  return true;
}

/* ---------- the listeners, registered once ----------
   One delegated listener for every form in the app, rather than an attribute
   on every field: a field that nobody remembered to wire is the way this
   breaks. */
if(typeof document!=='undefined'&&document.addEventListener){
  const touch=function(e){
    if(!FORMNOW||formLeft())return;
    const el=e.target;
    if(!el||!el.id||!/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName||''))return;
    if(el.hasAttribute('data-nodraft')||el.type==='file'||el.type==='password')return;
    const box=typeof FORMNOW.root==='string'?document.querySelector(FORMNOW.root):FORMNOW.root;
    if(!box||!box.contains(el))return;
    if(FORMT)clearTimeout(FORMT);
    FORMT=setTimeout(uiFormKeep,FORM_WAIT);
  };
  /* Back pressed within the quarter of a second: the timer would find the screen left and keep nothing, so what was typed
     last was lost and an older draft came back. A finger down, or a click made with a key, keeps it first. */
  const flush=function(){if(FORMT)uiFormKeep()};
  document.addEventListener('pointerdown',flush,true);
  document.addEventListener('click',flush,true);
  document.addEventListener('input',touch,true);
  document.addEventListener('change',touch,true);
  /* The two that matter on a phone. visibilitychange fires when the app goes
     to the background — switching to the camera, answering a call, locking
     the screen — and pagehide when the page is actually being torn down,
     which is what a photo picker does on iOS. Both write at once, with no
     wait, because there may be no next moment. */
  document.addEventListener('visibilitychange',function(){
    if(document.visibilityState==='hidden')uiFormKeep();
  });
  window.addEventListener('pagehide',uiFormKeep);
}
