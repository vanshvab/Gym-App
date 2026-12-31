/* OVERHUMAN — the training calendar on the screen (ui/screen-cal.js). Spec: docs/redesign/calendar.md 5.
   Every step is a tap on what a person sees, and what is stored is read back after a real reload.
   Clock: Thursday, 10 December 2026. Bike threshold 250 W, so 106–120 % is 265–300 W (on paper).
     node test/cal-screen.test.js */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const t=(n,f)=>Promise.resolve().then(f).then(()=>{pass++;console.log('PASS '+n)},e=>{fail++;console.log('FAIL '+n+': '+e.message)});
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-10T09:00:00+01:00',page:{viewport:{width:390,height:844},timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser\n\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), wait=n=>p.waitForTimeout(n||350);
  /* a tap on the first element of the selector whose text or name holds the words */
  const tap=async(sel,txt)=>{const ok=await ev(([s,x])=>{const e=[...document.querySelectorAll(s)].find(b=>b.offsetParent!==null&&((b.getAttribute('aria-label')||'')+' '+b.textContent).replace(/\u00a0/g,' ').includes(x||''));if(!e)return false;e.click();return true},[sel,txt||'']);must(ok,'nothing to tap: '+sel+' «'+txt+'»');await wait()};
  const live=()=>ev(()=>calList().map(x=>({date:x.date,sport:x.sport,src:x.src,kind:x.kind,dur:x.dur,stw:x.stw,skip:x.skip})));
  const text=s=>ev(s=>[...document.querySelectorAll(s)].map(e=>e.textContent).join('|').replace(/\u00a0/g,' '),s);
  const open=(params)=>ev(q=>{if(SHEET)closeSheet();NAV=[];TAB='train';viewSet('cal.scope','bike');render();go('cal',q||{})},params);
  const reset=()=>ev(()=>{ST.cal={};ST.activities=[];ST.sessions=[];ST.thr={p:{id:'p',kind:'power',sport:'bike',v:250,from:'2020-01-01',at:1,src:'typed',off:false}};save()});
  try{
    await reset();
    await t('Full calendar keeps the browsed week and Today returns within the same month',async()=>{
      await ev(()=>{NAV=[];TAB='train';viewSet('sport.scope','bike');render();calBlockStep(1)});
      await tap('.calb-h .k-btn','Full calendar');
      is(await ev(()=>calAt(calNav())),'2026-12-14');
      await tap('.cal .k-btn',await ev(()=>t('cal.toToday')));
      is(await ev(()=>document.querySelector('.cal-c.sel')?.dataset.d),'2026-12-10');
      await ev(()=>{navBack();calBlockStep(-1)});
    });
    await t('from Sport to a planned workout in five taps, its steps seen first, and it is there after a reload',async()=>{
      await ev(()=>{NAV=[];TAB='train';viewSet('sport.scope','bike');render()});
      await tap('.calb-h .k-btn','Full calendar');is(await ev(()=>[NAV[NAV.length-1].screen,calView(),viewOf('cal.view','w')]),['cal','m','w'],'the month, and the kept week is not overwritten');await ev(()=>calViewTo('w'));await wait();
      await tap('.cal-plus','Fri');await tap('.cal-tpl','Short hard 5 × 3');
      is((await live()).length,0,'a tap only shows it');must(/Fri 11 Dec/.test(await text('#calw_day')),await text('#calw_day'));await tap('#calw_day');
      is(await live(),[{date:'2026-12-11',sport:'bike',src:'stw',kind:'',dur:null,stw:'tpl:vo2',skip:false}]);
      await p.reload();await p.waitForFunction(()=>typeof ST!=='undefined'&&ST.cal);await wait(600);
      is((await live()).length,1,'after the reload');
      await open();must(/Short hard 5 × 3/.test(await text('.cal-day')),'the week does not show it');
    });
    await t('the name follows the language: it is not stored in the one it was added in',async()=>{
      is(await ev(()=>{const x=calList()[0];return [x.name,calName(x).replace(/\u00a0/g,' ')]}),['','Short hard 5 × 3']);
    });
    await t('a planned workout shows its steps in watts of the threshold on that day',async()=>{
      await tap('.cal-it','Short hard');const s=await text('.k-row');
      must(/265–300 W · 106–120 %/.test(s),'no 265–300 W: '+s);must(/5 times/.test(await text('.cal-rep')),'no repeats');
    });
    await t('Move puts it on the day tapped, Undo puts it back',async()=>{
      await tap('.k-row','Move');await tap('.sheet .k-row','Mon');is((await live())[0].date,'2026-12-14');
      await tap('#island button','Undo');is((await live())[0].date,'2026-12-11','undone');
    });
    await t('Leave out keeps it with the words "Left out"; Bring back returns it',async()=>{
      await tap('.k-row','Leave out');is((await live())[0].skip,true);must(/Left out/.test(await text('.cal-st')),'no words');
      await tap('.k-row','Bring back');is((await live())[0].skip,false);
    });
    await t('Remove asks first, and a removed one does not come back after a reload',async()=>{
      await tap('.k-row','Remove from');is((await live()).length,1,'gone before the answer');
      await tap('.sheet button','Remove');is((await live()).length,0);
      await p.reload();await p.waitForFunction(()=>typeof ST!=='undefined'&&ST.cal);await wait(600);is((await live()).length,0,'after the reload');
    });
    await t('a simple workout: long, an hour and a half, every week for four weeks; Undo takes all four',async()=>{
      await reset();await open();await tap('.cal-plus','Sat');
      await tap('.k-segrow button','4 weeks');await tap('.cal-simple button','Long');
      for(let i=0;i<6;i++)await tap('.cal-simple button','Longer');   // 60 → 90, five minutes a tap
      await tap('.cal-simple button','Add to the calendar');
      is((await live()).map(x=>[x.date,x.kind,x.dur]),[['2026-12-12','long',90],['2026-12-19','long',90],['2026-12-26','long',90],['2027-01-02','long',90]]);
      await tap('#island button','Undo');is((await live()).length,0);
    });
    await t('done against planned: the state is said in a word, and both numbers are shown',async()=>{
      await reset();await ev(()=>{calWrite([calEntry({date:'2026-12-09',sport:'bike',kind:'easy',dur:60})]);ST.activities.push({id:'r1',type:'bike',date:'2026-12-09',dur:62,dist:30,source:'garmin'});save()});
      await open();const s=await text('.cal-day');must(/Done/.test(s)&&/1:02 \/ 1:00/.test(s),s);
    });
    await t('today is told by more than a colour, and a past day takes no new plan',async()=>{
      is(await ev(()=>[document.querySelectorAll('.cal-day[aria-current=date]').length,[...document.querySelectorAll('.cal-day')].map(d=>!!d.querySelector('.cal-plus'))]),[1,[false,false,false,true,true,true,true]]);
    });
    await t('a pause of three days: today moves to Sunday, the race stays, and Undo puts everything back',async()=>{
      await reset();await ev(()=>{calPut({date:'2026-12-10',sport:'bike',kind:'easy',dur:60});calPut({date:'2026-12-20',sport:'bike',kind:'race',dur:120});render()});await open();
      await tap('.k-row','Pause the plan');must(/race on 20 Dec|race on Dec 20/i.test(await text('.sheet')),'nothing about the race: '+await text('.sheet'));
      await tap('.sheet .k-btn','Move');is((await live()).map(x=>x.date).sort(),['2026-12-13','2026-12-20']);
      await tap('#island button','Undo');is((await live()).map(x=>x.date).sort(),['2026-12-10','2026-12-20']);
    });
    await t('a gym day of the program is "Likely", and putting it on a date fixes it there',async()=>{
      await reset();await ev(()=>{NAV=[];viewSet('cal.scope','gym');go('cal')});
      must(/Likely/.test(await text('.cal-st')),'no likely day');await tap('.cal-it','Day');await tap('.k-row','Put on a date');
      const d=await ev(()=>{const r=document.querySelectorAll('.sheet .k-row')[2];r.click();return r.getAttribute('onclick').match(/\d{4}-\d\d-\d\d/)[0]});await wait();
      is((await live()).map(x=>[x.src,x.date]),[['meso',d]]);must(/Planned|Today/.test(await text('.cal-st')),'still likely');
    });
    await t('the week arrows walk seven days, and This week returns',async()=>{
      await open();const a=await text('.cal-nav b');await tap('.cal-nav button','Next week');must(await text('.cal-nav b')!==a,'did not move');
      await tap('.k-btn','This week');is(await text('.cal-nav b'),a);
    });
    /* a day and a month at a time (ui/cal-views.js); «перший значок і +1, +2» */
    const month=async()=>{await reset();await ev(()=>{let h=6;ST.mesos.forEach(m=>{if(!('was' in m))m.was=m.active;m.active=false});const w=(d,sport,n)=>calWrite([calEntry({date:d,sport,kind:'easy',dur:n,t:h++*60})]);
      w('2026-12-08','bike',60);w('2026-12-09','bike',60);w('2026-12-12','bike',50);w('2026-12-12','run',30);w('2026-12-12','swim',40);w('2026-12-14','run',35);w('2026-12-14','bike',35);
      ST.activities.push({id:'r1',type:'bike',date:'2026-12-09',dur:62,dist:30,source:'garmin'});save();viewSet('cal.view','w');NAV=[];TAB='train';viewSet('cal.scope','all');render();go('cal')});await wait();await tap('.k-seg button','Month')};
    const cell=d=>ev(d=>{const c=document.querySelector('.cal-c[data-d="'+d+'"]');return[c.querySelectorAll('svg').length,(c.querySelector('i')||{}).textContent||'']},d);
    await t('a month: one icon a day and +1, +2 for the rest; done, ahead and missed are counted',async()=>{
      await month();is([await cell('2026-12-12'),await cell('2026-12-14'),await cell('2026-12-09'),await cell('2026-12-11')],[[1,'+2'],[1,'+1'],[1,''],[0,'']]);
      const s=(await text('.cal-nav b'));must(/December 2026/.test(s)&&/1 done/.test(s)&&/1 missed/.test(s),s);
      must(/5 ahead/.test(s),s);
    });
    await t('a day tapped in the month shows its workouts; the first stands open, a tap opens another, and only that one moves',async()=>{
      await month();await tap('.cal-c','12 December');is(await ev(()=>[...document.querySelectorAll('.cal-pi')].map(e=>!!e.querySelector('.cal-pb'))),[true,false,false]);
      await tap('.cal-pr[aria-expanded=false]','Run');is(await ev(()=>[...document.querySelectorAll('.cal-pi')].findIndex(e=>e.querySelector('.cal-pb'))),await ev(()=>[...document.querySelectorAll('.cal-pi')].findIndex(e=>/Run/.test(e.textContent))));
      await tap('.cal-pb .k-btn','Move');is(await ev(()=>[document.querySelector('.cal-c[data-d="2026-12-09"]').disabled,document.querySelector('.cal-c[data-d="2026-12-13"]').disabled]),[true,false]);
      await tap('.cal-c','13 December');is((await live()).filter(x=>x.date==='2026-12-12').map(x=>x.sport).sort(),['bike','swim']);is((await live()).filter(x=>x.date==='2026-12-13').map(x=>x.sport),['run']);
      is(await ev(()=>NAV[NAV.length-1].screen+' '+document.querySelector('.cal-c.sel').dataset.d),'cal 2026-12-13');
      await tap('#island button','Undo');is((await live()).filter(x=>x.date==='2026-12-12').length,3,'undone');
    });
    await t('Cancel leaves the move with nothing changed',async()=>{
      await month();const a=await live();await tap('.cal-c','14 December');await tap('.cal-pb .k-btn','Move');await tap('.cal-mv .k-btn','Cancel');is(await live(),a);must(await ev(()=>!document.querySelector('.cal-mv')),'still moving');
    });
    await t('a finger drawn sideways turns the month, and Back to today returns; a scroll down does not turn it',async()=>{
      await month();const sw=(dx,dy)=>ev(([dx,dy])=>{const e=document.querySelector('.cal-page'),f=(n,x,y)=>{const c=new Touch({identifier:1,target:e,clientX:x,clientY:y});e.dispatchEvent(new TouchEvent(n,{bubbles:true,touches:n==='touchend'?[]:[c],changedTouches:[c]}))};f('touchstart',250,300);f('touchend',250+dx,300+dy)},[dx,dy]).then(()=>wait(500));
      await sw(-20,-160);must(/December/.test(await text('.cal-nav b')),'a scroll turned it');await sw(-140,10);must(/January 2027/.test(await text('.cal-nav b')),await text('.cal-nav b'));
      await tap('.k-btn','Back to today');must(/December/.test(await text('.cal-nav b')),'not back');await sw(140,10);must(/November/.test(await text('.cal-nav b')),await text('.cal-nav b'));
    });
    await t('a day: the arrows walk one day, and the program day shows its exercises',async()=>{
      await month();await ev(()=>{ST.mesos.forEach(m=>{m.active=m.was;delete m.was});save();viewSet('cal.scope','gym');calTo(calItems(today(),'2026-12-31','gym')[0].date)});await tap('.k-seg button','Day');
      const n=await ev(()=>{const x=calItems(calAt(calNav()),calAt(calNav()),'gym')[0].plan;return ST.mesos.find(m=>m.id===x.meso.id).days[x.meso.d].slots.length});must(n>0,'no program day');
      is(await ev(()=>document.querySelectorAll('.cal-xs>div').length),n);const a=await ev(()=>calAt(calNav()));await tap('.cal-nav button','Next day');is(await ev(()=>calAt(calNav())),await ev(a=>addDays(a,1),a));
    });
    await ev(()=>{viewSet('cal.view','w');viewSet('cal.scope','bike')});
    /* what the review of 23 Dec found, each as a person met it */
    await t('a pause that only drops workouts says so and its button is not "Move"',async()=>{
      await reset();await ev(()=>{calPut({date:'2026-12-10',sport:'bike',kind:'easy',dur:60});calPut({date:'2026-12-13',sport:'bike',kind:'easy',dur:60});calPut({date:'2026-12-21',sport:'bike',kind:'race',dur:120})});await open();
      await ev(()=>calPauseSheet(14,'shift'));await wait();const s=await text('.sheet');must(!/Nothing is planned/.test(s),s);is(await text('.sheet .k-btn'),'Leave out');
    });
    await t('a pause inside the race week says why nothing moves',async()=>{
      await reset();await ev(()=>{calPut({date:'2026-12-11',sport:'bike',kind:'easy',dur:60});calPut({date:'2026-12-13',sport:'bike',kind:'race',dur:120})});await open();
      await ev(()=>calPauseSheet(3,'shift'));await wait();must(/race week does not shift/.test(await text('.sheet')),await text('.sheet'));
    });
    await t('a gym day put on a date is not said to move by itself',async()=>{
      await reset();await ev(()=>{const f=calGymAhead(addDays(today(),20))[0];calPut({date:'2026-12-11',meso:f.meso});calPut({date:'2026-12-12',sport:'bike',kind:'easy',dur:60});calPauseSheet(3,'shift')});await wait();
      must(/on a date stay there/.test(await text('.sheet')),await text('.sheet'));
    });
    await t('"Not this workout" has an Undo, and later a way to match it again',async()=>{
      await reset();await ev(()=>{ST.activities.push({id:'r1',type:'bike',date:today(),dur:60,dist:30,source:'garmin'});calPut({id:'pp',date:today(),sport:'bike',kind:'easy',dur:60});save();NAV=[];go('calItem',{id:calList()[0].id})});await wait();
      must(/Done/.test(await text('.cal-st')),'not matched');
      await tap('.k-row','Not this workout');must(!/Done/.test(await text('.cal-st')),'still matched');await tap('#island button','Undo');must(/Done/.test(await text('.cal-st')),'Undo did nothing');
      await tap('.k-row','Not this workout');await tap('.k-row','Look for the workout again');must(/Done/.test(await text('.cal-st')),'not matched again');
    });
    await t('a run added while the calendar shows Bike is seen on its day',async()=>{
      await reset();await open();await tap('.cal-plus','Sat');await tap('.k-segrow button','Run');await tap('.cal-tpl','Threshold');await tap('#calw_day');
      must(/Sat12.*Threshold 3 × 10/.test(await text('.cal-day')),await text('.cal-day'));
    });
    await t('a ride without power or pulse has an unknown load, not zero, and an unplanned workout fills no bar',async()=>{
      await reset();await ev(()=>{ST.activities.push({id:'r1',type:'bike',date:'2026-12-08',dur:60,dist:30,source:'manual'});calPut({date:'2026-12-12',sport:'bike',kind:'easy',dur:45});save()});await open();
      must(/Load—/.test(await text('.cal-m')),await text('.cal-m'));is(await ev(()=>document.querySelector('.cal-tr i').style.width),'0%');
    });
    await t('"Remove this and the following" leaves the weeks before',async()=>{
      await reset();await ev(()=>{const l=calSeries({date:'2026-12-11',sport:'bike',kind:'easy',dur:60},4);NAV=[];go('cal');go('calItem',{id:l[1].id})});await wait();
      await tap('.k-row','this and the following');await tap('.sheet button','Remove');is((await live()).map(x=>x.date),['2026-12-11']);
    });
    await t('an id from a restored copy cannot run code',async()=>{
      await reset();await ev(()=>{window.HIT=0;["z'});HIT=1;({a:'","w&quot;);HIT=2;(&quot;"].forEach(id=>{ST.cal[id]=Object.assign(calEntry({date:today(),sport:'bike',kind:'easy',dur:30}),{id:id})});save()});
      for(const k of [0,1]){await open();await ev(k=>document.querySelectorAll('.cal-it')[k].click(),k);await wait();is(await ev(()=>NAV[NAV.length-1].screen),'calItem');await tap('.k-row','Move');await ev(()=>closeSheet())}
      is(await ev(()=>window.HIT),0);
    });
    await t('no program: the calendar is on the gym page, and an empty one says what to do',async()=>{
      await reset();await ev(()=>{window.M=ST.mesos;ST.mesos=[];NAV=[];TAB='train';viewSet('sport.scope','gym');render()});is(await ev(()=>document.querySelectorAll('.calb-c').length),7,'the open week');await tap('.traincal .k-btn','Full calendar');must(/Nothing is planned yet/.test(await text('.cal .card')),'silent');
      await ev(()=>{go('calAdd',{sport:'gym'})});await wait();must(/Choose a program/.test(await text('.k-btn')),'a dead end');await ev(()=>{ST.mesos=window.M;save()});
    });
    await t('no errors on the page',()=>is(P.errors,[]));
  }finally{await P.close()}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message+'\n\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
