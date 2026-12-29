/* Hold and drag to reorder, the way iOS lists do it.
   A list opts in with data-sort="fnName" (and data-sortarg="…"); its rows are
   its children marked data-sortrow. Hold a row still for a moment and it
   lifts; drag it up or down, the others make room; let go and
   window[fnName](arg, from, to) is called. A move before the hold is a
   scroll, and the page scrolls as usual.
   With data-sortswap the rows stay (a day of the week) and what is held is
   the [data-sortbox] in one: it changes places with the box it is let go on.

   The rules of everything that is held and dragged (Ivan, 28 Dec: «Воно нічого не повинно вилазити і деформуватися, все
   повинно працювати адекватно», «І все має бути плавно»), shared with ui/plan-drag.js, screen-health.js, screen-food.js:
     - what is lifted keeps its size and its words: no scale, no tilt, no other wrapping;
     - it goes with the finger one to one, never past its list or the edge of the screen;
     - its place stays an empty gap as tall as it is; the others move only to make room;
     - measured once, when it lifts; then one update a frame, by transform alone;
     - let go, it glides into its place and only then is the screen drawn again, already looking so;
     - with reduce-motion nothing glides: places change at once and the drag still works. */
const DS_HOLD=380, DS_SLOP=8, DRAG_MS=180, DRAG_EASE='cubic-bezier(.2,.7,.2,1)', DRAG_SIDE=18, DRAG_SPEED=.85;
let DS=null, DRAG_LAND=null;

/* ---------- shared ---------- */
const dragCalm=()=>!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const dragClamp=(v,lo,hi)=>Math.max(lo,Math.min(Math.max(lo,hi),v));
/* Something is held or still gliding into its place: a redraw nobody tapped for waits (renderBg, app.js). */
const dragHolds=()=>!!(DRAG_LAND||DS&&DS.live||typeof PD!=='undefined'&&PD&&PD.live||typeof HT!=='undefined'&&HT&&HT.live||typeof FDRAG!=='undefined'&&FDRAG);
function dragFree(){if(typeof BGOWED!=='undefined'&&BGOWED&&!dragHolds())renderBg()}
/* The glide after letting go: the transforms are set by the caller, done() draws the result. It is drawn a frame after
   the glide was seen to end, never by the clock: on a phone that stutters the clock runs out while the row still stands
   where it was let go, and it jumped the rest of the way (29 Dec). A new touch, or the page being hidden, does not wait. */
function dragLand(done){
  dragLanded();
  const L=DRAG_LAND={f:function(){if(DRAG_LAND!==L)return;DRAG_LAND=null;try{done()}finally{dragFree()}}};
  if(dragCalm()||document.hidden){L.f();return}
  let t0=0;
  const step=function(t){
    if(DRAG_LAND!==L)return;
    t0=t0||t;
    requestAnimationFrame(t-t0>=DRAG_MS&&(!dragGliding()||t-t0>DRAG_MS*5)?L.f:step);
  };
  requestAnimationFrame(step);
}
const dragGliding=function(){return!!document.getAnimations&&document.getAnimations().some(function(a){return a.transitionProperty==='transform'&&a.playState==='running'})};
function dragLanded(){if(DRAG_LAND)DRAG_LAND.f()}
/* The tap that ends a drag is not a tap on what was dragged. */
function dragEat(){
  const eat=function(e){e.stopPropagation();e.preventDefault()};
  document.addEventListener('click',eat,true);setTimeout(function(){document.removeEventListener('click',eat,true)},400);
}
/* How far each one goes when `from` takes the place `to`; at: where each begins, size: how long it is. */
function dragSlots(at,size,from,to){
  const ord=at.map(function(_,i){return i}), out=[]; ord.splice(to,0,ord.splice(from,1)[0]);
  let y=at[0]; ord.forEach(function(k,j){out[k]=y-at[k];y+=size[k]+(j<at.length-1?at[j+1]-at[j]-size[j]:0)});
  return out;
}
/* The place it is over: an edge of it past the middle of another takes that one's place. */
function dragTo(at,size,from,pos){
  const end=pos+size[from]; let to=from;
  at.forEach(function(a,i){const m=a+size[i]/2;if(i>from&&end>m)to++;if(i<from&&pos<m)to--});
  return to;
}
/* What scrolls under a drag: the nearest box that can, else the page. lo and hi are its edges on the screen. */
function dragScroller(el){
  let b=el.parentElement;
  while(b&&b!==document.body&&!(b.scrollHeight>b.clientHeight+1&&/auto|scroll/.test(getComputedStyle(b).overflowY)))b=b.parentElement;
  const bar=document.querySelector('#tabbar'), tb=bar&&bar.offsetHeight?bar.getBoundingClientRect().top:window.innerHeight;
  if(b&&b!==document.body){const r=b.getBoundingClientRect();return{el:b,lo:Math.max(0,r.top),hi:Math.min(window.innerHeight,r.bottom),max:b.scrollHeight-b.clientHeight,y0:b.scrollTop,rest:0}}
  const top=parseFloat(getComputedStyle(document.body,'::before').height)||0;
  return{el:null,lo:top,hi:el.closest('#scrim')?window.innerHeight:tb,max:Math.max(0,document.documentElement.scrollHeight-window.innerHeight),y0:window.scrollY,rest:0};
}
const dragScrollAt=s=>s.el?s.el.scrollTop:window.scrollY;
/* A thing lifted near an edge stays still: the page moves on only once the finger went that way, or came from inside.
   `s` remembers it; v — which way the edge would move the page, 0 inside. */
