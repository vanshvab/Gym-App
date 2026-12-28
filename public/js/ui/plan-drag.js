/* OVERHUMAN — "My programs": hold a programme or a folder and drag it.

   ui/drag-sort.js reorders the rows of ONE list. Here a programme has to
   cross into a folder's tile and out of the open one, and the tiles stand in
   a row that scrolls sideways, so this is its own small gesture, for this
   screen only (Ivan, 24 Dec: «затиск елемента і перетягнення це замінити
   місцями або перетягнення в папку»).

     a programme   over a folder's tile: into it, at its end; between the rows
                   of the list: there; over "No folder", which stands at the
                   top while a folder is open: out of the folder
     a folder      over the row of folders: the others make room for it

   Hold still for a moment and it lifts: a copy flies under the finger. Let go
   and planDragDrop() files it (domain/plan-folders.js, planPlace). A move
   before the hold is a scroll or, right to left on a row, the delete
   (ui/swipe-row.js). Near the top or bottom edge the page scrolls by itself,
   near the side edges the row of folders does.

   Dragging is never the only way: "Move to…" and "Reorder" in a programme's
   own sheet and in a folder's menu do the same without a hold. */
const PD_HOLD=380, PD_SLOP=8, PD_EDGE=72, PD_STEP=14, PD_SIDE=36, PD_CARD=280;
let PD=null;
function pdDown(ev){
  if(ev.button>0||PD||!ev.isPrimary)return;
  const el=ev.target.closest&&ev.target.closest('#plgroups .plrow[data-plan],#plfo .plrow[data-plan],#plfolders .plft');
  if(!el||typeof SHEET!=='undefined'&&SHEET)return;
  PD={el,tile:el.classList.contains('plft'),id:ev.pointerId,x:ev.clientX,y:ev.clientY,cx:ev.clientX,cy:ev.clientY,live:false,drop:null,t:setTimeout(pdLift,PD_HOLD)};
}
const pdTiles=()=>[].slice.call(document.querySelectorAll('#plfolders .plft'));
function pdLift(){
  const d=PD; if(!d)return;
  const r=d.el.getBoundingClientRect(), f=d.el.cloneNode(true);
  d.live=true;d.r=r;
  ['id','onclick','data-plan','data-folder','data-dropf','data-del','data-st'].forEach(function(a){f.removeAttribute(a)});
  f.setAttribute('aria-hidden','true');f.tabIndex=-1;
  f.classList.add('plfly');
  /* The six dots are only on what is held (Ivan, 25 Dec: «сховані по дефолту»). */
  if(!d.tile)f.insertAdjacentHTML('beforeend','<span class="plgrab">'+icon('drag',20)+'</span>');
  /* A row flies as a shorter card, so the tiles stay in sight beside it. */
  d.w=d.tile?r.width:Math.min(r.width,PD_CARD);d.gx=d.tile?d.x-r.left:Math.min(d.x-r.left,d.w-40);
  f.style.cssText='left:0;top:0;width:'+d.w+'px;height:'+r.height+'px';
  /* An open folder stands on the body, over the page (screen-plans.js): what flies goes where the row is. */
  const at=d.el.closest('.plv')||document.body; at.appendChild(f); d.fly=f;
  d.el.classList.add('pdlift');
  if(d.tile)document.getElementById('plfolders').classList.add('pdsort');
  else if(document.querySelector('.plfolder .plrow[data-plan="'+d.el.getAttribute('data-plan')+'"]')&&d.el.closest('.plfolder')){
    d.out=document.createElement('div');d.out.className='plout';d.out.textContent=t('plans.noFolder');at.appendChild(d.out);
  }
  d.scroll=setInterval(pdScroll,16);
  haptic('tap');pdAt();
}
function pdClear(){
  [].forEach.call(document.querySelectorAll('.pdbefore,.pdafter,.pdinto'),function(e){e.classList.remove('pdbefore','pdafter','pdinto')});
}
const pdIn=(r,x,y)=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
/* The copy under the finger, never past the sides of the screen. */
function pdFly(top){
  const d=PD, x=Math.max(8,Math.min(window.innerWidth-d.w-8,d.cx-d.gx));
  d.fly.style.transform='translate('+x+'px,'+top+'px)';
}
/* Where the finger is, marked on the screen and kept in d.drop. */
function pdAt(){
  const d=PD, x=d.cx, y=d.cy;
  pdClear();
  const was=d.drop;d.drop=null;
  if(d.tile){pdFly(y-d.y+d.r.top);pdTileAt(x,y);return}
  if(d.out&&pdIn(d.out.getBoundingClientRect(),x,y)){d.out.classList.add('pdinto');d.drop={folder:'',before:null,at:d.out}}
  const tile=!d.drop&&pdTiles().find(function(e){return pdIn(e.getBoundingClientRect(),x,y)});
  if(tile){tile.classList.add('pdinto');d.drop={folder:tile.getAttribute('data-folder'),before:null,at:tile}}
  /* Over a folder the card hangs under it, so its name and "Drop here" can be read. */
  d.fly.classList.toggle('over',!!(tile||was&&was.at));
  pdFly(tile?Math.max(y-d.y+d.r.top,tile.getBoundingClientRect().bottom+4):y-d.y+d.r.top);
  const zone=!d.drop&&(document.querySelector('#plfo .plgroup[data-dropf]')||document.querySelector('.plgroup[data-dropf]'));
  if(zone){
    const r=zone.getBoundingClientRect();
    if(y>=r.top&&y<=r.bottom+PD_EDGE){
      const rows=[].filter.call(zone.querySelectorAll('.plrow[data-plan]'),function(e){return e!==d.el});
      const b=rows.find(function(e){const q=e.getBoundingClientRect();return y<q.top+q.height/2}), last=rows[rows.length-1];
      if(b)b.classList.add('pdbefore'); else if(last)last.classList.add('pdafter');
      d.drop={folder:zone.getAttribute('data-dropf')||'',before:b?b.getAttribute('data-plan'):null};
    }
  }
  if(d.drop&&d.drop.at&&(!was||was.at!==d.drop.at))haptic('tap');
}
/* A folder: its new place is how many of the others have their middle to the left of the finger. */
function pdTileAt(x,y){
  const d=PD, all=pdTiles(), strip=document.getElementById('plfolders'); if(!strip)return;
  const s=strip.getBoundingClientRect(), from=all.indexOf(d.el), step=d.r.width+parseFloat(getComputedStyle(strip).columnGap||0);
  if(y<s.top-PD_EDGE||y>s.bottom+PD_EDGE){all.forEach(function(e){e.style.transform=''});return}
  let to=0; all.forEach(function(e,i){if(i!==from&&s.left+e.offsetLeft-strip.offsetLeft-strip.scrollLeft+d.r.width/2<x)to++});
  all.forEach(function(e,i){if(e===d.el)return;const m=from<to&&i>from&&i<=to?-step:from>to&&i<from&&i>=to?step:0;e.style.transform=m?'translateX('+m+'px)':''});
  d.el.style.transform=to!==from?'translateX('+(to-from)*step+'px)':'';
  if(d.to!=null&&d.to!==to)haptic('tap');
  d.to=to;d.drop={tile:all[to].getAttribute('data-folder')};
}
/* Near an edge, what is under the finger moves on. */
function pdScroll(){
  const d=PD; if(!d||!d.live)return;
  if(!document.contains(d.el)){pdEnd(false);return}
  const strip=document.getElementById('plfolders'), s=strip&&strip.getBoundingClientRect(), x0=strip?strip.scrollLeft:0, y0=window.scrollY;
  if(s&&d.cy>s.top&&d.cy<s.bottom){
    if(d.cx<PD_SIDE)strip.scrollLeft-=PD_STEP/2; else if(d.cx>window.innerWidth-PD_SIDE)strip.scrollLeft+=PD_STEP/2;
  }
  if(!d.tile&&!(d.out&&d.drop&&d.drop.at===d.out)){
    const bar=document.querySelector('#tabbar'), low=window.innerHeight-(bar?bar.getBoundingClientRect().height:0);
    if(d.cy<PD_EDGE)window.scrollBy(0,-PD_STEP); else if(d.cy>low-PD_EDGE)window.scrollBy(0,PD_STEP);
  }
  if((strip?strip.scrollLeft:0)!==x0||window.scrollY!==y0)pdAt();
}
function pdMove(ev){
  const d=PD; if(!d||ev.pointerId!==d.id)return;
  if(!d.live){if(Math.abs(ev.clientY-d.y)>PD_SLOP||Math.abs(ev.clientX-d.x)>PD_SLOP)pdEnd(false);return}
  ev.preventDefault();ev.stopPropagation();      // a row that is lifted is not being swiped (swipe-row.js)
  d.cx=ev.clientX;d.cy=ev.clientY;pdAt();
}
function pdEnd(commit){
  const d=PD; if(!d)return; PD=null; clearTimeout(d.t);
  if(!d.live)return;
  clearInterval(d.scroll);pdClear();
  d.el.classList.remove('pdlift');
  pdTiles().forEach(function(e){e.style.transform=''});
  const strip=document.getElementById('plfolders'); if(strip)strip.classList.remove('pdsort');
  if(d.out)d.out.remove();
  /* The tap that ends a drag is not a tap on the row. */
  const eat=function(e){e.stopPropagation();e.preventDefault()};
  document.addEventListener('click',eat,true); setTimeout(function(){document.removeEventListener('click',eat,true)},350);
  const into=commit&&!d.tile&&d.drop&&d.drop.at&&d.drop.at.getBoundingClientRect(), f=d.fly;
  if(into){                                        // the card shrinks into the folder that takes it
    document.body.appendChild(f);f.classList.add('in');
    f.style.transform='translate('+(into.left+into.width/2-d.w/2)+'px,'+(into.top+into.height/2-d.r.height/2)+'px) scale(.3)';
    setTimeout(function(){f.remove()},180);
  }else f.remove();
  if(!commit||!d.drop)return;
  if(d.tile)planTileDrop(d.el.getAttribute('data-folder'),d.drop.tile);
  else planDragDrop(d.el.getAttribute('data-plan'),d.drop.folder,d.drop.before);
}
/* A folder takes the place of another. By id: a gym chosen above may hide some of them. */
function planTileDrop(id,at){
  const all=planFolders().map(function(f){return f.id}), from=all.indexOf(id), to=all.indexOf(at);
  if(from<0||to<0||from===to)return;
  planFolderReorder(from,to);render();
}
/* File the programme where it was dropped. Sorted by hand, the place counts;
   sorted by date or name, only the folder does — the order is the sort's. */
function planDragDrop(id,folderId,beforeId){
  const m=ST.mesos.find(function(x){return x.id===id}); if(!m)return;
  const was=planFolderOf(m), f=folderId?planFolderById(folderId):null, to=f?f.id:'';
  if(planSort()==='manual')planPlace(m,to,beforeId); else if(was!==to)planMove(m,to); else return;
  viewSet('plans.dragged',true);render();
  if(was!==to)toast(f?t('plans.moved',{name:f.name}):t('plans.movedOut'));
}
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('pointerdown',pdDown,{passive:true});
  /* On the window, before the swipe of a row hears it (it listens on the document). */
  window.addEventListener('pointermove',pdMove,{passive:false,capture:true});
  document.addEventListener('pointerup',function(){pdEnd(true)});
  document.addEventListener('pointercancel',function(){pdEnd(false)});
  /* While something is lifted the page must not scroll under the finger. */
  document.addEventListener('touchmove',function(e){if(PD&&PD.live)e.preventDefault()},{passive:false});
  document.addEventListener('contextmenu',function(e){if(PD)e.preventDefault()});
}
