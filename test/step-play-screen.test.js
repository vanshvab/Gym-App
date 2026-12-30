/* The workout that runs, on the screen (Ivan, 28 Dec): «просто запускається таймер… нічого не показується», «а де дивитися
   програми?», «воно відразу дало календар на сьогодні. Я не обирав, що це сьогодні», «повернувся назад, воно якось не дуже дивно».
   Through the running app with real taps and a real reload. Every kind with every ready workout: step-play-walk.test.js.

     node test/step-play-screen.test.js                                                       */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message.split('\n').slice(0,3).join(' '));fail++}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+', expected '+y)}
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-28T10:22:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}});
  if(!P){console.log('SKIP: playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, E=(f,a)=>pg.evaluate(f,a), tap=s=>pg.click(s), text=id=>pg.textContent('#'+id), top=()=>E(()=>NAV.map(x=>x.screen).join('>'));
  const clean=(sc,watts)=>E(([sc,watts])=>{closeSheet();ST.cal={};ST.stw=[];ST.draft=null;ST.activities=[];ST.settings.sportRun='';
    ST.thr=watts?{p:{id:'p',kind:'power',sport:'bike',v:watts,from:'2020-01-01',at:1,src:'typed',off:false}}:{};save();viewSet('sport.scope',sc);NAV=[];setTab('train');render()},[sc,watts||0]);
  const go=async s=>{await pg.clock.fastForward(s*1000);await pg.clock.runFor(600)};
  const secs=s=>s.split(':').reduce((a,x)=>a*60+ +x,0);
  /* a workout with these steps on today, opened from its own page of the calendar and started */
  const start=async(sport,steps,k)=>{await E(([sport,steps])=>{const e=calPut({date:today()},{id:uid(),name:'Mine',sport,tpl:'',steps:stwIds(steps)});go('calItem',{id:e.id})},[sport,steps]);
    await tap('#calitem_go'); if(k){await tap('#cd_kind');await tap('.cd-tile[data-k="'+k+'"]')} await tap('#cd_start')};
  const S=(k,sec,tgt)=>({k,dur:{t:'time',v:sec},tgt:tgt||null}), W=(lo,hi)=>({m:'power',lo,hi});

  await t('the copy he made: the day is asked, not taken; Back from the calendar is the library; the copy runs on the exercise bike',async()=>{
    await clean('bike'); await tap('#sportplan_all'); await tap('.cal-tpl:nth-child(1)'); await tap('.sheet .k-row:has-text("Change a copy")');
    await pg.waitForSelector('#sb_n'); if(/28/.test(await pg.textContent('.k-htitle')))throw new Error('the builder names a day nobody chose');
    await tap('.k-bar .k-btn'); eq(await E(()=>calList().length),0,'planned before the day was chosen'); await tap('#sb_tom');
    eq(await E(()=>[calList().map(x=>x.date),NAV.map(x=>x.screen).join('>')]),[['2026-12-29'],'calAdd>cal']); await E(()=>navBack()); eq([await top(),await E(()=>NAV[0].params.only)],['calAdd','ready']);
    await E(()=>{const x=calList()[0];calMove(x.id,today());NAV=[];render();go('calItem',{id:x.id})}); await tap('#calitem_go');
    if(!await pg.$('.cd-ready .cal-g'))throw new Error('the page before the start does not show the copy');
    await tap('#cd_kind'); await tap('.cd-tile[data-k="bike"]'); if(!await pg.$('.cd-ready .cal-g'))throw new Error('the workout is gone once the kind is chosen');
    await tap('#cd_start'); eq([await E(()=>smoRun().c.k),await text('pl_name')],['bike','Warm-up']); await go(600); eq(await text('pl_name'),'Work');
  });
  await t('another day for the copy, through the list of days',async()=>{
    await clean('run'); await E(()=>go('calEdit',{sport:'run'})); await tap('.k-bar .k-btn'); await tap('#sb_pick'); await tap('.sheet .k-row:nth-child(4)'); eq(await E(()=>calList().map(x=>x.date)),['2026-12-31']);
  });
  await t('a new workout left unfinished and opened again after the app was stopped still asks for its day',async()=>{
    await clean('run'); await E(()=>go('calEdit',{sport:'run'})); await pg.clock.runFor(500); await E(()=>sbSet(stwFromTpl('vo2','run').steps)); await pg.clock.runFor(1500);
    await pg.reload({waitUntil:'load'}); await pg.clock.runFor(1500); await E(()=>{closeSheet();uiFormResume('sb:n:run')}); await pg.clock.runFor(500);
    eq(await E(()=>SB.steps.length),3,'the draft is not back'); await tap('.k-bar .k-btn'); eq(await E(()=>calList().length),0); await tap('#sb_today'); eq(await E(()=>calList().map(x=>x.date)),['2026-12-28']);
  });
  await t('from a plain start: choose a workout, the start takes it, and it can be put down again',async()=>{
    /* With no plan the page opens on today's ready workout and its own Start (sportFree, #779; Ivan, 29 Dec: «Одразу погоджую»), so the
       plain start is opened as the page's #cd_entry opens it once something is done today: cardioOpen({mode}) */
    await clean('bike'); await E(()=>cardioOpen({mode:'bike'})); await tap('#cd_pick'); await tap('.cal-tpl:nth-child(4)'); await tap('#calw_now');
    eq([await top(),await E(()=>!!document.querySelector('.cd-ready .cal-g')),await E(()=>calList().length)],['cready',true,0]);
    await tap('#cd_pick'); await tap('#cd_plain'); eq([await top(),await E(()=>!!document.querySelector('.cd-ready .cal-g'))],['cready',false]);
    await tap('#cd_start'); eq(await E(()=>[!!document.querySelector('.plr-free #plt_hv'),!!document.getElementById('pl_name')]),[true,false],'without a workout it is the plain clock'); await E(()=>smoRunClear());
  });
  await t('a start from a menu offers what is planned for today',async()=>{
    await clean('bike'); await E(()=>{calPut({date:today()},stwFromTpl('threshold','bike'));NAV=[];cardioOpen({k:'airbike'})}); await tap('#cd_today'); await tap('#cd_start');
    eq(await E(()=>[smoRun().c.k,smoRun().c.plan===calList()[0].id]),['airbike',true]); await E(()=>smoRunClear());
  });
  await t('watts of one’s own, the load, and the effort leading where no threshold is known: no watts are made up',async()=>{
    const steps=[S('work',600,W(95,100)),S('cool',300,W(50,55))];
    await clean('bike',200); await start('bike',steps,'bike'); eq([await text('pl_aim'),await text('pl_feel')],['190–200 W','Hard. You can say only a few words.']);
    /* 95 % of 190–200 is 180.5–190; two notches down it is no longer threshold but tempo: 0.9 × 97.5 = 88 % */
    await tap('#pl_less'); eq([await text('pl_load'),await text('pl_aim')],['95 %','181–190 W']); await tap('#pl_less'); eq([await text('pl_aim'),await text('pl_feel')],['171–180 W','Moderate. A short sentence, then a breath.']);
    await clean('bike'); await start('bike',steps,'airbike'); eq([await text('pl_aim'),await text('pl_feel')],['Hard','You can say only a few words. 95–100 % of threshold']);
    if(/\d W\b/.test(await pg.textContent('.plr')))throw new Error('watts with no threshold known');
  });
  await t('a kilometre waits for the tap on its own row; Next is never beside Pause, and nothing moves from step to step',async()=>{
    await clean('run'); await start('run',[{k:'work',dur:{t:'dist',v:1000},tgt:{m:'pace',lo:101,hi:104}},S('rest',120),S('cool',300)],'treadmill');
    const tops=()=>E(()=>['pl_name','pl_big','pl_aim','pl_feel','pl_go','pl_past','cd_pause'].map(i=>Math.round(document.getElementById(i).getBoundingClientRect().top))), y=await tops();
    await go(900); eq([await text('pl_name'),await text('pl_nl')],['Work · 1 km','Tap here after 1 km']); if(secs(await text('pl_big'))<900)throw new Error('the time of an open step does not run up');
    eq(await E(()=>[...document.querySelectorAll('#view .k-bar button')].map(b=>b.id)),['cd_pause']);
    await tap('#pl_go'); eq([await text('pl_name'),await text('pl_nl')],['Easy','Next']); eq(await tops(),y,'jumped');
    await go(120); eq(await text('pl_name'),'Cool-down'); eq(await tops(),y,'jumped');
    await tap('#pl_prev'); eq(await text('pl_name'),'Easy'); await E(()=>smoRunClear());
  });
  await t('three beeps and the change; silent for whoever silenced the rest, and for a change slept through',async()=>{
    await clean('bike'); await E(()=>{window.__b=[];window.sndTone=()=>__b.push('beep');window.sndPlay=()=>__b.push('change')});
    await start('bike',[S('warm',60),S('work',60),S('rest',60),S('cool',60)],'bike'); await E(()=>{window.sndCtx=()=>({state:'running',currentTime:0})});
    await pg.clock.runFor(62000); eq(await E(()=>__b),['beep','beep','beep','change']); eq(await text('pl_name'),'Work');
    await E(()=>{__b=[]}); await pg.clock.fastForward(60000); await pg.clock.runFor(600); eq([await text('pl_name'),await E(()=>__b)],['Easy',[]]);
    await E(()=>{ST.settings.sounds={rest:'none'};save();__b=[]}); await pg.clock.runFor(60000); eq([await text('pl_name'),await E(()=>__b)],['Cool-down',[]]);
    await E(()=>{ST.settings.sounds={};smoRunClear()});
  });
  await t('the screen is kept on while the workout is open, and let go when it is left',async()=>{
    await clean('bike'); await E(()=>{window.__w=[];Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request:async()=>{__w.push('on');return{release(){__w.push('off')}}}}})});
    await start('bike',[S('work',600)],'bike'); await E(()=>{NAV=[];render()}); await pg.waitForTimeout(50); eq(await E(()=>__w),['on','off']); await E(()=>smoRunClear());
  });
  await t('Pause, then Finish: the ride is saved against its plan; the plan already done is offered a Finish by itself',async()=>{
    await clean('bike'); await start('bike',[S('work',600)],'ride'); await go(300); await tap('#cd_pause'); await go(1200); if(Math.abs(secs(await text('pl_big'))-300)>15)throw new Error('the pause was counted: '+await text('pl_big'));
    await tap('#cd_pause'); await go(300); eq(await text('pl_name'),'Plan done'); await tap('#sr_stop'); await tap('#sr_save');
    eq(await E(()=>[acts()[0].mach,Math.round(acts()[0].dur),calStatus(calList()[0]),NAV.map(x=>x.screen).join('>')]),['ride',10,'done','calItem']);
  });
  await t('a workout for Other runs on the rower, with a gym workout open too: it is that plan, not a set',async()=>{
    await clean('other'); await E(()=>{ST.draft={id:'d1',date:today(),started:Date.now(),mesoId:null,week:0,entries:[{exId:'s_rowing_machine',sets:[{km:'',sec:'',done:false}]}]};save();
      const e=calPut({date:today()},{id:uid(),name:'Row',sport:'other',tpl:'',steps:stwIds([{k:'work',dur:{t:'time',v:300},tgt:{m:'hr',lo:81,hi:89}}])});go('calItem',{id:e.id})});
    await tap('#calitem_go'); await tap('.cd-tile[data-k="row"]'); await tap('#cd_next'); await tap('#cd_start'); eq(await E(()=>[smoRun().c.k,smoRun().c.draft,!!document.querySelector('.plr-l')]),['row','',false],'a pulse has no load to shift');
    await go(300); await tap('#sr_stop'); await tap('#sr_save'); eq(await E(()=>[acts().length,ST.draft.entries[0].sets[0].done,calStatus(calList()[0])]),[1,false,'done']); await E(()=>{ST.draft=null;save()});
  });
  await t('the app reloaded an hour into the workout: the step it is at now, on the same machine',async()=>{
    await clean('bike'); await start('bike',[S('warm',600),{k:'rep',n:2,steps:[S('work',1200),S('rest',300)]},S('cool',900)],'airbike'); await go(3700);
    await pg.reload({waitUntil:'load'}); await pg.clock.runFor(1500); await E(()=>{NAV=[];go('srun')});
    eq([await text('pl_name'),await E(()=>smoRun().c.k)],['Cool-down','airbike']);   // 600 + 2 × 1500 = 3600 s
  });
  await t('the pictures of the kinds are there before the list is opened, in the theme that is on, and a new version keeps them',async()=>{
    await E(()=>{closeSheet();ST.settings.sportRun='';save();NAV=[];render()}); await pg.clock.runFor(3000); await E(()=>go('cstart',{}));
    const r=await E(()=>[...document.querySelectorAll('.cd-tile img')].filter(i=>getComputedStyle(i).display!=='none').map(i=>[new URL(i.src).pathname,CDPICS.some(p=>p.src===i.src)]));
    if(r.length<8)throw new Error('only '+r.length+' pictures on the list'); eq(r.filter(x=>!x[1]).map(x=>x[0]),[]);
    /* sw.js: PICS is the store a new version does not empty */
    const sw=require('fs').readFileSync(__dirname+'/../public/sw.js','utf8'), kept=new RegExp(/open\(\/(.+?)\/\.test\(url\.pathname\) \? PICS/.exec(sw)[1]); eq(r.filter(x=>!kept.test(x[0])),[]);
  });
  await t('no page errors',async()=>eq(P.errors,[]));
  await P.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
