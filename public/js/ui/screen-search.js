/* OVERHUMAN — one full-screen search, for everything that is searched.

   Ivan typed "куда воно сука літає і чому блять стрибає" into the Add food
   sheet, one letter at a time, and the video shows exactly what he means.
   The sheet sized itself to its contents, and its contents changed on every
   keystroke: the home list, then matches, then "Searching the shop
   database…", then thirty results, then "nothing found". Every one of those
   is a different height, so the sheet grew and shrank over the keyboard and
   the field he was typing into moved under his thumb.

   A sheet is the wrong container for this. A search is not a detail about
   the screen behind it — it is where you are, sometimes for a minute, and
   it needs a place of its own with a way back. So search is a screen:

     · the field is pinned at the top and never moves;
     · results scroll underneath it, inside their own box;
     · "searching", "nothing found" and a list of results all live in the
       same slot, so none of them changes the layout by existing;
     · old results stay on screen until new ones arrive — a list that blanks
       between keystrokes is the flicker;
     · Back returns where it came from, and the query is still there if you
       come back.

   The screen is fixed to the visual viewport, not to the document, because
   on an iPhone the keyboard does not shrink the layout viewport: a screen
   measured against the document ends up partly behind the keyboard. That
   measurement happens when the viewport actually changes — not per letter.

   What a kind of search has to provide is small on purpose:

     searchDef('food',{
       title, placeholder,
       head(q)   — optional row under the field (actions, filters)
       body(q)   — the results that this device can produce at once
       live(q,show) — optional: anything that has to be fetched. Call
                      show(html) when it arrives; it is ignored if the
                      query has moved on.
       focus     — optional: openSearch() puts the caret in the field, so the
                   keyboard comes up with the screen (the food search: Ivan,
                   20 Dec, kept tapping what sat next to a field he could
                   hardly see). Called inside the tap, as iOS requires.
       tool      — optional {icon, label(), onclick, when()}, or a list of
                   them: buttons in the field's own right slot while the field is empty; the ✕ takes the
                   same slot once there is text, so the field keeps its width.
       foot()    — optional: what stands under the list (a tray of what is
                   picked); empty takes no room.
       submit    — optional: live() runs only on Enter, never on a pause in
                   the typing (the gym map: OpenStreetMap's server forbids a
                   search as you type, worker/gym-find.js).
       wait()    — optional: the kit's wait (uiWaitIn) while live() is out.
     })
   placeholder and title may also be functions, read when the screen is drawn
   (a t() key follows the language; a string fixed at load does not).

   Layer rule: files under domain/ and core/ never touch the DOM. This one is
   UI and may.                                                              */

const SEARCHES={};
function searchDef(id,o){SEARCHES[id]=o}

/* The query of each kind, kept while the app is open so that leaving a
   search and coming back does not throw away what was typed. */
const SEARCHQ={};
let SEARCHT=0;          // the debounce timer
let SEARCHSEQ=0;        // which request is the current one

const searchNow=()=>{const i=$('#sq');return i?i.value:''};
const searchFor=id=>String(SEARCHQ[id]||'');

/* Open a search. `go` pushes it on the stack, so Back is the app's own. */
function openSearch(id,params){
  if(!SEARCHES[id])return;
  go('search',Object.assign({id:id},params||{}));
  /* render() has drawn the screen by now, still inside the tap that opened
     it: iOS raises the keyboard for a focus() only from within a tap. */
  if(SEARCHES[id].focus){const i=$('#sq');if(i)try{i.focus({preventScroll:true})}catch(e){i.focus()}}
}
const searchTxt=v=>typeof v==='function'?v():tr(v||'');

