/* OVERHUMAN — the running workout, outside the logger
   A workout is never interrupted by looking at something else. While one is
   open, every screen but the logger carries a bar above the tabs: what is
   being trained, the clock, the rest countdown, one tap back — and, apart
   from all that, a control to throw the workout away. A yoga, breathing or
   any other session with a clock has the same bar, and it folds to the side.
*/

/* Where the person was. Kept outside the app state on purpose: it is not
   data, it is the position of a finger, and it must not travel with an export.
   iOS kills a web app in the background without warning, so this is written
   as it changes — every navigation, every stop of a scroll, and the moment the
   page is hidden — not on the way out. Where to go with it on the next start
   is decided in core/resume.js (resumeTarget); this file only reads and
   writes it. */
const UIKEY='overhuman.ui';
let LOGY=0;
let UIYS=[];              // the scroll of each level of the stack: [tab page, first screen, …]
let RESUMED=false;        // this start came back to a recorded place (rule 3): no "carry on?" about forms
let RESUME_Y=null;        // the scroll to put back once the first draw is on screen
let RESUMED_BY='';        // which rule decided this start: first-run, link, place, workout, cold
function saveUI(){
  try{
    UIYS.length=NAV.length+1;
    for(let i=0;i<UIYS.length;i++)UIYS[i]=Math.max(0,Math.round(+UIYS[i]||0));
    localStorage.setItem(UIKEY,JSON.stringify({v:2,tab:TAB,nav:NAV.map(function(x){return {screen:x.screen,params:x.params||{}}}),
      ys:UIYS,logY:Math.round(LOGY),at:Date.now()}));
  }catch(e){}
}
/* Whether the address carries a link that decides where the app opens:
   a pulse action, Claude's request, Garmin's return, a friend's invitation,
   or the way back from signing in. */
function uiLinked(){return typeof location!=='undefined'&&/[?&](open|claude|garmin|pro|add|signin|signin_new|signin_error)=/.test(location.search||'')}
/* Whether the app can draw a screen of this name (the routes of viewFor). */
function uiKnownScreen(name){
  return /^[A-Za-z]+$/.test(name)&&viewFor.toString().indexOf("cur.screen==='"+name+"'")>=0;
}
function restoreUI(){
  let raw=null;try{raw=localStorage.getItem(UIKEY)}catch(e){}
  const to=resumeTarget(resumeRead(raw),Date.now(),{
    onboarding:!!onboardStep(),link:uiLinked(),draft:!!ST.draft,
    tab:tabResolve,
    cold:TABS[0].id,   // a cold start opens the first tab, Health (Ivan, 11 Dec)
    screen:uiKnownScreen});
  if(!to){RESUMED_BY=uiLinked()?'link':'first-run';return}
  RESUMED_BY=to.fresh?'place':ST.draft?'workout':'cold';
  TAB=to.tab;
  NAV=to.nav.map(function(x){return {screen:x.screen,params:Object.assign({},x.params)}});
  LOGY=to.logY||0;
  RESUMED=!!to.fresh;
  UIYS=(to.ys||[]).slice();
  /* Back from a restored screen returns to where the tab's own page was. */
  if(to.fresh&&NAV.length&&UIYS[0]!=null)ROOTY[TAB]=UIYS[0];
  const top=NAV.length?NAV[NAV.length-1].screen:null;
  RESUME_Y=top==='log'||top==='finish'?null:(to.y||0);
}
/* After the first draw: the scroll back where it was, and once more when
   photos have filled in and the page has grown — unless the person has
   scrolled in the meantime. */
