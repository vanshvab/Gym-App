/* OVERHUMAN — swipe a row to uncover its delete

   Every row that can be deleted already carries a trash button from
   delBtn() in shell.js, and that button already knows what it deletes: it
   holds a key into DELQ, and pressing it opens the confirm sheet. So the
   swipe adds no new idea and no new markup — it finds that button, drags
   the row aside, and presses the same thing. A row that gains a delete
   button anywhere in the app gains the gesture with it, and a row that
   loses one loses the gesture, with nothing to keep in step by hand.

   WHY A GESTURE AT ALL. The trash icon is small, sits at the end of a row,
   and on a phone it is next to the thumb's least accurate reach. Swiping is
   what every list on this platform does, and it is undoable — the row has to
   be released and then pressed, and the sheet still asks.

   WHERE IT MUST NOT FIRE, which is most of this file:

     to the right        left only. A right-swipe belongs to nothing here,
                         and claiming it would make the row jitter under a
                         finger that meant to scroll.
     while scrolling     a flick down a long list is mostly vertical; the
                         gesture waits until it is clearly sideways.
     on a control        an input, a stepper, a checkbox — the finger is
                         aiming at that, not at the row.
     with a sheet open   the sheet owns the screen.
     against the tabs    the tab swipe is horizontal too, which is exactly
                         the collision this would create. A deletable row is
                         added to that gesture's own block list rather than
                         both of them guessing.

   Nothing here is persistent: the app redraws whole screens, so an open row
   is closed on every render and the state lives in one variable. */

const SWR_OPEN=60;      /* how far the row sits when it is open */
const SWR_TAKE=12;      /* px sideways before the gesture is claimed */
const SWR_SLOPE=1.6;    /* how much more sideways than down it must be */
const SWR_SNAP=36;      /* dragged at least this far: stay open on release */
const SWR_FULL=0.5;     /* share of the row's width that deletes outright */
let SWR=null;           /* the row that is open, if any */

/* The row a touch landed on, or null. A row qualifies by owning a delete
   button — see the note above. */
function swrRow(el){
  /* A set in the workout has no trash button of its own; it carries the key
     of its delete in data-del, and a swipe may start on its fields too. */
  const sr=el&&el.closest&&el.closest('.setrow[data-del]');
  if(sr&&!el.closest('button'))return sr;
  for(let n=el;n&&n!==document.body;n=n.parentElement){
    if(!n.matches)continue;
    /* The row is tested FIRST, because some rows ARE buttons — a food search
       result is a <button class="foodrow">. Checking for a control first
       rejected exactly those rows before they could be recognised. */
    if(n.classList&&n.classList.contains('swrow'))return n;
    if(n.matches('.lrow,.foodrow,.spread,.tlitem')&&
       n.querySelector(':scope > .iconbtn.del, :scope > * > .iconbtn.del'))return n;
    /* A control the finger is actually aiming at — a stepper, a checkbox,
       the trash button itself — owns the touch, and the row does not. */
    if(n.matches('input,textarea,select,button,a,[contenteditable]'))return null;
  }
  return null;
}
function swrKey(row){
  if(row.dataset&&row.dataset.del)return row.dataset.del;
  const b=row.querySelector('.iconbtn.del');
  const m=b&&/askDel\('([^']+)'\)/.exec(b.getAttribute('onclick')||'');
  return m?m[1]:null;
}
/* Shut whatever is open. Called on every render, so a redraw never leaves a
   row hanging half off the screen with no way back. */
