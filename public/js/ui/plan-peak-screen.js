/* OVERHUMAN — screens: peak for a record («Підготовка до рекорду»)
   Ivan approved the pictures on 21 Dec 2026 (train-ideas/v2/5-peaking-1, -2) and the
   day headers of «Твій тиждень» (v3/5-week-days, «Стало»). The rules are
   domain/plan-peak.js; this file only draws them.
     peak      pick 1–3 lifts, or why not now (the gate)
     peakPlan  what happens week by week, then Start
     peakWeek  your own week of the plan, the record slots marked
     peakTest  test day: readiness, warm-up, three attempts
   Layer rule: UI only. */

/* What is picked before the block starts: view choices, kept through iOS
   stopping the app (core/view.js). One key per place, so no list outgrows a value. */
const PK_PICK=['peak.p0','peak.p1','peak.p2'];
function peakPicks(){return PK_PICK.map(k=>viewOf(k,'')).filter(Boolean)}
function peakPickToggle(id){
  const cur=peakPicks(), i=cur.indexOf(id);
  if(i>=0)cur.splice(i,1);else if(cur.length<PEAK_MAX)cur.push(id);else return;
  PK_PICK.forEach((k,j)=>{if(viewOf(k,'')!==(cur[j]||''))viewSet(k,cur[j]||'')});
  haptic('tap');render();
}
const peakWeeksPicked=()=>clamp(+viewOf('peak.weeks',PEAK_WEEKS_DEF)||PEAK_WEEKS_DEF,PEAK_WEEKS_MIN,PEAK_SCHEME.length);
function peakWeeksSet(v){viewSet('peak.weeks',+v);haptic('tap');render()}
/* The test the person chose before the start (1 or 3 reps) and the day they picked ('' = the suggested one). */
const peakRepsPicked=()=>+viewOf('peak.reps','1')===3?3:1;
const peakDatePicked=()=>{const d=viewOf('peak.date','');return /^\d{4}-\d\d-\d\d$/.test(d)&&d>today()?d:''};
function peakRepsSet(v){
  const m=pkMeso(), n=+v===3?3:1;
  if(peakOn(m))peakSetReps(m,n);else viewSet('peak.reps',String(n));
  haptic('tap');render();
}
function peakDatePick(d){
  const m=pkMeso();
  if(peakOn(m)){peakSetDate(m,d);toast(t('peak.started',{date:pkDay(m.peak.test)}),{kind:'ok'})}else viewSet('peak.date',d);
  haptic('tap');back();
}
const pkNewOf=m=>peakNew(m,peakPicks(),peakWeeksPicked(),null,{test:peakDatePicked(),reps:peakRepsPicked()});
/* The rows of the choices: the test's type and its day, editable until test day. */
function pkChoices(m,p,on){
  const open=!on||p.test>today(), lock=peakRepsLocked(), R=peakReps(p);
  const rows=[];
  if(!on)rows.push(uiRow({label:t('peak.weeks'),end:uiChips([['3',t('peak.weeksN',{n:3})],['4',t('peak.weeksN',{n:4})]],String(p.weeks),'peakWeeksSet')}));
  rows.push(uiRow({label:t('peak.type'),
    end:lock||!open?'<span class="sm muted">'+esc(t(R===3?'peak.typeThree':'peak.typeOne'))+'</span>':
      uiChips([['1',t('peak.typeOne')],['3',t('peak.typeThree')]],String(R),'peakRepsSet')}));
  rows.push(uiRow({label:t('peak.dayRow'),value:pkDay(p.test),chev:open,onclick:open?"go('peakDate')":''}));
  /* What the chosen type means goes under the rows, in full: inside the row it was cut to one line. */
  const why=lock?t('peak.typeLocked'):R===3?t('peak.typeSubThree'):t('peak.typeSubOne');
  return'<div class="pk-two">'+uiList(rows)+'<p class="tiny muted pk-p">'+esc(why)+'</p></div>';
}
const pkMeso=()=>ST.mesos.find(x=>x.active)||null;
const pkKg=v=>fmtNum(Math.round(v*10)/10);
const pkDay=d=>fmtDate(d,{weekday:'short',day:'numeric',month:'short'});
const pkName=id=>exTitle(id);
function pkLifts(ids){
  const n=ids.map(pkName);
  return n.length===1?n[0]:n.length===2?t('peak.and',{a:n[0],b:n[1]}):t('peak.and3',{a:n[0],b:n[1],c:n[2]});
}
/* "1RM 120 kg" or, where the lifter is part of the load, "1RM 84 + 47.5 = 131.5 kg". */
function pkBaseSub(id,full,date){
  const bw=bwPart(id,date||today());
  return bw>0?t('peak.subBw',{bw:pkKg(bw),ext:pkKg(full-bw),kg:pkKg(full)}):t('peak.subKg',{kg:pkKg(full)});
}