function resumeScroll(){
  if(RESUME_Y==null)return;
  const y=RESUME_Y;RESUME_Y=null;
  window.scrollTo(0,y);
  const at=window.scrollY;
  setTimeout(function(){if(Math.abs(window.scrollY-at)<2&&Math.abs(window.scrollY-y)>=1)window.scrollTo(0,y)},450);
}
let UISCROLL=0;
window.addEventListener('scroll',function(){
  UIYS[NAV.length]=window.scrollY;
  if(ST.draft&&onLog())LOGY=window.scrollY;
  clearTimeout(UISCROLL);UISCROLL=setTimeout(saveUI,300);
},{passive:true});
/* iOS gives a page a last word when it is hidden, and often nothing after. */
document.addEventListener('visibilitychange',function(){if(document.hidden){UIYS[NAV.length]=window.scrollY;if(ST.draft&&onLog())LOGY=window.scrollY;saveUI();if(ST.draft)save()}});
window.addEventListener('pagehide',function(){UIYS[NAV.length]=window.scrollY;if(ST.draft&&onLog())LOGY=window.scrollY;saveUI();if(ST.draft)save()});

/* ---------- the bar ----------
   One bar for whatever runs with a clock: the gym workout (ST.draft) and a session of any other mode, breathing
   included (ST.settings.sportRun: domain/sport-modes.js, domain/breath.js). Ivan, 22 Dec: «коли ти виходиш з йоги
   в інше меню… повинна бути така ж логіка, як і на тренуваннях залом. Що ти можеш по кліку повернутися».
   When both run, the bar is about the one started last, the one being done now, and its first key opens the
   other, so neither is ever more than a tap away. A session that is stopped and not saved gives way to the gym.
   Folded (Ivan, 22 Dec: «плашка… мала б згортатися на сторону») it is a tab at a side edge with the clock
   alone: the rest while there is one. One choice for both kinds, kept as the view choice 'bar.fold'.
   The tab stands where the person put it (Ivan, 22 Dec: «По правій стороні або по лівій стороні тягати
   вверх-вниз»): 'bar.at' is the edge and how far up it is, a share of the way and never pixels, so another
   screen or a turned phone keeps it inside. The CSS (.wkbar.fold) turns the share into a place. */
ICON.toside='<path d="M4 12h11M10.5 7.5 15 12l-4.5 4.5M20 5v14"/>';      // to the edge, not «open»
const wkbFolded=()=>viewOf('bar.fold',0)===1;
function wkbPlace(){
  const m=/^([lr])@(0|1|0\.\d+)$/.exec(viewOf('bar.at',''));
  return m?{left:m[1]==='l',up:+m[2]}:{left:false,up:0};
}
function wkbPlaceSet(left,up){viewSet('bar.at',(left?'l':'r')+'@'+(Math.round(Math.max(0,Math.min(1,up))*1000)/1000))}
function wkbStand(el){
  const at=wkbPlace(); el.classList.toggle('atl',at.left); el.style.setProperty('--wkup',at.up);
}
/* What runs, the first one first: 'gym', 'run'. */
function wkbKinds(){
  const d=ST.draft, r=smoRun(), k=[]; if(d)k.push('gym'); if(r)k.push('run');
  return d&&r&&!r.t1&&r.t0>new Date(d.started).getTime()?k.reverse():k;
}
function workoutBarShown(){
  if(typeof gateOn==='function'&&gateOn())return false;   // signed out: the sign-in screen is alone (ui/screen-signin.js)
  const kinds=wkbKinds(); if(!kinds.length)return false;
  const top=NAV.length?NAV[NAV.length-1].screen:null;
  if(top==='log'||top==='finish'||top==='srun')return false;
  /* The logger's own steps (the swap screen, the search reached from it) are
     part of the logger: the bar would cover their last rows (Ivan, 7 Dec). */
  if(top==='swap'||document.body.classList.contains('search-open'))return false;
  /* A step with its own bottom bar (a portion, a new exercise) owns the bottom
     edge until it is left: the bar would otherwise lie on top of its button. */
  return !document.querySelector('.k-screen.has-bar');
}
/* What the bar says of the session at this moment. Every figure is read from stored timestamps. A breathing
   session whose last breath has closed reads as finished; its own screen is what ends it (ui/breath.js). */
