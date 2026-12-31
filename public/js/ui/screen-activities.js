/* OVERHUMAN — screen: activities
   Logging and history for everything that is not a barbell.
*/

/* ---------- logging ---------- */
let ACTTYPE='run';
function actSheet(type){
  ACTTYPE=type||ACTTYPE;
  const f=ACT[ACTTYPE].f;
  sheet('<h3>Записати активність</h3>'+
    '<div class="row wrap" style="margin-bottom:14px">'+
      Object.keys(ACT).filter(k=>k!=='strength').map(k=>
      '<button class="pill '+(ACTTYPE===k?'acc':'')+'" onclick="actSheet(\''+k+'\')">'+ACT[k].n+'</button>').join('')+'</div>'+
    '<div class="field"><span>Дата</span>'+dtField('a_d',{kind:'date',value:today(),max:today()})+'</div>'+
    f.map(k=>'<label class="field" style="margin-top:10px"><span>'+FIELD[k][0]+', '+FIELD[k][1]+'</span>'+
      '<input type="text" inputmode="decimal" autocomplete="off"  id="a_'+k+'" step="'+(k==='dist'?'0.01':'1')+'"></label>').join('')+
    '<label class="field" style="margin-top:10px"><span>Нотатка</span><input type="text" id="a_note" placeholder="Де, як було"></label>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="saveAct()">Зберегти</button>');
}
function saveAct(){
  const a={type:ACTTYPE,date:$('#a_d').value||today(),note:($('#a_note').value||'').trim()};
  ACT[ACTTYPE].f.forEach(k=>{const el=$('#a_'+k);if(!el||el.value==='')return;const v=decNum(el.value);if(v!==null)a[k]=v});
  if(!a.dur){toast('Вкажи тривалість');return}
  addAct(a); closeSheet(); toast('Активність записана'); render();
}

/* ---------- screen ----------
   The log of everything that is not a barbell: «+» to write one down, then the history as short rows that open.
   Recovery is on Health; this week and the triathlon card are on Analytics · Overall, the page this one is
   opened from (Ivan, 23 Dec: «нічого зайвого бути не має. Дублікатів також»; docs/redesign/ia.md 3.3). */
function viewActs(){
  /* A sorted copy: a list of days arrives in the order the merge left it (CLAUDE.md, State). */
  const list=actsSorted();
  let h=uiBackRow()+uiTitle(esc(tr('Активності')),{right:'<button class="iconbtn" aria-label="'+esc(tr('Записати активність'))+'" onclick="actSheet()">'+icon('plus',20)+'</button>'});
  h+='<div class="sectitle">'+esc(tr('Історія'))+'</div>';
  if(!list.length)h+='<div class="card"><p class="muted sm" style="margin:0">'+esc(tr('Силові пишуться на вкладці Тренування. Тут усе інше: біг, вело, плавання, ходьба. Натисни +, щоб записати, або імпортуй архів Garmin.'))+'</p></div>';
  else{
    /* The last five here; the whole history a tap away, by month. */
    h+='<div class="card actlist">'+list.slice(0,5).map(actRowHtml).join('')+
      (list.length>5?'<button class="exmore" onclick="actAllSheet()">'+esc(tr('Уся історія'))+' · '+list.length+'</button>':'')+'</div>';
  }
  return h;
}
/* What an activity is called: its kind, or its own name where the kind is only «other» — for a block of a gym
   workout (elliptical, rower) the name of its movement. */
const actCalled=a=>a.mach&&cardioDef(a.mach)?cardioName(a.mach):a.type==='other'&&a.source==='session'?exTitle(a.exId):a.type==='other'&&a.name?a.name:tr((ACT[a.type]||ACT.other).n);
function actRowHtml(a){
  const main=a.dist?t('acts.km',{v:fmtNum(fnum(Math.round(a.dist*10)/10,1))}):actTime(a.dur);
  return'<button class="actrow" onclick="actDetail(\''+safeId(a.id)+'\')"><span class="actic"'+sportAttr(sportOfAct(a))+'>'+esc(actEmoji(a))+actImg(a)+'</span>'+
    '<span class="grow"><b>'+esc(actCalled(a))+'</b><small>'+fmtD(a.date)+(a.dist?' · '+actTime(a.dur):'')+(a.source&&a.source!=='manual'?' · '+esc(a.source==='garmin'?garminSrc(a.dev):a.source==='strava'?'Strava':a.source==='file'?actFileSrc(a):a.source==='session'?t('nd.inGym'):a.source):'')+'</small></span>'+
    '<span class="num actmain">'+esc(main)+'</span></button>';
}
function actAllSheet(){
  let h='<h3>'+esc(tr('Історія'))+'</h3>',mo='',body='';
  /* Nothing logged yet: say why the list is empty and what to do, in the same sheet. */
  if(!actsAll().length){sheet(h+'<p class="muted sm" id="actnone">'+esc(t('acts.none'))+'</p>'+
    '<div class="k-stack" style="margin-top:12px">'+uiBtn(t('acts.add'),'actSheet()','primary',' id="actnoneadd"')+'</div>');return}
  actsSorted().forEach(a=>{
    const m=a.date.slice(0,7);
    if(m!==mo){if(body)h+=body+'</div>';mo=m;
      const dt=new Date(a.date+'T00:00:00');h+='<div class="actmo">'+esc(dt.toLocaleDateString(LOC(),{month:'long'})+' '+dt.getFullYear())+'</div>';body='<div class="card actlist">'}
    body+=actRowHtml(a);
  });
  sheet(h+body+'</div>');
}
/* One activity in full, and deleting it: a screen (ui/screen-act.js), a sheet for a strength record of a watch. */
function actDetail(id){
  /* Cardio from a gym workout has no record of its own: it opens the workout it is part of. */
  const g=actsAll().find(x=>x.source==='session'&&safeId(x.id)===id); if(g){histOpen(g.sess);return}
  const a=acts().find(x=>safeId(x.id)===id); if(!a)return;
  if(a.type!=='strength'){if(SHEET)closeSheet();go('act',{id:id});return}
  const T=ACT[a.type]||ACT.other;
  sheet('<div class="emhead"><span class="actic big"'+sportAttr(sportOfAct(a))+'>'+esc(actEmoji(a))+actImg(a)+'</span><div><h3>'+esc(a.type==='other'&&a.name?a.name:tr(T.n))+'</h3>'+
      '<span class="tiny dim">'+fmtD(a.date)+(a.t?' · '+esc(a.t):'')+(a.source==='garmin'?' · '+esc(garminSrc(a.dev)):a.source==='strava'?' · Strava':a.source==='file'?' · '+esc(actFileSrc(a)):'')+'</span></div></div>'+
    sportIn(sportOfAct(a),'<div class="actgrid">'+actCells(a)+'</div>')+
    (a.ex&&a.ex.length?actExHtml(a):'')+
    (a.note?'<p class="sm muted" style="margin:14px 0 0">'+esc(a.note)+'</p>':'')+
    '<button class="btn block ghost danger" style="margin-top:18px" onclick="actDelAsk(\''+id+'\')">'+icon('trash',16)+' '+esc(tr('Видалити активність'))+'</button>');
}
/* What Garmin's load is, and that it is not the app's Load (audit F16). */
function actLoadInfo(){sheet('<h3>'+esc(t('acts.loadInfoT'))+'</h3><p class="anp" style="margin-top:4px">'+esc(t('acts.loadInfo'))+'</p>')}
function actDelAsk(id){
  const a=acts().find(x=>safeId(x.id)===id); if(!a)return;
  confirmSheet(tr('Видалити активність?'),tr('Запис зникне з історії.'),tr('Видалити'),function(){rmAct(a.id);traceDrop(actExts(a));closeSheet();const c=NAV[NAV.length-1];if(c&&c.screen==='act')navBack();else render()});
}
/* The week outside the gym, next to the gym. A week with nothing in it is
   one line, not a row of zeros (U25); steps are the last seven finished
   days and say so (F15: under "This week" they were the last 7 days with
   today's unfinished count in them). */
