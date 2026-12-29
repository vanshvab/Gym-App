/* OVERHUMAN — screen: training
   Plan, day list, logger, supersets, per-muscle feedback after a session.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   SCREEN: train
   ============================================================ */
/* The week on screen. Looking at another week is a glance, not a setting: it
   is never stored, so the plan cannot get stuck on a week someone peeked at. */
let VW=null;
const viewWeek=m=>(VW&&VW.id===m.id)?VW.w:mesoWeek(m);
const illWeek=(m,w)=>{const L=illLight(m,w);return !!(L&&L.span==='week')};   // an easier week after an illness is as far from failure
const rirLabel=(m,w)=>isDeload(m,w)||illWeek(m,w)?'5+':String(rirFor(m,w));

/* A plan day that loads a muscle past MUSCLE_DAY_MAX in one workout: a line of its own under the day card, a button
   that opens the full note — the recommended limit, the plan's figure and where the limit comes from (oddity 8; 27 Dec,
   Ivan: «немає де почитати, де розібратися… куди натиснути»). Its own button, since the card itself starts the day. */
function dayHeavyLine(m,di,w){
  const o=dayOverload(m,di,w)[0]; if(!o)return'';
  return'<button type="button" class="dhv tiny" data-day-heavy="'+di+'" onclick="dayHeavySheet(\''+safeId(m.id)+'\','+di+','+w+')">'+
    '<span class="grow">'+esc(t('train.dayHeavy',{muscle:mnIn(o.k),n:o.v,max:MUSCLE_DAY_MAX}))+'</span>'+icon('fwd',14)+'</button>';
}
function dayHeavySheet(id,di,w){
  const m=ST.mesos.find(x=>x.id===id), n=dayHeavyNote(m,di,w); if(!n)return;
  COACHLIST=[n]; coachSheet(0);
}
function viewTrain(){
  const m=ST.mesos.find(x=>x.active);
  return viewTrainBody(m);
}
function stimLine(st){return st.stim+' стим. повт.'+(st.unrated?' · без RIR: '+st.unrated:'')}
/* What the activity map adds up to: sessions, days that had movement of any
   other kind, and how many weeks in a row have had at least one of either.
   The streak is counted in weeks, not days: a plan with rest days in it
   would break a day streak every week by design, and a counter that is
   designed to break is a counter nobody looks at twice. */
function activityStats(days){
  const lift={},move={};
  ST.sessions.forEach(s=>{lift[s.date]=1});
  if(typeof acts==='function')acts().forEach(a=>{move[a.date]=1});
  const from=addDays(today(),-days+1);
  const inRange=d=>d>=from&&d<=today();
  let lifted=0,moved=0;
  Object.keys(lift).forEach(d=>{if(inRange(d))lifted++});
  Object.keys(move).forEach(d=>{if(inRange(d)&&!lift[d])moved++});
  return{lifted,moved,streak:weekStreak()};       // the one rule, domain/training.js
}
/* The wordmark, once. This used to be four brand elements stacked — the
   monogram tile, the wordmark, "Built, not born" and "Human is just the
   beginning." — on a screen whose app bar already says OVERHUMAN at the top.
   Five sightings of the same name before a single word of content. The
   monogram belongs on the home screen icon, which is where it already is. */
function brandBlock(){
  return'<img class="brandmark" src="icon-180.png" width="64" height="64" alt="OVERHUMAN">';
}
function viewTrainBody(m){
  /* An unfinished plan is the most likely thing the lifter came back for,
     so it sits above the invitation to start another one. */
  /* No brand, no second copy of the app bar's own subtitle, no centred
     column of slogans: a person with no plan needs to know what to tap.
     Two routes in, and the one that imports a history from another app,
     which is the third real way someone arrives here. */
  if(!m)return plansEntry()+(ST.planDraft?planDraftCard():'')+
    '<div class="card" style="margin-top:4px">'+
    uiTitle(esc(tr('З чого почнемо')),{sub:esc(tr('Далі сети, запас до відмови й розвантаження веде застосунок.'))})+
    '<button class="btn block primary" style="margin-top:18px" onclick="go(\'how\')">Обрати готову програму</button>'+
    '<button class="btn block ghost" style="margin-top:10px" onclick="mbQuick()">Скласти свою</button>'+
    '</div>'+
    '<button class="btn block ghost" style="margin-top:12px" onclick="go(\'progImport\')">Перенести з іншого застосунку</button>'+
    '<div class="traincal alone">'+(ST.sessions.length?gymCalendar():calBlock('gym'))+'</div>'+
    /* An imported history is shown at once, not only in Progress and Me. */
    (ST.sessions.length?'<div id="nohist" style="margin-top:14px">'+uiList([uiRow({label:t('train.history'),
      sub:t('train.historySub',{n:ST.sessions.length,date:fmtDate(ST.sessions.reduce((a,x)=>x.date>a?x.date:a,''))}),chev:true,onclick:"go('history')"})])+'</div>'+trainTiles():'')+
    (gearRow('all')?'<div style="margin-top:var(--sp-3)">'+uiList([gearRow('all')])+'</div>':'');

  const cur=mesoWeek(m), w=viewWeek(m), dl=isDeload(m,w), fin=mesoFinished(m);
  const back=canReopenWeek(m), backNow=!!back&&iso(new Date(m.skip[back].at||0))===today();
  let h=plansEntry()+planDaysRow()+(backNow?reopenCard(m):'')+(fin?'':overdueCard(m,w))+trainSignals(m)+trainBento(m,w);
  h+=instCard();                     // put the app on the phone, asked once (ui/install-card.js)
  h+='<div class="sechead"><div class="sectitle">Тижні</div>'+infoBtn('RIR')+'</div>';
  h+='<div class="weeks">';
  /* A block shows all of its weeks: that is its shape. A plan run without a
     block has no shape to show and no last week, so its strip is a window —
     the week ahead and the four before it — and does not grow by a tile a
     week for as long as the plan is trained. */
  for(let i=m.plain?Math.max(1,totalWeeks(m)-4):1;i<=totalWeeks(m);i++){
    const d=isDeload(m,i);
    /* Shown, not chosen: weeks only go forward, one after the other. */
    h+='<div class="wk '+(d?'dl':'')+'" aria-current="'+(i===w)+'">'+
      '<b>'+(d?'DL':'W'+i)+'</b><i>RIR '+rirLabel(m,i)+'</i></div>';
  }
  h+='</div>';
  /* The block's shape in words, and its length behind a tap (blockSheet). */
  if(!m.plain)h+='<div id="blockrow">'+uiList([uiRow({label:t('block.weekOf',{w:Math.min(w,totalWeeks(m)),n:totalWeeks(m)}),
    sub:t('block.shape',{n:m.weeks}),chev:blockCanResize(m),onclick:blockCanResize(m)?"blockSheet('"+m.id+"')":''})])+'</div>';

  if(dl)h+='<div class="card" style="margin-top:12px"><b class="sm">Тиждень розвантаження</b>'+
    '<p class="tiny muted" style="margin:7px 0 0">Половина сетів і повторів, вага першого тижня; у другій половині тижня — половина ваги. '+
    'Розвантаження — частина програми, не пауза в ній.</p></div>';

  /* A peak that is on stands above the days it changes (ui/plan-peak-screen.js). */
  if(peakOn(m))h+='<div id="peakrow">'+uiList([peakRow(m)])+'</div>';
  h+='<div class="sectitle">'+esc(t('day.trainDays'))+'</div><div class="stack even">';
  let doneN=0;
  const recIdx=(!fin&&w===cur)?weekRecDay(m,w).day:-1;
  m.days.forEach((d,i)=>{
    const done=dayDone(m,w,i); if(done)doneN++;
    const sets=d.slots.reduce((a,_,si)=>a+plannedSets(m,i,si,w),0);
    const empty=!d.slots.length;
    h+='<button class="daycard '+(done?'done':'')+(i===recIdx?' next':'')+'" data-day="'+i+'" onclick="'+(empty&&!done?'emptyDay(\''+m.id+'\','+i+','+w+')':'startDay(\''+m.id+'\','+i+','+w+')')+'">'+
      '<span class="idx">D'+(i+1)+'</span><span class="grow"><span class="nm">'+esc(dayBare(d.name))+'</span>'+
      '<div class="tiny muted">'+(empty?esc(tr('порожній — заповни або почни й додавай по ходу')):d.slots.length+' '+exWord(d.slots.length)+' · '+sets+' '+setWord(sets))+'</div></span>'+
      (done?'<span class="pill ok">Готово</span>':i===recIdx?'<span class="pill">'+esc(t('train.nextDay'))+'</span>':'<span class="dim">›</span>')+'</button>'+dayHeavyLine(m,i,w);
  });
  h+='</div>';
  /* A day more, where the days are (22 Dec): it was only behind Manage › Plan and volume. */
  if(!fin&&m.days.length<PLAN_DAY_MAX)h+='<button class="btn block" id="addday" style="margin-top:var(--sp-3)" onclick="trainAddDay(\''+m.id+'\')">'+icon('plus',18)+' '+esc(t('train.addDay'))+'</button>';
  if(!fin&&w===cur&&doneN<m.days.length&&(doneN>0||weekOverdue(m,w)))
    h+='<button class="btn sm ghost block" id="endweek" style="margin-top:var(--sp-3)" onclick="endWeekSheet(\''+m.id+'\')">'+esc(t('train.endWeek'))+'</button>';
  /* From the day after, the way back to the ended week waits here, not as a card over the page. */
  if(back&&!backNow)h+='<button class="btn sm ghost block" id="reopenweek" style="margin-top:10px" onclick="reopenWeekDo(\''+m.id+'\')">'+esc(t('train.reopenWeekN',{w:back}))+'</button>';

  /* The rest of the training section as one grouped list, each row with what
     is behind it: an icon, the name and a line from the data. */
  /* the history strip, between the days and Manage (ia.md 3.1) */
  h+=historyStrip();
  h+=trainManage(m,w);
  h+=garminSendBlock(m,w);           // a block of its own: ui/garmin-send.js
  return h;
}
/* The plan's own editor adds the day and asks for its first exercise. */
function trainAddDay(id){go('mesoEdit',{id:id});peAddDay()}
function trainManage(m,w){
  const sets=m.days.reduce((a,d,i)=>a+d.slots.reduce((b,_,si)=>b+plannedSets(m,i,si,w),0),0);
  const own=(ST.customEx||[]).length;
  return'<div id="trainmanage"><div class="sectitle">'+esc(t('train.manage'))+'</div>'+uiList([gearRow('gym'),
    uiRow({pic:uiPic('meso'),label:'План і обʼєм',onclick:"go('mesoEdit',{id:'"+m.id+"'})",chev:true,rawSub:true,
      sub:t('train.planLine',{n:sets,name:m.name||''})}),
    /* Peak for a record (ui/plan-peak-screen.js): its state, the test date the moment it moves. */
    peakOn(m)?null:peakRow(m),
    uiRow({pic:uiPic('barbell'),label:'Вправи',onclick:"go('exList')",chev:true,rawSub:true,
      sub:own?t('train.exSubOwn',{n:CAT.length,c:own}):t('train.exSub',{n:CAT.length})}),
    uiRow({pic:uiPic('download'),label:'Інша програма',onclick:"go('how')",chev:true,rawSub:true,sub:t('train.otherSub')})
  ].filter(Boolean))+'</div>';
}
function emptyDay(id,i,w){
  const m=ST.mesos.find(x=>x.id===id), d=m&&m.days[i]; if(!d)return;
  sheet('<h3>'+esc(dayBare(d.name))+'</h3>'+
    '<p class="muted sm" style="margin-top:6px">У плані цей день ще порожній.</p>'+
    '<button class="btn block primary wkstart" style="margin-top:14px" onclick="closeSheet();startDay(\''+id+'\','+i+','+w+')">Почати й додавати по ходу</button>'+
    '<p class="tiny muted center" style="margin:6px 0 0">Після тренування вправи збережуться як цей день.</p>'+
    '<button class="btn block" style="margin-top:12px" onclick="closeSheet();go(\'mesoEdit\',{id:\''+id+'\'})">Заповнити зараз</button>');
}
/* Another open day of this week instead of the recommended one. A popup: a
   choice between a few things. Days already done are not offered — doing one
   again is still possible from the day list below the hero. */
function otherDaySheet(id){
  const m=ST.mesos.find(x=>x.id===id); if(!m)return;
  const w=mesoWeek(m), rec=weekRecDay(m,w).day, recent=muscleTiredness();
  const done=m.days.length-openDays(m,w).length;
  sheet('<h3>'+esc(t('train.otherDayTitle'))+'</h3><p class="tiny dim" id="weekdone">'+esc(t('train.weekDone',{n:done,m:m.days.length}))+'</p><div class="menu emenu">'+
    openDays(m,w).map(i=>{
      const d=m.days[i], tired=dayMuscles(m,i).filter(k=>recent[k]);
      return'<button data-day="'+i+'" onclick="closeSheet();startDay(\''+id+'\','+i+','+w+')"><span class="emic"><b>D'+(i+1)+'</b></span><span class="grow">'+esc(dayBare(d.name))+
        '<small>'+esc(i===rec?t('train.recommended'):tired.length?t('train.tiredLine',{list:tired.map(mn).join(', ')}):t('train.restedLine'))+'</small></span></button>';
    }).join('')+'</div>');
}
/* Ending the week by hand: what is skipped is said before anything happens. */
function endWeekSheet(id){
  const m=ST.mesos.find(x=>x.id===id); if(!m)return;
  const w=mesoWeek(m), S=weekSkipSummary(m,w);
  sheet('<h3>'+esc(t('train.endWeekQ',{w:w}))+'</h3>'+
    '<p class="muted sm" id="endsum">'+esc(t('train.skippedDays',{n:S.days.length}))+': '+
      esc(S.days.map(d=>'D'+(d+1)+' '+dayBare(m.days[d].name)).join(', '))+'</p>'+
    (S.mus.length?'<p class="muted sm" style="margin-top:8px">'+esc(t('train.skippedMus',{list:S.mus.map(mn).join(', ')}))+'</p>':'')+
    '<p class="tiny dim" style="margin-top:8px">'+esc(t('train.endWeekHow'))+'</p>'+
    '<div class="row" style="margin-top:14px"><button class="btn grow" onclick="closeSheet()">'+esc(tr('Скасувати'))+'</button>'+
    '<button class="btn grow primary" id="endweekok" onclick="endWeekDo(\''+id+'\')">'+esc(t('train.endWeek'))+'</button></div>');
}
function endWeekDo(id){
  const m=ST.mesos.find(x=>x.id===id); if(!m){closeSheet();return}
  const w=mesoWeek(m);
  endWeek(m,w);closeSheet();VW=null;render();
  toast(t('train.weekEnded',{w:w}),{kind:'info',action:{label:t('train.reopenWeek'),fn:function(){reopenWeek(m);render()}}});
}
function reopenWeekDo(id){reopenWeek(ST.mesos.find(x=>x.id===id));VW=null;render()}
/* A week ended by hand today: it can still be taken back. */
function reopenCard(m){
  const w=canReopenWeek(m); if(!w)return'';
  return'<div class="card" id="reopencard" style="margin-bottom:var(--sp-3)"><b class="sm">'+esc(t('train.weekEndedCard',{w:w,n:(m.skip[w].days||[]).length}))+'</b>'+
    '<p class="tiny muted" style="margin:7px 0 0">'+esc(t('train.reopenUntil'))+'</p>'+
    '<button class="btn sm block" style="margin-top:12px" onclick="reopenWeekDo(\''+m.id+'\')">'+esc(t('train.reopenWeek'))+'</button></div>';
}
/* Seven days into a week with days still open: ask, close nothing. */
function overdueCard(m,w){
  const d=weekOverdue(m,w); if(!d)return'';
  const open=openDays(m,w).length, rec=weekRecDay(m,w).day;
  return'<div class="card" id="overduecard" style="margin-bottom:var(--sp-3)"><b class="sm">'+esc(t('train.weekRuns',{w:w,n:d}))+' · '+esc(t('train.daysLeft',{n:open}))+'</b>'+
    '<div class="row" style="margin-top:12px"><button class="btn sm primary grow wkstart" onclick="startDay(\''+m.id+'\','+rec+','+w+')">'+esc(t('train.doRest'))+'</button>'+
    '<button class="btn sm grow" onclick="endWeekSheet(\''+m.id+'\')">'+esc(t('train.endWeek'))+'</button></div></div>';
}

/* What the block is telling the lifter. MRV is surfaced here, not buried. */
function trainSignals(m){
  let h='';
  if(mesoFinished(m))return'<div class="card" style="margin-bottom:14px"><b class="sm">Блок завершено</b>'+
    '<p class="tiny muted" style="margin:7px 0 0">Розвантаження позаду. Наступний блок починається знову з малого обʼєму.</p>'+
    '<div class="row" style="margin-top:12px"><button class="btn primary sm grow" onclick="startRepeat(\''+m.id+'\')">Повторити програму</button>'+
    '<button class="btn sm grow" onclick="go(\'how\')">Обрати іншу</button></div></div>';
  /* Gone into the deload early and not trained it yet: it can be taken back. */
  if(deloadCanUndo(m))h+='<div class="card" id="dlundo" style="margin-bottom:14px"><b class="sm">'+esc(t('deload.earlyTitle',{w:endedWeek(m)+1}))+'</b>'+
    '<p class="tiny muted" style="margin:7px 0 0">'+esc(t('deload.earlySub',{n:m.ended.planned}))+'</p>'+
    '<button class="btn sm block" id="dlundobtn" style="margin-top:12px" onclick="deloadUndoTap(\''+m.id+'\')">'+esc(t('deload.undo'))+'</button></div>';
  const sg=mesoSignals(m);
  /* In the deload nothing is left to act on; the finding is simply kept in view. */
  if(!sg.live)return h+(sg.atMRV.length?'<div class="card" style="margin-bottom:14px"><b class="sm">MRV цього блоку: '+sg.atMRV.map(mn).join(', ')+'</b>'+
    '<p class="tiny muted" style="margin:7px 0 0">Ці межі збережено в профілі — наступний блок їх уже врахує.</p></div>':'');
  if(sg.endNow)h+='<div class="card" style="margin-bottom:14px"><b class="sm">Час на розвантаження</b>'+
    '<p class="tiny muted" style="margin:7px 0 0">Уперлись у MRV: '+sg.atMRV.map(mn).join(', ')+
    '. Це половина груп або більше — далі накопичувати нема куди.</p>'+
    '<button class="btn primary sm block" id="dlask" style="margin-top:12px" onclick="deloadSheet(\''+m.id+'\')">'+esc(t('deload.see'))+'</button></div>';
  else if(sg.atMRV.length)h+='<div class="card" style="margin-bottom:14px"><b class="sm">MRV: '+sg.atMRV.map(mn).join(', ')+'</b>'+
    '<p class="tiny muted" style="margin:7px 0 0">Двічі поспіль не вдалось повторити повтори минулого тижня.'+
    (sg.rec.length?' Наступна сесія для цих груп — відновлювальна: половина сетів, повторів і ваги.':' Сетів тепер менше, ніж було на межі.')+'</p></div>';
  /* The diet's hold on set additions, beside the cards about MRV and the deload (dietSetsRule). */
  const dh=typeof dietSetsRule==='function'?dietSetsRule():null;
  if(dh&&dh.hold)h+='<div class="card" id="diethold" style="margin-bottom:14px"><b class="sm">'+esc(t('train.dietHold'))+'</b>'+
    '<p class="tiny muted" style="margin:7px 0 0">'+esc(dietHoldWhy(dh))+' '+abbrMark(esc(t('train.dietHoldKeep')))+'</p></div>';
  if(sg.watch.length)h+='<div class="card" style="margin-bottom:14px"><b class="sm">Повтори просіли: '+sg.watch.map(mn).join(', ')+'</b>'+
    '<p class="tiny muted" style="margin:7px 0 0">Один раз — ще не висновок. Сети не додаю; якщо повториться — це MRV.</p></div>';
  return h;
}
/* Going into the deload now (domain/deload.js, the self-learning chat's):
   the case in numbers — which muscles hit their ceiling — and the coming week
   as planned next to the deload week that would replace it, per muscle and in
   total. Apply cuts accumulation; until the deload is trained it can be undone. */
function deloadSheet(id){
  const m=ST.mesos.find(x=>x.id===id), A=m&&deloadAdvice(m); if(!A){closeSheet();render();return}
  const rows=Object.keys(A.muscles).filter(k=>MUS[k]).sort((a,b)=>A.muscles[b].before-A.muscles[a].before).map(k=>
    uiRow({label:mn(k),value:fmtNum(A.muscles[k].before)+' → '+fmtNum(A.muscles[k].after)}));
  const rirB=A.days[0]&&A.days[0].rows[0]?A.days[0].rows[0].before.rir:null;
  sheet('<h3>'+esc(t('deload.title'))+'</h3>'+
    '<p class="tiny dim">'+abbrMark(esc(t('deload.why',{n:A.atMRV.length,of:A.trained.length,list:A.atMRV.map(mn).join(', ')})))+'</p>'+
    '<div class="k-sec" style="margin-top:12px">'+esc(t('deload.compare',{w:A.next}))+'</div>'+
    '<div id="dlrows">'+uiList(rows.concat([uiRow({label:t('deload.total'),value:fmtNum(A.sets.before)+' → '+fmtNum(A.sets.after),cls:'dltot'}),
      uiRow({label:'RIR',value:(rirB==null?'—':fmtNum(rirB))+' → '+fmtNum(DELOAD_RIR)})]))+'</div>'+
    '<p class="tiny dim">'+esc(t('deload.how'))+'</p>'+
    (function(){const dh=typeof dietSetsRule==='function'?dietSetsRule():null;
      return dh&&dh.hold?'<p class="tiny dim" id="dldiet"><b>'+esc(t('train.dietHold'))+'</b><br>'+esc(dietHoldWhy(dh))+'</p>':''})()+
    '<div class="k-stack" style="margin-top:12px">'+uiBtn(t('deload.apply'),"deloadApplyTap('"+id+"')",'primary',' id="dlapply"')+
    '<p class="tiny dim">'+esc(t('deload.undoNote'))+'</p></div>');
}
/* Why the diet holds the sets, in one sentence with its number. */
function dietHoldWhy(dh){
  if(!dh||!dh.hold)return'';
  if(dh.why==='deficit')return t('train.dietHoldDeficit',{n:fmtNum(Math.round(dh.deficit))});
  if(dh.why==='rate')return t('train.dietHoldRate',{pct:fmtNum(dh.pct,{maximumFractionDigits:2})});
  return t('train.dietHoldFloor');
}
function dietHoldSheet(){
  const dh=typeof dietSetsRule==='function'?dietSetsRule():null; if(!dh||!dh.hold){closeSheet();return}
  sheet('<h3>'+esc(t('train.dietHold'))+'</h3><p class="sm">'+esc(dietHoldWhy(dh))+'</p><p class="tiny dim">'+abbrMark(esc(t('train.dietHoldKeep')))+'</p>');
}
function deloadApplyTap(id){
  const m=ST.mesos.find(x=>x.id===id);
  if(m&&deloadStart(m)){VW=null;toast(t('deload.started'))}
  closeSheet();render();
}
function deloadUndoTap(id){
  const m=ST.mesos.find(x=>x.id===id);
  if(m&&deloadUndo(m)){VW=null;toast(t('deload.undone'))}
  render();
}
function startRepeat(id){
  const m=ST.mesos.find(x=>x.id===id); if(!m)return;
  planSwitch({off:null,go:function(){
    const next=repeatMeso(m);activateMeso(next);planMove(next,planFolderOf(m));planTagsCopy(m,next);
    VW=null;NAV=[];toast('Новий блок розпочато');render();
  }});
}

/* The tab opens on what matters today, in tiles, before any list. */
/* Ukrainian counts in threes: 1 вправа, 2 вправи, 5 вправ. Getting this
   wrong is the kind of small thing that makes an app read as translated. */
/* "тренування" is both one workout and two of them, so the dictionary cannot
   tell the English singular from the plural by the Ukrainian word alone — it
   would answer "1 workouts". English is therefore chosen here, the way the
   import screen already chooses it, and only Ukrainian goes through the
   three forms. */
function wordSessions(n){
  if(typeof LANGUAGE==='function'&&LANGUAGE()==='en')return Math.abs(n)===1?'workout':'workouts';
  return plural3(n,'тренування','тренування','тренувань');
}
function plural3(n,one,few,many){
  /* English has two forms, and its singular is for 1 alone: "21 вправа" is
     "21 exercises". The dictionary then turns one and many into English. */
  if(typeof LANGUAGE==='function'&&LANGUAGE()==='en')return Math.abs(n)===1?one:many;
  const a=Math.abs(n)%100, b=a%10;
  if(a>10&&a<20)return many;
  if(b>1&&b<5)return few;
  if(b===1)return one;
  return many;
}
const exWord=n=>plural3(n,'вправа','вправи','вправ');
const setWord=n=>plural3(n,'сет','сети','сетів');
const dlNow=(m,w)=>!!(m&&isDeload(m,w));

/* The day in three figures. Its minutes are the model's (domain/session-time.js), on the person's own scale and to five
   minutes, as the draft and the program screen say them; with nothing to count them from, there are two figures. */