function wkbRun(now){
  const r=smoRun(); if(!r)return null;
  if(r.c)return{title:cardioName(r.c.k),calm:!!r.t1||!!r.tp,clock:fmtClock(breathSec(r,now)),note:'',
    sub:r.t1?t('wkb.toSave'):r.tp?t('cardio.paused'):t('smode.since',{t:smoHM(r.c.s0||r.t0)})};
  const br=r.br, T=br?brTotal(br.sec,br.min).sec:0, over=!!r.t1||breathDue(r,now), s=breathSec(r,now);
  return{title:br?breathName(br.k):smoName(r.k),calm:over||!!r.tp,
    clock:over?fmtClock(br?Math.min(T,s):s):fmtClock(br?Math.ceil(T-s):s),note:br&&!over?t('wkb.left'):'',
    sub:over?t('wkb.toSave'):r.tp?t('breath.paused'):br?t(BR_WORD[brAt(br.sec,s).k])+' · '+t('breath.title'):t('smode.since',{t:smoHM(r.t0)})};
}
/* A name the app made (a catalogue movement, a day of a ready plan) is stored in Ukrainian and read through tr(),
   as on every screen. One tr() would change only in part is the person's own wording: it stays as typed. */
function wkbName(s){const x=tr(s);return/\p{Script=Cyrillic}/u.test(x)?s:x}
function wkbGym(){
  const d=ST.draft, c=draftCursor(d);
  return{title:wkbName(c?exTitle(c.exId):draftTitle(d)),
    sub:(c?(c.si<0?t('wkb.allDone'):c.warm?t('wkb.warm'):t('wkb.setOf',{n:c.n,of:c.work})):t('wkb.none'))+' · '+wkbName(draftTitle(d))};
}
/* Back to the session's own screen: the one already open further down, or on top of where the person is. */
function openRun(){
  if(!smoRun())return;
  const i=NAV.map(x=>x.screen).lastIndexOf('srun');
  if(i>=0)NAV.length=i+1;else NAV.push({screen:'srun',params:{}});
  render();
}
function cancelRun(){
  const r=smoRun(); if(!r)return;
  confirmSheet(t('smode.discardT'),t('wkb.dropB'),t('smode.discardOk'),function(){
    uiFormDone('srun:'+r.t0); if(typeof cardioUnplan==='function')cardioUnplan(r); smoRunClear(); NAV=NAV.filter(x=>x.screen!=='srun'); render();
  });
}
function renderWorkoutBar(){
  let el=$('#wkbar');
  const show=workoutBarShown(), fold=show&&wkbFolded();
  document.body.classList.toggle('haswk',show);
  document.body.classList.toggle('wkfold',fold);
  if(!show){if(el)el.remove();return}
  const kinds=wkbKinds(), gym=kinds[0]==='gym', o=gym?wkbGym():wkbRun(Date.now());
  if(!el){el=document.createElement('div');el.id='wkbar';el.className='wkbar';document.body.appendChild(el);wkbSwipe(el)}
  /* Under the finger or on its way it is not redrawn; what changed meanwhile is drawn when it has landed. */
  if((el.held||el.going)&&fold===el.classList.contains('fold')){el.stale=true;return tickWorkoutBar()}
  if(el.going)wkbStill(el);
  el.classList.toggle('fold',fold); wkbStand(el);
  const btn=(cls,fn,label,body)=>'<button type="button" class="'+cls+'" onclick="'+fn+'" aria-label="'+esc(label)+'">'+body+'</button>';
  const open=k=>k==='gym'?'openLog()':'openRun()', back=k=>t(k==='gym'?'wkb.back':'wkb.backRun');
  const dot='<span class="wkdot" aria-hidden="true"></span>';
  if(fold)el.innerHTML=btn('wktab','wkbFold(0)',t('wkb.unfold'),
    dot+'<span class="wkt" aria-hidden="true">'+icon('timer',16)+'</span><b class="num" id="wkclock"></b>');
  else el.innerHTML=
    (kinds[1]?btn('wkalt',open(kinds[1]),back(kinds[1]),icon(smoIc(gym?smoRun().k:'gym'),20)):'')+
    btn('wkmain',open(kinds[0]),back(kinds[0]),(kinds[1]?'':dot)+
      '<span class="wktxt"><b>'+esc(o.title)+'</b><i id="wksub">'+esc(o.sub)+'</i></span>'+
      '<span class="wktime"><b class="num" id="wkclock"></b><i class="num" id="wkrest"></i><i class="num wkset" id="wkset"></i></span>')+
    btn('wkfoldb','wkbFold(1)',t('wkb.fold'),icon('toside',18))+
    btn('wkx',gym?'cancelDraft()':'cancelRun()',t(gym?'wkb.discard':'wkb.discardRun'),icon('trash',18));
  tickWorkoutBar();
}
/* ---- one object, two shapes ----
   Ivan, 22 Dec: «цікаво, як працює анімація, коли я його протягую наверх і відкриваю його зверху»; «зроби, щоб воно
   було плавно, красиво». The tab is the bar pushed off the screen's edge, a little smaller, only its inner end
   showing. Opening draws it out of the edge and down to its place in one motion; folding is the same way back.
   Only transform and opacity move: the whole bar scales evenly (46/58, so no corner is stretched), the tab's own
   content is scaled back to its size, and the two contents take turns. Whatever is on screen when a new tap or a
   finger comes is where the next motion starts. With reduce-motion it is a short fade in the new place. */
