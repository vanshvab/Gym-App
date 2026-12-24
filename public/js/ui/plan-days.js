/* OVERHUMAN — the plan on another number of days: the offer under the training days, the screen that compares, the line
   on Sport while the old plan is one tap away (Ivan, 24 Dec; domain/plan-days.js decides and records).
   Built from the Settings list and the kit alone. Text by key: data/strings/pdays.js. */
const pdMin=n=>'<span class="k-value num">'+esc(t('pdays.min',{n:Math.round(n)}))+'</span>';
const pdDate=d=>fmtDate(d,{day:'numeric',month:'long'});
/* My day › Days: only when the days ticked and the plan's days are not the same number. */
function planDaysOfferHtml(){
  const o=planDaysOffer(); if(!o)return'';
  const act={plan:"go('planDays')",coach:"go('plans')",back:'planDaysBackSheet()',keep:'planDaysBackSheet()'}[o.kind];
  const sub=o.kind==='coach'?t('pdays.coachSub'):o.kind==='back'?t('pdays.back',{n:o.n}):o.kind==='keep'?t('pdays.stay',{n:o.n}):t('pdays.offerSub',{n:o.n});
  const n=o.kind==='keep'?planDaysRec().n:o.was;
  return stGroup('',[uiRow({attr:'id="pdoffer" data-kind="'+o.kind+'"',cls:'pdrow',raw:true,label:esc(t('pdays.offer',{n})),sub:esc(sub),chev:true,onclick:act})]);
}
/* What is picked on the screen, for this plan and this number of days only: 'plan|days|short|muscles to bring back'. */
const pdView=()=>{const o=planDaysOffer(), v=String(viewOf('pdays','')).split('|');
  return o&&v[0]===o.m.id&&+v[1]===o.n?{short:v[2]==='1',add:(v[3]||'').split(',').filter(k=>MUS[k])}:{short:false,add:[]}};
function pdSet(p){const o=planDaysOffer(), v=Object.assign(pdView(),p); if(!o)return;
  viewSet('pdays',[o.m.id,o.n,v.short?1:0,v.add.join(',')].join('|'));render()}
