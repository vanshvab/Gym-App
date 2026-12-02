/* OVERHUMAN — screen: training
   Mesocycle, day list, logger, supersets, finish feedback.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   SCREEN: train
   ============================================================ */
function viewTrain(){
  const m=ST.mesos.find(x=>x.active);
  if(ST.draft)return draftBanner()+viewTrainBody(m);
  return viewTrainBody(m);
}
function draftBanner(){
  const d=ST.draft,s=sessionStats(d);
  return'<div class="card" style="border-color:var(--accent);margin-bottom:14px">'+
    '<div class="spread"><div><b>'+esc(d.dayName)+'</b><div class="tiny muted">Незавершене тренування · '+s.sets+' сетів · '+s.vol+' кг</div></div>'+
    '<button class="btn primary sm" onclick="go(\'log\')">Продовжити</button></div></div>';
}
function viewTrainBody(m){
  if(!m)return'<div class="empty"><img class="monogram" src="icon.png" alt="OVERHUMAN" width="88" height="88">'+
    '<div class="wordmark">OVERHUMAN</div>'+
    '<div class="tagline">Built, not born</div>'+
    '<div class="philosophy">Human is just the beginning.</div>'+
    '<b style="margin-top:26px">Мезоцикл не створено</b>'+
    '<p class="sm">Без нього не рахується ні прогресія сетів, ні делоад. Створи перший — 4 тижні накопичення + делоад.</p>'+
    '<button class="btn primary" style="margin-top:14px" onclick="go(\'mesoNew\')">Створити мезоцикл</button>'+
    '<div style="margin-top:10px"><button class="btn ghost sm" onclick="seedDemo()">Заповнити демо-даними</button></div></div>';

  const w=m.viewWeek||mesoWeek(m), dl=isDeload(m,w);
  let h=trainBento(m,w);
  h+='<div class="sectitle">Мезоцикл</div>';
  h+='<div class="weeks" role="tablist">';
  for(let i=1;i<=totalWeeks(m);i++){
    const d=i>m.weeks;
    h+='<button class="'+(d?'dl':'')+'" role="tab" aria-current="'+(i===w)+'" onclick="pickWeek(\''+m.id+'\','+i+')">'+
      '<b>'+(d?'DL':'W'+i)+'</b><i>RIR '+rirFor(m,i)+'</i></button>';
  }
  h+='</div>';

  if(dl)h+='<div class="card" style="margin-top:12px"><b class="sm">Тиждень делоаду</b>'+
    '<p class="tiny muted" style="margin:7px 0 0">Вага ~68% від робочої, половина сетів, RIR 4–5. '+
    'Делоад — частина програми, не пауза в ній.</p></div>';

  h+='<div class="sectitle" style="margin-top:18px">Дні</div><div class="stack">';
  m.days.forEach((d,i)=>{
    const done=ST.sessions.some(s=>s.mesoId===m.id&&s.week===w&&s.dayIdx===i);
    const sets=d.slots.reduce((a,_,si)=>a+plannedSets(m,i,si,w),0);
    h+='<button class="daycard '+(done?'done':'')+'" onclick="startDay(\''+m.id+'\','+i+','+w+')">'+
      '<span class="idx">D'+(i+1)+'</span><span class="grow"><span class="nm">'+esc(d.name)+'</span>'+
      '<div class="tiny muted">'+d.slots.length+' вправ · '+sets+' сетів</div></span>'+
      (done?'<span class="pill ok">Готово</span>':'<span class="dim">›</span>')+'</button>';
  });
  h+='</div>';

  h+='<div class="row wrap" style="margin-top:16px">'+
     '<button class="btn sm" onclick="go(\'mesoEdit\',{id:\''+m.id+'\'})">Редагувати мезоцикл</button>'+
     '<button class="btn sm" onclick="go(\'mesoNew\')">Новий мезоцикл</button>'+
     '<button class="btn sm" onclick="go(\'exList\')">Вправи</button>'+
     '<button class="btn sm" onclick="go(\'acts\')">Активності</button></div>';
  return h;
}
function pickWeek(id,w){const m=ST.mesos.find(x=>x.id===id);m.viewWeek=w;save();render()}


