/* OVERHUMAN — screen: training
   Plan, day list, logger, supersets, per-muscle feedback after a session.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   SCREEN: train
   ============================================================ */
/* The week on screen. Looking at another week is a glance, not a setting: it
   is never stored, so the plan cannot get stuck on a week someone peeked at. */
let VW=null;
const viewWeek=m=>(VW&&VW.id===m.id)?VW.w:mesoWeek(m);
const rirLabel=(m,w)=>isDeload(m,w)?'5+':String(rirFor(m,w));
function pickWeek(id,w){const m=ST.mesos.find(x=>x.id===id);VW=(m&&w!==mesoWeek(m))?{id,w}:null;render()}

function viewTrain(){
  const m=ST.mesos.find(x=>x.active);
  if(ST.draft)return draftBanner()+viewTrainBody(m);
  return viewTrainBody(m);
}
function stimLine(st){return st.stim+' стим. повт.'+(st.unrated?' · без RIR: '+st.unrated:'')}
function draftBanner(){
  const d=ST.draft,s=sessionStats(d);
  return'<div class="card" style="border-color:var(--accent);margin-bottom:14px">'+
    '<div class="spread"><div><b>'+esc(d.dayName)+'</b><div class="tiny muted">Незавершене тренування · '+s.sets+' сетів · '+stimLine(s)+'</div></div>'+
    '<button class="btn primary sm" onclick="go(\'log\')">Продовжити</button></div></div>';
}
function brandBlock(){
  return'<img class="monogram" src="icon.png" alt="OVERHUMAN" width="88" height="88">'+
    '<div class="wordmark">OVERHUMAN</div>'+
    '<div class="tagline">Built, not born</div>'+
    '<div class="philosophy">Human is just the beginning.</div>';
}
function viewTrainBody(m){
  if(!m)return'<div class="empty">'+brandBlock()+
    '<b style="margin-top:26px">Програму не обрано</b>'+
    '<p class="sm">Обери готову програму або склади свою — сети, запас до відмови й розвантаження далі веде застосунок.</p>'+
    '<button class="btn primary" style="margin-top:14px" onclick="go(\'how\')">Обрати програму</button>'+
    '<div style="margin-top:10px"><button class="btn ghost sm" onclick="seedDemo()">Заповнити демо-даними</button></div></div>';

  const cur=mesoWeek(m), w=viewWeek(m), dl=isDeload(m,w), fin=mesoFinished(m);
  let h=trainSignals(m)+trainBento(m,w);
  h+='<div class="sectitle">Тижні</div>';
  h+='<div class="weeks" role="tablist">';
  for(let i=1;i<=totalWeeks(m);i++){
    const d=i>m.weeks;
    h+='<button class="'+(d?'dl':'')+'" role="tab" aria-current="'+(i===w)+'" onclick="pickWeek(\''+m.id+'\','+i+')">'+
      '<b>'+(d?'DL':'W'+i)+'</b><i>RIR '+rirLabel(m,i)+'</i></button>';
  }
  h+='</div>';

  if(dl)h+='<div class="card" style="margin-top:12px"><b class="sm">Тиждень розвантаження</b>'+
    '<p class="tiny muted" style="margin:7px 0 0">Половина сетів і повторів, вага першого тижня; у другій половині тижня — половина ваги. '+
    'Розвантаження — частина програми, не пауза в ній.</p></div>';

  h+='<div class="sectitle" style="margin-top:18px">Дні</div><div class="stack">';
  let doneN=0;
  m.days.forEach((d,i)=>{
    const done=dayDone(m,w,i); if(done)doneN++;
    const sets=d.slots.reduce((a,_,si)=>a+plannedSets(m,i,si,w),0);
    h+='<button class="daycard '+(done?'done':'')+'" onclick="startDay(\''+m.id+'\','+i+','+w+')">'+
      '<span class="idx">D'+(i+1)+'</span><span class="grow"><span class="nm">'+esc(d.name)+'</span>'+
      '<div class="tiny muted">'+d.slots.length+' вправ · '+sets+' сетів</div></span>'+
      (done?'<span class="pill ok">Готово</span>':'<span class="dim">›</span>')+'</button>';
  });
  h+='</div>';
  if(!fin&&w===cur&&doneN>0&&doneN<m.days.length)
    h+='<button class="btn sm ghost block" style="margin-top:10px" onclick="skipWeekRest(\''+m.id+'\','+w+')">Закрити тиждень без решти днів</button>';

  h+='<div class="row wrap" style="margin-top:16px">'+
     '<button class="btn sm" onclick="go(\'mesoEdit\',{id:\''+m.id+'\'})">План і обʼєм</button>'+
     '<button class="btn sm" onclick="go(\'how\')">Інша програма</button>'+
     '<button class="btn sm" onclick="go(\'exList\')">Вправи</button>'+
     '<button class="btn sm" onclick="go(\'acts\')">Активності</button></div>';
  return h;
}
function skipWeekRest(id,w){
  const m=ST.mesos.find(x=>x.id===id);
  confirmSheet('Закрити тиждень?','Дні, що лишились, вважатимуться пропущеними. План перейде до наступного тижня.','Закрити тиждень',function(){
    closeWeek(m,w);VW=null;render();
  });
}

