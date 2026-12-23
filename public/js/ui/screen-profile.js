/* OVERHUMAN — screen: profile
   Account, bodyweight, history, data in and out.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   SCREEN: profile
   ============================================================ */
/* "More": who you are at the top, three figures, then everything else as
   tiles that open in a sheet — the shape MacroFactor's More tab and Hevy's
   profile both settled on. The old page stacked every card of settings,
   integrations, weight and data one under another, a scroll of forms. */
/* Which figure the chart on "More" shows. A choice, so it is kept rather
   than lost on the next reload (core/view.js). */
const ME_CHARTS={dur:1,vol:1,sets:1,bw:1};
const MECH=()=>{const k=viewOf('me.chart','dur');return ME_CHARTS[k]?k:'dur'};
/* One card, redrawn alone, with the tapped switch kept where the finger is: a full render() let the page above
   or below change height and carried the control away from the finger (Ivan, 13 Dec, Analytics > Gym). */
const mechS=(k,el)=>{viewSet('me.chart',k);const e=document.getElementById('mechart');
  uiKeep(el,()=>{if(e)e.outerHTML=tr(meChart({noWeight:e.getAttribute('data-nw')==='1'}));else render()})};
/* The three doors under Friends as pictures (Ivan, 23 Dec: «іконки треба переробити… Зал і стан, дуже погана іконка»):
   a dumbbell with a plaster, a drop, a weight stack with its pin. public/img/more, one file per theme. */
const mePic=n=>'<img src="img/more/'+n+'-'+bplTheme()+'.webp" alt="" width="44" height="44">';
function viewMe(){
  const p=ST.profile,bw=p.bw[0],acc=signedIn()?CL().user:null;
  const name=p.name||(acc&&(acc.name||acc.handle))||tr('Профіль');
  const ini=name.split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'O';
  const first=ST.sessions.length?ST.sessions[ST.sessions.length-1].date:null;
  /* Trained weeks in a row — the same rule and number as the Training card
     (weekStreak, domain/training.js). */
  const streak=weekStreak();
  let h='<div class="mehead" role="button" onclick="setSheet()">'+avaHtml('meava',ini)+''+
    '<div class="grow"><b>'+esc(name)+'</b><span>'+
      (acc?'@'+esc(acc.handle)+(first?' · ':''):'')+(first?esc(t('profile.since',{date:fmtDate(first,{day:'numeric',month:'long',year:'numeric'}).replace(/\s*р\.$/,'')})):'')+'</span></div>'+
    '<button class="iconbtn mehgear" aria-label="'+esc(tr('Налаштування'))+'" onclick="event.stopPropagation();setSheet()">'+icon('settings',22)+'</button></div>';
  h+='<div class="mestats">'+
    '<div><b class="num">'+ST.sessions.length+'</b><span>'+esc(tr('тренувань'))+'</span></div>'+
    '<div><b class="num">'+streak+'</b><span>'+esc(tr('тижнів поспіль'))+'</span></div>'+
    '<div><b class="num">'+(bw?fmtNum(bw.kg)+'<small>'+esc(tr('кг'))+'</small>':'—')+'</b><span>'+esc(tr('вага'))+'</span></div></div>';
  /* the twelve-week chart is in Analytics, the history strip in Sport, Body in Health (R1, R2) */
  /* signed out: Sign in, first thing under the name; then Admin (the owner), Bring a friend and Friends (ui/more-friends.js) */
  h+=signInTop()+frTop();
  h+=meNeeds();
  const inj=injuries().length, lp=learnProposals().length;
  /* Each thing in one place only. History is the strip below, weight is in
     the chart above, settings are the gear in the header. */
  const T=[
    /* Friends is the card above the tiles (Ivan, 22 Dec, variant 2; ui/more-friends.js) */
    /* The screen that holds sleep, HRV, resting heart rate, Body Battery,
       readiness and everything that is not a lifting session. It existed,
       it was routed, and nothing in the app led to it: Ivan imported a
       Garmin archive, the data landed correctly, and he could not find a
       single number of it. A screen with no way in is a screen that is not
       there. */
    /* the list of all activities is Analytics · Overall → «Усі активності» (Ivan, 11 Dec; ia.md 7 №3) */
    [mePic('gym'),'Зал і стан',inj?'Травм: '+inj:'Що обходити','gymSheet()'],
    /* the cycle, one tap to all of it (Ivan, 14 Dec: "Може є сенс додати в more?"); its own icon, the ring */
    (typeof cycleMoreTile==='function'?cycleMoreTile():null),
    [mePic('limits'),'Мої межі',lp?t('learn.props',{n:lp}):t('learn.tile'),"go('learn')",lp]
    /* import and data is the row «Імпорт і експорт» of More · Data below (Ivan, 11 Dec; ia.md 7 №3) */
  ].filter(Boolean);
  h+='<div class="metiles'+(T.length===3?' three':'')+'">'+T.map(([ic,t,sub,fn,n])=>'<button class="metile" onclick="'+fn+'">'+
    '<span class="metic">'+(ic.charAt(0)==='<'?ic:icon(ic,20))+'</span>'+badge(n||0)+'<b>'+esc(tr(t))+'</b><span>'+esc(tr(sub))+'</span></button>').join('')+'</div>';
  h+=ndDataGroup();          // Connections + Import and export, one group (ui/screen-connect.js)
  return h;
}
/* A friend request the Friends card already shows with its Accept is not repeated here (frShowsAsks).
   More · «Needs you»: what the More tab's badge is made of, one row each, so the number on the tab
   has a place on the screen that says what it is (Ivan, 20 Dec, variant A). The rows are the More
   tab's list from tabNeeds (ui/pulse-ui.js), the same list its badge adds up; nothing waiting, no
   section. The measurement check-in is Health's (its card there), never More's (Ivan, 20 Dec:
   «тільки в Health його можна робити»). */
const ME_NEED={friends:['userPlus','profile.req','profile.reqN',"setCrew('friends');go('crew')"],chats:['comment','profile.msg','profile.msgN',"setCrew('chats');go('crew')"],
  invites:['calendar','profile.inv','profile.invN',"setCrew('invites');go('crew')"],learn:['trendUp','profile.learn','learn.props',"go('learn')"]};
function meNeeds(){
  const rows=tabNeeds('me').filter(function(x){return ME_NEED[x.k]&&!(x.k==='friends'&&frShowsAsks())}).map(function(x){
    const d=ME_NEED[x.k];
    return uiRow({pic:uiPic(d[0]),raw:true,label:esc(t(d[1])),onclick:d[3],cls:'k-wrapv',
      attr:'data-need="'+x.k+'" aria-label="'+esc(t(d[2],{n:x.n}))+'"',end:badge(x.n),chev:true});
  });
  return rows.length?uiBlocks([uiStack(uiList(rows,t('profile.needs')))]):'';
}

/* The chart Hevy keeps at the top of a profile: twelve weeks, one figure at
   a time, picked under it. Bodyweight is one of the figures, with its own
   button to log today's weight, so it has no second home. */
/* noWeight: the new design's Analytics draws it without the Weight mode (R3) — weight lives in Health. */
function meChart(o){
  const noW=!!(o&&o.noWeight), mech=noW&&MECH()==='bw'?'dur':MECH();
  const W=12,w0=weekStart(today()),wk=[];
  for(let i=W-1;i>=0;i--){const a=addDays(w0,-7*i),ss=ST.sessions.filter(x=>x.date>=a&&x.date<addDays(a,7));
    wk.push({a,dur:ss.reduce((t,x)=>t+(x.durationMin||0),0),vol:ss.reduce((t,x)=>t+sessionStats(x).vol,0),sets:ss.reduce((t,x)=>t+sessionStats(x).sets,0)})}
  const cur=wk[wk.length-1];
  const head={dur:cur.dur>=60?(Math.round(cur.dur/6)/10).toLocaleString(LOC())+' '+tr('год'):cur.dur+' '+tr('хв'),
    vol:histVol(cur.vol),sets:cur.sets+' '+plural3(cur.sets,'сет','сети','сетів')}[mech];
  let h='<div class="card mechart" id="mechart" data-nw="'+(noW?1:0)+'"><div class="mech">';
  let body='';
  if(mech==='bw'){
    const bwp=ST.profile.bw.slice(0,40).reverse(),wp=weightPace(),last=ST.profile.bw[0];
    h+='<div><b class="num">'+(last?fmtNum(last.kg)+' '+tr('кг'):'—')+'</b>'+
      (wp?'<span>'+esc(tr(weightPaceText(wp)))+'</span>':'<span>'+esc(tr('вага тіла'))+'</span>')+'</div>'+
      '<button class="btn sm primary" onclick="bwSheet()">'+icon('plus',14)+' '+esc(tr('Вага'))+'</button>';
    body=bwp.length>1?lineChart(bwp.map(b=>({l:fmtD(b.date),v:b.kg})),{label:'Вага тіла'}):'<p class="muted sm center" style="padding:28px 0">'+esc(tr('Запиши вагу хоча б двічі'))+'</p>';
  }else{
    h+='<div><b class="num">'+esc(head)+'</b><span>'+esc(tr('цього тижня'))+'</span></div><span class="tiny dim">'+esc(tr('12 тижнів'))+'</span>';
    const k=mech, f=v=>k==='vol'?(v>=1000?Math.round(v/100)/10:v):v;
    body=barChart(wk.map((x,i)=>({l:fmtD(x.a),v:f(k==='dur'?Math.round(x.dur/6)/10:x[k]),c:i===wk.length-1?'var(--hi)':'color-mix(in srgb,var(--hi) 55%,transparent)'})),
      {h:170,values:false,label:tr('За тижнями')});
  }
  h+='</div><div class="mebody">'+body+'</div>'+
    '<div class="seg mech-seg">'+[['dur','Тривалість'],['vol','Обʼєм'],['sets','Сети'],['bw','Вага']].filter(x=>!(noW&&x[0]==='bw')).map(([k,t])=>
      '<button aria-pressed="'+(mech===k)+'" data-k="mech-'+k+'" onclick="mechS(\''+k+'\',this)">'+esc(tr(t))+'</button>').join('')+'</div></div>';
  return h;
}
function bwSheet(){
  const p=ST.profile,bw=p.bw[0],bwp=p.bw.slice(0,30).reverse(),wp=weightPace();
  sheet('<h3>Вага тіла</h3>'+
    '<div class="row"><input type="text" inputmode="decimal" autocomplete="off" step="0.1"  id="bwin" aria-label="'+esc(t('a11y.bodyWeight'))+'" placeholder="'+(bw?bw.kg:'—')+'" class="grow">'+
    '<button class="btn primary" onclick="logBW();closeSheet();render()">Записати</button></div>'+
    (bwp.length>1?'<div class="chartbox" style="margin-top:14px">'+
      /* The first days of a period are marked on the line: water peaks on
         day one, and the measurement reads it as fat. Seeing the bump land
         on the mark is worth more than being told a number. */
      lineChart(bwp.map(b=>({l:fmtD(b.date),v:b.kg,date:b.date})),
        {label:'Вага тіла',mark:(typeof cycleMarks==='function'?cycleMarks(bwp):[])})+'</div>':'')+
    (wp?'<p class="tiny muted" style="margin:10px 0 0">'+esc(tr('Темп за 3 тижні'))+': <b class="num">'+esc(tr(weightPaceText(wp)))+'</b></p>':''));
}
/* Settings, all in one place and in the order a person looks for them: who
   they are, how they train, how they eat, how the app looks, what is
   private. Every switch takes effect on the tap; only the identity lines
   (name, sex, date of birth) wait for "Зберегти", because two of them are
   kept for good. The screen redraws in place, so nothing jumps. */
/* Settings is a screen of its own, the iOS Settings way, and so is each of
   its sections: they are pushed on top of it and their Back returns to it at
   the same scroll (ui/nav.js), its own Back to where it was opened from.
   It used to be a full-height sheet whose sections replaced it with a short
   one, so the popup hopped between two heights on every step and on a theme
   switch (Ivan, 20 Dec: «Дивно працює. Попереднє меню тоді не має напевно
   бути попапом. Треба виправити.»). A short answer asked from a row (warm-up,
   sounds, who sees your workouts) is still a sheet, over the Settings screen.
   setSheet(), appSheet(), notifSheet() and idSheet() keep their names: every
   caller, including a sheet's "‹ Settings" link, now lands on the screen. */
