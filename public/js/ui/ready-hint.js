/* OVERHUMAN — the load hint from sleep and HRV, as text for the logger
   The logger (🏋) decides where it goes; this turns dayReady() into the lines
   to show — the hint first, then why, every reason with its numbers.
   Text by key: data/strings/ready.js. */
const readyHM=min=>t('ready.hm',{h:Math.floor(min/60),m:String(Math.round(min%60)).padStart(2,'0')});
/* [] on a day that is not a bad one, so nothing is drawn. */
function readyLines(r){
  if(!r||!r.bad)return[];
  const out=[t('ready.hint')];
  if(r.hrv&&r.hrv.low)out.push(t('ready.hrvLow',{v:r.hrv.v,mean:r.hrv.mean,floor:r.hrv.floor}));
  if(r.sleep&&r.sleep.low)out.push(t('ready.sleepLow',{h:readyHM(r.sleep.v),mean:readyHM(r.sleep.mean)}));
  return out;
}

/* ============================================================
   B and C on the Sport day card (Ivan, 21 Dec: «Окей, тоді так і робимо» —
   B variant 1, C variant 2 with the short-night offer inside). The pictures
   he said yes to: scratchpad brain-ideas B-kardio-i-nohy.jpg, V-resurs-na-sohodni.jpg;
   spec docs/redesign/brain-ideas-2026-12-21.md. The day card (🏋 ui/screen-train.js)
   calls brainDayRows() between the warm-up row and Start; Start calls legsAsk().
   ============================================================ */
const brainHHMM=ms=>{const x=new Date(ms);return pad2(x.getHours())+':'+pad2(x.getMinutes())};
/* "~20:00": the hour the window ends, to the nearest hour. */
const brainHour=ms=>{const x=new Date(ms+30*60000);return pad2(x.getHours())+':00'};
/* Each kind of cardio by its whole key names (test/strings.test.js reads them): [after the …, the …]. */
const BRAIN_RUN=['ready.afterRun','ready.actRun'], BRAIN_RIDE=['ready.afterRide','ready.actRide'];
const BRAIN_AFTER={run:BRAIN_RUN,treadmill:BRAIN_RUN,bike:BRAIN_RIDE,spin:BRAIN_RIDE,hike:['ready.afterHike','ready.actHike'],
  walk:['ready.afterWalk','ready.actWalk'],ski:['ready.afterSki','ready.actSki'],snowboard:['ready.afterBoard','ready.actBoard']};
const legsAfter=a=>t((BRAIN_AFTER[a.type]||BRAIN_RUN)[0]);
const legsAct=a=>t((BRAIN_AFTER[a.type]||BRAIN_RUN)[1]);
/* today, yesterday or the date, inside a sentence. */
const brainWhen=date=>date===today()?t('ready.dayLater'):date===addDays(today(),-1)?t('ready.whenYest'):fmtD(date);
/* Today, Yesterday or the date — the day an activity happened. */
function brainDay(date){
  const d=today();
  if(date===d)return t('ready.dayToday');
  if(date===addDays(d,-1))return t('ready.dayYest');
  return fmtD(date);
}
/* "Yesterday 18:40 · 14 km · 78 min · Load 112". */
function legsFacts(L){
  const a=L.act, f=[a.t&&/^\d{1,2}:\d{2}/.test(a.t)?t('ready.atTime',{day:brainDay(a.date),time:brainHHMM(L.end-a.dur*60000)}):brainDay(a.date)];
  if(+a.dist>0)f.push(t('ready.km',{n:Math.round(+a.dist*10)/10}));
  f.push(t('ready.min',{n:Math.round(+a.dur)}));
  f.push(t('ready.load',{n:Math.round(L.load)}));
  return f.join(' · ');
}
/* The day the legs are ready: today, tomorrow or the date. */
function legsWhen(until){
  const d=iso(until);
  return d===today()?t('ready.dayLater'):d===addDays(today(),1)?t('ready.dayTomorrow'):fmtD(d);
}
/* A sentence with the (i) inside it: the key is filled, escaped, and the mark
   put where {i} stood — one key, never pieces. */
