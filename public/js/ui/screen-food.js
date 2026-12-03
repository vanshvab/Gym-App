/* OVERHUMAN — screen: food
   Day log, weekly grid, insights, habits.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   Food tab — day log, weekly grid, insights, habits
   ============================================================ */
let WGMODE='consumed';

function viewFood(){
  const d=FDAY||today(), t=dayTotals(d), g=dayTargets(d);
  let h='<div class="spread"><div><h2 style="font-size:22px">Харчування</h2>'+
    '<div class="tiny muted">'+(d===today()?'Сьогодні':fmtD(d))+'</div></div>'+
    '<div class="row"><button class="iconbtn" onclick="shiftDay(-1)">‹</button>'+
    '<button class="iconbtn" onclick="shiftDay(1)">›</button></div></div>';

  if(checkInDue()&&expenditure(14))
    h+='<button class="card" style="margin-top:14px;width:100%;text-align:left;border-color:var(--accent)" onclick="checkInSheet()">'+
       '<div class="spread"><div><b class="sm">Час чек-іну</b>'+
       '<div class="tiny muted" style="margin-top:3px">Перерахую цілі з витрат за 14 днів</div></div>'+
       '<span class="pill acc">Відкрити</span></div></button>';

  h+=dayCard(t,g);

  h+='<div class="row" style="margin-top:12px"><button class="btn primary grow" onclick="addFoodSheet()">+ Додати їжу</button>'+
     '<button class="btn" onclick="quickAddSheet()">Швидко</button>'+
     '<button class="btn" onclick="goalsSheet()">Цілі</button></div>';

  h+=dayItems(d);
  h+=weeklyGrid();
  h+=insights();
  h+=habits();
  return h;
}

function dayCard(t,g){
  const left=g.kcal-t.kcal, pct=Math.min(100,t.kcal/(g.kcal||1)*100);
  let h='<div class="card" style="margin-top:14px"><div class="spread">'+
    '<div class="readout"><b class="num">'+t.kcal+'</b><span>з '+g.kcal+' ккал</span></div>'+
    '<span class="pill '+(left<0?'bad':'ok')+'">'+(left<0?'+'+(-left)+' понад':left+' лишилось')+'</span></div>'+
    '<div class="mtrack" style="margin-top:10px"><div class="mfill" style="width:'+pct+'%;background:'+(left<0?'var(--bad)':'var(--accent)')+'"></div></div>';
  [['Б','p',g.p,'var(--accent)'],['В','c',g.c,'var(--cool)'],['Ж','f',g.f,'var(--warn)']].forEach(([l,k,gv,c])=>{
    h+='<div class="macro" style="margin-top:9px"><span class="dim">'+l+'</span>'+
      '<span class="mtrack"><span class="mfill" style="width:'+Math.min(100,t[k]/(gv||1)*100)+'%;background:'+c+'"></span></span>'+
      '<span class="num tiny" style="text-align:right">'+t[k]+' / '+gv+' г</span></div>';
  });
  return h+'</div>';
}

function dayItems(d){
  const items=dayFood(d);
  if(!items.length)return'<div class="empty" style="padding:26px 10px"><b>Поки порожньо</b>'+
    '<p class="sm">Скануй штрихкод, шукай у базі Open Food Facts або додай свій продукт.</p></div>';
  const meals={}; items.forEach(i=>(meals[i.meal]=meals[i.meal]||[]).push(i));
  let h='';
  Object.keys(meals).forEach(mk=>{
    const mt=meals[mk].reduce((a,i)=>a+i.per.kcal*i.g/100,0);
    h+='<div class="sectitle" style="margin-top:18px">'+esc(mk)+' · <span class="num">'+Math.round(mt)+'</span> ккал</div><div class="card">';
    meals[mk].forEach(i=>{
      h+='<div class="lrow"><div class="grow"><span class="nm sm">'+esc(i.name)+'</span>'+
        '<div class="tiny dim num">'+(i.g?i.g+' г · ':'')+Math.round(i.per.kcal*i.g/100)+' ккал · Б '+Math.round(i.per.p*i.g/100)+'</div></div>'+
        '<button class="tiny" style="color:var(--bad)" onclick="rmFood(\''+i.id+'\')">✕</button></div>';
    });
    h+='</div>';
  });
  return h;
}

