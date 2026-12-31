/* OVERHUMAN — screen: food
   Day log, the diet phase, weekly grid, insights, habits.
   The arithmetic lives in domain/diet.js and domain/nutrition.js; this file
   only draws it. Every string that did not come out of this app's own code —
   a food name, a meal name, a number read back from storage — is escaped or
   coerced before it reaches the page (SECURITY.md).
*/

/* ============================================================
   Food tab — day log, weekly grid, insights, habits
   ============================================================ */
/* Eaten or left — the person's choice on the week card, kept rather than
   reset on every reload (core/view.js). */
const WGMODE=()=>viewOf('food.week','consumed')==='left'?'left':'consumed';

/* A number for the page: whatever was stored, what is printed is a number. */
const fnum=(n,d)=>{n=+n;if(!isFinite(n))n=0;const k=Math.pow(10,d||0);return Math.round(n*k)/k};
/* A change with its sign, the language's way and a real minus (core/lang.js). */
const sgn=(n,d)=>fmtSigned(fnum(n,d),d);
/* Lines in the shape the coach uses: {k,t,p}. */
/* On the food tab a finding is never red: what is off the phase's pace is
   said in the warning tone, the same as any other deviation here. */
function coachLines(list){
  return list.map(x=>'<div class="coach '+esc(x.k==='bad'?'warn':x.k)+'">'+(x.t?'<b>'+esc(x.t)+'</b>':'')+'<p>'+esc(x.p)+'</p></div>').join('');
}

function viewFood(){
  foodMoreLoad();
  const d=foodDay(), tot=dayTotals(d), ck=checkIn();
  /* The title says which day is open in words, and the strip under it is
     the way to change it: arrows beside a date did not read as "other days". */
  let h=uiTitle(esc(t('food.title')),{sub:esc(foodDayWord(d)),
    right:(d===today()?'':'<button class="pill acc daynow" onclick="pickDay(\''+today()+'\')">'+icon('undo',14)+' '+esc(t('food.today'))+'</button>')});
  /* The days stay in reach while the page scrolls: a pinned row of the app bar, right under the tab's switch
     (uiPin, kit.js). The title and the day's word above scroll away under it (Ivan, 13 Dec 19:10). */
  h+=uiPin(dayStrip(d));
  h+=dayAheadNote(d);

  /* The dashboard first: the day as a ring, then the week, then the energy
     balance, swiped through. The phase card is reference — the rate band, the
     week of the phase, why the targets are what they are — and it was
     standing between the reader and the one thing they opened the screen for,
     which is how much is left today. */
  h+=foodDash(ck);
  if(d===today())h+=holdCard()+manualFloorCard()+suggCard(d);
  h+=dayReadCard(d);
  const cw=d<today()?dayCleanWhy(d):'';
  h+=cw==='gaps'||cw==='partial'?dayCleanCard(d):dayJudgeNote(d,tot)+dayGapNote(d);

  h+='<div class="row" style="margin-top:12px"><button class="btn primary grow" onclick="addAt(null)">+ '+esc(t('food.add'))+'</button>'+
     '<button class="btn qabtn" onclick="quickAddSheet()">'+icon('edit',16)+' '+esc(t('food.kcalByHand'))+'</button></div>';
  h+=dfillCard(d);   // Fill the rest of the day, under the day's buttons (Ivan, 21 Dec, v3; ui/day-fill.js)

  if(checkInDue()&&ck)
    h+='<button class="card" style="margin-top:12px;width:100%;text-align:left;border-color:var(--hi)" onclick="weekAnOpen()">'+
       '<div class="spread"><div><b class="sm">'+esc(t(weekAnReady(ck)?'wan.readyT':'food.checkinDue'))+'</b>'+
       '<div class="tiny muted" style="margin-top:3px">'+esc(weekAnReady(ck)?t('wan.readySub',{o:fmtNum(fnum(ST.food.goals.kcal)),n:fmtNum(fnum(ck.kcal))}):t('food.checkinDueSub',{n:ck.measured.days}))+'</div></div>'+
       '<span class="pill acc">'+esc(t('food.open'))+'</span></div></button>';

  /* A phase with no rate chosen says the day's targets — the big numbers at
     the top of this screen — belong to the phase before. That has to sit with
     them, not under water and supplements where it was found by scrolling
     past two cards that are merely useful. Once the rate is set the card is
     reference again, and goes back down. */
  const phFresh=curPhase().fresh;
  if(phFresh)h+=phaseCard(ck);
  h+=waterCard();
  h+=caffeineCard();   // the day's caffeine from the food log, under the water (Ivan, 15 Dec)
  h+=cardBlock('supp',suppCard(),{tab:'food',set:'suppPick()'});   // hidden or edited in place (ui/card-edit.js)
  if(!phFresh)h+=phaseCard(ck);
  h+=modelNotes(ck);
  h+=dayItems(d);
  /* The analytics are made of logged days: with none in the last two weeks
     they were a wall of cards each saying "not enough data" in front of
     someone who has not started yet. The dashboard above is not one of them —
     it is built from the targets and reads correctly at zero — so it is no
     longer behind this gate, which is what used to leave this screen empty. */
  let logged=false;
  for(let i=0;i<14&&!logged;i++)logged=dayFood(addDays(today(),-i)).length>0;
  h+=weekReportCard();
  if(logged){
    h+=insights(ck);
  }
  h+=habits();
  h+=cedFoot('food');   // the screen's one way into edit mode, at its end (Ivan, 21 Dec, ui/card-edit.js)
  /* The bar of actions for picked entries, and room under the page for it. */
  /* in edit mode Done is the bottom bar; the picked entries' bar waits until it ends (ui/card-edit.js) */
  const sb=cedOn('food')?'':fSelBar();
  return sb?'<div class="fselroom">'+h+'</div>'+sb:h+cedBar('food');
}

/* ---------- the diet phase ---------- */
/* A rate is a share of bodyweight; the kilograms beside it are what that share
   comes to at the weight the trend shows today. */
function ratePct(kind,pre){
  return dietSign(kind)?t('food.ratePct',{lo:pre.lo,hi:pre.hi}):t('food.rateMaint',{v:0.1});
}
function rateKg(kind,pre,w){
  const sign=dietSign(kind); if(!w)return'';
  /* One sign in front and an en dash between the ends, the way a range is
     written — the line under it already says "0.5–0.75%", and the two were
     reading as different kinds of number on the same card. Written the
     language's way, with a real minus. */
  return sign?t('food.rateKg',{from:fmtSigned(sign*pre.lo/100*w,2),to:fmtFix(Math.abs(sign*pre.hi/100*w),2)})
    :t('food.rateKgMaint',{v:fmtFix(DIET.MAINT_BAND/100*w,2)});
}
/* The phase card, in the two states it actually has.

   It used to show one card for both, and the two read as a contradiction:
   a pill saying "choose a rate" sitting beside a rate, as though a rate had
   been chosen. Under it, a second warning said the same thing again in
   different words, and under THAT an explanation of when the model starts
   computing. Three messages, one fact, and nothing obvious to press.

   So the card is now whichever of the two things it is.

   NOT CHOSEN — the targets on screen still belong to the phase before, which
   is the only thing worth saying. The card itself becomes the way to fix it:
   one tap opens the rate chooser, instead of the strategy screen where the
   rate is one button further in. The suggested rate is still shown, labelled
   as a suggestion, because "choose a rate" with no idea of what the rates
   look like is a worse question to be asked.

   RUNNING — the phase, the week, and what it comes out at per week; the
   quiet line underneath says where the numbers came from. Tapping opens the
   strategy screen, which is the question this card raises once it is
   settled: not "what rate" but "what is the plan and where is it from".    */
function phaseCard(ck){
  const ph=curPhase(), pre=dietPreset(ph.kind,ph.preset), w=trendAt(trendSeries(30),today());
  const rate=ratePct(ph.kind,pre)+(w?' · '+rateKg(ph.kind,pre,w):'');
  const head='<div class="spread"><div class="tiny dim">'+esc(tr('Фаза'))+'</div>';

  if(ph.fresh)
    return'<button class="card phfresh" style="margin-top:14px;width:100%;text-align:left" onclick="phaseSheet()">'+
      head+'</div>'+
      '<b class="sm" style="font-size:calc(15px + 15px*(var(--ts,1) - 1));display:block;margin-top:2px">'+esc(tr(DIET_KIND_N[ph.kind]))+'</b>'+
      '<div class="tiny" style="margin-top:6px;color:var(--warn)">'+
        esc(tr('Темп ще не обрано, тому денні цілі лишились від попередньої фази.'))+'</div>'+
      '<div class="phcta">'+icon('plus',16)+'<span>'+esc(tr('Обрати темп'))+'</span></div>'+
      (ph.kind==='maintain'?'':'<div class="tiny dim num" style="margin-top:8px">'+
        esc(tr('Пропозиція: '))+rate+'</div>')+
      '</button>';

  const wk=phaseWeek(ph);
  const when=wk?esc(tr('Тиждень'))+' '+fmtNum(fnum(wk))+(ph.weeks?' '+esc(tr('з'))+' '+fmtNum(fnum(ph.weeks)):'')
    :esc(tr('початок не задано'));
  /* Until the first check-in is accepted the targets on this screen are not
     the model's: either the ones the app starts with, or typed in by hand. */
  const g=ST.food.goals, unset=!(+g.kcal>0);
  /* "Set by hand" only when they were: the app's own estimate says so (goalSource,
     audit N7), and the start rule is the engine's own (measureRuleText, audit N8). */
  const origin=ST.food.plan?'':(ck?t('food.originCk')
    :(unset?t('food.originNone'):t(goalsEstimated()?'food.originEst':'food.originHand'))+' '+measureRuleText());
  return'<button class="card" style="margin-top:14px;width:100%;text-align:left" onclick="go(\'strategy\')">'+
    head+'<span class="tiny dim">'+esc(tr('Стратегія'))+' ›</span></div>'+
    '<div class="row wrap" style="gap:8px;align-items:center;margin-top:2px">'+
      '<b class="sm" style="font-size:calc(15px + 15px*(var(--ts,1) - 1))">'+esc(tr(DIET_KIND_N[ph.kind]))+'</b>'+
      '<span class="pill">'+when+'</span></div>'+
    (ph.kind==='maintain'?'':'<div class="tiny muted num" style="margin-top:6px">'+rate+'</div>')+
    phaseNextLine(ph)+
    (origin?'<div class="tiny dim" style="margin-top:10px">'+esc(origin)+'</div>':'')+
    '</button>';
}
/* What the engine needs said on this screen: stops and warnings only. The
   full list, with the lines that are merely fine, is on the Progress tab. */
function modelNotes(ck){
  const list=(ck&&!curPhase().fresh?(ck.paceLine?[ck.paceLine]:[]).concat(ck.flags):nutritionStatus()).filter(x=>x.k==='bad'||x.k==='warn');
  return list.length?'<div class="card stack" style="margin-top:12px">'+coachLines(list)+'</div>':'';
}

/* The phase planned to follow, on the card: what and from when. */
function phaseNextLine(ph){
  const n=ph&&ph.next; if(!n||!isDay(n.start)||n.start<=today())return'';
  return'<div class="tiny phnext">'+esc(t('food.phNext',{kind:tr(DIET_KIND_N[dietKind(n.kind)]),date:fmtDate(n.start,{weekday:'short',day:'numeric',month:'short'}),when:t('food.phInDays',{n:dayGap(today(),n.start)})}))+'</div>';
}
let PH=null;
/* Choosing the phase and its rate is a screen, not a popup: it has fields and
   a keyboard. A phase already planned for a later day (planPhase) is what the
   screen opens on, so it can be seen and changed. */
function phaseSheet(stay){
  const ph=curPhase(), lean=leanMass(), n=ph.next;
  const src=n&&n.start>today()?n:ph;
  PH={kind:src.kind,was:ph.kind,preset:src.preset,weeks:src.weeks||'',start:src.start||'',bf:lean?lean.pct:'',meals:mealsPerDay()};
  PH.o=phaseKey();
  if(!stay)go('phase',{});
}
/* The goal was changed on this screen: it stays, and its top now shows the new goal with its first week. */
function phaseStay(){
  if(!(NAV.length&&NAV[NAV.length-1].screen==='phase'))return false;
  phaseSheet(true);render();window.scrollTo(0,0);
  return true;
}
/* What the screen opened with against what it holds now: Save shows only when they differ, or no pace was chosen yet. */
function phaseKey(){return JSON.stringify([PH.kind,PH.preset,+PH.weeks||0,PH.start||'',String(PH.bf==null?'':PH.bf),+PH.meals])}
const phaseDirty=()=>!PH.o||curPhase().fresh===true||PH.o!==phaseKey();
/* Typing the body fat: Save comes with the next drawing, which waits until the typing ends (renderBg). */
function phaseTyped(){const was=phaseDirty();phaseRead();if(phaseDirty()!==was)renderBg()}
/* A pill was tapped: redraw in place, keeping what was typed. */
function phaseDraw(){
  if(NAV.length&&NAV[NAV.length-1].screen==='phase'){render();return}
  phaseSheet();
}
/* One switch, one card under it, the pace, the dates. The switch stands above everything it changes, so it never moves
   under the finger. What is tapped is saved by the one button at the bottom, which is there only when something differs. */
function viewPhase(){
  if(!PH)phaseSheet();
  const other=PH.kind!==PH.was, later=isDay(PH.start)&&PH.start>today();
  return uiScreen({title:t('food.phTitle'),body:'<div class="phs" data-act="'+PH.was+'">'+phaseBody()+'</div>',
    bar:phaseDirty()?uiBtn(other?t(later?'food.phPlanBtn':'food.phSwitch',{to:gkName(PH.kind)}):t('food.phSave'),'phaseSave()','primary'):''});
}
/* ---------- the way to the goal, drawn ----------
   The corridor is the chosen pace, from its slow edge to its fast one (dietPresets lo/hi, % of the first weight a week);
   the line is the weight trend (trendSeries). Inside the corridor is on plan. o: kind, pre, w0 the weight it starts from,
   d0 its day, weeks, line [{date,trend}] or none. '' when there is no weight to start from. */
function phasePath(o){
  if(!(o.w0>0)||!isDay(o.d0))return'';
  const W=320,H=132,T=20,B=108,L=2,R=318, days=Math.max(1,o.weeks*7), sg=dietSign(o.kind), wk=o.weeks;
  const at=pct=>o.w0*(1+pct/100*wk), e1=at(sg?sg*o.pre.lo:DIET.MAINT_BAND), e2=at(sg?sg*o.pre.hi:-DIET.MAINT_BAND), aim=at(sg*o.pre.pct); let about=sg!==0;
  const line=(o.line||[]).filter(x=>x.trend!=null&&x.date>=o.d0), all=[o.w0,e1,e2].concat(line.map(x=>x.trend));
  const mn=Math.min.apply(null,all), mx=Math.max.apply(null,all), sp=(mx-mn)||1;
  const x=d=>L+(R-L)*Math.min(1,Math.max(0,d/days)), y=v=>B-(v-mn)/sp*(B-T), f=n=>n.toFixed(1);
  let g='<path class="phband" d="M'+f(x(0))+' '+f(y(o.w0))+' L'+f(R)+' '+f(y(e1))+' L'+f(R)+' '+f(y(e2))+' Z"/>'+
    '<path class="phaim" d="M'+f(x(0))+' '+f(y(o.w0))+' L'+f(R)+' '+f(y(aim))+'"/>', now='';
  if(line.length>1){
    const last=line[line.length-1], lx=x(dayGap(o.d0,last.date)), ly=y(last.trend);
    g+='<path class="phline" d="M'+line.map(q=>f(x(dayGap(o.d0,q.date)))+' '+f(y(q.trend))).join(' L')+'"/><circle class="phdot" cx="'+f(lx)+'" cy="'+f(ly)+'" r="5"/>';
    const up=sg<0||ly>(T+B)/2, tx=Math.min(R-34,Math.max(L+46,lx+(sg<0?16:0)));
    if(lx>W*0.6)about=false;   // two figures side by side would run into each other
    now='<text class="phnowt" x="'+f(tx)+'" y="'+f(up?Math.max(14,ly-12):Math.min(B,ly+22))+'" text-anchor="middle">'+esc(t('food.phKg',{v:fmtFix(last.trend,1)}))+'</text>';
  }
  const day=d=>esc(fmtDate(d,{day:'numeric',month:'short'}));
  return'<svg class="phpath" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(t('food.phPathA11y',{a:fmtFix(o.w0,1),b:fmtFix(aim,1),n:wk}))+'">'+g+now+
    '<text x="'+L+'" y="'+(H-4)+'">'+day(o.d0)+'</text><text x="'+R+'" y="'+(H-4)+'" text-anchor="end">'+day(addDays(o.d0,days))+'</text>'+
    (about?'<text x="'+R+'" y="'+f(sg<0?Math.max(14,y(o.w0)+(y(e1)-y(o.w0))*0.7-8):T-8)+'" text-anchor="end">'+esc(t('food.phAbout',{v:fmtFix(aim,1)}))+'</text>':'')+'</svg>';
}
/* A figure of the card: what, the number, what it is held against. With `go` it opens the screen that explains it. */
function phaseTile(o){
  const tag=o.go?'button type="button" onclick="'+uiAttr(o.go)+'"':'div';
  return'<'+tag+' class="phtile"><span class="phtile-l">'+(o.k?'<i class="'+o.k+'" aria-hidden="true"></i>':'')+esc(o.l)+'</span>'+
    '<b class="num">'+esc(o.v)+'</b><span class="phtile-s num">'+esc(o.s||'')+'</span></'+(o.go?'button':'div')+'>';
}
/* The goal in force (Ivan, 27 Dec: «не зрозуміло, що в мене зараз активовано», «воно показує, скільки тобі лишилося, на
   якому ти етапі, як ти гарно чи погано слідуєш цьому плану»). Every figure is the engine's own: phaseWeek, paceNow,
   realVsPlan, goalWeeks. */
function phaseNowCard(){
  const ph=curPhase(), wk=phaseWeek(ph), pre=dietPreset(ph.kind,ph.preset), s=trendSeries(Math.max(30,phaseDays(ph)||0)), w=trendAt(s,today());
  const end=isDay(ph.start)&&ph.weeks>0?addDays(ph.start,ph.weeks*7):'', left=end?dayGap(today(),end):0;
  const pc=ph.fresh?null:paceNow(), pl=dietPaceLine(pc), days=phaseDays(ph), g=foodState().goals||{};
  /* only the days of this goal are judged by it: three at least, as realVsPlan asks */
  const rv=days!=null&&days<3?null:realVsPlan(Math.min(REAL_DAYS,days==null?REAL_DAYS:days));
  const gw=+ST.profile.goalW||0, gwk=w?goalWeeks(dietSign(ph.kind)*pre.pct/100*w):0;
  const week=wk?(ph.weeks>0&&left>0?t('food.phWeekOf',{n:wk,of:ph.weeks}):t('food.phWeekN',{n:wk})):t('food.phNoStart');
  const path=wk&&!ph.fresh?phasePath({kind:ph.kind,pre,w0:ph.startW>0?+ph.startW:trendAt(s,ph.start),d0:ph.start,weeks:Math.max(ph.weeks||0,wk+(ph.weeks>0?0:1)),line:s}):'';
  const judged=!!pl&&pl.code!=='early', ok=rv&&Math.abs(rv.kcalOff)<=REAL_KCAL;
  /* held (a pregnancy in the cycle records): no pace to weigh in for and no path for the weight to follow */
  const held=phaseHeld();
  const v=held?{k:'',t:t('food.pgSay')}:ph.fresh?{k:'warn',t:t('food.phFresh')}:judged?pl:{k:'',t:t(pl?'food.phEarly':'food.phPaceNone')};
  return'<div class="card phcard"><div class="phhead"><div><span class="tiny dim phnow-e">'+esc(t('food.phNow'))+'</span><b class="phname">'+esc(DIET_KIND_N[ph.kind])+'</b></div>'+
      '<span class="phweek num">'+esc(week)+'</span></div>'+
    '<p class="phsay"><i class="'+v.k+'" aria-hidden="true"></i>'+esc(v.t)+'</p>'+(held?'':path)+
    '<div class="phtiles">'+
      phaseTile({l:t('food.phTLeft'),v:end?t('food.phDays',{n:Math.max(0,left)}):'—',s:end?t('food.phTill',{date:fmtDate(end,{day:'numeric',month:'short'})}):t('food.phNoEnd')})+
      phaseTile({l:t('food.phPace'),k:judged?pl.k:'',v:judged?t('food.phKg',{v:fmtSigned(pc.got,2)}):'—',s:held?'':pc?t('food.phTAim',{v:fmtSigned(pc.aim,2)}):t('food.phTWeigh'),go:"go('foodAn',{k:'goal'})"})+
      phaseTile({l:t('food.phTFood'),k:rv?(ok?'ok':'warn'):'',v:fmtNum(rv?rv.kcal:+g.kcal||0),s:rv?t('food.phTOf',{v:fmtNum(rv.goalKcal)}):t('food.kcalDay'),go:"go('foodAn',{k:'bal'})"})+
    '</div>'+(gwk?'<p class="tiny muted num phgoal">'+esc(t('food.phToGoal',{gw:fmtFix(gw,1),n:gwk}))+'</p>':'')+phaseNextLine(ph)+'</div>';
}
/* Another goal, only being looked at: the same card, its path from today and what it changes. Nothing is written until the
   button under the screen is tapped and the change is confirmed (goalAsk). */
function phaseLookCard(){
  const v=goalPreview(PH.kind,PH.preset), pre=dietPreset(PH.kind,PH.preset), cur=curPhase(), cp=dietPreset(cur.kind,cur.preset), n=cur.next;
  const planned=n&&n.start>today()&&!phaseDirty(), w=trendAt(trendSeries(30),today()), wk=Math.round(+PH.weeks)||0;
  const d0=isDay(PH.start)&&PH.start>today()?PH.start:today(), rate=(k,p)=>w?(dietSign(k)?fmtSigned(dietSign(k)*p.pct/100*w,2):'±0'):'—';
  return'<div class="card phcard look"><div class="phhead"><div><span class="tiny dim">'+esc(t(planned?'food.phLookPlan':'food.phLook'))+'</span><b class="phname">'+esc(DIET_KIND_N[PH.kind])+'</b></div>'+
      '</div>'+
    '<div class="phhead phstay"><p class="phsay"><i class="acc" aria-hidden="true"></i>'+esc(t('food.phLookS',{from:gkName(PH.was)}))+'</p>'+
      '<button type="button" class="k-btn phback" onclick="phaseBackTo()">'+esc(t('food.phLookBack'))+'</button></div>'+
    phasePath({kind:PH.kind,pre,w0:w,d0,weeks:wk||4})+
    '<div class="phtiles">'+
      phaseTile({l:t('food.phTKcal'),v:v.kcalTo?fmtNum(v.kcalTo):'—',s:v.kcalFrom?t('food.phTNow',{v:fmtNum(v.kcalFrom)}):''})+
      phaseTile({l:t('food.phPace'),v:w?t('food.phKg',{v:rate(PH.kind,pre)}):'—',s:t('food.phTNow',{v:rate(PH.was,cp)})})+
      phaseTile({l:t('food.phDuration'),v:wk?t('food.phWk',{n:wk}):'—',s:wk?t('food.phTill',{date:fmtDate(addDays(d0,wk*7),{day:'numeric',month:'short'})}):t('food.phNoEnd')})+
    '</div></div>';
}
function phaseBackTo(){
  phaseRead();
  const ph=curPhase(), bf=PH.bf, meals=PH.meals;
  PH=Object.assign(PH,{kind:ph.kind,preset:ph.preset,weeks:ph.weeks||'',start:ph.start||'',bf,meals});
  PH.o=phaseKey();
  phaseDraw();
}
/* The pace: one slider with a stop per preset and its name under it; what the chosen one means stands above. The texts of all
   stops share one cell, so the screen keeps its height while the handle moves. */
function phaseStep(i){const p=dietPresets(PH.kind)[i];if(p)phasePick(p.id)}
function phasePaceCard(w){
  const ps=dietPresets(PH.kind), at=Math.max(0,ps.findIndex(p=>p.id===PH.preset));
  return'<div class="card phpace"><div class="phopts">'+ps.map((p,i)=>'<div class="phopt'+(i===at?' on':'')+'"'+(i===at?'':' aria-hidden="true"')+'>'+
      '<b class="phkg num">'+esc(w?rateKg(PH.kind,p,w):ratePct(PH.kind,p))+'</b>'+
      /* The preset named "recommended" already says so; only another one gets the badge. */
      (p.rec&&p.id!=='rec'?'<span class="pill ok phrec">'+esc(t('food.phRec'))+'</span>':'')+(w?'<span class="tiny muted num">'+esc(ratePct(PH.kind,p))+'</span>':'')+
      '<p class="tiny muted">'+esc(p.cost)+'</p></div>').join('')+'</div>'+
    (ps.length>1?'<div>'+uiStep({steps:ps.map(p=>tr(p.n)),cur:at,fn:'phaseStep',id:'phpace',label:t('food.phPace')})+
      '<div class="phstops" role="radiogroup" aria-label="'+esc(t('food.phPace'))+'">'+ps.map((p,i)=>'<button type="button" role="radio" aria-checked="'+(i===at)+'" onclick="phasePick(\''+p.id+'\')">'+esc(p.n)+'</button>').join('')+'</div></div>':'')+'</div>';
}
/* What was typed is kept across a redraw. Weeks and start are not typed: the
   stepper and the start choices write PH themselves. */
function phaseRead(){
  [['ph_bf','bf'],['ph_m','meals']].forEach(function(x){const e=$('#'+x[0]);if(e)PH[x[1]]=e.value});
}
function phaseKind(k){
  /* Under 18 no calorie deficit (domain/age-policy.js): the cut is not chosen, and says why. */
  if(dietKind(k)==='cut'&&typeof ageMinorNow==='function'&&ageMinorNow()){toast(t('age.noDeficit'));return}
  if(dietSign(k)&&phaseHeld()){toast(t('food.pgNo'));return}   // no pace for weight while a pregnancy is in the records
  if(ageCutAsk(k,function(){phaseKind(k)}))return;   // no deficit before the age is known
  phaseRead();PH.kind=dietKind(k);
  const p=dietPreset(PH.kind);PH.preset=p.id;PH.weeks=p.weeks||'';
  if(PH.kind!==PH.was)PH.start=today();
  phaseDraw();
}
function phasePick(id){phaseRead();const p=dietPreset(PH.kind,id);PH.preset=p.id;if(p.weeks)PH.weeks=p.weeks;phaseDraw()}
/* The RP length note per kind. Read through getters so the wizard, which
   looks it up by kind, gets the current language too. */
const PHASE_LEN={get bulk(){return t('food.phLenBulk')},get cut(){return t('food.phLenCut')},get maintain(){return t('food.phLenMaint')}};
/* Weeks: one step a tap. Below one week is no end date at all. */
function phaseWeeks(d){
  phaseRead();
  const w=Math.round(+PH.weeks)||0, n=w+d;
  PH.weeks=n<1?'':Math.min(n,104);
  phaseDraw();
}
function phaseStartSet(v){phaseRead();if(isDay(v))PH.start=v;phaseDraw()}
const phaseDay=d=>fmtDate(d,{weekday:'short',day:'numeric',month:'short'});
function phaseDuration(){
  const r=phaseStartRange(PH.kind), st=isDay(PH.start)?PH.start:'', wk=Math.round(+PH.weeks)||0;
  const end=st&&wk?addDays(st,wk*7):'';
  const stepBtn=(d,ic,lbl,off)=>'<button type="button" class="k-icon" aria-label="'+esc(t(lbl))+'"'+(off?' disabled':'')+' onclick="phaseWeeks('+d+')">'+icon(ic,18)+'</button>';
  const dur='<div class="k-row phdur" id="ph_dur"><span class="k-main"><span class="k-label">'+esc(t('food.phDuration'))+'</span></span>'+
    '<span class="phstep">'+stepBtn(-1,'minus','food.phLess',!wk)+
      '<output class="num" id="ph_w" aria-live="polite">'+esc(wk?t('food.phWeeks',{n:wk}):t('food.phNoEnd'))+'</output>'+
      stepBtn(1,'plus','food.phMore',wk>=104)+'</span></div>';
  /* The start: the row shows the date; a tap opens the wheels under it across the whole card (Ivan, 13 Dec 19:39:
     the wheels were fine, they did not fit and did not go into the future). 8 weeks back to 12 ahead. */
  const start='<div class="k-row phstart">'+dtField('ph_s',{kind:'date',value:st,start:today(),min:r.min,max:r.max,label:t('food.phStart'),empty:'—',onpick:phaseStartSet})+'</div>';
  const rows=[dur,start];
  if(end)rows.push(uiRow({label:t('food.phEnd'),raw:true,value:phaseDay(end)}));
  const later=st&&st>today()?'<p class="tiny muted phnote"><b class="phwhen">'+esc(t('food.phStartsOn',{date:phaseDay(st),when:t('food.phInDays',{n:dayGap(today(),st)})}))+'</b><br>'+esc(t('food.phUntil'))+'</p>':'';
  return phaseHead('food.phWhen','len')+uiStack(uiList(rows),later);
}
/* A title with its explanation behind the (i), not a caption that stands there for good. */
function phaseHead(key,info){return'<div class="sectitle phsec">'+esc(t(key))+uiInfo({label:t('food.phInfo',{what:t(key)}),onclick:"phaseInfo('"+info+"')"})+'</div>'}
function phaseInfo(k){
  sheet('<h3>'+esc(t(k==='len'?'food.phWhen':'food.phCalc'))+'</h3><p class="sm muted">'+esc(k==='len'?PHASE_LEN[PH.kind]:t('food.phBfNote'))+'</p>');
}
function phaseBody(){
  const w=trendAt(trendSeries(30),today()), cur=dietPresets(PH.kind).find(p=>p.id===PH.preset);
  /* The kit's one switch (uiSeg): a value picker inside the screen, not pinned. */
  /* Food for a race (Ivan, 29 Dec) is a row under the three goals, not a fourth goal: it opens its own screen, and the
     phase under it is paused around the race. */
  let h=uiSeg({items:DIET_KINDS.map(k=>[k,tr(DIET_KIND_N[k])]),cur:PH.kind,label:t('food.phTitle'),act:'phaseKind({v})',id:'phkind'})+
    uiList([uiRow({label:t('rfuel.title'),raw:false,onclick:"go('racefuel')",chev:true,cls:'rf-entry'})])+
    holdCard()+(PH.kind===PH.was?phaseNowCard():phaseLookCard())+
    /* held: no pace for weight is set, so none is offered */
    (phaseHeld()?'':'<div class="sectitle">'+esc(t('food.phPace'))+'</div>'+phasePaceCard(w));
  if(cur&&cur.why&&cur.why.length)
    h+='<details class="why"><summary>'+esc(t('food.phWhy'))+'</summary>'+cur.why.map(y=>'<p>'+esc(y.t)+
      '<span>'+esc(dietSrcLine(y.src))+'</span></p>').join('')+'</details>';
  h+=phaseDuration()+
    phaseHead('food.phCalc','calc')+
    '<div class="k-list phcalc"><label class="k-row"><span class="k-main"><span class="k-label">'+esc(t('food.phBf'))+'</span></span>'+
      uiPadField({id:'ph_bf',value:PH.bf,label:'',max:5,oninput:'phaseTyped()',attrs:' data-selall placeholder="—"'})+'</label>'+
    '<label class="k-row"><span class="k-main"><span class="k-label">'+esc(t('food.phMeals'))+'</span></span><select id="ph_m" onchange="phaseRead();phaseDraw()">'+[3,4,5,6].map(n=>'<option'+(+PH.meals===n?' selected':'')+'>'+n+'</option>').join('')+'</select></label></div>';
  return h;
}
function phaseSave(){
  phaseRead();
  if(PH.bf!==''&&PH.bf!=null){
    const bf=decNum(PH.bf), lean=leanMass();
    if(!(bf>=3&&bf<=60)){toast(t('food.phBfRange'));return}
    if(!lean||lean.pct!==bf)setBodyFat(bf);
  }
  const wk=Math.round(+PH.weeks), weeks=wk>0?Math.min(wk,104):null;
  const start=isDay(PH.start)?PH.start:null, r=phaseStartRange(PH.kind);
  if(start&&(start<r.min||start>r.max)){toast(t('food.phOutOfRange',{min:phaseDay(r.min),max:phaseDay(r.max)}));return}
  ST.settings.meals=clamp(Math.round(+PH.meals)||4,2,8);
  /* A later start is a plan: the running phase and its targets stay until that day. */
  if(start&&start>today()){
    planPhase({kind:PH.kind,preset:PH.preset,weeks,start});
    back();
    toast(t('food.phPlanned',{kind:tr(DIET_KIND_N[dietKind(PH.kind)]),date:phaseDay(start)}));
    return;
  }
  if(goalAsk(PH.kind,phaseSave,PH.preset))return;   // another goal: named and confirmed first (ui/screen-strategy.js)
  const turned=PH.kind!==PH.was;
  if(turned)rampStart();   // the question promised the calories step by step (goalPreview), as goalChange does
  const res=startPhase({kind:PH.kind,preset:PH.preset,weeks,start});
  if(!(turned&&phaseStay()))back();
  if(res.targets)toast(t('food.phSaved'));
  else if(checkIn())weekAnOpen();
  else toast(t('food.phSavedLater'));
}

function dayCard(t,g){
  g={kcal:fnum(g.kcal),p:fnum(g.p),c:fnum(g.c),f:fnum(g.f)};
  /* No target yet is a state of its own. Printing "0 of 0 kcal" next to three
     empty bars reads as something that failed to load, when what is true is
     that the engine has not measured enough to set one — the goals no longer
     start at an invented 3000. */
  if(!(g.kcal>0))
    return'<div class="card" style="margin-top:14px">'+
      '<div class="readout"><b class="num">'+t.kcal+'</b><span>ккал сьогодні</span></div>'+
      '<p class="tiny muted" style="margin:10px 0 0">Цілі ще немає: рушій рахує витрати з їжі та руху ваги, і числа зʼявляться, коли даних стане досить. Записуй їжу — це і є ті дані.</p>'+
      (t.p||t.c||t.f?'<div class="tiny dim" style="margin-top:8px">Б '+t.p+' · В '+t.c+' · Ж '+t.f+' г</div>':'')+
      '</div>';
  const left=g.kcal-t.kcal, pct=Math.min(100,t.kcal/(g.kcal||1)*100);
  let h='<div class="card" style="margin-top:14px"><div class="spread">'+
    '<div class="readout"><b class="num">'+t.kcal+'</b><span>з '+g.kcal+' ккал</span></div>'+
    '<span class="pill '+(left<0?'bad':'ok')+'">'+(left<0?'+'+(-left)+' понад':left+' лишилось')+'</span></div>'+
    '<div class="mtrack main" style="margin-top:10px"><div class="mfill" style="width:'+pct+'%;background:'+(left<0?'var(--bad)':'var(--hi)')+'"></div></div>';
  [['Б','p',g.p,'var(--macro-protein)'],['В','c',g.c,'var(--macro-carbs)'],['Ж','f',g.f,'var(--macro-fat)']].forEach(([l,k,gv,c])=>{
    h+='<div class="macro" style="margin-top:9px"><span class="dim">'+l+'</span>'+
      '<span class="mtrack"><span class="mfill" style="width:'+Math.min(100,t[k]/(gv||1)*100)+'%;background:'+c+'"></span></span>'+
      '<span class="num tiny" style="text-align:right">'+t[k]+' / '+gv+' г</span></div>';
  });
  return h+'</div>';
}

