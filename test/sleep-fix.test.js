/* OVERHUMAN — a night corrected or added by hand (Ivan, 22 Dec: «все так»; «переконайся що все гарно працює без
   збоїв та лагів»). On the owner's real Garmin history (test/fixtures/real), its last night moved to today.
   23:30 → 07:00 is seven and a half hours: 450 minutes, worked out by hand.
     node test/sleep-fix.test.js */
const fs=require('fs'),path=require('path'),{boot}=require('./probe.js');
const G=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','garmin-ivan-anon.json'),'utf8'));
let pass=0,fail=0;const ok=(n,c,m)=>{if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+': '+JSON.stringify(m).slice(0,500))}};
(async()=>{
  const a=await boot({lang:'uk',seed:'none',clockRun:'2026-12-22T09:00:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}),p=a.page;
  await p.evaluate(daily=>{
    const ks=Object.keys(daily).sort(), last=ks.filter(k=>daily[k].sleep&&daily[k].sleep.total&&daily[k].hrv&&daily[k].rhr).pop();
    const by=Math.round((new Date(today()+'T12:00:00')-new Date(last+'T12:00:00'))/864e5);
    ST.daily={};ks.forEach(k=>{if(k<=last)ST.daily[addDays(k,by)]=daily[k]});
    /* the complaint itself: lying awake, the watch wrote five hours */
    ST.daily[today()].sleep=Object.assign({},ST.daily[today()].sleep,{total:300,deep:60,light:180,rem:60,score:41});
    save();TAB='health';NAV=[];render();
  },G.days);
  await p.waitForTimeout(500);
  const row=()=>p.evaluate(()=>{const r=[...document.querySelectorAll('.recrow')].find(x=>/recInfo\('sleep'/.test(x.getAttribute('onclick')||''));return r&&r.textContent});
  const raw=()=>p.evaluate(()=>JSON.stringify(ST.daily));
  const was=await raw(), before=await p.evaluate(()=>[nightOf(today()).short,sleepState(today()).lvl]);
  ok('the short night the watch wrote is red',before[0]===true&&before[1]==='bad'&&/5 год/.test(await row()),[before,await row()]);
  const open=async()=>{await p.evaluate(()=>{const r=[...document.querySelectorAll('.recrow')].find(x=>/recInfo\('sleep'/.test(x.getAttribute('onclick')||''));r.click()});await p.waitForTimeout(450);
    await p.locator('#scrim .slfix .k-row').click();await p.waitForTimeout(500)};
  const turn=async(id,v)=>{await p.evaluate(([id,v])=>wheelGo(id,v),[id,v]);await p.waitForTimeout(700)};
  await open();
  ok('Save is not there before anything changed',await p.evaluate(()=>getComputedStyle($('#slsave')).visibility==='hidden'),0);
  const h0=await p.evaluate(()=>document.querySelector('#scrim .sheet').offsetHeight);
  /* the line under the wheels is written 140 ms after the last step of a wheel, so the whole of it is waited for */
  await turn('w_slA',1410);await turn('w_slB',420);await p.waitForFunction(()=>wheelVal('w_slA')===1410&&wheelVal('w_slB')===420&&/^7 год 30 хв/.test($('#slsum').textContent),null,{timeout:5000}).catch(()=>{});
  ok('two wheels: 23:30 to 07:00 reads 7 h 30 min, by hand',/^7 год 30 хв вручну$/.test(await p.evaluate(()=>$('#slsum').textContent)),await p.evaluate(()=>$('#slsum').textContent));
  ok('the sheet keeps its height',await p.evaluate(()=>document.querySelector('#scrim .sheet').offsetHeight)===h0,h0);
  await p.locator('#slsave').click();await p.waitForTimeout(600);
  let r=await p.evaluate(()=>{const T=today(),R=recoveryRead(T);return{st:sleepState(T).v,rcv:rcvVal(T,'sleep'),bed:rcvBed(T),night:nightOf(T).sleep.v,short:nightOf(T).short,card:R.metrics[0].v,spark:R.metrics[0].series[13],
    ready:lrnBadNight(T),wk:rcvVals('sleep',T,T)[0].v,last:dailyLast('sleep').v.total,score:R.metrics[0].score}});
  ok('every reader of the night has the same one',[r.st,r.rcv,r.night,r.card,r.wk,r.last].every(x=>x===450)&&r.bed===1410&&r.spark===7.5&&!r.short&&r.score===undefined,r);
  ok('the card says it was entered by hand',/вручну/.test(await row())&&/7 год/.test(await row()),await row());
  ok('the watch\'s own record is untouched',await raw()===was,0);
  await p.evaluate(()=>recMode('week'));await p.waitForTimeout(300);
  ok('the week says one night is by hand',await p.evaluate(()=>/1 ніч введено вручну/.test(document.querySelector('.recman').textContent)),0);
  await p.evaluate(()=>recMode('day'));
  /* the watch sends the night again: the correction stands, and the new reading waits under it */
  await p.evaluate(()=>{garminApply([{kind:'sleep',date:today(),device:'fenix',data:{sleep:{total:310,deep:60,light:190,rem:60}}}]);render()});
  r=await p.evaluate(()=>[sleepState(today()).v,ST.daily[today()].sleep.total]);ok('a new sync of the watch does not undo it',r[0]===450&&r[1]===310,r);
  /* the other phone, and a stale copy from the account */
  r=await p.evaluate(()=>{const me=JSON.parse(JSON.stringify(ST)),old=JSON.parse(JSON.stringify(ST));old.sleepFix={};const m=syncMerge(old,me);
    const off=JSON.parse(JSON.stringify(me));off.sleepFix[today()]={on:false,from:1410,to:420,at:me.sleepFix[today()].at+1000};const n=syncMerge(me,off),n2=syncMerge(off,me);return[m.sleepFix[today()].on,n.sleepFix[today()].on,n2.sleepFix[today()].on]});
  ok('it reaches the other phone, and so does putting it back',r[0]===true&&r[1]===false&&r[2]===false,r);
  await p.reload();await p.waitForTimeout(1200);
  ok('it is there after a reload',await p.evaluate(()=>sleepState(today()).v)===450,0);
  await p.evaluate(()=>{TAB='health';NAV=[];render()});await p.waitForTimeout(400);await open();
  ok('the sheet opens on the person\'s own times',await p.evaluate(()=>wheelVal('w_slA')===1410&&wheelVal('w_slB')===420),0);
  await p.locator('#slacts button',{hasText:'Повернути дані годинника'}).click();await p.waitForTimeout(600);
  ok('one tap brings the watch\'s night back',await p.evaluate(()=>sleepState(today()).v)===310&&!/вручну/.test(await row()),await row());
  /* the watch lay on the shelf */
  await p.evaluate(()=>{delete ST.daily[today()];save();render()});await p.waitForTimeout(300);
  ok('the card keeps its look: no extra row where Sleep is there to tap',await p.locator('.recrow',{hasText:'Додати сон'}).count()===0,0);
  await p.evaluate(()=>[...document.querySelectorAll('.recrow')].find(x=>/recInfo\('sleep'/.test(x.getAttribute('onclick')||'')).click());await p.waitForTimeout(450);
  r=await p.evaluate(()=>[...document.querySelectorAll('#scrim .slfix .k-row')].map(x=>x.textContent));
  ok('Sleep offers last night to add, and the watch\'s newest night to correct',r.length===2&&/Додати сон.*22 груд.*даних немає/.test(r[0])&&/Виправити сон/.test(r[1]),r);
  await p.locator('#scrim .slfix .k-row').first().click();await p.waitForTimeout(500);
  await turn('w_slA',30);await turn('w_slB',480);await p.waitForFunction(()=>wheelVal('w_slA')===30&&wheelVal('w_slB')===480,null,{timeout:5000});await p.locator('#slsave').click();await p.waitForTimeout(600);
  r=await p.evaluate(()=>[sleepState(today()).v,rcvAnchor()===today(),(document.querySelector('.recsrc')||{textContent:''}).textContent]);
  ok('a night with no watch is added: 00:30 to 08:00, and it is today\'s',r[0]===450&&r[1]&&!/Garmin/.test(r[2]),r);
  /* a watch that reads the pulse but not the sleep: there is no Sleep row to tap */
  r=await p.evaluate(()=>{const D=JSON.stringify(ST.daily),F=JSON.stringify(ST.sleepFix);ST.sleepFix={};Object.keys(ST.daily).forEach(k=>{delete ST.daily[k].sleep});
    ST.daily[today()]=Object.assign({},ST.daily[addDays(today(),-1)]);render();const h=[...document.querySelectorAll('.recrow')].map(x=>x.textContent).join('|');ST.daily=JSON.parse(D);ST.sleepFix=JSON.parse(F);render();return h});
  ok('with no Sleep row on the card, the night can still be added',/Додати сон/.test(r),r);
  r=await p.evaluate(()=>{const n=JSON.stringify(ST.sleepFix);return[sleepFixSet(today(),420,1430),sleepFixSet(today(),420,420),sleepSpan('2026-03-29',1410,420).total,n]});
  ok("times the wrong way round are not saved",r[0]===null&&r[1]===null,r);
  r=await p.evaluate(()=>{for(let i=0;i<1500;i++)ST.sleepFix[addDays(today(),-i)]={on:true,from:1400+i%30,to:420,at:1};save();const t=performance.now();render();recoveryPatterns('month',0);return performance.now()-t});
  ok('1,500 corrected nights: Health draws under half a second',r<500,r);
  ok('no page errors',a.clean(),a.errors);
  await a.close();console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error('FAIL '+e.stack);console.log(pass+' passed, '+(fail+1)+' failed');process.exit(1)});