/* ---------- the row on the Training tab ---------- */
function peakRow(m){
  if(!m)return null;
  const p=m.peak, d=today();
  if(peakOn(m)){
    const k=peakWeekOf(p,d), testDay=d>=p.test;
    return uiRow({pic:uiPic('barbell'),label:t('peak.title'),rawSub:true,chev:true,cls:'pk-row',
      sub:testDay?t('peak.rowToday',{date:pkDay(p.test)}):k?t('peak.rowOn',{k:k,n:p.weeks,date:pkDay(p.test)}):t('peak.rowLater',{date:pkDay(p.test)}),
      onclick:testDay?"go('peakTest')":"go('peakWeek')"});
  }
  if(p&&p.later&&!p.off)return uiRow({pic:uiPic('barbell'),label:t('peak.title'),rawSub:true,chev:true,cls:'pk-row',
    sub:t('peak.rowLater',{date:pkDay(p.test)}),onclick:"go('peak')"});
  return uiRow({pic:uiPic('barbell'),label:t('peak.title'),rawSub:true,chev:true,cls:'pk-row',sub:t('peak.rowSub'),onclick:"go('peak')"});
}

/* ---------- 1. pick, or not now ---------- */
function viewPeak(){
  const m=pkMeso();
  if(!m)return uiScreen({title:t('peak.title'),body:'<p class="sm muted">'+esc(t('peak.noPlan'))+'</p>'});
  if(peakOn(m))return viewPeakPlan();
  const g=peakGate(), cands=peakCands(), picks=peakPicks().filter(id=>cands.some(c=>c.id===id&&c.ok));
  const some=cands.some(c=>c.ok), shut=g.block||!some;
  const parts=[];
  if(m.peak&&m.peak.later&&!m.peak.off)parts.push('<p class="sm muted pk-p">'+esc(t('peak.laterOn',{date:pkDay(m.peak.test)}))+'</p>');
  if(shut)parts.push(pkWhyCard(g,cands,some));
  else{
    parts.push('<p class="sm muted pk-p">'+abbrMark(esc(t('peak.intro')))+'</p>');
    if(g.mild)parts.push('<p class="sm pk-p pk-note">'+esc(t('peak.mild',{pct:fmtFix(Math.abs(g.pace),1)}))+'</p>');
  }
  const rows=cands.map(c=>{
    const can=!g.block&&c.ok, on=can&&picks.indexOf(c.id)>=0, few=c.why==='few'||c.why==='none';
    const sub=c.ok?pkBaseSub(c.id,c.base.full)+' · '+t('peak.subN',{n:c.n}):
      c.why==='few'?(shut?t('peak.left',{n:c.need-c.n}):t('peak.whyFew',{n:c.n,need:c.need})):c.why==='none'?t('peak.whyNone'):c.why==='noest'?t('peak.whyNoEst'):
      c.why==='back'?t('avoid.backMax',{n:BACK_WEEKS}):t(c.why==='injury'?'peak.whyInjury':'peak.whyHurts',{area:pkArea(c)});
    return uiRow({label:pkName(c.id),raw:false,rawSub:true,sub:sub,cls:'pk-pick'+(can||shut?'':' pk-dim'),
      attr:can?'role="checkbox" aria-checked="'+on+'" data-ex="'+c.id+'"':'aria-disabled="true" data-ex="'+c.id+'"',
      pic:shut?'':'<span class="chk" aria-hidden="true" aria-checked="'+on+'">'+(on?icon('check',16):'')+'</span>',
      end:few?pkSoFar(c):'',onclick:can?"peakPickToggle('"+c.id+"')":''});
  });
  const list=uiList(rows,!shut?t('peak.picked',{n:picks.length,max:PEAK_MAX}):cands.some(c=>c.why==='few'||c.why==='none')?t('peak.soFar'):t('peak.lifts'));
  parts.push(shut?'<div class="pk-far">'+list+'</div>':list);
  /* Nothing can be picked: no dead «Next», but the step that leads on (Ivan, 23 Dec: «Не можу нічого обрати»). */
  const bar=g.block?uiBtn(t('peak.gatePlan',{date:pkDay(g.after)}),"peakLaterTap('"+g.after+"')",'primary'):
    !some?uiBtn(t('peak.toPlan'),"go('mesoEdit',{id:'"+safeId(m.id)+"'})",'primary'):
    uiBtn(t('peak.next'),picks.length?"go('peakPlan')":'','primary',picks.length?'':' disabled aria-disabled="true"');
  return'<div class="pk-root" id="pk-pick">'+uiScreen({title:t('peak.title'),body:uiStack.apply(null,parts),bar:bar})+'</div>';
}
const pkArea=c=>tr(bodyPlace(c));
/* How far a lift is from being testable: "2 of 6" and six marks. */
function pkSoFar(c){
  const n=Math.min(c.n,c.need);
  return'<span class="pk-sofar"><b>'+esc(t('peak.ofN',{n:n,need:c.need}))+'</b><span class="pk-marks" aria-hidden="true">'+
    Array.from({length:c.need},(_,i)=>'<i'+(i<n?' class="on"':'')+'></i>').join('')+'</span></span>';
}
/* Why no lift can be picked now: every reason that holds, each with what opens it (Ivan, 23 Dec: «Якщо на сушці неможна
   чи інша обставина, вказуй причину», of the picture: «Варіант 2 подобається»). */
