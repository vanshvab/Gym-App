/* OVERHUMAN — the kit: the only building blocks a screen is made of (rule 12).

   Every screen is assembled from these and nothing else: no one-off margins,
   no position:absolute, no inline style spacing. Spacing comes from the
   --sp-* tokens and from `gap` on the containers below; a primitive never
   carries an outer margin, so two of them can never end up glued together
   or a mysterious 20px apart. test/layout-lint.test.js checks every screen.

     uiScreen(o)   a full-height screen: header, scrolling body, optional
                   bottom bar. o = {title, back:true|'js', right, body, bar}
     uiBar(html)   the one BottomBar: on the bottom edge with the home-
                   indicator inset, or on the keyboard's edge when it is up.
     uiList(rows)  a card of rows separated by hairlines.
     uiRow(o)      one row: {pic, label, sub, value, chev, onclick, cls, del}
                   del: a delKey() — the row swipes left to delete (ui/swipe-row.js,
                   the one gesture engine; the whole row, fields included)
     uiChips(items,cur,fn)  a wrapping row of single-choice chips.
     uiField(o)    a labelled input: {id, label, value, type, mode, place, oninput}
     uiBtn(label,onclick,kind)  kind: 'primary' | '' | 'ghost' | 'danger'
     uiStack(...parts)          parts stacked with the section gap.
     uiTitle(html,{sub,right})  a screen title for a screen not yet on uiScreen;
                         same gap to the first block as uiScreen's title.
     uiExBtn(o)    an exercise's picture and name as ONE tap target with one
                   aria-label: {id, size, onclick, sub, cls}. Wherever a movement
                   is shown with its picture, a tap on either opens the same thing.

   States — the one way the app shows it is working, waiting or done:
     uiSpin()            the spinner alone (inside a line of text or a button).
     uiWait(text,o)      a status line: spinner + what is happening. Takes the
                         place results will take (rule 9). o.start = left aligned.
     uiWaitIn(text)      the same, inline in a line of text.
     uiSkel(n)           n grey placeholder rows while a list loads.
     uiProgress(f,text,id) a bar for a long job: f 0…1, or null when unknown;
                         uiProgressSet(id,f) moves it without a redraw.
     uiBusy(btn,work)    a button while its work runs: spinner in place of the
                         label at the same width, disabled against a double
                         tap, a haptic on success or failure. Returns work().
     haptic(kind)        'tap' (a choice), 'ok' (done), 'bad' (failed),
                         'heavy' (a moment). Android vibrates; iOS 18 ticks
                         through a native switch. Only from inside a tap.
   toast(msg,{kind}) in shell.js is the result: ok / warn / bad / event.
   With reduce-motion on, nothing turns or slides: the spinner and an unknown
   progress breathe (opacity only) and skeletons stand still.

   The keyboard has one implementation, here: vvSync() keeps --vvh / --vvt /
   html.kb from window.visualViewport, and every full-height layer (screens,
   the search, the chat, sheets) sizes itself from those. The viewport meta
   asks for interactive-widget=resizes-content where the browser honours it.

   Layer rule: UI only. */

/* The number pad's field and whether its next key replaces the value — here at
   the top because kitFit(), below, runs while this file loads. */
let PADEL=null, PADFRESH=false;

/* ---------- the keyboard: one implementation ---------- */
/* How tall the visible page is with no keyboard. iOS Safari lays the
   keyboard over the page and keeps window.innerHeight; an iPhone home-screen
   app (Ivan's) and Android shrink the window itself, so innerHeight falls
   with the keyboard and "innerHeight − visible height" stays near 0 — the tab
   bar never stepped aside there (Ivan's video, 7 Dec). So the height before
   the keyboard is remembered while a field has the focus, and the keyboard
   is measured against it. With nothing focused it follows the window (a
   resized desktop window, a rotation); a new width starts it again. */
let VVBASE=0, VVW=0;
/* How far the visible height must fall below the height with no keyboard to
   be a keyboard, px. Safari's toolbars fold and unfold by up to about 80 px
   while a page scrolls; the smallest iPhone keyboard (SE, no suggestion bar)
   is about 216 px. 120 sits between the two. */
const KB_MIN=120;
/* The bar comes back even when iOS never says the keyboard has gone (P0, Ivan, 24 Dec: «навігаційне меню зникло!!!!»).
   With no field focused the keyboard counts as up only while it is on its way down, KB_HOLD ms at most (iOS lowers
   it in about 250); and while html.kb is on it is read again every KB_WATCH ms, because the resize that would end it
   may never come, and a field taken out by a redraw fires no focusout. */
const KB_HOLD=1000, KB_WATCH=300;
let VVFREE=0, VVWATCH=null;
function vvTyping(e){
  e=e||document.activeElement;
  if(!e||e===document.body)return false;
  if(e.isContentEditable)return true;
  if(e.tagName==='TEXTAREA')return!e.readOnly;
  return e.tagName==='INPUT'&&!e.readOnly&&!/^(button|submit|reset|checkbox|radio|range|color|file|image|hidden)$/i.test(e.type||'');
}
function vvBase(h){
  const w=window.innerWidth;
  if(w!==VVW||!vvTyping()){VVW=w;VVBASE=0}
  VVBASE=Math.max(VVBASE,window.innerHeight,vvTyping()?0:h);
  return VVBASE;
}
/* While the keyboard counts as up: only a field that lost the focus or a height that came back is worth a new reading,
   so nothing is refitted under a person who types. */
function vvWatch(){
  if(document.hidden)return;
  if(!vvTyping()||vvBase(window.visualViewport.height)-window.visualViewport.height<=KB_MIN)vvSync();
}
function vvSync(){
  if(typeof window==='undefined'||!window.visualViewport)return;
  const vv=window.visualViewport, r=document.documentElement;
  const h=Math.round(vv.height), top=Math.round(vv.offsetTop);
  /* The keyboard is up only when a field that takes typing has the focus AND
     the visible height falls well short of what it was without one (vvBase).
     The visual viewport also moves while a page simply scrolls: Safari's
     toolbar folds and unfolds (up to about 80 px) and the rubber band at
     either end shifts offsetTop — no keyboard in any of it. Read as one, it
     lifted the food card's Add bar by that much on every frame of a scroll
     (Ivan, 15 Dec: «нижня плашка ... досі тремтить. При скролі»). */
  /* Once up, it stays up until the height comes back, whatever has the focus: iOS takes the focus off the
     field first and lowers the keyboard after, and focusout runs vvSync (below) in between. Dropped there,
     the glide and the sheet's hold were taken against the short height and the page landed in one frame
     as the keyboard went down (layout-stability, iPhone SE: activity, new food, profile, quick add). */
  const was=r.classList.contains('kb'), typing=vvTyping();
  if(typing||!was)VVFREE=0;else if(!VVFREE)VVFREE=performance.now();
  const kb=(typing||(was&&performance.now()-VVFREE<KB_HOLD))&&vvBase(vv.height)-vv.height>KB_MIN;
  /* As the keyboard goes, a page with a bottom bar loses the keyboard's height it had at its end.
     Scrolled into that room, the page used to land in one frame; the room is held first (before
     --kbh falls, or the browser clamps the scroll at once) and the page glides down, as an
     iPhone's own pages do; the room goes when it is back. */
  if(was&&!kb)kbGlideFrom(r,parseFloat(r.style.getPropertyValue('--kbh'))||0);
  /* A sheet grows back as the keyboard goes, and the scroll it had inside (to show the field above
     the keyboard) was cut short in one frame: it keeps the room the same way and glides. */
  const sheetGlide=was&&!kb?kbSheetHold(Math.max(0,window.innerHeight-(parseFloat(r.style.getPropertyValue('--vvh'))||window.innerHeight))):null;
  r.style.setProperty('--vvh',h+'px');
  r.style.setProperty('--vvt',top+'px');
  /* iOS lays the keyboard OVER the page: the layout viewport keeps its height
     and only the visual one shrinks. --kbh is how much of the layout
     viewport's bottom the keyboard covers, so a bar sticky to the bottom can
     stand on the keyboard instead of behind it. Where the browser shrinks the
     page itself (resizes-content) it is 0, and with no keyboard it is 0. */
  const kbh=kb?Math.max(0,Math.round(window.innerHeight-h-top)):0;
  if(r.style.getPropertyValue('--kbh')!==kbh+'px')r.style.setProperty('--kbh',kbh+'px');
  /* The page does not get shorter as the keyboard rises (P0, Ivan, 15 Dec: «нічого не має стрибати»).
     The tab bar steps aside, and the room the page kept for it used to go with it: a page scrolled to
     its end was pulled down by that much the moment a field was tapped. The room stays, under the
     keyboard where nobody sees it (a page with a bottom bar gets the keyboard's height instead). */
  if(kb&&!was&&document.body)r.style.setProperty('--kbroom',getComputedStyle(document.body).paddingBottom);
  r.classList.toggle('kb',kb);
  if(kb&&!VVWATCH)VVWATCH=setInterval(vvWatch,KB_WATCH);
  else if(!kb&&VVWATCH){clearInterval(VVWATCH);VVWATCH=null}
  /* The bottom bar stands on the keyboard, so with the keyboard up it covers the last rows of the page:
     on an iPhone SE the last set's field was typed into under the Save bar (20 Dec). The page's end
     already has the keyboard's height (main's padding, index.html), enough to scroll the last row out
     from under the bar; a focused field the bar covers rises by the one smallest scroll (kbReveal). */
  /* A screen that keeps its field in one place over the keyboard (the
     logger) hears it once, after the change, instead of listening itself. */
  if(kb!==was&&document.dispatchEvent)document.dispatchEvent(new Event(kb?'kb:up':'kb:down'));
  /* Every layer that follows the keyboard is refitted from here, once. */
  if(typeof fitScrim==='function')fitScrim();
  if(typeof chatRefit==='function')chatRefit();
  kitFit();
  if(sheetGlide)sheetGlide();
  if(kb)requestAnimationFrame(kbReveal);
  tabLag();
}
/* A field on the screen that the bottom bar covers while the keyboard is up rises just enough to be
   seen above the bar, 8 px clear — the smallest scroll, as iOS brings a field above the keyboard.
   Fields in a sheet and anything already clear are left alone. */
const KB_CLEAR=8;   // px above the bar, the margin the browser itself keeps above the keyboard
function kbReveal(){
  if(typeof document==='undefined'||!document.documentElement.classList.contains('kb'))return;
  const f=document.activeElement;
  if(!f||!f.getBoundingClientRect||f===document.body||f.closest('#scrim'))return;
  const scr=f.closest('#view .k-screen.has-bar, #view .obn.fs'), bar=scr&&scr.querySelector('.k-bar');
  if(!bar||bar.contains(f)||!bar.offsetHeight)return;   // an empty bar is not drawn and covers nothing
  const d=f.getBoundingClientRect().bottom-(bar.getBoundingClientRect().top-KB_CLEAR);
  if(d>0.5)window.scrollBy(0,d);
}
/* The tab bar hung in the middle of the screen after returning to the app, then dropped by itself (Ivan, 21 Dec:
   «Часом коли заходжу в апку меню зависає», «А потім падає»). The home-screen app shrinks its window with the
   keyboard; brought back after one, iOS hands the page that short window for a while with no field focused and no
   keyboard, so the bar on the window's bottom edge is drawn where the keyboard's top was, until iOS gives the height
   back. Here the bar's own bottom (its layout box, not its slide) is compared with the bottom of the screen — the
   window, the visible part, and on an iPhone home-screen app held upright the screen itself — and the bar is moved
   down by what is missing, before the frame is drawn. While it is moved, it is read again every frame, so the
   moment iOS gives the height back it is taken away again, never added twice. Everything else that stands on the
   bottom edge reads the same --tblag (index.html: the island, the workout bar, the food pick bar, a screen's bottom
   bar), and a screen with a bottom bar fills down to the same bottom (kitFit). */
let TBLAG=0, TBLAGF=0;
/* Moving a fixed layer down was not enough (Ivan's recording, 26 Dec: the number pad in the middle of the logger, then the
   effort sheet asked for and only a blur drawn). iOS cuts every fixed layer off at the short window's bottom edge, while
   the page itself is drawn down to the screen's. So while the window is short, the pad and a sheet (html.vvlag, index.html)
   belong to the page: absolute, and moved by --lagy, how far the page is scrolled, so they stand where a fixed one would.
   Never past the page's own end, which is lengthened by the lag under the pad: a layer below it would make the page
   longer with every scroll.
   ONLY those two, and only while they are open: the page does not scroll under them (a sheet locks it, a drag puts the pad
   away). iOS scrolls the page ahead of any script, so a layer that follows the scroll by script shakes: the tab bar did
   in every scroll (Ivan's recording, 27 Dec). What stands over a scrolling page stays position:fixed. */
let LAGY=0;
function lagPlace(r,lag){
  const on=lag>0&&(r.classList.contains('pad')||r.classList.contains('sheet-open'));
  if(r.classList.contains('vvlag')!==on)r.classList.toggle('vvlag',on);
  let y=0;
  if(on){
    y=Math.max(0,window.scrollY||0);
    /* Under a sheet the page is locked, so nothing can be scrolled longer. */
    if(!r.classList.contains('sheet-open'))y=Math.min(y,Math.max(0,Math.floor(document.body.getBoundingClientRect().bottom+(window.scrollY||0)-window.innerHeight-lag)));
  }
  if(y!==LAGY){LAGY=y;r.style.setProperty('--lagy',y+'px')}
}
/* The bottom of the screen in the page's coordinates: the window, the visible part, and where only iOS sets
   navigator.standalone, its home-screen app held upright, which fills the whole screen. */
