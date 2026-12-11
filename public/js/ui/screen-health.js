/* OVERHUMAN — Health, the first tab of the new design (beta; redesign T09, ia.md § 2).

   A composition: it computes nothing and draws no block of its own except the
   day strip. Top to bottom: what today asks for (the strip), "time to measure"
   when it is, Recovery (the day's card; Patterns and How to improve as two rows
   that open them whole), then the body — weight, measurements, body fat,
   photos — the cycle, and the reminders. Every block is the same function the
   old screens draw, in the same wrapper (.bodyscr), so it looks the same; uiBlocks owns the space
   between them
   (test/new-design.test.js compares each with its old place).

   Layer rule: files under domain/ and core/ never touch the DOM. */

function viewHealth(){
  const bs=(html,id)=>html?{cls:'bodyscr',id:id,html:html}:'';
  return uiTitle(esc(t('nd.tabHealth')))+uiBlocks([healthToday(),bs(bodyDue()),recoverySection(true),healthFolds(),
    bs(bodyWeight(),'hweight'),bs(bodyTape()),bs(bodyFat()),bs(bodyPhotos()),cycleCard(),bs(bodyRemind(),'hremind')]);
}

/* The day strip: four places that never move, each showing where it stands —
   the workout (running, next to start, done, or a rest day), what is left to
   eat, the weight (to log, or today's number with a tick), the weekly
   check-in (due, or done). Nothing vanishes once it is done (Ivan, 11 Dec).
   Food is always a card and it is an action, "Log food" (the same flow as
   "+ Add food"), with what is left under it, or what is eaten when there is no goal.
   Shown as a strip of cards you swipe sideways, the next one peeking in from
   the edge (Ivan's choice, 11 Dec); the order of the cards never changes. Every figure is read
   from the same functions the other tabs use. */
function healthCells(){
  const cells=[], T=today();
  if(ST.draft){
    const min=Math.max(1,Math.round(elapsedSec(ST.draft.started,Date.now())/60));
    cells.push({k:'train',pic:'timer',label:t('nd.inWorkout'),sub:t('nd.inWorkoutSub',{name:draftTitle(ST.draft),n:min}),short:t('nd.workout'),val:t('nd.open'),onclick:'openLog()'});
  }else{
    const nx=healthNextDay(), m=ST.mesos.find(x=>x.active);
    if(nx)cells.push({k:'train',pic:'train',label:dayBare(nx.day.name),sub:t('nd.dayOf',{n:nx.i+1}),short:t('nd.workout'),val:t('nd.start'),onclick:"startDay('"+safeId(nx.m.id)+"',"+nx.i+","+nx.w+")"});
    else if(m&&!mesoFinished(m)&&viewWeek(m)===mesoWeek(m)){
      const w=mesoWeek(m), i=weekRecDay(m,w).day, done=i!=null&&i>=0&&!!m.days[i]&&dayDone(m,w,i);
      cells.push({k:'train',pic:'train',label:t('nd.workout'),sub:done?dayBare(m.days[i].name):'',short:t('nd.workout'),val:t(done?'nd.dayDone':'nd.dayRest'),done:done,pct:done?1:0,onclick:"setTab('train')"});
    }
  }
  const g=dayTargets(T), tt=dayTotals(T), eaten=Math.round(tt.kcal||0);
  let sub;
  if(g&&g.kcal>0){
    const left=Math.round(g.kcal-eaten), lp=Math.round((g.p||0)-(tt.p||0));
    sub=(left>=0?t('nd.foodLeft',{n:left}):t('nd.foodOver',{n:-left}))+(lp>0?' · '+t('nd.protLeft',{n:lp}):'');
  }else sub=eaten>0?t('nd.foodEaten',{n:eaten}):t('nd.foodNone');
  /* An action, not a second way to the Food tab: the same flow as "+ Add food". */
  cells.push({k:'food',pic:'food',label:t('nd.tabFood'),short:t('nd.tabFood'),val:t('nd.logFood'),sub:sub,onclick:'addAt(null)'});
  const bw=(ST.profile&&ST.profile.bw)||[], logged=bw.length&&bw[0].date===T;
  cells.push({k:'weight',pic:'weight',label:t('nd.weight'),short:t('nd.weight'),
    sub:logged?t('nd.weightDone'):t('nd.weightNot'),
    val:logged?fmtNum(bw[0].kg,{maximumFractionDigits:1})+' '+tr('кг'):t('nd.logIt'),
    done:!!logged,pct:logged?1:0,onclick:'healthToWeight()'});
  const due=checkInDue(), last=foodState().lastCheckIn;
  if(due||last)cells.push({k:'checkin',pic:'checkin',label:t('nd.checkin'),short:t('nd.checkin'),
    sub:due?t('nd.checkinSub'):t('nd.checkinDone'),val:due?t('nd.open'):t('nd.dayDone'),
    done:!due,pct:due?0:1,onclick:'checkInSheet()'});
  return cells;
}
function healthToday(){
  const cells=healthCells();
  const tick=c=>c.done?'<span class="hday-ok" aria-hidden="true">'+icon('check',14,0,true)+'</span>':'';
  return'<div class="sectitle">'+esc(t('nd.today'))+'</div><div class="hstrip hday-strip">'+cells.map(c=>
    '<button type="button" class="hday-card'+(c.done?' done':'')+'" onclick="'+uiAttr(c.onclick)+'">'+
    '<span class="hday-l">'+esc(c.note?c.short+' · '+c.note:c.short)+'</span>'+
    '<b class="hday-v">'+esc(c.val)+(c.unit?'<small> '+esc(c.unit)+'</small>':'')+'</b>'+
    '<span class="hday-l">'+esc(c.sub||'\u00a0')+'</span>'+tick(c)+'</button>').join('')+'</div>';
}
/* The day the training screen marks as next, in the week on screen there, if
   it is this week and not done yet. */