function actWeekCard(){
  const w=actWeek(1)[0], st=ST.sessions.filter(s=>s.date>=w.ws&&(typeof sessionCounted!=='function'||sessionCounted(s))).length+w.st;
  const steps=dailyAvg('steps',7,addDays(today(),-1));
  /* the unit stays small beside the figure, as main drew it (<i>) */
  const c=(l,v,u)=>'<div><span class="tiny dim">'+esc(l)+'</span><b class="num">'+esc(v)+(u?'<i>'+esc(u)+'</i>':'')+'</b></div>';
  let g='';
  if(st)g+=c(t('acts.wkStrength'),String(st));
  if(w.n)g+=c(t('acts.wkCardio'),String(w.n))+c(t('acts.wkCardioTime'),actTime(w.dur));
  if(w.dist)g+=c(t('acts.dist'),fmtNum(Math.round(w.dist*10)/10),t('nd.km'));
  const st7=steps!=null?c(t('acts.steps7'),Math.round(steps).toLocaleString(LOC())):'';
  return'<div class="sectitle">'+esc(t('acts.wkTitle'))+'</div>'+
    (g?'<div class="card actgrid">'+g+st7+'</div>':
      '<div class="card"><p class="muted sm" style="margin:0">'+esc(t('acts.wkNone'))+'</p>'+(st7?'<div class="actgrid" style="margin-top:12px">'+st7+'</div>':'')+'</div>');
}
/* Triathlon: three disciplines, 90 days, with the gap named. English first,
   plural forms counted, swimming in metres as on Sport › Swim (audit F10). */
function triCard(){
  const from=addDays(today(),-90), list=actsIn(from,addDays(today(),1));
  const by={};TRI.forEach(k=>by[k]={n:0,dist:0,dur:0});
  list.forEach(a=>{
    const k=a.type==='treadmill'?'run':(a.type==='spin'?'bike':a.type);
    if(by[k]){by[k].n++;by[k].dist+=a.dist||0;by[k].dur+=a.dur||0}
  });
  const TRI_K={swim:'acts.tri_swim',bike:'acts.tri_bike',run:'acts.tri_run'}, name=k=>t(TRI_K[k]);
  const missing=TRI.filter(k=>!by[k].n);
  /* Shown only to someone who actually swims or runs: for a lifter who
     cycles to work it was a card of zeros telling them what they lack. */
  if(!by.swim.n&&!by.run.n)return'';
  const num=k=>k==='swim'?fmtNum(Math.round(by[k].dist*1000)):fmtNum(Math.round(by[k].dist*10)/10||0);
  let h='<div class="sectitle">'+esc(t('acts.triTitle'))+'</div><div class="card">'+
    '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">'+
    TRI.map(k=>'<div><span class="triic"'+sportAttr(k)+' aria-hidden="true">'+icon(k,20)+'</span><div class="tiny dim">'+esc(name(k))+'</div>'+
      '<b class="num" style="font-family:var(--font-display);font-size:22px">'+esc(num(k))+'</b>'+
      '<span class="tiny dim"> '+esc(t(k==='swim'?'nd.m':'nd.km'))+'</span>'+
      '<div class="tiny dim num">'+esc(t('acts.times',{n:by[k].n}))+'</div></div>').join('')+'</div>';
  h+='<p class="tiny muted" style="margin:12px 0 0">'+
    esc(missing.length?t('acts.triMissing',{list:missing.map(name).join(', ')}):t('acts.triDone'))+'</p>';
  return h+'</div>';
}

/* A strength session from a watch: its exercises, and set by set where the
   FIT file had them. Collapsed — the list is long and secondary. */
function actExHtml(a){
  const sets=sum(a.ex.map(e=>e.sets||0));
  return'<details style="margin-top:8px"><summary class="tiny muted">Вправ: '+a.ex.length+' · сетів: '+sets+'</summary>'+
    uiList(a.ex.map((e,i)=>gxExRow(a,e,i)))+
    '</details>';
}

/* ============================================================
   Recovery
   A period is chosen at the top — a day, a week, a month, three months —
   and moved back and forth with the arrows. A day is a verdict: each metric
   against the lifter's own month, and what to do today. A longer period is a
   summary: the average of each metric, the change against the period before
   it, a chart, the best and the worst day. Under both: what the numbers say
   when they are read together with training and food (domain/recovery.js),
   and how to improve each metric, weakest first.
   ============================================================ */