function vvFloor(){
  const vv=window.visualViewport, sc=window.screen;
  let floor=Math.max(window.innerHeight,vv?Math.round(vv.offsetTop+vv.height):0);
  if(navigator.standalone===true&&sc&&sc.width===window.innerWidth&&sc.height-floor>KB_MIN)floor=sc.height;
  return floor;
}
function tabLag(){
  if(typeof document==='undefined')return;
  const r=document.documentElement, bar=document.getElementById('tabbar');
  let lag=0;
  if(!document.hidden&&!r.classList.contains('kb')){
    /* The bar's own bottom where it is shown; with it hidden (a screen without it, the first run), the window's. */
    const shown=bar&&getComputedStyle(bar).display!=='none';
    const gap=vvFloor()-(shown?bar.offsetTop+bar.offsetHeight:window.innerHeight);
    lag=gap>1?Math.round(gap):0;
  }
  const moved=lag!==TBLAG;
  if(moved){TBLAG=lag;r.style.setProperty('--tblag',lag+'px')}
  lagPlace(r,lag);
  if(moved){kitFit();
    const isl=document.getElementById('island');if(isl&&typeof toastFit==='function')toastFit(isl)}
  cancelAnimationFrame(TBLAGF);
  if(lag)TBLAGF=requestAnimationFrame(tabLag);
}
/* The glide back as the keyboard goes: from where the scroller is to where it may now be, in
   300 ms easing out, then `done` gives the held room back. With reduce-motion it lands at once. */
let KBGLIDE=0, KBGLIDES=0, KBSHEETEND=null;
function kbGlide(get,set,to,done,slot){
  const from=get();
  if(from<=to+0.5)return done();
  if(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches){set(to);return done()}
  const t0=performance.now(), ms=300;
  /* A finger that touches the page meanwhile has it: the glide stops where it is. */
  let held=false;const hold=function(){held=true};
  window.addEventListener('touchstart',hold,{once:true,passive:true});
  window.addEventListener('wheel',hold,{once:true,passive:true});
  const end=function(){window.removeEventListener('touchstart',hold);window.removeEventListener('wheel',hold);done()};
  const step=function(now){
    if(held)return end();
    const k=Math.min(1,(now-t0)/ms), e=1-Math.pow(1-k,3);
    set(from+(to-from)*e);
    if(k<1)slot(requestAnimationFrame(step));else end();
  };
  slot(requestAnimationFrame(step));
}
function kbGlideFrom(r,room){
  if(!room||!document.body.classList.contains('k-hasbar'))return;
  cancelAnimationFrame(KBGLIDE);
  r.style.setProperty('--kbhold',room+'px');
  requestAnimationFrame(function(){
    kbGlide(function(){return window.scrollY},function(y){window.scrollTo(0,y)},
      Math.max(0,document.documentElement.scrollHeight-room-window.innerHeight),
      function(){r.style.removeProperty('--kbhold')},function(id){KBGLIDE=id});
  });
}
/* A sheet scrolled inside while the keyboard was up: its end is lengthened by the keyboard's
   height before it grows, so the scroll is not cut; the returned step glides it back once the
   sheet has its new height and takes the length away. */
function kbSheetHold(room){
  const sh=document.querySelector('#scrim .sheet');
  /* One cut short by the keyboard coming back gives its length back first. */
  cancelAnimationFrame(KBGLIDES);if(KBSHEETEND)KBSHEETEND();
  if(!sh||!room||sh.scrollTop<1)return null;
  const own=sh.style.paddingBottom, pb=parseFloat(getComputedStyle(sh).paddingBottom)||0;
  sh.style.paddingBottom=(pb+room)+'px';
  const done=KBSHEETEND=function(){KBSHEETEND=null;if(sh.isConnected)sh.style.paddingBottom=own};
  return function(){
    kbGlide(function(){return sh.scrollTop},function(y){sh.scrollTop=y},
      Math.max(0,sh.scrollHeight-room-sh.clientHeight),done,function(id){KBGLIDES=id});
  };
}
/* A screen with a bottom bar fills the visible height, so a short page still
   has its bar on the bottom edge instead of under the last line. Called after
   every render and on every viewport change. */
function kitFit(){
  if(typeof document==='undefined')return;
  /* The number pad goes with the field it was opened on. */
  if(PADEL&&!document.contains(PADEL)){
    /* A redraw of the same screen draws the field again: the pad follows it. */
    const again=PADEL.id&&document.getElementById(PADEL.id);
    if(again&&again.hasAttribute('data-pad')){PADEL=again;again.classList.add('padon')}else padClose();
  }
  const ks=document.querySelectorAll('.k-screen.has-bar');
  /* The first run's pages carry the same bar without the kit's screen around it. */
  document.body.classList.toggle('k-hasbar',ks.length>0||!!document.querySelector('#view .fs-foot.k-bar'));
  if(!ks.length)return;
  const bar=document.getElementById('tabbar'), bs=bar&&getComputedStyle(bar);
  const nav=bs&&bs.display!=='none'&&bs.visibility!=='hidden'&&!document.documentElement.classList.contains('kb')?bar.offsetHeight:0;
  /* The number pad is a fixed layer the body already keeps room for
     (html.pad body{padding-bottom:--padh}). Filling the whole visible height
     as well left the page that much taller than the screen with nothing in
     it: the page above the pad scrolled and jumped under the finger — on
     focus, on a key, on a flick — while the pad and the bar stood still. */
  const pad=document.documentElement.classList.contains('pad')?(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--padh'))||0):0;
  /* The pad stands on the layout viewport's bottom edge, so with it up the page is measured from there, not from
     the top of a keyboard that is on its way down under it (html.kb.pad, index.html). */
  /* The visible height only while the keyboard is up; otherwise the window's,
     which a scroll does not change — the visible height moves with Safari's
     toolbar on every frame of one, and the screen's height went with it. */
  /* Without the keyboard, down to the screen's bottom (vvFloor): a window iOS left short on return is not the page's end. */
  const vh=(pad?window.innerHeight+TBLAG:window.visualViewport&&document.documentElement.classList.contains('kb')?window.visualViewport.height:vvFloor())||0;
  ks.forEach(function(k){
    /* Measured as it stands and written only when it differs: clearing it
       first shortened the page for a moment, and a page scrolled near its end
       was pulled up by that much. */
    const top=k.getBoundingClientRect().top+(window.scrollY||0);
    const need=Math.ceil(vh-nav-pad-top), want=need>0?need+'px':'';
    if(k.style.minHeight!==want)k.style.minHeight=want;
  });
}
if(typeof window!=='undefined'&&window.visualViewport&&window.addEventListener){
  window.visualViewport.addEventListener('resize',vvSync);
  window.visualViewport.addEventListener('scroll',vvSync);
  window.addEventListener('orientationchange',function(){setTimeout(vvSync,250)});
  /* Coming back to the app (app switcher, lock screen, another app) or the
     keyboard going down: iOS settles the viewport after its own animation and
     the resize that would say so may never come. So the kit reads it again
     then, at once and once settled, and a stale keyboard state never lifts a
     bottom bar or hides the tab bar. */
  const settle=function(){vvSync();requestAnimationFrame(function(){requestAnimationFrame(vvSync)});setTimeout(vvSync,400)};
  window.addEventListener('pageshow',settle);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)settle()});
  /* Only when the keyboard was up: moving between two fields must not refit
     a sheet while the person types. */
  window.addEventListener('focusout',function(){if(document.documentElement.classList.contains('kb'))setTimeout(settle,0)});
  /* The height before the keyboard, taken the moment a field is focused —
     the keyboard is not up yet then. Not a refit: moving between two fields
     must not refit a sheet while the person types. */
  document.addEventListener('focusin',function(){if(!document.documentElement.classList.contains('kb'))vvBase(window.visualViewport.height);else requestAnimationFrame(kbReveal)});
  vvSync();
}

/* ---------- redraws that do not move the page ----------
   A tap on a switch, a tab or ‹ › must leave that control under the finger.
   Redrawing the whole screen does not guarantee it: the document's height
   collapses for a moment, iOS clamps the scroll, and the page lands
   somewhere else (Progress → Trend, By week / By month, 2026-12-06).
     uiRedraw(id, html)  replace one part of the screen in place
     uiKeep(el, fn)      run fn (a redraw), then scroll so el — or, if el was
                         replaced, the control with the same data-k (a name
                         that survives a disabled state) or the same onclick —
                         is at the same height on screen as before          */