const brainWithInfo=(key,p,info)=>esc(t(key,Object.assign({},p,{i:'\u0001'}))).replace('\u0001',info);

function brainDayRows(m,w,i){
  let h='';
  const L=legsWhy(m,w);
  if(L){
    const info=uiInfo({label:t('ready.loadWhat'),onclick:"event.stopPropagation();legsInfoSheet()"});
    const p={after:legsAfter(L.act),facts:legsFacts(L),when:legsWhen(L.until),time:brainHour(L.until)};
    if(L.moved)Object.assign(p,{day:dayBare(m.days[L.day].name),passed:dayBare(m.days[L.passed].name)});
    h+='<div class="tiny muted" id="legswhy" style="margin-top:12px;line-height:1.4">'+brainWithInfo(L.moved?'ready.legsMoved':'ready.legsOn',p,info)+'</div>';
  }
  /* the legs are kept for tomorrow's long or hard one or for a start (domain/one-week.js wkoAhead) */
  const A=typeof weekRecDay==='function'?weekRecDay(m,w).ahead:null;
  if(WKO_ON.why&&A&&(A.moved||dayMuscles(m,i).some(k=>A.mus.indexOf(k)>=0))){
    const p={sport:smoName(A.sport),when:A.date===today()?t('ready.dayLater'):A.date===addDays(today(),1)?t('ready.dayTomorrow'):fmtD(A.date)};
    if(A.moved&&i===weekRecDay(m,w).day)Object.assign(p,{day:dayBare(m.days[i].name),passed:dayBare(m.days[weekRecDay(m,w).passed].name)});
    h+='<div class="tiny muted" id="legsahead" style="margin-top:12px;line-height:1.4">'+esc(t(p.day?(A.kind==='race'?'ready.aheadMovedRace':'ready.aheadMoved'):A.kind==='race'?'ready.aheadOnRace':'ready.aheadOn',p))+'</div>';
  }
  const B=dayBudget(m,i,w);
  /* Nothing could lose a set and every main lift is at the program's lowest reps: there is no step to offer. */
  const E=B&&B.pts>=BUDGET.MAIN&&B.mode==='reps'?budgetEaseDay(m,i,w,B.pts):null;
  if(B&&B.pts>0&&!(E&&!E.ease&&E.low)){
    const D=budgetDecision(B.date);
    h+=budRowHtml(B,m.id,i,w,D?t(D.choice==='take'?'ready.budTaken':'ready.budKept'):budLowText(B.low),'budrow');
  }
  return h;
}
/* The one row of the budget: how much of the day, and the reason right under it. The day card and the running workout draw the same. */
function budRowHtml(B,mid,i,w,sub,id){
  const pct=Math.round(B.sets.after/B.sets.before*100);
  /* Sets as planned (1 point, or nothing could lose a set): the row says the step, not "100 %". */
  const lab=B.mode==='reps'?esc(t('ready.budRowReps')):
    esc(t('ready.budRow',{pct:'\u0001',n:B.sets.after,of:B.sets.before})).replace('\u0001 %','<b class="num">'+esc(fmtNum(pct))+' %</b>');
  return'<button type="button" class="card budrow" id="'+id+'" style="width:100%;text-align:left;margin:12px 0 0;padding:10px 12px" '+
    'onclick="budgetSheet(\''+safeId(mid)+'\','+i+','+w+')"><div class="spread"><span class="sm">'+lab+'</span>'+
    '<span class="muted" aria-hidden="true">›</span></div><div class="tiny" style="margin-top:2px">'+esc(sub)+'</div></button>';
}

/* The same row in a workout that is already running (Ivan, 24 Dec: «показувати за будь-якого старту. Один рядок,
   не блокує старт, раз на день»): every way of starting ends in the logger, so it is asked there. Once answered —
   here or on the day card — it does not come back that day; taken, the line says so and one tap undoes it.
   One question at a time: while the short-night offer stands, or once it was answered, this one is silent. */
