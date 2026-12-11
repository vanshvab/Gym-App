/* OVERHUMAN — a watch exercise the app does not know yet (ui/)
   In an activity's exercise list, a movement the watch named that is neither
   in Garmin's table nor settled by the person is a row to tap. The sheet it
   opens offers the closest movements of ours, a search through all of them
   (the app's one full-screen search) and "add as new". The answer is kept by
   the watch's code (data/garmin-link.js) and reaches every device.

   The sheet takes no typing: choosing is its whole job. Searching is a
   screen of its own, and a new exercise is the exercise form — a popup is
   never opened over a popup. Draws from state only, so it is one of
   SHEET_RETURN and the screens above it come back here (ui/nav.js). */

/* One exercise of a watch session, a row of the list under the activity. */
function gxExRow(a,e,i){
  const r=gxResolve(e), x=r.status==='exact'?exById(r.id):null;
  const nums=e.s?e.s.map(s=>(s[1]?fmtNum(fnum(s[1],2))+'×':'')+s[0]).join(', '):e.sets+'×'+(e.top?fmtNum(fnum(e.top,2))+' '+tr('кг'):'');
  /* One list, one row height: name, then the sets; a row to tap says it is not matched yet, before the sets, so a long list of sets never cuts it. */
  const label=esc(r.status==='unknown'?(e.n||'—'):(x?exShown(x):(e.n||'—')));
  if(r.status==='unknown')
    return uiRow({label:label,sub:esc(t('garmin.exUnknown')+' · '+nums),raw:true,chev:true,
      onclick:'gxAskSheet(\''+safeId(a.id)+'\','+i+')'});
  return uiRow({label:label,sub:esc(nums),raw:true});
}
function gxFind(actId,i){
  const a=acts().find(x=>safeId(x.id)===actId), e=a&&a.ex&&a.ex[i];
  return e?{a:a,e:e}:null;
}
function gxAskSheet(actId,i){
  const f=gxFind(actId,i); if(!f)return;
  const arg='\''+actId+'\','+i;
  const rows=gxCandidates(f.e).map(id=>exById(id)).filter(Boolean)
    .map(x=>exRowHTML(x,'gxPick(\''+actId+'\','+i+',\''+esc(x.id)+'\')'));
  sheet('<h3>'+esc(t('garmin.exAskT'))+'</h3>'+uiStack(
    '<p class="sm muted">'+esc(t('garmin.exAskBody',{name:f.e.n||''}))+'</p>',
    rows.length?uiList(rows,t('garmin.exClosest')):'',
    uiBtn(t('garmin.exSearch'),'gxSearch('+arg+')'),
    uiBtn(t('garmin.exNew'),'gxAddNew('+arg+')','ghost')));
}
/* Chosen: kept, and the activity is drawn again with the movement named. */
function gxPick(actId,i,exId){
  const f=gxFind(actId,i), x=exById(exId); if(!f||!x)return;
  if(!gxLinkSet(f.e,exId))return;
  toast(t('garmin.exLinked',{name:exShown(x)}));
  actDetail(actId);
}
function gxSearch(actId,i){
  closeSheet();
  pickExercise(function(id){gxPick(actId,i,id)});
}
function gxAddNew(actId,i){
  const f=gxFind(actId,i); if(!f)return;
  const p=gxNewProposal(f.e);
  /* A movement of exactly that name is already ours: nothing new is made. */
  if(p.twin){
    if(gxLinkSet(f.e,p.twin.id)){toast(t('garmin.exTwin',{name:exShown(p.twin)}));actDetail(actId)}
    return;
  }
  newExSheet({from:{name:p.name,pri:p.pri,eq:p.eq,t:p.t},cb:function(id){gxPick(actId,i,id)}});
}