/* The words of the card are keys (data/strings/rcv.js, area rec); moved off
   the Ukrainian literals on 15 Dec with the audit's F5, F17, F19, U16, U24. */
/* Body Battery is Garmin's name for it and reads the same in both languages. */
const REC_NK={sleep:'rec.n_sleep',hrv:'rec.n_hrv',rhr:'rec.n_rhr',stress:'rec.n_stress',steps:'rec.n_steps'};
const recN=k=>k==='bb'?'Body Battery':t(REC_NK[k]);
const REC_UNITK={hrv:'rec.u_hrv',rhr:'rec.u_rhr',bb:'rec.u_bb',stress:'rec.u_stress'};
const recUnit=k=>REC_UNITK[k]?t(REC_UNITK[k]):'';
/* the wording of the one verdict of the morning, while it waits for the owner's yes (WKO_ON.verdict, domain/one-week.js) */
const REC_S2={go:'rec.vGoS2',careful:'rec.vCarefulS2',easy:'rec.vEasyS2'};
const REC_V={go:['ok','rec.vGoT','rec.vGoS'],careful:['warn','rec.vCarefulT','rec.vCarefulS'],easy:['bad','rec.vEasyT','rec.vEasyS'],ill:['bad','rec.vIllT','rec.vIllS']};
const REC_MODES=[['day','rec.mDay'],['week','rec.mWeek'],['month','rec.mMonth'],['q','rec.mQ']];
const REC_PREV={week:'rec.prevWeek',month:'rec.prevMonth',q:'rec.prevQ'};
/* Which period the recovery card shows. The period is the person's choice
   and is kept (core/view.js); how far back they have stepped is not — that
   is where they are now, and it starts at today. */
const recModeOk=m=>REC_MODES.some(x=>x[0]===m);
let RECP={get mode(){const m=viewOf('rec.period','day');return recModeOk(m)?m:'day'},off:0};
function recMode(m){viewSet('rec.period',recModeOk(m)?m:'day');RECP.off=0;render()}
function recNav(d){RECP.off=Math.max(0,RECP.off+d);render()}
/* The metric last looked at is a choice the lifter made: kept in settings,
   so it is the slide that opens next time, on this phone and the next. */
function recK(){return(ST.settings&&ST.settings.recK)||'sleep'}
function recPick(k){ST.settings.recK=k;save();recSlideTo(k,true)}

/* A metric's value the way a row prints it: sleep as a duration ("5 h 16 min",
   not "5:16", which read as a clock time — F17, U16), steps with their
   thousands apart, the rest as whole numbers. */