function viewSearch(p){
  const d=SEARCHES[(p||{}).id]; if(!d)return viewBroken(new Error(tr('Невідомий екран')+': search'));
  SEARCH_ID=p.id; SEARCH_P=p||{};
  const q=searchFor(p.id);
  return'<div class="srch" id="srch">'+
    '<div class="srchead">'+
      '<div class="srchtop">'+
        '<button class="srchback k-glass" onclick="closeSearch()" aria-label="'+esc(tr('Назад'))+'">'+icon('back',20)+'</button>'+
        '<label class="searchbox grow">'+icon('search',18)+
          '<input type="search" id="sq" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" '+
            'placeholder="'+esc(d.placeholder?searchTxt(d.placeholder):tr('Пошук'))+'" aria-label="'+esc(d.label?d.label():d.title?searchTxt(d.title):tr('Пошук'))+'" '+
            'value="'+esc(q)+'" oninput="searchTyped()" '+
            'onkeydown="if(event.key===\'Enter\'){event.preventDefault();searchGo()}">'+
          /* ✕ empties the field in one tap (a friend of Ivan's, 15 Dec: «Хоча б
             хрестик для обнулення, щоб не прибирати руками»). Shown only while
             there is text. pointerdown is cancelled so the field keeps the
             focus and the keyboard stays up. */
          /* One slot at the field's right edge. With a tool (the food search's
             microphone and barcode) the tools stand in it while the field is empty and the ✕
             once there is text: the two share the cell, so the field never
             changes width (test/search-steady.test.js). */
          '<span class="srchslot">'+
          '<button type="button" class="srchclr'+(q?'':' off')+'" onpointerdown="event.preventDefault()" onclick="searchClear()" '+
            'aria-label="'+esc(t('a11y.searchClear'))+'"'+(q?'':' aria-hidden="true" tabindex="-1"')+'>'+icon('close',18)+'</button>'+
          (d.tool?'<span class="srchtools'+(q?' off':'')+'">'+[].concat(d.tool).filter(function(x){return!x.when||x.when()}).map(function(x){
            return'<button type="button" class="srchtool" onclick="'+esc(x.onclick)+'" aria-label="'+esc(x.label())+'"'+(q?' aria-hidden="true" tabindex="-1"':'')+'>'+icon(x.icon,22)+'</button>'}).join('')+'</span>':'')+
          '</span>'+
        '</label>'+
      '</div>'+
      '<div id="shead">'+(d.head?tr(d.head(q)):'')+'</div>'+
    '</div>'+
    /* One box, one scrollbar. Its height comes from the screen, not from
       what is inside it, so nothing above it can move. */
    /* Dragging the list lowers the keyboard, as an iPhone list does: the
       field opens with the caret in it, and what is under the keyboard is
       one drag away. */
    '<div class="srchbody" id="sres" ontouchmove="searchDrag()">'+
      '<div id="slocal">'+tr(d.body(q))+'</div>'+
      /* Kept apart from what this phone answers with, because it is replaced
         on a different clock: the local list is redrawn as you type, the
         fetched one only when new results actually arrive. Drawn in one box,
         every keystroke wiped the shop results and put them back a moment
         later — that is the flicker. */
      /* "Searching…" and "nothing found" live INSIDE the scrolling box, not
         in a band of their own under it. A band outside it has to take room
         from the list to exist, so the list changed height the moment the
         search said anything — which is the same bug one layer down. In
         here, the box keeps the height the screen gives it whatever is
         being said, and only its contents move. */
      '<div class="srchstat" id="sstat"></div>'+
      '<div id="slive"></div>'+
    '</div>'+
    '<div id="sfoot">'+(d.foot?tr(d.foot()):'')+'</div>'+
    '</div>';
}
let SEARCH_ID=null, SEARCH_P={};

/* A redraw of the search that is open keeps the list where it was. The
   results scroll inside #sres, not the page, so render()'s own keeping of
   the page's offset never reached them: a + on a food below the fold logged
   it, redrew, and threw the list back to its top (Ivan, 14 Dec: the screen
   must stay where it was, so several foods can be added with +). render() takes
   this before it draws and calls what it returns once the new page is in. */
function searchKeep(){
  const b=$('#sres'), id=SEARCH_ID; if(!b)return null;
  const y=b.scrollTop; if(!(y>0))return null;
  return function(){const n=$('#sres');if(n&&SEARCH_ID===id&&Math.abs(n.scrollTop-y)>=1)n.scrollTop=y};
}

/* Empty the field and draw what an empty search shows, as if every letter
   had been deleted by hand. The field keeps the focus. */
