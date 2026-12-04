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

/* ---------- screen ---------- */
function viewActs(){
  const list=acts();
  let h='<button class="backlink" onclick="back()">‹ Назад</button>'+
    '<div class="spread" style="margin:12px 0"><h2 class="ptitle">Активності</h2>'+
    '<button class="btn sm primary" onclick="actSheet()">+ Записати</button></div>';

  const w=actWeek(1)[0], sess=ST.sessions.filter(s=>s.date>=weekStart(today())).length;
  h+='<div class="card"><div class="row" style="gap:20px">'+
    '<div><div class="tiny dim">Цього тижня</div><b class="num" style="font-family:var(--font-display);font-size:22px">'+(w.n+sess)+'</b></div>'+
    '<div><div class="tiny dim">Час</div><b class="num" style="font-family:var(--font-display);font-size:22px">'+Math.round(w.dur/60*10)/10+' год</b></div>'+
    '<div><div class="tiny dim">Дистанція</div><b class="num" style="font-family:var(--font-display);font-size:22px">'+Math.round(w.dist*10)/10+' км</b></div></div></div>';

  h+=recoveryCard();
  h+=triCard();

  h+='<div class="sectitle">Історія</div>';
  if(!list.length)h+='<div class="empty"><b>Поки нічого</b>'+
    '<p class="sm">Силові тренування пишуться на вкладці Тренування. Тут — усе інше: біг, плавання, вело, гори.</p></div>';
  list.slice(0,40).forEach(a=>{
    const p=paceOf(a), T=ACT[a.type]||ACT.other;
    h+='<div class="card" style="margin-bottom:10px"><div class="spread">'+
      '<div class="grow"><b class="sm">'+(a.type==='other'&&a.name?esc(a.name):T.n)+'</b>'+
      '<div class="tiny dim">'+fmtD(a.date)+(a.t?' · '+a.t:'')+(a.source==='strava'?' · Strava':'')+(a.source==='garmin'?' · Garmin':'')+'</div></div>'+
      delBtn('Видалити активність?','Запис зникне з історії.',()=>{rmAct(a.id);render()})+'</div>'+
      '<div class="row tiny muted wrap" style="gap:16px;margin-top:8px">'+
      (a.dist?'<span>Дистанція <b class="num">'+a.dist+' км</b></span>':'')+
      '<span>Час <b class="num">'+actTime(a.dur)+'</b></span>'+
      (p?'<span>Темп <b class="num">'+p+'</b></span>':'')+
      (a.elev?'<span>Набір <b class="num">'+a.elev+' м</b></span>':'')+
      (a.hr?'<span>Пульс <b class="num">'+a.hr+'</b></span>':'')+
      (a.kcal?'<span>Ккал <b class="num">'+a.kcal+'</b></span>':'')+
      (a.load?'<span>Навантаження <b class="num">'+a.load+'</b></span>':'')+'</div>'+
      (a.ex&&a.ex.length?actExHtml(a):'')+
      (a.note?'<p class="tiny dim" style="margin:7px 0 0">'+esc(a.note)+'</p>':'')+'</div>';
  });
  return h;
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

/* What the watch said about recovery: the newest night and day, against
   the week before it. Shown only when there is something to show. */
function recoveryCard(){
  const sl=dailyLast('sleep'); if(!sl&&!dailyLast('hrv')&&!dailyLast('rhr'))return'';
  const tile=(label,val,unit,sub)=>'<div><div class="tiny dim">'+label+'</div>'+
    '<b class="num" style="font-family:var(--font-display);font-size:22px">'+val+'</b>'+(unit?'<span class="tiny dim"> '+unit+'</span>':'')+
    (sub?'<div class="tiny dim num">'+sub+'</div>':'')+'</div>';
  const wk='7 дн: ', cells=[];
  if(sl){const m=sl.v.total;cells.push(tile('Сон',Math.floor(m/60)+':'+String(m%60).padStart(2,'0'),'',
    (sl.v.score!=null?'оцінка '+sl.v.score:'')))}
  const hrv=dailyLast('hrv');
  if(hrv){const a=dailyAvg('hrv',7,hrv.date);cells.push(tile('HRV',hrv.v,'мс',a!=null?wk+a:''))}
  const rhr=dailyLast('rhr');
  if(rhr){const a=dailyAvg('rhr',7,rhr.date);cells.push(tile('Пульс спокою',rhr.v,'уд/хв',a!=null?wk+a:''))}
  const bb=dailyLast('bb');
  if(bb&&bb.v.wake!=null)cells.push(tile('Body Battery',bb.v.wake,'','після сну'));
  const rd=dailyLast('ready');
  if(rd)cells.push(tile('Готовність',rd.v,'/ 100',''));
  const last=[sl,hrv,rhr].filter(Boolean).map(x=>x.date).sort().pop();
  return'<div class="sectitle">Відновлення</div><div class="card">'+
    '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px">'+cells.join('')+'</div>'+
    '<p class="tiny muted" style="margin:12px 0 0">Останні дані: '+fmtD(last)+'</p></div>';
}

/* Minutes as a clock: 42:30 under an hour, 2:39:00 from an hour up. A
   two-hour ride read "120:00", which looks like minutes and seconds. */
function actTime(min){
  const sec=Math.round((+min||0)*60);
  if(sec<3600)return fmtDur(sec);
  const h=Math.floor(sec/3600), m=Math.floor(sec%3600/60), s=sec%60;
  return h+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
}