/* A day the import judged incomplete says so where the day is looked at, with
   the number that made it look that way — and the person, who was there, can
   overrule it. Any other past day can be marked incomplete by hand: the same
   thing happens to a day logged here when dinner never got written down. */
function dayJudgeNote(d,t){
  if(d>=today()||!(t.kcal>0))return'';
  const m=(ST.food.days||{})[d], id=safeId(d);
  if(!dayCounted(d,t.kcal)){
    const why=m&&m.by==='me'?'Цей день позначено як неповний вручну.'
      :'Записано '+fmtNum(fnum(t.kcal))+' ккал'+(m&&m.ref?', а звичний повний день тоді — близько '+fmtNum(fnum(m.ref)):'')+
       (m&&m.why==='one'?', і все внесено за один раз':'')+'. Схоже, записано не все. Це оцінка: так само виглядає день, коли справді мало їси.';
    return'<div class="card" style="margin-top:12px"><div class="coach warn"><b>Цей день не йде в розрахунки</b><p>'+esc(why)+'</p></div>'+
      '<button class="btn block sm" style="margin-top:12px" onclick="setDayCounted(\''+id+'\',true);render()">Це весь день — рахувати</button></div>';
  }
  if(m&&m.by==='me')
    return'<div class="tiny dim" style="margin-top:10px">Цей день позначено як повний вручну. '+
      '<button class="tiny link" onclick="clearDayMark(\''+id+'\');render()">Повернути оцінку</button></div>';
  return'<div class="tiny dim" style="margin-top:10px">Записано не все? '+
    '<button class="tiny link" onclick="setDayCounted(\''+id+'\',false);render()">Не рахувати цей день</button></div>';
}
/* ---------- the day and the week, read in the chosen mode ----------
   The arithmetic is domain/nutrition.js (dayEval, weekEval); this only says
   it. A deviation is never red: what grows with it is emphasis — grade 0
   says nothing, 1 is plain text, 2 the warning tone — and the size is
   measured the same way in both modes. A day still being eaten is not
   "under" anything, so only what is already over is graded on it. */
function devCls(r,open){
  if(!r||!r.grade)return'';
  if(open&&r.diff<0)return'';
  return' dev'+r.grade;
}
const fdSign=(n,d)=>fmtSigned(fnum(n,d),d);
const fdNum=n=>fmtNum(fnum(n));
function fdWeekday(d){return new Date(d+'T00:00:00').toLocaleDateString(LOC(),{weekday:'short'}).replace(/\.$/,'')}
function dayReadCard(d){
  const t0=today(); if(d>t0||!dayFood(d).length)return'';
  if(d<t0&&!dayClean(d))return'';
  const e=dayEval(d); if(!e)return'';
  /* Today is read only once it is past its target: before that the day is
     simply not finished. */
  if(d===t0&&!(e.kcal.diff>0&&!e.kcal.ok))return'';
  const M={p:t('food.mPl'),f:t('food.mFl'),c:t('food.mCl')};
  let h='<div class="card fdread" id="fd_read" style="margin-top:12px">';
  if(e.mode==='pro'){
    const ML={kcal:t('food.mKcal'),p:t('food.mP'),f:t('food.mF'),c:t('food.mC')};
    h+='<div class="fdtab num">'+[['kcal',''],['p',' г'],['f',' г'],['c',' г']].map(function(r){
      const x=e[r[0]], u=r[1]?tr(r[1]):'';
      return'<span>'+esc(ML[r[0]])+'</span><span>'+fdNum(x.v)+' / '+fdNum(x.goal)+esc(u)+'</span>'+
        '<span class="'+devCls(x,d===t0).trim()+'">'+(x.diff?esc(fdSign(x.diff))+esc(u)+' ('+esc(fdSign(x.pct,1))+'%)':'0')+'</span>';
    }).join('')+'</div>';
    if(Math.abs(e.topKcal)>=50)h+='<p class="tiny dim" style="margin:10px 0 0">'+esc(t('food.proTop',{macro:M[e.top],macroG:{p:t('food.mPg'),f:t('food.mFg'),c:t('food.mCg')}[e.top],diff:fdSign(e[e.top].diff),kcal:fdSign(e.topKcal)}))+'</p>';
    const w=fdWeekNow(d,e); if(w)h+='<p class="tiny dim" style="margin:6px 0 0">'+esc(t('food.proWeek',{diff:fdSign(w.diff)}))+'</p>';
    return h+'</div>';
  }
  const k=e.kcal, macroOk=e.f.ok&&e.c.ok;
  const title=k.ok?(macroOk&&e.p.ok?t('food.softIn'):t('food.softKcalIn')):(k.diff>0?t('food.softAbove'):t('food.softBelow'));
  h+='<b class="sm">'+esc(title)+'</b>';
  h+='<p class="sm" style="margin:6px 0 0">'+esc(t(k.ok?'food.softKcalBand':'food.softKcal',{v:fdNum(k.v),goal:fdNum(k.goal),diff:fdSign(k.diff),band:fdNum(k.band)}));
  if(!k.ok&&e.top!=='p'&&Math.sign(e.topKcal)===Math.sign(k.diff)&&Math.abs(e.topKcal)>=Math.abs(k.diff)/2)
    h+=' '+esc(t('food.softTop',{macro:M[e.top],v:fdNum(e[e.top].v),goal:fdNum(e[e.top].goal)}));
  h+='</p><p class="sm" style="margin:6px 0 0">'+esc(e.p.diff>=0?t('food.softPOk'):t('food.softPShort',{v:fdNum(e.p.v),goal:fdNum(e.p.goal),n:fdNum(-e.p.diff)}))+'</p>';
  if(k.ok)['f','c'].forEach(function(m){const x=e[m];if(x.ok)return;
    const Mc=t(m==='f'?'food.mF':'food.mC');
    h+='<p class="tiny dim" style="margin:6px 0 0">'+esc(t(x.diff>0?'food.softMacroUp':'food.softMacroDn',{Macro:Mc,diff:fdSign(x.diff),band:fdNum(foodBand(m,x.goal))}))+'</p>'});
  if(!k.ok){const w=fdWeekNow(d,e);
    if(w){const line=w.even&&w.even.avg?t('food.softEven',{avg:fdNum(w.even.avg)}):w.even&&w.even.over?t('food.softWeekOut',{n:fdNum(Math.abs(w.even.over))}):
      Math.abs(w.diff)<=w.band?t('food.softWeekIn',{diff:fdSign(w.diff),band:fdNum(w.band)}):'';
      if(line)h+='<p class="tiny dim" style="margin:8px 0 0">'+esc(line)+'</p>'}}
  return h+'</div>';
}
/* This week up to and including the day on screen, when it is this week:
   the closed clean days plus the open one. */
function fdWeekNow(d,e){
  const ws=weekStart(today()); if(weekStart(d)!==ws)return null;
  const w=weekEval(ws);
  let diff=w.n?w.kcal.diff:0;
  if(d===today())diff+=e.kcal.diff;
  let goal=0;for(let i=0;i<7;i++)goal+=+dayTargets(addDays(ws,i)).kcal||0;
  return{diff:diff,band:Math.round(goal*FOOD_WEEK_BAND),even:w.even||null};
}
/* A day that is out of the statistics: why, in the mode's voice, and what can
   be done — leave it out, delete it, count it (an estimate can be wrong),
   or complete the food that has no figures. */
function dayCleanCard(d){
  const why=dayCleanWhy(d), id=safeId(d), pro=foodMode()==='pro';
  const list=dayFood(d), tt=dayTotals(d), m=(ST.food.days||{})[d];
  let title, body, acts=[];
  if(why==='gaps'){
    const bad=list.filter(function(x){return!macroKnown(x.per&&x.per.kcal)||['p','f','c'].some(function(k){return!macroKnown(x.per&&x.per[k])})});
    const miss=['kcal','p','f','c'].filter(function(k){return bad.some(function(x){return!macroKnown(x.per&&x.per[k])})})
      .map(function(k){return{kcal:t('food.kcal'),p:t('food.mPl'),f:t('food.mFl'),c:t('food.mCl')}[k]});
    const q=LANGUAGE()==='en'?['“','”']:['«','»'];
    const names=bad.slice(0,3).map(function(x){return q[0]+String(x.name||'').slice(0,30)+q[1]}).join(', ');
    title=pro?t('food.cleanProT'):t('food.cleanGapSoftT');
    body=t(pro?'food.cleanGapPro':'food.cleanGapSoft',{n:bad.length,what:miss.join(', '),names:names});
    if(bad[0])acts.push([t('food.cleanFix'),"foodFixOpen('"+safeId(bad[0].id)+"')"]);
    acts.push([t('food.cleanExclude'),"fDayExclude('"+id+"')"]);
  }else if(why==='partial'){
    if(m&&m.by==='me'){title=pro?t('food.cleanProT'):t('food.cleanOut');body=t('food.cleanMine');
      acts.push([t('food.cleanBack'),"clearDayMark('"+id+"');render()"]);}
    else{const ref=m&&m.ref>0?m.ref:0;
      title=pro?t('food.cleanProT'):t('food.cleanSoftT');
      body=t(pro?'food.cleanPro':'food.cleanSoft',{kcal:fdNum(tt.kcal),pct:ref?Math.round(tt.kcal/ref*100):'—',ref:ref?fdNum(ref):'—'});
      acts.push([t('food.cleanCount'),"setDayCounted('"+id+"',true);render()"]);}
  }else return'';
  acts.push([t('food.cleanDelete'),"fDayClear('"+id+"')"]);
  /* The text and the buttons in one kit stack: the stack's gap stands between
     the paragraph and the first button (Ivan, 20 Dec: the button sat on the
     text — «повинен бути нормальний відступ»). */
  return'<div class="card fdclean" id="fd_clean" style="margin-top:12px">'+uiStack.apply(null,
    ['<div><b class="sm">'+esc(title)+'</b><p class="sm" style="margin:6px 0 0">'+esc(body)+'</p></div>'].concat(
    acts.map(function(a,i){return'<button type="button" class="btn block sm'+(i===acts.length-1?' ghost':'')+'" onclick="'+a[1]+'">'+esc(a[0])+'</button>'})))+'</div>';
}
function fDayExclude(d){setDayCounted(d,false);render();toast(t('food.cleanExcluded'),{kind:'info',action:{label:t('train.undo'),fn:function(){clearDayMark(d);render()}}})}
function fDayClear(d){
  const n=dayFood(d).length; if(!n)return;
  confirmSheet(t('food.cleanDelQ',{n:n,date:fDayLabel(d)}),t('food.cleanDelBody'),t('food.cleanDelete'),function(){
    const gone=(ST.food.log||[]).filter(function(e){return e.date===d});
    gone.forEach(function(e){dropRec('food',e.id)});
    const ids=gone.map(function(e){return e.id});
    ST.food.log=ST.food.log.filter(function(e){return ids.indexOf(e.id)<0});
    save();render();
    toast(t('food.removedN',{n:gone.length}),{kind:'info',icon:'trash',action:{label:t('train.undo'),fn:function(){gone.forEach(restoreFood);render()}}});
  });
}
/* The week's report (design A — coordinator for Ivan, 11 Dec 21:04): the
   verdict first and large, the days as columns of their deviation from the
   target with the allowed day range shaded (a tap opens the day), protein,
   fat and carbs as fact against target in the macro colours, one piece of
   advice taken from the numbers with the day it points at, and the service
   lines small at the end. Every sentence the card used to say is still there,
   under "Day by day" with the table. This week once two of its days are
   closed and clean, else the week before. */
const fdWeekdayLong=d=>new Date(d+'T00:00:00').toLocaleDateString(LOC(),{weekday:'long'});
function weekReportCard(){
  let ws=weekStart(today()), w=weekEval(ws);
  if(w.n<2){ws=addDays(ws,-7);w=weekEval(ws)}
  if(!w.n)return'';
  const of=w.n, pro=w.mode==='pro', rng=fmtDate(ws,{day:'numeric'})+'–'+fmtDate(addDays(ws,6),{day:'numeric',month:'short'});
  const head=function(pill){return'<div class="wrhead"><b class="sm">'+esc(t('food.wrTitle',{range:rng}))+'</b>'+(pill||'')+'</div>'};
  const counted=esc(t('food.wrCounted',{n:w.n}))+
    (w.excluded.length?' · '+esc(w.excluded.map(function(x){return t('food.wrLeft',{day:fdWeekday(x.d),why:t(x.why==='gaps'?'food.wrWhyGaps':'food.wrWhyPartial')})}).join(', ')):'');
  if(w.n<2)return'<div class="card fdweek wrcard" id="fd_week" style="margin-top:var(--sp-8)">'+head('')+
    '<p class="wrfoot">'+counted+'</p><p class="tiny muted" style="margin:0">'+esc(t('food.wrFew'))+'</p></div>';
  const k=w.kcal, st=k.ok?'in':k.diff>0?'over':'under';
  let h='<div class="card fdweek wrcard" id="fd_week" style="margin-top:var(--sp-8)">'+
    head('<span class="wrpill '+st+'">'+esc(t(st==='in'?'food.wrIn':st==='over'?'food.wrOver':'food.wrUnder'))+'</span>')+
    '<div class="wrbig num">'+esc(fdSign(k.diff))+'<small> '+esc(t('food.wrKcal'))+'</small></div>'+
    '<div class="wrsub">'+esc(t('food.wrVerdictSub',{band:fdNum(k.band),n:w.inDay.length,of:of,pct:fmtNum((w.mode==='pro'?FOOD_PRO_EXACT:FOOD_BAND.kcal[0])*100)}))+'</div>'+
    wrDays(w,pro)+wrMacros(w)+wrAdvice(w);
  /* the service lines, small, at the end */
  h+='<p class="wrfoot">'+counted;
  const at=+ST.settings.foodModeAt||0, wsMs=new Date(ws+'T00:00:00').getTime();
  if(at>=wsMs&&at<wsMs+7*86400000)h+=' · '+esc(t('food.modeChanged',{day:fdWeekday(new Date(at).toISOString().slice(0,10)),mode:t(pro?'food.modePro':'food.modeSoft')}));
  if(w.excluded.length)h+=' · '+esc(t('food.wrLeftOut',{list:w.excluded.map(function(x){return fdWeekday(x.d)}).join(', ')}));
  h+='</p>';
  /* Open or closed is a view choice, kept (viewOf): a redraw nobody tapped for —
     a sync merging in, another device — used to fold it shut a moment after
     it was opened (Ivan, 11 Dec 23:56). */
  return h+'<details class="fddet wrdet"'+(viewOf('food.wrDet','0')==='1'?' open':'')+' ontoggle="wrDetToggle(this)"><summary><b>'+esc(t('food.wrDetails'))+'</b><i aria-hidden="true">›</i></summary>'+
    wrLines(w,pro).map(function(x){return'<p class="tiny" style="margin:6px 0 0">'+esc(x)+'</p>'}).join('')+wrTable(w)+'</details></div>';
}
/* The days: a column per day, up for over and down for under, against a zero
   line; the shaded band is the day's allowed range (±1 % in the exact mode). */
function wrDays(w,pro){
  const ok=w.days.filter(function(x){return x.state==='ok'});
  const mx=Math.max(400,Math.max.apply(null,ok.map(function(x){return Math.abs(x.e.kcal.diff)})));
  const neg=ok.some(function(x){return x.e.kcal.diff<0}), pos=ok.some(function(x){return x.e.kcal.diff>0});
  const Z=neg&&pos?50:neg?18:82, S=neg&&pos?46:72;              // where zero sits, how far a full bar reaches
  let h='<div class="wrdays" style="--z:'+Z+'%">';
  w.days.forEach(function(x){
    const e=x.state==='ok'?x.e.kcal:null, wd=fdWeekday(x.d);
    let col='';
    if(e){
      const dv=e.diff, hp=Math.abs(dv)/mx*S, band=pro?Math.abs(e.goal)*FOOD_PRO_EXACT:e.band, bp=band/mx*S, inr=w.inDay.indexOf(x.d)>=0;
      col='<span class="wrband" style="top:'+(Z-bp).toFixed(1)+'%;height:'+(2*bp).toFixed(1)+'%"></span>'+
        '<span class="wrbar'+(inr?' in':'')+'" style="height:'+hp.toFixed(1)+'%;'+(dv>=0?'bottom:'+(100-Z):'top:'+Z)+'%"></span>'+
        '<span class="wrlab num" style="'+(dv>=0?'bottom:calc('+(100-Z)+'% + '+hp.toFixed(1)+'% + 2px)':'top:calc('+Z+'% + '+hp.toFixed(1)+'% + 2px)')+'">'+esc(fdSign(dv))+'</span>';
    }
    h+='<button type="button" class="wrday'+(e?'':' none')+'" onclick="pickDay(\''+x.d+'\')"'+(x.d>dayMax()?' disabled':'')+
      (e?' aria-describedby="wrd'+x.d+'"':'')+'><span class="wrz" aria-hidden="true">'+col+'</span><span class="dwn">'+esc(wd)+'</span>'+
      (e?'<span id="wrd'+x.d+'" hidden>'+esc(t('food.wrDaySaid',{diff:fdSign(e.diff)}))+'</span>':'')+'</button>';
  });
  return h+'</div>';
}
/* Protein, fat and carbs: the week's daily average against the target, the
   part past it hatched, and what it means in a few words. */
function wrMacros(w){
  return'<div class="wrmac">'+[['p','food.wkProtein'],['f','food.wkFat'],['c','food.wkCarbs']].map(function(m){
    const x=w[m[0]], v=x.avg, goal=x.avgGoal, sc=Math.max(goal*1.5,v)||1, a=Math.min(v,goal)/sc*100, b=v>goal?(v-goal)/sc*100:0;
    const note=m[0]==='p'?t('food.wrPHitShort',{n:w.pHit.length,of:w.n}):x.ok?t('food.wrMacroIn'):t('food.wrPct',{v:fdSign(Math.round(x.pct))});
    return'<div class="wkrr m-'+m[0]+'"><span class="wkrn"><i aria-hidden="true"></i>'+esc(t(m[1]))+'</span>'+
      '<span class="wkrt" aria-hidden="true"><span class="wkra" style="width:'+a.toFixed(1)+'%"></span>'+(b?'<span class="wkrb" style="width:'+b.toFixed(1)+'%"></span>':'')+
      (goal>0?'<em style="left:'+(goal/sc*100).toFixed(1)+'%"></em>':'')+'</span>'+
      '<span class="wkrv num"><b>'+fdNum(v)+'</b> / '+fdNum(goal)+' '+esc(t('food.wrG'))+'</span>'+
      '<span class="wkrx'+(m[0]!=='p'&&!x.ok?' over':'')+'">'+esc(note)+'</span></div>';
  }).join('')+'</div>';
}
/* One piece of advice, and only when the numbers carry it: the week's calories
   are out of range and one macro holds most of the gap (in kcal, protein ×4,
   fat ×9, carbs ×4). It names that macro with its numbers and offers the day
   that went furthest. */
function wrAdvice(w){
  if(w.kcal.ok||!w.kcal.diff)return'';
  const dir=w.kcal.diff>0?1:-1, per={p:4,f:9,c:4};
  const kk=Math.abs(w.kcal.avgDiff), cand=['p','f','c'].map(function(m){return{m:m,k:w[m].avgDiff*per[m]*dir}}).sort(function(a,b){return b.k-a.k})[0];
  if(!(cand.k>0)||cand.k<kk/2)return'';
  const x=w[cand.m], big=w.days.filter(function(d){return d.state==='ok'}).sort(function(a,b){return (b.e.kcal.diff-a.e.kcal.diff)*dir})[0];
  /* One macro can be further off than the whole day when another pulls the
     other way; then "{mk} of {kk}" would be a part bigger than its whole (audit U2). */
  const all=Math.round(cand.k)>kk;
  return'<div class="wradv"><p class="sm">'+esc(t(dir>0?(all?'food.wrAdviceOverAll':'food.wrAdviceOver'):(all?'food.wrAdviceUnderAll':'food.wrAdviceUnder'),{macro:t(cand.m==='p'?'food.mPl':cand.m==='f'?'food.mFl':'food.mCl'),
      avg:fdNum(x.avg),goal:fdNum(x.avgGoal),mk:fdNum(Math.round(cand.k)),kk:fdNum(kk)}))+'</p>'+
    uiBtn(t(dir>0?'food.wrBiggest':'food.wrSmallest',{day:fdWeekdayLong(big.d)}),"pickDay('"+big.d+"')",'primary')+'</div>';
}
/* What the card used to say, sentence by sentence — kept under Day by day. */
function wrLines(w,pro){
  const of=w.n, M={p:t('food.mPl'),f:t('food.mFl'),c:t('food.mCl')}, L=[];
  if(pro){
    L.push(t('food.wrSum',{v:fdNum(w.kcal.sum),goal:fdNum(w.kcal.goal),diff:fdSign(w.kcal.diff),pct:fdSign(w.kcal.pct,1)}),
      t('food.wrMad',{v:fdNum(w.mad),pct:String(w.madPct).replace('.',LANGUAGE()==='en'?'.':',')}),
      t('food.wrInPro',{n:w.inDay.length,of:of}),
      t('food.wrPHit',{n:w.pHit.length,of:of})+(w.pShort.length?'; '+t('food.wrPShort',{list:w.pShort.map(function(x){return fdWeekday(x.d)+' '+fdSign(x.diff)+' '+tr('г')}).join(', ')}):''));
    if(w.big&&Math.abs(w.big.kcal)>=50)L.push(t('food.wrBig',{day:fdWeekday(w.big.d),macro:M[w.big.k],diff:fdSign(w.big.g)}));
    if(w.drift)L.push(t('food.wrDrift',{n:w.drift.n,of:of,dir:t(w.drift.dir>0?'food.wrDirUp':'food.wrDirDn')}));
    return L;
  }
  L.push(t(w.kcal.ok?'food.wrSoftKcalIn':'food.wrSoftKcalOut',{diff:fdSign(w.kcal.diff),band:fdNum(w.kcal.band),n:of}));
  const outDays=w.days.filter(function(x){return x.state==='ok'&&w.inDay.indexOf(x.d)<0});
  L.push(t('food.wrSoftDays',{n:w.inDay.length,of:of,pct:fmtNum((w.mode==='pro'?FOOD_PRO_EXACT:FOOD_BAND.kcal[0])*100)})+(outDays.length?' '+t('food.wrSoftDaysOut',{list:outDays.map(function(x){return fdWeekday(x.d)+' ('+fdSign(x.e.kcal.diff)+')'}).join(', ')}):''));
  if(w.drift)L.push(t('food.wrDrift',{n:w.drift.n,of:of,dir:t(w.drift.dir>0?'food.wrDirUp':'food.wrDirDn')}));
  let pl=t('food.wrSoftP',{avg:fdNum(w.p.avg),n:w.pHit.length,of:of});
  if(w.pShort.length){const v=w.pShort.map(function(x){return-x.diff});pl+=' '+t('food.wrSoftPShort',{lo:Math.min.apply(null,v),hi:Math.max.apply(null,v)})}
  L.push(pl);
  ['f','c'].forEach(function(m){const x=w[m], Mc=t(m==='f'?'food.mF':'food.mC');
    L.push(x.ok?t('food.wrSoftMacroIn',{Macro:Mc,pct:fdSign(Math.round(x.pct))}):t('food.wrSoftMacroOut',{Macro:Mc,avg:fdNum(x.avg),goal:fdNum(x.avgGoal),pct:fdSign(Math.round(x.pct))}))});
  if(w.big&&(!w.kcal.ok||!w.f.ok||!w.c.ok)&&Math.abs(w.big.kcal)>=150)L.push(t('food.wrSoftBig',{day:fdWeekday(w.big.d)}));
  return L;
}
function wrTable(w){
  return'<div class="fdtab fdtab4 num" style="margin-top:10px"><span class="dim">'+esc(t('food.wrAvgHead'))+'</span><span class="dim">'+esc(t('food.wrFact'))+'</span><span class="dim">'+esc(t('food.wrGoal'))+'</span><span class="dim">'+esc(t('food.wrDev'))+'</span>'+
    [['kcal',t('food.mKcal')],['p',t('food.mP')],['f',t('food.mF')],['c',t('food.mC')]].map(function(r){const x=w[r[0]];
      return'<span>'+esc(r[1])+'</span><span>'+fdNum(x.avg)+'</span><span>'+fdNum(x.avgGoal)+'</span><span>'+(x.avgDiff?esc(fdSign(x.avgDiff))+(r[0]==='p'?'':' ('+esc(fdSign(Math.round(x.pct)))+'%)'):'0')+'</span>'}).join('')+'</div>';
}
function wrDetToggle(el){const v=el&&el.open?'1':'0';if(viewOf('food.wrDet','0')!==v)viewSet('food.wrDet',v)}
/* ---------- the day, hour by hour ----------
   The whole day, not only the hours with something in them: the empty ones
   are the point — at a glance you can see the six-hour gap before dinner, and
   every hour carries its own button, so adding food says WHEN without a
   second step. The entries that have no clock (everything imported, and
   everything logged before entries carried one) get a row of their own at the
   top rather than being dropped into an hour they were never in. */
let FHOUR=null, FMEAL=null, FMEALT=null;
/* An hour's food may belong to another meal than its clock says (a breakfast moved to 14:00): what is added to it
   there goes into the same meal. */
function addAt(h,mid){
  FHOUR=(h==null?null:+h);FMEALT=null;
  FMEAL=mid!=null&&mealOfEntry({t:h*60},foodMeals(foodDay()))!==mid?mid:null;
  addFoodSheet();
}
/* "+ Add" on a meal: the food goes into that meal, at its time. */
function addToMeal(mid){
  const g=dayMeals(foodDay()).find(function(x){return x.id===mid});
  FHOUR=null;FMEAL=g?mid:null;FMEALT=g?(g.items.length?g.items[g.items.length-1].t:g.t):null;
  addFoodSheet();
}
/* The time an entry being saved should carry: the meal's or the hour's
   whose button opened the search, or now from the page's own button. */
function pickTime(){return FMEALT!=null?FMEALT:FHOUR==null?null:FHOUR*60}

/* Everything the diary gains goes through here, so the one thing worth
   saying about a day's first food is said wherever that food came from —
   the search, a recent, a quick entry. It returns the tip, if there is one,
   for the caller to show once it has closed its own sheet and redrawn.

   The count is taken BEFORE the food is written, because "the first thing
   today" stops being true a line later. Only today is judged: filling in
   yesterday evening is bookkeeping, and a lecture about it is worth
   nothing to anybody. */
/* ---------- shared corrections of a product's numbers ----------
   (Ivan, 20 Dec: «якщо… 3 людини… це стає правилом»; rules in
   domain/food-crowd.js, kept by worker/food-fix.js.) What others agreed on is
   fetched per product and held here for the session — a copy of the server's
   answer, never the person's state, so no reading writes. Every food that is
   logged, opened or quick-added goes through fixApply: the person's own copy
   (an own food) wins, then the shared value, then the source's. Past entries
   keep what they were logged with. */
const FIXS={};
const fixOwn=x=>!!x&&(x.src==='custom'||x.src==='label'||x.src==='recipe');
function fixApply(x){
  if(!x||fixOwn(x)||typeof fixPer!=='function')return x;
  const pr=fixProduct(x), sh=pr&&FIXS[pr];
  if(!sh)return x;
  const base=x.per0||x.per, r=fixPer(base,sh,null);
  if(!Object.keys(r.from).some(function(k){return r.from[k]==='shared'}))return x;
  return Object.assign({},x,{per0:base,per:Object.assign({},base,r.per),fixFrom:r.from});
}
/* Ask once per product per session; done() when the answer has arrived. */
function fixFetch(list,done){
  if(typeof fixProduct!=='function')return;
  const ps=[];
  (list||[]).forEach(function(x){const p=!fixOwn(x)&&fixProduct(x);if(p&&!(p in FIXS)&&ps.indexOf(p)<0)ps.push(p)});
  if(!ps.length)return;
  ps.forEach(function(p){FIXS[p]=null});
  api('food/fix?p='+encodeURIComponent(ps.slice(0,40).join(','))).then(function(r){
    ps.forEach(function(p){FIXS[p]=(r&&r.fix&&r.fix[p])||{}});
    if(done)done();
  },function(){ps.forEach(function(p){if(FIXS[p]===null)delete FIXS[p]})});
}
/* A correction the person saved counts toward the shared value, without a
   question (Ivan, 20 Dec: «Людину не питати»): only the product and its four
   numbers per 100 g leave the phone (fixSendable), and only when signed in. */
function fixSend(food,per){
  if(typeof fixSendable!=='function'||typeof signedIn!=='function'||!signedIn())return;
  const s=fixSendable(food,per,false);
  if(s)api('food/fix',{method:'POST',body:s}).catch(function(){});
}
/* The quiet line on a food whose number others confirmed, with its (i). */
function fixSharedLine(f){
  const from=f&&f.fixFrom; if(!from)return'';
  const names={kcal:t('food.kcal'),p:t('food.mPl'),f:t('food.mFl'),c:t('food.mCl')};
  const what=Object.keys(from).filter(function(k){return from[k]==='shared'}).map(function(k){return names[k]}).join(', ');
  if(!what)return'';
  return'<p class="tiny muted pfshared" id="pf_shared">'+icon('crew',14)+'<span>'+esc(t('food.fixShared',{what:what.charAt(0).toUpperCase()+what.slice(1)}))+'</span>'+
    uiInfo({label:t('food.fixSharedT'),onclick:'fixSharedInfo()'})+'</p>';
}
function fixSharedInfo(){
  sheet('<h3>'+esc(t('food.fixSharedT'))+'</h3><p>'+esc(t('food.fixSharedP'))+'</p>'+
    (PF&&PF.code?uiList([uiRow({pic:uiPic('edit'),label:esc(t('food.fixSharedFix')),sub:esc(t('food.fixSharedSub')),raw:true,chev:true,onclick:'closeSheet();pfFix()'})]):''));
}

let LASTADD=null;
function logFood(o){
  o=fixApply(o);
  const d=o.date||today(), was=dayFood(d).length;
  LASTADD=addFood(o);
  if(!LASTADD)return null;
  litTouch(LASTADD.id);
  if(typeof junkFirst!=='function'||d!==today())return null;
  return junkFirst(o,{before:was,protein:mealGoal('p'),meals:mealsPerDay()});
}
/* What an Add says back: how much went in, and a way to take it out. The
   warning about a day's first food, when there is one, replaces this — one
   signal at a time. */
/* What an Add says back. Back on the diary (the page is where it was —
   app.js keeps each tab's place), the new entry is lit for a moment if it
   is on screen, and the toast offers Undo; if it landed out of sight, the
   page does not jump to it: the toast says where it went, with "Show". */
function addedToast(name,g){
  const e=LASTADD;
  const row=e&&document.querySelector('.tlitem[data-id="'+safeId(e.id)+'"]');
  if(row){
    const r=row.getBoundingClientRect(), bot=(window.innerHeight||0)-((document.getElementById('tabbar')||{}).offsetHeight||0);
    if(r.bottom<0||r.top>bot){
      const g0=dayMeals(e.date).find(function(x){return x.items.indexOf(e)>=0});
      toast(t('food.addedTo',{meal:g0?mealName(g0):hmOf(e.t)}),{sub:name,kind:'ok',action:{label:t('food.show'),fn:function(){
        const x=document.querySelector('.tlitem[data-id="'+safeId(e.id)+'"]');
        if(x){x.scrollIntoView({block:'center',behavior:'smooth'});x.classList.remove('flash');void x.offsetWidth;x.classList.add('flash')}}}});
      return;
    }
    row.classList.add('flash');
  }
  toast(t('food.added',{g:fmtNum(fnum(g))}),{sub:name,kind:'ok',
    action:{label:t('train.undo'),fn:function(){undoAddFood(e);render()}}});
}
/* Said once, with a way out of it: the food is already logged either way —
   the diary records what happened, it does not argue with it — so the
   buttons are "fair enough" and "then let me eat properly". */
function junkSheet(tip){
  if(!tip)return;
  sheet('<h3>'+esc(tr(tip.t))+'</h3>'+
    '<p class="tiny" style="margin:-6px 0 16px;line-height:1.5">'+esc(tr(tip.d))+'</p>'+
    '<button class="btn block primary" onclick="closeSheet();addFoodSheet()">'+esc(t('food.junkAddMeal'))+'</button>'+
    '<button class="btn block ghost" style="margin-top:8px" onclick="closeSheet()">'+esc(t('food.junkOk'))+'</button>');
}

/* One entry in the diary. A tap picks it (and more taps pick more): the
   bar of actions comes up from the bottom — edit, copy, move, save as a
   dish, delete (Ivan, 7 Dec, after MacroFactor). A sideways swipe still
   deletes with Undo (data-del: swipe-row.js reads the key there), and a hold
   still drags. No trash button on every row. */
function entryRow(i){
  const id=safeId(i.id), on=!!FSEL[id];
  const dk=delKey('','',function(){return rmFood(id)},t('food.entryRemoved'));
  return'<div class="tlitem'+(on?' sel':'')+'" data-id="'+esc(id)+'" data-del="'+dk+'">'+
    '<button type="button" class="tlopen" aria-pressed="'+on+'" aria-label="'+esc(t('food.entryPick',{name:i.name}))+'" onclick="if(!FDRAGGED)fSelToggle(\''+id+'\')">'+
    '<span class="fpick" aria-hidden="true">'+(on?icon('check',14,0,true):'')+'</span>'+
    foodPic(i,32)+'<span class="grow"><span class="nm">'+usr(i.name)+'</span>'+
    '<span class="tiny dim num tlmeta">'+entryMeta(i)+'</span></span></button></div>';
}
/* One hour on the day's timeline. The time is plain text in a column of its
   own; the meal-window colour is a stretch of the rail beside it, so a run
   of "around training" hours reads as one band instead of a stack of bars;
   an empty hour is a hairline that logs food at that hour when tapped; an
   hour with food is a card with its own kcal total. */
/* The line under a diary entry. Each piece is kept whole and the separator
   stays at the end of the piece before it, so a wrapped line never starts
   with a dot. */
function entryMeta(i){
  /* amountText already escapes its unit, the rest is plain text. */
  const parts=(i.g?[amountText(i.g,i.qty,i.unit)]:[]).concat(
    t('food.itemLine',{kcal:fnum(i.per.kcal*i.g/100),p:fnum(i.per.p*i.g/100)}).split(' · ').map(esc));
  return parts.map(function(x,k){return '<span>'+x+(k<parts.length-1?' ·':'')+'</span>'}).join(' ');
}

/* ---------- picking entries and acting on them ----------
   A tap picks an entry, more taps pick more; ✕ or a tap outside the entries
   drops the pick. The bar sits over the tab bar, and the page keeps room
   under the last entry so the bar never covers it. The pick is what is on
   screen now, not a choice to keep: it lives here and is gone on reload. */
