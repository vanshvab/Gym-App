/* OVERHUMAN — the countdown of a timed set.

   Ivan forwarded, about Stretching (a 10 min target, a minutes box): «На такі
   вправи добре було б таймер зворотнього відліку. Ставиш ціль і він сигналить
   коли кінець. Юзер не повинен сам рахувати скільки він робив вправу», and
   then «В ідеалі додати можливість інтервалів. Типу кожні 30-40 секунд щоб
   воно робило Пік».

   1. The schedule of the interval beeps, by hand: 10 min with one every 30 s
      beeps at 30, 60 … 570 s (19 beeps) and not at 600, the end, which has
      its own signal. Read four times a second from 0 to 600 s, each is found
      once; a reading after a long gap finds none.
   2. Through the running app (iPhone 13, the page's clock driven by the test):
      a plank with a 60 s target and a beep every 20 s. The play key starts it
      from the target, the row and the workout bar show the time left, a tap
      pauses it, a reload keeps it, the beeps come at 20 and 40 s and nothing
      else before the end, the end plays the rest's end sound once, the set is
      filled with 60 s and ticked and the rest starts. A second set stopped
      early with ✓ after 12 s records 12 s. */
const {boot}=require('./probe.js');
const fs=require('fs'),path=require('path'),vm=require('vm');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

