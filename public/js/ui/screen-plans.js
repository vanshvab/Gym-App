/* OVERHUMAN — screen: My programs.

   Every programme the lifter has, in folders they make themselves, each with
   its state: on, left unfinished, finished. The way in is the first row of
   the Training tab (plansEntry).

   What the owner could not do on the first version, and what each is now:
     put a programme he already had into a folder   every folder says how:
                                                    "Add existing" (a list to
                                                    tick), and a programme can
                                                    be held and dragged in
     make a new programme inside a folder           "New program here"; on the
                                                    last step it can be saved
                                                    without being started
     tell folders and programmes apart at a glance  folders are tiles with a
                                                    picture, programmes are rows
   A folder, when it is made, offers the programmes to put in it at once.

   A programme is acted on from its own sheet (ui/plan-sheet.js); dragging is
   ui/plan-drag.js. The data and the rules are domain/plan-folders.js and
   plan-status.js. */

/* The row that opens the screen. Empty when there is nothing to open. */
function plansEntry(){
  const L=planList(), n=(L.active?1:0)+L.rest.length, f=planFolders().length;
  if(!n&&!f&&!L.archived.length)return'';
  const sub=[t('plans.entryN',{n:n})].concat(f?[t('plans.entryFolders',{n:f})]:[]).join(' · ');
  return'<div id="plansentry">'+uiList([uiRow({cls:'plentry',pic:uiPic('folder'),raw:true,label:esc(t('plans.title')),sub:esc(sub),chev:true,onclick:"go('plans')"})])+'</div>';
}

/* ---------- what is on screen: the gym chosen and the folder open ----------
   Both are view choices (viewOf). A gym deleted since reads as "All"; a folder
   deleted since, or holding nothing for the gym chosen, as none open. */
function plansGym(){const g=viewOf('plans.gym',''), ids=gymIds();return ids.length>1&&ids.indexOf(g)>=0?g:''}
function plansGymSet(g){viewSet('plans.gym',g);haptic('tap');render()}
/* Vanshvab, 27 Dec: «не зрозуміло, чи відкрита папка, чи закрита… Відкривання папки повинен відкривати попап… заблюрений
   весь фон… Повинен бути ефект відкривання папки». A folder opens over the page the iOS way: the page blurs under a veil
   and the folder grows out of its tile into a card holding everything in it; a tap on the veil, its ✕, Back or Esc shrink
   it back into the tile.
   Which folder is open is kept on the list's own place in NAV, not as a view choice: a popup is open for one visit
   (Vanshvab, 28 Dec: on opening My programs a folder stood open by default — it was stored as a choice, synced,
   and came back by itself the next day). A screen opened over the list leaves that place under it,
   so Back lands in the open folder; leaving the list, another tab or a reload take the place, and the folder, away. */
function plansNavAt(){for(let i=NAV.length-1;i>=0;i--){const e=NAV[i];if(e&&e.screen==='plans')return e}return null}
function plansOpenId(){const e=plansNavAt();return e&&e.params&&e.params.open||''}
function plansOpenSet(id){const e=plansNavAt();if(e)e.params=Object.assign({},e.params,{open:id||''})}
function plansOpen(id){
  if(plansOpenId()===id){plansFolderShut();return}
  plansOpenSet(id);haptic('tap');render();plansFolderFly(false);
}
let PLFO_SHUTTING=false;
if(typeof document!=='undefined')document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!SHEET)plansFolderShut()});
/* -> true when an open folder was there to shut (ui/nav.js asks before it steps back a screen). */
function plansFolderShut(){
  const box=typeof document!=='undefined'&&document.getElementById('plfo');
  if(!box||!plansOpenId())return false;
  if(PLFO_SHUTTING)return true;
  PLFO_SHUTTING=true;haptic('tap');
  plansFolderFly(true,function(){PLFO_SHUTTING=false;plansOpenSet('');render()});
  return true;
}
/* The card flies between its tile and the middle of the screen: from the tile's centre at the tile's width when it
   opens, back into it when it shuts; the veil fades with it. With reduce-motion it only fades. */
function plansFolderFly(out,done){
  const box=document.getElementById('plfo'), card=box&&box.querySelector('.plfo-card'), veil=box&&box.querySelector('.plfo-veil');
  if(!card||!card.animate){if(done)done();return}
  const tile=document.querySelector('#plfolders .plft.on'), still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  let from={opacity:0};
  if(tile&&!still){
    const a=tile.getBoundingClientRect(), b=card.getBoundingClientRect(), s=Math.max(.2,a.width/Math.max(1,b.width));
    from={opacity:.3,transform:'translate('+Math.round(a.left+a.width/2-b.left-b.width/2)+'px,'+Math.round(a.top+a.height/2-b.top-b.height/2)+'px) scale('+s.toFixed(3)+')'};
  }
  const to={opacity:1,transform:'none'}, ms=still?160:out?220:340, ease=out?'cubic-bezier(.4,0,.7,.2)':'cubic-bezier(.2,.9,.25,1.05)';
  const k=out?[to,from]:[from,to];
  const run=card.animate(k,{duration:ms,easing:ease,fill:'both'});
  const inner=card.querySelector('.plfo-in');
  if(inner&&!still)inner.animate(out?[{opacity:1},{opacity:0}]:[{opacity:0},{opacity:0,offset:.35},{opacity:1}],{duration:out?ms*.6:ms,easing:'ease-out',fill:'both'});
  if(veil)veil.animate(out?[{opacity:1},{opacity:0}]:[{opacity:0},{opacity:1}],{duration:ms,easing:'ease-out',fill:'both'});
  run.onfinish=function(){if(!out)card.getAnimations&&card.getAnimations({subtree:true}).forEach(function(x){x.cancel()});if(done)done()};
}
/* Ivan, 24 Dec: «Зали це фільтри, папки це зовсім інше». A gym is a filter and a
   word under a programme; folders are tiles in one sideways row, and the
   programmes of the one that is tapped, or of none, are the list under it. */
function plansShown(){
  const gym=plansGym(), ok=planFilterOf(gym,[]), at=plansOpenId();
  const G=planGroups(m=>tr(m.name)).map(g=>({folder:g.folder,plans:g.plans.filter(ok)}));
  const folders=G.filter(g=>g.folder&&(!gym||g.plans.length)), open=folders.find(g=>g.folder.id===at)||null;
  return{gym:gym,folders:folders,open:open,loose:G[G.length-1].plans,now:G.reduce((a,g)=>a||g.plans.find(m=>m.active)||null,null)};
}
const plansCap=s=>s.charAt(0).toUpperCase()+s.slice(1);