const SET_SCREENS=['settings','setApp','setNotif','setId','access','accAi','accDet'];
const setTop=()=>NAV.length?NAV[NAV.length-1].screen:null;
function setSheet(){
  if(SHEET)closeSheet();
  const i=NAV.map(x=>x.screen).lastIndexOf('settings');
  /* Settings is already open (a switch on it was flipped, or a section above
     it steps back): it is drawn again where it is, at its scroll. */
  if(i>=0&&NAV.slice(i+1).every(x=>SET_SCREENS.indexOf(x.screen)>=0)){if(i<NAV.length-1)NAV.length=i+1;render()}
  else go('settings');
  if(typeof askVersion==='function')askVersion();
}
/* A section: drawn again where it is when it is already on top, else pushed. */
/* A section of Settings: true when it has to be pushed (the caller writes the go() itself, so the route is
   reachable as written — test/reachable.test.js); already on top, it is drawn again in place. */
function setOpen(scr){
  if(SHEET)closeSheet();
  if(setTop()===scr){render();return false}
  return true;
}
function viewSettings(){
  PREST=ST.settings.rest||150;
  const sec=t=>'<div class="setsec">'+esc(tr(t))+'</div>';
  const eff=effortScale(), cc=ST.settings.cycleCarbs===false?'off':'on';
  let h='';
  /* Who they are is one row that opens; nobody needs their own name and
     email laid out every time they come to change the rest time. */
  const p=ST.profile, acc=signedIn()?CL():null, nm=p.name||'';
  h+=signInTop();
  h+=sec('Профіль')+'<button class="card idsum" onclick="idSheet()">'+
    avaHtml('idav',(nm||'?').trim().charAt(0).toUpperCase())+
    '<span class="grow" style="min-width:0"><b>'+esc(nm||tr('Без імені'))+'</b><small>'+esc(acc&&acc.email?acc.email:tr('Не увійдено'))+'</small></span>'+
    (acc?'':signDotHtml())+icon('fwd',16)+'</button>';
  /* The routine every time in the app is read from (ui/screen-day.js). */
  h+=dayLinkRow();
  /* Who sees your workouts (ui/screen-crew.js), signed in only. */
  if(typeof visRow==='function')h+=visRow();
  h+=sec('Тренування')+'<div class="card setcard">'+
    '<div class="setrow2"><span>'+esc(tr('Як питати про зусилля'))+'</span><div class="seg">'+
      Object.keys(EFFORT_SCALES).map(k=>'<button aria-pressed="'+(eff===k)+'" onclick="setEffort(\''+k+'\')">'+esc(tr(EFFORT_SHORT[k]||EFFORT_SCALES[k].n))+'</button>').join('')+'</div>'+
      '<p class="tiny dim" style="margin:8px 0 0">'+esc(tr(EFFORT_SCALES[eff].d))+'</p></div>'+
    '<div class="setrow2 setinline"><span>'+esc(tr('Відпочинок між сетами'))+'</span>'+
      '<b class="num" id="p_rest">'+fmtRest(PREST)+'</b>'+
      '<span class="istep"><button aria-label="−" onclick="restStep(-1)">'+icon('minus',18)+'</button><i></i><button aria-label="+" onclick="restStep(1)">'+icon('plus',18)+'</button></span></div>'+
    switchRow(t('warm.auto'),autoWarmOn(),'setAutoWarmS',{sub:t('warm.autoSub')})+
    /* warm-up and cool-down blocks: the answer, the question a tap away (ui/screen-train.js wcRow) */
    (typeof wcRow==='function'?wcRow():'')+
    soundsRow()+
    switchRow('Рахувати розминкові сети в підсумках',!!ST.settings.countWarm,'setWarmS',{sub:'Сети й тоннаж у тренуванні, історії та графіках. В обʼєм за тиждень проти MEV/MAV/MRV і в прогресію розминка не йде ніколи.'})+
    (typeof asksWellbeing==='function'?switchRow(t('well.switchL'),asksWellbeing(),'setWellS'):'')+
    '</div>';
  const fm=typeof foodMode==='function'?foodMode():'soft';
  h+=sec('Харчування')+'<div class="card setcard">'+
    '<div class="setrow2" id="p_fmode"><span>'+esc(t('food.modeLbl'))+'</span><div class="seg">'+
      [['pro','food.modePro'],['soft','food.modeSoft']].map(x=>'<button aria-pressed="'+(fm===x[0])+'" onclick="setFoodModeS(\''+x[0]+'\')">'+esc(t(x[1]))+'</button>').join('')+'</div>'+
      '<p class="tiny dim" style="margin:8px 0 0">'+esc(t(fm==='pro'?'food.modeProSub':'food.modeSoftSub'))+'</p></div>'+
    switchRow('Більше вуглеводів у дні тренувань',cc==='on','setCCS2',{sub:'Тижнева сума та сама — змінюється лише розподіл по днях'})+
    switchRow('Трекер води',waterOn(),'setWaterS')+
    /* the caffeine card under the water (Ivan, 15 Dec: a switch for optional cards; ui/screen-supps.js) */
    (typeof cafCardOn==='function'?switchRow(t('food.cafSetRow'),cafCardOn(),'setCafCardS',{sub:t('food.cafSetSub')}):'')+
    /* The hours themselves are asked in a sheet of their own: four questions
       with the proposed plan under them reads as help, four more fields in a
       column of settings reads as homework. */
    '<div class="setrow2 setinline"><span>'+esc(tr('Коли їсти'))+'</span>'+
      '<button class="btn sm" onclick="mealSheet()">'+
      esc(tr(typeof mwOn==='function'&&mwOn()?'Налаштовано':'Налаштувати'))+'</button></div>'+
    '</div>';
  /* one row to More · Data → Connections, where Garmin and Claude live (Ivan, 11 Dec) */
  h+=sec('Інтеграції')+'<button class="card idsum" id="p_conn" onclick="connectOpen()"><span class="grow" style="min-width:0"><b>'+esc(t('nd.conn'))+'</b>'+
    '<small>'+esc(t('nd.connSub'))+'</small></span>'+icon('fwd',16)+'</button>';
  if(signedIn()){
    const ps=typeof pushState==='function'?pushState():'none';
    h+=sec('Сповіщення')+'<button class="card idsum" onclick="notifSheet()"><span class="grow" style="min-width:0"><b>'+esc(tr('Сповіщення'))+'</b>'+
      '<small>'+esc(tr(ps==='on'&&notifPrefs().quiet.on?'Увімкнено · тихі години':{on:'Увімкнено',off:'Вимкнено',denied:'Заборонено в телефоні',home:'Потрібен значок на головному екрані',none:'Браузер не підтримує'}[ps]||'Вимкнено'))+'</small></span>'+icon('fwd',16)+'</button>';
  }
  /* Theme, language and units are set once and then left alone: one row
     that says what they are, the switches a tap away. */
  const thN={'':'Як у системі',dark:'Темна',light:'Світла'}[ST.settings.theme||''];
  h+=sec('Застосунок')+
    /* the tab shortcuts as a list, for whoever never holds a tab (ui/tabs.js, viewTabsc) */
    '<button class="card idsum" id="p_tabsc" onclick="go(\'tabsc\')"><span class="grow" style="min-width:0"><b>'+esc(t('tabsc.settingsRow'))+'</b>'+
      '<small>'+esc(t('tabsc.settingsSub'))+'</small></span>'+icon('fwd',16)+'</button>'+
    '<button class="card idsum" onclick="appSheet()"><span class="grow" style="min-width:0">'+
    '<b>'+esc(tr('Тема, мова, одиниці'))+'</b><small>'+esc(tr(thN))+' · '+(LANGUAGE()==='en'?'English':'Українська')+' · '+esc(tr('кг'))+'</small></span>'+icon('fwd',16)+'</button>';
  /* Asked only of someone it can concern; the answer is already intimate. */
  /* Every permission in one place (ui/screen-access.js); the switches below stay where they are too. */
  h+=sec('Приватне')+(typeof accSettingsRow==='function'?'<div class="k-list">'+accSettingsRow()+'</div>':'')+'<div class="card setcard">'+(typeof consentRows==='function'?consentRows():'')+(typeof researchRow==='function'?researchRow():'')+
    (SEX()==='m'?'':pillRow('Менструальний цикл',[['1','Є цикл'],['0','Немає циклу']],cycleAsked()?(hasCycle()?'1':'0'):'','setCycleS'))+
    (SEX()!=='m'&&hasCycle()&&typeof cycleWhereNote==='function'?'<p class="tiny dim" style="margin:8px 0 0">'+esc(cycleWhereNote())+'</p>'+cycleSettingsLink():'')+'</div>';
  /* Signing out and deleting the account live in one place only, the Profile screen this page opens
     with (viewSetId; Ivan, 21 Dec: «sign out і delete аккаунт повинен бути лише в одному місці … в кабінеті
     в профайлі»). test/account-one-place.test.js holds it. */
  /* Which build is running, so "is it updated?" has an answer on the phone. */
  h+='<p class="tiny dim center" style="margin:22px 0 4px">OVERHUMAN · <span id="appver">'+esc(APPVER?APPVER.replace('overhuman-',''):'…')+'</span></p>';
  /* one block, so the sections keep the spacing they had (.setsec), not the kit's gap between every row */
  return uiScreen({title:t('profile.settings'),body:'<div class="setpage">'+h+'</div>'});
}
const EFFORT_SHORT={rir:'RIR',rpe:'RPE',none:'Не питати'};
function setWarmS(v){ST.settings.countWarm=v==='1';save();setSheet();render()}
/* Off is stored as false, never as a missing field (CLAUDE.md, State). */
function setAutoWarmS(v){ST.settings.autoWarm=v==='1';save();setSheet();render()}
/* Stored as a value with the moment it was chosen: the weekly report says
   when a week was re-read in another mode. */
function setFoodModeS(v){
  ST.settings.foodMode=v==='pro'?'pro':'soft';ST.settings.foodModeAt=Date.now();save();setSheet();render();
  toast(t('food.modeSet',{mode:t(v==='pro'?'food.modePro':'food.modeSoft')}),{kind:'ok'});
}
function setCCS(v){ST.settings.cycleCarbs=v==='on';save();setSheet();render()}
function setWellS(v){setAskWellbeing(v==='1');setSheet();render()}
function profileSheet(){setSheet()}
function setGoalS(g){if(ageCutAsk(g,function(){setGoalS(g)}))return;setGoal(g);setSheet()}
function setThemeS(t){setTheme(t);appSheet()}
function setLangS(l){setLang(l);appSheet()}
/* Notifications, laid out the way iOS lays out an app's own: one switch that
   lets them through at all, then each kind in its group, then quiet hours.
   With the main switch off nothing below it is shown — there is nothing to
   tune yet. The hours appear only once quiet hours are on. */