const WKB_MS=380;
/* The one curve: how much of the way is left at each of 20 equal steps, a critically damped spring, so it never
   goes past its place. v is the speed it is let go with, in ways per second; a tap starts it gently. */
function wkbCurve(v){
  const w=15, T=WKB_MS/1000, u=Math.max(.4*w,Math.min(w,v||0)), at=t=>(1+(w-u)*t)*Math.exp(-w*t), end=at(T), o=[];
  for(let i=0;i<=20;i++)o.push(at(T*i/20)-end*i/20);
  return o;
}
const wkbOp=e=>e?+getComputedStyle(e).opacity:0;
/* A copy of what stood there, for the eye alone. */
function wkbCopy(n,cls){
  const c=n.cloneNode(true); c.className=cls; c.removeAttribute('id'); c.removeAttribute('style'); c.setAttribute('aria-hidden','true');
  c.querySelectorAll('.wkskin,.wkgh').forEach(x=>x.remove());
  c.querySelectorAll('*').forEach(x=>{x.removeAttribute('id');x.removeAttribute('onclick');x.removeAttribute('aria-label');if(x.tagName==='BUTTON')x.tabIndex=-1});
  c.removeAttribute('onclick'); if(c.tagName==='BUTTON')c.tabIndex=-1;
  return c;
}
/* How it looks this instant, still or on its way: the box, and how much of each content shows. */
function wkbLook(el){
  const sk=el.querySelector('.wkskin'), gh=el.querySelector('.wkgh'), fold=el.classList.contains('fold'), b=(sk||el).getBoundingClientRect();
  const skin=fold?(sk||null):wkbCopy(el,'wkbar wkskin'), say=['resting','restend'].filter(k=>el.classList.contains(k)).join(' ');
  if(!fold)skin.style.width=el.offsetWidth+'px';
  return{l:b.left,r:b.right,t:b.top,h:b.height,fold:fold,
    tab:fold?wkbOp(el.querySelector('.wktab')):wkbOp(gh),
    bar:sk?wkbOp(sk.firstElementChild):fold?0:wkbOp(el.firstElementChild),
    skin:skin, tabc:fold?wkbCopy(el.querySelector('.wktab'),'wktab wkgh '+say):(gh||null)};
}
/* Everything it was doing is dropped; the next thing decides where it is. */
function wkbStill(el){
  el.going=0; el.getAnimations({subtree:true}).forEach(a=>a.cancel());
  el.querySelectorAll('.wkskin,.wkgh').forEach(x=>x.remove());
  el.classList.remove('skinned','held'); document.body.classList.remove('wkgo');
  el.style.translate=''; el.style.transition='';
}
let WKBGO=0;
function wkbGo(el,anim){
  const n=el.going=++WKBGO; document.body.classList.add('wkgo');
  anim.onfinish=function(){if(el.going!==n)return; wkbStill(el); if(el.stale&&el.isConnected){el.stale=false;renderWorkoutBar()}};
}
function wkbMorph(el,was,v){
  const fold=el.classList.contains('fold'), left=el.classList.contains('atl'), ms={duration:WKB_MS,fill:'both'}, b=el.getBoundingClientRect();
  if(islandCalm())return wkbGo(el,el.animate([{opacity:0},{opacity:1}],{duration:150,fill:'both'}));
  /* The two contents take turns: the old one is gone before the new one can be read over it. */
  const out=(e,o)=>e&&e.animate([{opacity:o},{opacity:0,offset:.24},{opacity:0}],ms), come=(e,o)=>e&&e.animate([{opacity:o},{opacity:o,offset:.24},{opacity:1,offset:.65},{opacity:1}],ms);
  const sk=was.skin, gh=was.tabc;
  if(fold&&sk){el.appendChild(sk);el.classList.add('skinned')}
  if(!fold&&gh){el.appendChild(gh)}
  const H=fold?(sk?sk.offsetHeight:58):el.offsetHeight, s0=was.h/H, s1=fold?b.height/H:1;
  const dx=left?was.r-b.right:was.l-b.left, dy=was.t-b.top, way=wkbCurve(v?v/Math.max(1,Math.abs(dx)):0);
  const mv=k=>'translate('+dx*k+'px,'+dy*k+'px)', sc=k=>s1+(s0-s1)*k;
  if(fold){
    if(sk){sk.animate(way.map(k=>({transform:'scale('+sc(k)+')'})),ms);[...sk.children].forEach(c=>out(c,was.bar))}
    come(el.querySelector('.wktab'),was.tab);
    wkbGo(el,el.animate(way.map(k=>({transform:mv(k)})),ms));
  }else{
    [...el.children].forEach(c=>{if(c!==gh)come(c,was.bar)});
    if(gh){out(gh,was.tab);gh.animate(way.map(k=>({transform:'scale('+1/sc(k)+')'})),ms)}
    wkbGo(el,el.animate(way.map(k=>({transform:mv(k)+' scale('+sc(k)+')'})),ms));
  }
}
/* Folding is the person's own tap or swipe; only then does anything move.
   side: the edge it was thrown at (-1 left, 1 right); with none it goes back to the edge it stood at.
   v: how fast it was let go, px a second. */