/* The tab opens on what matters today, in tiles, before any list. */
function trainBento(m,w){
  const wk=weekStart(today());
  const done=ST.sessions.filter(s=>s.date>=wk);
  const planned=m?m.days.length:0;
  const ton=sum(done.map(s=>sessionStats(s).vol));
  const bw=ST.profile.bw[0];
  const bt=bwTrend(14);
  const nextIdx=m?m.days.findIndex((d,i)=>!ST.sessions.some(s=>s.mesoId===m.id&&s.week===w&&s.dayIdx===i)):-1;
  const next=nextIdx>=0?m.days[nextIdx]:null;
  const pct=planned?Math.round(Math.min(done.length,planned)/planned*100):0;

  let h='<div class="bento">';
  h+=tile({cap:next?next.name:'Тиждень закрито',
    sub:next?('D'+(nextIdx+1)+' · далі'):'усі дні зроблено',
    cls:'tall'+(next?' acc':''),
    aside:ring(pct,done.length+'/'+(planned||0)),
    onclick:next?("startDay('"+m.id+"',"+nextIdx+","+w+")"):''});
  h+=tile({cap:'Вага тіла',sub:bt?((bt.delta>0?'+':'')+bt.delta.toFixed(1)+' кг за 2 тижні'):'запиши в профілі',
    cls:'tall',value:bw?bw.kg:'—',unit:bw?'кг':''});
  h+=tile({cap:'Обʼєм',sub:'цього тижня',cls:'w2',
    value:Math.round(ton).toLocaleString(LOC()),unit:'кг'});
  h+='<div class="tile w2"><div class="cap">Активність</div>'+
     '<div class="sub" style="margin-bottom:12px">3 місяці</div>'+dotMonths(3)+'</div>';
  h+='</div>';
  return h;
}

/* ---------- start / resume a session ---------- */
function startDay(mesoId,dayIdx,week){
  if(ST.draft){toast('Спочатку заверши поточне тренування');go('log');return}
  const m=ST.mesos.find(x=>x.id===mesoId), day=m.days[dayIdx];
  const entries=day.slots.map((sl,si)=>{
    const n=plannedSets(m,dayIdx,si,week), sg=suggestLoad(sl.exId,m,week);
    const sets=[];
    for(let i=0;i<n;i++)sets.push({w:sg?sg.w:'',reps:'',rir:'',done:false,warm:false,fail:false});
    return{exId:sl.exId,sets,note:sl.note||'',rest:sl.rest||ST.settings.rest,hint:sg?sg.why:null,fb:null,ss:null};
  });
  ST.draft={id:uid(),date:today(),started:Date.now(),mesoId,week,dayIdx,
    dayName:'D'+(dayIdx+1)+' · '+day.name+' · '+(isDeload(m,week)?'DELOAD':'W'+week),entries};
  save();go('log');
}

/* ============================================================
   SCREEN: logger
   ============================================================ */