let FSEL={}, FSELWAS=0;
/* A tap anywhere that is not an entry, the bar or a sheet drops the pick. */
if(typeof document!=='undefined')document.addEventListener('click',function(e){
  if(!fSelIds().length||typeof TAB!=='undefined'&&TAB!=='food')return;
  const x=e.target; if(!x||!x.closest)return;
  if(x.closest('.tlitem,#fselbar,#scrim,#island'))return;
  if(x.closest('.k-screen,#tabbar'))return;
  FSEL={};render();
},true);
const fSelIds=()=>Object.keys(FSEL).filter(function(k){return FSEL[k]});
const fSelEntries=()=>{const ids=fSelIds();return(ST.food.log||[]).filter(function(e){return ids.indexOf(safeId(e.id))>=0})};
function fSelToggle(id){FSEL[id]=!FSEL[id];if(!FSEL[id])delete FSEL[id];render()}
function fSelClear(){FSEL={};render()}
function fSelHour(h,mid){
  FSEL={};
  const b=blockOf(h,mid); if(b)b.ids.forEach(function(id){FSEL[safeId(id)]=true});
  render();
  fCopySheet();
}
function fSelBar(){
  const n=fSelIds().length;
  if(!n){FSELWAS=0;return''}
  const enter=!FSELWAS; FSELWAS=n;
  const act=function(ic,key,fn,cls){return'<button type="button" class="k-chip'+(cls?' '+cls:'')+'" onclick="'+fn+'">'+icon(ic,16)+'<span>'+esc(t(key))+'</span></button>'};
  return'<div class="fselbar'+(enter?' in':'')+'" id="fselbar" role="toolbar" aria-label="'+esc(t('food.picked',{n:n}))+'">'+
    '<button type="button" class="iconbtn plain" aria-label="'+esc(t('food.pickNone'))+'" onclick="fSelClear()">'+icon('close',18)+'</button>'+
    '<span class="fseln num">'+esc(t('food.picked',{n:n}))+'</span>'+
    '<div class="fselacts">'+
      (n===1?act('edit','food.actEdit','fActEdit()'):'')+
      act('copy','food.actCopy','fCopySheet()')+
      act('repeat','food.actMove','fMoveSheet()')+
      act('food','food.saveAsDish','fActDish()')+
      act('trash','food.actDelete','fActDelete()','bad')+
    '</div></div>';
}
/* The bar is drawn with the page but lives on <body>, beside the tab bar.
   Inside main it was trapped in main's stacking layer (z-index:1, and a
   transform while a sheet is up or a screen slides in): every layer at the
   body's level — the workout bar, the toast — lay over it, and iOS WebKit
   hit-tests a fixed child of a composited, transformed parent where it was,
   not where it is drawn. The bar showed, and no tap reached its buttons. */
function fSelMount(){
  const old=document.querySelectorAll('body>#fselbar'), b=V().querySelector('#fselbar');
  old.forEach(function(x){x.remove()});
  if(b)document.body.appendChild(b);
}
function fActEdit(){const e=fSelEntries()[0];FSEL={};if(e)editEntry(safeId(e.id))}
function fActDish(){
  if(proDoor('recipes'))return;
  const items=fSelEntries(); FSEL={};
  if(!items.length)return render();
  RC={key:null,id:null,name:'',w:'',s:'1',dirty:true,
    items:items.map(function(e){return rcItem(e,e.g)})};
  rcGo();
  uiFormDraft(rcDraftId(),'#rc_form');
}
function fActDelete(){
  const gone=fSelEntries(); FSEL={};
  gone.forEach(function(e){dropRec('food',e.id)});
  const ids=gone.map(function(e){return e.id});
  ST.food.log=ST.food.log.filter(function(e){return ids.indexOf(e.id)<0});
  save();render();
  if(gone.length)toast(t('food.removedN',{n:gone.length}),{kind:'info',icon:'trash',action:{label:t('train.undo'),fn:function(){gone.forEach(restoreFood);render()}}});
}
/* Days to copy or move to: the week before and two days on, as buttons — a
   short choice, no typing in a sheet. */
function fDays(){
  const out=[], td=today();
  for(let k=-7;k<=2;k++){const d=addDays(td,k);if(d<=dayMax())out.push(d)}
  return out;
}
function fDayLabel(d){
  const td=today();
  return d===td?t('food.today'):d===addDays(td,-1)?t('food.yesterday'):d===addDays(td,1)?t('food.tomorrow'):fmtDate(d,{weekday:'short',day:'numeric',month:'short'});
}
function fCopySheet(){
  const n=fSelIds().length; if(!n)return;
  sheet('<h3>'+esc(t('food.copyN',{n:n}))+'</h3>'+uiStack(
    '<button type="button" class="btn block primary" onclick="closeSheet();fCopyTo(today(),minsNow(),null)">'+esc(t('food.copyNow'))+'</button>',
    '<button type="button" class="btn block" onclick="fPickMeal(\'copy\')">'+esc(t('food.toMeal'))+'</button>',
    '<button type="button" class="btn block" onclick="fPickDay(\'copy\')">'+esc(t('food.toDay'))+'</button>'));
}
function fMoveSheet(){
  const n=fSelIds().length; if(!n)return;
  sheet('<h3>'+esc(t('food.moveN',{n:n}))+'</h3>'+uiStack(
    '<button type="button" class="btn block" onclick="fPickMeal(\'move\')">'+esc(t('food.toMeal'))+'</button>',
    '<button type="button" class="btn block" onclick="fPickDay(\'move\')">'+esc(t('food.toDay'))+'</button>'));
}
/* The next step in the same sheet (never a second sheet on top). */
function fPickMeal(mode){
  const d=foodDay(), ms=foodMeals(d);
  sheet('<h3>'+esc(t('food.toMeal'))+'</h3>'+uiStack.apply(null,ms.map(function(m){
    return'<button type="button" class="btn block" onclick="closeSheet();'+(mode==='copy'?'fCopyTo':'fMoveTo')+'(\''+esc(d)+'\','+m.t+',\''+esc(m.id)+'\')">'+
      esc(mealName(m))+' <span class="num dim">'+esc(hmOf(m.t))+'</span></button>'})));
}
function fPickDay(mode){
  sheet('<h3>'+esc(t('food.toDay'))+'</h3><div class="k-chips">'+fDays().map(function(d){
    return'<button type="button" class="k-chip" onclick="closeSheet();'+(mode==='copy'?'fCopyTo':'fMoveTo')+'(\''+esc(d)+'\',null,null)">'+esc(fDayLabel(d))+'</button>'}).join('')+'</div>');
}
/* Copies: new entries (own ids), same amounts; at the time given, or each at
   its own time on another day. Undo takes the copies out again. */
function fCopyTo(date,tm,mid){
  const src=fSelEntries(); FSEL={};
  const made=src.map(function(e){return copyFood(e.id,{g:e.g,qty:e.qty,unit:e.unit,date:date,t:tm!=null?tm:e.t,mid:mid})}).filter(Boolean);
  if(made.length)litTouch(made[0].id);
  render();
  if(made.length)toast(t('food.copiedN',{n:made.length,day:fDayLabel(date)}),{kind:'ok',action:{label:t('train.undo'),fn:function(){
    made.forEach(function(c){dropRec('food',c.id)});
    const ids=made.map(function(c){return c.id});
    ST.food.log=ST.food.log.filter(function(e){return ids.indexOf(e.id)<0});save();render()}}});
}
/* Moves: the same entries, to a meal (its time) or to another day (their own
   times). Undo puts back where they were. */
function fMoveTo(date,tm,mid){
  const src=fSelEntries(); FSEL={};
  const was=src.map(function(e){return{e:e,date:e.date,t:e.t,mid:e.mid==null?null:e.mid}});
  src.forEach(function(e){editFood(e.id,{g:e.g,qty:e.qty,unit:e.unit,date:date,t:tm!=null?tm:e.t,mid:mid})});
  if(src.length)litTouch(src[0].id);
  render();
  if(src.length)toast(t('food.movedN',{n:src.length}),{kind:'ok',action:{label:t('train.undo'),fn:function(){
    was.forEach(function(w){editFood(w.e.id,{g:w.e.g,qty:w.e.qty,unit:w.e.unit,date:w.date,t:w.t,mid:w.mid})});render()}}});
}

/* ---------- the diary as meals ----------
   One card per meal with food in it: its name and time, what it comes to,
   its entries in order, and "+ Add" for more of that meal. Hold an entry and
   drag it — up or down inside the meal, or onto another meal's card — to put
   it there; the entry's own screen does the same with buttons. */
function mealName(g){
  if(g.none)return t('food.noTime');
  if(g.name)return g.name;
  return g.id==='b'?t('food.mealB'):g.id==='l'?t('food.mealL'):g.id==='d'?t('food.mealD'):t('food.mealS');
}
function mealCard(g){
  const d=foodDay();
  return'<section class="fmeal'+(!g.none&&litIs(g.id)?' lit':'')+'" data-mid="'+esc(g.id)+'">'+
    '<div class="fmhead"><button type="button" class="fmtitle" aria-label="'+esc(t('food.mealMenu',{meal:mealName(g)}))+'" onclick="mealMenu(\''+esc(g.id)+'\')">'+
      '<b>'+esc(mealName(g))+'</b>'+(g.none?'':'<span class="num dim">'+esc(hmOf(g.items[0].t!=null?g.items[0].t:g.t))+'</span>')+icon('more',16)+'</button>'+
      '<span class="fmtot num">'+esc(t('food.mealTot',{kcal:fmtNum(fnum(g.tot.kcal)),p:fmtNum(fnum(g.tot.p))}))+'</span></div>'+
    '<div class="fmlist">'+g.items.map(function(i){
      return entryRow(i);
    }).join('')+'</div>'+
    (g.none?'':'<div class="tlacts"><button class="tlmore" type="button" onclick="addToMeal(\''+esc(g.id)+'\')">'+icon('plus',14)+' '+esc(t('food.addMore'))+'</button>'+foodAteBtn(g.items)+planTag(g.items)+'</div>')+
    '</section>';
}
/* One row of add-buttons, one per meal given (its name and time), then a new meal.
   In the meals view these are the meals still empty; in the hours view, all of them. */
function mealPills(groups){
  return'<div class="fmempty">'+groups.map(function(g){
    return'<button type="button" class="pill" onclick="addToMeal(\''+esc(g.id)+'\')">'+icon('plus',14)+' '+esc(mealName(g))+' <span class="num dim">'+esc(hmOf(g.t))+'</span></button>'}).join('')+
    '<button type="button" class="pill" onclick="mealEdit(null)">'+icon('plus',14)+' '+esc(t('food.mealNew'))+'</button></div>';
}
/* A short choice, no typing: rename (a screen of its own), save the meal as
   a dish, take away a meal of your own. */
function mealMenu(mid){
  const g=dayMeals(foodDay()).find(function(x){return x.id===mid}); if(!g)return;
  sheet('<h3>'+esc(mealName(g))+'</h3>'+uiStack(
    g.none?'':'<button type="button" class="btn block" onclick="closeSheet();mealEdit(\''+esc(mid)+'\')">'+esc(t('food.mealRename'))+'</button>',
    g.items.length?'<button type="button" class="btn block" onclick="closeSheet();dishFromMeal(\''+esc(foodDay())+'\',\''+esc(mid)+'\')">'+esc(t('food.mealSaveDish'))+'</button>':'',
    g.own?'<button type="button" class="btn block danger" onclick="closeSheet();mealSet(\''+esc(mid)+'\',{off:true});render()">'+esc(t('food.mealHide'))+'</button>':''));
}
/* Naming a meal takes typing, so it is a screen: the name, and for a meal of
   your own also its time. */
let ME=null;
function mealEdit(mid,known){        // known: the meal as My day has it — a weekend one may not be in the diary's day
  const g=known||(mid?foodMeals(foodDay()).find(function(x){return x.id===mid}):null);
  ME={id:mid,own:!g||!!g.own,name:g?mealName(g):'',t:g?g.t:minsNow()};
  if(SHEET)closeSheet();
  /* ME rides in the entry: after a restart the page is drawn from it, not as
     a title over nothing (see openPortion). */
  go('mealedit',{me:ME});
  uiFormDraft('me:'+(mid||'new'),'.k-screen');
}
function meRestore(){
  const top=NAV.length?NAV[NAV.length-1]:null, m=top&&top.screen==='mealedit'&&top.params?top.params.me:null;
  if(!m||typeof m!=='object'||typeof m.name!=='string'||typeof m.t!=='number')return false;
  ME={id:typeof m.id==='string'?m.id:null,own:!!m.own,name:m.name,t:m.t};
  /* What was typed comes back from the form's draft once the page is on screen. */
  const id='me:'+(ME.id||'new');
  setTimeout(function(){if(ME&&document.getElementById('me_n'))uiFormDraft(id,'.k-screen')},0);
  return true;
}
function viewMealEdit(){
  if(!ME&&!meRestore())return navDropDead(/^mealedit$/);
  const body=uiStack(uiField({id:'me_n',label:t('food.mealName'),value:ME.name,oninput:'meDirty()'}),
    ME.own?'<label class="pftime"><span>'+esc(t('food.when'))+'</span><input type="time" id="me_t" value="'+hmOf(ME.t)+'" onchange="meDirty()" aria-label="'+esc(t('food.when'))+'"></label>':'');
  return uiScreen({title:ME.id?t('food.mealRename'):t('food.mealNew'),body:body,
    bar:uiBtn(t('food.mealSave'),'meSave()','primary k-idle',' data-save')});
}
function meDirty(){const b=document.querySelector('[data-save]');if(b)b.classList.toggle('k-idle',!String(($('#me_n')||{}).value||'').trim())}
function meSave(){
  const n=String(($('#me_n')||{}).value||'').trim(); if(!n)return;
  const tm=minOf(($('#me_t')||{}).value);
  mealSet(ME.id,ME.own?{name:n,t:tm!=null?tm:ME.t}:{name:n});
  uiFormDone('me:'+(ME.id||'new'));
  ME=null;
  while(NAV.length&&NAV[NAV.length-1].screen==='mealedit')NAV.pop();
  render();
}
if(typeof uiFormDef==='function')uiFormDef('me',{title:'Прийом',open:function(f,id){const k=String(id||'').slice(3);mealEdit(k&&k!=='new'?k:null)}});

/* Hold, then drag. The hold (420 ms, no more than 8 px of drift) tells it
   apart from a scroll, a tap and the sideways swipe that deletes. While a row
   is held the page does not scroll under the finger; near the top or bottom
   edge it scrolls by itself. On the hours, the entry is dropped on an hour
   and the quarter of it the finger is at (08:00, 08:15, 08:30, 08:45); on
   the meal cards, into a meal at the place the line shows. */
let FDRAG=null, FDRAGGED=false;
/* A block as it is drawn: one meal's foods at an hour (hourBlocks), or a meal's card. */
function blockOf(h,mid){
  const d=foodDay();
  if(h!=null){
    const l=hourBlocks(d).by[h]||[], b=mid==null?l[0]:l.find(function(x){return x.mid===mid});
    return b?{h:h,mid:b.mid,t:b.t,ids:b.items.map(function(e){return e.id}),items:b.items,name:blockName(b)}:null;
  }
  const g=dayMeals(d).find(function(x){return x.id===mid});
  if(!g||g.none||!g.items.length)return null;
  const ts=g.items.map(function(e){return e.t}).filter(function(x){return typeof x==='number'&&isFinite(x)});
  return{h:null,mid:mid,t:ts.length?Math.min.apply(null,ts):g.t,ids:g.items.map(function(e){return e.id}),items:g.items,name:mealName(g)};
}
const blockName=b=>b.head?mealName(b.meal):t('food.blockN',{n:b.items.length});
/* Where a block would go. To an hour: it begins at that hour, the time the row says, its foods keep the gaps
   between them and their meal, whatever stands there. Onto another block: it joins that meal. To a meal: that meal's time, or after its last food. */
function blockAim(b,to){
  const d=foodDay();
  if(to.h!=null){
    if(b.h===to.h&&(to.mid==null||to.mid===b.mid))return null;
    const m=to.mid!=null&&to.mid!==b.mid?foodMeals(d).find(function(x){return x.id===to.mid}):null;
    return{t:to.h*60,mid:m?m.id:b.mid,name:m?mealName(m):''};
  }
  const g=dayMeals(d).find(function(x){return x.id===to.mid});
  if(!g||g.none||(b.h==null&&b.mid===g.id))return null;
  const rest=g.items.filter(function(e){return b.ids.indexOf(e.id)<0&&typeof e.t==='number'});
  return{t:rest.length?Math.max.apply(null,rest.map(function(e){return e.t})):g.t,mid:g.id,into:true,name:mealName(g)};
}
function blockGo(b,a){
  const was=moveFoods(b.ids,a); if(!was)return false;
  litTouch(b.ids[0]);haptic('ok');render();
  const time=hmOf(foodEntry(b.ids[0]).t);
  toast(a.name?t('food.blockMovedM',{name:b.name,meal:a.name,time:time}):t('food.blockMovedT',{name:b.name,time:time}),
    {kind:'ok',action:{label:t('train.undo'),fn:function(){restoreMoved(was);render()}}});
  return true;
}
/* While a food is held its card does not cut it off, and it stands over the hours and the cards. */
function foodOut(row,on){[row.closest('.tlcard'),row.closest('.tlr,.fmeal')].forEach(function(e){if(e)e.classList.toggle('dragfrom',on)})}
function foodGlide(id){
  const row=document.querySelector('.tlitem[data-id="'+id+'"]'); if(!row||dragCalm())return;
  foodOut(row,true);row.classList.add('dragging');
  setTimeout(function(){foodOut(row,false);row.classList.remove('dragging')},DRAG_MS);
}
function mealDrag(){
  if(typeof document==='undefined'||mealDrag.on)return; mealDrag.on=true;
  /* The rules of every drag and the shared pieces: ui/drag-sort.js. What it can be dropped on is measured when it lifts
     (and when a folded run opens), in the page's own coordinates; a frame then only moves what is held. */
  let hold=null, x0=0, y0=0, pid=null, cand=null, lx=0, ly=0, gapT=null, gapEl=null, opened=false, marks=[], cards=[], hours=[], gaps=[];
  const mark=function(l){
    if(l.length===marks.length&&l.every(function(m,i){return m[0]===marks[i][0]&&m[1]===marks[i][1]}))return;
    marks.forEach(function(m){m[0].classList.remove(m[1])});l.forEach(function(m){m[0].classList.add(m[1])});marks=l;
  };
  const measure=function(){
    const y=window.scrollY, box=function(e){const r=e.getBoundingClientRect();return{e:e,x:r.left,x1:r.right,y:r.top+y,y1:r.bottom+y}}, all=function(q){return[].slice.call(document.querySelectorAll(q)).map(box)};
    hours=all('.tl .tlr[data-h]');gaps=all('.tl .tlr.gap');
    cards=all('.fmeal').map(function(c){c.list=c.e.querySelector('.fmlist');c.rows=[].slice.call(c.e.querySelectorAll('.tlitem')).filter(function(r){return r!==FDRAG.el}).map(box);return c});
  };
  /* A folded run under the finger opens after a moment, so any hour in it can be dropped on. Only the drawing
     opens: the redraw after the drop folds it again. */
  const openGap=function(g){
    if(!FDRAG||!g.isConnected)return;
    const win=(typeof mwOn==='function'&&mwOn())?mealWindows({}):null;
    let h='';for(let i=+g.dataset.a;i<=+g.dataset.b;i++)h+=hourRow(hourLabel(i),[],i,win?win[i]:null,null);
    g.outerHTML=h; opened=true; marks=[]; measure();
    haptic('tap');aim(true);
  };
  const overGap=function(g){
    if(g===gapEl)return;
    clearTimeout(gapT);gapEl=g;
    if(g)gapT=setTimeout(function(){gapEl=null;openGap(g)},450);
  };
  const target=function(x,y){
    const d=FDRAG, Y=y+window.scrollY, on=y>=d.pin&&y<=d.low, over=function(l){return on&&l.find(function(b){return x>=b.x&&x<=b.x1&&Y>=b.y&&Y<b.y1})||null}, no=function(){mark([]);return null};
    if(d.blk){const g=over(gaps);overGap(g&&g.e)}
    /* On the hours: the hour under the finger, and for one food the quarter of it
       by how far down that hour's row the finger is. */
    const tr=over(hours);
    if(tr){
      const hh=+tr.e.dataset.h;
      if(d.blk){const m=tr.e.dataset.mid;if(hh===d.blk.h&&(!m||m===d.blk.mid))return no();mark([[tr.e,'drop']]);return m?{h:hh,mid:m}:{h:hh}}
      mark([[tr.e,'drop']]);
      return{t:hh*60+Math.max(0,Math.min(3,Math.floor((Y-tr.y)/Math.max(1,tr.y1-tr.y)*4)))*15};
    }
    const card=over(cards);
    if(!card)return no();
    const mid=card.e.dataset.mid;
    if(d.blk){if(mid===d.blk.mid||mid==='_none')return no();
      mark([[card.e,'drop'],[card.list,'dropend']]);return{mid:mid}}
    let idx=card.rows.findIndex(function(r){return Y<(r.y+r.y1)/2}); if(idx<0)idx=card.rows.length;
    mark([[card.e,'drop'],idx<card.rows.length?[card.rows[idx].e,'dropb']:[card.list,'dropend']]);
    return{mid:mid,idx:idx};
  };
  /* The food's own row, or the block's tag, under the finger, and never off the screen. */
  const follow=function(){
    const d=FDRAG;
    if(!d.blk){
      const y=dragClamp(d.y+ly-y0,d.pin+4,d.low-8-d.h)-d.y+window.scrollY-d.s0;
      if(y!==d.py){d.py=y;d.el.style.transform='translateY('+y+'px)'}
      return;
    }
    if(!d.w){d.w=d.tag.offsetWidth;d.h=d.tag.offsetHeight}
    d.tag.style.transform='translate('+dragClamp(lx-d.w/2,DRAG_SIDE,innerWidth-DRAG_SIDE-d.w)+'px,'+Math.max(8,ly-d.h-28)+'px)';
  };
  const aim=function(){
    const tg=target(lx,ly), was=FDRAG.t, same=function(k){return(tg&&tg[k])===(was&&was[k])}, moved=!(same('mid')&&same('idx')&&same('t')&&same('h'));
    if(tg&&moved)haptic('tap');
    FDRAG.t=tg;
    if(FDRAG.blk&&moved){
      const a=FDRAG.aim=tg?blockAim(FDRAG.blk,tg):null, tx=!a?t('food.blockHint'):a.name?t('food.blockInto',{meal:a.name,time:hmOf(a.t)}):hmOf(a.t), sm=FDRAG.tag.querySelector('small');
      if(sm.textContent!==tx){sm.textContent=tx;FDRAG.w=0}
    }
  };
  const frame=function(ms){
    const d=FDRAG; if(!d)return;
    const v=ly<d.top?-(d.top-ly)/6:ly>innerHeight-150?(ly-(innerHeight-150))/6:0;
    if(v&&ms){d.rest+=v*ms/16.7;const st=Math.trunc(d.rest);d.rest-=st;if(st)window.scrollBy(0,st)}
    const y=window.scrollY; if(lx===d.fx&&ly===d.fy&&y===d.fs)return;
    d.fx=lx;d.fy=ly;d.fs=y; aim();follow();
  };
  document.addEventListener('pointerdown',function(e){
    dragLanded();
    if(FDRAG||!e.isPrimary||!e.target.closest||e.target.closest('.del'))return;
    const row=e.target.closest('.fmeal .tlitem, .tl .tlitem'), blk=row?null:e.target.closest('.fmeal:not([data-mid="_none"]), .tl .tlr.has[data-h]');
    if(!row&&!blk)return;
    x0=lx=e.clientX;y0=ly=e.clientY;pid=e.pointerId;cand=row||blk;FDRAGGED=false;
    clearTimeout(hold);
    hold=setTimeout(function(){
      if(!cand||!cand.isConnected)return;
      const b=blk?blockOf(blk.dataset.h!=null?+blk.dataset.h:null,blk.dataset.mid):null;
      if(blk&&!b)return;
      /* The swipe that deletes is waiting on the same finger: let it go. */
      try{document.dispatchEvent(new PointerEvent('pointercancel',{pointerId:pid,isPrimary:true,bubbles:true}))}catch(_){}
      const pin=document.querySelector('.daystrip'), pb=pin?pin.getBoundingClientRect().bottom:0, bar=document.querySelector('#tabbar'), cr=cand.getBoundingClientRect();
      FDRAG={el:cand,id:cand.dataset.id,t:null,blk:b,top:b?Math.max(90,Math.min(pb+30,innerHeight/3)):90,rest:0,s0:window.scrollY,y:cr.top,h:b?0:cr.height,
        pin:pb>0&&pb<innerHeight/3?pb:0,low:bar&&bar.offsetHeight?bar.getBoundingClientRect().top:innerHeight};
      measure();
      opened=false;
      if(b){
        /* The tap that ends a hold is not a tap on what was held. */
        FDRAGGED=true;
        cand.classList.add('blkoff');
        const g=FDRAG.tag=document.createElement('div');g.className='blktag';
        g.innerHTML=foodIcon(b.items[0].en||b.items[0].name,28)+'<span><b>'+esc(b.name)+'</b><small class="num">'+esc(t('food.blockHint'))+'</small></span>';
        document.body.appendChild(g);follow();
      }else{cand.classList.add('dragging');foodOut(cand,true)}
      haptic('tap');
      dragLoop(FDRAG,frame);
    },420);
  },{capture:true});
  document.addEventListener('pointermove',function(e){
    if(e.pointerId!==pid)return;
    if(!FDRAG){if(cand&&Math.hypot(e.clientX-x0,e.clientY-y0)>8){clearTimeout(hold);cand=null}return}
    FDRAGGED=true;
    lx=e.clientX;ly=e.clientY;
  },{capture:true});
  document.addEventListener('touchmove',function(e){if(FDRAG&&e.cancelable)e.preventDefault()},{passive:false});
  document.addEventListener('contextmenu',function(e){if(FDRAG)e.preventDefault()});
  document.addEventListener('click',function(e){
    if(FDRAGGED&&e.isTrusted&&e.target.closest&&e.target.closest('.tl,.fmeals')){e.stopPropagation();e.preventDefault()}
  },{capture:true});
  const end=function(e){
    if(e&&e.pointerId!==pid&&e.isTrusted)return;
    clearTimeout(hold);cand=null;
    if(!FDRAG)return;
    const d=FDRAG, up=!!(e&&e.type==='pointerup');
    if(up)frame(0);                                // the last place of the finger, when no frame came after it
    cancelAnimationFrame(d.raf);clearTimeout(gapT);gapEl=null;FDRAG=null;
    setTimeout(function(){FDRAGGED=false},350);
    const e0=!d.blk&&(ST.food.log||[]).find(function(x){return safeId(x.id)===d.id}), go=up&&d.t&&(d.blk?d.aim:e0);
    const off=function(){mark([]);if(!d.blk)foodOut(d.el,false);d.el.classList.remove('dragging','blkoff','land');d.el.style.transition='';d.el.style.transform=''};
    const gone=function(){if(!d.tag)return;const g=d.tag;g.style.transition='opacity '+DRAG_MS+'ms ease-out';g.style.opacity=0;setTimeout(function(){g.remove()},DRAG_MS)};
    /* Runs that opened under the finger fold again; what was dropped stays under it. */
    const fold=function(id){
      if(!opened)return;
      if(!id){render();id=safeId(d.blk.ids[0])}
      const r=document.querySelector('.tl .tlitem[data-id="'+id+'"]');
      if(r)window.scrollBy(0,r.getBoundingClientRect().top-Math.max(d.top+60,Math.min(innerHeight-260,ly)));
    };
    const home=function(){                         // back where it came from
      mark([]);d.el.classList.add('land');d.el.style.transition='transform '+DRAG_MS+'ms '+DRAG_EASE;d.el.style.transform='translateY(0)';
      dragLand(function(){off();dragRedraw(function(){fold(null)})});
    };
    if(d.blk){gone();if(!go){off();if(opened)dragRedraw(function(){fold(null)});dragFree();return}
      dragRedraw(function(){off();fold(blockGo(d.blk,d.aim)?safeId(d.blk.ids[0]):null)});dragFree();return}
    if(!go){home();return}
    /* It glides from the finger into its new place. */
    let ok=false;
    dragRedraw(function(){ok=!!(d.t.t!=null?retimeFood(e0.id,d.t.t):moveFood(e0.id,d.t.mid,d.t.idx));if(ok){off();litTouch(e0.id);haptic('ok');render()}},function(){if(ok)foodGlide(d.id)});
    if(!ok)home();else dragFree();
  };
  document.addEventListener('pointerup',end,{capture:true});
  document.addEventListener('pointercancel',function(e){if(e.isTrusted)end(e)},{capture:true});
}
mealDrag();

/* The key of the rail's colours, beside the switch while the meal windows are on. The strip of meals it used to open
   is gone (Ivan, 22 Dec: «навіщо тоді дублювати? Зверху breakfast, lunch?»); New meal and the empty meals are under
   By meal. */
const mealKeyBtn=()=>'<button type="button" class="fmkey" aria-label="'+esc(t('food.winKey'))+'" onclick="mealKeySheet()">'+
  '<span class="fmbars" aria-hidden="true"><i class="w-best"></i><i class="w-good"></i><i class="w-avoid"></i></span><span>'+esc(t('food.winColours'))+'</span></button>';
/* What the colours on the hours mean — each beside the stretch of rail it
   paints — and the way to the hours that set them. Asleep is simply dimmed. */
function mealKeySheet(){
  const row=function(k,key){return uiRow({pic:'<i class="fmbar w-'+k+'"></i>',label:t(key)})};
  sheet('<h3>'+esc(t('food.winKey'))+'</h3>'+uiStack(
    uiList([row('best','food.winTraining'),row('good','food.winPlan'),row('avoid','food.winBed')]),
    uiBtn(t('food.setUp'),'mealTimesOpen()')));
}
/* The present, as one thin line across the hours (Ivan, 22 Dec), at its minute: a row is its hour from top to bottom, a
   folded run all its hours, two meals of one hour share it. Beside a card or a folded run the line stops at their
   edge; on an empty hour it runs up to the plus. It is laid over the rows, so moving it moves nothing else. */
function nowPos(from,hours,n){
  const f=(minsNow()-from*60)/(hours*60)*n, k=clamp(Math.floor(f),0,n-1);
  return{k:k,pc:Math.round(clamp(f-k,0,1)*1e4)/100};
}
const nowMark=pc=>'<div class="nowt num" style="--at:'+pc+'%" aria-hidden="true">'+esc(hmOf(minsNow()))+'</div><i class="nowl" style="--at:'+pc+'%"></i>';
/* Each minute, and on coming back to the app: the line steps on in the drawing that is there. */
function nowPaint(){
  /* the hour of a planned meal has come: it is eaten now, and the day's figures say so */
  const hero=document.querySelector('.dhero[data-ahead]');
  if(hero&&+hero.dataset.ahead!==dayAhead(foodDay()).n)renderBg();
  const tl=document.querySelector('.tl[data-day]'); if(!tl)return;
  const old=[...tl.querySelectorAll('.nowt,.nowl')], off=function(){old.forEach(function(e){e.remove()})};
  tl.querySelectorAll('.tlr.now').forEach(function(e){e.classList.remove('now')});
  if(tl.dataset.day!==today()){off();return}
  const h=Math.floor(minsNow()/60);
  let rows=[...tl.querySelectorAll('.tlr[data-h="'+h+'"]')], at=null;
  if(rows.length)at=nowPos(h,1,rows.length);
  else{rows=[...tl.querySelectorAll('.tlr.gap')].filter(function(g){return+g.dataset.a<=h&&h<=+g.dataset.b});
    if(!rows.length){off();return}
    at=nowPos(+rows[0].dataset.a,+rows[0].dataset.b-rows[0].dataset.a+1,1)}
  const r=rows[at.k];r.classList.add('now');
  if(old.length!==2){off();r.insertAdjacentHTML('beforeend',nowMark(at.pc));return}
  /* the same two marks step on: nothing on the page is made anew each minute */
  old.forEach(function(e){e.style.setProperty('--at',at.pc+'%');if(e.parentNode!==r)r.appendChild(e)});
  old[0].textContent=hmOf(minsNow());
}
if(typeof document!=='undefined'){
  const tick=function(){nowPaint();setTimeout(tick,60000-Date.now()%60000+50)};
  setTimeout(tick,60000-Date.now()%60000+50);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)nowPaint()});
}
/* Food written down for later today: said on its card, with one tap for when it has been eaten earlier. */
function foodAteBtn(items){
  const l=items.filter(foodIsAhead).filter(function(e){return e.date===today()}); if(!l.length)return'';
  return'<button class="tlmore tlate" type="button" onclick="foodAte(\''+l.map(function(e){return safeId(e.id)}).join(',')+'\')">'+icon('check',14)+' '+esc(t('food.ateNow'))+'</button>';
}
function foodAte(ids){
  const was=foodAteNow(ids.split(',')); if(!was)return;
  haptic('tap');litTouch(was[0].id);render();
  toast(t('food.ateNowDone'),{kind:'ok',action:{label:t('train.undo'),fn:function(){restoreMoved(was);render()}}});
}
/* Today only: on a day to come all of it is planned. */
const planTag=items=>items.some(function(e){return e.date===today()&&foodIsAhead(e)})?'<span class="tlplan">'+icon('clock',12)+esc(t('food.plannedTag'))+'</span>':'';
/* One hour on the day's timeline. The time is plain text in a column of its
   own; the meal-window colour is a stretch of the rail beside it, so a run
   of "around training" hours reads as one band instead of a stack of bars;
   an empty hour is a hairline that logs food at that hour when tapped; an
   hour with food is a card with its own kcal total. */
function hourRow(label,items,hour,win,now,meal,mid){
  const k=win?win.kind:'', kc=items.reduce(function(s,i){return s+i.per.kcal*i.g/100},0);
  const mark=now!=null?nowMark(now):'';
  let h='<div class="tlr'+(items.length?' has':'')+(k?' k-'+k:'')+(now!=null?' now':'')+(items.length&&litIs(mid,hour)?' lit':'')+'"'+(hour!=null?' data-h="'+hour+'"':'')+(mid!=null?' data-mid="'+esc(mid)+'"':'')+
    (win&&win.why?' title="'+esc(tr(win.why))+'"':'')+'>'+
    '<div class="tlt"><span class="num">'+esc(label)+'</span>'+(items.length?'<b class="num">'+esc(fmtNum(fnum(kc)))+'<small> '+esc(t('food.kcal'))+'</small></b>':'')+'</div>'+
    '<div class="tlrail"><i></i></div><div class="tlb">';
  if(!items.length){
    h+=hour==null?'':'<button class="tlempty" type="button" aria-label="'+esc(t('food.addAt',{time:label}))+'" onclick="addAt('+hour+')">'+icon('plus',14)+'</button>';
    return h+'</div>'+mark+'</div>';
  }
  /* The meal this hour begins, named once over its first card: the hours of
     one meal read as a group. */
  h+=(meal?'<div class="tlmeal"><b>'+esc(meal.name)+'</b>'+planTag(items)+'<span class="num">'+esc(meal.tot)+'</span></div>':'')+'<div class="tlcard">';
  items.forEach(function(i){h+=entryRow(i)});

  const ate=foodAteBtn(items);
  const at=hour==null?'':hour+(mid!=null?',\''+esc(mid)+'\'':'');
  if(hour!=null)h+='<div class="tlacts">'+ate+'<button class="tlmore" type="button" onclick="addAt('+at+')">'+icon('plus',14)+' '+esc(t('food.addMore'))+'</button>'+
    '<button class="tlmore" type="button" onclick="fSelHour('+at+')">'+icon('copy',14)+' '+esc(t('food.pickHour'))+'</button>'+
    (items.length>1?'<button class="tlmore" type="button" onclick="dishFromHour(\''+esc(foodDay())+'\','+at+')">'+icon('food',14)+' '+esc(t('food.saveAsDish'))+'</button>':'')+'</div>';
  return h+'</div></div>'+mark+'</div>';
}
/* The one card that carries the gradient: the meal being worked with (Ivan, 22 Dec: «виділена група, це повинна бути
   та група, з якою ти працюєш зараз. Потім вона повинна далі ставати звичайною»). It is the one last touched — a food
   added, edited, moved or tapped. With nothing touched it is, today, the meal the present time falls in, else the
   day's last one with food; another day has none. A touch holds only while the present stays in the same meal, so the
   breakfast ticked in the morning does not stay lit at lunch. What is lit is of this visit: never stored. */
