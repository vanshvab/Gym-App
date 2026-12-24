/* OVERHUMAN — "It hurts" during a workout, and the place it leaves (domain/avoid.js)

   One tap on the movement's chip opens this screen, the second stops the movement or replaces it: a screen, never a popup
   over the logger. The app does not ask what is wrong and does not judge it. */
function viewHurt(p){
  const d=ST.draft, ei=p&&p.ei, en=d&&d.entries&&d.entries[ei];
  if(!en)return viewSwap({});
  const n=en.sets.filter(s=>s.done&&!s.warm).length, at=swapArea(en.exId), area=tr(INJURY_AREAS[at].n);
  const row=(ic,l,s,fn)=>uiRow({pic:icon(ic,20),label:esc(l),sub:s?esc(s):'',raw:true,chev:true,cls:'wk-wrap',onclick:fn});
  return uiScreen({title:t('avoid.title'),body:uiStack(
    uiList([uiRow({pic:exPic(exById(en.exId),40,{place:'swap'}),label:esc(exTitle(en.exId)),sub:n?esc(t('avoid.done',{n:n})):'',raw:true,cls:'wk-wrap'})]),
    uiList([row('pause',t('avoid.stop'),t('avoid.stopSub'),'hurtStop('+ei+')'),row('repeat',t('avoid.swap'),t('avoid.swapSub'),'hurtSwap('+ei+')')]),
    uiList([row('person',t('avoid.where',{area:area}),t('avoid.whereSub',{m:injMus(at)}),'hurtPlace('+ei+')')]),
    '<p class="tiny muted">'+esc(t('avoid.note'))+'</p>')});
}
function hurtMark(ei){
  const d=ST.draft, en=d&&d.entries[ei]; if(!en)return null;
  painStop(d,ei);exHurts(en.exId,swapArea(en.exId));draftGate(d);
  if(d.stimer&&d.stimer.ei===ei)d.stimer=null;
  save();return en;
}
function hurtStop(ei){if(hurtMark(ei))back()}
function hurtSwap(ei){if(!hurtMark(ei))return;NAV.pop();go('swap',{ei:ei,list:1})}
function hurtPlace(ei){
  const d=ST.draft, en=d&&d.entries[ei]; if(!en)return;
  const area=swapArea(en.exId); painStop(d,ei); injMark(area); draftGate(d); save(); back();
  toast(t('pain.saved',{area:tr(INJURY_AREAS[area].n)}));
}
/* A mark made anywhere while a workout runs reaches the movements not yet done. */
function hurtSync(){if(ST.draft&&draftGate(ST.draft))save()}

/* ---------- the empty place in the logger ---------- */
function painBlock(en,ei){
  const P=en.pain, b={area:P.area,limb:P.limb}, has=!P.stop&&!hurtCands(ei).length;
  const text=P.skip?t('avoid.skipped'):P.stop?t('avoid.stopped'):t(has?'avoid.emptyNone':'avoid.empty',{area:tr(bodyPlace(b))});
  return'<p class="sm muted pain-empty">'+esc(text)+'</p>'+(P.skip||(P.stop&&!P.held.length)?'':'<div class="row">'+
    '<button class="btn grow" onclick="'+(has?'painByHand('+ei+')':"go('swap',{ei:"+ei+',list:1})')+'">'+esc(t(has?'avoid.byHand':'avoid.swap'))+'</button>'+
    '<button class="btn grow" onclick="painSkip('+ei+')">'+esc(t('avoid.skip'))+'</button></div>');
}
function hurtCands(ei){
  const d=ST.draft, p=swapPlan(d.entries[ei].exId,{taken:d.entries.map(x=>x.exId)}); return p.exact.concat(p.near);
}
function painByHand(ei){pickExercise(function(id){painTake(ei,id)})}
function painTake(ei,id){const at=painPick(ST.draft,ei,id);if(at<0)return;save();closeSheet();render();requestAnimationFrame(function(){logShowEntry(at)})}
function painSkip(ei){
  const en=ST.draft.entries[ei]; if(!en||!en.pain)return;
  en.pain.skip=true;save();render();
  toast(t('avoid.skipped'),{action:{label:t('avoid.undo'),fn:function(){if(en.pain)en.pain.skip=false;save();render()}}});
}

/* The first workout with a movement after its mark came off: the weight field is empty, and one line of the target says to
   go lighter than before; whose decision it is stands behind the (i) (Ivan, 24 Dec, of the longer card: «Жахливий текст»). */
function backBlock(en){
  const a=en.pain||en.own?null:backAt(en.exId); if(!a||!a.first)return'';
  return'<span class="back-first num">'+esc(exAsst(en.exId)||!(a.was.w>0)?t('avoid.backStartAny'):t('avoid.backStart',{w:decBox(wShow(a.was.w,en.exId))}))+
    uiInfo({label:t('avoid.backInfo'),onclick:'event.stopPropagation();backInfo()'})+'</span>';
}
function backInfo(){sheet('<h3>'+esc(t('avoid.backInfo'))+'</h3><p>'+esc(t('avoid.backInfoD'))+'</p>')}

/* ---------- a mark that shuts a whole place because of one movement ----------
   Made before a mark could name one movement. Asked once, in the workout and in Profile; both answers are kept. */
function injWideHtml(i,from){
  const x=injuries()[i];
  return'<div class="card flat pain-wide"><p class="sm">'+esc(t('avoid.wide',{ex:x.off.map(exTitle).join(', '),m:injMus(x.area)}))+'</p><div class="row">'+
    '<button class="btn grow" onclick="injWideDo('+i+',1,\''+from+'\')">'+esc(t('avoid.wideOne'))+'</button>'+
    '<button class="btn grow" onclick="injWideDo('+i+',0,\''+from+'\')">'+esc(t('avoid.wideAll'))+'</button></div></div>';
}
function injWideDo(i,yes,from){injNarrow(i,!!yes);hurtSync();save();if(from==='gym')gymSheet();else render()}
