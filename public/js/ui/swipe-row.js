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
const SWR_TAKE=10;      /* px sideways before the gesture is claimed */
const SWR_SLOPE=1.6;    /* how much more sideways than down it must be */
const SWR_SNAP=36;      /* dragged at least this far: stay open on release */
const SWR_FULL=0.5;     /* share of the row's width that deletes outright */
let SWR=null;           /* the row that is open, if any */

/* The row a finger landed on, or null. A row qualifies by carrying the key of
   its delete in data-del (uiRow({del}), a set in the workout) or by owning a
   trash button. The WHOLE row is the gesture's: it may start on a weight
   field, a reps field, the RIR or the done button — whether it was a tap or
   a swipe is decided by how the finger moves, not by where it landed. Only
   the trash button itself, and the red action, are never the start of one. */
function swrRow(el){
  if(!el||!el.closest)return null;
  if(el.closest('.iconbtn.del,.swdel'))return null;
  const d=el.closest('[data-del]');
  if(d)return d;
  for(let n=el;n&&n!==document.body;n=n.parentElement){
    if(!n.matches)continue;
    if(n.classList&&n.classList.contains('swrow')&&!n.matches('[role=switch]'))return n;
    if(n.matches('.lrow,.foodrow,.spread,.tlitem')&&
       n.querySelector(':scope > .iconbtn.del, :scope > * > .iconbtn.del'))return n;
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

/* Pointer events, in the capture phase, so the row sees the finger before the
   field or button under it does. Nothing is prevented while the gesture is
   undecided: a short tap is still a tap on the field or the button. Once the
   finger has gone SWR_TAKE px sideways and clearly more sideways than down,
   the gesture is a swipe: the focused field is let go and the row takes the
   pointer. A finger that moved is not a tap, so the browser sends no click:
   the done button does not fire and no field gets focus. The rows carry
   touch-action: pan-y (index.html), so the browser keeps the vertical scroll
   and leaves the sideways move to this. */
function swipeRows(){
  let row=null,key=null,x0=0,y0=0,on=false,pid=null;
  document.addEventListener('pointerdown',function(e){
    row=null;on=false;
    if(!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0))return;
    if(typeof $==='function'&&$('#scrim'))return;
    if(e.target&&e.target.closest&&e.target.closest('.swdel'))return;   // the red action is pressed, not touched away
    const r=swrRow(e.target);
    if(SWR&&SWR!==r)swrClose();               // touching anywhere else closes what is open
    if(!r)return;
    key=swrKey(r); if(!key)return;
    row=r;x0=e.clientX;y0=e.clientY;pid=e.pointerId;
  },{capture:true,passive:true});

  document.addEventListener('pointermove',function(e){
    if(!row||e.pointerId!==pid)return;
    const dx=e.clientX-x0, dy=e.clientY-y0;
    if(!on){
      if(Math.abs(dy)>SWR_TAKE&&Math.abs(dy)>=Math.abs(dx)){row=null;return}   // a scroll
      if(dx>-SWR_TAKE)return;
      if(Math.abs(dx)<Math.abs(dy)*SWR_SLOPE)return;
      on=true;
      const ae=document.activeElement;
      if(ae&&ae!==document.body&&row.contains(ae)&&ae.blur)ae.blur();
      try{row.setPointerCapture(pid)}catch(_){}
      row.style.position='relative';
      const pa=row.parentElement;
      if(pa&&!row.classList.contains('setrow')){row._pov=pa.style.overflow;pa.style.overflow='hidden'}
      row.style.transition='none';
      swrAction(row,key);
      SWR=row;
    }
    const q=typeof DELQ!=='undefined'&&DELQ[key];
    const d=Math.max(q&&q.undo?-row.getBoundingClientRect().width:-SWR_OPEN-24,Math.min(0,dx));
    row.style.transform='translateX('+d+'px)';
  },{capture:true,passive:true});

  /* iOS starts a page scroll on a sideways-drifting finger unless the move is
     refused once the swipe is claimed. */
  document.addEventListener('touchmove',function(e){if(row&&on)e.preventDefault()},{passive:false});

  const end=function(e){
    if(!row||e.pointerId!==pid){return}
    if(!on){row=null;return}
    const dx=e.clientX-x0;
    const r=row,k=key; row=null;on=false;
    try{r.releasePointerCapture(pid)}catch(_){}
    r.style.transition='transform .18s ease';
    const q=k&&typeof DELQ!=='undefined'&&DELQ[k];
    if(q&&q.undo&&dx<=-r.getBoundingClientRect().width*SWR_FULL){SWR=r;swrClose();askDel(k);return}
    if(dx<=-SWR_SNAP){
      r.style.transform='translateX(-'+SWR_OPEN+'px)';
      r.classList.add('swopen');
      SWR=r;
    }else{SWR=r;swrClose()}
  };
  document.addEventListener('pointerup',end,{capture:true});
  document.addEventListener('pointercancel',end,{capture:true});
}

/* Wired here rather than from shell.js. There are no modules in this app and
   the files run in the order the page lists them: shell.js is loaded first,
   so a call to swipeRows() from there ran while this file did not yet exist
   and silently wired nothing. A file that needs itself started starts
   itself. */
swipeRows();