let FLIT=null, FLITON=null;
const litNow=()=>mealOfEntry({t:minsNow()},foodMeals(today()));
function litTouch(id){if(id)FLIT={id:safeId(id),now:today()+litNow()}}
function litBlock(d,f){
  const all=[];Object.keys(f.by).forEach(function(h){all.push.apply(all,f.by[h])});
  const own=FLIT&&FLIT.now===today()+litNow()?all.find(function(b){return b.items.some(function(e){return safeId(e.id)===FLIT.id})}):null;
  if(own||d!==today()||!all.length)return own||null;
  const m=litNow(), here=all.filter(function(b){return b.mid===m});
  return here.filter(function(b){return b.t<=minsNow()}).pop()||here[0]||all[all.length-1];
}
/* The light passes softly from one card to the next. A redraw makes new cards, so they are drawn as they were lit and
   told what is lit now a frame later; the first drawing of a day starts right. Colour only: nothing moves. */
function litPaint(){
  const d=foodDay(), b=litBlock(d,hourBlocks(d));
  FLITON=b?{d:d,h:b.h,mid:b.mid}:{d:d};
  document.querySelectorAll('.tl .tlr.has[data-h]').forEach(function(e){e.classList.toggle('lit',!!b&&+e.dataset.h===b.h&&e.dataset.mid===b.mid)});
  document.querySelectorAll('.fmeal').forEach(function(e){e.classList.toggle('lit',!!b&&e.dataset.mid===b.mid)});
}
const litIs=(mid,h)=>!!FLITON&&FLITON.mid!=null&&FLITON.mid===mid&&(h==null||FLITON.h===h);
function litDraw(d,f){
  const b=litBlock(d,f), was=FLITON;
  if(!was||was.d!==d)FLITON=b?{d:d,h:b.h,mid:b.mid}:{d:d};
  else if(!(b?was.h===b.h&&was.mid===b.mid:was.mid==null)&&typeof requestAnimationFrame==='function')requestAnimationFrame(function(){requestAnimationFrame(litPaint)});
}
if(typeof document!=='undefined')document.addEventListener('click',function(e){
  const c=!FDRAGGED&&e.target.closest&&e.target.closest('.tl .tlr.has[data-h],.fmeal'); if(!c)return;
  const r=e.target.closest('.tlitem')||c.querySelector('.tlitem');
  if(r){litTouch(r.dataset.id);litPaint()}
},{capture:true});
/* A run of empty hours folded into one line ("Add between 01:00 and 06:00"), so the night
   and the long afternoon do not take a screen each. Tapped, it opens. */
let FOPEN={};
function hourGap(a,b,win){
  const k=win?win.kind:'';
  return'<div class="tlr gap'+(k?' k-'+k:'')+(a===0||k==='off'?' night':'')+'" data-a="'+a+'" data-b="'+b+'"><div class="tlt"><span class="num">'+esc(hourLabel(a))+'</span></div>'+
    '<div class="tlrail"><i></i></div><div class="tlb"><button class="tlfold" type="button" onclick="foldOpen('+a+','+b+')">'+
    icon('plus',14)+'<span class="num">'+esc(t('food.addBetween',{from:hourLabel(a),to:hourLabel(b+1>23?0:b+1)}))+'</span>'+icon('down',14)+'</button></div></div>';
}
/* A tap on a folded run opens every hour in it, so the whole stretch can be
   scrolled through and an hour in the middle tapped. Opening only the first
   hour left the rest folded again behind it: 00:00 – 21:00 took 21 taps. */
function foldOpen(a,b){for(let i=a;i<=b;i++)FOPEN[i]=1;render()}
/* The hour in the reader's own format. Asking the browser for the hour alone
   gives "7 AM" where the locale uses one and a bare "7" where it does not,
   which on a column of them reads as a list numbers rather than as times — so
   a 24-hour locale gets the minutes written out: 07:00. */
function hourLabel(i){
  const h12=new Intl.DateTimeFormat(LOC(),{hour:'numeric'}).resolvedOptions().hour12;
  if(h12)return new Date(2000,0,1,i).toLocaleTimeString(LOC(),{hour:'numeric'});
  return (i<10?'0':'')+i+':00';
}
/* How the diary is drawn: the hours of the day (the default) or the meals
   as cards. A choice, kept as a value. */
const foodView=()=>ST.food.view==='meals'?'meals':'hours';
function setFoodView(v){ST.food.view=v==='meals'?'meals':'hours';save();render()}
/* An empty meal and the same one of yesterday (or of the last day that had it): one tap and it is written down again. */
const AGAIN_MAX=3;
function againRows(d){
  const l=mealsToRepeat(d).slice(-AGAIN_MAX); if(!l.length)return'';
  return'<div class="fagain">'+l.map(function(x){
    const m=mealName(x.meal), foods=x.last.items.map(function(e){return e.name}).join(', ');
    const nm=x.last.date===addDays(d,-1)&&d===today()?t('food.againYesterday',{meal:m}):t('food.againDay',{meal:m,day:fmtDate(x.last.date,{day:'numeric',month:'long'})});
    return'<div class="fagr"><span class="fagp" aria-hidden="true">'+x.last.items.slice(0,3).map(function(e){return foodPic(e,28)}).join('')+'</span>'+
      '<span class="grow"><b>'+esc(nm)+'</b><span class="tiny dim"><span class="num">'+esc(t('food.kcalN',{n:fmtNum(x.last.tot.kcal)}))+'</span> · '+usr(foods)+'</span></span>'+
      '<button type="button" class="addic" aria-label="'+esc(t('food.againAdd',{meal:m,foods:foods}))+'" onclick="againAdd(\''+esc(x.meal.id)+'\')">'+icon('plus',18,0,true)+'</button></div>'}).join('')+'</div>';
}
function againAdd(mid){
  const d=foodDay(), g=dayMeals(d).find(function(x){return x.id===mid}), made=g?mealRepeat(d,mid):[]; if(!made.length)return;
  haptic('light');litTouch(made[0].id);render();
  toast(t('food.againDone',{meal:mealName(g)}),{sub:made.map(function(e){return e.name}).join(', '),kind:'ok',action:{label:t('train.undo'),fn:function(){bzUndo(made.map(function(e){return e.id}))}}});
}
function dayItems(d){
  const tot=dayTotals(d), view=foodView(), f=hourBlocks(d);
  litDraw(d,f);
  let h='<div class="spread dvhead"><div class="sectitle">'+esc(t('food.diary'))+'</div>'+
    '<span class="num">'+esc(t('food.kcalN',{n:tot.kcal}))+'</span></div>';
  const sw='<div class="seg fdview" role="group" aria-label="'+esc(t('food.viewLabel'))+'">'+
      '<button type="button" aria-pressed="'+(view==='hours')+'" onclick="setFoodView(\'hours\')">'+esc(t('food.viewHours'))+'</button>'+
      '<button type="button" aria-pressed="'+(view==='meals')+'" onclick="setFoodView(\'meals\')">'+esc(t('food.viewMeals'))+'</button></div>';
  /* The windows, when the person has asked for them (hours only: they are
     colours on the hours). Otherwise, until the person has told the app
     their hours (or said not now), the diary asks for them right above. */
  const win=view==='hours'&&(typeof mwOn==='function'&&mwOn())?mealWindows({}):null;
  h+=win?'<div class="fdrow">'+sw+'<div class="fdkey">'+mealKeyBtn()+'</div></div>':sw;
  if(!win&&typeof mwState==='function'&&!mwState().set&&!mwState().later&&d===today())
    h+='<div class="mwhint">'+icon('clock',20)+'<div class="grow"><b>'+esc(t('food.mwHint'))+'</b>'+
      '<span class="tiny">'+esc(t('food.mwHintBody'))+'</span>'+
      '<div class="row" style="margin-top:10px;gap:8px"><button class="btn sm primary" onclick="mealTimesOpen()">'+esc(t('food.setUp'))+'</button>'+
      '<button class="btn sm ghost" onclick="mwEdit().later=true;save();render()">'+esc(t('food.notNow'))+'</button></div></div></div>';
  h+=againRows(d);
  if(view==='meals'){
    /* The meals with food in them are cards; the empty ones are one row of
       buttons under them. */
    const groups=dayMeals(d), full=groups.filter(function(g){return g.items.length}), empty=groups.filter(function(g){return!g.items.length});
    h+='<div class="fmeals" id="meals">'+full.map(mealCard).join('')+'</div>';
    h+=mealPills(empty);
  }else{
    /* Which foods stand where, and which row names its meal and its sum: hourBlocks, over the same meals By meal
       shows, so a row and its meal can never disagree. Two meals at one hour are two rows. */
    const rows=function(i,now){const l=f.by[i]||[{items:[]}], at=now?nowPos(i,1,l.length):null;return l.map(function(b,k){
      return hourRow(hourLabel(i),b.items,i,win?win[i]:null,at&&at.k===k?at.pc:null,b.head?{name:mealName(b.meal),
        tot:t('food.mealTot',{kcal:fmtNum(fnum(b.meal.tot.kcal)),p:fmtNum(fnum(b.meal.tot.p))})}:null,b.mid)}).join('')};
    h+='<div class="tl" data-day="'+d+'">';
    if(f.none.length)h+=hourRow(t('food.noTime'),f.none,null,null,null);
    /* Empty hours fold into runs of three or more — never over the current
       hour, and not once opened. */
    const nowH=d===today()?new Date().getHours():-1;
    for(let i=0;i<24;){
      if(!(f.by[i]||[]).length&&i!==nowH&&!FOPEN[i]){
        let j=i;
        /* Empty hours fold whatever their window colour: Ivan's 13:00–22:00
         was a column of "+" because every hour had a colour of its own. */
      while(j+1<24&&!(f.by[j+1]||[]).length&&j+1!==nowH&&!FOPEN[j+1])j++;
        if(j-i>=2){h+=hourGap(i,j,win?win[i]:null);i=j+1;continue}
      }
      h+=rows(i,i===nowH);
      i++;
    }
    h+='</div>';
  }
  /* A gap of five waking hours without protein is the one thing on this
     screen that is about muscle rather than about habit, so it is said in
     words under the timeline rather than left to a colour. */
  const gaps=(typeof mealGaps==='function')?mealGaps(foodState().log,d):[];
  if(gaps.length)h+='<p class="tiny" style="margin:10px 2px 0;color:var(--warn)">'+
    esc(t('food.gaps',{list:gaps.map(function(g){
      return t('food.gap',{from:hourLabel(Math.floor(g.from/60)),to:hourLabel(Math.floor(g.to/60)),n:fnum(g.hours,1)});
    }).join(', ')}))+'</p>';
  return h;
}

/* ---------- the dashboard ----------
   Three cards you swipe through, which is how the reference app does it and
   what was asked for: the day, the week, the energy balance. They are all
   built from targets rather than from logged food, so they stand up on a day
   with nothing in them — a ring reading 0 of 2922 says something, and that is
   exactly the screen that used to be empty. (The analytics further down still
   wait for a logged day; those genuinely have nothing to say without one.) */
function foodDash(ck){
  const d=foodDay(), t=dayTotals(d), g=dayTargets(d);
  return'<div class="dash">'+
    '<div class="dashrow" id="dashrow" onscroll="dashDot(this)">'+
      '<section class="dashcard dday">'+dashDay(t,g,d)+'</section>'+
      '<section class="dashcard">'+dashWeek()+'</section>'+
      '<section class="dashcard">'+dashEnergy(ck)+'</section>'+
    '</div><div class="dashdots" id="dashdots">'+
      '<i class="on"></i><i></i><i></i></div></div>';
}
/* The dots follow the scroll rather than a click, because the card can also
   be swiped to; rounding on the card's own width is enough, there is no need
   to watch intersections. */
function dashDot(el){
  const n=Math.round(el.scrollLeft/(el.clientWidth||1));
  const dots=el.parentNode.querySelector('.dashdots');
  if(!dots)return;
  for(let i=0;i<dots.children.length;i++)
    dots.children[i].classList.toggle('on',i===n);
}

/* An arc open at the bottom, 281 degrees of it, with the three figures the
   reference puts around it: what is left, what has gone in, what the target
   is. A full circle would have nowhere to put them. */
function dashRing(val,goal,grade,plan){
  /* An explicit arc rather than a dashed circle. A dash pattern depends on
     where the circle's path happens to start and which way it is wound, which
     is a thing to guess at; two endpoints worked out from the angles are not.
     The arc starts bottom-left, sweeps 281 degrees clockwise and ends
     bottom-right, so the opening is centred under the figure. */
  const R=58, CX=75, CY=75, A0=129.6, SWEEP=280.8;
  const pt=function(a){const r=a*Math.PI/180;
    return (CX+R*Math.cos(r)).toFixed(2)+' '+(CY+R*Math.sin(r)).toFixed(2)};
  const arc=function(deg,col,extra){
    if(!(deg>0))return'';
    const d='M'+pt(A0)+' A'+R+' '+R+' 0 '+(deg>180?1:0)+' 1 '+pt(A0+Math.min(deg,359.9));
    return'<path d="'+d+'" fill="none" stroke="'+col+'" stroke-width="9" stroke-linecap="round"'+(extra||'')+'/>';
  };
  const pct=goal>0?Math.min(1,val/goal):0, over=goal>0&&val>goal, all=goal>0&&plan>0?Math.min(1,(val+plan)/goal):0;
  return'<svg class="dring" viewBox="0 0 150 150" role="img" aria-label="'+
    esc(tr('Спожито'))+' '+val+' / '+goal+'">'+
    arc(SWEEP,'var(--ctl)')+
    arc(SWEEP*all,'var(--hi)',' opacity=".3"')+
    arc(SWEEP*pct,over&&grade===2?'var(--warn)':over&&grade===1?'var(--fg-2)':'var(--hi)')+'</svg>';
}
/* The day, read in one glance: what is left as the headline — that is what
   the screen is opened for — with eaten and target under it, the share eaten
   as a ring beside it, and the three macros as tiles that say what is left of
   each, not only what has gone in. */
/* The headline of a day with no target. Its own function: dashDay's `t` is
   the day's totals, not the text function. */
const fdLen=n=>{const d=String(Math.round(Math.abs(+n||0))).length;return d>=7?' l7':d>=5?' l5':''};
const dashPlan=n=>n?'<span class="dplan"><i></i>'+esc(t('food.plannedN',{n:fmtNum(n)}))+'</span>':'';
function dashEaten(kcal,plan){
  return'<b class="num dbig'+fdLen(kcal)+'" id="day_eaten">'+kcal.toLocaleString(LOC())+'</b>'+
    '<span class="dlab">'+esc(t('food.kcalEaten'))+'</span>'+
    '<div class="dsub"><span>'+esc(t('food.noTargetYet'))+'</span>'+dashPlan(plan)+'</div>';
}
function dashDay(t,g,d){
  g={kcal:fnum(g.kcal),p:fnum(g.p),c:fnum(g.c),f:fnum(g.f)};
  const has=g.kcal>0, left=g.kcal-t.kcal, over=has&&left<0;
  /* How far off, graded the same in both modes (dayEval); never red. */
  const ev=has&&d&&d<=today()&&dayFood(d).length?dayEval(d):null, open=d===today(), kc=devCls(ev&&ev.kcal,open);
  /* what is written down for later is a plan: shown beside what is eaten, and what is left is left after both */
  const A=dayAhead(d), E=A.n?dayEaten(d):t;
  const pct=has?Math.round(E.kcal/g.kcal*100):0;
  let h='<div class="dashttl">День</div>'+
    /* Variant 3 (Ivan, 15 Dec: «Однакова висота для всіх карток, але конкретно
       цю треба покращити»): a larger ring, eaten and the target on lines of
       their own, and taller macro tiles that take the rest of the card. */
    '<div class="dhero dv3" data-ahead="'+A.n+'"><div class="grow">'+
      /* With no target yet, what was eaten is the headline: it is the one
         number there is, and a bare dash above it hid a logged day. */
      (has?'<b class="num dbig'+kc+fdLen(Math.abs(left))+'">'+fmtNum(fnum(Math.abs(left))).toLocaleString(LOC())+'</b>'+
        '<span class="dlab">'+esc(tr(over?'ккал понад ціль':open||!ev?'ккал лишилось':'ккал до цілі'))+'</span>'+
        '<div class="dsub num"><span><i style="background:var(--hi)"></i>'+E.kcal.toLocaleString(LOC())+' '+esc(tr('спожито'))+'</span>'+dashPlan(A.kcal)+
          '<span>'+esc(tr('ціль'))+' '+g.kcal.toLocaleString(LOC())+'</span></div>'
      :dashEaten(E.kcal,A.kcal))+'</div>'+
      '<div class="dringbox">'+dashRing(E.kcal,g.kcal,ev&&!(open&&ev.kcal.diff<0)?ev.kcal.grade:0,A.kcal)+'<b class="num'+kc+'">'+(has?pct+'%':'')+'</b></div></div>';
  h+='<div class="mtiles">';
  [['Білок','p',g.p,'var(--macro-protein)'],['Жири','f',g.f,'var(--macro-fat)'],['Вуглеводи','c',g.c,'var(--macro-carbs)']]
    .forEach(function(r){
      const v=E[r[1]], pl=A[r[1]], goal=r[2], p=goal>0?Math.min(100,v/goal*100):0, rest=goal-t[r[1]], pp=goal>0?Math.min(100-p,pl/goal*100):0;
      h+='<div class="mtile"><span class="mt-n"><i style="background:'+r[3]+'"></i>'+esc(tr(r[0]))+'</span>'+
        '<b class="num">'+v+'<small>'+(goal>0?' / '+goal:'')+' '+esc(tr('г'))+'</small></b>'+
        '<span class="mtrack'+(pp?' two':'')+'"><span class="mfill" style="width:'+p+'%;background:'+r[3]+'"></span>'+(pp?'<span class="mfill mplan" style="width:'+pp+'%;background:'+r[3]+'"></span>':'')+'</span>'+
        '<span class="mt-l num'+devCls(ev&&ev[r[1]],open)+'">'+(goal>0?(rest>=0?rest+' г '+esc(tr(open||!ev?'лишилось':'до цілі')):'+'+(-rest)+' г '+esc(tr('понад'))):'')+'</span></div>';
    });
  h+='</div>';
  if(!has)h+='<p class="tiny muted" style="margin:12px 0 0">Цілі ще немає: рушій рахує витрати з їжі та руху ваги. Записуй їжу — це і є ті дані.</p>';
  return h;
}
/* The same reading as the Energy balance tile under the diary (anRead, ui/screen-food-an.js) and the days it was
   measured over. A fixed 30 days of its own gave a second figure for one thing (-77 here, -44 there), and dashes to
   anyone whose log carries only two or three weeks, while the tile had the figure. */
function dashEnergy(ck){
  const A=anRead(ck), b=A.e;
  let h='<div class="dashttl">'+esc(t('food.balTitle'))+'</div>';
  if(!b)
    return h+'<p class="tiny muted" style="margin:10px 0 0">'+esc(t('food.balNone')+' '+measureRuleText())+'</p>'+
      '<div class="eqrow" style="margin-top:14px"><div><b class="num">—</b><span>'+esc(t('food.balFood'))+'</span></div>'+
      '<span class="eq">−</span><div><b class="num">—</b><span>'+esc(t('food.expTitle'))+'</span></div>'+
      '<span class="eq">=</span><div><b class="num">—</b><span>'+esc(t('food.balDiff'))+'</span></div></div>';
  h+='<div class="tiny dim" style="margin-top:4px">'+esc(t('food.balSpan',{n:A.win}))+'</div>'+
    '<div class="eqrow" style="margin-top:14px">'+
      '<div><b class="num">'+fmtNum(fnum(b.intake))+'</b><span>'+esc(t('food.balFood'))+'</span></div>'+
      '<span class="eq">−</span>'+
      '<div><b class="num">'+fmtNum(fnum(b.tdee))+'</b><span>'+esc(t('food.expTitle'))+'</span></div>'+
      '<span class="eq">=</span>'+
      '<div><b class="num" style="color:'+(A.diff<0?'var(--hi)':'var(--warn)')+'">'+A.bal.v+'</b><span>'+esc(t('food.balDiff'))+'</span></div>'+
    '</div>';
  return h;
}

/* The one-letter macro marks, chosen by language rather than translated. A
   single Cyrillic letter is exactly the kind of dictionary key that matches
   inside a longer word — the same reason the weekday names come from the
   browser instead of a two-letter table. */
function macroL(k){
  const uk={kcal:'ккал',p:'Б',f:'Ж',c:'В'}, en={kcal:'kcal',p:'P',f:'F',c:'C'};
  return (LANGUAGE()==='en'?en:uk)[k]||k;
}

/* ---------- the week, consumed or remaining (Ivan chose design A, 11 Dec) ----------
   One column per day of this week, as tall as the day's calories, split by
   where they came from — protein ×4, fat ×9, carbs ×4 — in the three macro
   colours used everywhere a macro is drawn (--macro-protein / -fat / -carbs, decision M1). The day's own
   target is a dashed line across its column, so a day past it is seen past it:
   the old grid filled every track to 100 % and stopped, and four days 400–580
   kcal over read as four days done. Over the column: the overshoot ("+578"),
   or the day's calories, or in Remaining what is left. Each column is a button
   that opens its day on the whole food screen (pickDay, as the strip at the
   top). Under the columns the open day is read out macro by macro against its
   target notch; past the notch the bar goes on hatched in the same colour and
   says "+18 g over" in words — over is a signal of its own, never another
   colour. */
const WK_MACROS=[['p','food.wkProtein',4],['f','food.wkFat',9],['c','food.wkCarbs',4]];
/* Drawing is the same for the same state (the tab tests compare two draws);
   the motion is added after a tap instead: picking a day slides the
   readout's bars in (wkMoved, from pickDay). Nothing about it is kept. */
function wkDays(){
  const ws=weekStart(today()), t0=today(), open=foodDay(), out=[];
  for(let i=0;i<7;i++){
    const d=addDays(ws,i);
    out.push({d,t:d===t0&&WGMODE()!=='left'?dayEaten(d):dayTotals(d),g:dayTargets(d),today:d===t0,ahead:d>t0,open:d===open,shut:d>dayMax(),
      wd:new Date(d+'T00:00:00').toLocaleDateString(LOC(),{weekday:'short'}).replace(/\.$/,'')});
  }
  return out;
}
/* The day's calories split by source. Logged kcal is the height; macros that
   explain less of it than it holds (calories typed by hand, alcohol) leave the
   rest as a neutral part instead of being stretched to fill it. */
function wkParts(t){
  const kc=Math.max(0,+t.kcal||0), e=WK_MACROS.map(m=>Math.max(0,(+t[m[0]]||0)*m[2]));
  const sum=e.reduce((a,b)=>a+b,0);
  if(!(kc>0))return[];
  const k=sum>kc?kc/sum:1, parts=WK_MACROS.map((m,i)=>[m[0],e[i]*k/kc]);
  const rest=1-parts.reduce((a,b)=>a+b[1],0);
  if(rest>0.005)parts.push(['x',rest]);
  return parts;
}
function dashWeek(){
  const left=WGMODE()==='left', ds=wkDays();
  const max=Math.max.apply(null,ds.map(x=>Math.max(+x.t.kcal||0,(+x.g.kcal||0)*1.3)))||1;
  const od=foodDay(), ot=od===today()&&!left?dayEaten(od):dayTotals(od), og=dayTargets(od);
  let h='<div class="wkhead"><div class="dashttl">'+esc(t('food.wkTitle'))+'</div>'+
    (og.kcal>0?'<span class="wktgt num"><i aria-hidden="true"></i>'+esc(t('food.wkTarget',{day:fdWeekday(od),n:fmtNum(fnum(og.kcal))}))+'</span>':'')+'</div>'+
    '<div class="dwbody"><div class="dwgrid">';
  ds.forEach(function(x,i){
    const kc=fnum(x.t.kcal), goal=fnum(x.g.kcal), over=goal>0?kc-goal:0;
    const hp=kc/max*100, tp=goal/max*100;
    const lab=x.ahead||!kc?'':over>0?'+'+fmtNum(over):left&&goal>0?fmtNum(goal-kc):fmtNum(kc);
    const said=goal>0?t('food.wkDaySaid',{day:x.wd,n:fmtNum(kc),goal:fmtNum(goal)}):t('food.kcalN',{n:fmtNum(kc)});
    h+='<button class="dwcol'+(x.today?' today':'')+(x.ahead?' ahead':'')+(x.open?' on':'')+'" onclick="pickDay(\''+x.d+'\')"'+
      (x.open?' aria-current="date"':'')+(x.shut?' disabled':'')+' aria-describedby="dwd'+i+'">'+
      '<span class="dwst" aria-hidden="true">'+
        (left&&goal>0&&kc<goal&&!x.ahead?'<span class="dwghost" style="height:'+(tp-hp).toFixed(1)+'%;bottom:'+hp.toFixed(1)+'%"></span>':'')+
        (kc>0?'<span class="dwbar" style="height:'+hp.toFixed(1)+'%">'+
          wkParts(x.t).slice().reverse().map(p=>'<i class="m-'+p[0]+'" style="flex:'+p[1].toFixed(4)+'"></i>').join('')+
          (over>0?'<b class="dwtin" style="bottom:'+(goal/kc*100).toFixed(1)+'%"></b>':'')+'</span>':'')+
        (goal>0&&!(over>0)?'<span class="dwtl" style="bottom:'+tp.toFixed(1)+'%"></span>':'')+
        (lab?'<span class="dwlab num'+(over>0&&!x.ahead?' over':'')+'" style="bottom:calc('+Math.max(hp,left&&kc<goal?tp:0).toFixed(1)+'% + 4px)">'+lab+'</span>':'')+
      '</span><span class="dwn">'+esc(x.wd)+'</span>'+
      '<span id="dwd'+i+'" hidden>'+esc(said)+'</span></button>';
  });
  h+='</div>'+wkReadout(od,ot,og,left)+uiChips([['consumed','Спожито'],['left','Лишилось']],WGMODE(),'dashWkMode')+'</div>';
  return h;
}
/* The open day, macro by macro: the bar runs to what was eaten, the notch is
   the target, and past it the bar goes on hatched — with the overshoot in
   words, so it is read, not decoded from a colour. */
function wkReadout(d,tt,g,left){
  /* No heading of its own: the open column is lit and says its calories, and
     the Day card one swipe back has the rest. The day is still said to VoiceOver. */
  const date=new Date(d+'T00:00:00').toLocaleDateString(LOC(),{weekday:'long',day:'numeric',month:'long'});
  let h='<div class="wkread" role="group" aria-label="'+esc(date)+'">';
  WK_MACROS.forEach(function(m){
    const v=fnum(tt[m[0]]), goal=fnum(g[m[0]]), over=goal>0&&v>goal;
    const sc=Math.max(goal*1.5,v)||1, a=Math.min(v,goal>0?goal:v)/sc*100, b=over?(v-goal)/sc*100:0;
    const note=over?t('food.wkOverG',{n:fmtNum(v-goal)}):left&&goal>0?t('food.wkLeftG',{n:fmtNum(goal-v)}):'';
    h+='<div class="wkrr m-'+m[0]+'"><span class="wkrn"><i aria-hidden="true"></i>'+esc(t(m[1]))+'</span>'+
      '<span class="wkrt" aria-hidden="true"><span class="wkra" style="width:'+a.toFixed(1)+'%"></span>'+
        (b?'<span class="wkrb" style="width:'+b.toFixed(1)+'%"></span>':'')+
        (goal>0?'<em style="left:'+(goal/sc*100).toFixed(1)+'%"></em>':'')+'</span>'+
      '<span class="wkrv num"><b>'+fmtNum(v)+'</b>'+(goal>0?' / '+fmtNum(goal):'')+'</span>'+
      (note?'<span class="wkrx'+(over?' over':'')+'">'+esc(note)+'</span>':'')+'</div>';
  });
  return h+'</div>';
}

/* Consumed or left: a view of the same week, kept for this session only like
   the open day. */
function dashWkMode(v){viewSet('food.week',v==='left'?'left':'consumed');render()}

/* The Analytics strip under the diary (insights) and what each tile opens: ui/screen-food-an.js. */

/* ---------- habits ---------- */
function habitGrid(days){
  /* A missed day was --tile-2 on --tile: two greys four points apart, so the
     grid was invisible and the hits floated with nothing to count against.
     Same treatment, and the same rounded square, as the activity map. */
  return'<div style="display:grid;grid-template-columns:repeat(10,1fr);gap:4px">'+
    days.map(x=>'<div title="'+x.date+'" style="aspect-ratio:1;border-radius:3px;background:'+
      (x.hit?'var(--fg)':'color-mix(in srgb,var(--fg) 11%,transparent)')+'"></div>').join('')+'</div>';
}
function habits(){
  const w=habit(30,loggedWeight), f=habit(30,loggedFood);
  const wk=d=>d.slice(-7).filter(x=>x.hit).length;
  /* wk() counts the last seven days, so that is what the label says — not
     "this week", which on a Tuesday showed last week's days (audit U1). */
  return'<div class="sectitle">'+esc(t('food.habTitle'))+'</div>'+
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'+
    '<div class="card"><b class="sm">'+esc(t('food.habWeigh'))+'</b><div class="tiny dim">'+esc(t('food.habSpan'))+'</div>'+
    '<div style="margin:10px 0 8px">'+habitGrid(w)+'</div>'+
    '<b class="num sm">'+wk(w)+'/7</b> <span class="tiny dim">'+esc(t('food.habLast7'))+'</span></div>'+
    '<div class="card"><b class="sm">'+esc(t('food.habFood'))+'</b><div class="tiny dim">'+esc(t('food.habSpan'))+'</div>'+
    '<div style="margin:10px 0 8px">'+habitGrid(f)+'</div>'+
    '<b class="num sm">'+wk(f)+'/7</b> <span class="tiny dim">'+esc(t('food.habLast7'))+'</span></div></div>';
}

/* A field that takes only a number opens the app's own pad (kit.js
   uiPadField), never the system keyboard (Ivan, 15 Dec: «там, де потрібно
   ввести цифри, саме в фудлогері, теж потрібна така ж кастомна клавіатура.
   А там, де потрібно ввести текст, повинна бути звичайна стандартна
   клавіатура»). The pad writes the reader's separator (2,5 in Ukrainian), so
   every reader of these fields goes through decNum. Two wrappers: the old
   half-width box of a sheet (label.field) and the kit's field (k-field). The
   <label> around the field names it, as it did before (aria-label left empty,
   so the control keeps its name and its place in the inventory). data-selall:
   focused from a hardware keyboard (Tab), the value is selected and the first
   key replaces it, as it was for the number keyboard (kit.js selAll). */
function fdPadBox(id,label,value,oninput,attrs){
  return'<label class="field grow"><span>'+esc(label)+'</span>'+
    uiPadField({id:id,value:value,label:'',oninput:oninput||'',max:8,attrs:' data-selall'+(attrs||'')})+'</label>';
}
function fdPadField(id,label,value,oninput){
  return'<label class="k-field"><span class="k-flabel">'+esc(label)+'</span>'+
    uiPadField({id:id,value:value,label:'',oninput:oninput||'',max:8,attrs:' data-selall'})+'</label>';
}
/* ---------- quick add: numbers without a product ---------- */
function quickAddSheet(){
  sheet('<h3>Калорії вручну</h3><p class="muted sm">Без пошуку продукту: просто цифри — з етикетки, з меню кафе чи на око.</p>'+
    '<label class="field" style="margin-top:12px"><span>Назва</span><input type="text" id="qa_n" placeholder="Назва"></label>'+
    '<div class="row" style="margin-top:10px">'+fdPadBox('qa_k',t('food.lblKcal'),'')+fdPadBox('qa_p',t('food.lblP'),'')+'</div>'+
    '<div class="row" style="margin-top:10px">'+fdPadBox('qa_c',t('food.lblC'),'')+fdPadBox('qa_f',t('food.lblF'),'')+'</div>'+
    '<label class="field" style="margin-top:10px"><span>Прийом</span><select id="qa_m">'+
    ['Сніданок','Обід','Вечеря','Перекус'].map(m=>'<option>'+m+'</option>').join('')+'</select></label>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="saveQuickAdd()">Додати</button>');
}
function saveQuickAdd(){
  /* decNum: the pad writes the reader's separator (12,5 in Ukrainian), which + read as nothing */
  const q=function(id){return decNum($('#'+id).value)||0};
  const k=q('qa_k');
  if(!k){toast('Вкажи калорії');return}
  const tip=logFood({date:foodDay(),t:pickTime(),name:($('#qa_n').value||'Швидкий запис').trim(),g:100,
    per:{kcal:k,p:q('qa_p'),c:q('qa_c'),f:q('qa_f')},
    meal:$('#qa_m').value});
  /* Logged: out of the portion page and out of the search behind it, back
     to the diary where the entry has just appeared. Back from the portion
     page alone returns to the search, with what was typed still there. */
  NAV=[];render();junkSheet(tip);
}

/* ============================================================
   SCREEN: food
   ============================================================ */
let FDAY=null;
/* The one open day of the whole screen: the food, the water and the
   supplements on it are all that day's. Everything that reads or writes "the
   day" on this screen asks here — a card that asked today() instead wrote
   yesterday's water into today. */
const foodDay=()=>FDAY||today();
/* A day that has not come yet: food may be planned on it, but nothing can be
   drunk or taken there, and it counts in no total until it arrives. */
const foodDayAhead=d=>(d||foodDay())>today();
/* "Сьогодні", "Вчора", or "Вівторок, 1 груд." — the open day in words. */
function foodDayWord(d){
  const now=today(), date=fmtDate(d,{day:'numeric',month:'long'});
  if(d===now)return t('food.dayToday',{date});
  if(d===addDays(now,1))return t('food.dayTomorrow',{date});
  if(d===addDays(now,-1))return t('food.dayYesterday',{date});
  const w=fmtDateOf(LOC(),{weekday:'long',day:'numeric',month:'long'}).format(new Date(d+'T00:00:00'));
  return w.charAt(0).toUpperCase()+w.slice(1);
}
/* The last five weeks as a strip of days: small rounded tiles, the weekday
   over the date and a hairline under it that fills with the day's calories
   against its target. Today is marked in
   the accent colour and labelled; the open day is the filled one. It scrolls
   sideways, opens on the open day, and runs a week into the future so
   meals can be planned ahead. */
