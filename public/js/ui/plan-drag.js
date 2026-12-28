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

   Hold still for a moment and it lifts: it flies under the finger at its own size, its words as they were, and its
   place stays an empty gap (the rules and the shared pieces: ui/drag-sort.js). In its own list the others make room and
   the gap, outlined, is where it lands; a folder that would take it is outlined and says "Drop here", and the card then
   rides just above the finger, so the folder can be read. Let go and it glides there, and planDragDrop() files it
   (domain/plan-folders.js, planPlace); let go elsewhere, or a touch taken away by the phone, and it glides back. A move
   before the hold is a scroll or, right to left on a row, the delete (ui/swipe-row.js). Near the top or bottom edge the
   page, or the open folder's card, scrolls by itself, near the side edges the row of folders does.

   Everything is measured once, when it lifts; the page and the row of folders move by their scroll alone after that.

   Dragging is never the only way: "Move to…" and "Reorder" in a programme's
   own sheet and in a folder's menu do the same without a hold. */
const PD_HOLD=380, PD_SLOP=8, PD_EDGE=72, PD_SIDE=36, PD_NEAR=56, PD_OVER=12;
let PD=null;
function pdDown(ev){
  if(ev.button>0||PD||!ev.isPrimary)return;
  dragLanded();
  const el=ev.target.closest&&ev.target.closest('#plgroups .plrow[data-plan],#plfo .plrow[data-plan],#plfolders .plft');
  if(!el||typeof SHEET!=='undefined'&&SHEET)return;
  PD={el,tile:el.classList.contains('plft'),id:ev.pointerId,x:ev.clientX,y:ev.clientY,cx:ev.clientX,cy:ev.clientY,live:false,drop:null,t:setTimeout(pdLift,PD_HOLD)};
}
const pdTiles=()=>[].slice.call(document.querySelectorAll('#plfolders .plft'));
const pdBox=e=>{const r=e.getBoundingClientRect();return{e:e,x:r.left,y:r.top,w:r.width,h:r.height}};
/* What flies: the same element at the same size, over everything. */
function pdCopy(el,r,tile){
  const f=el.cloneNode(true), cs=getComputedStyle(el);
  ['id','onclick','data-plan','data-folder','data-dropf','data-del','data-st'].forEach(function(a){f.removeAttribute(a)});
  f.querySelectorAll('[id]').forEach(function(e){e.removeAttribute('id')});
  f.querySelectorAll('img').forEach(function(i){i.loading='eager';i.decoding='sync'});
  f.setAttribute('aria-hidden','true');f.tabIndex=-1;
  f.classList.add('plfly');
  /* The line under a row is not lifted with it, its pixel is: the words stay where they were in the box. */
  f.style.cssText='left:0;top:0;width:'+r.w+'px;height:'+r.h+'px;border-bottom:'+cs.borderBottomWidth+' solid transparent;transform:translate('+r.x+'px,'+r.y+'px)';
  /* The six dots are only on what is held (Ivan, 25 Dec: «сховані по дефолту»), and only where no word is. */
  if(!tile){
    let end=0; const g=document.createRange();
    el.querySelectorAll('.k-label,.k-sub').forEach(function(e){g.selectNodeContents(e);[].forEach.call(g.getClientRects(),function(q){end=Math.max(end,q.right)})});
    if(end<=r.x+r.w-40)f.insertAdjacentHTML('beforeend','<span class="plgrab">'+icon('drag',20)+'</span>');
  }
  return f;
}
function pdLift(){
  const d=PD; if(!d)return;
  if(!d.el.isConnected){PD=null;return}
  const fo=d.el.closest('#plfo'), strip=document.getElementById('plfolders'), r=d.r=pdBox(d.el);
  d.live=true;d.calm=dragCalm();d.sc=dragScroller(d.el);
  /* An open folder hides the row of folders under its veil: nothing is let go there unseen. */
  if(strip&&!fo){d.strip=pdBox(strip);d.sx=strip.scrollLeft;d.sxMax=strip.scrollWidth-strip.clientWidth;d.tiles=pdTiles().map(pdBox)}else d.tiles=[];
  if(d.tile){d.n=d.tiles.map(q=>q.e);d.from=d.n.indexOf(d.el);d.at=d.tiles.map(q=>q.x);d.len=d.tiles.map(q=>q.w)}
  else{
    const zone=document.querySelector(fo?'#plfo .plgroup[data-dropf]':'.plgroup[data-dropf]'), rows=zone&&[].slice.call(zone.querySelectorAll('.plrow[data-plan]')).map(pdBox);
    if(rows){
      d.zone=pdBox(zone);d.rows=rows;d.zf=zone.getAttribute('data-dropf')||'';d.hand=planSort()==='manual';
      const i=rows.findIndex(q=>q.e===d.el);
      if(i>=0){d.from=i;d.n=rows.map(q=>q.e);d.at=rows.map(q=>q.y);d.len=rows.map(q=>q.h)}
    }
    if(fo&&d.zf){d.out=document.createElement('div');d.out.className='plout';d.out.textContent=t('plans.noFolder');fo.appendChild(d.out);d.outAt=pdBox(d.out)}
  }
  d.to=d.from;
  /* Where it may be on the screen: the page's own side margin, under the status bar and "No folder", over the tab bar. */
  const top=Math.max(8,parseFloat(getComputedStyle(document.body,'::before').height)||0), bar=document.querySelector('#tabbar');
  d.x0=DRAG_SIDE;d.x1=window.innerWidth-DRAG_SIDE-r.w;
  d.y0=d.outAt?d.outAt.y+d.outAt.h+8:top;
  d.y1=(!fo&&bar&&bar.offsetHeight?bar.getBoundingClientRect().top-8:window.innerHeight-DRAG_SIDE)-r.h;
  if(d.strip)d.near=Math.max(1,Math.min(PD_NEAR,d.y>d.strip.y+d.strip.h?d.y-d.strip.y-d.strip.h:d.strip.y-d.y));
  d.gx=d.x-r.x;d.gy=d.y-r.y;
  const f=d.fly=pdCopy(d.el,r,d.tile);
  /* An open folder stands on the body, over the page (screen-plans.js): what flies goes where the row is. */
  (d.el.closest('.plv')||document.body).appendChild(f);
  d.el.classList.add('pdlift');
  if(d.n&&d.from>=0)d.n.forEach(function(e){e.classList.add('pdmove')});
  haptic('tap');
  dragLoop(d,pdDraw);
}
/* One frame: scroll, then where it is, then what it is over. */
function pdDraw(ms){
  const d=PD; if(!d||!d.live)return;
  if(!d.el.isConnected){pdEnd(false);return}
  const strip=d.strip&&d.strip.e, y0=dragScrollAt(d.sc), x0=strip?strip.scrollLeft:0;
  const y1=d.tile||d.drop&&d.drop.at===d.out&&d.out?y0:dragScrollOn(d.sc,y0,d.cy,ms,true,true), sy=y1-d.sc.y0;
  let x1=x0; const s=d.strip&&{top:d.strip.y-sy,bottom:d.strip.y+d.strip.h-sy};
  if(s&&d.cy>s.top&&d.cy<s.bottom){
    const v=d.cx<PD_SIDE?-1:d.cx>window.innerWidth-PD_SIDE?1:0;
    if(dragPulls(d.strip,d.cx,v)&&v){d.rest=(d.rest||0)+v*DRAG_SPEED/2*ms;const st=Math.trunc(d.rest);d.rest-=st;x1=dragClamp(x0+st,0,d.sxMax);if(x1!==x0)strip.scrollLeft=x1}else d.rest=0;
  }
  const sx=x1-(d.sx||0);
  /* The finger moves it one to one; nearing the row of folders it rises to stand over the finger, out of the way of
     the folder's name. */
  let y=d.cy-d.gy;
  if(s&&!d.tile){const away=d.cy>s.bottom?d.cy-s.bottom:d.cy<s.top?s.top-d.cy:0, k=1-Math.min(1,away/d.near);y-=k*Math.max(0,d.r.h+PD_OVER-d.gy)}
  let x=dragClamp(d.cx-d.gx,d.x0,d.x1); y=dragClamp(y,d.y0,d.y1);
  if(d.ex==null){d.ex=d.r.x-x;d.ey=d.r.y-y}
  const k=dragEase(d,ms); x+=d.ex*k;y+=d.ey*k;
  if(x!==d.px||y!==d.py){d.px=x;d.py=y;d.fly.style.transform='translate('+x+'px,'+y+'px)'}
  pdAim(sx,sy,s);
}
/* What it is over, kept in d.drop; drawn only when that changes. */
function pdAim(sx,sy,s){
  const d=PD, x=d.cx, y=d.cy, inn=q=>x>=q.x&&x<=q.x+q.w&&y>=q.y&&y<=q.y+q.h;
  let drop=null, to=d.from, line=null;
  if(d.tile){
    if(s&&y>=s.top-PD_EDGE&&y<=s.bottom+PD_EDGE){to=dragTo(d.at,d.len,d.from,d.cx-d.gx+sx);drop={tile:d.n[to].getAttribute('data-folder'),slot:true}}
  }else{
    const f=d.tiles.find(q=>inn({x:q.x-sx,y:q.y-sy,w:q.w,h:q.h}));
    if(d.outAt&&inn(d.outAt))drop={folder:'',before:null,at:d.out};
    else if(f)drop={folder:f.e.getAttribute('data-folder'),before:null,at:f.e};
    else if(d.zone&&y>=d.zone.y-sy&&y<=d.zone.y+d.zone.h-sy+PD_EDGE){
      if(d.n){if(d.hand){to=dragTo(d.at,d.len,d.from,d.cy-d.gy+sy);const l=d.n.filter(e=>e!==d.el);drop={folder:d.zf,before:l[to]?l[to].getAttribute('data-plan'):null,slot:true}}}
      else if(d.hand||planFolderOf(ST.mesos.find(m=>m.id===d.el.getAttribute('data-plan')))!==d.zf){   // the one that is on: it stays above, a line says where
        const b=d.rows.find(q=>y<q.y+q.h/2-sy), last=d.rows[d.rows.length-1];
        line=b?[b.e,'pdbefore']:last?[last.e,'pdafter']:null;drop={folder:d.zf,before:b?b.e.getAttribute('data-plan'):null};
      }
    }
  }
  const was=d.drop, mark=drop&&drop.at||null, had=was&&was.at||null, ln=line?line[0]:null;
  d.drop=drop;
  if(mark!==had){if(had)had.classList.remove('pdinto');if(mark){mark.classList.add('pdinto');haptic('tap')}}
  if(ln!==(d.line&&d.line[0])||line&&line[1]!==d.line[1]){if(d.line)d.line[0].classList.remove(d.line[1]);if(line)line[0].classList.add(line[1]);d.line=line}
  if(d.from>=0&&d.n){
    const slot=!!(drop&&drop.slot); if(slot!==d.slot){d.slot=slot;d.el.classList.toggle('pdslot',slot)}
    if(to!==d.to){d.to=to;pdRoom(to);haptic('tap')}
  }
}
/* The others make room, and the gap goes to where it would land. */
function pdRoom(to){
  const d=PD, o=dragSlots(d.at,d.len,d.from,to), ax=d.tile?'X':'Y';
  d.off=o;d.n.forEach(function(e,i){e.style.transform=o[i]?'translate'+ax+'('+o[i]+'px)':''});
}
function pdMove(ev){
  const d=PD; if(!d||ev.pointerId!==d.id)return;
  if(!d.live){if(Math.abs(ev.clientY-d.y)>PD_SLOP||Math.abs(ev.clientX-d.x)>PD_SLOP)pdEnd(false);return}
  ev.preventDefault();ev.stopPropagation();      // a row that is lifted is not being swiped (swipe-row.js)
  d.cx=ev.clientX;d.cy=ev.clientY;
}
/* A row leaves for a folder: the list closes over its place and what stands under it comes up with it. */
function pdClose(d){
  const h=(d.at[d.from+1]!=null?d.at[d.from+1]-d.at[d.from]:d.len[d.from]), list=d.el.parentElement, card=d.el.closest('.plfo-card');
  if(d.n.length<2||d.calm)return;
  const up='translateY('+(-h)+'px)', all=[].slice.call(list.children), clip=function(e){const r=getComputedStyle(e).borderTopLeftRadius;e.style.clipPath='inset(0 0 0 0 round '+r+')';void e.offsetWidth;e.style.transition='clip-path '+DRAG_MS+'ms '+DRAG_EASE+',transform '+DRAG_MS+'ms '+DRAG_EASE;e.style.clipPath='inset(0 0 '+h+'px 0 round '+r+')';d.shut.push(e)};
  const slide=function(e){e.style.transition='transform '+DRAG_MS+'ms '+DRAG_EASE;e.style.transform=up;d.shut.push(e)};
  d.shut=[];clip(list);all.slice(all.indexOf(d.el)+1).forEach(slide);
  if(card){if(card.scrollHeight<=card.clientHeight+1){clip(card);card.style.transform='translateY('+h/2+'px)'}return}
  const kids=[].slice.call(document.getElementById('plgroups').children), z=kids.indexOf(d.zone.e); if(z>=0)kids.slice(z+1).forEach(slide);
}
function pdEnd(commit){
  const d=PD; if(!d)return; clearTimeout(d.t);
  if(!d.live){PD=null;return}
  cancelAnimationFrame(d.raf);
  if(commit&&d.el.isConnected)pdDraw(0);           // the last place of the finger, when no frame came after it
  PD=null; dragEat();
  if(!commit&&d.drop&&d.drop.at)d.drop.at.classList.remove('pdinto');
  const drop=commit?d.drop:null, f=d.fly, at=drop&&drop.at, sy=dragScrollAt(d.sc)-d.sc.y0, sx=d.strip?d.strip.e.scrollLeft-d.sx:0;
  f.classList.add('land');
  if(!(drop&&drop.slot)&&d.off){d.n.forEach(function(e){e.style.transform=''});d.off=null}
  if(at){                                          // the card goes into the folder that takes it
    const q=d.outAt&&at===d.out?d.outAt:(function(b){return{x:b.x-sx,y:b.y-sy,w:b.w,h:b.h}})(d.tiles.find(b=>b.e===at));
    f.classList.add('in');f.style.transform='translate('+(q.x+q.w/2-d.r.w/2)+'px,'+(q.y+q.h/2-d.r.h/2)+'px) scale(.3)';
    if(d.n)pdClose(d);
  }else{                                           // into the gap: the new one, or its own
    const o=d.off?d.off[d.from]:0;
    f.style.transform='translate('+(d.r.x+(d.tile?o-sx:0))+'px,'+(d.r.y+(d.tile?0:o)-sy)+'px)';
  }
  dragLand(function(){
    const clean=function(){
      f.remove();if(d.out)d.out.remove();
      if(d.line)d.line[0].classList.remove(d.line[1]);if(at)at.classList.remove('pdinto');
      (d.shut||[]).concat(d.n||[]).forEach(function(e){e.style.transition='none';e.style.transform='';e.style.clipPath='';e.classList.remove('pdmove')});
      d.el.classList.remove('pdlift','pdslot');
      requestAnimationFrame(function(){(d.shut||[]).concat(d.n||[]).forEach(function(e){e.style.transition=''})});
    };
    const go=!drop||!d.el.isConnected?null:d.tile?function(){return planTileDrop(d.el.getAttribute('data-folder'),drop.tile)}:
      function(){return planDragDrop(d.el.getAttribute('data-plan'),drop.folder,drop.before)};
    if(!go||d.off==null&&drop.slot){clean();return}
    dragRedraw(function(){if(!go()||d.el.isConnected)clean();else{f.remove();if(d.out)d.out.remove()}});
  });
}
/* A folder takes the place of another. By id: a gym chosen above may hide some of them. */
function planTileDrop(id,at){
  const all=planFolders().map(function(f){return f.id}), from=all.indexOf(id), to=all.indexOf(at);
  if(from<0||to<0||from===to)return false;
  planFolderReorder(from,to);render();return true;
}
/* File the programme where it was dropped. Sorted by hand, the place counts;
   sorted by date or name, only the folder does — the order is the sort's. */
function planDragDrop(id,folderId,beforeId){
  const m=ST.mesos.find(function(x){return x.id===id}); if(!m)return false;
  const was=planFolderOf(m), f=folderId?planFolderById(folderId):null, to=f?f.id:'';
  if(planSort()==='manual')planPlace(m,to,beforeId); else if(was!==to)planMove(m,to); else return false;
  viewSet('plans.dragged',true);render();
  if(was!==to)toast(f?t('plans.moved',{name:f.name}):t('plans.movedOut'));
  return true;
}
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('pointerdown',pdDown,{passive:true});
  /* On the window, before the swipe of a row hears it (it listens on the document). */
  window.addEventListener('pointermove',pdMove,{passive:false,capture:true});
  document.addEventListener('pointerup',function(e){if(PD&&e.pointerId===PD.id)pdEnd(true)});
  document.addEventListener('pointercancel',function(e){if(PD&&e.pointerId===PD.id)pdEnd(false)});
  /* While something is lifted the page must not scroll under the finger. */
  document.addEventListener('touchmove',function(e){if(PD&&PD.live&&e.cancelable)e.preventDefault()},{passive:false});
  document.addEventListener('contextmenu',function(e){if(PD)e.preventDefault()});
}