function dragPulls(s,at,v){
  if(s.go)return true;
  if(s.p0==null)s.p0=at;
  return s.go=!v||(v<0?at<=s.p0-DS_SLOP:at>=s.p0+DS_SLOP);
}
/* Near an edge the page moves on, faster the nearer. Takes where it is, gives where it is now. */
function dragScrollOn(s,now,y,ms,up,down){
  const e=72, v=up&&y<s.lo+e?-Math.min(1,(s.lo+e-y)/e):down&&y>s.hi-e?Math.min(1,(y-s.hi+e)/e):0;
  if(!dragPulls(s,y,v)||!v||s.max<=0){s.rest=0;return now}
  s.rest+=v*DRAG_SPEED*ms; const step=Math.trunc(s.rest); s.rest-=step;
  const to=dragClamp(now+step,0,s.max); if(to===now)return now;
  if(s.el)s.el.scrollTop=to; else window.scrollTo(0,to);
  return to;
}
/* One loop a drag: `draw(ms since the last frame)` once a frame until it says stop. */
function dragLoop(d,draw){
  let was=performance.now(); const f=function(now){d.raf=requestAnimationFrame(f);const ms=Math.max(0,Math.min(34,now-was));was=now;draw(ms)};
  d.raf=requestAnimationFrame(f);
}
/* A lift that begins past an edge comes inside smoothly: what is left of the way, 1 to 0. */
function dragEase(d,ms){if(d.calm)return 0;d.age=(d.age||0)+ms;const p=1-Math.min(1,d.age/140);return p*p}
/* Draw again without a blink: what is on the screen glides from where it was, and a picture already loaded stays the
   same element (a new one is blank for a frame while it decodes). */
