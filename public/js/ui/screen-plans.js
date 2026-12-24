/* OVERHUMAN — screen: My programs.

   Every programme the lifter has, in folders they make themselves, each with
   its state: on, left unfinished, finished. The way in is the first row of
   the Training tab (plansEntry).

   Ivan, 24 Dec: «Треба щоб були папки. І можливість сортувати все самостійно.
   Також щоб це підходило під всі типи програм з цілями / стратегією і без.» So
   the folders are the page: each holds programmes and workouts, stands where the
   lifter put it, and everything in it does too — dragged, or moved a step at a
   time from its own menu. "Recent first" and "By name" are ways of looking that
   leave that order alone.
   A folder, when it is made, offers the programmes to put in it at once.

   A row and a programme opened are ui/plan-card.js, its actions ui/plan-sheet.js,
   dragging ui/plan-drag.js. The data and the rules are domain/plan-folders.js and
   plan-status.js. */

/* The row that opens the screen. Empty when there is nothing to open. */
function plansEntry(){
  const L=planList(), n=(L.active?1:0)+L.rest.length, f=planFolders().length;
  if(!n&&!f&&!L.archived.length)return'';
  const sub=[t('plans.entryN',{n:n})].concat(f?[t('plans.entryFolders',{n:f})]:[]).join(' · ');
  return'<div id="plansentry">'+uiList([uiRow({cls:'plentry',pic:uiPic('folder'),raw:true,label:esc(t('plans.title')),sub:esc(sub),chev:true,onclick:"go('plans')"})])+'</div>';
}

/* From the top: the programme that is on, as a card; the folders, with everything in them, in the lifter's own order;
   what is in none; the workouts done without a plan; an empty workout to start now. One that is on stands in its
   folder as well, where the lifter put it. */
function viewPlans(){
  const top=NAV[NAV.length-1];
  if(top&&top.screen==='plans'&&top.params&&top.params.dir&&!SHEET)top.params.dir='';   // the folder a new one was asked for is over once this page is back
  const S=planShelves(x=>x.s?freeWorkoutName(x.s):tr(x.name)), L=planList(), n=(L.active?1:0)+L.rest.length, F=S.folders;
  const only=n===1&&L.active&&!F.length&&!S.free.length, sort=planSort(), parts=[], lib=[];
  if(!n)parts.push('<div class="k-group" id="plnone"><div class="k-sec">'+esc(t('plans.first'))+'</div>'+planWays('')+'</div>');
  if(L.active)parts.push(planActiveCard(L.active));
  const many=n+S.free.length+F.reduce((a,g)=>a+g.items.filter(x=>x.w).length,0)>1;
  if(n||F.length){
    const make=(id,ic,label,fn)=>'<button type="button" class="k-btn" id="'+id+'" onclick="'+fn+'">'+icon(ic,18)+'<span>'+esc(label)+'</span></button>';
    lib.push('<div class="plsec" id="plprogs"><h3>'+esc(F.length?t('plans.folders'):only?t('plans.another'):t('plans.programs'))+'</h3>'+
        (many?'<button type="button" class="plsort" id="plsort" aria-label="'+esc(t('plans.sortBtn',{name:planSortName(sort)}))+'" onclick="planSortSheet()">'+icon('sliders',16)+'<span>'+esc(planSortName(sort))+'</span></button>':'')+'</div>'+
      '<div class="pltwo plmk">'+(n?make('plnew','plus',t('plans.newProgram'),"planNewSheet('')"):'')+make('plnewfolder','folderPlus',t('plans.newFolder'),"go('planFolder')")+'</div>');
  }
  const loose=only?[]:S.loose, groups=F.map(planFolderBlock);
  if(loose.length)groups.push((F.length?'<div class="k-sec plnof">'+esc(t('plans.noFolder'))+'</div>':'')+'<div class="pllist" id="plloose" data-in="" data-kind="m">'+loose.map(planItemHtml).join('')+'</div>');
  /* Where to drop a row to take it out of its folder, while nothing else stands there: seen only during a drag. */
  const out=(k,has)=>F.length&&!has?'<div class="plout" data-kind="'+k+'">'+esc(t('plans.dropOut'))+'</div>':'';
  groups.push(out('m',loose.length),freeWorkoutsHtml(S.free),out('w',S.free.length));
  if(groups.join(''))lib.push('<div id="plgroups">'+groups.join('')+'</div>');
  if(lib.length)parts.push('<div class="pllib">'+lib.join('')+'</div>');
  parts.push('<div id="plquick">'+uiList([uiRow({pic:uiPic('plus'),raw:true,attr:'id="plempty"',label:esc(t('plans.emptyStart')),sub:esc(t('plans.emptySub')),chev:true,onclick:'planEmptyStart()'})])+'</div>');
  return uiScreen({title:t('plans.title'),body:parts.join(''),
    right:n||L.archived.length?'<button type="button" class="iconbtn plain" id="plmenu" aria-label="'+esc(t('plans.menu'))+'" onclick="planMenuSheet()">'+icon('more',20)+'</button>':''});
}
const planSortName=v=>t(v==='recent'?'plans.sortRecent':v==='name'?'plans.sortName':'plans.sortManual');
function planMenuSheet(){
  const a=planList().archived.length;
  sheet('<h3>'+esc(t('plans.title'))+'</h3><div class="menu emenu">'+planMenuRow('sliders',t('plans.sortTitle'),'planSortSheet()',planSortName(planSort()),'sort')+
    (a?planMenuRow('archive',t('train.archive'),'planArchiveSheet()',t('plans.entryN',{n:a})):'')+'</div>');
}