function wkbFold(on,side,v){
  const old=$('#wkbar'), was=old&&wkbLook(old); if(old)wkbStill(old);
  if(on&&side)wkbPlaceSet(side<0,wkbPlace().up);
  viewSet('bar.fold',on?1:0); haptic('tap'); renderWorkoutBar();
  const el=$('#wkbar'); if(!el)return;
  if(was&&was.fold!==!!on)wkbMorph(el,was,v);
  const b=el.querySelector(on?'.wktab':'.wkmain'); if(b)b.focus({preventScroll:true});
}
/* The room the tab has: the lowest and the highest top on this screen, and the whole way the share is taken of
   (longer than the room where a screen's bar is taller). Read off the CSS itself, so there is one rule. */
function wkbRoom(el){
  const top=u=>{el.style.setProperty('--wkup',u);return el.getBoundingClientRect().top};
  const low=top(0), high=top(1), way=(low-top(.25))*4;
  el.style.setProperty('--wkup',wkbPlace().up);
  return{low:low,high:high,way:Math.max(1,way)};
}
/* The bar: a sideways throw folds it to that edge; a drag up or down on it is the page's own scroll
   (touch-action in the CSS).
   The tab: it is picked up and goes wherever the finger goes. Let go, it glides to the nearer side, a throw
   counting for where it was heading, at the height it was let go, with the speed the finger had. A short quick flick inward still opens it.
   Under 8 px of travel either one is a tap. */
const WKB_FLICK=300;                     // ms: longer than this in the hand is carrying, not a flick
/* A finger the phone took away (the app left, a call, its own edge gesture) sends no end of its own: the bar is let
   go here, or it would stay where it was dragged, half off the screen (Ivan, 22 Dec). */
