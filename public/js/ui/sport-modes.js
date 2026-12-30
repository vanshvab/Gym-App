/* OVERHUMAN — the person's own Sport modes: the editor, the picker, an added mode's page,
   Start / Stop, a past session by hand, Meditation and the ski seasons (Ivan, 21 Dec:
   «щоб щось можна ховати, щось можна додавати», «про спорт із вибору залу завжди першим…
   біг, плавання, велосипед, має бути по дефолту», and asked for Meditation — «Да, налаштовуємо.
   Запускаємо.»). The rules live in domain/sport-modes.js; this file draws them.

   The editor lives in Sport's edit mode (smoEditBlock). Screens (app.js): 'srun' Start / Stop and its result, 'slog' a past
   session, 'smhist' a mode's whole history. The picker is the shared full-screen search
   ('smode', ui/screen-search.js). */

/* The names and groups written out as whole keys, so the strings test sees each one used. */
const SMO_NAME_KEY={padel:'smode.n.padel',tennis:'smode.n.tennis',squash:'smode.n.squash',badminton:'smode.n.badminton',tabletennis:'smode.n.tabletennis',pickleball:'smode.n.pickleball',hike:'smode.n.hike',walk:'smode.n.walk',snow:'smode.n.snow',xcski:'smode.n.xcski',climb:'smode.n.climb',kayak:'smode.n.kayak',canoe:'smode.n.canoe',sup:'smode.n.sup',row:'smode.n.row',football:'smode.n.football',basketball:'smode.n.basketball',volleyball:'smode.n.volleyball',yoga:'smode.n.yoga',pilates:'smode.n.pilates',martial:'smode.n.martial',meditate:'smode.n.meditate'};
const SMO_GROUP_KEY={base:'smode.g.base',racket:'smode.g.racket',mountain:'smode.g.mountain',water:'smode.g.water',team:'smode.g.team',body:'smode.g.body'};
const smoName=k=>k==='gym'||(smoDef(k)&&smoDef(k).builtin)?t('nd.'+k):t(SMO_NAME_KEY[k]);
const smoIc=k=>k==='gym'?'gym':(smoDef(k)||{}).ic||'other';
const smoHM=ms=>{const d=new Date(ms);return pad2(d.getHours())+':'+pad2(d.getMinutes())};
/* A string with names in it that are never translated (a brand, a store, what the person typed): the sentence is
   escaped as text and each name goes in its own translate="no" span, so a page translator and the language
   sweeps leave the name alone. names: {placeholder: the name}. */
function smoTxt(key,params,names){
  const p=Object.assign({},params||{}), keys=Object.keys(names||{});
  keys.forEach(function(k,i){p[k]='\u0001'+i+'\u0002'});
  let h=esc(t(key,p));
  keys.forEach(function(k,i){h=h.split('\u0001'+i+'\u0002').join('<span translate="no">'+esc(names[k])+'</span>')});
  return h;
}
/* What a mode's page shows, said in the picker. */
function smoShows(k){
  const m=smoDef(k)||{};
  return t(m.mind?'smode.shows.mind':m.dist&&m.elev?'smode.shows.both':m.dist?'smode.shows.dist':m.elev?'smode.shows.elev':'smode.shows.load');
}
/* The kind and the Garmin word a session logged here is stored with, so it lands in its mode again. */
const SMO_WORD={padel:'padel',tennis:'tennis',squash:'squash',badminton:'badminton',tabletennis:'table_tennis',pickleball:'pickleball',
  xcski:'cross_country_skiing',climb:'climbing',kayak:'kayaking',canoe:'canoeing',sup:'stand_up_paddleboarding',row:'rowing',
  football:'football',basketball:'basketball',volleyball:'volleyball',yoga:'yoga',pilates:'pilates',martial:'martial_arts'};
function smoRecord(k,o){
  const m=smoDef(k)||{}, a={type:m.act||'other',date:o.date,dur:o.dur,source:'manual'};
  if(SMO_WORD[k])a.gtype=SMO_WORD[k];
  if(o.t)a.t=o.t; if(o.rpe>=1&&o.rpe<=10)a.rpe=o.rpe; if(o.note)a.note=String(o.note).slice(0,500);
  return a;
}

