/* OVERHUMAN — one program, looked at first and changed in place.
   Vanshvab, 28 Dec: «Перше, що має робитися по першому кліку, це переглянути. Я маю швидко просвайпати і вверх-вниз
   все передивитися. І відповідно уже зверху має бути 3 крапки», then, of the picture: «по кліку на програму я хочу відразу
   відкрити цю програму, щоб бачити скільки сетів … і відразу там міняти все», «можна із кнопкою редагувати, але … логічно.
   І щоб було зрозуміло», «щоб не було можливості напартачити випадково».
   So a tap on a program in My programs opens this page: where it stands, its note, then every day with every exercise and
   this week's sets. A tap on an exercise opens its sheet — sets, reps, rest, note, swap, remove (peSlot, ui/screen-meso.js,
   the editor's own) — so a scroll never changes a number: nothing on the list itself takes a change. Edit at the top opens
   the whole editor (days, order, adding); the ⋯ opens the program's actions, the same sheet as before (planSheet), every
   action in it. Whatever was changed here shows Undo in the bar until the page is left, and Undo puts the program back as
   it was when the page opened. The one thing most often done next, carrying on with it, is the button at the bottom, as
   Hevy's routine page has Start under its list. */

/* What the program was when its page opened (domain/plan-undo.js planShot), for Undo. Memory only: an undo is offered
   while the page is open, not kept. */
let PLV_SNAP=null;
function planViewOpen(id){
  const m=ST.mesos.find(x=>x.id===id);
  PLV_SNAP=m?{id:id,a:planShot(m)}:null;
  go('planView',{id:id});
}
/* A program deleted from its own page: the page goes with it, back to the list it was opened from. */
function planViewDrop(id){const c=NAV[NAV.length-1];if(c&&c.screen==='planView'&&(c.params||{}).id===id)NAV.pop()}
/* Changed since the page opened? Counted from the program itself, so a change made and then made back offers nothing. */
function planViewChanged(m){
  if(!PLV_SNAP||PLV_SNAP.id!==m.id)return false;
  const b=planShot(m), a=PLV_SNAP.a;
  return planCanon(a.m)!==planCanon(b.m)||Object.keys(b.notes).some(k=>planCanon(a.notes[k])!==planCanon(b.notes[k]));
}
function planViewUndo(){
  const m=PLV_SNAP&&ST.mesos.find(x=>x.id===PLV_SNAP.id); if(!m||!planViewChanged(m))return;
  const a=PLV_SNAP.a, b=planShot(m), ids=Object.keys(b.notes).filter(k=>planCanon(a.notes[k])!==planCanon(b.notes[k]));
  planPutBack(m,a,ids);haptic('tap');render();toast(t('plans.viewUndone'));
}
/* One exercise: the editor's sheet, with the sets as a row of their own. */
function planViewSlot(id,di,si){PE=id;if(!viewOf('plans.viewTapped',false))viewSet('plans.viewTapped',true);peSlot(di,si,{sets:true})}
function pvSets(d){
  const p=window.__pe, m=peM(); if(!p||!m)return;
  const w=viewWeek(m), n=Math.max(0,Math.min(SLOT_MAX,plannedSets(m,p.di,p.si,w)+d));
  setPlannedFrom(m,p.di,p.si,w,n);haptic('tap');
  const v=$('#pe_sv'); if(v)v.textContent=plannedSets(m,p.di,p.si,w);
  peRedraw();
}
function viewPlanView(p){
  const id=String(p&&p.id||''), m=ST.mesos.find(x=>x.id===id);
  if(!m)return uiScreen({title:t('plans.title'),body:'<p class="muted sm">'+esc(t('plans.viewGone'))+'</p>'});
  if(!PLV_SNAP||PLV_SNAP.id!==id)PLV_SNAP={id:id,a:planShot(m)};   // reached by Back or a reload, not through the list
  const st=planStatus(m), look=planLook(m), w=viewWeek(m), x=planRowBits(m,planRowData(),look);
  const where=st.s==='done'?t('train.planFinished'):t('train.planWhere',{w:st.week,done:st.day,days:st.days});
  const exN=m.days.reduce((a,d)=>a+d.slots.length,0);
  const head='<div class="plvhead" data-st="'+st.s+'"><p class="sm plrow-sub">'+x.sub+'</p>'+
    '<p class="tiny muted" id="plvwhere">'+esc(where)+' · '+esc(t('train.planSub',{days:m.days.length,ex:exN}))+'</p>'+
'</div>';
  const days=m.days.map(function(d,di){
    const done=!m.plain&&dayDone(m,w,di);
    return'<div class="plvday" data-day="'+di+'"><h3 class="k-sec">'+esc(dayBare(d.name)+(done?' ✓':''))+'</h3>'+
      (d.slots.length?'<div class="plxcard">'+d.slots.map((_,si)=>plvCard(m,di,si,w,false)).join('')+'</div>':'<p class="muted sm">'+esc(t('dprog.empty'))+'</p>')+'</div>';
  }).join('');
  const undo=planViewChanged(m)?'<button type="button" class="k-btn" id="plvundo" aria-label="'+esc(t('plans.viewUndoL'))+'" onclick="planViewUndo()">'+icon('undo',20)+'</button>':'';
  const go1=!m.active&&!m.archived&&st.s!=='done'?uiBtn(t('train.planContinue'),"planDo('resume','"+id+"')",'primary grow',' id="plvgo"'):
    !m.active&&!m.archived?uiBtn(t('train.planRestart'),"planDo('restart','"+id+"')",'primary grow',' id="plvgo"'):'';
  return uiScreen({title:m.name,
    right:'<button type="button" class="k-btn ghost sm" id="plvedit" onclick="planEditOpen(\''+id+'\')">'+esc(t('plans.viewEdit'))+'</button>'+
      '<button type="button" class="iconbtn plain" id="plvmore" aria-haspopup="dialog" aria-label="'+esc(t('plans.viewMore'))+'" onclick="planSheet(\''+id+'\')">'+icon('more',20)+'</button>',
    body:uiStack(head,look.note?'<p class="sm" id="plvnote" style="overflow-wrap:anywhere">'+esc(look.note)+'</p>':'',days),
    bar:undo||go1?undo+go1:''});
}