function notifSheet(){if(setOpen('setNotif'))go('setNotif')}
function viewSetNotif(){
  const st=typeof pushState==='function'?pushState():'none', on=st==='on';
  const sec=t=>'<div class="setsec">'+esc(tr(t))+'</div>';
  const scr=b=>uiScreen({title:t('profile.notif'),body:'<div id="notifsh">'+b+'</div>'});
  let h='';
  if(st==='home')h+='<div class="card setcard"><button class="swrow" onclick="pushHomeSheet()">'+icon('bell',18)+
    '<span class="grow"><span class="swl">'+esc(tr('Дозволити сповіщення'))+'</span><span class="tiny dim swsub">'+esc(tr('На iPhone — коли OVERHUMAN на головному екрані'))+'</span></span>'+icon('fwd',16)+'</button></div>';
  else if(st==='none')h+='<div class="card setcard"><div class="swrow">'+icon('bell',18)+'<span class="grow"><span class="swl">'+esc(tr('Дозволити сповіщення'))+'</span><span class="tiny dim swsub">'+esc(tr('Цей браузер не вміє сповіщень'))+'</span></span></div></div>';
  else if(st==='denied')h+='<div class="card setcard"><div class="swrow">'+icon('bell',18)+'<span class="grow"><span class="swl">'+esc(tr('Дозволити сповіщення'))+'</span><span class="tiny dim swsub">'+esc(tr('Заборонено в налаштуваннях телефона. Дозволь там сповіщення для OVERHUMAN.'))+'</span></span></div></div>';
  else h+='<div class="card setcard">'+switchRow('Дозволити сповіщення',on,'pushSet',{icon:'bell'})+'</div>';
  if(!on)return scr(h);
  const sp=suppState(), hasSupp=suppMine().length>0;
  const th=trainRemindOn();
  h+=sec('Тренування')+'<div class="card setcard">'+
    switchRow('Кінець відпочинку',notifOn('rest'),'notifSetRest',{icon:'timer',sub:'Коли телефон заблоковано'})+
    switchRow('День тренування',th,'notifSetTrain',{icon:'train',sub:t('day.morning')})+
'</div>';
  h+=sec('Друзі')+'<div class="card setcard">'+
    switchRow('Повідомлення',notifOn('msg'),'notifSetMsg',{icon:'comment'})+
    switchRow('Запити в друзі',notifOn('friends'),'notifSetFriends',{icon:'crew'})+
    switchRow('Запрошення на тренування',notifOn('invite'),'notifSetInvite',{icon:'calendar'})+
    switchRow('За годину до спільного',notifOn('invsoon'),'notifSetInvSoon',{icon:'clock'})+'</div>';
  h+=sec('Нагадування')+'<div class="card setcard">'+
    (hasSupp?switchRow('Добавки',!!sp.remind,'notifSetSupp',{icon:'pill',sub:'У час прийому'})
      :'<button class="swrow" onclick="openTarget(\'supps\')">'+icon('pill',18)+'<span class="grow"><span class="swl">'+esc(tr('Добавки'))+'</span><span class="tiny dim swsub">'+esc(tr('Спершу додай добавки'))+'</span></span>'+icon('fwd',16)+'</button>')+
    switchRow('Заміри',msSet().on,'notifSetMeasure',{icon:'ruler',sub:'У день замірів'})+
    switchRow(t('day.mealsRemind'),mealRemindOn(),'notifSetMeals',{icon:'food',sub:t('day.mealsRemindSub')})+
    (waterOn()?switchRow('Вода',waterRemindOn(),'notifSetWater',{icon:'drop',sub:t('day.waterSub')})
      :'<button class="swrow" onclick="setSheet()">'+icon('drop',18)+'<span class="grow"><span class="swl">'+esc(tr('Вода'))+'</span><span class="tiny dim swsub">'+esc(tr('Спершу увімкни трекер води'))+'</span></span>'+icon('fwd',16)+'</button>')+'</div>';
  const q=notifPrefs().quiet;
  h+='<div class="card setcard" style="margin-top:22px">'+
    switchRow('Тихі години',!!q.on,'notifSetQuiet',{icon:'sleep',sub:'Без звуку. Кінець відпочинку — завжди зі звуком.'})+
    (q.on?quietStep('Від','from',q.from)+quietStep('До','to',q.to):'')+'</div>';
  return scr(h);
}
function hourStep(label,fn,v){
  return'<div class="setrow2 setinline"><span>'+esc(tr(label))+'</span><b class="num">'+String(v).padStart(2,'0')+':00</b>'+
    '<span class="istep"><button aria-label="−" onclick="'+fn+'(-1)">'+icon('minus',18)+'</button><i></i>'+
    '<button aria-label="+" onclick="'+fn+'(1)">'+icon('plus',18)+'</button></span></div>';
}
function notifSetTrain(v){ST.settings.trainRemind=v==='1';save();planSync();notifSheet()}
function notifSetMeals(v){ST.settings.mealRemind=v==='1';save();planSync();notifSheet()}
function notifSetInvSoon(v){notifFlip('invsoon',v)}
function notifSetWater(v){waterState().remind=v==='1';save();planSync();notifSheet()}
function quietStep(label,k,v){
  return'<div class="setrow2 setinline"><span>'+esc(tr(label))+'</span><b class="num">'+String(v).padStart(2,'0')+':00</b>'+
    '<span class="istep"><button aria-label="−" onclick="notifQuietStep(\''+k+'\',-1)">'+icon('minus',18)+'</button><i></i>'+
    '<button aria-label="+" onclick="notifQuietStep(\''+k+'\',1)">'+icon('plus',18)+'</button></span></div>';
}
function notifFlip(k,v){notifPrefs().off[k]=v!=='1';save();notifSync();planSync();notifSheet();if(k==='rest'&&typeof restSync==='function')restSync()}
function notifSetRest(v){notifFlip('rest',v)}
function notifSetMsg(v){notifFlip('msg',v)}
function notifSetFriends(v){notifFlip('friends',v)}
function notifSetInvite(v){notifFlip('invite',v)}
function notifSetSupp(v){suppState().remind=v==='1';save();suppSync();notifSheet()}
function notifSetMeasure(v){ST.settings.msRemind=v==='1';save();remindSync();notifSheet()}
function notifSetQuiet(v){notifPrefs().quiet.on=v==='1';save();notifSync();notifSheet()}
function notifQuietStep(k,d){const q=notifPrefs().quiet;q[k]=((q[k]+d)%24+24)%24;save();notifSync();notifSheet()}
function appSheet(){if(setOpen('setApp'))go('setApp')}
function viewSetApp(){
  return uiScreen({title:t('profile.app'),body:
    '<div class="setpage"><div class="card setcard">'+
    setSegRow('Тема',[['','Як у системі'],['dark','Темна'],['light','Світла']],ST.settings.theme||'','setThemeS')+
    setSegRow('Мова · Language',[['uk','Українська'],['en','English']],LANGUAGE(),'setLangS')+
    setSegRow(t('profile.units'),[['kg',t('profile.kg')],['lb',t('profile.lbLater')]],'kg','',['lb'])+'</div></div>'});
}
/* A setting with two or three answers on the Settings screens is the kit's switch (uiSeg); .setpage in index.html
   draws it the way these rows looked as hand-drawn .seg (Ivan, 20 Dec: «Це мене влаштовує»). `off`: answers
   shown but not offered yet (pounds), drawn disabled. */
function setSegRow(label,items,cur,fn,off){
  let h=uiSeg({id:'set-'+fn+label.length,label:label,items:items,cur:cur,act:fn?fn+'({v})':''});
  (off||[]).forEach(function(v){const i=items.findIndex(function(x){return x[0]===v});
    h=h.replace('data-i="'+i+'"','data-i="'+i+'" disabled')});
  return'<div class="setrow2"><span>'+esc(label)+'</span>'+h+'</div>';
}
function dataSheet(){
  const has=ST.sessions.some(x=>x.imp||x.hevy)||(ST.imports||[]).length;
  sheet('<h3>Дані</h3>'+
    '<div class="menu"><button onclick="exportData()"><span>Експорт резервної копії</span>'+icon('upload',18)+'</button>'+
    '<button onclick="closeSheet();importSheet()"><span>Відновити з копії</span>'+icon('download',18)+'</button></div>'+
    '<div class="menu" style="margin-top:12px"><button onclick="closeSheet();go(\'progImport\')"><span>Перенести програму</span><i>›</i></button>'+
      /* This row is the import. It used to be called "Історія з інших
         застосунків", which describes what arrives rather than what the
         button does, and Ivan went looking for the import and reported that
         it had disappeared — from this very sheet, with the row in front of
         him. The tile that opens the sheet says "Імпорт"; so does the row
         that performs it, and the description carries what it takes. */
      '<button onclick="closeSheet();importFilesSheet()"><span>Імпорт: Garmin, Hevy, MacroFactor</span><i>›</i></button>'+
    (has?'<button onclick="closeSheet();coverageSheet()"><span>Що вже імпортовано</span><i>›</i></button>':'')+'</div>'+
    '<p class="tiny muted" style="margin:12px 2px 0">Усі дані лежать лише в цьому браузері. Роби експорт перед зміною телефона.</p>'+
    '<button class="pioff" onclick="closeSheet();wipe()">Очистити все</button>');
}
/* Everything the first run does not ask about lives here. */
/* A setting with two to four answers is a segmented control: one track, the
   chosen answer raised. Loose pills read as tags, not as a choice. */
/* The switch hands over '1' / '0'; carb cycling stores 'on' / 'off'. */
function setCCS2(v){setCCS(v==='1'?'on':'off')}
function pillRow(label,opts,cur,fn){
  return'<div class="setrow2"><span>'+label+'</span><div class="seg" role="group" aria-label="'+esc(label)+'">'+
    opts.map(o=>'<button aria-pressed="'+(cur===o[0])+'" onclick="'+fn+'(\''+o[0]+'\')">'+o[1]+'</button>').join('')+'</div></div>';
}
function settingsCard(){
  return'<div class="sectitle">Налаштування</div><div class="card">'+
    pillRow('Тема',[['','Як у системі'],['dark','Темна'],['light','Світла']],ST.settings.theme||'','setTheme')+
    pillRow('Мова · Language',[['uk','Українська'],['en','English']],LANGUAGE(),'setLang')+
    '<div class="setrow2"><span>Одиниці</span><div class="seg"><button aria-pressed="true">кг</button>'+
    '<button disabled style="opacity:.45">фунти — пізніше</button></div></div></div>';
}
function setGoal(g){if(ageCutAsk(g,function(){setGoal(g)}))return;switchGoal(g);render()}
function setWaterS(v){setWaterOn(v==='1');setSheet();render()}
function setCycleS(v){setCycle(v==='1');setSheet();render()}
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
  return gymCard()+'<div class="sectitle">Інтеграції</div><div class="card">'+
    '<div class="lrow"><div class="grow"><span class="nm sm">Імпорт з інших застосунків</span>'+
    '<div class="tiny dim">'+(bits.length?'Перенесено — '+bits.join(', '):'Hevy, MacroFactor і будь-який інший файл CSV: тренування, вага, заміри, їжа')+'</div></div>'+
    '<button class="btn sm" onclick="importFilesSheet()">Обрати файли</button></div>'+
    (bits.length||(ST.imports||[]).length?'<div class="lrow"><div class="grow"><span class="nm sm">Що звідки</span>'+
      '<div class="tiny dim">Яке джерело які дати покриває, де прогалини'+(excl?' · неповних днів їжі: '+excl:'')+'</div></div>'+
      '<button class="btn sm" onclick="coverageSheet()">Показати</button></div>':'')+
    soon('Strava')+soon('Garmin')+'</div>';
}
function logBW(){
  const v=decNum($('#bwin').value); if(!v){toast('Введи вагу');return}
  addBW(v);render();
}
/* ---------- who you are ----------
   The account's identity, each line with its own rule: the name can change
   once in half a year, the email and sex are set once and kept for good,
   the year of birth (age is worked out from it, so it moves on its own) is
   changed only on request. Locked lines say so and say why, rather than
   just refusing the tap. */