/* ---------- the editor: inside Sport's edit mode ----------
   Ivan, 21 Dec (typed): the eye and any adding, hiding or reordering of modes happen only after
   «Редагувати екран», and end with «Готово» (ui/card-edit.js) — as in the picture of Sport's edit mode.
   Out of edit mode there is no eye, no add and nothing to drag; Start and «Record past» are the page's own. */
function smoFoot(){return cedFoot('sport')}
function smoEditBlock(){
  if(!cedOn('sport'))return'';
  const row=function(m){
    const nm=smoName(m.k), last=m.k==='other';   // Other stays last: hidden or shown, never dragged
    return uiRow({pic:sportPic(m.k),raw:true,cls:'smo-row'+(m.on?'':' smo-off'),attr:(last?'':'data-sortrow ')+'data-k="'+m.k+'"',
      label:esc(nm),
      end:(m.on?'':'<span class="ced-hid">'+esc(t('cards.hidden'))+'</span>')+
        '<button type="button" class="ced-b" data-nosort aria-pressed="'+(!m.on)+'" aria-label="'+esc(t(m.on?'cards.hide':'cards.show',{name:nm}))+'" '+
          'onclick="smoEye(\''+m.k+'\')"><span class="ced-t">'+icon(m.on?'eye':'eyeOff',20)+'</span></button>'+
        (last?'':'<span class="smo-drag" aria-hidden="true">'+icon('drag',18)+'</span>')});
  }, all=smoList(), rows=all.filter(m=>m.k!=='other').map(row), other=all.filter(m=>m.k==='other').map(row);
  return'<div class="k-stack smoedit" id="smo_edit"><div class="sectitle">'+esc(t('smode.title'))+'</div>'+
    uiList([uiRow({pic:sportPic('gym'),raw:true,label:esc(t('nd.gym')),value:t('smode.always')})])+
    '<div class="k-list" data-sort="smoMoved" id="smo_list">'+rows.join('')+'</div>'+(other.length?uiList(other):'')+
    '<p class="tiny muted smo-foot">'+esc(t('smode.foot'))+'</p>'+
    uiList([uiRow({pic:uiPic('plus'),raw:true,label:esc(t('smode.add')),onclick:"openSearch('smode')",chev:true,attr:'id="smo_add"'})])+
    '</div>';
}
function smoEye(k){smoFlip(k);haptic('tap');render()}
function smoMoved(_,from,to){smoMove(from,to);render()}

/* ---------- the picker: the shared full-screen search ---------- */
function smoPickBody(q){
  q=String(q||'').trim().toLowerCase();
  const hit=k=>!q||smoName(k).toLowerCase().indexOf(q)>=0||k.indexOf(q)>=0;
  const row=function(k){
    const nm=smoName(k), m=smoList().find(x=>x.k===k), on=k==='gym'||(m&&m.on);
    if(on)return uiRow({pic:sportPic(k),raw:true,label:esc(nm),sub:esc(k==='gym'?t('smode.always'):smoShows(k)),
      end:'<span class="smo-tick" role="img" aria-label="'+esc(t('smode.isOn',{name:nm}))+'">'+icon('check',20)+'</span>'});
    return uiRow({pic:sportPic(k),raw:true,label:esc(nm),sub:esc(smoShows(k)),onclick:"smoPick('"+k+"')",
      attr:'aria-label="'+esc(t('smode.doAdd',{name:nm}))+'"',end:'<span class="smo-plus" aria-hidden="true">'+icon(m?'eyeOff':'plus',20)+'</span>'});
  };
  let h='';
  SMO_GROUPS.forEach(function(g){
    const ks=(g==='base'?['gym']:[]).concat(SMO_CAT.filter(m=>m.g===g).map(m=>m.k)).filter(hit);
    if(ks.length)h+=uiList(ks.map(row),t(SMO_GROUP_KEY[g]));
  });
  return h?'<div class="k-stack smopick">'+h+'</div>':'<p class="cl-quiet">'+esc(t('smode.none'))+'</p>';
}
searchDef('smode',{
  get title(){return t('smode.add')},
  get placeholder(){return t('smode.search')},
  label:function(){return t('smode.search')},
  body:smoPickBody
});
function smoPick(k){
  smoAdd(k); haptic('tap'); toast(t('smode.added',{name:smoName(k)}),{kind:'ok'});
  const box=document.getElementById('slocal'); if(box)box.innerHTML=smoPickBody(searchNow()); else render();
}

