/* OVERHUMAN — screen: profile
   Account, bodyweight, history, data in and out.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   SCREEN: profile
   ============================================================ */
function viewMe(){
  const p=ST.profile,bw=p.bw[0];
  const total=ST.sessions.length, st28=stimIn(addDays(today(),-27),addDays(today(),1));
  const big='font-family:var(--font-display);font-size:22px';
  let h='<div class="spread"><h2 style="font-size:22px">'+esc(p.name||'Профіль')+'</h2>'+
    '<button class="btn sm" onclick="profileSheet()">Редагувати</button></div>';

  h+='<div style="margin-top:14px">'+accountCard()+'</div>';
  h+='<div class="card" style="margin-top:14px"><div class="row" style="gap:22px">'+
    '<div><div class="tiny dim">Тренувань</div><b class="num" style="'+big+'">'+total+'</b></div>'+
    '<div><div class="tiny dim">Стим. повт. · 28 днів</div><b class="num" style="'+big+'">'+st28.stim+'</b></div>'+
    '<div><div class="tiny dim">Вага</div><b class="num" style="'+big+'">'+(bw?bw.kg+' кг':'—')+'</b></div></div></div>';

  const bwp=p.bw.slice(0,30).reverse();
  h+='<div class="sectitle" style="margin-top:18px">Вага тіла</div><div class="card">'+
    '<div class="row"><input type="number" step="0.1" id="bwin" placeholder="'+(bw?bw.kg:'84.0')+'" class="grow">'+
    '<button class="btn primary" onclick="logBW()">Записати</button></div>';
  if(bwp.length>1)h+='<div class="chartbox" style="margin-top:12px">'+
    lineChart(bwp.map(b=>({l:fmtD(b.date),v:b.kg})),{label:'Вага тіла'})+'</div>';
  const bt=bwTrend(14);
  if(bt)h+='<p class="tiny muted" style="margin:8px 0 0">За 2 тижні: <b class="num" style="color:'+(bt.delta<0?'var(--cool)':'var(--signal)')+'">'+
    (bt.delta>0?'+':'')+bt.delta.toFixed(1)+' кг</b> · '+(bt.delta/2>0?'+':'')+(bt.delta/2).toFixed(2)+' кг/тиждень</p>';
  h+='</div>';

  h+=settingsCard()+integrationsCard()+landmarksCard();

  h+='<div class="sectitle" style="margin-top:18px">Історія</div>';
  if(!ST.sessions.length)h+='<p class="muted sm">Тренувань ще немає.</p>';
  ST.sessions.slice(0,15).forEach(s=>{
    const st=sessionStats(s);
    h+='<div class="card" style="margin-bottom:10px"><div class="spread"><b class="sm">'+esc(s.dayName||'Тренування')+'</b>'+
      '<span class="tiny dim">'+fmtD(s.date)+'</span></div>'+
      '<div class="row tiny muted" style="gap:16px;margin-top:6px">'+
      '<span>Час <b class="num">'+(s.durationMin||0)+' хв</b></span>'+
      '<span>Сети <b class="num">'+st.sets+'</b></span>'+
      '<span>Стим. повт. <b class="num">'+st.stim+'</b></span></div>'+
      '<div class="tiny dim" style="margin-top:6px">'+s.entries.slice(0,3).map(e=>
        e.sets.filter(x=>!x.warm).length+' × '+esc(exTitle(e.exId))).join(' · ')+
        (s.entries.length>3?' · ще '+(s.entries.length-3):'')+'</div>'+
      ((s.place||s.note)?'<div class="tiny muted" style="margin-top:6px">'+(s.place?esc(s.place):'')+(s.place&&s.note?' · ':'')+(s.note?esc(s.note):'')+'</div>':'')+
      (s.photo?'<img class="histphoto" data-photo="'+esc(s.photo)+'" alt="Фото тренування">':'')+
      '<button class="tiny" style="margin-top:8px;color:var(--bad)" onclick="delSession(\''+s.id+'\')">Видалити</button></div>';
  });

  h+='<div class="sectitle" style="margin-top:18px">Дані</div><div class="card">'+
    '<div class="row wrap"><button class="btn sm" onclick="exportData()">Експорт резервної копії</button>'+
    '<button class="btn sm" onclick="importSheet()">Імпорт</button>'+
    '<button class="btn sm danger" onclick="wipe()">Очистити все</button></div>'+
    '<p class="tiny muted" style="margin:10px 0 0">Усі дані лежать лише в цьому браузері. Роби експорт перед зміною телефона.</p></div>';
  return h;
}
/* Everything the first run does not ask about lives here. */
function pillRow(label,opts,cur,fn){
  return'<div class="lrow" style="flex-wrap:wrap"><span class="grow sm">'+label+'</span><div class="row wrap">'+
    opts.map(o=>'<button class="pill '+(cur===o[0]?'acc':'')+'" onclick="'+fn+'(\''+o[0]+'\')">'+o[1]+'</button>').join('')+'</div></div>';
}
function settingsCard(){
  return'<div class="sectitle" style="margin-top:18px">Налаштування</div><div class="card">'+
    pillRow('Ціль',[['bulk','Маса'],['cut','Сушка'],['maintain','Підтримка']],ST.profile.goal,'setGoal')+
    pillRow('Тема',[['','Як у системі'],['dark','Темна'],['light','Світла']],ST.settings.theme||'','setTheme')+
    pillRow('Мова · Language',[['uk','Українська'],['en','English']],LANGUAGE(),'setLang')+
    '<div class="lrow"><span class="grow sm">Одиниці</span><span class="pill acc">кг</span>'+
    '<span class="tiny dim">фунти — пізніше</span></div></div>';
}
function setGoal(g){ST.profile.goal=g;save();render()}
function setTheme(t){ST.settings.theme=t;save();applyTheme();render()}
function integrationsCard(){
  const n=ST.sessions.filter(s=>s.imp||s.hevy).length;
  const w=(ST.profile.bw||[]).filter(b=>b.src).length;
  const fd={}; ST.food.log.forEach(x=>{if(x.src)fd[x.date]=1});
  const f=Object.keys(fd).length, excl=excludedDays().length;
  const bits=[];
  if(n)bits.push('тренувань: '+n); if(w)bits.push('днів ваги: '+w); if(f)bits.push('днів їжі: '+f);
  const soon=name=>'<div class="lrow"><div class="grow"><span class="nm sm">'+name+'</span>'+
    '<div class="tiny dim">Пряме підключення ще не працює. Файл експорту — через імпорт вище</div></div><span class="pill">скоро</span></div>';
  /* One way in for every app and every file. Which file is which is the
     import's job to work out, not the lifter's to know in advance. */
  return'<div class="sectitle" style="margin-top:18px">Інтеграції</div><div class="card">'+
    '<div class="lrow"><div class="grow"><span class="nm sm">Імпорт з інших застосунків</span>'+
    '<div class="tiny dim">'+(bits.length?'Перенесено — '+bits.join(', '):'Hevy, MacroFactor і будь-який інший файл CSV: тренування, вага, заміри, їжа')+'</div></div>'+
    '<button class="btn sm" onclick="importFilesSheet()">Обрати файли</button></div>'+
    (bits.length||(ST.imports||[]).length?'<div class="lrow"><div class="grow"><span class="nm sm">Що звідки</span>'+
      '<div class="tiny dim">Яке джерело які дати покриває, де прогалини'+(excl?' · неповних днів їжі: '+excl:'')+'</div></div>'+
      '<button class="btn sm" onclick="coverageSheet()">Показати</button></div>':'')+
    soon('Strava')+soon('Garmin')+'</div>';
}
/* The lifter's own ceilings, where a block has found them. */
function landmarksCard(){
  const own=ST.profile.lm||{}, ks=Object.keys(own).filter(k=>MUS[k]);
  if(!ks.length)return'';
  const G={bulk:'Маса',cut:'Сушка',maintain:'Підтримка'};
  return'<div class="sectitle" style="margin-top:18px">Мої межі</div><div class="card">'+
    '<p class="tiny muted" style="margin:0 0 6px">MRV, знайдений на твоїх тренуваннях: обʼєм, після якого двічі поспіль не вдалось повторити повтори. '+
    'Діє лише для тієї цілі, за якої знайдений.</p>'+
    ks.map(k=>'<div class="lrow"><div class="grow"><span class="nm sm">'+mn(k)+'</span>'+
      '<div class="tiny dim">'+fmtD(own[k].date)+' · '+esc(own[k].meso||'')+' · '+(G[own[k].goal]||'')+'</div></div>'+
      '<b class="num sm">'+own[k].mrv+' сетів</b>'+
      '<button class="tiny" style="color:var(--bad)" onclick="dropLandmark(\''+k+'\')">✕</button></div>').join('')+'</div>';
}
function dropLandmark(k){if(ST.profile.lm)delete ST.profile.lm[k];save();render()}
function logBW(){
  const v=+$('#bwin').value; if(!v){toast('Введи вагу');return}
  addBW(v);render();
}
function profileSheet(){
  const p=ST.profile;
  sheet('<h3>Профіль</h3>'+
    '<label class="field"><span>Імʼя</span><input type="text" id="p_n" value="'+esc(p.name)+'"></label>'+
    '<label class="field" style="margin-top:10px"><span>Вуглеводи по днях тренувань</span><select id="p_cc">'+
    [['on','Переносити'],['off','Однаково щодня']].map(function(o){return '<option value="'+o[0]+'"'+((ST.settings.cycleCarbs===false?'off':'on')===o[0]?' selected':'')+'>'+o[1]+'</option>'}).join('')+'</select></label>'+
    /* Was a number box labelled "seconds", which asked a person to do
       arithmetic to answer a question they think about in minutes. */
    /* Three ways of saying the same thing, with what each one means written
       under it — a setting that changes what a screen asks for, offered with
       no explanation, is a setting nobody will touch. */
    '<div class="sectitle" style="margin:16px 0 6px">Як питати про зусилля</div>'+
    Object.keys(EFFORT_SCALES).map(function(k){
      const on=effortScale()===k;
      return'<button class="lrow" style="width:100%;text-align:left;align-items:flex-start" onclick="setEffort(\''+k+'\')">'+
        '<span class="grow"><span class="nm sm">'+EFFORT_SCALES[k].n+'</span>'+
        '<span class="tiny dim" style="display:block;margin-top:2px">'+EFFORT_SCALES[k].d+'</span></span>'+
        (on?'<span class="tiny" style="color:var(--ok);flex:none;margin-left:8px">✓</span>':'')+'</button>';
    }).join('')+
    '<div class="sectitle" style="margin:16px 0 4px">Відпочинок за замовчуванням</div>'+
    wheelHTML('p_rest',REST_STEPS,ST.settings.rest||150,'Відпочинок за замовчуванням')+
    '<button class="btn block primary" style="margin-top:14px" onclick="saveProfile()">Зберегти</button>');
  wheelInit('p_rest');
}
/* Saved at once, not on "Save": the explanation under each option describes
   what the logger will ask for, and the point of tapping one is to see the
   choice take. */