function pkWhyCard(g,cands,some){
  const out=[], add=(ic,h,p)=>out.push('<div class="pk-why">'+icon(ic,22)+'<div><b>'+esc(h)+'</b><p>'+esc(p)+'</p></div></div>');
  if(g.loss)add('warn',t('peak.gateLossPill',{pct:fmtFix(Math.abs(g.pace||0),1)}),t('peak.gateLoss'));
  if(g.long)add('warn',t('peak.gateLongPill',{n:Math.floor(dayGap(ST.food.phase.start,today())/7)}),t('peak.gateLong'));
  ['injury','hurts'].forEach(function(w){
    const l=cands.filter(c=>c.why===w);
    if(l.length)add('warn',t(w==='injury'?'peak.injT':'peak.hurtT',{area:l.map(pkArea).filter((a,i,all)=>a&&all.indexOf(a)===i).join(', ')}),t('peak.injB'));
  });
  if(!some){
    const few=cands.filter(c=>c.why==='few').sort((a,b)=>b.n-a.n)[0], none=cands.some(c=>c.why==='none');
    if(few||none)add('train',t('peak.fewT'),t('peak.fewB',{need:LIFT_MIN})+(few?' '+t('peak.fewNear',{name:pkName(few.id),n:few.need-few.n}):''));
    if(cands.some(c=>c.why==='noest'))add('train',t('peak.noEstT'),t('peak.noEstB'));
  }
  const note=g.block?(g.cutEnd&&g.cutEnd>today()?t('peak.gateEnd',{date:pkDay(g.cutEnd)}):t('peak.gateAfter')):'';
  return'<div class="pk-card pk-gate"><h3>'+esc(t(g.block?'peak.notNow':'peak.early'))+'</h3>'+out.join('')+(note?'<p class="sm muted pk-p">'+esc(note)+'</p>':'')+'</div>';
}
function peakLaterTap(d){const m=pkMeso();if(!m)return;peakLater(m,d);haptic('ok');toast(t('peak.rowLater',{date:pkDay(d)}),{kind:'ok'});render()}