/* ---------- an added mode's page (and Meditation) ---------- */
/* Where this mode's workouts come from on their own, if anywhere: a watch that has sent some. */
function smoSource(){
  return (Array.isArray(ST.activities)?ST.activities:[]).some(a=>a&&a.source==='garmin')?GARMIN_NAME:'';
}
function smoActions(k){
  const r=smoRun();
  if(r&&!r.c&&r.k===k)return'<div class="k-stack endact">'+uiBtn(t('smode.open',{t:smoClock(r)}),"go('srun')",'primary',' id="smo_open"')+'</div>';
  return'<div class="k-stack endact">'+uiBtn(t('smode.start'),"smoGo('"+k+"')",'primary',' id="smo_start"')+
    uiBtn(t('smode.past'),"go('slog',{k:'"+k+"'})",'',' id="smo_past"')+'</div>';
}
/* The empty state names no brand (Ivan, 21 Dec: «А якщо людина користується не Garmin, а там… Whoop або… Polar…
   треба зробити щось універсальне»): what is connected, or one way to Connections. */
function smoEmpty(k){
  const m=smoDef(k)||{};
  if(m.mind)return'<div class="card ndsoon smoempty"><b class="sm">'+esc(t('smode.emptyT'))+'</b><p class="sm muted">'+esc(t('smode.emptyMind'))+'</p></div>';
  const src=smoSource();
  return'<div class="card ndsoon smoempty"><b class="sm">'+esc(t('smode.emptyT'))+'</b><p class="sm muted">'+
    (src?smoTxt('smode.emptySrc',{name:smoName(k)},{src:src}):esc(t(connAny()?'smode.emptyNone':'smode.emptyFile')))+'</p>'+
    (src?'':'<div class="k-stack endact">'+connBtn('',' id="smo_conn"')+'</div>')+'</div>';
}
function smoActRow(a,k){
  const src=a.source==='garmin'?garminSrc(a.dev):a.source==='manual'?t('smode.manual'):a.source==='file'?actFileSrc(a):a.source==='session'?t('nd.inGym'):a.source||'';
  const bits=[fmtD(a.date)+(a.t?' '+a.t:''),actTime(a.dur)];
  if(src)bits.push(src); if(a.rpe&&a.source==='manual')bits.push(t('smode.rpeOf',{n:a.rpe}));
  const m=smoDef(k)||{};
  const main=m.dist&&a.dist?t('acts.km',{v:fmtNum(Math.round(a.dist*10)/10)}):m.elev&&a.elev?fmtNum(Math.round(a.elev))+' '+t('nd.m'):
    (function(){const L=Math.round(loadOfAct(a).load||0);return L?String(L):''})();
  return uiRow({pic:sportPic(k),raw:true,label:esc(a.source==='session'||a.mach?actCalled(a):smoName(k)),sub:esc(bits.join(' · ')),
    end:main?'<span class="num actmain">'+esc(main)+'</span>':'',onclick:"actDetail('"+safeId(a.id)+"')"});
}
function smoWeekTiles(list,k){
  const ws=weekStart(today()), w=smoSum(list,ws,addDays(ws,7)), p=smoSum(list,addDays(ws,-7),ws), m=smoDef(k)||{};
  if(!w.n)return list.length?'<div class="sectitle">'+esc(t('nd.week'))+'</div><div class="card ndsoon ndweek0"><p class="sm muted">'+
    esc(t('nd.weekNone',{d:fmtD(list[0].date).replace(/ /g,'\u00a0')}))+'</p></div>':'';
  const hrs=v=>Math.round(v/6)/10, d=hrs(w.dur)-hrs(p.dur);
  const tiles=[{label:t('nd.workouts'),value:String(w.n)},
    {label:t('nd.time'),value:fmtNum(hrs(w.dur))+' '+t('nd.h'),sub:d||p.dur?t('nd.vsLast',{d:fmtSigned(Math.round(d*10)/10,1)||'0',u:t('nd.h')}):''}];
  if(m.dist&&w.dist)tiles.push({label:t('nd.distance'),value:fmtNum(Math.round(w.dist*10)/10)+' '+t('nd.km')});
  if(m.elev&&w.elev)tiles.push({label:t('nd.climb'),value:fmtNum(Math.round(w.elev))+' '+t('nd.m')});
  if(!m.dist&&!m.elev){
    const L=Math.round(list.filter(a=>a.date>=ws&&a.date<addDays(ws,7)).reduce((s,a)=>s+(loadOfAct(a).load||0),0));
    if(L)tiles.push({label:t('smode.load'),value:fmtNum(L)});
    if(w.hrAvg)tiles.push({label:t('smode.hrAvg'),value:String(w.hrAvg)});
  }
  return'<div class="sectitle">'+esc(t('nd.week'))+'</div>'+uiTiles(tiles);
}
function smoPage(k){
  if(k==='meditate')return mindPage();
  const list=smoActs(k), parts=[];
  if(!list.length)parts.push(smoEmpty(k));
  else parts.push(smoWeekTiles(list,k));
  if(k==='yoga')parts.push(breathEntry());
  parts.push(smoActions(k),calBlock(k));
  const routes=routesEntry(k); if(routes)parts.push(routes);      // real routes on a map (ui/screen-routes.js)
  if(typeof exploredRow==='function')parts.push(exploredRow(k));                                     // My map on Hike and Walk (ui/screen-explored.js)
  if(k==='snow'&&list.length)parts.push(smoSeasonBlock(list));
  if(list.length)parts.push('<div class="sectitle">'+esc(t('nd.recent'))+'</div>'+uiStack(uiList(list.slice(0,5).map(a=>smoActRow(a,k))),
    list.length>5?'<button class="exmore" onclick="go(\'smhist\',{k:\''+k+'\'})">'+esc(t('nd.allHist',{n:list.length}))+'</button>':''));
  parts.push(smoFoot());
  return parts;
}
/* One mode in Analytics: the last four weeks and twelve weeks of time. */
function smoStats(k){
  const list=k==='meditate'?mindSorted():smoActs(k), T=today(), parts=[];
  if(!list.length)return[smoEmpty(k)];
  const s4=smoSum(list,addDays(T,-27),addDays(T,1));
  const tiles=k==='meditate'?[{label:t('smode.sessions'),value:String(s4.n)},{label:t('smode.minutes'),value:fmtNum(Math.round(s4.dur))}]:
    [{label:t('nd.workouts'),value:String(s4.n)},{label:t('nd.time'),value:fmtNum(Math.round(s4.dur/6)/10)+' '+t('nd.h')}];
  parts.push('<div class="sectitle">'+esc(t('nd.sum4'))+'</div>'+uiTiles(tiles));
  const w0=weekStart(T), wk=[];
  for(let i=11;i>=0;i--){const a=addDays(w0,-7*i);wk.push(Object.assign({from:a},smoSum(list,a,addDays(a,7))))}
  parts.push('<div class="sectitle">'+esc(t('nd.weeks12'))+'</div><div class="card">'+weeksChart(wk)+'</div>');
  return parts;
}
/* A mode's whole history, by month. */
function viewSmHist(p){
  const k=p&&smoDef(p.k)?p.k:'other', list=k==='meditate'?mindSorted():smoActs(k);
  let h='',mo='',rows=[];
  const flush=()=>{if(rows.length)h+=uiList(rows);rows=[]};
  list.forEach(function(a){
    const m=a.date.slice(0,7);
    if(m!==mo){flush();mo=m;const dt=new Date(a.date+'T00:00:00');h+='<div class="actmo">'+esc(dt.toLocaleDateString(LOC(),{month:'long'})+' '+dt.getFullYear())+'</div>'}
    rows.push(k==='meditate'?mindRow(a):smoActRow(a,k));
  });
  flush();
  return uiScreen({title:smoName(k)+' · '+t('nd.history'),body:sportIn(k,'<div class="k-stack">'+h+'</div>')});
}