function healthNextDay(){
  const m=ST.mesos.find(x=>x.active); if(!m||mesoFinished(m))return null;
  const w=viewWeek(m); if(w!==mesoWeek(m))return null;
  const i=weekRecDay(m,w).day; if(i==null||i<0||!m.days[i]||dayDone(m,w,i))return null;
  return {m:m,w:w,i:i,day:m.days[i]};
}
/* The weight row of the strip: to the field, with the cursor in it (flows.md § 1). */
function healthToWeight(){
  const e=document.getElementById('hweight');
  if(e)window.scrollTo(0,e.getBoundingClientRect().top+window.scrollY-72);
  const f=document.getElementById('bwin');if(f)f.focus({preventScroll:true});
}

/* Patterns and How to improve, folded to a row each: how many findings there
   are, and the metric the advice starts with. A tap opens the block whole. */
function healthFolds(){
  if(!recoveryRead())return'';
  const P=recoveryPeriod(RECP.mode,RECP.off); if(!P)return'';
  const F=recoveryPatterns(RECP.mode,RECP.off), W=recoveryFocus(P.to);
  const nm=W[0]?tr(REC_N[W[0].k]).toLowerCase():'';
  return'<div class="hfold">'+uiList([
    uiRow({pic:uiPic('prog'),raw:true,label:esc(t('nd.patterns')),sub:esc(F.length?t('nd.findings',{n:F.length}):t('nd.noFindings')),onclick:"go('recPat')",chev:true}),
    uiRow({pic:uiPic('heart'),raw:true,label:esc(t('nd.improve')),sub:esc(W[0]?(W[0].score>=2?t('nd.weakest',{name:nm}):t('nd.startWith',{name:nm})):t('nd.noFindings')),onclick:"go('recHow')",chev:true})])+'</div>';
}
/* The two blocks, each on a screen of its own, drawn by their own functions.
   Their section title is the screen's title. */
const recNoTitle=h=>h.replace(/^<div class="sectitle">[^<]*<\/div>/,'');
/* No night of the watch yet: the screen says why it is empty and what to do,
   not just its title. Both screens open this way when ST.daily has no sleep,
   HRV, resting pulse or Body Battery (e.g. restored by T05 on a fresh account). */
function recEmpty(kind){
  return'<div class="hero recempty"><h3 class="endname">'+esc(t(kind==='few'?'nd.recFewT':'nd.recEmptyT'))+'</h3>'+
    '<div class="tiny muted">'+esc(t(kind==='how'?'nd.recEmptyHow':kind==='few'?'nd.recFewHow':'nd.recEmptyPat'))+'</div>'+
    (kind==='few'?'':'<div class="k-stack endact">'+uiBtn(t('nd.connect'),"go('garmin')",'primary')+'</div>')+'</div>';
}
function viewRecPatterns(){
  const P=recoveryPeriod(RECP.mode,RECP.off);
  return uiScreen({title:t('nd.patterns'),body:'<div>'+(P?recNoTitle(recPatternsHtml(P)):recEmpty('pat'))+'</div>'});
}
function viewRecImprove(){
  const P=recoveryPeriod(RECP.mode,RECP.off);
  const h=P?recNoTitle(recImproveHtml(P)):'';
  return uiScreen({title:t('nd.improve'),body:'<div>'+(h||recEmpty(P?'few':'how'))+'</div>'});
}