(async()=>{
  /* 1. The arithmetic, on the domain file alone. */
  const ctx={Math,JSON,pad2:n=>String(n).padStart(2,'0')};vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','public','js','domain','session.js'),'utf8'),ctx);
  await t('10 min with a beep every 30 s: beeps at 30, 60 … 570 s, none at the 600 s end',async()=>{
    const want=[];for(let k=1;k<=19;k++)want.push(30*k);
    is(ctx.stimBeeps(600,30),want);
    const heard=[];let prev=0;
    for(let ms=250;ms<=600000;ms+=250){const now=ms/1000, m=ctx.stimBeepDue(600,30,prev,now);if(m)heard.push(m);prev=now}
    is(heard,want,'read four times a second');
    is(ctx.stimBeepDue(600,30,10,500),0,'after a long gap (the app was away) no beep is owed');
    is(ctx.stimBeeps(600,0),[],'off');
  });
  await t('the timer is its timestamps: 60 s started at 0, paused at 12 s, resumed at 100 s, ends at 148 s',async()=>{
    const a=ctx.stimStart(60,0,0,0);
    is([ctx.stimLeft(a,12000),ctx.stimDone(a,12000)],[48,12]);
    const p=ctx.stimPause(a,12000);
    is([ctx.stimLeft(p,90000),ctx.stimDone(p,90000)],[48,12],'paused: nothing moves');
    const r=ctx.stimResume(p,100000);
    is([r.end,ctx.stimLeft(r,147500),ctx.stimLeft(r,148000)],[148000,1,0]);
  });

  /* 2. The app. */
  for(const lang of ['uk','en']){
    const P=await boot({lang,seed:'lifter',clockRun:'2026-12-15T10:00:00Z',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, at='13 · '+lang;
    const SETUP=()=>{
      ST.settings.autoWarm=false;ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
      ST.draft.entries=[{exId:'s_plank',src:null,sets:[newSetFor('time',''),newSetFor('time','')],note:'',rest:90,hint:null,ss:null,tgt:{w:null,reps:null,rir:null,sec:60}}];
      ST.settings.ibeep={s_plank:20};ST.settings.restSound=true;
      save();TAB='train';NAV=[{screen:'log',params:{}}];render();window.scrollTo(0,0);
    };
    /* What was heard: each beep with the seconds done when it came, and the end sound. */
    const EAR=()=>{window.__heard=[];
      restBeep=function(long){__heard.push(['beep',ST.draft&&ST.draft.stimer?stimDone(ST.draft.stimer,Date.now()):null]);return true};
      const sp=sndPlay;sndPlay=function(k){__heard.push(['snd',k]);try{return sp.apply(this,arguments)}catch(e){}}};
    await pg.evaluate(SETUP);await pg.waitForTimeout(300);
    await pg.evaluate(EAR);
    /* Stop the page's clock a moment ahead of where it is. Only then does runFor
       fire each timer on its own time; a jump (pauseAt) fires every timer due on
       the way at the moment it lands. A machine slow enough to pass that moment
       first is asked again. */
    const FREEZE=async()=>{for(;;){const now=await pg.evaluate(()=>Date.now());
      try{await pg.clock.pauseAt(now+300);return}catch(e){if(!/past/.test(e.message))throw e}}};
    const S=()=>pg.evaluate(()=>{const b=document.getElementById('stb_0_0'), s=ST.draft.entries[0].sets[0];
      return{btn:b&&b.textContent.trim(),lab:b&&b.getAttribute('aria-label'),st:ST.draft.stimer,sec:s.sec,done:s.done,rest:!!ST.draft.rest}});

    await t('Stretching had no countdown: the play key of a timed set starts one from its target · '+at,async()=>{
      const b=await S();
      ok(b.btn===''&&b.lab,'the key is not there or has no name: '+JSON.stringify(b));
      /* The page's clock stands still from before the tap, then runs on to the
         very tick 55 s are left: the key says 0:55 there, not the 0:56 a redraw
         a quarter second behind still showed. */
      await FREEZE();
      /* The landing of the freeze lines every repeating timer up on itself; the
         tap comes 137 ms later, off that beat, as a thumb would. */
      await pg.clock.runFor(137);
      await pg.tap('#stb_0_0');
      const T=await pg.evaluate(()=>[Date.now(),ST.draft.stimer&&ST.draft.stimer.end]);
      await pg.clock.runFor(T[1]-55000-T[0]);
      const a=await S(), left=await pg.evaluate(()=>fmtClock(stimLeft(ST.draft.stimer,Date.now())));
      await pg.clock.resume();
      is([a.st&&a.st.total,a.btn,left],[60,'0:55','0:55']);
    });
    await t('the time left shows in the workout bar away from the logger · '+at,async()=>{
      await pg.evaluate(()=>{NAV=[];TAB='health';render()});
      /* The page's clock is stopped and run 1.3 s on, each timer on its own time;
         the bar and the time left are read on that one frozen tick: the same second. */
      await FREEZE();await pg.clock.runFor(1300);
      const r=await pg.evaluate(()=>{const e=document.getElementById('wkset');return{bar:e&&!e.hidden?e.textContent:null,left:fmtClock(stimLeft(ST.draft.stimer,Date.now()))}});
      await pg.clock.resume();
      await pg.evaluate(()=>{TAB='train';openLog()});await pg.clock.runFor(250);
      const b=r.bar&&r.bar.match(/(\d+:\d\d)$/);
      ok(r.bar&&/^(Set|Сет) 0:5\d$/.test(r.bar)&&b&&b[1]===r.left,'the bar says '+r.bar+', the timer '+r.left);
    });
    await t('a tap pauses it and nothing moves; another goes on · '+at,async()=>{
      await pg.tap('#stb_0_0');const a=await S();await pg.clock.runFor(7000);const b=await S();
      ok(a.st&&!a.st.end,'not paused: '+JSON.stringify(a.st));
      is(b.btn,a.btn,'the paused time moved');
      await pg.tap('#stb_0_0');await pg.clock.runFor(1500);
      const c=await S(), sec=x=>+x.split(':')[0]*60+ +x.split(':')[1];
      ok(c.st&&c.st.end&&sec(c.btn)<sec(a.btn),'it did not go on: '+a.btn+' → '+c.btn);
    });
    await t('a reload keeps the running timer · '+at,async()=>{
      await pg.reload();await pg.waitForFunction(()=>typeof ST!=='undefined'&&ST.draft&&document.getElementById('stb_0_0'),null,{timeout:10000});
      await pg.evaluate(EAR);
      const a=await S();
      ok(a.st&&a.st.end&&/^0:[45]\d$/.test(a.btn)&&a.lab,'after the reload: '+JSON.stringify(a));
    });
    await t('beeps every 20 s, then at 0 the rest\'s end sound, the set filled with 60 s and ticked, the rest started · '+at,async()=>{
      await pg.clock.runFor(60000);await pg.waitForTimeout(200);
      const a=await S(), heard=await pg.evaluate(()=>__heard);
      is([a.st,a.sec,a.done,a.rest],[null,60,true,true],'the set');
      is(heard,[['beep',20],['beep',40],['snd','rest']],'what was heard');
    });
    await t('stopped early with ✓ after 12 s, the set records 12 s · '+at,async()=>{
      await pg.tap('#stb_0_1');await pg.clock.runFor(12000);
      await pg.evaluate(()=>document.querySelectorAll('.exblock .setrow')[1].querySelector('.ck').scrollIntoView({block:'center'}));
      await pg.evaluate(()=>document.querySelectorAll('.exblock .setrow')[1].querySelector('.ck').click());
      const s=await pg.evaluate(()=>[ST.draft.entries[0].sets[1].sec,ST.draft.entries[0].sets[1].done,ST.draft.stimer]);
      is(s,[12,true,null]);
    });
    await t('the interval beep is a short choice in the movement\'s menu, kept per movement · '+at,async()=>{
      await pg.evaluate(()=>{exMenu(0)});await pg.waitForTimeout(200);
      await pg.evaluate(()=>{const b=[...document.querySelectorAll('#scrim button')].find(x=>/stimBeepSheet\(/.test(x.getAttribute('onclick')||''));b.click()});
      await pg.waitForTimeout(200);
      ok(!(await pg.evaluate(()=>!!document.querySelector('#scrim input'))),'the sheet takes typing');
      await pg.evaluate(()=>{const b=[...document.querySelectorAll('#scrim button')].find(x=>/stimEverySet\(0,45\)/.test(x.getAttribute('onclick')||''));b.click()});
      await pg.waitForTimeout(200);
      is(await pg.evaluate(()=>ST.settings.ibeep.s_plank),45);
      await pg.reload();await pg.waitForFunction(()=>typeof ST!=='undefined'&&ST.settings,null,{timeout:10000});
      is(await pg.evaluate(()=>stimEvery('s_plank')),45,'after a reload');
    });
    await t('nothing threw · '+at,async()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