function uiRedraw(id,html){
  const e=document.getElementById(id); if(!e)return false;
  e.innerHTML=tr(html); return true;
}
function uiKeep(el,fn){
  const y0=el&&el.getBoundingClientRect?el.getBoundingClientRect().top:null;
  const dk=el&&el.getAttribute?el.getAttribute('data-k'):null, key=el&&el.getAttribute?el.getAttribute('onclick'):null;
  fn();
  if(y0==null)return;
  let n=el.isConnected?el:el.id?document.getElementById(el.id):null;
  if(!n&&dk)n=document.querySelector('[data-k="'+dk.replace(/"/g,'')+'"]');
  if(!n&&key)n=Array.prototype.find.call(document.querySelectorAll('[onclick]'),x=>x.getAttribute('onclick')===key)||null;
  if(!n)return;
  const d=n.getBoundingClientRect().top-y0;
  if(Math.abs(d)>0.5)window.scrollBy(0,d);
}

/* ---------- primitives ---------- */
const uiAttr=s=>String(s==null?'':s).replace(/"/g,'&quot;');
/* The blocks of a tab, one after another: the container owns the space
   between them (--sp-6), so a block moved from another screen never brings
   or loses its own margin at the seam (Ivan, 11 Dec: Weight glued to How to
   improve, Reminders glued to Body photos). Empty parts are left out. */
function uiBlocks(parts){return'<div class="k-blocks">'+parts.filter(Boolean).map(function(x){return typeof x==='string'?'<div class="k-blk">'+x+'</div>':'<div class="k-blk'+(x.cls?' '+x.cls:'')+'"'+(x.id?' id="'+x.id+'"':'')+'>'+x.html+'</div>'}).join('')+'</div>'}
function uiStack(){return'<div class="k-stack">'+Array.prototype.slice.call(arguments).filter(Boolean).join('')+'</div>'}
function uiBtn(label,onclick,kind,extra){
  /* A button drawn busy (extra holds aria-busy="true") shows the kit's spinner
     over its label, at the same width, as uiBusy() does. */
  const busy=/aria-busy="true"/.test(extra||'');
  return'<button type="button" class="k-btn'+(kind?' '+kind:'')+'" onclick="'+uiAttr(onclick)+'"'+(extra||'')+'>'+(busy?uiBusyInner(esc(tr(label))):esc(tr(label)))+'</button>';
}
/* Back is pinned while the page scrolls, on the tab bar's glass, a rectangle with rounded corners — one look on every
   screen, phone and computer (Ivan, 28 Dec: «Всюди всі стрілочки назад мають бути закріплені при скролі … в
   прямокутному шейпі з закругленими краями», «з прозорим бекграундом, таким самим заблюреним, як і меню. Тобто
   завжди. Один стиль всюди»).
     uiBack(js)        the button itself (.k-back on .k-glass)
     uiBackPin(btn)    a back button pinned: a strip of no height at the top of the screen that says where it stands;
                       backDock() moves the button out of the page into #pinhost, where a scroll cannot reach it.
                       The row under it keeps the button's room with uiBackRoom(). */
function uiBack(js){
  return'<button type="button" class="k-back k-glass" aria-label="'+esc(tr('Назад'))+'" onclick="'+uiAttr(js||'navBack()')+'">'+icon('back',22)+'</button>';
}
function uiBackPin(btn){return'<div class="k-pin">'+(btn==null?uiBack():btn)+'</div>'}
/* A Back alone on its row, straight in the page (a screen with no uiScreen head): the pinned strip is the row. */
function uiBackRow(js){return'<div class="k-pin k-pinr">'+uiBack(js)+'</div>'}
/* The screen's Back in the fixed host beside the page (#pinhost; why: index.html, «Back, pinned»). Called after every
   drawing (app.js render). A redraw that draws the same Back keeps the very button on screen; a page that slides away
   takes its own along (ui/transition.js). left is the strip's own place in the page, whole pixels. */
let BACKHTML='', BACKPIN=null, BACKRO=null;
function backDock(){
  const h=document.getElementById('pinhost'), v=document.getElementById('view'); if(!h||!v)return;
  /* a list a wide screen draws beside the open section has a Back that is not the screen's (ui/desktop.js); it is
     pinned (.dkld-pin, the fold button and the Back that leaves the place) only where the page beside has none */
  const pin=[].find.call(v.querySelectorAll('.k-pin'),function(p){return!p.closest('.dkld-l.own')})||v.querySelector('.dkld-l.own .k-pin.dkld-pin'), b=pin&&pin.firstElementChild;
  if(BACKRO&&BACKPIN!==pin){BACKRO.disconnect();if(pin)BACKRO.observe(pin)}
  BACKPIN=pin;
  const old=h.querySelector('.k-pinbar'), bar=pin&&v.querySelector('.k-pinbar'); if(old)old.remove();
  if(!pin){if(h.firstChild)h.textContent='';h.classList.remove('solid');return}
  if(b){
    const html=b.outerHTML;
    if(h.firstElementChild&&html===BACKHTML)b.remove();else{h.textContent='';h.appendChild(b);BACKHTML=html}
  }
  if(bar)h.appendChild(bar);                  // after Back, under it: Back is always the host's first
  h.classList.toggle('solid',!!v.querySelector('.phs'));
  backPlace();pinBarNow();
}
/* offset*, not a measured box: whole pixels, and the same while the page slides or stands behind a sheet. */
function backPlace(){
  const h=document.getElementById('pinhost'), v=document.getElementById('view'), b=h&&h.firstElementChild;
  if(!b||!v||!BACKPIN||!BACKPIN.isConnected)return;
  let x=0,e=BACKPIN; for(;e&&e!==v;e=e.offsetParent)x+=e.offsetLeft;
  if(!e)x-=v.offsetLeft;                      // a full-screen layer of its own (the sign-in) counts from the window
  const put=function(el,k,n){if(el.style[k]!==n+'px')el.style[k]=n+'px'};
  put(h,'left',v.offsetLeft);put(h,'width',v.offsetWidth);put(b,'left',x);
  const bar=h.querySelector('.k-pinbar'); if(bar){put(bar,'paddingLeft',x);put(bar,'paddingRight',x)}
}
/* The header that stays (uiPinBar): on a long screen what scrolls away under Back stands in a strip of glass beside
   the page, as Back does. It comes with the first pixel scrolled and carries the header's title and its button; once the
   name at the top of the page has gone under it, that name and the line below it (name, sub: selectors on the page). */
function uiPinBar(o){
  return'<div class="k-pinbar k-glass" data-title="'+esc(o.title)+'" data-name="'+esc(o.name)+'" data-sub="'+esc(o.sub)+'">'+uiBackRoom()+'<div><b></b><small></small></div>'+(o.right||'')+'</div>';
}
function pinBarNow(){
  const h=document.getElementById('pinhost'), bar=h&&h.querySelector('.k-pinbar'), v=document.getElementById('view'), head=bar&&v.querySelector('.k-head'); if(!head)return;
  const back=h.firstElementChild.getBoundingClientRect(), n=v.querySelector(bar.dataset.name), on=head.getBoundingClientRect().top<back.top-.5, past=on&&!!n&&n.getBoundingClientRect().bottom<back.bottom;
  bar.classList.toggle('on',on); if(!on)return;
  const put=function(el,s){if(el.textContent!==s)el.textContent=s};
  put(bar.querySelector('b'),past?n.value||n.placeholder:bar.dataset.title);
  put(bar.querySelector('small'),past?[].map.call(v.querySelectorAll(bar.dataset.sub),function(x){return x.textContent}).join(' · '):'');
}
if(typeof window!=='undefined'&&window.addEventListener){
  window.addEventListener('resize',backPlace);
  window.addEventListener('scroll',pinBarNow,{passive:true});
  if(typeof ResizeObserver==='function')BACKRO=new ResizeObserver(backPlace);
}
function uiBackRoom(){return'<span class="k-backsp" aria-hidden="true"></span>'}
function uiRow(o){
  const tag=o.onclick?'button type="button"':'div', end=o.onclick?'button':'div';
  return'<'+tag+' class="k-row'+(o.cls?' '+o.cls:'')+'"'+(o.del?' data-del="'+uiAttr(o.del)+'"':'')+(o.attr?' '+o.attr:'')+(o.onclick?' onclick="'+uiAttr(o.onclick)+'"':'')+'>'+
    (o.pic?'<span class="k-pic">'+o.pic+'</span>':'')+
    '<span class="k-main"><span class="k-label">'+(o.raw?o.label:esc(tr(o.label)))+'</span>'+
      (o.sub?'<span class="k-sub">'+(o.raw?o.sub:o.rawSub?esc(o.sub):esc(tr(o.sub)))+'</span>':'')+'</span>'+
    (o.value!=null&&o.value!==''?'<span class="k-value">'+esc(tr(String(o.value)))+'</span>':'')+
    (o.end||'')+(o.chev?icon('fwd',14):'')+'</'+end+'>';
}
/* The small "Pro" label, the one mark of Pro: beside a name, at an AI place, in the name of the plan. Tapped, it always
   opens the Pro screen (Ivan, 23 Dec: «по кліку на будь-яке Pro, саме на цю маленьку іконочку, … відкриватися сторінку
   Pro»). A button of its own, 44 px to the finger; {in:true} is the same shape without one, inside a row that is
   itself the button to the Pro screen, or on that screen. */
/* {max:true}: the same label for Max, light on dark (Ivan, 28 Dec, of the order page picture), the plan above Pro. */
function uiPro(o){
  const s='<span class="k-pro'+(o&&o.big?' big':'')+(o&&o.max?' max':'')+'" translate="no">'+(o&&o.max?'Max':'Pro')+'</span>';
  return o&&o.in?s:'<button type="button" class="k-probtn" aria-label="'+esc(t(storeApp()?'pro.row':'pro.tagOpen'))+'" onclick="event.stopPropagation();proTap()">'+s+'</button>';
}
/* An icon in a tile, the leading picture of a row (uiRow {pic}). */
function uiPic(name){return'<span class="k-ic" aria-hidden="true">'+icon(name,20)+'</span>'}
/* A titled list is one group with its own gap, heading to card --sp-2: the heading used to lean on the gap of
   whatever held it (a margin of --sp-2 minus --sp-3), and under a parent with no gap it sat on the card
   (Ivan, 11 Dec: More · «Дані»). */
function uiList(rows,title){
  const list='<div class="k-list">'+rows.join('')+'</div>';
  return title?'<div class="k-group"><div class="k-sec">'+esc(tr(title))+'</div>'+list+'</div>':list;
}
/* cur is the chosen value, or a list of them for a pick-several question.
   fn gets the value and the chip itself, so a redraw can keep the chip under
   the finger (uiKeep). */
function uiChips(items,cur,fn){
  const on=v=>Array.isArray(cur)?cur.indexOf(v)>=0:v===cur;
  return'<div class="k-chips">'+items.map(it=>'<button type="button" class="k-chip'+(on(it[0])?' on':'')+'" aria-pressed="'+on(it[0])+'" onclick="'+fn+'(\''+it[0]+'\',this)">'+esc(tr(it[1]))+'</button>').join('')+'</div>';
}
/* The segmented switch — ONE component for every switch in the app (Ivan, 11 Dec 21:16: «pinned while
   scrolling, glass like the tab bar, icons, what does not fit is a slider, nothing squeezed, one standard size»).
   Two forms, one look and one size:
     pinned (o.pin)  a screen's MODE switch: sticky under the header on the tab bar's glass (.k-glass);
     plain           a VALUE picker inside a card, form or sheet (units, a period): the same strip on --ctl.
   Every item is an icon and a name. In a pinned switch each item is its own content and one padding, so the space
   between one name and the next icon is the same everywhere (Ivan, 22 Dec: «відстань між велосипедом і плаванням чи
   плаванням і хайком дуже різні… вони не однорідні»); when all fit, the spare width is shared equally.
   The items of a plain switch are one width — the widest of them, never under
   --seg-min — and one height, --tap (a grid of equal fr columns sized to the widest). When they do not fit
   the strip is a sideways slider (scroll-snap, an edge fade on the side that has more) and the live item
   scrolls itself into view. The live item is the tab bar's pill: the text colour with the page colour on
   it, a rounded rectangle whose curve runs parallel to the bar's (--seg-r − --seg-in), and it slides from
   the old item to the new one (reduce-motion: it simply stands there).
     o.items  [[value, label, icon]] — labels arrive translated (t()); icon names ui/icons.js
     o.cur    the value on screen (the stored one or the default; never written while drawing)
     o.label  what the group is called, for VoiceOver
     o.key    a view key ('sport.scope'): a tap goes through scopeSet → viewSet (kept, synced)
     o.act    or the code a tap runs, {v} standing for the value ("segPick('fu',{v})")
     o.fit    three items stand whole and at most the edge of a fourth, larger (segFit; the sports' switch)
     o.start  names of many lengths: each as wide as its words, the chosen one at the strip's first edge
     o.id     the strip's id when there is no key (its sideways scroll is kept across redraws by id)
   layout-lint holds it: a switch (role=tablist or .seg with two buttons or more) not drawn here is red,
   and only this component's strip may scroll sideways among the switches. */
/* A long name of two words or more stands on two lines, cut where the halves are most even ("Table / tennis"). */
function segTwo(n){
  const w=String(n).split(' ');let at=0,best=Infinity;
  if(String(n).length>9)for(let i=1;i<w.length;i++){const l=Math.max(w.slice(0,i).join(' ').length,w.slice(i).join(' ').length);if(l<best){best=l;at=i}}
  return at?'<span class="k-slb two">'+esc(w.slice(0,at).join(' '))+' <br>'+esc(w.slice(at).join(' '))+'</span>':'<span class="k-slb">'+esc(n)+'</span>';
}
/* o.wrap: the names stand two by two, all in sight, with nothing to slide (Ivan, 31 Dec, the kinds of a step). */
function uiSeg(o){
  const items=o.items||[], ci=items.findIndex(function(it){return it[0]===o.cur});
  const sid='seg-'+String(o.id||o.key||'x').replace(/[^\w-]/g,'_');
  const tap=function(v){return o.act?String(o.act).replace(/\{v\}/g,"'"+v+"'"):"scopeSet('"+o.key+"','"+v+"','"+o.cur+"')"};
  return'<div class="k-seg'+(o.pin?' k-segbar k-glass':'')+'"><div class="k-segstrip'+(o.fit?' k-segfit':'')+(o.start?' k-segstart':'')+(o.wrap?' k-segwrap':'')+'" id="'+sid+'">'+
    '<div class="k-segrow" role="tablist" aria-label="'+esc(o.label||'')+'" data-cur="'+uiAttr(o.cur==null?'':o.cur)+'">'+
    (ci>=0&&!o.wrap?'<span class="k-segpill" style="grid-column:'+(ci+1)+'" aria-hidden="true"></span>':'')+
    items.map(function(it,i){const on=i===ci;
      return'<button type="button" role="tab" data-i="'+i+'" data-v="'+uiAttr(it[0])+'"'+(o.wrap?'':' style="grid-column:'+(i+1)+'"')+' aria-selected="'+on+'" onclick="'+uiAttr(tap(it[0]))+'">'+
        (it[2]?'<span class="k-sic" aria-hidden="true">'+icon(it[2],18,0,on)+'</span>':'')+(o.fit?segTwo(it[1]):'<span class="k-slb">'+esc(it[1])+'</span>')+'</button>'}).join('')+
    '</div></div></div>';
}
/* The step slider: one answer on a short ordered scale (Ivan, 15 Dec, the logger's soreness question: «просто його
   треба зробити слайдером»; its look, 22 Dec: «Другий, звісно, він виглядає набагато прикольніше. Він візуально
   зрозуміло»). A scale of fine marks, taller towards the last answer; the answer is an upright handle, the marks up to
   it take the ramp's colour and the ones beside it rise to it. "Not answered yet" is its own state — no handle, nothing
   lit — so the first stop is never mistaken for an answer nobody gave. Tap anywhere (it takes the nearest stop), drag
   (the handle follows the finger and lands on the nearest stop when it lifts), or use the arrow keys / Home / End;
   VoiceOver reads it as a slider with the step's name. A finger that scrolls the page past it changes nothing on it.
   The name of the answer is shown by the row it stands in (fbkQ, .fbk-ans) or, small, under the scale; it follows the finger.
     o.steps  the names of the stops, translated (t())
     o.cur    the stop answered (0..n-1), or null
     o.fn     the name of the global function a choice calls: fn(index, element, o.arg)
     o.arg    passed through to fn (the muscle, say)
     o.ramp   the colours it fills with: 'sore' | 'pump' | 'load' | 'hurt' (--ramp-* in index.html); without one, plain
     o.small  the quiet size for a row that holds other things too (the workout's soreness): fewer and lower marks in
              soft colour, and the answer's name small and plain under them, in the slider itself (.k-stepval)
     o.label  what is asked, for VoiceOver;  o.none  the name shown while unanswered
   Nothing is written while drawing; fn decides what a choice stores. The whole scale is the tap target (44 px). */
const STEP_TONE={sore:['','mint','green','coral'],pump:['','green','amber'],load:['','green','coral'],hurt:['','amber','coral']};
function uiStepTone(ramp,i){return i!=null&&i>=0&&STEP_TONE[ramp]&&STEP_TONE[ramp][i]||''}
/* 43 marks, or 25 in the small size: with three stops and with four each one stands on a mark. */
const STEP_MARKS=43, STEP_MARKS_S=25;
/* How tall mark i of m is, 0..1, with the handle at p (0..1; below 0, none). */
function uiStepTall(i,p,m){
  const base=.2+.42*i/(m-1), d=(i-p*(m-1))*(m<STEP_MARKS?1.5:1);
  return(p<0?base:base+(1-base)*Math.exp(-d*d/3.4)).toFixed(3);
}
function uiStepLit(i,p,m){return p>=0&&i<=p*(m-1)+.01}
function uiStep(o){
  const n=o.steps.length, c=o.cur==null?-1:o.cur, p=c<0?-1:c/(n-1), sid='step-'+String(o.id||o.arg||'x').replace(/[^\w-]/g,'_');
  const m=o.small?STEP_MARKS_S:STEP_MARKS; let marks='';
  for(let i=0;i<m;i++)marks+='<span class="k-stepmark'+(i%((m-1)/(n-1))===0?' k-stepdot':'')+(uiStepLit(i,p,m)?' on':'')+
    '" style="--f:'+(i/(m-1)).toFixed(4)+';--v:'+uiStepTall(i,p,m)+'"></span>';
  return'<div class="k-step'+(o.small?' k-stepsm':'')+(c<0?' k-stepnone':'')+'" id="'+sid+'" role="slider" tabindex="0" aria-label="'+esc(o.label||'')+'" aria-valuemin="0" aria-valuemax="'+(n-1)+'"'+
    (c>=0?' aria-valuenow="'+c+'"':'')+' aria-valuetext="'+esc(c>=0?o.steps[c]:o.none||'')+'" data-cur="'+c+'" data-fn="'+uiAttr(o.fn)+'" data-arg="'+uiAttr(o.arg==null?'':o.arg)+'"'+
    ' data-steps="'+uiAttr(JSON.stringify(o.steps))+'" data-none="'+uiAttr(o.none||'')+'"'+(o.ramp?' data-ramp="'+uiAttr(o.ramp)+'"':'')+' style="--n:'+n+';--p:'+Math.max(0,p)+'" onpointerdown="uiStepDown(event,this)" onkeydown="uiStepKey(event,this)">'+
    '<div class="k-steptrack" aria-hidden="true">'+marks+'<span class="k-stepthumb"></span></div>'+(o.small?'<div class="k-stepval" aria-hidden="true">'+esc(c>=0?o.steps[c]:o.none||'')+'</div>':'')+'</div>';
}
/* Move the scale to p (0..1; below 0, not answered) and nothing else. */
function uiStepTo(el,p){
  el.classList.toggle('k-stepnone',p<0); el.style.setProperty('--p',String(Math.max(0,p)));
  el.querySelectorAll('.k-stepmark').forEach(function(m,i,all){m.style.setProperty('--v',uiStepTall(i,p,all.length));m.classList.toggle('on',uiStepLit(i,p,all.length))});
}
/* Show stop i (-1: not answered) without storing anything, the handle at p while the finger moves it. */
function uiStepShow(el,i,p){
  const steps=JSON.parse(el.getAttribute('data-steps')||'[]'), word=i<0?el.getAttribute('data-none')||'':steps[i]||'',
    q=el.closest('.fbk-q'), a=q&&q.querySelector('.fbk-ans'), v=el.querySelector('.k-stepval');
  uiStepTo(el,p==null?(i<0?-1:i/(steps.length-1)):p);
  if(v)v.textContent=word;
  if(a){a.textContent=word;a.classList.toggle('none',i<0);a.setAttribute('data-tone',uiStepTone(el.getAttribute('data-ramp'),i))}
}
function uiStepPick(el,i){
  const fn=window[el.getAttribute('data-fn')], id=el.id, n=+el.style.getPropertyValue('--n')||1;
  const fresh=el.classList.contains('k-stepnone'), from=fresh?i/(n-1):+el.style.getPropertyValue('--p');
  if(typeof fn==='function')fn(i,el,el.getAttribute('data-arg'));
  /* A choice redraws the page: the new handle starts where the old one stood and slides on to its stop. */
  const again=document.getElementById(id);
  if(again&&+again.getAttribute('data-cur')===i){
    again.classList.add('k-stepstill');uiStepTo(again,from);again.getBoundingClientRect();
    again.classList.remove('k-stepstill');again.classList.toggle('k-stepnew',fresh);uiStepShow(again,i);
  }
  return id;
}
/* Where x is along the scale, 0..1: its first and last marks are its ends. */
function uiStepFrac(el,x){
  const r=el.querySelector('.k-steptrack').getBoundingClientRect();
  return Math.max(0,Math.min(1,(x-r.left)/r.width));
}
function uiStepDown(e,el){
  if(e.button>0||e.isPrimary===false)return;
  const n=+el.style.getPropertyValue('--n')||1, was=+el.getAttribute('data-cur'), at=function(ev){return Math.round(uiStepFrac(el,ev.clientX)*(n-1))};
  let i=was, drag=false, pulled=false;
  try{el.setPointerCapture(e.pointerId)}catch(_){}
  const move=function(ev){
    if(ev.pointerId!==e.pointerId)return;
    if(!drag&&el.closest('.sheet.pulling')){pulled=true;return}   /* the finger pulls the sheet down: the answer stays */
    if(!drag&&Math.abs(ev.clientX-e.clientX)<5)return;   /* a tap, or the start of a scroll: nothing moves yet */
    drag=true; el.classList.add('k-stepdrag');
    const j=at(ev); uiStepShow(el,j,uiStepFrac(el,ev.clientX));
    if(j!==i){i=j;haptic('tap')}
  };
  const end=function(ev){
    if(ev.pointerId!==e.pointerId)return;
    el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',end);el.removeEventListener('pointercancel',end);
    el.classList.remove('k-stepdrag');
    if(ev.type==='pointercancel'||pulled){if(drag)uiStepShow(el,was);return}
    const j=at(ev); if(j!==i)haptic('tap');
    uiStepPick(el,j);
  };
  el.addEventListener('pointermove',move);el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
}
function uiStepKey(e,el){
  const n=+el.style.getPropertyValue('--n')||1, c=+el.getAttribute('data-cur'); let i=null;
  if(e.key==='ArrowRight'||e.key==='ArrowUp')i=Math.min(n-1,c+1);
  else if(e.key==='ArrowLeft'||e.key==='ArrowDown')i=c<0?0:Math.max(0,c-1);
  else if(e.key==='Home')i=0;
  else if(e.key==='End')i=n-1;
  if(i==null)return;
  e.preventDefault();
  if(i===c)return;
  const id=uiStepPick(el,i), again=document.getElementById(id);
  if(again&&again!==document.activeElement)again.focus({preventScroll:true});
}
/* A tab's mode switch (redesign T01): the pinned form. The choice is a view choice — viewOf / viewSet, kept
   and synced — and each mode keeps its own scroll for the visit. */
function uiScope(o){return uiSeg(Object.assign({},o,{pin:true}))}
const SCOPEY={};                          // the scroll of each mode, for this visit: 'key:value' → y
function scopeSet(key,val,was){
  if(val===was)return;
  const e=typeof window!=='undefined'?window.event:null, b=e&&e.target&&e.target.closest&&e.target.closest('.k-segrow>button');
  /* A switch that stands in the page and not in the header stays under the finger, and only what is below it changes:
     with a scroll remembered per choice the partner page threw itself up and down on every tap (Ivan, 25 Dec). */
  if(b&&!b.closest('.k-segbar')){uiKeep(b.closest('.k-segstrip'),function(){viewSet(key,val);renderKeep()});return}
  SCOPEY[key+':'+was]=window.scrollY;
  /* The page slides in from the side the pill moves to, as between two tabs (ui/transition.js ntScope; Ivan,
     21 Dec: «має бути подібна логіка, як і знизу, з подібною анімацією, з між блоками»). */
  const on=b&&b.parentNode.querySelector('button[aria-selected="true"]');
  if(on&&typeof ntScope==='function')ntScope(+b.getAttribute('data-i')>+on.getAttribute('data-i')?1:-1);
  const left=typeof tabPageLeave==='function'?tabPageLeave(key,val):null;   // the switch of a tab's page opened from elsewhere (ui/tabs.js)
  viewSet(key,val);render();
  if(!(left&&left.same))window.scrollTo(0,SCOPEY[key+':'+val]||0);
}
/* A tab's pinned switch lives IN the app bar, as its second row (index.html, .appbar.seg): one sticky layer, so
   nothing can drift between header and switch and nothing shows through between them (P0, 12 Dec). render()
   calls this right after the page is drawn; the strip's sideways scroll is carried over when the same switch
   is drawn again. A tab whose header is hidden gets the bar back with only this row (.segonly).
   A row pinned under the switch (uiPin — the food diary's strip of days, Ivan 13 Dec) is one more row of the same
   bar, by the same rule: never a sticky layer of its own. Its height is fixed in CSS (--prow), so nothing measured
   can move the bar. Its own sideways scroll is recorded as it happens (PINX), for the screen it was made on, and
   carried across redraws, as a share of the strip's length (w): a computer widens the page after this, and the same
   pixels were then two days further on (24 Dec); a strip carried that way is marked data-kept so its screen does not re-centre it. One
   pinned row per screen. */
const PINX={};
const pinWhere=()=>(typeof TAB!=='undefined'?TAB:'')+'/'+(typeof NAV!=='undefined'&&NAV.length?NAV[NAV.length-1].screen:'');
function uiPin(html){return'<div class="k-pinrow">'+html+'</div>'}
/* Three sports in view and at most a fourth, however far the strip is slid (Ivan, 22 Dec: «щоб було 3 чи 4 видно, не
   більше. На один екран»). One padding for every item keeps the space between neighbours even; it is the smallest that
   leaves no room for a fifth icon or name beside the three shortest neighbours (four gaps of two paddings). With three
   items or fewer the switch is as it was. */
function segFit(s){
  if(!s||!s.classList.contains('k-segfit'))return;
  const ink=Array.from(s.querySelectorAll('.k-segrow>button')).map(function(b){
    return b.lastElementChild.getBoundingClientRect().right-b.firstElementChild.getBoundingClientRect().left});
  if(ink.length<4||!s.clientWidth){s.style.removeProperty('--seg-pad');return}
  let three=Infinity;for(let i=2;i<ink.length;i++)three=Math.min(three,ink[i-2]+ink[i-1]+ink[i]);
  s.style.setProperty('--seg-pad',Math.max(10,Math.ceil((s.clientWidth-three)/8*2)/2)+'px');
}
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('resize',function(){segFit(document.querySelector('#barSeg .k-segfit'))});
/* Where the strip stands, read by render() before it touches the bar: a tab whose own header is hidden (Analytics, Food)
   has the bar taken away for a moment while the page is drawn, a box with no layout forgets its scroll, and every tap
   threw the sports back to the first one and slid them in again (Ivan's recording, 24 Dec: «Зламалось»). */
let SEGAT=null;
function segKeep(){
  const s=document.querySelector('#barSeg .k-segstrip');
  /* a slide to the chosen item still under way (segSettle) is carried at where it goes, not where it is: a redraw nobody
     tapped for in the middle of it (the shopping list's sync) put the strip back and left the chosen item cut off */
  const to=s&&s.__segTo&&Date.now()-s.__segTo.at<1500?s.__segTo.x:null;
  SEGAT=s?{id:s.id,x:to!=null?to:s.scrollLeft}:null;
}
function segDock(){
  const bar=document.querySelector('.appbar'), slot=document.getElementById('barSeg'), v=document.getElementById('view');
  if(!bar||!slot||!v)return;
  const was=SEGAT; SEGAT=null;
  const pin=v.querySelector('.k-segbar'), row=v.querySelector('.k-pinrow');
  slot.textContent='';
  if(!pin&&!row){bar.classList.remove('hasseg','haspin','segonly');return}
  const hidden=bar.classList.contains('hide');
  /* A mark where each stood, so a background redraw that keeps the page as it
     is (app.js viewPut) can put them back and compare like with like. */
  if(pin){pin.parentNode.replaceChild(document.createComment('segdock'),pin);slot.appendChild(pin)}
  if(row){row.parentNode.replaceChild(document.createComment('pindock'),row);slot.appendChild(row)}
  bar.classList.remove('hide');bar.classList.toggle('hasseg',!!pin);bar.classList.toggle('haspin',!!row);bar.classList.toggle('segonly',hidden);
  const s=pin&&pin.querySelector('.k-segstrip');segFit(s);if(s&&was&&s.id===was.id)s.scrollLeft=was.x;
  if(row){const here=pinWhere();row.querySelectorAll('[id]').forEach(function(e){
    const k=PINX[e.id];
    if(k&&k.at===here){e.scrollLeft=k.w?k.x*e.scrollWidth/k.w:k.x;e.dataset.kept='1'}else delete PINX[e.id];
    if(!e.__pinx){e.__pinx=1;e.addEventListener('scroll',function(){PINX[e.id]={x:e.scrollLeft,w:e.scrollWidth,at:pinWhere()}},{passive:true})}
  })}
}
/* Which item was live before a tap, so the pill can slide from it once the switch is drawn again. Read in the
   capture phase, before the item's own onclick redraws the screen. */
let SEGFROM=null;
if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('click',function(e){
  const b=e.target&&e.target.closest&&e.target.closest('.k-segrow>button');if(!b)return;
  const strip=b.closest('.k-segstrip'), on=strip.querySelector('.k-segrow>button[aria-selected="true"]');
  SEGFROM={id:strip.id,i:on?+on.getAttribute('data-i'):-1};
},true);
function segEdges(){                      // the fade on the side that has more (this = the strip)
  const s=this;
  /* a strip that stands on a name's own edge (o.start) has nothing cut there to fade */
  const whole=s.classList.contains('k-segstart')&&[].some.call(s.querySelectorAll('.k-segrow>button'),function(b){return Math.abs(b.offsetLeft-s.scrollLeft)<2});
  s.classList.toggle('fl',s.scrollLeft>1&&!whole);
  s.classList.toggle('fr',s.scrollLeft+s.clientWidth<s.scrollWidth-1);
}
/* The names while the pill travels. A name is dark on the pill and light beside it, at every moment: the dark copy is cut
   to where the pill is. Before, the chosen name turned dark at the tap, on the dark strip, and was gone until the pill
   came (Ivan, 25 Dec). Only where the pill turns the name's colour over; a tinted pill needs none of it. */
function segInk(s,row,old,on){
  if(getComputedStyle(on).color===getComputedStyle(old).color)return null;
  s.classList.add('inked');
  if(getComputedStyle(on).color!==getComputedStyle(old).color){s.classList.remove('inked');return null}
  const W=row.offsetWidth, cut=function(b){return'inset(0 '+(W-b.offsetLeft-b.offsetWidth)+'px 0 '+b.offsetLeft+'px round 10px)'};
  const ink=document.createElement('span');ink.className='k-segink';ink.setAttribute('aria-hidden','true');
  row.querySelectorAll('button').forEach(function(b){
    const c=document.createElement('span'), st=getComputedStyle(b);c.innerHTML=b.innerHTML;
    c.style.cssText='left:'+b.offsetLeft+'px;width:'+b.offsetWidth+'px;font-size:'+st.fontSize+';letter-spacing:'+st.letterSpacing;ink.appendChild(c)});
  row.appendChild(ink);
  ink.animate([{clipPath:cut(old)},{clipPath:cut(on)}],Object.assign({fill:'forwards'},PILL_SPRING));
  return ink;
}
/* After a switch is drawn (render() calls it; a sheet that redraws one calls it on its root): the live item
   in full view, the edge fades, and the pill's slide from the item that was live. */
function segSettle(root){
  const calm=typeof matchMedia!=='function'||matchMedia('(prefers-reduced-motion: reduce)').matches;
  (root||document).querySelectorAll('.k-segstrip').forEach(function(s){
    s.onscroll=segEdges;
    const on=s.querySelector('.k-segrow>button[aria-selected="true"]'), from=SEGFROM&&SEGFROM.id===s.id?SEGFROM:null;
    if(on){
      const l=on.offsetLeft, r=l+on.offsetWidth, w=s.clientWidth, start=s.classList.contains('k-segstart'), row=on.parentElement;
      /* o.start (names of many lengths): the chosen one stands at the strip's first edge, so no name is cut to its left;
         the last ones get the room for it. */
      if(start){row.style.paddingRight='';if(s.scrollWidth>w+1)row.style.paddingRight=Math.max(0,l+w-s.scrollWidth)+'px'}
      /* A strip kept as it was by a background redraw (app.js viewPut) stays
         where the person scrolled it; only a strip drawn anew, or one whose
         choice just changed, brings the chosen one into view (perf, 13 Dec). */
      const kept=s.__segOn===on&&!from; s.__segOn=on;
      /* in view is not enough while the edge fade lies over it: the chosen pill then looks cut */
      const fd=24, x0=s.scrollLeft, dim=x0>1&&l<x0+fd||x0+w<s.scrollWidth-1&&r>x0+w-fd;
      if(!kept&&(start?l!==x0:l<x0||r>x0+w||dim)){
        const x=start?Math.min(s.scrollWidth-w,l):Math.max(0,Math.min(s.scrollWidth-w,Math.round(l-(w-on.offsetWidth)/2)));
        if(from&&!calm&&s.scrollTo){s.scrollTo({left:x,behavior:'smooth'});s.__segTo={x:x,at:Date.now()}}else s.scrollLeft=x;
      }
      const pill=s.querySelector('.k-segpill'), i=+on.getAttribute('data-i');
      if(from&&!calm&&pill&&pill.animate&&from.i>=0&&from.i!==i){
        const old=s.querySelector('.k-segrow>button[data-i="'+from.i+'"]');
        if(old){s.classList.add('moving');
          const a=pill.animate([{transform:'translateX('+(old.offsetLeft-l)+'px)',width:old.offsetWidth+'px'},{transform:'none',width:on.offsetWidth+'px'}],PILL_SPRING);   // the tab bar's own spring (ui/tabs.js)
          const ink=segInk(s,row,old,on);
          const done=function(){s.classList.remove('moving','inked');if(ink)ink.remove()};a.onfinish=done;a.oncancel=done}
      }
    }
    segEdges.call(s);
  });
  SEGFROM=null;
}
/* Figure tiles, two to a row: a label, the figure (the thing to read first)
   and a line under it. Texts arrive translated (t()), so they are not passed
   through tr() again. */
function uiTiles(items){
  return'<div class="k-tiles">'+items.map(it=>'<div class="k-tile"><span class="k-tlabel">'+esc(it.label)+'</span>'+
    '<span class="k-tvalue">'+esc(it.value)+'</span>'+(it.sub?'<span class="k-tsub">'+esc(it.sub)+'</span>':'')+'</div>').join('')+'</div>';
}
/* The tile grid (Ivan, 13 Dec: «some data should be shown like this, in several tiles, to save space and open on
   tap»). Two columns, one token apart; a tile is one row high (--tile-h) or spans two columns (span 'w') or two rows
   (span 't', a hero metric). A tile: its name and a chevron, ONE main number with its unit (the most visible thing on
   it), at most one line under it, and at most one small picture drawn from data the caller passes — nothing is drawn
   from nothing. The whole tile is the tap and opens the metric's own full screen (o.go, a go(...) — never a sheet).
   Loading, no data and failed take the same place as the figure, so nothing below moves (rule 9).
     uiTileGrid(tiles, label)   tiles: uiTile options, falsy ones skipped (a metric with no source is not shown)
     uiTile(o):
       id      the metric's name — data-metric, so a test can hold the tile's number against its detail page
       title   translated (t())
       value   a number (formatted with digits, the language's way) or a ready string; null = no data
       digits  decimals for a number value;  unit   translated, next to the number
       sub     one line under the number (translated); or delta {n, digits, unit, of} → «+3.2 kg» / «−0.4 kg», real minus
       viz     {bars:[…], hi:i} seven days or weeks, null = no data that day · {spark:[…]} a trend · {ring:f} a share 0–1
       span    'w' (two columns) or 't' (two rows)
       state   'loading' | 'error' — or no value: «no data», with o.why (translated) saying why and what to do
       go      what a tap runs (a go(...) to the metric's screen)                                                  */
function uiTileGrid(tiles,label){
  return'<div class="k-tgrid" role="group"'+(label?' aria-label="'+esc(label)+'"':'')+'>'+(tiles||[]).filter(Boolean).map(uiTile).join('')+'</div>';
}
/* A signed figure with a real minus (U+2212) and the language's digits: +3.2 / −0.4 / 0 */
function uiSigned(n,digits){
  const x=Number(n);if(!isFinite(x))return'';
  const r=Number(x.toFixed(digits||0)), s=fmtNum(Math.abs(r),{minimumFractionDigits:digits||0,maximumFractionDigits:digits||0});
  return(r>0?'+':r<0?'−':'')+s;
}
function uiTileViz(z){
  if(!z)return'';
  if(Array.isArray(z.bars)&&z.bars.some(v=>v!=null)){
    const max=Math.max.apply(null,z.bars.filter(v=>v!=null).concat([0]))||1;
    return'<div class="k-tlz bars" aria-hidden="true">'+z.bars.map(function(v,i){
      return'<i class="'+(v==null?'no':'')+(i===z.hi?' hi':'')+'" style="height:'+(v==null?0:Math.max(6,Math.round(v/max*100)))+'%"></i>'}).join('')+'</div>';
  }
  if(Array.isArray(z.spark)){
    const pts=z.spark.map((v,i)=>[i,v]).filter(p=>p[1]!=null);
    if(pts.length<2)return'';
    const lo=Math.min.apply(null,pts.map(p=>p[1])), hi=Math.max.apply(null,pts.map(p=>p[1])), n=z.spark.length-1||1;
    const xy=pts.map(p=>(p[0]/n*100).toFixed(1)+','+(hi===lo?12:(22-(p[1]-lo)/(hi-lo)*20)).toFixed(1)).join(' ');
    return'<div class="k-tlz" aria-hidden="true"><svg viewBox="0 0 100 24" preserveAspectRatio="none"><polyline points="'+xy+'" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/></svg></div>';
  }
  if(typeof z.ring==='number'&&isFinite(z.ring)){
    const f=Math.max(0,Math.min(1,z.ring)), c=2*Math.PI*9;
    return'<div class="k-tlz ring" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" class="tr"/><circle cx="12" cy="12" r="9" class="fl" stroke-dasharray="'+(f*c).toFixed(2)+' '+c.toFixed(2)+'" transform="rotate(-90 12 12)"/></svg></div>';
  }
  return'';
}
function uiTile(o){
  const cls='k-tl'+(o.span==='w'?' w':o.span==='t'?' t':''), head='<span class="k-tlh"><span>'+esc(o.title||'')+'</span>'+icon('fwd',16)+'</span>';
  if(o.state==='loading')
    return'<div class="'+cls+' load" aria-busy="true" aria-label="'+esc((o.title||'')+' · '+t('kit.tileLoading'))+'" data-metric="'+esc(o.id||'')+'">'+head+
      '<span class="k-tlv"><i class="k-sk"></i></span><span class="k-tls"><i class="k-sk short"></i></span></div>';
  const none=o.value==null||o.value==='', err=o.state==='error';
  const val=none||err?'':typeof o.value==='number'?fmtNum(o.value,{minimumFractionDigits:o.digits||0,maximumFractionDigits:o.digits||0}):String(o.value);
  const sub=err?t('kit.tileErr'):none?(o.why||''):o.delta?uiSigned(o.delta.n,o.delta.digits)+(o.delta.unit?' '+o.delta.unit:'')+(o.delta.of?' '+o.delta.of:''):(o.sub||'');
  const label=[o.title,err?t('kit.tileErr'):none?'—':val+(o.unit?' '+o.unit:''),err||none?(err?'':o.why):sub].filter(Boolean).join(', ');
  return'<button type="button" class="'+cls+(none&&!err?' none':'')+(err?' err':'')+'" data-metric="'+esc(o.id||'')+'" aria-label="'+esc(label)+'"'+
    (o.go?' onclick="'+uiAttr(o.go)+'"':'')+'>'+head+
    '<span class="k-tlv"'+(none||err?'':' data-value="'+esc(val)+'"')+'>'+(err?icon('warn',20):none?'<b>—</b>':'<b>'+esc(val)+'</b>'+(o.unit?'<small>'+esc(o.unit)+'</small>':''))+'</span>'+
    (sub?'<span class="k-tls">'+esc(sub)+'</span>':'')+(none||err?'':uiTileViz(o.viz))+'</button>';
}
/* o.aria: the full name, where the visible label is only a part of it ("Minutes" of 400 m). */
function uiField(o){
  /* rows: a text of several lines (a programme's note), so Enter makes a new line. */
  /* max: the most characters it takes, with a quiet "37/140" under it that follows the typing (uiFieldCount). */
  if(o.rows){const v=o.value==null?'':String(o.value);
    return'<label class="k-field">'+(o.label?'<span class="k-flabel">'+esc(tr(o.label))+'</span>':'')+
    '<textarea class="k-area" id="'+o.id+'" rows="'+o.rows+'"'+(o.aria?' aria-label="'+esc(o.aria)+'"':'')+(o.max?' maxlength="'+(+o.max)+'"':'')+
    (o.place?' placeholder="'+esc(tr(o.place))+'"':'')+(o.oninput||o.max?' oninput="'+uiAttr((o.max?'uiFieldCount(this);':'')+(o.oninput||''))+'"':'')+'>'+
    esc(v)+'</textarea>'+(o.max?'<span class="k-fcount" aria-live="polite">'+v.length+'/'+(+o.max)+'</span>':'')+'</label>';}
  return'<label class="k-field">'+(o.label?'<span class="k-flabel">'+esc(tr(o.label))+'</span>':'')+
    '<input type="'+(o.type||'text')+'"'+(o.aria?' aria-label="'+esc(o.aria)+'"':'')+(o.mode?' inputmode="'+o.mode+'"':'')+' id="'+o.id+'" autocomplete="off"'+
    (o.place?' placeholder="'+esc(tr(o.place))+'"':'')+(o.oninput?' oninput="'+uiAttr(o.oninput)+'"':'')+
    ' value="'+esc(o.value==null?'':String(o.value))+'"></label>';
}
function uiFieldCount(el){
  const c=el.parentNode&&el.parentNode.querySelector('.k-fcount'), m=+el.getAttribute('maxlength')||0;
  if(c&&m){c.textContent=el.value.length+'/'+m;c.classList.toggle('full',el.value.length>=m)}
}
function uiExBtn(o){
  const e=exById(o.id), name=exTitle(o.id);
  return'<button type="button" class="k-exbtn'+(o.cls?' '+o.cls:'')+'" aria-label="'+esc(tr(name))+'" onclick="'+uiAttr(o.onclick)+'">'+
    exPic(e,o.size||34,{place:o.place})+'<span class="k-ext"><span class="k-exn">'+esc(name)+'</span>'+(o.sub?'<span class="k-exs">'+o.sub+'</span>':'')+'</span></button>';
}
function uiBar(html){return'<div class="k-bar">'+html+'</div>'}
/* The bar stands still while the page moves (Ivan, 24 Dec, a recording: the button of a workout shook by up to 2 px in
   every frame of a scroll, the tab bar under it did not: «Нічого не повинно стрибати чи дрижати»). A sticky bar belongs to
   the page, so an iPhone works its place out anew on every frame; a fixed one belongs to the screen, like the tab bar.
   So from the touch that may start a scroll the bar is fixed exactly where it stands, and the page keeps its room.
   It is sticky again whenever the page itself is moved by a transform (a slide between screens, a sheet pushing the page
   back), which would carry a fixed bar away, and while the keyboard or the number pad holds it. */
let BARDOCK=null;
function barUndock(){
  const d=BARDOCK;BARDOCK=null;if(!d)return;
  d.bar.classList.remove('dock');d.bar.style.left=d.bar.style.width='';d.box.style.paddingBottom=d.pb;
}
/* A new drawing took the bar away: the room kept for it goes in the same breath. Left until the next touch, it moved the page
   under the finger (Food, «Done» and then «Edit screen»: the tap landed beside the button). */
function barGone(){if(BARDOCK&&!BARDOCK.bar.isConnected)barUndock()}
function barDock(){
  const root=document.documentElement, v=document.getElementById('view');
  const busy=!v||document.body.classList.contains('sheet-open')||root.classList.contains('kb')||root.classList.contains('pad')||getComputedStyle(v).transform!=='none';
  const d=BARDOCK, bar=busy?null:v.querySelector('.k-bar');
  if(d&&d.bar===bar&&d.h===bar.offsetHeight&&d.w===window.innerWidth)return;
  barUndock();
  if(!bar||getComputedStyle(bar).position!=='sticky'||root.scrollHeight<=window.innerHeight+1)return;
  const box=bar.parentNode, r=bar.getBoundingClientRect(), was=box.offsetHeight, pb=parseFloat(getComputedStyle(box).paddingBottom)||0;
  BARDOCK={bar:bar,box:box,pb:box.style.paddingBottom,h:bar.offsetHeight,w:window.innerWidth};
  /* The room is added before the bar leaves the page, then trimmed to what it left: a page shorter for a moment, near its
     end, is pulled up by the browser, and the tap lands on something else. */
  const room=r.height+200;box.style.paddingBottom=(pb+room)+'px';
  bar.style.left=r.left+'px';bar.style.width=r.width+'px';bar.classList.add('dock');
  box.style.paddingBottom=(pb+Math.max(0,room-(box.offsetHeight-was)))+'px';
}
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('touchstart',function(e){if(!(e.target&&e.target.closest&&e.target.closest('#scrim')))barDock()},{passive:true,capture:true});
  document.addEventListener('focusin',function(e){if(BARDOCK&&e.target&&/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))barUndock()});
  if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('resize',function(){if(BARDOCK&&BARDOCK.w!==window.innerWidth)barUndock()});
}