/* ---------- weekly grid, consumed or remaining ---------- */
function weeklyGrid(){
  const ws=weekStart(today()), g=ST.food.goals;
  const days=[];for(let i=0;i<7;i++){const d=addDays(ws,i);days.push({d,t:dayTotals(d)})}
  const rows=[['kcal',g.kcal,'var(--accent)'],['p',g.p,'var(--signal)'],['f',g.f,'var(--warn)'],['c',g.c,'var(--cool)']];
  const lab={kcal:'ккал',p:'Б',f:'Ж',c:'В'};
  let h='<div class="sectitle" style="margin-top:22px">Тиждень по БЖВ</div><div class="card">';
  rows.forEach(([k,goal,col])=>{
    h+='<div style="display:grid;grid-template-columns:repeat(7,1fr) 74px;gap:4px;align-items:end;margin-bottom:10px">';
    days.forEach(x=>{
      const val=k==='kcal'?x.t.kcal:x.t[k];
      const shown=WGMODE==='consumed'?val:Math.max(0,goal-val);
      const pct=goal?Math.min(100,shown/goal*100):0;
      const isToday=x.d===today();
      h+='<div style="height:38px;border-radius:3px;background:var(--bg-3);position:relative;overflow:hidden;'+
        (isToday?'outline:1px solid var(--fg-3);outline-offset:1px':'')+'">'+
        '<div style="position:absolute;left:0;right:0;bottom:0;height:'+pct+'%;background:'+(val?col:'var(--line)')+'"></div></div>';
    });
    const tot=k==='kcal'?dayTotals(today()).kcal:dayTotals(today())[k];
    h+='<div style="text-align:right"><b class="num sm">'+(WGMODE==='consumed'?tot:Math.max(0,goal-tot))+'</b>'+
       '<div class="tiny dim num">'+(WGMODE==='consumed'?'з '+goal:'з '+goal)+'</div></div></div>';
  });
  h+='<div class="row" style="justify-content:center;margin-top:4px">'+
     '<button class="pill '+(WGMODE==='consumed'?'acc':'')+'" onclick="WGMODE=\'consumed\';render()">Спожито</button>'+
     '<button class="pill '+(WGMODE==='left'?'acc':'')+'" onclick="WGMODE=\'left\';render()">Лишилось</button></div>';
  return h+'</div>';
}

