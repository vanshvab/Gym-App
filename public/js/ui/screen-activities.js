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
   Top to bottom, in the order the lifter needs it: how recovered the body
   is today and what to do about it, where those numbers come from, the
   week's other activity, then the history as short rows that open. */
function viewActs(){
  const list=acts();
  let h=uiBack()+uiTitle(esc(tr('Активності')),{right:'<button class="iconbtn" aria-label="'+esc(tr('Записати активність'))+'" onclick="actSheet()">'+icon('plus',20)+'</button>'});
  h+=recoverySection();
  h+=actWeekCard();
  const tri=triCard(); if(tri)h+=tri;
  h+='<div class="sectitle">'+esc(tr('Історія'))+'</div>';
  if(!list.length)h+='<div class="card"><p class="muted sm" style="margin:0">'+esc(tr('Силові пишуться на вкладці Тренування. Тут усе інше: біг, вело, плавання, ходьба. Натисни +, щоб записати, або імпортуй архів Garmin.'))+'</p></div>';
  else{
    /* The last five here; the whole history a tap away, by month. */
    h+='<div class="card actlist">'+list.slice(0,5).map(actRowHtml).join('')+
      (list.length>5?'<button class="exmore" onclick="actAllSheet()">'+esc(tr('Уся історія'))+' · '+list.length+'</button>':'')+'</div>';
  }
  return h;
}
function actRowHtml(a){
  const T=ACT[a.type]||ACT.other, main=a.dist?fmtNum(fnum(Math.round(a.dist*10)/10,1))+' '+tr('км'):actTime(a.dur);
  return'<button class="actrow" onclick="actDetail(\''+safeId(a.id)+'\')"><span class="actic">'+esc(actEmoji(a))+'</span>'+
    '<span class="grow"><b>'+esc(a.type==='other'&&a.name?a.name:tr(T.n))+'</b><small>'+fmtD(a.date)+(a.dist?' · '+actTime(a.dur):'')+(a.source&&a.source!=='manual'?' · '+esc(a.source==='garmin'?garminSrc(a.dev):a.source==='strava'?'Strava':a.source):'')+'</small></span>'+
    '<span class="num actmain">'+esc(main)+'</span></button>';
}
function actAllSheet(){
  let h='<h3>'+esc(tr('Історія'))+'</h3>',mo='',body='';
  /* Nothing logged yet: say why the list is empty and what to do, in the same sheet. */
  if(!acts().length){sheet(h+'<p class="muted sm" id="actnone">'+esc(t('acts.none'))+'</p>'+
    '<div class="k-stack" style="margin-top:12px">'+uiBtn(t('acts.add'),'actSheet()','primary',' id="actnoneadd"')+'</div>');return}
  acts().forEach(a=>{
    const m=a.date.slice(0,7);
    if(m!==mo){if(body)h+=body+'</div>';mo=m;
      const dt=new Date(a.date+'T00:00:00');h+='<div class="actmo">'+esc(dt.toLocaleDateString(LOC(),{month:'long'})+' '+dt.getFullYear())+'</div>';body='<div class="card actlist">'}
    body+=actRowHtml(a);
  });
  sheet(h+body+'</div>');
}
/* One activity in full, and deleting it. */
function actDetail(id){
  const a=acts().find(x=>safeId(x.id)===id); if(!a)return;
  const T=ACT[a.type]||ACT.other, p=paceOf(a);
  const cell=(l,v)=>'<div><span class="tiny dim">'+esc(tr(l))+'</span><b class="num">'+esc(String(v))+'</b></div>';
  let g='';
  if(a.dist)g+=cell('Дистанція',fmtNum(fnum(Math.round(a.dist*100)/100,2))+' '+tr('км'));
  g+=cell('Час',actTime(a.dur));
  if(p)g+=cell('Темп',p);
  if(a.hr)g+=cell('Пульс',a.hr+' '+tr('уд/хв'));
  if(a.elev)g+=cell('Набір висоти',a.elev+' '+tr('м'));
  if(a.kcal)g+=cell('Ккал',a.kcal);
  /* Garmin's own training load, named as Garmin's: the app's Load is another
     model (load-model.md 2.1, L12) and is never shown under Garmin's number. */
  if(a.load)g+='<div><span class="tiny dim">'+esc(t('garmin.loadCell'))+'</span><b class="num">'+esc(String(a.load))+'</b></div>';
  sheet('<div class="emhead"><span class="actic big">'+esc(actEmoji(a))+'</span><div><h3>'+esc(a.type==='other'&&a.name?a.name:tr(T.n))+'</h3>'+
      '<span class="tiny dim">'+fmtD(a.date)+(a.t?' · '+esc(a.t):'')+(a.source==='garmin'?' · '+esc(garminSrc(a.dev)):a.source==='strava'?' · Strava':'')+'</span></div></div>'+
    '<div class="actgrid">'+g+'</div>'+
    (a.ex&&a.ex.length?actExHtml(a):'')+
    (a.note?'<p class="sm muted" style="margin:14px 0 0">'+esc(a.note)+'</p>':'')+
    '<button class="btn block ghost danger" style="margin-top:18px" onclick="actDelAsk(\''+id+'\')">'+icon('trash',16)+' '+esc(tr('Видалити активність'))+'</button>');
}
function actDelAsk(id){
  const a=acts().find(x=>safeId(x.id)===id); if(!a)return;
  confirmSheet(tr('Видалити активність?'),tr('Запис зникне з історії.'),tr('Видалити'),function(){rmAct(a.id);closeSheet();render()});
}
/* The week outside the gym, next to the gym. */
function actWeekCard(){
  const w=actWeek(1)[0], st=ST.sessions.filter(s=>s.date>=weekStart(today())&&(typeof sessionCounted!=='function'||sessionCounted(s))).length+w.st;
  const steps=dailyAvg('steps',7,today());
  const c=(l,v,u)=>'<div><span class="tiny dim">'+esc(tr(l))+'</span><b class="num">'+v+(u?'<i>'+esc(tr(u))+'</i>':'')+'</b></div>';
  return'<div class="sectitle">'+esc(tr('Цей тиждень'))+'</div><div class="card actgrid">'+
    c('Силових',st,'')+c('Кардіо',w.n,'')+c('Час кардіо',fmtNum(Math.round(w.dur/60*10)/10),'год')+
    (w.dist?c('Дистанція',fmtNum(Math.round(w.dist*10)/10),'км'):'')+(steps!=null?c('Кроків на день',Math.round(steps).toLocaleString(LOC()),''):'')+'</div>';
}
/* Triathlon: three disciplines, 90 days, with the gap named. */
function triCard(){
  const from=addDays(today(),-90), list=actsIn(from,addDays(today(),1));
  const by={};TRI.forEach(t=>by[t]={n:0,dist:0,dur:0});
  list.forEach(a=>{
    const t=a.type==='treadmill'?'run':(a.type==='spin'?'bike':a.type);
    if(by[t]){by[t].n++;by[t].dist+=a.dist||0;by[t].dur+=a.dur||0}
  });
  const names={swim:'Плавання',bike:'Велосипед',run:'Біг'};
  const missing=TRI.filter(t=>!by[t].n);
  /* Shown only to someone who actually swims or runs: for a lifter who
     cycles to work it was a card of zeros telling them what they lack. */
  if(!by.swim.n&&!by.run.n)return'';
  let h='<div class="sectitle">Тріатлон · 90 днів</div><div class="card">'+
    '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">'+
    TRI.map(t=>'<div><div class="tiny dim">'+names[t]+'</div>'+
      '<b class="num" style="font-family:var(--font-display);font-size:22px">'+fmtNum(Math.round(by[t].dist*10)/10||0)+'</b>'+
      '<span class="tiny dim"> км</span><div class="tiny dim num">'+by[t].n+' разів</div></div>').join('')+'</div>';
  h+='<p class="tiny muted" style="margin:12px 0 0">'+
    (missing.length?'Не закрито: '+missing.map(t=>names[t]).join(', ')+'. Тріатлон рахується, коли є всі три.'
     :'Усі три дисципліни закриті за 90 днів.')+'</p>';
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
const REC_N={sleep:'Сон',hrv:'HRV',rhr:'Пульс спокою',bb:'Body Battery',stress:'Стрес',steps:'Кроки'};
const REC_UNIT={sleep:'',hrv:'мс',rhr:'уд/хв',bb:'',stress:'',steps:''};
const REC_V={go:['ok','Можна тренуватись на повну','Показники в межах твоєї норми.'],
  careful:['warn','Тренуйся за планом, але без відмови','Один показник гірший за твою норму. Лиши 2–3 повтори в запасі на кожному сеті.'],
  easy:['bad','Краще легкий день','Кілька показників помітно гірші за норму. Зроби легке тренування на половину сетів або відпочинь.']};
const REC_MODES=[['day','День'],['week','Тиждень'],['month','Місяць'],['q','3 міс']];
const REC_PREV={week:'проти попередніх 7 днів',month:'проти попередніх 30 днів',q:'проти попередніх 90 днів'};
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

const recClock=min=>{min=Math.round(min);return Math.floor(min/60)+':'+String(min%60).padStart(2,'0')};
/* A metric's value the way a row prints it: sleep as 7:05, steps with their
   thousands apart, the rest as whole numbers. */
function recFmt(k,v){
  if(v==null)return'—';
  if(k==='sleep')return recClock(v);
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
function recVal(m){
  if(m.k==='sleep')return recClock(m.v);
  return String(m.v);
}
function recCmp(m){
  if(m.k==='sleep')return m.base!=null?tr('звично')+' '+recClock(m.base):'';
  if(m.base==null)return tr('мало даних для норми');
  const b=Math.round(m.base);
  if(m.k==='hrv'&&m.dev!=null)return tr('звично')+' '+b+' · '+(m.dev>=0?'+':'−')+Math.abs(Math.round(m.dev))+'%';
  if(m.k==='rhr'&&m.dev!=null)return tr('звично')+' '+b+' · '+(m.dev>=0?'+':'−')+Math.abs(Math.round(m.dev));
  return tr('звично')+' '+b;
}

/* The whole recovery part of the screen. Nothing at all without watch data:
   a lifter with no watch is not shown four empty cards. */
/* fold: the new design's Health draws Patterns and How to improve as two rows
   that open them (viewRecPatterns / viewRecImprove), so the section stops after
   the day's card. Without it — everywhere else — it is drawn whole, as before. */
function recoverySection(fold){
  if(!recoveryRead())return'';
  const P=recoveryPeriod(RECP.mode,RECP.off); if(!P)return'';
  const canBack=addDays(P.from,-1)>=P.first;
  const label=P.n===1?recDay(P.to):fmtD(P.from)+' – '+fmtD(P.to);
  let h='<div class="sectitle">'+esc(tr('Відновлення'))+'</div>'+
    '<div class="seg recseg" role="group" aria-label="'+esc(tr('Період'))+'">'+REC_MODES.map(m=>
      '<button aria-pressed="'+(RECP.mode===m[0])+'" onclick="recMode(\''+m[0]+'\')">'+esc(tr(m[1]))+'</button>').join('')+'</div>'+
    '<div class="vcweek recnav"><button class="iconbtn sm" aria-label="'+esc(tr('Раніше'))+'" onclick="recNav(1)" '+(canBack?'':'disabled')+'>'+icon('back',16)+'</button>'+
    '<b>'+esc(label)+'</b><button class="iconbtn sm" aria-label="'+esc(tr('Пізніше'))+'" onclick="recNav(-1)" '+(RECP.off?'':'disabled')+'>'+icon('fwd',16)+'</button></div>';
  h+=P.n===1?recoveryCard(P.to,!RECP.off):recPeriodCard(recoverySummary(RECP.mode,RECP.off));
  if(fold)return h;
  h+=recPatternsHtml(P);
  h+=recImproveHtml(P);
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
  if(dd.via)return'<div class="recsrc">'+uiInfoGlyph()+'<span>'+esc(t('garmin.recAuto',{device:garminSrc(dd.dev),date:fmtD(date)}))+'</span></div>';
  return'<div class="recsrc">'+uiInfoGlyph()+'<span>'+esc(tr('Дані з годинника Garmin за'))+' '+fmtD(date)+(age>1?' · '+esc(tr('застарілі'))+' ('+age+' '+esc(tr('дн.'))+')':'')+(age>1?'. ':' · ')+
    esc(tr('Норма — твоє середнє за 30 днів. Оновлюються, коли імпортуєш новий архів.'))+'</span>'+
    '<button class="btn sm ghost" onclick="importFilesSheet()">'+esc(tr('Оновити'))+'</button></div>';
}

/* ---------- a day ---------- */
function recoveryCard(date,newest){
  const R=recoveryRead(date);
  if(!R||!R.metrics.length)return'<div class="card rec"><p class="muted sm" style="margin:0;padding:16px">'+esc(tr('За цей день даних годинника немає. Перейди на інший день стрілками.'))+'</p></div>';
  const V=REC_V[R.verdict];
  let h='<div class="card rec">'+recAttr([R.date])+
    '<div class="recv '+V[0]+'"><i></i><div><b>'+esc(tr(V[1]))+'</b><span>'+esc(tr(V[2]))+'</span></div></div>';
  h+=R.metrics.map(m=>'<button class="recrow" onclick="recInfo(\''+m.k+'\')"><span class="grow"><span class="recn">'+esc(tr(REC_N[m.k]))+''+uiInfoGlyph()+'</span>'+
      '<small class="'+(m.lvl==='bad'||m.lvl==='warn'?m.lvl:'')+'">'+esc(recCmp(m))+'</small></span>'+recSpark(m.series,m.lvl)+
      '<b class="num recval">'+recVal(m)+(REC_UNIT[m.k]?'<i>'+esc(tr(REC_UNIT[m.k]))+'</i>':'')+'</b></button>').join('');
  const tips=recTips(R,newest);
  if(tips.length)h+='<div class="rectips"><span class="tiny dim">'+esc(tr('Що зробити'))+'</span>'+tips.map(t=>'<p>'+esc(tr(t))+'</p>').join('')+'</div>';
  return h+recSrc(R.date)+'</div>';
}
/* What to do, said once per problem, most important first. */
function recTips(R,newest){
  const t=[], g=k=>R.metrics.find(m=>m.k===k);
  const sl=g('sleep'), hv=g('hrv'), rh=g('rhr'), bb=g('bb');
  if(sl&&sl.lvl!=='ok')t.push(sl.v<360?'Сон менше 6 годин — найсильніший удар по відновленню й силі. Сьогодні постав ціль 7–9 годин: ляж на годину раніше.':'Сну трохи замало. 7–9 годин — норма для того, хто тренується; додай хоча б 30–60 хвилин.');
  if(hv&&(hv.lvl==='bad'||hv.lvl==='warn'))t.push('HRV нижче твоєї норми: організм ще під навантаженням або стресом. Один такий день — не привід пропускати, але не йди до відмови.');
  if(rh&&(rh.lvl==='bad'||rh.lvl==='warn'))t.push('Пульс спокою вищий, ніж зазвичай. Так буває після важкого тижня, недосипу, алкоголю або на початку застуди. Пий воду, стеж за самопочуттям.');
  if(bb&&bb.lvl==='bad')t.push('Body Battery після сну низький: енергії на важке тренування мало. Почни з розминки й оціни самопочуття.');
  if(newest&&R.age>2)t.push('Дані старші за 2 дні — оцінка може не відповідати сьогоднішньому стану. Імпортуй свіжий архів Garmin.');
  if(!t.length)t.push('Усе в нормі. Тренуйся за планом.');
  return t.slice(0,3);
}

/* ---------- a week, a month, three months ---------- */
/* The change against the period before, in the metric's own terms. */
function recDelta(m){
  if(m.prev==null)return{cls:'',txt:tr('мало даних для порівняння')};
  if(!m.dir)return{cls:'',txt:tr('без змін')+' '+tr(REC_PREV[RECP.mode])};
  const a=Math.abs(m.delta);
  const how=m.k==='sleep'?rcvHM(a):(m.k==='hrv'||m.k==='steps'?Math.abs(Math.round(m.pct))+'%':
    coachN(a,a<2?1:0)+(REC_UNIT[m.k]?' '+REC_UNIT[m.k]:''));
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
    const T=20,B=22,y0=H-B,mx=Math.max.apply(null,has.map(p=>p.v))*1.02||1, step=W/n, bw=Math.min(step*0.56,26);
    const Y=v=>y0-(v/mx)*(y0-T);
    g+='<line x1="0" y1="'+y0+'" x2="'+W+'" y2="'+y0+'" stroke="currentColor" stroke-width=".7" opacity=".22"/>';
    pts.forEach((p,i)=>{
      const cx=i*step+step/2;
      g+='<text x="'+cx.toFixed(1)+'" y="'+(H-6)+'" font-size="11" text-anchor="middle" fill="var(--fg-3)">'+
        esc(new Date(p.date+'T00:00:00').toLocaleDateString(LOC(),{weekday:'short'}))+'</text>';
      if(p.v==null){g+='<text x="'+cx.toFixed(1)+'" y="'+(y0-6)+'" font-size="11" text-anchor="middle" fill="currentColor" opacity=".35">—</text>';return}
      const y=Y(p.v);
      g+='<rect x="'+(cx-bw/2).toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+Math.max(2,y0-y).toFixed(1)+'" rx="4" fill="'+tone(p.v)+'"/>'+
        '<text x="'+cx.toFixed(1)+'" y="'+(y-5).toFixed(1)+'" font-size="11" text-anchor="middle" fill="currentColor" opacity=".9">'+
        esc(m.k==='steps'?coachN(p.v/1000,1):f(p.v))+'</text>';
    });
    const ya=Y(m.avg).toFixed(1);
    g+='<line x1="0" y1="'+ya+'" x2="'+W+'" y2="'+ya+'" stroke="var(--fg)" stroke-width="1" stroke-dasharray="3 4" opacity=".55"/>';
  } else {
    const L=40,R=6,T=10,B=22;
    const vals=has.map(p=>p.v), mx=Math.max.apply(null,vals), mn=Math.min.apply(null,vals);
    const mid=(mx+mn)/2, span=Math.max(mx-mn,Math.abs(mid)*0.06,1), y0=mid-span*0.62, y1=mid+span*0.62;
    const X=i=>L+i*(W-L-R)/(n-1), Y=v=>T+(1-(v-y0)/(y1-y0))*(H-T-B);
    [0,.5,1].forEach(q=>{const v=y0+(y1-y0)*q,y=Y(v).toFixed(1);
      g+='<line x1="'+L+'" y1="'+y+'" x2="'+(W-R)+'" y2="'+y+'" stroke="currentColor" stroke-width=".5" opacity=".18"/>'+
        '<text x="'+(L-6)+'" y="'+(+y+3.5)+'" font-size="11" text-anchor="end" fill="var(--fg-3)">'+esc(m.k==='steps'?coachN(v/1000,1):f(v))+'</text>'});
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
  return'<svg class="chart recchart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(tr(REC_N[m.k]))+'" style="color:var(--fg-2)">'+g+'</svg>';
}
function recPeriodCard(S){
  if(!S||!S.metrics.length)return'<div class="card rec"><p class="muted sm" style="margin:0;padding:16px">'+esc(tr('За цей період даних годинника немає. Перейди на інший період стрілками.'))+'</p></div>';
  const k=S.metrics.some(x=>x.k===recK())?recK():S.metrics[0].k;
  /* One slide per metric, each with its own chart for the period, best,
     worst and the days with data. The strip moves sideways on its own; the
     page never does (HSCROLL in the layout lint). */
  let h='<div class="card rec">'+recAttr(S.from&&S.to?Array.from({length:Math.max(1,S.n||1)},(_,i)=>addDays(S.from,i)):[S.last])+
    '<div class="recslides" id="recsl" onscroll="recSlid()" aria-roledescription="carousel">'+S.metrics.map(m=>recSlide(m,S)).join('')+'</div>'+
    (S.metrics.length>1?'<div class="recdots" role="tablist" aria-label="'+esc(tr('Показник'))+'">'+S.metrics.map(m=>
      '<button role="tab" data-k="'+m.k+'" aria-label="'+esc(tr(REC_N[m.k]))+'" aria-selected="'+(m.k===k)+'" onclick="recPick(\''+m.k+'\')"><i></i></button>').join('')+'</div>':'');
  h+='<div class="recrows">'+S.metrics.map(x=>recRow(x,k)).join('')+'</div>';
  /* the drawn strip opens on the kept metric, without an animation */
  setTimeout(()=>recSlideTo(k,false),0);
  return h+recSrc(S.last)+'</div>';
}
/* One row of the list under the slider (Ivan picked variant B, 14 Dec 15:09: the old rows with a grey band and
   pills were the one thing he disliked). Name and «was X» on the left; the period's line in the middle — every day
   of the period that has a reading, drawn from the same series as the card's chart and coloured by the same verdict
   as the change; the average and its change stacked on the right. The picked row: a bar at its edge and a bold
   name. A tap picks the card above, as before. Every number is the one the old row showed. */
function recRow(x,k){
  const d=recDelta(x), on=x.k===k;
  const chg=d.arrow?'<small class="recchg '+d.cls+'">'+d.arrow+' '+esc(tr(d.txt))+'</small>':
    (x.prev!=null?'<small class="recchg">'+esc(tr('без змін'))+'</small>':'');
  return'<button class="recrow'+(on?' on':'')+'" data-k="'+x.k+'" aria-pressed="'+on+'" onclick="recPick(\''+x.k+'\')">'+
    '<span class="grow"><span class="recn">'+esc(tr(REC_N[x.k]))+'</span>'+
    '<small>'+(x.prev!=null?esc(tr('було'))+' '+esc(recFmt(x.k,x.prev)):esc(t('nd.recFewDays')))+'</small></span>'+
    recRowLine(x,d.cls)+
    '<span class="recr"><b class="num recval">'+esc(recFmt(x.k,x.avg))+(REC_UNIT[x.k]?'<i>'+esc(tr(REC_UNIT[x.k]))+'</i>':'')+'</b>'+chg+'</span></button>';
}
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
  const cell=(l,x)=>'<div><span class="tiny dim">'+esc(tr(l))+'</span><b class="num">'+esc(recFmt(m.k,x.v))+'</b><small>'+esc(recDay(x.date))+'</small></div>';
  return'<section class="recslide" data-k="'+m.k+'" aria-label="'+esc(tr(REC_N[m.k]))+'">'+
    '<div class="rechead"><div class="grow"><button class="recn" onclick="recInfo(\''+m.k+'\')">'+esc(tr(REC_N[m.k]))+''+uiInfoGlyph()+'</button>'+
      '<small class="'+d.cls+'">'+(d.arrow?'<span class="recarr">'+d.arrow+'</span> '+esc(tr(d.txt))+' '+esc(tr(REC_PREV[S.mode])):esc(d.txt))+'</small></div>'+
      '<div class="recbig"><b class="num">'+esc(recFmt(m.k,m.avg))+(REC_UNIT[m.k]?'<i>'+esc(tr(REC_UNIT[m.k]))+'</i>':'')+'</b><span class="tiny dim">'+esc(tr('у середньому'))+'</span></div></div>'+
    '<div class="recplot">'+recChart(m,S.mode)+'</div>'+
    '<div class="recbw">'+(m.days>1?cell('Найкраще',m.best)+cell('Найгірше',m.worst):'')+
      '<div><span class="tiny dim">'+esc(tr('Днів із даними'))+'</span><b class="num">'+m.days+'<i>/ '+S.n+'</i></b></div>'+
      '<p class="tiny dim">'+esc(tr(S.mode==='q'?'Пунктир — середнє за період. Жирна лінія — середнє за 7 днів, тонка — окремі дні.':'Пунктир — середнє за період.'))+'</p></div>'+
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
  let h='<div class="sectitle">'+esc(tr('Закономірності'))+'</div>';
  if(!F.length)return h+'<div class="card"><p class="muted sm" style="margin:0">'+esc(tr('Поки що даних замало, щоб щось стверджувати. Потрібно 2–3 тижні даних годинника разом із записаними тренуваннями та їжею — тоді тут зʼявиться, що у твоїх цифрах повʼязано з чим.'))+'</p></div>';
  h+=F.map(x=>'<div class="card recpat '+x.k+'"><i></i><div><b>'+esc(tr(x.t))+'</b><p>'+esc(tr(x.p))+'</p></div></div>').join('');
  return h+'<p class="tiny dim recnote">'+esc(tr('Пораховано з твоїх даних: годинник, тренування, їжа. Період — 90 днів до'))+' '+fmtD(P.to).replace(/\.$/,'')+'. '+esc(tr('Збіг у цифрах — підказка, де шукати, а не доказ причини.'))+'</p>';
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
  const fmt=x=>recFmt(x.k,x.v)+(REC_UNIT[x.k]?' '+tr(REC_UNIT[x.k]):'');
  return'<div class="sectitle">'+esc(tr('Як покращити'))+'</div><div class="card rechow">'+F.map((x,i)=>{
    const H=REC_HOW[x.k], weak=x.score>=2;
    return'<details'+(i===0&&weak?' open':'')+'><summary><i class="'+REC_LVL[x.score]+'"></i><span class="grow"><b>'+esc(tr(REC_N[x.k]))+'</b>'+
      '<small>'+esc(tr('за 14 днів'))+': '+esc(fmt(x))+(i===0&&weak?' · '+esc(tr('найслабше зараз — почни звідси')):'')+'</small></span></summary>'+
      '<ul>'+H.d.map(t=>'<li>'+esc(tr(t))+'</li>').join('')+'</ul>'+
      '<div class="recfx"><span class="tiny dim">'+esc(tr('Як це вплине на тебе'))+'</span><p>'+esc(tr(H.f))+'</p></div></details>'}).join('')+'</div>';
}

const REC_INFO={
  sleep:['Сон','Тривалість твого сну минулої ночі. Для того, хто тренується, норма — 7–9 годин. Саме уві сні відновлюються мʼязи й нервова система: менше 6 годин помітно знижує силу й апетит на правильну їжу.'],
  hrv:['HRV — варіабельність пульсу','Наскільки нерівно бʼється серце між ударами. Звучить дивно, але чим вище — тим краще: організм відпочиває добре. Порівнюй тільки зі своєю нормою: 34 мс у когось норма, у когось низько. Падіння на 10–20% від твого середнього означає, що тіло ще втомлене.'],
  rhr:['Пульс спокою','Скільки разів на хвилину бʼється серце в повному спокої (годинник міряє вночі). Якщо він на 5+ ударів вищий за твій звичний — це втома, недосип, алкоголь або початок хвороби.'],
  bb:['Body Battery','Оцінка Garmin від 0 до 100: скільки «заряду» в тебе після сну. Зростає уві сні й під час відпочинку, падає від стресу й навантажень. Нижче 25 зранку — мало енергії на важке тренування.'],
  stress:['Стрес за годинником','Оцінка Garmin від 0 до 100: наскільки тіло в напрузі протягом дня. Рахується з пульсу та HRV, тому реагує не лише на нерви, а й на кофеїн, алкоголь, хворобу і тренування. До 25 — спокій, 26–50 — низький рівень, вище 50 — середній і високий. Тут показано середнє за день.'],
  steps:['Кроки','Скільки кроків зроблено за день. 8–10 тисяч — добра ціль: стільки руху помітно допомагає серцю, сну й витраті калорій. Менше 5 тисяч — малорухливий день.']
};
function recInfo(k){const x=REC_INFO[k];if(!x)return;sheet('<h3>'+esc(tr(x[0]))+'</h3><p class="anp" style="margin-top:4px">'+esc(tr(x[1]))+'</p>'+
  '<p class="tiny dim" style="margin-top:14px">'+esc(tr('Норма — твоє середнє за останні 30 днів. Один день мало що значить: дивись на тенденцію.'))+'</p>')}

/* Minutes as a clock: 42:30 under an hour, 2:39:00 from an hour up. A
   two-hour ride read "120:00", which looks like minutes and seconds. */
function actTime(min){
  const sec=Math.round((+min||0)*60);
  if(sec<3600)return fmtDur(sec);
  const h=Math.floor(sec/3600), m=Math.floor(sec%3600/60), s=sec%60;
  return h+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
}
