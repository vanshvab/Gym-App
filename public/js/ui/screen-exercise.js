/* OVERHUMAN — screen: exercise
   Charts, records, history for one movement.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   SCREEN: exercise detail
   ============================================================ */
let EXMETRIC='e1rm';
function viewEx(p){
  const ex=exById(p.id); if(!ex)return'<p>Вправу не знайдено</p>';
  const t=exTrend(p.id,20), P=prs(p.id);
  /* Tonnage stays here and only here: within one movement it follows work
     capacity from session to session. Stimulating reps sit beside it. */
  const metrics={e1rm:['Орієнтовний 1ПМ',x=>x.e1rm],w:['Найбільша вага',x=>x.w],stim:['Стимулюючі повтори',x=>x.stim],vol:['Обʼєм за сесію',x=>x.vol]};
  const pts=t.filter(x=>metrics[EXMETRIC][1](x)>0).map(x=>({l:fmtD(x.date),v:Math.round(metrics[EXMETRIC][1](x))}));

  let h='<button class="btn sm ghost" onclick="back()">‹ Назад</button>';
  h+='<h2 style="font-size:24px;margin:12px 0 4px">'+esc(ex.name)+'</h2>';
  h+='<p class="tiny muted">Цільові: '+ex.pri.map(mn).join(', ')+(ex.sec.length?' · Допоміжні: '+ex.sec.map(mn).join(', '):'')+'</p>';
  if(ex.len===2)h+='<p class="tiny muted" style="margin-top:6px">Навантажує мʼяз у розтягнутому положенні — у дослідженні це дало більше росту, ніж та сама вправа в короткому.</p>';
  else if(ex.len===1)h+='<p class="tiny muted" style="margin-top:6px">Найважча точка руху — там, де мʼяз розтягнутий. Перевага за геометрією; прямого порівняння в дослідженнях немає.</p>';

  h+='<div class="card" style="margin-top:14px"><div class="row wrap tiny" style="margin-bottom:8px">'+
     Object.keys(metrics).map(k=>'<button class="pill '+(EXMETRIC===k?'acc':'')+'" onclick="EXMETRIC=\''+k+'\';render()">'+metrics[k][0]+'</button>').join('')+'</div>'+
     '<div class="chartbox">'+lineChart(pts,{label:metrics[EXMETRIC][0]})+'</div></div>';

  h+='<div class="sectitle" style="margin-top:18px">Рекорди</div><div class="card">'+
     prRow('Найбільша вага',P.hw?P.hw+' кг':'—',P.hwD)+
     prRow('Найкращий 1ПМ',P.b1?P.b1.toFixed(1)+' кг':'—',P.b1D)+
     prRow('Найкращий сет',P.bsv?P.bsvS:'—','')+
     prRow('Найбільший обʼєм за сесію',P.bses?Math.round(P.bses)+' кг':'—',P.bsesD)+'</div>';

  const reps=Object.keys(P.byReps).map(Number).sort((a,b)=>a-b);
  if(reps.length){
    h+='<div class="sectitle" style="margin-top:18px">Рекорд на кількість повторів</div><div class="card">'+
      reps.map(r=>'<div class="lrow"><span class="grow num sm">'+r+' повт.</span><b class="num sm">'+P.byReps[r]+' кг</b></div>').join('')+'</div>';
  }

  h+='<div class="sectitle" style="margin-top:18px">Історія</div>';
  const hist=ST.sessions.filter(s=>s.entries.some(e=>e.exId===p.id)).slice(0,12);
  if(!hist.length)h+='<p class="muted sm">Ще не виконувалась.</p>';
  hist.forEach(s=>{
    const en=s.entries.find(e=>e.exId===p.id);
    h+='<div class="card" style="margin-bottom:10px"><div class="spread"><b class="sm">'+fmtD(s.date)+'</b>'+
      '<span class="tiny dim">'+esc(s.dayName||'')+'</span></div>'+
      '<div class="tiny muted" style="margin-top:6px">'+en.sets.map(x=>
        (x.warm?'<span class="dim">W </span>':'')+x.w+'×'+x.reps+(x.fail?' <span style="color:var(--bad)">ДО ВІДМ.</span>':(x.rir!==''&&x.rir!=null?' <span class="dim">@'+(x.rir>=5?'5+':x.rir)+'</span>':''))
      ).join(' · ')+'</div></div>';
  });
  return h;
}
function prRow(l,v,d){
  return'<div class="lrow"><span class="grow sm">'+l+'</span><div style="text-align:right"><b class="num sm" style="color:var(--signal)">'+v+'</b>'+
    (d?'<div class="tiny dim">'+fmtD(d)+'</div>':'')+'</div></div>';
}

