/* Hold and drag to reorder, the way iOS lists do it.
   A list opts in with data-sort="fnName" (and data-sortarg="…"); its rows are
   its children marked data-sortrow. Hold a row still for a moment and it
   lifts; drag it up or down, the others make room; let go and
   window[fnName](arg, from, to) is called. A move before the hold is a
   scroll, and the page scrolls as usual. */
const DS_HOLD=380, DS_SLOP=8;
let DS=null;
function dsRows(list){return Array.prototype.filter.call(list.children,c=>c.hasAttribute('data-sortrow'))}
function dsDown(ev){
  if(ev.button>0||DS)return;
  const row=ev.target.closest&&ev.target.closest('[data-sortrow]');
  if(!row||ev.target.closest('.iconbtn,input,textarea,select,a,[data-nosort]'))return;
  const list=row.parentNode; if(!list||!list.hasAttribute('data-sort'))return;
  DS={row,list,x:ev.clientX,y:ev.clientY,id:ev.pointerId,live:false,
      t:setTimeout(()=>dsLift(),DS_HOLD)};
}
function dsLift(){
  const d=DS; if(!d)return;
  const rows=dsRows(d.list); if(rows.length<2){DS=null;return}
  d.live=true; d.rows=rows; d.from=rows.indexOf(d.row); d.to=d.from;
  d.tops=rows.map(r=>r.getBoundingClientRect().top);
  d.mids=rows.map((r,i)=>d.tops[i]+r.getBoundingClientRect().height/2);
  d.h=d.row.getBoundingClientRect().height;
  d.list.classList.add('dsing'); d.row.classList.add('dslift');
  rows.forEach(r=>{if(r!==d.row)r.style.transition='transform .18s ease'});
  if(navigator.vibrate)try{navigator.vibrate(8)}catch(e){}
}
function dsMove(ev){
  const d=DS; if(!d||ev.pointerId!==d.id)return;
  const dy=ev.clientY-d.y;
  if(!d.live){if(Math.abs(dy)>DS_SLOP||Math.abs(ev.clientX-d.x)>DS_SLOP)dsEnd(false);return}
  ev.preventDefault();
  d.row.style.transform='translateY('+dy+'px) scale(1.02)';
  /* Its new place: how many of the other rows have their middle above its middle. */
  const mid=d.tops[d.from]+d.h/2+dy;
  let to=0; d.mids.forEach((c,i)=>{if(i!==d.from&&c<mid)to++});
  if(to!==d.to){d.to=to;
    d.rows.forEach((r,i)=>{if(r===d.row)return;
      const s=(d.from<to&&i>d.from&&i<=to)?-d.h:(d.from>to&&i<d.from&&i>=to)?d.h:0;
      r.style.transform=s?'translateY('+s+'px)':''});
    if(navigator.vibrate)try{navigator.vibrate(4)}catch(e){}}
}
function dsEnd(commit){
  const d=DS; if(!d)return; DS=null; clearTimeout(d.t);
  if(!d.live)return;
  d.rows.forEach(r=>{r.style.transform='';r.style.transition=''});
  d.list.classList.remove('dsing'); d.row.classList.remove('dslift');
  /* The tap that ends a drag is not a tap on the row. */
  const eat=e=>{e.stopPropagation();e.preventDefault()};
  document.addEventListener('click',eat,true); setTimeout(()=>document.removeEventListener('click',eat,true),350);
  if(commit&&d.to!==d.from){
    const fn=window[d.list.getAttribute('data-sort')];
    if(typeof fn==='function')fn(d.list.getAttribute('data-sortarg'),d.from,d.to);
  }
}
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('pointerdown',dsDown,{passive:true});
  document.addEventListener('pointermove',dsMove,{passive:false});
  document.addEventListener('pointerup',()=>dsEnd(true));
  document.addEventListener('pointercancel',()=>dsEnd(false));
  /* While a row is lifted the page must not scroll under the finger. */
  document.addEventListener('touchmove',e=>{if(DS&&DS.live)e.preventDefault()},{passive:false});
  document.addEventListener('contextmenu',e=>{if(DS)e.preventDefault()});
}
