/* OVERHUMAN — motion between places (Ivan, 11 Dec 16:26, "variant 1"):
   a slide that says where the person went.

     a tab        the new page comes in from the side the bar's pill moved to;
                  the old one drifts ~30 % the other way and fades, in the
                  same frame as the pill starts its move
     a screen     opened: in from the right over the page, which drifts left
     Back         the screen leaves to the right, the page under it comes
                  back from the left (the browser's back and a sheet's Back
                  are the same step — ui/nav.js)
     reduce-motion  the new place only fades in; nothing slides

   One implementation, called by render() (app.js) and nowhere else. Only a
   move the person made slides (ntByHand); a place the code opens on its own
   just appears.

   Why not the View Transitions API (the brief asked for it where it exists):
     - render() is synchronous and the app relies on it — everything after
       setTab()/go() reads the drawn screen, the scroll is put back in the same
       task. startViewTransition() runs its update a frame later;
     - it lifts the page into a layer above the whole document, so the glass
       tab bar (backdrop-filter) has nothing under it to blur for the whole
       slide, and the page would pass over the bar — the jump rule 9 forbids.
   So the old page is kept as LIVE nodes instead of a picture: its element
   becomes a fixed layer the size of the viewport (`main.nt-ghost`), holding
   only its children that are on screen, each pinned where it stood, and the
   new page is drawn into a fresh `main#view` in its place. The bar blurs
   both pages as they pass under it. Only transform and opacity animate, on the
   compositor (WAAPI); the layer is gone when the slide ends.

   A second tap in the middle of a slide finishes the first at once: the
   old ghost is dropped and the new move starts from what is on screen. The
   motion never touches state, the stack or the scroll — it only draws.  */

const NT_MS=260;
const NT_EASE='cubic-bezier(.22,.8,.3,1)';      // ease-out: fast away, soft landing
const NT_PARALLAX=0.3;                           // how far the page underneath drifts
let NTGHOST=null;                                // the page being left, while it slides
let NTRUN=[];                                    // the running animations

function ntCalm(){return typeof matchMedia!=='function'||matchMedia('(prefers-reduced-motion: reduce)').matches}
/* -> -1 / 1: which way the bar's live tab moved; 0 when either is not in the bar. */
function ntTabDir(from,to){
  if(typeof TABS==='undefined')return 0;
  const ids=TABS.filter(function(x){return x.bar}).map(function(x){return x.id});
  const a=ids.indexOf(from), b=ids.indexOf(to);
  return a<0||b<0||a===b?0:(b>a?1:-1);
}
/* The slide answers a person's move: a tap, a swipe, a key, the browser's
   back — render() running inside the handler of such an event. A place the
   code changes on its own (a start that restores where the app was, a step
   after a save came back from the server, the sync) simply appears: it was
   not a move the person made, and a page sliding by itself reads as the app
   acting up. */
const NT_HAND=/^(click|touchend|pointerup|mouseup|keydown|keyup|popstate|submit|change)$/;
function ntByHand(){
  const e=typeof window!=='undefined'?window.event:null;
  return !!(e&&NT_HAND.test(e.type));
}
/* What kind of move a redraw is. -> {kind:'tab'|'push'|'pop', d} or null for none.
   wasScreen/wasTab: what was drawn last time; depth: the stack's size then. */
function ntKind(wasScreen,wasTab,depth,nowScreen){
  if(wasTab==null)return null;                                   // the first draw: nothing to come from
  if(TAB!==wasTab)return {kind:'tab',d:ntTabDir(wasTab,TAB)};
  if(nowScreen===wasScreen)return null;                          // the same place drawn again
  if(NAV.length>depth)return {kind:'push',d:1};
  if(NAV.length<depth)return {kind:'pop',d:-1};
  return {kind:'tab',d:0};                                       // replaced in place: a cross-fade
}
/* Whatever is still sliding ends now, where it was going. */
function ntFinish(){
  NTRUN.forEach(function(a){try{a.cancel()}catch(e){}});
  NTRUN=[];
  const v=typeof V==='function'&&V();
  if(v&&v.style){v.style.background='';v.style.boxShadow=''}
  if(NTGHOST){NTGHOST.remove();NTGHOST=null}
}
/* Before render() replaces the page: keep the visible part of it, live, in a
   fixed layer where it stands now. -> the plan for ntPlay(), or null.
   Called first thing in render(), before the header is retitled: the
   page keeps its height (min-height) until ntRelease(), so nothing that
   reads the scroll in between sees a shorter page. A redraw of the same
   place returns null and leaves a slide that is running alone. */
