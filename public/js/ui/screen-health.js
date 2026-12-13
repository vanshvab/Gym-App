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
  /* One card = an icon, the one action (the only tap target), the figure that
     matters in large type and a weaker caption under it. */
  const cells=[], T=today();
  if(ST.draft){
    const min=Math.max(1,Math.round(elapsedSec(ST.draft.started,Date.now())/60));
    cells.push({k:'train',ttl:t('nd.workout'),pic:'timer',big:draftTitle(ST.draft),cap:t('nd.inWorkoutSub',{name:t('nd.inWorkout'),n:min}),act:t('nd.open'),onclick:'openLog()'});
  }else{
    const nx=healthNextDay(), m=ST.mesos.find(x=>x.active);
    if(nx)cells.push({k:'train',ttl:t('nd.workout'),pic:'train',big:dayBare(nx.day.name),cap:t('nd.dayOf',{n:nx.i+1}),act:t('nd.start'),onclick:"startDay('"+safeId(nx.m.id)+"',"+nx.i+","+nx.w+")"});
    else if(m&&!mesoFinished(m)&&viewWeek(m)===mesoWeek(m)){
      const w=mesoWeek(m), i=weekRecDay(m,w).day, done=i!=null&&i>=0&&!!m.days[i]&&dayDone(m,w,i);
      cells.push({k:'train',ttl:t('nd.workout'),pic:'train',big:done?dayBare(m.days[i].name):t('nd.workout'),cap:t(done?'nd.dayDone':'nd.dayRest'),act:t('nd.open'),done:done,onclick:"setTab('train')"});
    }
  }
  const g=dayTargets(T), tt=dayTotals(T), eaten=Math.round(tt.kcal||0);
  let big=t('nd.foodKcal',{n:eaten}), cap=t('nd.foodNone');
  if(g&&g.kcal>0){
    const left=Math.round(g.kcal-eaten), lp=Math.round((g.p||0)-(tt.p||0));
    big=t('nd.foodKcal',{n:Math.abs(left)});
    cap=left<0?t('nd.foodOverCap'):lp>0?t('nd.foodLeftProt',{n:lp}):t('nd.foodLeftCap');
  }else if(eaten>0)cap=t('nd.foodEatenCap');
  /* An action, not a second way to the Food tab: the same flow as "+ Add food". */
  cells.push({k:'food',ttl:t('nd.foodT'),pic:'food',big:big,cap:cap,act:t('nd.logFood'),onclick:'addAt(null)'});
  const bw=(ST.profile&&ST.profile.bw)||[], logged=bw.length&&bw[0].date===T, kg=tr('кг');
  const wfig=n=>fmtNum(n,{maximumFractionDigits:1})+' '+kg;
  let wbig='\u2014', wcap=t('nd.weightNone');
  if(logged){
    wbig=wfig(bw[0].kg); wcap=t('nd.weightDone');
    if(bw[1]&&bw[1].kg!=null){
      const d=Math.round((bw[0].kg-bw[1].kg)*10)/10;
      wcap=(d>0?'+':d<0?'\u2212':'')+fmtNum(Math.abs(d),{maximumFractionDigits:1})+' '+kg;
    }
  }else if(bw.length&&bw[0].kg!=null){ wbig=wfig(bw[0].kg); wcap=t('nd.weightLast',{d:fmtDate(bw[0].date)}) }
  cells.push({k:'weight',ttl:t('nd.weightT'),pic:'weight',big:wbig,cap:wcap,act:t('nd.logWeight'),done:!!logged,onclick:'healthToWeight()'});
  const due=checkInDue(), last=foodState().lastCheckIn;
  if(due||last)cells.push({k:'checkin',ttl:t('nd.checkin'),pic:'checkin',big:t(due?'nd.checkinDue':'nd.dayDone'),cap:due?t('nd.checkinSub'):t('nd.checkinDone'),act:due?t('nd.checkinGo'):t('nd.open'),done:!due,onclick:'checkInSheet()'});
  /* the cycle, for someone who logs one (ui/screen-cycle.js; rule E) */
  const cy=typeof cycleTodayCell==='function'?cycleTodayCell():null; if(cy)cells.push(cy);
  return cells;
}
function healthToday(){
  const cells=healthCells();
  /* The strip has an id: render() keeps the scroll of every element with one across a redraw
     (a sync or a timer redraws this screen nobody tapped for) - without it the strip went back to the first card. */
  return'<div class="sectitle">'+esc(t('nd.today'))+'</div><div id="hdaystrip" class="hstrip hday-strip">'+cells.map(c=>
    '<div class="hday-card'+(c.done?' done':'')+'" data-k="'+c.k+'">'+
    '<div class="hday-h"><span class="hday-ic" aria-hidden="true">'+icon(c.pic,18,0,!!c.done)+'</span><span class="hday-t">'+esc(c.ttl)+'</span></div>'+
    '<div class="hday-row"><div class="hday-m"><b class="hday-v">'+esc(c.big)+'</b><span class="hday-l">'+esc(c.cap||'\u00a0')+'</span></div>'+
    '<button type="button" class="hday-act" onclick="'+uiAttr(c.onclick)+'">'+(c.done?'<span class="hday-ok" aria-hidden="true">'+icon('check',14,0,true)+'</span>':'')+esc(c.act)+'</button></div></div>').join('')+'</div>';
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
