/* OVERHUMAN — Health, the first tab of the new design (beta; redesign T09, ia.md § 2).

   A composition: it computes nothing and draws no block of its own except the
   day strip. Top to bottom: what today asks for (the strip), "time to measure"
   when it is, Recovery (the day's card; Patterns and How to improve as two rows
   that open them whole), then the body — weight, measurements, body fat,
   photos — and the reminders. The cycle is a tile of the strip and nothing else. Every block is the same function the
   old screens draw, in the same wrapper (.bodyscr), so it looks the same; uiBlocks owns the space
   between them
   (test/new-design.test.js compares each with its old place).

   Layer rule: files under domain/ and core/ never touch the DOM. */

function viewHealth(){
  const bs=(html,id)=>html?{cls:'bodyscr',id:id,html:html}:'';
  /* the optional blocks go through cardBlock (ui/card-edit.js): hidden ones are not drawn, and «Edit screen» at the
     page's end puts the screen in edit mode (Ivan chose the page's end on 21 Dec; see ui/card-edit.js) */
  const cb=(k,html,o)=>cardBlock(k,html,Object.assign({tab:'health'},o));
  return uiTitle(esc(t('nd.tabHealth')),{right:guideHelpBtn()})+uiBlocks([guideStartCard(),healthToday(),bs(cb('ms',bodyDue(),{dep:1}),'hdue'),
    cb('rec',recoverySection()),cb('rec',healthFolds(),{dep:1}),
    bs(bodyWeight(),'hweight'),bs(cb('ms',bodyTape(),{set:'cedMsSet()'}),'htape'),bs(cb('fat',bodyFat()),'hfat'),bs(cb('fat',bodyRecomp(),{dep:1})),bs(cb('bp',bodyPhotos()),'hphotos'),bs(cb('ms',bodyRemind(),{dep:1}),'hremind'),cedFoot('health')])+cedBar('health');
}

/* The day strip "Today" (Ivan, 20 Dec, variant C of the second round: «мені подобається варіант C,
   він дуже прикольний»). A row of small tiles you swipe sideways, about two and a third on screen:
   the icon alone at the top in its area's hue, the action word, one short line under it, and the
   ok tick in the corner once it is done. The whole tile is one button and runs its action - every
   one a function the app already has. Nothing vanishes once it is done (Ivan, 11 Dec): workout,
   food, weight and check-in are the four places the strip always had; the cycle,
   soreness, pain, how you slept and photos are the quick ways in that are otherwise a few taps deep.
   The order belongs to the person (Ivan, 20 Dec: «можливість налаштовувати порядок блоків,
   індивідуально під себе… затримати іконку і перетягнути її на то поле, яке тобі потрібно»):
   hold a tile, drag it, let go. Before anyone has, what is due today comes first and the rest
   follow HT_ORDER; once an order is set it is kept as it is and nothing jumps - a tile that falls
   due shows a small dot instead of moving. Every figure is read from the same functions the other
   tabs use. */