function dayFigures(m,di,w,ex,sets){
  const day={slots:m.days[di].slots.map((x,si)=>Object.assign({},x,{sets:illPlanned(m,di,si,w)}))};
  const min=sets>0?timeRange([day],timeScale(ST.sessions).scale):'';
  return'<div class="dc-fig">'+[t('train.figEx',{n:ex}),t('train.figSets',{n:sets})].concat(min?[t('train.figMin',{n:min})]:[])
    .map(x=>'<div>'+esc(x).replace(/\d+/,n=>'<b>'+n+'</b>')+'</div>').join('')+'</div>';
}
function trainBento(m,w){
  const planned=m?m.days.length:0;
  const fin=!!m&&mesoFinished(m);
  /* Any open day of the week may be next; the one recommended is the one
     whose muscles have had the most rest (domain/week-flow.js). */
  const nextIdx=(m&&!fin)?weekRecDay(m,w).day:-1;
  const next=nextIdx>=0?m.days[nextIdx]:null;

  /* The next session is the thing the screen is for: one block, one button (ui/day-card.js). */
  let h='';
  if(next){
    h+=illNow()?illCard(m,w,nextIdx):gymDayCard(m,w,nextIdx)+illRow();
  }else{
    h+='<div class="hero">'+
      '<h3 style="margin:0;font-size:calc(22px + 17px*(var(--ts,1) - 1))">'+(fin?'Блок завершено':'Тиждень закрито')+'</h3>'+
      '<div class="tiny muted" style="margin-top:5px">'+(fin?'Час зібрати наступний.':'Усі '+planned+' '+exWord(planned)+' цього тижня зроблено.')+'</div>'+
      (fin?'<button class="btn block primary" style="margin-top:14px" onclick="go(\'how\')">Наступний блок</button>':'')+
      '</div>';
  }
  return h+'<div class="traincal">'+gymCalendar()+'</div>'+trainTiles();
}
/* The tiles under the calendar: body weight and this week's stimulating reps. Also shown with no plan at all — right after an import from
   Hevy the history and the weigh-ins are there, and the screen should say so
   rather than look empty. */
function trainTiles(){
  const wk=weekStart(today()), st=stimIn(wk,addDays(wk,7)), bw=ST.profile.bw[0], wp=weightPace();
  let h='<div class="bento even">';
  /* The pace is weightPace(), the line every screen shows; its text never
     carries a signed zero. With too few weigh-ins for a pace it says nothing. */
  h+=tile({cap:'Вага тіла',sub:wp?weightPaceText(wp):(bw?'':'запиши в профілі'),
    cls:'tall',value:bw?fmtNum(bw.kg):'—',unit:bw?'кг':''});
  /* A pair, not a tile and a half-empty row. The weight tile took one column
     and the next tile spanned two, so the cell beside the weight stayed
     blank and the screen read as a layout that had failed. */
  h+=tile({cap:'Стим. повтори',capInfo:'STIM',sub:'цього тижня'+(st.unrated?' · '+t('train.unrated',{n:st.unrated}):''),cls:'tall',
    value:st.stim,unit:'повт.',onclick:'stimSheet()'});
  h+='</div>';
  return h;
}
function stimSheet(){
  sheet('<h3>Стимулюючі повтори</h3>'+
    '<p class="muted sm">Повтор росту — той, що зроблений близько до відмови: мʼяз уже повністю ввімкнений і рухається повільно. '+
    'У кожному сеті рахуються останні пʼять повторів перед відмовою: сет із запасом 2 дає три, із запасом 5 і більше — жодного.</p>'+
    '<p class="muted sm" style="margin-top:10px">Тоннаж цього не бачить: 100 кг на 10 разів із запасом 4 і 100 кг на 10 до відмови важать однаково, а дають різне.</p>'+
    '<p class="muted sm" style="margin-top:10px">Це орієнтир для порівняння своїх тижнів, а не вимір. Сети без записаного RIR не вгадуються — вони просто не входять у число.</p>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="closeSheet()">Зрозуміло</button>');
}

/* ---------- start / resume a session ---------- */
function startDay(mesoId,dayIdx,week){
  if(ST.draft){toast('Спочатку заверши поточне тренування');openLog();return}
  /* The new number of days begins today and the app has been open since yesterday (domain/plan-days.js). */
  if(planDaysDue()){save();render();toast(t('pdays.takenNow'),{kind:'ok'});return}
  /* Marked ill: better, or train all the same (ui/ill-card.js). */
  if(illAsk(mesoId,dayIdx,week))return;
  /* After a long break: how to come back to the block (ui/plan-sheet.js). */
  if(planBackAsk(mesoId,dayIdx,week))return;
  /* Legs still recovering from cardio: a short choice first (🧠 ui/ready-hint.js). */
  if(typeof legsAsk==='function'&&legsAsk(mesoId,dayIdx,week))return;
  /* Before the first workout: the safety screen (ui/safety.js), then the same start with all that follows it. */
  const go=()=>startDayGo(mesoId,dayIdx,week);
  if(!safetyFirst(go))go();
}
function startDayGo(mesoId,dayIdx,week){
  /* The start's sound (ui/sounds.js; none unless chosen), from this tap. */
  sndPlay('start');
  const m=ST.mesos.find(x=>x.id===mesoId);
  if(dayDone(m,week,dayIdx)){
    confirmSheet('Цей день уже записано','Почати його ще раз? У тижні зʼявиться друге тренування цього дня.','Почати ще раз',function(){beginDay(m,dayIdx,week);wcAsk()});
    return;
  }
  beginDay(m,dayIdx,week);
  wcAsk();
}
/* An empty set in the shape its movement records. */
/* Which of a set's numbers the app filled in (s.as {w,reps}), rather than
   the lifter: a suggestion, drawn dim until typed over or ticked. Cleared by
   writing false, never by deleting a field (CLAUDE.md, state). */
const setSug=(s,k)=>!!(s&&s.as&&s.as[k]===true);
function setOwn(s,k){if(setSug(s,k))s.as=Object.assign({},s.as,{[k]:false})}
function newSetFor(tk,w){
  const st={w:w==null?'':w,reps:'',rir:'',done:false,warm:false,fail:false,as:{w:w!=null&&w!==''&&w!==0,reps:false}};
  if(tk==='time'||tk==='dur')st.sec='';
  if(tk==='dist'){st.km='';st.sec=''}
  if(tk==='reps'&&st.w==='')st.w=0;
  /* A block of time has no weight and no repetitions. Leaving the fields on
     it is how "Reps 1-1" got into a warm-up in the first place. */
  if(tk==='dur'){st.w='';st.reps='';st.rir=''}
  return st;
}
/* `off` — one workout off plan (ui/plan-switch.js): the day is taken from
   `m` as it stands, but the workout belongs to no plan. It carries no plan id
   and no week, so it marks no day of any block done, moves no week on and
   feeds no plan's progression; it is history, and the week's volume counts
   it like any other session. `m` may be a plan that was never stored. */
function beginDay(m,dayIdx,week,off){
  if(safetyFirst(()=>beginDay(m,dayIdx,week,off)))return;
  const day=m.days[dayIdx], dl=isDeload(m,week), st=m.mus||{}, groups=slotGroups(day.slots);
  /* A peak for a record is on (domain/plan-peak.js): the chosen lifts take their
     week of the peak, every other slot half its sets. Never on a workout off plan. */
  const pk=off?null:peakOf(m), pkK=pk?peakWeekOf(pk,today()):0, pkDay=pkK?peakDay(m,pk,dayIdx,pkK,today()):null;
  const easy=off?null:illLight(m,week);                            // the first workouts after an illness (domain/ill.js)
  const entries=day.slots.map((sl0,si)=>{
    const pd=pkDay&&pkDay[si];
    if(pd&&pd.peak&&!backAt(pd.exId))return peakEntry(pd,si,groups);
    const sl=sl0, ex=exById(sl.exId), ks=ex?ex.pri:[];
    const rec=!dl&&!easy&&ks.some(k=>st[k]&&st[k].rec==='due');            // RP recovery session for this muscle
    const back=!dl&&ks.some(k=>st[k]&&st[k].resume&&st[k].resume.week===week&&st[k].resume.day===dayIdx);
    const tk=exTrack(ex), timed=!trackHasReps(tk), ts=trackSlot(tk);
    let n=easy?illPlanned(m,dayIdx,si,week):plannedSets(m,dayIdx,si,week); if(rec)n=Math.max(1,Math.ceil(n/2));
    if(pd&&!dl&&!pd.peak)n=pd.sets;                                              // the rest of a peak week: half the sets
    /* One block, whatever the plan says: a warm-up done three times with a
       rest between is not a warm-up. */
    if(!trackHasSets(tk))n=1;
    let sg=timed?null:suggestLoad(sl.exId,m,week,{dayIdx,lo:sl.repLow,hi:sl.repHigh,rec,minRIR:back?2:0});
    /* Nothing logged here yet: the starting weight the program came with
       (domain/meso.js slotStartW), until the first set of it is logged. */
    if(!sg&&!timed&&slotStartW(sl,rec))sg={w:easy?roundLoad(slotStartW(sl,rec)*ILL.W):slotStartW(sl,rec),reps:null,why:t('imp.startHint')};
    const rir=rec||dl||timed||easy?null:Math.max(targetRIR(m,week,sl.exId),back?2:0);
    const sets=[];
    for(let i=0;i<n;i++)sets.push(newSetFor(tk,sg?sg.w:''));
    const mk=slotFinisher(m,week,sl,rec||!!easy);
    /* A set the plan marks to failure (sl.tech fail, domain/plan-edit.js) — never in a deload or a lighter day. */
    if(sl.tech&&sl.tech.kind==='fail'&&!rec&&!dl&&!easy&&!timed)(sl.tech.scope==='all'?sets:sets.slice(-1)).forEach(x=>{x.fail=true;x.rir=0});
    return{exId:sl.exId,src:si,sets,...exNoteStart(sl.exId,sl.note),rest:sl.rest>0?sl.rest:null,hint:sg?sg.why:null,ss:groups[si],rec,...(mk?{mini:mk}:{}),
      tgt:{w:sg?sg.w:null,reps:sg?sg.reps:null,rir,lo:timed?null:(sl.repLow||null),hi:timed?null:(sl.repHigh||null),sec:timed?(sl.sec||ts.sec):null}};
  });
  /* Today's soreness answers from the home screen stand in the workout's
     soreness rows already (domain/soreness.js); the lifter can change them. */
  const soreFb={};
  /* The home answer in RP's terms for the set table: fresh = healed a while
     ago (1, the careful one of "all good"), a bit or strongly = still sore (3). */
  entries.forEach(en=>{const ex=exById(en.exId);if(ex)ex.pri.forEach(k=>{const a=soreNow(k);if(a)soreFb[k]={sore:a.level>0?3:1,src:'home',strong:a.level===2}})});
  /* The plan's side first, then the body as it is today: a movement that loads a marked place gets a stand-in or leaves
     its place empty (domain/avoid.js draftGate). The plan itself is not touched. */
  const snap=planSnapshot(entries);
  if(easy)snap.forEach(p=>{p.rec=true});                            // fewer sets for these days only: never written into the plan
  draftGate({entries,mesoId:off?null:m.id,week,dayIdx});
  /* Two or three ramping sets before the first heavy lift of each muscle,
     marked warm-up so they count towards nothing (domain/warmup.js). Added
     before the plan snapshot, which reads working sets only. */
  /* A number of warm-up sets the plan sets for a movement (sl.wu, domain/plan-edit.js) wins over the rule, 0 included. */
  const autoW=autoWarmOn()?warmupTargets(entries):[];
  entries.forEach((en,i)=>{
    const sl=en.src!=null?day.slots[en.src]:null, own=!!sl&&typeof sl.wu==='number';
    if(!(own?sl.wu>0:autoW.includes(i)))return;
    const W=+(en.tgt.w||(en.sets[0]&&en.sets[0].w)||0);
    let ramp=warmupRamp(W,exById(en.exId));
    if(own)ramp=warmRepsFor(sl.wu,ramp.length?ramp:warmRepsFor(sl.wu,WARM_STEPS_LIGHT.map(x=>x[1])).map(r=>({w:'',reps:r})));
    en.sets=ramp.map(r=>Object.assign(newSetFor('wr',r.w),{reps:r.reps,warm:true,gw:r.w,as:{w:true,reps:true}})).concat(en.sets);
  });
  /* `plan` is the plan's side of this day as it stood at the start; the finish
     compares the session with it (domain/session.js). */
  ST.draft=off?
    {id:uid(),date:today(),started:Date.now(),mesoId:null,week:0,dayIdx:0,fb:soreFb,
      off:{from:m.name||'',day:dayBare(day.name)},dayName:dayBare(day.name),title:{off:true,name:dayBare(day.name)},
      entries,plan:snap,rest:null,restOwn:true,fin:{}}:
    {id:uid(),date:today(),started:Date.now(),mesoId:m.id,week,dayIdx,fb:soreFb,peak:pkK||undefined,peakOf:pkK?pk.start:undefined,easy:easy?1:undefined,
    dayName:'D'+(dayIdx+1)+' · '+dayBare(day.name)+' · '+(dl?'DELOAD':'W'+week),title:{n:dayIdx+1,name:dayBare(day.name),w:week,dl:!!dl},entries,plan:snap,rest:null,restOwn:true,fin:{}};
  /* The day's answers from the day card — lighter legs, today's budget
     (🧠 domain/day-ready.js) — after the snapshot, so a set taken off today
     is never written back into the plan. */
  if(!off&&typeof dayBrainApply==='function')dayBrainApply(ST.draft,m);
  /* The warm-up and cool-down blocks, after the plan snapshot: they are not
     the plan's, and the snapshot's rows are matched by slot index. */
  wcApply(ST.draft);
  gymBegin(ST.draft);
  VW=null;LOGY=0;save();openLog();
}

/* A chosen lift on a day of its peak: the week's sets at the week's load, and the
   single first in the third week (domain/plan-peak.js peakWork). */
function peakEntry(pd,si,groups){
  const wk=pd.work, tk=exTrack(exById(pd.exId)), sets=[];
  /* `gw`: the app chose these loads (validate.js, judgeSet 7) — a peak's 107.5 is not a typo on a 10 kg step */
  if(wk.top)sets.push(Object.assign(newSetFor(tk,wk.top.w),{reps:wk.top.reps,gw:wk.top.w,as:{w:true,reps:true}}));
  for(let i=0;i<wk.sets;i++)sets.push(Object.assign(newSetFor(tk,wk.w),{reps:wk.reps,gw:wk.w,as:{w:true,reps:true}}));
  return{exId:pd.exId,src:si,sets,...exNoteStart(pd.exId,''),rest:PEAK_REST_SEC,hint:t('peak.hint',{pct:Math.round(wk.pct*100)}),ss:groups[si],rec:false,peak:1,
    tgt:{w:wk.w,reps:wk.reps,rir:wk.rir,lo:wk.reps,hi:wk.reps,sec:null}};
}

/* A workout with nothing in it and no plan behind it: exercises are added as
   it goes (addEntry). It belongs to no plan and no week, so like a workout off
   plan it moves no block on and feeds no progression; it is history. Its name
   is "Workout · 14 Dec", written in the language it was started in, the way
   an imported workout's is (data/workout-import.js); the header reads it
   afresh from title.empty. */
function beginEmpty(){
  if(ST.draft){openLog();return}
  if(safetyFirst(beginEmpty))return;
  sndPlay('start');
  const date=today();
  ST.draft={id:uid(),date:date,started:Date.now(),mesoId:null,week:0,dayIdx:0,fb:{},
    dayName:t('train.emptyTitle',{date:fmtD(date)}),title:{empty:true},
    entries:[],plan:planSnapshot([]),rest:null,restOwn:true,fin:{}};
  gymBegin(ST.draft);
  VW=null;LOGY=0;save();openLog();
}

/* ============================================================
   SCREEN: logger
   ============================================================ */
/* ---------- dumbbell weight: one dumbbell or both ----------
   Ivan, 7 Dec: "30 kg is ONE dumbbell, per arm — show how to enter the
   weight, or ask". A pair of dumbbells (or kettlebells) is kept as ONE
   value in the state, the weight of one — Hevy's and Strong's convention,
   and what his Hevy history holds — whatever he types in. Per movement he
   says whether he types one dumbbell or both together; the logger shows and
   reads in that, so 30 (one) and 60 (together) are the same set with the
   same tonnage: both dumbbells, 60 a rep (exBells, domain/load.js). Asked once, at the first ticked set of such a
   movement; the chip under the movement's name says it and changes it.
   A single-arm movement holds one dumbbell by definition: not asked. */
function wPair(exId){const e=exById(exId);return !!(e&&BELL_EQ[e.eq])}
function wSingle(exId){const s=exSide(exId);return s==='arm'||s==='side'}
/* One side at a time on anything else — a cable, a machine, a landmine: the
   kg typed is what one arm or one leg moves, stored as typed (wK 1) and
   counted as typed, like one dumbbell (friend's feedback, forwarded by Ivan,
   15 Dec: «Повинна бути така ж сама логіка, як з гантелями. Ми вводимо одну
   руку чи обидві?… на всіх single side вправах»). The catalogue's `side`, or
   the name (exSide, domain/training.js). A split stance carries the load
   whole, so it has no chip. -> 'arm', 'leg', 'side' or ''. */
function wSide(exId){const s=exSide(exId);return s==='stance'?'':s}
/* The weaker-side cue: a movement done one side at a time (exSide: the
   catalogue's `side`, or its name), in reps, while none of its sets is ticked. */
function wWeakFirst(en){
  const e=exById(en.exId); if(!e||!trackHasReps(exTrack(e)))return false;
  if(!exOneSide(e.id))return false;
  return !(en.sets||[]).some(s=>s.done&&!s.warm);
}
/* '' (not answered yet: shown as one), 'one' or 'both'. */
function wMode(exId){
  if(!wPair(exId))return'';
  if(wSingle(exId))return'one';
  const m=(ST.settings.wmode||{})[exId];
  return m==='both'||m==='one'?m:'';
}
const wK=exId=>wMode(exId)==='both'?2:1;
/* Stored (one dumbbell) → as typed and shown. */
/* A number for a set box, written the way the set pad types it: "27,3" in
   Ukrainian, "27.3" in English (padSep, kit.js). The box typed by hand read
   "27,3" and the two filled from the store beside it "27.3" (Ivan's
   screenshot, 15 Dec). setVal reads either separator (decNum). */
const decBox=v=>v===''||v==null?'':String(v).replace('.',typeof padSep==='function'?padSep():'.');
function wShow(w,exId){if(w===''||w==null||isNaN(w))return w;const k=wK(exId);return k===1?w:Math.round(w*k*100)/100}
function wSet(exId,mode){
  const a=Object.assign({},ST.settings.wmode||{});a[exId]=mode;ST.settings.wmode=a;
}
/* Under the kg column of a pair: whose weight the number is (Ivan, 23 Dec: «Біля поля написати, що це вага однієї
   гантелі»). '' for a movement with one dumbbell or none. */
function wKgHint(exId){
  if(exBells(exId)!==2)return'';
  return wMode(exId)==='both'?'wmode.colBoth':exById(exId).eq==='kettlebell'?'wmode.colKb':'wmode.colDb';
}
const wKgHead=(lab,exId)=>{const k=wKgHint(exId);return esc(lab)+(k?'<small class="wkg">'+esc(t(k))+'</small>':'')};
function wChip(ei){
  const en=ST.draft.entries[ei];
  if(!wPair(en.exId)){
    const sd=exTrack(exById(en.exId))==='wr'&&wSide(en.exId);
    return sd?'<span class="chipbtn static">'+icon('barbell',16)+'<span>'+esc(t(sd==='arm'?'wmode.chipArm':sd==='leg'?'wmode.chipLeg':'wmode.chipSide'))+'</span></span>':'';
  }
  const k=wMode(en.exId)==='both'?'wmode.chipBoth':'wmode.chipOne';
  return wSingle(en.exId)?'<span class="chipbtn static">'+icon('barbell',16)+'<span>'+esc(t('wmode.chipOne'))+'</span></span>':
    '<button class="chipbtn" onclick="wSheet('+ei+')">'+icon('barbell',16)+'<span>'+esc(t(k))+'</span></button>';
}
/* The question, and the same choice from the chip. w: the weight just typed,
   so the answer reads in his own number ("30 kg each" / "15 kg each"). */
function wSheet(ei,si){
  const en=ST.draft.entries[ei]; if(!en)return;
  const s=si!=null?en.sets[si]:null, typed=s&&+s.w>0?wShow(+s.w,en.exId):0;
  const go=m=>"wPick("+ei+",'"+m+"',"+(si!=null?si:-1)+")";
  sheet('<h3>'+esc(t('wmode.q'))+'</h3>'+
    uiList([
      uiRow({label:esc(t('wmode.one')),sub:typed?esc(t('wmode.oneSub',{kg:kgStr(typed)})):'',raw:true,chev:true,onclick:go('one')}),
      uiRow({label:esc(t('wmode.both')),sub:typed?esc(t('wmode.bothSub',{kg:kgStr(Math.round(typed/2*100)/100)})):'',raw:true,chev:true,onclick:go('both')})]));
}
/* Answered: the movement's numbers as typed so far meant the answer, so the
   stored ones (kept as one dumbbell) are put right for this workout. Then
   the tick that asked goes on. */
function wPick(ei,mode,si){
  const en=ST.draft.entries[ei]; if(!en)return;
  const was=wK(en.exId); wSet(en.exId,mode); const now=wK(en.exId);
  if(si>=0&&was!==now)en.sets.forEach(x=>{if(!x.done&&x.w!==''&&x.w!=null&&!isNaN(x.w))x.w=Math.round(x.w*was/now*100)/100});
  save();closeSheet();
  if(si>=0)doneSet(ei,si);else render();
}

function targetLine(en){
  const tg=en.tgt; if(!tg||tg.free===true)return'';   // nobody set a target (addEntry): none is drawn
  const a=[];
  if(tg.sec)return t('train.tgt',{what:fmtLen(tg.sec)});
  if(tg.w!=null&&tg.reps!=null)a.push(tg.w>0?t('train.tgtKgReps',{kg:kgStr(wShow(tg.w,en.exId)),n:tg.reps}):t('train.tgtReps',{n:tg.reps}));
  else if(tg.lo&&tg.hi)a.push(t('train.tgtRange',{lo:tg.lo,hi:tg.hi}));
  if(tg.rir!=null)a.push('RIR '+tg.rir);
  return a.length?t('train.tgt',{what:a.join(' · ')}):'';
}
/* The running totals as one flat bar, the way Hevy carries them: collapse,
   three figures with their names under them, Finish. No card around it — a
   box inside the page made the logger read as a stack of panels. Drawn as
   the app bar's second row (app.js render, #barRow): one sticky layer with
   the title, so the two cannot drift apart while the page scrolls. */
