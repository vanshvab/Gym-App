/* OVERHUMAN — what is waiting, and how it reaches you
   Three things can be waiting: unread messages, friend requests, invitations
   to train. One cheap call (/api/pulse) counts all three; the counts drive
   every badge: the dot on the More tab, the Friends tile, the tabs inside
   Friends, the app icon on the home screen.

   It is asked for when the app comes to the front, every 20 seconds while it
   is in front, and right after a push arrives. Never in the background: a
   closed app is reached by Web Push instead (worker/push.js), which needs the
   person's permission and, on an iPhone, the app on the home screen.

   An open thread is asked for every 3 seconds, and only the thread itself is
   redrawn — the box being typed into is left alone. */

let PULSE={requests:0,unread:0,invites:0,last:null}, PULSEPRIMED=false, PULSELASTID=null;
const pulseTotal=()=>(signedIn()?PULSE.requests+PULSE.unread+PULSE.invites:0)+(typeof msIsDue==='function'&&!(typeof onboardStep==='function'&&onboardStep())&&msIsDue()&&msSet().on?1:0);
const pulseOf=k=>signedIn()?({chats:PULSE.unread,friends:PULSE.requests,invites:PULSE.invites}[k]||0):0;
/* A count as a badge: nothing at zero, "9+" past nine. */
function badge(n,cls){return n>0?'<span class="badge'+(cls?' '+cls:'')+'">'+(n>9?'9+':n)+'</span>':''}

/* Redraw what shows a count, without pulling the floor from under anyone:
   the tab bar always, the screen only where a badge is on it and nothing is
   being typed. */
function pulsePaint(changed){
  try{renderTabs()}catch(e){}
  const a=document.activeElement, typing=a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
  const top=NAV.length?NAV[NAV.length-1].screen:null;
  if(changed&&!typing&&!$('#scrim .sheetc')&&!CHAT&&((TAB==='me'&&!top)||top==='crew')){
    if(top==='crew'&&CREWDATA[CREW]!==undefined)crewQuiet(CREW);
    else render();
  }
  appBadge();
}
function appBadge(){
  try{
    const n=pulseTotal();
    if(n&&navigator.setAppBadge)navigator.setAppBadge(n).catch(function(){});
    else if(!n&&navigator.clearAppBadge)navigator.clearAppBadge().catch(function(){});
  }catch(e){}
}
/* Reloads one list of the Friends screen in place: the old list stays up
   until the new one is here, so a refresh is never a flash of "Loading". */
async function crewQuiet(k){
  const route={feed:'feed',friends:'friends',invites:'invites',chats:'messages'}[k];
  try{const d=await api(route);CREWDATA[k]=d;if(CREW===k&&!CHAT)renderBg()}catch(e){}
}

let PULSEBUSY=false;
async function pulse(){
  if(PULSEBUSY||!signedIn()||document.hidden)return;
  PULSEBUSY=true;
  let d=null; try{d=await api('pulse')}catch(e){}
  PULSEBUSY=false;
  if(!d)return;
  const was=PULSE;
  PULSE={requests:d.requests|0,unread:d.unread|0,invites:d.invites|0,last:d.last||null};
  const changed=was.requests!==PULSE.requests||was.unread!==PULSE.unread||was.invites!==PULSE.invites;
  /* A banner inside the app for what is new since the last look — but not
     when a system notification has already said it, and not for the thread
     that is open on screen. */
  if(PULSEPRIMED&&!pushLive()){
    const L=d.last;
    if(L&&L.id!==PULSELASTID&&!(CHAT&&CHAT.handle===L.handle))
      toast(L.name,{kind:'info',sub:L.body,action:{label:tr('Відкрити'),fn:function(){openChat(L.handle)}}});
    else if(PULSE.requests>was.requests)
      toast(tr('Новий запит у друзі'),{kind:'info',action:{label:tr('Відкрити'),fn:function(){openTarget('friends')}}});
    else if(PULSE.invites>was.invites)
      toast(tr('Кличуть на тренування'),{kind:'info',action:{label:tr('Відкрити'),fn:function(){openTarget('invites')}}});
  }
  PULSELASTID=d.last?d.last.id:'';PULSEPRIMED=true;
  pulsePaint(changed);
}

