/* OVERHUMAN — what the pulse shows: badges on the tabs and the app icon, the
   banner for something new, the open thread kept live, where a notification
   or a link points, and the Web Push switch with its sheets. The poll, the
   subscription and the planned reminders are data/pulse.js; it tells this
   file what it found through onData('pulse'). Moved out of data/pulse.js
   (audit D1).
*/

/* A count as a badge: nothing at zero, "9+" past nine. */
function badge(n,cls){return n>0?'<span class="badge'+(cls?' '+cls:'')+'">'+(n>9?'9+':n)+'</span>':''}
/* What waits for the person, tab by tab — the one source of every badge (Ivan, 20 Dec: «значок має
   світитися, якщо там щось є. І відноситься до того блоку»). A tab's list holds only what that tab
   itself shows and lets you act on, each with its count; its badge is the sum, and nothing at all
   when the list is empty. Health: the measurement check-in being due (its "Time to measure" card,
   bodyDue). More: friend requests, new messages, workout invites, the learned limits proposed for a yes
   (its «Needs you» rows, meNeeds).
   Sport, Food and Analytics ask nothing of the person today, so their lists are empty: nothing new
   is invented to fill them. The old design has no Health tab: the check-in stays with More, whose
   Body tile carries it there. The app icon is the sum of every tab (appBadge). */
function tabNeeds(tab){
  const L=[], add=function(k,n){if(n>0)L.push({k:k,n:n})};
  if(tab==='health')add('ms',pulseMs());
  if(tab==='me'){add('friends',pulseOf('friends'));add('chats',pulseOf('chats'));add('invites',pulseOf('invites'));
    /* what the app learned and proposes to change, waiting for a yes or no on «Мої межі» */
    add('learn',typeof learnProposals==='function'?stMemo('tabNeeds.learn',[],function(){return learnProposals().length}):0);   // 5 ms a call: kept between draws (core/store.js stMemo)
  }
  return L;
}
/* Signed out, the More tab and the Profile row in Settings carry a red dot that leads to Sign in
   (Ivan, 21 Dec: «підсвічувати червоним, що не введено в аккаунт… червоним маячком»). A state, so
   `bad`; read from signedIn() alone and drawn on the tab already there, never written anywhere. */
function signDotHtml(){return'<span class="tdot" role="img" aria-label="'+esc(t('account.in.dot'))+'"></span>'}
function signDot(){
  const bar=typeof document!=='undefined'&&document.getElementById('tabbar'), b=bar&&bar.querySelector('button[data-tab="me"]');
  if(!b)return;
  const on=typeof signedIn==='function'&&!signedIn(), d=b.querySelector('.tdot');
  if(on&&!d)b.insertAdjacentHTML('beforeend',signDotHtml());
  else if(!on&&d)d.remove();
  else if(d&&d.getAttribute('aria-label')!==t('account.in.dot'))d.setAttribute('aria-label',t('account.in.dot'));
}
/* The Sign in block, signed out only: one clear button straight to the email code (ui/account.js authSheet).
   The old ways in (Settings › Profile › Sign in with email, the Friends tile) stay. */
function signInTop(){
  if(typeof signedIn!=='function'||signedIn())return'';
  return uiBlocks([uiStack('<p class="sm muted">'+esc(t('account.in.lead'))+'</p>',uiBtn(t('account.in.go'),'authSheet()','primary'))]);
}
function tabNeedN(tab){return tabNeeds(tab).reduce(function(s,x){return s+x.n},0)}
const TABNEED_TABS=['health','train','food','prog','me'];
function tabNeedAll(){return TABNEED_TABS.reduce(function(s,k){return s+tabNeedN(k)},0)}
/* Redraw what shows a count, without pulling the floor from under anyone:
   the tab bar always, the screen only where a badge is on it and nothing is
   being typed. */