function logBarHtml(d){
  if(!d)return'';
  const st=sessionStats(d), dur=elapsedSec(d.started,Date.now());
  return'<div class="logbar">'+
    '<button class="iconbtn" onclick="minimizeLog()" aria-label="'+esc(t('train.lbMin'))+'">'+icon('down',18)+'</button>'+
    '<div class="logstat"><b class="num" id="durv">'+fmtClock(dur)+'</b><span>'+esc(t('train.lbTime'))+'</span></div>'+
    '<div class="logstat"><b class="num">'+st.sets+'</b><span>'+esc(t('train.lbSets'))+'</span></div>'+
    '<div class="logstat"><b class="num">'+st.stim+'</b><span>'+esc(t('train.lbStim'))+'</span></div>'+
    '<button class="btn primary sm" onclick="finishPrompt()"><span class="k-ink">'+esc(t('train.lbFinish'))+'</span></button></div>';
}
function viewLog(){
  const d=ST.draft;
  if(!d)return'<div class="empty"><b>Активного тренування немає</b></div>';
  if(typeof fsBlankOn==='function'&&fsBlankOn(d))return fsBlank();   // the first run's empty workout (ui/screen-onboard-start.js)
  const m=ST.mesos.find(x=>x.id===d.mesoId), odd={};

  /* Leaving this screen ends nothing: the workout carries on in the bar above
     the tabs, and the same bar brings the lifter back here. */
  const tgt=m?(d.easy?t('ill.logSub'):isDeload(m,d.week)?'Розвантаження · далеко від відмови':'Ціль тижня: RIR '+rirFor(m,d.week)):d.off?t('plans.offLogSub'):'Без блоку';
  let h='<div class="logsub"><span>'+abbrMark(tgt)+'</span><button class="link tiny" onclick="showMuscles()">'+esc(t('train.musTitle'))+'</button></div>';
  /* A hard cut stops set additions (dietSetsRule): the logger says so, and why, behind a tap. */
  const dh=m&&typeof dietSetsRule==='function'?dietSetsRule():null;
  if(dh&&dh.hold)h+='<div class="logsub logdiet"><button class="link tiny" onclick="dietHoldSheet()">'+esc(t('train.dietHold'))+'</button></div>';
  /* After a short night the lifter's own history proves costly: an offer, never a change (ui/night-offer.js). */
  h+=nightOfferHTML(d,m);
  /* The day's budget, one line, whichever way the workout was started (ui/ready-hint.js). */
  h+=readyRowHTML(d,m);
  h+=wadvRow(d,m);
  injWide().forEach(i=>{h+=injWideHtml(i,'log')});

  /* First session ever: say what RIR is before asking for it. */
  if(!ST.sessions.length)h+='<p class="tiny muted" style="margin:0 2px 14px">RIR — скільки повторів лишилось у запасі. '+
    'RIR 3: зупинись, коли до відмови лишилось ще три повтори. Запиши вагу й повтори, постав галочку, а RIR — кнопкою біля сету.</p>';

  const soreSeen={};
  d.entries.forEach((en,ei)=>{
    const prev=lastPerf(en.exId,d.id), tl=targetLine(en);
    /* Soreness is asked BEFORE a muscle's first movement of the day — after
       it, the feeling is coloured by the session (RP). One compact row per
       muscle, set from today's home answer when there is one. */
    const exS=exById(en.exId), fresh=(exS&&exCountsVolume(exS)?exS.pri:[]).filter(k=>MUS[k]&&!soreSeen[k]&&soreAskedBefore(k));
    if(exS)exS.pri.forEach(k=>{soreSeen[k]=1});
    fresh.forEach(k=>{h+=soreLogRow(k,d)});
    h+='<section class="exblock '+(en.ss?'ss':'')+'">';
    if(en.ss)h+='<div class="sstag"><b>'+ssLetter(en.ss)+'</b>Суперсет'+
      (ssLast(ei)?' · останній, далі відпочинок':' · далі одразу наступна')+'</div>';
    /* Picture and name are one target: either opens the exercise. */
    h+='<div class="exhead" data-ei="'+ei+'">'+uiExBtn({id:en.exId,size:34,place:'workout',cls:'exname',onclick:"go('ex',{id:'"+en.exId+"'})"})+
       /* The machine is taken: one tap to the swap screen, not two. */
       '<button class="iconbtn plain" onclick="go(\'swap\',{ei:'+ei+'})" aria-label="'+esc(tr('Замінити вправу'))+'">'+icon('repeat',20)+'</button>'+
       '<button class="iconbtn plain" onclick="exMenu('+ei+')" aria-label="Дії з вправою">'+icon('more',22)+'</button></div>';
    if(en.was&&exById(en.was))h+='<div class="tiny dim exwas">'+esc(tr('замість'))+' '+esc(exTitle(en.was))+'</div>';
    if(en.rec)h+='<span class="pill warn" style="margin-top:6px">Відновлювальна</span>';
    /* Rest between sets means nothing for a single block of cardio. */
    if(en.pain){h+=painBlock(en,ei);if(!en.sets.length){h+='</section>';return}}
    h+=en.pain?'':'<div class="exchips">'+(trackHasSets(exTrack(exById(en.exId)))?'<button class="chipbtn" onclick="editRest('+ei+')">'+icon('timer',16)+'<span>Відпочинок: '+fmtDur(restFor(en))+'</span></button>':'')+
       (en.wc?'':'<button class="chipbtn" onclick="go(\'hurt\',{ei:'+ei+'})">'+icon('warn',16)+'<span>'+esc(t('avoid.chip'))+'</span></button>')+
       '<button class="chipbtn" onclick="editNote('+ei+')">'+icon('note',16)+'<span>Нотатка</span></button>'+wChip(ei)+
       /* A barbell lift: what goes on each side, for every set (domain/plates.js). */
       (exById(en.exId)&&exById(en.exId).eq==='barbell'?'<button class="chipbtn" data-plates="'+ei+'" onclick="plateSheet('+ei+')">'+icon('plate',16)+'<span>'+esc(t('plates.chip'))+'</span></button>':'')+
       '</div>';
    if(en.note)h+='<button class="exnote has" onclick="editNote('+ei+')">'+icon('note',16)+'<span class="k-note">'+esc(en.note)+'</span></button>';
    /* One side at a time: the cue to start with the weaker side, in the
       Target box until the movement's first set is ticked (Ivan, 15 Dec). */
    const wk=wWeakFirst(en)?'<span class="exweak">'+esc(t('wmode.weakFirst'))+'</span>':'';
    /* The warm-up block: one grey line under its target instead of the
       five paragraphs of advice (Ivan, 21 Dec: «Ну, от, маленька
       рекомендація для 5 хвилин» — the picture he approved). */
    const wl=wadvLineHtml(d,ei);
    const bk=backBlock(en);
    if(!en.pain&&(tl||en.hint||wk||wl||bk))h+='<div class="extarget">'+(tl?'<b class="num">'+tl+'</b>':'')+bk+(en.hint?'<span>'+esc(en.hint)+'</span>':'')+wl+wk+'</div>';
    h+=wcLogHtml(d,ei);

    const tk=exTrack(exById(en.exId)), timed=!trackHasReps(tk);
    /* The columns follow what the movement records: a hold has seconds, a
       treadmill kilometres and minutes, a pull-up reps and optional extra kg.
       RIR means nothing for cardio or a hold, so that cell stays empty. */
    const eff=effortScale()!=='off';
    const c1=tk==='dist'?'км':(tk==='time'||tk==='dur')?'':tk==='reps'?'+кг':'кг';
    const c2=tk==='dist'?'хв':tk==='time'?'сек':tk==='dur'?'хв':'Повт.';
    h+='<div class="sets'+(eff?'':' noeffort')+'" style="margin-top:10px"><div class="sethead">'+
       '<span>Сет</span><span>Минуле</span><span>'+(tk==='wr'?wKgHead(tr(c1),en.exId):c1)+'</span><span>'+c2+'</span>'+
       (eff?'<span>'+(timed?'':effortName()+(ei===0?abbrInfo(effortName()):''))+'</span>':'')+'<span>'+icon('check',16)+'</span></div>';
    /* "Last time" lines up each row with last time's set of the same kind at
       the same place among that kind — warm-up with warm-up, working with
       working, drop with drop (prevSetAt, domain/meso.js; Ivan, 20 Dec). */
    /* The latest set done: «+ mini-set» hangs under it (miniHtml). */
    const lastWork=en.sets.reduce((a,x,i)=>isWork(x)?i:a,-1);
    en.sets.forEach((s,si)=>{
      const ps=prevSetAt(prev&&prev.entry,en.sets,si);
      const pw=ps?wShow(ps.w,en.exId):'кг', pr=(en.tgt&&en.tgt.reps!=null)?en.tgt.reps:(ps?ps.reps:'повт');
      /* A working row's greyed reps are the target; a warm-up's or a drop's
         are last time's of its own kind first — the target is not theirs. */
      const prK=setRun(s)!=='n'&&ps?ps.reps:pr;
      /* Last time, in a column of its own. It used to be the placeholder
         inside the weight box, which disappears the moment anything is typed
         — exactly when it is wanted, because you enter the weight and then
         want to check the reps against last time. */
      const prevCell=!ps?'—':(tk==='time'||tk==='dur')?fmtLen(ps.sec||0):tk==='dist'?((ps.km?ps.km+' км':'')+(ps.km&&ps.sec?' · ':'')+(ps.sec?fmtLen(ps.sec):'')||'—'):
        (kgStr(wShow(ps.w,en.exId))+'<span class="x"> × </span>'+ps.reps);
      /* Saved on every keystroke, not on leaving the field: a value half typed
         when the lifter taps another tab — or when iOS kills the app — is
         already in the draft. */
      const v=timed?null:draftVerdict(d,ei,si,odd), bad=f=>v&&v.flags.some(x=>x.field===f)?' class="oddin"':'';
      /* Any set, not only the last: swiped away at once, with Undo. */
      /* A number the app put in (the plan's target, a warm-up ramp, the set
         above copied) is a suggestion until the lifter types over it or
         ticks the set: shown as the placeholder — dim — never as typed. */
      const sugW=!s.done&&setSug(s,'w'), sugR=!s.done&&setSug(s,'reps');
      const dk=en.sets.length>1?delKey('','',function(){return rmSet(ei,si)},t('train.setRemoved',{n:si+1})):'';
      /* The app's own set pad (kit.js, data-pad="set"), never the system
         keyboard: iOS put its own bar over it, half the screen went, and the
         page jumped as the keyboard and the browser each scrolled to the box
         (Ivan, 15 Dec). The group gives Next its order; a ticked set is skipped. */
      const PK=st=>'autocomplete="off" data-pad="set" data-padgroup="log" data-step="'+st+'"'+(s.done?' data-padskip':'');
      h+='<div class="setwrap"><div class="setrow '+(s.done?'done':'')+'" data-padrow'+(dk?' data-del="'+dk+'"':'')+'>'+
        '<button class="n" data-t="'+setMark(s,en,si)+'" onclick="setTypeSheet('+ei+','+si+')" aria-label="'+esc(t('settype.title'))+'">'+setMark(s,en,si)+'</button>'+
        /* Last time's numbers, a tap puts them in the row ("as last time",
           once the ⇄ key on the keyboard's bar: Ivan, 15 Dec, «Кнопка зі
           стрілочками не зробила нічого» — on a set with no last time it had
           nothing to put, and here there is then nothing to tap). */
        (ps&&!s.done?'<button type="button" class="prev" onclick="logPrev('+ei+','+si+')" aria-label="'+esc(t('kbar.prevSet',{n:si+1,v:String(prevCell).replace(/<[^>]+>/g,'')}))+'">'+prevCell+'</button>':
          '<div class="prev">'+prevCell+'</div>')+
        (tk==='dur'?(eff?'<span></span>':stimBtn(ei,si,s))+
          /* One block, in minutes: nothing else is asked for. */
          '<input type="text" inputmode="none" '+PK(1)+' aria-label="'+esc(t('a11y.setMin',{n:si+1}))+'" id="sr_'+ei+'_'+si+'" value="'+(s.sec>0?decBox(Math.round(s.sec/6)/10):'')+'" placeholder="'+(en.tgt&&en.tgt.sec?Math.round(en.tgt.sec/60):(ps&&ps.sec?Math.round(ps.sec/60):'хв'))+'" oninput="setVal('+ei+','+si+',\'min\',this.value)">':
        tk==='time'?(eff?'<span></span>':stimBtn(ei,si,s))+
          '<input type="text" inputmode="none" '+PK(1)+' aria-label="'+esc(t('a11y.setSec',{n:si+1}))+'" id="sr_'+ei+'_'+si+'" value="'+(s.sec===''||s.sec==null?'':s.sec)+'" placeholder="'+((en.tgt&&en.tgt.sec)||(ps&&ps.sec)||'сек')+'" oninput="setVal('+ei+','+si+',\'sec\',this.value)">':
        tk==='dist'?
          '<input type="text" inputmode="none" '+PK(1)+' aria-label="'+esc(t('a11y.setKm',{n:si+1}))+'" id="sw_'+ei+'_'+si+'" value="'+(s.km===''||s.km==null?'':decBox(s.km))+'" placeholder="'+decBox((ps&&ps.km)||'км')+'" oninput="setVal('+ei+','+si+',\'km\',this.value)">'+
          '<input type="text" inputmode="none" '+PK(1)+' aria-label="'+esc(t('a11y.setMin',{n:si+1}))+'" id="sr_'+ei+'_'+si+'" value="'+(s.sec>0?decBox(Math.round(s.sec/6)/10):'')+'" placeholder="'+(en.tgt&&en.tgt.sec?Math.round(en.tgt.sec/60):(ps&&ps.sec?Math.round(ps.sec/60):'хв'))+'" oninput="setVal('+ei+','+si+',\'min\',this.value)">':
        '<input type="text" inputmode="none" '+PK(2.5)+' aria-label="'+esc(t('a11y.setW',{n:si+1})+(wKgHint(en.exId)?', '+t(wKgHint(en.exId)):''))+'" id="sw_'+ei+'_'+si+'"'+bad('w')+' data-prev="'+(ps&&ps.w!==''&&ps.w!=null?wShow(ps.w,en.exId):'')+'" value="'+(s.w===''||sugW?'':decBox(wShow(s.w,en.exId)))+'" placeholder="'+(sugW?decBox(wShow(s.w,en.exId)):tk==='reps'?'0':bk?'':decBox(pw))+'" oninput="setVal('+ei+','+si+',\'w\',this.value)">'+
        '<input type="text" inputmode="none" '+PK(1)+' aria-label="'+esc(t('a11y.setReps',{n:si+1}))+'" id="sr_'+ei+'_'+si+'"'+bad('reps')+' data-prev="'+(ps&&ps.reps?ps.reps:'')+'" value="'+(s.reps===''||sugR?'':s.reps)+'" placeholder="'+(sugR?s.reps:prK)+'" oninput="setVal('+ei+','+si+',\'reps\',this.value)">')+
        (eff&&timed?stimBtn(ei,si,s):'')+
        (eff&&!timed?'<button class="fbtn'+(v&&v.flags.some(x=>x.field==='rir')?' oddin':'')+'" aria-label="'+esc(t('a11y.setRir',{n:si+1}))+'" id="sf_'+ei+'_'+si+'" aria-pressed="'+(!!s.fail)+'" onclick="rirSet('+ei+','+si+')">'+
          (s.fail?'0':(s.rir===''?icon('effort',20):effortLabel(rirToShown(s.rir))))+'</button>':'')+
        '<button class="ck" data-padkeep onclick="doneSet('+ei+','+si+')" aria-label="Сет виконано">'+icon('check',18)+'</button></div>'+
        '<div class="oddslot" id="odd_'+ei+'_'+si+'">'+oddLine(v,ei,si)+'</div>'+(tk==='wr'?miniHtml(ei,si,lastWork):'')+'</div>';
    });
    h+='</div>';
    /* A block of time is one block: nothing to add a set to. */
    if(trackHasSets(tk)&&!en.pain)
      h+='<div class="row" style="margin-top:8px"><button class="btn sm grow" onclick="addSet('+ei+')">'+icon('plus',16)+'Додати сет</button>'+
         (en.sets.length>1?'<button class="btn sm" style="flex:0 0 auto" onclick="dropSet('+ei+')" aria-label="'+esc(t('train.dropSetA'))+'">'+esc(t('train.dropSet'))+'</button>':'')+'</div>';
    if(tk==='dist')h+=cardioLogBtn(en,ei);              // the machine's own clock (ui/cardio.js)
    h+='</section>';
  });
  h+='<button class="btn block" style="margin-top:18px" onclick="pickExercise(function(id){addEntry(id)})">'+icon('plus',18)+'Додати вправу</button>';
  /* At the bottom too: the Finish in the bar above is out of sight once the
     list is scrolled, and the end of the list is where the workout ends. */
  h+='<button class="btn block primary" style="margin-top:10px" onclick="finishPrompt()">Завершити тренування</button>';
  h+='<div style="height:10px"></div><button class="btn block danger" onclick="cancelDraft()">Скасувати тренування</button>';
  return h;
}
/* ---------- supersets ---------- */
function ssGroups(){
  const seen=[];(ST.draft.entries||[]).forEach(e=>{if(e.ss&&seen.indexOf(e.ss)<0)seen.push(e.ss)});return seen;
}
function ssLetter(id){const i=ssGroups().indexOf(id);return i<0?'?':String.fromCharCode(65+i)}
function ssLast(ei){
  const a=ST.draft.entries,g=a[ei].ss; if(!g)return true;
  for(let i=ei+1;i<a.length;i++)if(a[i].ss===g)return false;
  return true;
}
function ssSheet(ei){
  const a=ST.draft.entries,en=a[ei];
  let h='<h3>Суперсет</h3><p class="muted sm">Вправи в суперсеті йдуть підряд без відпочинку. Таймер стартує тільки після останньої в групі.</p>';
  const gs=ssGroups().filter(g=>g!==en.ss);
  if(gs.length){
    h+='<div class="sectitle">Додати в наявну групу</div>';
    gs.forEach(g=>{
      const names=a.filter(x=>x.ss===g).map(x=>exTitle(x.exId)).join(' + ');
      h+='<div class="lrow"><button class="grow" style="text-align:left" onclick="ssJoin('+ei+',\''+g+'\')">'+
        '<span class="nm sm">Група '+ssLetter(g)+'</span><div class="tiny dim">'+esc(names)+'</div></button></div>';
    });
  }
  const others=a.map((x,i)=>({x,i})).filter(o=>o.i!==ei&&!o.x.ss);
  if(others.length){
    h+='<div class="sectitle">Обʼєднати з вправою</div>'+
      others.map(o=>'<div class="lrow"><button class="grow" style="text-align:left" onclick="ssPair('+ei+','+o.i+')">'+
      '<span class="nm sm">'+esc(exTitle(o.x.exId))+'</span></button></div>').join('');
  }
  if(en.ss)h+='<button class="btn block ghost danger" style="margin-top:14px" onclick="ssLeave('+ei+')">Прибрати з суперсету</button>';
  else if(!gs.length&&!others.length)h+='<p class="muted sm" style="margin-top:12px">Додай ще одну вправу, щоб було що обʼєднувати.</p>';
  sheet(h);
}
function ssJoin(ei,g){
  const a=ST.draft.entries,en=a.splice(ei,1)[0];
  en.ss=g;
  let last=-1;a.forEach((x,i)=>{if(x.ss===g)last=i});
  a.splice(last+1,0,en);save();closeSheet();render();
}
function ssPair(ei,oi){
  const a=ST.draft.entries,g='ss'+uid();
  a[ei].ss=g;a[oi].ss=g;
  const en=a.splice(ei,1)[0];
  const at=a.indexOf(a.find(x=>x.ss===g));
  a.splice(at+1,0,en);save();closeSheet();render();
}
function ssLeave(ei){
  const a=ST.draft.entries,g=a[ei].ss;
  a[ei].ss=null;
  const rest=a.filter(x=>x.ss===g);
  if(rest.length<2)rest.forEach(x=>x.ss=null);
  save();closeSheet();render();
}

function setVal(ei,si,k,v){
  /* The weight box is text so that a comma survives being typed; decNum
     reads either separator. Reps stay a plain number — no separator, no
     problem. */
  const s=ST.draft.entries[ei].sets[si], n=(k==='w'||k==='km'||k==='min')?decNum(v):parseFloat(v);
  setOwn(s,k);
  /* Cardio time is typed in minutes and kept in seconds, like every duration. */
  if(k==='min'){s.sec=(v===''||n===null||isNaN(n))?'':Math.round(n*60);save();updateHeader();return}
  s[k]=(v===''||n===null||isNaN(n))?'':(k==='w'?Math.round(n/wK(ST.draft.entries[ei].exId)*1000)/1000:n);
  save();updateHeader();refreshOdd(ei);
}
/* The row as last time: each box of the set takes last time's number, as if
   typed (setVal), and the boxes show it at once without drawing the list again. */
function logPrev(ei,si){
  const d=ST.draft, en=d&&d.entries[ei], s=en&&en.sets[si]; if(!s||s.done)return;
  const prev=lastPerf(en.exId,d.id), ps=prevSetAt(prev&&prev.entry,en.sets,si);
  if(!ps)return;
  const tk=exTrack(exById(en.exId)), put=(id,k,v)=>{const el=$('#'+id+'_'+ei+'_'+si);if(el)el.value=v;setVal(ei,si,k,v)};
  if(tk==='time')put('sr','sec',String(ps.sec||''));
  else if(tk==='dur')put('sr','min',ps.sec>0?decBox(Math.round(ps.sec/6)/10):'');
  else if(tk==='dist'){put('sw','km',ps.km===''||ps.km==null?'':decBox(ps.km));put('sr','min',ps.sec>0?decBox(Math.round(ps.sec/6)/10):'')}
  else{put('sw','w',ps.w===''||ps.w==null?'':decBox(wShow(ps.w,en.exId)));put('sr','reps',ps.reps===''||ps.reps==null?'':String(ps.reps))}
  if(typeof haptic==='function')haptic('tap');
}
/* ---------- strange data ----------
   The judgement is domain/validate.js; this only draws it. A flagged box gets
   a coloured edge and one sentence under the row. Nothing is refused: the set
   can be ticked and saved exactly as typed, and "Все вірно" silences the flag
   for those numbers. */
const ODDICON=''+icon('warn',16)+'';
function oddLine(v,ei,si){
  if(!v)return'';
  return'<div class="odd" role="status"><button class="oddmsg" onclick="oddSheet('+ei+','+si+')">'+ODDICON+
    '<span>'+esc(v.flags[0].msg)+(v.flags.length>1?' <i>+'+(v.flags.length-1)+'</i>':'')+'</span></button>'+
    '<button class="oddok" onclick="oddKeep('+ei+','+si+')">Все вірно</button></div>';
}
/* Redraw the flags of one movement without rebuilding the screen, so typing
   keeps its focus. All of its rows: a set is also judged against its siblings. */
function refreshOdd(ei){
  const d=ST.draft,en=d&&d.entries[ei]; if(!en)return;
  const cache={};
  en.sets.forEach((s,si)=>{
    const slot=$('#odd_'+ei+'_'+si); if(!slot)return;
    const v=draftVerdict(d,ei,si,cache), has=f=>!!v&&v.flags.some(x=>x.field===f);
    slot.innerHTML=tr(oddLine(v,ei,si));
    [['sw_','w'],['sr_','reps'],['sf_','rir']].forEach(([pre,f])=>{const el=$('#'+pre+ei+'_'+si);if(el)el.classList.toggle('oddin',has(f))});
  });
}
function oddSheet(ei,si){
  const d=ST.draft,en=d.entries[ei],s=en.sets[si],v=draftVerdict(d,ei,si);
  if(!v){closeSheet();return}
  const fix=v.flags.map(f=>f.fix).filter(Boolean)[0];
  let h='<h3>Перевір цей сет</h3>'+
    '<p class="sm"><b>'+esc(exTitle(en.exId))+'</b> · <span class="num">'+kgStr(wShow(s.w,en.exId))+' кг × '+s.reps+'</span></p>'+
    v.flags.map(f=>'<div class="odd solo">'+ODDICON+'<span>'+esc(f.msg)+'</span></div>').join('')+
    '<p class="tiny muted" style="margin:12px 0 0">'+(v.thin?'Історії цієї вправи ще мало — перевіряю лише грубі межі.':'Межі взято з твоєї історії цієї вправи.')+
    ' Якщо число справжнє — лишай: сет збережеться як є.</p>';
  if(fix==='swap')h+='<button class="btn block primary" style="margin-top:14px" onclick="oddSwap('+ei+','+si+')">Поміняти місцями: '+s.reps+' кг × '+s.w+'</button>';
  if(fix==='warm')h+='<button class="btn block primary" style="margin-top:14px" onclick="oddWarm('+ei+','+si+')">Позначити розминковим</button>';
  h+='<button class="btn block" style="margin-top:10px" onclick="closeSheet();oddFocus('+ei+','+si+',\''+v.flags[0].field+'\')">Виправити число</button>'+
     '<button class="btn block ghost" style="margin-top:10px" onclick="oddKeep('+ei+','+si+')">Все вірно, лишити як є</button>';
  sheet(h);
}
/* "It is correct": this row, and this kind of question on this movement for a
   while (oddConfirm, domain/validate.js) — not asked again on the next set. */
function oddKeep(ei,si){oddConfirm(ST.draft,ei,si);save();closeSheet();render()}
function oddSwap(ei,si){const s=ST.draft.entries[ei].sets[si],w=s.w;s.w=s.reps;s.reps=w;save();closeSheet();render()}
function oddWarm(ei,si){ST.draft.entries[ei].sets[si].warm=true;save();closeSheet();render()}
/* Bring movement ei into view under the header, smoothly (at once with
   reduce-motion), and only if it is not already in the upper part of the
   screen — a swap made in view must not move the page at all. */
function logShowEntry(ei){
  const el=document.querySelector('.exhead[data-ei="'+ei+'"]'); if(!el||!onLog())return;
  const bar=document.querySelector('.appbar'), hb=bar?bar.getBoundingClientRect().bottom:0;
  const top=el.getBoundingClientRect().top, vh=window.visualViewport?window.visualViewport.height:innerHeight;
  if(top>=hb+4&&top<=hb+(vh-hb)*0.5)return;
  const calm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({top:Math.max(0,window.scrollY+top-hb-12),behavior:calm?'auto':'smooth'});
}
function oddFocus(ei,si,f){
  if(!onLog())openLog();
  const el=$('#'+(f==='w'?'sw_':'sr_')+ei+'_'+si); if(!el)return;
  el.scrollIntoView({block:'center'});el.focus({preventScroll:true});
  if(el.hasAttribute('data-pad')&&typeof padOpen==='function')padOpen(el);else if(el.select)el.select();
}
/* What the boxes show greyed when they are empty: the target, else last
   time's working set at the same place. A tick on an empty row takes those,
   as Hevy does (Ivan, 7 Dec). Kept as one dumbbell, like everything stored. */