/* ---------- an open thread, live ---------- */
let CHATBUSY=false;
async function chatTick(){
  if(CHATBUSY||!CHAT||!CHAT.data||document.hidden||!signedIn())return;
  CHATBUSY=true;
  const h=CHAT.handle;
  let fresh=null; try{fresh=await api('messages?with='+encodeURIComponent(h))}catch(e){}
  CHATBUSY=false;
  if(!fresh||!CHAT||CHAT.handle!==h)return;
  const lastId=m=>{const a=(m&&m.messages)||[];return a.length?a[a.length-1].id:''};
  if(lastId(fresh)===lastId(CHAT.data))return;
  CHAT.data=fresh;
  const t=$('#thread'); if(!t){renderBg();return}
  const nearEnd=t.scrollHeight-t.scrollTop-t.clientHeight<160;
  t.innerHTML=tr(chatThread());
  if(nearEnd)chatToEnd(true);
  /* Opening it marked it read on the server; the badge follows at once. */
  pulse();
}

/* ---------- where a notification or link points ----------
   ?open=friends | invites | chats | chat:<handle>, from a tapped push or a
   link. Held until there is an account, then consumed once.
   Quick actions (manifest shortcuts: the long-press menu on Android and
   macOS, and the links an iPhone Shortcuts shortcut can open) use the same
   door: start — today's planned day, or the open workout; water-add — one
   serving, said in the Island; supps, measure. */
let OPENWANT=null;
function openFromUrl(){
  const m=/[?&]open=([^&]+)/.exec(location.search||'');
  if(!m)return;
  try{OPENWANT=decodeURIComponent(m[1])}catch(e){OPENWANT=m[1]}
  history.replaceState(null,'',location.pathname+location.hash);
}
function openTarget(v){
  if(!v)return;
  if(!signedIn()&&!/^(body|measure|supps|log|train|water|start|water-add|weekly)$/.test(v))return;
  closeSheet&&$('#scrim .sheetc')&&closeSheet();
  if(v==='log'){if(ST.draft){CHAT=null;openLog()}return}
  if(v==='start'){CHAT=null;
    if(ST.draft){openLog();return}
    const m=ST.mesos.find(x=>x.active);
    const w=m&&!mesoFinished(m)?mesoWeek(m):0, i=w?m.days.findIndex((d,k)=>!dayDone(m,w,k)):-1;
    TAB='train';NAV=[];render();
    if(i>=0&&(m.days[i].slots||[]).length)startDay(m.id,i,w);
    return}
  if(v==='water-add'){TAB='food';CHAT=null;NAV=[];
    if(!waterOn()){render();toast('Спершу увімкни трекер води',{kind:'warn'});return}
    const sv=waterState().serve, ml=addWater(sv), g=waterGoal();render();
    toast('+'+fnum(sv)+' мл',{kind:'ok',icon:'drop',sub:fnum(ml)+(g>0?' / '+fnum(g):'')+' мл'});
    setTimeout(function(){const e=$('.wrow');if(e)e.scrollIntoView({block:'center'})},100);
    return}
  /* The "time for the gym" reminder opens here: its sound (ui/sounds.js,
     "We go gym!" unless changed) — at once if iOS allows, else at the first tap. */
  if(v==='train'){TAB='train';CHAT=null;NAV=[];render();if(typeof sndPlay==='function')sndPlay('gym');return}
  if(v==='food'){TAB='food';CHAT=null;NAV=[];render();return}
  /* The Sunday push: the week in review, over the progress tab. */
  if(v==='weekly'){TAB='prog';CHAT=null;NAV=[{screen:'weekly',params:{}}];render();return}
  if(v==='water'){TAB='food';CHAT=null;NAV=[];render();setTimeout(function(){const e=$('.wrow');if(e)e.scrollIntoView({block:'center'})},100);return}
  if(v==='supps'){TAB='food';CHAT=null;NAV=[];render();setTimeout(function(){const e=$('.spcard');if(e)e.scrollIntoView({block:'center'})},100);return}
  if(v==='garmin'){TAB='me';CHAT=null;if(typeof garminOpen==='function'){NAV=[];garminOpen()}return}
  if(v==='body'||v==='measure'){TAB='me';CHAT=null;NAV=[{screen:'body',params:{}}];render();if(v==='measure'&&typeof msSheet==='function')msSheet();return}
  const c=/^chat:([a-z0-9_.-]{2,32})$/i.exec(v);
  if(c){openChat(c[1].toLowerCase());return}
  const k={friends:'friends',invites:'invites',chats:'chats',feed:'feed'}[v]||'chats';
  TAB='me';NAV=[{screen:'crew',params:{}}];CHAT=null;setCrew(k);
}
function openFlush(){if(OPENWANT&&(signedIn()||/^(body|measure|supps|log|train|water|food|start|water-add)$/.test(OPENWANT))){const v=OPENWANT;OPENWANT=null;openTarget(v)}}