/* ---------- 2. week by week ---------- */
function pkChart(m,p,id){
  const bars=peakBars(m,p,id);
  return'<div class="pk-chart" role="img" aria-label="'+esc(t('peak.chartWhy'))+'">'+bars.map(b=>
    '<div class="pk-col"><b class="pk-ctop">'+esc(b.test?t('peak.test'):t('peak.pct',{p:Math.round((b.sch.top?b.sch.top.pct:b.pct)*100)}))+'</b>'+
    '<span class="pk-bar"><i style="height:'+Math.max(6,Math.round(b.share*100))+'%"></i></span>'+
    '<b class="pk-cwk">'+esc(t('peak.wk',{k:b.k}))+'</b><small>'+esc(b.test?t('peak.attN'):b.sch.top?t('peak.schTop',{s:b.sch.sets,r:b.sch.reps}):t('peak.schSets',{s:b.sch.sets,r:b.sch.reps}))+'</small></div>').join('')+'</div>';
}
/* The bars explained behind an (i), not under the chart (Ivan, 21 Dec: approved with that one change) */
function peakChartInfo(){sheet('<h3>'+esc(t('peak.chartInfo'))+'</h3><p class="anp">'+esc(t('peak.chartWhy'))+'</p>')}
function pkTable(p,id){
  const bw=bwPart(id,today())>0, rows=[];
  for(let k=1;k<p.weeks;k++){
    const w=peakWork(p,id,k,today()), K=v=>pkKg(v);
    const main=w.top?t(bw?'peak.rowTopBw':'peak.rowTop',{top:K(w.top.w),s:w.sets,r:w.reps,kg:K(w.w)}):t(bw?'peak.rowWorkBw':'peak.rowWork',{s:w.sets,r:w.reps,kg:K(w.w)});
    const L=w.top?w.top.L:w.L, pc=Math.round((w.top?w.top.pct:w.pct)*100);
    rows.push(uiRow({label:main,raw:false,rawSub:true,sub:bw?t('peak.rowTotal',{kg:K(L),p:pc}):t('peak.rowPct',{p:pc}),
      pic:'<b class="pk-wk">'+esc(t('peak.wk',{k:k}))+'</b>'}));
  }
  const at=peakAttempts(p,id,p.test);
  rows.push(uiRow({label:t('peak.rowTest',{list:at.map(a=>(bw?'+':'')+pkKg(a.w)+(a.reps>1?' × '+a.reps:'')).join(' → ')}),rawSub:true,
    sub:bw?t('peak.rowTestTot',{list:at.map(a=>pkKg(a.L)).join(' → ')}):at.map(a=>t('peak.rowPct',{p:Math.round(a.pct*100)})).join(' → '),
    pic:'<b class="pk-wk">'+esc(t('peak.dayTest'))+'</b>'}));
  return uiList(rows);
}
function pkMovedLine(p){
  if(!p.moved)return'';
  const k=p.moved.why==='deload'?'peak.movedDeload':p.moved.why==='hard'?'peak.movedHard':'peak.movedReady';
  return'<p class="sm pk-moved">'+icon('calendar',16)+'<span>'+esc(t(k,{from:fmtDate(p.moved.from,{day:'numeric',month:'short'}),to:fmtDate(p.test,{day:'numeric',month:'short'})}))+'</span></p>';
}
function viewPeakPlan(){
  const m=pkMeso(); if(!m)return viewPeak();
  const on=peakOn(m), p=on?m.peak:pkNewOf(m);
  if(!p.lifts.length)return viewPeak();
  const parts=['<p class="sm muted pk-p">'+esc(t('peak.planLine',{lifts:pkLifts(p.lifts),n:p.weeks,date:pkDay(p.test)}))+'</p>',
    '<p class="tiny muted pk-p">'+esc(t('peak.span',{start:pkDay(p.start),date:pkDay(p.test)}))+'</p>',pkMovedLine(p),pkChoices(m,p,on)];
  p.lifts.forEach(id=>{
    parts.push('<div class="pk-card"><p class="sm muted pk-p">'+esc(t('peak.cardHead',{name:pkName(id),kg:pkKg(p.base[id])})).replace('{i}',abbrInfo('1RM'))+'</p>'+
      '<p class="tiny muted pk-p pk-chead">'+esc(t('peak.chartLabel'))+uiInfo({label:t('peak.chartInfo'),onclick:'peakChartInfo()'})+'</p>'+pkChart(m,p,id)+'</div>'+pkTable(p,id));
  });
  const bar=on?uiBtn(t('peak.yourWeek'),"go('peakWeek')",'primary'):uiBtn(t('peak.start'),'peakStartTap()','primary');
  if(on)parts.push(uiBtn(t('peak.stop'),'peakStopAsk()','ghost danger'));
  return'<div class="pk-root" id="pk-plan">'+uiScreen({title:t('peak.title'),body:uiStack.apply(null,parts.filter(Boolean)),bar:bar})+'</div>';
}
function peakStartTap(){
  const m=pkMeso(); if(!m)return;
  if(!peakStart(m,peakPicks(),peakWeeksPicked(),{test:peakDatePicked(),reps:peakRepsPicked()}))return;
  haptic('ok');toast(t('peak.started',{date:pkDay(m.peak.test)}),{kind:'ok'});
  NAV.push({screen:'peakWeek',params:{}});render();
}
function peakStopAsk(){
  confirmSheet(t('peak.stop'),t('peak.stopAsk'),t('peak.stopYes'),function(){
    const m=pkMeso(); if(!m)return; peakStop(m); toast(t('peak.stopped'),{kind:'ok'}); navBack();
  });
}

/* ---------- 3. your week ---------- */
function viewPeakWeek(){
  const m=pkMeso(), p=peakOf(m); if(!p)return viewPeak();
  const d=today(), k=Math.max(1,peakWeekOf(p,d)||1), bwOf=id=>bwPart(id,d)>0;
  const days=m.days.map((day,di)=>{
    const rows=peakDay(m,p,di,k,d).map(r=>{
      if(r.peak){
        const w=r.work, bw=bwOf(r.exId);
        let sub=t(bw?'peak.rowWorkBw':'peak.rowWork',{s:w.sets,r:w.reps,kg:pkKg(w.w)});
        if(r.was)sub+=' · '+t('peak.instead',{n:p.weeks,name:pkName(r.was)});
        return uiRow({label:pkName(r.exId),rawSub:true,sub:sub,cls:'pk-rec',end:'<span class="pk-tag">'+esc(t('peak.rec'))+'</span>'});
      }
      return uiRow({label:pkName(r.exId),rawSub:true,sub:t('peak.halfSub',{n:r.sets,from:r.from}),end:'<span class="pk-half">'+esc(t('peak.half'))+'</span>'});
    });
    return'<section class="pk-day"><div class="pk-dh"><span class="k-ic" aria-hidden="true">'+icon('barbell',20)+'</span>'+
      '<span class="pk-dt"><small>'+esc(t('peak.dayN',{n:di+1}))+'</small><b>'+esc(dayBare(day.name))+'</b></span></div>'+uiList(rows)+'</section>';
  });
  const test=d>=p.test?uiList([uiRow({pic:uiPic('calendar'),label:t('peak.testTitle'),rawSub:true,sub:pkDay(p.test),chev:true,onclick:"go('peakTest')"})]):'';
  return'<div class="pk-root" id="pk-week">'+uiScreen({title:t('peak.weekTitle',{k:k}),body:uiStack(pkMovedLine(p),
    '<p class="sm muted pk-p">'+esc(t('peak.weekWhy'))+'</p>',test,'<div class="pk-days">'+days.join('')+'</div>',
    uiList([uiRow({label:t('peak.title'),rawSub:true,sub:t('peak.rowOn',{k:k,n:p.weeks,date:pkDay(p.test)}),chev:true,onclick:"go('peakPlan')"})]))})+'</div>';
}