/* ---------- a new programme ----------
   Four ways, and the one begun and not finished, if there is one. On the page itself while there is no programme yet;
   behind "New program" after. `dir` is the folder it was asked for in. */
function planWays(dir){
  const mb=(ST.planDraft||{}).mb, row=(way,ic,label,sub)=>uiRow({pic:uiPic(ic),raw:true,attr:'data-way="'+way+'"',label:esc(label),sub:esc(sub),chev:true,onclick:"planWay('"+way+"','"+dir+"')"});
  return'<div class="plways">'+uiList((mb&&(mb.days||[]).some(d=>(d.slots||[]).length)?[row('draft','edit',t('plans.wDraft',{name:mb.name||t('plans.wDraftNo')}),t('plans.wDraftSub'))]:[]).concat([
    row('pick','target',t('plans.wPick'),t('plans.wPickSub')),row('ready','clipboardPlus',t('plans.wReady'),t('plans.wReadySub')),
    row('own','edit',t('plans.wOwn'),t('plans.wOwnSub')),row('bring','download',t('plans.wBring'),t('plans.wBringSub'))]))+'</div>';
}
function planNewSheet(dir){
  const f=dir?planFolderById(dir):null;
  sheet('<h3>'+esc(t('plans.newProgram'))+'</h3>'+(f?'<p class="sm muted" id="howdir">'+esc(t('plans.howDir',{name:f.name}))+'</p>':'')+planWays(f?f.id:''));
}
function planWay(way,dir){
  const top=NAV[NAV.length-1]; if(top&&top.screen==='plans')top.params=Object.assign({},top.params,{dir:dir||''});
  closeSheet();
  if(way==='draft'){if(mbResume())go('mesoNew')}
  else if(way==='pick')lkPlan();
  else if(way==='ready')go('lib');
  else if(way==='own')mbQuick();
  else go('progImport');
}
/* The empty workout: an open one is finished or thrown away first, the same
   question every other start asks (ui/plan-switch.js). */
function planEmptyStart(){
  if(ST.draft){planDraftFirst();return}
  beginEmpty();
}
/* One folder: its head — the grip, a tap folds it, the dots open its menu — and under it what is in it. Folded, it
   still says how many it holds and, on a line of its own, which one that is on is inside. */