/* What the block is telling the lifter. MRV is surfaced here, not buried. */
function trainSignals(m){
  let h='';
  if(mesoFinished(m))return'<div class="card" style="margin-bottom:14px"><b class="sm">Блок завершено</b>'+
    '<p class="tiny muted" style="margin:7px 0 0">Розвантаження позаду. Наступний блок починається знову з малого обʼєму.</p>'+
    '<div class="row" style="margin-top:12px"><button class="btn primary sm grow" onclick="startRepeat(\''+m.id+'\')">Повторити програму</button>'+
    '<button class="btn sm grow" onclick="go(\'how\')">Обрати іншу</button></div></div>';
  const sg=mesoSignals(m);
  /* In the deload nothing is left to act on; the finding is simply kept in view. */
  if(!sg.live)return sg.atMRV.length?'<div class="card" style="margin-bottom:14px"><b class="sm">MRV цього блоку: '+sg.atMRV.map(mn).join(', ')+'</b>'+
    '<p class="tiny muted" style="margin:7px 0 0">Ці межі збережено в профілі — наступний блок їх уже врахує.</p></div>':'';
  if(sg.endNow)h+='<div class="card" style="margin-bottom:14px"><b class="sm">Час на розвантаження</b>'+
    '<p class="tiny muted" style="margin:7px 0 0">Уперлись у MRV: '+sg.atMRV.map(mn).join(', ')+
    '. Це половина груп або більше — далі накопичувати нема куди.</p>'+
    '<button class="btn primary sm block" style="margin-top:12px" onclick="askEndAccumulation(\''+m.id+'\')">Почати розвантаження</button></div>';
  else if(sg.atMRV.length)h+='<div class="card" style="margin-bottom:14px"><b class="sm">MRV: '+sg.atMRV.map(mn).join(', ')+'</b>'+
    '<p class="tiny muted" style="margin:7px 0 0">Двічі поспіль не вдалось повторити повтори минулого тижня.'+
    (sg.rec.length?' Наступна сесія для цих груп — відновлювальна: половина сетів, повторів і ваги.':' Сетів тепер менше, ніж було на межі.')+'</p></div>';
  if(sg.watch.length)h+='<div class="card" style="margin-bottom:14px"><b class="sm">Повтори просіли: '+sg.watch.map(mn).join(', ')+'</b>'+
    '<p class="tiny muted" style="margin:7px 0 0">Один раз — ще не висновок. Сети не додаю; якщо повториться — це MRV.</p></div>';
  return h;
}
function askEndAccumulation(id){
  const m=ST.mesos.find(x=>x.id===id);
  confirmSheet('Почати розвантаження?','Тижні накопичення, що лишились, буде знято. Наступний тиждень — розвантаження.','Почати розвантаження',function(){
    if(endAccumulation(m)){VW=null;toast('Далі — тиждень розвантаження')}
    render();
  });
}
function startRepeat(id){
  const m=ST.mesos.find(x=>x.id===id); if(!m)return;
  activateMeso(repeatMeso(m));VW=null;NAV=[];toast('Новий блок розпочато');render();
}

