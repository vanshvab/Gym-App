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
     tell folders and programmes apart at a glance  a colour and an icon each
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

function viewPlans(){
  const G=planGroups(m=>tr(m.name)), L=planList(), folders=G.filter(g=>g.folder), loose=G[G.length-1].plans;
  /* Two sections: starting now, and the programmes. "Quick start" is one row
     of the list kind — an empty workout, exercises added as it goes — and the
     programmes' own section carries the two ways to make one as square icon
     buttons in its header, each named for VoiceOver (Ivan, 15 Dec: picked Q1
     over a black full-width button, «Дивний дизайн. Треба краще»). Before it
     they were two named buttons side by side (14 Dec, «Варіант а»). */
  const ib=(id,ic,label,fn)=>'<button type="button" class="k-btn" id="'+id+'" aria-label="'+esc(label)+'" onclick="'+uiAttr(fn)+'">'+icon(ic,20)+'</button>';
  const parts=['<div class="k-group" id="plquick"><div class="k-sec">'+esc(t('plans.quickStart'))+'</div>'+
      uiList([uiRow({pic:uiPic('plus'),raw:true,attr:'id="plempty"',label:esc(t('plans.emptyStart')),sub:esc(t('plans.emptySub')),chev:true,onclick:'planEmptyStart()'})])+'</div>',
    freeWorkoutsHtml(),
    '<div class="k-head plhead" id="plprogs"><div class="k-sec">'+esc(t('plans.programs'))+'</div><span class="k-headr">'+
      ib('plnew','clipboardPlus',t('plans.newProgram'),"go('how')")+ib('plnewfolder','folderPlus',t('plans.newFolder'),"go('planFolder')")+'</span></div>'];
  /* Every place a programme can be dropped is marked data-dropf (plan-drag.js):
     each folder, and the programmes in none. */
  const groups=folders.map(planFolderBlock);
  if(loose.length||folders.length)groups.push('<div class="k-stack plgroup" id="plloose" data-dropf="">'+
    (folders.length?'<div class="k-sec">'+esc(t('plans.noFolder'))+'</div>':'')+(loose.length?uiList(loose.map(planRowHtml)):'')+'</div>');
  if(groups.length)parts.push('<div class="k-body" id="plgroups">'+groups.join('')+'</div>');
  else parts.push('<div class="k-stack" id="plnone"><b>'+esc(t('plans.none'))+'</b>'+
    '<p class="muted sm">'+esc(t('plans.noneSub'))+'</p></div>');
  if(L.archived.length)parts.push('<div id="plarchive">'+uiList([uiRow({pic:uiPic('archive'),raw:true,label:esc(t('train.archive')),
    value:String(L.archived.length),chev:true,onclick:'planArchiveSheet()'})])+'</div>');
  return uiScreen({title:t('plans.title'),body:parts.join(''),
    right:'<button type="button" class="iconbtn plain" id="plsort" aria-label="'+esc(t('plans.sortBtn'))+'" onclick="planSortSheet()">'+icon('sliders',20)+'</button>'});
}
/* The empty workout: an open one is finished or thrown away first, the same
   question every other start asks (ui/plan-switch.js). */
function planEmptyStart(){
  if(ST.draft){planDraftFirst();return}
  beginEmpty();
}
/* One folder: its head — a tap folds it, the dots open its menu — and under
   it its programmes and the way to add one. Folded shut, it still says how
   many it holds and whether the one that is on is inside. */
function planFolderBlock(g){
  const f=g.folder, n=g.plans.length, on=g.plans.some(m=>m.active);
  const inside=f.shut?'':n?
    uiList(g.plans.map(planRowHtml).concat([uiRow({cls:'pladd',pic:uiPic('plus'),raw:true,label:esc(t('plans.addRow')),onclick:"planAddSheet('"+f.id+"')"})])):
    '<div class="k-stack plfempty"><p class="tiny dim">'+esc(t('plans.folderEmpty'))+'</p>'+
      uiBtn(t('plans.addNewHere'),"planNewIn('"+f.id+"')",'primary',' data-add="new"')+
      uiBtn(t('plans.addExisting'),"planPickOpen('"+f.id+"')",'',' data-add="existing"')+'</div>';
  return'<div class="k-stack plgroup plfolder" data-folder="'+esc(f.id)+'" data-dropf="'+esc(f.id)+'">'+
    '<div class="plfhead">'+
      /* Read aloud as "Cut 2027, 2 programs" — the bare figure beside the name says nothing by ear. */
      '<button type="button" class="plftog" aria-expanded="'+(!f.shut)+'" aria-label="'+esc(f.name+', '+t('plans.entryN',{n:n})+(f.shut&&on?', '+t('plans.folderActive'):''))+'" onclick="planFolderToggle(\''+f.id+'\')">'+
        '<span class="plfchev" aria-hidden="true">'+icon(f.shut?'fwd':'down',16)+'</span>'+
        planTile(f.icon,f.color)+
        '<span class="plfname">'+esc(f.name)+'</span>'+
        (f.shut&&on?'<span class="pill ok">'+esc(t('plans.folderActive'))+'</span>':'')+
        '<span class="plfn">'+n+'</span>'+
      '</button>'+
      '<button type="button" class="iconbtn plain plfmore" aria-label="'+esc(t('plans.folderMenu',{name:f.name}))+'" onclick="planFolderSheet(\''+f.id+'\')">'+icon('more',20)+'</button>'+
    '</div>'+inside+'</div>';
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
      planMenuRow('edit',t('plans.folderEditTitle'),"closeSheet();go('planFolder',{id:'"+id+"'})",t('plans.folderEdit'))+
      (planFolders().length>1?planMenuRow('drag',t('plans.folderOrder'),'planFolderOrderSheet()'):'')+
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
    return uiRow({cls:'plpick',attr:'data-pick="'+esc(m.id)+'" aria-pressed="'+on+'"',pic:planTile(look.icon||'meso',look.color),raw:true,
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
  const note=document.querySelector('#pl_note'); if(note)note.maxLength=PLAN_NOTE_MAX;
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
  const moved=move&&made?ST.mesos.find(x=>x.id===move):null;
  if(moved)planMove(moved,made);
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
  planLookSet(m,{name:val('pl_name'),note:val('pl_note'),color:val('pl_color'),icon:val('pl_icon')});
  uiFormDone(draft);
  back();
}
if(typeof uiFormDef==='function'){
  uiFormDef('pf',{get title(){return t('plans.folderNewTitle')},open:function(f){go('planFolder',{id:f.pf_id||'',move:f.pf_move||''})}});
  uiFormDef('pl',{get title(){return t('plans.lookTitle')},open:function(f){go('planLook',{id:f.pl_id||''})}});
}