/* ---------- insight cards ---------- */
function insightCard(title,sub,body,value,unit){
  return'<div class="card"><b class="sm">'+title+'</b><div class="tiny dim">'+sub+'</div>'+
    '<div style="margin:10px 0 8px">'+body+'</div>'+
    '<div class="row" style="gap:5px;align-items:baseline"><b class="num" style="font-family:var(--font-display);font-size:21px">'+value+'</b>'+
    '<span class="tiny dim">'+unit+'</span></div></div>';
}
function spark(vals,col){
  if(vals.length<2)return'<div class="tiny dim">Даних замало</div>';
  const mx=Math.max.apply(null,vals), mn=Math.min.apply(null,vals), r=(mx-mn)||1;
  const W=120,H=30;
  const pts=vals.map((v,i)=>(i*(W/(vals.length-1))).toFixed(1)+','+(H-((v-mn)/r)*H).toFixed(1)).join(' ');
  return'<svg viewBox="0 0 '+W+' '+H+'" class="chart" style="height:30px" aria-hidden="true">'+
    '<polyline points="'+pts+'" fill="none" stroke="'+col+'" stroke-width="1.6" stroke-linejoin="round"/></svg>';
}
function insights(){
  const e=expenditure(14), s=trendSeries(28), eb=energyBalance(14);
  const tw=s.filter(x=>x.trend!=null).slice(-14).map(x=>x.trend);
  let h='<div class="sectitle" style="margin-top:22px">Аналітика</div>'+
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">';

  h+=e ? insightCard('Витрати','за 14 днів',
        spark(foodDays(14).map(x=>x.kcal).filter(x=>x>0),'var(--accent)'),e.tdee,'ккал/день')
      : insightCard('Витрати','за 14 днів','<div class="tiny dim">Потрібно 7+ днів записаної їжі та зважувань.</div>','—','');

  h+=tw.length>1 ? insightCard('Тренд ваги','за 14 днів',spark(tw,'var(--signal)'),tw[tw.length-1],'кг')
      : insightCard('Тренд ваги','за 14 днів','<div class="tiny dim">Потрібно більше зважувань.</div>','—','');

  h+=eb ? insightCard('Енергобаланс','за 14 днів',
        '<div class="mtrack"><div class="mfill" style="width:'+Math.min(100,Math.abs(eb.diff)/600*100)+'%;background:'+(eb.diff>0?'var(--warn)':'var(--cool)')+'"></div></div>',
        (eb.diff>0?'+':'')+eb.diff,(eb.diff>0?'ккал профіцит':'ккал дефіцит'))
      : insightCard('Енергобаланс','за 14 днів','<div class="tiny dim">Даних замало</div>','—','');

  h+=goalProgressCard(e,s);
  return h+'</div>';
}
function goalProgressCard(e,s){
  if(!e)return insightCard('Прогрес до цілі','темп проти плану','<div class="tiny dim">Даних замало</div>','—','');
  const w=trendAt(s,today())||0, want=w*goalRate(), got=e.rate;
  const pct=want===0?(Math.abs(got)<0.15?100:0):clamp(Math.round(got/want*100),0,150);
  return insightCard('Прогрес до цілі','темп проти плану',
    '<div class="mtrack"><div class="mfill" style="width:'+Math.min(100,pct)+'%;background:'+
    (pct>=80&&pct<=130?'var(--ok)':'var(--warn)')+'"></div></div>'+
    '<div class="tiny dim num" style="margin-top:5px">'+(got>0?'+':'')+got+' проти '+(want>0?'+':'')+Math.round(want*100)/100+' кг/тиждень</div>',
    pct,'%');
}

/* ---------- habits ---------- */
function habitGrid(days){
  return'<div style="display:grid;grid-template-columns:repeat(10,1fr);gap:4px">'+
    days.map(x=>'<div title="'+x.date+'" style="aspect-ratio:1;border-radius:50%;background:'+
      (x.hit?'var(--fg)':'var(--tile-2)')+'"></div>').join('')+'</div>';
}
function habits(){
  const w=habit(30,loggedWeight), f=habit(30,loggedFood);
  const wk=d=>d.slice(-7).filter(x=>x.hit).length;
  return'<div class="sectitle" style="margin-top:22px">Звички</div>'+
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'+
    '<div class="card"><b class="sm">Зважування</b><div class="tiny dim">за 30 днів</div>'+
    '<div style="margin:10px 0 8px">'+habitGrid(w)+'</div>'+
    '<b class="num sm">'+wk(w)+'/7</b> <span class="tiny dim">цього тижня</span></div>'+
    '<div class="card"><b class="sm">Записи їжі</b><div class="tiny dim">за 30 днів</div>'+
    '<div style="margin:10px 0 8px">'+habitGrid(f)+'</div>'+
    '<b class="num sm">'+wk(f)+'/7</b> <span class="tiny dim">цього тижня</span></div></div>';
}

/* ---------- quick add: numbers without a product ---------- */
function quickAddSheet(){
  sheet('<h3>Швидко додати</h3><p class="muted sm">Коли продукту в базі немає, а цифри з етикетки є.</p>'+
    '<label class="field" style="margin-top:12px"><span>Назва</span><input type="text" id="qa_n" placeholder="Обід у кафе"></label>'+
    '<div class="row" style="margin-top:10px"><label class="field grow"><span>Ккал</span><input type="number" id="qa_k" inputmode="numeric"></label>'+
    '<label class="field grow"><span>Білок</span><input type="number" id="qa_p" inputmode="numeric"></label></div>'+
    '<div class="row" style="margin-top:10px"><label class="field grow"><span>Вуглеводи</span><input type="number" id="qa_c" inputmode="numeric"></label>'+
    '<label class="field grow"><span>Жири</span><input type="number" id="qa_f" inputmode="numeric"></label></div>'+
    '<label class="field" style="margin-top:10px"><span>Прийом</span><select id="qa_m">'+
    ['Сніданок','Обід','Вечеря','Перекус'].map(m=>'<option>'+m+'</option>').join('')+'</select></label>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="saveQuickAdd()">Додати</button>');
}
function saveQuickAdd(){
  const k=+$('#qa_k').value||0;
  if(!k){toast('Вкажи калорії');return}
  addFood({date:FDAY||today(),name:($('#qa_n').value||'Швидкий запис').trim(),g:100,
    per:{kcal:k,p:+$('#qa_p').value||0,c:+$('#qa_c').value||0,f:+$('#qa_f').value||0},
    meal:$('#qa_m').value});
  closeSheet();render();
}