/* Tile ids are the tile's own, never a tab's (test/tabs-registry: only ui/tabs.js lists tab ids). */
const HT_ORDER=['workout','meals','weight','checkin','cycle','sore','pain','sleep','photos'];
function healthCells(){
  const cells=[], T=today();
  /* the workout: running, next to start, done, or a rest day */
  if(ST.draft){
    const min=Math.max(1,Math.round(elapsedSec(ST.draft.started,Date.now())/60));
    cells.push({k:'workout',pic:'timer',lb:t('nd.htResume'),sub:t('nd.htMin',{n:min}),onclick:'openLog()'});
  }else{
    const nx=healthNextDay(), m=ST.mesos.find(x=>x.active);
    if(nx&&illNow())cells.push({k:'workout',pic:'train',lb:t('nd.workout'),sub:t('ill.tile'),onclick:"setTab('train')"});
    else if(nx)cells.push({k:'workout',pic:'train',lb:t('nd.start'),sub:t('nd.htDay',{n:nx.i+1}),due:true,onclick:"startDay('"+safeId(nx.m.id)+"',"+nx.i+","+nx.w+")"});
    else if(m&&!mesoFinished(m)&&viewWeek(m)===mesoWeek(m)){
      const w=mesoWeek(m), i=weekRecDay(m,w).day, done=i!=null&&i>=0&&!!m.days[i]&&dayDone(m,w,i);
      cells.push({k:'workout',pic:'train',lb:t('nd.workout'),sub:t(done?'nd.dayDone':'nd.dayRest'),done:done,onclick:"setTab('train')"});
    }
  }
  /* food: what is left of the day's goal, or what is eaten when there is no goal; an action, the same flow as "+ Add food" */
  const g=dayTargets(T), tt=dayTotals(T), eaten=Math.round(tt.kcal||0);
  const had=Math.round(dayEaten(T).kcal||0);   // without what is only planned for later today (domain/food.js)
  let fs=had>0?t('nd.htEaten',{n:fmtNum(had)}):t('nd.htNothing');
  if(g&&g.kcal>0){const left=Math.round(g.kcal-eaten);fs=t(left<0?'nd.htOver':'nd.htLeft',{n:fmtNum(Math.abs(left))})}
  cells.push({k:'meals',pic:'food',lb:t('nd.htFood'),sub:fs,onclick:'addAt(null)'});
  /* weight: logged today, the change since the weigh-in before and its day, with a tick (audit TRK-9: the
     change says what it is measured from); today's number when there is none before; else the last one and its day */
  const bw=(ST.profile&&ST.profile.bw)||[], b0=bw[0], logged=!!(b0&&b0.date===T&&b0.kg!=null);
  const b1=bw[1], kg=n=>fmtNum(n,{maximumFractionDigits:1});
  const wd=x=>{const d=Math.round(x*10)/10;return(d>0?'+':d<0?'\u2212':'')+t('nd.htKg',{w:kg(Math.abs(d))})};
  cells.push({k:'weight',pic:'weight',lb:t('nd.weightT'),done:logged,onclick:'healthToWeight()',
    sub:logged?(b1&&b1.kg!=null?t('nd.htSince',{d:wd(b0.kg-b1.kg),date:fmtDate(b1.date)}):t('nd.htKgToday',{w:kg(b0.kg)})):
      b0&&b0.kg!=null?t('nd.htKgOn',{w:kg(b0.kg),d:fmtDate(b0.date)}):t('nd.weightNone')});
  /* the check-in: what is due in it by name (weight, tape, photos), or when the next one is. The tape's own tile
     went into it (Ivan, 22 Dec: measurements live inside Check-in); an order saved with it keeps every other place. */
  cells.push(Object.assign({k:'checkin',pic:'checkin',lb:t('nd.checkin'),onclick:"go('checkin')"},ckTile()));
  /* the cycle, only for someone who said she has one: Health's one way into it (Ivan, 23 Dec: «Лише в слайдері»),
     so it is not among the tiles «Edit screen» can hide (CARD_TILES, ui/card-edit.js) */
  if(typeof hasCycle==='function'&&hasCycle()){
    const s=typeof cyState==='function'?cyState():{kind:'none'};
    cells.push({k:'cycle',pic:'drop',lb:t('cycle.title'),onclick:"go('cycle')",
      sub:s.kind==='period'?t('cycle.rowPeriod',{n:s.day}):s.kind==='day'?t('nd.htCycDay',{n:s.day}):t(s.kind==='paused'?'cycle.pausedHead':'nd.htCycFirst')});
  }
  /* soreness and pain: how many places are marked now */
  const sore=typeof MUS_GROUPS!=='undefined'?[].concat.apply([],MUS_GROUPS.map(G=>G.mus)).filter(k=>{const s=soreNow(k);return s&&s.level>0}).length:0;
  cells.push({k:'sore',pic:'effort',lb:t('nd.htSore'),sub:sore?t('nd.htSoreN',{n:sore}):t('nd.htSoreMark'),onclick:'soreSheet(1)'});
  const areas=[...new Set(injuries().map(x=>x.area).filter(Boolean))];
  let painSub=t('nd.htPainWhere');
  if(areas.length===1)painSub=INJURY_AREAS[areas[0]]?.n||t('nd.htPainN',{n:1});
  if(areas.length>1)painSub=t('nd.htPainN',{n:areas.length});
  cells.push({k:'pain',pic:'warn',lb:t('nd.htPain'),sub:painSub,onclick:"go('myBody')"});
  /* how the night and the day were - the four questions, for whoever has not said "don't ask" */
  if(typeof asksWellbeing==='function'&&asksWellbeing()){
    const r=privDay(T), slept=!!(r&&r.sleep!=null);
    cells.push({k:'sleep',pic:'sleep',lb:t('nd.htSleep'),sub:t(slept?'nd.weightDone':'nd.htSlept'),done:slept,onclick:'feelSheet()'});
  }
  /* body photos: today's with a tick, or the day of the last */
  const ph=((ST.profile&&ST.profile.bp)||[]).filter(r=>r&&r.date&&Array.isArray(r.poses)&&r.poses.length).map(r=>r.date).sort().pop();
  cells.push({k:'photos',pic:'camera',lb:t('nd.htPhotos'),done:ph===T,onclick:"go('bpCam')",
    sub:ph===T?t('nd.weightDone'):ph?t('nd.htLast',{d:fmtDate(ph)}):t('nd.htPhotoFirst')});
  return htOrdered(cells);
}
/* The person's order, or none yet. A value in ST.settings, one answer synced whole (SYNC_PICKS). */
function htSaved(){const o=ST.settings&&ST.settings.todayOrder;return Array.isArray(o)&&o.length?o:null}
/* Every tile id in the order it stands, the hidden ones included: the saved order with any id it
   does not know at the end, or before anything is saved, what is due today first and then HT_ORDER. */