/* ---------- Web Push: the permission and the subscription ---------- */
const isIOS=()=>/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const standalone=()=>(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
/* 'on' | 'off' | 'denied' | 'home' (iPhone, not on the home screen yet) | 'none' */
function pushState(){
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window))
    return isIOS()&&!standalone()?'home':'none';
  if(Notification.permission==='denied')return'denied';
  return Notification.permission==='granted'&&ST.settings.push?'on':'off';
}
const pushLive=()=>pushState()==='on';
const ub64=s=>{s=String(s).replace(/-/g,'+').replace(/_/g,'/');s+='='.repeat((4-s.length%4)%4);return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};

async function pushSubscribe(){
  const reg=await navigator.serviceWorker.ready;
  let sub=await reg.pushManager.getSubscription();
  if(!sub){
    const k=await api('push/key');
    sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:ub64(k.key)});
  }
  try{await api('push/sub',{method:'POST',body:{sub:sub.toJSON(),lang:LANGUAGE()}})}
  catch(e){
    /* This browser's subscription is still registered to another account
       (it signed out somewhere the unsubscribe never reached). The server
       will not hand it over, so this phone starts a fresh one. */
    if(e.code!=='push.sub_taken')throw e;
    await sub.unsubscribe();
    const k=await api('push/key');
    sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:ub64(k.key)});
    await api('push/sub',{method:'POST',body:{sub:sub.toJSON(),lang:LANGUAGE()}});
  }
  notifSync(true);
  planSync(true);
}
/* ---------- what to send: per kind, and quiet hours ----------
   Kept in the app's own settings (so it travels with an export) and mirrored
   to the server, which decides at send time. Supplements and measurements
   keep the switches they already had beside their own blocks; the screen
   below flips those same switches, so there is one truth for each. */