/* ============================================================
   SCREEN: food
   ============================================================ */
let FDAY=null;
function shiftDay(n){FDAY=addDays(FDAY||today(),n);if(FDAY>today())FDAY=today();render()}
function rmFood(id){ST.food.log=ST.food.log.filter(f=>f.id!==id);save();render()}
function goalsSheet(){
  const g=ST.food.goals;
  sheet('<h3>Денні цілі</h3>'+
    '<div class="row"><label class="field grow"><span>Калорії</span><input type="number" id="g_k" value="'+g.kcal+'"></label>'+
    '<label class="field grow"><span>Білок, г</span><input type="number" id="g_p" value="'+g.p+'"></label></div>'+
    '<div class="row" style="margin-top:10px"><label class="field grow"><span>Вуглеводи, г</span><input type="number" id="g_c" value="'+g.c+'"></label>'+
    '<label class="field grow"><span>Жири, г</span><input type="number" id="g_f" value="'+g.f+'"></label></div>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="saveGoals()">Зберегти</button>');
}
function saveGoals(){
  ST.food.goals={kcal:+$('#g_k').value||0,p:+$('#g_p').value||0,c:+$('#g_c').value||0,f:+$('#g_f').value||0};
  save();closeSheet();render();
}

/* ---------- add food ---------- */
function addFoodSheet(){
  sheet('<h3>Додати їжу</h3>'+
    '<div class="row wrap"><button class="btn sm" onclick="scanSheet()">Сканувати штрихкод</button>'+
    '<button class="btn sm" onclick="codeSheet()">Ввести код</button>'+
    '<button class="btn sm" onclick="newFoodSheet()">Свій продукт</button></div>'+
    '<label class="field" style="margin-top:12px"><span>Пошук у базі Open Food Facts</span>'+
    '<input type="text" id="fq" placeholder="Напр.: kyllingfilet" onkeydown="if(event.key===\'Enter\')searchFood()"></label>'+
    '<button class="btn block sm" style="margin-top:8px" onclick="searchFood()">Шукати</button>'+
    '<div id="fres" style="margin-top:12px">'+recentList()+'</div>');
}
function recentList(){
  const r=ST.food.recent.concat(ST.food.custom);
  if(!r.length)return'<p class="muted sm">Нещодавніх продуктів ще немає.</p>';
  return'<div class="sectitle">Нещодавні та свої</div>'+r.slice(0,20).map((x,i)=>
    '<div class="lrow"><button class="grow" style="text-align:left" onclick="portionSheet('+i+')">'+
    '<span class="nm sm">'+esc(x.name)+'</span><div class="tiny dim num">'+Math.round(x.per.kcal)+' ккал / 100 г</div></button></div>').join('');
}
function portionSheet(i){
  const r=ST.food.recent.concat(ST.food.custom)[i];openPortion(r);
}
let PF=null;
function openPortion(f){
  PF=f;
  sheet('<h3>'+esc(f.name)+'</h3><p class="tiny muted num">На 100 г: '+Math.round(f.per.kcal)+' ккал · Б '+f.per.p+' · В '+f.per.c+' · Ж '+f.per.f+'</p>'+
    '<div class="row" style="margin-top:12px"><label class="field grow"><span>Грамів</span><input type="number" id="pf_g" value="100" oninput="pfCalc()"></label>'+
    '<label class="field grow"><span>Прийом</span><select id="pf_m">'+
    ['Сніданок','Обід','Вечеря','Перекус'].map(m=>'<option>'+m+'</option>').join('')+'</select></label></div>'+
    '<div class="card" style="margin-top:10px"><div class="readout"><b class="num" id="pf_k">'+Math.round(f.per.kcal)+'</b><span>ккал</span></div>'+
    '<div class="tiny muted num" id="pf_m2">Б '+f.per.p+' · В '+f.per.c+' · Ж '+f.per.f+'</div></div>'+
    '<button class="btn block primary" style="margin-top:12px" onclick="savePortion()">Додати</button>');
}
function pfCalc(){
  const g=+$('#pf_g').value||0,k=g/100;
  $('#pf_k').textContent=Math.round(PF.per.kcal*k);
  $('#pf_m2').textContent=tr('Б '+(PF.per.p*k).toFixed(1)+' · В '+(PF.per.c*k).toFixed(1)+' · Ж '+(PF.per.f*k).toFixed(1));
}
function savePortion(){
  const g=+$('#pf_g').value||0; if(!g){toast('Вкажи грами');return}
  addFood({date:FDAY||today(),name:PF.name,g,per:PF.per,meal:$('#pf_m').value,code:PF.code});
  closeSheet();render();
}
function newFoodSheet(){
  sheet('<h3>Свій продукт</h3><p class="tiny muted">Значення на 100 г.</p>'+
    '<label class="field" style="margin-top:10px"><span>Назва</span><input type="text" id="nf_n"></label>'+
    '<div class="row" style="margin-top:10px"><label class="field grow"><span>Ккал</span><input type="number" id="nf_k"></label>'+
    '<label class="field grow"><span>Білок</span><input type="number" id="nf_p"></label></div>'+
    '<div class="row" style="margin-top:10px"><label class="field grow"><span>Вуглеводи</span><input type="number" id="nf_c"></label>'+
    '<label class="field grow"><span>Жири</span><input type="number" id="nf_f"></label></div>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="saveNewFood()">Зберегти продукт</button>');
}
function saveNewFood(){
  const n=$('#nf_n').value.trim(); if(!n){toast('Введи назву');return}
  const f={name:n,per:{kcal:+$('#nf_k').value||0,p:+$('#nf_p').value||0,c:+$('#nf_c').value||0,f:+$('#nf_f').value||0}};
  ST.food.custom.unshift(f);save();openPortion(f);
}
function codeSheet(){
  sheet('<h3>Штрихкод</h3><label class="field"><span>Введи цифри з упаковки</span>'+
    '<input type="number" id="bc" inputmode="numeric" placeholder="7035620004735"></label>'+
    '<button class="btn block primary" style="margin-top:12px" onclick="lookupCode($(\'#bc\').value)">Знайти</button>');
}
/* Open Food Facts — відкрита база. Працює на https (GitHub Pages), не у файлі з диска. */
function lookupCode(code){
  code=String(code||'').trim(); if(!code){toast('Введи код');return}
  sheet('<h3>Шукаю…</h3><p class="muted sm">Код '+esc(code)+'</p>');
  fetch('https://world.openfoodfacts.org/api/v2/product/'+encodeURIComponent(code)+'?fields=product_name,brands,nutriments')
    .then(r=>r.json()).then(j=>{
      if(!j||j.status===0||!j.product){sheet('<h3>Не знайдено</h3><p class="muted sm">Такого коду немає в базі. Додай продукт вручну.</p>'+
        '<button class="btn block primary" style="margin-top:12px" onclick="newFoodSheet()">Свій продукт</button>');return}
      const p=j.product,n=p.nutriments||{};
      openPortion({name:[p.brands,p.product_name].filter(Boolean).join(' · ')||('Код '+code),code,
        per:{kcal:Math.round(n['energy-kcal_100g']||(n.energy_100g?n.energy_100g/4.184:0)),
             p:+(n.proteins_100g||0),c:+(n.carbohydrates_100g||0),f:+(n.fat_100g||0)}});
    }).catch(()=>sheet('<h3>Немає звʼязку з базою</h3><p class="muted sm">Open Food Facts недоступна. Перевір інтернет, або додай продукт вручну.</p>'+
      '<button class="btn block primary" style="margin-top:12px" onclick="newFoodSheet()">Свій продукт</button>'));
}
function searchFood(){
  const q=$('#fq').value.trim(); if(!q)return;
  $('#fres').innerHTML=tr('<p class="muted sm">Шукаю…</p>');
  fetch('https://world.openfoodfacts.org/cgi/search.pl?search_terms='+encodeURIComponent(q)+
    '&search_simple=1&action=process&json=1&page_size=20&fields=code,product_name,brands,nutriments')
    .then(r=>r.json()).then(j=>{
      const ps=(j.products||[]).filter(p=>p.product_name&&(p.nutriments||{})['energy-kcal_100g']);
      if(!ps.length){$('#fres').innerHTML=tr('<p class="muted sm">Нічого не знайшлось. Спробуй іншу назву або додай свій продукт.</p>');return}
      window.__sr=ps.map(p=>({name:[p.brands,p.product_name].filter(Boolean).join(' · '),code:p.code,
        per:{kcal:Math.round(p.nutriments['energy-kcal_100g']),p:+(p.nutriments.proteins_100g||0),
             c:+(p.nutriments.carbohydrates_100g||0),f:+(p.nutriments.fat_100g||0)}}));
      $('#fres').innerHTML=tr(window.__sr.map((x,i)=>'<div class="lrow"><button class="grow" style="text-align:left" onclick="openPortion(window.__sr['+i+'])">'+
        '<span class="nm sm">'+esc(x.name)+'</span><div class="tiny dim num">'+x.per.kcal+' ккал / 100 г · Б '+x.per.p+'</div></button></div>').join(''));
    }).catch(()=>{$('#fres').innerHTML=tr('<p class="muted sm">Немає звʼязку з базою Open Food Facts.</p>')});
}
/* ---------- barcode camera scan ---------- */
function scanSheet(){
  sheet('<h3>Сканування</h3><video id="scanvideo" playsinline muted></video>'+
    '<p class="tiny muted" id="scanmsg" style="margin-top:8px">Наведи камеру на штрихкод.</p>'+
    '<button class="btn block" style="margin-top:10px" onclick="stopScan();codeSheet()">Ввести код вручну</button>');
  startScan();
}
let SCAN=null;
function startScan(){
  const msg=()=>$('#scanmsg');
  navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}}).then(stream=>{
    SCAN={stream};
    const v=$('#scanvideo'); if(!v){stopScan();return}
    v.srcObject=stream; v.play();
    if('BarcodeDetector' in window){
      const det=new window.BarcodeDetector({formats:['ean_13','ean_8','upc_a','upc_e']});
      SCAN.t=setInterval(()=>{det.detect(v).then(r=>{if(r&&r.length){const c=r[0].rawValue;stopScan();lookupCode(c)}}).catch(()=>{})},400);
    } else {
      const s=document.createElement('script');
      s.src='https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';
      s.onload=()=>{
        try{
          const rd=new window.ZXing.BrowserMultiFormatReader();
          SCAN.reader=rd;
          rd.decodeFromVideoElement(v,(res)=>{if(res){const c=res.getText();stopScan();lookupCode(c)}});
        }catch(e){if(msg())msg().textContent=tr('Сканер не запустився. Введи код вручну.')}
      };
      s.onerror=()=>{if(msg())msg().textContent=tr('Сканер не завантажився. Введи код вручну.')};
      document.head.appendChild(s);
    }
  }).catch(()=>{const m=msg();if(m)m.textContent=tr('Камера недоступна. Відкрий сторінку через https і дозволь доступ, або введи код вручну.')});
}
function stopScan(){
  if(!SCAN)return;
  if(SCAN.t)clearInterval(SCAN.t);
  if(SCAN.reader&&SCAN.reader.reset)try{SCAN.reader.reset()}catch(e){}
  if(SCAN.stream)SCAN.stream.getTracks().forEach(t=>t.stop());
  SCAN=null;
}