/* The tab opens on what matters today, in tiles, before any list. */
function trainBento(m,w){
  const wk=weekStart(today());
  const done=ST.sessions.filter(s=>s.date>=wk);
  const planned=m?m.days.length:0;
  const st=stimIn(wk,addDays(wk,7));
  const bw=ST.profile.bw[0];
  const bt=bwTrend(14);
  const fin=!!m&&mesoFinished(m);
  const inWeek=m?m.days.filter((d,i)=>dayDone(m,w,i)).length:0;
  const nextIdx=(m&&!fin)?m.days.findIndex((d,i)=>!dayDone(m,w,i)):-1;
  const next=nextIdx>=0?m.days[nextIdx]:null;
  const pct=planned?Math.round(inWeek/planned*100):0;

  let h='<div class="bento">';
  h+=tile({cap:next?next.name:(fin?'Блок завершено':'Тиждень закрито'),
    sub:next?('D'+(nextIdx+1)+' · далі'):(fin?'час на новий':'усі дні зроблено'),
    cls:'tall'+(next?' acc':''),
    aside:ring(pct,inWeek+'/'+(planned||0)),
    onclick:next?("startDay('"+m.id+"',"+nextIdx+","+w+")"):''});
  h+=tile({cap:'Вага тіла',sub:bt?((bt.delta>0?'+':'')+bt.delta.toFixed(1)+' кг за 2 тижні'):'запиши в профілі',
    cls:'tall',value:bw?bw.kg:'—',unit:bw?'кг':''});
  h+=tile({cap:'Стимулюючі повтори',sub:'цього тижня'+(st.unrated?' · без RIR: '+st.unrated+' сетів':''),cls:'w2',
    value:st.stim,unit:'повт.',onclick:'stimSheet()'});
  h+='<div class="tile w2"><div class="cap">Активність</div>'+
     '<div class="sub" style="margin-bottom:12px">3 місяці</div>'+dotMonths(3)+'</div>';
  h+='</div>';
  return h;
}
function stimSheet(){
  sheet('<h3>Стимулюючі повтори</h3>'+
    '<p class="muted sm">Повтор росту — той, що зроблений близько до відмови: мʼяз уже повністю ввімкнений і рухається повільно. '+
    'У кожному сеті рахуються останні пʼять повторів перед відмовою: сет із запасом 2 дає три, із запасом 5 і більше — жодного.</p>'+
    '<p class="muted sm" style="margin-top:10px">Тоннаж цього не бачить: 100 кг на 10 разів із запасом 4 і 100 кг на 10 до відмови важать однаково, а дають різне.</p>'+
    '<p class="muted sm" style="margin-top:10px">Це орієнтир для порівняння своїх тижнів, а не вимір. Сети без записаного RIR не вгадуються — вони просто не входять у число.</p>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="closeSheet()">Зрозуміло</button>');
}

/* ---------- start / resume a session ---------- */
function startDay(mesoId,dayIdx,week){
  if(ST.draft){toast('Спочатку заверши поточне тренування');go('log');return}
  const m=ST.mesos.find(x=>x.id===mesoId);
  if(dayDone(m,week,dayIdx)){
    confirmSheet('Цей день уже записано','Почати його ще раз? У тижні зʼявиться друге тренування цього дня.','Почати ще раз',function(){beginDay(m,dayIdx,week)});
    return;
  }
  beginDay(m,dayIdx,week);
}
function beginDay(m,dayIdx,week){
  const day=m.days[dayIdx], dl=isDeload(m,week), st=m.mus||{};
  const entries=day.slots.map((sl,si)=>{
    const ex=exById(sl.exId), ks=ex?ex.pri:[];
    const rec=!dl&&ks.some(k=>st[k]&&st[k].rec==='due');            // RP recovery session for this muscle
    const back=!dl&&ks.some(k=>st[k]&&st[k].resume&&st[k].resume.week===week&&st[k].resume.day===dayIdx);
    let n=plannedSets(m,dayIdx,si,week); if(rec)n=Math.max(1,Math.ceil(n/2));
    const sg=suggestLoad(sl.exId,m,week,{dayIdx,lo:sl.repLow,hi:sl.repHigh,rec,minRIR:back?2:0});
    const rir=rec||dl?null:Math.max(targetRIR(m,week,sl.exId),back?2:0);
    const sets=[];
    for(let i=0;i<n;i++)sets.push({w:sg?sg.w:'',reps:'',rir:'',done:false,warm:false,fail:false});
    return{exId:sl.exId,sets,note:sl.note||'',rest:sl.rest||ST.settings.rest,hint:sg?sg.why:null,ss:null,rec,
      tgt:{w:sg?sg.w:null,reps:sg?sg.reps:null,rir,lo:sl.repLow||null,hi:sl.repHigh||null}};
  });
  ST.draft={id:uid(),date:today(),started:Date.now(),mesoId:m.id,week,dayIdx,fb:{},
    dayName:'D'+(dayIdx+1)+' · '+day.name+' · '+(dl?'DELOAD':'W'+week),entries};
  VW=null;save();go('log');
}