let REST={end:0,ex:-1,t:null};
function viewLog(){
  const d=ST.draft;
  if(!d)return'<div class="empty"><b>Активного тренування немає</b></div>';
  const m=ST.mesos.find(x=>x.id===d.mesoId), st=sessionStats(d);
  const dur=Math.floor((Date.now()-d.started)/1000);

  let h='<div class="card" style="position:sticky;top:0;z-index:10;margin-bottom:14px">'+
    '<div class="spread"><div class="grow"><b>'+esc(d.dayName)+'</b>'+
    '<div class="tiny muted">Ціль RIR '+(m?rirFor(m,d.week):'—')+'</div></div>'+
    '<button class="btn primary sm" onclick="finishPrompt()">Завершити</button></div>'+
    '<div class="row" style="margin-top:12px;gap:18px">'+
    '<div><div class="tiny dim">Час</div><b class="num" id="durv" style="font-family:var(--font-display);font-size:19px">'+fmtDur(dur)+'</b></div>'+
    '<div><div class="tiny dim">Обʼєм</div><b class="num" style="font-family:var(--font-display);font-size:19px">'+st.vol+' кг</b></div>'+
    '<div><div class="tiny dim">Сети</div><b class="num" style="font-family:var(--font-display);font-size:19px">'+st.sets+'</b></div>'+
    '<button class="btn ghost sm" style="margin-left:auto" onclick="showMuscles()">М’язи</button></div></div>';

  d.entries.forEach((en,ei)=>{
    const prev=lastPerf(en.exId,d.id);
    h+='<div class="card '+(en.ss?'ss':'')+'" style="margin-bottom:'+(en.ss&&d.entries[ei+1]&&d.entries[ei+1].ss===en.ss?'6px':'12px')+'">';
    if(en.ss)h+='<div class="sstag"><b>'+ssLetter(en.ss)+'</b>Суперсет'+
      (ssLast(ei)?' · останній, далі відпочинок':' · далі одразу наступна')+'</div>';
    h+='<div class="spread"><button class="grow" style="text-align:left" onclick="go(\'ex\',{id:\''+en.exId+'\'})">'+
       '<b style="font-size:16px">'+esc(exName(en.exId))+'</b></button>'+
       '<button class="iconbtn" onclick="exMenu('+ei+')">⋯</button></div>';
    h+='<div class="row wrap tiny" style="margin-top:8px">'+
       '<button class="pill" onclick="editRest('+ei+')">Відпочинок: '+fmtDur(en.rest)+'</button>'+
       '<button class="pill" onclick="editNote('+ei+')">'+(en.note?'Нотатка':'+ Нотатка')+'</button></div>';
    if(en.note)h+='<p class="tiny muted" style="margin:8px 0 0">'+esc(en.note)+'</p>';
    if(en.hint)h+='<p class="tiny" style="margin:6px 0 0;color:var(--signal)">'+esc(en.hint)+'</p>';

    h+='<div class="sets" style="margin-top:10px"><div class="sethead"><span>#</span><span>Вага</span><span>Повт.</span><span>RIR</span><span></span></div>';
    en.sets.forEach((s,si)=>{
      const pv=prev&&prev.entry.sets[si]&&prev.entry.sets[si].done?prev.entry.sets[si].w+'×'+prev.entry.sets[si].reps:'';
      h+='<div class="setrow '+(s.done?'done':'')+'">'+
        '<button class="n" onclick="toggleWarm('+ei+','+si+')" title="Розминковий">'+(s.warm?'<span style="color:var(--signal)">W</span>':(si+1-en.sets.slice(0,si).filter(x=>x.warm).length))+'</button>'+
        '<input type="number" inputmode="decimal" step="0.5" value="'+(s.w===''?'':s.w)+'" placeholder="'+(pv?pv.split('×')[0]:'кг')+'" onchange="setVal('+ei+','+si+',\'w\',this.value)">'+
        '<input type="number" inputmode="numeric" value="'+(s.reps===''?'':s.reps)+'" placeholder="'+(pv?pv.split('×')[1]:'повт')+'" onchange="setVal('+ei+','+si+',\'reps\',this.value)">'+
        '<button class="fbtn" aria-pressed="'+(!!s.fail)+'" onclick="toggleFail('+ei+','+si+')">'+(s.fail?'ДО ВІДМ.':(s.rir===''?'RIR':s.rir))+'</button>'+
        '<button class="ck" onclick="doneSet('+ei+','+si+')">✓</button></div>';
      if(!s.fail&&!s.done)h+='';
    });
    h+='</div>';
    h+='<div class="row" style="margin-top:9px"><button class="btn sm grow" onclick="addSet('+ei+')">+ Сет</button>'+
       '<button class="btn sm" onclick="rirPad('+ei+')">RIR</button></div>';
    h+='</div>';
  });
  h+='<button class="btn block" onclick="pickExercise(function(id){addEntry(id)})">+ Додати вправу</button>';
  h+='<div style="height:10px"></div><button class="btn block ghost danger" onclick="cancelDraft()">Скасувати тренування</button>';
  return h;
}
/* ---------- supersets ---------- */
function ssGroups(){
  const seen=[];(ST.draft.entries||[]).forEach(e=>{if(e.ss&&seen.indexOf(e.ss)<0)seen.push(e.ss)});return seen;
}
function ssLetter(id){const i=ssGroups().indexOf(id);return i<0?'?':String.fromCharCode(65+i)}
function ssLast(ei){
  const a=ST.draft.entries,g=a[ei].ss; if(!g)return true;
  for(let i=ei+1;i<a.length;i++)if(a[i].ss===g)return false;
  return true;
}
function ssSheet(ei){
  const a=ST.draft.entries,en=a[ei];
  let h='<h3>Суперсет</h3><p class="muted sm">Вправи в суперсеті йдуть підряд без відпочинку. Таймер стартує тільки після останньої в групі.</p>';
  const gs=ssGroups().filter(g=>g!==en.ss);
  if(gs.length){
    h+='<div class="sectitle" style="margin-top:14px">Додати в наявну групу</div>';
    gs.forEach(g=>{
      const names=a.filter(x=>x.ss===g).map(x=>exName(x.exId)).join(' + ');
      h+='<div class="lrow"><button class="grow" style="text-align:left" onclick="ssJoin('+ei+',\''+g+'\')">'+
        '<span class="nm sm">Група '+ssLetter(g)+'</span><div class="tiny dim">'+esc(names)+'</div></button></div>';
    });
  }
  const others=a.map((x,i)=>({x,i})).filter(o=>o.i!==ei&&!o.x.ss);
  if(others.length){
    h+='<div class="sectitle" style="margin-top:14px">Обʼєднати з вправою</div>'+
      others.map(o=>'<div class="lrow"><button class="grow" style="text-align:left" onclick="ssPair('+ei+','+o.i+')">'+
      '<span class="nm sm">'+esc(exName(o.x.exId))+'</span></button></div>').join('');
  }
  if(en.ss)h+='<button class="btn block ghost danger" style="margin-top:14px" onclick="ssLeave('+ei+')">Прибрати з суперсету</button>';
  else if(!gs.length&&!others.length)h+='<p class="muted sm" style="margin-top:12px">Додай ще одну вправу, щоб було що обʼєднувати.</p>';
  sheet(h);
}
function ssJoin(ei,g){
  const a=ST.draft.entries,en=a.splice(ei,1)[0];
  en.ss=g;
  let last=-1;a.forEach((x,i)=>{if(x.ss===g)last=i});
  a.splice(last+1,0,en);save();closeSheet();render();
}
function ssPair(ei,oi){
  const a=ST.draft.entries,g='ss'+uid();
  a[ei].ss=g;a[oi].ss=g;
  const en=a.splice(ei,1)[0];
  const at=a.indexOf(a.find(x=>x.ss===g));
  a.splice(at+1,0,en);save();closeSheet();render();
}
function ssLeave(ei){
  const a=ST.draft.entries,g=a[ei].ss;
  a[ei].ss=null;
  const rest=a.filter(x=>x.ss===g);
  if(rest.length<2)rest.forEach(x=>x.ss=null);
  save();closeSheet();render();
}