function viewPlans(){
  const V=plansShown(), L=planList(), D=planRowData(), any=L.active||L.rest.length||planFolders().length;
  const ib=(id,ic,label,fn)=>'<button type="button" class="iconbtn plib" id="'+id+'" aria-label="'+esc(label)+'" onclick="'+uiAttr(fn)+'">'+icon(ic,22)+'</button>';
  const parts=[];
  if(any&&gymIds().length>1)parts.push(plansFilter(V.gym));
  if(V.now)parts.push(planNowHtml(V.now,D));
  parts.push(planEmptyRow());
  /* Every place a programme can be dropped is marked data-dropf (plan-drag.js). */
  if(any)parts.push('<div class="plstrip" id="plfolders" role="group" aria-label="'+esc(t('plans.folders'))+'">'+V.folders.map(g=>planTileHtml(g,V.open)).join('')+
    '<button type="button" class="pltnew" id="pltnew" onclick="go(\'planFolder\')"><i aria-hidden="true">'+icon('plus',28)+'</i><b>'+esc(t('plans.newFolder'))+'</b></button></div>');
  {
    const loose=V.loose.filter(m=>m!==V.now);
    if(loose.length)parts.push('<div class="plgroup" id="plloose" data-dropf="">'+
      (V.folders.length?'<h3 class="plsec">'+esc(t('plans.noFolder'))+'</h3>'+(viewOf('plans.dragged',false)?'':'<p class="plhint">'+esc(t('plans.holdHint'))+'</p>'):'')+uiList(loose.map(m=>planRowHtml(m,D)))+'</div>');
    else if(V.gym&&!V.folders.length&&!V.now)parts.push('<p class="muted sm" id="plnomatch">'+esc(t('plans.gymEmpty'))+'</p>');
  }
  if(!any)parts.push('<div class="plnone" id="plnone"><img src="'+planPicSrc('')+'" alt="" width="180" height="180"><b>'+esc(t('plans.none'))+'</b>'+
    '<p class="muted">'+esc(t('plans.noneSub'))+'</p>'+uiBtn(t('plans.newProgram'),"go('how')",'primary')+uiBtn(t('plans.takeReady'),"go('lib')")+'</div>');
  /* every ready programme of every sport (ui/screen-store.js; Ivan, 29 Dec: «магазин програми, як Training Peaks») */
  parts.push('<div id="plstore">'+uiList([storeRow()])+'</div>');
  parts.push(freeWorkoutsHtml());
  /* What is done to the list as a whole, under it. */
  if(any)parts.push('<div class="plmore" id="plmore">'+uiList([uiRow({attr:'id="plsort"',raw:true,label:esc(t('plans.sortBtn')),value:esc(t(PLAN_SORT_NAME[planSort()]||PLAN_SORT_NAME.manual)),chev:true,onclick:'planSortSheet()'})]
    .concat(L.active||L.rest.length?[uiRow({attr:'id="plselect"',raw:true,label:esc(t('plans.select')),chev:true,onclick:'planSelOpen()'})]:[])
    .concat(L.archived.length?[uiRow({attr:'id="plarchive"',raw:true,label:esc(t('train.archive')),value:String(L.archived.length),chev:true,onclick:'planArchiveSheet()'})]:[]))+'</div>');
  if(V.open)parts.push(planOpenHtml(V.open,D));
  return'<div class="plv">'+uiScreen({title:t('plans.title'),compact:true,body:'<div class="plbody" id="plgroups">'+parts.join('')+'</div>',
    right:ib('plsearch','search',t('plans.search'),"openSearch('plans')")+ib('plplus','plus',t('plans.plus'),'planPlusSheet()')})+'</div>';
}
const PLAN_SORT_NAME={manual:'plans.sortManual',recent:'plans.sortRecent',name:'plans.sortName'};
/* The gyms as one row of chips, only with two or more of them. */
function plansFilter(cur){
  const chip=(v,label)=>'<button type="button" class="k-chip'+(v===cur?' on':'')+'" data-gym="'+esc(v)+'" aria-pressed="'+(v===cur)+'" onclick="plansGymSet(\''+v+'\')">'+esc(label)+'</button>';
  return'<div class="plstrip plfilt" id="plfilt" role="group" aria-label="'+esc(t('plans.byGym'))+'">'+chip('',t('plans.all'))+gymIds().map(id=>chip(id,gyName(gymFace(id)))).join('')+'</div>';
}
/* Its weeks as a strip, a piece for each: the weeks behind it are full, the one it is in by the days done (Ivan, 25 Dec:
   «було прикольно, щоб позначалася також по тижнях»). A programme with no end has no strip; the words say the week. */
function planWeeksHtml(m,st){
  if(!st.weeks)return'';
  const over=mesoFinished(m);let h='';
  for(let i=1;i<=st.weeks;i++)h+='<i><b style="width:'+(over||i<st.week?100:i===st.week?Math.min(100,Math.round(st.day/Math.max(1,st.days)*100)):0)+'%"></b></i>';
  return'<span class="plwks" aria-hidden="true">'+h+'</span>';
}
/* The programme that is on: a tap opens its actions, the button starts today's
   workout (tabs.js, tscToday) and is there only while there is one to start. */
