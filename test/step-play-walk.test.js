/* Every ready workout is really run on every kind of its sport (Ivan, 28 Dec: «витривалість на байку я не можу зробити… він не
   працює, велотренажер… Ні, не працює», «воно має працювати… на всьому, на чому воно гіпотетично може працювати»).

   Through the running app with real taps: Sport, the library, the workout, Start now, the kind, Start; the first step is
   shown, moves on to the next by itself, Finish, and the plan is ticked in the calendar.

     node test/step-play-walk.test.js                                                         */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message.split('\n').slice(0,3).join(' '));fail++}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+', expected '+y)}
/* what is on offer and which kinds there are, written out: a kind or a template taken away fails here */
const KINDS={bike:['bike','trainer','airbike','ride'],run:['treadmill','run','trail'],swim:['pool','openwater']};
const TPL={bike:['endurance','recovery','sweetspot','threshold','vo2'],run:['endurance','recovery','threshold','vo2'],swim:['endurance','threshold','css','easy50']};
/* the first step, seconds, and the name of the one after it, from the ready workouts as they are described (STW_TPL) */
const FIRST={bike:{endurance:600,recovery:1800,sweetspot:600,threshold:600,vo2:720},run:{endurance:600,recovery:1800,threshold:600,vo2:720},swim:{endurance:600,threshold:480,css:0,easy50:0}};
/* what the hard steps are called: the builder's own word (sbWord); 0 s above: a step by metres, ended with a tap */
const HARD={bike:'Сильно',run:'Швидко'}, isHard=k=>['sweetspot','threshold','vo2'].includes(k);
(async()=>{
  const P=await boot({lang:'uk',seed:'lifter',clockRun:'2026-12-28T10:22:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}});
  if(!P){console.log('SKIP: playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, E=(f,a)=>pg.evaluate(f,a), ms=s=>s>=60?Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):'0:'+String(s).padStart(2,'0');
  const secs=s=>s.split(':').reduce((a,x)=>a*60+ +x,0), text=id=>pg.textContent('#'+id);
  const clean=sc=>E(sc=>{closeSheet();ST.cal={};ST.stw=[];ST.draft=null;ST.activities=[];ST.settings.sportRun='';save();viewSet('sport.scope',sc);NAV=[];setTab('train');render()},sc);
  /* the clock jumps and then lives a moment, so the page's own timers see where they are */
  const pass_=async s=>{await pg.clock.fastForward(s*1000);await pg.clock.runFor(600)};
  /* A tap waits until the sheet stands. A sheet slides in for 0.42 s (sheetIn); a press that comes down on #calw_now while it
     still moves comes up over something else, the click goes elsewhere and the start is never drawn (PR 785, 29 Dec: "before the
     start the workout is not shown" on a busy CI machine, 38/0 alone). A press 150 ms after the popup opens, released 30 ms
     later, does that every time (12 of 12); with this wait, 0 of 12. Same mechanism as test/model-feel, 28 Dec. */
  const settle=()=>pg.waitForFunction(()=>{const s=document.querySelector('#scrim .sheet');return !s||!s.getAnimations().some(a=>a.playState==='running')});
  const shown=async sel=>{try{await pg.waitForSelector(sel,{timeout:5000});return true}catch(e){return false}};
  await t('the kinds and the ready workouts are the ones walked here',async()=>{
    eq(await E(()=>['bike','run','swim'].map(s=>[cardioOf(s).map(c=>c.k),calTplKeys(s)])),['bike','run','swim'].map(s=>[KINDS[s],TPL[s]]));
  });
  for(const sc of ['bike','run','swim'])for(const k of KINDS[sc])for(const [i,tpl] of TPL[sc].entries())await t(sc+' · '+tpl+' · '+k,async()=>{
    await clean(sc);
    await pg.click('#sportplan .k-row'); await settle(); await pg.click('.cal-tpl:nth-child('+(i+1)+')'); await pg.waitForSelector('#calw_now'); await settle(); await pg.click('#calw_now');
    if(!await shown('.cd-ready .cal-g')||!await shown('.cd-ready .cal-zc'))throw new Error('before the start the workout is not shown');
    await pg.click('#cd_kind'); await pg.click('.cd-tile[data-k="'+k+'"]'); await pg.click('#cd_start');
    const first=FIRST[sc][tpl], one=tpl==='recovery';
    eq(await E(()=>[smoRun().c.k,document.querySelector('.plr').dataset.i]),[k,'0'],'the first step');
    const sw=sc==='swim', name=async()=>sw?(await pg.textContent('.sw-2')).trim():text('pl_name');   // a swim has its own screen (ui/swim-play.js)
    eq(await name(),sw?'розминка':one?'Робота':'Розминка'); const left=secs(await text(sw?'sw_t':'pl_big')); if(first?!(left<=first&&left>first-20):left>20)throw new Error('the first step has '+left+' s of '+first);
    if(sw?!(await pg.textContent('.sw-2c b')).trim():!(await text('pl_aim')).trim()||!(await text('pl_feel')).trim())throw new Error('no target and no effort');
    if(first)await pass_(first);else{await pass_(240);await pg.click('#sw_done');await pg.waitForTimeout(100)}
    if(one)eq(await text('pl_name'),'План виконано');
    else{eq([sw?'':await name(),await E(()=>document.querySelector('.plr').dataset.i)],[sw?'':isHard(tpl)?HARD[sc]:'Робота','1'],'it did not move on');await pg.click('#cd_pause')}
    await pg.click('#sr_stop'); await pg.click('#sr_save');
    eq(await E(()=>[acts().length,acts()[0].mach,calList().length,calStatus(calList()[0]),calLink(today()).by[calList()[0].id].fact.id===acts()[0].id,smoRun()]),
      [1,k,1,one?'done':'partial',true,null],'the calendar');
  });
  await t('no page errors',async()=>eq(P.errors,[]));
  await P.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