function setVal(ei,si,k,v){
  const s=ST.draft.entries[ei].sets[si];
  s[k]=v===''?'':parseFloat(v);
  save();updateHeader();
}
function doneSet(ei,si){
  const en=ST.draft.entries[ei],s=en.sets[si];
  if(!s.done){
    if(s.w===''||s.reps===''){toast('Внеси вагу і повтори');return}
    s.done=true;
    if(!s.warm&&ssLast(ei))startRest(en.rest,ei);
    if(isPR(en.exId,s,ST.draft.id))toast('Новий рекорд: '+s.w+' кг × '+s.reps);
  } else s.done=false;
  save();render();
}
function toggleWarm(ei,si){const s=ST.draft.entries[ei].sets[si];s.warm=!s.warm;save();render()}
function toggleFail(ei,si){
  const s=ST.draft.entries[ei].sets[si];
  if(s.fail){s.fail=false;s.rir='';save();render();return}
  s.fail=true;s.rir=0;save();render();
}
function rirPad(ei){
  const en=ST.draft.entries[ei];
  let h='<h3>RIR для сетів</h3><p class="muted sm">Скільки повторів лишалось у запасі. 0 = до відмови.</p>';
  en.sets.forEach((s,si)=>{
    h+='<div class="lrow"><span class="grow sm">Сет '+(si+1)+(s.warm?' (W)':'')+'</span>'+
      [0,1,2,3,4].map(v=>'<button class="btn sm" style="'+(s.rir===v?'background:var(--accent);color:var(--accent-ink);border-color:transparent':'')+'" onclick="setRir('+ei+','+si+','+v+')">'+v+'</button>').join('')+'</div>';
  });
  h+='<button class="btn block primary" style="margin-top:12px" onclick="closeSheet()">Готово</button>';
  sheet(h);
}
function setRir(ei,si,v){
  const s=ST.draft.entries[ei].sets[si];
  s.rir=v; if(v===0)s.fail=true; else s.fail=false;
  save();rirPad(ei);render();
}
function addSet(ei){
  const en=ST.draft.entries[ei],last=en.sets.filter(s=>!s.warm).slice(-1)[0];
  en.sets.push({w:last?last.w:'',reps:'',rir:'',done:false,warm:false,fail:false});save();render();
}
function addEntry(id){
  ST.draft.entries.push({exId:id,sets:[{w:'',reps:'',rir:'',done:false,warm:false,fail:false}],
    note:'',rest:ST.settings.rest,hint:null,fb:null,ss:null});
  save();closeSheet();render();
}
function exMenu(ei){
  const en=ST.draft.entries[ei];
  sheet('<h3>'+esc(exName(en.exId))+'</h3>'+
    '<div class="lrow"><button class="grow" style="text-align:left" onclick="moveEntry('+ei+',-1)">Вгору</button></div>'+
    '<div class="lrow"><button class="grow" style="text-align:left" onclick="moveEntry('+ei+',1)">Вниз</button></div>'+
    '<div class="lrow"><button class="grow" style="text-align:left" onclick="closeSheet();pickExercise(function(id){ST.draft.entries['+ei+'].exId=id;save();closeSheet();render()})">Замінити вправу</button></div>'+
    '<div class="lrow"><button class="grow" style="text-align:left;color:var(--cool)" onclick="ssSheet('+ei+')">'+(en.ss?'Налаштувати суперсет':'Додати в суперсет')+'</button></div>'+
    '<div class="lrow"><button class="grow danger" style="text-align:left;color:var(--bad)" onclick="rmEntry('+ei+')">Прибрати вправу</button></div>');
}
function moveEntry(ei,d){
  const a=ST.draft.entries,j=ei+d; if(j<0||j>=a.length)return;
  [a[ei],a[j]]=[a[j],a[ei]];save();closeSheet();render();
}
function rmEntry(ei){ST.draft.entries.splice(ei,1);save();closeSheet();render()}
function editNote(ei){
  const en=ST.draft.entries[ei];
  sheet('<h3>Нотатка</h3><textarea id="nt" rows="3" placeholder="Напр.: стеля RPE 8, не чіпати PR">'+esc(en.note)+'</textarea>'+
    '<button class="btn block primary" style="margin-top:12px" onclick="saveNote('+ei+')">Зберегти</button>');
}
function saveNote(ei){ST.draft.entries[ei].note=$('#nt').value;save();closeSheet();render()}
function editRest(ei){
  const en=ST.draft.entries[ei];
  sheet('<h3>Відпочинок</h3><div class="row wrap">'+
    [60,90,120,150,180,210,240,300].map(v=>'<button class="btn sm" onclick="setRest('+ei+','+v+')">'+fmtDur(v)+'</button>').join('')+'</div>');
}
function setRest(ei,v){ST.draft.entries[ei].rest=v;save();closeSheet();render()}
function cancelDraft(){
  confirmSheet('Скасувати тренування?','Усі внесені сети буде втрачено.','Скасувати тренування',function(){
    ST.draft=null;save();NAV=[];render();
  });
}
function updateHeader(){
  const d=ST.draft;if(!d)return;
  const el=$('#durv');if(el)el.textContent=fmtDur(Math.floor((Date.now()-d.started)/1000));
}
function showMuscles(){
  const mus=sessionMuscles(ST.draft);
  const ks=Object.keys(MUS).filter(k=>mus[k]).sort((a,b)=>mus[b]-mus[a]);
  const mx=Math.max.apply(null,ks.map(k=>mus[k]).concat([1]));
  sheet('<h3>Розподіл по м’язах</h3><p class="tiny muted">Цільовий м’яз — 1 сет, допоміжний — 0.5.</p>'+
    (ks.length?ks.map(k=>'<div class="vbar" style="margin-top:8px"><span class="sm">'+mn(k)+'</span>'+
      '<span class="vtrack"><span class="vfill" style="width:'+(mus[k]/mx*100)+'%;background:var(--accent)"></span></span>'+
      '<span class="num sm" style="text-align:right">'+mus[k]+'</span></div>').join(''):'<p class="muted sm">Ще немає виконаних сетів.</p>'));
}

