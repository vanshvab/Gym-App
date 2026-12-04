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
    '<label class="field"><span>Дата</span><input type="date" id="a_d" value="'+today()+'" max="'+today()+'"></label>'+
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
  let h='<button class="backlink" onclick="back()">‹ Назад</button>'+
    '<div class="spread" style="margin:12px 0 4px"><h2 class="ptitle" style="margin:0">'+esc(tr('Активності'))+'</h2>'+
    '<button class="iconbtn" aria-label="'+esc(tr('Записати активність'))+'" onclick="actSheet()">'+icon('plus',20)+'</button></div>';
  h+=recoveryCard();
  h+=actWeekCard();
  const tri=triCard(); if(tri)h+=tri;
  h+='<div class="sectitle">'+esc(tr('Історія'))+'</div>';
  if(!list.length)h+='<div class="card"><p class="muted sm" style="margin:0">'+esc(tr('Силові пишуться на вкладці Тренування. Тут усе інше: біг, вело, плавання, ходьба. Натисни +, щоб записати, або імпортуй архів Garmin.'))+'</p></div>';
  else{
    let mo='',body='';
    list.slice(0,60).forEach(a=>{
      const m=a.date.slice(0,7);
      if(m!==mo){if(body)h+=body+'</div>';mo=m;
        h+='<div class="actmo">'+esc(new Date(a.date+'T00:00:00').toLocaleDateString(LOC(),{month:'long',year:'numeric'}))+'</div>';body='<div class="card actlist">'}
      const T=ACT[a.type]||ACT.other, main=a.dist?fnum(Math.round(a.dist*10)/10,1)+' '+tr('км'):actTime(a.dur);
      body+='<button class="actrow" onclick="actDetail(\''+safeId(a.id)+'\')"><span class="actic">'+esc(T.u)+'</span>'+
        '<span class="grow"><b>'+esc(a.type==='other'&&a.name?a.name:tr(T.n))+'</b><small>'+fmtD(a.date)+(a.dist?' · '+actTime(a.dur):'')+(a.source&&a.source!=='manual'?' · '+esc(a.source==='garmin'?'Garmin':a.source==='strava'?'Strava':a.source):'')+'</small></span>'+
        '<span class="num actmain">'+esc(main)+'</span></button>';
    });
    h+=body+'</div>';
  }
  return h;
}
/* One activity in full, and deleting it. */
function actDetail(id){
  const a=acts().find(x=>safeId(x.id)===id); if(!a)return;
  const T=ACT[a.type]||ACT.other, p=paceOf(a);
  const cell=(l,v)=>'<div><span class="tiny dim">'+esc(tr(l))+'</span><b class="num">'+esc(String(v))+'</b></div>';
  let g='';
  if(a.dist)g+=cell('Дистанція',fnum(Math.round(a.dist*100)/100,2)+' '+tr('км'));
  g+=cell('Час',actTime(a.dur));
  if(p)g+=cell('Темп',p);
  if(a.hr)g+=cell('Пульс',a.hr+' '+tr('уд/хв'));
  if(a.elev)g+=cell('Набір висоти',a.elev+' '+tr('м'));
  if(a.kcal)g+=cell('Ккал',a.kcal);
  if(a.load)g+=cell('Навантаження',a.load);
  sheet('<div class="emhead"><span class="actic big">'+esc(T.u)+'</span><div><h3>'+esc(a.type==='other'&&a.name?a.name:tr(T.n))+'</h3>'+
      '<span class="tiny dim">'+fmtD(a.date)+(a.t?' · '+esc(a.t):'')+(a.source==='garmin'?' · Garmin':a.source==='strava'?' · Strava':'')+'</span></div></div>'+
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
  const w=actWeek(1)[0], st=ST.sessions.filter(s=>s.date>=weekStart(today())&&(typeof sessionCounted!=='function'||sessionCounted(s))).length;
  const steps=dailyAvg('steps',7,today());
  const c=(l,v,u)=>'<div><span class="tiny dim">'+esc(tr(l))+'</span><b class="num">'+v+(u?'<i>'+esc(tr(u))+'</i>':'')+'</b></div>';
  return'<div class="sectitle">'+esc(tr('Цей тиждень'))+'</div><div class="card actgrid">'+
    c('Силових',st,'')+c('Кардіо',w.n,'')+c('Час кардіо',Math.round(w.dur/60*10)/10,'год')+
    (w.dist?c('Дистанція',Math.round(w.dist*10)/10,'км'):'')+(steps!=null?c('Кроків на день',Math.round(steps).toLocaleString(LOC()),''):'')+'</div>';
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
      '<b class="num" style="font-family:var(--font-display);font-size:22px">'+(Math.round(by[t].dist*10)/10||0)+'</b>'+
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
    a.ex.map(e=>'<div class="lrow tiny"><span class="grow">'+esc(e.n||'—')+'</span><span class="num muted">'+
      (e.s?e.s.map(x=>(x[1]?fnum(x[1],2)+'×':'')+x[0]).join(', '):e.sets+'×'+(e.top?fnum(e.top,2)+' кг':''))+'</span></div>').join('')+
    '</details>';
}

/* Recovery: a verdict for today in one line, each metric against the
   lifter's own month with its last two weeks drawn, what to do, and where
   the numbers come from and how to refresh them. */
const REC_N={sleep:'Сон',hrv:'HRV',rhr:'Пульс спокою',bb:'Body Battery'};
const REC_V={go:['ok','Можна тренуватись на повну','Показники в межах твоєї норми.'],
  careful:['warn','Тренуйся за планом, але без відмови','Один показник гірший за твою норму. Лиши 2–3 повтори в запасі на кожному сеті.'],
  easy:['bad','Краще легкий день','Кілька показників помітно гірші за норму. Зроби легке тренування на половину сетів або відпочинь.']};
function recSpark(arr,lvl){
  const v=arr.filter(x=>x!=null); if(v.length<3)return'';
  const mn=Math.min.apply(null,v),mx=Math.max.apply(null,v),W=64,H=22,n=arr.length;
  let d='',pen=false;
  arr.forEach((x,i)=>{if(x==null){pen=false;return}const X=(i/(n-1)*W).toFixed(1),Y=(mx===mn?H/2:H-2-(x-mn)/(mx-mn)*(H-4)).toFixed(1);d+=(pen?'L':'M')+X+' '+Y;pen=true});
  return'<svg class="recsp '+lvl+'" viewBox="0 0 64 22" width="64" height="22" aria-hidden="true"><path d="'+d+'" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
function recVal(m){
  if(m.k==='sleep')return Math.floor(m.v/60)+':'+String(m.v%60).padStart(2,'0');
  return String(m.v);
}
function recCmp(m){
  if(m.k==='sleep')return m.base!=null?tr('звично')+' '+Math.floor(m.base/60)+':'+String(m.base%60).padStart(2,'0'):'';
  if(m.base==null)return tr('мало даних для норми');
  const b=Math.round(m.base);
  if(m.k==='hrv'&&m.dev!=null)return tr('звично')+' '+b+' · '+(m.dev>=0?'+':'−')+Math.abs(Math.round(m.dev))+'%';
  if(m.k==='rhr'&&m.dev!=null)return tr('звично')+' '+b+' · '+(m.dev>=0?'+':'−')+Math.abs(Math.round(m.dev));
  return tr('звично')+' '+b;
}
function recoveryCard(){
  const R=recoveryRead(); if(!R)return'';
  const V=REC_V[R.verdict];
  const unit={sleep:'',hrv:'мс',rhr:'уд/хв',bb:''};
  let h='<div class="sectitle">'+esc(tr('Відновлення'))+'</div><div class="card rec">'+
    '<div class="recv '+V[0]+'"><i></i><div><b>'+esc(tr(V[1]))+'</b><span>'+esc(tr(V[2]))+'</span></div></div>';
  h+=R.metrics.map(m=>'<button class="recrow" onclick="recInfo(\''+m.k+'\')"><span class="grow"><span class="recn">'+esc(tr(REC_N[m.k]))+' <em>i</em></span>'+
      '<small class="'+(m.lvl==='bad'||m.lvl==='warn'?m.lvl:'')+'">'+esc(recCmp(m))+'</small></span>'+recSpark(m.series,m.lvl)+
      '<b class="num recval">'+recVal(m)+(unit[m.k]?'<i>'+esc(tr(unit[m.k]))+'</i>':'')+'</b></button>').join('');
  const tips=recTips(R);
  if(tips.length)h+='<div class="rectips"><span class="tiny dim">'+esc(tr('Що зробити'))+'</span>'+tips.map(t=>'<p>'+esc(tr(t))+'</p>').join('')+'</div>';
  h+='<div class="recsrc">'+icon('info',14)+'<span>'+esc(tr('Дані з годинника Garmin за'))+' '+fmtD(R.date)+(R.age>1?' · '+esc(tr('застарілі'))+' ('+R.age+' '+esc(tr('дн.'))+')':'')+(R.age>1?'. ':' · ')+
    esc(tr('Норма — твоє середнє за 30 днів. Оновлюються, коли імпортуєш новий архів.'))+'</span>'+
    '<button class="btn sm ghost" onclick="importFilesSheet()">'+esc(tr('Оновити'))+'</button></div>';
  return h+'</div>';
}
/* What to do, said once per problem, most important first. */
function recTips(R){
  const t=[], g=k=>R.metrics.find(m=>m.k===k);
  const sl=g('sleep'), hv=g('hrv'), rh=g('rhr'), bb=g('bb');
  if(sl&&sl.lvl!=='ok')t.push(sl.v<360?'Сон менше 6 годин — найсильніший удар по відновленню й силі. Сьогодні постав ціль 7–9 годин: ляж на годину раніше.':'Сну трохи замало. 7–9 годин — норма для того, хто тренується; додай хоча б 30–60 хвилин.');
  if(hv&&(hv.lvl==='bad'||hv.lvl==='warn'))t.push('HRV нижче твоєї норми: організм ще під навантаженням або стресом. Один такий день — не привід пропускати, але не йди до відмови.');
  if(rh&&(rh.lvl==='bad'||rh.lvl==='warn'))t.push('Пульс спокою вищий, ніж зазвичай. Так буває після важкого тижня, недосипу, алкоголю або на початку застуди. Пий воду, стеж за самопочуттям.');
  if(bb&&bb.lvl==='bad')t.push('Body Battery після сну низький: енергії на важке тренування мало. Почни з розминки й оціни самопочуття.');
  if(R.age>2)t.push('Дані старші за 2 дні — оцінка може не відповідати сьогоднішньому стану. Імпортуй свіжий архів Garmin.');
  if(!t.length)t.push('Усе в нормі. Тренуйся за планом.');
  return t.slice(0,3);
}
const REC_INFO={
  sleep:['Сон','Тривалість твого сну минулої ночі. Для того, хто тренується, норма — 7–9 годин. Саме уві сні відновлюються мʼязи й нервова система: менше 6 годин помітно знижує силу й апетит на правильну їжу.'],
  hrv:['HRV — варіабельність пульсу','Наскільки нерівно бʼється серце між ударами. Звучить дивно, але чим вище — тим краще: організм відпочиває добре. Порівнюй тільки зі своєю нормою: 34 мс у когось норма, у когось низько. Падіння на 10–20% від твого середнього означає, що тіло ще втомлене.'],
  rhr:['Пульс спокою','Скільки разів на хвилину бʼється серце, коли ти повністю спокійний (годинник міряє вночі). Якщо він на 5+ ударів вищий за твій звичний — це втома, недосип, алкоголь або початок хвороби.'],
  bb:['Body Battery','Оцінка Garmin від 0 до 100: скільки «заряду» в тебе після сну. Зростає уві сні й під час відпочинку, падає від стресу й навантажень. Нижче 25 зранку — мало енергії на важке тренування.']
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