let budMemo={k:'',v:null};
function budgetOfDraft(d,m){
  const k=JSON.stringify([d.id,d.date,d.week,ST.daily&&ST.daily[d.date],(ST.activities||[]).length,(ST.sessions||[]).length]);
  if(budMemo.k!==k)budMemo={k,v:dayBudget(m,d.dayIdx,d.week)};   // the Load history is walked once, not on every set
  return budgetLeft(d,budMemo.v);
}
const budgetDraftOf=(mid,i,w)=>{const d=ST.draft;return d&&!d.off&&d.mesoId===mid&&d.dayIdx===i&&d.week===w&&d.date===today()?d:null};
function readyRowHTML(d,m){
  if(!d||!m||d.off||d.peak||d.date!==today())return'';
  const B=d.budget;
  if(B&&B.choice==='take'){
    const n=(B.off||[]).length;
    return n||(B.eased||[]).length?'<div class="logsub logready" id="readyon"><span>'+esc(!n?t('ready.logOnReps'):t((B.eased||[]).length?'ready.logOnBoth':'ready.logOn',{n}))+'</span>'+
      '<button class="link tiny" id="readyundo" onclick="budgetUndoTap()">'+esc(t('night.undo'))+'</button></div>':'';
  }
  if(B||d.night||budgetDecision(d.date)||(ST.sessions||[]).some(s=>s.date===d.date&&s.mesoId)||nightOfferHTML(d,m))return'';
  const L=budgetOfDraft(d,m);
  return L?'<div class="logready">'+budRowHtml(L,m.id,d.dayIdx,d.week,budLowText(L.low),'readyrow')+'</div>':'';
}
function budgetUndoTap(){
  if(!ST.draft||!budgetUndo(ST.draft))return;
  haptic('tap');save();render();
}
const BUD_NAME={hrv:'ready.budName_hrv',sleep:'ready.budName_sleep'};
/* "HRV and sleep under your usual · resting pulse over your usual": each side of the usual said as it is. */
function budLowText(low){
  const n=low.filter(k=>BUD_NAME[k]).map(k=>t(BUD_NAME[k])), out=[];
  if(n.length)out.push(n.length>1?t('ready.budLow2',{a:n[0],b:n[1]}):t('ready.budLow1',{a:n[0]}));
  if(low.indexOf('rhr')>=0)out.push(t('ready.budHighRhr'));
  if(low.indexOf('form')>=0)out.push(t('ready.budTiredForm'));
  const s=out.join(' · ');
  return s.charAt(0).toUpperCase()+s.slice(1);
}
function legsInfoSheet(){
  sheet('<h3>'+esc(t('ready.loadTitle'))+'</h3><p class="sm">'+esc(t('ready.loadText'))+'</p><p class="tiny muted">'+esc(t('ready.loadWhy'))+'</p>');
}

