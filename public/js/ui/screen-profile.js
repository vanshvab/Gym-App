/* OVERHUMAN — screen: profile
   Account, bodyweight, history, data in and out.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   SCREEN: profile
   ============================================================ */
function viewMe(){
  const p=ST.profile,bw=p.bw[0];
  const total=ST.sessions.length, ton=sum(ST.sessions.map(s=>sessionStats(s).vol));
  let h='<div class="spread"><h2 style="font-size:22px">'+esc(p.name||'Профіль')+'</h2>'+
    '<button class="btn sm" onclick="profileSheet()">Редагувати</button></div>';

  h+='<div style="margin-top:14px">'+accountCard()+'</div>';
  h+='<div class="card" style="margin-top:14px"><div class="row" style="gap:22px">'+
    '<div><div class="tiny dim">Тренувань</div><b class="num" style="font-family:var(--font-display);font-size:22px">'+total+'</b></div>'+
    '<div><div class="tiny dim">Тоннаж</div><b class="num" style="font-family:var(--font-display);font-size:22px">'+Math.round(ton/1000)+' т</b></div>'+
    '<div><div class="tiny dim">Вага</div><b class="num" style="font-family:var(--font-display);font-size:22px">'+(bw?bw.kg+' кг':'—')+'</b></div>'+
    '<div><div class="tiny dim">Ціль</div><b style="font-family:var(--font-display);font-size:22px">'+({bulk:'Маса',cut:'Сушка',maintain:'Підтримка'}[p.goal]||'—')+'</b></div></div></div>';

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


  h+='<div class="sectitle" style="margin-top:18px">Історія</div>';
  if(!ST.sessions.length)h+='<p class="muted sm">Тренувань ще немає.</p>';
  ST.sessions.slice(0,15).forEach(s=>{
    const st=sessionStats(s);
    h+='<div class="card" style="margin-bottom:10px"><div class="spread"><b class="sm">'+esc(s.dayName||'Тренування')+'</b>'+
      '<span class="tiny dim">'+fmtD(s.date)+'</span></div>'+
      '<div class="row tiny muted" style="gap:16px;margin-top:6px">'+
      '<span>Час <b class="num">'+(s.durationMin||0)+' хв</b></span>'+
      '<span>Обʼєм <b class="num">'+st.vol+' кг</b></span>'+
      '<span>Сети <b class="num">'+st.sets+'</b></span></div>'+
      '<div class="tiny dim" style="margin-top:6px">'+s.entries.slice(0,3).map(e=>
        e.sets.filter(x=>!x.warm).length+' × '+esc(exName(e.exId))).join(' · ')+
        (s.entries.length>3?' · ще '+(s.entries.length-3):'')+'</div>'+
      '<button class="tiny" style="margin-top:8px;color:var(--bad)" onclick="delSession(\''+s.id+'\')">Видалити</button></div>';
  });

  h+='<div class="sectitle" style="margin-top:18px">Дані</div><div class="card">'+
    '<div class="row wrap"><button class="btn sm" onclick="importHevySheet()">Імпорт із Hevy</button>'+
    '<button class="btn sm" onclick="exportData()">Експорт резервної копії</button>'+
    '<button class="btn sm" onclick="importSheet()">Імпорт</button>'+
    '<button class="btn sm danger" onclick="wipe()">Очистити все</button></div>'+
    '<p class="tiny muted" style="margin:10px 0 0">Усі дані лежать лише в цьому браузері. Роби експорт перед зміною телефона.</p></div>';
  return h;
}
function logBW(){
  const v=+$('#bwin').value; if(!v){toast('Введи вагу');return}
  addBW(v);render();
}
function profileSheet(){
  const p=ST.profile;
  sheet('<h3>Профіль</h3>'+
    '<label class="field"><span>Імʼя</span><input type="text" id="p_n" value="'+esc(p.name)+'"></label>'+
    '<label class="field" style="margin-top:10px"><span>Ціль</span><select id="p_g">'+
    [['bulk','Маса'],['cut','Сушка'],['maintain','Підтримка']].map(([v,l])=>
      '<option value="'+v+'"'+(p.goal===v?' selected':'')+'>'+l+'</option>').join('')+'</select></label>'+
    '<label class="field" style="margin-top:10px"><span>Вуглеводи по днях тренувань</span><select id="p_cc">'+
    [['on','Переносити'],['off','Однаково щодня']].map(function(o){return '<option value="'+o[0]+'"'+((ST.settings.cycleCarbs===false?'off':'on')===o[0]?' selected':'')+'>'+o[1]+'</option>'}).join('')+'</select></label>'+
    '<label class="field" style="margin-top:10px"><span>Мова · Language</span><select id="p_l">'+
    [['uk','Українська'],['en','English']].map(function(o){return '<option value="'+o[0]+'"'+(LANGUAGE()===o[0]?' selected':'')+'>'+o[1]+'</option>'}).join('')+'</select></label>'+
    '<label class="field" style="margin-top:10px"><span>Відпочинок за замовчуванням, сек</span>'+
    '<input type="number" id="p_r" value="'+ST.settings.rest+'"></label>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="saveProfile()">Зберегти</button>');
}
function saveProfile(){
  ST.profile.name=$('#p_n').value.trim();
  ST.profile.goal=$('#p_g').value;
  ST.settings.rest=+$('#p_r').value||150;
  ST.settings.lang=$('#p_l').value;
  ST.settings.cycleCarbs=$('#p_cc').value==='on';
  document.documentElement.lang=ST.settings.lang;
  save();closeSheet();render();
}
function delSession(id){
  confirmSheet('Видалити тренування?','Запис зникне з історії та зі статистики.','Видалити',function(){
    ST.sessions=ST.sessions.filter(s=>s.id!==id);save();render();
  });
}

/* ---------- data ---------- */
function exportData(){
  const blob=new Blob([JSON.stringify(ST,null,2)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download='overhuman-'+today()+'.json';
  document.body.appendChild(a);a.click();a.remove();
  toast('Файл збережено');
}
function importSheet(){
  sheet('<h3>Імпорт</h3><p class="muted sm">Вибери файл резервної копії. Поточні дані буде замінено.</p>'+
    '<input type="file" accept="application/json" id="imf" style="margin-top:12px" onchange="doImport(this)">');
}
function doImport(inp){
  const f=inp.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=()=>{try{
    const o=JSON.parse(r.result); if(!o.profile)throw 0;
    ST=Object.assign(blank(),o);save();closeSheet();NAV=[];toast('Дані відновлено');render();
  }catch(e){toast('Файл не читається')}};
  r.readAsText(f);
}
function wipe(){
  confirmSheet('Очистити все?','Буде стерто всі тренування, їжу й налаштування. Дію не відмінити.','Стерти все',function(){
    ST=blank();save();NAV=[];TAB='train';render();
  });
}