function searchClear(){
  const i=$('#sq'); if(!i)return;
  i.value='';
  searchTyped();
  i.focus();
}
/* The ✕ is there only while there is something to clear. Off, it keeps its
   place (so the field does not change width under the typing) but cannot be
   seen, tapped, tabbed to or read out. */
function searchClrSync(q){
  const on=function(b,v){if(!b)return;b.classList.toggle('off',!v);
    if(v){b.removeAttribute('aria-hidden');b.removeAttribute('tabindex')}
    else{b.setAttribute('aria-hidden','true');b.tabIndex=-1}};
  on($('.srchclr'),!!q);
  const w=$('.srchtools'); if(w)w.classList.toggle('off',!!q);
  document.querySelectorAll('.srchtool').forEach(function(b){on(b,!q)});
}
/* The list was dragged while the field had the focus: the keyboard goes down. */
function searchDrag(){
  const i=$('#sq');
  if(i&&typeof document!=='undefined'&&document.activeElement===i)i.blur();
}

function closeSearch(){
  const i=$('#sq'); if(i)i.blur();
  back();
}

/* Typing. The device's own answer is drawn at once — it costs nothing and
   it is what makes the screen feel instant. Anything that has to be fetched
   waits for a pause, and its answer is thrown away if the query moved on. */
function searchTyped(){
  const d=SEARCHES[SEARCH_ID]; if(!d)return;
  const q=searchNow();
  SEARCHQ[SEARCH_ID]=q;
  searchClrSync(q);
  const loc=$('#slocal'), head=$('#shead'), stat=$('#sstat'), live=$('#slive');
  if(head&&d.head)head.innerHTML=tr(d.head(q));
  if(loc)loc.innerHTML=tr(d.body(q));
  clearTimeout(SEARCHT);
  if(!d.live){if(stat)stat.innerHTML='';return}
  const seq=++SEARCHSEQ;
  /* Emptied: there is nothing for the shop results to be about any more. */
  if(!q.trim()){if(stat)stat.innerHTML='';if(live)live.innerHTML='';return}
  if(d.submit)return;
  SEARCHT=setTimeout(function(){searchLive(q,seq)},550);
}
/* Enter: ask now rather than after the pause. */
function searchGo(){
  const d=SEARCHES[SEARCH_ID]; if(!d||!d.live)return;
  const q=searchNow(); if(!q.trim())return;
  clearTimeout(SEARCHT);
  searchLive(q,++SEARCHSEQ);
}
function searchLive(q,seq){
  const d=SEARCHES[SEARCH_ID]; if(!d||!d.live)return;
  const stat=$('#sstat');
  if(stat)stat.innerHTML='<span class="srchwait">'+(d.wait?d.wait():uiWaitIn('Шукаю в базі магазинів…'))+'</span>';
  d.live(q,function(html,empty){
    /* The query moved on while this was in the air: its answer is not an
       answer to anything the person is looking at. */
    if(seq!==SEARCHSEQ)return;
    const s=$('#sstat'), box=$('#slive');
    if(s)s.innerHTML=empty?tr('<span class="srchwait">'+esc(tr(html||''))+'</span>'):'';
    /* Nothing found is said in the status line; whatever was listed before
       is left alone until there is something to put in its place. */
    if(!empty&&box)box.innerHTML=tr(html);
  });
}

/* The page under the search must not scroll while it is open. The same
   reasoning as a sheet's lock in shell.js: html is the scrolling element, so
   locking body alone does nothing, and where it was scrolled to is put back
   on the way out. */
let SEARCHY=0, SEARCHLOCK=false;
function searchLock(on){
  on=!!on;
  if(on===SEARCHLOCK)return;
  const h=document.documentElement, b=document.body;
  if(on)SEARCHY=(typeof window!=='undefined'&&window.scrollY)||0;
  [h,b].forEach(function(e){if(e&&e.classList)e.classList.toggle('search-open',on)});
  if(!on&&typeof window!=='undefined'&&typeof window.scrollTo==='function')window.scrollTo(0,SEARCHY);
  SEARCHLOCK=on;
}