/* ---------- C. the sheet behind the row ---------- */
/* The word that judges: ok / warn / bad, the only colours that judge (CLAUDE.md, design). */
const budWord=(lvl,txt)=>'<span class="tiny budlvl" style="font-weight:600;color:var(--'+(lvl==='ok'?'ok':lvl==='bad'?'bad':'warn')+')">'+esc(txt)+'</span>';
const budLine=(l,r)=>'<div class="spread budline" style="padding:7px 0;border-top:1px solid var(--line)"><span class="sm">'+l+'</span>'+r+'</div>';
function budgetSheet(mid,i,w){
  const m=ST.mesos.find(x=>x.id===mid), D=m?budgetDraftOf(mid,i,w):null, day=m?dayBudget(m,i,w):null;
  /* With the workout running the figures are its own, as it stands now. */
  const live=D&&!D.budget?budgetLeft(D,day):null, B=live||day;
  if(!B||!B.pts){closeSheet();return}
  const pct=Math.round(B.sets.after/B.sets.before*100), rows=[];
  B.inputs.forEach(x=>{
    if(x.k==='hrv')rows.push(budLine(esc(t('ready.budHrv',{v:x.v}))+abbrInfo('HRV'),budWord(x.lvl,x.low?t('ready.budUnder',{n:x.usual}):t('ready.budOk'))));
    if(x.k==='sleep')rows.push(budLine(esc(t('ready.budSleep',{h:readyHM(x.v)})),budWord(x.lvl,x.short?t('ready.budShort'):x.low?t('ready.budLess',{h:readyHM(x.usual)}):t('ready.budOk'))));
    if(x.k==='rhr')rows.push(budLine(esc(t('ready.budRhr',{v:x.v})),budWord(x.lvl,x.low?t('ready.budOver',{n:x.usual}):t('ready.budOk'))));
    if(x.k==='form')rows.push(budLine(esc(t('ready.budForm',{pct:fmtSigned(x.v)}).replace('+','')),budWord(x.lvl,x.low?t('ready.budTired'):t('ready.budOk'))));
  });
  const dh=typeof dietSetsRule==='function'?dietSetsRule():null;
  if(dh&&dh.deficit>0)rows.push(budLine(esc(t('ready.budDiet',{n:Math.round(dh.deficit)})),budWord(dh.hold?'warn':'ok',dh.hold?t('ready.budHold'):t('ready.budOk'))));
  const notes=[];
  const L=legsCardio();
  if(L){const on=dayMuscles(m,i).some(k=>L.muscles.indexOf(k)>=0);
    const p={act:legsAct(L.act),when:brainWhen(L.act.date),day:dayBare(m.days[i].name)};
    notes.push(t(on?'ready.budLegsOn':'ready.budLegsOff',p))}
  const sore=dayMuscles(m,i).map(k=>[k,soreNow(k)]).filter(x=>x[1]&&x[1].level>0);
  if(sore.length)notes.push(t('ready.budSore',{list:sore.map(x=>mn(x[0])+' «'+(x[1].level===2?t('sore.strong'):t('sore.bit'))+'»').join(', ')}));
  const F=dayRirFloor(m,i,w);
  if(F)notes.push(t('ready.budFloor',{week:F.week,rir:F.rir,list:F.ids.map(exTitle).join(', ')}));
  if(B.night)notes.push(t('ready.budNight',{pct:Math.round(B.night.proof.drop*100),n:B.night.proof.n}));
  const E=B.mode==='reps'?null:live?budgetEaseLeft(D,live):budgetEaseDay(m,i,w,B.pts);
  const what=!E?t('ready.budReps'):t(B.mode==='main'?'ready.budMain':'ready.budAll',{n:B.sets.after,of:B.sets.before})+' '+
    (E.ease?t('ready.budEase')+(E.low?' '+t('ready.budEaseLow'):''):t('ready.budSame'));
  const take=B.mode==='reps'?t('ready.budTakeReps'):t('ready.budTake',{n:B.sets.after});
  sheet('<h3>'+esc(B.mode==='reps'?t('ready.budTitleReps'):t('ready.budTitle',{pct}))+'</h3><p class="sm">'+esc(what)+(live&&live.begun?' '+esc(t('ready.budBegun')):'')+'</p>'+
    '<div class="card" id="budrows" style="margin-top:10px">'+rows.join('')+
      (notes.length?'<div class="tiny" id="budnotes" style="padding-top:7px;border-top:1px solid var(--line);line-height:1.4">'+notes.map(n=>abbrMark(esc(n))).join('<br>')+'</div>':'')+'</div>'+
    '<p class="tiny" id="budhow" style="margin-top:10px;line-height:1.4">'+esc(t('ready.budHow'))+
      uiInfo({label:t('ready.budHowTitle'),onclick:"budgetHowSheet('"+safeId(mid)+"',"+i+","+w+")"})+'</p>'+
    '<div class="row" style="margin-top:12px;gap:10px">'+uiBtn(t('ready.budPlan'),"budgetTake('plan','"+safeId(mid)+"',"+i+","+w+")",'grow',' id="bud_plan"')+
      uiBtn(take,"budgetTake('take','"+safeId(mid)+"',"+i+","+w+")",'grow primary',' id="bud_take"')+'</div>');
}
/* The rest of "how it counts", behind its (i); "‹" leads back to the day's figures. */
function budgetHowSheet(mid,i,w){
  sheet('<button class="backlink" onclick="budgetSheet(\''+safeId(mid)+'\','+i+','+w+')">‹ '+esc(t('ready.budBack'))+'</button>'+
    '<h3>'+esc(t('ready.budHowTitle'))+'</h3>'+['ready.budHow1','ready.budHow2','ready.budHow3'].map(k=>'<p class="sm">'+esc(t(k))+'</p>').join(''));
}
function budgetTake(choice,mid,i,w){
  const m=ST.mesos.find(x=>x.id===mid), B=m?dayBudget(m,i,w):null, D=budgetDraftOf(mid,i,w);
  if(B){
    if(D&&D.budget)budgetUndo(D);                       // a changed mind starts from the plan again
    budgetDecide(choice,B.pts);
    if(D)budgetApply(D,B,budgetDecision());
    haptic('tap');save();
  }
  closeSheet();render();
}