function planNowHtml(m,D){
  const st=planStatus(m), g=D.gyms[m.id];
  const at=st.weeks?t('train.planAtWeek',{w:st.week,of:st.weeks}):t('train.planAtWeekPlain',{w:st.week});
  const f=planFolderById(planFolderOf(m)), left=Math.max(0,st.days-st.day), sub=[g?gyName(gymFace(g)):'',st.weeks?'':at].filter(Boolean).join(', ');
  return'<div class="plnow"><button type="button" class="plrow plnowb" data-plan="'+esc(m.id)+'" data-st="'+st.s+'" onclick="planViewOpen(\''+m.id+'\')">'+
    '<span class="k-sub plnowt"><b>'+esc(t('plans.stActive'))+'</b>'+(f?' · '+esc(t('plans.inFolder',{name:f.name})):'')+'</span><b class="k-label">'+esc(m.name)+'</b>'+planGoalHtml(m)+(sub?'<span class="k-sub">'+esc(plansCap(sub))+'</span>':'')+'</button>'+
    (tscTodayOn()?'<button type="button" class="plplay" id="plplay" aria-label="'+esc(t('tabsc.today'))+'" onclick="tscToday()">'+icon('play',24)+'</button>':'')+planWeeksHtml(m,st)+
    (st.weeks?'<p class="plnowl"><span>'+esc(plansCap(at))+'</span><span>'+esc(left?t('plans.leftWeek',{n:left}):t('plans.weekDone'))+'</span></p>':'')+planTwoHtml(m)+'</div>';
}
/* The workout done last and the one the play button starts, with their days; the day of the next one is the calendar's. */
function planTwoHtml(m){
  const last=ST.sessions.filter(s=>s.mesoId===m.id).reduce((a,s)=>!a||s.date>a.date||s.date===a.date&&(+s.started||0)>(+a.started||0)?s:a,null), nx=tscNext(), now=today();
  const x=nx&&nx.m.id===m.id?calItems(now,addDays(now,21)).find(e=>e.src==='meso'&&!e.skip&&e.meso.id===m.id&&e.meso.w===nx.w&&e.meso.d===nx.i):null;
  const when=d=>d===now?t('plans.today'):fmtDate(d,{weekday:'short',day:'numeric',month:'short'});
  const box=(k,name,d)=>'<span><span>'+esc(t(k))+'</span><b>'+esc(dayBare(name))+'</b><span>'+esc(d)+'</span></span>';
  const was=last&&m.days[last.dayIdx], out=(last?box('plans.prev',was?was.name:last.dayName,when(last.date)):'')+(nx&&nx.m.id===m.id?box('plans.next',nx.day.name,x?when(x.date):t('tabsc.exN',{n:(nx.day.slots||[]).length})):'');
  return out?'<div class="pltwo">'+out+'</div>':'';
}
/* A workout with no plan, right under the programme that is on (Ivan, 25 Dec). */
const planEmptyRow=()=>uiList([uiRow({pic:uiPic('plus'),raw:true,label:esc(t('plans.emptyStart')),sub:esc(t('plans.emptySub')),onclick:'planEmptyStart()',chev:true})]);
/* A folder's picture: the plain folder until another is chosen (planPic). The
   colour and the icon picked before stay stored and still show in "Move to…". */
const planPicSrc=p=>'/img/plans/'+(planPicOk(p)||PLAN_PICS[0])+'.webp';
/* A folder in a list to choose from: its picture; null is "no folder". */
const planFolderPic=p=>'<span class="emic'+(p===null?'':' plfpic')+'" aria-hidden="true">'+(p===null?icon('minus',18):'<img src="'+planPicSrc(p)+'" alt="" width="30" height="30" decoding="async">')+'</span>';
/* One folder's tile. Read aloud as "Cut 2027, 2 programs". */
function planTileHtml(g,open){
  const f=g.folder, n=g.plans.length, on=!!open&&open.folder.id===f.id, count=t('plans.entryN',{n:n});
  return'<button type="button" class="plft'+(on?' on':'')+'" data-folder="'+esc(f.id)+'" data-dropf="'+esc(f.id)+'" aria-expanded="'+on+'" '+
    'aria-label="'+esc(f.name+', '+count)+'" onclick="plansOpen(\''+f.id+'\')"><span class="plftp"><img src="'+planPicSrc(f.pic)+'" alt="" draggable="false" loading="lazy" decoding="async"></span>'+
    '<b>'+esc(f.name)+'</b><small class="n">'+esc(count)+'</small><small class="d">'+esc(t('plans.dropHere'))+'</small></button>';
}
/* The folder that is open, over the blurred page (plansOpen): its picture, name and menu, its programmes and the way to
   add one. The veil behind it is the way out for a finger; the ✕ for everyone else. */
function planOpenHtml(g,D){
  const f=g.folder, shut=esc(t('plans.folderClose'));
  return'<div class="plfo plv" id="plfo" role="dialog" aria-modal="true" aria-label="'+esc(f.name)+'">'+
    '<button type="button" class="plfo-veil" tabindex="-1" aria-label="'+shut+'" onclick="plansFolderShut()"></button>'+
    '<div class="plfo-card"><div class="plfo-in plgroup plfolder" data-folder="'+esc(f.id)+'" data-dropf="'+esc(f.id)+'">'+
    '<div class="plsech plfo-head"><span class="plfo-pic" aria-hidden="true"><img src="'+planPicSrc(f.pic)+'" alt="" width="56" height="56" decoding="async"></span>'+
      '<h3 class="plsec">'+esc(f.name)+'</h3>'+
      '<button type="button" class="iconbtn plain plfmore" aria-label="'+esc(t('plans.folderMenu',{name:f.name}))+'" onclick="planFolderSheet(\''+f.id+'\')">'+icon('more',22)+'</button>'+
      '<button type="button" class="iconbtn plain plfo-x" aria-label="'+shut+'" onclick="plansFolderShut()">'+icon('close',20)+'</button></div>'+
    (g.plans.length?uiList(g.plans.map(m=>planRowHtml(m,D)).concat([uiRow({cls:'pladd',raw:true,label:esc(t('plans.addRow')),end:icon('plus',20),onclick:"planAddSheet('"+f.id+"')"})])):
      '<div class="k-stack plfempty"><p class="sm muted">'+esc(t('plans.folderEmpty'))+'</p>'+
        uiBtn(t('plans.addNewHere'),"planNewIn('"+f.id+"')",'primary',' data-add="new"')+
        uiBtn(t('plans.addExisting'),"planPickOpen('"+f.id+"')",'',' data-add="existing"')+'</div>')+'</div></div></div>';
}
/* Ivan, 24 Dec: «через плюсик зверху там вибір: додати папку чи додати програму… Треба зробити це все зручно». One tap
   to each thing that can be made. A programme lands in the folder that is open (planDirNow); one half built is first. */