const DRAG_KEEP='#plgroups>*,.plgroup>.k-list,.plfo-card,.plrow[data-plan],.plft[data-folder],.fmeal[data-mid],.tl .tlr[data-h],.tl .tlr[data-a],.tlitem[data-id],.spw-w>div,.spw-w [data-sortbox]';
function dragRedraw(fn,then){
  const key=function(e){const o=e.dataset;return'sortbox'in o?'b'+e.textContent:'sortrow'in o&&e.parentElement.classList.contains('spw-w')?'d'+[].indexOf.call(e.parentElement.children,e):e.classList.contains('k-list')?'list:'+(e.parentElement.id||e.parentElement.dataset.folder):o.id?'i'+o.id:o.plan?'p'+o.plan:o.folder&&!o.plan&&e.classList.contains('plft')?'f'+o.folder:o.mid&&e.classList.contains('fmeal')?'m'+o.mid:o.h?'h'+o.h:o.a?'g'+o.b:e.id||e.className};
  const all=function(){return[].slice.call(document.querySelectorAll(DRAG_KEEP)).filter(function(e){return!e.classList.contains('plfly')})};
  const was=new Map(), pics=new Map(), roots='#view img[src],#plfo img[src],#scrim img[src]';
  if(!dragCalm())all().forEach(function(e){const r=e.getBoundingClientRect();if(r.bottom>-200&&r.top<window.innerHeight+200){const k=key(e);was.has(k)?was.get(k).push(r):was.set(k,[r])}});
  document.querySelectorAll(roots).forEach(function(i){if(i.complete&&i.naturalWidth&&!i.closest('.plfly')){const s=i.getAttribute('src');if(!pics.has(s))pics.set(s,[]);pics.get(s).push(i)}});
  fn();
  document.querySelectorAll(roots).forEach(function(i){const l=pics.get(i.getAttribute('src')), o=l&&l.find(function(x){return!x.isConnected&&x.className===i.className});if(o){l.splice(l.indexOf(o),1);i.replaceWith(o)}});
  if(then)then();
  if(!was.size)return;
  const go=new Map();
  all().forEach(function(e){
    const l=was.get(key(e)); if(!l||!e.animate)return;
    const r=e.getBoundingClientRect(), w=l.reduce((a,q)=>Math.abs(q.top-r.top)<Math.abs(a.top-r.top)?q:a), up=e.parentElement.closest(DRAG_KEEP), p=up&&go.get(up)||[0,0];
    const x=w.left-r.left, y=w.top-r.top; go.set(e,[x,y]);
    if(Math.abs(x-p[0])>.6||Math.abs(y-p[1])>.6)e.animate([{transform:'translate('+(x-p[0])+'px,'+(y-p[1])+'px)'},{transform:'none'}],{duration:DRAG_MS,easing:DRAG_EASE});
  });
}