function htFull(cells){
  const s=htSaved();
  if(s)return s.filter(k=>HT_ORDER.indexOf(k)>=0).concat(HT_ORDER.filter(k=>s.indexOf(k)<0));
  const due=cells.filter(c=>c.due).map(c=>c.k);
  return due.concat(HT_ORDER.filter(k=>due.indexOf(k)<0));
}
function htOrdered(cells){
  const full=htFull(cells), set=!!htSaved();
  return cells.slice().sort((a,b)=>full.indexOf(a.k)-full.indexOf(b.k)).map(c=>Object.assign(c,{dot:set&&c.due&&!c.done}));
}
/* Each tile's picture: a graphite thing with one violet part, the set of «Your gym and your state» and «My limits» on
   More (Ivan, 24 Dec: «треба замінити іконки на ці 3D… в стилі сайту»). public/img/today/<tile>-<dark|light>.webp, 192 px;
   the cycle keeps the one it has there; a workout that is running shows the stopwatch. */
const htPic=c=>'<img src="/img/'+(c.k==='cycle'?'more/cycle':'today/'+(c.pic==='timer'?'timer':c.k))+'-'+bplTheme()+'.webp" alt="" width="48" height="48" draggable="false" decoding="async">';
function healthToday(){
  const cells=cardTiles(healthCells()), ed=cedOn('health');
  /* The strip has an id: render() keeps the scroll of every element with one across a redraw
     (a sync or a timer redraws this screen nobody tapped for) - without it the strip went back to the first tile. */
  return'<div class="sectitle">'+esc(t('nd.today'))+'</div><div id="hdaystrip" class="hstrip ht-strip"'+(ed?'':' data-hthold="1"')+'>'+cells.map(c=>
    '<button type="button" class="ht-tile'+(c.done?' done':'')+(c.ced==='off'?' ced-toff':'')+'" data-k="'+c.k+'"'+(c.ced?' aria-pressed="'+(c.ced==='off')+'" aria-label="'+uiAttr(c.a11y)+'"':c.dot?' aria-label="'+uiAttr(t('nd.htDueA11y',{lb:c.lb,sub:c.sub}))+'"':'')+' onclick="'+uiAttr(c.onclick)+'">'+
    '<span class="ht-top"><span class="ht-ic" aria-hidden="true">'+htPic(c)+'</span>'+
    (c.ced?'<span class="ced-badge" aria-hidden="true">'+icon(c.ced==='on'?'eye':'eyeOff',16)+'</span>':c.done?'<span class="ht-ok" aria-hidden="true">'+icon('check',14,0,true)+'</span>':c.dot?'<span class="ht-dot" aria-hidden="true"></span>':'')+'</span>'+
    '<span class="ht-tx"><span class="ht-lb">'+esc(c.lb)+'</span><span class="ht-sub">'+esc(c.sub)+'</span></span></button>').join('')+'</div>';
}
/* Where the tiles go once one is let go: the visible ids in their new order put back into the
   full list, each in a slot a visible one held, so a hidden tile (the cycle, the measurements on a
   day they are not due) keeps its place. Stored as a value through save(). */
