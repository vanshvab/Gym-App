/* OVERHUMAN — strength for running in the run plan (domain/run-strength.js)
   The offer on the plan page, the strength days among the week's runs, and the session's own page with its movements,
   started in our gym logger with logged weights. Ivan, 29 Dec: a suggestion added with one tap or turned down. */

/* The offer: what the plan saw in the person's own numbers, why, and the two answers. */
function rsCard(p){
  const n=rsOffer(p); if(!n)return'';
  const legs=Math.round((n.legs.quads||0)+(n.legs.hams||0));
  const b=rsSport(p)==='bike';
  return'<div class="card spl-ask runst-ask" role="status"><h3>'+esc(t(b?'rstr.offerTB':'rstr.offerT'))+'</h3>'+
    '<p>'+esc(t(b?'rstr.rides':'rstr.runs',{n:n.runs}))+' '+esc(t('rstr.legs',{n:legs}))+'</p>'+
    '<p>'+esc(t(b?'rstr.whyB':'rstr.why'))+' '+esc(t(b?'rstr.whenB':'rstr.when'))+'</p>'+
    '<div class="spl-two">'+uiBtn(t('rstr.no'),"rsAnswerTap('"+p.id+"',0)")+uiBtn(t('rstr.add'),"rsAnswerTap('"+p.id+"',1)",'primary')+'</div></div>';
}
function rsAnswerTap(id,on){
  const was=rsAnswer(prepGet(id));
  if(!rsSet(id,!!on))return render();
  haptic(on?'ok':'tap');render();
  toast(t(on?'rstr.added':'rstr.left'),{kind:'ok',action:{label:t('cal.undo'),fn(){const p=prepGet(id);if(p){ST.prep[id]=Object.assign({},p,{str:was||null,at:Math.max(stampAt(),p.at+1)});save()}render()}}});
}
const rsMin=s=>rsMinutes(s.slots);
const rsKindT=(s,b)=>s.kind==='heavy'?(s.slots.some(x=>RS_JUMP.indexOf(x.exId)>0)?'rstr.heavyJ':'rstr.heavyT'):s.kind==='light'?'rstr.lightT':b?'rstr.holdT':'rstr.oneT';
const rsTitle=p=>t(rsSport(p)==='bike'?'rstr.titleB':'rstr.title');
/* The week's strength days as rows beside the runs (splWeek, ui/screen-start.js). */
function rsRows(p,i){
  return rsPlan(p,i).map(s=>({date:s.date,html:splRow({date:s.date,sport:'gym',
    pic:splBars(s.slots.map((x,j)=>[x.sets,[28,24,20,16][j%4]]),'var(--sport)'),name:t(rsSport(p)==='bike'?'rstr.rowB':'rstr.row'),sub:t(s.kind==='heavy'?'rstr.heavy':s.kind==='light'?'rstr.light':'rstr.one'),
    v:t('rstr.min',{n:rsMin(s)}),v2:t('splan.exN',{n:s.slots.length}),ok:!!s.done,
    go:s.done?"go('sessEdit',{id:'"+s.done.id+"'})":"go('rsDay',{p:'"+p.id+"',w:"+i+",d:"+s.d+"})"})}));
}
function rsFind(q){
  const p=prepGet(q.p), l=p?rsPlan(p,+q.w):[];
  return{p:p,s:l.find(x=>x.d===+q.d)||null};
}
/* One session: its movements in our catalogue with the mannequin, the sets and reps, last time's weight, how to do it. */
function viewRsDay(q){
  const f=rsFind(q||{}), s=f.s;
  if(!s)return uiScreen({title:rsTitle(f.p),body:'<p class="sm muted">'+esc(t('splan.noDays'))+'</p>'});
  const sets=s.slots.reduce((a,x)=>a+x.sets,0);
  const rows=s.slots.map(function(x){
    const e=exById(x.exId), tk=exTrack(e), lp=lastPerf(x.exId), top=lp&&lp.top;
    const reps=x.repLow===x.repHigh?String(x.repLow):x.repLow+'–'+x.repHigh;
    const line=trackHasReps(tk)?t('rstr.line',{sets:x.sets,reps:reps}):t('rstr.sec',{sets:x.sets,n:x.repLow});
    return uiRow({raw:true,cls:'runst-ex',pic:exPic(e,44,{fig:1}),label:esc(exNameIn(e)),
      sub:esc(line)+(top&&+top.w>0?'<br>'+esc(t('rstr.last',{w:fmtNum(+top.w),reps:top.reps})):'')});
  });
  const jumps=s.slots.some(x=>RS_JUMP.indexOf(x.exId)>0);
  return uiScreen({title:rsTitle(f.p),compact:true,
    body:'<div class="runst-hd"><h2>'+esc(t(rsKindT(s,rsSport(f.p)==='bike')))+'</h2><p class="sm muted">'+esc(fmtDate(s.date,{weekday:'short',day:'numeric',month:'long'})+' · '+t('splan.exN',{n:s.slots.length})+' · '+t('rstr.sets',{n:sets})+' · '+t('rstr.min',{n:rsMin(s)}))+'</p></div>'+
      uiList(rows)+'<div class="card"><h3>'+esc(t('rstr.howT'))+'</h3><p class="sm">'+esc(t('rstr.how'))+'</p>'+(jumps?'<p class="sm">'+esc(t('rstr.howJ'))+'</p>':'')+'<p class="sm">'+esc(t('rstr.howW'))+'</p></div>'+
      uiBtn(t('rstr.off'),"rsOffTap('"+f.p.id+"')",'ghost'),
    bar:s.done?uiBtn(t('rstr.done'),"go('sessEdit',{id:'"+s.done.id+"'})",'grow'):uiBtn(t('rstr.start'),"rsStart('"+f.p.id+"',"+(+q.w)+','+s.d+')','primary grow')});
}
/* Started off plan in the logger: the person's own programme stays on and moves no week; the session carries rs. */
function rsStart(pid,w,d){
  if(ST.draft){openLog();return}
  if(safetyFirst(()=>rsStart(pid,w,d)))return;
  const f=rsFind({p:pid,w:w,d:d}); if(!f.s)return render();
  beginDay(rsMeso(t(rsKindT(f.s,rsSport(f.p)==='bike')),f.s.slots),0,1,true);
  if(ST.draft){ST.draft.rs={p:pid,w:f.s.w,k:f.s.kind};save()}
}
function rsOffTap(id){
  const p=prepGet(id); if(!p)return;
  confirmSheet(t('rstr.off'),'',t('rstr.off'),function(){rsSet(id,false);navBack();toast(t('rstr.offDone'),{kind:'ok',action:{label:t('cal.undo'),fn(){rsSet(id,true);render()}}})});
}