/* ---------- rest timer ---------- */
function startRest(sec,ei){REST={end:Date.now()+sec*1000,ex:ei};drawRest()}
function drawRest(){
  let el=$('#rest');
  const left=Math.ceil((REST.end-Date.now())/1000);
  if(left<=0){if(el)el.remove();REST.end=0;return}
  if(!el){el=document.createElement('div');el.className='resttimer';el.id='rest';document.body.appendChild(el)}
  el.innerHTML='<button onclick="bumpRest(-15)">−15</button><span class="num">'+fmtDur(left)+'</span>'+
    '<button onclick="bumpRest(15)">+15</button><button onclick="skipRest()">'+tr('Пропустити')+'</button>';
}
function bumpRest(n){REST.end+=n*1000;drawRest()}
function skipRest(){REST.end=0;const el=$('#rest');if(el)el.remove()}
setInterval(function(){if(REST.end)drawRest();if(ST.draft&&NAV.length&&NAV[NAV.length-1].screen==='log')updateHeader()},1000);

/* ---------- finish ---------- */
function finishPrompt(){
  const d=ST.draft;
  const any=d.entries.some(e=>e.sets.some(s=>s.done));
  if(!any){toast('Жодного сету не відмічено');return}
  let h='<h3>Зворотний звʼязок</h3><p class="muted sm">Від цього залежить, скільки сетів буде наступного тижня. Це замінює оцінку 0–10.</p>';
  d.entries.forEach((en,ei)=>{
    if(!en.sets.some(s=>s.done&&!s.warm))return;
    h+='<div style="margin-top:14px"><b class="sm">'+esc(exName(en.exId))+'</b>';
    h+='<div class="tiny dim" style="margin:6px 0 4px">Крепатура перед цим тренуванням</div><div class="row wrap">'+
      ['Не боліло','Пройшла рано','Пройшла вчасно','Ще боліло'].map((l,v)=>
      '<button class="btn sm" id="so'+ei+'_'+v+'" onclick="fbSet('+ei+',\'sore\','+v+')">'+l+'</button>').join('')+'</div>';
    h+='<div class="tiny dim" style="margin:8px 0 4px">Навантаження</div><div class="row wrap">'+
      ['Легко','Нормально','На межі','Забагато'].map((l,v)=>
      '<button class="btn sm" id="wo'+ei+'_'+v+'" onclick="fbSet('+ei+',\'work\','+v+')">'+l+'</button>').join('')+'</div></div>';
  });
  h+='<button class="btn block primary" style="margin-top:16px" onclick="finishSession()">Зберегти тренування</button>';
  sheet(h);
}
function fbSet(ei,k,v){
  const en=ST.draft.entries[ei];
  en.fb=en.fb||{}; en.fb[k]=v; save();
  const pre=k==='sore'?'so':'wo', n=k==='sore'?4:4;
  for(let i=0;i<n;i++){const b=$('#'+pre+ei+'_'+i);if(b)b.style.cssText=i===v?'background:var(--accent);color:var(--accent-ink);border-color:transparent':''}
}
function finishSession(){
  const d=ST.draft, m=ST.mesos.find(x=>x.id===d.mesoId);
  d.entries.forEach(en=>{en.sets=en.sets.filter(s=>s.done)});
  d.entries=d.entries.filter(en=>en.sets.length);
  d.durationMin=Math.round((Date.now()-d.started)/60000);
  ST.sessions.unshift(d);
  // RP: apply feedback to next week's planned sets
  if(m&&!isDeload(m,d.week)&&d.week<m.weeks){
    d.entries.forEach(en=>{
      if(!en.fb||en.fb.sore===undefined||en.fb.work===undefined)return;
      const si=m.days[d.dayIdx].slots.findIndex(s=>s.exId===en.exId);
      if(si<0)return;
      const cur=plannedSets(m,d.dayIdx,si,d.week);
      const next=clamp(cur+setDelta(en.fb.sore,en.fb.work),1,10);
      for(let w=d.week+1;w<=m.weeks;w++)setPlanned(m,d.dayIdx,si,w,next+Math.floor((w-d.week-1)/2));
    });
  }
  ST.draft=null;save();closeSheet();NAV=[];
  toast('Тренування збережено');render();
  cloudPush();
}