function planPlusSheet(){
  const row=(id,ic,label,sub,fn)=>'<button id="'+id+'" onclick="'+uiAttr(fn)+'"><span class="emic">'+icon(ic,24)+'</span><span class="grow">'+esc(label)+'<small>'+esc(sub)+'</small></span>'+icon('fwd',16)+'</button>';
  const part=(title,rows)=>'<h3 class="pladdh">'+esc(title)+'</h3><div class="menu emenu">'+rows+'</div>', half=(ST.planDraft||{}).mb;
  sheet('<div class="pladds" id="plplusm">'+
    part(t('plans.program'),(half?row('plhalf','edit',half.name||t('look.my'),t('plans.halfSub'),"planPlusGo('half')"):'')+
      row('plready','gym',t('plans.addReady'),t('plans.addReadySub'),"planPlusGo('lib')")+
      row('plblank','edit',t('plans.addBlank'),t('plans.addBlankSub'),"planPlusGo('blank')")+
      row('plbring','upload',t('plans.addBring'),t('plans.addBringSub'),"planPlusGo('progImport')"))+
    part(t('plans.folder'),row('plnewfolder','folder',t('plans.newFolder'),t('plans.newFolderSub'),"closeSheet();go('planFolder')"))+
    part(t('plans.noProgram'),row('plempty','play',t('plans.addEmpty'),t('plans.emptySub'),'closeSheet();planEmptyStart()'))+'</div>');
}
function planPlusGo(what){
  closeSheet();
  const V=plansShown(), at=NAV[NAV.length-1];
  if(at&&at.screen==='plans')at.params=Object.assign({},at.params,{dir:V.open?V.open.folder.id:''});
  if(what==='half'){if(mbResume())go('mesoNew')}
  else if(what==='blank')mbQuick();
  else go(what);
}
/* The empty workout: an open one is finished or thrown away first, the same
   question every other start asks (ui/plan-switch.js). */
function planEmptyStart(){
  if(ST.draft){planDraftFirst();return}
  beginEmpty();
}
/* ---------- into a folder ---------- */
const planMenuRow=(ic,label,fn,sub,act)=>'<button data-act="'+(act||ic)+'" onclick="'+fn+'"><span class="emic">'+icon(ic,18)+'</span><span class="grow">'+esc(label)+
  (sub?'<small>'+esc(sub)+'</small>':'')+'</span></button>';
const planAddRows=id=>planMenuRow('plus',t('plans.addNewHere'),"planNewIn('"+id+"')",t('plans.addNewSub'),'new')+
  planMenuRow('check',t('plans.addExisting'),"planPickOpen('"+id+"')",t('plans.addExistingSub'),'existing');
/* The two ways a programme gets into this folder. A popup: a choice of two. */
function planAddSheet(id){
  const f=planFolderById(id); if(!f)return;
  sheet('<h3 style="overflow-wrap:anywhere">'+esc(t('plans.addTitle',{name:f.name}))+'</h3><div class="menu emenu">'+planAddRows(id)+'</div>');
}
/* A new programme, made in this folder: the same three ways any programme is
   made, with the folder riding on the route (screen-meso.js, planDirNow). */
function planNewIn(id){closeSheet();go('how',{dir:id})}

/* A folder's own actions. A popup: a choice between a few things. */
function planFolderSheet(id){
  const f=planFolderById(id); if(!f)return;
  sheet('<div class="emhead"><h3 style="overflow-wrap:anywhere">'+esc(f.name)+'</h3></div>'+
    '<div class="menu emenu">'+planAddRows(id)+
      (planGroups(m=>m.name).some(g=>g.folder&&g.folder.id===id&&g.plans.length)?planMenuRow('send',t('progshare.sendFolder'),"progSendSheet('folder','"+id+"')",t('progshare.sendSub')):'')+
      planMenuRow('image',t('plans.folderPic'),"closeSheet();go('planPic',{id:'"+id+"'})")+
      planMenuRow('edit',t('plans.folderEditTitle'),"closeSheet();go('planFolder',{id:'"+id+"'})",t('plans.folderEdit'))+
      (planFolders().length>1?planMenuRow('drag',t('plans.folderOrder'),'planFolderOrderSheet()'):'')+
    '</div>'+
    '<button class="btn block ghost danger" style="margin-top:14px" data-act="delete" onclick="planFolderAskDelete(\''+id+'\')">'+
      icon('trash',16)+' '+esc(t('plans.folderDelete'))+'</button>');
}
function planFolderAskDelete(id){
  const f=planFolderById(id); if(!f){closeSheet();return}
  confirmSheet(t('plans.folderDeleteQ',{name:f.name}),t('plans.folderDeleteBody'),t('plans.folderDeleteOk'),function(){
    const back=planFolderKeep(id);
    planFolderDelete(id);render();
    toast(t('plans.folderDeleted'),{action:{label:t('plans.undo'),fn:function(){planFolderBack(back);render()}}});
  });
}
function planFolderOrderSheet(){
  sheet('<h3>'+esc(t('plans.folderOrder'))+'</h3><p class="tiny dim" style="margin:-4px 0 12px">'+esc(t('plans.dragHint'))+'</p>'+
    '<div class="menu roword" data-sort="planFolderOrderMove" data-sortarg="0">'+
    planFolders().map(f=>'<div class="rorow" data-sortrow><span class="grow"><b>'+esc(f.name)+'</b></span><span class="rograb">'+icon('drag',18)+'</span></div>').join('')+
    '</div><button class="btn block primary" style="margin-top:14px" onclick="closeSheet()">'+esc(t('plans.done'))+'</button>');
}
function planFolderOrderMove(_,from,to){planFolderReorder(from,to);render();planFolderOrderSheet()}