/* ---------- the app's own number pad ----------
   Ivan, 7 Dec (MacroFactor's portion screen): the system keyboard brings the
   iOS shake, its own bar and the tab bar under it. A field drawn with
   uiPadField() opens this pad instead: 1–9, 0, the decimal separator, "/"
   for a fraction (1/2 — decNum reads it), a space (1 1/2), delete, hide and
   a large Done. The value is selected when the pad opens, so the first key
   replaces it; each key writes to the field and fires its input event, so
   the screen's own oninput runs exactly as it did for typing.
   The pad is one fixed layer at the bottom. While it is up, html.pad hides
   the tab bar and --padh lifts the screen's bottom bar onto the pad (the
   same rule as the keyboard's --kbh), and the page keeps room for it. Any
   screen can use it: the set logger may move onto it later.
     uiPadField(o)   the field: {id, value, label, oninput, sug, attrs, pad: 'set' | 'clock'}
     padOpen(el)     open on a field (a tap on the field does this)
     padClose()      put it away (Done, hide, Back, a redraw without it)  */
const PAD_KEYS=[['1'],['2'],['3'],['del'],['4'],['5'],['6'],['sp'],['7'],['8'],['9'],['/'],['.'],['0'],['hide'],['done']];
/* The set pad (data-pad="set"): the workout logger's weight and reps (Ivan,
   15 Dec: «клавіатура займає пів екрану… багато кнопок, які не виконують
   жодної функції… треба зробити мінімалістично, зручно»; and iOS's own bar
   over its keyboard, «треба прибрати»). A web page cannot take that bar off
   the system keyboard, so these fields never raise it: digits, the decimal
   separator, delete, one step down and up (data-step), hide, and Next — the
   next field of the same group (data-padgroup) not marked data-padskip, or
   Done on the last. Four rows, the height of the food pad. The 0 stands
   under the 8, the separator under the 9, as on a phone's keypad (Ivan,
   20 Dec: «Замінити місцями», «Нуль має бути по центру»); the food pad has
   its 0 there already. */
