/* OVERHUMAN — three things in the plan's editor (Ivan, 23 Dec: «впроваджуй всі 3 пункти», «не псуй дизайн»): last time in
   an exercise's sheet, a copy of a day, an exercise taken out by mistake comes back. In the running app, on the demo
   lifter built from the real de-identified Hevy export.
     node test/plan-three.test.js */
const {boot}=require('./probe.js');
let pass=0,fail=0;const ok=(n,c,m)=>{if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+': '+(JSON.stringify(m)||'').slice(0,600))}};
(async()=>{
  const a=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}),p=a.page,E=(f,x)=>p.evaluate(f,x),wait=n=>p.waitForTimeout(n);
  const open=async()=>{await E(()=>{const m=ST.mesos.find(x=>x.active);TAB='train';NAV=[];go('mesoEdit',{id:m.id})});await wait(400)};
  await open();
  /* known sets on this very day, and a newer workout of another day that must not be read instead */
  let r=await E(()=>{const m=peM(),id=m.days[0].slots[0].exId,S=(w,reps,o)=>Object.assign({w,reps,rir:1,done:true},o);
    const mk=(sid,back,day,sets)=>({id:sid,date:addDays(today(),-back),started:Date.now()-back*864e5,mesoId:m.id,dayIdx:day,week:1,entries:[{exId:id,sets}]});
    ST.sessions=ST.sessions.filter(s=>!s.entries.some(e=>e.exId===id));
    ST.sessions.push(mk('x1',5,0,[S(40,8,{warm:true}),S(90,10),S(90,9),S(82.5,9),S(90,7,{done:false})]),mk('x2',2,1,[S(60,15)]));save();render();
    return fmtD(addDays(today(),-5))});
  const list=await E(()=>document.querySelector('#peday0').innerText);
  await p.locator('#peday0 .peslotname').first().click();await wait(500);
  const line=()=>E(()=>(document.querySelector('#scrim .pelast')||{textContent:''}).textContent);
  ok('the sheet says what was done last time on this day, warm-up and undone sets left out',await line()==='Минулого разу, '+r+': 90 кг × 10, 9 · 82,5 кг × 9',await line());
  ok('the list of exercises is as it was',!/Минулого|Було/.test(list),list);
  await E(()=>closeSheet());await wait(400);
  await E(()=>{const id=peM().days[0].slots[0].exId;ST.sessions=ST.sessions.filter(s=>!s.entries.some(e=>e.exId===id));save();peSlot(0,0)});await wait(400);
  ok('a movement never done says nothing',await line()==='',await line());

  /* ---- taken out by mistake ---- */
  await E(()=>{const s=peM().days[0].slots;s[3].ss=s[4].ss='g9';s[3].note='сидіння 4';save();closeSheet()});await wait(400);
  const was=await E(()=>JSON.stringify(peM().days[0].slots));
  const drop=async()=>{await p.locator('#peday0 .peslotname').nth(3).click();await wait(500);await p.locator('#scrim .pedel').click();await wait(400);
    await p.locator('#scrim button',{hasText:'Прибрати'}).last().click();await wait(500)};
  await drop();const n=await E(()=>peM().days[0].slots.length);
  await p.locator('#island .iact').click();await wait(400);
  ok('an exercise taken out comes back in its place with sets, note and superset',n===4&&await E(()=>JSON.stringify(peM().days[0].slots))===was,n);
  await p.reload();await wait(1200);await open();
  ok('and is there after a reload',await E(()=>JSON.stringify(peM().days[0].slots))===was,0);
  await drop();await E(()=>peSets(0,0,1));await p.locator('#island .iact').click();await wait(300);
  ok('a change made after it is not undone with it',await E(()=>peM().days[0].slots.length)===4,0);

  /* ---- a day once more ---- */
  r=await E(()=>{const m=peM(),w=Math.min(mesoWeek(m),m.weeks);return{n:m.days.length,max:PLAN_DAY_MAX,w,d:JSON.stringify(m.days[0]),sets:m.days[0].slots.map((_,i)=>plannedSets(m,0,i,w)),ids:m.days[0].slots.map(s=>s.exId),name:dayBare(m.days[0].name),week:mesoWeek(m)}});
  await E(()=>peDayMenu(0));await wait(400);await p.locator('#pedaycopy').click();await wait(600);
  const c=await E(()=>{const m=peM(),at=m.days.length-1,w=Math.min(mesoWeek(m),m.weeks);return{n:m.days.length,d:JSON.stringify(m.days[0]),sets:m.days[at].slots.map((_,i)=>plannedSets(m,at,i,w)),ids:m.days[at].slots.map(s=>s.exId),name:m.days[at].name,past:m.days[at].slots.every(s=>s.ws.slice(0,w-1).every(x=>x===0)),week:mesoWeek(m)}});
  ok('the copy is a new last day with the same exercises and sets',c.n===r.n+1&&JSON.stringify([c.ids,c.sets])===JSON.stringify([r.ids,r.sets])&&c.name===r.name+' (копія)',c);
  ok('the first day and the week are untouched, and past weeks owe nothing',c.d===r.d&&c.week===r.week&&c.past,c);
  await E(()=>{const m=peM(),at=m.days.length-1;planSetNote(m,at,0,'лише тут')});
  ok('a change in the copy stays in the copy',await E(()=>peM().days[0].slots[0].note)!=='лише тут',0);
  r=await E(()=>{const m=peM();while(m.days.length<PLAN_DAY_MAX)planCopyDay(m,0,'x');peDayMenu(0);return[!!$('#pedaycopy'),planCopyDay(m,0,'x'),m.days.length===PLAN_DAY_MAX]});
  ok('a full week offers no copy',r[0]===false&&r[1]===-1&&r[2],r);
  ok('no page errors',a.clean(),a.errors);
  await a.close();console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error('FAIL '+e.stack);console.log(pass+' passed, '+(fail+1)+' failed');process.exit(1)});