/* A screen's mode switch (kit.js scopeSet) asks for the tab's slide on the next draw: the page comes in from
   the side its pill moved to (d), while the header that holds the switch stays where it is. */
let NTSCOPE=null;
function ntScope(d){NTSCOPE={d:d}}
function ntBegin(wasScreen,wasTab,depth,nowScreen){
  const sc=NTSCOPE; NTSCOPE=null;
  const k=sc&&wasTab!=null&&TAB===wasTab&&nowScreen==null&&wasScreen==null?{kind:'tab',d:sc.d,scope:true}:ntKind(wasScreen,wasTab,depth,nowScreen);
  if(!k)return null;
  /* Somewhere else: a slide still running ends here, whoever moved. */
  ntFinish();
  if(typeof barUndock==='function')barUndock();
  if(typeof deskLdSame==='function'&&deskLdSame())return null;   // a computer's list and page: the list stays, the page changes in place (ui/desktop.js)
  const v=V();
  if(!ntByHand()||!v||typeof v.animate!=='function')return null;
  if(ntCalm())return {kind:'fade',d:0,ghost:null,scope:!!k.scope};
  return {kind:k.kind,d:k.d,ghost:ntGhost(v,!!k.scope),scope:!!k.scope};
}
/* Just before the new page goes in: the old one's height is let go. */
function ntRelease(){const v=V();if(v&&v.style&&v.style.minHeight)v.style.minHeight=''}   // only ntGhost sets it
function ntGhost(v,keepHead){
  const vh=window.innerHeight;
  /* The children on screen. One with no box shows nothing and goes. */
  const kids=[], at=[], off=[];
  [].forEach.call(v.children,function(c){
    const r=c.getBoundingClientRect();
    if(r.height>0&&r.bottom>0&&r.top<vh){kids.push(c);at.push(r)}else off.push(c)});
  if(!kids.length)return null;
  const vr=v.getBoundingClientRect();
  /* The header goes with the page it belongs to (the Training tab's own
     bar, the logger's): a copy of it as it stands leaves with the old page. */
  const head=keepHead?null:document.querySelector('header.appbar'), hr=head&&head.getBoundingClientRect();
  /* The new page gets a fresh element in the old one's place (right after the
     header, so `.appbar.hide+main` still holds for it, and first in the
     document, so getElementById finds the id the new page draws again). The
     old element itself becomes the layer that leaves: its nodes are not moved,
     so nothing in it is styled or laid out anew — a strip keeps its swipe, a
     chart does not grow its bars again — and the tap costs little. */
  const n=document.createElement('main');
  n.id='view';n.className=v.className;
  /* The page in the document keeps its height until the new one is in. */
  n.style.minHeight=vr.height+'px';
  v.parentNode.insertBefore(n,v);
  NTGHOST=v;                                   // from here on, ntFinish() can always take it away
  v.removeAttribute('id');v.classList.add('nt-ghost');
  v.setAttribute('aria-hidden','true');v.inert=true;
  off.forEach(function(c){c.remove()});
  /* The viewport's own size: a fixed or sticky bar inside the old page stays
     at the bottom of the screen as it leaves, not at the end of the page. */
  v.style.cssText='position:fixed;top:0;left:'+vr.left+'px;width:'+vr.width+'px;height:'+vh+'px;'+
    'margin:0;max-width:none;overflow:clip;pointer-events:none;z-index:0';
  /* The old page keeps its own area's hue as it leaves: the new tab sets html[data-area] in the same task, and its
     --acc would otherwise recolour the old page's charts and links on the first frame (index.html, AREA HUES). */
  const rs=getComputedStyle(document.documentElement);
  ['--acc','--hi','--zone-1','--zone-2'].forEach(function(k){const x=rs.getPropertyValue(k).trim();if(x)v.style.setProperty(k,x)});
  /* Each child pinned where it stood on screen, measured before anything
     changed: a header stuck at the top (sticky) stays stuck and the content
     scrolled under it stays under it. No margin: the rules that set it read
     the neighbours (a + b), and the neighbours are no longer the same. */
  kids.forEach(function(c,i){
    const r=at[i];
    c.style.position='absolute';c.style.margin='0';
    c.style.top=r.top+'px';c.style.left=(r.left-vr.left)+'px';
    c.style.width=r.width+'px';c.style.bottom='auto';c.style.right='auto';
  });
  /* Its Back stands beside the page (#pinhost, ui/kit.js) and leaves with it, from the very place it stood. */
  const ph=document.getElementById('pinhost'), pb=ph&&ph.firstElementChild;
  if(pb){
    const at0=ph.getBoundingClientRect(), y=pb.getBoundingClientRect().top, l=ph.cloneNode(false);
    l.removeAttribute('id');
    l.style.cssText='position:absolute;z-index:21;left:'+(at0.left-vr.left)+'px;width:'+at0.width+'px;--pintop:'+y+'px';
    l.appendChild(pb);while(ph.firstChild)l.appendChild(ph.firstChild);v.appendChild(l);   // and the strip behind it
  }
  if(hr&&hr.height>0&&hr.bottom>0){
    const c=head.cloneNode(true);
    c.style.cssText='position:absolute;margin:0;top:'+hr.top+'px;left:'+(hr.left-vr.left)+'px;width:'+hr.width+'px;transform:none;filter:none';
    v.appendChild(c);
    /* A copy starts unscrolled: a strip docked in the bar (a tab's switch, the diary's days) keeps its swipe. */
    const src=head.querySelectorAll('*'), dst=c.querySelectorAll('*');
    for(let i=0;i<src.length&&i<dst.length;i++)if(src[i].scrollLeft>0)dst[i].scrollLeft=src[i].scrollLeft;
  }
  ntQuiet(v);
  /* The number pad belongs to a field of the page being left: it goes now,
     as it did when that page was simply replaced (kit.js). */
  if(typeof PADEL!=='undefined'&&PADEL&&v.contains(PADEL)&&typeof padClose==='function')padClose();
  /* ui/desktop.js watches the page element for its two columns. */
  if(typeof DESKVIEW!=='undefined'&&DESKVIEW){DESKVIEW.disconnect();DESKVIEW.observe(n,{childList:true})}
  return v;
}
/* For the few hundred ms it slides, the old page is still in the document,
   and code that looks the document up must find the new page only: an id
   (`$('#pf_q')` — is the portion open?), a tap target, a screen with a
   bottom bar (`.k-screen.has-bar`: the workout bar steps aside for one, the
   kit sizes it). So the layer keeps the look and loses those: ids that no
   style rule names, onclick (it is inert anyway), has-bar (no rule names it). */