const PAD_SET=[['1'],['2'],['3'],['del'],['4'],['5'],['6'],['dn'],['7'],['8'],['9'],['up'],['hide'],['0'],['.'],['next']];
/* The same pad for a time or a pace (data-pad="clock"; Ivan, 24 Dec: «Я хочу ще прописувати»): ":" where the separator
   stands. */
const PAD_CLOCK=PAD_SET.map(x=>x[0]==='.'?[':']:x);
function uiPadField(o){
  return'<input type="text" inputmode="none" autocomplete="off" data-pad'+(o.pad?'="'+o.pad+'"':'')+' id="'+o.id+'" maxlength="'+(o.max||10)+'"'+
    (o.sug?' data-sug':'')+' value="'+esc(o.value==null?'':String(o.value))+'" aria-label="'+esc(o.label||'')+'"'+
    (o.oninput?' oninput="'+uiAttr(o.oninput)+'"':'')+(o.attrs||'')+'>';
}
function padSep(){return(typeof LOC==='function'&&/^(uk|ru|nb|no|de|fr|es|it|pl)/.test(LOC()))?',':'.'}
function padKind(el){const k=el&&el.getAttribute('data-pad');return k==='set'||k==='clock'?k:''}
function padHtml(kind){
  const L=function(k){return k==='del'?t('a11y.padDel'):k==='sp'?t('a11y.padSpace'):k==='hide'?t('a11y.padHide'):k==='done'?t('a11y.padDone'):
    k==='next'?t('a11y.padNext'):k==='dn'?t('a11y.padLess'):k==='up'?t('a11y.padMore'):k==='.'?padSep():k};
  const keys=kind==='set'?PAD_SET:kind==='clock'?PAD_CLOCK:PAD_KEYS;
  return'<div class="kpad'+(kind?' k-'+kind:'')+'" id="kpad" data-kind="'+kind+'" role="group" aria-label="'+esc(t('a11y.pad'))+'">'+keys.map(function(x){
    const k=x[0], face=k==='del'?'⌫':k==='sp'?'␣':k==='hide'?icon('down',22):k==='done'||k==='next'?'<span>'+esc(L(k))+'</span>':
      k==='dn'?'−':k==='up'?'+':esc(L(k));
    return'<button type="button" class="kpk'+(k==='done'||k==='next'?' done':(/^\d$/.test(k)?'':' fn'))+'" data-k="'+esc(k)+'" aria-label="'+esc(L(k))+'">'+face+'</button>';
  }).join('')+'</div>';
}
/* The field Next goes to: the following one of the same group, in the
   order of the page, that is not skipped (a ticked set). */
