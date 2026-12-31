/* OVERHUMAN — the builder says what it holds (Ivan, 30 Dec, of the before-and-after picture: yes): the header that stays,
   the name without a second length, words for someone with no threshold, swims by metres, a draft that says it is one,
   the same words for a step everywhere. Each test is named after what the person saw. Real touches.
   The clock is Thursday 24 Dec 2026; thresholds: bike 250 W, run 4 m/s, swim 1.25 m/s.
     node test/build-look.test.js */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const t=(n,f)=>Promise.resolve().then(f).then(()=>{pass++;console.log('PASS '+n)},e=>{fail++;console.log('FAIL '+n+': '+e.message)});
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-24T09:00:00+01:00',page:{viewport:{width:390,height:664},isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser\n\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), wait=n=>p.waitForTimeout(n||350);
  const fresh=thr=>ev(thr=>{closeSheet();const d=addDays(today(),-200);ST.cal={};ST.stw=[];ST.forms={};ST.thr={};ST.activities=[];ST.injuries=[];
    if(thr){thrSet('pace','run',4,d);thrSet('power','bike',250,d);thrSet('css','swim',1.25,d)}save();TAB='train';NAV=[];render()},thr!==0);
  const open=async(sp,js,thr)=>{await fresh(thr);await ev(([sp,js])=>{go('cal');go('calEdit',{sport:sp,date:'2026-12-24'});if(js)sbSet((0,eval)(js)())},[sp,js||'']);await wait()};
  const LONG=`()=>stwIds([stwS('warm',10,'power',50,60),...Array.from({length:12},(_,i)=>stwS('work',5+i,'power',65,75)),stwS('cool',5,'power',50)])`;
  const bar=()=>ev(()=>{const b=document.querySelector('#pinhost .k-pinbar');if(!b)return null;const r=b.getBoundingClientRect(),k=document.querySelector('#pinhost').firstElementChild;
    return{on:b.classList.contains('on'),b:b.querySelector('b').textContent,s:b.querySelector('small').textContent,full:r.left===0&&r.width===innerWidth&&r.top===0,back:k.className.includes('k-back')&&document.elementFromPoint(30,36).closest('.k-back')===k}});
  try{
    await t('scrolled down, the steps ran under Back and the name was gone: the name, the length and the dots stay',async()=>{
      await open('bike',LONG);is((await bar()).on,false,'at rest there is no strip');
      await ev(()=>window.scrollTo(0,6));await wait();let b=await bar();is([b.on,b.b,b.s,b.full,b.back],[true,await ev(()=>document.querySelector('.k-htitle').textContent),'',true,true],'the first pixels');
      await ev(()=>window.scrollTo(0,500));await wait();b=await bar();
      /* 10 + (5 + … + 16 = 126) + 5 minutes */
      is([b.b,b.s,b.back],['Endurance',b.s,true]);must(/^2 h 21 min/.test(b.s.replace(/[\u00a0\u202f]/g,' ')),b.s);
      await p.tap('#pinhost .k-pinbar .iconbtn');await wait();is(await ev(()=>!!SHEET),true,'the dots open their sheet');await ev(()=>closeSheet());
      await ev(()=>window.scrollTo(0,0));await wait();is((await bar()).on,false);
    });
    await t('the strip leaves with its screen: the next screen has its own Back and no strip',async()=>{
      await open('bike',LONG);await ev(()=>window.scrollTo(0,500));await wait();
      await p.tap('#pinhost .k-back');await wait(900);
      is(await ev(()=>[NAV[NAV.length-1].screen,document.querySelectorAll('.k-pinbar').length,document.querySelectorAll('#pinhost>.k-back').length]),['cal',0,1]);
      await ev(()=>{TAB='body';NAV=[];render()});await wait();is(await ev(()=>document.querySelectorAll('.k-pinbar').length),0);
    });
    await t('"Endurance 30 min" stood over "50 min": steps are named by the main one, a repeat keeps its count, an old made-up name is not a typed one',async()=>{
      await open('run');is(await ev(()=>[sbAuto('run',SB.steps),sbAuto('run',SB.steps,2)]),['Endurance','Endurance 30 min']);
      is(await ev(()=>[sbTyped({sport:'run',steps:SB.steps,name:'Endurance 30 min'}),sbTyped({sport:'run',steps:SB.steps,name:'Lake loop'})]),['','Lake loop']);
      is(await ev(()=>sbAuto('run',stwFromTpl('vo2','run').steps)),'Intervals 5 × 3 min');
    });
    await t('with no threshold a step says how it feels, never per cent of a number nobody has; with one, the figures',async()=>{
      await open('run','',0);await ev(()=>sbStep(document.querySelectorAll('.sb-st')[1].dataset.sid));await wait();
      let s=await ev(()=>document.querySelector('.sb').textContent);must(!/% of threshold/.test(s),s);
      is(await ev(()=>[...document.querySelectorAll('#sb_zs small')].map(e=>e.textContent)),['you talk freely','whole sentences','short sentences','a few words','no talking']);
      is(await ev(()=>document.querySelector('#sb_zs button b').textContent),'No target, by feel');
      is(await ev(()=>calAbs(SB.steps[1],'run',today())),'Endurance · whole sentences','the card');
      await open('run');s=await ev(()=>document.querySelector('.sb').textContent);must(/\/km/.test(s),s);
    });
    await t('swims were by the minute only: 8 × 100 m and 10 × 50 m are ready, 1200 m and 1100 m in all',async()=>{
      await open('swim');
      const tap=k=>ev(k=>{const i=calTplKeys('swim').indexOf(k);document.querySelector('#sb_ts').children[i].click()},k);
      await tap('css');await wait();is(await ev(()=>stwFlat(SB.steps).reduce((a,s)=>a+(s.dur.t==='dist'?s.dur.v:0),0)),1200);
      await tap('easy50');await wait();is(await ev(()=>stwFlat(SB.steps).reduce((a,s)=>a+(s.dur.t==='dist'?s.dur.v:0),0)),1100);
    });
    await t('a draft came back without a word: it says so, Start a new one begins again, and undo brings the draft back',async()=>{
      await open('run');is(await ev(()=>!!document.querySelector('.sb-dr')),false,'a new one says nothing');
      await ev(()=>sbAddStep());await wait();const n=await ev(()=>SB.steps.length);
      await ev(()=>navBack());await wait(600);await ev(()=>go('calEdit',{sport:'run',date:'2026-12-24'}));await wait();
      is(await ev(()=>[SB.steps.length,!!document.querySelector('.sb-dr')]),[n,true]);
      await p.tap('.sb-dr button');await wait();is(await ev(()=>[SB.steps.length,!!document.querySelector('.sb-dr')]),[3,false]);
      await ev(()=>sbBackOne());await wait();is(await ev(()=>SB.steps.length),n);
    });
    await t('a fast repeat was "Fast" in the builder and "Work" on the card: one word everywhere',async()=>{
      await open('run');const r=await ev(()=>{const s=stwFromTpl('vo2','run').steps, x={id:'q',src:'stw',sport:'run',date:today(),steps:s}, w=s[1].steps;SB.sport='run';
        const d=document.createElement('div');d.innerHTML=calSteps(x);return w.map(y=>[sbCall(y),plrName(x,y)]).concat([[...d.querySelectorAll('.cal-ind .k-label')].map(e=>e.textContent.split(' · ')[0])])});
      is(r,[['Fast','Fast'],['Recovery','Recovery'],['Fast','Recovery']]);
    });
    await t('a long name was cut: it goes on to the next line, Enter ends it, and it stays one line of text',async()=>{
      await open('run');const h=()=>ev(()=>{const n=$('#sb_n');return[n.offsetHeight,n.scrollHeight<=n.offsetHeight+1]}), one=await h();
      await p.fill('#sb_n','A long run over the hills by the lake with my friends');const two=await h();must(two[0]>one[0]+15&&two[1],JSON.stringify([one,two]));
      await p.press('#sb_n','Enter');is(await ev(()=>[document.activeElement===$('#sb_n'),/\n/.test(SB.name)]),[false,false]);
      await ev(()=>render());is(await h(),two,'after a redraw');
    });
    await t('in the library the sliders of days and weeks stand over programmes, never over single workouts, where they did nothing',async()=>{
      await fresh();await ev(()=>{go('store');storeSportSet('run');storeGoalSet('all')});await wait();is(await ev(()=>!!$('#st_sl')),true);
      await ev(()=>storeGoalSet('work'));await wait();is(await ev(()=>[!!$('#st_sl'),document.querySelectorAll('.st-card').length>3]),[false,true]);
    });
    await t('Start vanished without a word while another session was open: it is said, and the row leads to that session',async()=>{
      await fresh();await ev(()=>{window.safetyFirst=()=>false;window.cardioGpsAsk=()=>false;cardioOpen({mode:'bike'})});await wait();await p.tap('#cd_start');await wait();
      await ev(()=>{NAV=[];render();go('cal');go('calAdd',{sport:'bike'});calTplSheet('vo2')});await wait(700);
      is(await ev(()=>[!!$('#calw_now'),!!document.querySelector('.sheet #cal_busy')]),[false,true]);await p.tap('#cal_busy');await wait(700);
      is(await ev(()=>[!!SHEET,!!document.querySelector('#cd_pause,#cd_stop,.plr')||!!smoRun()]),[false,true]);
      const id=await ev(()=>{const e=calPut({date:today()},stwFromTpl('vo2','bike'));NAV=[];render();go('cal');go('calItem',{id:e.id});return e.id});await wait();
      is(await ev(()=>[!!$('#calitem_go'),!!$('#cal_busy')]),[false,true],'the plan\'s own page');
      await ev(()=>{smoRunClear();render()});await wait();is(await ev(()=>[!!$('#calitem_go'),!!$('#cal_busy')]),[true,false]);
    });
  }finally{await P.close?.()}
  if(P.errors&&P.errors.length){fail++;console.log('FAIL page errors '+P.errors.join('; '))}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