function setGuess(en,si){
  const s=en.sets[si], prev=lastPerf(en.exId,ST.draft.id);
  const ps=prevSetAt(prev&&prev.entry,en.sets,si), tg=en.tgt||{};
  const pW=ps&&ps.w!==''&&ps.w!=null?ps.w:'', pR=ps?ps.reps:'';
  /* A working set: the target first, as before. A warm-up or a drop: last
     time's set of its kind first; the target only where there was none. */
  /* Back after a mark: no weight is put in for the person, only the one they typed a set before (domain/avoid.js). */
  const bk=backAt(en.exId);
  if(bk&&bk.first){const d=en.sets.slice(0,si).filter(x=>x.done&&x.w!=='').pop();return{w:d?d.w:'',reps:pR}}
  if(setRun(s)!=='n'&&ps)return{w:pW,reps:pR};
  return{w:tg.w>0?tg.w:pW,reps:tg.reps!=null&&tg.reps!==''?tg.reps:pR};
}
/* opt.pad: ticked by choosing its RIR in the pad. The rest then starts only
   for the latest set ticked, never again for one re-rated before it. */
function doneSet(ei,si,opt){
  const en=ST.draft.entries[ei],s=en.sets[si];
  if(!s.done){
    const tk=exTrack(exById(en.exId));
    /* Ticked while its timer runs or stands paused: stopped early, and the
       time actually done is what is recorded. */
    const st=ST.draft.stimer;
    if(st&&st.ei===ei&&st.si===si){const dn=stimDone(st,Date.now());if(dn>0){s.sec=dn;setOwn(s,tk==='time'?'sec':'min')}ST.draft.stimer=null}
    if(tk==='wr'||tk==='reps'){const g=setGuess(en,si);
      if(tk==='wr'&&s.w===''&&g.w!=='')s.w=g.w;
      if(s.reps===''&&g.reps!==''&&g.reps!=null)s.reps=g.reps}
    if(tk==='dur'&&!(s.sec>0)){toast('Внеси час');return}
    if(tk==='time'&&!(s.sec>0)){toast('Внеси час');return}
    if(tk==='dist'&&!(s.sec>0||s.km>0)){toast('Внеси дистанцію або час');return}
    if(tk==='reps'&&s.reps===''){toast('Внеси повтори');return}
    /* Bodyweight movement, reps typed, weight left empty: no added load, 0 kg
       (Ivan, 15 Dec: «коли натискаєш записати то 0 воно б могло і само додати»). */
    if(tk==='wr'&&s.w===''&&s.reps!==''&&exNoLoadOk(exById(en.exId)))s.w=0;
    if(tk==='wr'&&(s.w===''||s.reps==='')){toast('Внеси вагу і повтори');return}
    /* A pair of dumbbells, never asked: one or both? Once, here (wSheet). */
    if(+s.w>0&&wPair(en.exId)&&!wMode(en.exId)){wSheet(ei,si);return}
    s.done=true; s.as={w:false,reps:false};
    /* A rest after every set, a warm-up included (Ivan, 7 Dec): a warm-up
       gets the shorter one (warmup.js warmRest). Inside a superset the next
       movement follows at once; the rest starts after the last of the group. */
    const later=opt&&opt.pad&&en.sets.some((x,j)=>j>si&&x.done);
    if(s.mk==='myo'&&tk==='wr'&&!s.warm&&!later&&!myoEnough(s))myoPause(ei,si);
    else if(trackHasSets(tk)&&ssLast(ei)&&!later)startRest(s.warm?warmRest(en):restFor(en),ei,true);
    /* the weight on the signed scale where the movement is on it: help minus, added weight plus (Ivan, 15 Dec) */
    const sgn=liftSigned(en.exId)&&+s.w?(exAsst(en.exId)?'\u2212':'+'):'';
    if(isPR(en.exId,s,ST.draft.id,ST.draft.date,ST.draft)){toast(t('lift.newBest'),{kind:'event',icon:'star',sub:tr(exTitle(en.exId))+' · '+sgn+kgStr(wShow(s.w,en.exId))+' '+t('lift.kgU')+' × '+s.reps});
      /* The record's star is filled yellow (Ivan, 14 Dec); only this toast, not every event. */
      const isl=$('#island');if(isl)isl.classList.add('tk-pr')}
    else if(ST.draft.rest)restPushHint();
  } else s.done=false;
  /* opt.bg: ticked by the set timer reaching 0, not by a tap. */
  save();if(opt&&opt.bg)renderBg();else render();
  if(s.done&&s.mk==='myo'&&!(opt&&opt.bg))myoPad(ei,si);
}
/* ---------- mini-sets ----------
   A short finisher hangs from the set it finishes, quieter than the set
   (Ivan, 21 Dec: «Так і робимо» — chips under the main set in a muted tone,
   «+ міні-сет» in one tap, the type from the programme, a one-time hint).
   The rules — the type, the pause, the myo target, the drop weight — are
   domain/session.js; how they count is domain/stimulus.js. A mini-set's own
   numbers are typed on the set pad, in a row opened by tapping its chip. */
let MINI_ED=null;   // the chip open for typing {ei,si,mi}: where the pad is, not a choice that is kept
function miniHtml(ei,si,lastWork){
  const d=ST.draft, en=d.entries[ei], s=en.sets[si], list=Array.isArray(s.mini)?s.mini:[];
  if(!isWork(s)||s.warm)return'';
  if(miniKind(en,s)==='myo')return myoHtml(ei,si,lastWork);
  if(!list.length&&si!==lastWork)return'';
  const k=miniKind(en,s), u=t('mini.kgU'), wv=x=>decBox(wShow(x,en.exId));
  const enough=myoEnough(s), tgt=myoTarget(s);
  let h='<div class="ms-wrap" data-mini="'+ei+'_'+si+'">'+miniTip(list);
  if(list.length)h+='<span class="ms-cap"><b>'+esc(t(k==='drop'?'mini.drop':'mini.myo'))+'</b>'+
    (k==='drop'?' · '+esc(t('mini.noPause'))+' · '+esc(t('mini.dropPct',{n:Math.round(MINI_DROP*100)})):
      ' · '+esc(t('mini.kg',{w:wv(s.w)}))+' · '+esc(enough?t('mini.pause',{n:MINI_REST.myo}):t('mini.target',{n:tgt})))+'</span>';
  const ed=MINI_ED&&MINI_ED.ei===ei&&MINI_ED.si===si?MINI_ED.mi:-1;
  h+='<div class="ms-row">'+list.map((m,mi)=>{
    const has=+m.reps>0, low=k!=='drop'&&has&&+m.reps<tgt;
    const txt=k==='drop'?(m.w===''?'–':wv(m.w))+' <small>×</small> '+(has?m.reps:'–'):(has?'+'+m.reps:'+–');
    return'<button type="button" class="ms-chip'+(low?' low':'')+(mi===ed?' edit':'')+'" aria-pressed="'+(mi===ed)+'" onclick="miniEdit('+ei+','+si+','+mi+')" aria-label="'+
      esc(t('mini.chipA',{n:mi+1,v:(k==='drop'?(m.w===''?'':wv(m.w)+' '+u+' × '):'')+(has?m.reps:'–')}))+'">'+txt+'</button>';
  }).join('');
  const r=d.rest, left=r&&r.mini===ei+'_'+si?restLeft(r,Date.now()):0;
  if(left)h+='<span class="ms-tmr" id="mtmr" role="timer" aria-label="'+esc(t('mini.timer'))+'">'+icon('timer',16)+'<b class="num">'+fmtClock(left)+'</b></span>';
  if(!enough)h+='<button type="button" class="ms-add" id="ms_add_'+ei+'_'+si+'" onclick="miniPlus('+ei+','+si+')" aria-label="'+esc(t('mini.addA'))+'">'+icon('plus',16)+esc(t('mini.add'))+'</button>';
  h+='</div>';
  if(enough){const l=miniDone(s).slice(-1)[0];
    h+='<p class="ms-note"><b>'+esc(t('mini.enoughB'))+'</b> '+esc(t('mini.enough',{n:+l.reps,t:tgt}))+'</p>'}
  if(ed>=0&&list[ed]){const m=list[ed], id='_'+ei+'_'+si+'_'+ed;
    h+='<div class="ms-ed" data-padrow><span class="u">'+esc(t('mini.n',{n:ed+1}))+'</span>'+
      '<input type="text" inputmode="none" autocomplete="off" data-pad="set" data-padgroup="mini" data-step="2.5" class="f" id="mw'+id+'" aria-label="'+esc(t('mini.wA',{n:ed+1}))+'" value="'+(m.w===''||m.w==null?'':wv(m.w))+'" oninput="miniVal('+ei+','+si+','+ed+',\'w\',this.value)">'+
      '<span class="u">'+esc(u)+'</span>'+
      '<input type="text" inputmode="none" autocomplete="off" data-pad="set" data-padgroup="mini" data-step="1" class="f" id="mr'+id+'" aria-label="'+esc(t('mini.rA',{n:ed+1}))+'" value="'+(m.reps===''||m.reps==null?'':m.reps)+'" oninput="miniVal('+ei+','+si+','+ed+',\'reps\',this.value)">'+
      '<span class="u">'+esc(t('mini.repsU'))+'</span>'+
      '<button type="button" class="iconbtn plain" onclick="miniRm('+ei+','+si+','+ed+')" aria-label="'+esc(t('mini.rm',{n:ed+1}))+'">'+icon('trash',18)+'</button></div>'}
  return h+'</div>';
}
/* The one-time hint where the programme asks for mini-sets, until «Got it» or the first one. */
function miniTip(list){
  if(list.length||ST.settings.miniHint===true)return'';
  return'<div class="ms-tip"><span class="t">'+uiInfoGlyph()+'<span>'+esc(t('mini.hint',{n:MINI_REST.myo}))+'</span></span>'+
    uiBtn(t('mini.gotIt'),'miniHintDone()','','id="ms_got"')+'</div>';
}
/* ---------- myo-reps ----------
   Chosen from the set's own type (a tap on its number), never offered under a
   plain set; one block under the main set that folds to «8 + 6 + 4» once the
   lifter is done (Ivan, 22 Dec, of the picture: «Ось це воно, це виглядає
   зручно»). The next mini-set stands with its target filled in, so a tick is
   all it takes. Where the programme itself asks for them, the latest set done
   offers one, as before. What the block remembers is on the set, s.my:
   n — the reps of the mini-set not ticked yet, add — one more asked for after
   the end, open — folded or not by hand, due — the full rest is still owed. */
function myoSet(ei,si){const en=ST.draft&&ST.draft.entries[ei];return en&&en.sets[si]||null}
function myoMem(s){return s.my&&typeof s.my==='object'?s.my:(s.my={})}
function myoLast(ei,si){const en=ST.draft.entries[ei];return si===en.sets.reduce((a,x,i)=>isWork(x)?i:a,-1)}
/* Is a mini-set waiting to be ticked under this set? */
function myoWaits(s,last){return!!((s.my&&s.my.add)||(last&&!myoEnough(s)))}
function myoNext(s){return s.my&&s.my.n>0?s.my.n:myoTarget(s)}
function myoOpen(s,last){return s.my&&typeof s.my.open==='boolean'?s.my.open:myoWaits(s,last)}
function myoStep(run,n,down){
  return'<button type="button" class="my-k" data-padkeep onclick="'+run+'" aria-label="'+esc(t(down?'mini.less':'mini.more',{n:n}))+'">'+icon(down?'minus':'plus',18)+'</button>';
}
function myoHtml(ei,si,lastWork){
  const d=ST.draft, en=d.entries[ei], s=en.sets[si], list=Array.isArray(s.mini)?s.mini:[], at=ei+','+si, key=ei+'_'+si;
  const own=s.mk==='myo'||list.length>0;
  if(!own&&!(en.mini==='myo'&&si===lastWork))return'';
  const add='<button type="button" class="my-add" id="ms_add_'+key+'" onclick="miniPlus('+at+')" aria-label="'+esc(t('mini.addA'))+'">'+icon('plus',16)+esc(t('mini.addN'))+'</button>';
  const wrap='<div class="my-wrap" data-mini="'+key+'">';
  if(!own)return wrap+miniTip(list)+'<div class="my"><div class="my-h"><span class="my-t">'+esc(t('mini.myo'))+'</span>'+add+'</div></div></div>';
  const last=si===lastWork, open=myoOpen(s,last), dn=miniDone(s);
  const total=(+s.reps||0)+dn.reduce((a,m)=>a+(+m.reps),0);
  let h=wrap+'<div class="my"><button type="button" class="my-h" aria-expanded="'+open+'" onclick="myoFold('+at+')"><span class="my-t">'+esc(t('mini.myo'))+'</span>'+
    '<span class="my-sum num">'+esc(open||!dn.length?t('mini.sum',{n:total}):dn.map(m=>m.reps).join(' + '))+'</span>'+icon('down',16)+'</button>';
  if(!open)return h+'</div></div>';
  const ed=MINI_ED&&MINI_ED.ei===ei&&MINI_ED.si===si?MINI_ED.mi:-1;
  const PK=st=>'type="text" inputmode="none" autocomplete="off" data-pad="set" data-padgroup="mini" data-step="'+st+'"';
  list.forEach((m,mi)=>{
    const n=mi+1, id='_'+key+'_'+mi, r=+m.reps>0?m.reps:'';
    if(mi===ed)h+='<div class="my-r" data-live="ed" data-padrow>'+
      '<input '+PK(2.5)+' class="f w" id="mw'+id+'" aria-label="'+esc(t('mini.wA',{n}))+'" value="'+(m.w===''||m.w==null?'':decBox(wShow(m.w,en.exId)))+'" oninput="miniVal('+at+','+mi+',\'w\',this.value)"><span class="u">'+esc(t('mini.kgU'))+'</span><span class="sp"></span>'+
      myoStep('myoBump('+at+','+mi+',-1)',n,1)+
      '<input '+PK(1)+' class="f" id="mr'+id+'" aria-label="'+esc(t('mini.rA',{n}))+'" value="'+r+'" oninput="miniVal('+at+','+mi+',\'reps\',this.value)">'+
      myoStep('myoBump('+at+','+mi+',1)',n,0)+
      '<button type="button" class="my-ok" data-padkeep onclick="miniEdit('+at+','+mi+')" aria-label="'+esc(t('mini.okA',{n}))+'">'+icon('check',18)+'</button></div>';
    else h+='<div class="my-r" data-done><button type="button" class="my-v" onclick="miniEdit('+at+','+mi+')" aria-label="'+esc(t('mini.chipA',{n,v:r||'–'}))+'">'+icon('check',16)+'<span>'+(r?esc(t('mini.sum',{n:r})).replace(String(r),'<b class="num">$&</b>'):'<b>–</b>')+'</span></button>'+
      '<button type="button" class="iconbtn plain" onclick="miniRm('+at+','+mi+')" aria-label="'+esc(t('mini.rm',{n}))+'">'+icon('trash',18)+'</button></div>';
  });
  if(myoWaits(s,last)){
    const n=list.length+1, r=d.rest, left=r&&r.mini===key?restLeft(r,Date.now()):0;
    h+='<div class="my-r" data-live="next" data-padrow><span class="my-n"><b>'+esc(t('mini.n',{n}))+'</b><span class="my-p">'+
      (left?'<span id="mtmr" role="timer" aria-label="'+esc(t('mini.timer'))+'">'+esc(t('mini.rest'))+' <b class="num">'+fmtClock(left)+'</b></span>':esc(t('mini.target',{n:myoTarget(s)})))+'</span></span>'+
      myoStep('myoBump('+at+',-1,-1)',n,1)+
      '<input '+PK(1)+' class="f" id="mn_'+key+'" aria-label="'+esc(t('mini.rA',{n}))+'" value="'+myoNext(s)+'" oninput="myoType('+at+',this.value)">'+
      myoStep('myoBump('+at+',-1,1)',n,0)+
      '<button type="button" class="my-ok" data-padkeep onclick="myoOk('+at+')" aria-label="'+esc(t('mini.okA',{n}))+'">'+icon('check',18)+'</button></div>';
  }else h+='<div class="my-r">'+add+'</div>';
  return h+'</div></div>';
}
/* The number pad on the mini-set waiting, its reps ready to be typed over (Ivan, 22 Dec: «Було б зручніше з
   клавіатурою»). It comes with the first one and stays from tick to tick; put away by hand, it stays away. */
function myoPad(ei,si){
  const f=document.getElementById('mn_'+ei+'_'+si);
  if(f&&typeof padOpen==='function')padOpen(f);
}
/* The myo pause, shown in the row of the mini-set it leads to. */
function myoPause(ei,si){
  const d=ST.draft, s=myoSet(ei,si); if(!s)return;
  d.rest=restStart(MINI_REST.myo,Date.now(),ei);if(d.rest)d.rest.mini=ei+'_'+si;
  myoMem(s).due=true;restAudio();
}
/* The mini-sets are over: the movement's own rest starts, once. */
function myoRestNow(ei,si){
  const s=myoSet(ei,si); if(!s||!s.my||!s.my.due)return;
  s.my.due=false;
  if(ssLast(ei))startRest(restFor(ST.draft.entries[ei]),ei);else skipRest();
}
function myoFold(ei,si){
  const s=myoSet(ei,si); if(!s)return;
  const last=myoLast(ei,si), open=myoOpen(s,last);
  myoMem(s).open=!open;MINI_ED=null;
  if(open){s.my.add=false;if(last)myoRestNow(ei,si)}
  save();render();
}
/* − and +: on the mini-set waiting (mi −1) or on one already done. */
function myoBump(ei,si,mi,by){
  const s=myoSet(ei,si); if(!s)return;
  const m=mi<0?null:s.mini&&s.mini[mi]; if(mi>=0&&!m)return;
  const v=clamp((mi<0?myoNext(s):+m.reps||0)+by,1,99);
  if(m)m.reps=v;else myoMem(s).n=v;
  save();render();
}
function myoType(ei,si,v){
  const s=myoSet(ei,si), n=decNum(v); if(!s)return;
  myoMem(s).n=n>0?Math.round(n):null;save();
}
/* Ticked: kept with the reps shown. Short of the target is the last one — the
   block folds and the full rest starts; otherwise the next pause runs. */
function myoOk(ei,si){
  const s=myoSet(ei,si); if(!s)return;
  const n=myoNext(s), extra=!!(s.my&&s.my.add), pad=!!PADEL&&PADEL.id==='mn_'+ei+'_'+si;
  miniAdd(ST.draft.entries[ei],s).reps=n;
  const my=myoMem(s);my.n=null;my.add=false;MINI_ED=null;
  if(ST.settings.miniHint!==true)ST.settings.miniHint=true;
  if(myoEnough(s)||extra&&!myoLast(ei,si)){my.open=null;my.due=true;save();if(myoLast(ei,si))myoRestNow(ei,si)}
  else myoPause(ei,si);
  haptic('tap');save();render();drawRest();restSync();if(pad)myoPad(ei,si);
}
function miniHintDone(){ST.settings.miniHint=true;save();render()}
/* One tap: the mini-set is there, its pause runs (myo-reps) and the pad is
   on its reps. The hint has done its job once a mini-set has been taken. */
function miniPlus(ei,si){
  const d=ST.draft, en=d&&d.entries[ei], s=en&&en.sets[si]; if(!s)return;
  if(miniKind(en,s)==='myo'){
    /* the block opens with the mini-set to do; nothing is written until its tick */
    s.mk='myo';const my=myoMem(s);my.open=true;my.add=true;my.n=null;MINI_ED=null;
    if(ST.settings.miniHint!==true)ST.settings.miniHint=true;
    myoPause(ei,si);save();render();drawRest();restSync();myoPad(ei,si);return;
  }
  miniAdd(en,s);
  if(ST.settings.miniHint!==true)ST.settings.miniHint=true;
  MINI_ED={ei,si,mi:s.mini.length-1};
  const p=MINI_REST[s.mk]||0;
  if(p){d.rest=restStart(p,Date.now(),ei);if(d.rest)d.rest.mini=ei+'_'+si;restAudio()}
  save();render();drawRest();restSync();
  const f=document.getElementById('mr_'+ei+'_'+si+'_'+MINI_ED.mi);if(f&&typeof padOpen==='function')padOpen(f);
}
function miniEdit(ei,si,mi){
  MINI_ED=MINI_ED&&MINI_ED.ei===ei&&MINI_ED.si===si&&MINI_ED.mi===mi?null:{ei,si,mi};
  render();
  const f=MINI_ED&&document.getElementById('mr_'+ei+'_'+si+'_'+mi);if(f&&typeof padOpen==='function')padOpen(f);
}
/* Typed, kept at once, like a set's own boxes (setVal). The first reps of a
   mini-set mean it is done: the movement's rest starts from there. */
function miniVal(ei,si,mi,k,v){
  const en=ST.draft.entries[ei], s=en&&en.sets[si], m=s&&s.mini&&s.mini[mi]; if(!m)return;
  const n=decNum(v), was=+m.reps>0;
  m[k]=(v===''||n===null||isNaN(n))?'':(k==='w'?Math.round(n/wK(en.exId)*1000)/1000:Math.round(n));
  if(k==='reps'&&!was&&+m.reps>0&&ssLast(ei))startRest(restFor(en),ei);
  save();updateHeader();
  /* the chip and the enough line follow without drawing the list again */
  const w=document.querySelector('[data-mini="'+ei+'_'+si+'"]');
  if(w){const tmp=document.createElement('div');tmp.innerHTML=miniHtml(ei,si,-1);const nw=tmp.firstChild;
    if(nw){['.ms-cap','.ms-row','.ms-note','.my-sum'].forEach(q=>{const a=w.querySelector(q),b=nw.querySelector(q);
      if(a&&b)a.replaceWith(b);else if(a)a.remove();else if(b){const ed=w.querySelector('.ms-ed');w.insertBefore(b,ed||null)}})}}
}
/* A mini-set in the live workout goes at once, with Undo — as a set does. */
function miniRm(ei,si,mi){
  const d=ST.draft, s=d&&d.entries[ei]&&d.entries[ei].sets[si]; if(!s||!s.mini||!s.mini[mi])return;
  const gone=s.mini.splice(mi,1)[0]; MINI_ED=null; save();render();
  toast(t('mini.removed'),{kind:'info',icon:'trash',action:{label:t('train.undo'),fn:function(){
    if(!ST.draft||ST.draft.id!==d.id||!Array.isArray(s.mini))return;
    s.mini.splice(Math.min(mi,s.mini.length),0,gone);save();render()}}});
}
/* ---------- what kind of set this is ----------
   The marker in the first column, and the sheet behind it.

   Four kinds, and one of them is deliberately not stored the way the others
   are. Warm-up and drop are properties of the set, so they are flags on it.
   "To failure" is not a kind of set in this engine, it is a reserve of zero —
   and the reserve is what drives the volume ceiling, so it has exactly one
   home. Picking "to failure" here writes RIR 0, the same field the RIR pad
   writes. Two places to say the same thing would eventually disagree, and the
   engine would believe whichever it read last. */
function setMark(s,en,si){
  if(s.warm)return'W';
  if(s.mk==='myo')return'M';   /* chosen, or already taken */
  /* a set with mini-sets under it: M for myo-reps, D for a drop set */
  if(miniDone(s).length||Array.isArray(s.mini)&&s.mini.length)return s.mk==='drop'?'D':'M';
  if(s.fail||s.rir===0||s.rir==='0')return'F';
  if(s.drop)return'D';
  return String(si+1-en.sets.slice(0,si).filter(x=>x.warm).length);
}
function setTypeSheet(ei,si){
  /* The same sheet Hevy uses, because it is the right one: one grouped list,
     the letter in its colour, the name, a line on what it does, a tick on the
     current type, and removing the set as the last row in red. */
  const s=ST.draft.entries[ei].sets[si], en=ST.draft.entries[ei], myo=!s.warm&&s.mk==='myo';
  const row=(mark,k,name,why,on)=>
    '<button class="typerow" onclick="setType('+ei+','+si+',\''+k+'\')">'+
      '<b class="mk" data-t="'+mark+'">'+mark+'</b>'+
      '<span class="grow"><span class="nm">'+esc(name)+'</span><span class="tiny dim">'+esc(why)+'</span></span>'+
      (on?'<span class="tick">'+icon('check',18)+'</span>':'')+'</button>';
  const n=String(si+1-en.sets.slice(0,si).filter(x=>x.warm).length);
  const fail=!myo&&!!(s.fail||s.rir===0);
  sheet('<h3>'+esc(t('settype.title'))+'</h3><div class="menu">'+
    row('W','warm',t('settype.warm'),t('settype.warmWhy'),!!s.warm)+
    row(s.warm?'1':n,'work',t('settype.work'),t('settype.workWhy'),!s.warm&&!s.drop&&!myo&&!fail)+
    row('F','fail',t('settype.fail'),t('settype.failWhy'),fail)+
    row('D','drop',t('settype.drop'),t('settype.dropWhy'),!!s.drop&&!myo)+
    (exTrack(exById(en.exId))==='wr'?row('M','myo',t('mini.myo'),t('settype.myoWhy',{n:MINI_REST.myo}),myo):'')+
    '<button class="typerow danger" onclick="askDropSet('+ei+','+si+')"><b class="mk">'+icon('close',18)+'</b>'+
      '<span class="grow"><span class="nm">'+esc(t('settype.rm'))+'</span></span></button></div>');
}
function askDropSet(ei,si){
  const x=ST.draft.entries[ei].sets[si];
  if(x&&(x.done||x.w!==''||x.reps!==''))confirmSheet(t('settype.rmQ'),t('settype.rmWhy'),t('settype.rmYes'),()=>dropSetAt(ei,si));
  else dropSetAt(ei,si);
}
function setType(ei,si,k){
  const s=ST.draft.entries[ei].sets[si], was={warm:s.warm,drop:!!s.drop,fail:s.fail,rir:s.rir,mk:s.mk||null,mini:s.mini||null,my:s.my||null};
  if(k==='myo'){
    s.warm=false;s.drop=false;
    if(s.mk!=='myo'){s.mk='myo';s.mini=null;s.my=null}
    if(s.done&&myoLast(ei,si)&&!myoEnough(s))myoPause(ei,si);
  }else{
    s.warm=k==='warm'; s.drop=k==='drop';
    if(k==='fail'){s.fail=true;s.rir=0}
    else if(s.fail||s.rir===0){s.fail=false;s.rir=''}
    if(s.mk==='myo'){
      s.mk=null;s.mini=null;s.my=null;
      if(ST.draft.rest&&ST.draft.rest.mini===ei+'_'+si)skipRest();
    }
  }
  MINI_ED=null;
  typeRefill(ST.draft.entries[ei],si);
  save();closeSheet();render();drawRest();restSync();
  if(k==='myo'&&s.done)myoPad(ei,si);
  /* mini-sets that went with the old type come back with Undo */
  if(was.mini&&was.mini.length&&!(s.mini&&s.mini.length)){const id=ST.draft.id;
    toast(t('mini.cleared'),{kind:'info',icon:'trash',action:{label:t('train.undo'),fn:function(){
      if(!ST.draft||ST.draft.id!==id)return;
      Object.assign(s,was);save();render()}}})}
}
/* A row whose kind changed takes the numbers of its new kind and place
   (setFillFor, domain/meso.js) — only in a box the lifter has not typed in:
   an empty one, or one the app filled (setSug). What they typed stays.
   Whatever goes in is the app's suggestion again, drawn dim, so changing the
   kind back puts that kind's numbers back. A ticked set keeps its numbers. */
