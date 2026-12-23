/* OVERHUMAN — the rest sheet says whether the end of the rest will be heard on a locked phone (Ivan, 22 Dec: «все так»).
   Before, it was said once in a toast, and never to a person who is not signed in. Each state is made the way the
   browser makes it (Notification, the connection), and what is sent is what reaches /api/.
     node test/rest-signal.test.js */
const{boot}=require('./probe.js');
let pass=0,fail=0;const ok=(n,c,m)=>{if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+': '+JSON.stringify(m))}};
(async()=>{
  const sent=[];let down=false;
  const a=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:375,height:667},isMobile:true,hasTouch:true},wire:async p=>{
    await p.addInitScript(()=>{window.__perm='default';window.__ask='granted';
      window.Notification=function(){};Object.defineProperty(Notification,'permission',{get:()=>window.__perm});Notification.requestPermission=async()=>window.__perm=window.__ask});
    await p.route('**/api/**',r=>{if(down)return r.abort();sent.push(r.request().method()+' '+new URL(r.request().url()).pathname);return r.fulfill({json:{}})})}}),p=a.page;
  await p.evaluate(()=>{const m=ST.mesos.find(x=>x.active);startDay(m.id,0,mesoWeek(m));if(SHEET)closeSheet();window.pushSubscribe=async()=>{};CL().token='';CL().user=null;window.__acc=JSON.parse(JSON.stringify(ST.cloud||null))});   // a session that ended while the workout runs
  await p.waitForTimeout(500);
  const row=()=>p.evaluate(()=>{const r=document.querySelector('#scrim .rsignal');return r&&{v:r.querySelector('.k-value').textContent,s:r.querySelector('.k-sub').textContent,b:r.tagName==='BUTTON',cut:['.k-sub','.k-label'].some(c=>r.querySelector(c).scrollWidth>r.querySelector(c).clientWidth+1)}});
  const open=async()=>{await p.evaluate(()=>{if(SHEET)closeSheet()});await p.waitForTimeout(450);await p.evaluate(()=>editRest(0));await p.waitForTimeout(350);return row()};
  const no=async(n,re,btn)=>{const r=await open();ok(n,r&&r.v==='Не прийде'&&re.test(r.s)&&r.b===btn&&!r.cut,r)};
  await no('not signed in: says to sign in',/акаунт/,true);
  await p.evaluate(()=>{CL().token='t';CL().user={id:'u1',email:''}});
  await no('notifications off: says to turn them on',/Увімкни сповіщення/,true);
  await p.locator('#scrim .rsignal').click();await p.waitForTimeout(300);
  let r=await row();ok('one tap turns them on and the row says so in place',r&&r.v==='Прийде'&&/інтернет/.test(r.s)&&!r.b,r);
  await p.evaluate(()=>{notifPrefs().off.rest=true});
  await no('switched off in Notifications: says so',/Вимкнено/,true);
  await p.locator('#scrim .rsignal').click();await p.waitForTimeout(300);
  r=await row();ok('and one tap puts it back, as a value',r&&r.v==='Прийде'&&await p.evaluate(()=>notifPrefs().off.rest===false),r);
  await p.evaluate(()=>{__perm='denied'});await no('blocked by the phone: says where',/телефоні/,true);
  await p.evaluate(()=>{__perm='granted';window.__N=Notification;delete window.PushManager;window.PushManager=undefined});await no('a browser with no notifications: nothing to tap',/Браузер/,false);
  await p.evaluate(()=>{window.PushManager=function(){};Object.defineProperty(navigator,'userAgent',{value:'x',configurable:true})});
  /* no connection: the rest is not lost, it is handed over when the phone is back online */
  await p.context().setOffline(true);down=true;await no('no connection: says so',/немає інтернету/,false);
  await p.evaluate(()=>closeSheet());sent.length=0;
  await p.evaluate(()=>startRest(120,0));await p.waitForTimeout(300);
  ok('offline nothing got through',!sent.some(x=>/push\/rest/.test(x)),sent);
  down=false;await p.context().setOffline(false);
  /* the app asks again every second while the rest runs, so the call is waited for, then given time to come twice */
  const got=()=>sent.filter(x=>x==='POST /api/push/rest').length;
  for(let i=0;i<50&&!got();i++)await p.waitForTimeout(100);
  await p.waitForTimeout(1200);
  ok('back online the running rest reaches the server by itself, once',got()===1,sent);
  /* a wheel already turned is kept when the tap leads to another sheet */
  await p.evaluate(()=>{skipRest();ST.cloud=__acc});await open();
  await p.evaluate(()=>{const w=$('#w_rest');w.dataset.val='240';w.scrollTop=[...w.querySelectorAll('button')].find(b=>b.dataset.v==='240').offsetTop-w.offsetTop-70});await p.waitForTimeout(400);
  await p.locator('#scrim .rsignal').click();await p.waitForTimeout(500);
  ok('the chosen rest is kept on the way to sign in',await p.evaluate(()=>ST.draft.entries[0].rest===240&&!$('#w_rest')),await p.evaluate(()=>ST.draft.entries[0].rest));
  ok('no page errors',a.clean(),a.errors);
  await a.close();console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error('FAIL '+e.stack);console.log(pass+' passed, '+(fail+1)+' failed');process.exit(1)});