function padNextOf(el){
  const g=el&&el.getAttribute('data-padgroup'); if(!g)return null;
  const all=[...document.querySelectorAll('[data-pad][data-padgroup]')].filter(function(x){
    return x===el||(x.getAttribute('data-padgroup')===g&&!x.hasAttribute('data-padskip')&&!x.disabled)});
  return all[all.indexOf(el)+1]||null;
}
/* The field (with the row it stands in, data-padrow) brought into the part
   of the screen the header and the pad leave free — and only if it is not
   wholly there already: a field in sight does not move the page at all
   (Ivan, 15 Dec: the logger «дуже сильно стрибає»). One that is not is
   scrolled the least that shows it: up to just above the pad, or down to
   just under the header. */
function padReveal(el){
  if(!el||el.closest('.k-bar'))return;
  const p=document.getElementById('kpad'), row=el.closest('[data-padrow]')||el, r=row.getBoundingClientRect();
  const vv=window.visualViewport, vh=TBLAG?vvFloor():vv?vv.offsetTop+vv.height:window.innerHeight;
  const bar=document.querySelector('#view .k-bar'), hd=document.querySelector('.appbar');
  const hb=hd?Math.max(0,hd.getBoundingClientRect().bottom):0;
  const pb=vh-(p?p.offsetHeight:0)-(bar&&bar.offsetHeight?bar.offsetHeight:0);
  const gap=8;
  let d=0;
  if(r.top<hb)d=r.top-hb-gap;
  else if(r.bottom>pb)d=Math.min(r.bottom-pb+gap,r.top-hb-gap);
  if(Math.abs(d)<1)return;
  const calm=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({top:Math.max(0,window.scrollY+d),behavior:calm||TBLAG?'auto':'smooth'});   // a short window: at once, the pad is part of the page
}
/* A computer: a mouse and real keys, on the width the desktop pages begin at (index.html, #desktop). Nothing is
   drawn over the page there; the cursor stands in the field and the keyboard types into it through the same keys. */
function padMouse(){return!!window.matchMedia&&window.matchMedia('(min-width:1024px) and (hover:hover) and (pointer:fine)').matches}
function padOpen(el){
  if(!el)return;
  /* A field under an open sheet gets no pad: the pad never stands over a sheet it does not type into
     (renderSheet, shell.js). An open deferred to after the drawing (the portion's amount) came up once a sheet
     had opened over the page and lifted that sheet by the pad's height (food when, 15 Dec). */
  if(typeof SHEET!=='undefined'&&SHEET){const sc=document.getElementById('scrim');if(!sc||!sc.contains(el))return}
  if(padMouse()){
    /* Clicked again while it is in use: the cursor goes where the mouse put it, the number is not picked whole again. */
    if(PADEL===el&&document.activeElement===el&&el.classList.contains('padon')){if(Date.now()-SELAT>350){PADFRESH=false;el.classList.remove('fresh')}return}
    if(document.getElementById('kpad'))padClose();
    PADEL=el; PADFRESH=true;
    document.querySelectorAll('[data-pad].padon').forEach(function(x){x.classList.remove('padon')});
    el.classList.add('padon','fresh');
    /* A sheet just closed gives the focus back to what opened it (desktop.js): this field takes it instead. */
    if(typeof DESKFOCUS!=='undefined'&&DESKFOCUS)DESKFOCUS=el;
    try{el.focus({preventScroll:true});el.setSelectionRange(0,el.value.length)}catch(_){}
    padReveal(el);
    return;
  }
  PADEL=el; PADFRESH=true;
  const kind=padKind(el);
  let p=document.getElementById('kpad');
  /* Another field's pad (food's after a set's) is drawn again for this one. */
  if(p&&p.getAttribute('data-kind')!==kind){p.remove();p=null}
  const fresh=!p;
  if(!p){document.body.insertAdjacentHTML('beforeend',padHtml(kind));p=document.getElementById('kpad');
    /* Keys never take the focus, so nothing else on the page reacts. */
    p.addEventListener('pointerdown',function(e){e.preventDefault()});
    /* A key acts on the finger lifting (a held-down pointer gives no click
       on every browser); the click that may follow is ignored, and a click
       with no pointer before it (VoiceOver, a switch) still works. */
    let lastUp=0;
    /* No click is made from the touch either: Hide and Done remove the pad,
       and that click would land on whatever lay under it. */
    p.addEventListener('touchend',function(e){if(e.target.closest&&e.target.closest('[data-k]'))e.preventDefault()},{passive:false});
    p.addEventListener('pointerup',function(e){const b=e.target.closest&&e.target.closest('[data-k]');if(b){lastUp=Date.now();padKey(b.dataset.k)}});
    p.addEventListener('click',function(e){if(Date.now()-lastUp<600)return;const b=e.target.closest&&e.target.closest('[data-k]');if(b)padKey(b.dataset.k)});}
  /* Back up at once, even if a drag had it on its way down. */
  if(PADDRAG&&PADDRAG.t){clearTimeout(PADDRAG.t);PADDRAG.t=null}
  p.style.transition='';p.style.transform='';
  padDragBind();
  document.querySelectorAll('[data-pad].padon').forEach(function(x){x.classList.remove('padon')});
  el.classList.add('padon','fresh');
  const r=document.documentElement;
  /* The room first, then the class: html.pad drops the tab bar's room from the
     page at once, and with --padh not yet set a page scrolled to its end was
     clamped up by that much — the field jumped 64 px (food phase, 15 Dec). */
  r.style.setProperty('--padh',p.offsetHeight+'px');
  r.classList.add('pad');
  if(TBLAG)tabLag();
  kitFit();
  /* A pad that comes in slides up from below (kpadin, 180 ms ease-out); the
     bar rides on it the same way instead of jumping to its final place and
     showing the page between them (Ivan, 14 Dec: «Не плавно працює анімація»;
     «Ок», 15 Dec). */
  padBarMove(fresh?p.offsetHeight:0,0,180);
  try{el.setSelectionRange(0,el.value.length)}catch(_){}
  /* Next says Done on the last field of its group. */
  const nx=p.querySelector('[data-k="next"]');
  if(nx){const last=!padNextOf(el), lb=last?t('a11y.padDone'):t('a11y.padNext');
    nx.setAttribute('aria-label',lb);nx.firstChild.textContent=lb}
  padReveal(el);
  if(typeof haptic==='function')haptic('tap');
}
/* A drag of the page takes the pad away (Ivan, 14 Dec, after MacroFactor:
   «При свайпі має згортатись клавіатура, щоб бачити весь екран»). While the
   pad is up, a finger that drags the page — not the pad, the screen's bar or
   a sheet — takes the pad down with it, and on release it is put away
   (padClose), so the whole page shows above the bar. Nothing here writes to
   the field: what was typed stays. Pulling at the top does not bring it back;
   only a tap on the field does. One set of listeners for every pad screen,
   bound the first time a pad opens; they do nothing while no pad is up. */