function setEffort(k){
  ST.settings.effort=EFFORT_SCALES[k]?k:'rir';
  save();profileSheet();render();
}
function saveProfile(){
  ST.profile.name=$('#p_n').value.trim();
  ST.settings.rest=wheelVal('p_rest')||150;
  ST.settings.cycleCarbs=$('#p_cc').value==='on';
  save();closeSheet();render();
}
function delSession(id){
  confirmSheet('Видалити тренування?','Запис зникне з історії та зі статистики.','Видалити',function(){
    const gone=ST.sessions.find(s=>s.id===id);
    if(gone&&gone.photo)photoDel(gone.photo);
    ST.sessions=ST.sessions.filter(s=>s.id!==id);save();render();
  });
}

/* ---------- data ---------- */
/* The backup is ST and only ST. Cycle and wellbeing live under their own key
   and are not in it — not by a filter here, which the next person would have
   to remember, but because they were never in the object being serialised.
   SECURITY.md explains why a file on disk is already off the device. */
function exportData(){
  const blob=new Blob([JSON.stringify(ST,null,2)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download='overhuman-'+today()+'.json';
  document.body.appendChild(a);a.click();a.remove();
  toast('Файл збережено');
}
function importSheet(){
  sheet('<h3>Імпорт</h3><p class="muted sm">Вибери файл резервної копії. Поточні дані буде замінено.</p>'+
    '<input type="file" accept="application/json" id="imf" '+
      'style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none" onchange="doImport(this)">'+
    '<button class="btn block primary" style="margin-top:16px" onclick="var i=$(\'#imf\');if(i)i.click()">Обрати файл</button>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="closeSheet()">Скасувати</button>');
}
function doImport(inp){
  const f=inp.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=()=>{try{
    const o=JSON.parse(r.result); if(!o.profile)throw 0;
    ST=Object.assign(blank(),o);ST.mesos.forEach(function(m){delete m.viewWeek});
    save();closeSheet();VW=null;NAV=[];applyTheme();toast('Дані відновлено');render();
  }catch(e){toast('Файл не читається')}};
  r.readAsText(f);
}
/* "Clear everything" has to mean everything. The intimate store is separate so
   that it does not travel by accident — but separate must not turn into left
   behind: a person who wipes the app and finds their period dates still on the
   device has been told a lie by the button. */
function wipe(){
  confirmSheet('Очистити все?','Буде стерто всі тренування, їжу, налаштування й усі записи про цикл і самопочуття. Дію не відмінити.','Стерти все',function(){
    ST=blank();save();wipePrivate();VW=null;MB=null;NAV=[];TAB='train';applyTheme();render();
  });
}