const DAYSTRIP=35;
/* A week ahead as well: food can be planned before it is eaten. */
const DAYAHEAD=7;
const dayMax=()=>addDays(today(),DAYAHEAD);
function dayStrip(sel){
  const t=today();
  let h='<div class="daystrip" id="daystrip" role="tablist" aria-label="'+esc(tr('Дні'))+'">';
  for(let i=DAYSTRIP-1;i>=-DAYAHEAD;i--){
    const d=addDays(t,-i), dt=new Date(d+'T00:00:00');
    const kc=dayTotals(d).kcal, goal=+dayTargets(d).kcal||0;
    const pct=goal>0?Math.min(1,kc/goal):(kc>0?1:0), off=goal>0?kc-goal:0, bd=goal>0?foodBand('kcal',goal):0;
    const over=off>bd?(off>2*bd?'dev2':'dev1'):'';
    h+='<button class="dcell'+(d===sel?' on':'')+(d===t?' now':'')+(d>t?' fut':'')+(kc>0?' has':'')+'" role="tab" aria-selected="'+(d===sel)+'"'+
      ' aria-label="'+esc(foodDayWord(d))+(kc>0?', '+kc+' '+tr('ккал'):'')+'" onclick="pickDay(\''+d+'\')">'+
      '<span class="dwk">'+esc(fmtDateOf(LOC(),{weekday:'short'}).format(dt).replace(/\.$/,'').slice(0,2))+'</span>'+
      '<b class="num">'+dt.getDate()+'</b>'+
      '<span class="dbar"><i class="'+over+'" style="width:'+Math.round(pct*100)+'%"></i></span></button>';
  }
  return h+'</div>';
}
/* After a draw, the open day is brought into view without an animation the
   first time, smoothly after a tap. */
function stripCenter(smooth){
  const s=typeof $==='function'?$('#daystrip'):null; if(!s||!s.querySelector)return;
  const on=s.querySelector('.dcell.on'); if(!on)return;
  /* Where seven whole days cannot fit at a full tap, the edges fade to say there is more. */
  s.classList.toggle('tight',on.offsetWidth*7>s.clientWidth+1);
  /* A strip the person swiped keeps its place across a redraw nobody tapped for (segDock carries it). */
  if(!smooth&&s.dataset.kept==='1'){delete s.dataset.kept;return}
  const x=on.offsetLeft-(s.clientWidth-on.offsetWidth)/2;
  try{s.scrollTo({left:Math.max(0,x),behavior:smooth?'smooth':'auto'})}catch(e){s.scrollLeft=x}
}
function pickDay(d){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||d>dayMax())return;
  FDAY=d===today()?null:d;
  haptic('tap');
  render();
  wkMoved();
  setTimeout(function(){stripCenter(true)},0);
}
/* After a day is picked, its readout's bars slide in — on the drawn page, so
   the drawing itself stays the same for the same state. */
function wkMoved(){const r=document.querySelector('.wkread');if(r)r.classList.add('moved')}
function shiftDay(n){FDAY=addDays(foodDay(),n);if(FDAY>dayMax())FDAY=dayMax();if(FDAY===today())FDAY=null;render()}
/* The id rides in an inline handler, where escaping HTML is not enough: it is
   cut down to the characters an id is made of, on both sides of the compare. */
const safeId=s=>String(s==null?'':s).replace(/[^A-Za-z0-9_-]/g,'');
/* dropRec writes the deletion down, so that the other device does not hand
   the meal back on the next merge — see core/store.js. */
function rmFood(id){
  const gone=(ST.food.log||[]).filter(function(f){return safeId(f.id)===id});
  gone.forEach(function(f){dropRec('food',f.id)});
  ST.food.log=ST.food.log.filter(f=>safeId(f.id)!==id);save();render();
  /* Undo puts the entry back under a new id (restoreFood). */
  return gone.length?function(){gone.forEach(restoreFood);render()}:null;
}
function goalsSheet(){
  const g=ST.food.goals, mine=dietStyle()==='manual';
  /* Typed here = the person's own targets: the style becomes manual, no day
     raises them and no check-in replaces them (domain setManualTargets). The
     text says exactly that, and the way back is one tap (P0, 14 Dec). */
  sheet('<h3>'+esc(t('food.goalsTitle'))+'</h3>'+
    '<p class="muted sm">'+esc(t(mine?'food.goalsIntroMine':'food.goalsIntroAuto'))+'</p>'+
    '<div class="row" style="margin-top:12px">'+fdPadBox('g_k',t('food.goalsKcal'),fnum(g.kcal),'uiDirty(this)')+fdPadBox('g_p',t('food.goalsP'),fnum(g.p),'uiDirty(this)')+'</div>'+
    '<div class="row" style="margin-top:10px">'+fdPadBox('g_c',t('food.goalsC'),fnum(g.c),'uiDirty(this)')+fdPadBox('g_f',t('food.goalsF'),fnum(g.f),'uiDirty(this)')+'</div>'+
    '<button class="btn block primary k-idle" data-save style="margin-top:14px" onclick="saveGoals()">'+esc(t('food.goalsSave'))+'</button>'+
    (mine?'<button class="btn block sm" style="margin-top:8px" onclick="goalsAuto()">'+esc(t('food.goalsAuto'))+'</button>':'')+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="weekAnOpen()">'+esc(t('food.goalsModel'))+'</button>');
}
function saveGoals(){
  const v=function(id){return decNum($('#'+id).value)};
  setManualTargets({kcal:v('g_k'),p:v('g_p'),c:v('g_c'),f:v('g_f')});
  closeSheet();render();
}
function goalsAuto(){
  autoTargets();closeSheet();render();
  toast(t('food.goalsAutoDone',{kcal:fnum(foodState().goals.kcal)}),{kind:'info'});
}
/* Her plan, read against her days (domain planReview): what the weight and
   the lifts did, by the numbers, and one figure to Apply or Keep mine. Her
   target never changes by itself. */
function reviewCard(){
  const r=reviewShown(); if(!r)return'';
  const pc=r.pace;
  const lines=[t('food.revPace',{got:sgn(pc.got,2),lo:sgn(pc.lo,2),hi:sgn(pc.hi,2)})];
  if(r.lifts.down.length)lines.push(t('food.revLifts',{n:r.lifts.down.length,names:r.lifts.down.slice(0,3).map(function(x){return exName(x.id)+' '+sgn(x.d,1)+'%'}).join(', ')}));
  lines.push(t('food.revSugg',{sugg:fnum(r.sugg),tdee:fnum(r.tdee),kcal:fnum(r.kcal)}));
  return'<div class="card" id="planreview" style="margin-top:12px"><b class="sm">'+esc(t('food.revTitle'))+'</b>'+
    lines.map(function(x){return'<p class="tiny muted" style="margin:6px 0 0">'+esc(x)+'</p>'}).join('')+
    '<div class="row" style="margin-top:12px"><button class="btn grow sm" onclick="keepMineReview();render()">'+esc(t('food.floorMineOk'))+'</button>'+
    '<button class="btn grow sm primary" onclick="fReviewApply()">'+esc(t('food.revApply',{sugg:fnum(r.sugg)}))+'</button></div></div>';
}
function fReviewApply(){
  if(!applyReview())return;
  render();toast(t('food.revApplied',{kcal:fnum(foodState().goals.kcal)}),{kind:'info'});
}
/* A target the person typed under the safe minimum: their number stays, and
   the card says so with the minimum and what it is made of (domain
   manualUnderFloor). One tap raises it to the minimum; it stays theirs. */
/* A pregnancy in the cycle records (domain/cycle.js pregNow): one calm card where the pace would be, and the one
   tap that puts a wrong or old mark right. Drawn from the records each time; nothing about it is stored, and it is
   never a notification. The sentence about a stopped phase is read off the phase that closed, not remembered. */
function holdCard(){
  const i=typeof pregInfo==='function'?pregInfo():null; if(!i)return'';
  const last=(foodState().phases||[])[0], was=last&&isDay(last.end)&&last.end>=i.since&&dietSign(last.kind)?last.kind:'';
  const line=k=>'<p class="sm" style="margin:8px 0 0">'+esc(t(k))+'</p>';
  return'<div class="card" id="pgcard" style="margin-top:12px"><b>'+esc(t('food.pgT'))+'</b>'+
    '<p class="sm muted" style="margin:6px 0 0">'+esc(t('food.pgB'))+'</p>'+
    (was?line(was==='cut'?'food.pgCut':'food.pgBulk'):'')+(dietStyle()==='manual'?line('food.pgMine'):'')+
    '<div class="row" style="margin-top:12px"><button type="button" class="btn grow" data-pg="wrong" onclick="pregWrong()">'+esc(t('food.pgWrong'))+'</button></div></div>';
}
/* "This is not right": her word, kept as a value (core/private.js setPregnant), so a file's mark stays answered on
   every device. One tap, and the toast takes it back. Nothing is started again: a phase is her own tap. */
function pregWrong(){
  const i=typeof pregInfo==='function'?pregInfo():null; if(!i)return;
  cyclePgAsk(pregWrongGo);
}
function pregWrongGo(){
  const i=typeof pregInfo==='function'?pregInfo():null; if(!i)return;
  const was=PRIV.pg&&PRIV.pg.on===true?{on:true,since:PRIV.pg.since}:{on:false,since:addDays(i.since,-1)};
  setPregnant(false);render();
  toast(t('food.pgGone'),{kind:'ok',action:{label:t('cal.undo'),fn(){PRIV.pg=was;psave();if(phaseHoldCheck())save();render()}}});
}
function manualFloorCard(){
  const u=floorNoteShown(); if(!u)return'';
  const p={kcal:fnum(u.kcal),floor:fnum(u.floor),perKg:u.perKg,mass:fmtFix(u.mass,1),ex:fnum(u.ex)};
  return'<div class="card" id="manualfloor" style="margin-top:12px"><div class="coach warn"><b>'+esc(t('food.floorMineTitle'))+'</b>'+
    '<p>'+esc(t(u.ex>0?'food.floorMineEx':'food.floorMine',p))+'</p>'+
    (u.sex==='f'?'<p>'+esc(t('food.floorMineF'))+'</p>':'')+'</div>'+
    '<div class="row" style="margin-top:12px"><button class="btn grow sm" onclick="dismissFloorNote();render()">'+esc(t('food.floorMineOk'))+'</button>'+
    '<button class="btn grow sm" onclick="raiseToFloor();render()">'+esc(t('food.floorMineBtn',p))+'</button></div></div>';
}

/* ---------- add food ----------
   Laid out the way MacroFactor's logger is, because that is the bar this
   screen was held to: search on top, the ways in as tiles, then the foods
   that are already yours — saved ones as a row of pictures, recent ones as a
   list — each with a + that logs the amount you had last time in one tap.
   Tapping the food itself opens its page: amount in any of its units, what
   it does to today's targets, and everything known about it. */
function foodIcon(name,size,kind){
  const s=size||40, b=(typeof FOOD_ICONS!=='undefined'&&FOOD_ICONS[kind||foodKind(name)])||'';
  return'<span class="ficon" style="width:'+s+'px;height:'+s+'px" aria-hidden="true">'+
    (b?'<svg viewBox="0 0 32 32" width="'+s+'" height="'+s+'">'+b+'</svg>':icon('food',Math.round(s*.6)))+'</span>';
}
/* The picture is chosen from the English name when there is one: base and
   USDA foods have it, and it is the name the rules are surest about. */
/* What the record and the name say together (foodPicKind, domain/food-kind.js): the same answer the caffeine
   card draws. A drink of one's own whose name says nothing ("Bumblebee") is a cup with a straw. */
const foodPic=(x,s)=>foodIcon('',s,foodPicKind(x||{}));
/* The packet's own photo where Open Food Facts has one: the icon until it has
   loaded and where it fails (CLAUDE.md: a photo or the drawing, never both).
   The address was checked where the food was read (offImage), and the CSP
   lets only that host through. */
function foodThumb(x,size){
  const h=foodPic(x,size);
  /* A dish's own photo lives on this device only (IndexedDB, data/photos.js);
     hydratePhotos() fills it in and raises `in` when it has loaded. Where it is
     not here (another phone) the img hides itself and the drawing stays. */
  if(x&&x.ph&&x.id&&/^[\w-]+$/.test(x.id))
    return h.replace('</span>','<img class="fimg" alt="" data-photo="dish:'+x.id+'" width="'+size+'" height="'+size+'"></span>');
  if(!(x&&x.img&&/^https:\/\/images\.openfoodfacts\.org\/[\w\/.\-]+$/.test(x.img)))return h;
  return h.replace('</span>','<img class="fimg" alt="" src="'+x.img+'" width="'+size+'" height="'+size+'" decoding="async" onload="this.parentNode.classList.add(\'in\')" onerror="this.remove()"></span>');
}
const fName=x=>usr(typeof baseName==='function'?baseName(x):x.name);
/* "2 шт (100 г)" or "150 г" — the amount the way it was entered. */
/* "2 шт (100 г)". A unit whose name already says its weight — "порція
   (100 g)", "порція (330 ml)" from a shop's database — is not followed by the
   grams a second time: Ivan's diary read "1 порція (100 g) (100 г)". */
function amountText(g,qty,unit){
  if(!(unit&&unit!=='г'&&qty))return fmtNum(fnum(g))+' г';
  const said=/\d\s*(g|г|ml|мл|kg|кг)(?![a-zа-яіїєґ])/i.test(unit)&&+qty===1;
  return fmtNum(fnum(qty,2))+' '+esc(unitShown(unit))+(said?'':' ('+fmtNum(fnum(g))+' г)');
}
/* "314 ккал · Б 38  Ж 18  В 0 · 2 шт (200 г)" — the portion as it would be logged. */
/* A macro the source did not give shows as a dash, never as 0. */
const macroTxt=(v,k,d)=>macroKnown(v)?fmtNum(fnum(v*k,d)):'—';
function foodLine(x,g,qty,unit){
  const k=g/100;
  return fmtNum(fnum(x.per.kcal*k))+' '+macroL('kcal')+' · '+
    macroL('p')+' '+macroTxt(x.per.p,k)+'  '+macroL('f')+' '+macroTxt(x.per.f,k)+'  '+macroL('c')+' '+macroTxt(x.per.c,k)+
    ' · '+amountText(g,qty,unit);
}
/* Every list on this sheet hands out indices into one array, so the inline
   handlers carry a number and never a name somebody typed. */
let FPICK=[];
function fpick(x){FPICK.push(x);return FPICK.length-1}
/* The shop's results pick from a list of their own. They are drawn when the
   answer arrives and stay on screen until the next one does, while the
   phone's own rows are drawn again on every letter and every redraw — a
   background one (renderBg from a sync) included — and that empties FPICK.
   Picked from the one list, a + on a shop row kept on screen then pointed at
   nothing, or at whichever food of the phone's own now had its number. Shop
   picks are numbered below zero: -1 is the first. */
let FPLIVE=[];
function fpickLive(x){FPLIVE.push(x);return-FPLIVE.length}
function fpickGet(i){return i<0?FPLIVE[-i-1]:FPICK[i]}
/* Adding food is a search, so it is the full-screen search — not a sheet
   that grew and shrank over the keyboard on every letter. screen-search.js
   says why. What is registered here is only what is particular to food. */
/* The field first (Ivan, 20 Dec: «я постійно тикаю на "Створити страву"
   замість того щоб знайти продукт. Пошук продуктів взагалі трохи як
   схований, заблюрений вгорі»; his pick of the pictures, variant C: «Сі
   давай»). It opens with the caret in it; the barcode, the commonest other
   way in, sits in the field's own slot; the rest is one quiet row under it,
   and making a dish is a choice inside Own, not a wide row to hit by mistake. */
/* The longer list of foods (data/foods-more.js) is fetched once, when Food or its search first opens, so the app starts
   without it; offline it comes from the service worker's store (LAZY in sw.js). Its words are indexed a few foods at a
   time between frames. A search already typed is answered again when it arrives; a failed fetch is tried again at the
   next opening. */
let FMLOAD=null;
function foodMoreLoad(){
  if(FMLOAD||FOOD_MORE.length)return FMLOAD;
  return FMLOAD=loadScript('js/data/foods-more.js').then(function(){
    foodMoreReady();
    (function warm(){if(foodMoreWarm(40))setTimeout(warm,30)})();
    const box=$('#slocal');
    if(box&&SEARCH_ID==='food'&&searchNow().trim())box.innerHTML=tr(SEARCHES.food.body(searchNow()));
  }).catch(function(){FMLOAD=null});
}
searchDef('food',{
  title:function(){return t('food.addTitle')},
  placeholder:function(){return t('food.searchPh')},
  focus:true,
  tool:[{icon:'scan',label:function(){return t('food.wayBarcode')},onclick:"scanSheet('barcode')"}],
  head:function(){
    return(voiceShown()&&!rcPicking()&&!rcpPicking()&&!sayPicking()?sayCard():'')+'<div class="fways">'+
      /* beside the label as well as in the field (Ivan, 22 Dec: «лишити сканер з пошуку і ще раз продублювати біля лейбл») */
      '<button type="button" onclick="scanSheet(\'barcode\')">'+icon('scan',18)+'<span>'+esc(t('food.wayBarcode'))+'</span></button>'+
      '<button type="button" onclick="scanSheet(\'label\')">'+icon('label',18)+'<span>'+esc(t('food.wayLabel'))+'</span></button>'+
      '<button type="button" onclick="codeSheet()">'+icon('edit',18)+'<span>'+esc(t('food.wayCode'))+'</span></button>'+
      '<button type="button" onclick="foodOwnSheet()">'+icon('plus',18)+'<span>'+esc(t('food.wayOwn'))+'</span></button></div>';
  },
  /* What this phone can answer with, at once: saved, recent, own foods and
     the base list, by brand and name in any order. */
  body:function(q){
    FPICK=[];foodMoreLoad();
    if(!String(q||'').trim())return foodHome();
    const mine=foodMatches(q,favList().concat(ST.food.recent||[],ST.food.custom||[]));
    const wet=rcDrinking()?foodMatches(q,drinkFoods()):[], wk={};wet.forEach(function(x){wk[foodKey(x)]=1});
    /* Twelve basics as before, then six of the longer list, or as many as make twelve (domain/food-base.js baseFind). */
    const all=baseFind(q).filter(function(x){return!wk[foodKey(x)]}), nb=Math.min(12,all.filter(function(x){return!x.more}).length);
    let lb=nb, lm=Math.max(6,12-nb);
    const base=all.filter(function(x){return x.more?lm-->0:lb-->0});
    FSUG=null;
    const ask=sayAskRow(q);
    if(!mine.length&&!base.length&&!wet.length&&String(q).trim().length>=3){
      /* two foods in one name: each of them, to be added one by one, and the whole dish by AI */
      const parts=foodApart(q,3);
      if(parts){const pk={};
        return ask+'<div class="sublabel">'+esc(t('food.secApart'))+'</div>'+foodRows([].concat.apply([],parts.map(function(p){return p.l})).filter(function(x){const k=foodKey(x);return!pk[k]&&(pk[k]=1)}),false)}
      /* Nothing matches as typed: what it most likely meant, instead of an
         empty page (domain/food.js foodSuggest). */
      const s=foodSuggest(q,favList().concat(ST.food.recent||[],ST.food.custom||[],FOOD_ALL));
      if(s.foods.length){FSUG=s;
        return'<div class="sublabel">'+esc(t('food.didYouMean'))+'</div>'+
          (s.fix?'<button type="button" class="k-chip fsugq" onclick="foodSugQ()">'+icon('search',14)+'<span>'+esc(s.fix)+'</span></button>':'')+
          foodRows(s.foods,false)+ask;}
      return ask;
    }
    return(wet.length?'<div class="sublabel">'+esc(t('food.secDrinks'))+'</div>'+foodRows(wet.slice(0,12),true):'')+
      (mine.length?'<div class="sublabel">'+esc(t('food.secYours'))+'</div>'+foodRows(mine.slice(0,8),true):'')+
      (base.length?'<div class="sublabel">'+esc(t('food.secBasic'))+'</div>'+foodRows(base,false):'')+ask;
  },
  /* the tray of picked basics (ui/basic-foods.js) */
  foot:function(){return bzTray()},
  live:function(q,show){
    if(q.trim().length<3){show('',true);return}
    if(typeof navigator!=='undefined'&&navigator.onLine===false){show(t('food.searchOffline'),true);return}
    /* The shop is asked what was meant, not the typo or the other keyboard
       (domain/food.js foodShopQuery). */
    foodOnline(foodShopQuery(q,favList().concat(ST.food.recent||[],ST.food.custom||[],FOOD_ALL)),function(list,info){
      if(!list.length&&info&&info.offDown){show(t(navigator.onLine===false?'food.searchOffline':'food.searchDown'),true);return}
      /* With suggestions on the page, an empty shop answer says nothing. */
      if(!list.length){show(FSUG?'':'У базі магазинів нічого. Спробуй інакше написати бренд чи назву, відскануй етикетку або додай свій продукт.',true);return}
      FPLIVE=[];show('<div class="sublabel">З магазинів · Open Food Facts</div>'+foodRows(list.slice(0,30),false,true),false);
    });
  }
});
let FSUG=null;
/* The corrected query, put in the field as if typed. */
function foodSugQ(){const i=$('#sq');if(!i||!FSUG||!FSUG.fix)return;i.value=FSUG.fix;searchTyped();searchGo()}
function addFoodSheet(){FRECO=null;openSearch('food')}
/* Own: a short choice, no typing — one product from its label, or a dish of
   several foods. Own dish is where "Create a dish" lives now. */
function foodOwnSheet(){
  sheet('<h3>'+esc(t('food.ownTitle'))+'</h3>'+uiList([
    uiRow({pic:uiPic('food'),label:esc(t('food.ownFood')),sub:esc(t('food.ownFoodSub')),raw:true,chev:true,onclick:'newFoodSheet()'}),
    uiRow({pic:uiPic('recipes'),label:esc(t('food.ownDish')),sub:esc(t('food.ownDishSub')),raw:true,chev:true,onclick:'openRecipe()'}),
    uiRow({pic:uiPic('glass'),label:esc(t('food.ownDrink')),sub:esc(t('food.ownDrinkSub')),raw:true,chev:true,onclick:'openDrink()'})]));
}
/* What a drink is mixed from, first in the search while one is being made: the coffees, teas and sodas of the
   caffeine list, each its own portion, then the base list's juices, milks and water, a 200 ml glass of each. */
const DRINK_BASE=['orange-j','apple-j','lemon-j','milk-32','milk-2','milk-1','milk-0','almondmilk','soymilk','water','cream-h'];
const DRINK_ML=200;
const rcDrinking=()=>RC.drink&&rcPicking();
function drinkFoods(){
  return CAF_DRINKS.map(function(d){
    const b=d.base?baseById(d.base):null;
    return b?Object.assign({},b,{g:d.g}):{name:cafDrinkName(d),per:d.per,liquid:true,g:d.g};
  }).concat(DRINK_BASE.map(function(k){const b=baseById(k);return b?Object.assign({},b,{g:Math.round(DRINK_ML*foodUnits(b)[0].g)}):null}).filter(Boolean));
}
/* The recents in the order they had when the search opened. Logging a food
   puts it first in ST.food.recent (domain addFood), and drawn in that order
   the row just added jumped to the top and every row above it moved down one
   under the finger — the next + landed on the wrong food (Ivan, 14 Dec: add
   several with + "без потреби скролити вниз кожен раз"). So while the search
   is open the rows stay where they were: each keeps its place with its
   current record (the portion just logged), and a food new to the list since
   comes after them. The next opening shows the new order. */
let FRECO=null;
function recentShown(){
  const rec=ST.food.recent||[];
  if(!FRECO)FRECO=rec.slice(0,25);
  const by={};rec.forEach(function(x){const k=foodKey(x);if(!(k in by))by[k]=x});
  const seen={};
  const out=FRECO.map(function(x){const k=foodKey(x);seen[k]=1;return by[k]||x});
  return out.concat(rec.filter(function(x){const k=foodKey(x);if(seen[k])return false;seen[k]=1;return true})).slice(0,Math.max(25,FRECO.length));
}
/* My dishes, folded to one line (Ivan, 22 Dec: «my dishes, це повинно бути прям
   по кліку лише»): a tap opens the person's dishes in place; with none saved the
   same tap goes to making one, with no words about how. Inside a dish being
   built it is left out — the dish is already open. */
const dishOpened=()=>viewOf('food.dishes','0')==='1';
function dishFold(){
  if(!dishList().length){openRecipe(null);return}
  viewSet('food.dishes',dishOpened()?'0':'1');haptic('light');render();
}
function dishBox(){
  if(rcPicking())return'';
  const list=dishList(), open=!!list.length&&dishOpened();
  return'<div class="card dfx dishx'+(open?' open':'')+'">'+
    '<button type="button" class="dfxhead" onclick="dishFold()"'+(list.length?' aria-expanded="'+open+'"':' aria-label="'+esc(t('food.myDishesNew'))+'"')+'>'+
      '<span class="dfxt"><b>'+esc(t('food.myDishes'))+'</b>'+(list.length?'<span class="dfxl">'+list.length+'</span>':'')+'</span>'+
      icon(list.length?(open?'up':'down'):'plus',18)+'</button>'+
    (open?foodRows(list.slice(0,25),true):'')+'</div>';
}
/* What the sheet shows before anything is typed. */
function foodHome(){
  const fav=favList(), rec=recentShown(), own=ST.food.custom||[];
  let h=rcDrinking()?'<div class="sublabel">'+esc(t('food.secDrinks'))+'</div>'+foodRows(drinkFoods(),true):'';
  if(fav.length){
    h+='<div class="sublabel">'+esc(t('food.favourites'))+'</div><div class="favrow">'+fav.slice(0,30).map(function(x){
      const i=fpick(x);
      return'<div class="favtile"><button class="favpic" onclick="pickFood('+i+')" aria-label="'+esc(x.name)+'">'+foodPic(x,56)+'</button>'+
        '<button class="favadd" onclick="quickFood('+i+')" aria-label="'+esc(tr('Додати'))+'">'+icon('plus',16,0,true)+'</button>'+
        '<span class="favnm">'+fName(x)+'</span></div>';
    }).join('')+'</div>';
  }
  h+=dfillBox();   // Fill the rest of the day, folded (ui/day-fill.js)
  h+=dishBox();
  /* The generic foods by group, as a slider of pictures (ui/basic-foods.js). */
  h+=bzBlock();
  if(rec.length)h+='<div class="sublabel">'+esc(t('food.secRecent'))+'</div>'+foodRows(rec,true);
  const mine=own.filter(function(x){return!isDish(x)});
  if(mine.length)h+='<div class="sublabel">'+esc(t('food.secOwnFoods'))+'</div>'+foodRows(mine.slice(0,25),true);
  return h;
}
/* One row per food: the picture, the name, the amount it would log, and a +.
   `last` says whether the amount is the one eaten last time, or the 100 g a
   food from a database is described in. */
function foodRows(list,last,live){
  return'<div class="flist">'+list.map(function(x){
    const i=live?fpickLive(x):fpick(x), g=last?lastPortion(x):100;
    return'<div class="frow"><button class="fmain" onclick="pickFood('+i+')">'+foodPic(x,40)+
      '<span class="grow"><span class="nm">'+fName(x)+'</span>'+
      '<span class="tiny dim num" style="display:block;margin-top:2px">'+foodLine(x,g,last?x.qty:null,last?x.unit:null)+'</span></span></button>'+
      '<button class="addic" onclick="quickFood('+i+')" aria-label="'+esc(tr('Додати'))+'">'+icon('plus',18,0,true)+'</button></div>';
  }).join('')+'</div>';
}
function pickFood(i){const x=fpickGet(i);if(x)openPortion(x)}
/* The + : logs the last amount now and stays on the sheet, so a meal of four
   things is four taps, not four trips through the food's page. */
function quickFood(i){
  const x=fpickGet(i); if(!x)return;
  if(rcpPicking()){rcpPicked(x);return}
  const g=lastPortion(x);
  if(rcPicking()){rcPut(x,g);return}
  /* A plate is started: the + puts the food on it, in its last amount, and nothing goes in yet. */
  bzMode();
  if(BZSEL.length){bzPut(bzItemOf(x,g,x.unit,x.qty));bzMark();haptic('light');return}
  const tip=logFood(Object.assign(foodCore(x),{name:typeof baseName==='function'?baseName(x):x.name,
    date:foodDay(),t:pickTime(),g:g,qty:x.qty,unit:x.unit,meal:'Прийом',mid:FMEAL}));
  /* On the search nothing is redrawn: the search shows no day, and the day is
     drawn when Back returns to it. A redraw here rebuilt the list, and that
     moved it (Ivan, 15 Dec: «при натисканні плюсика відкидає наверх»): the
     shop's results, fetched once per query, were gone and the list fell to
     its top; an own product or a favourite became a new recent row above the
     rows below it, which moved down one, so the next + logged the food above
     the one tapped. The toast is the confirmation, as before. */
  if(!$('#srch'))render();
  /* One signal at a time: the warning IS the confirmation that it was logged. */
  if(tip)junkSheet(tip);else addedToast(x.name,g);
}
/* Brand and product name, searched together. Open Food Facts' search service
   (search.openfoodfacts.org) indexes brand and name as separate fields and
   matches the query's words against both in any order, so "fjordland
   proteinbowl", "proteinbowl kylling" and "fjordland" alone all find the
   same packet — the old endpoint matched the name only and missed most brand
   searches. Products sold in Norway come first. If the new service does not
   answer, the old one is asked instead. */
/* OFF_FIELDS, offFood and usdaFood live in domain/food-sources.js. */
/* Ask Open Food Facts, and USDA for an English query. This only FETCHES —
   what is drawn and where it goes is the search screen's business, which is
   why it takes a callback instead of writing into an element it hopes is
   still there. The old version wrote straight into #fonline and checked the
   field's current text to decide whether its answer was still wanted; the
   screen does that now, once, for every kind of search.

   Open Food Facts' search service indexes brand and name as separate fields
   and matches the query's words against both in any order, so "fjordland
   proteinbowl", "proteinbowl kylling" and "fjordland" alone all find the
   same packet. Products sold in Norway come first. If the new service does
   not answer, the old endpoint is asked instead. */
/* How long a shop-database request may take before it counts as not
   answering. A let: the test shortens it. */
let FOOD_NET_MS=10000;
function offGet(url){
  const o=typeof AbortSignal!=='undefined'&&AbortSignal.timeout?{signal:AbortSignal.timeout(FOOD_NET_MS)}:{};
  return jsonFetch(url,o);
}
/* cb(list, {offDown}) — offDown: neither Open Food Facts endpoint answered
   (no connection, an error, or past FOOD_NET_MS). That is not the same as
   "nothing found", and the screen says which it was: an error turned into an
   empty list sent people to rewrite a query for a product that exists. */
function foodOnline(q,cb){
  let out=[], done=0, offDown=false;
  const want=/^[\x20-\x7e]+$/.test(q)?2:1;
  const hand=function(list){out=out.concat(list||[]);if(++done>=want)cb(out,{offDown:offDown})};
  const old=function(){
    return offGet('https://world.openfoodfacts.org/cgi/search.pl?search_terms='+encodeURIComponent(q)+
      '&search_simple=1&action=process&json=1&page_size=30&fields='+OFF_FIELDS+OFF_IMG_FIELDS)
      .then(function(j){return (j.products||[]).map(offFood).filter(Boolean)});
  };
  offGet('https://search.openfoodfacts.org/search?q='+encodeURIComponent(q)+'&page_size=30&fields='+OFF_FIELDS)
    .then(function(j){
      const hits=j.hits||[];
      if(!hits.length)return old();
      const no=hits.filter(h=>(h.countries_tags||[]).indexOf('en:norway')>=0);
      return no.concat(hits.filter(h=>no.indexOf(h)<0)).map(offFood).filter(Boolean);
    },old)
    .then(function(list){fixFetch(list);return list})
    .then(hand,function(){offDown=true;hand([])});
  /* USDA's generic foods are named in English, so an English query asks it
     too — "egg fried", "salmon cooked". A Ukrainian query has the base list.
     USDA failing alone is not reported: Open Food Facts is the shop database. */
  if(want===2)api('food/usda?q='+encodeURIComponent(q))
    .then(j=>hand((j.foods||[]).map(usdaFood).filter(Boolean)))
    .catch(()=>hand([]));
}
/* ---------- a food's page ----------
   MacroFactor's food screen, in this app's look: the four numbers for the
   amount chosen, with each macro's share of the energy; Save and To my
   foods; what this amount does to today's targets; then everything known
   about it, grouped — carbs, fats, amino acids, vitamins, minerals — each
   against its daily reference. The amount and unit sit at the bottom with
   the Add button, where the thumb is. */
let PF=null, PFU=null;
const FOOD_TAB_SRC={bls:'food.srcBls',ciqual:'food.srcCiqual',swiss:'food.srcSwiss'};
const SRC_N={off:'Open Food Facts',usda:'USDA FoodData Central',base:'Базовий продукт · USDA',custom:'Свій продукт',label:'З етикетки'};
/* One food and how much of it: a screen of its own (it takes typing), built
   from the kit — the amount and Add on the one bottom bar, which sits on the
   bottom edge and, with the keyboard up, on the keyboard. It was a sheet with
   a sticky footer that on an iPhone floated mid-screen on a grey slab. */
let PFST=null;
function openPortion(f){
  if(rcpPicking()){rcpPicked(f);return}   // chosen for a recipe's ingredient (ui/screen-recipes.js)
  f=dishNutOf(fixApply(f));   // a dish saved before its parts' nutrients were kept
  PF=f;
  /* What others agreed on for this product, if it is not known yet: the page
     is drawn again when it arrives, the way any answer from the network is. */
  fixFetch([f],function(){
    if(!PF||fixProduct(PF)!==fixProduct(f))return;
    const g=fixApply(PF); if(g===PF)return;
    PF=g;
    const top=NAV[NAV.length-1]; if(top&&top.screen==='portion'&&top.params)top.params.f=g;
    renderBg();
  });
  pfStart(f);
  if(SHEET)closeSheet();
  /* The food and the page's own choices (amount, unit, when) ride in the
     screen's entry, so the page can be drawn again after iOS has stopped the
     app: saveUI keeps the stack, and PFST is the same object the page edits,
     so what is kept is what is on screen when the page is hidden. Without
     them the page came back as a title over nothing (Ivan, 14 Dec: «Коли
     входжу в апку, у мене висить така хрінь»). */
  go('portion',{f:f,st:PFST});
  /* The pad comes up at once, on the amount, as the system keyboard did not. */
  setTimeout(function(){const q=$('#pf_q');if(q&&typeof padOpen==='function')padOpen(q)},0);
  /* A base row carries only sugars, fibre, saturates and sodium: the rest
     of the profile still comes from USDA. */
  if(baseNeedsProfile(f))pfDetails(f);
}
/* What the page starts from for a food: its units, and the amount, unit and
   time it opens on. */
function pfStart(f){
  const units=foodUnits(f);
  /* Start from the amount eaten last time, in the unit it was eaten in. */
  let u=units.findIndex(function(x){return x.n===f.unit});
  /* Never eaten before: a food counted in pieces or servings opens on one of
     them ("1 шт (велике)"), the way it is thought of; the rest on grams. */
  if(u<0&&!(+f.g>0))u=units.findIndex(function(x){return/^(шт|порція)/.test(x.n)});
  if(u<0&&!(+f.g>0)&&f.drink)u=units.findIndex(function(x){return x.n===DRINK_GLASS});
  if(u<0&&!(+f.g>0))u=units.findIndex(function(x){return x.n==='уся страва'});
  if(u<0)u=0;
  PFU=units;
  /* The first unit is the measure (г, or мл for a drink): the last amount, else 100. */
  const qty=u>0?(f.unit===units[u].n&&+f.qty>0?+f.qty:1):(f.unit===units[0].n&&+f.qty>0?+f.qty:Math.round(lastPortion(f)/units[0].g));
  /* When it is eaten: now, unless it was opened from a meal's own "+ Add"
     (that meal, chosen) or from an hour (that time, no meal). */
  const pt=pickTime();
  PFST={u:u,q:fnum(qty,2),t:pt!=null?pt:minsNow(),sug:true,mid:FMEAL||null,w:FMEAL?FMEAL:pt!=null?'time':'now'};
}
/* The page drawn after a restart: PF and PFST are gone with the old page,
   the screen's entry still has them. -> true when the page can be drawn. */
function pfRestore(){
  const top=NAV.length?NAV[NAV.length-1]:null, p=top&&top.screen==='portion'?top.params||{}:{};
  const f=p.f;
  if(!f||typeof f!=='object'||!f.per||typeof f.name!=='string')return false;
  PF=f;
  pfStart(f);
  const st=p.st;
  if(st&&typeof st==='object'&&(typeof st.q==='string'||typeof st.q==='number')&&+st.u>=0&&typeof st.t==='number'&&typeof st.w==='string'){
    st.u=Math.min(+st.u,PFU.length-1);
    PFST=st;
  }
  top.params.st=PFST;
  if(baseNeedsProfile(f))pfDetails(f);
  return true;
}
/* A stacked screen whose context did not survive a restart, from a record
   kept before the screen carried it in its entry: it is not drawn as a title
   over nothing. The levels that lead to it go too (the way the screen's own
   Save leaves them), and what is under them is drawn instead — the diary,
   or the dish the food was being picked for. */
function navDropDead(rx){
  while(NAV.length&&rx.test(NAV[NAV.length-1].screen))NAV.pop();
  /* render() has already named this draw after the screen dropped; one more
     draw puts its record of where the app is right. */
  setTimeout(function(){if(typeof renderBg==='function')renderBg()},0);
  return viewFor(NAV.length?NAV[NAV.length-1]:null,typeof onboardStep==='function'?onboardStep():null);
}
/* A food's page. What is decided here is the amount, so the amount and its
   unit lead, the result for that amount sits in one block under them, and
   Add stands in the bar at the bottom with the time it will be logged at.
   The day's targets are one quiet line — what is left after this — and the
   full composition stays folded until asked for. Favourite is the star in
   the header; anything else that can be done to the food is behind "…". */
/* The units of a food as chips sized to their own label, wrapping onto a
   second line rather than squeezing "упаковка (400 г)" into a third of the
   row. A unit whose name already says its weight gets no second weight. */
/* A unit's name as it is shown. A shop's serving comes as the shop wrote it,
   "порція (140g)": its weight is said the way this language says it —
   "порція (140 г)", "serving (140 g)" — never a Latin g in Ukrainian (Ivan,
   14 Dec, screenshot of the food page). The stored name is not touched: it is
   what entries are matched by. Like every name here it is still Ukrainian:
   the page's pass (or tr()) puts the word into English. */
function unitShown(n){
  const s=String(n==null?'':n), m=/^(.*?)\s*\((\d+(?:[.,]\d+)?)\s*(?:g|gr|grams?|gram|\u0433)\.?\)$/i.exec(s);
  if(!m)return s;
  return m[1]+' ('+fmtNum(+m[2].replace(',','.'))+' '+t('food.wrG')+')';
}
function unitChips(units,u,fn){
  return'<div class="k-chips fdunits" role="group" aria-label="'+esc(tr('Одиниця'))+'">'+units.map(function(x,i){
    return'<button type="button" class="k-chip'+(i===u?' on':'')+'" data-u="'+i+'" aria-pressed="'+(i===u)+'" onclick="'+fn+'('+i+')">'+esc(unitShown(x.n))+
      ((x.n==='г'||x.n==='мл'||/\d/.test(x.n))?'':' · <span class="num">'+fmtNum(fnum(x.g,1))+' г</span>')+'</button>'}).join('')+'</div>';
}
function unitChipsMark(i){
  document.querySelectorAll('.fdunits [data-u]').forEach(function(b){const on=+b.dataset.u===i;b.setAttribute('aria-pressed',String(on));b.classList.toggle('on',on)});
}
function viewPortion(){
  if((!PF||!PFST)&&!pfRestore())return navDropDead(/^(portion|search)$/);
  const f=PF, units=PFU, u=Math.min(PFST.u,units.length-1), g=(decNum(PFST.q)||0)*units[u].g;
  const picking=rcPicking();
  const right='<button type="button" class="iconbtn plain" id="pf_fav" aria-pressed="'+isFav(f)+'" aria-label="'+esc(t('food.toFavourites'))+'" onclick="pfFav()">'+icon('star',20)+'</button>'+
    (pfMenuItems().length?'<button type="button" class="iconbtn plain" id="pf_menu" aria-label="'+esc(t('food.more'))+'" onclick="pfMenu()">'+icon('more',20)+'</button>':'');
  const body='<div class="pfx">'+
    '<div class="phead">'+foodThumb(f,52)+'<div class="grow"><h2 class="pfname">'+fName(f)+'</h2>'+
      '<div class="tiny dim">'+esc(pfSource(f))+'</div></div></div>'+
    (picking?'':pfGroup())+pfTwinHtml(f)+
    '<div id="pf_body">'+pfBody(g)+'</div>'+
    '<details class="pfnut"'+(PFST&&PFST.nutShut?'':' open')+' ontoggle="pfNutToggle(this)"><summary>'+esc(t('food.fullComp'))+
      uiInfo({label:t('food.driInfo'),onclick:'event.stopPropagation();event.preventDefault();pfDriInfo()'})+'<span class="pfchev">'+icon('down',18)+'</span></summary><div id="pf_more">'+pfMore(g)+'</div></details>'+
    '</div>';
  /* One slim line at the thumb (Ivan, 14 Dec: «Надто багато всього», option
     A): the amount with its unit at the end — a tap on the unit opens the
     Unit sheet with every unit the food has, what that comes to in grams dim
     after the unit (Ivan picked V1, 14 Dec: «Гарно. Мені подобається все крім
     локації =?? Гр» → «Це крута реалізація, публікуй») — and Add. The time is the Time row's, up the page, so Add no
     longer repeats it. */
  const bar='<div class="pfbar pfslim grow"><div class="pfrow"><label class="fdamt grow">'+
      /* The app's own number pad (kit.js), not the system keyboard: no iOS
         shake, no tab bar under it, "/" for half a packet (Ivan, 7 Dec,
         after MacroFactor). Its Done adds, as the button does. */
      uiPadField({id:'pf_q',value:PFST.q,label:tr('Кількість'),oninput:'pfCalc()',sug:PFST.sug,max:8,attrs:' data-done="savePortion"'})+
      '<input type="hidden" id="pf_u" value="'+u+'">'+
      (units.length>1?'<button type="button" class="pfusfx" id="pf_ub" aria-haspopup="dialog" aria-label="'+esc(t('food.unitOf',{unit:tr(unitShown(units[u].n))}))+'" onclick="pfUnitSheet()">'+
        '<span id="pf_ul">'+esc(pfUnitShort(units[u].n))+'</span><span class="pfg num" id="pf_geq">'+esc(pfGeq(g))+'</span>'+icon('down',16)+'</button>'
       :'<span class="fdunit" id="pf_ul">'+esc(unitShown(units[u].n))+'</span>')+'</label>'+
    pfAddBtns(picking)+'</div></div>';
  return uiScreen({body:body,bar:bar,right:right});
}
/* Add, and the plate beside it (Ivan, 28 Dec). With nothing on the plate one food still goes in with one tap, Add, as
   before, and the bowl starts a plate; once a plate is started, the food goes onto it and Add is said there. */
function pfAddBtns(picking){
  if(picking)return uiBtn(t(RC.drink?'food.rcAddToDrink':'food.rcAddTo'),'savePortion()','primary',' id="pf_add"');
  bzMode();
  if(BZSEL.length)return uiBtn(t('food.plateToBtn'),'pfToPlate()','primary',' id="pf_plate"');
  return'<button type="button" class="iconbtn pfplate" id="pf_plate" aria-label="'+esc(t('food.plateToBtn'))+'" onclick="pfToPlate()">'+icon('bowl',24)+'</button>'+
    uiBtn(t('food.addMore'),'savePortion()','primary',' id="pf_add"');
}
/* Dry or cooked, raw or ready (domain/food-state.js): the other row of the list in the same amount, meal and time. */
function pfTwinHtml(f){const tw=foodTwin(f);return tw?twinHtml(tw,f.base,'pfTwinSet('):''}
function pfTwinSet(b){
  const x=baseById(b); if(!PF||!PFST||!x||PF.base===b)return;
  const was=PFU[Math.min(PFST.u,PFU.length-1)], us=foodUnits(x), i=us.findIndex(function(u){return u.n===was.n}), st=PFST;
  if(i<0)st.q=fnum((decNum(st.q)||0)*was.g,1);
  st.u=i<0?0:i;PF=x;PFU=us;PFST=st;
  const top=NAV[NAV.length-1];if(top&&top.screen==='portion'&&top.params){top.params.f=x;top.params.st=st}
  haptic('tap');render();
  if(baseNeedsProfile(x))pfDetails(x);
}
/* The food, in the amount on the page, onto the plate; back to the search for the next one. */
function pfToPlate(){
  const again=function(){const q=$('#pf_q');if(q&&typeof padOpen==='function')padOpen(q)};
  const g=pfGrams(); if(!(g>0)){toast(t('food.bzQty',{name:fName(PF)}));again();return}
  if(!foodAmountOk(g)){toast(pfOverText());again();return}
  const u=PFU[+(($('#pf_u')||{}).value)||0];
  bzMode();
  bzPut(bzItemOf(PF,g,u.n,decNum($('#pf_q').value)));
  PFST=null;
  while(NAV.length&&NAV[NAV.length-1].screen==='portion')NAV.pop();
  if(SHEET)closeSheet();
  if(NAV.length&&NAV[NAV.length-1].screen==='search')render();else openSearch('food');
  haptic('light');
  toast(t('food.plateOn',{n:BZSEL.length}),{kind:'ok'});
  /* The banner names the count of this moment; bzMark takes it away once the count moves on. */
  const isl=document.getElementById('island');if(isl)isl.dataset.plate=BZSEL.length;
}
/* The unit at the end of the amount: its name, without a weight it carries in
   brackets — the grams after it say the weight. */
function pfUnitShort(n){
  const s=unitShown(n), m=/^(.*?)\s*\(\d[^)]*\)$/.exec(s);
  return tr(m?m[1]:s);
}
/* "· 280 г" after the unit: what the amount comes to, for any unit that is not grams or millilitres. */
function pfGeq(g){
  const u=PFU&&PFST?PFU[Math.min(PFST.u,PFU.length-1)]:null;
  return!u||u.n==='г'||u.n==='мл'||!(g>0)?'':t('food.geqIn',{g:fmtNum(fnum(g))}); // cyr-ok the stored names of the gram and millilitre units (data, never shown)
}
/* Every unit the food has, the one in use ticked: a short choice, no typing. */
function pfUnitSheet(){
  if(!PFU||!PFST)return;
  if(typeof padClose==='function')padClose();
  sheet('<h3>'+esc(t('food.unitTitle'))+'</h3><div class="pfwsh">'+uiList(PFU.map(function(x,i){
    const on=i===PFST.u;
    return uiRow({cls:'pfwrow',raw:true,label:esc(tr(unitShown(x.n))),onclick:'pfUnitPick('+i+')',attr:'data-u="'+i+'" aria-pressed="'+on+'"',
      end:'<span class="pftick">'+(on?icon('check',18):'')+'</span>'})}))+'</div>');
}
function pfUnitPick(i){
  closeSheet();pfPickUnit(i);
  const q=$('#pf_q'); if(q&&typeof padOpen==='function')padOpen(q);
}
function pfSource(f){
  if(f.mvt)return t('food.srcMvt');
  if(f.ai&&!f.id)return t('food.srcAi');   // a dish or a food AI worked out (domain/food-guess.js), until the person saves it as their own
  if(FOOD_TAB_SRC[f.tab])return t(FOOD_TAB_SRC[f.tab]);
  if(f.rcp&&dishById(f.id))return t('recipes.srcOwn');
  if(f.rcp){const r=recipeById(f.rcp);return t(r&&r.cook>0?'recipes.srcRaw':'recipes.src')}
  return f.src==='recipe'?t(f.drink?'food.rcSrcDrink':'food.rcSrc'):tr(SRC_N[f.src]||(f.code?'Open Food Facts':'Свій продукт'));
}
/* ---------- when it was eaten (Ivan, 14 Dec: "по кліку на той час повинна
   бути вибірка. Чи на зараз, чи на якийсь інший час, чи у сніданок, вечерю,
   обід, чи та інший прийом") ----------
   Under the name, one grouped list: Time (what is chosen, a chevron) and Full
   composition. Time opens one sheet, When: Now, the day's meals each at its
   time, a new meal, and another time on the wheels in the same sheet. The
   choice lives in PFST until Add; nothing is written before. */