function planFolderBlock(g){
  const f=g.folder, n=g.items.length, on=g.items.find(x=>x.m&&x.m.active), id=f.id;
  const count=n?t('plans.entryN',{n:n}):t('plans.folderNone'), act=f.shut&&on?t('plans.folderActive',{name:on.m.name}):'';
  return'<section class="plfolder" data-folder="'+esc(id)+'"><div class="plfhead">'+planGrip()+
      '<button type="button" class="plftog" aria-expanded="'+(!f.shut)+'" onclick="planFolderToggle(\''+id+'\')">'+planTile(f.icon,f.color)+
        '<span class="pltx"><b class="plfname">'+esc(f.name)+'</b><span class="k-sub">'+esc(count)+'</span>'+(act?'<span class="k-sub plfon">'+esc(act)+'</span>':'')+'</span>'+
        '<span class="plfchev" aria-hidden="true">'+icon(f.shut?'fwd':'down',16)+'</span></button>'+
      '<button type="button" class="plmore plfmore" aria-label="'+esc(t('plans.folderMenu',{name:f.name}))+'" onclick="planFolderSheet(\''+id+'\')">'+icon('more',20)+'</button></div>'+
    '<div class="plin" data-in="'+esc(id)+'"'+(f.shut?' hidden':'')+'>'+(n?g.items.map(planItemHtml).join(''):
      '<div class="plfempty"><p class="tiny muted">'+esc(t('plans.folderEmpty'))+'</p><div class="pltwo">'+
        uiBtn(t('plans.newProgram'),"planNewIn('"+id+"')",'',' data-add="new" aria-label="'+esc(t('plans.addNewHere'))+'"')+uiBtn(t('plans.addExisting'),"planPickOpen('"+id+"')",'',' data-add="existing"')+'</div></div>')+'</div></section>';
}
function planFolderToggle(id){
  const f=planFolderById(id); if(!f)return;
  planFolderShut(id,!f.shut);render();
}

/* ---------- into a folder ---------- */
const planMenuRow=(ic,label,fn,sub,act)=>'<button data-act="'+(act||ic)+'" onclick="'+fn+'"><span class="emic">'+icon(ic,18)+'</span><span class="grow">'+esc(label)+
  (sub?'<small>'+esc(sub)+'</small>':'')+'</span></button>';
const planAddRows=id=>planMenuRow('plus',t('plans.addNewHere'),"planNewIn('"+id+"')",t('plans.addNewSub'),'new')+
  planMenuRow('check',t('plans.addExisting'),"planPickOpen('"+id+"')",t('plans.addExistingSub'),'existing');
/* A new programme, made in this folder: the same ways any programme is made, with the folder riding on the route
   (screen-meso.js, planDirNow). */
function planNewIn(id){planNewSheet(id)}

/* A folder's own actions. A popup: a choice between a few things. */
function planFolderSheet(id){
  const f=planFolderById(id); if(!f)return;
  const all=planFolders(), at=all.findIndex(x=>x.id===id), n=planPeers(id,id).length;
  const step=(act,ic,label,by,off)=>'<button data-act="'+act+'" onclick="planFolderStep(\''+id+'\','+by+')"'+(off?' disabled':'')+'><span class="emic">'+icon(ic,18)+'</span><span class="grow">'+esc(label)+'</span></button>';
  sheet('<div class="emhead"><h3 style="overflow-wrap:anywhere">'+esc(f.name)+'</h3></div>'+
    '<p class="tiny muted" id="planspot">'+esc((n?t('plans.entryN',{n:n}):t('plans.folderNone'))+' · '+t('plans.spot',{at:at+1,of:all.length}))+'</p>'+
    '<div class="menu emenu" id="planplace">'+step('up','arrowUp',t('plans.up'),-1,at<1)+step('down','arrowDown',t('plans.down'),1,at>=all.length-1)+'</div>'+
    '<div class="menu emenu">'+planAddRows(id)+
      (planGroups(m=>m.name).some(g=>g.folder&&g.folder.id===id&&g.plans.length)?planMenuRow('send',t('progshare.sendFolder'),"progSendSheet('folder','"+id+"')",t('progshare.sendSub')):'')+
      planMenuRow('edit',t('plans.folderEditTitle'),"closeSheet();go('planFolder',{id:'"+id+"'})",t('plans.folderEdit'))+
    '</div>'+
    '<button class="btn block ghost danger" style="margin-top:14px" data-act="delete" onclick="planFolderAskDelete(\''+id+'\')">'+
      icon('trash',16)+' '+esc(t('plans.folderDelete'))+'</button>');
}
function planFolderAskDelete(id){
  const f=planFolderById(id); if(!f){closeSheet();return}
  confirmSheet(t('plans.folderDeleteQ',{name:f.name}),t('plans.folderDeleteBody'),t('plans.folderDeleteOk'),function(){
    planFolderDelete(id);render();toast(t('plans.folderDeleted'));
  });
}
function planFolderStep(id,by){
  const at=planFolders().findIndex(f=>f.id===id);
  if(planFolderReorder(at,at+by))render();
  planFolderSheet(id);
}