function pulsePaint(changed){
  try{renderTabs();signDot()}catch(e){}
  const a=document.activeElement, typing=a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
  const top=NAV.length?NAV[NAV.length-1].screen:null;
  if(changed&&!typing&&!$('#scrim .sheetc')&&!CHAT&&((TAB==='me'&&!top)||top==='crew')){
    if(top==='crew'&&CREWDATA[crewTab()]!==undefined)crewQuiet(crewTab());
    else render();
  }
  appBadge();
}
function appBadge(){
  try{
    const n=tabNeedAll();
    if(n&&navigator.setAppBadge)navigator.setAppBadge(n).catch(function(){});
    else if(!n&&navigator.clearAppBadge)navigator.clearAppBadge().catch(function(){});
  }catch(e){}
}
/* Reloads one list of the Friends screen in place: the old list stays up
   until the new one is here, so a refresh is never a flash of "Loading". */
async function crewQuiet(k){
  const route={feed:'feed',friends:'friends',invites:'invites',chats:'messages'}[k];
  try{const d=await api(route);CREWDATA[k]=d;if(crewTab()===k&&!CHAT)renderBg()}catch(e){}
}
/* What the poll found (data/pulse.js pulse): a banner inside the app for what
   is new since the last look — but not when a system notification has already
   said it, and not for the thread that is open on screen — then the badges. */
onData('pulse',function(p){
  const was=p.was, L=p.last;
  if(p.primed&&!pushLive()){
    /* The whole banner is the way in, not only its button: a tap on it opens the
       thread over where the person is (Ivan, 15 Dec). */
    if(L&&L.id!==p.lastSeen&&!(CHAT&&CHAT.handle===L.handle))
      toast(L.name,{kind:'info',sub:L.body,action:{label:t('crew.open'),whole:true,fn:function(){openTarget('chat:'+L.handle,true)}}});
    else if(PULSE.requests>was.requests)
      toast(tr('Новий запит у друзі'),{kind:'info',action:{label:tr('Відкрити'),fn:function(){openTarget('friends')}}});
    else if(PULSE.invites>was.invites)
      toast(tr('Кличуть на тренування'),{kind:'info',action:{label:tr('Відкрити'),fn:function(){openTarget('invites')}}});
  }
  pulsePaint(p.changed);
});
/* ---------- an open thread, live ---------- */
let CHATBUSY=false;
/* What the server's copy of a thread does not hold and this phone does: the quote of a reply
   (the server keeps no reply_to yet, ui/crew-look.js clSend). The tick takes the server's copy
   whole, so without this a reply lost its quote the moment the next message arrived. A reply
   sent this visit is matched by its words (clKeepReplies); one already on screen keeps its own,
   by id, however long ago it was sent. */