function recFmt(k,v){
  if(v==null)return'—';
  if(k==='sleep')return rcvHM(v);
  if(k==='steps')return Math.round(v).toLocaleString(LOC());
  return String(Math.round(v));
}
const recDay=d=>new Date(d+'T00:00:00').toLocaleDateString(LOC(),{weekday:'short',day:'numeric',month:'short'});
function recSpark(arr,lvl){
  const v=arr.filter(x=>x!=null); if(v.length<3)return'';
  const mn=Math.min.apply(null,v),mx=Math.max.apply(null,v),W=64,H=22,n=arr.length;
  let d='',pen=false;
  arr.forEach((x,i)=>{if(x==null){pen=false;return}const X=(i/(n-1)*W).toFixed(1),Y=(mx===mn?H/2:H-2-(x-mn)/(mx-mn)*(H-4)).toFixed(1);d+=(pen?'L':'M')+X+' '+Y;pen=true});
  return'<svg class="recsp '+lvl+'" viewBox="0 0 64 22" width="64" height="22" aria-hidden="true"><path d="'+d+'" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
function recVal(m){return recFmt(m.k,m.v)}
/* "usually …" beside a reading: its own usual from the rule (activities.js),
   and the change in the reading's unit; a change that rounds to nothing is
   "as usual", not "+0" (F17). */
function recCmp(m){
  if(m.base==null)return t('rec.fewNorm');
  if(m.k==='sleep')return t('rec.usually',{v:rcvHM(m.base)});
  const b=Math.round(m.base);
  if(m.k==='hrv'&&m.dev!=null){const d=Math.round(m.dev);return d?t('rec.usuallyPct',{v:b,d:(d>0?'+':'−')+Math.abs(d)+'%'}):t('rec.asUsual',{v:b})}
  if(m.k==='rhr'&&m.dev!=null){const d=Math.round(m.dev);return d?t('rec.usuallyBpm',{v:b,d:(d>0?'+':'−')+Math.abs(d)}):t('rec.asUsual',{v:b})}
  return t('rec.usually',{v:b});
}

/* The whole recovery part of the screen. Nothing at all without watch data:
   a lifter with no watch is not shown four empty cards. */
/* Patterns and How to improve are two rows under it on Health, each opening its
   own screen (viewRecPatterns / viewRecImprove): the section ends with the day's card. */
function recoverySection(){
  if(!recoveryRead())return'';
  const P=recoveryPeriod(RECP.mode,RECP.off); if(!P)return'';
  const canBack=addDays(P.from,-1)>=P.first;
  const label=P.n===1?recDay(P.to):fmtD(P.from)+' – '+fmtD(P.to);
  let h='<div class="sectitle">'+esc(t('rec.title'))+'</div>'+
    '<div class="seg recseg" role="group" aria-label="'+esc(t('rec.period'))+'">'+REC_MODES.map(m=>
      '<button aria-pressed="'+(RECP.mode===m[0])+'" onclick="recMode(\''+m[0]+'\')">'+esc(t(m[1]))+'</button>').join('')+'</div>'+
    '<div class="vcweek recnav"><button class="iconbtn sm" aria-label="'+esc(t('rec.earlier'))+'" onclick="recNav(1)" '+(canBack?'':'disabled')+'>'+icon('back',16)+'</button>'+
    '<b>'+esc(label)+'</b><button class="iconbtn sm" aria-label="'+esc(t('rec.later'))+'" onclick="recNav(-1)" '+(RECP.off?'':'disabled')+'>'+icon('fwd',16)+'</button></div>';
  h+=P.n===1?recoveryCard(P.to,!RECP.off):recPeriodCard(recoverySummary(RECP.mode,RECP.off));
  return h;
}
/* Garmin's API Brand Guidelines: readings that came through Garmin's API
   carry "Garmin [device model]" right under the card's top, not in a footnote.
   The newest day that came that way names the device. */
function recAttr(dates){
  const daily=ST.daily||{}, d=(dates||[]).filter(Boolean).slice().sort().reverse().find(x=>daily[x]&&daily[x].via);
  return d?'<div class="recattr">'+esc(garminSrc(daily[d].dev))+'</div>':'';
}
function recSrc(date){
  const age=Math.round((new Date(today()+'T00:00:00')-new Date(date+'T00:00:00'))/864e5);
  /* Through Garmin Connect: the device named, and no archive to re-import. */
  const dd=(ST.daily||{})[date]||{};
  if(!(ST.daily||{})[date])return'';   // a day that holds only a night by hand has no watch to name
  if(dd.via)return'<div class="recsrc">'+uiInfoGlyph()+'<span>'+esc(t('garmin.recAuto',{device:garminSrc(dd.dev),date:fmtD(date)}))+'</span></div>';
  return'<div class="recsrc">'+uiInfoGlyph()+'<span>'+esc(age>1?t('rec.srcOld',{date:fmtD(date),n:age}):t('rec.srcAt',{date:fmtD(date)}))+
    /* ' · ' after a date: the Ukrainian one ends in a dot ("06 груд."), so '. ' printed two (as before the keys). */
    (age>1?'. ':' · ')+
    esc(t('rec.srcNote'))+'</span>'+
    '<button class="btn sm ghost" onclick="importFilesSheet()">'+esc(t('rec.update'))+'</button></div>';
}

/* ---------- a day ----------
   The newest reading more than a day old says nothing about today (F5: on
   15 Dec the card said "Better take it easy" in red from 3 Dec). Then the
   card is titled with the reading's date, carries no verdict and colours no
   row; stepping back to an old day with the arrows reads that day as before. */
function recoveryCard(date,newest){
  const R=recoveryRead(date);
  if(!R||!R.metrics.length)return'<div class="card rec"><p class="muted sm" style="margin:0;padding:16px">'+esc(t('rec.noDay'))+'</p>'+sleepAddRow(null,date,newest)+'</div>';
  const old=!!(newest&&R.stale), V=REC_V[R.verdict];
  let h='<div class="card rec">'+recAttr([R.date]);
  h+=old?'<div class="recv"><i></i><div><b>'+esc(t('rec.staleT',{date:fmtD(R.date)}))+'</b><span>'+esc(t('rec.staleS',{n:R.age}))+'</span></div></div>':
    '<div class="recv '+V[0]+'"><i></i><div><b>'+esc(t(V[1]))+'</b><span>'+esc(R.sets&&R.sets.after<R.sets.before&&R.verdict==='easy'?t('rec.vEasySets',{n:R.sets.after,of:R.sets.before}):t(WKO_ON.verdict&&REC_S2[R.verdict]||V[2]))+'</span></div></div>';
  h+=R.metrics.map(m=>{const lv=old?'':(m.lvl==='bad'||m.lvl==='warn'?m.lvl:'');
    return'<button class="recrow" onclick="recInfo(\''+m.k+'\''+(m.k==='sleep'&&!newest?',\''+R.date+'\'':'')+')"><span class="grow"><span class="recn">'+esc(recN(m.k))+''+uiInfoGlyph()+'</span>'+
      '<small class="'+lv+'">'+(m.man?esc(t('sleepfix.hand'))+' · ':'')+esc(recCmp(m))+'</small></span>'+recSpark(m.series,old?'':m.lvl)+
      '<b class="num recval">'+esc(recVal(m))+(recUnit(m.k)?'<i>'+esc(recUnit(m.k))+'</i>':'')+'</b></button>'}).join('');
  h+=sleepAddRow(R,date,newest);
  const tips=old?[]:recTips(R);
  if(tips.length)h+='<div class="rectips"><span class="tiny dim">'+esc(t('rec.todo'))+'</span>'+tips.map(x=>'<p>'+esc(x)+'</p>').join('')+'</div>';
  return h+recSrc(R.date)+'</div>';
}
/* What to do, said once per problem, most important first. */
function recTips(R){
  const out=[], g=k=>R.metrics.find(m=>m.k===k);
  const sl=g('sleep'), hv=g('hrv'), rh=g('rhr'), bb=g('bb');
  if(sl&&(sl.lvl==='bad'||sl.lvl==='warn'))out.push(t(sl.lvl==='bad'?'rec.tipSleepShort':'rec.tipSleepLow'));
  if(hv&&(hv.lvl==='bad'||hv.lvl==='warn'))out.push(t('rec.tipHrv'));
  if(rh&&(rh.lvl==='bad'||rh.lvl==='warn'))out.push(t('rec.tipRhr'));
  if(bb&&bb.lvl==='bad')out.push(t('rec.tipBb'));
  if(!out.length)out.push(t('rec.tipOk'));
  return out.slice(0,3);
}

/* ---------- a week, a month, three months ---------- */
/* The change against the period before, in the metric's own terms. */
function recDelta(m){
  if(m.prev==null)return{cls:'',txt:t('rec.fewCmp')};
  if(!m.dir)return{cls:'',txt:t('rec.same')+' '+t(REC_PREV[RECP.mode])};
  const a=Math.abs(m.delta);
  /* Every change carries its unit: Body Battery and stress in points (F17). */
  const how=m.k==='sleep'?rcvHM(a):(m.k==='hrv'||m.k==='steps'?Math.abs(Math.round(m.pct))+'%':
    (m.k==='bb'||m.k==='stress'?t('rec.pts',{n:+coachN(a,a<2?1:0).replace(',','.')}):coachN(a,a<2?1:0)+' '+recUnit(m.k)));
  return{cls:m.good>0?'ok':(m.good<0?'bad':''),arrow:m.dir>0?'↑':'↓',txt:how};
}
/* The chart of one metric over the period. A week is seven columns with the
   value written on each; a month or three is a line on an axis fitted to the
   values, with the three-month line smoothed over seven days and the raw
   days faint behind it. The dashed line is the period's average. */
function recChart(m,mode){
  const pts=m.series, n=pts.length, has=pts.filter(p=>p.v!=null); if(!has.length)return'';
  const W=320, H=mode==='week'?150:140, f=v=>recFmt(m.k,v);
  const tone=v=>m.k==='sleep'?(v<360?'var(--bad)':(v<420?'var(--warn)':'var(--hi)')):'var(--hi)';
  let g='';
  if(mode==='week'){
    /* sleep's value over a bar is two short lines, hours over minutes ("7 h" / "3 min"): on one line it ran into the
       next column on an iPhone SE; the top keeps room for the second line */
    const two=m.k==='sleep', T=two?32:20,B=22,y0=H-B,mx=Math.max.apply(null,has.map(p=>p.v))*1.02||1, step=W/n, bw=Math.min(step*0.56,26);
    const Y=v=>y0-(v/mx)*(y0-T); let lab='';
    g+='<line x1="0" y1="'+y0+'" x2="'+W+'" y2="'+y0+'" stroke="currentColor" stroke-width=".7" opacity=".22"/>';
    pts.forEach((p,i)=>{
      const cx=i*step+step/2;
      g+='<text x="'+cx.toFixed(1)+'" y="'+(H-6)+'" font-size="11" text-anchor="middle" fill="var(--fg-3)">'+
        esc(new Date(p.date+'T00:00:00').toLocaleDateString(LOC(),{weekday:'short'}))+'</text>';
      if(p.v==null){g+='<text x="'+cx.toFixed(1)+'" y="'+(y0-6)+'" font-size="11" text-anchor="middle" fill="currentColor" opacity=".35">—</text>';return}
      const y=Y(p.v);
      g+='<rect x="'+(cx-bw/2).toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+Math.max(2,y0-y).toFixed(1)+'" rx="4" fill="'+tone(p.v)+'"/>';
      lab+='<text x="'+cx.toFixed(1)+'" y="'+(y-5).toFixed(1)+'" font-size="11" text-anchor="middle" fill="currentColor" opacity=".9" style="stroke:var(--tile);stroke-width:3px;stroke-linejoin:round;paint-order:stroke">'+
        (two?recBarHM(p.v,cx,y-5):esc(m.k==='steps'?t('rec.kSteps',{v:coachN(p.v/1000,1)}):f(p.v)))+'</text>';
    });
    /* the dashed average over the bars and under their values, each value edged in the card's colour, so a value
       that sits on the average is never struck through */
    const ya=Y(m.avg).toFixed(1);
    g+='<line x1="0" y1="'+ya+'" x2="'+W+'" y2="'+ya+'" stroke="var(--fg)" stroke-width="1" stroke-dasharray="3 4" opacity=".55"/>'+lab;
  } else {
    const R=6,T=10,B=22;
    const vals=has.map(p=>p.v), mx=Math.max.apply(null,vals), mn=Math.min.apply(null,vals);
    const mid=(mx+mn)/2, span=Math.max(mx-mn,Math.abs(mid)*0.06,1), top=m.k==='bb'||m.k==='stress'?100:Infinity;
    /* No reading is below zero, and Garmin's two scores end at 100: the axis goes no further. */
    let y0=Math.max(0,mid-span*0.62), y1=Math.min(top,mid+span*0.62);
    if(m.k==='steps'){y0=Math.floor(y0/1000)*1000;y1=Math.ceil(y1/1000)*1000}
    /* The axis ticks: low, middle and high of the fitted range; sleep on whole hours ("7 h"), steps on whole thousands,
       each at its true height (a duration such as "7 h 2 min" was cut off at the card's edge). */
    let ticks=[0,.5,1].map(q=>y0+(y1-y0)*q), tl=f;
    if(m.k==='steps'){const k0=y0/1000,k1=y1/1000,st=[1,2,5,10,20,50].find(s=>(k1-k0)/s<=3)||100;ticks=[];
      for(let k=Math.ceil(k0/st)*st;k<=k1;k+=st)ticks.push(k*1000);
      tl=v=>v?t('rec.kSteps',{v:v/1000}):'0'}
    if(m.k==='sleep'){const h0=Math.ceil(y0/60),h1=Math.floor(y1/60),st=[1,2,3,4,6].find(s=>(h1-h0)/s<4)||6,hs=[];
      for(let h=h0;h<=h1;h+=st)hs.push(h*60);
      if(hs.length)ticks=hs,tl=v=>t('rcv.hOnly',{h:v/60});}
    /* the gutter is as wide as the widest tick label (11 px figures, about 6.6 px a character) */
    const L=Math.max(40,Math.ceil(Math.max.apply(null,ticks.map(v=>tl(v).length))*6.6)+8);
    const X=i=>L+i*(W-L-R)/(n-1), Y=v=>T+(1-(v-y0)/(y1-y0))*(H-T-B);
    ticks.forEach(v=>{const y=Y(v).toFixed(1);
      g+='<line x1="'+L+'" y1="'+y+'" x2="'+(W-R)+'" y2="'+y+'" stroke="currentColor" stroke-width=".5" opacity=".18"/>'+
        '<text x="'+(L-6)+'" y="'+(+y+3.5)+'" font-size="11" text-anchor="end" fill="var(--fg-3)">'+esc(tl(v))+'</text>'});
    const path=arr=>{let d='',pen=false;arr.forEach((v,i)=>{if(v==null){pen=false;return}d+=(pen?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1);pen=true});return d};
    const raw=pts.map(p=>p.v);
    if(mode==='q'){
      /* Seven days, centred, from at least four of them. */
      const smooth=raw.map((v,i)=>{const w=raw.slice(Math.max(0,i-3),i+4).filter(x=>x!=null);return w.length>=4?avg(w):null});
      g+='<path d="'+path(raw)+'" fill="none" stroke="var(--hi)" stroke-width="1" opacity=".28" stroke-linejoin="round"/>'+
        '<path d="'+path(smooth)+'" fill="none" stroke="var(--hi)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';
    } else {
      g+='<path d="'+path(raw)+'" fill="none" stroke="var(--hi)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>'+
        pts.map((p,i)=>p.v==null?'':'<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(p.v).toFixed(1)+'" r="1.9" fill="var(--hi)"/>').join('');
    }
    const ya=Y(m.avg).toFixed(1);
    g+='<line x1="'+L+'" y1="'+ya+'" x2="'+(W-R)+'" y2="'+ya+'" stroke="var(--fg)" stroke-width="1" stroke-dasharray="3 4" opacity=".55"/>';
    /* The best and the worst day, marked: the two cells under the chart name them. */
    [[m.best,'var(--ok)'],[m.worst,'var(--bad)']].forEach(function(bw){
      const i=pts.findIndex(p=>p.date===bw[0].date); if(i<0||m.best.date===m.worst.date)return;
      g+='<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(bw[0].v).toFixed(1)+'" r="3.6" fill="'+bw[1]+'" stroke="var(--tile)" stroke-width="1.5"/>';
    });
    [[0,'start'],[Math.floor((n-1)/2),'middle'],[n-1,'end']].forEach(function(xl){
      g+='<text x="'+X(xl[0]).toFixed(1)+'" y="'+(H-6)+'" font-size="11" text-anchor="'+xl[1]+'" fill="var(--fg-3)">'+esc(fmtD(pts[xl[0]].date))+'</text>'});
  }
  return'<svg class="chart recchart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(recN(m.k))+'" style="color:var(--fg-2)">'+g+'</svg>';
}
/* A sleep bar's value as two lines ending at y: "7 h" over "3 min"; a whole hour or under an hour is one line. */
function recBarHM(v,x,y){
  v=Math.round(v);const h=Math.floor(v/60),mi=v%60;
  if(!h||!mi)return esc(rcvHM(v));
  return'<tspan x="'+x.toFixed(1)+'" y="'+(y-12).toFixed(1)+'">'+esc(t('rcv.hOnly',{h:h}))+'</tspan>'+
    '<tspan x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'">'+esc(t('rcv.mOnly',{m:mi}))+'</tspan>';
}
function recPeriodCard(S){
  if(!S||!S.metrics.length)return'<div class="card rec"><p class="muted sm" style="margin:0;padding:16px">'+esc(t('rec.noPeriod'))+'</p></div>';
  const k=S.metrics.some(x=>x.k===recK())?recK():S.metrics[0].k;
  /* One slide per metric, each with its own chart for the period, best,
     worst and the days with data. The strip moves sideways on its own; the
     page never does (HSCROLL in the layout lint). */
  let h='<div class="card rec">'+recAttr(S.from&&S.to?Array.from({length:Math.max(1,S.n||1)},(_,i)=>addDays(S.from,i)):[S.last])+
    '<div class="recslides" id="recsl" onscroll="recSlid()" aria-roledescription="carousel">'+S.metrics.map(m=>recSlide(m,S)).join('')+'</div>'+
    (S.metrics.length>1?'<div class="recdots" role="tablist" aria-label="'+esc(t('rec.metric'))+'">'+S.metrics.map(m=>
      '<button role="tab" data-k="'+m.k+'" aria-label="'+esc(recN(m.k))+'" aria-selected="'+(m.k===k)+'" onclick="recPick(\''+m.k+'\')"><i></i></button>').join('')+'</div>':'');
  h+='<div class="recrows">'+S.metrics.map(x=>recRow(x,k)).join('')+'</div>';
  /* the drawn strip opens on the kept metric, without an animation */
  setTimeout(()=>recSlideTo(k,false),0);
  const man=S.from&&S.to?Array.from({length:Math.max(1,S.n||1)},(_,i)=>addDays(S.from,i)).filter(sleepFixOn).length:0;
  if(man)h+='<p class="tiny muted recman">'+esc(t('sleepfix.handN',{n:man}))+'</p>';
  return h+recSrc(S.last)+'</div>';
}
/* One row of the list under the slider (Ivan picked variant B, 14 Dec 15:09: the old rows with a grey band and
   pills were the one thing he disliked). Name and «was X» on the left; the period's line in the middle — every day
   of the period that has a reading, drawn from the same series as the card's chart and coloured by the same verdict
   as the change; the average and its change stacked on the right. The picked row: a bar at its edge and a bold
   name. A tap picks the card above, as before. Every number is the one the old row showed. */
function recRow(x,k){
  const d=recDelta(x), on=x.k===k;
  const chg=d.arrow?'<small class="recchg '+d.cls+'">'+d.arrow+' '+esc(d.txt)+'</small>':
    (x.prev!=null?'<small class="recchg">'+esc(t('rec.same'))+'</small>':'');
  return'<button class="recrow'+(on?' on':'')+'" data-k="'+x.k+'" aria-pressed="'+on+'" onclick="recPick(\''+x.k+'\')">'+
    '<span class="grow"><span class="recn">'+esc(recN(x.k))+'</span>'+
    '<small>'+(x.prev!=null?esc(t('rec.was',{v:recFmt(x.k,x.prev)})):esc(t('nd.recFewDays')))+'</small></span>'+
    recRowLine(x,d.cls)+
    '<span class="recr"><b class="num recval">'+recValHtml(x.k,x.avg)+(recUnit(x.k)?'<i>'+esc(recUnit(x.k))+'</i>':'')+'</b>'+chg+'</span></button>';
}
/* The row's value with its words in the small unit type, as "44 ms" is: "7 h 3 min" in the big figures alone made
   the value column wide enough to wrap "Resting heart rate" on an iPhone SE. The text read is the same. */
function recValHtml(k,v){return esc(recFmt(k,v)).replace(/ ?([^\d\s.,—]+)( ?)/g,'<i class="recu"> $1$2</i>')}
/* The row's line: the period's readings in order, scaled to their own low and high. Fewer than two readings: the
   same box stays empty, so the columns never move. */
function recRowLine(x,cls){
  const W=64,H=24, v=x.series.map(p=>p.v).filter(y=>y!=null);
  let pts='';
  if(v.length>1){const lo=Math.min.apply(null,v),hi=Math.max.apply(null,v);
    pts=v.map((y,i)=>(i*W/(v.length-1)).toFixed(1)+','+(hi===lo?H/2:H-2-(y-lo)/(hi-lo)*(H-4)).toFixed(1)).join(' ')}
  return'<svg class="recline'+(cls?' '+cls:'')+'" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" aria-hidden="true">'+
    (pts?'<polyline points="'+pts+'" fill="none" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>':'')+'</svg>';
}
function recSlide(m,S){
  const d=recDelta(m);
  const cell=(l,x)=>'<div><span class="tiny dim">'+esc(t(l))+'</span><b class="num">'+recValHtml(m.k,x.v)+'</b><small>'+esc(recDay(x.date))+'</small></div>';
  return'<section class="recslide" data-k="'+m.k+'" aria-label="'+esc(recN(m.k))+'">'+
    '<div class="rechead"><div class="grow"><button class="recn" onclick="recInfo(\''+m.k+'\')">'+esc(recN(m.k))+''+uiInfoGlyph()+'</button>'+
      '<small class="'+d.cls+'">'+(d.arrow?'<span class="recarr">'+d.arrow+'</span> '+esc(d.txt)+' '+esc(t(REC_PREV[S.mode])):esc(d.txt))+'</small></div>'+
      '<div class="recbig"><b class="num">'+esc(recFmt(m.k,m.avg))+(recUnit(m.k)?'<i>'+esc(recUnit(m.k))+'</i>':'')+'</b><span class="tiny dim">'+esc(t('rec.avg'))+'</span></div></div>'+
    '<div class="recplot">'+recChart(m,S.mode)+'</div>'+
    '<div class="recbw">'+(m.days>1?cell('rec.best',m.best)+cell('rec.worst',m.worst):'')+
      '<div><span class="tiny dim">'+esc(t('rec.daysData'))+'</span><b class="num">'+m.days+'<i>/ '+S.n+'</i></b></div>'+
      '<p class="tiny dim">'+esc(t(S.mode==='q'?'rec.noteQ':'rec.note'))+'</p></div>'+
  '</section>';
}
/* Show a metric's slide: rows and dots follow, nothing is redrawn. */
function recSlideTo(k,smooth){
  const box=document.getElementById('recsl'); if(!box)return;
  const el=box.querySelector('.recslide[data-k="'+k+'"]'); if(!el)return;
  box.scrollTo({left:el.offsetLeft-box.offsetLeft,behavior:smooth?'smooth':'auto'});
  recMark(k);
}
function recMark(k){
  document.querySelectorAll('.recdots [data-k]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.k===k)));
  document.querySelectorAll('.rec .recrow[data-k]').forEach(b=>{b.classList.toggle('on',b.dataset.k===k);b.setAttribute('aria-pressed',String(b.dataset.k===k))});
}
/* A swipe that settles on another slide is a pick too. */
let REC_SLID=0;
function recSlid(){
  clearTimeout(REC_SLID);
  REC_SLID=setTimeout(()=>{
    const box=document.getElementById('recsl'); if(!box||!box.clientWidth)return;
    const i=Math.round(box.scrollLeft/box.clientWidth), el=box.children[i]; if(!el)return;
    const k=el.dataset.k; recMark(k);
    if(k!==recK()){ST.settings.recK=k;save()}
  },140);
}

/* ---------- what the numbers say together ---------- */
function recPatternsHtml(P){
  const F=recoveryPatterns(RECP.mode,RECP.off);
  let h='<div class="sectitle">'+esc(t('rec.patterns'))+'</div>';
  if(!F.length)return h+'<div class="card"><p class="muted sm" style="margin:0">'+esc(t('rec.patNone'))+'</p></div>';
  h+=F.map(x=>'<div class="card recpat '+x.k+'"><i></i><div><b>'+esc(x.t)+'</b><p>'+esc(x.p)+'</p></div></div>').join('');
  return h+'<p class="tiny dim recnote">'+esc(t('rec.patNote',{date:fmtD(P.to).replace(/\.$/,'')}))+'</p>';
}

/* ---------- how to improve each metric ----------
   General advice the research supports, one section per metric, the weakest
   metric first. Each section: what to do, then what it changes for the
   lifter — strength, muscle, appetite, mood. */
const REC_HOW={
  sleep:{d:['Лягай і вставай в один і той самий час, у вихідні теж. Різниця до 30 хвилин — це найсильніший важіль із усіх.',
      'Остання кава — не пізніше ніж за 8 годин до сну. Кофеїн, випитий по обіді, ввечері ще наполовину в крові.',
      'Алкоголь увечері допомагає заснути, але ламає другу половину ночі: глибокого сну менше, пульс вищий, HRV нижчий.',
      'У спальні темно і прохолодно: 17–19 °C. Телефон відклади за 30–60 хвилин до сну.',
      'Важке тренування закінчуй щонайменше за 2–3 години до сну, а щільну вечерю — за 2 години.'],
    f:'Сила: після ночі, коротшої за 6 годин, в останніх сетах виходить менше повторів. Мʼязи: саме вночі мʼяз росте після тренування, а в дефіциті калорій недосип забирає більше мʼязів і менше жиру. Апетит: після короткої ночі голод сильніший і тягне на солодке — це зайві 200–400 ккал на день. Настрій і увага помітно кращі вже після першого тижня з повним сном.'},
  hrv:{d:['Почни зі сну: HRV найсильніше реагує саме на нього. Тиждень із 7–9 годинами зазвичай повертає показник до норми.',
      'Додай легке кардіо: 2–3 рази на тиждень по 20–40 хвилин у темпі, в якому можеш розмовляти. За 6–8 тижнів HRV росте, а пульс спокою падає.',
      'Керуй навантаженням у залі: зупиняй сети за RIR із плану, а кожні 4–6 тижнів роби тиждень розвантаження. HRV нижче норми пʼять днів поспіль — знак зробити його раніше.',
      'Алкоголь знижує HRV на одну-дві ночі. Перед важким тренуванням краще без нього.',
      'На сушці не роби дефіцит більшим, ніж 0,5–1% ваги на тиждень: що він більший, то нижчий HRV.'],
    f:'HRV нічого не тренує — це прилад, який показує, скільки в тіла запасу. Коли він у твоїй нормі, ті самі сети даються легше, ти додаєш вагу і повтори, рідше хворієш. Коли він тижнями нижче норми, прогрес у вправах зупиняється, а ризик травми і застуди росте.'},
  rhr:{d:['Будуй аеробну базу: швидка ходьба, велосипед або біг у спокійному темпі 2–3 рази на тиждень. За 2–3 місяці пульс спокою знижується на кілька ударів.',
      'Пий достатньо води: коли її бракує, серце бʼється частіше.',
      'Алкоголь і пізня щільна вечеря піднімають нічний пульс на 3–10 ударів.',
      'Пульс на 5 і більше ударів вищий за твою норму два-три дні поспіль — найчастіше це початок хвороби або накопичена втома. Зроби легші дні.'],
    f:'Нижчий пульс спокою — це сильніше серце: воно робить ту саму роботу меншою кількістю ударів. У залі ти швидше відновлюєш дихання між сетами і більше встигаєш за тренування. Для здоровʼя це один із найнадійніших показників: що він нижчий у спокої, то менший ризик хвороб серця.'},
  bb:{d:['Body Battery заряджає сон. Довша ніч і сталий час відбою — єдиний спосіб прокидатися з високим числом.',
      'Протягом дня його зʼїдають стрес і навантаження. Короткі паузи без екрана і спокійна прогулянка після обіду сповільнюють розряд.',
      'Алкоголь, хвороба і пізня їжа не дають йому зарядитися вночі, навіть коли годин сну досить.',
      'Зранку менше 25 — постав легке тренування або перенеси важке на завтра.'],
    f:'Це зведена оцінка: годинник складає її зі сну, HRV, стресу й руху. Вона нічого не змінює, але добре показує, скільки сил є на сьогодні. Високе число зранку — тренування пройде як заплановано, і до вечора вистачить уваги та настрою.'},
  stress:{d:['Розділи день паузами: 5 хвилин повільного дихання (вдих 4 секунди, видих 6) знижують показник уже за кілька хвилин.',
      'Кофеїн піднімає стрес за годинником так само, як нерви. Тримай його до 3–4 чашок кави на день і лише до обіду.',
      'Тренування — теж стрес. У важкий тиждень на роботі не додавай сетів: тіло рахує все навантаження разом.',
      'Щоденна ходьба надворі знижує рівень стресу ввечері і допомагає заснути.'],
    f:'Тіло не розрізняє стрес від роботи і стрес від штанги: відновлення на все одне. Коли поза залом спокійніше, на мʼязи лишається більше. Менше стресу — глибший сон, рівніший апетит, менше переїдання ввечері і кращий настрій.'},
  steps:{d:['Тримай 8–10 тисяч кроків на день. Найпростіше — 10–15 хвилин ходьби після кожного прийому їжі.',
      'У дні без тренування ходи більше: легкий рух розганяє кров, і мʼязи відновлюються швидше, ніж на дивані.',
      'На сушці не дай крокам упасти: коли калорій менше, тіло непомітно економить на русі, і жир іде повільніше.'],
    f:'Кроки — це витрата калорій, яка не забирає сил у мʼязів. Тисяча кроків спалює близько 30–50 ккал. Так жир іде без додаткового голоду й без шкоди для сили. Ходьба після їжі вирівнює цукор у крові, а щоденний рух покращує сон і настрій.'}
};
const REC_LVL=['','','warn','bad'];
function recImproveHtml(P){
  const F=recoveryFocus(P.to); if(!F.length)return'';
  const fmt=x=>recFmt(x.k,x.v)+(recUnit(x.k)?' '+recUnit(x.k):'');
  return'<div class="sectitle">'+esc(t('rec.improve'))+'</div><div class="card rechow">'+F.map((x,i)=>{
    const H=REC_HOW[x.k], weak=x.score>=2;
    return'<details'+(i===0&&weak?' open':'')+'><summary><i class="'+REC_LVL[x.score]+'"></i><span class="grow"><b>'+esc(recN(x.k))+'</b>'+
      '<small>'+esc(t('rec.over14',{v:fmt(x)}))+(i===0&&weak?' · '+esc(t('rec.weakest')):'')+'</small></span></summary>'+
      '<ul>'+H.d.map(d=>'<li>'+esc(tr(d))+'</li>').join('')+'</ul>'+
      '<div class="recfx"><span class="tiny dim">'+esc(t('rec.effect'))+'</span><p>'+esc(tr(H.f))+'</p></div></details>'}).join('')+'</div>';
}

/* The (i) of each reading says the rule the card colours by (F19: Body
   Battery said "below 25 is low" while 25–49 was amber; stress said Garmin's
   bands while How to improve used others; resting pulse said "at night"). */
const REC_INFO={sleep:['rec.n_sleep','rec.i_sleep'],hrv:['rec.i_hrvT','ready.hrvText'],rhr:['rec.n_rhr','rec.i_rhr'],
  bb:[null,'rec.i_bb',['rec.i_bbLim','rec.i_bbUsual','rec.i_day']],stress:['rec.i_stressT','rec.i_stress',['rec.i_stressLim','rec.i_day']],
  steps:['rec.n_steps','rec.i_steps',['rec.i_day']]};   // the third: what closes it where the limits are fixed, not one's own usual
function recInfo(k,date){const x=REC_INFO[k];if(!x)return;sheet('<h3>'+esc(x[0]?t(x[0]):recN(k))+'</h3><p class="anp" style="margin-top:4px">'+esc(t(x[1]))+'</p>'+
  '<p class="tiny dim" style="margin-top:14px">'+esc((x[2]||['rec.i_note']).map(n=>t(n)).join(' '))+'</p>'+(k==='sleep'?sleepFixRow(date):''))}

/* A duration with its units: "27 min", "1 h 04 min" (U17: "27:18" next to a
   date read as the time of day). The sheet of one activity keeps the seconds
   (full): "27 min 18 s". */
function actTime(min,full){
  const sec=Math.round((+min||0)*60), h=Math.floor(sec/3600);
  if(sec>0&&sec<60)return t('cal.sec',{n:sec});                       // half a minute is not "0 min", nor a whole one
  /* Seconds only where they matter: an activity under an hour, in its own sheet. */
  if(full&&!h&&sec%60)return t('acts.dMS',{m:Math.floor(sec/60),s:sec%60});
  let m=Math.round(sec%3600/60), hh=h; if(m===60){hh++;m=0}
  return hh?t('acts.dHM',{h:hh,m:String(m).padStart(2,'0')}):t('acts.dM',{m:m});
}