/* ---------- the program as cards, the way Hevy shows a routine ----------
   Vanshvab, 28 Dec, of the second picture: «в Heavy зручніше можна редагувати тренування, яке переглядаєш. Зроби за тим
   самим принципом». Hevy's routine page is each exercise as a card — picture, name, rest, then its sets as rows — and Edit
   turns the same cards editable in place: a set added or taken off under the card, the exercise's ⋯ to replace, move or
   remove it, Add exercise under the day, and nothing kept until Save; Cancel puts it all back. Here the same: the page and
   the edit screen draw one card (plvCard), the edit screen with its controls. Every change goes through the domain's own
   functions (domain/plan-edit.js, meso.js) on the program itself, as the editor's do, and Cancel puts the program back from
   the picture taken when Edit opened (domain/plan-undo.js planShot / planPutBack), sessions and notes included. */
function plvAmount(s,tk){return!trackHasReps(tk)?fmtLen(slotSec(s)):s.repLow===s.repHigh?String(s.repLow):s.repLow+'–'+s.repHigh}
/* Which exercises are open, per program: "id:0.1,2.0". A view choice, so it is kept (core/view.js). */
function plvOpenSet(id){const v=String(viewOf('plans.openEx','')),i=v.indexOf(':');return v.slice(0,i)===id?v.slice(i+1).split(',').filter(Boolean):[]}
function plvToggle(id,di,si){
  /* an accordion: opening one closes the one that was open (Vanshvab, 28 Dec: «відкриватися акордеоном») */
  const k=di+'.'+si, open=plvOpenSet(id).indexOf(k)>=0;
  viewSet('plans.openEx',id+':'+(open?'':k));haptic('tap');plvRedraw();
}
/* One exercise, closed to a single line by default; a tap on it opens its sets (Vanshvab, 28 Dec: «по кліку … відкривалися
   всі підходи … згорнуте по дефолту»). The page shows it to read; the edit screen shows the same card with its settings
   — sets, reps, set types, rest and note — and nothing of a workout (no timer, no last time, no tick): «це ж налаштування».
   The set rows and the set-type letters are the live workout's (ui/screen-train.js), so it reads the same. */