/* ---------- B. the lighter-legs choice at Start ---------- */
/* Shown once a day, before a day whose leg compounds cardio still holds;
   true when it is shown (Start waits for the answer). */
function legsAsk(mid,dayIdx,w){
  if(ST.draft||legsDecision())return false;
  const m=ST.mesos.find(x=>x.id===mid), o=m?legsLighter(m,dayIdx,w):null;
  if(!o)return false;
  const a=o.act, left=Math.max(1,Math.round(o.left));
  const why=+a.dist>0?t('ready.legsAskKm',{day:brainDay(a.date),km:Math.round(+a.dist*10)/10,min:Math.round(+a.dur),load:Math.round(o.load),h:o.h,left}):
    t('ready.legsAsk',{day:brainDay(a.date),min:Math.round(+a.dur),load:Math.round(o.load),h:o.h,left});
  /* "6 × 11 · 115 kg → 6 × 10 · 115 kg", as drawn (Ivan, 21 Dec); a long name may push the second half under the first. */
  const one=(r,n)=>'<span style="white-space:nowrap">'+esc(r.w>0?t('ready.legsSets',{n:r.sets,r:n,w:r.w}):t('ready.legsSetsBw',{n:r.sets,r:n}))+'</span>';
  const rows=o.rows.map(r=>budLine(esc(exTitle(r.exId)),'<span class="sm num muted" style="text-align:right">'+one(r,r.reps)+' → '+one(r,r.after)+'</span>'));
  const id=safeId(mid);
  sheet('<h3>'+esc(t('ready.legsTitle',{after:legsAfter(a)}))+'</h3><p class="sm">'+esc(why)+'</p>'+
    '<div class="card" id="legsrows" style="margin-top:10px"><b class="sm">'+esc(t('ready.legsCard'))+'</b>'+
      '<div class="tiny muted" style="margin-top:4px;line-height:1.35">'+esc(t('ready.legsHow'))+abbrInfo('RIR')+'</div>'+
      '<div style="margin-top:6px">'+rows.join('')+'</div>'+
      '<div class="tiny muted" style="margin-top:6px">'+esc(t('ready.legsKeep'))+'</div></div>'+
    '<div class="row" style="margin-top:12px;gap:10px">'+uiBtn(t('ready.legsPlan'),"legsTake('plan','"+id+"',"+dayIdx+","+w+")",'grow',' id="legs_plan"')+
      uiBtn(t('ready.legsLight'),"legsTake('rir','"+id+"',"+dayIdx+","+w+")",'grow primary',' id="legs_rir"')+'</div>'+
    (openDays(m,w).length>1?'<button type="button" class="btn block ghost sm" id="legs_other" style="margin-top:8px" onclick="otherDaySheet(\''+id+'\')">'+esc(t('train.otherDay'))+'</button>':''));
  return true;
}
function legsTake(choice,mid,dayIdx,w){
  legsDecide(choice);haptic('tap');save();closeSheet();
  startDay(mid,dayIdx,w);
}