/* How the programmes are listed. A choice of three. */
function planSortSheet(){
  const cur=planSort();
  const row=(v,label,sub)=>'<button data-sort-by="'+v+'" aria-pressed="'+(v===cur)+'" onclick="planSortDo(\''+v+'\')"><span class="grow">'+esc(label)+
    (sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+(v===cur?icon('check',18):'')+'</button>';
  sheet('<h3>'+esc(t('plans.sortTitle'))+'</h3><div class="menu emenu" id="plsorts">'+
    row('manual',t('plans.sortManual'),t('plans.sortManualSub'))+
    row('recent',t('plans.sortRecent'),t('plans.sortRecentSub'))+
    row('name',t('plans.sortName'),'')+'</div>');
}
function planSortDo(v){planSortSet(v);closeSheet();render()}

/* ============================================================
   SCREEN: add existing programmes to a folder
   ============================================================
   A list to tick, and one button that says how many. params: {folder, fresh}
   — fresh when the folder was made a moment ago, where the list is an offer
   and "Skip" is a way past it. What is ticked lives only until the button is
   tapped: nothing is decided before that. */
let PPK=null;   // {folder, sel:{<plan id>:1}}
function planPickOpen(id){closeSheet();PPK={folder:id,sel:{}};go('planPick',{folder:id})}
function planPickList(fid){
  const L=planList();
  return(L.active?[L.active]:[]).concat(L.rest).filter(m=>planFolderOf(m)!==fid);
}
function viewPlanPick(p){
  const f=planFolderById(p&&p.folder);
  if(!f)return uiScreen({title:t('plans.addExisting'),body:''});
  if(!PPK||PPK.folder!==f.id)PPK={folder:f.id,sel:{}};
  const all=planPickList(f.id), n=all.filter(m=>PPK.sel[m.id]).length;
  const rows=all.map(m=>{
    const on=!!PPK.sel[m.id], look=planLook(m), cur=planFolderOf(m);
    return uiRow({cls:'plpick',attr:'data-pick="'+esc(m.id)+'" aria-pressed="'+on+'"',pic:planThingTile(look.icon,look.color),raw:true,
      label:esc(m.name),sub:esc(cur?t('plans.pickIn',{name:planFolderById(cur).name}):t('plans.noFolder')),
      end:'<span class="plcheck" aria-hidden="true">'+(on?icon('check',16):'')+'</span>',onclick:"planPickToggle('"+m.id+"')"});
  });
  const body=uiStack('<p class="muted sm">'+esc(all.length?t('plans.pickLead'):t('plans.pickEmpty'))+'</p>',rows.length?uiList(rows):'');
  return uiScreen({title:t('plans.addTitle',{name:f.name}),body:body,
    right:p.fresh?uiBtn(t('plans.pickSkip'),'back()','ghost',' id="plpickskip"'):'',
    bar:all.length?uiBtn(n?t('plans.pickAdd',{n:n}):t('plans.addExisting'),'planPickDone()','primary grow',' id="plpickgo"'+(n?'':' disabled')):''});
}
function planPickToggle(id){
  if(!PPK)return;
  if(PPK.sel[id])delete PPK.sel[id]; else PPK.sel[id]=1;
  render();
}
function planPickDone(){
  const k=PPK, f=k&&planFolderById(k.folder); PPK=null;
  const n=f?planMoveMany(Object.keys(k.sel),f.id):0;
  back();
  if(n)toast(t('plans.picked',{name:f.name,n:n}),{kind:'ok'});
}

/* ============================================================
   SCREEN: a folder's look
   ============================================================
   Folders with something inside, then the calm ones. The things on their own are a programme's icons (Ivan, 27 Dec: «вони не
   повинні бути доступні тоді на папки»): a folder that already had one shows it, last, until another is picked. */
const planPicKept=(cur,draw)=>PLAN_PICS_ICON.indexOf(cur)>=0?draw(cur):'';
const planPicName=key=>t(key);        // a key made from an id: plans.pic.<id> (FAMILIES, test/strings.test.js)
function viewPlanPic(p){
  const f=planFolderById(p&&p.id); if(!f)return uiScreen({title:t('plans.folderPic'),body:''});
  const cur=f.pic||PLAN_PICS[0];
  const part=(title,a)=>'<div class="plgroup"><h3 class="plsec">'+esc(title)+'</h3><div class="plpics">'+a.map(k=>'<button type="button" class="plpic" data-pic="'+k+'" aria-pressed="'+(k===cur)+'" aria-label="'+
    uiAttr(planPicName('plans.pic.'+k))+'" onclick="planPicSet(\''+f.id+'\',\''+k+'\')"><img src="'+planPicSrc(k)+'" alt="" width="82" height="82" loading="lazy" decoding="async"></button>').join('')+'</div></div>';
  return'<div class="plv">'+uiScreen({title:t('plans.folderPic'),compact:true,body:'<div class="plbody" id="plpics">'+part(t('plans.folders'),PLAN_PICS)+part(t('plans.picCalm'),PLAN_PICS_CALM)+planPicKept(cur,k=>part(t('plans.picIcons'),[k]))+'</div>'})+'</div>';
}
function planPicSet(id,k){planFolderLook(id,{pic:k});haptic('tap');back()}

/* ============================================================
   SCREENS: labels
   ============================================================
   planTags {id} ticks the labels of one programme, {many:1} of those selected,
   and with neither it is the list itself: hold and drag to order, tap to
   change. planTag {id} changes one, {} makes one, `on` the programme it goes
   on. The ready ones are only offered: nothing exists until it is tapped. */
const PLAN_TAG_COLORS=['','violet','blue','green','teal','pink','red'];
const PLAN_TAG_READY=[[()=>t('plans.tagStrength'),'violet'],[()=>t('plans.tagBulk'),'blue'],[()=>t('plans.tagCut'),'green']];
const planTagDot=c=>'<i class="pltag"'+(c?' data-c="'+c+'"':'')+' aria-hidden="true"></i>';
const planTagIds=p=>p.many?planSelList().map(m=>m.id):p.id?[p.id]:[];
function viewPlanTags(p){
  p=p||{};
  const all=planLabels(), ids=planTagIds(p), pick=!!(p.id||p.many), on=plansRead().plab;
  const has=l=>ids.length>0&&ids.every(id=>on[id+':'+l.id]===true);
  const list=pick?uiList(all.map(l=>uiRow({cls:'plpick',attr:'data-tag="'+esc(l.id)+'" aria-pressed="'+has(l)+'"',pic:planTagDot(l.color),raw:true,label:esc(l.name),
      end:'<span class="plcheck" aria-hidden="true">'+(has(l)?icon('check',16):'')+'</span>',onclick:"planTagTap('"+l.id+"')"}))):
    '<div class="k-list" data-sort="planTagMove" data-sortarg="0">'+all.map(l=>uiRow({attr:'data-sortrow data-tag="'+esc(l.id)+'"',pic:planTagDot(l.color),raw:true,label:esc(l.name),
      end:'<span class="plgrab" aria-hidden="true">'+icon('drag',20)+'</span>',onclick:"go('planTag',{id:'"+l.id+"'})"})).join('')+'</div>';
  const ready=PLAN_TAG_READY.filter(r=>!planLabelNamed(r[0]()));
  const m=p.id&&ST.mesos.find(x=>x.id===p.id);
  return'<div class="plv">'+uiScreen({title:t('plans.tags'),compact:true,
    right:pick&&all.length?'<button type="button" class="iconbtn plib" id="pltagsedit" aria-label="'+esc(t('plans.tagsEdit'))+'" onclick="go(\'planTags\',{})">'+icon('edit',20)+'</button>':'',
    body:'<div class="plbody">'+(m||p.many?'<p class="muted sm pltagof">'+esc(m?m.name:t('plans.selectN',{n:ids.length}))+'</p>':'')+(all.length?list:'')+
      uiList([uiRow({attr:'id="pltagnew"',raw:true,label:esc(t('plans.tagNew')),end:icon('plus',20),onclick:"go('planTag',{on:'"+(p.id||'')+"',many:"+(p.many?1:0)+"})"})])+
      (ready.length?'<div class="k-group" id="pltagready"><div class="k-sec">'+esc(t('plans.tagReady'))+'</div><div class="k-chips">'+
        ready.map(r=>'<button type="button" class="k-chip" onclick="'+uiAttr("planTagReady("+PLAN_TAG_READY.indexOf(r)+")")+'">'+esc(r[0]())+'</button>').join('')+'</div></div>':'')+'</div>'})+'</div>';
}
const planTagsP=()=>((NAV[NAV.length-1]||{}).params)||{};
function planTagTap(id){
  const ids=planTagIds(planTagsP()), on=plansRead().plab;
  planLabelSet(ids,id,!ids.every(x=>on[x+':'+id]===true));haptic('tap');render();
}
function planTagReady(i){
  const r=PLAN_TAG_READY[i], id=r&&planLabelAdd(r[0](),r[1]);
  if(id)planLabelSet(planTagIds(planTagsP()),id,true);
  haptic('tap');render();
}
function planTagMove(_,from,to){planLabelReorder(from,to);render()}
function viewPlanTag(p){
  p=p||{};
  const l=p.id?planLabelById(p.id):null, col=l?l.color:'', cols=PLAN_TAG_COLORS.indexOf(col)>=0?PLAN_TAG_COLORS:PLAN_TAG_COLORS.concat([col]);
  const sw=cols.map(c=>'<button type="button" class="plsw" data-c="'+c+'" data-v="'+c+'" aria-pressed="'+(c===col)+'" aria-label="'+esc(PLAN_COLOR_NAME[c]())+'" onclick="planLookPick(\'pt_color\',this)"><i></i></button>').join('');
  return uiScreen({title:l?t('plans.tagEdit'):t('plans.tagNew'),body:'<div class="k-body" id="pt_form">'+
      uiField({id:'pt_name',label:t('plans.name'),value:l?l.name:'',place:t('plans.tagPlace'),oninput:'uiDirty(this)'})+
      '<div class="k-stack"><div class="k-sec">'+esc(t('plans.lookColor'))+'</div><div class="plpicks" id="pt_colors">'+sw+'</div></div>'+uiHidden('pt_color',col)+
      '<input type="hidden" id="pt_id" value="'+esc(l?l.id:'')+'">'+
      /* inside the form, under the colours: after it, the form's spare height kept Delete at the keyboard's edge and it jumped */
      (l?uiBtn(t('plans.tagDelete'),"planTagDelete('"+l.id+"')",'ghost danger',' id="pt_del"'):'')+'</div>',
    bar:uiBtn(l?t('plans.save'):t('plans.tagCreate'),'planTagSave()','primary grow k-idle',' data-save id="pt_save"')});
}
function planTagSave(){
  const val=id=>(document.getElementById(id)||{}).value||'', n=document.getElementById('pt_name'), id=val('pt_id'), p=planTagsP();
  if(!folderNameClean(val('pt_name'))){if(n)n.focus();return}
  const same=planLabelNamed(val('pt_name'));
  if(id&&same&&same.id!==id){toast(t('plans.tagTwice'),{kind:'warn'});return}
  const draft=planFormId('pt','#pt_id');
  if(id)planLabelEdit(id,{name:val('pt_name'),color:val('pt_color')});
  else{const made=planLabelAdd(val('pt_name'),val('pt_color'));planLabelSet(p.many?planSelList().map(m=>m.id):p.on?[p.on]:[],made,true)}
  uiFormDone(draft);back();
}
function planTagDelete(id){
  const l=planLabelById(id); if(!l)return;
  confirmSheet(t('plans.tagDeleteQ',{name:l.name}),t('plans.tagDeleteBody'),t('plans.folderDeleteOk'),function(){uiFormDone('pt:'+id);planLabelDelete(id);back()});
}

/* ============================================================
   SCREEN: select several
   ============================================================
   Ticks, and what can be done to all that are ticked. Like the list above, what
   is ticked lives only until something is done with it. */
let PLSEL=null;   // {<plan id>:1}
function planSelOpen(){closeSheet();PLSEL={};go('planSel')}
const planSelList=()=>{const L=planList(), s=PLSEL||{};return(L.active?[L.active]:[]).concat(L.rest).filter(m=>s[m.id])};
function viewPlanSel(){
  if(!PLSEL)PLSEL={};
  const G=planGroups(m=>tr(m.name)), D=planRowData(), n=planSelList().length;
  const row=m=>{const on=!!PLSEL[m.id], x=planRowBits(m,D);
    return uiRow({cls:'plpick plrow',attr:'data-pick="'+esc(m.id)+'" aria-pressed="'+on+'"',pic:x.bar,raw:true,label:esc(m.name),sub:x.sub,
      end:'<span class="plcheck" aria-hidden="true">'+(on?icon('check',16):'')+'</span>',onclick:"planSelTap('"+m.id+"')"})};
  const act=(id,ic,label,fn,cls)=>'<button type="button" class="plact'+(cls||'')+'" id="'+id+'"'+(n?'':' disabled')+' onclick="'+uiAttr(fn)+'">'+icon(ic,22)+'<span>'+esc(label)+'</span></button>';
  return'<div class="plv">'+uiScreen({title:n?t('plans.selectN',{n:n}):t('plans.select'),compact:true,
    body:'<div class="plbody">'+G.filter(g=>g.plans.length).map(g=>'<div class="plgroup"><h3 class="plsec">'+esc(g.folder?g.folder.name:t('plans.noFolder'))+'</h3>'+uiList(g.plans.map(row))+'</div>').join('')+'</div>',
    bar:act('plsfolder','folder',t('plans.toFolder'),'planSelMoveSheet()')+act('plstags','note',t('plans.tags'),"go('planTags',{many:1})")+
      act('plscopy','copy',t('train.planDuplicate'),'planSelCopy()')+act('plsdel','trash',t('plans.folderDeleteOk'),'planSelDelete()',' del')})+'</div>';
}
function planSelTap(id){if(!PLSEL)PLSEL={};if(PLSEL[id])delete PLSEL[id];else PLSEL[id]=1;render()}
function planSelMoveSheet(){
  const row=(fid,label,pic)=>'<button data-to="'+fid+'" onclick="planSelMove(\''+fid+'\')">'+planFolderPic(pic)+'<span class="grow">'+esc(label)+'</span></button>';
  sheet('<h3>'+esc(t('plans.toFolder'))+'</h3><div class="menu emenu" id="plselmove">'+planFolders().map(f=>row(f.id,f.name,f.pic)).join('')+row('',t('plans.noFolder'),null)+'</div>');
}
function planSelMove(fid){
  const f=fid?planFolderById(fid):null, n=planMoveMany(planSelList().map(m=>m.id),f?f.id:'');
  closeSheet();PLSEL=null;back();
  if(n)toast(f?t('plans.picked',{name:f.name,n:n}):t('plans.movedOut'),{kind:'ok'});
}
/* Each copy is made the way one is (planDo 'dup'), for as long as there is room for another. */
function planSelCopy(){
  const all=planSelList(); if(!all.length||proDoor())return;
  let n=0;
  all.forEach(m=>{if(!planRoom())return;const c=planDuplicate(m,t('train.planCopyName',{name:m.name}));if(c){planMove(c,planFolderOf(m));planTagsCopy(m,c);n++}});
  PLSEL=null;back();toast(t('plans.copiedN',{n:n}),{kind:'ok'});
}
function planSelDelete(){
  const all=planSelList(); if(!all.length)return;
  if(ST.draft&&all.some(m=>m.id===ST.draft.mesoId)){planDraftFirst();return}
  confirmSheet(all.length===1?t('train.planDeleteQ',{name:all[0].name}):t('plans.deleteNQ',{n:all.length}),t('plans.deleteNBody'),t('plans.folderDeleteOk'),function(){
    all.forEach(m=>planDelete(m));VW=null;PLSEL=null;back();
  });
}

/* ============================================================
   SEARCH: programmes, folders and days, on the one search screen
   ============================================================ */
function plansSearch(q){
  const words=String(q||'').toLowerCase().split(/\s+/).filter(Boolean), hit=s=>{const x=String(s||'').toLowerCase();return words.every(w=>x.indexOf(w)>=0)};
  const L=planList(), all=(L.active?[L.active]:[]).concat(L.rest,L.archived), D=planRowData();
  const sec=(name,rows)=>rows.length?'<div class="plgroup"><h3 class="plsec">'+esc(name)+'</h3>'+uiList(rows)+'</div>':'';
  const plans=all.filter(m=>hit(m.name+' '+tr(m.name)+' '+planLook(m).note+' '+planLabelsOf(m,D.labels).map(l=>l.name).join(' ')));
  const count=f=>all.filter(m=>!m.archived&&planFolderOf(m)===f.id).length;
  const days=words.length?[].concat.apply([],all.map(m=>m.days.filter(d=>hit(d.name+' '+tr(d.name))).map(d=>({m:m,d:d})))):[];
  const html=sec(t('plans.programs'),plans.map(m=>planRowHtml(m,D,true)))+
    sec(t('plans.folders'),planFolders().filter(f=>hit(f.name)).map(f=>uiRow({raw:true,attr:'data-find="folder"',pic:uiPic('folder'),label:esc(f.name),
      sub:esc(t('plans.entryN',{n:count(f)})),chev:true,onclick:"plansFindFolder('"+f.id+"')"})))+
    sec(t('plans.days'),days.map(x=>uiRow({raw:true,attr:'data-find="day"',label:esc(tr(x.d.name)),sub:esc(x.m.name),chev:true,onclick:"planViewOpen('"+x.m.id+"')"})));
  return'<div class="plv plbody plfind">'+(html||'<p class="muted sm" id="plnofind">'+esc(t('plans.searchNone'))+'</p>')+'</div>';
}
/* From the search to a folder: the list again, that folder open, no gym in the way. */
function plansFindFolder(id){viewSet('plans.gym','');plansOpenSet(id);back()}
if(typeof searchDef==='function')searchDef('plans',{title:()=>t('plans.search'),placeholder:()=>t('plans.searchPlace'),focus:true,body:plansSearch});

/* ============================================================
   SCREENS: a folder's name and look; a programme's name, note and look
   ============================================================
   Typing is a screen of its own, never a sheet. The button shows once
   something differs from what the screen was drawn with (uiDirty), and what
   is typed or picked is kept as a form draft (ui/form-draft.js): the colour
   and the icon are hidden fields, so they are kept like any other.
     planFolder  {id} to change one, {move:<plan id>} to make a folder and put
                 that programme into it; a new folder then offers the list of
                 programmes to add (planPick, fresh)
     planLook    {id} */
const PLAN_COLOR_NAME={'':()=>t('plans.cNone'),red:()=>t('plans.cRed'),orange:()=>t('plans.cOrange'),amber:()=>t('plans.cAmber'),
  green:()=>t('plans.cGreen'),teal:()=>t('plans.cTeal'),blue:()=>t('plans.cBlue'),violet:()=>t('plans.cViolet'),pink:()=>t('plans.cPink')};
function planLookPick(inputId,btn){
  const inp=document.getElementById(inputId); if(!inp)return;
  inp.value=btn.getAttribute('data-v');
  /* A hidden field fires no event of its own: the draft layer and the Save
     button hear this one. */
  inp.dispatchEvent(new Event('input',{bubbles:true}));
  planLookSync(inputId.split('_')[0]);
  uiDirty(inp);
}
/* The pressed swatch and icon follow the two hidden fields — after a tap, and
   after the form draft has filled them in. */
function planLookSync(pre){
  const c=document.getElementById(pre+'_color'), i=document.getElementById(pre+'_icon');
  [[pre+'_colors',c?c.value:''],[pre+'_icons',i?planThing(i.value):''],[pre+'_pics',(document.getElementById(pre+'_pic')||{}).value||'']].forEach(function(x){
    const box=document.getElementById(x[0]); if(!box)return;
    [].forEach.call(box.children,function(b){b.setAttribute('aria-pressed',String(b.getAttribute('data-v')===x[1]))});
  });
  if(pre==='pl')planLookShow();
}

function viewPlanFolder(p){
  p=p||{};
  const f=p.id?planFolderById(p.id):null;
  /* #pf_form is the form's own box: the draft layer watches fields inside it
     and nothing else, so once this screen is left it has nothing to watch. */
  const body='<div class="k-body" id="pf_form">'+
    uiField({id:'pf_name',label:t('plans.name'),value:f?f.name:'',place:t('plans.folderPlace'),oninput:'uiDirty(this)'})+
    planPicStrip(f?f.pic:'')+
    '<input type="hidden" id="pf_id" value="'+esc(f?f.id:'')+'"><input type="hidden" id="pf_move" value="'+esc(p.move||'')+'"></div>';
  return uiScreen({title:f?t('plans.folderEditTitle'):t('plans.folderNewTitle'),body:body,
    bar:uiBtn(f?t('plans.save'):t('plans.folderCreate'),'planFolderSave()','primary grow k-idle',' data-save id="pf_save"')});
}
/* The pictures on the form of a folder: the same set as the chooser's, in one sideways row. */
function planPicStrip(cur){
  return'<div class="k-stack plv"><div class="k-sec">'+esc(t('plans.pics'))+'</div><div class="plstrip" id="pf_pics">'+(planPicKept(cur,k=>k)?[cur]:[]).concat(PLAN_PICS,PLAN_PICS_CALM).map(k=>{const v=planPicOk(k);
    return'<button type="button" class="plpic" data-v="'+v+'" aria-pressed="'+(v===cur)+'" aria-label="'+uiAttr(planPicName('plans.pic.'+k))+'" onclick="planLookPick(\'pf_pic\',this)"><img src="'+planPicSrc(k)+'" alt="" width="82" height="82" loading="lazy" decoding="async"></button>'}).join('')+'</div></div>'+uiHidden('pf_pic',cur);
}
function viewPlanLook(p){
  const m=ST.mesos.find(x=>x.id===(p&&p.id));
  if(!m)return uiScreen({title:t('plans.lookTitle'),body:''});
  const look=planLook(m);
  const body='<div class="k-body" id="pl_form"><div class="plv" id="pl_show" aria-hidden="true">'+planLookRow(m,m.name,look)+'</div>'+
    uiField({id:'pl_name',label:t('plans.name'),value:m.name,oninput:'planLookShow();uiDirty(this)'})+
    uiStack(uiField({id:'pl_goal',label:t('plans.lookGoal'),value:look.goal,place:t('plans.lookGoalPlace'),oninput:'planLookShow();uiDirty(this)'}),
    '<p class="tiny muted" id="pl_goalhint">'+esc(t(planPeakAhead(m)?'plans.lookGoalPeak':'plans.lookGoalFood',{kind:DIET_KIND_N[dietKind(ST.profile.goal)]}))+'</p>')+
    uiField({id:'pl_note',rows:4,label:t('plans.lookNote'),value:look.note,place:t('plans.lookNotePlace'),oninput:'uiDirty(this)'})+
    planLookPickers(m,look)+
    '<input type="hidden" id="pl_id" value="'+esc(m.id)+'"></div>';
  return uiScreen({title:t('plans.lookTitle'),body:body,
    bar:uiBtn(t('plans.save'),'planLookSave()','primary grow k-idle',' data-save id="pl_save"')});
}
const planFormId=(pre,idSel)=>{const e=document.querySelector(idSel);return pre+':'+((e&&e.value)||'new')};
function plansAfterRender(now){
  /* An open folder stands on the body, not inside the page: the page is moved by a transform while it slides in
     (ui/transition.js) and scaled under a sheet, and a fixed layer inside a transformed one is pinned to that layer
     instead of the screen — the card stood 75 px off and then jumped (screen-stability, 28 Dec). */
  document.querySelectorAll('body > .plfo').forEach(function(e){e.remove()});
  const fo=now==='plans'&&V().querySelector('#plfo'); if(fo)document.body.appendChild(fo);
  /* Back on the list, the folder a programme was being added to is not remembered. */
  const at=NAV[NAV.length-1]; if(now==='plans'&&at&&at.params&&at.params.dir&&!SHEET)at.params.dir='';
  const form=now==='planFolder'?['pf','#pf_id','#pf_form','#pf_name',FOLDER_NAME_MAX]:now==='planLook'?['pl','#pl_id','#pl_form','#pl_name',60]:
    now==='planTag'?['pt','#pt_id','#pt_form','#pt_name',FOLDER_NAME_MAX]:null;
  if(!form||!document.querySelector(form[3]))return;
  document.querySelector(form[3]).maxLength=form[4];
  const note=document.querySelector('#pl_note'); if(note)note.maxLength=PLAN_NOTE_MAX;
  uiFormDraft(planFormId(form[0],form[1]),form[2]);
  planLookSync(form[0]);
}
function planFolderSave(){
  const val=id=>(document.getElementById(id)||{}).value||'';
  const n=document.querySelector('#pf_name'), id=val('pf_id'), move=val('pf_move');
  const name=folderNameClean(n?n.value:''), look={pic:val('pf_pic')};
  if(!name){if(n)n.focus();return}
  const draft=planFormId('pf','#pf_id');
  let made=id;
  if(id){planFolderRename(id,name);planFolderLook(id,look)} else made=planFolderAdd(name,look);
  const moved=move&&made?ST.mesos.find(x=>x.id===move):null;
  if(moved)planMove(moved,made);
  uiFormDone(draft);
  /* It stands open on the list, with no gym chosen that would hide it. */
  if(!id&&made){plansOpenSet(made);viewSet('plans.gym','')}
  /* A folder just made, with programmes it could hold: the list to tick takes
     this screen's place, so Back from it is the list of programmes. */
  if(!id&&made&&!moved&&planPickList(made).length){
    PPK={folder:made,sel:{}};
    NAV[NAV.length-1]={screen:'planPick',params:{folder:made,fresh:true}};
    render();window.scrollTo(0,0);return;
  }
  back();
  if(moved)toast(t('plans.moved',{name:name}));
}
function planLookSave(){
  const val=id=>(document.getElementById(id)||{}).value||'';
  const m=ST.mesos.find(x=>x.id===val('pl_id')), n=document.querySelector('#pl_name');
  if(!m){back();return}
  if(!val('pl_name').trim()){if(n)n.focus();return}
  const draft=planFormId('pl','#pl_id');
  planLookSet(m,{name:val('pl_name'),goal:val('pl_goal'),note:val('pl_note'),color:val('pl_color'),icon:val('pl_icon')});
  uiFormDone(draft);
  back();
}
if(typeof uiFormDef==='function'){
  uiFormDef('pf',{get title(){return t('plans.folderNewTitle')},open:function(f){go('planFolder',{id:f.pf_id||'',move:f.pf_move||''})}});
  uiFormDef('pt',{get title(){return t('plans.tagNew')},open:function(f){go('planTag',{id:f.pt_id||''})}});
  uiFormDef('pl',{get title(){return t('plans.lookTitle')},open:function(f){go('planLook',{id:f.pl_id||''})}});
}
