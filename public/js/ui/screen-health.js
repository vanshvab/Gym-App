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

/* The day strip: up to four rows, each only when it has something to say —
   the workout running or the next one to start, what is left to eat, the
   weight not yet logged, the weekly check-in when it is due. Every figure is
   read from the same functions the other tabs use. */
function healthToday(){
  const rows=[], T=today();
  if(ST.draft){
    const min=Math.max(1,Math.round(elapsedSec(ST.draft.started,Date.now())/60));
    rows.push(uiRow({pic:uiPic('timer'),raw:true,label:esc(t('nd.inWorkout')),sub:esc(t('nd.inWorkoutSub',{name:draftTitle(ST.draft),n:min})),
      value:t('nd.open'),onclick:'openLog()',chev:true}));
  }else{
    const nx=healthNextDay();
    if(nx)rows.push(uiRow({pic:uiPic('train'),raw:true,label:esc(dayBare(nx.day.name)),sub:esc(t('nd.dayOf',{n:nx.i+1})),
      value:t('nd.start'),onclick:"startDay('"+safeId(nx.m.id)+"',"+nx.i+","+nx.w+")",chev:true}));
  }
  const g=dayTargets(T), tt=dayTotals(T);
  if(g&&g.kcal){
    const left=Math.round(g.kcal-(tt.kcal||0)), lp=Math.round((g.p||0)-(tt.p||0));
    rows.push(uiRow({pic:uiPic('food'),raw:true,label:esc(t('nd.tabFood')),
      sub:esc((left>=0?t('nd.foodLeft',{n:left}):t('nd.foodOver',{n:-left}))+(lp>0?' · '+t('nd.protLeft',{n:lp}):'')),
      onclick:"setTab('food')",chev:true}));
  }
  const bw=(ST.profile&&ST.profile.bw)||[];
  if(!bw.length||bw[0].date!==T)
    rows.push(uiRow({pic:uiPic('weight'),raw:true,label:esc(t('nd.weight')),sub:esc(t('nd.weightNot')),value:t('nd.logIt'),onclick:'healthToWeight()',chev:true}));
  if(checkInDue())
    rows.push(uiRow({pic:uiPic('checkin'),raw:true,label:esc(t('nd.checkin')),sub:esc(t('nd.checkinSub')),onclick:'checkInSheet()',chev:true}));
  if(!rows.length)return'';
  return'<div class="sectitle">'+esc(t('nd.today'))+'</div>'+uiList(rows.slice(0,4));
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