function htDrop(ids){
  const full=htFull(healthCells()), vis=full.filter(k=>ids.indexOf(k)>=0);
  if(vis.length!==ids.length)return;
  let i=0; const out=full.map(k=>ids.indexOf(k)>=0?ids[i++]:k);
  ST.settings.todayOrder=out; save(); render();
}

/* Hold and drag, sideways. A finger resting on a tile for HT_HOLD lifts it (a heavy haptic); a
   move before that is the strip's own scroll. Lifted, the tile follows the finger and the others
   make room; near either edge the strip scrolls on by itself; let go, it glides into its place (the rules of every drag
   and the shared pieces: ui/drag-sort.js). With reduce-motion nothing slides:
   the lifted tile only fades, and the others take their new places at once. */
const HT_HOLD=450, HT_SLOP=10, HT_EDGE=44;
let HT=null;
/* Another strip takes the same hold and drag: data-hthold on it, data-htile on what moves, data-htdrop the function
   that is given the new order (the basic foods' groups, ui/basic-foods.js). */
const HT_TILE='.ht-tile,[data-htile]';
function htTiles(st){return Array.prototype.slice.call(st.querySelectorAll(HT_TILE))}
function htDown(e){
  dragLanded();
  if(HT||(e.button!=null&&e.button>0))return;
  const tile=e.target&&e.target.closest&&e.target.closest(HT_TILE), st=tile&&tile.parentNode;
  if(!st||!st.hasAttribute('data-hthold'))return;
  const p={tile:tile,st:st,id:e.pointerId,x:e.clientX,y:e.clientY,live:false};
  p.timer=setTimeout(function(){if(HT===p)htLift()},HT_HOLD);
  HT=p;
}
function htLift(){
  const d=HT, tiles=htTiles(d.st); if(tiles.length<2||!d.tile.isConnected){HT=null;return}
  d.live=true; d.calm=dragCalm(); d.ids=tiles.map(x=>x.dataset.k); d.from=d.to=tiles.indexOf(d.tile);
  const r=d.st.getBoundingClientRect(), b=tiles.map(x=>x.getBoundingClientRect());
  d.tiles=tiles; d.lefts=b.map(x=>x.left); d.w=b.map(x=>x.width);
  d.sx=d.st.scrollLeft; d.max=d.st.scrollWidth-d.st.clientWidth; d.lo=r.left; d.hi=r.right; d.fx=d.x;
  /* Room for the shadow above and below, and the same taken off the margins: nothing round the strip moves. */
  const c=getComputedStyle(d.st), px=k=>parseFloat(c[k])||0, box={paddingTop:px('paddingTop')+18,marginTop:px('marginTop')-18,paddingBottom:px('paddingBottom')+18,marginBottom:px('marginBottom')-18};
  Object.keys(box).forEach(k=>{d.st.style[k]=box[k]+'px'}); d.box=Object.keys(box);
  d.st.classList.add('ht-drag'); d.tile.classList.add('ht-lift'); if(d.calm)d.tile.classList.add('calm');
  haptic('heavy');
  dragLoop(d,htDraw);
}
/* One frame: the strip scrolls on while the finger stays near its edge; the tile goes with the finger, never past the
   strip's ends or the page's margin; the others make room. */