let PADDRAG=null;
function padDragBind(){
  if(PADDRAG||typeof document==='undefined'||!document.addEventListener)return;
  const d=PADDRAG={y:null,t:null}, root=document.documentElement;
  document.addEventListener('touchstart',function(e){
    d.y=null;
    const p=document.getElementById('kpad'); if(!p||!e.touches||e.touches.length!==1)return;
    const x=e.target; if(x&&x.closest&&x.closest('#kpad,.k-bar,#scrim'))return;
    d.y=e.touches[0].clientY;d.x=e.touches[0].clientX;d.on=false;d.h=p.offsetHeight;
  },{passive:true});
  document.addEventListener('touchmove',function(e){
    if(d.y==null)return;
    const p=document.getElementById('kpad'); if(!p||!e.touches||!e.touches.length){d.y=null;return}
    const dy=e.touches[0].clientY-d.y, dx=e.touches[0].clientX-d.x;
    /* a drag, not a tap; up or down, not sideways (a swipe row, a strip) */
    if(!d.on){if(Math.abs(dy)<8||Math.abs(dx)>Math.abs(dy))return;d.on=true}
    /* In a short window the pad is part of the page and would shake with it: it goes at once (lagPlace). */
    if(TBLAG){d.y=null;d.on=false;padClose();return}
    const m=Math.max(0,Math.min(d.h,dy));
    p.style.transition='none';p.style.transform='translateY('+m+'px)';
    root.style.setProperty('--padh',(d.h-m)+'px');
  },{passive:true});
  const end=function(){
    if(d.y==null)return; d.y=null;
    if(!d.on)return; d.on=false;
    const p=document.getElementById('kpad'); if(!p)return;
    const calm=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(calm){padClose();return}
    p.style.transition='transform .2s ease-out';p.style.transform='translateY(100%)';
    /* the bar goes down with it, not at once under it */
    padBarMove(0,parseFloat(root.style.getPropertyValue('--padh'))||0,200);
    d.t=setTimeout(function(){d.t=null;if(document.getElementById('kpad')===p)padClose()},200);
  };
  document.addEventListener('touchend',end,{passive:true});
  document.addEventListener('touchcancel',end,{passive:true});
}
/* The screen's bottom bar moved by transform, in step with the pad: from
   `from` px below its place to `to`, over `ms`, the pad's own curve. Only
   transform, on the compositor; nothing is laid out again. Any earlier move
   is dropped first; padClose drops the last, when --padh says the rest. */
function padBarMove(from,to,ms){
  if(typeof document==='undefined')return;
  document.querySelectorAll('.k-bar').forEach(function(b){
    if(b.getAnimations)b.getAnimations().forEach(function(a){if(a.id==='padbar')a.cancel()});
    if(from===to||!b.animate||(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches))return;
    const a=b.animate([{transform:'translateY('+from+'px)'},{transform:'translateY('+to+'px)'}],{duration:ms,easing:'ease-out',fill:'forwards'});
    a.id='padbar';
    if(!to)a.onfinish=function(){a.cancel()};
  });
}
/* The field that was typed into hears "padclose" (it bubbles): the moment to write 320 as 3:20. */
function padClose(){
  padBarMove(0,0,0); const was=PADEL;
  const p=document.getElementById('kpad'); if(p)p.remove();
  if(PADEL)PADEL.classList.remove('padon');
  PADEL=null;
  if(typeof document!=='undefined'){document.documentElement.classList.remove('pad');document.documentElement.style.removeProperty('--padh');if(TBLAG)tabLag();kitFit()}
  if(was&&was.isConnected&&typeof CustomEvent==='function')was.dispatchEvent(new CustomEvent('padclose',{bubbles:true}));
}
/* Where a key lands: [start, end] of what it replaces. The whole value just
   after the pad opened on it; the field's own selection while it has the
   focus (the caret, or what iOS's Select All took); the end otherwise. */