const NAME_EVERY=182, SUPPORT_MAIL='hello@overhuman.app';
function nameFreeFrom(){const a=ST.profile.nameAt;return a?addDays(a,NAME_EVERY):null}
function nameLocked(){const f=nameFreeFrom();return!!(f&&f>today())}
function meIdentity(keep){
  /* Values only. Why a line cannot be edited is said when someone taps it,
     not printed under every line every time. */
  const p=ST.profile, acc=signedIn()?CL():null, sx=SEX(), by=BORN();
  const why=t=>' onclick="toast(\''+esc(tr(t)).replace(/'/g,"\\'")+'\')"';
  let h='<div class="menu idlist">';
  h+=nameLocked()
    ?'<button class="idrow"'+why('Імʼя можна змінити раз на пів року')+'><span class="idk">Імʼя</span><span class="idv"><b>'+esc(p.name||'—')+'</b></span></button>'
    :'<label class="idrow"><span class="idk">Імʼя</span><span class="idv"><input type="text" id="p_n" value="'+esc(keep?keep.name:(p.name||''))+'" placeholder="'+esc(tr('Як тебе звати'))+'"></span></label>';
  /* The email of the account. A line only when it is known: "Sign in with email" stood here until the app asked for the
     account before anything else (Ivan, 22 Dec; ui/screen-signin.js). */
  if(acc&&acc.email)h+='<button class="idrow"'+why('Пошту привʼязано до акаунта, вона не змінюється')+'><span class="idk">'+esc(tr('Пошта'))+'</span><span class="idv"><b>'+esc(acc.email)+'</b></span></button>';
  h+=sx
    ?'<button class="idrow"'+why('Стать задається один раз: від неї залежать формули й норми')+'><span class="idk">'+esc(tr('Стать'))+'</span><span class="idv"><b>'+esc(tr(sx==='m'?'Чоловік':'Жінка'))+'</b></span></button>'
    :'<button type="button" class="idrow" id="p_sx" data-v="" onclick="sexAsk()"><span class="idk">'+esc(t('profile.sex'))+'</span>'+
      '<span class="idv"><span id="p_sxv" class="muted">'+esc(t('profile.sexNone'))+'</span></span>'+icon('fwd',16)+'</button>';
  /* A set date of birth opens the change request on a tap. */
  const bd=BDAY();
  h+=bd
    ?'<button class="idrow" onclick="ageRequest()"><span class="idk">'+esc(tr('Народження'))+'</span><span class="idv idrowv"><b>'+bdayLong(bd)+'</b><span class="idage">'+(ageNow()||'—')+' '+esc(tr('р.'))+'</span></span></button>'
    :'<div class="idrow"><span class="idk">'+esc(tr('Народження'))+'</span><span class="idv">'+dtField('p_bd',{kind:'date',min:'1920-01-01',max:addDays(today(),-365*10),start:(by?by+'-06-15':addDays(today(),-365*25)),
        icon:'calendar',empty:by?'Уточнити дату':'Вказати дату',onpick:bdayPick})+'</span></div>';
  const ht=HEIGHT();
  h+='<label class="idrow"><span class="idk">'+esc(tr('Зріст'))+'</span><span class="idv idnum"><input type="number" id="p_ht" inputmode="numeric" min="120" max="230" value="'+(keep&&keep.height!=null?esc(keep.height):(ht||''))+'" placeholder="—" onchange="setHeight(this.value)"><i>'+esc(tr('см'))+'</i></span></label>';
  /* Where they are from, signed in only (ui/screen-location.js): a line of who they are, so it sits
     here and not in Settings (Ivan, 15 Dec: «Це треба щоб було в налаштуванні профілю»). The same
     row as before — #p_loc, its line, locOpen() — drawn in the card's own style. */
  if(signedIn()&&typeof locLine==='function')
    h+='<button type="button" class="idrow" id="p_loc" onclick="locOpen()"><span class="idk">'+esc(t('location.title'))+'</span>'+
      '<span class="idv"><b>'+esc(locLine())+'</b></span>'+icon('fwd',16)+'</button>';
  return h+'</div>';
}
function bdayLong(d){return new Date(d+'T00:00:00').toLocaleDateString(LOC(),{day:'numeric',month:'long',year:'numeric'}).replace(/\s*р\.$/,'')}
function ageAt(d){const n=new Date(),y=+d.slice(0,4),m=+d.slice(5,7)-1,dd=+d.slice(8,10);let a=n.getFullYear()-y;if(n.getMonth()<m||(n.getMonth()===m&&n.getDate()<dd))a--;return a}
/* Kept for good, so it is read back before it is written: the date in words
   and the age it gives, which is where a wrong year shows at once. */
function bdayPick(v){
  if(!/^\d{4}-\d\d-\d\d$/.test(v||''))return;
  const a=ageAt(v);
  if(a<10||a>100){toast(tr('Перевір дату'),{kind:'warn'});return}
  window.__bd=v;
  sheet('<h3>'+esc(tr('Дата народження'))+'</h3>'+
    '<div class="bdconf"><b>'+bdayLong(v)+'</b><span>'+esc(tr('Вік'))+': '+a+'</span></div>'+
    '<p class="muted sm">'+esc(tr('Дату вказують один раз. Змінити її потім можна лише за запитом.'))+'</p>'+
    '<div class="row" style="margin-top:14px"><button class="btn grow" onclick="idSheet()">'+esc(tr('Назад'))+'</button>'+
    '<button class="btn primary grow" onclick="bdaySave()">'+esc(tr('Підтвердити'))+'</button></div>');
}
function bdaySave(){
  const v=window.__bd; window.__bd=null; if(!v)return;
  ST.profile.born=+v.slice(0,4); ST.profile.bday=v; phaseAgeCheck(); save();
  if(typeof ageSync==='function')ageSync();          // the account's age record follows (data/age.js)
  toast(tr('Дату народження збережено'));idSheet();render();
}
function setHeight(v){const h=Math.round(+v);ST.profile.height=(h>=120&&h<=230)?h:null;save()}
function ageRequest(){
  const acc=signedIn()?CL():null;
  confirmSheet('Змінити дату народження?','Дата змінюється за запитом: відкриється лист у пошті — напиши правильну дату, і її оновлять.','Написати',function(){
    location.href='mailto:'+SUPPORT_MAIL+'?subject='+encodeURIComponent(tr('OVERHUMAN: зміна дати народження'))+
      '&body='+encodeURIComponent((acc&&acc.user?'@'+acc.user.handle+'\n':'')+tr('Зараз')+': '+(BDAY()||BORN())+'\n'+tr('Правильна дата')+': ');
  });
}
let PREST=150;
function fmtRest(sec){const m=Math.floor(sec/60),s=sec%60;return m+':'+String(s).padStart(2,'0')}
function restStep(d){
  const i=REST_STEPS.indexOf(PREST), j=i<0?REST_STEPS.findIndex(x=>x>=PREST):i;
  PREST=REST_STEPS[clamp(j+d,0,REST_STEPS.length-1)];
  const el=$('#p_rest'); if(el)el.textContent=fmtRest(PREST);
  ST.settings.rest=PREST; save();
}
/* Sex, not set yet (Ivan picked variant C of the mockups, 20 Dec): the row opens a short choice;
   the pick waits on the row for Save, which asks to confirm it, as it is set once. */
function sexAsk(){
  const r=$('#p_sx'), cur=r?r.dataset.v:'';
  sheet('<h3>'+esc(t('profile.sex'))+'</h3><div class="menu">'+[['m','profile.male'],['f','profile.female']].map(function(o){
    return'<button type="button" aria-pressed="'+(cur===o[0])+'" onclick="sexPick(\''+o[0]+'\')"><span>'+esc(t(o[1]))+'</span>'+(cur===o[0]?icon('check',20,0,1):'')+'</button>'}).join('')+'</div>');
}
function sexPick(v){
  closeSheet();
  const r=$('#p_sx'), s=$('#p_sxv'); if(!r||(v!=='m'&&v!=='f'))return;
  r.dataset.v=v;
  if(s){s.className='';s.innerHTML='<b>'+esc(t(v==='m'?'profile.male':'profile.female'))+'</b>'}
  r.dispatchEvent(new Event('change'));
}
function setEffort(k){
  ST.settings.effort=EFFORT_SCALES[k]?k:'rir';
  save();setSheet();render();
}
function sexSave(){
  const sx=window.__sx; window.__sx=null; if(sx!=='m'&&sx!=='f')return;
  ST.profile.sex=sx;if(sx==='m'&&typeof setCycle==='function')setCycle(false);save();idSheet();render();
}
/* The profile on its own: the save button appears only once something in it
   has actually been changed, and goes again if the change is undone. */
function idSheet(){if(setOpen('setId'))go('setId')}
/* Typing on it is kept as it is typed and when the page is hidden (ui/form-draft.js). */
if(typeof uiFormDef==='function')uiFormDef('pid',{get title(){return t('profile.id')},open:function(){idSheet()}});
function viewSetId(keep){
  const nm=ST.profile.name||'', ini=nm.split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'O';
  setTimeout(idWire,0);
  return uiScreen({title:t('profile.id'),body:'<div class="setpage">'+
    '<div class="avaedit">'+avaHtml('meava',ini)+'<button class="avalink" onclick="avaTap()">'+icon('camera',18)+esc(tr(ST.profile.avatar?'Змінити фото':'Додати фото'))+'</button></div>'+
    /* where the photo stands with friends: checking, waiting for review, not shown (data/avatars.js) */
    '<div id="avamod" aria-live="polite">'+(typeof avaModLine==='function'?avaModLine():'')+'</div>'+
    meIdentity(keep)+
    '<button class="btn block primary holds" id="p_save" style="margin-top:12px" hidden onclick="saveProfile()">'+esc(tr('Зберегти зміни'))+'</button>'+
    (signedIn()?'<button class="btn block ghost danger" style="margin-top:12px" onclick="signOutAsk()">'+esc(tr('Вийти з акаунта'))+'</button>'+
      /* Deleting the account sits right under signing out, the one place for both (Ivan, 21 Dec), where
         App Store review and a person both look for it: Settings → Profile (ui/screen-erase.js). */
      '<button class="btn block ghost danger" style="margin-top:8px" onclick="eraseAsk()">'+esc(t('account.del'))+'</button>':'')+'</div>'});
}
/* After the Profile screen is drawn: the save button follows the fields, and the form keeps its draft. */
function idWire(){
  if(setTop()!=='setId'||!$('#p_save'))return;
  const n=$('#p_n'), b=$('#p_save'), p=ST.profile;
  const dirty=()=>{const sx=$('#p_sx');return !!((n&&n.value.trim()&&n.value.trim()!==(p.name||''))||(sx&&sx.dataset.v))};
  const upd=()=>{if(b)b.hidden=!dirty()};
  if(n)n.addEventListener('input',upd);
  const sx=$('#p_sx'); if(sx)sx.addEventListener('change',upd);
  if(typeof uiFormDraft==='function')uiFormDraft('pid','.k-screen');
  upd();
}
function signOutAsk(){
  confirmSheet(tr('Вийти з акаунта?'),t('account.out.ask'),tr('Вийти'),function(){signOut();closeSheet()});
}
function saveProfile(){
  const p=ST.profile, n=$('#p_n'), sxEl=$('#p_sx');
  if(n&&!nameLocked()){const v=n.value.trim();if(v&&v!==p.name){p.name=v;p.nameAt=today()}}
  const sx=sxEl&&sxEl.dataset.v;
  if(sx==='m'||sx==='f'){
    /* Kept for good, so it is asked to be confirmed before it is written. */
    save();
    window.__sx=sx;
    return sheet('<h3>'+esc(tr('Стать'))+': '+esc(tr(sx==='m'?'Чоловік':'Жінка'))+'?</h3><p class="muted sm">'+esc(tr('Змінити її потім не можна.'))+'</p>'+
      '<div class="row" style="margin-top:14px"><button class="btn grow" onclick="closeSheet()">'+esc(tr('Назад'))+'</button>'+
      '<button class="btn primary grow" onclick="sexSave()">'+esc(tr('Підтвердити'))+'</button></div>');
  }
  if(typeof uiFormDone==='function')uiFormDone('pid');
  save();toast(tr('Профіль збережено'),{kind:'ok'});idSheet();
}
function delSession(id){
  confirmSheet('Видалити тренування?','Запис зникне з історії та зі статистики.','Видалити',function(){
    const gone=ST.sessions.find(s=>s.id===id);
    if(gone&&gone.photo)photoDel(gone.photo);
    dropRec('sess',id);
    ST.sessions=ST.sessions.filter(s=>s.id!==id);save();render();
  });
}

/* ---------- data ---------- */
/* The backup is ST and only ST — the cycle and wellbeing records included
   (ST.cycle since 15 Dec, core/private.js; SECURITY.md). */
/* The account's session token (`cloud`) is not in it: a backup is a file
   that gets mailed, uploaded and left in Downloads, and the token in it
   would sign anyone who opens it into the account. */
function exportData(){
  const o={}; Object.keys(ST).forEach(k=>{if(k!=='cloud')o[k]=ST[k]});
  const blob=new Blob([JSON.stringify(o,null,2)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download='overhuman-'+today()+'.json';
  document.body.appendChild(a);a.click();a.remove();
  toast('Файл збережено');
}
function importSheet(){
  sheet('<h3>Імпорт</h3><p class="muted sm">Вибери файл резервної копії. Поточні дані буде замінено.</p>'+
    '<input type="file" accept=".json,application/json" id="imf" '+
      'style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none" onchange="doImport(this)">'+
    '<button class="btn block primary" style="margin-top:16px" onclick="var i=$(\'#imf\');if(i)i.click()">Обрати файл</button>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="closeSheet()">Скасувати</button>');
}
function doImport(inp){
  const f=inp.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=()=>{try{
    const o=JSON.parse(r.result); if(!o||typeof o!=='object'||!o.profile)throw 0;
    /* Filled in against a blank store one level down (an older backup lacks
       newer fields), and signed in as this device is now, not as the file
       was: an old backup carries an old token and an old sync revision, and
       with those the next sync would join the server's copy back into what
       the person just chose to replace. With this device's own revision the
       restored copy is sent as the newer one and replaces the server's. */
    const cloud=ST.cloud;
    ST=syncFill(blank(),o); ST.cloud=cloud;
    if(ST.cloud)ST.cloud.hash=null;
    (ST.mesos||[]).forEach(function(m){delete m.viewWeek});
    save();if(typeof syncSoon==='function')syncSoon();closeSheet();VW=null;NAV=[];applyTheme();toast('Дані відновлено');render();
  }catch(e){toast('Файл не читається')}};
  r.readAsText(f);
}
/* "Clear everything" has to mean everything. The intimate store is separate so
   that it does not travel by accident — but separate must not turn into left
   behind: a person who wipes the app and finds their period dates still on the
   device has been told a lie by the button. */
function wipe(){
  confirmSheet('Очистити все?','Буде стерто всі тренування, їжу, налаштування й усі записи про цикл і самопочуття. Дію не відмінити.','Стерти все',function(){
    ST=blank();save();wipePrivate();trackWipe(true).catch(()=>{});VW=null;MB=null;NAV=[];TAB='train';applyTheme();render();
  });
}

/* The one line in the profile that leads to it, saying what it is for in the
   words the request was made in rather than in the word "exclusions". */
function gymCard(){
  const g=gymState(), inj=injuries();
  const miss=EQ_CLASSES.filter(k=>!hasEq(k[0])).length, no=g.no.length;
  const bits=[];
  if(miss)bits.push('немає обладнання: '+miss);
  if(no)bits.push('тренажерів немає: '+no);
  if(inj.length)bits.push('травм: '+inj.length);
  if(limbsOut().length)bits.push('кінцівка не робоча: '+limbsOut().length);
  return'<div class="sectitle">Зал і стан</div><div class="card">'+
    '<div class="lrow"><div class="grow"><span class="nm sm">Що обходити</span>'+
    '<div class="tiny dim">'+(bits.length?esc(bits.join(' · ')):'Чого немає в залі, що болить — програми підлаштуються самі')+'</div></div>'+
    '<button class="btn sm" onclick="gymSheet()">Налаштувати</button></div></div>';
}

/* ---------- the gym, and what hurts ----------
   One screen for both, because they are one mechanism (domain/avoid.js) and
   a person thinks of them together: this is the list of what the app has to
   work around. Reached from the profile and from the step before a program
   is chosen. */
/* What these answers cost, in the only unit that means anything here: how
   many movements the planner may no longer reach for. Without it the screen
   asks a question and shows no consequence — a person turning off four
   machines has no idea whether they have narrowed the plan or gutted it. */
function gymCostLine(){
  const all=allEx();
  let gone=0;
  all.forEach(function(e){
    const b=exBlocked(e.id);
    if(b&&(b.why==='gone'||b.why==='eq'))gone++;
  });
  if(!gone)return'<p class="tiny muted" style="margin:10px 0 0">'+
    esc(tr('Усе на місці — нічого не обходжу.'))+'</p>';
  /* Written as a fraction rather than "N з M": " з " is two letters and a
     space, and as a dictionary key it would cut into every other sentence
     that happens to contain it. */
  return'<p class="tiny" style="margin:10px 0 0;color:var(--warn)">'+
    esc(tr('Через зал обходжу '))+gone+'/'+all.length+esc(tr(' вправ.'))+'</p>';
}

function gymSheet(){
  const g=gymState();
  const used={}; ST.sessions.forEach(s=>(s.entries||[]).forEach(e=>{used[e.exId]=(used[e.exId]||0)+1}));
  /* Which machines to offer. Every machine in the catalogue is 58 questions
     nobody will answer, so the list is the machines this person's programs
     and history actually use, most-used first, with a search for the rest. */
  const mach=allEx().filter(e=>e.eq==='machine')
    .sort((a,b)=>(used[b.id]||0)-(used[a.id]||0)||a.name.localeCompare(b.name));
  const pick=mach.filter(e=>used[e.id]||PROG_MACHINES.indexOf(e.id)>=0).slice(0,14);
  const shown=g.no.map(id=>exById(id)).filter(Boolean);
  shown.forEach(e=>{if(pick.indexOf(e)<0)pick.unshift(e)});
  /* What is missing goes to the top. It is the whole reason for the list:
     the answers already given should be visible without reading eleven rows
     to find the one that is struck through. */
  pick.sort(function(a,b){return (g.no.indexOf(b.id)>=0)-(g.no.indexOf(a.id)>=0)});

  /* Both lists answer the same question — what is in this gym — so they are
     asked the same way. They used to be opposites on one screen: the first
     row lit what the gym HAS, the one under it, headed "Тренажерів немає",
     lit in red what it does NOT, so the same tap meant "yes" above and "no"
     below. And the machines were listed in English on a Ukrainian screen,
     because the row printed the catalogue id's own name instead of the
     Ukrainian one the app has had all along.

     On is a tick, off is grey and struck through. The tick matters: colour
     alone is not a state anybody can read at a glance, and this sheet is
     read at a glance. */
  const gymPill=function(on,label,fn){
    return'<button class="pill gp'+(on?' on':' off')+'" onclick="'+fn+'">'+
      (on?icon('check',14):'')+'<span>'+esc(tr(label))+'</span></button>';
  };
  let h='<h3>Зал і стан</h3>'+
    '<div class="gy gy-in-sheet">'+uiList([uiRow({pic:'<span class="gy-sq">'+gyImg(gymFace(gymNow()))+'</span>',raw:true,label:esc(t('gyms.title')),sub:esc(t('gyms.sheetSub')),chev:true,
      onclick:"closeSheet();go('gyms')"})])+'</div>'+
    '<p class="muted sm" style="margin:6px 0 14px">Познач, чого в залі немає — програми підлаштуються самі, ручних замін не треба.</p>'+
    '<div class="sectitle" style="margin:0 0 8px">Обладнання</div><div class="row wrap">'+
    EQ_CLASSES.map(function(k){
      return gymPill(gymClassOn(k[0]),k[1],'gymEq(\''+k[0]+'\')');
    }).join('')+'</div>';

  /* Machines get rows, not pills. Their names are sentences — "Підйом на
     носки стоячи в тренажері" — so every pill took a line of its own and
     eleven of them read as a wall rather than a list. A row has room for the
     name and puts every answer in the same column, which is what makes a
     list scannable. */
  /* Named apart from the equipment pill above it, which is also "Тренажери":
     one asks whether the gym has machines at all, the other which ones. */
  h+='<div class="sectitle" style="margin-bottom:8px">Які саме тренажери</div>';
  /* With machines switched off as a class, every row below is already
     excluded and answering them changes nothing. Saying so is better than
     leaving somebody to tick through a list that does not apply. */
  if(!hasEq('machine'))
    h+='<p class="tiny muted" style="margin:0 0 4px">Тренажери вимкнені вище, тож обходяться всі. Увімкни їх, щоб обрати окремі.</p>';
  h+=pick.length?'<div class="card gymlist'+(hasEq('machine')?'':' dimmed')+'">'+pick.map(function(e){
      const on=g.no.indexOf(e.id)<0;
      return'<button class="gymrow'+(on?'':' off')+'" onclick="gymNo(\''+e.id+'\')" aria-pressed="'+on+'">'+
        '<span class="grow">'+esc(exTitle(e))+'</span>'+
        '<span class="gymmark">'+(on?icon('check',16):esc(tr('немає')))+'</span></button>';
    }).join('')+'</div>':'<p class="tiny muted">Нічого ще не тренувалось на тренажерах.</p>';
  h+='<button class="btn block sm ghost" style="margin-top:8px" onclick="gymAddNo()">+ Інший тренажер</button>';
  h+=gymCostLine();

  /* A limb out of action comes first because it is the bluntest thing a
     person can say and the one that changes the most. */
  h+='<div class="sectitle" style="margin-bottom:8px">Кінцівка не робоча</div>';
  const lo=limbsOut();
  h+=lo.length?lo.map(function(x,i){
      return'<div class="lrow"><span class="grow"><span class="nm sm">'+
        esc((LIMB_OUT[x.limb]||{n:x.limb}).n)+(x.side?' · '+(x.side==='l'?'ліва':'права'):'')+'</span>'+
        '<span class="tiny dim" style="display:block">з '+esc(x.since||'—')+'</span></span>'+
        delBtn('Видалити запис?','Обмеження зникне з налаштувань тренувань.',()=>limbDrop(i))+'</div>';
    }).join(''):'';
  h+='<div class="row wrap">'+
    [['arm','l','Ліва рука'],['arm','r','Права рука'],['leg','l','Ліва нога'],['leg','r','Права нога']]
    .map(function(o){
      const on=lo.some(x=>x.limb===o[0]&&x.side===o[1]);
      return on?'':'<button class="pill" onclick="limbAdd(\''+o[0]+'\',\''+o[1]+'\')">+ '+o[2]+'</button>';
    }).join('')+'</div>';
  if(lo.length)h+='<p class="tiny" style="margin:8px 0 0;color:var(--warn)">Застосунок знає, які мʼязи працюють у русі, але не знає, що рух вимагає: чи треба тримати гриф, стояти на двох ногах, упиратись. Тому він прибирає з запасом. Перевіряй, що лишилось, очима.</p>';

  h+='<div class="sectitle" style="margin-bottom:8px">Травми й біль</div>';
  const inj=injuries();
  /* The list says what hurts; the figure says WHERE, and in one look shows
     how much of the body the planner is working around. The area's own
     muscles are solid, the ones it sits next to are faint — which is the
     distinction the planner itself makes. */
  if(inj.length)
    h+='<div class="card" style="margin-bottom:10px"><div style="width:76%;margin:0 auto">'+
      bodyMap(bodyForInjuries(),{sex:SEX(),place:'injuries'})+'</div>'+
      '<div class="row" style="justify-content:center;gap:14px;margin-top:4px">'+
      '<span class="tiny dim"><i class="lgd hurt"></i> болить</span>'+
      '<span class="tiny dim"><i class="lgd near"></i> поруч</span></div></div>';
  h+=inj.length?inj.map(function(x,i){
      const a=INJURY_AREAS[x.area]||{n:x.area}, how=INJURY_HOW[x.how||'tweak']||{};
      return'<div class="card flat" style="margin-bottom:8px"><div class="lrow" style="padding:0">'+
        '<span class="grow"><span class="nm sm">'+esc(a.n)+'</span>'+
        '<span class="tiny dim" style="display:block">'+esc(how.n||'')+' · з '+esc(x.since||'—')+
        (x.off&&x.off.length?' · окремих вправ: '+x.off.length:'')+'</span></span>'+
        delBtn('Видалити травму?','Програма більше не враховуватиме її.',()=>injDrop(i))+'</div>'+
        '<div class="row wrap tiny" style="margin-top:8px">'+
          Object.keys(INJURY_HOW).filter(k=>k!=='out').map(function(k){
            return'<button class="pill '+((x.how||'tweak')===k?'acc':'')+'" onclick="injHow('+i+',\''+k+'\')">'+INJURY_HOW[k].n+'</button>';
          }).join('')+'</div>'+
        '<p class="tiny dim" style="margin:6px 0 0">'+esc((INJURY_HOW[x.how||'tweak']||{}).d||'')+'</p>'+
        /* What a clinic said, kept as words and never read by the app. */
        '<label class="field" style="margin-top:8px"><span>Слова лікаря</span>'+
        '<input type="text" value="'+esc(x.dx||'')+'" placeholder="діагноз, обмеження, словами лікаря" '+
        'oninput="injDx('+i+',this.value)"></label>'+
        (x.dx?'<p class="tiny" style="margin:6px 0 0;color:var(--signal)">Це обмеження від лікаря. Застосунок не зніме його без тебе й не вирішить, коли можна назад.</p>':'')+
      '</div>';
    }).join(''):'<p class="tiny muted">Нічого не позначено.</p>';
  h+='<div class="row wrap" style="margin-top:8px">'+
    Object.keys(INJURY_AREAS).map(function(k){
      const on=inj.some(x=>x.area===k);
      return on?'':'<button class="pill" onclick="injAdd(\''+k+'\')">+ '+INJURY_AREAS[k].n+'</button>';
    }).join('')+'</div>';
  /* What changed in the life, which is what the expenditure measurement has
     to be told about. A limb going out of action files itself; the rest is
     the person's to add. */
  h+='<div class="sectitle" style="margin-bottom:8px">Щось змінилось</div>'+
     '<p class="tiny muted" style="margin:0 0 8px">Рушій міряє витрати з їжі та руху ваги. Коли звичайний режим різко міняється, старі дні більше його не описують — і я рахую заново з цієї дати, а не усереднюю «до» і «після».</p>';
  const ev=lifeEvents();
  h+=ev.length?ev.map(function(x,i){
      return'<div class="lrow"><span class="grow"><span class="nm sm">'+esc(EVENT_KINDS[x.kind]||x.kind)+'</span>'+
        '<span class="tiny dim" style="display:block">з '+esc(x.date)+(x.note?' · '+esc(x.note):'')+'</span></span>'+
        delBtn('Видалити подію?','Запис зникне з історії.',()=>evDrop(i))+'</div>';
    }).join(''):'';
  h+='<div class="row wrap" style="margin-top:6px">'+
    Object.keys(EVENT_KINDS).map(function(k){
      return'<button class="pill" onclick="evAdd(\''+k+'\')">+ '+EVENT_KINDS[k]+'</button>';
    }).join('')+'</div>';

  /* Said once, plainly, where the decision is made. The app routes around
     things; it does not know what is wrong and must not pretend to. */
  h+='<p class="tiny muted" style="margin:12px 0 0">Застосунок не ставить діагнозів і не лікує. Він обходить ті рухи, які навантажують позначену ділянку, і показує поруч ті, що зачіпають її побічно. Якщо біль гострий, віддає кудись або не минає — це до лікаря, а не до застосунку.</p>';
  h+='<button class="btn block primary" style="margin-top:16px" onclick="closeSheet();render()">Готово</button>';
  sheet(h);
}
/* Machines the library programs use, so the list is useful before there is
   any history at all. */
const PROG_MACHINES=['s_leg_press','s_lat_pulldown','s_seated_leg_curl','s_leg_extension',
  's_chest_supported_row','s_pec_deck','s_machine_chest_press','s_machine_shoulder_press',
  's_hack_squat','s_seated_calf_raise','s_seated_machine_row','s_assisted_pull_up'];

/* A class is on when it is not switched off and the gym has something of it left (domain/gyms.js marks things one by
   one). Switched on after everything of it was marked missing, it all comes back. */
function gymClassOn(k){return hasEq(k)&&!(GYM_CLASS[k]&&(m=>GYM_CLASS[k].every(i=>m.indexOf(i)>=0))(gymMissing(gymState())))}
function gymEq(k){
  const on=gymClassOn(k), g=gymEdit();
  if(!on&&hasEq(k))gymMark('',GYM_CLASS[k],false);else{g.eq[k]=!on;save()}
  gymSheet();
}
function gymNo(id){
  const g=gymEdit(), i=g.no.indexOf(id);
  if(i>=0)g.no.splice(i,1); else g.no.push(id);
  save();gymSheet();
}
function gymAddNo(){
  pickExercise(function(id){const g=gymEdit();if(g.no.indexOf(id)<0)g.no.push(id);save();closeSheet();gymSheet()});
}
function injAdd(k){injuriesEdit().push({area:k,how:'tweak',since:today(),off:[]});save();gymSheet()}
function injDrop(i){injuriesEdit().splice(i,1);save();gymSheet()}
function injHow(i,k){const x=injuriesEdit()[i];if(x){x.how=INJURY_HOW[k]?k:'tweak';save();gymSheet()}}
/* Written as typed, read by nobody. A clinic's words make the entry clinical,
   which is the flag that stops anything here expiring it on its own. */
function injDx(i,v){
  const x=injuriesEdit()[i]; if(!x)return;
  x.dx=String(v||'').slice(0,300);
  x.clinic=!!x.dx;
  save();
}
function evAdd(k){addEvent(k);gymSheet()}
function evDrop(i){dropEvent(i);gymSheet()}
/* A limb out of action also files the event, because it IS one and the date
   is already known — asking twice for the same fact is how a form loses
   someone. */
function limbAdd(limb,side){
  limbsOut().push({limb:limb,side:side,since:today()});
  save();gymSheet();
}
function limbDrop(i){limbsOut().splice(i,1);save();gymSheet()}
/* Marked from the logger, which is the only signal that is never wrong about
   itself: this movement, this body, it hurts. Recorded against a region so
   the substitution has somewhere to hang, but it blocks the one movement. */
function exHurts(exId,area){
  const inj=injuriesEdit();
  let x=inj.find(y=>y.area===area);
  if(!x){x={area:area,since:today(),off:[]};inj.push(x)}
  if(!x.off)x.off=[];
  if(x.off.indexOf(exId)<0)x.off.push(exId);
  save();
}

/* ── History ───────────────────────────────────────────────────────────
   The profile shows the latest workouts as a strip of small cards that
   swipes sideways, like Apple's Fitness summaries; a tap opens the whole
   workout in a sheet. Everything older lives on its own screen, by month.
   A wall of fifteen full receipts pushed the data settings off the page. */
const HIST_STRIP=6;
function histName(s){if(s&&s.off)return t('plans.offLogTitle',{name:s.dayName||s.off.day||''});return (s.dayName||'Тренування').replace(/^D\d+\s*·\s*/,'').replace(/\s*·\s*W\d+$/,'')}
function histVol(v){return v>=1000?(Math.round(v/100)/10).toLocaleString(LOC())+' т':v.toLocaleString(LOC())+' кг'}
function historyStrip(){
  const all=ST.sessions;
  let h='<div class="sechead"><div class="sectitle">Історія</div>'+
    (all.length>HIST_STRIP?'<button class="seclink" onclick="go(\'history\')">Усі '+all.length+'</button>':'')+'</div>';
  if(!all.length)return h+'<div class="card"><p class="muted sm" style="margin:0">Тренувань ще немає. Перше з’явиться тут, щойно його завершиш.</p></div>';
  h+='<div class="hstrip" id="hstrip">';
  all.slice(0,HIST_STRIP).forEach(s=>{
    const st=sessionStats(s), ex=s.entries.map(e=>exTitle(e.exId));
    h+='<button class="hcard" onclick="histOpen(\''+s.id+'\')">'+
      '<span class="hdate">'+fmtD(s.date)+'</span>'+
      '<b class="hname">'+esc(histName(s))+'</b>'+
      '<span class="hmeta"><span><b class="num">'+(s.durationMin||0)+'</b> хв</span><span><b class="num">'+st.sets+'</b> '+plural3(st.sets,'сет','сети','сетів')+'</span></span>'+
      '<span class="hex2">'+esc(ex.slice(0,3).join(' · '))+(ex.length>3?' +'+(ex.length-3):'')+'</span></button>';
  });
  if(all.length>HIST_STRIP)h+='<button class="hcard hmore" onclick="go(\'history\')">'+icon('fwd',20)+'<b>Усі тренування</b><span class="tiny dim">'+all.length+'</span></button>';
  return h+'</div>';
}
/* The whole history, newest first, one compact row per workout under its
   month. Rows open the same sheet as the cards. */
let HISTN=30;
function viewHistory(){
  const all=ST.sessions;
  let h=uiBack()+uiTitle(esc(tr('Історія')),{sub:all.length+' '+esc(tr(plural3(all.length,'тренування','тренування','тренувань')))});
  if(!all.length)return h+'<p class="muted sm">Тренувань ще немає.</p>';
  let month='';
  all.slice(0,HISTN).forEach(s=>{
    const d=new Date(s.date+'T00:00:00'), m=d.getFullYear()===new Date().getFullYear()
      ?d.toLocaleDateString(LOC(),{month:'long'}):d.toLocaleDateString(LOC(),{month:'long',year:'numeric'}).replace(/\s*р\.$/,'');
    if(m!==month){if(month)h+='</div>';month=m;h+='<div class="sectitle">'+esc(m.charAt(0).toUpperCase()+m.slice(1))+'</div><div class="menu">'}
    const st=sessionStats(s);
    h+='<button class="hrow" onclick="histOpen(\''+s.id+'\')"><span class="hday num">'+new Date(s.date+'T00:00:00').getDate()+'</span>'+
      '<span class="grow"><b>'+esc(histName(s))+'</b><span class="tiny dim">'+(s.durationMin||0)+' хв · '+st.sets+' '+plural3(st.sets,'сет','сети','сетів')+' · '+histVol(st.vol)+'</span></span><i>›</i></button>';
  });
  h+='</div>';
  if(all.length>HISTN)h+='<button class="btn block" style="margin-top:16px" onclick="HISTN+=30;render()">Показати ще</button>';
  return h;
}
function histOpen(id){
  const s=ST.sessions.find(x=>x.id===id);if(!s)return;
  const st=sessionStats(s);
  let h='<div class="hsheet"><div class="hhead"><div class="grow"><b>'+esc(histName(s))+'</b>'+
    '<span class="tiny dim">'+fmtD(s.date)+(s.week?' · тиждень '+s.week:'')+(s.place?' · '+esc(s.place):'')+
    /* where it came from, when another app logged it: a watch's sets read differently from a set-by-set log (audit G3) */
    (sessImported(s)&&s.src!=='photo'?' · '+esc(sessionSrc(s)):'')+'</span></div>'+
    /* Edit, as Hevy and Strong have it (audit TRK-6): a typo stayed in records and volume for good. */
    '<button type="button" class="iconbtn" aria-label="'+esc(t('sedit.edit'))+'" onclick="histEdit(\''+s.id+'\')">'+icon('edit',20)+'</button>'+
    '</div>'+
    '<div class="hstats"><div><b class="num">'+(s.durationMin||0)+'</b><span>хв</span></div>'+
    '<div><b class="num">'+st.sets+'</b><span>робочих сетів</span></div>'+
    '<div><b class="num">'+histVol(st.vol).replace(/ (кг|т)$/,'')+'</b><span>'+(st.vol>=1000?'т об’єм':'кг об’єм')+'</span></div></div>';
  /* Every set as it was done, numbered like the logger: W for warm-ups,
     D for drops, F for failure. Real sets differ — 12, 11, 9 — and the list
     shows exactly that; RIR on the right when it was rated. */
  s.entries.forEach(e=>{
    const done=(e.sets||[]).filter(x=>x.done!==false&&(x.reps||x.w));
    if(!done.length)return;
    h+='<div class="hexd">'+exLink(e.exId,'hexn')+
      (e.was&&exById(e.was)?'<div class="tiny dim">'+esc(tr('замість'))+' '+esc(exTitle(e.was))+'</div>':'')+'<div class="hsl">';
    done.forEach(x=>{
      const si=e.sets.indexOf(x), mk=setMark(x,e,si), kind=x.warm?'w':(x.fail||x.rir===0||x.rir==='0')?'f':x.drop?'d':'';
      const rir=x.warm||kind==='f'||x.rir===''||x.rir==null?'':'RIR '+x.rir;
      h+='<div class="hsr'+(kind?' '+kind:'')+'"><span class="hsm">'+mk+'</span>'+
        '<span class="num grow">'+(x.w?(+x.w).toLocaleString(LOC())+' кг × ':'')+(x.reps||0)+'</span>'+
        (rir?'<span class="hsrir num">'+rir+'</span>':'')+'</div>';
    });
    h+='</div></div>';
  });
  if(s.note)h+='<p class="sm muted" style="margin:14px 0 0">'+esc(s.note)+'</p>';
  if(s.photo)h+='<img class="histphoto" data-photo="'+esc(s.photo)+'" alt="Фото тренування">';
  h+='<button class="btn block danger" style="margin-top:22px" onclick="histDel(\''+s.id+'\')">Видалити тренування</button>';
  sheet(h+'</div>');
  try{hydratePhotos()}catch(e){}
}
function histDel(id){
  confirmSheet('Видалити тренування?','Запис зникне з історії та зі статистики. Дію не відмінити.','Видалити',()=>{
    const s=ST.sessions.find(x=>x.id===id);if(s&&s.photo)photoDel(s.photo);
    dropRec('sess',id);
    ST.sessions=ST.sessions.filter(x=>x.id!==id);save();closeSheet();render()});
}

/* ── Editing a finished workout (audit TRK-6, 15 Dec) ─────────────────────
   A finished workout could only be deleted whole: 102.5 typed for 92.5, or
   one rep too many, stayed in records, the estimated max, volume and the
   progression for good. Hevy and Strong both let a finished workout be
   edited, and so does this: weight, reps and reserve of a set, a set or a
   movement added or taken out, the date, start, length and note.

   A screen of its own (it takes typing), built from the kit. The working copy
   lives in the form-draft layer as one field, se_doc: drawn with the workout
   as it was, so the Save test (uiDirty) and the draft both see any change —
   a set typed, added or removed — and a page iOS reloaded comes back with it.
   The visible fields write into that copy and are not kept on their own.

   Saved, the record is replaced whole and stamped `at` (a decision): the
   merge takes a stamped record whole from whoever decided later, sets and
   movements inside it included (data/sync.js, syncMerge), so a set taken out
   stays out on the other device. Records, the estimated max, volume, the
   weekly report and the next session's loads are all read from the sessions
   when they are drawn, so they follow. What the session's feedback already
   did to the plan is left as it was: that answer was about how the muscle
   felt, which an edit of a number does not change. */
let SEDIT=null;     // {id, orig, doc}: this screen's working copy; the draft se:<id> is what keeps it
const seTrack=exId=>exTrack(exById(exId));
const seTime=ms=>{if(!(ms>0))return'';const d=new Date(ms);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
/* The start: kept, or worked back from the end and the length; a workout that has neither has none. */
const seStartOf=s=>s.started>0?s.started:(s.ended>0&&+s.durationMin>0?s.ended-s.durationMin*60000:0);
/* 12.12.2026 in Ukrainian, 12 Dec 2026 in English: the app's format, not the phone's. */
const seDateShown=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')?fmtDateOf(LOC(),LANGUAGE()==='en'?{day:'numeric',month:'short',year:'numeric'}:{day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(d+'T00:00:00')):'';
function seDocOf(s){
  return{date:s.date||'',time:seTime(seStartOf(s)),dur:s.durationMin!=null&&s.durationMin!==''?String(s.durationMin):'',note:s.note||'',
    entries:JSON.parse(JSON.stringify(s.entries||[])).map(function(en){
      en.sets=(en.sets||[]).filter(function(x){return x&&x.done!==false});return en})};
}
function seOpen(id){
  const s=ST.sessions.find(function(x){return x.id===id}); if(!s)return null;
  if(SEDIT&&SEDIT.id===id)return SEDIT;
  const orig=seDocOf(s), r=formDraftOf('se:'+id);
  let doc=orig;
  if(r&&r.f&&r.f.se_doc)try{const x=JSON.parse(r.f.se_doc);if(x&&Array.isArray(x.entries))doc=x}catch(e){}
  SEDIT={id:id,orig:JSON.stringify(orig),doc:doc};
  return SEDIT;
}
function histEdit(id){
  if(!ST.sessions.some(function(x){return x.id===id}))return;
  SEDIT=null;
  /* A workout is the Training tab's: the bar shows that tab while it is edited, not More. */
  closeSheet();TAB='train';go('sessEdit',{id:id});
}
/* The working copy into the draft and the Save test, after any change. */
function seKeep(){
  const ta=$('#se_doc'); if(!ta||!SEDIT)return;
  ta.value=JSON.stringify(SEDIT.doc);
  try{uiFormKeep()}catch(e){}
  if(typeof uiDirty==='function')uiDirty(ta);
}
function seNum(v){const n=decNum(v);return v===''||n===null||isNaN(n)?'':n}
function seVal(ei,si,k,v){
  const en=SEDIT&&SEDIT.doc.entries[ei], x=en&&en.sets[si]; if(!x)return;
  const n=seNum(v);
  if(k==='w')x.w=n===''?'':Math.round(n/wK(en.exId)*1000)/1000;
  else if(k==='reps')x.reps=n===''?'':Math.round(n);
  else if(k==='rir'){x.rir=n===''?'':Math.max(0,Math.round(n));x.fail=x.rir===0}
  else if(k==='km')x.km=n;
  else if(k==='min')x.sec=n===''?'':Math.round(n*60);
  else if(k==='sec')x.sec=n===''?'':Math.round(n);
  /* Typed over by the person: a number the import flagged as odd is now confirmed. */
  delete x.odd;
  seKeep();
}
function seField(k,v){if(!SEDIT)return;SEDIT.doc[k]=String(v==null?'':v);seKeep();
  const el=$('#se_'+k+'_shown');
  if(el){const x=k==='date'?seDateShown(SEDIT.doc.date):SEDIT.doc.time;el.textContent=x||t('sedit.noStart');el.classList.toggle('none',!x)}}
function seAddSet(ei){
  const en=SEDIT&&SEDIT.doc.entries[ei]; if(!en)return;
  const last=en.sets[en.sets.length-1]||{};
  en.sets.push({w:last.w!=null?last.w:'',reps:last.reps!=null?last.reps:'',rir:'',km:last.km!=null?last.km:'',sec:last.sec!=null?last.sec:'',done:true});
  seKeep();render();
}
/* A set goes at once and Undo puts it back, as in the live workout: nothing is
   written until Save, and asking before each would be a sheet per tap. */
function seDelSet(ei,si){
  const en=SEDIT&&SEDIT.doc.entries[ei]; if(!en||!en.sets[si])return null;
  const was=en.sets.splice(si,1)[0];
  seKeep();render();
  return function(){const e2=SEDIT&&SEDIT.doc.entries[ei];if(!e2)return;e2.sets.splice(si,0,was);seKeep();render()};
}
function seDelEx(ei){
  const en=SEDIT&&SEDIT.doc.entries[ei]; if(!en)return;
  confirmSheet(t('sedit.delExQ'),t('sedit.delExBody',{name:exTitle(en.exId)}),t('sedit.delExOk'),function(){
    if(!SEDIT)return;SEDIT.doc.entries.splice(ei,1);seKeep();render()});
}
function seAddEx(){
  pickExercise(function(id){
    if(!SEDIT||!exById(id))return;
    SEDIT.doc.entries.push({exId:id,sets:[{w:'',reps:'',rir:'',done:true}]});
    seKeep();render();
  });
}
function seDirtyNow(){return!!SEDIT&&JSON.stringify(SEDIT.doc)!==SEDIT.orig}
function seBack(){
  const id=SEDIT&&SEDIT.id;
  const leave=function(){SEDIT=null;if(id)uiFormDone('se:'+id);navBack()};
  if(!seDirtyNow())return leave();
  confirmSheet(t('sedit.discardQ'),t('sedit.discardB'),t('sedit.discard'),leave);
}
function seSave(){
  const E=SEDIT; if(!E)return;
  const i=ST.sessions.findIndex(function(x){return x.id===E.id}); if(i<0)return;
  const s=ST.sessions[i], d=E.doc;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d.date||'')||d.date>today()){toast(t('sedit.future'),{kind:'warn'});return}
  const entries=d.entries.map(function(en){
    const tk=seTrack(en.exId);
    return Object.assign({},en,{sets:en.sets.filter(function(x){return setHasWork(x,tk)}).map(function(x){return Object.assign({},x,{done:true})})});
  }).filter(function(en){return en.sets.length});
  if(!entries.length){toast(t('sedit.empty'),{kind:'warn'});return}
  const dur=Math.max(0,Math.round(+String(d.dur).replace(',','.')||0));
  const out=Object.assign({},s,{date:d.date,entries:entries,note:String(d.note||'').trim(),durationMin:dur,at:stampAt()});
  if(/^\d{2}:\d{2}$/.test(d.time||'')){
    const st=new Date(d.date+'T'+d.time+':00').getTime();
    if(isFinite(st)){out.started=st;out.ended=st+dur*60000}
  }
  /* Newest first, as commitSession keeps them, also when the date moved. */
  ST.sessions.splice(i,1);
  let at=ST.sessions.findIndex(function(x){return x.date<=out.date}); if(at<0)at=ST.sessions.length;
  ST.sessions.splice(at,0,out);
  /* The friends' feed holds a row per workout: it is sent again. */
  try{CL().synced[out.id]=0}catch(e){}
  save();
  uiFormDone('se:'+E.id);SEDIT=null;
  haptic('ok');toast(t('sedit.saved'),{kind:'ok'});
  navBack();
  try{cloudPush()}catch(e){}
}
function seSetRow(en,ei,x,si,tk){
  const n=si+1, mk=setMark(x,en,si);
  const inp=function(id,k,val,label,mode){
    return'<input type="text" inputmode="'+(mode||'decimal')+'" autocomplete="off" data-nodraft id="'+id+'" aria-label="'+esc(label)+'" value="'+esc(val===''||val==null?'':String(val))+'"'+
      ' oninput="seVal('+ei+','+si+',\''+k+'\',this.value)">';
  };
  let cells;
  if(tk==='dist')cells=inp('se_w_'+ei+'_'+si,'km',x.km,t('sedit.kmA',{n:n}))+inp('se_r_'+ei+'_'+si,'min',x.sec>0?Math.round(x.sec/6)/10:'',t('sedit.minA',{n:n}));
  else if(tk==='time')cells=inp('se_r_'+ei+'_'+si,'sec',x.sec,t('sedit.secA',{n:n}),'numeric');
  else if(tk==='dur')cells=inp('se_r_'+ei+'_'+si,'min',x.sec>0?Math.round(x.sec/6)/10:'',t('sedit.minA',{n:n}));
  else cells=inp('se_w_'+ei+'_'+si,'w',x.w===''||x.w==null?'':wShow(x.w,en.exId),t('sedit.wA',{n:n}))+
    inp('se_r_'+ei+'_'+si,'reps',x.reps,t('sedit.rA',{n:n}),'numeric')+
    inp('se_i_'+ei+'_'+si,'rir',x.warm?'':(x.fail?0:x.rir),t('sedit.iA',{n:n}),'numeric');
  const dk=delKey('','',function(){return seDelSet(ei,si)},t('sedit.setGone',{n:n}));
  return'<div class="se-row se-'+(tk==='dist'?'two':(tk==='time'||tk==='dur')?'one':'three')+'"><span class="se-m num">'+mk+'</span>'+cells+
    '<button type="button" class="iconbtn" aria-label="'+esc(t('sedit.delSet',{n:n}))+'" onclick="askDel(\''+dk+'\')">'+icon('trash',18)+'</button></div>';
}
function seExBlock(en,ei){
  const tk=seTrack(en.exId), name=exTitle(en.exId);
  const head=tk==='dist'?[t('sedit.km'),t('sedit.min')]:tk==='time'?[t('sedit.sec')]:tk==='dur'?[t('sedit.min')]:
    [t('sedit.kg'),t('sedit.reps'),'RIR'];
  return'<section class="se-ex">'+
    '<div class="se-exh">'+uiExBtn({id:en.exId,size:34,place:'workout',onclick:"openEx('"+esc(en.exId)+"')"})+
      '<button type="button" class="iconbtn" aria-label="'+esc(t('sedit.delEx',{name:name}))+'" onclick="seDelEx('+ei+')">'+icon('trash',18)+'</button></div>'+
    '<div class="se-row se-'+(head.length===2?'two':head.length===1?'one':'three')+' se-hd"><span>'+esc(t('sedit.set'))+'</span>'+
      head.map(function(h){return'<span>'+esc(h)+(h==='RIR'?abbrInfo('RIR'):'')+'</span>'}).join('')+'<span></span></div>'+
    en.sets.map(function(x,si){return seSetRow(en,ei,x,si,tk)}).join('')+
    (trackHasSets(tk)?uiBtn(t('sedit.addSet'),'seAddSet('+ei+')','ghost'):'')+
    '</section>';
}
function viewSessEdit(p){
  const E=seOpen(p&&p.id);
  if(!E){NAV.pop();return viewBroken(new Error('sessEdit'))}
  const d=E.doc, dirty=seDirtyNow();
  const pick=function(k,type,label,shown){
    return'<label class="k-field"><span class="k-flabel">'+esc(label)+'</span><span class="se-pick">'+
      '<span class="se-shown'+(shown?'':' none')+'" id="se_'+k+'_shown" aria-hidden="true">'+esc(shown||t('sedit.noStart'))+'</span>'+
      '<input type="'+type+'" id="se_'+k+'" data-nodraft aria-label="'+esc(label)+'" value="'+esc(d[k]||'')+'" oninput="seField(\''+k+'\',this.value)"></span></label>';
  };
  const fields='<div class="se-fields">'+pick('date','date',t('sedit.date'),seDateShown(d.date))+pick('time','time',t('sedit.start'),d.time)+
    uiField({id:'se_dur',label:t('sedit.dur'),mode:'numeric',value:d.dur,oninput:"seField('dur',this.value)"})+'</div>';
  const note='<label class="k-field"><span class="k-flabel">'+esc(t('sedit.note'))+'</span>'+
    '<textarea id="se_note" data-nodraft rows="2" placeholder="'+esc(t('sedit.notePh'))+'" oninput="seField(\'note\',this.value)">'+esc(d.note||'')+'</textarea></label>';
  setTimeout(function(){
    const ta=$('#se_doc'); if(!ta||!SEDIT||SEDIT.id!==E.id)return;
    ta.value=JSON.stringify(SEDIT.doc);
    uiFormDraft('se:'+E.id,'.k-screen');
    ['se_dur'].forEach(function(id){const el=$('#'+id);if(el)el.setAttribute('data-nodraft','')});
    if(typeof uiDirty==='function')uiDirty(ta);
  },0);
  return uiScreen({title:t('sedit.edit'),compact:true,back:'seBack()',
    body:uiStack(fields,note,
      d.entries.map(seExBlock).join(''),
      uiBtn(t('sedit.addEx'),'seAddEx()'))+
      '<textarea id="se_doc" hidden aria-label="'+esc(t('sedit.form'))+'">'+esc(E.orig)+'</textarea>',
    bar:'<button type="button" class="k-btn primary grow'+(dirty?'':' k-idle')+'" data-save onclick="seSave()">'+esc(t('sedit.save'))+'</button>'});
}
if(typeof uiFormDef==='function')uiFormDef('se',{get title(){return t('sedit.form')},open:function(f,id){
  const k=String(id||'').slice(3);
  if(k&&ST.sessions.some(function(x){return x.id===k})){SEDIT=null;go('sessEdit',{id:k})}else formDraftDrop(id);
}});

/* Their own photo, from the phone's library or camera. Cut to a centred
   square and kept small (256 px JPEG, ~15 KB) right in the profile, so it
   travels with the backup and the sync like the rest of it — and a copy on
   the server that friends see (data/avatars.js, worker/avatar.js). */
function avaHtml(cls,ini,edit){
  const a=ST.profile.avatar;
  /* no photo: the same animal friends see (data/avatars.js avaAnimal) */
  const who=signedIn()&&CL().user&&CL().user.handle||ST.profile.name||ini;
  const inner=a?'<img src="'+a+'" alt="">':avaAnimal(who);
  const c=cls+(a?' hasimg':' '+avaTint(who));
  if(!edit)return '<span class="'+c+'">'+inner+'</span>';
  return '<button class="'+c+'" aria-label="'+esc(tr('Фото профілю'))+'" onclick="event.stopPropagation();avaTap()">'+inner+'</button>';
}
/* The sheet behind the photo: your own picture first, then the animals drawn for the app
   (Ivan, 22 Dec: «оце прям прикольно»). A chosen animal becomes the profile photo itself, so the
   sync, the backup and friends treat it as any other. */
const AVA_SET={
  mouse:'profile.ava.mouse',lion:'profile.ava.lion',panda:'profile.ava.panda',raccoon:'profile.ava.raccoon',giraffe:'profile.ava.giraffe',
  hippo:'profile.ava.hippo',bear:'profile.ava.bear',croc:'profile.ava.croc',cat:'profile.ava.cat',goose:'profile.ava.goose',
  sloth:'profile.ava.sloth',frog:'profile.ava.frog',octopus:'profile.ava.octopus',owl:'profile.ava.owl',llama:'profile.ava.llama',
  koala:'profile.ava.koala',eagle:'profile.ava.eagle',hedgehog:'profile.ava.hedgehog',meerkat:'profile.ava.meerkat',
  donkey:'profile.ava.donkey',wolf:'profile.ava.wolf',kangaroo:'profile.ava.kangaroo',elephant:'profile.ava.elephant',goat:'profile.ava.goat',
  rhino:'profile.ava.rhino',cow:'profile.ava.cow',camel:'profile.ava.camel',trex:'profile.ava.trex',fox:'profile.ava.fox',
  horse:'profile.ava.horse',snake:'profile.ava.snake',swan:'profile.ava.swan',walrus:'profile.ava.walrus',gorilla:'profile.ava.gorilla',
  moose:'profile.ava.moose',shark:'profile.ava.shark',beaver:'profile.ava.beaver',penguin:'profile.ava.penguin',rabbit:'profile.ava.rabbit',
  squirrel:'profile.ava.squirrel',husky:'profile.ava.husky',ostrich:'profile.ava.ostrich',pelican:'profile.ava.pelican',hamster:'profile.ava.hamster',
  tortoise:'profile.ava.tortoise',mole:'profile.ava.mole',polarbear:'profile.ava.polarbear',crab:'profile.ava.crab',orca:'profile.ava.orca',
  whale:'profile.ava.whale',ram:'profile.ava.ram',labrador:'profile.ava.labrador',snail:'profile.ava.snail',gull:'profile.ava.gull',
  ant:'profile.ava.ant',zebra:'profile.ava.zebra'};
function avaTap(){
  const has=!!ST.profile.avatar;
  sheet('<h3>'+esc(tr('Фото профілю'))+'</h3>'+
    '<button class="btn block primary avaown" onclick="avaPick()">'+icon('camera',22)+'<span>'+esc(t('profile.avaOwn'))+'</span></button>'+
    avaMineRow()+
    '<div class="avaset" role="group" aria-label="'+esc(t('profile.avaSet'))+'">'+Object.keys(AVA_SET).map(function(k){
      return'<button aria-label="'+esc(t(AVA_SET[k]))+'" onclick="avaView(\''+k+'\',this)"><img src="/img/ava/'+k+'.jpg" alt="" width="256" height="256"></button>'}).join('')+'</div>'+
    '<button class="btn block" style="margin-top:12px" onclick="idSheet()">'+esc(tr('Скасувати'))+'</button>'+
    (has?'<button class="btn block ghost danger" style="margin-top:8px" onclick="avaDrop()">'+esc(tr('Прибрати поточне фото'))+'</button>':''));
}
/* A photo just uploaded, and what is happening to it: being checked, seen by friends, waiting, not shown. Ivan, 22 Dec:
   «Зависло і не було перевірки»: the sheet had stood as it was and only said «updated», before the check had begun. */
function avaSentSheet(){
  sheet('<h3>'+esc(t('profile.avaTitle'))+'</h3>'+
    '<div class="avabig"><img src="'+ST.profile.avatar+'" alt="'+esc(t('profile.avaMineOne'))+'" width="720" height="720"></div>'+
    '<div id="avastep" class="avastep" aria-live="polite">'+avaStep()+'</div>'+
    '<button class="btn block primary" onclick="idSheet()">'+esc(t('profile.avaOk'))+'</button>');
  const h=avaHash(ST.profile.avatar), im=document.querySelector('#scrim .avabig img');
  if(im)photoGet('avabig-'+h).then(function(u){if(u&&im.isConnected)im.src=u}).catch(function(){});
}
/* The person's own photos in a row of their own. */
function avaMineRow(){
  const l=avaMine(); if(!l.length)return'';
  return'<div class="cap avaminecap">'+esc(t('profile.avaMine'))+'</div><div class="hstrip avamine" role="group" aria-label="'+esc(t('profile.avaMine'))+'">'+l.map(function(x,i){
    return'<button class="avamp" aria-pressed="'+(x.src===ST.profile.avatar)+'" aria-label="'+esc(t('profile.avaMineN',{n:i+1}))+'" onclick="avaView(\'my:'+x.id+'\',this)"><img src="'+x.src+'" alt="" width="256" height="256"></button>'}).join('')+'</div>';
}
const avaMineOf=function(v){return String(v).indexOf('my:')===0?avaMine().find(function(y){return'my:'+y.id===v}):null};
/* One picture large, in the same sheet (Ivan, 22 Dec: «вона масштабується… і там з'являється 2 варіанти: додати як
   фото профілю або видалити. Тваринки не видаляються»). v: a ready picture's key, or 'my:' and an own photo's id. */
function avaView(v,from){
  const x=avaMineOf(v), ready=!x&&AVA_SET[v]; if(!x&&!ready){avaTap();return}
  const src=x?x.src:'/img/ava/'+v+'.jpg', name=ready?t(ready):t('profile.avaMineOne');
  const on=x?x.src===ST.profile.avatar:!!ST.profile.avatar&&avaHash(ST.profile.avatar)===AVA_READY[v];
  const r=from&&from.getBoundingClientRect?from.getBoundingClientRect():null;
  sheet('<button class="backlink" onclick="avaTap()">‹ '+esc(t('profile.avaTitle'))+'</button>'+
    '<div class="avabig"><img src="'+src+'" alt="'+esc(name)+'" width="720" height="720"></div>'+
    '<div class="avaname">'+esc(name)+'</div>'+
    (on?'<div class="avanow">'+icon('check',18)+esc(t('profile.avaNow'))+'</div>':
      '<button class="btn block primary" onclick="'+(x?'avaUse(\''+x.id+'\')':'avaChoose(\''+v+'\')')+'">'+esc(t('profile.avaMake'))+'</button>')+
    (x?'<button class="btn block danger avadel" onclick="avaDelAsk(\''+x.id+'\')">'+esc(t('profile.avaDelOk'))+'</button>':''));
  const im=document.querySelector('#scrim .avabig img'); if(!im)return;
  /* it grows out of the tile that was tapped */
  if(r&&im.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const b=im.getBoundingClientRect(), k=b.width?r.width/b.width:.4, o=b.width?Math.max(0,Math.min(100,(r.left+r.width/2-b.left)/b.width*100)):50;
    im.style.transformOrigin=o.toFixed(0)+'% 30%';
    im.animate([{transform:'scale('+k.toFixed(2)+')',opacity:.5},{transform:'none',opacity:1}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'});
  }
  /* the small picture stands there until the large one is here */
  const put=function(u){if(!u)return;const n=new Image();n.onload=function(){if(im.isConnected)im.src=u};n.src=u};
  if(x)photoGet('avabig-'+x.id).then(put);else put('/img/ava-big/'+v+'.webp');
}
function avaUse(id){
  const x=avaMineOf('my:'+id); if(!x)return;
  avaKeep(ST.profile.avatar);ST.profile.avatar=x.src;save();idSheet();renderBg();
  if(typeof avaPush==='function')avaPush();
}
function avaDelAsk(id){
  const x=avaMineOf('my:'+id); if(!x)return;
  sheet('<h3>'+esc(t('profile.avaDelQ'))+'</h3><p class="muted sm">'+esc(t(x.src===ST.profile.avatar?'profile.avaDelNow':'profile.avaDelTx'))+'</p>'+
    '<div class="row avadelrow"><button class="btn grow" onclick="avaView(\'my:'+id+'\')">'+esc(t('profile.avaDelNo'))+'</button>'+
    '<button class="btn danger grow" onclick="avaMineDrop(\''+id+'\')">'+esc(t('profile.avaDelOk'))+'</button></div>');
}
function avaMineDrop(id){
  const x=avaMineOf('my:'+id); if(!x)return;
  const on=x.src===ST.profile.avatar;
  dropRec('ava',id);
  ST.profile.avaMine=(Array.isArray(ST.profile.avaMine)?ST.profile.avaMine:[]).filter(function(y){return y.id!==id});
  if(on)ST.profile.avatar=null;
  photoDel('avabig-'+id);
  save();renderBg();avaTap();
  if(on&&typeof avaPush==='function')avaPush();
}
async function avaChoose(k){
  if(!AVA_SET[k])return;
  try{
    const r=await fetch('/img/ava/'+k+'.jpg'); if(!r.ok)throw new Error('ava '+r.status);
    const b=await r.blob();
    const url=await new Promise(function(done,no){const f=new FileReader();f.onload=function(){done(f.result)};f.onerror=no;f.readAsDataURL(b)});
    avaKeep(ST.profile.avatar);ST.profile.avatar=String(url).replace(/^data:[^;,]*/,'data:image/jpeg'); save(); idSheet(); renderBg();
    if(typeof avaPush==='function')avaPush();
  }catch(e){toast(t('profile.avaFail'),{kind:'warn'})}
}
function avaDrop(){
  confirmSheet(tr('Прибрати фото?'),avaIsReady(ST.profile.avatar)?t('profile.avaOffReady'):t('profile.avaOffTx'),tr('Прибрати'),function(){avaKeep(ST.profile.avatar);ST.profile.avatar=null;save();render();idSheet();if(typeof avaPush==='function')avaPush()});
}
function avaPick(){
  if(avaMine().length>=AVA_MINE_MAX){toast(t('profile.avaFull',{n:AVA_MINE_MAX}),{kind:'warn'});return}
  const inp=document.createElement('input');inp.type='file';inp.accept='image/*';
  inp.onchange=function(){const f=inp.files&&inp.files[0];if(f)avaLoad(f)};
  inp.click();
}
function avaLoad(file){
  const url=URL.createObjectURL(file), img=new Image();
  img.onload=function(){
    const S=256, c=document.createElement('canvas'); c.width=c.height=S;
    const m=Math.min(img.naturalWidth,img.naturalHeight);
    c.getContext('2d').drawImage(img,(img.naturalWidth-m)/2,(img.naturalHeight-m)/2,m,m,0,0,S,S);
    /* a larger copy for looking at it, on this phone only */
    const L=Math.min(m,1024), big=document.createElement('canvas'); big.width=big.height=L;
    big.getContext('2d').drawImage(img,(img.naturalWidth-m)/2,(img.naturalHeight-m)/2,m,m,0,0,L,L);
    URL.revokeObjectURL(url);
    avaKeep(ST.profile.avatar);ST.profile.avatar=c.toDataURL('image/jpeg',.85);avaKeep(ST.profile.avatar);photoPut('avabig-'+avaHash(ST.profile.avatar),big.toDataURL('image/jpeg',.86)).catch(function(){});save(); renderBg();     // read after an await: the typing on the screen stays
    if(typeof avaPush==='function')avaPush();      // friends see it too (data/avatars.js)
    avaSentSheet();
  };
  img.onerror=function(){URL.revokeObjectURL(url);toast(tr('Це фото не відкрилось. Спробуй інше'),{kind:'warn'})};
  img.src=url;
}
