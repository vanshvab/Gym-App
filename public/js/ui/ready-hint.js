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
  const B=dayBudget(m,i,w);
  if(B&&B.pts>0){
    const D=budgetDecision(B.date);
    const pct=Math.round(B.sets.after/B.sets.before*100);
    /* Sets as planned (1 point, or nothing could lose a set): the row says the step, not "100 %". */
    const lab=B.mode==='reps'?esc(t('ready.budRowReps')):
      esc(t('ready.budRow',{pct:'\u0001',n:B.sets.after,of:B.sets.before})).replace('\u0001 %','<b class="num">'+esc(fmtNum(pct))+' %</b>');
    const sub=D?t(D.choice==='take'?'ready.budTaken':'ready.budKept'):budLowText(B.low);
    h+='<button type="button" class="card budrow" id="budrow" style="width:100%;text-align:left;margin:12px 0 0;padding:10px 12px" '+
      'onclick="budgetSheet(\''+safeId(m.id)+'\','+i+','+w+')"><div class="spread"><span class="sm">'+lab+'</span>'+
      '<span class="muted" aria-hidden="true">›</span></div><div class="tiny muted" style="margin-top:2px">'+esc(sub)+'</div></button>';
  }
  return h;
}
const BUD_NAME={hrv:'ready.budName_hrv',sleep:'ready.budName_sleep',rhr:'ready.budName_rhr',form:'ready.budName_form'};
const BUD_LOW=['ready.budLow1','ready.budLow2','ready.budLow3','ready.budLow4'];
/* "HRV and sleep under your usual". */
function budLowText(low){
  const n=low.map(k=>t(BUD_NAME[k]));
  if(!n.length)return'';
  const s=t(BUD_LOW[Math.min(4,n.length)-1],{a:n[0],b:n[1],c:n[2],d:n[3]});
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
  const m=ST.mesos.find(x=>x.id===mid), B=m?dayBudget(m,i,w):null;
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
  if(B.night)notes.push(t('ready.budNight',{pct:Math.round(B.night.proof.drop*100),n:B.night.proof.n}));
  const what=B.mode==='main'?t('ready.budMain',{n:B.sets.after,of:B.sets.before}):B.mode==='all'?t('ready.budAll',{n:B.sets.after,of:B.sets.before}):t('ready.budReps');
  const take=B.mode==='reps'?t('ready.budTakeReps'):t('ready.budTake',{n:B.sets.after});
  sheet('<h3>'+esc(B.mode==='reps'?t('ready.budTitleReps'):t('ready.budTitle',{pct}))+'</h3><p class="sm muted">'+esc(what)+'</p>'+
    '<div class="card" id="budrows" style="margin-top:10px">'+rows.join('')+
      (notes.length?'<div class="tiny muted" style="padding-top:7px;border-top:1px solid var(--line);line-height:1.4">'+notes.map(esc).join(' ')+'</div>':'')+'</div>'+
    '<p class="tiny muted" style="margin-top:10px;line-height:1.4">'+esc(t('ready.budHow'))+'</p>'+
    '<p class="tiny muted">'+esc(t('ready.budProof'))+'</p>'+
    '<div class="row" style="margin-top:12px;gap:10px">'+uiBtn(t('ready.budPlan'),"budgetTake('plan','"+safeId(mid)+"',"+i+","+w+")",'grow',' id="bud_plan"')+
      uiBtn(take,"budgetTake('take','"+safeId(mid)+"',"+i+","+w+")",'grow primary',' id="bud_take"')+'</div>');
}
function budgetTake(choice,mid,i,w){
  const m=ST.mesos.find(x=>x.id===mid), B=m?dayBudget(m,i,w):null;
  if(B){budgetDecide(choice,B.pts);haptic('tap');save()}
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
