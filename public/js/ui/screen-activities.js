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
      '<input type="number" inputmode="decimal" id="a_'+k+'" step="'+(k==='dist'?'0.01':'1')+'"></label>').join('')+
    '<label class="field" style="margin-top:10px"><span>Нотатка</span><input type="text" id="a_note" placeholder="Myrkdalen, свіжий сніг"></label>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="saveAct()">Зберегти</button>');
}
function saveAct(){
  const a={type:ACTTYPE,date:$('#a_d').value||today(),note:($('#a_note').value||'').trim()};
  ACT[ACTTYPE].f.forEach(k=>{const el=$('#a_'+k);if(el&&el.value!=='')a[k]=parseFloat(el.value)});
  if(!a.dur){toast('Вкажи тривалість');return}
  addAct(a); closeSheet(); toast('Активність записана'); render();
}

/* ---------- screen ---------- */
function viewActs(){
  const list=acts();
  let h='<button class="btn sm ghost" onclick="back()">‹ Назад</button>'+
    '<div class="spread" style="margin:12px 0"><h2 style="font-size:22px">Активності</h2>'+
    '<button class="btn sm primary" onclick="actSheet()">+ Записати</button></div>';

  const w=actWeek(1)[0], sess=ST.sessions.filter(s=>s.date>=weekStart(today())).length;
  h+='<div class="card"><div class="row" style="gap:20px">'+
    '<div><div class="tiny dim">Цього тижня</div><b class="num" style="font-family:var(--font-display);font-size:22px">'+(w.n+sess)+'</b></div>'+
    '<div><div class="tiny dim">Час</div><b class="num" style="font-family:var(--font-display);font-size:22px">'+Math.round(w.dur/60*10)/10+' год</b></div>'+
    '<div><div class="tiny dim">Дистанція</div><b class="num" style="font-family:var(--font-display);font-size:22px">'+Math.round(w.dist*10)/10+' км</b></div></div></div>';

  h+=triCard();

  h+='<div class="sectitle" style="margin-top:20px">Історія</div>';
  if(!list.length)h+='<div class="empty"><b>Поки нічого</b>'+
    '<p class="sm">Силові тренування пишуться на вкладці Тренування. Тут — усе інше: біг, плавання, вело, гори.</p></div>';
  list.slice(0,40).forEach(a=>{
    const p=paceOf(a);
    h+='<div class="card" style="margin-bottom:10px"><div class="spread">'+
      '<div class="grow"><b class="sm">'+ACT[a.type].n+'</b>'+
      '<div class="tiny dim">'+fmtD(a.date)+(a.source==='strava'?' · Strava':'')+'</div></div>'+
      '<button class="tiny" style="color:var(--bad)" onclick="rmAct(\''+a.id+'\')">✕</button></div>'+
      '<div class="row tiny muted wrap" style="gap:16px;margin-top:8px">'+
      (a.dist?'<span>Дистанція <b class="num">'+a.dist+' км</b></span>':'')+
      '<span>Час <b class="num">'+fmtDur((a.dur||0)*60)+'</b></span>'+
      (p?'<span>Темп <b class="num">'+p+'</b></span>':'')+
      (a.elev?'<span>Набір <b class="num">'+a.elev+' м</b></span>':'')+
      (a.hr?'<span>Пульс <b class="num">'+a.hr+'</b></span>':'')+'</div>'+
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
  let h='<div class="sectitle" style="margin-top:20px">Тріатлон · 90 днів</div><div class="card">'+
    '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">'+
    TRI.map(t=>'<div><div class="tiny dim">'+names[t]+'</div>'+
      '<b class="num" style="font-family:var(--font-display);font-size:19px">'+(Math.round(by[t].dist*10)/10||0)+'</b>'+
      '<span class="tiny dim"> км</span><div class="tiny dim num">'+by[t].n+' разів</div></div>').join('')+'</div>';
  h+='<p class="tiny muted" style="margin:12px 0 0">'+
    (missing.length?'Не закрито: '+missing.map(t=>names[t]).join(', ')+'. Тріатлон рахується, коли є всі три.'
     :'Усі три дисципліни закриті за 90 днів.')+'</p>';
  return h+'</div>';
}