/* ---------- Meditation ---------- */
const mindName=r=>r.pat&&breathOf(r.pat)?breathName(r.pat):t('smode.n.meditate');
function mindRow(r){
  return uiRow({pic:sportPic('meditate'),raw:true,cls:'smo-mind',label:esc(mindName(r)),
    /* the note is the person's own words: never translated */
    sub:esc(fmtD(r.date)+(r.t?' '+r.t:'')+' · '+(r.src==='timer'?t('smode.timer'):t('smode.manual')))+(r.note?' · <span translate="no">'+esc(r.note)+'</span>':''),
    end:'<span class="num actmain">'+esc(t('smode.min',{n:fmtNum(r.dur)}))+'</span>'+
      delBtn(t('smode.delT'),t('smode.delB'),function(){mindRm(r.id);render()})});
}
function mindPage(){
  const list=mindSorted(), parts=[];
  if(!list.length)parts.push(smoEmpty('meditate'));
  else{
    const ws=weekStart(today()), w=smoSum(list,ws,addDays(ws,7));
    parts.push('<div class="sectitle">'+esc(t('nd.week'))+'</div>'+uiTiles([{label:t('smode.sessions'),value:String(w.n)},{label:t('smode.minutes'),value:fmtNum(Math.round(w.dur))}]));
  }
  parts.push(breathEntry());
  parts.push(smoActions('meditate'),calBlock('meditate'));
  if(list.length)parts.push('<div class="sectitle">'+esc(t('smode.recentS'))+'</div>'+uiStack(uiList(list.slice(0,5).map(mindRow)),
    list.length>5?'<button class="exmore" onclick="go(\'smhist\',{k:\'meditate\'})">'+esc(t('nd.allHist',{n:list.length}))+'</button>':''));
  parts.push(smoFoot());
  return parts;
}