function plvCard(m,di,si,w,edit){
  const s=m.days[di].slots[si], e=exById(s.exId)||{name:s.exId}, tk=exTrack(e), hs=trackHasSets(tk), n=hs?plannedSets(m,di,si,w):1;
  const amt=plvAmount(s,tk), open=plvOpenSet(m.id).indexOf(di+'.'+si)>=0, reps="plvEditSlot("+di+','+si+')';
  const warm=hs&&trackHasReps(tk)?planWarmReps(m,di,si):[], tc=s.tech&&PLV_MARK[s.tech.kind];
  const mark=i=>tc&&(s.tech.scope==='all'||i===n-1)?tc:'', g=s.ss&&m.days[di].slots.filter(x=>x.ss===s.ss).length>1?s.ss:null;
  const sum=[hs?t('progshare.sets',{n:n,r:amt}):amt,warm.length?t('plans.warmN',{n:warm.length}):'',tc?t('plans.fin'+tc):''].filter(Boolean).join(' · ');
  const nb=(lab,mk,row)=>edit?'<button type="button" class="n"'+(mk?' data-t="'+mk+'"':'')+' aria-label="'+esc(t('plans.setType',{n:lab}))+'" onclick="plvTypeSheet('+di+','+si+','+row+')">'+(mk||lab)+'</button>':
    '<span class="n"'+(mk?' data-t="'+mk+'"':'')+'>'+(mk||lab)+'</span>';
  const unit=x=>trackHasReps(tk)?t('plans.repsUnit',{r:x}):x;
  const D="'+di+','+si+'";
  const step=(fn,v,lo,hi,lab)=>'<span class="plstep"><button type="button" class="iconbtn sm" aria-label="'+esc(t('plans.less',{x:lab}))+'" onclick="'+fn+'(-1)"'+(v<=lo?' disabled':'')+'>'+icon('minus',16)+'</button>'+
    '<b class="num">'+v+'</b><button type="button" class="iconbtn sm" aria-label="'+esc(t('plans.more',{x:lab}))+'" onclick="'+fn+'(1)"'+(v>=hi?' disabled':'')+'>'+icon('plus',16)+'</button></span>';
  const lastK=tc?(s.tech.scope==='all'?t('plans.allSets',{k:t('plans.fin'+tc)}):t('plans.fin'+tc)):t('plans.lastNone');
  const line=(lab,val,on,cap,act)=>'<'+(on?'button type="button"':'div')+' class="plset-r"'+(act?' data-act="'+act+'"':'')+(on?' onclick="'+on+'"':'')+'><span class="plset-l"><span>'+esc(lab)+'</span>'+(cap?'<small>'+esc(cap)+'</small>':'')+'</span>'+
    '<span class="plset-v">'+val+'</span>'+(on?'<span class="plset-c">'+icon('fwd',14)+'</span>':'')+'</'+(on?'button':'div')+'>';
  let body='';
  if(open&&edit){
    if(PLV_VAR==='c')body=
      /* C: the live workout's set table (ui/screen-train.js .sets/.setrow), Hevy's logic: a row per set, the type on its
         number, reps in the row, Add set under it, a swipe takes a set away */
      '<div class="exchips"><button type="button" class="chipbtn" data-act="rest" onclick="plvEditSlot('+di+','+si+',\'rest\')">'+icon('timer',16)+'<span>'+esc(t('plans.cardRest',{t:fmtDur(restFor(s))}))+'</span></button>'+
        '<button type="button" class="chipbtn" data-act="note" onclick="plvEditSlot('+di+','+si+')">'+icon('note',16)+'<span>'+esc(s.note?s.note:t('plans.noteChip'))+'</span></button></div>'+
      '<div class="sets plc"><div class="sethead"><span>'+esc(t('plans.colSet'))+'</span><span>'+esc(trackHasReps(tk)?t('plans.colReps'):t('plans.colTime'))+'</span></div>'+
        warm.map((r,i)=>'<div class="setrow plwarm" data-del="'+delKey('','',function(){return plvSwipeDel(di,si,-1-i)},t('train.setRemoved',{n:'W'}))+'">'+nb('W','W',-1-i)+
          '<button type="button" class="plc-v dim" onclick="plvTypeSheet('+di+','+si+','+(-1-i)+')">'+esc(r)+'</button></div>').join('')+
        Array.from({length:n},(_,i)=>'<div class="setrow"'+(n>1?' data-del="'+delKey('','',function(){return plvSwipeDel(di,si,i)},t('train.setRemoved',{n:i+1}))+'"':'')+'>'+nb(i+1,mark(i),i)+
          '<button type="button" class="plc-v" aria-label="'+esc(t('plans.repsOf',{n:i+1}))+'" onclick="plvEditSlot('+di+','+si+',\'reps\')">'+esc(amt)+'</button></div>').join('')+'</div>'+
      (hs&&n<SLOT_MAX?'<button type="button" class="btn sm block plx-add" data-act="addset" onclick="plvSet('+di+','+si+',1)">'+icon('plus',16)+esc(t('plans.addSet'))+'</button>':'');
    else body=PLV_VAR==='b'?
      /* B: the sets as a strip of their letters, then the three values as tiles */
      '<div class="plstrip">'+warm.map((r,i)=>nb('W','W',-1-i)).join('')+Array.from({length:n},(_,i)=>nb(i+1,mark(i),i)).join('')+
        (hs&&n<SLOT_MAX?'<button type="button" class="n plstrip-add" data-act="addset" aria-label="'+esc(t('plans.addSet'))+'" onclick="plvSet('+di+','+si+',1)">'+icon('plus',16)+'</button>':'')+'</div>'+
      '<p class="tiny dim plstrip-cap">'+esc([warm.length?t('plans.warmN',{n:warm.length})+' ('+warm.join(' · ')+')':'',t('plans.workN',{n:n})].filter(Boolean).join(' · '))+'</p>'+
      '<div class="pltiles">'+
        '<button type="button" class="pltile" data-act="reps" onclick="plvEditSlot('+di+','+si+',\'reps\')"><small>'+esc(trackHasReps(tk)?t('plans.colReps'):t('plans.colTime'))+'</small><b>'+esc(amt)+'</b></button>'+
        (hs?'<button type="button" class="pltile" data-act="rest" onclick="plvEditSlot('+di+','+si+',\'rest\')"><small>'+esc(t('plans.rowRest'))+'</small><b>'+esc(fmtDur(restFor(s)))+'</b></button>':'')+
        '<button type="button" class="pltile" data-act="note" onclick="plvEditSlot('+di+','+si+')"><small>'+esc(t('plans.noteChip'))+'</small><b>'+esc(s.note?t('plans.noteYes'):t('plans.noteAdd'))+'</b></button></div>':
      /* A: one settings list, one value column */
      '<div class="plset">'+
        (hs?line(t('plans.rowWork'),step('plvSetStep.bind(null,'+di+','+si+')',n,1,SLOT_MAX,t('plans.rowWork')),'','','sets'):'')+
        line(trackHasReps(tk)?t('plans.colReps'):t('plans.colTime'),'<b>'+esc(amt)+'</b>','plvEditSlot('+di+','+si+',\'reps\')','','reps')+
        (hs&&trackHasReps(tk)?line(t('plans.secWarm'),step('plvWarmStep.bind(null,'+di+','+si+')',warm.length,0,SLOT_MAX,t('plans.secWarm')),'',warm.length?unit(warm.join(' · ')):t('plans.warmNone'),'warm'):'')+
        (hs?line(t('plans.rowRest'),'<b>'+esc(fmtDur(restFor(s)))+'</b>','plvEditSlot('+di+','+si+',\'rest\')','','rest'):'')+
        (hs&&trackHasReps(tk)?line(t('plans.rowLast'),'<b>'+esc(lastK)+'</b>','plvTypeSheet('+di+','+si+','+(n-1)+')','','last'):'')+
        line(t('plans.noteChip'),'<b class="plset-note">'+esc(s.note||t('plans.noteAdd'))+'</b>','plvEditSlot('+di+','+si+')','','note')+
      '</div>';
  }else if(open){
    body=(s.note?'<p class="tiny dim plx-note">'+esc(s.note)+'</p>':'')+'<div class="plset">'+
      (hs?line(t('plans.rowWork'),'<b>'+n+'</b>','','',''):'')+
      line(trackHasReps(tk)?t('plans.colReps'):t('plans.colTime'),'<b>'+esc(amt)+'</b>','','','')+
      (warm.length?line(t('plans.secWarm'),'<b>'+warm.length+'</b>','',unit(warm.join(' · ')),''):'')+
      (hs?line(t('plans.rowRest'),'<b>'+esc(fmtDur(restFor(s)))+'</b>','','',''):'')+
      (tc?line(t('plans.rowLast'),'<b>'+esc(lastK)+'</b>','','',''):'')+'</div>';
  }
  return'<section class="exblock plxe'+(g?' ss':'')+(open?' open':'')+'" data-slot="'+di+'.'+si+'" data-ex="'+esc(s.exId)+'">'+
    (g&&(si===0||m.days[di].slots[si-1].ss!==g)?'<div class="sstag"><b>'+plvSsLetter(m,di,g)+'</b>'+esc(t('plans.ssTag'))+'</div>':'')+
    '<div class="exhead"><button type="button" class="plx-hb" aria-expanded="'+open+'" onclick="plvToggle(\''+m.id+'\','+di+','+si+')">'+exPic(e,34,{place:'plan'})+
      '<span class="plx-t"><b>'+esc(exTitle(s.exId))+'</b><small>'+esc(sum)+'</small></span></button>'+
      (edit?'<button type="button" class="iconbtn plain plx-more" aria-label="'+esc(t('plans.exActs',{name:exTitle(s.exId)}))+'" onclick="plvExMenu('+di+','+si+')">'+icon('more',22)+'</button>':'')+'</div>'+
    body+'</section>';
}