/* ---------- 4. test day ---------- */
function pkReadyLine(r){
  const hm=r.sleep!=null?t('peak.hm',{h:Math.floor(r.sleep/60),m:Math.round(r.sleep%60)}):'';
  if(r.sleep!=null&&r.rhr!=null)return t('peak.readySleepRhr',{h:hm,d:r.rhr});
  if(r.sleep!=null)return t('peak.readySleep',{h:hm});
  if(r.rhr!=null)return t('peak.readyRhr',{d:r.rhr});
  return t('peak.readyHrv',{v:r.hrv,m:r.hrvMean});
}
function pkTwoButtons(){
  return'<div class="pk-two">'+uiBtn(t('peak.postpone'),'peakPostponeTap()','primary')+uiBtn(t('peak.anyway'),'peakAnywayTap()','')+'</div>';
}
function peakAnywayTap(){peakAnyway(today());haptic('tap');render()}
function peakPostponeTap(){
  const m=pkMeso(); if(!peakPostpone(m,'ready'))return;
  haptic('ok');toast(t('peak.postponed',{date:pkDay(m.peak.test)}),{kind:'ok'});
  if(ST.draft&&ST.draft.peak==='test'&&!ST.draft.entries.some(e=>e.sets.some(s=>s.done))){ST.draft=null;save()}
  NAV=NAV.filter(x=>x.screen!=='peakTest');if(!NAV.some(x=>x.screen==='peakWeek'))NAV.push({screen:'peakWeek',params:{}});render();
}
const pkDraft=()=>ST.draft&&ST.draft.peak==='test'?ST.draft:null;
function pkFeel(id){const d=pkDraft();return d&&d.pk&&d.pk['f_'+id]||''}
function pkPain(id){const d=pkDraft();return d&&d.pk&&d.pk['p_'+id]||''}
function pkKeep(id){const d=pkDraft();return!!(d&&d.pk&&d.pk['k_'+id])}
/* The attempts as the day has gone, the answers of this lift's warm-up included. */
const pkPlan=(p,id,d)=>peakAttempts(p,id,d.date,{feel:pkFeel(id),pain:pkPain(id),keep:pkKeep(id),done:peakDone(d,id)});
/* After a hard warm-up the lighter attempts, or the planned ones kept (a value both ways, never a missing field). */
function peakKeepSet(id,v){const d=pkDraft();if(!d)return;d.pk=Object.assign({},d.pk,{['k_'+id]:!!v});save();haptic('tap');render()}
function peakFeelSet(v,el){const d=pkDraft(),id=el&&el.closest('[data-ex]').getAttribute('data-ex');if(!d||!id)return;d.pk=Object.assign({},d.pk,{['f_'+id]:v});save();haptic('tap');render()}
function peakPainSet(v,el){const d=pkDraft(),id=el&&el.closest('[data-ex]').getAttribute('data-ex');if(!d||!id)return;d.pk=Object.assign({},d.pk,{['p_'+id]:v});save();haptic('tap');render()}
function peakWarmTick(id,i){
  const d=pkDraft(), en=d&&d.entries.find(e=>e.exId===id), s=en&&en.sets.filter(x=>x.warm)[i]; if(!s)return;
  s.done=!s.done;haptic('tap');
  if(s.done&&s.rest>0)startRest(s.rest);else save();
  render();
}
function peakAttTap(id,k,how){
  const d=pkDraft(); if(!d)return;
  const p=peakOf(pkMeso()), plan=pkPlan(p,id,d), a=plan[k-1];
  const s=d.entries.find(e=>e.exId===id).sets.find(x=>x.att===k); if(a){s.w=a.w;s.gw=a.w;s.reps=a.reps}
  peakAttemptSet(d,id,k,how,a?a.reps:0);
  haptic(how==='miss'?'bad':'ok');
  if(k<PEAK_ATT.length)startRest(PEAK_REST_SEC);else save();
  render();
}
function peakBegin(){
  const m=pkMeso(), p=peakOf(m); if(!p||ST.draft||safetyFirst(peakBegin))return;
  ST.draft=gymBegin(peakTestDraft(m,p,today()));haptic('tap');save();render();
}
function peakFinishTap(){const d=pkDraft();if(!d||!d.entries.some(e=>e.sets.some(s=>s.done)))return;go('finish')}
const pkAttLabel=(a,bw)=>a.reps>1?t(bw?'peak.attRepsBw':'peak.attReps',{kg:pkKg(a.w),n:a.reps}):t(bw?'peak.attKgBw':'peak.attKg',{kg:pkKg(a.w)});
/* Before the start: the warm-up from the opener, with its growing rests, and the attempts (Ivan, 21 Dec). */
function pkPreview(p,id,date){
  const bw=bwPart(id,date)>0, wkg=w=>bw?(w>0?t('peak.attKgBw',{kg:pkKg(w)}):t('peak.warmBw')):t('peak.attKg',{kg:pkKg(w)});
  const lad=peakLadder(p,id,date).map(r=>uiRow({label:wkg(r.w)+' × '+r.reps,rawSub:true,sub:t('peak.restAfter',{m:fmtNum(r.rest/60)})}));
  const att=peakAttempts(p,id,date).map(a=>uiRow({pic:'<b class="pk-n">'+a.k+'</b>',label:pkAttLabel(a,bw),rawSub:true,
    sub:bw?t('peak.attSubBw',{kg:pkKg(a.L),p:Math.round(a.pct*100)}):t('peak.attSub',{p:Math.round(a.pct*100)})}));
  return uiList(lad,t('peak.warm'))+uiList(att,t('peak.attHead'));
}
function pkLiftBlock(p,id,d){
  const bw=bwPart(id,d.date)>0, full=p.base[id], en=d.entries.find(e=>e.exId===id); if(!en)return'';
  const feel=pkFeel(id), pain=pkPain(id), done=peakDone(d,id), plan=pkPlan(p,id,d);
  const warm=en.sets.filter(x=>x.warm), lastW=warm[warm.length-1];
  const head=bw?t('peak.liftLineBw',{name:pkName(id),bw:pkKg(bwPart(id,d.date)),ext:pkKg(full-bwPart(id,d.date)),kg:pkKg(full)}):t('peak.liftLine',{name:pkName(id),kg:pkKg(full)});
  const wkg=w=>bw?(w>0?t('peak.attKgBw',{kg:pkKg(w)}):t('peak.warmBw')):t('peak.attKg',{kg:pkKg(w)});
  const ladder=warm.map((s,i)=>uiRow({label:wkg(s.w)+' × '+s.reps,rawSub:true,cls:'pk-warm',sub:s.rest>0?t('peak.restAfter',{m:fmtNum(s.rest/60)}):'',attr:'role="checkbox" aria-checked="'+!!s.done+'"',
    end:'<span class="pk-tick'+(s.done?' on':'')+'" aria-hidden="true">'+icon('check',16)+'</span>',onclick:"peakWarmTick('"+id+"',"+i+")"}));
  const q='<div class="pk-q" data-ex="'+id+'"><p class="sm muted pk-p">'+esc(t('peak.feelQ',{w:wkg(lastW?lastW.w:0)}))+'</p>'+
    uiChips([['easy',t('peak.feelEasy')],['ok',t('peak.feelOk')],['hard',t('peak.feelHard')]],feel,'peakFeelSet')+
    '<p class="sm muted pk-p">'+esc(t('peak.painQ'))+'</p>'+uiChips([['no',t('peak.painNo')],['some',t('peak.painSome')],['bad',t('peak.painBad')]],pain,'peakPainSet')+'</div>';
  let note='';
  if(pain==='bad')note=t('peak.painStop');
  else if(pain==='some')note=peakReps(p)===3?t('peak.capPain'):t('peak.painThree');
  /* a hard warm-up: one line why the attempts are lighter, and the planned weights one tap away */
  let drop='';
  if(feel==='hard'&&pain!=='bad'&&!done.length){
    const kgs=pl=>pl.filter(a=>!a.off).map(a=>pkKg(a.w)).join(', ');
    const other=peakAttempts(p,id,d.date,{feel:feel,pain:pain,keep:!pkKeep(id)});
    drop='<div class="pk-card pk-drop">'+(pkKeep(id)?'<p class="sm pk-moved">'+icon('warn',16)+'<span>'+esc(t('peak.dropKept',{kg:kgs(plan)}))+'</span></p>'+uiBtn(t('peak.dropUse'),"peakKeepSet('"+id+"',0)",'ghost')
      :'<p class="sm pk-moved">'+icon('warn',16)+'<span>'+esc(t('peak.dropHard',{kg:kgs(plan)}))+'</span></p>'+uiBtn(t('peak.dropKeep',{kg:kgs(other)}),"peakKeepSet('"+id+"',1)",'ghost'))+'</div>';
  }
  const cur=done.length, att=plan.map(a=>{
    const s=en.sets.find(x=>x.att===a.k), sub0=bw?t('peak.attSubBw',{kg:pkKg(a.L),p:Math.round(a.pct*100)}):t('peak.attSub',{p:Math.round(a.pct*100)});
    const sub=a.off?sub0:a.pct===PEAK_CAP&&pain==='some'?t('peak.attCap',{sub:sub0}):a.rec?t('peak.attRec',{sub:sub0}):sub0;
    let end='';
    if(s&&s.done)end='<span class="pk-res'+(s.fail?' miss':'')+'">'+esc(t(s.fail?'peak.missed':s.feel==='easy'?'peak.madeEasy':'peak.madeHard'))+'</span>';

    return uiRow({pic:'<b class="pk-n">'+a.k+'</b>',label:pkAttLabel(a,bw),rawSub:true,sub:sub,
      cls:'pk-att'+(a.off?' pk-dim':''),attr:a.off?'aria-disabled="true"':'',end:end});
  });
  /* the attempt up next, answered in one of three ways, under the list (a row is too narrow for three) */
  const nx=feel?plan.find(a=>a.k===cur+1&&!a.off):null;
  const acts=nx?'<p class="sm muted pk-p">'+esc(t('peak.attQ',{n:nx.k}))+'</p><div class="pk-three" role="group" aria-label="'+esc(t('peak.attQ',{n:nx.k}))+'">'+
    ['easy','hard','miss'].map(h=>uiBtn(t(h==='easy'?'peak.attEasy':h==='hard'?'peak.attHard':'peak.attMiss'),"peakAttTap('"+id+"',"+nx.k+",'"+h+"')",h==='easy'?'primary':h==='miss'?'ghost':'')).join('')+'</div>':'';
  const off=plan.find(a=>a.off==='second'||a.off==='first');
  const rest=d.rest&&d.rest.end>Date.now()?'<p class="sm muted pk-p">'+esc(t('peak.restUntil',{time:fmtDate(d.rest.end,{hour:'2-digit',minute:'2-digit'})}))+'</p>':'';
  return'<p class="sm pk-p">'+esc(head).replace('{i}',abbrInfo('1RM'))+'</p>'+
    uiList(ladder,t('peak.warm'))+q+
    (note?'<p class="sm pk-moved">'+icon('warn',16)+'<span>'+abbrMark(esc(note))+'</span></p>':'')+drop+(pain==='bad'?uiBtn(t('peak.postpone'),'peakPostponeTap()','primary'):'')+
    uiList(att,t('peak.attHead'))+acts+
    (off?'<p class="sm muted pk-p">'+esc(t(off.off==='second'?'peak.offSecond':'peak.offFirst'))+'</p>':'')+rest;
}
/* The test day, picked (Ivan, 21 Dec): the plan's days from the first the weeks allow,
   week by week; a day in the hardest or deload week says where it moves. */
