/* OVERHUMAN — the plan screens in the first run's look (ui/screen-plan-look.js).

   Ivan, 23 Dec: «Так є ж оновлений онбординг», «Тобто нічого зайвого бути не має. Дублікатів також». "Build me a plan"
   replaced a separate form, the history became one screen instead of a screen and a sheet, and one screen asks how
   every plan is run. Real taps in the running app:
   1. the same answers still give the same plan, in the first run and from the library;
   2. what was answered or half built is kept, and Back returns to the exact previous place;
   3. the screens work when opened outside the first run;
   4. what Ivan said must not be lost is there: priority muscles, focus programs, sources, own weeks, save for later.

     node test/plan-look.test.js                                        */
const path=require('path');
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message.slice(0,700));fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const PHONE={viewport:{width:390,height:844},isMobile:true,hasTouch:true};
const HEVY=path.join(__dirname,'fixtures','made','hevy-full.csv');

/* What the form "Block draft" gave for these answers before it was replaced (commit 6bca6dc83, the same taps in it):
   exercise, sets, reps from, reps to. */
const FORM={
  'bulk 4 60 mid biceps':['s_preacher_curl 2 10 15|s_overhead_cable_extension 2 10 15|s_dumbbell_bench_press 2 6 10|s_chest_supported_row 3 6 10|s_cable_lateral_raise 2 12 20',
    's_hack_squat 3 6 10|s_romanian_deadlift 2 6 10|s_standing_calf_raise 2 10 15|s_incline_dumbbell_curl 2 12 20|s_overhead_cable_extension 2 12 20',
    's_barbell_curl 2 10 15|s_overhead_cable_extension 2 12 20|s_incline_dumbbell_press 2 8 12|s_lat_pulldown 3 8 12|s_lateral_raise 3 15 25',
    's_back_squat 3 10 15|s_seated_leg_curl 2 10 15|s_standing_calf_raise 2 12 20|s_hammer_curl 3 12 20|s_overhead_cable_extension 2 10 15'],
  'cut 3 45 new ':['s_hack_squat 2 6 10|s_chest_supported_row 2 8 12|s_seated_leg_curl 2 10 15',
    's_incline_dumbbell_press 2 8 12|s_incline_dumbbell_curl 2 10 15|s_lateral_raise 3 12 20|s_overhead_cable_extension 2 10 15|s_standing_calf_raise 2 12 20',
    's_seated_cable_row 3 8 12|s_cable_fly 2 12 20|s_machine_lateral_raise 2 15 25|s_barbell_curl 3 12 20'],
  'maintain 5 90 adv chest,back':['s_dumbbell_bench_press 3 6 10|s_chest_supported_row 2 6 10|s_cable_lateral_raise 2 12 20|s_preacher_curl 2 10 15|s_overhead_cable_extension 2 10 15',
    's_hack_squat 3 6 10|s_romanian_deadlift 2 6 10|s_standing_calf_raise 2 10 15|s_cable_fly 2 12 20|s_bench_press 2 10 15',
    's_incline_dumbbell_press 4 8 12|s_lateral_raise 4 15 25|s_overhead_cable_extension 2 12 20',
    's_lat_pulldown 4 8 12|s_preacher_curl 2 10 15|s_incline_dumbbell_curl 4 10 15',
    's_back_squat 3 10 15|s_seated_leg_curl 2 10 15|s_standing_calf_raise 2 12 20|s_cable_fly 3 15 25']};
/* the first run's own names for the same three goals */
const TILE={bulk:'muscle',cut:'lose',maintain:'recomp'};