/* The edit screen. PLE: the program's picture when Edit opened, to put back on Cancel. Memory only, as the undo is. */
let PLE=null;
function planEditOpen(id){const m=ST.mesos.find(x=>x.id===id);if(!m)return;PLE={id:id,a:planShot(m)};go('planEdit',{id:id})}
function plvEditM(){return PLE&&ST.mesos.find(x=>x.id===PLE.id)}
function plvEditChanged(){
  const m=plvEditM(); if(!m)return false;
  const b=planShot(m), a=PLE.a;
  return planCanon(a.m)!==planCanon(b.m)||Object.keys(b.notes).some(k=>planCanon(a.notes[k])!==planCanon(b.notes[k]));
}
function plvRedraw(){const y=window.scrollY;render();window.scrollTo(0,y)}
function plvSet(di,si,d){
  const m=plvEditM(); if(!m)return; const w=viewWeek(m);
  setPlannedFrom(m,di,si,w,plannedSets(m,di,si,w)+d);haptic('tap');plvRedraw();
}
function plvEditSlot(di,si,k){const m=plvEditM();if(!m)return;PE=m.id;peSlot(di,si,{sets:true});if(k)peOpen(k)}
function plvExMenu(di,si){
  const m=plvEditM(), d=m&&m.days[di], s=d&&d.slots[si]; if(!s)return;
  const b=(act,ic,label,fn,cls)=>'<button class="'+(cls||'')+'" data-act="'+act+'" onclick="'+fn+'"><span class="emic">'+icon(ic,18)+'</span><span class="grow">'+esc(label)+'</span></button>';
  sheet('<div class="emhead"><h3 style="overflow-wrap:anywhere">'+esc(exTitle(s.exId))+'</h3></div><div class="menu emenu">'+
    b('replace','repeat',t('plans.exReplace'),'plvExDo(\'replace\','+di+','+si+')')+
    (si>0?b('up','up',t('plans.exUp'),'plvExDo(\'up\','+di+','+si+')'):'')+
    (si<d.slots.length-1?b('down','down',t('plans.exDown'),'plvExDo(\'down\','+di+','+si+')'):'')+
    (d.slots.length>1?b('ss','label',t(s.ss?'plans.ssEdit':'plans.ssAdd'),'plvSsSheet('+di+','+si+')'):'')+
    b('tech','info',t('plans.exTech'),"closeSheet();exTechOpen('"+s.exId+"')")+
    b('remove','trash',t('plans.exRemove'),'plvExDo(\'remove\','+di+','+si+')','danger')+'</div>');
}
function plvExDo(what,di,si){
  const m=plvEditM(); if(!m){closeSheet();return}
  const name=exTitle(m.days[di].slots[si].exId);
  if(what==='replace'){pickExercise(function(id){planSwapSlot(plvEditM(),di,si,id);closeSheet();plvRedraw()});return}
  if(what==='up'||what==='down'){planMoveSlot(m,di,si,si+(what==='up'?-1:1));closeSheet();plvRedraw();return}
  if(what==='remove')confirmSheet(t('plans.exRemoveQ',{name:name}),t('plans.exRemoveBody'),t('plans.exRemove'),function(){planDropSlot(plvEditM(),di,si);closeSheet();plvRedraw()});
}
/* The set-type letters, as the workout writes them (ui/screen-train.js setTypeSheet). */
const PLV_MARK={fail:'F',drop:'D',myo:'M',restpause:'M',dropmech:'D'};
/* A set's type, from the same sheet the live workout uses: warm-up, working, to failure, drop set, myo-reps. In a plan
   a warm-up is a count before the working sets (sl.wu), and failure, drop and myo are the movement's finisher (sl.tech):
   chosen on the last set it is the last set's, on another set it is every set's. row < 0 is warm-up row -1-row. */