function viewPeakDate(){
  const m=pkMeso(), on=peakOn(m), p=m?(on?m.peak:pkNewOf(m)):null; if(!p||!p.lifts.length)return viewPeak();
  /* once started, the weeks keep their start: the day can move from the test week on */
  const from=on?[addDays(p.test,-3),addDays(peakTestDate(p.start,p.weeks),-3),addDays(today(),1)].sort().pop():null;
  const opts=peakDateOptions(m,p.weeks,today(),from);
  const cur=p.test, groups={}, order=[];
  opts.forEach(o=>{const k=weekStart(o.date);if(!groups[k]){groups[k]=[];order.push(k)}groups[k].push(o)});
  const parts=['<p class="sm muted pk-p">'+esc(t('peak.dateLead'))+'</p>'];
  order.forEach(k=>parts.push(uiList(groups[k].map(o=>{
    const sel=o.date===cur||(o.guard&&o.guard.to===cur&&!opts.some(x=>x.date===cur));
    const sub=o.guard?t(o.guard.why==='deload'?'peak.dateDeload':'peak.dateHard',{date:pkDay(o.guard.to)}):o.week?t('peak.dateWeek',{n:o.week}):'';
    return uiRow({label:fmtDate(o.date,{weekday:'long',day:'numeric',month:'long'}),rawSub:true,sub:sub,cls:o.guard?'pk-dim':'',
      attr:'role="radio" aria-checked="'+sel+'"',end:sel?'<span class="pk-tick on" aria-hidden="true">'+icon('check',16)+'</span>':'',
      onclick:"peakDatePick('"+o.date+"')"});
  }),t('peak.dateWk',{date:pkDay(k)}))));
  return'<div class="pk-root" id="pk-date">'+uiScreen({title:t('peak.dateTitle'),body:uiStack.apply(null,parts)})+'</div>';
}
function viewPeakTest(){
  const m=pkMeso(), p=peakOf(m); if(!p)return viewPeak();
  const d=pkDraft(), date=today(), r=peakReady(date);
  const parts=[];
  if(!d&&r.bad&&!peakAnswered(date))parts.push('<div class="pk-card pk-ready"><p class="pk-moved">'+icon('moon',16)+'<span>'+esc(pkReadyLine(r))+'</span></p>'+pkTwoButtons()+'</div>');
  parts.push('<p class="tiny muted pk-p">'+esc(t('peak.safety'))+'</p>');
  if(!d){
    p.lifts.forEach(id=>{const bw=bwPart(id,date)>0, full=p.base[id];
      parts.push('<p class="sm pk-p">'+esc(bw?t('peak.liftLineBw',{name:pkName(id),bw:pkKg(bwPart(id,date)),ext:pkKg(full-bwPart(id,date)),kg:pkKg(full)}):t('peak.liftLine',{name:pkName(id),kg:pkKg(full)})).replace('{i}',abbrInfo('1RM'))+'</p>'+
        pkPreview(p,id,date))});
  }else p.lifts.forEach(id=>parts.push('<div class="pk-lift" data-ex="'+id+'">'+pkLiftBlock(p,id,d)+'</div>'));
  const bar=d?uiBtn(t('peak.finish'),'peakFinishTap()','primary'):uiBtn(t('peak.begin'),'peakBegin()','primary');
  return'<div class="pk-root" id="pk-test">'+uiScreen({title:t('peak.testTitle'),body:uiStack.apply(null,parts),bar:bar})+'</div>';
}