/* ---------- Start / Stop ---------- */
function smoClock(r){
  const s=Math.max(0,Math.floor(((r.t1||r.tp||Date.now())-r.t0)/1000)), h=Math.floor(s/3600), m=Math.floor(s/60)%60;
  return(h?h+':'+pad2(m):String(m))+':'+pad2(s%60);
}
function smoGo(k){if(cardioOf(k).length)return cardioOpen({mode:k});if(k!=='meditate'&&safetyFirst(()=>smoGo(k)))return;smoStart(k);go('srun')}
function smoStopNow(){smoStop();haptic('success');render()}
/* The clock on the running screen moves by itself; nothing is redrawn for it. */
if(typeof setInterval==='function')setInterval(function(){
  if(typeof document==='undefined')return;
  const el=document.getElementById('sr_clock'); if(!el)return;
  const r=smoRun(); if(r&&!r.t1)el.textContent=smoClock(r);
},1000);
function viewSrun(){
  const r=smoRun();
  if(!r)return uiScreen({title:t('nd.scSport'),body:'<p class="sm muted">'+esc(t('smode.nothing'))+'</p>'});
  if(r.c)return viewCardioRun(r);                   // cardio on a machine or outdoors (ui/cardio.js)
  if(r.br&&!r.t1)return viewBreathRun(r);            // breathing with a rhythm (ui/breath.js)
  const nm=r.br?breathName(r.br.k):smoName(r.k), a=smoHM(r.t0);
  if(!r.t1)return uiScreen({title:nm,body:sportIn(r.k,'<div class="k-stack smorun">'+
      '<p class="sm muted">'+esc(t('smode.since',{t:a}))+'</p>'+
      '<b class="num smoclock" id="sr_clock" role="timer" aria-live="off">'+esc(smoClock(r))+'</b>'+
      uiTiles([{label:t('smode.hr'),value:'—',sub:t('smode.hrAfter')},{label:t('smode.started'),value:a,sub:t('smode.todayW')}])+
      '<p class="tiny muted">'+esc(t('smode.bg',{t:a}))+'</p></div>'),
    bar:uiBtn(t('smode.stop'),'smoStopNow()','primary grow',' id="sr_stop"')});
  const b=smoHM(r.t1), mins=Math.max(1,Math.round((r.t1-r.t0)/60000)), mind=r.k==='meditate';
  const w=mind?null:smoOverlap(r.t0,r.t1);
  const head=uiTiles([{label:t('smode.time'),value:actTime(mins),sub:t('smode.span',{a:a,b:b})}].concat(
    w&&w.hr?[{label:t('smode.hr'),value:String(w.hr),sub:w.hrMax?t('smode.hrMax')+' '+w.hrMax:''}]:[]));
  if(w){
    const s=new Date(w.date+'T'+w.t+':00').getTime();
    return uiScreen({title:nm,body:'<div class="k-stack">'+head+
      '<div class="card"><b class="sm">'+esc(t('smode.fromWatch'))+'</b><p class="sm muted">'+
        esc(t('smode.matched',{src:garminSrc(w.dev),a:w.t,b:smoHM(s+w.dur*60000)}))+'</p></div>'+
      uiList([smoActRow(w,smoOfAct(w))])+'</div>',
      bar:uiBtn(t('smode.done'),'smoKeepWatch()','primary grow',' id="sr_done"')});
  }
  return uiScreen({title:nm,body:'<div class="k-stack smoform">'+head+
    (mind?'':'<div class="k-group"><div class="k-sec">'+esc(t('smode.rpe'))+'</div>'+smoRpeChips('sr')+
      '<p class="tiny muted">'+esc(t('smode.rpeHint'))+'</p></div>'+
      '<div class="card"><p class="sm muted" id="sr_load">'+esc(t('smode.noHr'))+'</p></div>')+
    uiField({id:'sr_note',label:t('smode.note'),place:t('smode.notePh')})+
    '<div class="k-stack endact">'+uiBtn(t('smode.discard'),'smoDiscard()','ghost',' id="sr_discard"')+'</div></div>',
    bar:uiBtn(t('smode.save'),'smoSaveRun()','primary grow',' id="sr_save"')});
}
/* Effort 1–10 as chips; the answer is kept in a hidden field so the draft carries it. */
function smoRpeChips(pre){
  return'<input type="hidden" id="'+pre+'_rpe" value="">'+uiChips([1,2,3,4,5,6,7,8,9,10].map(n=>[String(n),String(n)]),'',"smoRpe_"+pre);
}
function smoRpeSet(pre,v,el){
  const inp=document.getElementById(pre+'_rpe'); if(!inp)return;
  inp.value=v;
  const box=el&&el.closest('.k-chips'); if(box)[].forEach.call(box.children,function(c){const on=c===el;c.classList.toggle('on',on);c.setAttribute('aria-pressed',String(on))});
  const r=smoRun(), mins=pre==='sr'&&r&&r.t1?Math.max(1,Math.round((r.t1-r.t0)/60000)):+((document.getElementById(pre+'_dur')||{}).value||0);
  const L=Math.round(loadOfAct({type:'other',dur:mins,rpe:+v,date:today()}).load||0);
  const out=document.getElementById(pre+'_load'); if(out&&L)out.textContent=t('smode.loadIs',{n:fmtNum(L)});
  uiDirty(inp); if(typeof uiFormKeep==='function')uiFormKeep();
}
function smoRpe_sr(v,el){smoRpeSet('sr',v,el)}
function smoRpe_sl(v,el){smoRpeSet('sl',v,el)}
function smoSaveRun(){
  const r=smoRun(); if(!r||!r.t1)return;
  const mins=Math.max(1,Math.round((r.t1-r.t0)/60000)), note=String(($('#sr_note')||{}).value||'').trim();
  const o={date:iso(r.t0),t:smoHM(r.t0),dur:mins,note:note};
  if(r.k==='meditate')mindAdd(Object.assign(o,{src:'timer'},r.br?{pat:r.br.k}:{}));
  else{o.rpe=+(($('#sr_rpe')||{}).value||0);addAct(smoRecord(r.k,o))}
  uiFormDone('srun:'+r.t0); smoRunClear(); if(typeof liveEnd==='function')liveEnd(true); toast(t('smode.saved'),{kind:'ok'}); navBack();
}
function smoKeepWatch(){const r=smoRun();if(r){uiFormDone('srun:'+r.t0);trnRecEnd(r,false)}smoRunClear();navBack()}
function smoDiscard(){
  confirmSheet(t('smode.discardT'),t('smode.discardB'),t('smode.discardOk'),function(){const r=smoRun();if(r){uiFormDone('srun:'+r.t0);trnRecEnd(r,false);cardioUnplan(r)}smoRunClear();if(typeof liveEnd==='function')liveEnd(false);navBack()});
}