function notifPrefs(){
  const s=ST.settings;
  if(!s.notifOff||typeof s.notifOff!=='object')s.notifOff={};
  if(!s.quiet||typeof s.quiet!=='object')s.quiet={on:false,from:22,to:8};
  return{off:s.notifOff,quiet:s.quiet};
}
const notifOn=k=>!notifPrefs().off[k];
let NOTIFT=0;
function notifSync(now){
  clearTimeout(NOTIFT);
  NOTIFT=setTimeout(function(){
    if(!signedIn())return;
    const p=notifPrefs();
    api('push/prefs',{method:'POST',body:{off:Object.keys(p.off).filter(k=>p.off[k]),quiet:p.quiet,
      tz:(Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC')}}).catch(function(){});
  },now?0:600);
}
/* Asked from a tap, never on its own: a permission prompt nobody asked for is
   the one people deny, and a denial cannot be asked again. */
async function pushOn(){
  const st=pushState();
  if(st==='home')return pushHomeSheet();
  if(st==='none'){toast('Цей браузер не вміє сповіщень');return}
  if(st==='denied'){toast('Сповіщення заборонені в налаштуваннях телефона',{kind:'warn'});return}
  let perm='default';
  try{perm=await Notification.requestPermission()}catch(e){}
  ST.settings.pushAsked=true;
  if(perm!=='granted'){save();toast('Без дозволу сповіщення не приходитимуть',{kind:'warn'});pushRedraw();return}
  try{await pushSubscribe();ST.settings.push=true;save();toast('Сповіщення увімкнено')}
  catch(e){ST.settings.push=false;save();toast('Не вдалось увімкнути сповіщення')}
  appBadge();pushRedraw();
}
async function pushOff(silent){
  try{
    const reg=await navigator.serviceWorker.ready, sub=await reg.pushManager.getSubscription();
    if(sub){try{await api('push/sub',{method:'DELETE',body:{endpoint:sub.endpoint}})}catch(e){}await sub.unsubscribe()}
  }catch(e){}
  ST.settings.push=false;save();
  if(!silent){toast('Сповіщення вимкнено');pushRedraw()}
}
function pushRedraw(){if($('#notifsh')&&typeof notifSheet==='function'){notifSheet();return}if($('#scrim .sheetc')&&typeof setSheet==='function'&&$('#scrim .setsec'))setSheet();else render()}
/* ---------- planned reminders: training days and water ----------
   The server sends them (worker/push.js runPlans); the app tells it the next
   seven days. Training days come from the same weekly plan the food targets
   use (weekTrainPlan: what was marked, otherwise the usual weekdays), and
   each is given the block day that will come up next, in order. A day
   already trained, or water already at goal, is sent as done. Re-sent only
   when the plan actually changed: checked with the pulse, so a finished
   session or a logged glass reaches the server within seconds. */
const trainRemindOn=()=>ST.settings.trainRemind!==false;
const waterRemindOn=()=>waterOn()&&waterState().remind!==false;
const mealRemindOn=()=>ST.settings.mealRemind===true;
function trainPlanItems(){
  const t=today(), days=[];
  for(let i=0;i<7;i++){const d=addDays(t,i);const wp=weekTrainPlan(weekStart(d));if(wp[d]&&!trainedOn(d))days.push(d)}
  const m=ST.mesos.find(x=>x.active), q=[];
  if(m&&!mesoFinished(m)){
    for(let w=mesoWeek(m);w<=totalWeeks(m)&&q.length<days.length;w++)
      m.days.forEach((dd,i)=>{if(!dayDone(m,w,i))q.push({w,i})});
  }
  /* An hour after getting up that day, from My day (domain/day.js). */
  return days.map((d,k)=>{
    const hh=String(dayMorningHour(d)).padStart(2,'0')+':00';
    const n=q[k], dl=!!(n&&isDeload(m,n.w));
    const firstDl=dl&&!m.days.some((x,i)=>dayDone(m,n.w,i))&&!q.slice(0,k).some(o=>isDeload(m,o.w));
    return{date:d,time:hh,p:n?{day:m.days[n.i].name,week:m.plain?0:n.w,deload:dl,first:firstDl}:{}};
  });
}
function waterPlanItems(){
  const t=today(), hit=waterOf(t)>=waterGoal()&&waterGoal()>0, out=[];
  for(let i=0;i<7;i++){const d=addDays(t,i);dayWaterSlots(d).forEach(tm=>out.push({date:d,time:tm,done:i===0&&hit}))}
  return out;
}
/* Meals at the times My day names, numbered so the push can say which. A meal
   already in the diary (dayMealLogged: its stretch of the day has an entry) is
   sent as done and stays quiet; the pulse re-sends within seconds of logging. */
function mealPlanItems(){
  const t=today(), out=[];
  for(let i=0;i<7;i++){const d=addDays(t,i), ms=dayFor(d).meals;
    ms.forEach((m,k)=>out.push({date:d,time:dayHHMM(m),done:dayMealLogged(d,k),p:{n:k+1,of:ms.length}}))}
  return out;
}
const PLANSENT={};
function planSync(force){
  if(!signedIn())return;
  const tz=(Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC');
  [['train',trainRemindOn,trainPlanItems],['water',waterRemindOn,waterPlanItems],['meal',mealRemindOn,mealPlanItems]].forEach(function(k){
    let items=[];const on=pushLive()&&(k[0]==='meal'||notifOn(k[0]))&&k[1]();
    try{if(on)items=k[2]()}catch(e){return}
    const sig=on+'|'+JSON.stringify(items);
    if(!force&&PLANSENT[k[0]]===sig)return;
    const was=PLANSENT[k[0]];PLANSENT[k[0]]=sig;
    api('push/plan',{method:'POST',body:{kind:k[0],on:on,tz:tz,items:items}}).catch(function(){PLANSENT[k[0]]=was});
  });
}
setInterval(function(){try{planSync()}catch(e){}},20000);

/* Pushes are written on the server in the reader's language; it is told
   whenever the app's language changes. */
function pushLangSync(){if(signedIn()&&pushLive())api('push/lang',{method:'POST',body:{lang:LANGUAGE()}}).catch(function(){})}
function pushSet(v){v==='1'?pushOn():pushOff()}
function pushDismiss(){ST.settings.pushAsked=true;save();render()}
function pushHomeSheet(){
  sheet('<h3>Сповіщення на iPhone</h3>'+
    '<p class="sm muted" style="margin:6px 0 14px">iPhone надсилає сповіщення лише застосункам на головному екрані. Один раз:</p>'+
    '<ol class="hsteps"><li>'+icon('share',18)+'<span>Поділитися в Safari</span></li>'+
    '<li>'+icon('plus',18)+'<span>«На початковий екран»</span></li>'+
    '<li>'+icon('bell',18)+'<span>Відкрий OVERHUMAN з екрана й увімкни тут сповіщення</span></li></ol>'+
    '<button class="btn block" style="margin-top:14px" onclick="closeSheet()">Зрозуміло</button>');
}
/* The settings row for it, in the voice of whatever state it is in. */
function pushRow(){
  const st=pushState();
  if(st==='home')return'<div class="setrow2"><span>Сповіщення</span><button class="btn sm" onclick="pushHomeSheet()">Як увімкнути</button></div>'+
    '<p class="tiny dim" style="margin:4px 0 8px">На iPhone — коли застосунок на головному екрані.</p>';
  if(st==='none')return'<div class="setrow2"><span>Сповіщення</span><span class="dim sm">Браузер не підтримує</span></div>';
  if(st==='denied')return'<div class="setrow2"><span>Сповіщення</span><span class="dim sm">Заборонено</span></div>'+
    '<p class="tiny dim" style="margin:4px 0 8px">Дозволь їх для OVERHUMAN у налаштуваннях телефона.</p>';
  return pillRow('Повідомлення й запити',[['1','Увімк'],['0','Вимк']],st==='on'?'1':'0','pushSet')+
    '<p class="tiny dim" style="margin:4px 0 8px">Повідомлення, запити в друзі й запрошення — навіть коли застосунок закрито.</p>';
}
/* A one-time card on the Friends screen, where the reason for it is obvious. */
function pushNudge(){
  const st=pushState();
  if(ST.settings.pushAsked||st==='on'||st==='none'||st==='denied')return'';
  return'<div class="card pushnudge"><div class="pnrow"><span class="metic">'+icon('bell',20)+'</span><div class="grow"><b class="sm">'+esc(tr('Не пропускай повідомлення'))+'</b>'+
    '<div class="tiny dim">'+esc(tr('Сповіщення про повідомлення, запити й запрошення'))+'</div></div>'+
    '<button class="iconbtn" aria-label="'+esc(tr('Закрити'))+'" onclick="pushDismiss()">'+icon('close',16)+'</button></div>'+
    '<button class="btn block primary" onclick="pushOn()">'+esc(tr('Увімкнути сповіщення'))+'</button></div>';
}

/* ---------- wiring ---------- */
setInterval(pulse,20000);
setInterval(chatTick,3000);
document.addEventListener('visibilitychange',function(){if(!document.hidden){pulse();chatTick()}});
window.addEventListener('focus',function(){pulse()});
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',function(e){
  const d=e.data||{};
  if(d.pulse){pulse();chatTick()}
  if(d.open)openTarget(String(d.open).replace(/^.*[?&]open=/,'').replace(/&.*$/,'').replace(/%3A/i,':'));
});
document.addEventListener('DOMContentLoaded',function(){
  openFromUrl();
  setTimeout(function(){
    openFlush();pulse();
    /* A subscription can be rotated by the browser; re-sent quietly, so the
       server always holds the current one. */
    if(signedIn()&&pushLive())pushSubscribe().catch(function(){});
  },0);
});