/* The result (Ivan, 21 Dec): the best of the day as a max — a single is the real thing,
   a triple an estimate and says so — against the estimate the block was planned from,
   and the way back to the plan, which goes on as it was. */
function viewPeakDone(params){
  const sess=(ST.sessions||[]).find(s=>s.id===params.id)||(ST.sessions||[]).find(s=>s.peak==='test');
  if(!sess)return viewPeak();
  const m=(ST.mesos||[]).find(x=>x.id===sess.peakMeso), p=m&&m.peak&&m.peak.start===sess.peakOf?m.peak:null;
  const parts=[];
  peakOutcome(sess,p||{lifts:null,base:{}}).forEach(r=>{
    const bw=bwPart(r.exId,sess.date)>0;
    if(!r.max){parts.push('<div class="pk-card"><p class="sm muted pk-p">'+esc(pkName(r.exId))+'</p><p class="sm pk-p">'+esc(t('peak.resNone'))+'</p></div>');return}
    const up=r.base>0&&r.gain>0, head=r.est?t('peak.resEst'):up||!r.base?t('peak.resBest'):t('peak.resNoBest');
    const how=r.est?t('peak.resFrom',{kg:pkKg(bw?r.L:r.w),n:r.reps}):t('peak.resSingle',{kg:pkKg(bw?r.L:r.w)});
    const vs=!r.base?'':r.gain>0?t('peak.resUp',{kg:pkKg(r.gain),base:pkKg(r.base)}):r.gain<0?t('peak.resDown',{kg:pkKg(-r.gain),base:pkKg(r.base)}):t('peak.resSame',{base:pkKg(r.base)});
    parts.push('<div class="pk-card pk-res-card"><p class="sm muted pk-p">'+esc(pkName(r.exId))+' · '+esc(head)+'</p>'+
      '<p class="pk-big">'+esc(t('peak.attKg',{kg:pkKg(r.max)}))+'</p>'+
      (vs?'<p class="sm pk-p'+(r.gain>0?' pk-up':'')+'">'+esc(vs)+'</p>':'')+'<p class="tiny muted pk-p">'+esc(how)+'</p></div>');
  });
  /* each attempt as it went, under the results */
  ((sess&&sess.entries)||[]).forEach(en=>{
    const bw=bwPart(en.exId,sess.date)>0, at=(en.sets||[]).filter(x=>x.att).sort((a,b)=>a.att-b.att);
    if(!at.length)return;
    parts.push(uiList(at.map(x=>uiRow({pic:'<b class="pk-n">'+x.att+'</b>',label:pkAttLabel({w:x.w,reps:x.fail?1:x.reps},bw),
      end:'<span class="pk-res'+(x.fail?' miss':'')+'">'+esc(t(x.fail?'peak.missed':x.feel==='easy'?'peak.madeEasy':'peak.madeHard'))+'</span>'})),t('peak.resAtt',{name:pkName(en.exId)})));
  });
  const act=(ST.mesos||[]).find(x=>x.active);
  parts.push('<p class="sm muted pk-p">'+esc(act&&!act.plain?t('peak.resPlan',{n:mesoWeek(act)}):t('peak.resPlanAll'))+'</p>');
  return'<div class="pk-root" id="pk-done">'+uiScreen({title:t('peak.resTitle'),body:uiStack.apply(null,parts),bar:uiBtn(t('peak.resBack'),'peakDoneBack()','primary')})+'</div>';
}
function peakDoneBack(){haptic('tap');planGoTrain()}