/* ---------- a past session, by hand ---------- */
function viewSlog(p){
  const k=p&&smoDef(p.k)?p.k:'other', mind=k==='meditate';
  return uiScreen({title:smoName(k),body:'<div class="k-stack smoform">'+
    '<h3 class="sm">'+esc(t('smode.pastT'))+'</h3>'+
    '<label class="k-field"><span class="k-flabel">'+esc(t('smode.date'))+'</span><input type="date" id="sl_date" value="'+today()+'" max="'+today()+'" oninput="uiDirty(this)"></label>'+
    '<label class="k-field"><span class="k-flabel">'+esc(t('smode.dur'))+'</span><input type="text" inputmode="numeric" id="sl_dur" autocomplete="off" value="" oninput="uiDirty(this);smoSlogLoad()"></label>'+
    (mind?'':'<div class="k-group"><div class="k-sec">'+esc(t('smode.rpe'))+'</div>'+smoRpeChips('sl')+
      '<p class="tiny muted">'+esc(t('smode.rpeHint'))+'</p></div><div class="card"><p class="sm muted" id="sl_load">'+esc(t('smode.noHr'))+'</p></div>')+
    '<label class="k-field"><span class="k-flabel">'+esc(t('smode.note'))+'</span><input type="text" id="sl_note" autocomplete="off" placeholder="'+esc(t('smode.notePh'))+'" value="" oninput="uiDirty(this)"></label>'+
    '</div>',bar:uiBtn(t('smode.save'),"smoSaveLog('"+k+"')",'primary grow k-idle',' data-save id="sl_save"')});
}
function smoSlogLoad(){const v=($('#sl_rpe')||{}).value;if(v){const c=document.querySelector('.k-chips .k-chip.on');smoRpeSet('sl',v,c)}}
function smoSaveLog(k){
  const dur=Math.round(+String(($('#sl_dur')||{}).value||'').replace(',','.'));
  if(!(dur>0)){const f=$('#sl_dur');if(f)f.focus();return}
  const date=String(($('#sl_date')||{}).value||today()).slice(0,10), note=String(($('#sl_note')||{}).value||'').trim();
  if(k==='meditate')mindAdd({date:date,dur:dur,note:note,src:'manual'});
  else addAct(smoRecord(k,{date:date,dur:dur,note:note,rpe:+(($('#sl_rpe')||{}).value||0)}));
  uiFormDone('slog:'+k); toast(t('smode.saved'),{kind:'ok'}); navBack();
}
uiFormDef('slog',{get title(){return t('smode.pastT')},open:function(f,id){go('slog',{k:String(id||'').split(':')[1]||'other'})}});
uiFormDef('srun',{get title(){const r=smoRun();return r&&r.c?cardioName(r.c.k):t('smode.timer')},open:function(){go('srun')}});
/* After a draw: the forms keep what is typed (ui/form-draft.js). */
function smoAfterRender(now){
  brMount(); plrMount(); trnMount(); pltMount(); cardioPicsAhead(); cardioGpsAhead();
  const cur=NAV.length?NAV[NAV.length-1]:null;
  if(now==='slog'&&cur)uiFormDraft('slog:'+((cur.params||{}).k||'other'),'.k-screen');
  if(now==='srun'){const r=smoRun();if(r&&r.t1&&document.getElementById('sr_note'))uiFormDraft('srun:'+r.t0,'.k-screen');cardioCalc()}
  /* a draft's effort comes back as a value; the chip shows it */
  ['sr','sl'].forEach(function(pre){
    const inp=document.getElementById(pre+'_rpe'); if(!inp||!inp.value)return;
    const c=[].find.call(document.querySelectorAll('.k-chips .k-chip'),x=>x.textContent===inp.value);
    if(c&&!c.classList.contains('on'))smoRpeSet(pre,inp.value,c);
  });
}