let WKBDROP=null;
const wkbDrop=()=>{if(WKBDROP)WKBDROP()};
document.addEventListener('visibilitychange',wkbDrop); window.addEventListener('pagehide',wkbDrop); window.addEventListener('blur',wkbDrop);
function wkbSwipe(el){
  if(!el.addEventListener)return;
  let x0=null,y0=0,dx=0,dy=0,t0=0,id=null,on=false,at=0,fold=false,from=null,room=null,trail=[],off=[0,0];
  /* The left edge: the screen's, or the sidebar's on a wide window. */
  const wall=()=>{const s=document.querySelector('nav.tabbar'),r=s&&s.getBoundingClientRect();return r&&r.left<=0&&r.width<innerWidth/2?r.right:0};
  /* A finger or a mouse needs no focus ring on what it has just pressed; a key brings it back. */
  el.addEventListener('keydown',function(){el.classList.remove('byhand')});
  el.addEventListener('pointerdown',function(e){
    el.classList.add('byhand');
    if(e.pointerType==='mouse'&&e.button!==0)return;
    if(x0!=null){if(!e.isPrimary)return;drop()}   // a second finger waits; a new first one means the last was lost
    /* In the hand it is not redrawn: a redraw takes the pressed key away, and its finger's moves with it. */
    el.held=true;
    x0=e.clientX;y0=e.clientY;dx=dy=0;t0=e.timeStamp;id=e.pointerId;on=false;at=0;fold=wkbFolded();trail=[]});
  el.addEventListener('pointermove',function(e){
    if(x0==null||e.pointerId!==id)return;
    dx=e.clientX-x0;dy=e.clientY-y0;
    if(!on){
      if(fold?Math.hypot(dx,dy)<8:Math.abs(dx)<8||Math.abs(dx)<Math.abs(dy))return;
      on=true;try{el.setPointerCapture(id)}catch(_){}
      el.style.transition='none';
      /* Caught on its way, it is taken from where it is, not from where it was going. */
      if(fold){
        const v=el.getBoundingClientRect(); wkbStill(el); el.style.transition='none';
        room=wkbRoom(el);from=el.getBoundingClientRect();off=[v.left-from.left,v.top-from.top];el.classList.add('held');
      }
    }
    trail.push([e.timeStamp,e.clientX]);while(trail.length>2&&e.timeStamp-trail[0][0]>100)trail.shift();
    if(!fold){el.style.translate=dx+'px';return}
    const L=wall(), x=Math.max(L,Math.min(innerWidth-from.width,from.left+off[0]+dx)), y=Math.max(room.high,Math.min(room.low,from.top+off[1]+dy));
    el.style.translate=(x-from.left)+'px '+(y-from.top)+'px';
  });
  /* What changed while it was in the hand is drawn once the tap that may follow has been answered. */
  const later=()=>setTimeout(function(){if(el.stale&&!el.held&&!el.going&&el.isConnected){el.stale=false;renderWorkoutBar()}},350);
  const drop=function(){if(x0!=null)end({type:'pointercancel',pointerId:id,pointerType:'',timeStamp:0})};
  WKBDROP=drop;
  const end=function(e){
    if(x0==null||e.pointerId!==id)return;
    x0=null; el.held=false; const up=e.type==='pointerup';
    /* Its touch is kept from the browser (below), so a finger's tap is answered here. */
    if(!on){if(fold&&up&&e.pointerType==='touch'){at=Date.now();wkbFold(0)}else later();return}
    on=false; at=Date.now();
    const a=trail[0], z=trail[trail.length-1], v=up&&z[0]>a[0]&&e.timeStamp-z[0]<80?(z[1]-a[1])/(z[0]-a[0]):0;   // px a millisecond
    if(!fold){
      if(up&&Math.abs(dx)>=48)return wkbFold(1,dx,Math.max(0,dx<0?-v:v)*1000);
      el.style.transition=islandCalm()?'none':'translate .2s ease-out'; el.style.translate='0px';later();return;
    }
    const was=el.getBoundingClientRect(), L=wall(), mid=(L+innerWidth)/2, c=was.left+was.width/2, left=wkbPlace().left;
    if(up&&(left?dx:-dx)>=24&&Math.abs(dx)>Math.abs(dy)&&e.timeStamp-t0<WKB_FLICK&&(c<mid)===left)return wkbFold(0,0,Math.abs(v)*1000);
    if(up){wkbPlaceSet(c+v*120<mid,(room.low-was.top)/room.way);haptic('tap')}
    /* From where the finger left it to where it now stands, each part of it from its own place. */
    const parts=[...el.querySelectorAll('.wktab>*')].map(n=>[n,n.getBoundingClientRect().left-was.left]);
    el.style.translate='';el.style.transition='';wkbStand(el);el.stale=true;
    if(islandCalm()){el.classList.remove('held');renderWorkoutBar();return}
    const to=el.getBoundingClientRect(), X=was.left-to.left, Y=was.top-to.top, way=wkbCurve((X>0?-v:v)*1000/Math.max(1,Math.abs(X))), ms={duration:WKB_MS,fill:'both'};
    parts.forEach(p=>{const d=p[1]-(p[0].getBoundingClientRect().left-to.left);if(Math.abs(d)>1)p[0].animate(way.map(k=>({transform:'translateX('+d*k+'px)'})),ms)});
    wkbGo(el,el.animate(way.map(k=>({transform:'translate('+X*k+'px,'+Y*k+'px)'})),ms));
  };
  el.addEventListener('pointerup',end); el.addEventListener('pointercancel',end);
  /* Its own capture only: taking the finger over from the pressed key says «lost» of that key too. */
  el.addEventListener('lostpointercapture',function(e){if(e.target===el&&e.pointerId===id&&on)drop()});
  /* The tab stands at the very edge, where iOS starts its own swipe back: the touch is the tab's alone. */
  el.addEventListener('touchstart',function(e){if(wkbFolded()&&e.cancelable)e.preventDefault()},{passive:false});
  /* The click that follows a flick belongs to the flick. */
  el.addEventListener('click',function(e){if(at&&Date.now()-at<400){at=0;e.preventDefault();e.stopPropagation()}
    else if(e.target.closest('.wkskin'))wkbFold(0)},true);   // a mouse on the bar still folding: open it again
}
/* A rest that has just run out, for a folded bar: the sound and the haptic are the timer's own on every screen
   (screen-train.js restCue); the tab turns over and says it for a few seconds. */