let NTCSSIDS=null;
function ntCssIds(){
  if(NTCSSIDS)return NTCSSIDS;
  const ids=new Set();
  const walk=function(rules){[].forEach.call(rules||[],function(r){
    if(r.selectorText)(r.selectorText.match(/#[A-Za-z_][\w-]*/g)||[]).forEach(function(x){ids.add(x.slice(1))});
    if(r.cssRules)walk(r.cssRules)})};
  [].forEach.call(document.styleSheets,function(sh){try{walk(sh.cssRules)}catch(e){}});
  return (NTCSSIDS=ids);
}
function ntQuiet(g){
  const css=ntCssIds();
  g.querySelectorAll('[id],[onclick],.has-bar').forEach(function(e){
    if(e.id&&!css.has(e.id))e.removeAttribute('id');
    if(e.hasAttribute('onclick'))e.removeAttribute('onclick');
    if(e.classList.contains('has-bar'))e.classList.remove('has-bar');
  });
}
/* The layer that moves for the new page: the page itself, unless it is a
   full-screen layer of its own (the search, a chat) — a transform on the page
   would pin those to the page's top instead of the screen's. A map open on the whole screen (.rt-go, My map and
   a route being followed, also inside a sport's frame) is one too: its panel stands on the screen's bottom. */
function ntTarget(v){
  return v.querySelector(':scope > .srch, :scope > .chatv, :scope > .rcs, :scope > .rt-go, :scope > .sportin > .rt-go')||v;
}
/* After render() has drawn the new page and put its scroll back. */
function ntPlay(p){
  if(!p)return;
  const v=V(), t=ntTarget(v), g=p.ghost;
  const o={duration:NT_MS,easing:NT_EASE};
  /* The live header moves with the page it heads (when it is shown). */
  const head=document.querySelector('header.appbar');
  const withHead=!p.scope&&head&&t===v&&!head.classList.contains('hide')&&head.getBoundingClientRect().height>0;
  const ph=document.getElementById('pinhost'), back=t===v&&ph&&ph.firstElementChild?ph:null;
  const run=function(el,kf,opt){
    const a=el.animate(kf,Object.assign({},o,opt||{}));NTRUN.push(a);
    /* its Back too, by its place alone: with opacity the glass would have nothing of the page to blur */
    if(el===t&&back&&kf[0].transform)NTRUN.push(back.animate(kf.map(function(f){return{transform:f.transform}}),Object.assign({},o,opt||{})));
    if(el===t&&withHead)NTRUN.push(head.animate(kf,Object.assign({},o,opt||{})));
    return a};
  if(p.kind==='fade'||(!g&&p.d===0)){
    run(t,[{opacity:0},{opacity:1}],{duration:p.kind==='fade'?160:NT_MS});
    return ntDone();
  }
  const pct=function(x){return 'translate3d('+(x*100)+'%,0,0)'};
  if(p.kind==='pop'){
    /* The screen being closed is on top and leaves to the right; the one
       under it comes back from where it drifted to. */
    if(g){g.style.zIndex='25';g.style.background='var(--bg)';
      run(g,[{transform:'none'},{transform:pct(1)}])}
    run(t,[{transform:pct(-NT_PARALLAX),opacity:.6},{transform:'none',opacity:1}]);
  }else{
    const d=p.d||0;
    /* The new page is on top: opaque, and its colour carries on below a
       short page, so nothing of the old one shows through or under it. */
    if(t===v){v.style.background='var(--bg)';v.style.boxShadow='0 100vh 0 0 var(--bg)'}
    if(d){
      run(t,[{transform:pct(d)},{transform:'none'}]);
      if(g)run(g,[{transform:'none',opacity:1},{transform:pct(-d*NT_PARALLAX),opacity:0}]);
    }else{
      run(t,[{opacity:0},{opacity:1}]);
      if(g)run(g,[{opacity:1},{opacity:0}]);
    }
  }
  ntDone();
}
/* The slide's end clears up after it: the ghost and the page's paint. */
function ntDone(){
  const mine=NTRUN.slice();
  /* Timed by the old page's own move when there is one: that layer is ours
     and nothing redraws it. The new page's element can be replaced while it
     slides (the search draws itself again), and an animation on an element
     taken out of the document is never finished by anyone looking at it. */
  const g=NTGHOST, own=g?mine.filter(function(a){return a.effect&&a.effect.target===g}):mine;
  Promise.all((own.length?own:mine).map(function(a){return a.finished})).then(function(){
    if(NTRUN.length&&NTRUN[0]===mine[0])ntFinish();
    if(typeof kitFit==='function')try{kitFit()}catch(e){}   // the kit once more, without the old page
  },function(){});
}