function chatCarry(old,fresh){
  if(typeof clKeepReplies==='function')clKeepReplies(fresh);
  const had={};((old&&old.messages)||[]).forEach(function(m){if(m&&m.reply)had[m.id]=m.reply});
  ((fresh&&fresh.messages)||[]).forEach(function(m){if(m&&!m.reply&&had[m.id])m.reply=had[m.id]});
}
async function chatTick(){
  if(CHATBUSY||!CHAT||!CHAT.data||document.hidden||!signedIn())return;
  CHATBUSY=true;
  /* a new message, or a reaction given or taken back (chatSig, ui/crew-look.js) */
  const lastId=m=>{if(typeof chatSig==='function')return chatSig(m);const a=(m&&m.messages)||[];return a.length?a[a.length-1].id:''};
  const h=CHAT.handle, asked=CHAT.data, askedSig=lastId(CHAT.data);
  let fresh=null; try{fresh=await api('messages?with='+encodeURIComponent(h))}catch(e){}
  CHATBUSY=false;
  if(!fresh||!CHAT||CHAT.handle!==h)return;
  /* The thread changed on this phone while the server was being asked — a message reported and
     taken out (safHideLocal), one sent (clSend): the answer is older than that decision and
     would put a reported message back until the next tick. It is dropped; the next tick asks
     again, after the decision. */
  if(CHAT.data!==asked||lastId(CHAT.data)!==askedSig)return;
  if(lastId(fresh)===lastId(CHAT.data))return;
  chatCarry(CHAT.data,fresh);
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
/* `over`: a notice tapped while the app was somewhere — a thread opens over
   that place, and Back returns there (screen-crew.js openChat). */
function openTarget(v,over){
  if(!v)return;
  if(!signedIn()){OPENWANT=v;return}      // held until there is an account (ui/screen-signin.js)
  closeSheet&&$('#scrim .sheetc')&&closeSheet();
  if(v==='log'){if(ST.draft){CHAT=null;openLog()}return}
  if(v==='start'){CHAT=null;
    if(ST.draft){openLog();return}
    const m=ST.mesos.find(x=>x.active);
    const w=m&&!mesoFinished(m)?mesoWeek(m):0, i=w?weekRecDay(m,w).day:-1;   // the day the Sport card and Health recommend, not merely the first undone one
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
  if(v==='measure'){checkinOpen();return}   // time to measure: the check-in, where the tape and the photos are entered
  if(v==='body'){TAB='me';CHAT=null;NAV=[{screen:'body',params:{}}];render();return}
  const c=/^chat:([a-z0-9_.-]{2,32})$/i.exec(v);
  if(c){openChat(c[1].toLowerCase(),!!over);return}
  const k={friends:'friends',invites:'invites',chats:'chats',feed:'feed'}[v]||'chats';
  TAB='me';NAV=[{screen:'crew',params:{}}];CHAT=null;setCrew(k);
}
function openFlush(){if(OPENWANT&&signedIn()){const v=OPENWANT;OPENWANT=null;openTarget(v)}}
/* Asked from a tap, never on its own: a permission prompt nobody asked for is
   the one people deny, and a denial cannot be asked again. */
async function pushOn(){
  const st=pushState();
  if(st==='home')return pushHomeSheet();
  if(storeApp()){toast(t('set.nNoneApp'),{kind:'warn'});return}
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
  await pushUnsubscribe();
  if(!silent){toast('Сповіщення вимкнено');pushRedraw()}
}
/* After the permission prompt and the subscription (awaited): Settings and Notifications are screens now (ui/screen-profile.js), so the screen on top is drawn again, the background way. */
function pushRedraw(){renderBg()}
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
setInterval(function(){if(!document.hidden)pulse()},20000);
setInterval(chatTick,3000);
document.addEventListener('visibilitychange',function(){if(!document.hidden){pulse();chatTick()}});
window.addEventListener('focus',function(){pulse()});
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',function(e){
  const d=e.data||{};
  if(d.pulse){if(!document.hidden)pulse();chatTick()}
  if(d.open){
    const v=String(d.open).replace(/^.*[?&]open=/,'').replace(/&.*$/,'').replace(/%3A/i,':');
    /* A tap the worker kept for a page that had not started (d.cold), or one
       that reaches a page only just started with nothing touched yet: the app
       opened for it, so it opens the way a link does — Back is the list. */
    if(d.cold||openJustStarted()){OPENWANT=v;openFlush()}
    else openTarget(v,true);
  }
});
/* Started a moment ago and not touched since: no place the person was in. */
let OPENTOUCHED=false;
document.addEventListener('pointerdown',function(){OPENTOUCHED=true},{capture:true,passive:true});
function openJustStarted(){return !OPENTOUCHED&&typeof performance!=='undefined'&&performance.now()<10000}
/* Started by the system for a tapped notice, at its own address rather than
   the notice's: the worker kept the tap (sw.js noticeOpen); ask for it. */
function openAskWorker(){
  try{navigator.serviceWorker.ready.then(function(r){if(r.active)r.active.postMessage({notice:'ask'})}).catch(function(){})}catch(e){}
}
document.addEventListener('DOMContentLoaded',function(){
  openFromUrl();
  if(!OPENWANT&&'serviceWorker' in navigator)openAskWorker();
  setTimeout(function(){
    openFlush();if(!document.hidden)pulse();
    /* A subscription can be rotated by the browser; re-sent quietly, so the
       server always holds the current one. */
    if(signedIn()&&pushLive())pushSubscribe().catch(function(){});
  },0);
});