function pdShort(v){pdSet({short:v==='1',add:[]})}
function pdAdd(k){const a=pdView().add, i=a.indexOf(k);if(i>=0)a.splice(i,1);else a.push(k);pdSet({add:a})}
function viewPlanDays(){
  const o=planDaysOffer();
  if(!o||o.kind!=='plan')return uiScreen({title:t('plans.title'),body:'<div class="empty">'+esc(t('pdays.same'))+'</div>'});
  const v=pdView(), b=planDaysBuild(o.m,o.n,v), start=planDaysStart(), now=start===today();
  const week=x=>x.days.map((d,i)=>uiRow({raw:true,label:esc(tr(dayBare(d.name))),
    sub:esc(t('pdays.dayLine',{ex:t('pdays.ex',{n:d.slots.length}),sets:t('pdays.sets',{n:sum(d.slots.map(s=>s.sets))})})),end:pdMin(x.minutes[i])}));
  const top=x=>Math.round(Math.max.apply(null,x.minutes)), full=b.short?planDaysBuild(o.m,o.n,{}):b;
  const under={};b.under.forEach(x=>{under[x.k]=x});
  const mus=b.muscles.map(x=>{const u=under[x.k], bad=u&&x.to<u.mev;
    return uiRow({raw:true,label:esc(mn(x.k)),end:'<span class="k-value num">'+x.from+' → '+x.to+'</span>',sub:bad?'<span style="color:var(--warn)">'+esc(t('pdays.under',{mev:u.mev}))+'</span>':''})});
  const adds=b.under.filter(x=>x.sets>0).map(x=>stSwitch(t('pdays.add',{m:mn(x.k),n:x.sets,min:x.minutes}),x.on,"pdAdd.bind(null,'"+x.k+"')",'','','data-add="'+x.k+'"'));
  const groups=[
    stGroup(t('pdays.was',{n:b.was,sets:t('pdays.sets',{n:b.before.sets})}),week(b.before)),
    stGroup(t('pdays.will',{n:b.n,sets:t('pdays.sets',{n:b.after.sets})}),week(b.after)),
    b.longer?stGroup('',[stSwitch(t('pdays.short',{n:b.limit}),b.short,'pdShort','','','id="pdshort"')],
      b.short?t('pdays.shortOn',{n:b.cut}):t('pdays.shortWhy',{a:top(b.before),b:top(full.after)})):'',
    mus.length?stGroup(t('pdays.weekSets'),mus.concat(adds)):'<p class="sm">'+esc(t('pdays.same'))+'</p>',
    '<div class="sm pdnote" id="pdnote"><p>'+esc(now?t('pdays.startsNow'):t('pdays.startsMon',{date:pdDate(start)}))+'</p>'+
      (o.m.plain?'':'<p>'+abbrMark(esc(t('pdays.block',{w:Math.min(mesoWeek(o.m),totalWeeks(o.m)),of:totalWeeks(o.m)})))+'</p>')+'<p>'+esc(t('pdays.stays'))+'</p></div>'];
  return uiScreen({title:t('pdays.title',{n:o.n}),body:stPage(groups.filter(Boolean)),
    bar:'<div class="pdbar">'+uiBtn(t('pdays.keep',{n:o.was}),'navBack()','',' id="pdkeep"')+uiBtn(t('pdays.take',{n:o.n}),'planDaysGo()','primary',' id="pdtake"')+'</div>'});
}
function planDaysGo(){
  if(ST.draft){planDraftFirst();return}
  const o=planDaysOffer(); if(!o||o.kind!=='plan')return;
  const x=planDaysTake(planDaysBuild(o.m,o.n,pdView())); if(!x)return;
  haptic('tap');planGoTrain();
  toast(x.active?t('pdays.takenNow'):t('pdays.taken',{n:o.n,date:pdDate(planDaysRec().start)}),{kind:'ok'});
}
/* Sport, under My programs: from the answer to the end of the new plan's first week. */
function planDaysRow(){
  const w=planDaysWaiting(), f=w?null:planDaysFresh(), x=w||f; if(!x)return'';
  const n=planDaysOf(x.to), was=planDaysOf(x.from);
  return'<div id="pdline" style="margin-top:var(--sp-3)">'+uiList([uiRow({cls:'pdrow',raw:true,label:esc(w?t('pdays.waitRow',{n,date:pdDate(x.rec.start)}):t('pdays.onRow',{n})),
    sub:esc(w?t('pdays.stay',{n:was}):t('pdays.back',{n:was})),chev:true,onclick:'planDaysBackSheet()'})])+'</div>';
}
function planDaysBackSheet(){
  const w=planDaysWaiting(), x=w||planDaysFresh(); if(!x)return;
  if(ST.draft){planDraftFirst();return}
  const was=planDaysOf(x.from);
  sheet('<h3>'+esc(w?t('pdays.stay',{n:was}):t('pdays.back',{n:was}))+'?</h3><p class="sm">'+esc(t(w?'pdays.backWait':'pdays.backOn'))+'</p>'+
    '<div class="row" style="margin-top:14px;gap:10px">'+uiBtn(t('pdays.no'),'closeSheet()','grow')+uiBtn(t('pdays.keep',{n:was}),'planDaysBack()','grow primary',' id="pdback"')+'</div>');
}
function planDaysBack(){
  const ok=planDaysUndo(); closeSheet(); if(!ok)return;
  haptic('tap');toast(t('pdays.returned'),{kind:'ok'});render();
}
/* Monday came while the app stayed open: the new plan goes on by itself. */
document.addEventListener('visibilitychange',function(){if(!document.hidden&&planDaysDue()){save();renderBg()}});