function pfGroup(){
  return'<div class="pfgrp">'+uiList([
    uiRow({cls:'pfwhen',onclick:'pfWhenSheet()',raw:true,chev:true,
      attr:'id="pf_t" aria-label="'+esc(t('food.when'))+'" aria-describedby="pf_tv" aria-haspopup="dialog"',
      pic:icon('clock',18),label:esc(t('food.when')),
      end:'<b class="k-value num" id="pf_tv">'+esc(pfWhenText())+'</b>'}),
    uiRow({cls:'pfwhen',onclick:'pfFullComp()',raw:true,chev:true,attr:'id="pf_fc"',
      pic:icon('note',18),label:esc(t('food.fullComp'))})])+'</div>';
}
/* The day's meals, and the time an entry put in one takes: its first
   entry's, else the meal's own — the rule moveFood follows (domain/food.js). */
function pfMeals(){return dayMeals(foodDay()).filter(function(m){return!m.none})}
function pfMealT(m){return m.items.length?m.items[0].t:m.t}
function pfWhenText(){
  if(!PFST)return'';
  const time=hmOf(PFST.t), ms=pfMeals();
  if(PFST.w==='now')return t('food.whenShown',{what:t('food.whenNow'),time:time});
  /* A meal chosen, or — for another time — the meal the diary will show it
     in (mealOfEntry, read only). */
  const id=PFST.w==='time'?mealOfEntry({t:PFST.t},ms):PFST.w;
  const m=ms.find(function(x){return x.id===id});
  return m?t('food.whenShown',{what:mealName(m),time:time}):time;
}
function pfWhenPaint(){
  const v=$('#pf_tv'); if(v)v.textContent=pfWhenText();
  /* the amount is what is left to say: the pad comes back on it */
  const q=$('#pf_q'); if(q&&typeof padOpen==='function')padOpen(q);
}
function pfWhenRow(id,label,time,on,o){
  o=o||{};
  return uiRow({cls:'pfwrow',onclick:o.onclick||'pfWhenPick(\''+esc(id)+'\')',raw:true,label:esc(label),value:time||'',pic:o.pic,chev:!!o.chev,
    attr:'data-w="'+esc(id)+'"'+(o.chev||o.pic?'':' aria-pressed="'+on+'"'),
    end:o.chev||o.pic?'':'<span class="pftick">'+(on?icon('check',18):'')+'</span>'});
}
function pfWhenSheet(){
  if(!PFST)return;
  const w=PFST.w;
  sheet('<h3>'+esc(t('food.whenTitle'))+'</h3>'+'<div class="pfwsh">'+uiStack(
    uiList([pfWhenRow('now',t('food.whenNow'),hmOf(minsNow()),w==='now')]),
    uiList(pfMeals().map(function(m){return pfWhenRow(m.id,mealName(m),hmOf(pfMealT(m)),w===m.id)}).concat(
      [pfWhenRow('new',t('food.mealNew'),'',false,{onclick:'mealEdit(null)',pic:uiPic('plus')})]),t('food.whenMeals')),
    uiList([pfWhenRow('time',t('food.whenOther'),w==='time'?hmOf(PFST.t):'',w==='time',{onclick:'pfWhenTime()',chev:true})]))+'</div>');
}
function pfWhenPick(id){
  if(!PFST)return;
  if(id==='now'){PFST.w='now';PFST.mid=null;PFST.t=minsNow()}
  else{const m=pfMeals().find(function(x){return x.id===id});if(!m)return;PFST.w=id;PFST.mid=id;PFST.t=pfMealT(m)}
  closeSheet();pfWhenPaint();
}
/* Another time: the same sheet, the house wheels, no keyboard. */
function pfWhenTime(){
  if(!PFST)return;
  const hh=Math.floor(PFST.t/60), mm=PFST.t%60;
  sheet('<button class="backlink" onclick="pfWhenSheet()">‹ '+esc(t('food.whenTitle'))+'</button>'+
    '<h3>'+esc(t('food.whenOther'))+'</h3>'+uiStack(
    '<div class="dtwheels"><div class="dtcols t"><div class="whband"></div>'+wheelHtml('pfw_h',DT_H,hh,dtPad)+'<span class="whsep">:</span>'+wheelHtml('pfw_m',DT_M,mm,dtPad)+'</div></div>',
    '<button type="button" class="btn block primary" id="pfw_done" onclick="pfWhenTimeDone()">'+esc(t('food.whenDone'))+'</button>'));
  wheelBind('pfw_h',function(){});wheelBind('pfw_m',function(){});
}
function pfWhenTimeDone(){
  if(!PFST)return;
  PFST.w='time';PFST.mid=null;PFST.t=Math.min(23,dtIdx('pfw_h'))*60+Math.min(59,dtIdx('pfw_m'));
  closeSheet();pfWhenPaint();
}
/* Full composition: the pad steps aside and the page goes to the section,
   opening it if it was folded on this visit — never folding it. */
function pfFullComp(){
  if(typeof padClose==='function')padClose();
  const d=document.querySelector('.pfnut'); if(!d)return;
  if(!d.open)d.open=true;
  d.scrollIntoView({block:'start'});
}
/* What else can be done to this food. A product from a shop's database
   whose numbers are wrong is corrected under its own code; one that turned
   out to be something else is read off its label again. Your own food is
   simply changed; a dish is changed, duplicated or deleted — while it is among my dishes: one opened from a recipe
   of the catalogue is not kept anywhere yet, so there is nothing to duplicate or delete, and changing it makes it mine. */
function pfMenuItems(){
  const f=PF; if(!f)return[];
  if(f.src==='recipe'&&!dishById(f.id))return[[t(f.drink?'food.drinkEdit':'food.dishEdit'),'pfEditDish()']];
  if(f.src==='recipe')return[[t(f.drink?'food.drinkEdit':'food.dishEdit'),'pfEditDish()'],[t('food.dishDup'),'pfDupDish()'],[t(f.drink?'food.drinkDelete':'food.dishDelete'),'pfDelDish()',1]];
  if(f.src==='custom'||f.src==='label')return[[t('food.foodChange'),'pfFix()']];
  if(f.code)return[[t('food.wrongNumbers'),'pfFix()'],[t('food.otherProduct'),'pfOther()']];
  return[];
}
function pfMenu(){
  const it=pfMenuItems(); if(!it.length)return;
  sheet('<h3>'+fName(PF)+'</h3>'+uiStack.apply(null,it.map(function(x){
    return'<button type="button" class="btn block'+(x[2]?' danger':'')+'" onclick="closeSheet();'+x[1]+'">'+esc(x[0])+'</button>'})));
}
function pfEditDish(){if(PF)openRecipe(PF)}
function pfDupDish(){
  if(PF&&!PF.drink&&proDoor('recipes'))return;
  const d=PF&&dupDish(PF.id,t('food.dishCopyName',{name:PF.name}));
  if(d){NAV.pop();openPortion(d);toast(t('food.dishDuped'),{kind:'ok'})}
}
function pfDelDish(){
  if(!PF)return;
  const id=PF.id, name=PF.name, ph=PF.ph;
  confirmSheet(t(PF.drink?'food.drinkDelete':'food.dishDelete'),t('food.dishDelBody',{name:name}),'Видалити',function(){
    if(delDish(id)){if(ph)photoDel('dish:'+id);PF=null;PFST=null;rcpOwnGone(id);back();toast(t('food.dishDeleted'),{kind:'info',icon:'trash'})}
  });
}
/* "Save as a dish" under an hour of the diary: what was eaten then, with
   its weights, becomes a new dish to name. */
function dishFromHour(d,hour,mid){
  const b=(hourBlocks(d).by[hour]||[]).find(function(x){return mid==null||x.mid===mid}), items=b?b.items:[];
  if(!items.length||proDoor('recipes'))return;
  RC={key:null,id:null,name:'',w:'',s:'1',dirty:true,
    items:items.map(function(e){return rcItem(e,e.g)})};
  if(SHEET)closeSheet();
  rcGo();
  uiFormDraft(rcDraftId(),'#rc_form');
}
/* "Save the meal as a dish": what was eaten in it, with its weights,
   becomes a new dish to name. */
function dishFromMeal(d,mid){
  const g=dayMeals(d).find(function(x){return x.id===mid});
  if(!g||!g.items.length||proDoor('recipes'))return;
  RC={key:null,id:null,name:g.name||'',w:'',s:'1',dirty:true,
    items:g.items.map(function(e){return rcItem(e,e.g)})};
  if(SHEET)closeSheet();
  rcGo();
  uiFormDraft(rcDraftId(),'#rc_form');
}
function pfFix(){if(PF)newFoodSheet(Object.assign(foodCore(PF),{name:typeof baseName==='function'?baseName(PF):PF.name,fixOf:!fixOwn(PF)&&!!fixProduct(PF)}))}
function pfOther(){if(PF&&PF.code)scanSheet('label',{code:PF.code})}
/* Grams for what is in the amount box now. */
function pfGrams(){
  const q=decNum(($('#pf_q')||{}).value), u=PFU[+(($('#pf_u')||{}).value)||0]||PFU[0];
  return (q>0?q:0)*u.g;
}
/* The result for the amount in the box: energy large, the three macros in
   grams beside it, and under them ONE bar — how this food's energy splits
   between protein, fat and carbohydrate (4, 9 and 4 kcal a gram) — in the
   macro colours the day's summary uses. Then one line on the day: what is
   left of the target once this is in. */
function pfBody(g){
  /* Past the limit nothing is worked out: 553 300 kcal on screen is a number
     nobody ate, and the line above the block says what to fix. */
  const over=g>FOOD_MAX_G; if(over)g=0;
  const f=PF, k=g/100, kc=f.per.kcal*k, p=macroOr0(f.per.p)*k, fa=macroOr0(f.per.f)*k, c=macroOr0(f.per.c)*k;
  /* Shares of the energy only when all three are known: with one missing
     the other two would be shown as a bigger part than they are. */
  const all=macroKnown(f.per.p)&&macroKnown(f.per.f)&&macroKnown(f.per.c);
  /* The split is the food's own, the same at any amount, so it is worked out
     per 100 g: the bar stays put while the amount is typed, emptied, or
     past the limit (Ivan's page shook while he typed). */
  const P=f.per, e=all?4*P.p+9*P.f+4*P.c:0;
  const sh=all&&e>0?{p:Math.round(400*P.p/e),f:Math.round(900*P.f/e),c:Math.round(400*P.c/e)}:null;
  const dash=function(x){return over?'—':x};
  /* --n: how many characters wide the figure is (a unit counts half, it is
     drawn at half size), so the CSS fits it in its column at any phone
     width instead of cutting it: "1825" on an SE was "18…". */
  const col=function(v,l,cls,unit){
    return'<div class="fdn'+(cls?' m-'+cls:'')+'"><b class="num" style="--n:'+(String(v).length+(unit&&v!=='—'?(1+unit.length)/2:0))+'">'+v+
      (unit&&v!=='—'?'<small> '+esc(tr(unit))+'</small>':'')+'</b><span>'+(cls?'<i class="mdot" aria-hidden="true"></i>':'')+esc(tr(l))+'</span></div>';
  };
  let h='<div class="pfsum'+(over?' dim':'')+'">'+
      '<div class="pfkc">'+col(dash(fmtNum(fnum(kc))),t('food.kcalWord'),'','')+'</div>'+
      '<div class="fdnums">'+col(dash(macroTxt(f.per.p,k,1)),'Білок','p','г')+col(dash(macroTxt(f.per.f,k,1)),'Жири','f','г')+col(dash(macroTxt(f.per.c,k,1)),'Вуглеводи','c','г')+'</div>'+
      (sh?'<div class="pfratio" id="pf_ratio" role="img" aria-label="'+esc(t('food.ratioSaid',{p:sh.p,f:sh.f,c:sh.c}))+'">'+
          '<i class="m-p" style="flex:'+sh.p+'"></i><i class="m-f" style="flex:'+sh.f+'"></i><i class="m-c" style="flex:'+sh.c+'"></i></div>'+
        '<p class="tiny dim pfratiol" aria-hidden="true">'+esc(t('food.ratioSaid',{p:sh.p,f:sh.f,c:sh.c}))+'</p>':'')+
      (all?'':'<p class="tiny muted" id="pf_gap">'+esc(t('food.macroUnknown'))+'</p>')+
      fixSharedLine(f)+
      (f.chk?'<p class="tiny" id="pf_chk" style="color:var(--warn)">'+esc(t('food.doubtful',{by:fmtNum(f.chk.by),was:fmtNum(f.chk.was)}))+'</p>':'')+
    '</div>';
  /* The day, said once and quietly. No targets yet: why, and what makes them. */
  const d=foodDay(), tg=dayTargets(d);   // not `t`: that is the text function
  /* Past the limit, what to fix takes the place of the day's line — the same
     slot, so nothing above or below it moves. */
  if(over)return h+'<div class="pfday" id="pf_day"><p class="tiny" id="pf_over" role="alert">'+esc(pfOverText())+'</p></div>';
  if(!(+tg.kcal>0))return h+'<div class="pfday" id="pf_day"><p class="tiny muted" id="pf_notarget">'+esc(t('food.dayLater'))+'</p></div>';
  const eaten=+dayTotals(d).kcal||0, after=eaten+(over?0:kc), left=Math.round(+tg.kcal-after);
  const w=function(x){return Math.max(0,Math.min(100,x/+tg.kcal*100)).toFixed(1)+'%'};
  h+='<div class="pfday" id="pf_day">'+
    '<div class="pfdaybar" aria-hidden="true"><i class="was" style="width:'+w(eaten)+'"></i><i class="now" style="width:'+w(Math.min(after,+tg.kcal)-Math.min(eaten,+tg.kcal))+'"></i></div>'+
    '<p class="tiny" id="pf_left">'+esc(left>=0?t('food.leftAfter',{kcal:fmtNum(left)}):t('food.overAfter',{kcal:fmtNum(-left)}))+'</p></div>';
  return h;
}
/* Under the strip on a day still to come: what can and cannot happen there.
   Its own function because viewFood keeps the day's totals in a local `t`. */
function dayAheadNote(d){
  return foodDayAhead(d)?'<p class="tiny muted" id="day_ahead" style="margin:8px 2px 0">'+esc(t('food.dayAhead'))+'</p>':'';
}
/* The day's totals add only what is known. When some entries lack a macro,
   say so beside the totals, with how many — the sum is short by those. */
function dayGapNote(d){
  const g=foodGaps(dayFood(d));
  return g.n?'<p class="tiny muted" id="food_gap" style="margin-top:8px">'+esc(t('food.dayGaps',{n:g.n}))+'</p>':'';
}
/* The detailed rows for this amount. A row appears only when the source
   gave the nutrient; a group with nothing in it is left out. */
function pfMore(g){
  const n=PF.nut||{}, k=g/100;
  if(!Object.keys(n).length)
    return PF.src==='base'||PF.q||PF.fdc?'<p class="tiny muted" id="pf_wait" style="margin-top:16px">'+uiWaitIn('Завантажую повний склад з USDA…')+'</p>'
      :'<p class="tiny muted" style="margin-top:16px">Детального складу для цього продукту немає: на упаковці тільки калорії й БЖВ.</p>';
  const dt=dayTargets(foodDay()), ctx={kcal:+dt.kcal||0,fib:+dt.fib||0,kg:pfKg(),female:pfFemale(),age:(typeof ageNow==='function'?ageNow():null)};   // fib: the day's fibre target is the reference (audit N11)
  /* the three macro groups in the macro colours (decision M1); vitamins, minerals and the rest keep theirs */
  const GC={carb:'var(--macro-carbs)',fat:'var(--macro-fat)',amino:'var(--macro-protein)'};
  GC.vit='var(--violet,#a78bfa)';GC.min='var(--pink,#f472b6)';GC.other='var(--hi)';
  let h='', some=false;
  NUT_GROUPS.forEach(function(gr){
    const rows=NUTRIENTS.filter(function(d){return d.grp===gr[0]&&n[d.k]!=null});
    if(!rows.length)return;
    h+='<div class="sectitle" style="margin-top:22px">'+esc(gr[1])+'</div>';
    rows.forEach(function(d){
      const v=n[d.k]*k, ref=nutRef(d,ctx), pct=ref?v/ref:null;
      const dp=v<10?1:0, part=(PF.nutGap||[]).indexOf(d.k)>=0; if(part)some=true;
      h+='<div class="nutrow"><div class="spread"><span>'+esc(nutName(d))+'</span>'+
        '<span class="num tiny">'+(part?'≥ ':'')+fmtNum(fnum(v,dp))+(ref?' / '+fmtNum(fnum(ref,ref<10?1:0)):'')+' '+esc(tr(d.u==='mcg'?'мкг':d.u==='mg'?'мг':'г'))+'</span>'+
        '<span class="num tiny dim nutpct">'+(pct==null?esc(tr('без норми')):Math.round(pct*100)+'%')+'</span></div>'+
        (ref?'<span class="nutbar"><i style="width:'+Math.min(100,pct*100)+'%;background:'+GC[gr[0]]+'"></i></span>':'')+'</div>';
    });
  });
  /* a sum some part of the dish gave no figure for is the least there is, and says so */
  return(some?'<p class="tiny muted" id="pf_part" style="margin-top:16px">'+esc(t('food.nutPart'))+'</p>':'')+h;
}
/* Ivan, 14 Dec: "Має бути відкритим по дефолту завжди" — the full composition
   opens with the food every time. Folding it lasts for this visit only (PFST
   is made anew when a food opens) and is never stored. */
function pfNutToggle(d){if(PFST)PFST.nutShut=!d.open}
/* The fine print under the list, behind the (i) on the section title. */
function pfDriInfo(){
  if(typeof padClose==='function')padClose();
  sheet('<h3>'+esc(t('food.driTitle'))+'</h3><p class="dim">'+esc(t('food.driBody'))+'</p>');
}
function pfKg(){try{return trendAt(trendSeries(30),today())||null}catch(e){return null}}
/* Sex is stored as 'm' or 'f' — store.js has SEX() for exactly this, and
   returns '' for anything that is not one of the two. This compared against
   'female', which nothing ever writes, so every woman was shown the male
   daily references: more iron than she needs by a third, and the wrong
   figure wherever else the sexes differ. */
function pfFemale(){try{return SEX()==='f'}catch(e){return false}}
/* A base or USDA food without its profile yet: one call, then it is kept on
   the food, so logging it carries the profile into recents. */
function pfDetails(f){
  const done=function(m,units){
    if(PF!==f)return;
    f.nut=m.nut;
    if(units&&units.length&&!(f.units&&f.units.length))f.units=units;
    const box=$('#pf_more'); if(box)box.innerHTML=tr(pfMore(pfGrams()));
  };
  const fail=function(){const w=$('#pf_wait');if(w)w.textContent=tr('USDA зараз не відповідає — детальний склад зʼявиться пізніше.')};
  if(f.fdc){api('food/usda/'+f.fdc).then(function(j){done(nutFromFDC((j.nut||[]).map(x=>({nutrientNumber:x.n,value:x.v}))),j.units)}).catch(fail);return}
  if(f.q){api('food/usda?q='+encodeURIComponent(f.q)).then(function(j){
    const list=j.foods||[], want=f.q.toLowerCase();
    const hit=list.find(function(x){return String(x.name).toLowerCase()===want})||list[0];
    if(!hit){fail();return}
    done(nutFromFDC((hit.nut||[]).map(x=>({nutrientNumber:x.n,value:x.v}))));
  }).catch(fail)}
}
/* Said in the unit the box is in: "up to 5000 g", or "up to 25 pieces" when
   a piece weighs 200 g. */
function pfOverText(us,i){
  us=us||PFU;
  const u=us[i!=null?i:+(($('#pf_u')||{}).value)||(PFST?PFST.u:0)]||us[0];
  const max=Math.floor(FOOD_MAX_G/u.g*10)/10;
  return t('food.tooMuch',{max:fmtNum(max)+' '+tr(u.n)});
}
function pfCalc(){
  const q=$('#pf_q'); if(PFST&&q){PFST.q=q.value;PFST.sug=false}
  const g=pfGrams();
  const b=$('#pf_body'); if(b)b.innerHTML=tr(pfBody(g));
  const m=$('#pf_more'); if(m)m.innerHTML=tr(pfMore(g));
  const e=$('#pf_geq'); if(e)e.textContent=pfGeq(g);
}
/* Switching unit keeps the amount meaningful: 150 g → 1 portion, not 150 portions. */
function pfPickUnit(i){
  const h=$('#pf_u'); if(!h||!PFU[i])return; h.value=i; if(PFST)PFST.u=i;
  unitChipsMark(i);
  /* Through tr() like the rest of the page: textContent skips the render
     pass, so switching back to grams showed "г" in an English page. */
  const b=$('#pf_ub'), l=$('#pf_ul');
  if(l)l.textContent=b?pfUnitShort(PFU[i].n):tr(unitShown(PFU[i].n));
  if(b)b.setAttribute('aria-label',t('food.unitOf',{unit:tr(unitShown(PFU[i].n))}));
  pfUnit();
}
function pfUnit(){
  const u=PFU[+(($('#pf_u')||{}).value)||0]; const q=$('#pf_q');
  if(q){q.value=(u.n==='г'||u.n==='мл')?'100':'1';if(typeof PADEL!=='undefined'&&PADEL===q)PADFRESH=true}
  pfCalc();
}
function pfFav(){
  if(!PF)return;
  const on=toggleFav(Object.assign({},PF,{g:pfGrams()||PF.g||null}));
  const b=$('#pf_fav'); if(b)b.setAttribute('aria-pressed',String(on));
  toast(t(on?'food.favAdded':'food.favRemoved'),{kind:'ok'});
}
function savePortion(){
  /* Refused: the pad's Done has already put the pad away, so it comes back
     on the amount — the fix is typed there, not hunted for. */
  const again=function(){const q=$('#pf_q');if(q&&typeof padOpen==='function')padOpen(q)};
  const g=pfGrams(); if(!(g>0)){toast('Вкажи кількість');again();return}
  if(!foodAmountOk(g)){toast(pfOverText());again();return}
  const ui=+(($('#pf_u')||{}).value)||0, u=PFU[ui];
  if(rcPicking()){rcPut(PF,g);return}
  const tip=logFood(Object.assign(foodCore(PF),{name:typeof baseName==='function'?baseName(PF):PF.name,
    date:foodDay(),t:PFST&&PFST.t!=null?PFST.t:pickTime(),g:Math.round(g*10)/10,qty:decNum($('#pf_q').value),unit:u.n,meal:'Прийом',mid:PFST?PFST.mid:FMEAL}));
  /* Back to the day the food went into: leave the portion and the search. */
  PFST=null;
  while(NAV.length&&/^(portion|search)$/.test(NAV[NAV.length-1].screen))NAV.pop();
  if(SHEET)closeSheet();
  render();
  if(tip)junkSheet(tip);else addedToast((LASTADD||{}).name||PF.name,g);
}
/* ---------- changing a diary entry ----------
   A screen of its own (it takes typing): the amount in any unit the food has,
   the day, the time. Save shows only once something differs from what the
   entry says; Copy files the same food again under the day and time in the
   form. Both go through domain/food.js, which stamps the decision. */
