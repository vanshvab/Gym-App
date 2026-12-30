/* OVERHUMAN — the builder, what a walk through it on 30 Dec found broken; each test is named after what the person saw.
   Real taps. The clock is Thursday 24 Dec 2026; thresholds: bike 250 W, run 4 m/s (4:10 /km), pulse 170.
     node test/build-faults.test.js */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const t=(n,f)=>Promise.resolve().then(f).then(()=>{pass++;console.log('PASS '+n)},e=>{fail++;console.log('FAIL '+n+': '+e.message)});
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-24T09:00:00+01:00',page:{viewport:{width:390,height:664},isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser\n\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), wait=n=>p.waitForTimeout(n||350), clean=s=>s.replace(/[\u00a0\u202f]/g,' ');
  const text=async s=>clean(await ev(s=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent!==null).map(e=>e.textContent).join(' | '),s));
  const fresh=thr=>ev(thr=>{closeSheet();const T=today(),ago=n=>addDays(T,-n);ST.cal={};ST.stw=[];ST.forms={};ST.thr={};ST.activities=[];ST.injuries=[];ST.settings.sportRun='';ST.settings.safetySeen=ST.settings.safetySeen;
    if(thr){thrSet('pace','run',4,ago(200));thrSet('power','bike',250,ago(200));thrSet('hr','all',170,ago(200))}save();TAB='train';NAV=[];render()},thr!==0);
  const open=async(sp,js,o)=>{await fresh(o&&o.thr);await ev(([sp,js,q])=>{go('cal');go('calEdit',Object.assign({sport:sp},q));if(js)sbSet((0,eval)(js)())},[sp,js||'',o&&o.p||{date:'2026-12-24'}]);await wait()};
  const tap=async(sel,w)=>{const l=w?p.locator(sel).filter({hasText:w}):p.locator(sel);await l.first().scrollIntoViewIfNeeded();await wait(650);await l.first().tap();await wait()};
  const step=i=>ev(i=>{const b=document.querySelectorAll('.sb-st')[i];sbStep(b.dataset.sid)},i).then(()=>wait());
  const more=async w=>{await ev(()=>{if(!SB.more)sbMoreOn()});await wait();await tap('.sb-ed .k-row',w)};
  /* a row of the steps, or a button under them, between the header and the bar */
  const seen=()=>ev(()=>{const low=document.querySelector('.k-bar').getBoundingClientRect().top;return[...document.querySelectorAll('.sb-st')].filter(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=low}).length});
  const TEN=`()=>stwIds([stwS('warm',10,'power',50,60),...Array.from({length:8},(_,i)=>stwS('work',5+i,'power',80,90)),stwS('cool',5,'power',50)])`;
  /* the safety screen stands before the first workout; it has its own tests */
  await ev(()=>{window.safetyFirst=()=>false;window.cardioGpsAsk=()=>false});
  try{
    await t('a step is removed: the steps are on the screen, not a black page; scrolled to the end there is no empty room',async()=>{
      for(const [js,i] of [[TEN,9],[TEN,6],['',2]]){
        await open('bike',js);const n=await ev(()=>SB.steps.length);await step(i);await more('Remove the step');is(await ev(()=>SB.steps.length),n-1);
        must(await seen()>0,'no step in sight after removing step '+(i+1));
        await ev(()=>window.scrollTo(0,1e6));await wait();must(await seen()>0,'the end of the page is empty');
      }
    });
    await t('the room under the steps goes as the page is scrolled up from it',async()=>{
      await open('bike',TEN);await step(9);await ev(()=>{sbMoreOn();window.scrollTo(0,1e6)});await wait();await ev(()=>sbMoreOn());await wait();
      await ev(()=>window.scrollTo(0,0));await wait();is(await ev(()=>$('#sb_end').getBoundingClientRect().height),0);
    });
    await t('Step under a long workout: the new one opens above the bottom bar',async()=>{
      await open('bike',TEN);await tap('.sb-add button','Step');
      const r=await ev(()=>{const b=document.querySelector('.sb-node.on .sb-st').getBoundingClientRect();return[b.top>=0,b.bottom<document.querySelector('.k-bar').getBoundingClientRect().top-100]});is(r,[true,true]);
    });
    await t('built, then Start now: nothing is written before the clock, then today has it once, My workouts keeps it, and it runs step by step',async()=>{
      await open('bike','()=>stwIds([stwS("work",7,"power",60),stwS("work",3,"power",90)])',{p:{}});await tap('#sb_go');
      is(await ev(()=>[NAV[NAV.length-1].screen,calList().length,stwList().length]),['cready',0,0]);must(/10 min/.test(await text('.cd-ready')),await text('.cd-ready'));
      await ev(()=>navBack());await wait();is(await ev(()=>[NAV[NAV.length-1].screen,SB.steps.length]),['calEdit',2],'Back lost the work');await tap('#sb_go');
      await tap('#cd_start');is(await ev(()=>[calList().map(x=>x.date),stwList().length,plrNow()&&plrNow().flat.length,NAV.some(x=>x.screen==='calEdit'),Object.keys(ST.forms||{}).filter(k=>/^sb:/.test(k)).length]),[['2026-12-24'],1,2,false,0]);
      /* thrown away, today is as it was; what was kept stays kept */
      await ev(()=>{cardioStop();render()});await wait();await tap('#sr_discard');await tap('.sheet .k-btn, .sheet button','Throw away');is(await ev(()=>[!!smoRun(),calList().length,stwList().length]),[false,0,1]);
    });
    await t('a workout planned before stays planned when its session is thrown away',async()=>{
      await fresh();await ev(()=>{const e=calPut({date:today()},stwFromTpl('recovery','bike'));cardioOpen({mode:'bike',plan:e.id})});await wait();await tap('#cd_start');await ev(()=>{cardioStop();render()});await wait();
      await tap('#sr_discard');await tap('.sheet button','Throw away');is(await ev(()=>[!!smoRun(),calList().length]),[false,1]);
    });
    await t('Start a ride, Choose a workout, Build your own: it goes back into that start, asking for no day',async()=>{
      await fresh();await ev(()=>cardioOpen({mode:'bike'}));await wait();await tap('#cd_pick');await tap('.k-row','Build your own');is(await text('.k-bar .k-btn'),'Use this workout');
      await tap('#sb_use');is(await ev(()=>[NAV.map(x=>x.screen),calList().length,!!document.querySelector('.sheet')&&document.querySelector('.sheet').offsetParent!==null]),[['cready'],0,false]);
      must(/45 min/.test(await text('.cd-ready')),await text('.cd-ready'));
    });
    await t('a workout for another day has no Start now',async()=>{await open('bike','',{p:{date:'2026-12-28'}});is(await ev(()=>!!$('#sb_go')),false)});
    const typed=async(id,v)=>{await ev(([id,v])=>{const o=$('#island');if(o)o.remove();const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},[id,v]);const bad=await ev(id=>document.getElementById(id).getAttribute('aria-invalid'),id);
      await ev(id=>document.getElementById(id).dispatchEvent(new FocusEvent('focusout',{bubbles:true})),id);await wait();return[bad,clean(await ev(()=>($('#island')||{}).textContent||'')),await ev(id=>document.getElementById(id).value,id)]};
    await t('a number that is not taken says why: watts, cadence, time and too many repeats',async()=>{
      await open('bike',TEN);await step(1);await ev(()=>sbMeasure(safeId(sbCur().id),'power'));await wait();
      /* 20 % and 1000 % of 250 W */
      let r=await typed('sb_a','9999');is([r[0],r[2]],['true','200']);must(/From 50 to 2,?500 W/.test(r[1]),r[1]);
      r=await typed('sb_d','0');is(r[0],'true');must(/5:00/.test(r[1]),r[1]);
      await ev(()=>sbCadOn(safeId(sbCur().id)));await wait();r=await typed('sb_c','300');is(r[0],'true');must(/From 20 to 250 rpm/.test(r[1]),r[1]);
      await open('bike','()=>stwIds([stwR(3,[stwR(5,[stwS("work",.2,"power",90),stwS("rest",.2,"power",50)])])])');   // 99 × 5 × 2 = 990 steps, 500 is the limit
      r=await typed(await ev(()=>document.querySelector('.sb-n input').id),'99');is([r[0],r[2]],['true','3']);must(/500/.test(r[1]),r[1]);
    });
    await t('a half marathon typed or built reads back whole: 21.097 km, not 21.1',async()=>{
      await open('run','()=>stwIds([{k:"work",dur:{t:"dist",v:21097},tgt:{m:"pace",lo:80,hi:85}}])');await step(0);is(await ev(()=>$('#sb_d').value),'21.097');
    });
    await t('Time, Distance and Time again: the 30 minutes are still there, and so is the distance',async()=>{
      await open('bike');is(await ev(()=>{const s=()=>SB.steps[1], id=safeId(s().id), r=[s().dur.v];sbBy(id,'dist');sbStep(id);sbLong(id,1);r.push(s().dur.v);sbBy(id,'time');r.push(s().dur.v);sbBy(id,'dist');r.push(s().dur.v);return r}),[1800,1100,1800,1100]);
    });
    await t('a template changed by one repeat is no longer marked as chosen',async()=>{
      await open('bike');is(await ev(()=>{const n=()=>document.querySelectorAll('#sb_ts [aria-pressed="true"]').length;sbTpl('threshold');const a=n();sbRep(safeId(SB.steps[1].id),1);return[a,n()]}),[1,0]);
    });
    await t('a draft for eight weeks, opened again from Sport, is still for eight weeks',async()=>{
      await open('bike','',{p:{date:'2026-12-28',rep:8}});await ev(()=>sbLong(safeId(SB.steps[1].id),1));await wait();await ev(()=>{NAV=[];render();go('calEdit',{sport:'bike'})});await wait(500);must(/Add 8/.test(await text('.k-bar')),await text('.k-bar'));
    });
    await t('a ready workout changed in the calendar keeps its name, until its main part is another one',async()=>{
      await fresh();await ev(()=>{const e=calPut({date:today()},stwFromTpl('sweetspot','bike')),n=calName(e);window.__n=n;go('cal');go('calEdit',{cal:e.id})});await wait();
      await ev(()=>{sbLong(safeId(SB.steps[0].id),1);sbSave()});await wait();is(await ev(()=>[calName(calList()[0])===window.__n,/Sweet/.test(window.__n)]),[true,true]);
      await ev(()=>{go('calEdit',{cal:calList()[0].id})});await wait();await ev(()=>{sbRep(safeId(SB.steps[1].id),1);sbSave()});await wait();is(await ev(()=>calName(calList()[0])),'Intervals 4 × 12 min');
    });
    await t('one step by distance: the known minutes are still said, and the workout is not named after its warm-up',async()=>{
      await open('run','()=>stwIds([stwS("warm",10,"pace",70,77),{k:"work",dur:{t:"dist",v:1000},tgt:{m:"pace",lo:78,hi:87}},stwS("cool",5,"pace",70)])',{thr:0});
      must(/from 15 min/.test(await text('.sb-sum'))&&/from 1 km/.test(await text('.sb-sum')),await text('.sb-sum'));must(/1 km$/.test(await ev(()=>$('#sb_n').placeholder.replace(/\u00a0/g,' '))),await ev(()=>$('#sb_n').placeholder));
    });
    await t('no zone is marked as chosen when the step asks for another range',async()=>{
      await open('bike','()=>stwIds([stwS("work",10,"power",65,75)])',{thr:0});await step(0);is(await ev(()=>document.querySelectorAll('#sb_zs [aria-checked="true"]').length),0);
      await ev(()=>sbHard(safeId(sbCur().id),3));await wait();is(await ev(()=>[...document.querySelectorAll('#sb_zs [role=radio]')].map(e=>e.getAttribute('aria-checked')).join()),   // with no threshold "by feel" stands first
        'false,false,false,true,false,false');
    });
    await t('no day chosen: the options say so, and do not name today',async()=>{await open('bike','',{p:{}});await ev(()=>sbMore());await wait();must(/Day\s*Not chosen/.test(await text('.sheet .k-row')),await text('.sheet .k-row'))});
    await t('Duplicate the step: the same one again right after it, with an id of its own',async()=>{
      await open('bike');await step(1);await more('Duplicate the step');is(await ev(()=>[SB.steps.map(x=>x.k+x.dur.v),new Set(SB.steps.map(x=>x.id)).size]),[['warm600','work1800','work1800','cool300'],4]);
    });
    await t('a rise from 120 to 240 % is drawn as a slope, half as high where it starts',async()=>{
      await open('bike','()=>stwIds([Object.assign(stwS("work",10,"power",120,240),{tgt:{m:"power",lo:120,hi:240,ramp:"up"}})])');
      const y=await ev(()=>document.querySelector('.sb-gr i').style.clipPath.match(/[\d.]+%/g).map(parseFloat));must(y[0]>25,'flat: '+y);
    });
    await t('5:00 written whole into Minutes is five minutes a kilometre',async()=>{
      await fresh(0);await ev(()=>go('thrEdit',{kind:'pace',sc:'run'}));await wait();await ev(()=>{$('#th_vm').value='5:00';thrSave()});await wait();
      is(await ev(()=>Math.round(1000/thrAt('pace','run',today()))),300);
    });
    await t('the library: with a goal chosen the ones before it are still in the strip',async()=>{
      await fresh();await ev(()=>{go('store');storeSportSet('run')});await wait();const r=await ev(async()=>{storeGoalSet('work');await new Promise(r=>setTimeout(r,900));const s=document.querySelector('#st_filt .k-segstrip');return[getComputedStyle(s.querySelector('.k-segrow')).paddingRight,s.scrollWidth-s.clientWidth-s.scrollLeft]});
      must(parseFloat(r[0])<20,'room added after the last one: '+r[0]);
    });
    is(P.errors,[],'page errors');
  }catch(e){fail++;console.log('FAIL '+e.message)}
  console.log('\n'+pass+' passed, '+fail+' failed');await P.close();process.exit(fail?1:0);
})().catch(e=>{console.log(e);process.exit(1)});