/* ---------- a list ---------- */
function dsRows(list){return Array.prototype.filter.call(list.children,c=>c.hasAttribute('data-sortrow'))}
function dsDown(ev){
  dragLanded();
  if(ev.button>0||DS)return;
  const row=ev.target.closest&&ev.target.closest('[data-sortrow]');
  if(!row||ev.target.closest('.iconbtn,input,textarea,select,a,[data-nosort]'))return;
  const list=row.parentNode; if(!list||!list.hasAttribute('data-sort'))return;
  DS={row,list,x:ev.clientX,y:ev.clientY,cy:ev.clientY,id:ev.pointerId,live:false,
      t:setTimeout(()=>dsLift(),DS_HOLD)};
}
function dsLift(){
  const d=DS; if(!d)return;
  const rows=dsRows(d.list); if(rows.length<2||!d.row.isConnected){DS=null;return}
  d.live=true; d.calm=dragCalm(); d.rows=rows; d.from=rows.indexOf(d.row); d.to=d.from;
  d.swap=d.list.hasAttribute('data-sortswap');
  d.box=rows.map(r=>d.swap&&r.querySelector('[data-sortbox]')||r); d.held=d.box[d.from];
  const b=d.box.map(e=>e.getBoundingClientRect());
  d.at=b.map(r=>r.top); d.h=b.map(r=>r.height); d.sc=dragScroller(d.list);
  d.list.classList.add('dsing'); d.row.classList.add('dslift');
  d.box.forEach(r=>{r.style.transition=r===d.held?'none':'transform '+DRAG_MS+'ms ease'});
  haptic('tap');
  dragLoop(d,dsDraw);
}
/* Where each other row goes while the held one is over `to`. */
function dsOff(d,to){
  if(!d.swap)return dragSlots(d.at,d.h,d.from,to);
  const o=d.at.map(()=>0), f=d.from;
  if(to!==f){o[f]=d.at[to]-d.at[f]+(d.h[to]-d.h[f])/2;if(!d.rows[to].hasAttribute('data-fixed'))o[to]=d.at[f]-d.at[to]+(d.h[f]-d.h[to])/2}
  return o;
}
function dsDraw(ms){
  const d=DS; if(!d||!d.live)return;
  if(!d.row.isConnected){dsEnd(false);return}
  const f=d.from, n=d.at.length-1, h=d.h[f], first=d.at[0], last=d.at[n]+d.h[n], s0=dragScrollAt(d.sc);
  const s=dragScrollOn(d.sc,s0,d.cy,ms,first-(s0-d.sc.y0)<d.sc.lo+8,last-(s0-d.sc.y0)>d.sc.hi-8), off=s-d.sc.y0;
  const want=d.at[f]+d.cy-d.y+off, lo=Math.max(first,Math.min(d.sc.lo+off,last-h)), hi=Math.min(last-h,Math.max(d.sc.hi+off-h,first));
  let y=dragClamp(want,lo,hi); if(d.ey==null)d.ey=d.at[f]-y; y+=d.ey*dragEase(d,ms);
  if(y!==d.py){d.py=y;d.held.style.transform='translateY('+(y-d.at[f])+'px)'}
  let to=f;
  if(d.swap){const c=y+h/2;let best=1e9;d.at.forEach((a,i)=>{const q=Math.abs(a+d.h[i]/2-c);if(q<best){best=q;to=i}})}
  else to=dragTo(d.at,d.h,f,y);
  if(to===d.to)return;
  d.to=to; const o=dsOff(d,to);
  d.box.forEach((r,i)=>{if(i!==f)r.style.transform=o[i]?'translateY('+o[i]+'px)':''});
  if(d.swap)d.rows.forEach((r,i)=>r.classList.toggle('dsinto',i===to&&i!==f));
  haptic('tap');
}
function dsMove(ev){
  const d=DS; if(!d||ev.pointerId!==d.id)return;
  if(!d.live){if(Math.abs(ev.clientY-d.y)>DS_SLOP||Math.abs(ev.clientX-d.x)>DS_SLOP)dsEnd(false);return}
  if(ev.cancelable)ev.preventDefault();
  d.cy=ev.clientY;
}
function dsEnd(commit){
  const d=DS; if(!d)return;
  clearTimeout(d.t);
  if(!d.live){DS=null;return}
  cancelAnimationFrame(d.raf);
  if(commit&&d.row.isConnected){dsDraw(0);cancelAnimationFrame(d.raf)}   // the last place of the finger, when no frame came after it
  DS=null; dragEat();
  const to=commit?d.to:d.from, o=dsOff(d,to);
  d.row.classList.add('dsland');
  d.box.forEach((r,i)=>{r.style.transition='transform '+DRAG_MS+'ms '+DRAG_EASE+',background-color .18s,box-shadow .18s,border-radius .18s';r.style.transform=o[i]?'translateY('+o[i]+'px)':'translateY(0)'});
  dragLand(()=>{
    d.box.forEach(r=>{r.style.transition='none';r.style.transform=''});
    d.rows.forEach(r=>r.classList.remove('dslift','dsland','dsinto')); d.list.classList.remove('dsing');
    const fn=window[d.list.getAttribute('data-sort')];
    if(to!==d.from&&d.list.isConnected&&typeof fn==='function')dragRedraw(()=>fn(d.list.getAttribute('data-sortarg'),d.from,to));
    requestAnimationFrame(()=>d.box.forEach(r=>{if(!(DS&&DS.box&&DS.box.indexOf(r)>=0))r.style.transition=''}));
  });
}
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('pointerdown',dsDown,{passive:true});
  document.addEventListener('pointermove',dsMove,{passive:false});
  document.addEventListener('pointerup',e=>{if(DS&&e.pointerId===DS.id)dsEnd(true)});
  document.addEventListener('pointercancel',e=>{if(DS&&e.pointerId===DS.id)dsEnd(false)});
  /* While a row is lifted the page must not scroll under the finger. */
  document.addEventListener('touchmove',e=>{if(DS&&DS.live&&e.cancelable)e.preventDefault()},{passive:false});
  document.addEventListener('contextmenu',e=>{if(DS)e.preventDefault()});
  /* A page that goes to the background keeps what was let go. */
  document.addEventListener('visibilitychange',()=>{if(document.hidden)dragLanded()});
  window.addEventListener('pagehide',dragLanded);
}
