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
   redrawn — the box being typed into is left alone.

   This file draws nothing (audit D1): what it finds goes out through
   emitData('pulse', …), and the badges, the banner, the thread, the push switch
   and the poll's timers are ui/pulse-ui.js. */

let PULSE={requests:0,unread:0,invites:0,last:null}, PULSEPRIMED=false, PULSELASTID=null;
const pulseOf=k=>signedIn()?({chats:PULSE.unread,friends:PULSE.requests,invites:PULSE.invites}[k]||0):0;
/* The measurement check-in being due counts as one (not while the first run is still asking). */
const pulseMs=()=>typeof msIsDue==='function'&&!(typeof onboardStep==='function'&&onboardStep())&&msIsDue()&&msSet().on?1:0;
/* Everything that waits, all tabs together: the app icon's number. Which tab shows which part is
   tabNeeds (ui/pulse-ui.js), built from these same selectors. */
const pulseTotal=()=>pulseOf('friends')+pulseOf('chats')+pulseOf('invites')+pulseMs();
/* Whether speech is on for this app (worker/voice.js VOICE_ON), as the server last said. */
const voiceShown=()=>signedIn()&&seenGet('voice')===1;
let PULSEBUSY=false;
/* At the start: the counts the server last gave this account, so «Needs you» stands from the first frame. */
function pulseSeed(){const s=signedIn()?seenGet('pulse'):null;if(s)PULSE={requests:s.requests|0,unread:s.unread|0,invites:s.invites|0,last:null}}
async function pulse(){
  if(PULSEBUSY||!signedIn())return;   // the screen asks only while it is visible (ui/pulse-ui.js)
  PULSEBUSY=true;
  let d=null; try{d=await api('pulse')}catch(e){}
  PULSEBUSY=false;
  if(!d)return;
  if(d.claude||d.advice)claudeTake(d);   // what Claude asked to add waits (data/claude-changes.js)
  const was=PULSE;
  PULSE={requests:d.requests|0,unread:d.unread|0,invites:d.invites|0,last:d.last||null};
  seenSet('voice',d.voice===1?1:null);
  seenSet('pulse',{requests:PULSE.requests,unread:PULSE.unread,invites:PULSE.invites});
  const changed=was.requests!==PULSE.requests||was.unread!==PULSE.unread||was.invites!==PULSE.invites;
  /* What changed goes to whoever shows it (ui/pulse-ui.js): the banner, the
     badges. This file draws nothing (audit D1). */
  const lastSeen=PULSELASTID, primed=PULSEPRIMED;
  PULSELASTID=d.last?d.last.id:'';PULSEPRIMED=true;
  emitData('pulse',{was,last:d.last||null,changed,primed,lastSeen});
}
/* ---------- Web Push: the permission and the subscription ---------- */
const isIOS=()=>/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const standalone=()=>(typeof matchMedia==='function'&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
/* 'on' | 'off' | 'denied' | 'home' (iPhone, not on the home screen yet) | 'none' */
function pushState(){
  if(storeApp())return'none';      // Web Push does not reach a store app; its own notifications are the shell's (docs/team/handoffs/store-app.md)
  if(!('serviceWorker' in navigator)||typeof PushManager==='undefined'||typeof Notification==='undefined')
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
/* The subscription let go of, on the server and in the browser; the setting
   follows. Telling the person is the screen's (pushOff, ui/pulse-ui.js). */
async function pushUnsubscribe(){
  try{
    const reg=await navigator.serviceWorker.ready, sub=await reg.pushManager.getSubscription();
    if(sub){try{await api('push/sub',{method:'DELETE',body:{endpoint:sub.endpoint}})}catch(e){}await sub.unsubscribe()}
  }catch(e){}
  ST.settings.push=false;save();
}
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
const gapRemindOn=()=>ST.settings.gapRemind!==false;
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
  }).concat(typeof peakRemindItems==='function'?peakRemindItems():[]);   /* the day before a record test (domain/plan-peak.js) */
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
/* One reminder an evening of the main meals nobody wrote down (mealsUnlogged, domain/food.js). A day not come yet is sent
   as all of them missing: if the app is not opened that day, that is so. */
function gapPlanItems(){
  if(!diaryKept())return[];
  const t=today(), out=[];
  for(let i=0;i<7;i++){const d=addDays(t,i), l=mealsUnlogged(d);out.push({date:d,time:dayHHMM(gapTime(d)),done:!l.length,p:{miss:l}})}
  return out;
}
const PLANSENT={};
function planSync(force){
  if(!signedIn())return;
  const tz=(Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC');
  [['train',trainRemindOn,trainPlanItems],['water',waterRemindOn,waterPlanItems],['meal',mealRemindOn,mealPlanItems],['gap',gapRemindOn,gapPlanItems]].forEach(function(k){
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