/* ============================================================
   SCREEN: logger
   ============================================================ */
let REST={end:0,ex:-1,t:null};
function targetLine(en){
  const t=en.tgt; if(!t)return'';
  const a=[];
  if(t.w!=null&&t.reps!=null)a.push((t.w>0?t.w+' кг × ':'')+t.reps+' повт.');
  else if(t.lo&&t.hi)a.push(t.lo+'–'+t.hi+' повт.');
  if(t.rir!=null)a.push('RIR '+t.rir);
  return a.length?'Ціль: '+a.join(' · '):'';
}
function viewLog(){
  const d=ST.draft;
  if(!d)return'<div class="empty"><b>Активного тренування немає</b></div>';
  const m=ST.mesos.find(x=>x.id===d.mesoId), st=sessionStats(d);
  const dur=Math.floor((Date.now()-d.started)/1000);
  const big='font-family:var(--font-display);font-size:19px';

  let h='<div class="card" style="position:sticky;top:0;z-index:10;margin-bottom:14px">'+
    '<div class="spread"><div class="grow"><b>'+esc(d.dayName)+'</b>'+
    '<div class="tiny muted">'+(m?(isDeload(m,d.week)?'Розвантаження · далеко від відмови':'Ціль тижня: RIR '+rirFor(m,d.week)):'—')+'</div></div>'+
    '<button class="btn primary sm" onclick="finishPrompt()">Завершити</button></div>'+
    '<div class="row" style="margin-top:12px;gap:18px">'+
    '<div><div class="tiny dim">Час</div><b class="num" id="durv" style="'+big+'">'+fmtDur(dur)+'</b></div>'+
    '<div><div class="tiny dim">Стим. повт.</div><b class="num" style="'+big+'">'+st.stim+'</b></div>'+
    '<div><div class="tiny dim">Сети</div><b class="num" style="'+big+'">'+st.sets+'</b></div>'+
    '<button class="btn ghost sm" style="margin-left:auto" onclick="showMuscles()">М’язи</button></div></div>';

  /* First session ever: say what RIR is before asking for it. */
  if(!ST.sessions.length)h+='<p class="tiny muted" style="margin:0 2px 14px">RIR — скільки повторів лишилось у запасі. '+
    'RIR 3: зупинись, коли міг би зробити ще три. Запиши вагу й повтори, постав галочку, а RIR — кнопкою біля сету.</p>';

  d.entries.forEach((en,ei)=>{
    const prev=lastPerf(en.exId,d.id), tl=targetLine(en);
    h+='<div class="card '+(en.ss?'ss':'')+'" style="margin-bottom:'+(en.ss&&d.entries[ei+1]&&d.entries[ei+1].ss===en.ss?'6px':'12px')+'">';
    if(en.ss)h+='<div class="sstag"><b>'+ssLetter(en.ss)+'</b>Суперсет'+
      (ssLast(ei)?' · останній, далі відпочинок':' · далі одразу наступна')+'</div>';
    h+='<div class="spread"><button class="grow" style="text-align:left" onclick="go(\'ex\',{id:\''+en.exId+'\'})">'+
       '<b style="font-size:16px">'+esc(exName(en.exId))+'</b></button>'+
       '<button class="iconbtn" onclick="exMenu('+ei+')">⋯</button></div>';
    h+='<div class="row wrap tiny" style="margin-top:8px">'+
       (en.rec?'<span class="pill warn">Відновлювальна</span>':'')+
       '<button class="pill" onclick="editRest('+ei+')">Відпочинок: '+fmtDur(en.rest)+'</button>'+
       '<button class="pill" onclick="editNote('+ei+')">'+(en.note?'Нотатка':'+ Нотатка')+'</button></div>';
    if(en.note)h+='<p class="tiny muted" style="margin:8px 0 0">'+esc(en.note)+'</p>';
    if(tl)h+='<p class="tiny" style="margin:8px 0 0"><b class="num">'+tl+'</b></p>';
    if(en.hint)h+='<p class="tiny" style="margin:4px 0 0;color:var(--signal)">'+esc(en.hint)+'</p>';

    h+='<div class="sets" style="margin-top:10px"><div class="sethead"><span>#</span><span>Вага</span><span>Повт.</span><span>RIR</span><span></span></div>';
    en.sets.forEach((s,si)=>{
      const ps=prev&&prev.entry.sets[si]&&prev.entry.sets[si].done?prev.entry.sets[si]:null;
      const pw=ps?ps.w:'кг', pr=(en.tgt&&en.tgt.reps!=null)?en.tgt.reps:(ps?ps.reps:'повт');
      h+='<div class="setrow '+(s.done?'done':'')+'">'+
        '<button class="n" onclick="toggleWarm('+ei+','+si+')" title="Розминковий">'+(s.warm?'<span style="color:var(--signal)">W</span>':(si+1-en.sets.slice(0,si).filter(x=>x.warm).length))+'</button>'+
        '<input type="number" inputmode="decimal" step="0.5" value="'+(s.w===''?'':s.w)+'" placeholder="'+pw+'" onchange="setVal('+ei+','+si+',\'w\',this.value)">'+
        '<input type="number" inputmode="numeric" value="'+(s.reps===''?'':s.reps)+'" placeholder="'+pr+'" onchange="setVal('+ei+','+si+',\'reps\',this.value)">'+
        '<button class="fbtn" aria-pressed="'+(!!s.fail)+'" onclick="rirPad('+ei+')">'+(s.fail?'ДО ВІДМ.':(s.rir===''?'RIR':(s.rir>=5?'5+':s.rir)))+'</button>'+
        '<button class="ck" onclick="doneSet('+ei+','+si+')">✓</button></div>';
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
/* RIR for every set of a movement in one sheet: one tap per set, and the value
   both the load suggestion and the stimulating-rep count depend on. */
function rirPad(ei){
  const en=ST.draft.entries[ei];
  const on='background:var(--accent);color:var(--accent-ink);border-color:transparent';
  let h='<h3>RIR для сетів</h3><p class="muted sm">Скільки повторів лишалось у запасі. 0 = до відмови.</p>';
  en.sets.forEach((s,si)=>{
    h+='<div class="lrow"><span class="grow sm">Сет '+(si+1)+(s.warm?' (W)':'')+'</span>'+
      [0,1,2,3,4,5].map(v=>'<button class="btn sm" style="padding:9px 11px;'+(s.rir===v?on:'')+'" onclick="setRir('+ei+','+si+','+v+')">'+(v===5?'5+':v)+'</button>').join('')+'</div>';
  });
  h+='<button class="btn block primary" style="margin-top:12px" onclick="closeSheet()">Готово</button>';
  sheet(h);
}
function setRir(ei,si,v){
  const s=ST.draft.entries[ei].sets[si];
  if(s.rir===v){s.rir='';s.fail=false}            // tap the same value again to clear it
  else{s.rir=v;s.fail=v===0}
  save();rirPad(ei);render();
}
function addSet(ei){
  const en=ST.draft.entries[ei],last=en.sets.filter(s=>!s.warm).slice(-1)[0];
  en.sets.push({w:last?last.w:'',reps:'',rir:'',done:false,warm:false,fail:false});save();render();
}
function addEntry(id){
  const sg=suggestLoad(id,null,0,{}), rr=repRange(exById(id));
  ST.draft.entries.push({exId:id,sets:[{w:sg?sg.w:'',reps:'',rir:'',done:false,warm:false,fail:false}],
    note:'',rest:ST.settings.rest,hint:null,ss:null,tgt:{w:null,reps:null,rir:null,lo:rr[0],hi:rr[1]}});
  save();closeSheet();render();
}
function exMenu(ei){
  const en=ST.draft.entries[ei];
  sheet('<h3>'+esc(exName(en.exId))+'</h3>'+
    '<div class="lrow"><button class="grow" style="text-align:left" onclick="moveEntry('+ei+',-1)">Вгору</button></div>'+
    '<div class="lrow"><button class="grow" style="text-align:left" onclick="moveEntry('+ei+',1)">Вниз</button></div>'+
    '<div class="lrow"><button class="grow" style="text-align:left" onclick="closeSheet();pickExercise(function(id){swapEntry('+ei+',id)})">Замінити вправу</button></div>'+
    '<div class="lrow"><button class="grow" style="text-align:left;color:var(--cool)" onclick="ssSheet('+ei+')">'+(en.ss?'Налаштувати суперсет':'Додати в суперсет')+'</button></div>'+
    '<div class="lrow"><button class="grow danger" style="text-align:left;color:var(--bad)" onclick="rmEntry('+ei+')">Прибрати вправу</button></div>');
}
/* A different movement has a different history: the load, the target and the
   reason shown under it are worked out again rather than carried over. */
function swapEntry(ei,id){
  const d=ST.draft,en=d.entries[ei],m=ST.mesos.find(x=>x.id===d.mesoId);
  const lo=en.tgt&&en.tgt.lo,hi=en.tgt&&en.tgt.hi;
  const sg=suggestLoad(id,m,d.week,{dayIdx:d.dayIdx,lo,hi,rec:en.rec});
  en.exId=id;en.hint=sg?sg.why:null;
  en.tgt={w:sg?sg.w:null,reps:sg?sg.reps:null,rir:(m&&!en.rec&&!isDeload(m,d.week))?targetRIR(m,d.week,id):null,lo:lo||null,hi:hi||null};
  en.sets.forEach(s=>{if(!s.done)s.w=sg?sg.w:''});
  save();closeSheet();render();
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
    ST.draft=null;save();NAV=[];skipRest();render();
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

/* ---------- finish: feedback belongs to the muscle group ----------
   RP reads soreness, pump and performance per muscle group. Two are asked;
   performance is measured from the sets just logged and only shown. */
const SORE=['Не боліло','Пройшла заздалегідь','Пройшла якраз вчасно','Ще болить'];
const PUMP=['Слабкий','Добрий','Максимальний'];
const PERF=[['Легше, ніж план','ok'],['За планом','ok'],['На межі','warn'],['Не дотягнув','bad']];
function draftDone(){
  const d=ST.draft;
  return Object.assign({},d,{entries:d.entries.map(en=>Object.assign({},en,{sets:en.sets.filter(s=>s.done)})).filter(en=>en.sets.length)});
}
function feedbackMuscles(sess){
  const ks=[];
  sess.entries.forEach(en=>{const ex=exById(en.exId);if(!ex||en.rec||!workSets(en).length)return;
    ex.pri.forEach(k=>{if(MUS[k]&&ks.indexOf(k)<0)ks.push(k)})});
  return ks;
}
function finishPrompt(){
  const d=ST.draft;
  const any=d.entries.some(e=>e.sets.some(s=>s.done));
  if(!any){toast('Жодного сету не відмічено');return}
  const m=ST.mesos.find(x=>x.id===d.mesoId), sess=draftDone();
  /* Asked only while there is a next accumulation week for the answers to move. */
  const ks=(m&&d.week<m.weeks)?feedbackMuscles(sess):[];
  if(!ks.length){
    sheet('<h3>Завершити тренування?</h3><p class="muted sm">Невідмічені сети не збережуться.</p>'+
      '<button class="btn block primary" style="margin-top:14px" onclick="finishSession()">Зберегти тренування</button>');
    return;
  }
  const perf=perfByMuscle(m,sess);
  let h='<h3>Як відновився і як зайшло</h3>'+
    '<p class="muted sm">Від цього залежить, скільки сетів буде наступного тижня — окремо для кожної групи. '+
    'Повтори питати не треба: їх видно із записаних сетів.</p>';
  ks.forEach(k=>{
    const before=ST.sessions.some(s=>s.mesoId===m.id&&s.week>=1&&s.entries.some(e=>{const x=exById(e.exId);return x&&x.pri.indexOf(k)>=0}));
    const p=perf[k]?PERF[perf[k].score]:null, f=d.fb&&d.fb[k]||{};
    h+='<div style="margin-top:16px"><div class="spread"><b class="sm">'+mn(k)+'</b>'+
      (p?'<span class="pill '+p[1]+'">Повтори: '+p[0]+'</span>':'<span class="pill">Повтори: нема з чим порівняти</span>')+'</div>';
    if(before)h+='<div class="tiny dim" style="margin:8px 0 4px">Крепатура після минулого разу</div><div class="row wrap">'+
      SORE.map((l,v)=>'<button class="btn sm" id="fs_'+k+'_'+v+'" style="'+(f.sore===v?FBON:'')+'" onclick="fbSet(\''+k+'\',\'sore\','+v+')">'+l+'</button>').join('')+'</div>';
    h+='<div class="tiny dim" style="margin:8px 0 4px">Памп сьогодні</div><div class="row wrap">'+
      PUMP.map((l,v)=>'<button class="btn sm" id="fp_'+k+'_'+v+'" style="'+(f.pump===v?FBON:'')+'" onclick="fbSet(\''+k+'\',\'pump\','+v+')">'+l+'</button>').join('')+'</div></div>';
  });
  h+='<button class="btn block primary" style="margin-top:18px" onclick="finishSession()">Зберегти тренування</button>';
  sheet(h);
}
const FBON='background:var(--accent);color:var(--accent-ink);border-color:transparent';
function fbSet(k,q,v){
  const d=ST.draft; d.fb=d.fb||{}; d.fb[k]=d.fb[k]||{};
  d.fb[k][q]=d.fb[k][q]===v?null:v; save();
  const pre=q==='sore'?'fs_':'fp_', n=q==='sore'?SORE.length:PUMP.length;
  for(let i=0;i<n;i++){const b=$('#'+pre+k+'_'+i);if(b)b.style.cssText=d.fb[k][q]===i?FBON:''}
}
/* What each reading did to next week, in words. */
const FBWHY={
  add:'відновлення є, стимулу ще мало',
  enough:'відновлення є, стимулу вже досить',
  intime:'крепатура пройшла якраз вчасно — більше не треба',
  sore:'мʼяз ще не відновився',
  sorehard:'ще болить, і повтори далися важко',
  hard:'повтори вийшли тільки ціною запасу',
  nodata:'немає відповідей — нічого не міняю',
  drop:'не вдалось повторити повтори минулого тижня. Один раз — ще не висновок',
  cap:'стеля сетів на сесію або на тиждень',
  last:'останній тиждень накопичення — далі розвантаження',
  recovered:'далі — сетів посередині між стартом і межею, RIR 2'
};
function finishSession(){
  const res=commitSession(ST.draft), m=res.meso;
  closeSheet();NAV=[];skipRest();
  render();
  /* The sheet appears when there is something to say. A first session has no
     earlier week to compare with, the last week has no next one to plan, and a
     session left unanswered changes nothing. */
  const quiet={deload:1,first:1,last:1,nodata:1};
  const rows=res.report.filter(r=>r.why!=='deload'&&r.why!=='first'&&r.why!=='last');
  const say=!!m&&rows.some(r=>!quiet[r.why]);
  if(!res.saved)toast('Не вдалось зберегти — пам’ять браузера заповнена');
  else if(!say)toast('Тренування збережено');
  if(say){
    let h='<h3>Тренування збережено</h3><div class="sectitle" style="margin-top:6px">Наступного тижня</div>';
    rows.forEach(r=>{
      let tag,cls='';
      if(r.why==='mrv'){tag='MRV';cls='bad'}
      else if(r.why==='drop'){tag='увага';cls='warn'}
      else if(r.why==='recovered'){tag='відновлено';cls='cool'}
      else if(r.d>0){tag='сети +'+r.d;cls='ok'}
      else if(r.d<0){tag='сети −'+(-r.d);cls='warn'}
      else tag='без змін';
      h+='<div class="lrow"><div class="grow"><span class="nm sm">'+mn(r.k)+'</span><div class="tiny muted">'+
        (r.why==='mrv'?'двічі поспіль не вдалось повторити повтори: це межа, близько '+r.mrv+' сетів на тиждень. Наступного разу — відновлювальна сесія: половина сетів, повторів і ваги'
          :FBWHY[r.why]||'')+'</div></div><span class="pill '+cls+'">'+tag+'</span></div>';
    });
    if(mesoSignals(m).endNow)h+='<p class="sm" style="margin-top:12px">Уперлась у межу половина груп або більше. Час закінчувати накопичення.</p>'+
      '<button class="btn block primary" style="margin-top:10px" onclick="closeSheet();askEndAccumulation(\''+m.id+'\')">Почати розвантаження</button>';
    h+='<button class="btn block '+(mesoSignals(m).endNow?'ghost':'primary')+'" style="margin-top:12px" onclick="closeSheet()">Готово</button>';
    sheet(h);
  }
  cloudPush();
}