/* How the programmes are listed. A choice of three. */
function planSortSheet(){
  const cur=planSort();
  const row=(v,label,sub)=>'<button data-sort-by="'+v+'" aria-pressed="'+(v===cur)+'" onclick="planSortDo(\''+v+'\')"><span class="grow">'+esc(label)+
    (sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+(v===cur?icon('check',18):'')+'</button>';
  sheet('<h3>'+esc(t('plans.sortTitle'))+'</h3><p class="tiny muted">'+esc(t('plans.sortLead'))+'</p><div class="menu emenu" id="plsorts">'+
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
  const S=planShelves();
  return S.folders.reduce((a,g)=>a.concat(g.folder.id===fid?[]:g.items),[]).concat(S.loose,S.free);
}
function viewPlanPick(p){
  const f=planFolderById(p&&p.folder);
  if(!f)return uiScreen({title:t('plans.addExisting'),body:''});
  if(!PPK||PPK.folder!==f.id)PPK={folder:f.id,sel:{}};
  const all=planPickList(f.id), n=all.filter(m=>PPK.sel[m.id]).length;
  const rows=all.map(m=>{
    const on=!!PPK.sel[m.id], cur=planInFolder(m.id);
    return uiRow({cls:'plpick',attr:'data-pick="'+esc(m.id)+'" aria-pressed="'+on+'"',pic:m.m?planPic(m.m,planLook(m.m)):planTile('barbell',''),raw:true,
      label:esc(planItemName(m)),sub:esc(cur?t('plans.pickIn',{name:planFolderById(cur).name}):t('plans.noFolder')),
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
const PLAN_ICON_NAME={'':()=>t('plans.iProgram'),folder:()=>t('plans.iFolder'),barbell:()=>t('plans.iBarbell'),flame:()=>t('plans.iFlame'),
  flash:()=>t('plans.iFlash'),heart:()=>t('plans.iHeart'),star:()=>t('plans.iStar'),target:()=>t('plans.iTarget'),calendar:()=>t('plans.iCalendar'),
  trendUp:()=>t('plans.iTrendUp'),weight:()=>t('plans.iWeight'),person:()=>t('plans.iPerson'),timer:()=>t('plans.iTimer')};
/* The colour swatches and the icons, as two rows of buttons over two hidden
   fields (#<pre>_color, #<pre>_icon). `icons` is the set on offer; '' is the
   programme's own default drawing. */
function planLookPickers(pre,color,ic,icons){
  const sw=PLAN_COLORS.map(c=>'<button type="button" class="plsw" data-c="'+c+'" data-v="'+c+'" aria-pressed="'+(c===color)+'" aria-label="'+esc(PLAN_COLOR_NAME[c]())+'" '+
    'onclick="planLookPick(\''+pre+'_color\',this)"><i></i></button>').join('');
  const ics=icons.map(i=>'<button type="button" class="plic" data-v="'+i+'" aria-pressed="'+(i===ic)+'" aria-label="'+esc(PLAN_ICON_NAME[i]())+'" '+
    'onclick="planLookPick(\''+pre+'_icon\',this)">'+icon(i||'meso',20)+'</button>').join('');
  return'<div class="k-stack"><div class="k-sec">'+esc(t('plans.lookColor'))+'</div><div class="plpicks" id="'+pre+'_colors">'+sw+'</div></div>'+
    '<div class="k-stack"><div class="k-sec">'+esc(t('plans.lookIcon'))+'</div><div class="plpicks pltile" id="'+pre+'_icons"'+(color?' data-c="'+color+'"':'')+'>'+ics+'</div></div>'+
    uiHidden(pre+'_color',color)+uiHidden(pre+'_icon',ic);
}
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
   after the form draft has filled them in. The icons wear the chosen colour. */
function planLookSync(pre){
  const c=document.getElementById(pre+'_color'), i=document.getElementById(pre+'_icon'); if(!c||!i)return;
  [[pre+'_colors',c.value],[pre+'_icons',i.value]].forEach(function(x){
    const box=document.getElementById(x[0]); if(!box)return;
    [].forEach.call(box.children,function(b){b.setAttribute('aria-pressed',String(b.getAttribute('data-v')===x[1]))});
  });
  const box=document.getElementById(pre+'_icons');
  if(box){if(c.value)box.setAttribute('data-c',c.value); else box.removeAttribute('data-c')}
}

function viewPlanFolder(p){
  p=p||{};
  const f=p.id?planFolderById(p.id):null;
  /* #pf_form is the form's own box: the draft layer watches fields inside it
     and nothing else, so once this screen is left it has nothing to watch. */
  const body='<div class="k-body" id="pf_form">'+
    uiField({id:'pf_name',label:t('plans.name'),value:f?f.name:'',place:t('plans.folderPlace'),oninput:'uiDirty(this)'})+
    planLookPickers('pf',f?f.color:'',f?f.icon:'folder',PLAN_ICONS)+
    '<input type="hidden" id="pf_id" value="'+esc(f?f.id:'')+'"><input type="hidden" id="pf_move" value="'+esc(p.move||'')+'"></div>';
  return uiScreen({title:f?t('plans.folderEditTitle'):t('plans.folderNewTitle'),body:body,
    bar:uiBtn(f?t('plans.save'):t('plans.folderCreate'),'planFolderSave()','primary grow k-idle',' data-save id="pf_save"')});
}
function viewPlanLook(p){
  const m=ST.mesos.find(x=>x.id===(p&&p.id));
  if(!m)return uiScreen({title:t('plans.lookTitle'),body:''});
  const look=planLook(m);
  const body='<div class="k-body" id="pl_form">'+
    uiField({id:'pl_name',label:t('plans.name'),value:m.name,oninput:'uiDirty(this)'})+
    uiField({id:'pl_goal',label:t('plans.lookGoal'),value:look.goal,place:t('plans.lookGoalPlace'),oninput:'uiDirty(this)'})+
    uiField({id:'pl_note',label:t('plans.lookNote'),value:look.note,place:t('plans.lookNotePlace'),oninput:'uiDirty(this)'})+
    planLookPickers('pl',look.color,look.icon,[''].concat(PLAN_ICONS.filter(i=>i!=='folder')))+
    '<input type="hidden" id="pl_id" value="'+esc(m.id)+'"></div>';
  return uiScreen({title:t('plans.lookTitle'),body:body,
    bar:uiBtn(t('plans.save'),'planLookSave()','primary grow k-idle',' data-save id="pl_save"')});
}
const planFormId=(pre,idSel)=>{const e=document.querySelector(idSel);return pre+':'+((e&&e.value)||'new')};
function plansAfterRender(now){
  const form=now==='planFolder'?['pf','#pf_id','#pf_form','#pf_name',FOLDER_NAME_MAX]:now==='planLook'?['pl','#pl_id','#pl_form','#pl_name',60]:null;
  if(!form||!document.querySelector(form[3]))return;
  document.querySelector(form[3]).maxLength=form[4];
  const note=document.querySelector('#pl_note'), goal=document.querySelector('#pl_goal');
  if(note)note.maxLength=PLAN_NOTE_MAX; if(goal)goal.maxLength=PLAN_GOAL_MAX;
  uiFormDraft(planFormId(form[0],form[1]),form[2]);
  planLookSync(form[0]);
}
function planFolderSave(){
  const val=id=>(document.getElementById(id)||{}).value||'';
  const n=document.querySelector('#pf_name'), id=val('pf_id'), move=val('pf_move');
  const name=folderNameClean(n?n.value:''), look={color:val('pf_color'),icon:val('pf_icon')};
  if(!name){if(n)n.focus();return}
  const draft=planFormId('pf','#pf_id');
  let made=id;
  if(id){planFolderRename(id,name);planFolderLook(id,look)} else made=planFolderAdd(name,look);
  const moved=move&&made?planItem(move):null;
  if(moved)planPut(moved.id,made);
  uiFormDone(draft);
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
  uiFormDef('pl',{get title(){return t('plans.lookTitle')},open:function(f){go('planLook',{id:f.pl_id||''})}});
}