const hmOf=m=>typeof m==='number'&&isFinite(m)?String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'):'';
const minOf=v=>{const m=/^(\d{1,2}):(\d{2})$/.exec(String(v||''));return m?+m[1]*60+ +m[2]:null};
function entryFood(e){
  const k=foodKey(e), f=ST.food||{};
  for(const l of [f.custom,f.fav,f.recent]){const x=(l||[]).find(function(y){return foodKey(y)===k});if(x)return x}
  return e;
}
function entryUnits(e){
  const u=foodUnits(Object.assign({},entryFood(e),{name:e.name}));
  if(e.unit&&+e.qty>0&&!u.some(function(x){return x.n===e.unit}))u.push({n:String(e.unit),g:e.g/e.qty});
  return u;
}
let FEU=[];
function editEntry(id){
  if(!foodEntry(id))return;
  go('foodedit',{id:id});
  feBack(id);
}
function viewFoodEdit(p){
  if(p&&p.fix)return viewFoodFix(p);
  const e=foodEntry(p&&p.id);
  if(!e)return uiScreen({title:t('food.entryEdit'),body:''});
  const units=FEU=entryUnits(e);
  const ui=Math.max(0,units.findIndex(function(x){return x.n===e.unit}));
  const qty=e.unit&&+e.qty>0?e.qty:e.g/units[ui].g;
  const parts=entryParts(e);
  const dk=delKey('','',function(){const back=rmFood(safeId(e.id));goBackFromEntry();return back},t('food.entryRemoved'));
  const body=uiStack(
    '<div class="phead">'+foodPic(e,52)+'<div class="grow"><h3 style="margin:0">'+usr(e.name)+'</h3></div></div>',
    fdPadField('fe_q',t('food.entryAmount'),fnum(qty,2),'feCalc();uiDirty(this)'),
    '<input type="hidden" id="fe_u" value="'+ui+'">'+
    (units.length>1?unitChips(units,ui,'fePickUnit'):''),
    '<div class="num fetot" id="fe_tot" role="status"></div>',
    parts?'<input type="text" hidden id="fe_parts" tabindex="-1" aria-hidden="true" value="'+esc(JSON.stringify(parts))+'"><div id="fe_in">'+fePartsHtml(parts)+'</div>':'',
    uiField({id:'fe_d',type:'date',label:t('food.entryDay'),value:e.date,oninput:'uiDirty(this)'}),
    uiField({id:'fe_t',type:'time',label:t('food.entryTime'),value:hmOf(e.t),oninput:'uiDirty(this)'}),
    /* Which meal it is in — the drag, said with buttons. */
    feMeals(e));
  const bar=uiBtn(t('food.entryCopy'),'feCopy()','')+uiBtn(t('food.entrySave'),'feSave()','primary k-idle',' data-save');
  return uiScreen({title:t('food.entryEdit'),body:body,bar:bar,right:'<button class="iconbtn del" aria-label="'+esc(tr('Видалити'))+'" onclick="askDel(\''+dk+'\')">'+icon('trash',18)+'</button>'});
}
/* ---------- what a dish AI took apart is made of, put right after it was added ----------
   (Ivan, 31 Dec 2026.) #fe_parts holds the parts as they stand, so the form's draft keeps them too; the whole weight in
   the field above scales them, and a part changed changes the whole. Nothing is written before Save. */
const feParts=()=>{const h=$('#fe_parts');if(!h)return null;try{return JSON.parse(h.value)}catch(e){return null}};
/* As the entry had them, untouched: saving a new day or time then counts nothing again. */
const fePartsMoved=()=>{const h=$('#fe_parts');return!!h&&h.value!==h.defaultValue};
function fePartsHtml(l){
  const w=l.reduce(function(a,p){return a+ +p.g},0)||1, b=function(p,j,d,k,ic){return'<button type="button" aria-label="'+esc(t(k,{name:p.name}))+'" onclick="fePartStep('+j+','+d+')">'+icon(ic,18)+'</button>'};
  return'<div class="k-field"><span class="k-flabel">'+esc(t('food.partsT'))+'</span><div class="feparts"><ul class="syparts">'+l.map(function(p,j){
    return'<li><span class="sytx"><span class="sypn">'+usr(p.name)+'</span><span class="sysub num">'+esc(t('say.part',{pct:Math.round(p.g/w*100),kcal:t('food.kcalN',{n:fmtNum(Math.round(macroOr0(p.per.kcal)*p.g/100))})}))+'</span></span>'+
      b(p,j,-1,'say.partLess','minus')+'<output class="num">'+esc(fmtNum(fnum(p.g))+' '+t('food.wrG'))+'</output>'+b(p,j,1,'say.partMore','plus')+'</li>'}).join('')+'</ul>'+
    '<button type="button" class="tlmore fepadd" onclick="fePartAdd()">'+icon('plus',16)+' '+esc(t('food.partsAdd'))+'</button></div></div>';
}
/* The parts at the weight the field says. */
function fePartsNow(){const r=feRead(), l=feParts();return r&&l?partsAt(l,r.g>0?r.g:r.e.g):l}
function fePartsPut(l){
  const h=$('#fe_parts'), q=$('#fe_q'), u=$('#fe_u'); if(!h||!q)return;
  h.value=JSON.stringify(l);
  const i=Math.max(0,FEU.findIndex(function(x){return x.g===1}));u.value=i;unitChipsMark(i);
  q.value=fnum(l.reduce(function(a,p){return a+ +p.g},0),1);
  $('#fe_in').innerHTML=tr(fePartsHtml(l));feCalc();uiDirty(q);uiFormKeep();
}
function fePartStep(j,d){
  const l=fePartsNow(), p=l&&l[j]; if(!p)return;
  const st=p.g<10||d<0&&p.g===10?1:p.g<50||d<0&&p.g===50?5:10, g=Math.max(0,Math.round((p.g+d*st)/st)*st);
  if(!g&&l.length<2||g>FOOD_MAX_G)return;
  if(g)p.g=g;else l.splice(j,1);
  haptic('tap');fePartsPut(l);
}
/* Another ingredient, from the search as it is: the form waits in its draft under it. */
function fePartAdd(){
  const r=feRead(), l=fePartsNow(); if(!r||!l)return;
  fePartsPut(l);SEARCHQ.food='';FRECO=null;openSearch('food',{fe:r.e.id});
}
function fePicking(){const n=NAV.length, a=NAV[n-1], b=NAV[n-2];return!!(a&&b&&a.screen==='search'&&a.params&&a.params.fe!=null&&b.screen==='foodedit')}
/* A new ingredient with no usual amount starts here and is stepped from there; an oil or a butter from less. */
const fePartG=x=>+x.g>0?+x.g:x.per&&x.per.kcal>600?10:50;
function fePicked(f){
  const id=NAV[NAV.length-1].params.fe;
  if(SHEET)closeSheet();
  NAV.pop();render();feBack(id);
  const l=feParts(), x=foodCore(fixApply(f)); if(!l||!x.per)return;
  l.push({name:typeof baseName==='function'?baseName(f):f.name,g:fePartG(f),per:x.per,nut:x.nut,base:x.base});
  fePartsPut(l);
}
/* The form drawn again takes what waits in its draft, the parts' rows too. */
function feBack(id){
  uiFormDraft('fe:'+id,'.k-screen');
  const l=feParts(), h=$('#fe_u'); if(h)unitChipsMark(+h.value||0);
  if(l)$('#fe_in').innerHTML=tr(fePartsHtml(fePartsNow()));
  feCalc();
}
function feMeals(e){
  const ms=foodMeals(e.date), cur=mealOfEntry(e,ms);
  return'<div class="k-field"><span class="k-flabel">'+esc(t('food.entryMeal'))+'</span>'+
    '<input type="text" hidden id="fe_m" tabindex="-1" aria-hidden="true" value="'+esc(cur||'')+'"><div class="fmempty" role="group" aria-label="'+esc(t('food.entryMeal'))+'">'+ms.map(function(m){
      return'<button type="button" class="pill'+(m.id===cur?' acc':'')+'" data-m="'+esc(m.id)+'" aria-pressed="'+(m.id===cur)+'" onclick="fePickMeal(this)">'+esc(mealName(m))+'</button>'}).join('')+'</div></div>';
}
function fePickMeal(b){
  const h=$('#fe_m'); if(!h)return; h.value=b.dataset.m;
  document.querySelectorAll('[data-m]').forEach(function(x){const on=x===b;x.classList.toggle('acc',on);x.setAttribute('aria-pressed',String(on))});
  uiDirty(h);
}
function goBackFromEntry(){while(NAV.length&&NAV[NAV.length-1].screen==='foodedit')NAV.pop();render()}
/* What the form says, as a patch (null while the amount is not one). */
function feRead(){
  const q=decNum(($('#fe_q')||{}).value), u=FEU[+(($('#fe_u')||{}).value)||0]||FEU[0];
  const e=foodEntry((NAV[NAV.length-1]||{}).params&&NAV[NAV.length-1].params.id);
  if(!e||!u)return null;
  return{e:e,g:(q>0?q:0)*u.g,qty:q,unit:u.n,date:($('#fe_d')||{}).value,t:minOf(($('#fe_t')||{}).value),mid:($('#fe_m')||{}).value||null};
}
function feCalc(){
  const r=feRead(), el=$('#fe_tot'); if(!r||!el)return;
  const l=fePartsMoved()&&r.g>0?partsAt(feParts(),r.g):null;
  el.textContent=foodAmountOk(r.g)?t('food.entryTotal',{g:fmtNum(fnum(r.g)),kcal:fmtNum(fnum(l?l.reduce(function(a,p){return a+macroOr0(p.per.kcal)*p.g/100},0):r.e.per.kcal*r.g/100))}):'';
}
function fePickUnit(i){
  const h=$('#fe_u'), q=$('#fe_q'); if(!h||!FEU[i]||!q)return;
  const was=FEU[+h.value]||FEU[0], g=(decNum(q.value)||0)*was.g;
  h.value=i;
  unitChipsMark(i);
  q.value=fnum(g>0?g/FEU[i].g:1,2);
  feCalc();uiDirty(q);
}
function feGo(fn){
  const r=feRead(); if(!r)return;
  if(!foodAmountOk(r.g)){toast(r.g>0?pfOverText(FEU,+(($('#fe_u')||{}).value)||0):t('food.entryAmount'));return}
  if(!/^\d{4}-\d{2}-\d{2}$/.test(r.date||'')||r.date>dayMax()){toast(t('food.entryDay'));return}
  const o={g:r.g,qty:r.qty,unit:r.unit,date:r.date,t:r.t,mid:r.mid};
  if(fePartsMoved())o.parts=feParts();
  const e=fn(r.e.id,o); if(!e)return;
  uiFormDone('fe:'+r.e.id);
  FDAY=r.date===today()?null:r.date;
  goBackFromEntry();
  return e;
}
function feSave(){feGo(editFood)}
function feCopy(){
  const e=feGo(copyFood);
  if(e)toast(t('food.entryCopied',{date:e.date===today()?t('food.today'):e.date}),{kind:'ok'});
}
if(typeof uiFormDef==='function')uiFormDef('fe',{title:'Змінити запис',open:function(f,id){const k=String(id||'').slice(3);if(k&&foodEntry(k))editEntry(k);else formDraftDrop(id)}});

/* ---------- completing a food the source left numbers out of ----------
   «Доповнити продукт» on a day with gaps used to open the entry's editor,
   which changes only the amount, day and time: the missing protein, carbs or
   fat could not be typed anywhere. It opens this instead — the food's numbers
   per 100 g, the known ones filled in, the missing ones marked. Saved, the
   numbers become the person's own copy of the food (ST.food.custom, found
   first by its code next time) and the entry carries them. Nothing is shared.
   A screen of its own, not a popup, because it takes typing. It rides the
   'foodedit' route with fix:1, so Back returns to the day it came from. */
const FC_KEYS=[['kcal','fc_k'],['p','fc_p'],['c','fc_c'],['f','fc_f']];
function foodFixOpen(id){
  if(!foodEntry(id))return;
  go('foodedit',{id:id,fix:1});
  uiFormDraft('fc:'+id,'.k-screen');
}
function viewFoodFix(p){
  const e=foodEntry(p&&p.id);
  if(!e)return uiScreen({title:t('food.cleanFix'),body:''});
  const per=e.per||{};
  /* In the reader's own way of writing a number (1,9 in Ukrainian), as the
     person types it: fnum alone gave «1.9» beside «4,4». */
  const v=function(k){return macroKnown(per[k])&&!(k==='kcal'&&!(+per[k]>0))?fmtNum(fnum(+per[k],1)):''};
  const miss=FC_KEYS.filter(function(x){return v(x[0])===''});
  const mk=function(k){return miss.some(function(x){return x[0]===k})?' class="nfmark" aria-invalid="true"':''};
  const what=miss.map(function(x){return{kcal:t('food.kcal'),p:t('food.mPl'),f:t('food.mFl'),c:t('food.mCl')}[x[0]]}).join(', ');
  const box=function(k,id,label){return fdPadBox(id,label,v(k),'uiDirty(this)',mk(k))};
  const body=uiStack(
    '<div class="phead">'+foodPic(e,52)+'<div class="grow"><h3 style="margin:0">'+usr(e.name)+'</h3></div></div>',
    '<p class="tiny muted" id="fc_note">'+esc(t('food.fixNote'))+'</p>',
    miss.length?'<p class="sm" id="fc_miss">'+esc(t('food.fixMissing',{what:what}))+'</p>':'',
    '<div class="row">'+box('kcal','fc_k',t('food.lblKcal'))+box('p','fc_p',t('food.goalsP'))+'</div>',
    '<div class="row">'+box('c','fc_c',t('food.goalsC'))+box('f','fc_f',t('food.goalsF'))+'</div>',
    fixProduct(e)?'<p class="tiny muted" id="fc_helps">'+esc(t('food.fixHelps'))+'</p>':'');
  const bar=uiBtn(t('food.entrySave'),'fcSave()','primary k-idle',' data-save');
  return uiScreen({title:t('food.cleanFix'),body:body,bar:bar});
}
function fcSave(){
  const top=NAV[NAV.length-1], id=top&&top.params&&top.params.id, e=foodEntry(id);
  if(!e)return;
  /* A box left empty is still unknown, not 0; a typed 0 is a 0. */
  const val=function(el){const r=String((($('#'+el)||{}).value)||'').trim();if(!r)return null;const x=decNum(r);return x>=0?x:null};
  const per={kcal:val('fc_k'),p:val('fc_p'),c:val('fc_c'),f:val('fc_f')};
  if(!(per.kcal>0)){toast(t('food.fixKcal'));return}
  const own=Object.assign(foodCore(e),{src:'custom',per:per});
  delete own.base;
  ST.food.custom=[own].concat((ST.food.custom||[]).filter(function(x){return foodKey(x)!==foodKey(own)})).slice(0,200);
  /* The entry is a decision: stamped, so the merge takes this one whole. */
  Object.assign(e,{per:per,at:stampAt()});
  save();
  fixSend(own,per);
  uiFormDone('fc:'+id);
  back();
  toast(t('food.fixSaved'),{kind:'ok'});
}
if(typeof uiFormDef==='function')uiFormDef('fc',{get title(){return t('food.cleanFix')},open:function(f,id){const k=String(id||'').slice(3);if(k&&foodEntry(k))foodFixOpen(k);else formDraftDrop(id)}});

/* ---------- a recipe ----------
   A screen of its own: name, the ingredients (each picked through the same
   search and portion screens as any food, then kept here with its grams),
   the weight after cooking, the servings. The one place that works out the
   result is recipeFood() in domain/food.js; this only shows it. What is
   typed, and the ingredient list, is kept as a form draft on every change
   (CLAUDE.md), so a restart or the photo picker does not lose a half-made
   recipe. Whether a pick is an ingredient or a meal is read off the screen
   stack: a recipe screen below the search means "ingredient". */
let RC={key:null,id:null,name:'',w:'',s:'1',items:[],dirty:false};
/* Whether RC is the dish this page was opened on. After iOS has stopped the
   app it is not: RC is the empty default again, and an existing dish being
   changed came back as an empty "New dish" whose Save made a second one. So
   the dish rides in the screen's entry — RC itself, the object every edit
   changes (rcRead, rcPut, rcGrams), so saveUI keeps it as it is when the page
   is hidden — and rcRestore() takes it back from there. */
let RCON=false;
function rcGo(){RCON=true;go('recipe',{rc:RC})}
function rcRestore(){
  /* the dish's own entry: the top of the stack, or under the search and the
     food page while an ingredient is being picked for it */
  let top=null;
  for(let i=NAV.length-1;i>=0;i--)if(NAV[i].screen==='recipe'){top=NAV[i];break}
  if(!top)return false;
  const r=top.params&&top.params.rc;
  if(r&&typeof r==='object'&&Array.isArray(r.items)&&typeof r.name==='string'){
    /* a photo picked and not yet saved lived in this page's memory only */
    RC={key:typeof r.key==='string'?r.key:null,id:typeof r.id==='string'?r.id:null,name:r.name,
      w:r.w==null?'':String(r.w),s:r.s==null?'1':String(r.s),
      items:r.items.filter(function(x){return x&&typeof x.name==='string'&&+x.g>0&&x.per}),dirty:!!r.dirty,ph:r.ph?1:0,drink:r.drink?1:0};
    if(typeof r.rcp==='string')Object.assign(RC,{rcp:r.rcp,n:r.n,was:r.was,pick:r.pick});
  }else{
    /* a record kept before the dish rode in the entry: a new dish, from its draft if there is one */
    const d=typeof formDraftOf==='function'?formDraftOf('rc'):null;
    let items=[];try{items=JSON.parse(d&&d.f&&d.f.rc_items||'[]')}catch(e){}
    RC=d&&d.f?{key:null,id:null,name:d.f.rc_n||'',w:d.f.rc_w||'',s:d.f.rc_s||'1',items:Array.isArray(items)?items:[],dirty:true}
      :{key:null,id:null,name:'',w:'',s:'1',items:[],dirty:false};
  }
  RCON=true;
  top.params={rc:RC};
  const id=rcDraftId();
  setTimeout(function(){if(document.getElementById('rc_form'))uiFormDraft(id,'#rc_form')},0);
  return true;
}
const rcDraftId=()=>RC.rcp?'rc:own:'+(RC.id||RC.rcp):'rc'+(RC.key?':'+RC.key:RC.drink?':drink':'');   // a new drink never fills in a new dish
/* The page of a recipe made one's own is also the page it is read on: there a food is a part only after "Add an
   ingredient" or a tap on one (RC.pick, ui/screen-recipes.js). */
const rcPicking=()=>NAV.some(function(n){const r=n.screen==='recipe'&&(n.params&&n.params.rc||{});return r&&(!r.rcp||r.pick!=null)});
function rcFields(){return{rc_n:RC.name,rc_w:RC.w,rc_s:RC.s,rc_items:JSON.stringify(RC.items)}}
/* The ingredient list rides in a hidden field of the form, so the page being
   hidden (which re-reads the form's fields) keeps it with the typed text. */
function rcKeep(){
  if(RC.rcp){rcpOwnKeep();return}
  RC.dirty=true;
  const h=$('#rc_items'); if(h)h.value=JSON.stringify(RC.items);
  if(typeof formDraftPut==='function')formDraftPut(rcDraftId(),rcFields());
}
function rcRead(){
  const v=function(id){const e=$('#'+id);return e?e.value:null};
  const n=v('rc_n'),w=v('rc_w'),sv=v('rc_s');
  if(n!=null)RC.name=n; if(w!=null)RC.w=w; if(sv!=null)RC.s=sv;
}
/* A drink of one's own: the same builder, tuned for a glass (Ivan, 22 Dec: «створювати саме як напій»). */
function openDrink(){openRecipe(null,1)}
function openRecipe(food,drink){
  if(food&&dishById(food.id)&&recipeOfDish(food)){rcpOwnOpen(dishById(food.id));return}
  const key=food&&food.parts?foodKey(food):null, dr=(food?food.drink:drink)?1:0;
  const d=typeof formDraftOf==='function'?formDraftOf('rc'+(key?':'+key:dr?':drink':'')):null;
  /* a new dish; one already begun is opened as it was left, and asked about when it is saved */
  if(!food&&!dr&&!d&&proDoor('recipes'))return;
  if(d&&d.f){
    let items=[];try{items=JSON.parse(d.f.rc_items||'[]')}catch(e){}
    RC={key:key,id:food&&food.id||null,name:d.f.rc_n||'',w:d.f.rc_w||'',s:d.f.rc_s||'1',items:Array.isArray(items)?items:[],dirty:true,ph:food&&food.ph?1:0,drink:dr};
  }else if(key){
    RC={key:key,id:food.id||null,name:food.name,w:food.cook&&food.cook.w?String(food.cook.w):'',s:String((food.cook&&food.cook.s)||1),
      items:food.parts.map(function(x){return Object.assign({},x)}),dirty:false,ph:food.ph?1:0,drink:food.drink?1:0};
  }else RC={key:null,id:null,name:'',w:'',s:'1',items:[],dirty:false,drink:dr};
  if(SHEET)closeSheet();
  rcGo();
  uiFormDraft(rcDraftId(),'#rc_form');
}
function rcResult(){
  return recipeFood({name:RC.name,items:RC.items,cookedG:RC.drink?0:decNum(RC.w),servings:decNum(RC.s),drink:!!RC.drink});
}
/* In a drink a liquid part is measured in millilitres; what is kept is always its grams. */
const rcMl=x=>RC.drink&&+x.ml>0?+x.ml:0;
function rcList(){
  if(!RC.items.length)return'<p class="tiny dim">'+esc(t(RC.drink?'food.rcEmptyDrink':'food.rcEmpty'))+'</p>';
  return RC.items.map(function(x,i){
    const ml=rcMl(x), c=RC.drink?cafOfEntry(x):null;
    return'<div class="rcing"><span class="grow"><span class="nm">'+usr(x.name)+'</span>'+
      '<span class="tiny dim num">'+esc(t('food.kcalN',{n:fnum(x.per.kcal*x.g/100)}))+(c&&Math.round(c.mg)>0?' · '+esc(t('food.cafMg',{mg:Math.round(c.mg)})):'')+'</span></span>'+
      uiPadField({id:'rc_g'+i,value:fnum(x.g/(ml||1),1),label:t(ml?'food.rcMlOf':'food.rcGramsOf',{name:x.name}),max:8,oninput:'rcGrams('+i+',this)',attrs:' data-selall'})+
      '<span class="tiny dim">'+esc(ml?t('food.wrMl'):t('food.wrG'))+'</span>'+
      '<button type="button" class="iconbtn del" aria-label="'+esc(tr('Видалити'))+'" onclick="rcDrop('+i+')">'+icon('trash',18)+'</button></div>';
  }).join('');
}
function rcSum(){
  const r=rcResult();
  if(!r)return'';
  const w=r.cook.w||r.parts.reduce(function(a,x){return a+x.g},0);
  const macro=function(l,v){return macroL(l)+' '+(macroKnown(v)?fmtNum(fnum(v,1)):'—')};
  if(r.drink)return rcDrinkSum(r,w);
  return'<b class="num">'+esc(t('food.rcPer100',{kcal:fmtNum(fnum(r.per.kcal))}))+'</b>'+
    '<span class="tiny dim num">'+esc(macro('p',r.per.p))+'  '+esc(macro('f',r.per.f))+'  '+esc(macro('c',r.per.c))+'</span>'+
    '<span class="tiny dim num">'+esc(t('food.rcWhole',{g:fmtNum(fnum(w)),kcal:fmtNum(fnum(r.per.kcal*w/100))}))+'</span>'+
    (r.cook.s>1?'<span class="tiny dim num">'+esc(t('food.rcServing',{g:fmtNum(fnum(w/r.cook.s)),kcal:fmtNum(fnum(r.per.kcal*w/r.cook.s/100))}))+'</span>':'');
}
/* The dish's card at the top (Ivan, 28 Dec, of the picture after Lose It!): what one serving comes to, big, with its
   macros, and under them the figures the page always gave (per 100 g, the whole dish, a serving). A glass keeps its
   own lines under the parts. Empty until there is something to work out. */
function rcTop(){
  const r=rcResult(); if(!r||r.drink)return'';
  const w=r.cook.w||r.parts.reduce(function(a,x){return a+x.g},0), s=r.cook.s>1?r.cook.s:1, g=w/s, k=g/100;
  const known=['p','f','c'].every(function(x){return macroKnown(r.per[x])});
  const fig=function(x,label){return'<div class="rcp-fig m-'+x+'"><b class="num">'+(macroKnown(r.per[x])?esc(t('recipes.grams',{g:fmtNum(Math.round(r.per[x]*k))})):'—')+'</b><span><i></i>'+esc(label)+'</span></div>'};
  return'<div class="rcp-por"><span><b>'+esc(s>1?t('food.rcTopServing',{g:fmtNum(fnum(g))}):t('food.rcTopWhole',{g:fmtNum(fnum(g))}))+'</b></span>'+
      (s>1?'<span class="tiny dim">'+esc(t('food.rcTopOf',{n:s}))+'</span>':'')+'</div>'+
    '<p class="rcp-kcal"><b class="num">'+fmtNum(Math.round(r.per.kcal*k))+'</b><span>'+esc(t('recipes.kcal'))+'</span></p>'+
    (known?'<div class="rcp-bar" aria-hidden="true">'+[[r.per.p*4,'p'],[r.per.f*9,'f'],[r.per.c*4,'c']].map(function(x){return x[0]>0?'<i class="m-'+x[1]+'" style="flex-grow:'+Math.round(x[0]*10)+'"></i>':''}).join('')+'</div>':'')+
    '<div class="rcp-figs">'+fig('p',t('recipes.mP'))+fig('f',t('recipes.mF'))+fig('c',t('recipes.mC'))+'</div>'+
    '<div class="rcsum rc-more" id="rc_sum" role="status">'+rcSum()+'</div>';
}
/* The parts of the page that follow the numbers: the card at the top for a dish, the lines under the parts for a glass. */
function rcSumDraw(){
  if(RC.drink){const m=$('#rc_sum');if(m)m.innerHTML=tr(rcSum());return}
  const c=$('#rc_top'); if(c)c.innerHTML=tr(rcTop());
}
/* What the glass comes to: its millilitres and energy, its caffeine — with the parts nobody gives a figure for
   named, never counted as none — and the macros of the glass. */
function rcDrinkSum(r,w){
  const g=w/r.cook.s, ml=g/r.units[1].g, c=cafOfEntry(Object.assign({},r,{g:g})), none=c?partsNoCaf(r.parts):[];
  const macro=function(l,v){return macroL(l)+' '+macroTxt(v,g/100,1)};
  return'<b class="num">'+esc(t('food.rcGlass',{ml:fmtNum(Math.round(ml)),kcal:fmtNum(fnum(r.per.kcal*g/100))}))+'</b>'+
    (c&&Math.round(c.mg)>0?'<span class="rccaf num">'+icon('cafCup',16)+esc(t('food.rcCaf',{mg:Math.round(c.mg)}))+'</span>':'')+
    (none.length?'<span class="tiny dim">'+esc(t('food.rcCafNone',{names:none.join(', ')}))+'</span>':'')+
    '<span class="tiny dim num">'+esc(macro('p',r.per.p))+'  '+esc(macro('f',r.per.f))+'  '+esc(macro('c',r.per.c))+'</span>';
}
/* Redraw only what depends on the ingredients; the fields keep the cursor. */
function rcDraw(){
  if(RC.rcp){rcpOwnDraw();return}
  const l=$('#rc_list'); if(l)l.innerHTML=tr(rcList());
  rcSumDraw();
  const b=document.querySelector('.k-bar [data-save]');
  if(b)b.classList.toggle('k-idle',!(RC.dirty&&rcResult()));
}
function rcEdited(){rcRead();rcKeep();rcDraw()}
function rcGrams(i,el){
  if(!RC.items[i])return;
  const g=decNum(el.value)*(rcMl(RC.items[i])||1);
  if(g>0&&g<=FOOD_MAX_G)RC.items[i].g=Math.round(g*10)/10;
  rcKeep();
  rcSumDraw();
  const b=document.querySelector('.k-bar [data-save]'); if(b)b.classList.toggle('k-idle',!(RC.dirty&&rcResult()));
}
function rcDrop(i){RC.items.splice(i,1);rcKeep();rcDraw()}
function rcAdd(){rcRead();rcKeep();FRECO=null;openSearch('food')}
/* A food as a part of a dish: its numbers and everything else known about it, so the dish can carry them
   (partsNut), and for a liquid what a millilitre weighs. */
function rcItem(f,g){
  f=dishNutOf(f);
  const x={name:typeof baseName==='function'?baseName(f):f.name,g:Math.round(g*10)/10,per:{kcal:f.per.kcal,p:f.per.p,c:f.per.c,f:f.per.f}};
  if(f.base)x.base=f.base;
  if(f.nut&&Object.keys(f.nut).length)x.nut=Object.assign({},f.nut);
  if(Array.isArray(f.nutGap)&&f.nutGap.length)x.nutGap=f.nutGap.slice();
  if(isLiquidFood(f)||cafTypical(f))x.ml=((foodUnits(Object.assign({},f,{liquid:true}))[0]||{}).g)||1;
  return x;
}
/* A food chosen while a recipe is open joins it, in the amount given. */
function rcPut(f,g){
  if(!RCON)rcRestore();
  RC.items.push(rcItem(f,g/(RC.rcp?rcpN(RC):1)));RC.pick=null;
  rcKeep();
  while(NAV.length&&/^(portion|search)$/.test(NAV[NAV.length-1].screen))NAV.pop();
  if(SHEET)closeSheet();
  render();
  toast(t(RC.rcp?'recipes.partIn':RC.drink?'food.rcAddedDrink':'food.rcAdded',{name:RC.items[RC.items.length-1].name}),{kind:'ok'});
}
/* The dish's photo: chosen from the camera or the gallery, shrunk, and kept on
   this phone only. It is stored when the dish is saved (the id is known then);
   until then the shrunk picture waits in RC.pic. */
const DISH_EDGE=720, DISH_Q=.8;
function rcPhotoRow(){
  const has=!!(RC.pic||(RC.ph&&RC.id));
  const pic=RC.pic?'<span class="ficon in" style="width:40px;height:40px"><img class="fimg" alt="" src="'+RC.picUrl+'" width="40" height="40"></span>'
    :(RC.ph&&RC.id?'<span class="ficon" style="width:40px;height:40px"><img class="fimg" alt="" data-photo="dish:'+esc(RC.id)+'" width="40" height="40"></span>':uiPic('camera'));
  const btn=function(ic,label,js,cls){return'<button type="button" class="iconbtn'+(cls||'')+'" aria-label="'+esc(label)+'" onclick="'+js+'">'+icon(ic,18)+'</button>'};
  return uiList([uiRow({label:t('food.dishPhoto'),pic:pic,raw:true,
    end:btn('camera',t('food.dishPhotoPick'),'rcPhotoPick()')+(has?btn('trash',tr('Видалити'),'rcPhotoAsk()',' del'):'')})]);
}
function rcPhotoDraw(){
  const r=$('#rc_ph'); if(!r)return;
  r.innerHTML=tr(rcPhotoRow());
  try{hydratePhotos()}catch(e){}
  rcDraw();
}
function rcPhotoPick(){const i=$('#rc_photo'); if(i)i.click()}
function rcPhotoFile(inp){
  const f=inp.files&&inp.files[0]; inp.value='';
  if(!f)return;
  photoShrink(f,DISH_EDGE,DISH_Q).then(function(b){
    if(RC.picUrl)URL.revokeObjectURL(RC.picUrl);
    RC.pic=b; RC.picUrl=URL.createObjectURL(b);
    rcKeep(); rcPhotoDraw();
  },function(){toast(tr('Це фото не відкрилось. Спробуй інше'),{kind:'warn'})});
}
function rcPhotoAsk(){confirmSheet(t('food.dishPhotoDrop'),t('food.dishPhotoDropBody'),'Прибрати',rcPhotoDrop)}
function rcPhotoDrop(){
  if(RC.picUrl)URL.revokeObjectURL(RC.picUrl);
  RC.pic=null; RC.picUrl=null; RC.ph=0;
  rcKeep(); rcPhotoDraw();
}
function viewRecipe(){
  if(!RCON)rcRestore();
  if(RC.rcp)return viewRcpOwn();
  const r=rcResult();
  const body='<div id="rc_form">'+uiStack(
    uiField({id:'rc_n',label:t(RC.drink?'food.rcNameDrink':'food.rcName'),value:RC.name,oninput:'rcEdited()'}),
    RC.drink?'':'<div class="rcp-card2 rcd-top" id="rc_top">'+rcTop()+'</div>',
    '<div id="rc_ph">'+rcPhotoRow()+'</div><input type="file" id="rc_photo" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" hidden onchange="rcPhotoFile(this)">',
    '<div id="rc_list" class="k-stack">'+rcList()+'</div>',
    uiBtn(t(RC.drink?'food.rcAddDrink':'food.rcAddIng'),'rcAdd()',''),
    /* nothing cooks away in a glass */
    RC.drink?'':fdPadField('rc_w',t('food.rcCooked'),RC.w,'rcEdited()'),
    fdPadField('rc_s',t(RC.drink?'food.rcGlasses':'food.rcServings'),RC.s,'rcEdited()'),
    RC.drink?'<div class="rcsum" id="rc_sum" role="status">'+rcSum()+'</div>':'')+
    '<input type="hidden" id="rc_items" value="'+esc(JSON.stringify(RC.items))+'"></div>';
  const bar=uiBtn(t(RC.drink?'food.rcSaveDrink':'food.rcSave'),'rcSave()','primary'+(RC.dirty&&r?'':' k-idle'),' data-save');
  return uiScreen({title:RC.drink?t(RC.id||RC.key?'food.rcTitleDrink':'food.drinkNew'):RC.id||RC.key?t('food.rcTitle'):t('food.dishNew'),body:body,bar:bar});
}
function rcSave(){
  rcRead();
  const f=rcResult();
  if(!f){toast(t('food.rcIncomplete'));return}
  if(RC.saving)return;
  /* A dish saved before dishes had ids is found by its key once, then gets one. */
  const legacy=!RC.id&&RC.key?(ST.food.custom||[]).find(function(x){return foodKey(x)===RC.key&&x.id==null}):null;
  if(!RC.drink&&!legacy&&!dishById(RC.id)&&!ownRoom('recipes')){rcKeep();proDoor('recipes');return}
  if(legacy)legacy.id=uid();
  const pid=RC.id||(legacy&&legacy.id)||uid(), old=dishById(pid), pic=RC.pic, ph=RC.ph?1:0;
  RC.saving=true;
  const done=function(has){
    const d=saveDish(f,pid,{id:pid,ph:has});
    uiFormDone(rcDraftId());
    if(RC.picUrl)URL.revokeObjectURL(RC.picUrl);
    RC={key:null,id:null,name:'',w:'',s:'1',items:[],dirty:false};
    while(NAV.length&&NAV[NAV.length-1].screen==='recipe')NAV.pop();
    openPortion(d);
  };
  if(pic)photoPut('dish:'+pid,pic).then(function(){done(1)},function(){toast(tr('Це фото не відкрилось. Спробуй інше'),{kind:'warn'});done(ph)});
  else{
    if(!ph&&old&&old.ph)photoDel('dish:'+pid);
    done(ph);
  }
}
if(typeof uiFormDef==='function')uiFormDef('rc',{title:'Страва',open:function(f,id){
  const own=/^rc:own:(.+)$/.exec(id); if(!own){openRecipe(null,id==='rc:drink'?1:0);return}
  if(dishById(own[1]))openRecipe(dishById(own[1]));else if(recipeById(own[1]))rcpMake(own[1]);else formDraftDrop(id);
}});