/* ============================================================
   SCREEN: exercise list + custom
   ============================================================ */
function viewExList(){
  let h='<button class="btn sm ghost" onclick="back()">‹ Назад</button>'+
    '<div class="spread" style="margin:12px 0"><h2 style="font-size:22px">Вправи</h2>'+
    '<button class="btn sm primary" onclick="newExSheet()">+ Своя</button></div>'+
    '<input type="text" id="exq" placeholder="Пошук" oninput="render()" value="'+esc(window.__exq||'')+'">';
  const q=(window.__exq||'').toLowerCase();
  const list=allEx().filter(e=>!q||e.name.toLowerCase().includes(q)||e.pri.some(k=>mn(k).toLowerCase().includes(q)));
  const by={};
  list.forEach(e=>{const k=e.pri[0];(by[k]=by[k]||[]).push(e)});
  Object.keys(by).forEach(k=>{
    h+='<div class="sectitle" style="margin-top:16px">'+mn(k)+'</div><div class="card">'+
      by[k].map(e=>'<div class="lrow"><button class="grow" style="text-align:left" onclick="go(\'ex\',{id:\''+e.id+'\'})">'+
      '<span class="nm sm">'+esc(e.name)+'</span><div class="tiny dim">'+e.eq+'</div></button>'+
      (e.custom?'<button class="tiny" style="color:var(--bad)" onclick="delEx(\''+e.id+'\')">Видалити</button>':'')+'</div>').join('')+'</div>';
  });
  return h;
}
function newExSheet(){
  sheet('<h3>Своя вправа</h3>'+
    '<label class="field"><span>Назва</span><input type="text" id="nx_name" placeholder="Напр.: Neck Harness Extension"></label>'+
    '<label class="field" style="margin-top:10px"><span>Цільовий м’яз</span><select id="nx_pri">'+
      Object.keys(MUS).map(k=>'<option value="'+k+'">'+mn(k)+'</option>').join('')+'</select></label>'+
    '<label class="field" style="margin-top:10px"><span>Допоміжний (не обовʼязково)</span><select id="nx_sec">'+
      '<option value="">—</option>'+Object.keys(MUS).map(k=>'<option value="'+k+'">'+mn(k)+'</option>').join('')+'</select></label>'+
    '<label class="field" style="margin-top:10px"><span>Обладнання</span><select id="nx_eq">'+
      ['barbell','dumbbell','machine','cable','bodyweight','plate','other'].map(v=>'<option>'+v+'</option>').join('')+'</select></label>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="saveNewEx()">Створити</button>');
}
function saveNewEx(){
  const n=$('#nx_name').value.trim(); if(!n){toast('Введи назву');return}
  const sec=$('#nx_sec').value;
  ST.customEx.push({id:'u_'+uid(),name:n,pri:[$('#nx_pri').value],sec:sec?[sec]:[],
    eq:$('#nx_eq').value,t:'isolation',custom:true,len:0});
  save();closeSheet();toast('Вправу створено');render();
}
function delEx(id){
  confirmSheet('Видалити вправу?','Історія тренувань залишиться, але вправа зникне зі списку.','Видалити',function(){
    ST.customEx=ST.customEx.filter(e=>e.id!==id);save();render();
  });
}
function pickExercise(cb){
  window.__pick=cb;
  const list=allEx();
  sheet('<h3>Вибрати вправу</h3><input type="text" id="pq" placeholder="Пошук" oninput="filterPick()">'+
    '<div id="plist" style="margin-top:10px">'+list.map(e=>
      '<div class="lrow" data-n="'+esc(e.name.toLowerCase())+'"><button class="grow" style="text-align:left" onclick="window.__pick(\''+e.id+'\')">'+
      '<span class="nm sm">'+esc(e.name)+'</span><div class="tiny dim">'+e.pri.map(mn).join(', ')+'</div></button></div>').join('')+'</div>');
}
function filterPick(){
  const q=$('#pq').value.toLowerCase();
  Array.prototype.forEach.call($('#plist').children,el=>{el.hidden=!!q&&!el.dataset.n.includes(q)});
}