/* ---------- ski seasons ---------- */
/* The seasons of a mode's days, newest first, and the one being shown: the stored choice, or the newest. */
function smoSeasonsOf(list){return smoSeasons(list,smoSouth(list),a=>loadOfAct(a).load)}
function smoSeasonAt(all){return Math.max(0,all.findIndex(s=>s.id===viewOf('sport.season','')))}
function smoSeasonCur(list){const all=smoSeasonsOf(list);return all.length?all[smoSeasonAt(all)].id:''}
function smoSeasonBlock(list){
  const all=smoSeasonsOf(list);
  if(!all.length)return'';
  const i=smoSeasonAt(all), s=all[i], p=all[i+1]||null;
  const dd=x=>fmtD(x).replace(/ /g,'\u00a0');
  const vs=(n,u)=>p?t('smode.vs',{d:fmtSigned(n,0)+(u?' '+u:''),s:p.id}):'';
  const nav=(to,lab,ic,on)=>'<button type="button" class="k-btn ghost smo-snav" aria-label="'+esc(lab)+'"'+(on?' onclick="viewSet(\'sport.season\',\''+to+'\');render()"':' disabled')+'>'+icon(ic,20)+'</button>';
  const hrs=v=>Math.round(v/60);
  const tiles=[
    {label:t('smode.days'),value:String(s.nDays),sub:p?vs(s.nDays-p.nDays):t('smode.firstS')},
    {label:t('nd.time'),value:fmtNum(hrs(s.dur))+' '+t('nd.h'),sub:vs(hrs(s.dur)-hrs(p?p.dur:0),t('nd.h'))},
    {label:t('smode.climb'),value:fmtNum(Math.round(s.elev))+' '+t('nd.m'),sub:vs(Math.round(s.elev-(p?p.elev:0)),t('nd.m'))},
    {label:t('smode.load'),value:fmtNum(Math.round(s.load)),sub:vs(Math.round(s.load-(p?p.load:0)))}];
  if(s.longest)tiles.push({label:t('smode.longest'),value:actTime(s.longest.dur),sub:dd(s.longest.date)});
  if(s.hrMax)tiles.push({label:t('smode.hrMax'),value:String(s.hrMax),sub:p&&p.hrMax?p.hrMax+' · '+p.id:''});
  const days=q=>q?list.filter(a=>a.date>=q.from&&a.date<q.to):null, X=snowSeasonParts(snowSeason(days(s)),p?snowSeason(days(p)):null,p?p.id:'');
  tiles.splice(1,0,...X.tiles);
  return uiStack('<div class="card smo-season" id="smo_season">'+nav(all[i+1]?all[i+1].id:'',t('smode.prevS'),'back',!!all[i+1])+
      '<span class="smo-sname"><b>'+esc(t('smode.season',{s:s.id}))+'</b><span class="tiny muted">'+esc(dd(s.first)+' – '+dd(s.last))+'</span></span>'+
      nav(i>0?all[i-1].id:'',t('smode.nextS'),'fwd',i>0)+'</div>',X.top,uiTiles(tiles),X.soon);
}