function typeRefill(en,si){
  const s=en&&en.sets[si], tk=s&&exTrack(exById(en.exId)); if(!s||s.done||(tk!=='wr'&&tk!=='reps'))return;
  const f=setFillFor(en,si,(lastPerf(en.exId,ST.draft.id)||{}).entry); if(!f)return;
  ['w','reps'].forEach(k=>{
    if(f[k]==null||f[k]===''||!(s[k]===''||s[k]==null||setSug(s,k)))return;
    s[k]=f[k];s.as=Object.assign({},s.as,{[k]:true});
    if(k==='w')s.gw=f.gw!=null?f.gw:null;
  });
}
/* Remove one set, not only the last. The row that is wrong is rarely the one
   at the bottom. */
function dropSetAt(ei,si){
  const en=ST.draft.entries[ei];
  if(en.sets.length<=1){closeSheet();return}
  en.sets.splice(si,1);save();closeSheet();render();
}
/* A set as the logger's row numbers it: warm-ups W1, W2… apart, working sets
   1, 2… counted without them (setMark). -> 'Set 2' / 'Warm-up 1'. */
function rirSetName(en,si){
  const s=en.sets[si], n=en.sets.slice(0,si+1).filter(x=>!!x.warm===!!s.warm).length;
  return t(s.warm?'rir.warmN':'rir.setN',{n:n});
}
/* The RIR of one set: the set row's key opens this (Ivan, 20 Dec, of variant
   A: «Цей» — the old sheet listed every set, and finding the one just done in
   it was the inconvenient part). The set, its load, the question with its
   (i) and the plan, one row of keys, what the highlighted key means, and the
   way on to every set of the movement. A warm-up is rated here the same way. */
/* What each key means, by the value it shows (one key per sentence, rir.*). */
const RIR_MEAN={0:'rir.rir0',1:'rir.rir1',2:'rir.rir2',3:'rir.rir3',4:'rir.rir4',5:'rir.rir5'};
const RIR_MEAN_RPE={10:'rir.rpe10',9:'rir.rpe9',8:'rir.rpe8',7:'rir.rpe7',6:'rir.rpe6'};
function rirSet(ei,si){
  const en=ST.draft&&ST.draft.entries[ei], s=en&&en.sets[si]; if(!s)return;
  const rpe=effortScale()==='rpe', vs=effortChoices();
  const near=v=>rpe?Math.max(6,Math.min(10,v)):Math.max(0,Math.min(5,v));
  const tg=en.tgt&&en.tgt.rir!=null&&en.tgt.rir!==''&&!s.warm?near(rirToShown(+en.tgt.rir)):null;
  const cur=s.rir===''||s.rir==null?null:near(rirToShown(+s.rir));
  const g=setGuess(en,si), w=s.w!==''&&s.w!=null?s.w:g.w, r=s.reps!==''&&s.reps!=null?s.reps:g.reps;
  const load=r===''||r==null?'':+w>0?t('rir.load',{kg:kgStr(wShow(+w,en.exId)),n:r}):t('rir.reps',{n:+r});
  const lit=cur!=null?cur:tg;
  const mean=lit==null?esc(t(rpe?'rir.tapRpe':'rir.tapRir')):'<b>'+esc(effortLabel(lit))+'</b> '+esc(t((rpe?RIR_MEAN_RPE:RIR_MEAN)[lit]));
  const h='<div class="rirset rs-hd"><h3>'+esc(rirSetName(en,si))+'</h3>'+(load?'<span class="rs-load">'+esc(load)+'</span>':'')+'</div>'+
    '<div class="rs-q"><div class="rs-lbl"><span>'+esc(t(rpe?'rir.askRpe':'rir.askRir'))+'</span>'+abbrInfo(effortName())+
      '<span class="rs-grow"></span>'+(tg!=null?'<span>'+esc(t('rir.plan',{v:effortLabel(tg)}))+'</span>':'')+'</div>'+
    '<div class="rs-keys'+(vs.length===5?' n5':'')+'">'+vs.map(v=>'<button type="button" class="rs-key'+(v===tg?' plan':'')+'" aria-pressed="'+(v===cur)+'" onclick="rirPick('+ei+','+si+','+shownToRir(v)+')">'+esc(effortLabel(v))+'</button>').join('')+'</div></div>'+
    '<p class="rs-mean">'+mean+'</p>'+
    '<div class="rs-foot"><button type="button" class="rs-all" onclick="rirPad('+ei+','+si+')"><span>'+esc(t('rir.all'))+'</span>'+icon('fwd',14)+'</button></div>';
  sheet(h);
}
/* A key of the one-set sheet: the value is recorded and the set ticked, as in
   the sheet of every set (setRir), and the sheet closes — unless the tick
   asked something of its own (one dumbbell or both), or the tap cleared it. */
function rirPick(ei,si,v){
  setRir(ei,si,v);
  if(!$('#scrim .rirset'))return;
  const s=ST.draft&&ST.draft.entries[ei]&&ST.draft.entries[ei].sets[si];
  if(s&&s.rir==='')rirSet(ei,si);else closeSheet();
}
/* RIR for every set of a movement in one sheet: one tap per set, and the value
   both the load suggestion and the stimulating-rep count depend on. Reached
   from the one-set sheet (from = that set), whose "‹ Set 2" it returns to. */
function rirPad(ei,from){
  const en=ST.draft.entries[ei];
  const on='background:var(--accent);color:var(--accent-ink);border-color:transparent';
  /* The buttons carry whichever scale is set; setRir() is handed the shown
     number and converts. Nothing below the UI learns which scale it was. */
  const back=from!=null&&en.sets[from]?'<button class="backlink" onclick="rirSet('+ei+','+from+')">‹ '+esc(rirSetName(en,from))+'</button>':'';
  let h=back+'<div class="rirpad" data-from="'+(from!=null?from:'')+'"></div><h3>'+esc(t('rir.allTitle',{name:effortName()}))+'</h3><p class="muted sm">'+EFFORT_SCALES[effortScale()].d+'</p>';
  en.sets.forEach((s,si)=>{
    h+='<div class="lrow"><span class="grow sm">'+esc(rirSetName(en,si))+'</span>'+
      effortChoices().map(v=>'<button class="btn sm" style="padding:9px 11px;'+
        (s.rir===shownToRir(v)?on:'')+'" onclick="setRir('+ei+','+si+','+shownToRir(v)+')">'+effortLabel(v)+'</button>').join('')+'</div>';
  });
  h+='<button class="btn block primary" style="margin-top:12px" onclick="closeSheet()">'+esc(t('rir.done'))+'</button>';
  sheet(h);
}
/* Choosing a set's RIR ticks it (Ivan, 7 Dec): the same as its ✓ — the
   weight and reps it shows, the record, the rest (once, for the latest set).
   Changing or clearing the RIR of a set already ticked leaves it ticked. */
function setRir(ei,si,v){
  const s=ST.draft.entries[ei].sets[si];
  if(s.rir===v){s.rir='';s.fail=false}            // tap the same value again to clear it
  else{s.rir=v;s.fail=v===0}
  if(s.rir!==''&&!s.done){doneSet(ei,si,{pad:true});save()}
  else{save();render()}
  /* Redrawn only if it is still the sheet open: the tick may have asked
     something of its own (one dumbbell or both). */
  const rp=$('#scrim .rirpad');
  if(rp)rirPad(ei,rp.getAttribute('data-from')===''?null:+rp.getAttribute('data-from'));
}
function addSet(ei){
  const en=ST.draft.entries[ei],last=en.sets.filter(s=>!s.warm).slice(-1)[0];
  en.sets.push(newSetFor(exTrack(exById(en.exId)),last?last.w:''));save();render();
}
/* Takes set si out of movement ei and returns what puts it back where it was.
   The undo finds the movement by the object itself, not by its index: the
   lifter may have reordered or removed movements in the seconds between. */
function rmSet(ei,si){
  const d=ST.draft, en=d&&d.entries[ei];
  if(!en||en.sets.length<2||!en.sets[si])return null;
  const gone=en.sets.splice(si,1)[0];save();render();
  return function(){
    if(!ST.draft||ST.draft.id!==d.id)return;
    const e=ST.draft.entries.indexOf(en)>=0?en:ST.draft.entries[ei]&&ST.draft.entries[ei].exId===en.exId?ST.draft.entries[ei]:null;
    if(!e)return;
    e.sets.splice(Math.min(si,e.sets.length),0,gone);save();render();
  };
}
/* Takes the last set off: one still open if there is one, otherwise the last. */
function dropSet(ei){
  const en=ST.draft.entries[ei]; if(en.sets.length<2)return;
  let i=-1;en.sets.forEach((s,j)=>{if(!s.done)i=j});
  if(i<0)i=en.sets.length-1;
  const go=function(){en.sets.splice(i,1);save();render()};
  if(en.sets[i].done)confirmSheet('Прибрати виконаний сет?','Сет '+(i+1)+' уже відмічено. Він не потрапить у тренування.','Прибрати сет',go);
  else go();
}
function addEntry(id){
  const tk=exTrack(exById(id)), timed=!trackHasReps(tk), ts=trackSlot(tk);
  /* A plan's day keeps giving a movement added to it the catalogue's range, as
     before. A workout with no plan behind it (empty, or off plan) sets none:
     there is no target, so none is drawn (Ivan, 15 Dec: «Звідки взялась ціль?
     … Це empty workout»). What needs a range reads entryRange (session.js). */
  const sg=timed?null:suggestLoad(id,null,0,{}), free=!ST.draft.mesoId, rr=free?[null,null]:repRange(exById(id));
  ST.draft.entries.push({exId:id,src:null,sets:[newSetFor(tk,sg?sg.w:'')],
    ...exNoteStart(id,''),rest:null,hint:sg&&bodyBlocked(id)?sg.why:null,ss:null,own:bodyBlocked(id)?1:null,tgt:timed?{w:null,reps:null,rir:null,sec:ts.sec}:{w:null,reps:null,rir:null,lo:rr[0],hi:rr[1],free:free}});
  save();closeSheet();render();
  /* From where the logger was, down to the movement just added, as Hevy does
     (Ivan, 15 Dec: «замість того щоб залишитись там де було/ опуститись
     вниз на додану вправу»). */
  logGlideTo(ST.draft.entries.length-1);
}
/* The glide down to a movement just added (Ivan, 15 Dec: «воно має
   відкриватися на новій вправі… плавно, красиво, чітко, як в професійних
   додатках… не різко… не має лагати»). The logger is drawn where it was;
   then one scroll of 340 ms, easing out like iOS, ends with the movement's
   name just under the header and its first set in sight. With reduce-motion
   it is placed at once. A finger on the screen stops it: the page is theirs. */
let LOGGLIDE=0;
function logGlideTo(ei){
  const el=document.querySelector('.exhead[data-ei="'+ei+'"]'); if(!el||!onLog())return;
  const bar=document.querySelector('.appbar'), hb=bar?bar.getBoundingClientRect().bottom:0;
  const max=Math.max(0,document.documentElement.scrollHeight-window.innerHeight);
  const from=window.scrollY, to=Math.min(max,Math.max(0,from+el.getBoundingClientRect().top-hb-12));
  if(Math.abs(to-from)<1)return;
  const calm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  cancelAnimationFrame(LOGGLIDE);
  if(calm){window.scrollTo(0,to);return}
  const dur=340, ease=x=>1-Math.pow(1-x,3);
  let el0=0, last=0;
  const stop=function(){cancelAnimationFrame(LOGGLIDE);LOGGLIDE=0;off()};
  const off=function(){window.removeEventListener('touchstart',stop);window.removeEventListener('wheel',stop)};
  window.addEventListener('touchstart',stop,{passive:true,once:true});window.addEventListener('wheel',stop,{passive:true,once:true});
  const step=function(now){
    /* Timed frame by frame, and a late frame (the page drawn just before is
       heavy) moves it no more than two frames' worth: a hitch is a pause,
       never a jump. */
    if(last)el0+=Math.min(34,Math.max(0,now-last));
    last=now;
    const x=Math.min(1,el0/dur);
    window.scrollTo(0,Math.round(from+(to-from)*ease(x)));
    if(x<1)LOGGLIDE=requestAnimationFrame(step);else{LOGGLIDE=0;off()}
  };
  LOGGLIDE=requestAnimationFrame(step);
}
/* One movement of a running workout: a short list of what can be done with
   it, each with its icon, and taking it out apart in red at the bottom.
   Order is not here as up/down taps: it opens a list of the workout's
   movements to drag, the same as holding a movement's name does. */
function exMenu(ei){
  const en=ST.draft.entries[ei]; if(!en)return;
  const row=(ic,t,fn,sub)=>'<button onclick="'+fn+'"><span class="emic">'+icon(ic,18)+'</span><span class="grow">'+esc(tr(t))+
    (sub?'<small>'+esc(tr(sub))+'</small>':'')+'</span></button>';
  sheet('<div class="emhead">'+exPic(exById(en.exId),44,{place:'workout'})+'<h3>'+esc(exTitle(en.exId))+'</h3></div>'+
    '<div class="menu emenu">'+
      (ST.draft.entries.length>1?row('drag','Змінити порядок','reorderSheet()'):'')+
      row('repeat','Замінити вправу','closeSheet();go(\'swap\',{ei:'+ei+'})')+
      row('label',en.ss?'Налаштувати суперсет':'Додати в суперсет','ssSheet('+ei+')',en.ss?'Суперсет '+ssLetter(en.ss):'')+
      row('info','Техніка виконання',"closeSheet();exTechOpen('"+en.exId+"')")+
      /* A timed movement: a short beep every so often while its set timer runs. */
      (trackHasReps(exTrack(exById(en.exId)))?'':row('bell',t('stim.beep'),'stimBeepSheet('+ei+')',stimEveryName(stimEvery(en.exId))))+
      row('edit',t('exform.editEx'),"newExSheet({id:'"+en.exId+"'})")+
    '</div>'+
    '<button class="btn block ghost danger" style="margin-top:14px" onclick="rmEntry('+ei+')">'+icon('trash',16)+' '+esc(tr('Прибрати з тренування'))+'</button>');
}
/* The workout's movements as a short list to drag into a new order. */
function reorderSheet(){
  const a=ST.draft&&ST.draft.entries; if(!a)return;
  sheet('<h3>'+esc(tr('Порядок вправ'))+'</h3><p class="tiny dim" style="margin:-4px 0 12px">'+esc(tr('Утримуй і тягни'))+'</p>'+
    '<div class="menu roword" data-sort="reorderEntries" data-sortarg="0">'+
    a.map(en=>{const st=en.sets.filter(x=>x.done).length;
      return '<div class="rorow" data-sortrow>'+exPic(exById(en.exId),36,{place:'order'})+'<span class="grow"><b>'+esc(exTitle(en.exId))+'</b><small>'+st+' / '+en.sets.length+' '+esc(tr('сетів'))+'</small></span>'+
        '<span class="rograb">'+icon('drag',18)+'</span></div>'}).join('')+'</div>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="closeSheet()">'+esc(tr('Готово'))+'</button>');
}
function reorderEntries(_,from,to){
  const a=ST.draft.entries; a.splice(to,0,a.splice(from,1)[0]); save(); render(); reorderSheet();
}
/* Holding a movement's name in the workout opens the same list. */
(function(){
  if(typeof document==='undefined'||!document.addEventListener)return;
  let t=null,x0=0,y0=0;
  document.addEventListener('pointerdown',e=>{
    const h=e.target.closest&&e.target.closest('.exhead[data-ei]'); if(!h||e.target.closest('.iconbtn'))return;
    x0=e.clientX;y0=e.clientY;clearTimeout(t);
    t=setTimeout(()=>{t=null;haptic('tap');
      const eat=ev=>{ev.stopPropagation();ev.preventDefault()};document.addEventListener('click',eat,true);setTimeout(()=>document.removeEventListener('click',eat,true),400);
      reorderSheet()},450);
  },{passive:true});
  document.addEventListener('pointermove',e=>{if(t&&(Math.abs(e.clientX-x0)>8||Math.abs(e.clientY-y0)>8)){clearTimeout(t);t=null}},{passive:true});
  document.addEventListener('pointerup',()=>{clearTimeout(t);t=null});
  document.addEventListener('pointercancel',()=>{clearTimeout(t);t=null});
})();
/* A different movement has a different history: the load, the target and the
   reason shown under it are worked out again rather than carried over. */
function swapEntry(ei,id){
  if(draftSwap(ST.draft,ei,id)>=0)save();
  closeSheet();render();
}
function moveEntry(ei,d){
  const a=ST.draft.entries,j=ei+d; if(j<0||j>=a.length)return;
  [a[ei],a[j]]=[a[j],a[ei]];save();closeSheet();render();
}
/* Taking a movement out of a running workout asks first once anything has
   been written in it: the sets typed would go with it. */
function rmEntry(ei){
  const en=ST.draft.entries[ei]; if(!en)return;
  const go=function(){ST.draft.entries.splice(ei,1);save();closeSheet();render()};
  if(en.sets.some(x=>x.done||x.reps!==''))confirmSheet('Прибрати вправу?','«'+exTitle(en.exId)+'» і внесені в неї сети зникнуть із цього тренування.','Прибрати',go);
  else go();
}
function editNote(ei){
  const en=ST.draft.entries[ei];
  sheet('<h3>'+esc(t('exform.note'))+'</h3><textarea id="nt" rows="3" placeholder="'+esc(t('exform.notePh'))+'" oninput="exNoteTyped(ST.draft,'+ei+',this.value);save()">'+esc(en.note)+'</textarea>'+
    '<button class="btn block primary" style="margin-top:12px" onclick="saveNote('+ei+')">'+esc(t('exform.noteSave'))+'</button>');
}
function saveNote(ei){exNoteTyped(ST.draft,ei,$('#nt').value);save();closeSheet();render()}
function editRest(ei){
  const en=ST.draft.entries[ei];
  const cur=restFor(en);
  /* A movement with warm-ups gets the second wheel: the shorter rest after a
     warm-up set (warmup.js warmRest — what it would be is where it opens). */
  const warm=en.sets.some(x=>x.warm);
  sheet('<h3>Відпочинок</h3>'+
    (warm?'<p class="sm muted">'+esc(t('rest.work'))+'</p>':'')+
    wheelHTML('w_rest',REST_STEPS,cur,'Відпочинок')+
    (warm?'<p class="sm muted">'+esc(t('rest.warm'))+'</p>'+wheelHTML('w_wrest',REST_STEPS,warmRest(en),t('rest.warm')):'')+
    uiList([uiRow({label:esc(t('rest.sound')),sub:esc(t('rest.soundSub')),raw:true,value:t(restSoundOn()?'rest.on':'rest.off'),onclick:'restSoundToggle()',cls:'rsound'}),restSignalRow(ei)])+
    '<button class="btn block primary" style="margin-top:14px" onclick="setRest('+ei+',wheelVal(\'w_rest\')'+(warm?',wheelVal(\'w_wrest\')':'')+')">Готово</button>');
  wheelInit('w_rest');if(warm)wheelInit('w_wrest');
}
/* The sound row changes in place: the wheels keep where they were turned. */
function editRestRedraw(){const r=$('#scrim .rsound');if(!r)return;const v=r.querySelector('.k-value,.val,.k-rowv');if(v)v.textContent=t(restSoundOn()?'rest.on':'rest.off')}
function setRest(ei,v,wv){
  const en=ST.draft.entries[ei];en.rest=v;
  /* Kept only when it differs from what the rule gives, so a later change of
     the working rest still moves the warm-up rest with it. */
  if(wv!=null){en.wrest=0;const rule=warmRest(en);en.wrest=wv===rule?0:wv}
  save();closeSheet();render();
}
/* Will the end of the rest be heard with the phone locked (Ivan, 22 Dec, approved with the mockup: «все так»)?
   The server sends that signal, so it needs an account, the permission and a connection: the first thing
   missing is named here, and the tap goes to where it is put right. */
function restSignal(){
  if(!signedIn())return'out';
  const st=pushState(); if(st!=='on')return st;
  if(!notifOn('rest'))return'muted';
  return navigator.onLine===false?'net':'on';
}
const REST_WHY={on:'rest.lock_on',net:'rest.lock_net',out:'rest.lock_out',home:'rest.lock_home',off:'rest.lock_off',denied:'rest.lock_denied',muted:'rest.lock_muted',none:'rest.lock_none'};
const REST_FIX={out:1,home:1,off:1,denied:1,muted:1};
function restSignalRow(ei){
  const k=restSignal();
  return uiRow({raw:true,cls:'rsignal',label:esc(t('rest.lock')),sub:esc(t(k==='none'&&storeApp()?'rest.lock_noneApp':REST_WHY[k])),value:t(k==='on'?'rest.comes':'rest.comesNot'),
    onclick:REST_FIX[k]?'restSignalFix('+ei+')':''});
}
async function restSignalFix(ei){
  const k=restSignal();
  if(k==='out'||k==='home'){
    /* Another sheet takes this one's place: a wheel already turned is kept first. */
    const en=ST.draft&&ST.draft.entries[ei], v=wheelVal('w_rest'), w=$('#w_wrest')?wheelVal('w_wrest'):null;
    if(en&&(v!==restFor(en)||(w!=null&&w!==warmRest(en))))setRest(ei,v,w);
    if(k==='out')authSheet();else pushHomeSheet();
    return;
  }
  if(k==='muted'){notifPrefs().off.rest=false;save();notifSync()}
  else await pushOn();
  restSync();
  const r=$('#scrim .rsignal'); if(r)r.outerHTML=restSignalRow(ei);
}
/* A rest started with no connection reaches the server when it is back. */
window.addEventListener('online',function(){if(ST.draft)restSync()});
/* The first rest of a lifter whose phone will not say when it ends — the app
   is not on the home screen, or notifications are off — says so once, with
   the button that fixes it (pushOn: the iPhone steps, or the permission). */
function restPushHint(){
  if(ST.settings.restHint||!signedIn()||!onLog())return;
  const st=pushState(); if(st!=='off'&&st!=='home'&&st!=='denied')return;
  ST.settings.restHint=true;save();
  toast(t('rest.pushHint'),{kind:'event',icon:'bell',action:{label:t('rest.pushOn'),fn:pushOn}});
}
function cancelDraft(){
  if(!ST.draft)return;
  const n=sessionStats(draftDone()).sets;
  confirmSheet('Відхилити тренування?',n?'Виконаних сетів: '+n+'. Їх буде втрачено, і повернути це не можна.':'Тренування буде закрито без запису.','Відхилити тренування',function(){
    const d=ST.draft;
    if(d&&d.fin&&d.fin.photo)photoDel(d.fin.photo);
    ST.draft=null;save();
    NAV=NAV.filter(x=>x.screen!=='log'&&x.screen!=='finish');
    render();
  });
}
function minimizeLog(){
  if(NAV.length>1)back();else{NAV=[];render()}
}
function updateHeader(){
  const d=ST.draft;if(!d)return;
  const el=$('#durv');if(el)el.textContent=fmtClock(elapsedSec(d.started,Date.now()));
}
/* "Muscles this session": what today trains and where it leaves the week.
   Before the first set it already shows the plan (domain/session-volume.js);
   as sets are ticked, the done part of each bar fills. A small body map
   shows which muscles are worked; each row has a bar on a scale that holds
   the muscle's MRV, with MEV and MRV marked:
     grey     sets earlier this week
     solid    done today
     striped  still planned today
   and the week's count before → after today beside MEV–MRV. Only going past
   MRV is coloured: that is the one thing to act on. The bar and the week are
   DIRECT sets, the ones MEV and MRV are written on; what a muscle gets as a
   helper is said on its own line under it (domain/session-volume.js). */