function plvTypeSheet(di,si,row){
  const m=plvEditM(), s=m&&m.days[di]&&m.days[di].slots[si]; if(!s)return;
  const w=viewWeek(m), n=plannedSets(m,di,si,w), warm=row<0, last=row===n-1, tk=s.tech&&PLV_MARK[s.tech.kind];
  const here=!warm&&tk&&(s.tech.scope==='all'||last)?tk:'';
  const r=(mark,k,name,why,on)=>'<button class="typerow" data-type="'+k+'" onclick="plvType('+di+','+si+','+row+',\''+k+'\')">'+
    '<b class="mk" data-t="'+mark+'">'+mark+'</b><span class="grow"><span class="nm">'+esc(name)+'</span><span class="tiny dim">'+esc(why)+'</span></span>'+
    (on?'<span class="tick">'+icon('check',18)+'</span>':'')+'</button>';
  const iso=(exById(s.exId)||{}).t==='isolation';
  sheet('<h3>'+esc(t('settype.title'))+'</h3><div class="menu">'+
    r('W','warm',t('settype.warm'),t('settype.warmWhy'),warm)+
    r(warm?'1':String(row+1),'work',t('settype.work'),t('settype.workWhy'),!warm&&!here)+
    (warm?'':r('F','fail',t('settype.fail'),t('settype.failWhy'),here==='F')+
      r('D','drop',t('settype.drop'),t('settype.dropWhy'),here==='D')+
      (iso&&exTrack(exById(s.exId))==='wr'?r('M','myo',t('mini.myo'),t('settype.myoWhy',{n:MINI_REST.myo}),here==='M'):''))+
    ((warm||n>1)?'<button class="typerow danger" data-type="rm" onclick="plvType('+di+','+si+','+row+',\'rm\')"><b class="mk">'+icon('close',18)+'</b>'+
      '<span class="grow"><span class="nm">'+esc(t('settype.rm'))+'</span></span></button>':'')+'</div>');
}
/* A set swiped away in the edit screen goes at once, as a set in the live workout does, and the toast offers it back;
   leaving without Save still puts everything back. Returns the undo. */