function padSel(el){
  const n=el.value.length;
  if(PADFRESH)return[0,n];
  if(document.activeElement===el){
    try{const a=el.selectionStart, b=el.selectionEnd;
      if(a!=null&&b!=null&&a>=0&&b<=n&&a<=b)return[a,b]}catch(_){}
  }
  return[n,n];
}
function padKey(k){
  const el=PADEL; if(!el||!document.contains(el)){padClose();return}
  if(k==='hide'){padClose();return}
  if(k==='done'){padClose();const f=window[el.getAttribute('data-done')||''];if(typeof f==='function')f();return}
  if(k==='next'){
    const nx=padNextOf(el);
    if(!nx){padClose();try{el.blur()}catch(_){}return}
    try{nx.focus({preventScroll:true})}catch(_){}
    padOpen(nx);return;
  }
  let v=el.value;
  if(k==='up'||k==='dn'){
    /* One step from what is in the box, or from the grey number when it is empty. */
    const st=+el.getAttribute('data-step')||1, cur=decNum(el.value!==''?el.value:(el.placeholder||''));
    const n=Math.max(0,Math.round(((cur==null||isNaN(cur)?0:cur)+(k==='up'?st:-st))*100)/100);
    PADFRESH=false;el.classList.remove('fresh');
    if(SELFRESH===el)SELFRESH=null;
    /* data-bump names the screen's own step, for a number that is not a plain one (4:20 → 4:15): (field, ±1) → text. */
    const own=window[el.getAttribute('data-bump')||''], o=typeof own==='function'?own(el,k==='up'?1:-1):null;
    el.value=o!=null?o:String(n).replace('.',padSep());
    try{el.setSelectionRange(el.value.length,el.value.length)}catch(_){}
    el.dispatchEvent(new Event('input',{bubbles:true}));
    if(typeof haptic==='function')haptic('tap');
    return;
  }
  /* A key acts on the field's selection, the way a keyboard does (Ivan, 20 Dec:
     selecting everything and typing did not replace it — 80 selected with
     iOS's own Select All, then 7 5 made 8075: every key was added at the end). A digit, the separator, "/" or a
     space replaces what is selected; delete removes the selection, or the one
     character before the caret. The value the pad selected as it opened
     (PADFRESH) is replaced whole. A field without the focus has no selection
     of its own (a redraw drew it again): the caret is then at the end. */
  const [s0,e0]=padSel(el);
  const pre=v.slice(0,s0), post=v.slice(e0);
  let at;
  if(k==='del'){
    if(s0!==e0){v=pre+post;at=s0}
    else if(s0>0){v=v.slice(0,s0-1)+post;at=s0-1}
    else at=0;
  }else{
    const ch=k==='sp'?' ':k==='.'?padSep():k, rest=pre+post;
    /* One separator per number, one "/", no leading space. */
    const nv=pre+ch+post, num=(pre.split(/[ /]/).pop()+ch+post.split(/[ /]/)[0]);
    if(ch===':'&&((rest.match(/:/g)||[]).length>1||!/\d$/.test(pre)))return;
    if((ch===','||ch==='.')&&(num.match(/[.,]/g)||[]).length>1)return;
    if(ch==='/'&&(/\//.test(rest)||!/\d$/.test(pre)))return;
    if(ch===' '&&(!/\d$/.test(pre)||/[ /]/.test(rest)))return;
    if(nv.length>(+el.getAttribute('maxlength')||10))return;
    v=nv;at=s0+1;
  }
  PADFRESH=false;el.classList.remove('fresh');
  el.value=v;
  /* The caret after what was typed; the selection, its highlight and iOS's
     Cut / Copy / Paste over it go. The focus's select-all (SELFRESH, below)
     no longer applies: this caret is the person's, not the tap's, and taken
     back to a selection it made the next key replace the one just typed
     (Next, then 1 2 within 350 ms, gave 2). */
  if(SELFRESH===el)SELFRESH=null;
  try{el.setSelectionRange(at,at)}catch(_){}
  el.dispatchEvent(new Event('input',{bubbles:true}));
  if(typeof haptic==='function')haptic('tap');
}
if(typeof document!=='undefined'&&document.addEventListener){
  /* The field is the whole box it sits in (the amount's label with its unit),
     not only the text inside it. And the pad opens on the finger lifting:
     iOS Safari sends no click for a tap on something it does not think is
     clickable (the unit, the box's padding) and none at all when the tap
     fell within the double-tap window, so the pad hung on a click never
     opened there. */
  const padFor=function(t){
    if(!t||!t.closest)return null;
    const f=t.closest('[data-pad]'); if(f)return f;
    /* A button of its own inside the box (the unit at the end of the food's
       amount) keeps its tap: it is not the field. */
    if(t.closest('button'))return null;
    const box=t.closest('label,.fdamt');
    return box&&box.querySelector('[data-pad]');
  };
  let padUp=0, padDown=null;
  /* A finger that scrolls the logger over its sets is not a tap on a field: the pad opens only for a
     finger that lifts where it touched down, the page unmoved (sticky-steady: a fling that began on
     a set's box brought the pad up and threw the tab bar off). */
  document.addEventListener('pointerdown',function(e){padDown=e.isPrimary?{x:e.clientX,y:e.clientY,sy:window.scrollY}:padDown},true);
  document.addEventListener('pointerup',function(e){
    if(e.pointerType==='mouse'||!e.isPrimary)return;
    const d=padDown; padDown=null;
    if(d&&(Math.abs(e.clientX-d.x)>10||Math.abs(e.clientY-d.y)>10||Math.abs(window.scrollY-d.sy)>2))return;
    const f=padFor(e.target); if(!f)return;
    padUp=Date.now();padOpen(f);
    /* The bar has just risen onto the pad, so the click that follows this
       finger would land on whatever is under it now (a key of the pad). */
    try{f.focus({preventScroll:true})}catch(_){}
  },true);
  /* Nor the mousedown before it, which would take the focus off the field. */
  document.addEventListener('touchend',function(e){if(Date.now()-padUp<600&&e.cancelable)e.preventDefault()},{capture:true,passive:false});
  document.addEventListener('click',function(e){
    if(Date.now()-padUp<600){e.stopPropagation();e.preventDefault();padUp=0;return}
    const f=padFor(e.target);
    if(f){padOpen(f);return}
    /* A tap outside the pad and its field puts the pad away — except on a
       control marked data-padkeep (a set's ✓ in the logger: ticking it and
       typing the next set is one motion, the pad stays where it stands). */
    if(PADEL&&!(e.target.closest&&e.target.closest('#kpad,.k-bar,[data-padkeep]')))padClose();
  },true);
  /* A focus with no tap opens the pad as well (Ivan, 15 Dec: «чи блокується iOS клавіатура… можливість пригати
     між полями, оці стрілочки?»): the ‹ › arrows over the iOS keyboard, Tab, a form putting the focus back. With
     inputmode=none no iOS keyboard comes, so without this there was nothing to type with. The other way, a
     focus on a field that types text puts the pad away so the iOS keyboard can come. A tap has opened the pad
     already (pointerup, above): the same field is not opened twice. */
  document.addEventListener('focusin',function(e){
    const f=e.target; if(!f||!f.matches)return;
    if(f.matches('[data-pad]')){if(PADEL!==f||(!padMouse()&&!document.getElementById('kpad')))padOpen(f);return}
    if(PADEL&&f.matches('input:not([type=hidden]),textarea,select,[contenteditable]'))padClose();
  });
  /* A hardware keyboard (a laptop, a tablet's keyboard) types into the same
     field through the same keys. */
  document.addEventListener('keydown',function(e){
    if(!PADEL||e.target!==PADEL||e.metaKey||e.ctrlKey||e.altKey)return;
    const k=e.key;
    const clock=padKind(PADEL)==='clock', m=/^\d$/.test(k)?k:clock&&/^[:.,]$/.test(k)?':':k===','||k==='.'?'.':k==='/'?'/':k===' '?'sp':k==='Backspace'?'del':k==='Enter'?(padKind(PADEL)?'next':'done'):k==='Escape'?'hide':null;
    if(!m)return;
    e.preventDefault();padKey(m);
  });
}

/* A screen's title for a screen that is not (yet) a uiScreen: the title, an
   action beside it (o.right) and a line under it (o.sub), as one block with
   the one fixed gap (--sp-4) to whatever comes first. html and o.sub are
   ready markup (escaped and translated by the caller). */
function uiTitle(html,o){
  o=o||{};
  return'<div class="k-tgroup"><div class="k-trow"><h2 class="ptitle">'+html+'</h2>'+(o.right||'')+'</div>'+
    (o.sub?'<p class="k-tsub">'+o.sub+'</p>':'')+'</div>';
}

/* ---------- states ---------- */
function uiSpin(){return'<span class="k-spin" aria-hidden="true"></span>'}
function uiWait(text,o){
  o=o||{};
  return'<div class="k-wait'+(o.start?' start':'')+'" role="status" aria-live="polite">'+uiSpin()+'<span>'+esc(tr(text))+'</span></div>';
}
/* The same, inside a line of text (a message's "sending", a row's status). */
function uiWaitIn(text){return'<span class="k-waitin" role="status">'+uiSpin()+'<span>'+esc(tr(text))+'</span></span>'}
function uiSkel(n){
  let h='';for(let i=0;i<(n||3);i++)h+='<i></i>';
  return'<div class="k-skel" aria-hidden="true">'+h+'</div>';
}
function uiProgress(f,text,id){
  const known=typeof f==='number'&&f>=0, pct=known?Math.round(Math.min(1,f)*100):0;
  return'<div class="k-progw"'+(id?' id="'+id+'"':'')+'>'+(text?'<div class="k-wait start" role="status" aria-live="polite">'+uiSpin()+'<span>'+esc(tr(text))+'</span></div>':'')+
    '<div class="k-prog'+(known?'':' ind')+'" role="progressbar" aria-valuemin="0" aria-valuemax="100"'+(known?' aria-valuenow="'+pct+'"':'')+
    (text?' aria-label="'+esc(tr(text))+'"':'')+'><i'+(known?' style="width:'+pct+'%"':'')+'></i></div></div>';
}
/* Move a drawn bar on without redrawing what is around it. */
function uiProgressSet(id,f){
  const w=document.getElementById(id), p=w&&w.querySelector('.k-prog'), i=p&&p.querySelector('i'); if(!i)return;
  const pct=Math.round(Math.max(0,Math.min(1,+f||0))*100);
  p.classList.remove('ind');p.setAttribute('aria-valuenow',pct);i.style.width=pct+'%';
}
/* What a busy button holds, for a screen that draws its button busy itself
   (with aria-busy="true" disabled on the button). */
function uiBusyInner(html){return'<span class="k-bstack"><span class="k-blabel">'+html+'</span>'+uiSpin()+'</span>'}
async function uiBusy(btn,work){
  const b=typeof btn==='string'?document.querySelector(btn):btn;
  if(!b)return work();
  if(b.getAttribute('aria-busy')==='true')return undefined;   // a second tap while the first runs
  const html=b.innerHTML, was=b.disabled;
  b.setAttribute('aria-busy','true');b.disabled=true;
  /* The label stays, invisible, so the button keeps its width; the spinner
     sits on top of it in the same grid cell. */
  b.innerHTML=uiBusyInner(html);
  const done=function(){if(b.getAttribute('aria-busy')==='true'){b.innerHTML=html;b.disabled=was;b.removeAttribute('aria-busy')}};
  try{const r=await work();done();haptic('ok');return r}
  catch(e){done();haptic('bad');throw e}
}
/* One haptic for the whole app. Android has navigator.vibrate. iOS Safari has
   not, but since iOS 18 toggling a native switch plays the system tick, so a
   detached switch is clicked once and dropped. Both only work inside a tap. */
const HAPTIC_MS={tap:6,ok:14,heavy:40,bad:[18,60,18],lap:[30,50,30,50,30]};   // lap: three, its own (ui/play-tiles.js)
/* The iPhone tick is a click on a hidden switch in <head> — and that click is
   a real event, dispatched while the tap that caused it is still being
   handled. Every document-level click handler saw it as a tap "outside":
   the diary dropped its pick before the bar's button ran (Edit, Copy, Move
   did nothing), the number pad shut the moment it opened. It is stopped at
   the window, before any of them; the switch still flips and still ticks. */
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('click',function(e){
  if(e.target&&document.head&&document.head.contains(e.target))e.stopImmediatePropagation();
},true);
function haptic(kind){
  try{
    if(typeof navigator!=='undefined'&&navigator.vibrate){navigator.vibrate(HAPTIC_MS[kind]||HAPTIC_MS.tap);return}
    if(typeof document==='undefined'||!/iPhone|iPad/.test(navigator.userAgent||''))return;
    const l=document.createElement('label'), i=document.createElement('input');
    i.type='checkbox';i.setAttribute('switch','');l.setAttribute('aria-hidden','true');l.style.display='none';
    l.appendChild(i);document.head.appendChild(l);l.click();
    if(kind==='bad'||kind==='heavy')setTimeout(function(){l.click();l.remove()},90);else l.remove();
  }catch(e){}
}
/* A choice made — a segment, a chip, a switch — answers with the light tick,
   as iOS pickers do. Plain buttons do not: haptics are for moments, not taps. */
if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('click',function(e){
  const t=e.target&&e.target.closest&&e.target.closest('.seg button,.k-chip,.chip,input[type=checkbox],input[type=radio]');
  if(t&&!t.closest('[aria-hidden="true"]'))haptic('tap');
},true);
/* A Save button appears only after something changed (CLAUDE.md, design).
   The button carries data-save and is drawn with .k-idle: hidden, but it
   keeps its place, so the sheet does not grow under the finger while typing
   (rule 9). Each field calls uiDirty(this) on input; the button shows as soon
   as any field in the same sheet or screen differs from the value it was
   drawn with (the browser keeps that as defaultValue), and hides again when
   every field is back where it was. */
/* A hidden field has no defaultValue of its own: the browser keeps it equal to
   the value, so a colour or an icon picked into one never counted as a change —
   Save stayed away and the choice was lost with the screen (22 Dec, the colour
   of a folder). One that holds an answer writes down what it was drawn with:
   data-was. One without it (an id riding along) is never a change. */
function uiFieldMoved(f){
  if(f.type==='checkbox'||f.type==='radio')return f.checked!==f.defaultChecked;
  if(f.type==='hidden')return f.hasAttribute('data-was')&&f.value!==f.getAttribute('data-was');
  return f.value!==f.defaultValue;
}
function uiHidden(id,value){const v=esc(value==null?'':value);return'<input type="hidden" id="'+id+'" value="'+v+'" data-was="'+v+'">'}
function uiDirty(el){
  const box=el&&el.closest?el.closest('#scrim,.k-screen,#view'):null; if(!box)return;
  const changed=[].some.call(box.querySelectorAll('input,select,textarea'),uiFieldMoved);
  [].forEach.call(box.querySelectorAll('[data-save]'),function(b){b.classList.toggle('k-idle',!changed)});
}
function uiScreen(o){
  const pin=o.left||o.back===false?'':uiBack(typeof o.back==='string'?o.back:null);
  return'<div class="k-screen'+(o.bar?' has-bar':'')+'">'+(pin?uiBackPin(pin):'')+
    /* o.left: a control in Back's place; o.under: one quiet line under a compact title (the state of the sensors).
       o.compact: the title sits in the bar beside Back, the iOS way for an edit screen, instead of a big title under it. */
    '<div class="k-head'+(o.compact?' k-headc':'')+'">'+(o.left||(pin?uiBackRoom():''))+(o.compact&&o.title?(o.under?'<div class="k-hmid">':'')+'<h2 class="k-htitle">'+esc(tr(o.title))+'</h2>'+(o.under?o.under+'</div>':''):'')+
      (o.right?'<span class="k-headr">'+o.right+'</span>':(o.compact?'<span class="k-hsp" aria-hidden="true"></span>':''))+'</div>'+
    /* o.beside: one control on the title's line, for what the title names (the heart on a friend's workout). */
    (o.title&&!o.compact?(o.beside?'<div class="k-titler">':'')+'<h2 class="k-title">'+esc(tr(o.title))+'</h2>'+(o.beside?o.beside+'</div>':''):'')+
    '<div class="k-body">'+(o.body||'')+'</div>'+
    (o.bar?uiBar(o.bar):'')+'</div>';
}

/* The one (i). The circled i from icons.js, 15 px, in the quiet text shade,
   on the middle of the line of text it follows — every (i) in the app is
   this one; there is no drawn letter i anywhere.
     uiInfoGlyph()             the picture only, for a control that is itself
                               the (i): a row, a labelled term button
     uiInfo({label,onclick})   the (i) as a control of its own: a 44 px target
                               that takes only the glyph's 15 px in the line,
                               so neither the line's height nor its
                               neighbours move (index.html, kit block). */
function uiInfoGlyph(){return'<span class="k-ig" aria-hidden="true">'+icon('info',15)+'</span>'}
function uiInfo(o){
  const run=o.onclick||'';
  return'<span class="k-info" role="button" tabindex="0" aria-label="'+esc(o.label||'')+'" onclick="'+run+'" '+
    'onkeydown="if(event.key===\'Enter\'||event.key===\' \'){'+run+'}">'+uiInfoGlyph()+'</span>';
}

/* ---------- a number field: the tap selects it, typing replaces it ----------
   Ivan, 7 Dec: "when I tap the field, select all of it, so the new text
   replaces the old" — to turn 80 into 60 he had to rub the digits out.
   Every short number field in the app (a set's weight and reps, a portion,
   a measurement, water, a goal): inputmode numeric / decimal, type=number,
   or data-selall. A long text (a name, a note) keeps the caret where it was
   tapped (data-noselall opts a number out).
   The whole value is selected on focus, after the tap has placed its caret.
   And whatever iOS did to that selection (a second tap, its own handles),
   the first key typed after the focus still replaces the value: a digit
   starts the number again, Backspace empties it. One delegated listener,
   here, for every field drawn now or later. */
/* input[data-pad]: the set pad's fields are inputmode=none (no system keyboard), and still a number box:
   a hardware keyboard's first key replaces what is there, as the pad's own first key does (hint-vs-typed). */
const SELALL_Q='input[inputmode=decimal],input[inputmode=numeric],input[type=number],input[data-pad],input[data-selall]';
let SELFRESH=null, SELAT=0;
function selAllField(e){
  return!!(e&&e.matches&&e.matches(SELALL_Q)&&!e.matches('[data-noselall],[readonly],[disabled]'));
}
function selAll(e){try{e.select()}catch(x){}}
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('focusin',function(ev){
    const e=ev.target; if(!selAllField(e)){SELFRESH=null;return}
    SELFRESH=e; SELAT=Date.now();
    selAll(e);
    /* iOS and Chrome on Android put the caret where the finger lifted, after focus. */
    setTimeout(function(){if(document.activeElement===e&&SELFRESH===e)selAll(e)},0);
  });
  document.addEventListener('focusout',function(ev){if(ev.target===SELFRESH)SELFRESH=null});
  /* The tap's own caret (the first ~350 ms) is overruled; a caret the person
     moves after that is theirs: typing then goes where they put it. */
  document.addEventListener('selectionchange',function(){
    const e=SELFRESH; if(!e||document.activeElement!==e)return;
    let all=true; try{all=e.selectionStart===0&&e.selectionEnd===e.value.length}catch(x){}
    if(all)return;
    if(Date.now()-SELAT<350)selAll(e);else SELFRESH=null;
  });
  document.addEventListener('keydown',function(ev){if(SELFRESH&&/^(Arrow|Home|End|Page)/.test(ev.key||''))SELFRESH=null});
  /* The first key after the focus replaces, even if the selection was lost. */
  document.addEventListener('beforeinput',function(ev){
    const e=ev.target; if(e!==SELFRESH)return;
    SELFRESH=null;
    if(!e.value)return;
    let all=false; try{all=e.selectionStart===0&&e.selectionEnd===e.value.length}catch(x){all=true}
    if(all)return;
    if(ev.inputType==='insertText'||ev.inputType==='insertReplacementText'||/^delete/.test(ev.inputType||'')){
      e.value='';
      if(/^delete/.test(ev.inputType||'')){ev.preventDefault();e.dispatchEvent(new Event('input',{bubbles:true}))}
    }
  });
}

/* ---------- a suggested value: dim until it is the lifter's ----------
   A field the app pre-fills with a suggestion (a usual portion, a value to
   start from) carries data-sug: drawn like a placeholder (index.html), it is
   still a real value — saving reads it as it is — and typing over it, or
   any edit, makes it the person's own: full colour, bold. The screen keeps
   its own flag so a redraw does not bring the dim look back (Ivan, 7 Dec:
   "examples must be dimmer, everywhere"). */
if(typeof document!=='undefined'&&document.addEventListener)
  document.addEventListener('input',function(e){const f=e.target;if(f&&f.hasAttribute&&f.hasAttribute('data-sug'))f.removeAttribute('data-sug')},true);