function showMuscles(){
  const d=ST.draft; if(!d)return;
  const rows=sessMuscleRows(d), f=n=>fmtNum(n,{maximumFractionDigits:1});
  if(!rows.length){sheet('<h3>'+esc(t('train.musTitle'))+'</h3><p class="muted sm">'+esc(t('train.musNone'))+'</p>');return}
  const tot=sessSetCount(d);
  const list=rows.map(r=>{
    const top=Math.max(r.mrv,r.after,1)*1.08, P=v=>(100*Math.min(v,top)/top).toFixed(1)+'%';
    const seg=(cls,from,to)=>to>from?'<i class="'+cls+'" style="left:'+P(from)+';width:'+(100*(Math.min(to,top)-Math.min(from,top))/top).toFixed(1)+'%"></i>':'';
    const mark=(v,cls)=>v>0?'<b class="'+cls+'" style="left:'+P(v)+'"></b>':'';
    return'<li class="smrow">'+
      '<div class="smtop"><span class="smn">'+esc(mn(r.k))+'</span>'+
        '<span class="smd num">'+esc(r.plan>0?t('train.musDone',{d:f(r.done),p:f(r.plan)}):t('train.musHelper'))+'</span></div>'+
      '<div class="smbar" aria-hidden="true">'+seg('smb',0,r.before)+seg('smo',r.before,r.now)+seg('smp',r.now,r.after)+
        (r.over?seg('smx',r.mrv,r.after):'')+mark(r.mev,'smk')+mark(r.mrv,'smk')+'</div>'+
      '<div class="smwk"><span class="num'+(r.over?' bad':'')+'">'+esc(t('train.musWeek',{a:f(r.before),b:f(r.after)}))+'</span>'+
        (r.mrv>0?'<span class="num">MEV '+f(r.mev)+' · MRV '+f(r.mrv)+'</span>':'')+'</div>'+
      (r.over?'<div class="sm bad">'+esc(t('train.musOver',{n:f(r.after-r.mrv)}))+'</div>':'')+
      (r.ind>0?'<div class="smind num">'+esc(t('train.musInd',{n:f(r.ind)}))+'</div>':'')+
    '</li>';
  }).join('');
  sheet('<h3>'+esc(t('train.musTitle'))+'</h3>'+
    '<p class="smsum num">'+esc(t('train.musSum',{d:tot.done,n:tot.plan}))+'</p>'+
    '<div class="smmap">'+bodyMap(bodyForSets(d.entries),{sex:SEX(),place:'session'})+'</div>'+
    '<ul class="smlist">'+list+'</ul>'+
    '<div class="smkey"><span><i class="smb"></i>'+esc(t('train.musKeyBefore'))+'</span>'+
      '<span><i class="smo"></i>'+esc(t('train.musKeyDone'))+'</span>'+
      '<span><i class="smp"></i>'+esc(t('train.musKeyPlan'))+'</span>'+
      '<span><b class="smk"></b>MEV'+abbrInfo('MEV')+'</span><span><b class="smk"></b>MRV'+abbrInfo('MRV')+'</span></div>'+
    '<p class="smnote">'+esc(t('train.musCount'))+'</p>');
}

/* ---------- rest timer ----------
   The timer is an end time kept in the draft, so it is saved with the sets
   and reads the same after a reload. On the logger it is the pill with its
   controls; on any other screen the workout bar carries the countdown. */
/* held: the caller saves right after, so the whole state is not written twice for one tap (doneSet). */
function startRest(sec,ei,held){if(!ST.draft)return;restAudio();ST.draft.rest=restStart(sec,Date.now(),ei);if(!held)save();drawRest();restSync()}
/* The push for the end of the rest. The page is frozen as soon as the phone
   locks, so the server sends it (worker/push.js RestTimer). This compares the
   rest the draft holds with the one last handed to the server and sends only
   the difference: a new or moved end, or a cancel — skip, discard, finish all
   end up as "no rest" here, whichever path got there. A rest that simply ran
   out needs no cancel: its push has already gone. */
let RESTSENT=0;
function restNext(ei){
  const d=ST.draft; if(!d)return{ex:'',next:{}};
  /* The push is worded on the server in the reader's language at the moment
     it goes out, so it is sent the parts — the exercise under both its names,
     the set number, the load — not a sentence in today's language. */
  for(let k=Math.max(0,ei);k<d.entries.length;k++){
    const en=d.entries[k], i=en.sets.findIndex(x=>!x.done&&!x.warm);
    if(i>=0){
      const s=en.sets[i], n=en.sets.filter(x=>!x.warm).indexOf(s)+1, w=s.w!==''&&s.w!=null?s.w:(en.tgt&&en.tgt.w);
      /* exNames (🌐): the catalogue's English and Ukrainian names, a lifter's own as typed. */
      const e=exById(en.exId);
      return{ex:e?exNames(e):'',next:{set:n||i+1,w:+w||0,reps:+(en.tgt&&en.tgt.reps)||0}};
    }
  }
  return{ex:'',next:{all:true}};
}
function restSync(){
  if(!signedIn()||!pushLive())return;
  const r=ST.draft&&ST.draft.rest, end=r&&r.end>Date.now()&&notifOn('rest')?r.end:0;
  if(end===RESTSENT)return;
  const was=RESTSENT; RESTSENT=end;
  if(end){const n=restNext(r.ex);api('push/rest',{method:'POST',body:{end,ex:n.ex,next:n.next}}).catch(function(){RESTSENT=was})}
  else if(was>Date.now())api('push/rest',{method:'DELETE'}).catch(function(){});
}
function drawRest(){
  const d=ST.draft, left=d?restLeft(d.rest,Date.now()):0;
  const el=$('#rest');
  if(typeof deskLogRest==='function')deskLogRest();   // the computer's side column shows it too
  /* The end is said before the rest is let go: restCue reads its own clock, so
     when zero is crossed between the tick's cue and this drawing, the cue saw
     a second left and the long beep would never come (CI, 21 Dec). Said once
     (RESTCUE), and still not for a rest found long over. */
  if(d&&d.rest&&!left){restCue();const go=restOver(d.rest.end);d.rest=null;save();if(go)stimGo()}
  document.body.classList.toggle('hasrest',!!(left&&onLog()));
  /* the myo pause shown where the next mini-set goes (miniHtml) */
  const mt=$('#mtmr');if(mt){if(left)mt.querySelector('b').textContent=fmtClock(left);else mt.remove()}
  if(!left||!onLog()){if(el)el.remove();return left}
  /* The rest is the app bar's first row while it runs (Ivan, 7 Dec: the
     island over the header hid the clock, the sets and Finish). It takes the
     place of the title and the day, at the same height, so nothing under the
     bar moves when a rest starts or ends: the timer glyph, the time, ±15 and
     skip as 44 pt keys, and a line that empties along the bottom. */
  let pill=el;
  if(!pill){pill=document.createElement('div');pill.className='restrow';pill.id='rest';pill.setAttribute('role','timer');
    pill.innerHTML='<span class="rwell">'+icon('timer',20,0,true)+'</span>'+
      '<span class="rtext"><span class="k-ink">'+esc(tr('Відпочинок'))+'</span><b class="num k-ink" id="restv"></b></span>'+
      '<button class="rkey" onclick="bumpRest(-15)" aria-label="−15"><span class="k-ink">−15</span></button>'+
      '<button class="rkey" onclick="bumpRest(15)" aria-label="+15"><span class="k-ink">+15</span></button>'+
      '<button class="rkey skip" onclick="skipRest(1)" aria-label="'+esc(tr('Пропустити'))+'">'+icon('fwd',18)+'</button>'+
      '<i class="rbar"><i id="rarc"></i></i>';
    const bar=document.querySelector('.appbar'), row=document.getElementById('barRow');
    if(bar&&row)bar.insertBefore(pill,row);else document.body.appendChild(pill)}
  $('#restv').textContent=fmtClock(left);
  pill.classList.toggle('ending',left<=5);
  const tot=(d.rest&&d.rest.total)||left, arc=$('#rarc');
  if(arc)arc.style.width=(100*left/Math.max(tot,1)).toFixed(1)+'%';
  return left;
}
function bumpRest(n){
  if(!ST.draft)return;
  const was=ST.draft.rest; ST.draft.rest=restBump(was,n,Date.now());
  /* −15 past the end ends the rest: the timed set after it starts now. */
  const go=!!was&&!ST.draft.rest&&restOver(Date.now());
  save();drawRest();if(go)stimGo();renderWorkoutBar();restSync();
}
/* `key`: the › key on the rest row. Only a skip the lifter tapped starts the
   timed set after it; a rest cleared on the way out of a workout does not. */
function skipRest(key){
  let go=false;
  if(ST.draft&&ST.draft.rest){if(key)go=restOver(Date.now());ST.draft.rest=null;save()}
  const el=$('#rest');if(el)el.remove();if(typeof deskLogRest==='function')deskLogRest();if(go)stimGo();renderWorkoutBar();restSync();
}
/* The rest is over at `at`: a timed set next starts its own clock from that
   moment (domain/session.js stimAfterRest). No sound of its own: the rest's
   end signal has just played. True when a timer started; the caller saves. */
function restOver(at){
  const d=ST.draft, st=stimAfterRest(d,at,Date.now());
  if(st)d.stimer=st;
  return!!st;
}
function stimGo(){stimDraw();if(typeof renderWorkoutBar==='function')renderWorkoutBar()}
/* One tick for everything that shows time. Each reading is taken from the
   stored timestamps, so a tick that never came — the phone was locked, the
   tab asleep — costs nothing: the next one is right again. */
function tickWorkout(){
  if(!ST.draft){const el=$('#rest');if(el)el.remove();restSync();return}
  restCue();drawRest();stimCue();stimDraw();updateHeader();tickWorkoutBar();restSync();
}

/* ---------- the last seconds of a rest ----------
   Ivan, 7 Dec: "no countdown, like the last 5 seconds, and no vibration".
   With the app open: the last five seconds the time grows and beats once a
   second (index.html .restrow.ending), a short beep on 5…1 and a longer one
   at 0, and a tick of the haptic with each. Phone locked or the app away:
   the push (worker/push.js RestTimer) says it.
   The sound is Web Audio, made here (no file): unlocked by the tap that
   starts the rest — iOS plays nothing a page did not start from a tap — and
   asked to mix with whatever is playing (navigator.audioSession 'ambient',
   Safari 16.4+), so music keeps going; that session also stays quiet with
   the ring/silent switch on. Switched off in the rest sheet
   (settings.restSound === false).
   The haptic is the kit's (haptic()): navigator.vibrate where there is one
   (Android); on an iPhone the switch-control trick, which iOS answers only
   inside a tap — so on an iPhone the countdown is heard and seen, and felt
   only where Safari lets a page buzz on its own (it does not, as of iOS 26). */
let RESTAC=null, RESTCUE={end:0,last:99}, RESTFAST=0;
const restSoundOn=()=>ST.settings.restSound!==false;
/* The app's one audio context (ui/sounds.js sndCtx), made in the tap. */
function restAudio(){RESTAC=sndCtx();return RESTAC}
function restBeep(long){
  if(!restSoundOn()||!RESTAC||RESTAC.state==='closed')return false;
  try{
    const a=RESTAC, t0=a.currentTime, o=a.createOscillator(), g=a.createGain(), d=long?0.6:0.09;
    o.type='sine'; o.frequency.setValueAtTime(long?988:880,t0);
    g.gain.setValueAtTime(0.0001,t0); g.gain.exponentialRampToValueAtTime(0.25,t0+0.01); g.gain.exponentialRampToValueAtTime(0.0001,t0+d);
    o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0+d+0.02);
    return true;
  }catch(e){return false}
}
/* Run every 200 ms over the last seconds (and once a second otherwise):
   each second from 5 to 1 is said once, and the end once — not when a rest
   that ran out long ago is found on coming back to the app. */
function restCue(){
  const r=ST.draft&&ST.draft.rest;
  if(!r){if(RESTFAST){clearInterval(RESTFAST);RESTFAST=0}return}
  if(r.end!==RESTCUE.end)RESTCUE={end:r.end,last:99};
  const now=Date.now(), left=Math.ceil((r.end-now)/1000);
  if(left<=6&&left>0&&!RESTFAST)RESTFAST=setInterval(function(){restCue();drawRest()},200);
  if(document.hidden)return;
  if(left>=1&&left<=5&&left<RESTCUE.last){RESTCUE.last=left;restBeep(false);haptic('tap')}
  /* The end: the sound chosen for it (ui/sounds.js — a beep unless changed). */
  else if(left<=0&&RESTCUE.last>0){RESTCUE.last=0;if(now-r.end<3000){if(restSoundOn())sndPlay('rest');haptic('heavy')}}
  if(left<=0&&RESTFAST){clearInterval(RESTFAST);RESTFAST=0}
}
function restSoundToggle(){ST.settings.restSound=!restSoundOn();save();if(restSoundOn()){restAudio();restBeep(false)}editRestRedraw()}

setInterval(tickWorkout,1000);
document.addEventListener('visibilitychange',function(){if(!document.hidden)tickWorkout()});

/* ---------- the set timer ----------
   A timed set counts itself down (Ivan, 15 Dec, forwarded: «На такі вправи
   добре було б таймер зворотнього відліку. Ставиш ціль і він сигналить коли
   кінець»). The play
   key stands where RIR would be (a timed set has none): a tap starts it from
   the set's number — typed, else the target — and it then shows the time
   left; a tap pauses, another goes on; the ✓ stops it early and keeps the
   time done. At 0 the rest's own end signal plays (sound as set in the rest
   sheet, the haptic), nothing before it, and the set is filled and ticked,
   which starts the rest. The state is the draft's (domain/session.js stim*),
   so a locked phone or a reload loses nothing: the end is found on return —
   then without a sound, as with the rest (only within 3 s of the end).
   Optional, per movement: a short beep every N seconds while it runs (Ivan:
   «В ідеалі додати можливість інтервалів. Типу кожні 30-40 секунд щоб воно
   робило Пік»), ST.settings.ibeep[exId], 0 = off. Only while the app is on
   screen: iOS stops a web page's sound in the background. */
let STIMCUE={k:'',at:0}, STIMDRAWN='';
const STIM_EVERY=[15,20,30,40,45,60];
const STIM_WHEEL=(()=>{const a=[];for(let v=5;v<=300;v+=5)a.push(v);return a})();
function stimEvery(exId){const v=(ST.settings.ibeep||{})[exId];return v>0?+v:0}
function stimEveryName(v){return v?t('stim.every',{n:v}):t('stim.off')}
function stimOn(ei,si){const st=ST.draft&&ST.draft.stimer;return!!(st&&st.ei===ei&&st.si===si)}
function stimLabel(ei,si,st){
  const n=si+1, left=st?fmtClock(stimLeft(st,Date.now())):'';
  return!st?t('stim.start',{n}):st.end?t('stim.pause',{n,t:left}):t('stim.resume',{n,t:left});
}
function stimInner(st){return st?'<span class="num">'+fmtClock(stimLeft(st,Date.now()))+'</span>':icon('play',18)}
function stimBtn(ei,si,s){
  if(s.done)return'<span></span>';
  const st=stimOn(ei,si)?ST.draft.stimer:null;
  return'<button class="fbtn stb'+(st?(st.end?' run':' paused'):'')+'" id="stb_'+ei+'_'+si+'" onclick="stimTap('+ei+','+si+')" aria-label="'+
    esc(stimLabel(ei,si,st))+'">'+stimInner(st)+'</button>';
}
/* The one key that shows a timer, kept up to date in place: no redraw, nothing moves. */
function stimPaint(b,st,ei,si){
  const h=stimInner(st);
  if(b.__h!==h){b.innerHTML=h;b.__h=h}
  b.classList.toggle('run',!!(st&&st.end));b.classList.toggle('paused',!!(st&&!st.end));
  b.setAttribute('aria-label',stimLabel(ei,si,st));
}
function stimDraw(){
  const st=ST.draft&&ST.draft.stimer, id=st?'stb_'+st.ei+'_'+st.si:'';
  if(STIMDRAWN&&STIMDRAWN!==id){const b=document.getElementById(STIMDRAWN),m=/^stb_(\d+)_(\d+)$/.exec(STIMDRAWN);if(b&&m)stimPaint(b,null,+m[1],+m[2])}
  STIMDRAWN=id;
  const b=id&&document.getElementById(id); if(b)stimPaint(b,st,st.ei,st.si);
  stimSchedule();
}
function stimTap(ei,si){
  const d=ST.draft; if(!d)return;
  const en=d.entries[ei], s=en&&en.sets[si]; if(!s||s.done)return;
  const now=Date.now(), st=d.stimer;
  restAudio();      // the tap unlocks the sound the end and the beeps need (iOS)
  if(st&&st.ei===ei&&st.si===si)d.stimer=st.end?stimPause(st,now):stimResume(st,now);
  else{
    const sec=stimSec(en,s);
    if(!sec){toast(t('stim.none'));return}
    d.stimer=stimStart(sec,now,ei,si);
  }
  save();stimDraw();renderWorkoutBar();
  if(typeof haptic==='function')haptic('tap');
}
/* Run often while a set timer runs: the beeps on their second, the end. */
function stimCue(){
  const d=ST.draft, st=d&&d.stimer; if(!st)return;
  const en=d.entries[st.ei], s=en&&en.sets[st.si];
  /* The set it ran for is gone or ticked some other way. */
  if(!s||s.done||trackHasReps(exTrack(exById(en.exId)))){d.stimer=null;save();stimDraw();return}
  if(!st.end)return;
  const now=Date.now(), done=(st.total*1000-stimRem(st,now))/1000, k=st.ei+'_'+st.si+'_'+st.end;
  if(STIMCUE.k!==k)STIMCUE={k,at:done};
  if(stimRem(st,now)<=0){stimEnd(st,now);return}
  if(!document.hidden&&stimBeepDue(st.total,stimEvery(en.exId),STIMCUE.at,done)){restBeep(false);if(typeof haptic==='function')haptic('tap')}
  STIMCUE.at=done;
}
function stimEnd(st,now){
  const d=ST.draft, en=d.entries[st.ei], s=en.sets[st.si], tk=exTrack(exById(en.exId));
  d.stimer=null; s.sec=st.total; setOwn(s,tk==='time'?'sec':'min');
  /* The rest's own end signal, and only when the end is now, not found later. */
  if(!document.hidden&&now-st.end<3000){if(restSoundOn())sndPlay('rest');if(typeof haptic==='function')haptic('heavy')}
  doneSet(st.ei,st.si,{bg:true});
}
/* The interval beep of one movement: a short choice, no keyboard. */
function stimBeepSheet(ei){
  const en=ST.draft&&ST.draft.entries[ei]; if(!en)return;
  const cur=stimEvery(en.exId), own=cur&&STIM_EVERY.indexOf(cur)<0;
  const tick='<span class="tick" aria-hidden="true">'+icon('check',18)+'</span>';
  const r=(v,lab,on)=>uiRow({label:esc(lab),raw:true,onclick:'stimEverySet('+ei+','+v+')',end:on?tick:'',attr:'aria-pressed="'+on+'"'});
  sheet('<h3>'+esc(t('stim.beep'))+'</h3><p class="sm muted">'+esc(t('stim.beepSub'))+'</p>'+
    uiList([r(0,t('stim.off'),!cur)].concat(STIM_EVERY.map(v=>r(v,t('stim.every',{n:v}),cur===v)),
      [uiRow({label:esc(t('stim.other')),raw:true,value:own?t('stim.every',{n:cur}):'',onclick:'stimOther('+ei+')',end:own?tick:'',chev:!own})])));
}
/* Any other number: a wheel in the same sheet. */
function stimOther(ei){
  const en=ST.draft&&ST.draft.entries[ei]; if(!en)return;
  sheet('<h3>'+esc(t('stim.beep'))+'</h3>'+wheelHTML('w_ibeep',STIM_WHEEL,stimEvery(en.exId)||35,t('stim.beep'))+
    '<button class="btn block primary" style="margin-top:14px" onclick="stimEverySet('+ei+',wheelVal(\'w_ibeep\'))">'+esc(t('stim.done'))+'</button>');
  wheelInit('w_ibeep');
}
function stimEverySet(ei,v){
  const en=ST.draft&&ST.draft.entries[ei]; if(!en)return;
  ST.settings.ibeep=Object.assign({},ST.settings.ibeep||{},{[en.exId]:Math.max(0,Math.round(+v||0))});
  save();closeSheet();
}
/* The next redraw lands on the countdown's own next whole second. A fixed
   250 ms beat lagged it by up to a quarter second, so the key could still say
   0:56 when 55 s were left while the bar, drawn later, already said 0:55.
   The beeps and the end fall on whole seconds too, so they come on time. */
let STIMT=0;
function stimSchedule(){
  clearTimeout(STIMT); STIMT=0;
  const st=ST.draft&&ST.draft.stimer; if(!st||!st.end)return;
  const r=stimRem(st,Date.now());
  STIMT=setTimeout(function(){STIMT=0;stimCue();stimDraw();tickWorkoutBar()},r<=0?0:(r%1000)||1000);
}

/* ---------- finish: feedback belongs to the muscle group ----------
   RP reads soreness, pump and performance per muscle group. Soreness, pump
   and the load are asked (ui/screen-finish.js fbkCard); performance is
   measured from the sets just logged and only shown, in its judging colour. */
const PERF=[['fbk.perf0','ok'],['fbk.perf1','ok'],['fbk.perf2','warn'],['fbk.perf3','bad']];
function draftDone(){
  const d=ST.draft;
  return Object.assign({},d,{entries:d.entries.map(en=>Object.assign({},en,{sets:en.sets.filter(s=>s.done).map(s=>s.my?Object.assign({},s,{my:null}):s)})).filter(en=>en.sets.length)});
}
function feedbackMuscles(sess){
  const ks=[];
  sess.entries.forEach(en=>{const ex=exById(en.exId);if(!ex||en.rec||!workSets(en).length)return;
    ex.pri.forEach(k=>{if(MUS[k]&&ks.indexOf(k)<0)ks.push(k)})});
  return ks;
}
/* Finishing early is allowed. A workout is often cut short — time ran out,
   a machine was taken, the body said enough — and the only way out used to
   be "cancel", which threw away the sets that were done. Unticked sets are
   simply not recorded; what that means for the plan is one tap away, not in
   the way. */
function finishPrompt(){
  const d=ST.draft; if(!d)return;
  let open=0, filled=0, done=0;
  d.entries.forEach(e=>e.sets.forEach(s=>{
    if(s.done){done++;return}
    open++; if(setTyped(s))filled++;
  }));
  if(!open){go('finish');return}
  const why='<details class="why"><summary>'+esc(tr('Як це вплине на план'))+'</summary>'+
    '<p class="tiny muted" style="margin:4px 0 0">Записуються тільки відмічені сети. Невідмічені не потрапляють в історію і не вважаються провалом.</p>'+
    '<p class="tiny muted" style="margin:8px 0 0">Вага на наступний раз рахується з відмічених сетів.</p>'+
    '<p class="tiny muted" style="margin:8px 0 0">'+esc(t('fin.whySets'))+'</p>'+
    '<p class="tiny muted" style="margin:8px 0 0">День зараховується як зроблений цього тижня, а план не змінюється, якщо на фініші не обрати «оновити програму».</p></details>';
  sheet('<h3>Тренування не завершене</h3>'+
    '<p class="muted sm" style="margin-top:6px">'+(done?'Не відмічено сетів: <b>'+open+'</b>.':'Жодного сету ще не відмічено.')+'</p>'+
    (filled?'<button class="btn block primary" style="margin-top:14px" onclick="finishTickFilled()">Відмітити заповнені ('+filled+') і завершити</button>':'')+
    (done?'<button class="btn block '+(filled?'':'primary')+'" style="margin-top:'+(filled?8:14)+'px" onclick="closeSheet();go(\'finish\')">Завершити без них</button>':'')+
    '<button class="btn block ghost" style="margin-top:8px" onclick="closeSheet()">Продовжити тренування</button>'+
    why+
    /* And a way out. Cancelling must never be the first thing offered —
       that is what used to throw away the sets a person had done — but
       leaving it out altogether traps anyone who opened the wrong day or
       walked out of the gym: the only other buttons are at the foot of the
       logger, past every exercise, and from this sheet they cannot be seen.
       So it is here, last, quiet, and it asks before it does anything. A
       stuck draft is worse than it looks, too — the app refuses to reload
       itself for a new version while one is open. */
    '<div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--line)">'+
    '<button class="btn block ghost danger" onclick="closeSheet();cancelDraft()">Скасувати тренування</button>'+
    '</div>');
}
/* Sets with weight and reps typed in but not ticked: done, by the look of
   them, and forgotten. They are ticked here only because the lifter said so.
   A set whose two numbers are both still the app's own suggestion (s.as: a
   warm-up ramp, a planned top set) was never touched: the lifter typed
   nothing into it, so it is not "filled in" and is not ticked (usability
   review, 29 Dec: «Tick the filled-in ones (8)» recorded eight warm-ups
   nobody did). One number typed over is enough to count. */