let PLV_VAR='a';
function plvSetStep(di,si,d){plvSet(di,si,d)}
function plvWarmStep(di,si,d){const m=plvEditM();if(!m)return;planSetWarm(m,di,si,planWarmReps(m,di,si).length+d);haptic('tap');plvRedraw()}
function plvSwipeDel(di,si,row){
  const m=plvEditM(), s=m&&m.days[di]&&m.days[di].slots[si]; if(!s)return null;
  const w=viewWeek(m), n=plannedSets(m,di,si,w), wu=s.wu;
  if(row<0)planSetWarm(m,di,si,planWarmReps(m,di,si).length-1);else if(n>1)setPlannedFrom(m,di,si,w,n-1);
  plvRedraw();
  return function(){const x=plvEditM();if(!x)return;if(row<0)planSetWarm(x,di,si,typeof wu==='number'?wu:null);else setPlannedFrom(x,di,si,w,n);plvRedraw()};
}
function plvType(di,si,row,k){
  const m=plvEditM(), s=m&&m.days[di]&&m.days[di].slots[si]; if(!s)return;
  const w=viewWeek(m), n=plannedSets(m,di,si,w), wu=planWarmReps(m,di,si).length;
  if(row<0){
    if(k==='work'){planSetWarm(m,di,si,wu-1);if(n<SLOT_MAX)setPlannedFrom(m,di,si,w,n+1)}
    else if(k==='rm')planSetWarm(m,di,si,wu-1);
    else if(!planWarmOwn(m,di,si))planSetWarm(m,di,si,wu);   // W on a warm-up: the app's count becomes the lifter's
  }else if(k==='warm'){planSetWarm(m,di,si,wu+1);if(n>1)setPlannedFrom(m,di,si,w,n-1)}
  else if(k==='rm')setPlannedFrom(m,di,si,w,n-1);
  else if(k==='work'){if(s.tech)planSetTech(m,di,si,null)}
  else planSetTech(m,di,si,k,row===n-1?'last':'all');
  haptic('tap');closeSheet();plvRedraw();
}
/* Supersets of a day, lettered in order as the workout letters them (ssLetter). */
function plvSsLetter(m,di,g){
  const seen=[];m.days[di].slots.forEach(x=>{if(x.ss&&seen.indexOf(x.ss)<0&&m.days[di].slots.filter(y=>y.ss===x.ss).length>1)seen.push(x.ss)});
  const i=seen.indexOf(g);return i<0?'?':String.fromCharCode(65+i);
}
/* The workout's superset sheet (ssSheet), on the plan's day: join a group, pair with a movement, or leave. */
function plvSsSheet(di,si){
  const m=plvEditM(), d=m&&m.days[di], s=d&&d.slots[si]; if(!s)return;
  const gs=[];d.slots.forEach(x=>{if(x.ss&&x.ss!==s.ss&&gs.indexOf(x.ss)<0)gs.push(x.ss)});
  let h='<h3>'+esc(t('plans.ssTitle'))+'</h3><p class="muted sm">'+esc(t('plans.ssWhy'))+'</p>';
  if(gs.length)h+='<div class="sectitle">'+esc(t('plans.ssJoin'))+'</div>'+gs.map(g=>{const j=d.slots.findIndex(x=>x.ss===g);
    return'<div class="lrow"><button class="grow" style="text-align:left" data-ss="'+g+'" onclick="plvSsDo('+di+','+si+','+j+')"><span class="nm sm">'+esc(t('plans.ssGroup',{l:plvSsLetter(m,di,g)}))+'</span>'+
      '<div class="tiny dim">'+esc(d.slots.filter(x=>x.ss===g).map(x=>exTitle(x.exId)).join(' + '))+'</div></button></div>'}).join('');
  const others=d.slots.map((x,j)=>({x,j})).filter(o=>o.j!==si&&!o.x.ss);
  if(others.length)h+='<div class="sectitle">'+esc(t('plans.ssPair'))+'</div>'+others.map(o=>'<div class="lrow"><button class="grow" style="text-align:left" data-pair="'+o.j+'" onclick="plvSsDo('+di+','+si+','+o.j+')">'+
    '<span class="nm sm">'+esc(exTitle(o.x.exId))+'</span></button></div>').join('');
  if(s.ss)h+='<button class="btn block ghost danger" style="margin-top:14px" data-act="ssleave" onclick="plvSsDo('+di+','+si+',-1)">'+esc(t('plans.ssLeave'))+'</button>';
  sheet(h);
}
function plvSsDo(di,si,j){
  const m=plvEditM(); if(!m)return;
  if(j<0)planSsLeave(m,di,si);else planSsPair(m,di,si,j);
  haptic('tap');closeSheet();plvRedraw();
}
function plvAddEx(di){
  pickExercise(function(id){const m=plvEditM();if(!m)return;planAddSlot(m,di,id);closeSheet();plvRedraw()});
}
function plvEditSave(){
  const m=plvEditM(); PLE=null;
  if(m)toast(t('plans.editSaved'),{kind:'ok'});
  haptic('ok');navBack();
}
function plvEditCancel(){
  const m=plvEditM();
  if(!m||!plvEditChanged()){PLE=null;navBack();return}
  confirmSheet(t('plans.discardQ'),t('plans.discardBody'),t('plans.discardYes'),function(){
    const a=PLE.a, b=planShot(m), ids=Object.keys(b.notes).filter(k=>planCanon(a.notes[k])!==planCanon(b.notes[k]));
    planPutBack(m,a,ids);PLE=null;closeSheet();navBack();
  });
}
/* The browser's back on the edit screen (ui/nav.js navStepBack): with something changed it asks, as Back does. */
function planEditLeave(){
  const c=NAV[NAV.length-1];
  if(!c||c.screen!=='planEdit'||!plvEditChanged())return false;
  plvEditCancel();return true;
}
function viewPlanEdit(p){
  const id=String(p&&p.id||''), m=ST.mesos.find(x=>x.id===id);
  if(!m)return uiScreen({title:t('plans.title'),body:'<p class="muted sm">'+esc(t('plans.viewGone'))+'</p>'});
  if(!PLE||PLE.id!==id)PLE={id:id,a:planShot(m)};   // after a reload the picture starts again from here
  const w=viewWeek(m), changed=plvEditChanged();
  const days=m.days.map((d,di)=>'<div class="plvday" data-day="'+di+'"><h3 class="k-sec">'+esc(dayBare(d.name))+'</h3>'+
    (d.slots.length?'<div class="plxcard">'+d.slots.map((_,si)=>plvCard(m,di,si,w,true)).join('')+'</div>':'')+
    '<button type="button" class="btn block" data-act="addex" onclick="plvAddEx('+di+')">'+icon('plus',18)+esc(t('plans.addEx'))+'</button></div>').join('');
  return uiScreen({back:'plvEditCancel()',compact:true,title:t('plans.editTitle'),
    right:'<button type="button" class="k-btn ghost sm'+(changed?'':' k-idle')+'" id="plesave"'+(changed?'':' aria-hidden="true" tabindex="-1"')+' onclick="plvEditSave()">'+esc(t('plans.editSave'))+'</button>',
    body:uiStack(days,
      uiList([uiRow({raw:true,label:esc(t('plans.editMore')),sub:esc(t('plans.editMoreSub')),chev:true,onclick:"go('mesoEdit',{id:'"+id+"'})"})]))});
}
