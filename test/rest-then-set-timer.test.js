/* OVERHUMAN — after the rest, the timed set's clock starts by itself.

   Ivan, 20 Dec 2026: «після паузи має запускатись час сету» — after the rest,
   the set's time should start. A plank, a stretch, cardio by time: when the
   rest ends and the next open set is timed, its countdown runs from the
   rest's end, from the seconds typed, else the target, as the play key would.

   Through the running app (iPhone 13, the page's clock driven by the test):
   1. a plank of three sets, 60 s target, the second typed as 45 s; the first
      ticked, a 90 s rest; at 90 s the second's key is counting down from
      0:45, started at the rest's end, and the only sound was the rest's end;
   2. a reload in the middle shows the same time left;
   3. a rest that ended while the app was away (the draft stored with a rest
      that is over) comes back with the timer running since that end;
   4. the › key skips the rest and the timer starts at that moment;
   5. a weighted set next, or a timed set with no seconds, starts nothing;
   6. a timer started by hand during the rest is left alone: never a second. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

(async()=>{
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'lifter',clockRun:'2026-12-20T10:00:00Z',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page, at='13 · '+lang;
    /* kind: 'plank' — a plank of 3 sets (60 s target, the second typed 45 s);
       'weighted' — a bench press after the plank's last set;
       'noSec' — a plank with no target and nothing typed. */
    const SETUP=kind=>pg.evaluate(kind=>{
      ST.settings.autoWarm=false;ST.settings.restSound=true;ST.draft=null;
      const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
      const plank=(n,sec)=>({exId:'s_plank',src:null,sets:Array.from({length:n},()=>newSetFor('time','')),note:'',rest:90,hint:null,ss:null,tgt:{w:null,reps:null,rir:null,sec}});
      if(kind==='plank'){const e=plank(3,60);e.sets[1].sec=45;ST.draft.entries=[e]}
      if(kind==='weighted')ST.draft.entries=[plank(1,60),{exId:'s_bench_press',src:null,sets:[newSetFor('wr',''),newSetFor('wr','')],note:'',rest:90,hint:null,ss:null,tgt:{w:60,reps:8,rir:2,sec:30}}];   // seconds on it too: a set with reps still has no clock
      if(kind==='noSec')ST.draft.entries=[plank(2,null)];
      ST.draft.entries[0].sets[0].sec=60;
      save();TAB='train';NAV=[{screen:'log',params:{}}];render();window.scrollTo(0,0);
      window.__heard=[];
      restBeep=function(long){__heard.push('beep');return true};
      const sp=sndPlay;sndPlay=function(k){__heard.push('snd:'+k);try{return sp.apply(this,arguments)}catch(e){}};
    },kind);
    /* Stop the page's clock a moment ahead, so runFor fires each timer on its own time. */
    const FREEZE=async()=>{for(;;){const now=await pg.evaluate(()=>Date.now());
      try{await pg.clock.pauseAt(now+300);return}catch(e){if(!/past/.test(e.message))throw e}}};
    const S=(si)=>pg.evaluate(si=>{const b=document.getElementById('stb_0_'+si), d=ST.draft;
      return{now:Date.now(),btn:b&&b.textContent.trim(),st:d.stimer||null,rest:d.rest||null,left:d.stimer?fmtClock(stimLeft(d.stimer,Date.now())):null}},si);

    await t('after the rest the plank\'s timer starts by itself, from the 45 s typed, at the rest\'s end · '+at,async()=>{
      await SETUP('plank');await pg.waitForTimeout(200);
      await pg.evaluate(()=>doneSet(0,0));
      const r=(await S(1)).rest;
      ok(r&&r.total===90,'the rest did not start: '+JSON.stringify(r));
      await FREEZE();
      await pg.clock.runFor(r.end-(await pg.evaluate(()=>Date.now()))+10000);
      const a=await S(1), heard=await pg.evaluate(()=>__heard);
      await pg.clock.resume();
      is([a.rest,a.st&&a.st.ei,a.st&&a.st.si,a.st&&a.st.total,a.st&&a.st.end],[null,0,1,45,r.end+45000],'the timer');
      is([a.left,a.btn],['0:35','0:35'],'10 s after the rest the key');
      is(heard.filter(x=>x!=='beep'),['snd:rest'],'one end sound, the rest\'s, and nothing at the start');
    });
    await t('a reload in the middle of the plank shows the same time left · '+at,async()=>{
      const b=await S(1);
      await FREEZE();
      await pg.reload();await pg.waitForFunction(()=>typeof ST!=='undefined'&&ST.draft&&document.getElementById('stb_0_1'),null,{timeout:10000});
      await pg.clock.runFor(1100);
      const a=await S(1);
      await pg.clock.resume();
      is([a.st&&a.st.end,a.st&&a.st.si],[b.st.end,1],'the stored timer');
      const want=Math.ceil((a.st.end-a.now)/1000);
      is(a.btn,'0:'+String(want).padStart(2,'0'),'the key after the reload');
      ok(want>=20&&want<=35,'time left '+want);
    });
    await t('a rest that ended while the phone was away comes back with the plank running since its end · '+at,async()=>{
      await SETUP('plank');await pg.waitForTimeout(200);
      await FREEZE();
      /* The draft as the phone stored it: set 1 ticked, a rest that ended 20 s ago. */
      const end=await pg.evaluate(()=>{const d=ST.draft, now=Date.now();d.entries[0].sets[0].done=true;d.rest={end:now-20000,total:90,ex:0};d.stimer=null;save();return now-20000});
      await pg.reload();
      await pg.waitForFunction(()=>typeof ST!=='undefined'&&ST.draft&&document.getElementById('stb_0_1'),null,{timeout:10000});
      const a=await S(1);
      await pg.clock.resume();
      is([a.rest,a.st&&a.st.si,a.st&&a.st.total,a.st&&a.st.end],[null,1,45,end+45000]);
      is(a.btn,a.left,'the key');
    });
    await t('skipping the rest with › starts the plank\'s timer at that moment · '+at,async()=>{
      await SETUP('plank');await pg.waitForTimeout(200);
      await pg.evaluate(()=>doneSet(0,0));
      await pg.waitForSelector('#rest .rkey.skip');
      await FREEZE();
      const now=await pg.evaluate(()=>Date.now());
      await pg.evaluate(()=>document.querySelector('#rest .rkey.skip').click());
      const a=await S(1);
      await pg.clock.resume();
      is([a.rest,a.st&&a.st.si,a.st&&a.st.total,a.st&&a.st.end,a.btn],[null,1,45,now+45000,'0:45']);
    });
    await t('a weighted set after the rest starts nothing · '+at,async()=>{
      await SETUP('weighted');await pg.waitForTimeout(200);
      await pg.evaluate(()=>doneSet(0,0));
      const r=(await S(0)).rest; ok(r,'no rest');
      await FREEZE();
      await pg.clock.runFor(r.end-(await pg.evaluate(()=>Date.now()))+3000);
      const a=await S(0);
      /* Not even for a moment: the logger's own guard (stimCue) would hide one. */
      const raw=await pg.evaluate(()=>stimAfterRest(ST.draft,Date.now()-1000,Date.now()));
      await pg.clock.resume();
      is([a.rest,a.st,raw],[null,null,null]);
    });
    await t('a plank with no seconds after the rest starts nothing, skipped or run out · '+at,async()=>{
      await SETUP('noSec');await pg.waitForTimeout(200);
      await pg.evaluate(()=>doneSet(0,0));
      const r=(await S(1)).rest; ok(r,'no rest');
      await FREEZE();
      await pg.clock.runFor(r.end-(await pg.evaluate(()=>Date.now()))+3000);
      const a=await S(1);
      await pg.clock.resume();
      is([a.rest,a.st],[null,null]);
    });
    await t('a timer started by hand during the rest is left alone when the rest ends · '+at,async()=>{
      await SETUP('plank');await pg.waitForTimeout(200);
      await pg.evaluate(()=>doneSet(0,0));
      await FREEZE();
      /* The third set's key, 20 s before the rest ends: its 60 s outlast it. */
      const r=(await S(2)).rest;
      await pg.clock.runFor(r.end-(await pg.evaluate(()=>Date.now()))-20000);
      await pg.evaluate(()=>stimTap(0,2));
      const b=await S(2);
      await pg.clock.runFor(r.end-b.now+2000);
      const a=await S(2);
      await pg.clock.resume();
      is([a.rest,a.st],[null,b.st],'the timer');
    });
    await t('nothing threw · '+at,async()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
