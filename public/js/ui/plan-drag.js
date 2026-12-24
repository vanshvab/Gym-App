/* OVERHUMAN — hold a programme or a folder and drag it: a programme to another
   place in its folder, into another folder or out to none; a folder among the
   folders. "My programs" only.

   ui/drag-sort.js reorders the rows of ONE list; here a row crosses lists, so
   this is its own small gesture.

     a finger   lifts only after it has rested: a moment on the grip, longer on
                the row. A move before that is a scroll, as everywhere (Ivan's
                coordinator, 24 Dec: an accidental move while scrolling must not
                drag anything).
     a mouse    lifts by moving, with nothing to wait for.

   What is lifted follows the pointer and leaves an outlined gap where it would
   land; the rest makes room at once. Held over a folder that is folded for half a second, it
   opens. Near the top or the bottom edge the page scrolls by itself. Escape puts
   it back. Looked at by name or by date there is no place to choose: only the
   folder changes (domain/plan-folders.js, planPut).

   Dragging is never the only way: Up, Down and "Move to a folder" stand in the
   sheet of every programme, workout and folder. */
const PD_HOLD=380, PD_GRIP=180, PD_SLOP=8, PD_MOUSE=5, PD_OPEN=500, PD_EDGE=72, PD_STEP=9;
let PD=null;
const pdHolds=()=>!!(PD&&PD.live);            // a redraw nobody asked for waits (app.js, renderBg)
const pdQ=s=>[].slice.call(document.querySelectorAll('#plgroups '+s));
function pdDown(ev){
  if(ev.button>0||PD||!ev.target.closest||!ev.target.closest('#plgroups')||ev.target.closest('.plmore'))return;
  const row=ev.target.closest('.plrow[data-item]'), head=row?null:ev.target.closest('.plfhead'), el=row||(head&&head.parentNode);
  if(!el||(head&&planFolders().length<2))return;
  const mouse=ev.pointerType==='mouse';
  PD={el:el,folder:!row,id:ev.pointerId,mouse:mouse,x:ev.clientX,y:ev.clientY,cx:ev.clientX,cy:ev.clientY,live:false,to:null,was:el.parentNode,next:el.nextSibling,
    t:mouse?0:setTimeout(pdLift,ev.target.closest('.plgrip')?PD_GRIP:PD_HOLD)};
}
function pdLift(){
  const d=PD; if(!d||d.live)return;
  clearTimeout(d.t);
  if(!d.el.isConnected){PD=null;return}       // the page was drawn anew under the finger
  d.live=true;
  const top=d.el.getBoundingClientRect().top;
  /* Folders are moved among heads: folded while one is held. */
  if(d.folder){
    d.shut=pdQ('.plin').map(x=>[x,x.hidden]);d.shut.forEach(x=>{x[0].hidden=true});
    window.scrollBy(0,d.el.getBoundingClientRect().top-top);
  }
  const b=d.el.getBoundingClientRect(), g=d.el.cloneNode(true);
  g.classList.add('pdghost');g.setAttribute('aria-hidden','true');g.removeAttribute('data-item');
  Object.assign(g.style,{left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px'});
  document.body.appendChild(g);
  d.ghost=g;d.off=d.y-b.top;if(d.off<0||d.off>b.height)d.off=b.height/2;
  d.el.classList.add('pdhole');
  document.body.classList.add('pdon',d.folder?'pdf':d.el.hasAttribute('data-free')?'pdw':'pdm');
  haptic('tap');
  pdPlace();pdTick();
}
/* Where it would land now: the gap is moved there. */
function pdPlace(){
  const d=PD, y=d.cy;
  d.ghost.style.top=(y-d.off)+'px';
  if(d.folder){
    const others=pdQ('.plfolder').filter(x=>x!==d.el), i=others.findIndex(x=>{const r=x.getBoundingClientRect();return y<r.top+r.height/2});
    d.to={at:i<0?others.length:i};
    if(i<0){const l=others[others.length-1];if(l.nextSibling!==d.el)l.parentNode.insertBefore(d.el,l.nextSibling)}
    else if(others[i].previousSibling!==d.el)others[i].parentNode.insertBefore(d.el,others[i]);
    return;
  }
  const free=d.el.hasAttribute('data-free')?'w':'m';
  const zones=pdQ('.plfolder,.pllist[data-kind="'+free+'"],.plout').filter(x=>x.offsetParent||x.getClientRects().length);
  let zone=null, best=Infinity;
  zones.forEach(z=>{const r=z.getBoundingClientRect(), gap=y<r.top?r.top-y:y>r.bottom?y-r.bottom:0;if(gap<best){best=gap;zone=z}});
  pdQ('.plfolder.pdover').forEach(x=>{if(x!==zone)x.classList.remove('pdover')});
  if(zone!==d.over){clearTimeout(d.ht);d.over=zone;d.ht=0}
  if(!zone)return;
  if(zone.classList.contains('plout')){d.to={folder:'',at:null};return}
  if(!zone.classList.contains('plfolder')){pdPut(zone,'');return}
  zone.classList.add('pdover');
  const list=zone.querySelector('.plin'), fid=zone.getAttribute('data-folder');
  if(!list.hidden){pdPut(list,fid);return}
  d.to={folder:fid,at:null};
  if(!d.ht)d.ht=setTimeout(function(){if(PD!==d||d.over!==zone)return;list.hidden=false;d.opened=fid;pdPlace()},PD_OPEN);
}
function pdPut(list,fid){
  const d=PD, rows=[].filter.call(list.children,x=>x!==d.el&&x.hasAttribute('data-item'));
  if(planSort()!=='manual'){d.to={folder:fid,at:null};return}
  const i=rows.findIndex(x=>{const r=x.getBoundingClientRect();return d.cy<r.top+r.height/2});
  if(i>=0){if(d.el.nextSibling!==rows[i])list.insertBefore(d.el,rows[i])}
  else if(rows.length){const l=rows[rows.length-1];if(l.nextSibling!==d.el)list.insertBefore(d.el,l.nextSibling)}
  else if(d.el.parentNode!==list)list.insertBefore(d.el,list.firstChild);
  d.to={folder:fid,at:i<0?rows.length:i};
}
function pdTick(){
  const d=PD; if(!d||!d.live)return;
  const bar=document.querySelector('#tabbar'), r=bar&&bar.getBoundingClientRect(), low=r&&r.top>window.innerHeight/2?r.top:window.innerHeight;
  const by=d.cy<PD_EDGE?-PD_STEP:d.cy>low-PD_EDGE?PD_STEP:0;
  if(by){const y=window.scrollY;window.scrollBy(0,by);if(window.scrollY!==y)pdPlace()}
  requestAnimationFrame(pdTick);
}
function pdMove(ev){
  const d=PD; if(!d||ev.pointerId!==d.id)return;
  d.cx=ev.clientX;d.cy=ev.clientY;
  if(!d.live){
    const far=Math.hypot(ev.clientX-d.x,ev.clientY-d.y);
    if(d.mouse){if(far>PD_MOUSE)pdLift()}
    else if(far>PD_SLOP)pdEnd(false);
    return;
  }
  ev.preventDefault();pdPlace();
}
function pdEnd(commit){
  const d=PD; if(!d)return; PD=null; clearTimeout(d.t);clearTimeout(d.ht);
  if(!d.live)return;
  d.ghost.remove();document.body.classList.remove('pdon','pdf','pdw','pdm');
  /* The tap that ends a drag is not a tap on what is under it. */
  const eat=function(e){e.stopPropagation();e.preventDefault()};
  document.addEventListener('click',eat,true); setTimeout(function(){document.removeEventListener('click',eat,true)},commit?60:350);
  /* The page is put back as it was drawn: the redraw compares with that. */
  const here=d.el.isConnected;
  d.el.classList.remove('pdhole');
  pdQ('.pdover').forEach(x=>x.classList.remove('pdover'));
  if(d.shut)d.shut.forEach(x=>{x[0].hidden=x[1]});
  if(here&&d.was.isConnected)d.was.insertBefore(d.el,d.next&&d.next.parentNode===d.was?d.next:null);
  if(d.opened){const l=pdQ('.plfolder[data-folder="'+d.opened+'"] .plin')[0];if(l)l.hidden=true}
  if(!commit||!here||!d.to){if(BGOWED)renderBg();return}
  if(d.folder)pdDropFolder(d.el.getAttribute('data-folder'),d.to.at);
  else pdDrop(d.el.getAttribute('data-item'),d.to.folder,d.to.at,d.opened);
}
function pdDrawn(sel){
  const y=window.scrollY; render(); window.scrollTo(0,y);
  return document.querySelector(sel);
}
/* Filed where it was dropped, with the way back. `at` null: that folder, at its end. */
function pdDrop(id,fid,at,opened){
  const was=planSpot(id), f=fid?planFolderById(fid):null, to=f?f.id:'';
  if(was.folder===to&&(at==null||at===was.at)){if(BGOWED)renderBg();return}
  if(opened&&opened===to)planFolderShut(to,false);      // it was opened to put something into it: it stays open
  planPut(id,to,at);
  const el=pdDrawn('#plgroups [data-item="'+id+'"]');
  if(was.folder!==to)planMoved(id,was,f);
  else toast(t('plans.placed'),{kind:'ok',action:{label:t('plans.undo'),fn:function(){planPut(id,was.folder,was.at);render()}}});
  pdToastClear(el||document.querySelector('#plgroups [data-folder="'+to+'"] .plfhead'));
}
function pdDropFolder(id,at){
  const from=planFolders().findIndex(f=>f.id===id);
  if(from<0||from===at){if(BGOWED)renderBg();return}
  planFolderReorder(from,at);
  const el=pdDrawn('#plgroups .plfolder[data-folder="'+id+'"]');
  toast(t('plans.placed'),{kind:'ok',action:{label:t('plans.undo'),fn:function(){planFolderReorder(planFolders().findIndex(f=>f.id===id),from);render()}}});
  pdToastClear(el&&el.querySelector('.plfhead'));
}
/* The message never lies over what was just put down: it stands above it instead. */
function pdToastClear(el){
  const i=document.getElementById('island'); if(!i||!el)return;
  const a=i.offsetTop, h=i.offsetHeight, r=el.getBoundingClientRect();
  if(r.bottom<=a||r.top>=a+h)return;
  i.style.bottom=(window.innerHeight-r.top+12)+'px';
}
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('pointerdown',pdDown,{passive:true});
  document.addEventListener('pointermove',pdMove,{passive:false});
  document.addEventListener('pointerup',function(){pdEnd(true)});
  document.addEventListener('pointercancel',function(){pdEnd(false)});
  /* While something is lifted the page must not scroll under the finger. */
  document.addEventListener('touchmove',function(e){if(pdHolds())e.preventDefault()},{passive:false});
  document.addEventListener('contextmenu',function(e){if(PD)e.preventDefault()});
  document.addEventListener('dragstart',function(e){if(PD)e.preventDefault()});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&pdHolds()){e.stopPropagation();pdEnd(false)}},true);
}