function htDraw(ms){
  const d=HT; if(!d||!d.live)return;
  if(!d.tile.isConnected){htEnd(false);return}
  const f=d.from, n=d.tiles.length-1, at=d.st.scrollLeft, v=d.fx<d.lo+HT_EDGE?-1:d.fx>d.hi-HT_EDGE?1:0;
  let x1=at;
  if(dragPulls(d,d.fx,v)&&v){d.rest=(d.rest||0)+v*DRAG_SPEED*.6*ms;const st=Math.trunc(d.rest);d.rest-=st;x1=dragClamp(at+st,0,d.max);if(x1!==at)d.st.scrollLeft=x1}else d.rest=0;
  const off=x1-d.sx, first=d.lefts[0], last=d.lefts[n]+d.w[n]-d.w[f];
  const want=d.lefts[f]+d.fx-d.x+off;            // the finger says the place; the tile itself stops at the page's margin
  const side=dragClamp(first+d.sx-d.lo,0,DRAG_SIDE);   // the strip's own margin
  let x=dragClamp(want,Math.max(first,Math.min(d.lo+side+off,last)),Math.min(last,Math.max(d.hi-side-d.w[f]+off,first)));
  if(d.ex==null)d.ex=d.lefts[f]-x; x+=d.ex*dragEase(d,ms);
  if(!d.calm&&x!==d.px){d.px=x;d.tile.style.transform='translateX('+(x-d.lefts[f])+'px)'}
  const to=dragTo(d.lefts,d.w,f,want);
  if(to===d.to)return;
  d.to=to; haptic('tap');
  const o=dragSlots(d.lefts,d.w,f,to);
  d.tiles.forEach(function(e,i){if(i!==f||d.calm)e.style.transform=o[i]?'translateX('+o[i]+'px)':''});
}
function htMove(e){
  const d=HT; if(!d||e.pointerId!==d.id)return;
  if(!d.live){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>HT_SLOP)htEnd(false);return}
  if(e.cancelable)e.preventDefault();
  d.fx=e.clientX;
}
function htEnd(commit){
  const d=HT; if(!d)return; clearTimeout(d.timer);
  if(!d.live){HT=null;return}
  cancelAnimationFrame(d.raf);
  if(commit&&d.tile.isConnected)htDraw(0);   // the last place of the finger, when no frame came after it
  HT=null; dragEat();
  const to=commit?d.to:d.from, o=dragSlots(d.lefts,d.w,d.from,to);
  d.tile.classList.add('land'); if(!d.calm)d.tile.style.transition='transform '+DRAG_MS+'ms '+DRAG_EASE+',box-shadow .18s,filter .18s,background-color .18s';
  d.tiles.forEach((x,i)=>{x.style.transform='translateX('+o[i]+'px)'});
  dragLand(function(){
    d.tiles.forEach(x=>{x.style.transition='none';x.style.transform=''});
    d.box.forEach(k=>{d.st.style[k]=''}); d.st.classList.remove('ht-drag'); d.tile.classList.remove('ht-lift','calm','land');
    if(to!==d.from&&d.st.isConnected){const ids=d.ids.slice(), k=ids.splice(d.from,1)[0]; ids.splice(to,0,k);
      const fn=window[d.st.getAttribute('data-htdrop')]; dragRedraw(function(){(typeof fn==='function'?fn:htDrop)(ids)})}
    requestAnimationFrame(()=>d.tiles.forEach(x=>{x.style.transition=''}));
  });
}
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('pointerdown',htDown,{passive:true});
  document.addEventListener('pointermove',htMove,{passive:false});
  document.addEventListener('pointerup',e=>{if(HT&&e.pointerId===HT.id)htEnd(true)});
  document.addEventListener('pointercancel',e=>{if(HT&&e.pointerId===HT.id)htEnd(false)});
  /* While a tile is lifted the strip and the page stay still under the finger. */
  document.addEventListener('touchmove',e=>{if(HT&&HT.live&&e.cancelable)e.preventDefault()},{passive:false});
  document.addEventListener('contextmenu',e=>{if(HT&&e.target&&e.target.closest&&e.target.closest(HT_TILE))e.preventDefault()});
}
/* The day the training screen marks as next, in the week on screen there, if
   it is this week and not done yet. */