let WKBREST=0;
const WKB_SAY=5000;
function tickWorkoutBar(){
  const c=$('#wkclock'); if(!c)return;
  const now=Date.now(), el=$('#wkbar'), fold=el.classList.contains('fold'), gym=wkbKinds()[0]==='gym', dot=el.querySelector('.wkdot');
  const put=(e,x)=>{if(e&&e.textContent!==x)e.textContent=x};
  if(!gym){
    const o=wkbRun(now); if(!o)return;
    put(c,o.clock); put($('#wksub'),o.sub); put($('#wkset'),o.note);
    const r=$('#wkrest'), se=$('#wkset'); if(r)r.hidden=true; if(se)se.hidden=!o.note;
    if(dot)dot.classList.toggle('calm',o.calm); el.classList.remove('resting','restend');
    return;
  }
  const d=ST.draft, left=restLeft(d.rest,now), r=$('#wkrest');
  /* A set timer that runs or stands paused (screen-train.js stim*). */
  const st=d.stimer, sl=st?stimLeft(st,now):0, se=$('#wkset');
  if(left)WKBREST=d.rest.end;
  const say=fold&&!left&&WKBREST>0&&now>=WKBREST&&now-WKBREST<WKB_SAY;
  if(!left&&!say)WKBREST=0;
  put(c,say?t('wkb.restOver'):fmtClock(fold&&left?left:fold&&sl?sl:elapsedSec(d.started,now)));
  el.classList.toggle('resting',fold&&!!left); el.classList.toggle('restend',say);
  if(r){put(r,left?t('wkb.rest',{t:fmtClock(left)}):'');r.hidden=!left}
  if(se){put(se,sl?t('stim.bar',{t:fmtClock(sl)}):'');se.hidden=!sl}
}
/* The gym's clock is moved by tickWorkout (screen-train.js), which stands still without a workout. */
setInterval(function(){if(!ST.draft||wkbKinds()[0]!=='gym')tickWorkoutBar()},1000);