function swrClose(){
  if(!SWR)return;
  const r=SWR; SWR=null;
  r.style.transform='';
  r.classList.remove('swopen');
  const a=r.querySelector('.swdel'); if(a)a.remove();
  setTimeout(function(){ if(r!==SWR){r.style.transition='';r.style.position='';
    if(r.parentElement&&r._pov!==undefined){r.parentElement.style.overflow=r._pov;r._pov=undefined}} },200);
}
/* The red action, made when the drag begins and removed when it ends. */
function swrAction(row,key){
  let a=row.querySelector('.swdel');
  if(a)return a;
  a=document.createElement('button');
  a.className='swdel';
  a.type='button';
  a.innerHTML=typeof icon==='function'?icon('trash',18):'';
  a.setAttribute('aria-label',tr('Видалити'));
  a.setAttribute('aria-hidden','true');   /* the real button is still there */
  a.addEventListener('click',function(ev){
    ev.stopPropagation();
    const r=SWR; swrClose();
    void r; if(key&&typeof askDel==='function')askDel(key);
  });
  row.appendChild(a);
  return a;
}

function swipeRows(){
  let row=null,key=null,x0=0,y0=0,on=false;
  document.addEventListener('touchstart',function(e){
    row=null;on=false;
    if(!e.touches||e.touches.length!==1)return;
    if(typeof $==='function'&&$('#scrim'))return;
    const t=e.touches[0];
    const r=swrRow(e.target);
    /* Touching anywhere else closes what is open, the way a list does. */
    if(SWR&&SWR!==r)swrClose();
    if(!r)return;
    key=swrKey(r); if(!key)return;
    row=r;x0=t.clientX;y0=t.clientY;
  },{passive:true});

  document.addEventListener('touchmove',function(e){
    if(!row||!e.touches||e.touches.length!==1)return;
    const t=e.touches[0], dx=t.clientX-x0, dy=t.clientY-y0;
    if(!on){
      /* Not claimed yet: a mostly-vertical move is a scroll and this gets
         out of its way for the rest of the gesture. */
      if(Math.abs(dy)>Math.abs(dx)){row=null;return}
      if(dx>-SWR_TAKE)return;
      if(Math.abs(dx)<Math.abs(dy)*SWR_SLOPE)return;
      on=true;
      row.style.position='relative';
      /* The red action sits just past the row's right edge and slides in
         with it, so the clipping belongs to the row's container, not to the
         row: clipped by the row itself, the action was never visible. */
      const pa=row.parentElement;
      /* A set row slides out past the page's own margin, the way iOS rows
         leave the screen edge, rather than being cut off inside the card. */
      if(pa&&!row.classList.contains('setrow')){row._pov=pa.style.overflow;pa.style.overflow='hidden'}
      row.style.transition='none';
      swrAction(row,key);
      SWR=row;
    }
    e.preventDefault();                  /* now it is ours, not the page's */
    const q=typeof DELQ!=='undefined'&&DELQ[key];
    const d=Math.max(q&&q.undo?-row.getBoundingClientRect().width:-SWR_OPEN-24,Math.min(0,dx));
    row.style.transform='translateX('+d+'px)';
  },{passive:false});

  const end=function(e){
    if(!row){return}
    if(!on){row=null;return}
    const t=(e.changedTouches&&e.changedTouches[0])||null;
    const dx=t?t.clientX-x0:0;
    const r=row,k=key; row=null;on=false;
    r.style.transition='transform .18s ease';
    /* Dragged most of the way across: the delete itself, as in iOS Mail —
       only where it can be taken back, so a delete that asks still asks. */
    const q=k&&typeof DELQ!=='undefined'&&DELQ[k];
    if(q&&q.undo&&dx<=-r.getBoundingClientRect().width*SWR_FULL){
      SWR=r;swrClose();askDel(k);return;
    }
    if(dx<=-SWR_SNAP){
      r.style.transform='translateX(-'+SWR_OPEN+'px)';
      r.classList.add('swopen');
      SWR=r;
    }else{
      SWR=r;swrClose();
    }
  };
  document.addEventListener('touchend',end);
  document.addEventListener('touchcancel',end);
}

/* Wired here rather than from shell.js. There are no modules in this app and
   the files run in the order the page lists them: shell.js is loaded first,
   so a call to swipeRows() from there ran while this file did not yet exist
   and silently wired nothing. A file that needs itself started starts
   itself. */
swipeRows();
