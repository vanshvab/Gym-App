/* OVERHUMAN — hold a programme and drag it: into another folder, or to
   another place in its own.

   ui/drag-sort.js reorders the rows of ONE list. A programme has to cross
   lists — from one folder into another, into a folder that is folded shut or
   still empty, out to "no folder" — so this is its own small gesture, for
   the "My programs" screen only.

   Hold a row still for a moment and it lifts. While it is dragged, the place
   it would land is marked: a line above or below a row, or a ring around a
   folder that would take it at its end. Let go and planDragDrop() files it
   (domain/plan-folders.js, planPlace). A move before the hold is a scroll,
   as everywhere; near the top or bottom edge the page scrolls by itself.

   Dragging is never the only way: "Move to…" and "Reorder" in a programme's
   own sheet do the same without a hold. */
const PD_HOLD=380, PD_SLOP=8, PD_EDGE=72, PD_STEP=14;
let PD=null;
function pdDown(ev){
  if(ev.button>0||PD)return;
  const row=ev.target.closest&&ev.target.closest('#plgroups .plrow[data-plan]');
  if(!row)return;
  PD={row,id:ev.pointerId,x:ev.clientX,y:ev.clientY,sy:window.scrollY,live:false,drop:null,t:setTimeout(pdLift,PD_HOLD)};
}
function pdLift(){
  const d=PD; if(!d)return;
  d.live=true;
  d.row.classList.add('pdlift');
  haptic('tap');
}
function pdClear(){
  [].forEach.call(document.querySelectorAll('.pdbefore,.pdafter,.pdzone,.pdinto'),function(e){e.classList.remove('pdbefore','pdafter','pdzone','pdinto')});
}
/* Where the finger is: the group under it (or the nearest), and the row of
   that group the programme would stand before — null for the group's end. */
function pdTarget(y){
  const d=PD, zones=[].slice.call(document.querySelectorAll('#plgroups [data-dropf]'));
  if(!zones.length)return null;
  let zone=null, best=Infinity;
  zones.forEach(function(z){const r=z.getBoundingClientRect(), gap=y<r.top?r.top-y:y>r.bottom?y-r.bottom:0;if(gap<best){best=gap;zone=z}});
  const rows=[].filter.call(zone.querySelectorAll('.plrow[data-plan]'),function(r){return r!==d.row});
  let before=null;
  for(let i=0;i<rows.length;i++){const r=rows[i].getBoundingClientRect();if(y<r.top+r.height/2){before=rows[i];break}}
  return{zone:zone,folder:zone.getAttribute('data-dropf')||'',before:before,last:rows.length?rows[rows.length-1]:null};
}
function pdMove(ev){
  const d=PD; if(!d||ev.pointerId!==d.id)return;
  if(!d.live){if(Math.abs(ev.clientY-d.y)>PD_SLOP||Math.abs(ev.clientX-d.x)>PD_SLOP)pdEnd(false);return}
  ev.preventDefault();
  /* Near an edge the page moves under the finger, so the row's offset is
     measured in the page, not in the window. */
  const bar=document.querySelector('#tabbar'), low=window.innerHeight-(bar?bar.getBoundingClientRect().height:0);
  if(ev.clientY<PD_EDGE)window.scrollBy(0,-PD_STEP); else if(ev.clientY>low-PD_EDGE)window.scrollBy(0,PD_STEP);
  d.row.style.transform='translateY('+((ev.clientY+window.scrollY)-(d.y+d.sy))+'px) scale(1.02)';
  const tg=pdTarget(ev.clientY);
  pdClear();
  d.drop=tg?{folder:tg.folder,before:tg.before?tg.before.getAttribute('data-plan'):null}:null;
  if(!tg)return;
  tg.zone.classList.add('pdzone');
  if(tg.before)tg.before.classList.add('pdbefore');
  else if(tg.last)tg.last.classList.add('pdafter');
  else tg.zone.classList.add('pdinto');
}
function pdEnd(commit){
  const d=PD; if(!d)return; PD=null; clearTimeout(d.t);
  if(!d.live)return;
  d.row.style.transform='';d.row.classList.remove('pdlift');
  pdClear();
  /* The tap that ends a drag is not a tap on the row. */
  const eat=function(e){e.stopPropagation();e.preventDefault()};
  document.addEventListener('click',eat,true); setTimeout(function(){document.removeEventListener('click',eat,true)},350);
  if(commit&&d.drop)planDragDrop(d.row.getAttribute('data-plan'),d.drop.folder,d.drop.before);
}
/* File the programme where it was dropped. Sorted by hand, the place counts;
   sorted by date or name, only the folder does — the order is the sort's. */
function planDragDrop(id,folderId,beforeId){
  const m=ST.mesos.find(function(x){return x.id===id}); if(!m)return;
  const was=planFolderOf(m), f=folderId?planFolderById(folderId):null, to=f?f.id:'';
  if(planSort()==='manual')planPlace(m,to,beforeId); else if(was!==to)planMove(m,to); else return;
  render();
  if(was!==to)toast(f?t('plans.moved',{name:f.name}):t('plans.movedOut'));
}
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('pointerdown',pdDown,{passive:true});
  document.addEventListener('pointermove',pdMove,{passive:false});
  document.addEventListener('pointerup',function(){pdEnd(true)});
  document.addEventListener('pointercancel',function(){pdEnd(false)});
  /* While a row is lifted the page must not scroll under the finger. */
  document.addEventListener('touchmove',function(e){if(PD&&PD.live)e.preventDefault()},{passive:false});
  document.addEventListener('contextmenu',function(e){if(PD)e.preventDefault()});
}
