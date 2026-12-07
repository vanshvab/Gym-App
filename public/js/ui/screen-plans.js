/* OVERHUMAN — screen: My programs.

   Every programme the lifter has, in folders they make themselves, each with
   its state: on, left unfinished, finished. The way in is the first row of
   the Training tab (plansEntry) — the list used to sit at the bottom of the
   "What do we train?" screen, behind a row called "Another program", and the
   owner did not find it.

   A folder is made, renamed and deleted here; a programme is moved, ordered
   and acted on from its own sheet (ui/plan-sheet.js). The data and the rules
   are domain/plan-folders.js and plan-status.js. */

/* The row that opens the screen. Empty when there is nothing to open. */
function plansEntry(){
  const L=planList(), n=(L.active?1:0)+L.rest.length, f=planFolders().length;
  if(!n&&!f&&!L.archived.length)return'';
  const sub=[t('plans.entryN',{n:n})].concat(f?[t('plans.entryFolders',{n:f})]:[]).join(' · ');
  return'<div id="plansentry">'+uiList([uiRow({pic:uiPic('folder'),raw:true,label:esc(t('plans.title')),sub:esc(sub),chev:true,onclick:"go('plans')"})])+'</div>';
}

function viewPlans(){
  const G=planGroups(), L=planList(), folders=G.filter(g=>g.folder), loose=G[G.length-1].plans;
  const parts=['<div class="placts">'+uiBtn(t('plans.newProgram'),"go('how')",'primary',' id="plnew"')+
    uiBtn(t('plans.newFolder'),"go('planFolder')",'',' id="plnewfolder"')+'</div>'];
  folders.forEach(g=>parts.push(planFolderBlock(g)));
  if(loose.length)parts.push('<div class="k-stack" id="plloose">'+
    (folders.length?'<div class="k-sec">'+esc(t('plans.noFolder'))+'</div>':'')+uiList(loose.map(planRowHtml))+'</div>');
  if(!folders.length&&!loose.length)parts.push('<div class="k-stack" id="plnone"><b>'+esc(t('plans.none'))+'</b>'+
    '<p class="muted sm">'+esc(t('plans.noneSub'))+'</p></div>');
  if(L.archived.length)parts.push('<div id="plarchive">'+uiList([uiRow({pic:uiPic('archive'),raw:true,label:esc(t('train.archive')),
    value:String(L.archived.length),chev:true,onclick:'planArchiveSheet()'})])+'</div>');
  return uiScreen({title:t('plans.title'),body:parts.join('')});
}
/* One folder: its head — a tap folds it, the dots open its menu — and its
   programmes under it. Folded shut, it still says how many it holds and
   whether the one that is on is inside. */
function planFolderBlock(g){
  const f=g.folder, n=g.plans.length, on=g.plans.some(m=>m.active);
  return'<div class="k-stack plfolder" data-folder="'+esc(f.id)+'">'+
    '<div class="plfhead">'+
      /* Read aloud as "Cut 2027, 2 programs" — the bare figure beside the name says nothing by ear. */
      '<button type="button" class="plftog" aria-expanded="'+(!f.shut)+'" aria-label="'+esc(f.name+', '+t('plans.entryN',{n:n})+(f.shut&&on?', '+t('plans.folderActive'):''))+'" onclick="planFolderToggle(\''+f.id+'\')">'+
        '<span class="plfchev" aria-hidden="true">'+icon(f.shut?'fwd':'down',16)+'</span>'+
        '<span class="plfname">'+esc(f.name)+'</span>'+
        (f.shut&&on?'<span class="pill ok">'+esc(t('plans.folderActive'))+'</span>':'')+
        '<span class="plfn">'+n+'</span>'+
      '</button>'+
      '<button type="button" class="iconbtn plain plfmore" aria-label="'+esc(t('plans.folderMenu',{name:f.name}))+'" onclick="planFolderSheet(\''+f.id+'\')">'+icon('more',20)+'</button>'+
    '</div>'+
    (f.shut?'':n?uiList(g.plans.map(planRowHtml)):'<p class="tiny dim plfempty">'+esc(t('plans.folderEmpty'))+'</p>')+
  '</div>';
}
function planFolderToggle(id){
  const f=planFolderById(id); if(!f)return;
  planFolderShut(id,!f.shut);render();
}

/* A folder's own actions. A popup: a choice between a few things. */
function planFolderSheet(id){
  const f=planFolderById(id); if(!f)return;
  const row=(ic,label,fn)=>'<button data-act="'+ic+'" onclick="'+fn+'"><span class="emic">'+icon(ic,18)+'</span><span class="grow">'+esc(label)+'</span></button>';
  sheet('<div class="emhead"><h3 style="overflow-wrap:anywhere">'+esc(f.name)+'</h3></div>'+
    '<div class="menu emenu">'+
      row('edit',t('plans.folderRename'),"closeSheet();go('planFolder',{id:'"+id+"'})")+
      (planFolders().length>1?row('drag',t('plans.folderOrder'),'planFolderOrderSheet()'):'')+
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

/* ============================================================
   SCREEN: a folder's name — new, or renamed
   ============================================================
   Typing is a screen of its own, never a sheet. params: {id} to rename,
   {move:<plan id>} to make a folder and put that programme into it. The
   button shows once the name differs from what the screen was drawn with
   (uiDirty), and what is typed is kept as a form draft (ui/form-draft.js). */
function viewPlanFolder(p){
  p=p||{};
  const f=p.id?planFolderById(p.id):null;
  /* #pf_form is the form's own box: the draft layer watches fields inside it
     and nothing else, so once this screen is left it has nothing to watch. */
  const body='<div class="k-stack" id="pf_form">'+
    uiField({id:'pf_name',label:t('plans.folderName'),value:f?f.name:'',place:t('plans.folderPlace'),oninput:'uiDirty(this)'})+
    '<input type="hidden" id="pf_id" value="'+esc(f?f.id:'')+'"><input type="hidden" id="pf_move" value="'+esc(p.move||'')+'"></div>';
  return uiScreen({title:f?t('plans.folderRenameTitle'):t('plans.folderNewTitle'),body:body,
    bar:uiBtn(f?t('plans.folderSave'):t('plans.folderCreate'),'planFolderSave()','primary grow k-idle',' data-save id="pf_save"')});
}
const planFolderDraftId=()=>{const e=document.querySelector('#pf_id');return'pf:'+((e&&e.value)||'new')};
function plansAfterRender(now){
  if(now!=='planFolder'||!document.querySelector('#pf_name'))return;
  const n=document.querySelector('#pf_name');
  n.maxLength=FOLDER_NAME_MAX;
  uiFormDraft(planFolderDraftId(),'#pf_form');
}
function planFolderSave(){
  const n=document.querySelector('#pf_name'), id=(document.querySelector('#pf_id')||{}).value||'',
    move=(document.querySelector('#pf_move')||{}).value||'';
  const name=folderNameClean(n?n.value:'');
  if(!name){if(n)n.focus();return}
  const draft=planFolderDraftId();
  let made=id;
  if(id)planFolderRename(id,name); else made=planFolderAdd(name);
  if(move&&made){const m=ST.mesos.find(x=>x.id===move);if(m)planMove(m,made)}
  uiFormDone(draft);
  back();
  if(move&&made)toast(t('plans.moved',{name:name}));
}
if(typeof uiFormDef==='function')uiFormDef('pf',{get title(){return t('plans.folderNewTitle')},open:function(f){go('planFolder',{id:f.pf_id||'',move:f.pf_move||''})}});