const setTyped=s=>s.w!==''&&s.w!=null&&s.reps!==''&&s.reps!=null&&!(setSug(s,'w')&&setSug(s,'reps'));
function finishTickFilled(){
  const d=ST.draft; if(!d)return;
  d.entries.forEach(e=>e.sets.forEach(s=>{
    if(!s.done&&setTyped(s))s.done=true;
  }));
  save();closeSheet();go('finish');
}
/* What each reading did to next week, in words. */
const FBWHY={add:'fbk.wAdd',enough:'fbk.wEnough',intime:'fbk.wIntime',sore:'fbk.wSore',sorehard:'fbk.wSorehard',hard:'fbk.wHard',
  nodata:'fbk.wNodata',drop:'fbk.wDrop',back:'fbk.wBack',cap:'fbk.wCap',diethold:'fbk.wDiethold',dietcap:'fbk.wDietcap',last:'fbk.wLast',
  recovered:'fbk.wRecovered',heavy:'fbk.wHeavy',joint:'fbk.wJoint',
  marked:'avoid.fbMarked',weekdone:'train.fbWeekDone',noslot:'train.fbNoSlot',held:'prio.fbHeld'};
/* The reason a row shows, in plain words with its numbers (Ivan, 21 Dec:
   "+1 set — pump low, no soreness"): the rule that decided it when it was a
   rule (a ceiling, the diet, the limit), then what was answered, then the
   reps as measured against last week. One list, each item whole. */
/* each answer and measure as its own whole item (one key each) */
const FBS_PUMP=['fbk.sPump0','fbk.sPump1','fbk.sPump2'], FBS_SORE=['fbk.sSore0','fbk.sSore1','fbk.sSore2','fbk.sSore3'],
  FBS_LOAD=['fbk.sLoad0','fbk.sLoad1','fbk.sLoad2'], FBS_PERF=['fbk.pr0','fbk.pr1','fbk.pr2'];
function fbkWhy(r){
  if(r.why==='mrv')return t('fbk.wMrv',{n:r.mrv});
  const a=[];
  if(r.why==='cap')a.push(t('fbk.wCap',{m:MUSCLE_DAY_MAX,d:DAY_MAX}));
  else if(['add','enough','intime','sore','sorehard','hard','heavy','drop'].indexOf(r.why)<0&&FBWHY[r.why])a.push(t(FBWHY[r.why]));
  if(r.pump!=null&&FBS_PUMP[r.pump])a.push(t(FBS_PUMP[r.pump]));
  if(r.sore!=null&&FBS_SORE[r.sore])a.push(t(FBS_SORE[r.sore]));
  if(r.load!=null&&FBS_LOAD[r.load])a.push(t(FBS_LOAD[r.load]));
  if(r.perf===3)a.push(t('fbk.pr3',{n:r.pd||0,t:r.pn||0}),t('fbk.wOnce'));
  else if(r.perf!=null&&FBS_PERF[r.perf])a.push(t(FBS_PERF[r.perf]));
  if(!a.length)return FBWHY[r.why]?t(FBWHY[r.why]):'';
  const x=a.join(', ');return x.charAt(0).toLocaleUpperCase(LANGUAGE())+x.slice(1);
}

/* ---------- step 2: a joint that hurt, after Save ----------
   Asked per movement and grouped by muscle (Ivan, 21 Dec, the picture he
   approved: «гарно, зрозуміло»), only while there is a next week to plan, and
   only for movements with a working set. The answers stay on the draft
   (d.jp) until the session is stored with them. */
function jpAsk(d){
  const m=d&&ST.mesos.find(x=>x.id===d.mesoId); if(!m||!plansNextWeek(m,d.week))return[];
  const by={}, order=[];
  d.entries.forEach(en=>{
    const ex=exById(en.exId); if(!ex||en.rec||!workSets({sets:en.sets.filter(s=>s.done)}).length)return;
    const k=ex.pri.find(x=>MUS[x]); if(!k)return;
    if(!by[k]){by[k]=[];order.push(k)}
    if(by[k].indexOf(en.exId)<0)by[k].push(en.exId);
  });
  return order.map(k=>({k:k,ex:by[k]}));
}
let JPUPDATE=false;
const JP_JOINT_KEY={shoulder:'fbk.jt_shoulder',elbow:'fbk.jt_elbow',wrist:'fbk.jt_wrist',back:'fbk.jt_back',hip:'fbk.jt_hip',knee:'fbk.jt_knee'};
function jpSheet(update){
  const d=ST.draft; if(!d)return;
  if(update!=null)JPUPDATE=!!update;
  const jp=d.jp||{}, L=[['0',t('fbk.j0')],['1',t('fbk.j1')],['2',t('fbk.j2')]];
  sheet('<h3>'+esc(t('fbk.jTitle'))+'</h3><p class="tiny dim">'+esc(t('fbk.jHint'))+'</p>'+
    '<div class="jp-list">'+jpAsk(d).map(g=>'<div class="jp-group"><span class="tiny dim">'+esc(mn(g.k))+'</span>'+
      g.ex.map(id=>'<div class="jp-ex" data-ex="'+esc(id)+'"><b class="sm">'+esc(exTitle(id))+'</b>'+
        uiSeg({items:L,cur:jp[id]==null?null:String(jp[id]),act:"jpSet('"+esc(id)+"',{v})",id:'jp-'+id,label:exTitle(id)})+
        /* "It hurt": which joint, one tap, right under it */
        (jp[id]===2?'<div class="jp-where"><span class="tiny dim">'+esc(t('fbk.jWhere'))+'</span>'+
          uiChips(JP_JOINTS.map(a=>[a,t(JP_JOINT_KEY[a])]),(d.jpj&&d.jpj[id])||'','jpJoint')+docRow(true)+'</div>':'')+'</div>').join('')+'</div>').join('')+'</div>'+
    '<div class="jp-bar">'+uiBtn(t('fbk.jSkip'),'jpDone(false)','',' id="jp_skip"')+uiBtn(t('fbk.jDone'),'jpDone(true)','primary',' id="jp_done"')+'</div>');
}
function jpSet(id,v){
  const d=ST.draft; if(!d)return;
  d.jp=d.jp||{}; d.jp[id]=+v;
  /* the joint belongs to "it hurt": another answer clears it, as a value */
  if(+v!==2&&d.jpj&&d.jpj[id])d.jpj[id]='';
  save(); jpSheet();
}
/* The joint named under "It hurt" (Ivan, 21 Dec): the area the swap then
   steers around and the injury it records (INJURY_AREAS, avoid.js). */
function jpJoint(a,el){
  const d=ST.draft, x=el&&el.closest('[data-ex]'), id=x&&x.getAttribute('data-ex'); if(!d||!id||JP_JOINTS.indexOf(a)<0)return;
  d.jpj=d.jpj||{}; d.jpj[id]=d.jpj[id]===a?'':a; save(); jpSheet();
}
/* Skip leaves every movement unasked — never "no pain". */
function jpDone(keep){
  const d=ST.draft; if(!d)return;
  d.fin=d.fin||{}; d.fin.jpAsked=true;
  if(!keep||!d.jp||!Object.keys(d.jp).length){d.jp=null;d.jpj=null}
  save(); finishSession(JPUPDATE);
}

/* `update` is the lifter's answer to "update the program?" — true only when
   that button was pressed. */
function finishSession(update){
  const d=ST.draft; if(!d)return;
  /* The place is remembered: most people train in one gym. */
  d.fin=d.fin||{};
  if(!d.fin.jpAsked&&jpAsk(d).length){jpSheet(update);return}
  if(d.fin.place==null)d.fin.place=ST.settings.place||'';
  d.fin.place=d.fin.place.trim();ST.settings.place=d.fin.place;
  if(!d.jp)delete d.jp;
  if(!d.jpj)delete d.jpj;
  const res=commitSession(d,{updateRoutine:!!update});
  /* Refused: nothing was marked off. The draft is left exactly as it was,
     so the lifter can tick what was actually done and save again. */
  if(!res){if(ST.draft&&ST.draft.fin)ST.draft.fin.jpAsked=false;closeSheet();toast('Жодного сету не відмічено');return}
  const m=res.meso, sess=ST.sessions.find(s=>s.id===d.id)||d;
  closeSheet();NAV=[];skipRest();
  render();window.scrollTo(0,0);
  /* The sheet appears when there is something to say. A first session has no
     earlier week to compare with, the last week has no next one to plan, and a
     session left unanswered changes nothing. A movement that hurt is always
     something to say. */
  const quiet={deload:1,first:1,last:1,nodata:1};
  const rows=res.report.filter(r=>r.why!=='deload'&&r.why!=='first'&&r.why!=='last');
  const offers=jpOffers(sess);
  const say=!!m&&(rows.some(r=>!quiet[r.why])||offers.length>0);
  const first=res.saved&&typeof fsFirstDone==='function'&&fsFirstDone(d.id);   // the first run ends on its own screen, not a toast
  if(!res.saved)toast(storeApp()?t('nd.fullApp'):'Не вдалось зберегти — пам’ять браузера заповнена',storeApp()?{kind:'bad'}:undefined);
  else if(m&&mesoFinished(m))toast('Блок завершено',{kind:'event',icon:'flame',sub:tr('Розвантаження позаду — час планувати наступний')});
  else if(d.peak==='test'){   /* the peak is over, the plan whole again (domain/plan-peak.js): its result screen */
    toast(t('peak.done'),{kind:'event'});NAV=[{screen:'peakDone',params:{id:d.id}}];render();window.scrollTo(0,0)}
  else if(!say&&!first)toast(res.routine?'Тренування збережено, програму оновлено':'Тренування збережено');
  if(say){FBRES={mesoId:m.id,rows:rows,offers:offers.map(o=>Object.assign({pick:null,was:null,inj:null},o)),routine:!!res.routine};fbkResSheet()}
  cloudPush();
}

/* ---------- step 3: what changes next week, and the stand-in ----------
   The engine's rows (applyFeedback returns them "so the UI can show its
   reasoning"), then, for a movement that hurt, the rules' first stand-in with
   Keep / Replace. The sheet is drawn again from FBRES on each answer. */
let FBRES=null;
function fbkDelta(r){
  if(r.why==='mrv')return['MRV','bad'];
  if(r.why==='drop')return[t('fbk.tagWatch'),'warn'];
  if(r.why==='recovered')return[t('fbk.tagRec'),''];
  if(r.d>0)return[t('fbk.plus',{n:r.d}),''];
  if(r.d<0)return[t('fbk.minus',{n:-r.d}),'warn'];
  return[t('fbk.same'),''];
}
function fbkResSheet(){
  const R=FBRES; if(!R)return;
  const m=ST.mesos.find(x=>x.id===R.mesoId);
  let h='<h3>'+esc(t('fbk.nextTitle'))+'</h3><p class="tiny dim">'+esc(t('fbk.saved'))+(R.routine?' '+esc(t('fbk.routine')):'')+'</p>';
  if(R.rows.length)h+='<div class="fbk-res">'+R.rows.map(r=>{const v=fbkDelta(r);
    return'<div class="fbk-rrow" data-k="'+r.k+'"><span class="fbk-rl"><b>'+esc(mn(r.k))+'</b><small>'+esc(fbkWhy(r))+'</small></span>'+
      '<b class="fbk-rv'+(v[1]?' '+v[1]:'')+'">'+esc(v[0])+'</b></div>'}).join('')+'</div>';
  R.offers.forEach((o,i)=>{
    const to=exById(o.to), lvl=o.lvl>=2?t('fbk.offHurt'):t('fbk.offBit',{n:o.n});
    h+='<div class="fbk-offer" data-ex="'+esc(o.exId)+'"><div class="fbk-oh"><span class="pill warn">'+esc(lvl)+'</span><b>'+esc(exTitle(o.exId))+'</b></div>'+
      '<p class="sm muted">'+esc(t('fbk.offText'))+'</p>'+
      '<div class="fbk-to">'+exPic(to,40,{place:'feedback'})+'<span class="fbk-rl"><b>'+esc(exShown(to))+'</b><small>'+esc(swapWhyKeys(o.why).map(k=>t(k)).join(' · '))+'</small></span></div>'+
      uiSeg({items:[['keep',t('fbk.keep')],['swap',t('fbk.swap')]],cur:o.pick,act:'fbkOffer('+i+',{v})',id:'fbko-'+i,label:t('fbk.choose',{ex:exTitle(o.exId)})})+
      (o.pick?'<p class="tiny dim">'+esc(o.pick==='swap'?t('fbk.swapped',{ex:exShown(to)}):t('fbk.kept'))+'</p>':'')+
      '<p class="tiny muted">'+esc(t('fbk.doctor'))+'</p>'+(o.lvl>=2?docRow(true):'')+'</div>';
  });
  if(m&&mesoSignals(m).endNow)h+='<p class="sm">'+esc(t('fbk.endNow'))+'</p>'+
    '<button class="btn block primary" onclick="deloadSheet(\''+m.id+'\')">'+esc(t('deload.see'))+'</button>';
  h+=uiBtn(t('fbk.done'),'closeSheet()',(m&&mesoSignals(m).endNow?'ghost':'primary')+' block',' id="fbk_done"');
  sheet(h);
}
/* Keep or Replace a movement that hurt. Replace files it as hurting (the
   swap screen's "it hurts", exHurts) and puts the stand-in in every slot of
   the plan that held it; Keep is stamped. Changing the answer undoes the
   other one. */
function fbkOffer(i,v){
  const R=FBRES, o=R&&R.offers[i]; if(!o||o.pick===v)return;
  const m=ST.mesos.find(x=>x.id===R.mesoId);
  if(o.pick==='swap'){jpSwapUndo(m,o.was);o.was=null;fbkInjUndo(o)}
  if(v==='swap'){
    const area=o.area||swapArea(o.exId), had=injuries().find(x=>x.area===area);
    o.inj={area:area,made:!had,had:!!(had&&(had.off||[]).indexOf(o.exId)>=0)};
    exHurts(o.exId,area);o.was=jpSwapPlan(m,o.exId,o.to);
  } else jpKeep(o.exId);
  o.pick=v; save(); fbkResSheet();
}
function fbkInjUndo(o){
  const I=o.inj; o.inj=null; if(!I||I.had)return;
  const inj=injuriesEdit(), x=inj.find(y=>y.area===I.area); if(!x)return;
  x.off=(x.off||[]).filter(id=>id!==o.exId);
  if(I.made&&!x.off.length)inj.splice(inj.indexOf(x),1);
  save();
}

/* ---------- the month and the year by sport, in Statistics ----------
   Ivan, 22 Dec: «Повинно бути з цим чувачком. Там усе, зал, біг, похід, вело… як місячна зводка чи річна зводка». The days
   trained and their time, large; the mannequin doing the sport shown; under them each sport with its days as a line, the
   most frequent first, so a short history is a short card and never an empty chart. A tap on a sport shows it, a second tap
   shows all of them again. The day-by-day card is on Sport (ui/activity-block.js). */
let ACTOFF=0;
const ACT_RANGES=[['w','train.actW'],['m','train.actM'],['q','train.actQ'],['y','train.actY']];
/* The period of the card on Sport. It used to be ST.settings.actRange: still read, so nobody's choice is lost. */
function actRange(){const v=viewOf('act.range',(ST.settings&&ST.settings.actRange)||'w');return ACT_RANGES.some(x=>x[0]===v)?v:'w'}
const actSumRange=()=>viewOf('act.sum','m')==='y'?'y':'m';
function setActSum(r){ACTOFF=0;viewSet('act.sum',r);actDraw()}
function actShift(n){ACTOFF=Math.min(0,ACTOFF+n);actDraw()}
/* Only the card is drawn again, not the page: another month never moves what is around it (Ivan, 22 Dec: «Жахливо лагає,
   стрибає»). The button just used keeps the focus. */
function actDraw(){
  const c=document.querySelector('#view .tile.act'); if(!c){render();return}
  const at=[...c.querySelectorAll('button')].indexOf(document.activeElement);
  const n=document.createElement('div'); n.innerHTML=tr(activityCard()); const e=n.firstElementChild; c.replaceWith(e);
  const b=at>=0&&e.querySelectorAll('button')[at]; if(b)b.focus({preventScroll:true});
}
/* One sport, or 'all'. A sport with no record any more shows everything. */
function actPick(D){const v=viewOf('act.sport','all');return v==='all'||Object.values((D||actDays()).by).some(x=>x[v])?v:'all'}
/* The figure changes in one step: the new picture is decoded before the card is drawn again, and never waited for long. */
function setActSport(k){
  viewSet('act.sport',actPick()===k?'all':k); haptic('tap'); ACT_SEEN.strip=1;
  const D=actDays(), src=sportBigSrc(actLead(actCount(actWindow(actSumRange(),ACTOFF),D),actPick(D)));
  if(!src||ACT_SEEN[src]){actDraw();return}
  Promise.race([actLoad(src),new Promise(r=>setTimeout(r,400))]).then(()=>actDraw());
}
const ACT_SEEN={};
function actLoad(src){const i=new Image();i.src=src;return i.decode().then(()=>{ACT_SEEN[src]=i},()=>{})}
/* Once the card's own figure is on screen, the figures of the other sports in the list are fetched quietly. */
function actFigSeen(e){
  const s=e.getAttribute('src'); if(!ACT_SEEN[s])actLoad(s);
  document.querySelectorAll('.acsrows [data-big]').forEach(b=>{const x=b.getAttribute('data-big');if(!ACT_SEEN[x])actLoad(x)});
}
/* What each day held: working sets, and by[day][sport]={m,u}: its minutes, and u when some of it has no recorded
   time. A time nobody recorded is never made up. Strength a watch recorded on the day of a logged workout is that
   workout: not a second one, but its time is the workout's when the log has none. */
function actDays(){
  const sets={},log={},by={},now=today(),wt={};
  const add=(d,k,m)=>{const x=by[d]||(by[d]={}),y=x[k]||(x[k]={m:0,u:false});if(m>0)y.m+=m;else y.u=true};
  const list=(typeof acts==='function'?acts():[]).filter(a=>a.date<=now);
  list.forEach(a=>{if(sportOfAct(a)==='gym')wt[a.date]=(wt[a.date]||0)+(+a.dur||0)});
  ST.sessions.forEach(s=>{
    sets[s.date]=(sets[s.date]||0)+(s.entries||[]).reduce((n,e)=>n+(e.sets||[]).filter(x=>x.done&&!x.warm).length,0);
    if(!sessionCounted(s))return;                 // a fragment keeps its sets but is not a day trained (domain/training.js)
    log[s.date]=(log[s.date]||0)+1; add(s.date,'gym',+s.durationMin||0);
  });
  Object.keys(log).forEach(d=>{const g=by[d].gym;if(!g.m&&wt[d]>0){g.m=wt[d];g.u=false}});
  list.forEach(a=>{const k=sportOfAct(a);if(!(k==='gym'&&log[a.date]))add(a.date,k,+a.dur||0)});
  return{sets,log,by};
}
/* The sports of a day; with one chosen, that one or nothing. */
const actKinds=(x,pick)=>Object.keys(x||{}).filter(k=>pick==='all'||k===pick);
const actName=k=>k==='other'?t('train.legendOther'):smoName(k);
function actWindow(r,off){
  const t=today();
  if(r==='w'){const ws=addDays(weekStart(t),7*off);return{from:ws,to:addDays(ws,6)}}
  if(r==='m'){const d=new Date(t+'T12:00:00');d.setDate(1);d.setMonth(d.getMonth()+off);
    const f=iso(d);d.setMonth(d.getMonth()+1);d.setDate(0);return{from:f,to:iso(d)}}
  const y=+t.slice(0,4)+off;return{from:y+'-01-01',to:y+'-12-31'};
}
/* The words after the count: "in December", "in 2026". */
const ACT_IN=['train.actIn1','train.actIn2','train.actIn3','train.actIn4','train.actIn5','train.actIn6','train.actIn7','train.actIn8','train.actIn9','train.actIn10','train.actIn11','train.actIn12'];
function actWhen(r,W){
  const y=W.from.slice(0,4), old=W.to.slice(0,4)!==today().slice(0,4);
  if(r==='y')return t('train.actInY',{y:y});
  return t(ACT_IN[+W.from.slice(5,7)-1])+(old?' '+y:'');
}
/* How many days of the window each sport was done on, any of them ('all'), and the minutes that settle a tie. */
function actCount(W,D){
  const n={all:0},m={};let total=0;
  for(let d=W.from;d<=W.to;d=addDays(d,1)){const x=D.by[d],ks=actKinds(x,'all');if(ks.length)n.all++;ks.forEach(k=>{n[k]=(n[k]||0)+1;m[k]=(m[k]||0)+x[k].m;total+=x[k].m})}
  return{n,m,total,ks:Object.keys(m).sort(otherLast((a,b)=>n[b]-n[a]||m[b]-m[a]))};
}
/* The sport the card is about: the chosen one, or the period's most frequent. */
const actLead=(N,pick)=>pick!=='all'?pick:N.ks[0]||'gym';
const ACT_DAYS={all:'train.actDays',gym:'train.actDaysGym',run:'train.actDaysRun',bike:'train.actDaysBike',swim:'train.actDaysSwim'};
const actDaysTxt=(k,n)=>ACT_DAYS[k]?t(ACT_DAYS[k],{n:n}):t('train.actDaysOf',{n:n,sport:actName(k)});
/* The minutes of the window, of one sport or of all; 0 when nobody recorded a time. */
function actMins(W,D,pick){let m=0;for(let d=W.from;d<=W.to;d=addDays(d,1))actKinds(D.by[d],pick).forEach(k=>{m+=D.by[d][k].m});return m}
function activityCard(){
  const r=actSumRange(), W=actWindow(r,ACTOFF), D=actDays(), pick=actPick(D), N=actCount(W,D), n=N.n[pick]||0, lead=actLead(N,pick);
  const days=actDaysTxt(pick,n), num=fmtNum(n), when=actWhen(r,W), big=sportBigSrc(lead), min=pick==='all'?N.total:N.m[pick]||0;
  const ks=N.ks.slice(); if(pick!=='all'&&ks.indexOf(pick)<0)ks.push(pick);
  const title=r==='y'?W.from.slice(0,4):new Date(W.from+'T12:00:00').toLocaleDateString(LOC(),{month:'long',year:'numeric'}), top=Math.max(1,...ks.map(k=>N.n[k]||0));
  /* the pictures are on the screen already when a sport is tapped: drawn again at once, without a blink */
  const pic=k=>ACT_SEEN.strip?sportPic(k).replace(/loading="lazy" decoding="async"/g,'decoding="sync"'):sportPic(k);
  const row=k=>{const m=N.m[k]||0;
    return'<button type="button" class="acsrow" aria-pressed="'+(k===pick)+'"'+(sportBigSrc(k)?' data-big="'+sportBigSrc(k)+'"':'')+' onclick="setActSport(\''+k+'\')"><span class="p">'+pic(k)+'</span>'+
      '<span class="nm"><b>'+esc(actName(k))+'</b><small>'+esc(m?trdHM(m):t('train.actNoTime'))+'</small></span>'+
      '<b class="num">'+fmtNum(N.n[k]||0)+'</b><i class="ln'+(k===lead?' s':'')+'" style="--w:'+((N.n[k]||0)/top*100).toFixed(1)+'%"></i></button>'};
  return'<div class="tile w2 act" role="region" aria-label="'+esc(t('train.actTitle'))+'" style="--sc:'+sportHue(lead)+'">'+
    '<div class="acttop">'+uiSeg({id:'actsum',items:[['m',t('train.actM')],['y',t('train.actY')]],cur:r,act:'setActSum({v})',label:t('train.actTitle')})+
      '<button type="button" class="iconbtn" aria-label="'+esc(t('share.spTitle'))+'" onclick="shareSports()">'+icon('share',20,1.8)+'</button></div>'+
    '<div class="acthero">'+
      '<div class="actfig'+(SPORT_TILED.indexOf(lead)<0?'':' tl')+'" aria-hidden="true">'+(big?'<img src="'+big+'" alt="" '+(ACT_SEEN[big]?'decoding="sync"':'loading="lazy" decoding="async"')+' onload="actFigSeen(this)" onerror="this.remove()">':
        '<div class="noimg">'+sportPic(lead)+'</div>')+'</div>'+
      '<div class="actnav"><button type="button" aria-label="'+esc(t('train.actBack'))+'" onclick="actShift(-1)">'+icon('back',18)+'</button><b>'+esc(title)+'</b>'+
        '<button type="button" aria-label="'+esc(t('train.actFwd'))+'"'+(ACTOFF>=0?' disabled':'')+' onclick="actShift(1)">'+icon('fwd',18)+'</button></div>'+
      '<button type="button" class="actbig" aria-label="'+esc(t('train.actMore',{days:days,when:when}))+'" onclick="actDetails()"><b class="num">'+esc(num)+'</b>'+
        '<span>'+esc(days.replace(num,'').trim())+'</span></button>'+
      (min?'<div class="acttime">'+esc(trdHM(min))+'</div>':'')+'</div>'+
    (ks.length?'<div class="acsrows" role="group" aria-label="'+esc(t('train.actSports'))+'">'+ks.map(row).join('')+'</div>':'')+'</div>';
}
/* The numbers behind the large one, for the whole period and every sport. */
function actDetails(){
  const r=actSumRange(), W=actWindow(r,ACTOFF), D=actDays(), now=today(), end=W.to<now?W.to:now;
  let lifted=0,sets=0;
  for(let d=W.from;d<=end;d=addDays(d,1)){lifted+=D.log[d]||(D.by[d]&&D.by[d].gym?1:0);sets+=D.sets[d]||0}
  const span=Math.max(1,Math.round((new Date(end)-new Date(W.from))/864e5)+1), open=r==='m'&&W.to>now;
  const row=(l,v)=>uiRow({raw:true,label:esc(t(l)),end:'<b class="num">'+esc(v)+'</b>'});
  sheet('<h3>'+esc(t('train.actTitle')+' · '+actWhen(r,W))+'</h3>'+uiList([
    row('train.actRowDays',fmtNum(actCount(W,D).n.all)),row('train.actRowLift',fmtNum(lifted)),
    open?row('train.actRowSoFar',fmtNum(span)):row('train.actRowPerWk',fmtNum(fnum(lifted/(span/7),1))),
    row('train.actRowSets',fmtNum(sets))]));
}
const WD7=['Пн','Вт','Ср','Чт','Пт','Сб','Нд'];
const actMinsTxt=x=>x.m?t('train.actMin',{n:fmtNum(Math.round(x.m))+(x.u?'+':'')}):t('train.actNoTime');
/* plan: the days ahead with a workout planned, a hollow mark. */
function actCalendar(W,D,pick,lead,plan){
  const now=today(), lead0=(new Date(W.from+'T12:00:00').getDay()+6)%7;
  let c=WD7.map(x=>'<span class="wd">'+tr(x)+'</span>').join('');
  for(let i=0;i<lead0;i++)c+='<span></span>';
  for(let d=W.from;d<=W.to;d=addDays(d,1)){
    const ks=actKinds(D.by[d],pick), s=ks.indexOf(lead)>=0, ah=!!(plan&&plan[d]);
    c+='<div class="day'+(ks.length?' on':'')+(d===now?' today':'')+(d>now?' fut':'')+'" data-d="'+d+'"'+(ks.length||ah?' role="img" aria-label="'+esc(fmtD(d)+': '+ks.map(actName).concat(ah?t('train.acbPlanned'):[]).join(', '))+'"':'')+'><em>'+(+d.slice(8))+'</em>'+
      (ks.length||ah?'<span class="m">'+(s?'<i class="s"></i>':'')+(ks.length>(s?1:0)?'<i></i>':'')+(ah?'<i class="pl"></i>':'')+'</span>':'')+'</div>';
  }
  return'<div class="actcal" role="group" aria-label="'+esc(t('train.mapName'))+'" onclick="actTap(event)">'+c+'</div>';
}
/* A tap on a day says what was there, with its sets and times; a day with a workout offers to open it. */
function actTap(e){
  const c=e.target.closest&&e.target.closest('[data-d]'); if(!c)return;
  const d=c.getAttribute('data-d'), now=today(), D=actDays(), x=D.by[d]||{}, ses=ST.sessions.filter(s=>s.date===d);
  const parts=actKinds(x,'all').sort(otherLast((a,b)=>(b==='gym')-(a==='gym'))).map(k=>k==='gym'&&D.log[d]?histName(ses[0])+' · '+t('train.mapSets',{n:D.sets[d]})+' · '+actMinsTxt(x[k]):actName(k)+' · '+actMinsTxt(x[k]));
  if(ses.length&&!D.log[d])parts.unshift(histName(ses[0]));
  const sub=parts.length?parts.join(' · '):d>now?t('train.mapLater'):t('train.mapRest');
  toast(fmtDate(d,{weekday:'short',day:'numeric',month:'short'}),{kind:'info',icon:ses.length?'barbell':parts.length?'heart':'info',sub:sub,
    action:ses.length?{label:t('train.mapOpen'),fn:()=>histOpen(ses[0].id)}:null});
}
function actStreakInfo(){
  sheet('<h3>'+esc(t('train.streakTitle'))+'</h3><p class="sm">'+esc(t('train.streakBody'))+'</p>');
}