function healthNextDay(){
  const m=ST.mesos.find(x=>x.active); if(!m||mesoFinished(m))return null;
  const w=viewWeek(m); if(w!==mesoWeek(m))return null;
  const i=weekRecDay(m,w).day; if(i==null||i<0||!m.days[i]||dayDone(m,w,i))return null;
  return {m:m,w:w,i:i,day:m.days[i]};
}
/* The weight row of the strip: to the field, with the cursor in it (flows.md § 1). */
function healthToWeight(){
  const e=document.getElementById('hweight');
  if(e)window.scrollTo(0,e.getBoundingClientRect().top+window.scrollY-72);
  const f=document.getElementById('bwin');if(f)f.focus({preventScroll:true});
}

/* Patterns and How to improve, folded to a row each: how many findings there
   are, and the metric the advice starts with. A tap opens the block whole. */
function healthFolds(){
  if(!recoveryRead())return'';
  const P=recoveryPeriod(RECP.mode,RECP.off); if(!P)return'';
  const F=recoveryPatterns(RECP.mode,RECP.off), W=recoveryFocus(P.to);
  const n0=W[0]?recN(W[0].k):'', nm=n0===n0.toUpperCase()?n0:n0.toLowerCase();   // an abbreviation stays one: HRV (Ivan, 24 Dec)
  return'<div class="hfold">'+uiList([
    uiRow({pic:uiPic('prog'),raw:true,label:esc(t('nd.patterns')),sub:esc(F.length?t('nd.findings',{n:F.length}):t('nd.noFindings')),onclick:"go('recPat')",chev:true}),
    uiRow({pic:uiPic('heart'),raw:true,label:esc(t('nd.improve')),sub:esc(W[0]?(W[0].score>=2?t('nd.weakest',{name:nm}):t('nd.startWith',{name:nm})):t('nd.noFindings')),onclick:"go('recHow')",chev:true})])+'</div>';
}
/* The two blocks, each on a screen of its own, drawn by their own functions.
   Their section title is the screen's title. */
const recNoTitle=h=>h.replace(/^<div class="sectitle">[^<]*<\/div>/,'');
/* No night of the watch yet: the screen says why it is empty and what to do,
   not just its title. Both screens open this way when ST.daily has no sleep,
   HRV, resting pulse or Body Battery (e.g. restored by T05 on a fresh account). */
function recEmpty(kind){
  return'<div class="hero recempty"><h3 class="endname">'+esc(t(kind==='few'?'nd.recFewT':'nd.recEmptyT'))+'</h3>'+
    '<div class="tiny muted">'+esc(t(kind==='few'?'nd.recFewHow':garminOffered()?(kind==='how'?'nd.recEmptyHow':'nd.recEmptyPat'):!connAny()?(kind==='how'?'nd.recEmptyHowFile':'nd.recEmptyPatFile'):kind==='how'?'nd.recEmptyHowNo':'nd.recEmptyPatNo'))+'</div>'+
    (kind==='few'?'':'<div class="k-stack endact">'+(garminOffered()?uiBtn(t('nd.connect'),"go('garmin')",'primary'):connBtn('primary'))+'</div>')+'</div>';
}
function viewRecPatterns(){
  const P=recoveryPeriod(RECP.mode,RECP.off);
  return uiScreen({title:t('nd.patterns'),body:'<div>'+(P?recNoTitle(recPatternsHtml(P)):recEmpty('pat'))+'</div>'});
}
function viewRecImprove(){
  const P=recoveryPeriod(RECP.mode,RECP.off);
  const h=P?recNoTitle(recImproveHtml(P)):'';
  return uiScreen({title:t('nd.improve'),body:'<div>'+(h||recEmpty(P?'few':'how'))+'</div>'});
}