/* ---------- own food: new, copied, or read off a label ---------- */
let NF=null;
function newFoodSheet(pre,note,marks){
  NF=pre||{};
  /* The own food this form edits, by the key it is stored under now: a code linked to it later changes that key. */
  if(NF.was==null)NF.was=fixOwn(NF)&&NF.name?foodKey(NF):'';
  marks=marks||[];
  const mk=function(id){return marks.indexOf(id)>=0?' class="nfmark" aria-invalid="true"':''};
  const v=function(k){return NF.per&&NF.per[k]!=null?fmtNum(fnum(NF.per[k],1)):''};
  const portion=(NF.units||[]).find(function(u){return/^порція/.test(u.n)});
  sheet('<h3>'+(NF.name?'Свій продукт':'Новий продукт')+'</h3>'+(note||'<p class="tiny muted">Значення на 100 г.</p>')+
    '<label class="field" style="margin-top:10px"><span>Бренд і назва</span><input type="text" id="nf_n" maxlength="80" value="'+esc(NF.name||'')+'" placeholder="'+esc(t('food.namePh'))+'"></label>'+
    '<div class="row" style="margin-top:10px">'+fdPadBox('nf_k',t('food.lblKcal'),v('kcal'),'',mk('nf_k'))+fdPadBox('nf_p',t('food.goalsP'),v('p'),'',mk('nf_p'))+'</div>'+
    '<div class="row" style="margin-top:10px">'+fdPadBox('nf_c',t('food.goalsC'),v('c'),'',mk('nf_c'))+fdPadBox('nf_f',t('food.goalsF'),v('f'),'',mk('nf_f'))+'</div>'+
    '<div class="row" style="margin-top:10px">'+fdPadBox('nf_s',t('food.nfServing'),portion?fnum(portion.g):'')+fdPadBox('nf_u',t('food.nfPiece'),'')+'</div>'+
    /* A correction of a shop's product keeps the shop's code: it says which product is corrected. */
    (NF.fixOf?'':nfCodeRow())+
    (NF.fixOf?'<p class="tiny muted" id="nf_helps" style="margin-top:14px">'+esc(t('food.fixHelps'))+'</p>':'')+
    '<button class="btn block primary" style="margin-top:14px" onclick="saveNewFood()">Зберегти продукт</button>');
  /* Back from the camera: what was typed before it opened goes back in, the code it read with it. */
  const ty=NF.typed; NF.typed=null;
  if(ty)Object.keys(ty).forEach(function(id){const el=$('#'+id);if(el&&id!=='nf_b')el.value=ty[id]});
  /* Typed by hand only: a form filled from a label or a product has its numbers from there, and an old draft must not write over them. */
  if(!NF.per)uiFormDraft(nfDraftId(),'#scrim');
}
/* ---------- a barcode linked to an own food ----------
   A food typed in by hand (from its label, say) is found by the next scan of
   its packet once it carries the packet's code: foodByCode asks the person's
   own foods first. The code is typed or read by the camera; the camera gives
   the sheet back to the form with everything typed in it kept. */
const NF_FIELDS=['nf_n','nf_k','nf_p','nf_c','nf_f','nf_s','nf_u','nf_b'];
function nfCodeRow(){
  return'<div class="row nfcode" style="margin-top:10px"><label class="field grow"><span>'+esc(t('food.nfCode'))+'</span>'+
    uiPadField({id:'nf_b',value:NF.code||'',label:'',max:14,attrs:' data-selall'})+'</label>'+
    '<button type="button" class="iconbtn" id="nf_scan" aria-label="'+esc(t('food.nfCodeScan'))+'" onclick="nfScan()">'+icon('scan',20)+'</button></div>';
}
/* The digits of what is in the code field: '' for an empty one, null for one that is not a code. */
function nfCodeTyped(){
  const el=$('#nf_b'); if(!el)return NF&&NF.code||'';
  const raw=String(el.value||'').trim(); if(!raw)return'';
  const d=raw.replace(/[\s-]/g,'');
  return /^\d{6,14}$/.test(d)?d:null;
}
function nfScan(){
  const ty={}; NF_FIELDS.forEach(function(id){const el=$('#'+id);if(el)ty[id]=el.value});
  NF.typed=ty; NF.draftWas=NF.draftWas||nfDraftId();
  scanSheet('barcode',{link:nfLinked});
}
function nfLinked(code){
  NF.code=String(code);
  newFoodSheet(NF);
  const b=$('#nf_b'); if(b&&b.scrollIntoView)b.scrollIntoView({block:'nearest'});
}
/* Out of the camera without a code: the form as it was. */
function nfScanBack(){
  const ty=NF&&NF.typed;
  newFoodSheet(NF);
  const b=$('#nf_b'); if(b&&ty&&ty.nf_b!=null)b.value=ty.nf_b;
}
/* One draft for a new food, one per barcode it is typed in for. */
const nfDraftId=()=>'nf:'+(NF.code?safeId(NF.code):'new');
if(typeof uiFormDef==='function')uiFormDef('nf',{get title(){return t('food.nfDraft')},open:function(f,id){const k=String(id||'').slice(3);newFoodSheet(/^\d+$/.test(k)?{code:k}:null)}});
function saveNewFood(){
  const n=($('#nf_n').value||'').trim(); if(!n){toast('Введи назву');return}
  const num=id=>{const x=decNum($('#'+id).value);return x>0?x:0};
  /* A macro left empty is unknown, not 0; a typed 0 is a 0. */
  const mac=id=>{const r=String($('#'+id).value||'').trim();if(!r)return null;const x=decNum(r);return x>=0?x:null};
  const units=(NF.units||[]).filter(function(u){return!/^порція|^шт$/.test(u.n)});
  if(num('nf_s'))units.unshift({n:'порція',g:num('nf_s')});
  if(num('nf_u'))units.unshift({n:'шт',g:num('nf_u')});
  const code=nfCodeTyped();
  if(code===null){toast(t('food.nfCodeBad'),{kind:'warn'});return}
  const f=Object.assign(foodCore(NF),{name:n,src:NF.src==='label'?'label':'custom',base:null,code:code||null,units:units,
    per:{kcal:num('nf_k'),p:mac('nf_p'),c:mac('nf_c'),f:mac('nf_f')}});
  delete f.base; delete f.ai;   // the person's own figures now
  if(!(f.per.kcal>0)){toast('Вкажи калорії');return}
  /* One code, one own food: a code another of them already carries would quietly put this one in its place. */
  const was=NF.was||'', same=x=>!!was&&foodKey(x)===was;
  const taken=code&&!(NF.code&&codeKey(NF.code)===codeKey(code))?(ST.food.custom||[]).find(function(x){return x.code&&codeKey(x.code)===codeKey(code)&&!same(x)}):null;
  if(taken){toast(t('food.nfCodeTaken',{name:taken.name}),{kind:'warn'});return}
  if(!NF.per)uiFormDone(nfDraftId());
  if(NF.draftWas&&NF.draftWas!==nfDraftId())uiFormDone(NF.draftWas);
  delete f.fixOf; delete f.was; delete f.typed; delete f.draftWas;
  /* The food this form edits is replaced, under the same name (how the merge knows it) even when a code changed its key. */
  ST.food.custom=[f].concat((ST.food.custom||[]).filter(function(x){return foodKey(x)!==foodKey(f)&&!(same(x)&&x.name===f.name)})).slice(0,200);
  save();
  if(NF.fixOf)fixSend(f,f.per);
  openPortion(f);
}

function codeSheet(){
  sheet('<h3>Штрихкод</h3><label class="field"><span>Введи цифри з упаковки</span>'+
    uiPadField({id:'bc',value:'',label:t('food.codePh'),max:14,attrs:' data-selall placeholder="'+esc(t('food.codePh'))+'"'})+'</label>'+
    '<button class="btn block primary" style="margin-top:12px" onclick="lookupCode($(\'#bc\').value)">Знайти</button>');
}
/* A barcode → its food. Asked of the person's own foods first, which needs
   no network and answers at once; then of Open Food Facts, for at most
   LOOKUP_MS. Ivan's "Searching…" sheet sat for a minute and stayed on top
   of the product page it had already opened underneath: the sheet is now
   closed before the page opens, the wait has an end with a way to try again,
   and an answer that arrives after the sheet was closed is dropped rather
   than opening a page nobody is waiting for. */
let LOOKUP_MS=10000;   // let: a test shortens it
let LOOKUP_N=0;
function lookupCode(code){
  code=String(code||'').trim(); if(!codeKey(code)){toast('Введи код');return}
  const mine=foodByCode(code);
  if(mine){openPortion(mine);return}
  const n=++LOOKUP_N, live=()=>n===LOOKUP_N&&!!$('#lookup_wait');
  sheet('<div id="lookup_wait"><h3>'+esc(t('food.lookupWait'))+'</h3>'+
    uiWait(t('food.lookupCode',{code:code}),{start:true})+'</div>');
  const ac=typeof AbortController==='function'?new AbortController():null;
  const timer=setTimeout(function(){if(ac)ac.abort()},LOOKUP_MS);
  jsonFetch('https://world.openfoodfacts.org/api/v2/product/'+encodeURIComponent(code)+'?fields='+OFF_FIELDS+OFF_IMG_FIELDS,ac?{signal:ac.signal}:{})
    .catch(e=>{if(e.status===404&&e.data&&e.data.status===0)return e.data;throw e})   // OFF says "no such product" with a 404 and JSON
    .then(j=>{
      clearTimeout(timer); if(!live())return;
      const f=j&&j.status!==0&&j.product?offFood(Object.assign({code:code},j.product)):null;
      if(!f){lookupMiss(code);return}
      openPortion(f);            // openPortion closes the sheet itself
    }).catch(e=>{
      clearTimeout(timer); if(!live())return;
      const slow=e&&(e.code==='timeout'||e.name==='AbortError');
      sheet('<h3>'+esc(t(slow?'food.lookupSlow':'food.lookupOffline'))+'</h3><p class="muted sm">'+esc(t('food.lookupCode',{code:code}))+'</p>'+
        '<button class="btn block primary" style="margin-top:12px" onclick="lookupCode(\''+safeId(code)+'\')">'+esc(t('food.retry'))+'</button>'+
        '<button class="btn block" style="margin-top:8px" onclick="newFoodSheet({code:\''+safeId(code)+'\'})">'+esc(t('food.enterByHand'))+'</button>');
    });
}
/* A code the shop database does not know goes straight to the label: the
   camera opens on Label with the code kept, the table is read, and the food
   is saved under that code — so the next scan of the same packet finds it on
   this phone at once (foodByCode looks here first). */
/* 28 Dec, the person: when a code is not found, offer to photograph the label or to type it in, for this code. The
   camera used to switch to Label on its own (the way MacroFactor does it), and a camera that changed mode by itself
   read as one that had not found anything and offered nothing. Now the miss is said, with both ways side by side and
   the code kept on each, and a way to scan again. */
function lookupMiss(code){
  code=String(code); const q=safeId(code);
  sheet('<div id="lookup_miss">'+uiStack(
    '<div><h3>'+esc(t('food.missTitle'))+'</h3><p class="muted sm">'+esc(t('food.missText',{code:code}))+'</p></div>',
    uiList([
      uiRow({pic:uiPic('camera'),label:esc(t('food.missLabel')),sub:esc(t('food.missLabelSub')),raw:true,chev:true,attr:'id="miss_label"',onclick:"scanSheet('label',{code:'"+q+"'})"}),
      uiRow({pic:uiPic('edit'),label:esc(t('food.missHand')),sub:esc(t('food.missHandSub')),raw:true,chev:true,attr:'id="miss_hand"',onclick:"newFoodSheet({code:'"+q+"'})"})]),
    uiBtn(t('food.missAgain'),"scanSheet('barcode')",'ghost',' id="miss_again"'))+'</div>');
}
/* ---------- the camera: barcode and label ----------
   One camera, two modes, switched over the picture the way MacroFactor does
   it: Barcode reads the code and looks the product up; Label photographs the
   nutrition table and reads the numbers off it. Top right, a photo from the
   library and the torch.

   The torch is the camera track's `torch` constraint. Chrome on Android has
   it; Safari only on recent iOS and not in every camera, so the button asks
   the track rather than the browser name, and says so plainly when the phone
   will not do it. */
let SCANMODE='barcode';
/* The code a label photo will be saved under: set when the camera opens on
   Label because a scanned code was not found, cleared by any other opening
   and by switching to Barcode. */
let LABEL_CODE=null;
/* Set while the camera reads a code for a form (an own food's barcode): the code goes back to it, nothing is looked up. */
let SCAN_LINK=null;
function scanGot(c){
  const fn=SCAN_LINK; SCAN_LINK=null; stopScan();
  if(fn)fn(c);else lookupCode(c);
}
function scanSheet(mode,opt){
  rcpPickOver();
  SCANMODE=mode==='label'?'label':'barcode';
  LABEL_CODE=opt&&opt.code&&SCANMODE==='label'?String(opt.code):null;
  SCAN_LINK=opt&&typeof opt.link==='function'&&SCANMODE==='barcode'?opt.link:null;
  const link=!!SCAN_LINK;
  sheet('<h3>Сканер</h3><div class="cam" id="cam" data-mode="'+SCANMODE+'">'+
    '<video id="scanvideo" playsinline muted></video>'+
    '<div class="camframe" aria-hidden="true"></div>'+
    '<div class="camtop">'+
      /* Reading a code for a form, the camera reads codes only. */
      (link?'<span></span>':'<div class="camseg" role="tablist">'+
        '<button role="tab" id="cm_b" aria-selected="'+(SCANMODE==='barcode')+'" onclick="scanMode(\'barcode\')">Штрихкод</button>'+
        '<button role="tab" id="cm_l" aria-selected="'+(SCANMODE==='label')+'" onclick="scanMode(\'label\')">Етикетка</button></div>')+
      '<div class="camtools">'+
        '<label class="cambtn" aria-label="'+esc(tr('Фото з галереї'))+'">'+icon('upload',20)+
          '<input type="file" accept="image/*" style="display:none" onchange="scanFile(this)"></label>'+
        '<button class="cambtn" id="cm_t" aria-pressed="false" aria-label="'+esc(tr('Ліхтарик'))+'" onclick="scanTorch()">'+icon('flash-off',20)+'</button>'+
      '</div></div>'+
    '<button class="camshot" id="cm_s" aria-label="'+esc(tr('Зняти етикетку'))+'" onclick="labelShot()"><i></i></button>'+
    '</div>'+
    /* Why the camera opened on Label, in a line of its own that a camera
       error in #scanmsg cannot overwrite. */
    (LABEL_CODE?'<p class="sm" id="scancode" style="margin:10px 0 0">'+esc(t('food.missToLabel',{code:LABEL_CODE}))+'</p>':'')+
    '<p class="tiny muted" id="scanmsg" style="margin-top:10px">'+esc(scanHint())+'</p>'+
    '<div id="scanpro">'+scanPro()+'</div>'+
    (link?'<button class="btn block ghost sm" id="cm_back" style="margin-top:6px" onclick="SCAN_LINK=null;stopScan();nfScanBack()">'+esc(t('food.nfCodeBack'))+'</button>'
      :LABEL_CODE?'<button class="btn block ghost sm" id="cm_hand" style="margin-top:6px" onclick="stopScan();newFoodSheet({code:LABEL_CODE})">'+esc(t('food.labelByHand'))+'</button>'
      :'<button class="btn block ghost sm" style="margin-top:6px" onclick="stopScan();codeSheet()">Ввести код вручну</button>'));
  startScan();
}
/* On Label, when reading it is what Pro would add (ui/screen-pro.js); nothing otherwise. */
function scanPro(){return SCANMODE==='label'?proMark('label','label'):''}
function scanHint(){
  return tr(SCANMODE==='label'?'Наведи на таблицю поживної цінності так, щоб вона вся була в рамці, і натисни кнопку.'
    :'Наведи камеру на штрихкод.');
}
/* The mode changes over a live camera, so the sheet is not redrawn — that
   would tear the video out from under the stream. */
function scanMode(m){
  SCANMODE=m==='label'?'label':'barcode';
  if(SCANMODE==='barcode'){LABEL_CODE=null;const sc=$('#scancode');if(sc)sc.remove()}
  const c=$('#cam'); if(c)c.setAttribute('data-mode',SCANMODE);
  const b=$('#cm_b'), l=$('#cm_l');
  if(b)b.setAttribute('aria-selected',String(SCANMODE==='barcode'));
  if(l)l.setAttribute('aria-selected',String(SCANMODE==='label'));
  const msg=$('#scanmsg'); if(msg)msg.textContent=scanHint();
  const pro=$('#scanpro'); if(pro)pro.innerHTML=scanPro();
}
function scanTorch(){
  const tk=SCAN&&SCAN.stream&&SCAN.stream.getVideoTracks()[0];
  const caps=tk&&tk.getCapabilities?tk.getCapabilities():{};
  if(!tk||!caps||!caps.torch){
    toast('Ліхтарик недоступний',{kind:'warn',sub:storeApp()?t('food.torchNoApp'):tr('Цей телефон не дає браузеру вмикати спалах. Спробуй «Фото з галереї» — камера телефону вміє його вмикати.')});
    return;
  }
  const on=!SCAN.torch;
  tk.applyConstraints({advanced:[{torch:on}]}).then(function(){
    SCAN.torch=on;
    const b=$('#cm_t'); if(b){b.setAttribute('aria-pressed',String(on));b.innerHTML=icon(on?'flash':'flash-off',20)}
  }).catch(function(){toast('Не вдалось увімкнути ліхтарик',{kind:'warn'})});
}
function scanFile(input){
  if(SCANMODE==='label'){const f=input&&input.files&&input.files[0];if(f){stopScan();readLabel(f)}return}
  scanPhoto(input);
}
/* ---------- reading a label ----------
   The photo goes to a model that sees pictures — Claude Haiku (worker route
   food/label). AI requests go only to Anthropic (Ivan, 20 Dec), so there is
   one read, no second model. Its strict-JSON answer is
   believed only after domain/food-label.js has checked it: energy against
   4/4/9/2 with fibre, kJ against kcal, ranges, the sum of the grams,
   saturates under fat, sugars under carbohydrate, and a row shift tried.
   The numbers land in the form either way, the doubtful ones marked.

   There is no quiet stand-in reader. Offline, not signed in, over the day's
   limit, or the model failing: the sheet says so plainly and offers to try
   again (the photo is kept on the phone until then) or to type the numbers
   from the packet. */
function labelShot(){
  const v=$('#scanvideo');
  if(!v||!v.videoWidth){toast('Камера ще не готова');return}
  const c=document.createElement('canvas');
  c.width=v.videoWidth;c.height=v.videoHeight;
  c.getContext('2d').drawImage(v,0,0);
  stopScan();
  c.toBlob(function(b){if(b)readLabel(b)},'image/jpeg',0.92);
}
/* A picture small enough to send: the longest side 1600 px. */
function labelJpeg(blob){
  return new Promise(function(ok,no){
    const img=new Image(), url=URL.createObjectURL(blob);
    img.onload=function(){
      const s=Math.min(1,1600/Math.max(img.width,img.height)), c=document.createElement('canvas');
      c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      URL.revokeObjectURL(url);ok(c.toDataURL('image/jpeg',0.85));
    };
    img.onerror=function(){URL.revokeObjectURL(url);no(new Error('img'))};
    img.src=url;
  });
}
let LABEL_PHOTO=null;   // the last label photo, kept here until it is read or replaced
let LABEL_STEP_MS=30000, LABEL_RUN=0;   // let: a test shortens it. The server gives each model 20 s; the rest is the upload
function labelWait(step){
  sheet('<div id="label_wait"><h3>'+esc(t('food.labelWait'))+'</h3>'+
    uiWait(t(step===1?'food.labelStep1':'food.labelStep2'),{start:true})+'</div>');
}
/* Why the label could not be read, in plain words, and the two ways on. What the model answered is not said (Ivan, 15 Dec). */
const LABEL_FAIL={offline:'food.labelFail_offline',signin:'food.labelFail_signin',limit:'food.labelFail_limit',
  unread:'food.labelFail_unread',photo:'food.labelFail_photo',plan:'pro.labelNo',unset:'food.labelFail_unset',models:'food.labelFail_models'};
/* The main reason, from what the model did: not set up → the
   server is not configured; a model that answered without a table → the
   photo; refused, down, slow or unreachable → our side, not the photo. */
function labelWhy(tries){
  const w=(tries||[]).map(function(x){return x.what});
  if(!w.length)return 'unread';
  if(w.every(function(x){return x==='unset'}))return 'unset';
  if(w.indexOf('limit')>=0)return 'limit';
  if(w.indexOf('shape')>=0)return 'unread';
  if(w.every(function(x){return x==='net'})&&typeof navigator!=='undefined'&&navigator.onLine===false)return 'offline';
  return 'models';
}
/* A ceiling reached (worker aiRoom): said with when it can be tried again. */
let LABEL_LIMIT=null;
function labelFail(why){
  const say=why==='limit'&&LABEL_LIMIT?aiLimitText(LABEL_LIMIT):t(why==='plan'&&storeApp()?'pro.labelNoApp':LABEL_FAIL[why]||LABEL_FAIL.unread);
  sheet('<div id="label_fail"><h3>'+esc(t('food.labelFailTitle'))+'</h3>'+
    '<p class="muted sm">'+esc(say)+'</p>'+
    (LABEL_PHOTO&&why!=='plan'?'<button class="btn block primary" style="margin-top:12px" onclick="readLabel(LABEL_PHOTO)">'+esc(t('food.retry'))+'</button>':'')+
    '<button class="btn block" style="margin-top:8px" onclick="newFoodSheet({src:\'label\',code:LABEL_CODE})">'+esc(t('food.labelByHand'))+'</button>'+
    (why==='plan'&&!storeApp()?proMark('label','label'):'')+'</div>');
}
/* One step: the answer checked, or {off} / {error}. */
async function labelAsk(img,step){
  const ac=typeof AbortController==='function'?new AbortController():null;
  const timer=setTimeout(function(){if(ac)ac.abort()},LABEL_STEP_MS);
  try{
    const j=await api('food/label',Object.assign({method:'POST',body:{image:img,step:step}},ac?{signal:ac.signal}:{}));
    if(j&&j.off)return {off:j.reason,limit:j.reason==='limit'?j:null,status:j.status||0,why:j.why||''};
    const r=j&&j.text?labelRead(j.text):null;
    return r?{read:r}:{error:'shape'};
  }catch(e){
    const slow=e&&(e.name==='AbortError'||e.code==='timeout');
    return {error:slow?'slow':e&&(e.code==='offline'||e.code==='unreachable')?'net':'down',status:e&&e.status||0};
  }
  finally{clearTimeout(timer)}
}
async function readLabel(blob){
  if(!blob)return;
  LABEL_PHOTO=blob;
  /* This read is live while its wait sheet is on screen and no newer read
     has started; closed or replaced, it stops and opens nothing. */
  const run=++LABEL_RUN, live=function(){return run===LABEL_RUN&&!!$('#label_wait')};
  if(typeof navigator!=='undefined'&&navigator.onLine===false){labelFail('offline');return}
  if(!(typeof signedIn==='function'&&signedIn())){labelFail('signin');return}
  if(proMarked('label')){labelFail('plan');return}   // the server would refuse it: the photo does not leave the phone for a no
  labelWait(1);
  let img; try{img=await labelJpeg(blob)}catch(e){labelFail('photo');return}
  if(!live())return;                             // closed while the photo was being prepared
  let best=null;
  const tries=[];
  /* One read, by Claude (the worker's only model). A loop, so a second model
     is one entry here should there ever be one again. */
  for(const step of [1]){
    if(step>1)labelWait(step);
    const a=await labelAsk(img,step);
    if(!live())return;                           // closed while waiting: nothing opens behind the person's back
    const model='claude';
    if(a.off==='plan'){labelFail('plan');return}
    if(a.off||a.error){tries.push({model:model,what:a.off||a.error,status:a.status||0,why:a.why||''});if(a.off==='limit'){LABEL_LIMIT=a.limit;break}continue}
    if(a.read&&a.read.ok){best=a.read;break}
    /* Not good enough to stop on: kept if it is the best seen, and the next
       model asked. Fewer doubtful fields is better. */
    if(a.read&&(!best||a.read.fields.length<best.fields.length))best=a.read;
  }
  if(!best){labelFail(labelWhy(tries));return}
  labelForm(best);
}
/* The checked read in the form: doubtful fields marked, and a line saying what
   to compare with the packet. */
function labelForm(r){
  const food=labelFood(r);
  if(LABEL_CODE)food.code=LABEL_CODE;
  const formField={kcal:'nf_k',protein:'nf_p',carbs:'nf_c',fat:'nf_f'};
  const marks=r.fields.map(function(k){return formField[k]}).filter(Boolean);
  const basis=r.basis==='ml'?t('food.labelPerMl'):t('food.labelPerG');
  const say=r.ok?t('food.labelOk',{basis:basis})
    :(marks.length?t('food.labelCheck',{basis:basis}):t('food.labelCheckOther',{basis:basis}));
  const note='<p class="tiny'+(r.ok?' muted':'')+'" id="label_note"'+(r.ok?'':' style="color:var(--warn)"')+'>'+esc(say)+
    (r.shifted?' '+esc(t('food.labelShifted')):'')+'</p>';
  newFoodSheet(food,note,marks);
}
/* ---------- reading a barcode ----------
   Android's Chrome has a native BarcodeDetector, which reads at any angle and
   is used where it exists. Everywhere else — every iPhone — the reader is
   zxing-cpp in WebAssembly, in a worker (js/scan-worker.js), so the page
   never stutters while it works. The old pure-JS reader it replaced read
   Ivan's photos only held square, at 100–290 ms a frame on a desktop.

   Frames go to the worker as fast as it reads them, never queued: while one
   is being read the next camera frame is simply skipped, so the reader is
   always on the newest picture. That is 10–15 a second on a phone. */
const SCAN_FORMATS=['ean_13','ean_8','upc_a','upc_e','code_128','itf','data_matrix','qr_code'];
/* A native detector that does not know DataMatrix or QR refuses the whole
   list; it then gets the retail formats alone rather than nothing. */
function scanDetector(){
  try{return new window.BarcodeDetector({formats:SCAN_FORMATS})}
  catch(e){try{return new window.BarcodeDetector({formats:SCAN_FORMATS.slice(0,6)})}catch(x){return null}}
}
/* The product number among what was read: the first code that holds one
   (a recipe QR next to the barcode holds none and is passed over). */
function scanGtin(texts){
  for(const x of texts||[]){const g=gtinFrom(x);if(g)return g}
  return null;
}
let SCANW=null, SCANW_N=0;
const SCANW_WAIT={};
let SCANW_DEAD=false;
function scanWorker(){
  if(SCANW)return SCANW;
  if(SCANW_DEAD)return null;
  if(typeof Worker!=='function'||typeof OffscreenCanvas!=='function'||typeof createImageBitmap!=='function')return null;
  try{
    SCANW=new Worker('js/scan-worker.js');
    SCANW.onmessage=function(e){const d=e.data||{},w=SCANW_WAIT[d.id];if(w){delete SCANW_WAIT[d.id];w(d)}};
    /* A worker that cannot load (its script missing offline, say) fires
       error once: it is handled here, so it is not an uncaught error on the
       page, and it is not started again for every frame. */
    SCANW.onerror=function(e){if(e&&e.preventDefault)e.preventDefault();SCANW_DEAD=true;try{SCANW.terminate()}catch(x){}SCANW=null;
      Object.keys(SCANW_WAIT).forEach(function(k){SCANW_WAIT[k]({text:null,error:'worker'});delete SCANW_WAIT[k]})};
  }catch(e){SCANW=null}
  return SCANW;
}
/* One frame read: resolves to {text, format, ms} or {text:null}. The frame
   (an ImageBitmap) is handed over, not copied. `still` tries every angle. */
function scanRead(frame,still){
  const w=scanWorker(); if(!w){if(frame&&frame.close)frame.close();return Promise.resolve({text:null,error:'no worker'})}
  const id=++SCANW_N;
  return new Promise(function(ok){SCANW_WAIT[id]=ok;w.postMessage({id:id,frame:frame,still:!!still},[frame])});
}
function scanWorkerStop(){if(SCANW){try{SCANW.terminate()}catch(e){}SCANW=null}Object.keys(SCANW_WAIT).forEach(function(k){delete SCANW_WAIT[k]})}
/* A read is felt and heard: a short buzz where the phone allows it (not on
   an iPhone) and a short tick, so the person knows to stop aiming. */
function scanFeedback(){
  haptic('heavy');
  try{
    const a=SCAN&&SCAN.audio; if(!a)return;
    const o=a.createOscillator(), g=a.createGain();
    o.frequency.value=1760; g.gain.setValueAtTime(0.12,a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001,a.currentTime+0.09);
    o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime+0.1);
  }catch(e){}
}
/* Decode a barcode out of a picture the lifter already has, or takes now. */
function scanPhoto(input){
  const f=input&&input.files&&input.files[0]; if(!f)return;
  const msg=s=>{const m=$('#scanmsg');if(m)m.textContent=tr(s)};
  const m0=$('#scanmsg'); if(m0)m0.innerHTML=uiWaitIn('Читаю фото…');
  const done=c=>scanGot(c);
  const qr=()=>{const m=$('#scanmsg');if(m)m.textContent=t('food.qrNoProduct')};
  const fail=()=>msg('Штрихкод на фото не знайдено. Спробуй зняти ближче, щоб смуги були різкі й уся ширина коду була у кадрі, або введи код вручну.');
  if('BarcodeDetector' in window){
    const det=scanDetector();
    if(det){
      createImageBitmap(f).then(b=>det.detect(b))
        .then(r=>{const raw=(r||[]).map(x=>x.rawValue), g=scanGtin(raw);g?done(g):raw.some(Boolean)?qr():fail()}).catch(fail);
      return;
    }
  }
  createImageBitmap(f,{imageOrientation:'from-image'})
    .then(b=>scanRead(b,true)).then(r=>{const g=r&&scanGtin(r.texts||[r.text]);g?done(g):r&&r.text?qr():fail()}).catch(fail);
}
let SCAN=null;
/* The camera: the back one, 1080p where the phone gives it (a small code
   needs the pixels), focusing continuously, and zoomed in a little where it
   can be — a tin held at arm's length then fills more of the frame. */
const SCAN_VIDEO={facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}};
function scanTune(track){
  try{
    const c=track.getCapabilities?track.getCapabilities():{}, adv=[];
    if(c.focusMode&&c.focusMode.indexOf('continuous')>=0)adv.push({focusMode:'continuous'});
    if(c.zoom&&c.zoom.max>=1.5)adv.push({zoom:Math.min(c.zoom.max,Math.max(c.zoom.min||1,1.6))});
    if(adv.length)track.applyConstraints({advanced:adv}).catch(function(){});
  }catch(e){}
}
function startScan(){
  const msg=s=>{const m=$('#scanmsg');if(m)m.textContent=tr(s)};
  const hit=c=>{if(SCANMODE!=='barcode'||!SCAN)return;scanFeedback();scanGot(c)};
  let audio=null; try{const A=window.AudioContext||window.webkitAudioContext;if(A)audio=new A()}catch(e){}
  /* One camera for the whole app (ui/camera.js): a second start stops the
     first, and a stream that arrives after the sheet was closed is stopped
     there and comes back as null. */
  const v0=$('#scanvideo'); if(!v0){if(audio&&audio.close)try{audio.close()}catch(e){}return}
  if(SCAN&&SCAN.t)clearTimeout(SCAN.t);
  SCAN=null;
  camOpen('scan',SCAN_VIDEO).then(stream=>{
    if(!stream){if(audio&&audio.close)try{audio.close()}catch(e){}return}
    const v=$('#scanvideo'); if(!v){stopScan();return}
    SCAN={stream:stream,audio:audio};
    v.setAttribute('playsinline','');v.muted=true;
    camShow(v,stream);
    scanTune(stream.getVideoTracks()[0]);
    const det=('BarcodeDetector' in window)?scanDetector():null;
    if(!det&&!scanWorker()){msg(t(osKind()==='iphone'?'food.scanNoWorker':'food.scanNoWorkerDev'));return}
    const me=SCAN;
    const next=()=>{if(SCAN!==me)return;me.t=setTimeout(frame,66)};       // at most ~15 a second
    const frame=()=>{
      if(SCAN!==me)return;
      if(SCANMODE!=='barcode'||!v.videoWidth){next();return}
      if(det){det.detect(v).then(r=>{const raw=(r||[]).map(x=>x.rawValue), g=scanGtin(raw);if(g)hit(g);else{if(raw.some(Boolean))scanNoProduct();next()}}).catch(next);return}
      createImageBitmap(v).then(b=>scanRead(b,false)).then(r=>{
        const g=r&&r.text?scanGtin(r.texts||[r.text]):null;
        if(g){hit(g);return}
        if(r&&r.text)scanNoProduct();
        if(r&&r.error&&SCANW_DEAD){msg(t('food.scanWorkerFail'));return}
        next()}).catch(next);
    };
    frame();
  }).catch(()=>msg('Камера недоступна. Відкрий сторінку через https і дозволь доступ, або введи код вручну.'));
}
/* A code was read and names no product (a QR with a link to a recipe or a site): said under the picture, once,
   while the camera goes on looking for the barcode. It used to be passed over in silence, which looked like a
   scanner that could not read. */
function scanNoProduct(){
  const m=$('#scanmsg'); if(!m||m.getAttribute('data-qr'))return;
  m.setAttribute('data-qr','1'); m.textContent=t('food.qrNoProduct');
}
/* Leaving the scanner stops the camera and the worker: nothing reads frames
   in the background. */
function stopScan(){
  if(CAM.owner==='scan'||CAM.paused==='scan')camClose();
  if(SCAN){
    if(SCAN.t)clearTimeout(SCAN.t);
    if(SCAN.audio&&SCAN.audio.close)try{SCAN.audio.close()}catch(e){}
    SCAN=null;
  }
  scanWorkerStop();
}