/* Plates on each side for every working set of a barbell lift, and the gym's
   bar and plates as chips under it. A popup: no typing. */
/* ---------- how to load the bar ----------
   Ivan, 7 Dec, on the old sheet: "I don't know what this is, but it's
   awful". A list of "W 50 kg / 15" lines said nothing about what 15 was,
   repeated the same line for every set of the same weight, and the gym's
   choices were black chips over everything.
   Now, the way Strong and Hevy draw it: one row per weight the movement
   uses today, a barbell seen from the side with what goes on ONE end in the
   competition colours (IWF: 25 red, 20 blue, 15 yellow, 10 green; 5 and the
   change plates light), the sentence "70 kg = bar 20 + 25 on each side",
   and which sets it is for (W1–W2, 1–3). A load the plates cannot make says
   so and shows the nearest one that they can. The gym's bar and plates are
   one summary row at the bottom; it opens them in the same sheet, chosen
   in the body map's violet. */
const PLATE_LOOK={25:['#D7263D',60,12],20:['#1F6FEB',56,11],15:['#E8B923',50,10],10:['#2DA44E',44,9],
  5:['#F2F2F4',34,7],2.5:['#B9B9BF',28,6],2:['#B9B9BF',26,6],1.25:['#B9B9BF',22,5],1:['#B9B9BF',20,5],0.5:['#B9B9BF',18,4]};
/* One end of the bar, plates as on it: biggest at the collar. */
function plateBarSvg(side){
  const H=64, mid=H/2;
  let x=34, body='';
  side.forEach(p=>{const L=PLATE_LOOK[p]||['#B9B9BF',20,5],h=L[1],w=L[2];
    body+='<rect x="'+x+'" y="'+(mid-h/2)+'" width="'+w+'" height="'+h+'" rx="2" fill="'+L[0]+'" stroke="rgba(0,0,0,.28)" stroke-width="1"/>';x+=w+1.5});
  const end=Math.max(x+10,96);
  return'<svg class="pbar" viewBox="0 0 '+(end+4)+' '+H+'" width="'+(end+4)+'" height="'+H+'" aria-hidden="true">'+
    '<rect x="0" y="'+(mid-2)+'" width="26" height="4" rx="2" fill="var(--fg-3)"/>'+
    '<rect x="26" y="'+(mid-8)+'" width="6" height="16" rx="1.5" fill="var(--fg-2)"/>'+
    '<rect x="32" y="'+(mid-4)+'" width="'+(end-32)+'" height="8" rx="2" fill="var(--fg-3)"/>'+body+'</svg>';
}
/* "1–3", "W1–W2, 5": a list of set labels with runs joined. */
function plateRuns(nums,pre){
  const out=[];let a=null,b=null;
  nums.concat([null]).forEach(n=>{if(a!=null&&n===b+1){b=n;return}if(a!=null)out.push(a===b?pre+a:pre+a+'–'+pre+b);a=n;b=n});
  return out;
}
/* The weights the movement uses today, each with the sets it is for. */
function plateGroups(en,G){
  const by={}, order=[];
  let wi=0, ni=0;
  en.sets.forEach(s=>{
    const lab=s.warm?(++wi):(++ni);
    const w=+(s.w===''||s.w==null?(!s.warm&&en.tgt&&en.tgt.w)||0:s.w);
    if(!(w>0))return;
    const k=String(Math.round(w*1000)/1000);
    if(!by[k]){by[k]={w,warm:[],work:[]};order.push(k)}
    by[k][s.warm?'warm':'work'].push(lab);
  });
  return order.map(k=>{
    const g=by[k], exact=platesFor(g.w,G.bar,G.plates);
    const make=exact.exact||exact.under?exact:platesFor(plateNearest(g.w,G.bar,G.plates),G.bar,G.plates);
    return Object.assign(g,{r:make,exact:exact.exact,under:exact.under,sets:plateRuns(g.warm,'W').concat(plateRuns(g.work,''))});
  });
}
function plateSheet(ei,view){
  const en=ST.draft&&ST.draft.entries[ei]; if(!en)return;
  window.__plateEi=ei;
  const G=plateGym();
  if(view==='gym'){
    sheet('<h3>'+esc(t('plates.gymTitle'))+'</h3>'+
      '<div class="k-stack">'+
        '<div class="k-sec">'+esc(t('plates.bar'))+'</div>'+
        '<div id="platebar" class="pchips">'+uiChips(BAR_CHOICES.map(k=>[String(k),fmtNum(k)+' кг']),String(G.bar),'plateBarPick')+'</div>'+
        '<div class="k-sec">'+esc(t('plates.have'))+'</div>'+
        '<div id="platehave" class="pchips">'+uiChips(PLATE_ALL.map(k=>[String(k),fmtNum(k)]),G.plates.map(String),'platePick')+'</div>'+
        uiBtn(t('plates.back'),'plateSheet('+ei+')')+
      '</div>');
    return;
  }
  const rows=plateGroups(en,G).map(g=>{
    const line=g.under?t('plates.under',{bar:fmtNum(G.bar)}):
      !g.r.side.length?t('plates.eqEmpty',{kg:fmtNum(g.r.total)}):
      t('plates.eq',{kg:fmtNum(g.r.total),bar:fmtNum(G.bar),side:g.r.side.map(fmtNum).join(' + ')});
    return'<div class="prow" data-plate-w="'+fmtNum(g.w)+'">'+
      '<div class="prowh"><b class="num">'+fmtNum(g.w)+' кг</b><span class="tiny dim">'+esc(t('plates.sets',{list:g.sets.join(', ')}))+'</span></div>'+
      (g.under?'':plateBarSvg(g.r.side))+
      '<p class="sm">'+esc(line)+'</p>'+
      (!g.exact&&!g.under?'<p class="tiny warnline">'+esc(t('plates.near',{kg:fmtNum(g.r.total)}))+'</p>':'')+
    '</div>';
  });
  sheet('<h3>'+esc(t('plates.title'))+'</h3>'+
    '<div class="k-stack">'+
      (rows.length?rows.join(''):'<p class="sm muted">'+esc(t('plates.none'))+'</p>')+
      uiList([uiRow({label:esc(t('plates.gymRow',{bar:fmtNum(G.bar)})),sub:esc(G.plates.slice().sort((a,b)=>b-a).map(fmtNum).join(', ')+' кг'),raw:true,chev:true,onclick:'plateSheet('+ei+",'gym')"})])+
    '</div>');
}
function plateBarPick(v){plateSetBar(+v);plateSheet(window.__plateEi,'gym')}
function platePick(v){plateToggle(+v);plateSheet(window.__plateEi,'gym')}

/* One muscle's soreness row in the workout, RP's four answers. */
const SORE_SHORT=()=>[t('sore.l0'),t('sore.l1'),t('sore.l2'),t('sore.l3')];
function soreLogRow(k,d){
  const f=(d.fb&&d.fb[k])||{}, cur=f.sore==null?null:String(f.sore), L=SORE_SHORT();
  /* One row: the muscle on the left, the answer as a small step slider on the right
     (Ivan, 15 Dec: «просто його треба зробити слайдером, щоб воно займало трошки менше місця»; 22 Dec, of the new
     look: «не займати всю ширину… займати таку ж саму площу, як і той», «не має кидати сильної уваги на себе»).
     Unanswered stays unanswered until a stop is chosen. */
  return'<div class="sorerow" data-sore="'+k+'"><div class="soremain"><div class="soremus"><b class="sm">'+esc(mn(k))+'</b>'+
    '<span class="tiny dim">'+esc(t('sore.rowAsk'))+(f.src==='home'?' · '+esc(t('sore.fromHome')):'')+'</span></div>'+
    uiStep({steps:L,small:1,ramp:'sore',cur:cur==null?null:+cur,fn:'soreLogPick',arg:k,id:'sore-'+k,label:mn(k)+' · '+t('sore.rowAsk'),none:t('sore.none')})+'</div>'+
    (f.strong&&f.sore===3?'<p class="tiny warnline">'+esc(t('sore.dropSet'))+'</p>':'')+'</div>';
}
function soreLogPick(i,el,k){soreLogSet(k+':'+i)}
/* src: where it was answered — 'logger' before the muscle's first movement,
   'finish' on the finish screen's card (ui/screen-finish.js fbkPick). One
   record either way: the finish card shows the workout's answer, not a
   second question. */
function soreLogSet(v,src){
  const p=String(v).split(':'), k=p[0], lvl=+p[1], d=ST.draft; if(!d||!MUS[k])return;
  src=src==='finish'?'finish':'logger';
  d.fb=d.fb||{}; const f=d.fb[k]=d.fb[k]||{};
  if(f.sore===lvl&&(f.src===src||src==='finish'))return;
  f.sore=lvl; f.src=src; if(lvl!==3)f.strong=false;
  /* Into the day's soreness answer (soreCheck): still sore stays as strong
     as it was said at home, else a bit; anything else is fresh. */
  const m=ST.mesos.find(x=>x.id===d.mesoId);
  if(m)soreAnswer(m,d.week,d.dayIdx,{[k]:lvl===3?(f.strong?2:1):0});
  const y=window.scrollY; render(); window.scrollTo(0,y);
}

/* The length of a running block: 3–8 weeks of accumulation as chips, the one
   recommended marked, the RIR of each week for the length picked, and why a
   RIR can repeat. Weeks already trained cannot be dropped (domain/plan-list.js).
   The pick is applied at once — a chip is the answer — and the sheet redraws. */
function blockSheet(id){
  const m=ST.mesos.find(x=>x.id===id); if(!m||!blockCanResize(m)){closeSheet();return}
  const rec=blockWeeksRec(m.days), lo=blockWeeksMin(m), rirs=m.rirs&&m.rirs.length>=m.weeks?m.rirs.slice(0,m.weeks):rirSchedule(m.weeks,m.startRIR,m.endRIR);
  const opts=[];for(let n=lo;n<=BLOCK_MAX;n++)opts.push([String(n),String(n)+(n===rec.weeks?' ★':'')]);
  const rep=rirs.some((r,i)=>i>0&&r===rirs[i-1]);
  sheet('<h3>'+esc(t('block.title'))+'</h3>'+
    '<p class="tiny dim" id="blockrec">'+esc({learned:t('block.rec_learned',{n:rec.weeks}),level:t('block.rec_level',{n:rec.weeks}),forecast:t('block.rec_forecast',{n:rec.weeks})}[rec.why])+'</p>'+
    '<div id="blockweeks" style="margin-top:12px">'+uiChips(opts,String(m.weeks),'blockPick')+'</div>'+
    (lo>BLOCK_MIN?'<p class="tiny dim">'+esc(t('block.kept',{n:lo}))+'</p>':'')+
    '<div class="k-sec" style="margin-top:14px">'+esc(t('block.rirTitle'))+'</div>'+
    '<p class="sm num" id="blockrirs">'+rirs.map((r,i)=>'<span class="nowrap">W'+(i+1)+' '+r+'</span>').join(' · ')+' · <span class="nowrap">DL</span></p>'+
    (rep?'<p class="tiny dim" id="blockrep">'+esc(t('block.whyRepeat'))+'</p>':'')+
    '<p class="tiny dim" id="blockearly">'+esc(t('block.early'))+'</p>');
  window.__blockId=id;
}
function blockPick(v){const m=ST.mesos.find(x=>x.id===window.__blockId);if(m)blockSetWeeks(m,+v);blockSheet(window.__blockId);render()}

/* The workout's title in the reader's language: day, its name as the lifter
   wrote it, week ("D1 · Upper Heavy · W4", "Д1 · Upper Heavy · Т4"). The
   stored dayName stays English for the history and exports. The name goes
   through dayBare (meso.js): a day imported as "D1 - Upper Heavy" read
   "D1 · D1 - Upper Heavy · W…" and ran off the header on an SE. */
function draftTitle(d){
  if(!d)return'—';
  const T=d.title;
  if(!T||typeof T!=='object')return d.dayName||'—';
  if(T.empty)return t('train.emptyTitle',{date:fmtD(d.date)});
  if(T.peak)return t('peak.sessName');
  const name=dayBare(T.name);
  if(T.off)return t('plans.offLogTitle',{name});
  return T.dl?t('train.logTitleDl',{n:T.n,name}):t('train.logTitle',{n:T.n,name,w:T.w});
}

/* ---------- typing a set ----------
   Ivan, 7 Dec: with the number pad up the tab bar stayed over it and the
   header ate the rest, and the list jumped at every move between fields.
   A bar of our own on the system keyboard (− / + / last time / Next) fixed
   some of it, but iOS keeps its own bar (^ v ✓) on that keyboard, the two
   bars and the keys took half the screen, the page showed between them, and
   the keyboard, the browser and this screen each scrolled to the box (Ivan,
   15 Dec: «дуже сильно стрибає… дуже дратує людей», «клавіатура займає пів
   екрану… багато кнопок, які не виконують жодної функції… мінімалістично»).
   So a set's fields are on the app's own pad (kit.js, data-pad="set"):
   digits, the separator, delete, − / +, hide and Next; no system keyboard,
   no viewport change, and a box already in sight does not move the page.
   "As last time" went: it did nothing on a set with no last time (Ivan's
   video), and the Previous column and the grey number already show it. */

/* ---------- warm-up advice and the warm-up / cool-down blocks ----------
   Ivan, 15 Dec: «Може під кожне тренування пропонувати людині робити
   заминку-розминку, якщо вона не передбачена … питання не повторюється»,
   and the advice before each day: what to warm up and how long, from the
   day's own movements and order (domain/warmup.js warmupAdvice). */
function wadvLine(l){
  const p=Object.assign({},l.p);
  ['ex','a','b'].forEach(k=>{if(p[k])p[k]=exTitle(p[k])});
  return t(l.k,p);
}
function wadvHtml(adv){
  return'<div class="k-stack wadv">'+adv.lines.map(l=>'<p class="sm" style="margin:0">'+esc(wadvLine(l))+'</p>').join('')+'</div>';
}
/* The warm-up is read inside the workout and never on the day card (Ivan, 22 Dec: «розминка переноситься всередині
   тренування, не треба вона тут»). A workout of the plan that opens with no warm-up of its own (the blocks refused or not
   asked about yet) has this row at its top: how long and what, the advice a tap away. Once a set is done the workout opens without it; on the
   screen it already stands on it stays, or the first tick would pull every set up from under the finger (24 Dec, 73 px). */
function wadvRow(d,m){
  if(!m||wcHas(d).warm||d.entries.some(en=>en.wc==='warm'))return'';
  if(d.entries.some(en=>en.sets.some(s=>s.done))&&!document.getElementById('wadvrow'))return'';
  const adv=warmupAdvice(d); if(!adv.lines.length)return'';
  const R={legs:'wadv.rLegs',hinge:'wadv.rHinge',push:'wadv.rPush',pull:'wadv.rPull'};
  return'<div id="wadvrow" class="wadvrow">'+uiList([uiRow({pic:uiPic('flame'),label:t('wadv.sum',{min:adv.min}),
    sub:adv.regions.map(r=>t(R[r])).join(' · '),rawSub:true,chev:true,onclick:'wadvSheet()'})])+'</div>';
}
/* The warm-up inside the workout: his short line (21 Dec: «маленька рекомендація для 5 хвилин»), and a tap on it opens
   the day's whole advice. A plan's own warm-up may be a treadmill first: it is the first movement then. */
function wadvLineHtml(d,ei){
  const en=d.entries[ei]; if(!en||!(en.wc==='warm'||en.exId===WC_WARM_ID||(ei===0&&wcHas(d).warm)))return'';
  return warmupAdvice(d).lines.length?'<button type="button" class="wadvline" onclick="wadvSheet()"><span>'+esc(t('wadv.line'))+'</span>'+icon('fwd',14)+'</button>':
    '<span class="wadvline">'+esc(t('wadv.line'))+'</span>';
}
/* The advice of a plan's day; with nothing named, of the workout that is running. */
function wadvSheet(mid,dayIdx){
  const m=ST.mesos.find(x=>x.id===mid), day=mid?m&&m.days[dayIdx]:ST.draft; if(!day)return;
  sheet('<h3>'+esc([t('wadv.title'),dayBare(day.name||'')].filter(Boolean).join(' · '))+'</h3>'+wadvHtml(warmupAdvice(day)));
}
/* The blocks, added to a new workout when the answer is yes and the plan
   has none of its own. A block carries `wc`, so the finish never offers to
   write it into the plan (domain/session.js routineChanges). Before the
   first heavy lift its ramp-up sets go in when the automatic warm-up sets
   are off — the general part is not a substitute for them. */
function wcBlock(exId,kind,min){
  return{exId,wc:kind,sets:[newSetFor('dur','')],...exNoteStart(exId,''),rest:ST.settings.rest||150,hint:null,ss:null,rec:false,
    tgt:{w:null,reps:null,rir:null,lo:null,hi:null,sec:min*60}};
}
function wcApply(d){
  if(!d||wcChoice()!==true)return;
  const has=wcHas(d);
  if(!has.warm){
    if(!autoWarmOn()){
      const i=warmupTargets(d.entries)[0], en=i!=null?d.entries[i]:null;
      if(en&&!en.sets.some(s=>s.warm)){
        const W=+(en.tgt.w||(en.sets[0]&&en.sets[0].w)||0);
        en.sets=warmupRamp(W,exById(en.exId)).map(r=>Object.assign(newSetFor('wr',r.w),{reps:r.reps,warm:true,gw:r.w,as:{w:true,reps:true}})).concat(en.sets);
      }
    }
    d.entries.unshift(wcBlock(WC_WARM_ID,'warm',warmupAdvice(d).min||WC_GEN_MIN));
  }
  if(!has.cool)d.entries.push(wcBlock(WC_COOL_ID,'cool',WC_COOL_MIN));
}
/* Asked once, right after a planned workout starts, when its plan has no
   warm-up or no cool-down. The logger is drawn underneath; nothing else is
   open, so this is the only popup. Pulled down unanswered, it asks next time. */
function wcAsk(){
  const d=ST.draft; if(!d||wcChoice()!==null)return;
  const has=wcHas(d); if(has.warm&&has.cool)return;
  wcSheet(false);
}
function wcSheet(fromSet){
  const cur=wcChoice();
  sheet((fromSet?'<button class="backlink" onclick="setSheet()">‹ '+esc(t('wc.back'))+'</button>':'')+
    '<h3 id="wcq">'+esc(t('wc.q'))+'</h3><p class="muted sm">'+esc(t('wc.qSub'))+'</p>'+
    '<div class="row" style="margin-top:14px">'+
      '<button class="btn grow'+(cur===false?' primary':'')+'" id="wcno" aria-pressed="'+(cur===false)+'" onclick="wcPick(false,'+(fromSet?1:0)+')">'+esc(t('wc.no'))+'</button>'+
      '<button class="btn grow'+(cur!==false?' primary':'')+'" id="wcyes" aria-pressed="'+(cur===true)+'" onclick="wcPick(true,'+(fromSet?1:0)+')">'+esc(t('wc.yes'))+'</button></div>');
}
/* The answer is a value either way: false is "no", never a missing field.
   A yes during a fresh workout adds the blocks to it at once. */
function wcPick(v,fromSet){
  ST.settings.warmCool=!!v;
  if(v&&ST.draft&&!fromSet&&!ST.draft.entries.some(en=>en.sets.some(s=>s.done)))wcApply(ST.draft);
  save();
  if(fromSet){setSheet();render();return}
  closeSheet();render();
}
/* The Settings row (ui/screen-profile.js setSheet): what was chosen, the
   question a tap away. */
function wcRow(){
  const c=wcChoice();
  return'<div class="setrow2 setinline" id="p_wc"><span>'+esc(t('wc.set'))+'</span>'+
    '<button class="btn sm" onclick="wcSheet(true)">'+esc(t(c===true?'wc.on':c===false?'wc.off':'wc.unset'))+'</button></div>';
}
/* In the logger: the cool-down's one honest line and a skip for this
   workout alone — the standing choice stays. The warm-up's advice is one
   line in its target box (the exercise block above); the full advice stays
   on the plan's day card (wadvRow / wadvSheet). */
function wcLogHtml(d,ei){
  const en=d.entries[ei]; if(!en)return'';
  let h='';
  if(en.wc==='cool'||en.exId===WC_COOL_ID)h+='<div class="k-stack wadv"><p class="sm" style="margin:0">'+esc(t('wadv.cool',{min:WC_COOL_MIN}))+'</p></div>';
  if(en.wc&&!en.sets.some(s=>s.done))h+='<button class="btn sm ghost" data-wcskip="'+ei+'" onclick="wcSkip('+ei+')">'+esc(t('wc.skip'))+'</button>';
  return h?'<div class="k-stack" style="margin-top:10px">'+h+'</div>':'';
}
function wcSkip(ei){
  const d=ST.draft, en=d&&d.entries[ei]; if(!en||!en.wc)return;
  d.entries.splice(ei,1);save();render();
}
