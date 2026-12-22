/* OVERHUMAN — screen: priority muscles of a plan
   Ivan, 22 Dec: variant 1 of the pictures, his choice — one list: tick up to
   three, see each muscle's sets now → after, change the plan with one button.
   A row in the plan editor opens it, for the plan being built (MB) and for one
   that is running. The rules are domain/plan-prio.js; every number here is
   counted off the days the button writes.

   A tick that is not applied yet is kept: with the plan being built it is part
   of its draft (MB.pick), for a running plan it is a view choice (core/view.js)
   named after the plan, so iOS stopping the app does not lose it.
   Layer rule: UI only. */
const prioHost=id=>id?(ST.mesos.find(m=>m.id===id)||null):(MB||(mbResume()?MB:null));
const prioHostDays=(o,id)=>id?prioDays(o):o.days;
const prioNames=v=>v.map(k=>mnIn(k)).join(', ');
/* The row in the editor. Its value wraps: three long names do not fit one line. */
function prioRow(o,id){
  const v=prioOf(o);
  return'<div class="prio-in">'+uiList([uiRow({cls:'k-wrapv',raw:true,label:esc(t('prio.title')),value:v.length?prioNames(v):t('prio.none'),
    chev:true,onclick:"go('planPrio',{id:'"+id+"'})"})])+'</div>';
}
/* What is ticked on screen: the pick not applied yet, else what the plan has. */
function prioPicked(o,id){
  const raw=id?(viewOf('prio.for','')===id?viewOf('prio.pick','-'):'-'):(typeof o.pick==='string'?o.pick:'-');
  return raw==='-'?prioOf(o):raw.split(',').filter(k=>MUS[k]);
}
/* '-' is "nothing pending"; '' is "all unticked", an answer of its own. */
function prioPickSet(o,id,v){
  const s=v?v.join(','):'-';
  if(id){viewSet('prio.for',id);viewSet('prio.pick',s)}else{o.pick=s;mbKeep()}
}
function prioTap(id,k){
  const o=prioHost(id); if(!o)return;
  const v=prioPicked(o,id), i=v.indexOf(k);
  if(i>=0)v.splice(i,1);
  else{
    const days=prioHostDays(o,id), why=prioWhyNot(days,v,k,o.prio);
    if(why){toast(prioWhyText(why,days),{kind:'info'});return}
    v.push(k);
  }
  prioPickSet(o,id,v);
  haptic('tap');
  const y=window.scrollY;render();window.scrollTo(0,y);
}
const prioDayN=days=>days.filter(d=>d.slots.some(prioEx)).length;
const prioWhyText=(why,days)=>why==='max'?t('prio.whyMax'):why==='gym'?t('prio.whyGym'):t('prio.whyDays',{n:prioDayN(days)});
function viewPlanPrio(p){
  const id=(p&&p.id)||'', o=prioHost(id);
  if(!o||!o.days.some(d=>d.slots.length))return uiScreen({title:t('prio.title'),body:''});
  const days=prioHostDays(o,id), v=prioPicked(o,id), same=prioSame(v,prioOf(o));
  /* The plan already follows the ticks that are stored on it: nothing to work out. */
  const r=same?planPrio(days,[],null):planPrio(days,v,o.prio);
  const now=k=>r.now[k]||0, to=k=>r.after[k]||0;
  const ks=Object.keys(MUS).filter(k=>prioCan(k,Math.max(now(k),to(k)))||v.indexOf(k)>=0);
  const num=(k,on)=>'<span class="prio-n'+(on?' on':'')+'">'+(now(k)===to(k)?'':fmtNum(now(k))+' <i aria-hidden="true">→</i> ')+'<b>'+fmtNum(to(k))+'</b></span>';
  const row=k=>{
    const on=v.indexOf(k)>=0, why=on?'':prioWhyNot(days,v,k,o.prio);
    return uiRow({raw:true,cls:'wk-wrap prio-r'+(why&&why!=='max'?' pk-dim':''),
      pic:'<span class="chk" aria-hidden="true" aria-checked="'+on+'">'+(on?icon('check',16):'')+'</span>',
      label:esc(mnIn(k)),sub:why&&why!=='max'?esc(prioWhyText(why,days)):'',end:num(k,on),
      attr:'aria-pressed="'+on+'"'+(why?' aria-disabled="true"':''),onclick:"prioTap('"+id+"','"+k+"')"});
  };
  const group=(title,list,right)=>list.length?'<div class="k-group"><div class="obn-sechead"><span class="k-sec">'+esc(title)+'</span>'+
    (right?'<span class="k-value">'+esc(right)+'</span>':'')+'</div>'+uiList(list.map(row))+'</div>':'';
  const rest=ks.filter(k=>v.indexOf(k)<0), some=k=>now(k)>0||to(k)>0, T={n:prioDayN(days),a:r.total[0],b:r.total[1]};
  const longer=r.ok&&!same?prioLonger(days,r.days):0;
  const note=s=>'<p class="k-sub wk-src prio-p">'+esc(s)+'</p>';
  return uiScreen({title:t('prio.title'),
    body:note(t('prio.lead'))+
      group(t('prio.grow'),v,t('prio.perWeek'))+
      group(t(v.length?'prio.hold':'prio.all'),rest.filter(some),v.length?'':t('prio.perWeek'))+
      group(t('prio.zero'),rest.filter(k=>!some(k)))+
      (v.length>=PRIO_MAX?note(t('prio.whyMax')):'')+
      (r.ok?'':note(mnIn(r.off)+': '+prioWhyText(r.why,days)))+
      note(r.total[0]===r.total[1]?t('prio.totalNow',T):t('prio.total',T))+
      (longer?note(t('prio.longer',{n:longer})):''),
    bar:same||!r.ok?'':uiBtn(t('prio.apply'),"prioSave('"+id+"')",'primary grow',' id="priosave"')});
}
function prioSave(id){
  const o=prioHost(id); if(!o)return;
  const v=prioPicked(o,id), undo=id?prioApply(o,v):prioSaveDraft(o,v);
  if(!undo){render();return}
  prioPickSet(o,id,null);
  haptic('ok');
  navBack();
  toast(t('prio.done'),{sub:v.length?t('prio.doneSub',{names:prioNames(v)}):t('prio.doneNone'),kind:'ok',
    action:{label:t('train.undo'),fn:function(){prioUndoTap(id,undo)}}});
}
/* The plan being built is not a plan yet: its days are the builder's own. */
function prioSaveDraft(o,v){
  const r=planPrio(o.days,v,o.prio); if(!r.ok)return null;
  const was={days:JSON.stringify(o.days),v:prioOf(o),was:prioBefore(o,r)};
  o.days=r.days;o.prio={v:v,at:stampAt(),was:r.was};o.rb=null;
  was.now=JSON.stringify(o.days);
  return was;
}
function prioUndoTap(id,was){
  const o=prioHost(id);
  let ok=false;
  if(id)ok=prioUndo(o,was);
  else if(o&&JSON.stringify(o.days)===was.now){
    o.days=JSON.parse(was.days);o.prio={v:was.v,at:stampAt(),was:was.was};mbKeep();ok=true;
  }
  const y=window.scrollY;render();window.scrollTo(0,y);
  toast(t(ok?'prio.undone':'prio.undoLate'),{kind:'info'});
}