(async()=>{
  const open=async o=>{const P=await boot(Object.assign({lang:'uk',seed:'none',page:PHONE},o)),p=P.page;
    /* a real tap on the one visible button whose onclick starts so */
    P.tap=async js=>{const el=await p.evaluateHandle(js=>{const b=[...document.querySelectorAll('#scrim [onclick],#view [onclick]')].filter(b=>(b.getAttribute('onclick')||'').startsWith(js)&&b.offsetParent);return b.length===1?b[0]:b.length},js);
      if(!el.asElement())throw new Error(await el.jsonValue()+' buttons do '+js+' on '+await p.evaluate(()=>((NAV[NAV.length-1]||{}).screen||'')+' '+onboard().at));
      await el.asElement().click();await p.waitForTimeout(200)};
    P.top=()=>p.evaluate(()=>NAV.length?NAV[NAV.length-1].screen:null);
    P.res=()=>p.evaluate(()=>ST.draftIn.res.days.map(d=>d.slots.map(s=>[s.exId,s.sets,s.repLow,s.repHigh].join(' ')).join('|')));
    P.in=()=>p.evaluate(()=>{const s=ST.draftIn;return[s.goal,s.days,s.min,s.level,s.prio.join()].join(' ')});
    P.reload=async()=>{await p.reload({waitUntil:'load'});await p.waitForTimeout(700)};
    return P};

  /* ---------- outside the first run ---------- */
  const A=await open(), a=A.page;
  const lib=()=>a.evaluate(()=>{ST.draftIn=null;save();TAB='train';NAV=[{screen:'how',params:{}},{screen:'lib',params:{}}];render();window.scrollTo(0,0)});
  for(const k of Object.keys(FORM)){const [g,n,m,l,pr]=k.split(' ');
    await t('«Склади мені план» from the library with '+k+': the plan the old form gave',async()=>{
      await lib();await A.tap('lkPlan()');is(await A.top(),'planAsk');
      await A.tap("lkAns('goal','"+TILE[g]+"')");await A.tap("lkAns('days',"+n+')');is(await A.top(),'mesoDraft');
      await A.tap("draftMin('"+m+"')");await A.tap("draftLevel('"+l+"')");for(const x of pr?pr.split(','):[])await A.tap("draftPrio('"+x+"')");
      await A.tap('draftMake()');is(await A.in(),k);is(await A.res(),FORM[k]);
    });}
  await t('the answers and the plan made from them outlive the app being closed',async()=>{
    const k='maintain 5 90 adv chest,back';await A.reload();is([await A.in(),await A.res()],[k,FORM[k]])});
  await t('Back goes days, goal, and then the library exactly where it was left',async()=>{
    await lib();await a.evaluate(()=>window.scrollTo(0,40));const y=await a.evaluate(()=>window.scrollY);is(y,40);
    await A.tap('lkPlan()');await A.tap("lkAns('goal','muscle')");await A.tap("lkAns('days',4)");
    const back=async()=>{await a.click('.fs-back');await a.waitForTimeout(700);return a.evaluate(()=>[NAV[NAV.length-1].screen,NAV[NAV.length-1].params.at||'',document.querySelectorAll('.fs-prog i.on').length])};
    is([await back(),await back()],[['planAsk','days',2],['planAsk','goal',1]]);
    is(await a.evaluate(()=>document.querySelector('.fs-goal[aria-pressed="true"]').getAttribute('onclick')),"lkAns('goal','muscle')",'the answer given stands chosen');
    await back();is(await a.evaluate(()=>[NAV.length,NAV[1].screen,window.scrollY]),[2,'lib',40]);
  });
  await t('the library keeps the focus programs as a strip to swipe, one zone each, and one row for a plan from nothing, at the end',async()=>{
    const r=await a.evaluate(()=>{const f=document.querySelector('#libfocus'),v=document.querySelector('.lk'),R=[...v.querySelectorAll('button')];
      return{zones:f.children.length,all:Object.keys(FOCUS).length,swipes:f.scrollWidth>f.clientWidth+100,seen:f.getBoundingClientRect().top<innerHeight,scratch:R.filter(b=>b.getAttribute('onclick')==='mbQuick()').length,last:R[R.length-1].getAttribute('onclick')}});
    is(r,{zones:7,all:7,swipes:true,seen:true,scratch:1,last:'mbQuick()'})});
  await t('a focus card shows its zone close up, and keeps it when the pictures arrive after the card was drawn',async()=>{
    // Ivan, 23 Dec, of small whole figures; the picture that came late put the whole figure back
    const v=()=>a.evaluate(()=>[...document.querySelectorAll('#libfocus .fs-fig')].map(x=>+x.getAttribute('viewBox').split(' ')[2]));
    // and of close-ups that halved a chest to show one shoulder: «багато чого обрізаного». The body's middle is at 512
    is(await a.evaluate(()=>[...document.querySelectorAll('#libfocus .fs-fig')].filter(x=>{const b=x.getAttribute('viewBox').split(' ').map(Number);return Math.abs(b[0]+b[2]/2-512)>1}).length),0,'one side of the body is cut away');
    ok((await v()).every(w=>w<=350),'a whole figure in a focus card: '+await v());
    // counted in the same breath as the drawing: a picture may be back before the next call
    ok(await a.evaluate(()=>{Object.keys(BPL_FILE).forEach(k=>delete BPL_FILE[k]);render();return document.querySelectorAll('#libfocus [data-bpl]').length>0}),'nothing waits, so the late picture is not tried');
    await a.waitForFunction(()=>!document.querySelector('#libfocus [data-bpl]'),null,{timeout:15000});
    const L=await v();is(L.length,7);ok(L.every(w=>w<=350),'the whole figure came back: '+L)});
  await t('a program: why it is split so, with its source, and how minutes are counted, each behind an (i); an exercise opens its card and Back returns',async()=>{
    await A.tap("libPick('ul4')");is(await A.top(),'prog');
    const say=async js=>{await A.tap(js);const x=await a.evaluate(()=>document.querySelector('#scrim').textContent);await a.evaluate(()=>closeSheet());await a.waitForTimeout(300);return x};
    ok(/Schoenfeld/.test(await say("lkWhy('ul4')")),'no source');ok(/важка базова/.test(await say("sheet('<h3>'")),'nothing on minutes');
    const first=await a.evaluate(()=>document.querySelector('.lk-ex').getAttribute('onclick'));
    // every training day looks the same, a rest day does not (Ivan, 23 Dec: one brighter than the rest «не дуже зрозуміло»)
    is(await a.evaluate(()=>{const c=q=>[...new Set([...document.querySelectorAll('.lk-top .fs-week i'+q+' b')].map(b=>getComputedStyle(b).backgroundColor+getComputedStyle(b).color))];const on=c('.on'),off=c(':not(.on)');return[on.length,off.length,on[0]!==off[0]]}),[1,1,true]);
    await a.click('.lk-ex');await a.waitForTimeout(300);is([await A.top(),first],['ex',"go('ex',{id:'s_dumbbell_bench_press'})"]);
    await a.evaluate(()=>navBack());await a.waitForTimeout(200);is(await A.top(),'prog')});
  await t('one screen asks how every plan is run: its name, own weeks and RIR, and save for later without starting it',async()=>{
    await A.tap("startProgram('ul4')");is(await A.top(),'run');
    await a.fill('#run_name','Мій тиждень');await A.tap('RUN.tune=');await a.fill('#run_weeks','6');await a.press('#run_weeks','Tab');await a.waitForTimeout(100);
    ok(/Тижнів: 6 \+ 1/.test(await a.evaluate(()=>document.querySelector('#run_msub').textContent)),'the row does not follow the weeks');
    const n=await a.evaluate(()=>ST.mesos.length);await a.click('#runlater');await a.waitForTimeout(300);
    const m=await a.evaluate(()=>{const m=ST.mesos[ST.mesos.length-1];return{n:ST.mesos.length,name:m.name,weeks:m.weeks,active:!!m.active}});
    is(m,{n:n+1,name:'Мій тиждень',weeks:6,active:false})});
  await t('myo-reps are off until they are tapped: the plan starts as it stands; tapped, only one-joint sets of 8 or more get them',async()=>{
    const run=async on=>{await a.evaluate(()=>{ST.draft=null;NAV=[];go('lib');libPick('ul4');startProgram('ul4')});const was=await a.evaluate(()=>JSON.stringify(RUN.days.map(d=>d.slots)));
      if(on)await A.tap("lkFlip('myo')");await a.click('#rungo');await a.waitForTimeout(300);if(await a.$('#scrim button'))await a.evaluate(()=>closeSheet());
      return a.evaluate(w=>{const m=ST.mesos.find(x=>x.active),S=[].concat(...m.days.map(d=>d.slots)),T=S.filter(s=>s.tech&&s.tech.kind==='myo'),W=[].concat(...JSON.parse(w)),k=s=>[s.exId,(s.ws||[s.sets])[0],s.repLow,s.repHigh].join();
        return{tpl:m.tpl,same:S.map(k).join('|')===W.map(k).join('|'),myo:T.length,wrong:T.filter(s=>exById(s.exId).t!=='isolation'||s.repLow<8).length}},was)};
    is(await run(false),{tpl:'ul4',same:true,myo:0,wrong:0});const y=await run(true);ok(y.myo>0,'no myo-reps at all');is([y.same,y.wrong],[true,0])});

  await t('own plan of three days: all three are on it, the day buttons stand clear of the head, which carries no figure, priority muscles are one row',async()=>{
    await a.evaluate(()=>{ST.planDraft=null;MB=null;NAV=[];go('lib');openBuilder({name:'Мій план',days:[0,1,2].map(i=>({name:'День '+(i+1),slots:[{exId:'s_bench_press',sets:3,repLow:5,repHigh:10}]})),kind:'custom'});window.scrollTo(0,0)});
    const r=await a.evaluate(()=>{const b=s=>document.querySelector(s).getBoundingClientRect(),d=b('.lk-days'),c=b('.lk-ed');
      return{days:document.querySelectorAll('.lk-day input[aria-label][value^="День"]').length,on:[...document.querySelectorAll('.lk-days [aria-pressed="true"]')].map(x=>x.textContent).join(),fig:document.querySelectorAll('.lk-ed .fs-fig,.lk-dh .fs-fig').length,below:d.top>=c.bottom,
        prio:[...document.querySelectorAll('.lk-row')].filter(x=>/planPrio/.test(x.getAttribute('onclick'))).length}});
    is(r,{days:3,on:'3',fig:0,below:true,prio:1})});
  await t('a plan half built is kept when Back is tapped and when the app is closed',async()=>{
    await a.fill('#mb_name','Руки вдома');await a.evaluate(()=>MB.days[2].slots.push({exId:'s_barbell_curl',sets:4,repLow:8,repHigh:12}));
    await a.click('.fs-back');await a.waitForTimeout(250);is(await A.top(),'lib');await A.reload();
    is(await a.evaluate(()=>[ST.planDraft.mb.name,ST.planDraft.mb.days.map(d=>d.slots.length)]),['Руки вдома',[1,1,2]])});

  /* What the four questions and the editor gave for these answers before the sheet went (commit 3e5dc4c98, tapped in it):
     name, plain, kind, weeks, RIR, days with their sets by week, the deload and the reps, and the goal after. */
  const DAY=(n,x)=>['День '+n,x], BENCH='s_bench_press ',SQ='s_back_squat ',LAT='s_lat_pulldown ',CURL='s_barbell_curl ',W='3,3,3,3,3,3 1 ',R=[3,3,2,2,1,0];
  for(const [run,name,goal,per,want] of [
    ['meso','','',3,['Мій план',false,'custom',6,R,[DAY(1,BENCH+W+'5 10'),DAY(2,SQ+W+'5 10'),DAY(3,LAT+W+'8 12')],'bulk']],
    ['meso','Руки','bulk',4,['Руки',false,'custom',6,R,[DAY(1,BENCH+W+'5 10'),DAY(2,SQ+W+'5 10'),DAY(3,LAT+W+'8 12'),DAY(4,CURL+W+'10 20')],'bulk']],
    ['plain','Дім','maintain',2,['Дім',true,'custom',1,[2],[DAY(1,BENCH+'3 1 5 10'),DAY(2,SQ+'3 1 5 10')],'maintain']]])
    await t('«Зібрати з нуля» opens the editor itself, and '+[run,name||'no name',goal||'goal as it is',per+' days'].join(', ')+' still give the plan the four questions gave',async()=>{
      await a.evaluate(()=>{ST.draft=null;ST.planDraft=null;MB=null;NAV=[{screen:'lib',params:{}}];render()});
      await A.tap('mbQuick()');is([await A.top(),await a.evaluate(()=>!!document.querySelector('#scrim .sheet'))],['mesoNew',false]);
      is(await a.evaluate(()=>MB.days.length),3,'three days to start with');
      if(name)await a.fill('#mb_name',name);if(per!==3)await A.tap('mbDays('+per+')');
      if(goal){await A.tap('mbGoalSheet()');await A.tap("mbGoal('"+goal+"')");await a.waitForTimeout(300);if(await a.$('#goalcf'))await A.tap('goalDo()');await a.waitForTimeout(300)}
      await a.evaluate(()=>MB.days.forEach((d,i)=>mbAdd(i,['s_bench_press','s_back_squat','s_lat_pulldown','s_barbell_curl'][i])));
      await A.tap('mbNext()');if(run==='plain')await A.tap("lkFlip('reg')");await a.click('#rungo');await a.waitForTimeout(300);
      is(await a.evaluate(()=>{const m=ST.mesos.find(x=>x.active);return[m.name,!!m.plain,m.kind,m.weeks,m.rirs,m.days.map(d=>[d.name,d.slots.map(s=>[s.exId,s.ws.join(),s.dl,s.repLow,s.repHigh].join(' ')).join('|')]),ST.profile.goal]}),want)});
  await t('a plan half built was written over by one tap on «Зібрати з нуля»',async()=>{
    await a.evaluate(()=>{MB=null;NAV=[{screen:'lib',params:{}}];openBuilder({name:'Руки',days:[{name:'А',slots:[{exId:'s_barbell_curl',sets:3,repLow:8,repHigh:12}]}],kind:'custom'});MB=null;NAV=[{screen:'lib',params:{}}];render()});
    await A.tap('mbQuick()');is(await a.evaluate(()=>ST.planDraft.mb.name),'Руки');
    await A.tap('closeSheet();mbResume()');is(await a.evaluate(()=>[NAV[NAV.length-1].screen,MB.name,MB.days[0].slots.length]),['mesoNew','Руки',1]);
    await a.click('.fs-back');await a.waitForTimeout(300);await A.tap('mbQuick()');await A.tap('mbFresh()');
    is(await a.evaluate(()=>[NAV[NAV.length-1].screen,MB.name,MB.days.map(d=>d.slots.length)]),['mesoNew','',[0,0,0]])});

  for(const [from,js] of [['Settings and Import','NAV=[{screen:"dataio",params:{}}]'],['the program import','NAV=[{screen:"how",params:{}},{screen:"progImport",params:{}}]']])
    await t('the history opened from '+from+' is a screen, shows no figure that is not a workout, and Back returns there',async()=>{
      await a.evaluate(s=>{(0,eval)(s);render()},js);const was=await a.evaluate(()=>JSON.stringify(NAV.map(n=>n.screen)));
      await A.tap('importFilesSheet()');is(await A.top(),'histImport');
      is(await a.evaluate(()=>[!!document.querySelector('#scrim .sheet'),document.querySelectorAll('.lk .lk-n').length,document.querySelectorAll('.lk .fs-bars').length]),[false,0,0]);
      await a.click('.fs-back');await a.waitForTimeout(250);is(await a.evaluate(()=>JSON.stringify(NAV.map(n=>n.screen))),was)});
  await t('Strava is answered for under «Інший застосунок»',async()=>{
    await a.evaluate(()=>{NAV=[];importFilesSheet()});await A.tap("lkSrc('oth')");ok(/Strava напряму ще не підключається/.test(await a.evaluate(()=>document.querySelector('#scrim').textContent)));await a.evaluate(()=>closeSheet())});
  await t('on the smallest iPhone every way to train, and its own weeks opened, scroll fully clear of the buttons',async()=>{
    await a.setViewportSize({width:375,height:667});
    for(const tune of [false,true]){
      const r=await a.evaluate(async tune=>{ST.draft=null;NAV=[];go('lib');libPick('ul4');startProgram('ul4');RUN.tune=tune;render();const bad=[],out=[...document.querySelectorAll('#view .fs-sw,#runtune,#view .lk-vol,#view .lk-vol input')];
        for(const e of out){const seen=()=>{const b=e.getBoundingClientRect(),f=document.querySelector('.lk-foot').getBoundingClientRect();return b.bottom<=f.top};window.scrollTo(0,1e6);await new Promise(r=>setTimeout(r,60));if(!seen())bad.push(e.id||e.className)}
        return{n:out.length,bad}},tune);
      is(r,{n:tune?8:4,bad:[]},tune?'weeks open':'weeks closed')}
    await a.setViewportSize({width:390,height:844})});
  await t('no page error outside the first run',()=>ok(A.clean(),A.errors.join(' ; ')));
  await A.close();

  /* ---------- the first run ---------- */
  const B=await open({onboarded:false,state:"ST.onboard=Object.assign(ST.onboard||{},{at:'welcome'});"}), b=B.page;
  await t('the history after a Hevy export says the 202 workouts that are in it and their first and last day',async()=>{
    await b.evaluate(()=>{NAV=[];obnGo('import')});await b.setInputFiles('#imp_f',HEVY);
    await b.waitForSelector('#scrim button[onclick="importGo()"]',{timeout:20000});await b.click('#scrim button[onclick="importGo()"]');
    await b.waitForFunction(()=>ST.sessions.length>0,null,{timeout:20000});await b.waitForTimeout(500);
    await b.evaluate(()=>{closeSheet();NAV=[];render()});
    const r=await b.evaluate(()=>[document.querySelector('.lk-n').textContent,onboard().at,document.querySelector('.lk-hero').textContent]);is(r.slice(0,2),['202','import']);
    ok(/14 квіт\. 25\s*–\s*26 квіт\. 26/.test(r[2]),r[2])});
  const C=await open({onboarded:false,state:"ST.onboard=Object.assign(ST.onboard||{},{at:'welcome'});"}), c=C.page;
  await t('the first run, «Ще точніше» answered: the same plan as the old form, opened in the editor and started',async()=>{
    await c.evaluate(()=>[...document.querySelectorAll('.fs-quiet button')].find(x=>/'goal'/.test(x.getAttribute('onclick'))).click());
    await c.click('.fs-goal.g-muscle');await c.waitForTimeout(250);
    for(const js of [',4)',"'big'"]){await c.evaluate(js=>[...document.querySelectorAll('.fs-row')].find(x=>x.getAttribute('onclick').indexOf(js)>=0).click(),js);await c.waitForTimeout(250)}
    is(await c.evaluate(()=>onboard().at),'exact');
    is(await c.evaluate(()=>{const s=draftState();return[s.goal,s.days]}),['bulk',4],'what was told already is not asked again');
    await C.tap("draftMin('60')").catch(()=>0);await C.tap("draftLevel('mid')");await C.tap("draftPrio('biceps')");await C.reload();
    is([await c.evaluate(()=>onboard().at),await C.in()],['exact','bulk 4 60 mid biceps'],'closed and reopened on the same step');
    await C.tap('draftMake()');is(await C.res(),FORM['bulk 4 60 mid biceps']);
    await C.tap('draftOpen()');is(await C.top(),'mesoNew');await C.tap('mbNext()');is(await C.top(),'run');await c.click('#rungo');await c.waitForTimeout(400);
    is(await c.evaluate(()=>{const m=ST.mesos.find(x=>x.active);return[!!onboardStep(),m.days.map(d=>d.slots.map(s=>[s.exId,(s.ws||[s.sets])[0],s.repLow,s.repHigh].join(' ')).join('|'))]}),[false,FORM['bulk 4 60 mid biceps']])});
  const D=await open({onboarded:false,state:"ST.onboard=Object.assign(ST.onboard||{},{at:'welcome'});"}), d=D.page;
  await t('the goal asked from «Усі програми» goes back to it, where it was left',async()=>{
    await d.evaluate(()=>{NAV=[];go('lib');window.scrollTo(0,30)});await D.tap('lkPlan()');is(await d.evaluate(()=>[NAV.length,onboard().at]),[0,'goal']);
    await d.click('.fs-back');await d.waitForTimeout(250);is(await d.evaluate(()=>[NAV.length&&NAV[NAV.length-1].screen,onboard().at,window.scrollY]),['lib','welcome',30]);
    is(await d.evaluate(()=>document.querySelectorAll('.lk [onclick="mbQuick()"]').length),0,'from scratch stands on the import screen, once')});
  await t('no page error in the first run',()=>ok(B.clean()&&C.clean()&&D.clean(),B.errors.concat(C.errors,D.errors).join(' ; ')));
  await B.close();await C.close();await D.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+(e.stack||e.message));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
