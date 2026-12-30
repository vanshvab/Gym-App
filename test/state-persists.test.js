/* OVERHUMAN — nothing the lifter chooses is allowed to come back undone.

   Ivan chose his cut's rate three times in one day. The app saved it every
   time; the card kept asking. The rate was cleared with `delete`, and a
   deleted field cannot travel between devices — the merge reads it straight
   back off whichever copy still has it. So the choice was stored as the
   ABSENCE of a field, and an absence always loses.

   This file is the standing claim he asked for, made screen by screen:
   change a control the way the screen's own button changes it, reload the
   app so it comes back off storage, and the value is still there. Not a
   model of the app — the real functions behind the real buttons, in a real
   browser, through a real reload.

   Boots through test/probe.js, which refuses to measure until the language,
   the screen and the seeded state are each verified.

   The rule it defends, also in CLAUDE.md: a choice is stored as a VALUE,
   never as a missing field, and it carries `at` when two devices could
   disagree about it. */
const {boot,SIGNBACK}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))
  throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* Each row: what the lifter touched, the screen's own code for touching it,
   and what must still be true after the app has been closed and reopened.
   `do` is the screen's own code for the change; `read` is the one expression
   that is compared before and after the reload. A row whose `read` is empty
   on both sides fails rather than passes: a control nobody set proves
   nothing. */
/* Order matters in one place only: what the profile says feeds the targets,
   so it is answered before the targets are read. Everything else is
   independent. */
/* The snow days of the watch fixture the domain tests read: two seasons, so the
   season switch on Ski & snowboard has somewhere to go. */
const SNOW=JSON.parse(require('fs').readFileSync(require('path').join(__dirname,'fixtures','made','garmin.json'),'utf8'))
  .acts.filter(a=>a.type==='snowboard'||a.type==='ski');
const CONTROLS=[
  /* the pace of a race over its climbs (ui/screen-race-pace.js): a faster second half, tapped on the race's own pace page */
  {name:'the pace of a race: a faster second half',
   do:"{const r=calPut({date:addDays(today(),30),sport:'run',kind:'race',dist:10});calSet(r.id,{course:{name:'',km:10,step:.1,alt:Array.from({length:101},(_,i)=>100+i%10),up:90,down:81}});NAV=[{screen:'racePace',params:{id:r.id}}];render();[...document.querySelectorAll('#view .k-chip')].find(b=>b.getAttribute('onclick').indexOf(\"rpcSplit('neg'\")===0).click()}",
   read:"calList().filter(x=>x.kind==='race'&&rpCourseOf(x)&&x.dist===10).map(x=>rpRun(rpCourseOf(x),{sec:3000,km:10,split:x.pace.split}).pieces[0].f/rpGap(rpPieces(rpCourseOf(x),10)[0].g))",
   also:x=>{is(x.length,1);if(Math.abs(x[0]-1.01)>1e-9)throw new Error('the first half is not 1 % slower: '+x[0])}},
  /* the voice coach (ui/voice-coach.js): its sheet before a ride, a split every 10 km, the heart rate not said */
  {name:'the voice coach of a ride: every 10 km, without the heart rate',
   do:"ST.settings.sportRun='';voiceSheet('ride');document.querySelector('#seg-vc_every button:nth-of-type(3)').click();[...document.querySelectorAll('#vc_sheet [role=switch]')].find(b=>/,.hr.\\)/.test(b.getAttribute('onclick'))).click();closeSheet()",
   read:"({e:vcEvery('ride'),hr:vcSays('hr'),on:voiceOn()})",
   also:x=>is(x,{e:10000,hr:false,on:true})},
  /* showing the people picked where I am (ui/live-share.js): switched on, after the wording's yes */
  {name:'show where I am, switched on for the next workouts',
   do:"CL().consent=Object.assign({},CL().consent||{},{live:{granted:true,at:Date.now(),v:'1'}});NAV=[{screen:'liveSet',params:{}}];render();document.querySelector('#view .swrow').click()",
   read:"viewOf('live.on','0')",also:x=>is(x,'1')},
  /* the sports picked on the first screen of a first run (ui/screen-onboard-sports.js), before Next makes them the profile's */
  {name:'the sports picked on the first launch: running, then ski and snowboard',
   do:"const o=JSON.stringify(ST.onboard);ST.onboard.done=false;ST.onboard.at='sports';viewSet('start.sports','');NAV=[];render();document.querySelector('#view .fsp-card[data-k=run]').click();document.querySelector('#view .fsp-card[data-k=snow]').click();ST.onboard=JSON.parse(o);render()",
   read:"fspPicks()",also:x=>is(x,['run','snow'])},
  /* the race time forecast (ui/screen-race-time.js): the sport, a distance of it and open water, tapped on its own chips */
  {name:'the race forecast: a ride chosen, then 90 km',
   do:"NAV=[];go('raceTime',{});[...document.querySelectorAll('#view .k-chip')].find(b=>b.getAttribute('onclick').indexOf(\"rtcSportSet('bike'\")===0).click();[...document.querySelectorAll('#view .k-chip')].find(b=>b.getAttribute('onclick').indexOf(\"('90'\")>0).click()",
   read:"({s:viewOf('rtime.sport',''),k:viewOf('rtime.km.bike',''),g:[rtcSport(),rtcKm('bike')]})",
   also:x=>is(x.g,['bike',90],'the forecast did not read the stored sport and distance')},
  {name:'the race forecast: a swim in open water',
   do:"NAV=[];go('raceTime',{sport:'swim'});[...document.querySelectorAll('#view .k-chip')].find(b=>b.getAttribute('onclick').indexOf(\"rtcOpenSet('open'\")===0).click()",
   read:"({v:viewOf('rtime.open',''),g:rtcOpen()})",
   also:x=>is(x.g,true,'the forecast did not read open water back')},
  /* the figures of a running workout (ui/play-tiles.js), tapped on their own screen before a ride */
  {name:'the tiles of a ride: a ready set, the first tile the heart rate, the screen dims, no GPS, no pause by itself, laps of 5 km',
   do:"GPS_OPEN=true;ST.settings.sportRun='';NAV=[{screen:'pset',params:{k:'ride'}}];render();let q=s=>document.querySelector('#view '+s);q('[data-set=\"hills\"]').click();q('[data-scr=\"dim\"]').click();gpsCan()&&gpsSet('0');q('[onclick*=\"pltAuto\"]').click();q('[data-v=\"5\"]').click();pltEdit('ride');q('#plt_0').click();[...document.querySelectorAll('#view .plt-gs .k-chip')].find(b=>b.getAttribute('onclick').includes('hr')).click();q('[data-fid=\"hr\"]').click()",
   read:"(GPS_OPEN=true,{l:plfLayout('ride').ids,own:plfLayout('ride').own,scr:plfScreen('ride'),gps:gpsWanted(),auto:pltAutoOn('ride'),km:pltLapKm('ride')})",
   also:x=>{is([x.l[0],x.own,x.scr,x.gps,x.auto,x.km],['hr',true,'dim',false,false,5])}},
  /* the pool kit (ui/swim-drills.js), two switches turned on their sheet */
  {name:'fins and a pull buoy in the pool kit',do:"swdKitSheet();document.querySelector('#swk_fins').click();document.querySelector('#swk_buoy').click()",read:"swdKit()",also:x=>is(x,['buoy','fins'])},
  /* the length of the pool (ui/swim-play.js), tapped before a swim */
  {name:'a pool of 50 m',do:"ST.settings.sportRun='';NAV=[{screen:'cready',params:{mode:'swim',k:'pool'}}];render();document.querySelector('#view [data-pool=\"50\"]').click()",read:"swimPool()",also:x=>is(x,50)},
  /* the programme library (ui/screen-store.js): the sport tapped on its switch, then a goal of that sport */
  {name:'the programme library on running, its plans with no race',do:"NAV=[{screen:'store',params:{}}];render();document.querySelector('.k-segbar [data-v=run]').click();document.querySelector('#st_filt [data-v=fit]').click()",
   read:"[storeSport({}),storeGoal()]",also:x=>is(x,['run','fit'])},
  {name:'the programme library at most three days a week and ten weeks, moved on its sliders',do:"NAV=[{screen:'store',params:{}}];render();for(const [id,v] of [['st_days',3],['st_wks',10]]){const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('change'))}",
   read:"[storeDays(),storeWks()]",also:x=>is(x,[3,10])},
  /* a trainer and the sensors (ui/trainer.js): three devices known, the choices tapped on their own screen */
  {name:'the sensors: watts taken from the trainer, a 32 mm tyre, the trainer not led by the workout',
   do:"viewSet('trn.web','1');TRNWEB={pick:true,state:async()=>'on',watch(){},scan:async()=>{},stop:async()=>{},connect:async()=>[],close:async()=>{},write:async()=>{},settings(){}};trnKnownSet([{id:'a',name:'T',kinds:['ftms']},{id:'b',name:'P',kinds:['power']}]);TRNM.dev={};TRNM.bt='on';TRNM.wheel=true;NAV=[{screen:'trn'}];render();const tap=s=>document.querySelector('#view '+s).click();tap('.k-chip[onclick*=\"_w(\\'ftms\"]');tap('.k-chip[onclick*=\"trnTyre(\\'32\"]');tap('[role=switch]');viewSet('trn.web','');TRNWEB=null;trnKnownSet([]);TRNM.dev={};TRNM.wheel=false;TRNM.bt='';NAV=[]",
   read:"({w:trnPick().w,first:trnOrder('w',trnPick())[0],tyre:TRN_WHEEL[viewOf('trn.tyre',28)],erg:viewOf('trn.erg','1')})",
   also:x=>is(x,{w:'ftms',first:'ftms',tyre:2.155,erg:'0'})},
  /* the year plan (ui/screen-year.js): a period of 6 weeks added to the suggestion, then the plan made */
  {name:'the year plan, a period of 6 weeks added and the plan made',
   do:"TAB='food';NAV=[{screen:'strategy',params:{}}];render();yearPlanOpen();yearPer('');const w=document.querySelector('#yp_weeks');w.value='6';w.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('.yp .k-bar .k-btn').click();document.querySelector('.yp .k-bar .k-btn').click()",
   read:"({st:ST.food.year.st,l:ST.food.year.list.map(p=>[p.kind,p.weeks,p.a]),on:!!yearOn()})",
   also:x=>{is([x.st,x.on],['on',true]);is(x.l[x.l.length-1][1],6,'the added period:')}},
  {name:'the food reading mode, Professional ticked on Settings › Nutrition › Reading of the days (Ivan, 21 Dec: «Да, підходить тоді.»)',
   do:"setSheet();go('setFood');document.querySelector('#p_fmode').click();document.querySelector('#view .st-ck[onclick*=\"pro\"]').click()",
   read:"({m:ST.settings.foodMode,at:ST.settings.foodModeAt>0,r:foodMode()})",
   also:x=>is(x.r,'pro','the getter did not read the stored mode')},
  /* Settings as iPhone sections (Ivan, 21 Dec: «Тема варіант 2… от це подобається», «Да, підходить тоді.»): each
     answer ticked or stepped on its own screen, the way the person reaches it. */
  /* a program's page (ui/plan-view.js): an exercise opened to show its sets stays open */
  {name:'an exercise opened on its program page',
   do:"TAB='train';const m=ST.mesos.find(x=>x.active)||ST.mesos[0];planViewOpen(m.id);document.querySelector('.plxe[data-slot=\"0.0\"] .plx-hb').click()",
   read:"(function(){const m=ST.mesos.find(x=>x.active)||ST.mesos[0];return{o:plvOpenSet(m.id)}})()",
   also:x=>is(x.o,['0.0'],'the getter did not read the opened exercise back')},
  {name:'the effort scale, RPE ticked on Settings › Training › Effort',
   do:"setSheet();go('setTrain');document.querySelector('#p_eff').click();document.querySelector('#view .st-ck[onclick*=\"rpe\"]').click()",
   read:"({e:ST.settings.effort,s:effortScale()})",
   also:x=>is(x,{e:'rpe',s:'rpe'},'the tick did not store RPE, or the getter ignored it')},
  {name:'rest between sets, one step up from 2:30 on Settings › Training › Rest',
   do:"ST.settings.rest=150;save();setSheet();go('setTrain');document.querySelector('#p_rest').click();document.querySelector('#view .st-step .istep button:last-of-type').click()",
   read:"({r:ST.settings.rest})",
   also:x=>is(x.r,165,'2:30 and one 15-second step is 2:45 = 165 s')},
  /* the cycle's own switch (28 Dec, option B): Settings › Health & cycle › Pregnancy, on and then off again. Off is her
     answer, a value in the cycle records, and must be there after a reload (a missing field would let a file's mark back).
     This table shares one state, and "on" holds every phase at maintenance, which the rows of the phase below could not
     survive: so the food state is put back here, and "on" with its hold has its own real reload in test/pregnancy-screen.test.js.
     Before the row that answers "No cycle", which is the answer that row leaves. */
  {name:'"Pregnancy" switched on and off again on Settings › Health & cycle',
   do:"const keep=JSON.stringify(ST.food),goal=ST.profile.goal;setCycle(true);setSheet();go('setHealth');document.querySelector('#view [data-cycle=\"pg\"]').click();const on=pregNow();document.querySelector('#view [data-cycle=\"pg\"]').click();ST.food=JSON.parse(keep);ST.profile.goal=goal;ST.__pgWasOn=on;save()",
   read:"({was:ST.__pgWasOn,pg:PRIV.pg?{on:PRIV.pg.on,day:PRIV.pg.since===today()}:null,held:pregNow()})",
   also:x=>is(x,{was:true,pg:{on:false,day:true},held:false},'her "off" was not kept as a value')},
  {name:'the cycle answered No cycle on Settings › Health & cycle',
   do:"ST.profile.sex='f';save();setSheet();go('setHealth');document.querySelectorAll('#view .st-ck')[1].click()",
   read:"({a:!!cycleAsked(),h:!!hasCycle()})",
   also:x=>is(x,{a:true,h:false},'the answer was not kept as asked and no cycle')},
  {name:'Sunday ticked as a training day on My day › Days',
   do:"NAV=[{screen:'day',params:{}}];render();document.querySelector('#day_wd').click();const b=()=>document.querySelector(\"#view .st-ck[onclick=\\\"dayWdS(6)\\\"]\");b().click();if(b().getAttribute('aria-pressed')!=='true')b().click()",
   read:"({d:ST.profile.day.train.days.indexOf(6)>=0,at:!!ST.profile.day.at})",
   also:x=>is(x,{d:true,at:true},'Sunday was not kept as a training day')},
  /* Food › Analytics, a tile opened (ui/screen-food-an.js, Ivan 22 Dec): how far back each chart looks, tapped on its switch.
     First, because the check-in row below empties the weigh-ins for every row after it, and without them there is no
     chart and so no switch to press. */
  {name:'Food: the weight trend set to 90 days, and the pace to 4 weeks',
   do:"TAB='food';NAV=[];render();go('foodAn',{k:'trend'});document.querySelectorAll('#seg-foodan [role=tab]')[1].click();NAV=[];go('foodAn',{k:'goal'});document.querySelectorAll('#seg-foodan [role=tab]')[0].click()",
   read:"({t:viewOf('foodan.trend',''),g:viewOf('foodan.goal',''),r:[anPer('trend'),anPer('goal')]})",
   also:x=>is(x,{t:'90',g:'4',r:[90,4]},'the periods were not kept')},
  {name:'Food: expenditure and the energy balance set to 14 and 90 days',
   do:"anPerSet('exp','14');anPerSet('bal','90')",
   read:"[anPer('exp'),anPer('bal')]",
   also:x=>is(x,[14,90],'the periods were not kept')},
  {name:'the first run\'s place, program, days, minutes and its two ticks (22 Dec, Ivan\'s A2)',
   do:"fsPlaceSet('home');fsStep('bw3',5);fsTime(45);fsFlip('meso');fsFlip('myo')",
   read:"({p:fsPlace(),id:fsCur(),n:fsPer('bw3'),m:fsMin(),meso:fsMeso(),myo:fsMyo()})",
   also:x=>is(x,{p:'home',id:'bw3',n:5,m:45,meso:false,myo:true},'the getters did not read the stored choices')},
  {name:'the weight, put off in the check-in (Ivan, 22 Dec: every item can be skipped)',
   do:"ST.profile.bw=[];go('checkin');document.querySelector('[data-ck=\"weight\"] .k-btn.ghost').click()",
   read:"({v:ST.settings.ckSkipW,due:ckItems()[0].due,skipped:ckItems()[0].skipped})",
   also:x=>is([x.due,x.skipped],[false,true],'the check-in does not read the stored skip')},
  {name:'the order of the basic foods groups, Vegetables moved to the front (Ivan, 22 Dec: «налаштувати сама собі послідовність»)',
   do:"NAV=[];setTab('food');render();addFoodSheet();const ids=[...document.querySelectorAll('.bzg[data-k]')].map(x=>x.dataset.k);ids.splice(ids.indexOf('veg'),1);ids.unshift('veg');bzMoved(ids);NAV=[];render()",
   read:"({s:ST.settings.basicOrder&&ST.settings.basicOrder[0],g:basicOrder()[0]})",
   also:x=>is(x,{s:'veg',g:'veg'},'the strip does not read the stored order')},
  {name:'My dishes opened on Add food (Ivan, 22 Dec: «прям по кліку лише»)',
   do:"const r=FOOD_BASE.find(x=>x.base==='rice-w-r');ST.food.custom=[Object.assign(recipeFood({name:'Bowl',items:[{name:r.en,g:100,per:r.per}],cookedG:0,servings:1}),{id:'dishx1',at:1})].concat(ST.food.custom||[]);save();"+
      "NAV=[];setTab('food');render();addFoodSheet();document.querySelector('.dishx .dfxhead').click();NAV=[];render()",
   read:"dishOpened()",
   also:x=>is(x,true,'the getter did not read the stored choice')},
  {name:'the language spoken to the food diary',
   do:"NAV=[{screen:'say',params:{}}];render();sayLangSheet();document.querySelectorAll('#scrim .k-row')[2].click();NAV=[];render()",
   read:"sayLang()",
   also:x=>is(x,'no','the getter did not read the stored language')},
  {name:'how many sentences have been said, and where the examples go on from',
   do:"viewSet('say.used',2);NAV=[{screen:'say',params:{}}];render();SAY.v=true;sayText('100 g rice');sayAdd();SAYTIP={i:2,last:0,timer:0};sayTipStop();NAV=[];render()",
   read:"[viewOf('say.used',0),viewOf('say.tip',0),sayTipsOn()]",
   also:x=>is(x,[3,3,false],'the getters did not read the stored count')},
  {name:'the run of drinks chosen on Add food (Ivan, 22 Dec: «напої треба якось його згрупувати»)',
   do:"viewSet('food.basics','drinks');NAV=[];setTab('food');render();addFoodSheet();document.querySelector('#bzr [data-r=\"tea\"]').click();NAV=[];render()",
   read:"basicRun()",
   also:x=>is(x,'tea','the getter did not read the stored run')},
  {name:'the group of basic foods chosen on Add food (Ivan, 22 Dec: «вони повинні розбитись за категоріями»)',
   do:"NAV=[];setTab('food');render();addFoodSheet();document.querySelector('.bzg[data-g=\"dairy\"]').click();NAV=[];render()",
   read:"basicGroup()",
   also:x=>is(x,'dairy','the getter did not read the stored group')},
  {name:'a calorie target typed by hand in Food > Targets by hand (P0, 14 Dec: it did not stick)',
   do:"goalsSheet();document.querySelector('#g_k').value='1500';saveGoals()",
   read:"({k:ST.food.goals.kcal,s:dietStyle(),d:dayTargets(today()).kcal})",
   also:x=>{is(x.k,1500,'the stored target');is(x.s,'manual','the target is hers');is(x.d,1500,'the day shows it')}},
  {name:'who sees your workouts, Only people I approve chosen in Settings > Access and privacy (Ivan, 15 Dec: «Ці ок»)',
   do:"CL().token='t';CL().user={handle:'ivan',name:'Ivan'};setSheet();go('access');document.querySelector('#view [onclick=\"visSheet(false)\"]').click();document.querySelectorAll('#scrim .visopt')[1].click();"+SIGNBACK+"closeSheet()",
   read:"({v:visOf(),at:ST.settings.feedVis.at>0})",
   also:x=>is(x,{v:'approve',at:true},'the getter did not read the stored choice')},
  {name:'what others see (Ivan, 27 Dec): the online eye closed and strangers let in, tapped on the screen',
   do:"CL().token='t';CL().user={handle:'ivan',name:'Ivan'};go('profVis');document.querySelector('#view .pv-tg[data-eye=online]').click();document.querySelector('#pv_str').click();"+SIGNBACK,
   read:"({eye:pvEye('online'),other:pvEye('photo'),str:pvStrangers(),on:pvOn(),at:pvRec().at>0})",
   also:x=>is(x,{eye:false,other:true,str:true,on:true,at:true})},
  {name:'the description and the pronouns, typed and saved',
   do:"CL().token='t';CL().user={handle:'ivan',name:'Ivan'};go('profVis');go('profAbout');$('#pa_bio').value='Barbell and dogs';paPick('own');$('#pa_own').value='xe/xem';paSave();"+SIGNBACK,
   read:"({b:pvWords('bio'),p:pvWords('pron')})",
   also:x=>is(x,{b:'Barbell and dogs',p:'~xe/xem'})},
  {name:'one AI feature, Exercise swap, switched off on its own in Settings > Access and privacy > AI (Ivan, 20 Dec: «доступи до AI мають бути… категорії, підкатегорії»)',
   do:"go('accDet',{k:'swap'});document.querySelector('.swrow[onclick^=\"accFeatS\"]').click()",
   read:"({on:aiFeatOn('swap'),rec:ST.settings.aiFeat.swap.on,at:ST.settings.aiFeat.swap.at>0,other:aiFeatOn('explain')})",
   also:x=>is([x.on,x.rec,x.at,x.other],[false,false,true,true],'swap off, stored as a stamped false, the getter reading it, and the other features untouched')},
  {name:'shared patterns answered yes in Settings > Access and privacy, a stamped decision',
   do:"go('accDet',{k:'research'});document.querySelector('.swrow[onclick^=\"accResearchS\"]').click()",
   read:"({on:researchOn(),v:ST.settings.research.v,at:ST.settings.research.at>0})",
   also:x=>is(x,{on:true,v:'yes',at:true},'the getter did not read the stored yes')},
  {name:'automatic warm-up sets switched off in the profile',
   do:"setAutoWarmS('0')",
   read:"ST.settings.autoWarm"},
  {name:'warm-up and cool-down blocks answered No from their row in Settings › Training (Ivan, 15 Dec: asked once)',
   do:"setSheet();go('setTrain');document.querySelector('#p_wc').click();document.querySelector('#wcno').click()",
   read:"({v:ST.settings.warmCool,c:wcChoice()})",
   also:x=>{is(x.v,false,'the no is stored as false, not as a missing field');is(x.c,false,'the getter did not read the stored answer')}},
  {name:'sex picked on Profile: its row opens a short choice, Male tapped, Save, confirmed (Ivan, 20 Dec: variant C)',
   do:"ST.profile.sex=null;save();idSheet();document.querySelector('#p_sx').click();[...document.querySelectorAll('#scrim .menu button')][0].click();"+
      "if(document.querySelector('#p_sx').dataset.v!=='m')throw new Error('the pick did not wait on the row');saveProfile();sexSave()",
   read:"ST.profile.sex",
   also:x=>is(x,'m','the sex chosen is not the one stored')},
  {name:'the bar of your gym, picked on its chip in the plates sheet',
   do:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));render();plateSheet(0,'gym');document.querySelector('#platebar .k-chip:nth-child(2)').click()",
   read:"ST.profile.gym.bar"},
  {name:'a plate your gym does not have, tapped off in the plates sheet',
   do:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));render();plateSheet(0,'gym');document.querySelector('#platehave .k-chip.on').click()",
   read:"JSON.stringify(ST.profile.gym.plates)"},

  {name:'the minutes a library program is fitted to, tapped on its pill on the program screen',
   do:"TAB='prog';NAV=[{screen:'prog',params:{id:'ul4'}}];render();progMin(45)",
   read:"viewOf('libMin',0)",
   also:x=>is(x,45,'the getter did not read the stored minutes')},

  {name:'"make it permanent" answered No after the third identical swap of a slot (swap sheet)',
   do:"swapNote('s_overhead_press','s_seated_dumbbell_press');swapNote('s_overhead_press','s_seated_dumbbell_press');swapNote('s_overhead_press','s_seated_dumbbell_press');swapAnswer('s_overhead_press',false)",
   read:"ST.profile.swapRun&&ST.profile.swapRun['s_overhead_press']&&ST.profile.swapRun['s_overhead_press'].ask",
   also:x=>is(x,'no','a refusal is a value and must come back as one')},

  {name:'a note typed on an exercise in the running workout, kept with the exercise',
   do:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));render();editNote(1);const n=document.querySelector('#nt');n.value='Seat 4, wide grip';n.dispatchEvent(new Event('input',{bubbles:true}));window.__nid=ST.draft.entries[1].exId;ST.profile.noteTestId=window.__nid;save()",
   read:"exNoteFor(ST.profile.noteTestId,'')",
   also:x=>is(x,'Seat 4, wide grip','the note typed is not the one kept')},

  {name:'progress by exercise: the list opened with "Show all"',
   do:"TAB='prog';NAV=[];ST.settings.exProgAll=true;render();(document.querySelector('.pextog')||{click:()=>progExToggle()}).click()",
   read:"viewOf('prog.exOpen',0)",
   also:x=>is(x,1,'the opened list did not come back open: '+x)},

  {name:'progress by exercise: All instead of Current, tapped on its segment',
   do:"TAB='prog';NAV=[];render();document.querySelector('#expscope [role=tab][data-i=\"1\"]').click()",
   read:"ST.settings.exProgAll"},

  {name:'today\'s sleep, answered from the Strategy model card (feelSheet)',
   do:"feelSheet();feelSet(today(),'sleep',3)",
   read:"(privDay(today())||{}).sleep"},
  {name:'the model explainer on Strategy, put away with "Got it"',
   do:"TAB='strat';NAV=[];render();stratIntroDone()",
   read:"ST.food.modelIntro"},

  {name:'what the profile was told',
   do:"ST.profile.name='Kim';ST.profile.height=181;ST.profile.born=2001;ST.profile.sex='m';save()",
   read:"({n:ST.profile.name,h:ST.profile.height,b:ST.profile.born,s:ST.profile.sex})"},

  {name:'My day, set the way its screen sets it',
   /* Each control of Settings → My day, through the screen's own handlers:
      wake 06:45, a fifth meal added, training on Saturday too at 17:00, and
      the weekend given its own hours. */
   do:"NAV=[{screen:'day',params:{}}];render();dayTimeS('wake','06:45');dayMealAdd();dayWdS(5);dayTrainAtS('17:00');dayWeekendS('1');dayTimeS('sleep','00:30')",
   read:"({w:ST.profile.day.wk.wake,n:ST.profile.day.wk.meals.length,d:ST.profile.day.train.days.join(','),a:ST.profile.day.train.at,we:ST.profile.day.we&&ST.profile.day.we.sleep,at:!!ST.profile.day.at})"},

  {name:'the progress-photo views: pose, slider, guide, timer, camera',
   do:"bpSetPose('side');bpSetMode('slide');bpSlideSave(30);bpCamGhost('0');bpCamTimer('10');bpCamFlip()",
   read:"({p:ST.settings.bpPose,m:ST.settings.bpMode,c:ST.settings.bpCut,g:ST.settings.bpGhost,t:ST.settings.bpTimer,f:ST.settings.bpFacing})",
   also:x=>{is(x.g,false,'the guide switched off must be stored as false');is(x.c,30,'the slider did not keep its place')}},

  {name:'the AI import: consent, and a page of workouts being checked',
   /* The consent sheet's own Yes, then a real workout from a Hevy export
      (D1, 29 Mar 2026: bench 20×12 and 60×12 warm-ups, 80×6) read into the
      check screen, and one workout ticked off the way its row does it. */
   do:"piConsentYes();"+
      "const c=checkWorkoutsStructure({kind:'workouts',items:[{date:'2026-03-29',title:'D1 / CUT MESO1 W1 / Upper Heavy / RIR 3',exercises:[{raw:'Bench Press (Barbell)',name:'Bench Press (Barbell)',sets:["+
      "{w:20,unit:'kg',reps:12,type:'warmup'},{w:60,unit:'kg',reps:12,type:'warmup'},{w:80,unit:'kg',reps:6,type:'normal'}]}]}]});"+
      "piGotWorkouts({value:c.value,flags:c.flags});piWkToggle(0)",
   /* The consent itself is the next row's: it says yes the same way, then switches it off in Settings. */
   read:"({on:ST.impDraft.wdraft.items[0].on,sets:ST.impDraft.wdraft.items[0].exercises[0].sets.length,at:typeof ST.impDraft.at})",
   also:x=>{is(x.on,false,'the workout ticked off must be stored as false');is(x.sets,3);is(x.at,'number','the draft carries no `at`')}},

  {name:'reading programs with AI, switched off in Settings > Access and privacy > AI > Programs and files after it was said yes to once («program import with AI could not be turned off»; the old Privacy panel moved there, 21 Dec)',
   do:"CL().token='t';CL().user={handle:'ivan',name:'Ivan'};piConsentYes();setSheet();go('access');go('accAi');go('accDet',{k:'import'});document.querySelector('#view .swrow[onclick^=\"accFeatS\"]').click();"+SIGNBACK+"closeSheet()",
   read:"({v:ST.settings.aiImport.v,at:ST.settings.aiImport.at>0,ok:aiImportOk()})",
   also:x=>is(x,{v:false,at:true,ok:false},'the off is not stored as a dated false, or the getter ignores it')},

  {name:'the photo tips: once they have been shown in full they are folded away',
   do:"bpRulesDone()",
   read:"({seen:ST.settings.bpRulesSeen})"},

  {name:'body fat from photos: consent and the set to compare with',
   do:"bfaiAgree();bfaiSetPrev('none');bfaiSetSrc('2026-11-01')",
   read:"({on:ST.settings.bfAiOn,at:ST.settings.bfAiAt>0,v:ST.settings.bfAiPrev,s:ST.settings.bfAiSrc})"},

  {name:'the distribution radar: groups or detailed, through its own chip',
   /* The chip on the weekly report. A view the lifter chose is a choice like
      any other: it is in settings, so it is stamped and travels. */
   do:"NAV=[{screen:'weekly'}];render();radarSetMode('muscle')",
   read:"ST.settings.distMode",
   also:x=>is(x,'muscle','the radar came back on the groups view')},

  {name:'the admin people filter, Garmin chosen on its chip (the owner\'s panel, ui/screen-admin.js)',
   /* The chip tapped the way its button does it; the list itself comes from the
      server, which has nothing here, so only the choice is measured. */
   do:"NAV=[{screen:'adminPeople'}];render();document.querySelectorAll('.k-screen .k-chip')[3].click()",
   read:"({v:viewOf('admin.people',''),g:admFilter()})",
   also:x=>{is(x.v,'gm','the stored filter');is(x.g,'gm','the list came back on another filter')}},

  {name:'the exercise card\'s metric and period: Volume by month, through their own segments (audit CMP-S2: a top-level let)',
   /* the card's segments tapped the way a thumb does; read back through the card's own getters */
   do:"NAV=[];go('ex',{id:'s_bench_press'});exTabSet('stats');document.querySelector('#seg-exmetric button[data-v=\"vol\"]').click();document.querySelector('#seg-exper button[data-v=\"month\"]').click()",
   read:"({m:viewOf('ex.metric',''),p:viewOf('ex.period',''),gm:exMetric(),gp:exPer()})",
   also:x=>is(x,{m:'vol',p:'month',gm:'vol',gp:'month'},'the card came back on another metric or period')},

  {name:'the Activity card on Sport: a year',
   do:"NAV=[];TAB='train';render();document.querySelectorAll('.traincal .k-seg button')[3].click()",
   read:"({r:viewOf('act.range',''),gr:actRange()})",
   also:x=>is(x,{r:'y',gr:'y'},'the card came back on another period')},
  {name:'Sport on a computer: every sport at once, the sets of a muscle under it, the history by load',
   do:"DKS_ON=true;NAV=[];TAB='train';render();dksTab('all');dksTab2('vol');dksSortBy('load')",
   read:"({a:viewOf('desk.sport.all',''),t:viewOf('desk.sport.tab',''),s:viewOf('desk.sport.sort',''),so:dksSort().join()})",
   also:x=>is(x,{a:'y',t:'vol',s:'load-',so:'load,-1'},'the page came back on another view, list or order')},
  {name:'the program editor on a computer: the third day, every muscle, the pace open',
   do:"window.matchMedia=(f=>q=>q===DPE_MQ?{matches:true,media:q,addEventListener(){}}:f(q))(window.matchMedia.bind(window));NAV=[{screen:'mesoEdit',params:{id:ST.mesos.find(m=>m.active).id}}];TAB='train';render();document.querySelector('.dpe [data-k=d2]').click();document.querySelector('.dpe [data-k=vall]').click();document.querySelector('.dpe [data-k=pace]').click()",
   read:"(()=>{const m=ST.mesos.find(m=>m.active);DPE={};return{d:dpeS(m).d,a:viewOf('desk.prog.all',''),p:viewOf('desk.prog.pace','')}})()",
   also:x=>is(x,{d:2,a:'y',p:'y'},'the editor came back on another day or folded')},
  {name:'the summary by sport in Statistics: a year, and the gym chosen',
   do:"viewSet('stats.scope','all');NAV=[];TAB='prog';render();document.querySelectorAll('.act .k-seg button')[1].click();[].find.call(document.querySelectorAll('.acsrow'),b=>/setActSport\\('gym'/.test(b.getAttribute('onclick'))).click();viewSet('stats.scope','gym')",
   read:"({r:viewOf('act.sum',''),k:viewOf('act.sport',''),gr:actSumRange(),gk:actPick()})",
   also:x=>is(x,{r:'y',k:'gym',gr:'y',gk:'gym'},'the card came back on another period or sport')},

  {name:'the muscle distribution period: week, block or year, through its own switch',
   /* The switch on the weekly report's zone bars (ui/charts.js), tapped the
      way its button does it; read back through the card's own getter. */
   do:"NAV=[{screen:'weekly'}];render();dzSetPer('year')",
   read:"({v:viewOf('dist.period',''),g:dzPer()})",
   also:x=>{is(x.v,'year','the stored period');is(x.g,'year','the card came back on another period')}},

  {name:'the volume card: compared with the year before, kilograms, the assisting muscles added, each tapped on the sheet',
   do:"NAV=[];TAB='prog';viewSet('mus.look','radar');viewSet('vol.per','m');render();volSetSheet();document.querySelector('#seg-volvs [data-v=year]').click();document.querySelector('#seg-volmet [data-v=kg]').click();document.querySelector('#scrim .swrow[onclick^=volAssistSet]').click();closeSheet()",
   read:"({vs:volVs('m'),met:volMet(),as:volAssist(),st:[viewOf('vol.vs',''),viewOf('vol.met',''),viewOf('vol.assist',0)]})",
   also:x=>is(x,{vs:'year',met:'kg',as:true,st:['year','kg',1]},'a setting of the picture came back changed')},
  {name:'the volume card: one gym and one programme picked for the radar',
   do:"const m=ST.mesos.find(x=>x.active);ST.sessions.slice(0,2).forEach(s=>{s.gym='g2'});volSet('gym','g2');volSet('prog',m.id);closeSheet()",
   read:"({g:volGym(),p:volProg(),m:ST.mesos.find(x=>x.active).id})",
   also:x=>is([x.g,x.p],['g2',x.m],'the gym or the programme was forgotten')},
  {name:'the volume card: the person\'s own dates, set on their sheet',
   do:"NAV=[];TAB='prog';render();document.querySelector('#seg-volper [data-v=d]').click();VOLD={a:'2026-10-05',b:'2026-10-25',on:true};volDatesDraw();document.querySelector('#scrim [data-save]').click()",
   read:"({p:volPer(),d:volOwnDates(),f:volNow().from})",
   also:x=>is(x,{p:'d',d:'2026-10-05:2026-10-25',f:'2026-10-05'},'the dates were not kept')},

  {name:'the muscle volume look: columns, zones or radar, one choice for every place',
   /* The switch over the card on the weekly report, tapped the way its button
      does it; read back through both places' own getter — the pick is one
      choice, so Analytics (which opens on Zones until a pick) follows it. */
   do:"NAV=[{screen:'weekly'}];render();musLookSet('radar','weekly')",
   read:"({v:viewOf('mus.look',''),w:musLook('weekly'),p:musLook('prog')})",
   also:x=>{is(x.v,'radar','the stored look');is(x.w,'radar','the weekly report came back on another look');
     is(x.p,'radar','Analytics did not follow the pick')}},

  {name:'the recovery metric last looked at',
   /* a row of the Recovery card, tapped the way its own button does it */
   do:"recPick('hrv')", read:"ST.settings.recK", also:x=>is(x,'hrv','the Recovery card opened on another metric')},

  {name:'consent to send the plan to Garmin',
   /* the sheet's own button; the meso is the seeded one */
   do:"garminSendYes((ST.mesos[0]||{}).id,1)", read:"ST.settings.garminSendOk", also:x=>is(x,true,'the Garmin consent was asked again after a reload')},

  /* the rest timer: its own row above, stepped on Settings › Training › Rest (one field, one row) */
  {name:'meals a day',
   do:"ST.settings.meals=6;save()",
   read:"({m:ST.settings.meals})"},

  {name:'the rate of the diet phase',
   /* PH is what the sheet holds while it is open; phaseSheet() fills it from
      the state, so this fills it the same way. Typing a rate must not quietly
      reset the meals-a-day the lifter set on another screen. */
   do:"ST.profile.goal='cut';curPhase();"+
       "PH={kind:'cut',preset:'slow',weeks:'8',start:'',bf:'',meals:ST.settings.meals};phaseSave();"+
       /* another goal is named and confirmed first (Ivan, 21 Dec); no maintenance break */
       "if(GOALCF){goalPick(0);goalDo()}",
   read:"({preset:ST.food.phase.preset,fresh:!!ST.food.phase.fresh,weeks:ST.food.phase.weeks})",
   also:x=>{ok(!x.fresh,'the card still asks for a rate that was chosen');
            is(x.preset,'slow','the rate itself did not stick')}},

  {name:'a phase planned to start next Monday (Food: Phase, When)',
   /* Chosen the way the screen chooses it: the quick choice writes PH.start,
      Save turns a later start into a plan (planPhase) and the running phase stays. */
   do:"ST.profile.goal='cut';curPhase();NAV=[];phaseSheet();render();"+
       /* the meals field shows what the lifter set elsewhere; this row is about the start */
       "const m=document.querySelector('#ph_m');if(m)m.value=String(ST.settings.meals);"+
       "phaseKind('maintain');phaseStartSet(addDays(today(),((8-new Date(today()+'T00:00:00').getDay())%7)||7));phaseSave();",
   read:"({next:ST.food.phase.next?ST.food.phase.next.start:null,kind:ST.food.phase.kind,mon:addDays(today(),((8-new Date(today()+'T00:00:00').getDay())%7)||7)})",
   also:x=>{is(x.next,x.mon,'the planned start did not stick');
            is(x.kind,'cut','the running phase changed before its day')}},

  {name:'the daily targets that the rate recomputed',
   do:'',
   read:"({kcal:ST.food.goals.kcal,p:ST.food.goals.p})"},

  {name:'a dish saved from two foods, 750 g cooked in 3 servings',
   do:"const r=FOOD_BASE.find(x=>x.base==='rice-w-r'),c=FOOD_BASE.find(x=>x.base==='chk-raw');NAV=[];openRecipe();"+
      "RC.items=[{name:r.en,g:150,per:r.per},{name:c.en,g:300,per:c.per}];RC.name='Rice bowl';RC.w='750';RC.s='3';render();rcSave()",
   read:"JSON.stringify(dishList().filter(d=>!d.drink&&!d.rcp).map(d=>[d.name,d.cook.w,d.cook.s,typeof d.id]))"},

  {name:'a drink of one\'s own: an espresso and 200 g of orange juice, with its caffeine',
   do:"const e=FOOD_BASE.find(x=>x.base==='orange-j');NAV=[];openDrink();RC.items=[{name:'Espresso',g:30,per:{kcal:9,p:0.1,c:1.7,f:0.2}},rcItem(e,200)];RC.name='Bumblebee';render();rcSave()",
   read:"JSON.stringify(dishList().filter(d=>d.name==='Bumblebee').map(d=>[d.drink,d.nut.caffeine,d.units.map(u=>u.g)]))",
   also:x=>is(x,'[[1,27.65,[230,1.043]]]','the drink')},

  {name:'a food logged at the time picked on its page (08:15)',
   do:"NAV=[];openPortion(FOOD_BASE.find(x=>x.base==='chk-raw'));pfWhenSheet();pfWhenTime();document.querySelector('#pfw_h').scrollTop=8*WH_ROW;document.querySelector('#pfw_m').scrollTop=15*WH_ROW;pfWhenTimeDone();savePortion()",
   read:"ST.food.log.filter(x=>x.name&&/Chicken|Курят/.test(x.name)).map(x=>x.t).join(',')"},

  {name:'a meal renamed on its own screen',
   do:"NAV=[];mealEdit('b');document.querySelector('#me_n').value='Pre-gym';meSave()",
   read:"JSON.stringify((ST.food.meals||[]).filter(x=>x.id==='b').map(x=>x.name))"},

  {name:'an entry moved into another meal',
   do:"ST.food.log=ST.food.log.filter(x=>x.name!=='Moved egg');addFood({date:today(),t:480,name:'Moved egg',g:100,per:{kcal:155,p:12.6,c:1.1,f:10.6}});"+
      "moveFood(ST.food.log.find(x=>x.name==='Moved egg').id,'d',0)",
   read:"JSON.stringify(ST.food.log.filter(x=>x.name==='Moved egg').map(x=>[x.mid,x.o]))"},

  {name:'the diary shown by meal, picked on its switch',
   do:"NAV=[];setTab('food');render();[...document.querySelectorAll('.fdview button')][1].click()",
   read:"ST.food.view"},

  /* Ivan, 14 Dec: «2 варіанти 250 та 500, які можна налаштувати» — set on the water screen behind the gear */
  {name:'the second water amount, typed on the water screen',
   do:"setWaterOn(true);NAV=[{screen:'water',params:{}}];render();document.querySelector('#w_serve2').value='600';waterSave()",
   read:"waterServe2()",
   also:x=>is(x,600,'the amount typed did not come back')},

  /* Ivan, 14 Dec: «кнопки вимкнути трекер. Має бути як в налаштуваннях» — the switch row on the water screen. The row
     after this one stores the tracker on, so this one goes off (asked, answered) and back on through the same switch:
     the last tap is what must come back. Off surviving a real reload is in test/water-entries.test.js. */
  {name:'the water tracker switched off and on again on the water screen\'s switch row',
   do:"setWaterOn(true);NAV=[{screen:'water',params:{}}];render();document.querySelector('.wscr [role=switch]').click();document.querySelector('#scrim .btn.danger').click();"+
      "NAV=[{screen:'water',params:{}}];render();document.querySelector('.wscr [role=switch]').click()",
   read:"({on:ST.water.on,r:waterOn()})",
   also:x=>is(x.r,true,'the getter did not read it')},
  /* Ivan, 15 Dec, of a quiet plop on adding water, on by default: «Це ок» — its switch row on the water screen */
  {name:'the water sound switched off on the water screen\'s switch row',
   do:"setWaterOn(true);NAV=[{screen:'water',params:{}}];render();document.querySelectorAll('.wscr [role=switch]')[1].click()",
   read:"({s:ST.settings.sounds.water,c:sndChoice('water')})",
   also:x=>is(x,{s:'none',c:'none'},'the sound switched off did not come back off')},
  /* Ivan, 15 Dec: on/off for optional cards (caffeine, water); the caffeine card's gear, its switch row (20 Dec) */
  {name:'the caffeine card switched off on its gear\'s switch row',
   do:"NAV=[];setTab('food');render();cedStart('food');document.querySelector('#cafcard .ced-set').click();viewSet('cards.edit','');document.querySelector('#scrim [role=switch]').click()",
   read:"({s:ST.settings.cafCard,on:cafCardOn()})",
   also:x=>is([x.s,x.on],[false,false],'the card switched off did not come back off')},
  {name:'the water tracker and its goal',
   do:"ST.water.on=true;ST.water.goal=3000;ST.water.serve=330;setWaterUnit('floz')",
   read:"({on:ST.water.on,goal:ST.water.goal,serve:ST.water.serve,unit:ST.water.unit})"},

  {name:'hand landmarks put back to the table',
   do:"lmSave('chest',{mev:8,mav:15,mrv:19});lmReset('chest')",
   read:"({off:ST.profile.lmSet.chest.off,at:typeof ST.profile.lmSet.chest.at})",
   also:x=>is(x,{off:true,at:'number'},'reset deleted the record or left it unstamped')},

  {name:'the language',
   do:"setLang('en')",
   read:"ST.settings.lang"},

  {name:'the theme',
   do:"setTheme('light')",
   read:"ST.settings.theme"},

  {name:'the size of the text (Ivan, 28 Dec)',
   do:"setTextSize('xl')",
   read:"[ST.settings.textSize,document.documentElement.dataset.text||'']"},

  {name:'a supplement ticked taken on its segmented pair, and another skipped (Ivan, 20 Dec, variant B)',
   /* The card's own halves, tapped: Taken on creatine, Skipped on ZMA. */
   do:"['creatine','zma'].forEach(function(i){if(!suppHas(i))suppAdd(i)});save();TAB='food';NAV=[];FDAY=null;render();"+
      "[...document.querySelectorAll('.spcard .sprow')].forEach(function(r){var n=r.querySelector('.spname').getAttribute('onclick');"+
      "if(/'creatine'/.test(n))r.querySelector('.spseg .spck').click();if(/'zma'/.test(n))r.querySelector('.spseg .spno').click()})",
   read:"[suppTaken('creatine',today()),suppTaken('zma',today())]",
   also:x=>is(x,[true,false],'taken and skipped did not come back as ticked')},
  {name:'a supplement of the lifter\'s own',
   do:"(ST.supps||(ST.supps={})).custom=[{id:'s1',name:'Creatine',dose:'5 g'}];save()",
   read:"JSON.stringify(suppCustom().filter(function(x){return x.id==='s1'}))"},
  {name:'your own supplement, saved from its screen: 2 mg every 7 days at 09:00, 10 mg in stock',
   do:"suppOwn();document.querySelector('#so_n').value='Reta';document.querySelector('#so_amt').value='2';document.querySelector('#so_kind_every').checked=true;document.querySelector('#so_every').value='7';document.querySelector('#so_t0').value='09:00';document.querySelector('#so_left').value='10';soSync();suppOwnSave()",
   read:"(function(){var d=suppCustom().find(function(x){return x.n==='Reta'});return d&&[d.amount,d.sched.kind,d.sched.every,d.stock.left].join(' ')})()"},

  {name:'a movement swapped mid-workout, and what it replaced',
   /* The swap screen's own path: open it, take the first candidate. */
   do:"beginDay(ST.mesos.find(m=>m.active),0,4);NAV.push({screen:'swap',params:{ei:0}});render();swapTake(SWAP_UI.rule[0].id)",
   read:"({ex:ST.draft.entries[0].exId,was:ST.draft.entries[0].was,n:ST.draft.entries[0].sets.length})",
   also:x=>{is(x.was,'s_bench_press','the mark of what was replaced did not stick');
            ok(x.ex!=='s_bench_press','the swap itself did not stick')}},

  {name:'a built-in exercise changed by the lifter',
   do:"newExSheet({id:'s_bench_press'});NX.name='Мій жим';NX.sec=['sdelt'];saveNewEx()",
   read:"({t:exTitle('s_bench_press'),sec:exById('s_bench_press').sec})"},

  {name:'a folder made with a picture, programmes ticked into it, renamed, folded; a programme\'s look; the sorting',
   do:"(function(){const el=s=>document.querySelector(s),P=ST.mesos.find(m=>m.name!=='Block length probe');"+
      "const x=programMeso('fb3',null,3);x.active=false;ST.mesos.push(x);save();"+
      "go('planFolder');el('#pf_name').value='Cut';planLookPick('pf_pic',el('#pf_pics [data-v=f-ghost]'));planFolderSave();"+
      "const f=planFolders()[0].id;planPickToggle(P.id);planPickDone();"+
      "go('planFolder',{id:f});el('#pf_name').value='Cut 2027';planLookPick('pf_pic',el('#pf_pics [data-v=f-arm]'));planFolderSave();"+
      "go('planLook',{id:P.id});el('#pl_note').value='Main block';el('#pl_goal').value='Bench 100 kg';el('#pl_cp_h').value=0;el('#pl_cp_s').value=100;el('#pl_cp_v').value=100;planCpMoved();planLookPick('pl_icon',el('#pl_icons [data-v=plates]'));planLookSave();"+
      "planFolderShut(f,true);planSortDo('recent');NAV=[]})()",
   read:"(function(){const P=ST.mesos.find(m=>m.name!=='Block length probe'&&(planFolderById(planFolderOf(m))||{}).name==='Cut 2027');return[planFolders().filter(f=>f.name==='Cut 2027').map(f=>[f.name,f.pic,f.shut]),P?planLook(P):null,planSort()]})()",
   also:x=>is(x,[[['Cut 2027','f-arm',true]],{color:'#ff0000',icon:'plates',note:'Main block',goal:'Bench 100 kg'},'recent'],'the folder, the programme in it with its look, and the sorting')},

  /* The folder open on it is not kept: a popup is open for one visit (Vanshvab, 28 Dec; plans-screen.test.js). */
  {name:'the gym chosen above My programs',
   do:"(function(){const g=gymAdd('Garage'),f=planFolderAdd('Light'),x=programMeso('fb3',null,3);x.active=false;ST.mesos.push(x);planGymSet(x,g);planMove(x,f);go('plans');plansGymSet(g);plansOpen(f);NAV=[]})()",
   read:"[gymFace(plansGym()).name]",
   also:x=>is(x,['Garage'],'the gym')},

  {name:'a folder\'s picture, a programme\'s gym and its label',
   do:"(function(){const f=planFolderAdd('Look'),m=programMeso('ul4',null,4);m.active=false;m.name='Labelled';ST.mesos.push(m);planMove(m,f);go('plans');go('planPic',{id:f});planPicSet(f,'f-ghost');planGymDo(m.id,'');"+
      "go('planTags',{id:m.id});go('planTag',{on:m.id});document.querySelector('#pt_name').value='Holiday';planLookPick('pt_color',document.querySelector('#pt_colors [data-v=teal]'));planTagSave();NAV=[]})()",
   read:"[(planFolders().find(f=>f.name==='Look')||{}).pic,planGymOf(ST.mesos.find(m=>m.name==='Labelled')),planLabelsOf(ST.mesos.find(m=>m.name==='Labelled')).map(l=>[l.name,l.color])]",
   also:x=>is(x,['f-ghost','',[['Holiday','teal']]],'the picture, any gym, the label')},

  {name:'a plan archived, and the order of the plans',
   do:"(function(){const x=programMeso('fb3',null,3),y=programMeso('ul4',null,4);x.active=false;y.active=false;ST.mesos.push(x,y);save();planArchive(x,true);planOrderMove(null,0,0)})()",
   read:"ST.mesos.filter(m=>m.name!=='Block length probe').map(m=>[m.archived||false,typeof m.ord])"},

  {name:'a supplement of the ready list as the person takes it, from its screen: 2½ tablespoons, a second hour with its own amount, two weekdays, with food, a name, a note',
   do:"if(!suppHas('zma'))suppAdd('zma');NAV=[];suppItemOpen('zma');soSync();soMoreTime();(function(){const v={so_amt:'2,5',so_unit:'tbsp',so_t0:'08:30',so_t1:'21:45',so_amt_1:'1/2',so_unit_1:'tsp',so_food:'with',so_nm:'My brand',so_note:'after breakfast'};Object.keys(v).forEach(function(k){document.getElementById(k).value=v[k]});['so_days_wd','so_wd_1','so_wd_5'].forEach(function(i){document.getElementById(i).checked=true})})();soSync();suppItemSave()",
   read:"(function(){const x=suppEntryOf('zma');return[suppName('zma'),x.amount,x.unit,x.times,x.amts,x.days,x.wd,x.food,x.note]})()",
   also:x=>is(x,['My brand',2.5,'tbsp',['08:30','21:45'],[null,{amount:0.5,unit:'tsp',uo:''}],'wd',[1,5],'with','after breakfast'],'the entry came back different')},
  {name:'the names of supplements on the lock screen, off until asked for',
   do:"window.__was=suppNamesOn();if(!suppMine().length)suppAdd('creatine');suppState().remind=true;NAV=[];suppPick();[...document.querySelectorAll('.sheet .swrow')].find(b=>/suppNamesS/.test(b.getAttribute('onclick'))).click();closeSheet()",
   read:"suppNamesOn()",
   also:x=>is(x,true,'the switch did not stick')},
  /* after the common switch, which answers for every entry again */
  {name:'one supplement\'s own reminder, from its screen: twice more every 30 minutes, its own words on the lock screen, quiet until 5 January',
   do:"if(!suppHas('zma'))suppAdd('zma');NAV=[];suppRemOpen('zma');['so_rep_30','so_repn_2',suppNamesOn()?'so_show_none':'so_show_name'].forEach(function(i){document.getElementById(i).checked=true});document.querySelector('#so_until').value='2027-01-05';soSync();suppRemSave()",
   read:"suppRem('zma')",
   also:x=>is(Object.assign({},x,{show:!!x.show}),{on:true,show:true,rep:30,repN:2,until:'2027-01-05'},'the reminder came back different')},

  {name:'soreness today, from its own popup',
   do:"soreSheet(1);soreAll();[['chest',2],['back',1]].forEach(([k,i])=>uiStepPick(document.querySelector('#sorelist [data-m='+k+'] [role=slider]'),i));soreDone()",
   read:"[soreNow('chest')&&soreNow('chest').level,soreNow('back')&&soreNow('back').level]",
   also:x=>is(x,[2,1],'strongly is 2 and a bit is 1 on the day\'s answer (soreCheck)')},

  {name:'the answers of the block draft',
   do:"draftSet('days',5);draftSet('min',75);draftSet('goal','cut');draftSet('prio','glutes')",
   read:"({d:ST.draftIn.days,m:ST.draftIn.min,g:ST.draftIn.goal,p:ST.draftIn.prio})"},

  {name:'when the weekly report is due',
   do:"weeklyWhenDay(2);weeklyWhenHour(20);closeSheet()",
   read:"weeklyPref()",
   also:x=>is(JSON.stringify(x),JSON.stringify({dow:2,hour:20}),'the report day and hour')},

  {name:'the reminders and what is counted',
   do:"ST.settings.trainRemind=true;ST.settings.trainHour=18;ST.settings.countWarm=true;save()",
   read:"({r:ST.settings.trainRemind,h:ST.settings.trainHour,w:ST.settings.countWarm})"},

  {name:'the Statistics choices: period, step, muscles',
   /* The screen's own chips, as a tap calls them. */
   do:"NAV=[{screen:'stats'}];render();statsPer('y1');statsStep('m');statsMus('calves');statsMus('biceps')",
   read:"(function(){const p=statsPref();return{per:p.per,step:p.step,mus:p.mus}})()",
   also:x=>{is(x.per,'y1');is(x.step,'m');ok(x.mus.indexOf('calves')>=0&&x.mus.indexOf('biceps')>=0,'the muscles did not stick')}},

  {name:'Routes: the sport, the length and the climb looked for, and the tab of my routes',
   do:"rtKindSet('bike');rtFilt('km.bike','20-50');rtFilt('up.bike','100-500');closeSheet();go('trailsMine');document.querySelectorAll('#seg-routes-mine [role=tab],[id^=seg-routes][id$=mine] [role=tab]')[1].click();NAV=[]",
   read:"({k:rtKind(),f:rtFilter(),m:viewOf('routes.mine','')})",
   also:x=>is(x,{k:'bike',f:{kind:'bike',km:[20,50],up:[100,500]},m:'done'},'the choices were not kept')},
  {name:'Routes: the safety text agreed to, with its version and the moment',
   do:"NAV=[{screen:'trail',params:{id:'osm:1'}},{screen:'trailSafe',params:{id:'osm:1'}}];rtSafeYes('osm:1','');NAV=[];render()",
   read:"({s:ST.settings.trailSafe,ok:rtSafeOk()})",
   also:x=>ok(x.ok&&x.s.v===1&&x.s.at>0,'not kept: '+JSON.stringify(x))},
  {name:'My map: the place and the sport chosen',
   do:"exPlace('jotunheimen');exSportSet('hike');exSwitch('1');NAV=[]",
   read:"({p:viewOf('explored.place',''),s:exSport(),on:exploring()})",
   also:x=>is(x,{p:'jotunheimen',s:'hike',on:true},'the choices were not kept')},
  {name:'My routes: the year chosen over the month',
   do:"myrPerSet('y');NAV=[]",
   read:"({p:myrPer()})",
   also:x=>is(x,{p:'y'},'the year was not kept')},
  {name:'Routes: a heart, and a route marked as done',
   do:"RT_CUR={id:'osm:1417687',row:{n:'Gjendesheim-Besseggen-Memurubu',k:'hike',km:14.12,up:1041,c:'8_122'}};rtFav();rtDone();RT_CUR=null",
   read:"({t:trailOf('osm:1417687'),f:trailList('fav').map(r=>[r.id,r.n,r.km,r.c]),day:today()})",
   also:x=>{is(x.t,{fav:true,done:x.day,own:false});is(x.f,[['osm:1417687','Gjendesheim-Besseggen-Memurubu',14.12,'8_122']])}},
  {name:'the place in the monthly recap, the card put away, and what goes on its picture',
   /* The story's own step, the card's cross, a switch of the picture. A session last month makes a finished month to tell. */
   do:"if(!recapMonths().length)ST.sessions.push(Object.assign(JSON.parse(JSON.stringify(ST.sessions[0])),{id:'rcpst',date:ymPrev(ymOf(today()))+'-10',started:0}));const ym=recapMonths()[0];recapOpen(ym);recapStep(1);recapKeep();window.__rcs=RECAP_NOW.R.screens;recapClose(ym);NAV=[{screen:'recapShare',params:{ym:ym}}];recapTogSleep('1');recapLookSet('muscle');recapOpen(ym);recapWkSet('recap.wkm','sleep');recapWkSet('recap.wk','2026-11-09');viewSet('recap.at',ym+':end')",
   read:"(function(){const ym=recapMonths()[0];return{at:viewOf('recap.at',''),i:(R=>R.screens[recapAt(R)])(recapMonth(ym)),closed:recapRec(ym).closed,on:recapShOn(ym),look:recapLook(),wk:[recapWkMet([{k:'sets'},{k:'sleep'}]),recapWkCur([{from:'2026-11-02'},{from:'2026-11-09'}],[1,1],'sets')]}})()",
   also:x=>{ok(x.i&&x.at.endsWith(':'+x.i)&&x.i!=='gym','the second screen');is(x.closed,true,'the card');is(x.on.join(),'sleep','the switch');is(x.look,'muscle','the look of the muscles');is(x.wk,['sleep',1],'the figure and the week of the weeks')}},

  {name:'the thing the recap compares the weight with',
   do:"const y=today().slice(0,4),nav=NAV,at=viewOf('recap.at','');viewSet('recap.at',y+':fact');NAV=[{screen:'recap',params:{ym:y}}];render();const b=[...document.querySelectorAll('.rc-th')].find(b=>b.dataset.k!=='all');window.__th=b.dataset.k;b.click();viewSet('recap.at',at);NAV=nav",
   read:"(function(){const p=recapThCur(recapThings(recapOf(today().slice(0,4))));return{id:p&&p.id}})()",
   also:x=>ok(x.id,'the chosen thing')},

  {name:'the yearly recap: Pause, the sport its days light up, its card put away',
   /* The story's own buttons. Two months of last year and a run make a year to tell; the run goes again, since
      with one the Statistics rows below would open on Overall,
      and the place in the month's story above is put back. */
   do:"const y=String(+today().slice(0,4)-1);['02','03'].forEach(m=>ST.sessions.push({id:'rcy'+m,date:y+'-'+m+'-10',started:0,durationMin:50,dayName:'A',entries:[{exId:'s_bench_press',note:'',rest:120,ss:null,sets:[1,2,3].map(()=>({w:60,reps:8,rir:2,done:true,warm:false,fail:false}))}]}));ST.activities=(ST.activities||[]).concat({id:'rcyrun',type:'run',date:y+'-03-03',dur:30,dist:5});const at=viewOf('recap.at','');recapOpen(y);document.querySelector('.rc-play').click();document.querySelector('.rc-chip[data-k=gym]').click();ST.activities=ST.activities.filter(a=>a.id!=='rcyrun');viewSet('recap.at',at);recapHide(y)",
   read:"(function(){const y=String(+today().slice(0,4)-1);return{play:viewOf('recap.play',''),plays:recapYPlays(),day:recapYDayPick(recapYear(y)),closed:recapRec(y).closed}})()",
   also:x=>{is(x.play,'off');is(x.plays,false,'it plays again');is(x.day,'gym','the sport');is(x.closed,true,'the card')}},

  {name:'the year chosen on the Recaps page',
   /* The switch's own button, not the newest year (that is what an unkept choice falls back to). */
   do:"const y=String(+today().slice(0,4)-1),nav=NAV;NAV=[{screen:'recapList'}];render();document.querySelector('#seg-recap-year [data-v=\"'+y+'\"]').click();NAV=nav",
   read:"(function(){const Y=recapListYears();return{y:recapListPick(Y).y,newest:Y[0].y,last:String(+today().slice(0,4)-1)}})()",
   also:x=>{is(x.y,x.last,'the year');ok(x.newest>x.last,'the newest year is the chosen one, this proves nothing')}},

  {name:'the price picked on the Pro screen: the year, not the month',
   /* The screen's own tile, with the server's answer stood in; the account is put back. */
   do:"const tok=CL().token,usr=CL().user;CL().token='t';CL().user={handle:'a'};"+require('./pro-seed.js').proSet(require('./pro-seed.js').proAnswers(Date.now()).free)+"const b=ST.profile.born;ST.profile.born=1995;TAB='me';NAV=[{screen:'proorder',params:{}}];render();document.querySelector('.pro-price[data-plan=year]').click();ST.profile.born=b;CL().token=tok;CL().user=usr;NAV=[];render()",
   read:"proPlan()",
   also:x=>is(x,'year','the screen offers the month again')},

  {name:'Max and the family picked on the Pro screen, not Pro for one person',
   /* The screen's own switch and tile (Ivan, 28 Dec: «Для себе · Сім'я», Pro or Max); the account is put back. */
   do:"const tok=CL().token,usr=CL().user;CL().token='t';CL().user={handle:'a'};"+require('./pro-seed.js').proSet(require('./pro-seed.js').proAnswers(Date.now()).free)+"const b=ST.profile.born;ST.profile.born=1995;TAB='me';NAV=[{screen:'proorder',params:{}}];render();document.querySelector('.pro-tier[data-tier=max]').click();document.querySelector('#seg-pro-who [data-v=fam]').click();ST.profile.born=b;CL().token=tok;CL().user=usr;NAV=[];render()",
   read:"[proTierPick(),proWho()]",
   also:x=>{is(x[0],'max','the screen offers Pro again');is(x[1],'fam','the screen offers one person again')}},

  {name:'the photos of the year: chosen by a tap, and the month last looked at',
   /* A day of the last year with two photos; the days and the place in the story are put back, the choice stays. */
   do:"const y=String(+today().slice(0,4)-1),at=viewOf('recap.at',''),nav=NAV;window.rcpBorn=ST.profile.born;ST.profile.born=1990;ST.profile.bp=(ST.profile.bp||[]).concat({date:y+'-03-10',poses:['front','side']});NAV=[{screen:'recapPhotos',params:{ym:y}}];render();document.querySelector('.rc-pgrid [data-id=\"bp-'+y+'-03-10-side\"]').click();NAV=nav;viewSet('recap.ph',y+'-03');viewSet('recap.at',at);ST.profile.born=window.rcpBorn;ST.profile.bp=ST.profile.bp.filter(b=>b.date!==y+'-03-10');save()",
   read:"(function(){const y=String(+today().slice(0,4)-1);return{ph:recapYChosen(y)[y+'-03'],at:viewOf('recap.ph','').slice(4)}})()",
   also:x=>{ok(/^bp-\d{4}-03-10-side$/.test(x.ph),'the photo: '+x.ph);is(x.at,'-03','the month')}},

  {name:'a decision of the weekly report applied, then undone',
   /* The report's own buttons: Apply on the first decision, then Undo. A
      six-week block, so next week is a hard one and there is a decision. */
   do:"const m=ST.mesos.find(x=>x.active);m.weeks=6;m.days.forEach(d=>d.slots.forEach(s=>{while(s.ws.length<6)s.ws.push(s.ws[s.ws.length-1])}));save();"+
      "TAB='prog';NAV=[{screen:'weekly',params:{}}];render();"+
      "const id=weeklyDecisions(weeklyFacts(weeklyWindow(new Date()).from))[0].id;weeklyApplyTap(id);weeklyUndoTap(id)",
   read:"(function(){const w=ST.weekly[weeklyWindow(new Date()).from],id=Object.keys(w.applied)[0];return{id:id,undone:w.applied[id].undone,"+
        "plan:JSON.stringify(ST.mesos.find(x=>x.active).days.map(d=>d.slots.map(s=>s.ws)))}})()",
   also:x=>is(x.undone,true,'undone must be stored as true, not as a missing field')},
  {name:'the length of the running block, picked on its chip',
   /* A second, resting plan of its own: the weekly report above edits the active one. */
   do:"const m=programMeso('fb3',null,3);m.active=false;m.name='Block length probe';ST.mesos.push(m);save();blockSheet(m.id);document.querySelector('#blockweeks .k-chip:last-child').click()",
   read:"(ST.mesos.find(x=>x.name==='Block length probe')||{}).weeks"},
  {name:'the rest after a warm-up set, picked on its wheel in the rest sheet',
   do:"if(!ST.draft){const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))}NAV=[{screen:'log',params:{}}];render();const i=Math.max(0,ST.draft.entries.findIndex(e=>e.sets.some(s=>s.warm)));editRest(i);setRest(i,wheelVal('w_rest'),45)",
   read:"(ST.draft.entries.find(e=>e.wrest>0)||{}).wrest"},
  /* How it went (Ivan, 21 Dec, variant B): a stop on a muscle card's slider, as the slider calls it, and the
     joints answer after Save, as its switch calls it — both on the open workout until it is stored. */
  {name:'how it went: the pump and load sliders of a muscle, and a joint that hurt',
   do:"if(!ST.draft){const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))}NAV=[{screen:'finish',params:{}}];render();fbkPick(2,null,'chest:load');fbkPick(0,null,'chest:pump');jpSet(ST.draft.entries[0].exId,1);closeSheet()",
   read:"({l:ST.draft.fb.chest.load,p:ST.draft.fb.chest.pump,j:ST.draft.jp[ST.draft.entries[0].exId]})",
   also:x=>is(JSON.stringify(x),JSON.stringify({l:2,p:0,j:1}),'too much, weak, a bit')},

  /* Ivan, 21 Dec, after the built picture: Skip on how it went, and the joint named under "It hurt". */
  {name:'how it went skipped, and the joint named under "It hurt"',
   do:"if(!ST.draft){const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))}NAV=[{screen:'finish',params:{}}];render();fbkSkip(true);const id=ST.draft.entries[1].exId;jpSet(id,2);document.body.insertAdjacentHTML('beforeend','<div data-ex=\"'+id+'\"><i id=\"jpx\"></i></div>');jpJoint('knee',document.getElementById('jpx'));closeSheet()",
   read:"({s:ST.draft.fin.fbSkip,j:ST.draft.jpj[ST.draft.entries[1].exId]})",
   also:x=>is(JSON.stringify(x),JSON.stringify({s:true,j:'knee'}),'skipped, knee')},

  /* Mini-sets (Ivan, 21 Dec): «+ mini-set» and its reps typed as the logger types them, and the hint put away. */
  {name:'a mini-set under a ticked set, its reps, and the one-time hint put away',
   do:"if(!ST.draft){const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))}NAV=[{screen:'log',params:{}}];const ei=1,en=ST.draft.entries[ei],si=en.sets.length-1,s=en.sets[si];s.w=90;s.reps=12;s.rir=1;s.done=true;save();render();miniHintDone();setType(ei,si,'myo');myoOk(ei,si)",
   read:"({h:ST.settings.miniHint,m:ST.draft.entries[1].sets.filter(function(x){return x.mini}).map(function(x){return x.mini})})",
   also:x=>is(JSON.stringify(x),JSON.stringify({h:true,m:[[{w:90,reps:4}]]}),'hint away, one mini-set of 4 at 90')},

  /* The view choices. Each of these lived in a `let` at the top of its
     screen file until 7 December, so every one of them was gone the moment
     iOS stopped the app in the background — the same complaint as a
     supplement coming back: the app did not remember what it was told.
     Changed here through the screen's own handler, as every row above, and
     read back through the screen's own getter rather than out of the state:
     what matters is what the screen SHOWS after the reload, and a getter
     that ignored what was stored would pass a state-only check. */
  {name:'My day: the weekend tab, chosen on its chip',
   do:"NAV=[{screen:'day',params:{}}];render();dayPartS('we')",
   read:"DAYPART()",
   /* The value asserted, not merely compared with itself: these all have a
      default, and a getter that ignored what was stored would return that
      default both before and after the reload and quietly agree. */
   also:v=>{if(v!=='we')throw new Error('the weekend tab is not what came back: '+v)}},
  {name:'Progress: by months instead of by weeks',
   do:"TAB='prog';NAV=[];render();progRange('m',null)",
   read:"PRANGE()",
   also:v=>{if(v!=='m')throw new Error('the months chip is not what came back: '+v)}},
  /* The period is one segmented control since 14 Dec; "by months" above is its 1 yr segment, so both rows pick it
     (the rows share one reload: two different periods here would overwrite each other). */
  {name:'Progress → Trend: the period 1 yr, tapped on its segment',
   do:"TAB='prog';NAV=[];render();document.querySelector('#progtrend button[onclick^=\"progRange(\\'1y\\'\"]').click()",
   read:"TRDPER()",
   also:v=>{if(v!=='1y')throw new Error('the 1-year period is not what came back: '+v)}},
  {name:'Progress → Trend: the metric switched to volume, tapped on its row under the chart',
   do:"TAB='prog';NAV=[];render();document.querySelector('#progtrend button[onclick^=\"trdMetric(\\'vol\\'\"]').click()",
   read:"TRDMET()",
   also:v=>{if(v!=='vol')throw new Error('the volume metric is not what came back: '+v)}},
  {name:'Progress → Trend: sets by muscle opened to every muscle',
   do:"TAB='prog';NAV=[];render();(document.querySelector('#progtrmus [data-k=\"trdmus\"]')||{click:()=>trdMusToggle()}).click()",
   read:"TRDMUS()",
   also:v=>{if(v!==true)throw new Error('the opened muscle list did not come back open: '+v)}},
  {name:'Food: the week card switched to what is left',
   do:"dashWkMode('left')",
   read:"WGMODE()",
   also:v=>{if(v!=='left')throw new Error('what is left is not what came back: '+v)}},
  {name:'Food: the week report Day by day opened',
   do:"TAB='food';NAV=[];FDAY=null;render();const d=document.querySelector('#fd_week details.wrdet');if(d){d.open=true;wrDetToggle(d)}else wrDetToggle({open:true})",
   read:"viewOf('food.wrDet','0')",
   also:v=>{if(v!=='1')throw new Error('Day by day open is not what came back: '+v)}},
  /* Fill the rest of the day (ui/day-fill.js, Ivan 21 Dec): an amount set on a row's wheel and Done, and a food
     replaced from its sheet — the day's view choices, read back through the card's own getters */
  {name:'Food: Fill the rest of the day, the yogurt set to 130 g on its wheel and a food replaced',
   do:"dfillSetRow('n:greek yogurt',130,null,0);dfillSetSwap('n:rice','n:potato')",
   read:"({g:dfillFixed(today())['n:greek yogurt'],s:dfillSwapsOf(today())['n:rice']})",
   also:x=>is(x,{g:130,s:(function(s){let h=5381;for(let i=0;i<s.length;i++)h=((h*33)^s.charCodeAt(i))>>>0;return h.toString(36)})('n:potato')},'the stored amount and replacement')},
  /* folded until opened, inside Add food (Ivan, 22 Dec, variant B) */
  {name:'Food: Fill the rest of the day unfolded in Add food',
   do:"dfillFold()",
   read:"({v:viewOf('fill.open','0'),o:dfillOpened()})",
   also:x=>is(x,{v:'1',o:true},'the unfolded block came back folded')},
  /* v4 (Ivan, 21 Dec: «ця штука повинна бути опційною»): «Hide this card» in its (i) keeps off as a value */
  {name:'Food: Fill the rest of the day hidden with Hide this card',
   do:"dfillHide()",
   read:"({v:ST.settings.cards.fill,on:cardOn('fill')})",
   also:x=>is(x,{v:false,on:false},'the hidden card came back after a reload')},
  /* the span the foods come from (Ivan, 21 Dec: «давати людині самому може обрати, за скільки днів»): its chip in the (i) */
  {name:'Food: Fill the rest of the day reads foods from 28 days, chosen in its (i)',
   do:"dfillInfo();[...document.querySelectorAll('#scrim .k-chip')].find(b=>/28/.test(b.textContent)).click();closeSheet()",
   read:"({v:ST.settings.fillWin,g:dfillWinOf()})",
   also:x=>is(x,{v:'28',g:'28'},'the chosen span after a reload')},
  {name:'Recovery: the period switched to a week',
   do:"recMode('week')",
   read:"RECP.mode",
   also:v=>{if(v!=='week')throw new Error('the week period is not what came back: '+v)}},
  {name:'a pair of dumbbells typed as both together, picked in its question',
   do:"if(!ST.draft){const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))}NAV=[{screen:'log',params:{}}];render();const id='s_dumbbell_bench_press';const i=ST.draft.entries.findIndex(e=>e.exId===id);if(i<0)ST.draft.entries.push({exId:id,src:null,note:'',rest:150,ss:null,tgt:{},sets:[{w:'',reps:'',rir:'',done:false,warm:false}]});const k=i<0?ST.draft.entries.length-1:i;save();render();wSheet(k);wPick(k,'both',-1)",
   read:"(ST.settings.wmode||{}).s_dumbbell_bench_press"},
  {name:'a beep every 40 s picked for a plank\'s set timer in its menu',
   do:"if(!ST.draft){const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))}NAV=[{screen:'log',params:{}}];render();const id='s_plank';let i=ST.draft.entries.findIndex(e=>e.exId===id);if(i<0){ST.draft.entries.push({exId:id,src:null,note:'',rest:60,ss:null,tgt:{sec:60},sets:[newSetFor('time','')]});i=ST.draft.entries.length-1}save();render();exMenu(i);stimBeepSheet(i);stimEverySet(i,40)",
   read:"({v:(ST.settings.ibeep||{}).s_plank,g:stimEvery('s_plank')})",
   also:x=>is(x.g,40,'the getter did not read the stored interval')},
  /* Ivan, 15 Dec: «Якщо людина увела що це правильно. Ти апка запам'ятовує і не питає більше». */
  {name:'"it is correct" tapped under a 27.3 kg assisted pull-up',
   do:"if(!ST.draft){const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))}NAV=[{screen:'log',params:{}}];const id='s_assisted_pull_up';ST.draft.entries.push({exId:id,src:null,note:'',rest:120,ss:null,tgt:{},sets:[0,1,2].map(()=>({w:27.3,reps:15,rir:'',done:true,warm:false}))});save();render();const k=ST.draft.entries.length-1;document.querySelector('#odd_'+k+'_2 .oddok').click()",
   read:"(function(){const k=ST.draft.entries.findIndex(e=>e.exId==='s_assisted_pull_up');return{ok:((ST.oddOk||{})['s_assisted_pull_up|step']||{}).ok,asked:[0,1,2].filter(i=>draftVerdict(ST.draft,k,i)).length}})()",
   also:x=>is(x,{ok:true,asked:0},'the answer was not kept, or the other sets still ask')},
  {name:'the sound at the end of the rest switched off in the rest sheet',
   do:"if(!ST.draft){const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))}NAV=[{screen:'log',params:{}}];render();ST.settings.restSound=true;editRest(0);restSoundToggle();closeSheet()",
   read:"ST.settings.restSound"},
  {name:'the gong picked for the end of the rest in the sounds sheet',
   do:"soundsSheet();sndEvent('rest');sndPick('rest','gong');closeSheet()",
   read:"(ST.settings.sounds||{}).rest"},

  /* the new design's three switches above its tabs. Its Settings switch went on 15 Dec (Ivan:
     «Тут повинен бути просто один дизайн»); test/new-design-everyone.test.js holds that a
     stored false no longer brings the classic design back. */
  /* hiding blocks (ui/card-edit.js): before the Food switch row below moves Food to Recipes */
  {name:'Supplements hidden in Food\'s edit mode',
   do:"NAV=[];TAB='food';render();document.querySelector('.ced-foot .k-btn').click();document.querySelector('[data-card=\"supp\"]').click();document.querySelector('.ced-done .k-btn').click()",
   read:"({v:ST.settings.cards.supp,drawn:/spcard|spempty/.test(viewFood())})",
   also:x=>is(x,{v:false,drawn:false},'the hidden card came back after a reload')},
  /* the partner programme's switches */
  {name:'The partner programme on Gym, tapped on its switch',
   do:"NAV=[];document.getElementById('view').innerHTML=viewPartner();document.querySelector('#view [role=tab][data-v=gym]').click()",
   read:"scopeOf('partner.kind',PT_KINDS,'shop')",
   also:x=>is(x,'gym','the kind of partner was lost')},
  {name:'A partner\'s people for the month, tapped on their switch',
   do:"NAV=[];document.getElementById('view').innerHTML=viewPartnerHome();document.querySelector('#view [role=tab][data-v=month]').click()",
   read:"scopeOf('partner.per',['week','month','all'],'all')",
   also:x=>is(x,'month','the period was lost')},
  {name:'Sport on Bike, tapped on its switch',
   do:"NAV=[];TAB='train';render();document.querySelectorAll('.k-seg [role=tab]')[1].click()",
   read:"({v:viewOf('sport.scope',''),g:scopeOf('sport.scope',SPORT_SCOPES,'gym')})",
   also:x=>is(x.g,'bike','the screen\'s getter did not read the stored mode')},
  /* the sheet the runner opens from the card of a plan (ui/sport-day-card.js) */
  {name:'Running on the treadmill, tapped on its sheet',
   do:"NAV=[];TAB='train';render();spdPlaceSheet();document.querySelector('#scrim [role=radio][aria-checked=false]').click()",
   read:"({v:viewOf('run.place',''),g:spdPlace()})",
   also:x=>is(x.g,'treadmill','the card did not read the stored place')},
  {name:'Riding on the trainer, tapped on its sheet (28 Dec, bike-2026-12-28)',
   do:"NAV=[];TAB='train';render();spdPlaceSheet('bike');document.querySelector('#scrim [role=radio][aria-checked=false]').click()",
   read:"({v:viewOf('bike.place',''),g:spdPlace('bike')})",
   also:x=>is([x.v,x.g],['trainer','trainer'],'the ride did not keep its place')},
  {name:'Swimming in open water, tapped on its sheet (28 Dec, swim-2026-12-28)',
   do:"NAV=[];TAB='train';render();spdPlaceSheet('swim');document.querySelector('#scrim [role=radio][aria-checked=false]').click()",
   read:"({v:viewOf('swim.place',''),g:spdPlace('swim')})",
   also:x=>is([x.v,x.g],['open','open'],'the swim did not keep its place')},
  /* the weather keeps its answer on the phone, outside the state (core/weather-place.js) */
  {name:'The weather outside, switched off on its screen (28 Dec)',
   do:"NAV=[];TAB='train';wxSetPlace(59.9,10.8,'');go('weather',{sport:'run'});[...document.querySelectorAll('#view .swrow')].pop().click();NAV=[];render()",
   read:"[wxOff(),wxOn()]",
   also:x=>is(x,[true,false],'the switch was lost')},
  /* gear is behind GEAR_OPEN until its consent text is agreed: the switch is tapped on the bike's own screen drawn by hand */
  {name:'A bike\'s default for rides, switched on on its screen',
   do:"GEAR_OPEN=true;NAV=[];TAB='train';const id=gearAdd({kind:'bike',name:'Gravel'});go('gearItem',{id});document.querySelector('#view .swrow').click();NAV=[];render()",
   read:"(function(){const d=gearDefault('bike');return d?d.name:null})()",
   also:x=>is(x,'Gravel','the default bike was lost')},
  {name:'The group of gear shown, tapped on its chip (30 Dec)',
   do:"GEAR_OPEN=true;NAV=[];TAB='train';gearAdd({kind:'bike',name:'Gravel'});gearAdd({kind:'runshoes',name:'Grey'});go('gear');document.querySelector('#view .k-chip[onclick*=shoe]').click();NAV=[];render()",
   read:"grGroupNow(gearThings())",
   also:x=>is(x,'shoe','the chosen group was lost')},
  {name:'The calendar on Run, tapped on its switch',
   do:"NAV=[];TAB='train';go('cal');document.querySelector('.k-segbar button[data-v=run]').click();NAV=[];render()",
   read:"({v:viewOf('cal.scope',''),g:scopeOf('cal.scope',CAL_SCOPES(),'all')})",
   also:x=>is(x.g,'run','the calendar did not read the stored sport')},
  {name:'The calendar by month, tapped on its switch',
   do:"NAV=[];TAB='train';go('cal');document.querySelector('#seg-calview button[data-v=m]').click();NAV=[];render()",
   read:"({v:viewOf('cal.view',''),g:calView()})",
   also:x=>is(x.g,'m','the calendar did not read the stored view')},
  {name:'The lift of the strength screen, tapped in its list of other lifts',
   do:"NAV=[];TAB='prog';strengthOpen('s_lat_pulldown');document.querySelector('.sf-o[data-id=s_back_squat]').click();NAV=[];render()",
   read:"({v:viewOf('sfc.lift',''),g:(sfcPick(sfLifts())||{}).id})",
   also:x=>is(x.g,'s_back_squat','the screen did not read the stored lift')},
  {name:'The strength chart for the body weight, tapped on its switch',
   /* its own history, put back after: the rows above move the lifter's, and with fewer than two sessions near a weigh-in
      there is rightly no switch */
   do:"const was=JSON.stringify([ST.sessions,ST.draft,ST.profile]);"+require('./sweep.js').SFC_REL(13)+"NAV=[];TAB='prog';strengthOpen('s_back_squat');document.querySelector('#seg-sfcy button[data-v=x]').click();"+
      "[ST.sessions,ST.draft,ST.profile]=JSON.parse(was);viewSet('sfc.lift','s_back_squat');save();NAV=[];render()",
   read:"({v:viewOf('sfc.y',''),g:viewOf('sfc.y','kg')})",
   also:x=>is(x.g,'x','the chart did not read the stored reading')},
  {name:'The power curve over a year, tapped on its switch',
   do:"ST.activities.push({id:'cvp',type:'bike',date:today(),dur:60,dist:30,source:'garmin',best:{5:800,1200:260}});NAV=[];TAB='train';go('curve');[].find.call(document.querySelectorAll('.k-seg [role=tab]'),b=>b.dataset.v==='y').click();ST.activities=ST.activities.filter(a=>a.id!=='cvp');save();NAV=[];render()",
   read:"({v:viewOf('curve.per',''),g:curvePer()})",
   also:x=>is(x.g,'y','the curve did not read the stored period')},
  {name:'comparing two periods: October chosen on the first card, September on the second, the line of weight',
   do:"ST.profile.bw=[];for(let i=0;i<75;i++)ST.profile.bw.push({date:addDays('2026-08-31',i),kg:80});save();TAB='prog';NAV=[];render();periodsOpen('weight');document.querySelector('#pp_a').click();document.querySelector('.pp-kinds button[data-v=m]').click();document.querySelector('.pp-pk [onclick*=\"m:2026-10\"]').click();document.querySelector('#pp_b').click();document.querySelector('.pp-pk [onclick*=\"m:2026-09\"]').click()",
   read:"({a:viewOf('periods.a',''),b:viewOf('periods.b',''),c:viewOf('periods.chart',''),k:viewOf('periods.kind',''),p:[ppPair().a.id,ppPair().b.id]})",
   also:x=>is(x,{a:'m:2026-10',b:'m:2026-09',c:'weight',k:'m',p:['m:2026-10','m:2026-09']},'the screen did not read the chosen periods')},
  {name:'comparing two periods, its settings: the table, both kinds of change, the whole period, no "changed most", the chart adding up, strength folded',
   do:"NAV=[{screen:'periods',params:{}},{screen:'periodTune',params:{}}];render();const q=s=>document.querySelector(s);q('.pp-looks button:nth-child(2)').click();q('#seg-periods_diff button[data-v=b]').click();q('#seg-periods_vol button[data-v=a]').click();q('.pp-sw[onclick*=\\'periods.top\\']').click();viewSet('periods.mode','c');NAV.pop();render();periodsFold('gym')",
   read:"({l:ppLook(),d:ppDiffAs(),w:ppWhole(),t:viewOf('periods.top',1),m:viewOf('periods.mode','w'),f:ppFolds()})",
   also:x=>is(x,{l:'table',d:'b',w:true,t:0,m:'c',f:['gym']},'the settings of the comparison were not read back')},
  {name:'a set of the comparison: one of my own, food off, volume of a lift on',
   do:"NAV=[{screen:'periods',params:{}},{screen:'periodSet',params:{}}];render();document.querySelector('#ps_name').value='Mine';periodsSetSave('');document.querySelector('[data-k=food] .pp-sw').click();go('periodArea',{k:'gym'});document.querySelector('.pp-sw[onclick*=lvol]').click()",
   read:"(function(){const s=duoSetNow();return{n:s.n,food:duoAreaOn(s,'food'),vol:duoFigOn(s,'gym','lvol'),far:duoFigOn(s,'run','far')}})()",
   also:x=>is(x,{n:'Mine',food:false,vol:true,far:true},'the set was not read back')},
  {name:'a new plan to a start left on the days: 100 km by bike, the date and Tuesday taken off',
   do:"for(let w=0;w<14;w++)[[1,30],[3,30],[6,45]].forEach(([d,km],i)=>ST.activities.push({id:'sq'+w+i,type:'bike',date:addDays(weekStart(today()),d-7*(w+1)),dist:km,dur:km*2.4,source:'manual'}));save();TAB='train';NAV=[];render();splNew('bike');document.querySelector('#view [onclick^=\"splDist\"][onclick*=\",100)\"]').click();document.getElementById('sp_date').value=addDays(today(),110);document.querySelector('#view .k-bar .k-btn').click();document.querySelectorAll('.spl-days button')[1].click()",
   read:"(function(){const D=splDraft('bike');return{km:D.km,left:dayGap(today(),D.date),days:D.days}})()",
   also:x=>is([x.km,x.left,x.days],[100,110,[3,6]],'the answers were not kept')},
  {name:'a plan to a start, made with its last button, with a goal of 1:55',
   do:"for(let w=0;w<14;w++)[[1,5],[3,6],[6,9]].forEach(([d,km],i)=>ST.activities.push({id:'sp'+w+i,type:'run',date:addDays(weekStart(today()),d-7*(w+1)),dist:km,dur:km*6.4,source:'manual'}));formDraftPut('splan:run',{sp_km:'21.1',sp_date:addDays(today(),110),sp_days:'1,3,6',sp_pain:'no',sp_goal:'1:55'});NAV=[{screen:'splanSet',params:{sc:'run',step:'size'}}];render();document.querySelector('#view .k-bar .k-btn').click()",
   read:"(function(){const p=stpOn('run');return p&&{km:p.goal.km,sec:p.goal.sec,days:p.days,size:p.size,left:dayGap(today(),p.to),on:prepEntries(p).length>0}})()",
   also:x=>is([x.km,x.sec,x.days,x.left,x.on],[21.1,6900,[1,3,6],110,true],'the plan was lost')},
  /* the plan of the row above, set up; it must stay as that row left it */
  {name:'a plan set up and not saved: no fast workouts, the long run on Tuesday, 1:50',
   do:"TAB='train';NAV=[{screen:'splanTune',params:{sc:'run'}}];render();splProGo('run','fast');document.querySelectorAll('#seg-splfast button')[1].click();document.querySelector('#view [onclick*=\"splKindTap\"][onclick*=\"hill\"]').click();NAV=[{screen:'splanTune',params:{sc:'run'}},{screen:'splanWeek',params:{sc:'run'}}];render();splWeekTap('run',1);document.querySelector('#scrim [onclick*=long]').click();NAV=[{screen:'splanTune',params:{sc:'run'}}];render();document.querySelectorAll('#seg-spldiff button')[1].click();const g=document.getElementById('st_goal');g.value='1:50';g.dispatchEvent(new Event('input',{bubbles:true}));uiFormKeep()",
   read:"(function(){const p=stpOn('run'),N=splTuneNow(p);return{fast:N.c.fast,long:N.c.longOn,goal:N.goal,own:[N.c.own.kinds,N.c.own.diff],tab:scopeOf('splan.pro',['len','fast','ev'],'len'),plan:[p.fast==null,p.goal.sec]}})()",
   also:x=>is([x.fast,x.long,x.goal,x.own,x.tab,x.plan],[0,1,'1:50',[['hill'],'mid'],'fast',[true,6900]],'the choices were lost, or taken before Save')},
  {name:'how a run of the plan felt, and the other list of programs',
   do:"const e=prepEntries(stpOn('run'))[0];TAB='train';NAV=[{screen:'splanFeel',params:{id:e.id}}];render();document.querySelector('#view [onclick*=\"splFeel\"][onclick*=\"hard\"]').click();go('splanSet',{sc:'run',step:'dist'});document.querySelector('#seg-splprog [data-v=\"free\"]').click()",
   read:"[prepEntries(stpOn('run')).map(x=>x.feel).filter(Boolean).join(),splProgTab()]",also:x=>is(x,['hard','free'],'the answer was lost')},   // the tab with no start (28 Dec)
  {name:'every new workout to the watch by itself, and one of them not',
   do:"ST.cal=Object.assign({},ST.cal,{wtp:{id:'wtp',at:1,off:false,date:today(),t:null,sport:'bike',src:'stw',kind:'',stw:'tpl:vo2',steps:stwFromTpl('vo2','bike').steps,ser:'',skip:false,fact:null,name:''}});wtEvery('wtp','apple',true);wtPut('wtp','apple',false)",
   read:"({all:wtwAuto('apple'),one:wtwGoes(calGet('wtp'),'apple')})",
   also:x=>is([x.all,x.one],[true,false],'the choice was not kept')},
  {name:'the pool a swim is sent for',do:"wsPoolSet('50')",read:"({v:viewOf('send.pool',''),g:wsPool()})",also:x=>is(x.g,50,'the pool was not kept')},
  {name:'where a workout file went last',
   do:"ST.cal=Object.assign({},ST.cal,{wsp:{id:'wsp',at:1,off:false,date:today(),t:null,sport:'bike',src:'stw',kind:'',stw:'tpl:vo2',steps:stwFromTpl('vo2','bike').steps,ser:'',skip:false,fact:null,name:''}});wsGo('wsp','karoo')",
   read:"({v:viewOf('send.to','')})",
   also:x=>is(x.v,'karoo','the place was not kept')},
  {name:'Food on Recipes, tapped on its switch',
   do:"NAV=[];TAB='food';render();document.querySelectorAll('.k-seg [role=tab]')[2].click()",
   read:"({v:viewOf('food.scope',''),g:scopeOf('food.scope',FOOD_SCOPES,'log')})",
   also:x=>is(x.g,'recipes','the screen\'s getter did not read the stored mode')},
  /* the recipe catalogue (ui/screen-recipes.js) */
  {name:'Recipes: Dinner, Balanced, High protein and favourites only, each tapped',
   do:"NAV=[];TAB='food';viewSet('food.scope','recipes');render();document.getElementById('rcp_fm').click();document.querySelector('#scrim [onclick=\"rcpMeal(\\'dinner\\')\"]').click();document.getElementById('rcp_fl').click();document.querySelector('#scrim [onclick=\"rcpLevel(\\'balanced\\')\"]').click();document.querySelector('#scrim [onclick*=\"rcpTag\"]').click();closeSheet();document.getElementById('rcp_ff').click()",
   read:"rcpQuery()",
   also:x=>is(x,{meal:'dinner',level:'balanced',tags:['hp'],fav:true},'the catalogue did not read what was chosen')},
  {name:'A heart on a recipe, given and taken back on its page',
   do:"NAV=[];TAB='food';rcpOpen('chili');document.getElementById('rcp_heart').click();NAV=[];rcpOpen('caprese');document.getElementById('rcp_heart').click();document.getElementById('rcp_heart').click()",
   read:"({on:recipeFav('chili'),off:ST.food.rfav.caprese})",
   also:x=>is(x,{on:true,off:0},'a heart is kept as a value, off included')},
  {name:'A product of one\'s own put in a recipe and another taken back out, each on its sheet',
   do:"ST.food.recent=[Object.assign(foodCore(baseById('yog-lf')),{g:150}),Object.assign(foodCore(baseById('raspb')),{g:50})];NAV=[];TAB='food';rcpOpen('yogurt-berries');rcpSwapSheet('gy-0');document.querySelector('#scrim [onclick^=\"rcpTake\"]').click();rcpSwapSheet('strawb');document.querySelector('#scrim [onclick^=\"rcpTake\"]').click();rcpSwapSheet('strawb');document.querySelector('#scrim [onclick*=\",null\"]').click()",
   read:"({own:(recipeSwap('yogurt-berries','gy-0')||{}).base,back:recipeSwap('yogurt-berries','strawb'),kept:ST.food.rswap['yogurt-berries/strawb'].f,at:ST.food.rswap['yogurt-berries/strawb'].at>0})",
   also:x=>is(x,{own:'yog-lf',back:null,kept:null,at:true},'taken back is a value with its time')},
  {name:'A recipe of ours made one\'s own: grams on the pad, one ingredient out, saved to my recipes',
   do:"NAV=[];TAB='food';rcpOpen('yogurt-berries');document.getElementById('rcp_make').click();const g=document.getElementById('rcpo_g0');g.value='300';g.dispatchEvent(new Event('input',{bubbles:true}));document.querySelectorAll('.rcp-del')[2].click();document.querySelector('#view .k-bar [data-save]').click()",
   read:"dishList().filter(d=>d.rcp).map(d=>[d.rcp,d.parts.map(x=>[x.of,x.g])])",
   also:x=>is(x,[['yogurt-berries',[['gy-0',300],['strawb',100]]]],'the origin and the parts are kept')},
  {name:'Cooking now on a recipe, the chicken and the second step ticked by a tap',
   do:"NAV=[];TAB='food';rcpOpen('chicken-rice-broccoli');document.getElementById('rcp_cook').click();document.querySelectorAll('.rcp-ck')[0].click();document.querySelectorAll('.rcp-stb')[1].click()",
   read:"({on:rcpCooking('chicken-rice-broccoli'),ing:[0,1].map(i=>rcpCkHas('rcp.cki',i)),step:[0,1].map(i=>rcpCkHas('rcp.cks',i))})",
   also:x=>is(x,{on:true,ing:[true,false],step:[false,true]},'the screen did not read the ticks back')},
  {name:'A recipe on the shopping list in two portions, one thing ticked in the list',
   do:"NAV=[];TAB='food';rcpOpen('chicken-rice-broccoli');document.querySelector('[data-k=rcp1]').click();document.getElementById('rcp_shop').click();rcpShopOpen();document.querySelector('#view .rcp-tick[onclick^=\"rcpShopGot(0,\"]').click();viewSet('food.scope','recipes')",   // Food's mode is read as Recipes by the row above
   read:"({n:recipeShopN('chicken-rice-broccoli'),got:recipeGot(recipeShopItems()[0].key)})",
   also:x=>is(x,{n:2,got:true},'the list did not read what was chosen')},
  {name:'Analytics on Run, tapped on its switch',
   do:"NAV=[];TAB='prog';render();document.querySelectorAll('.k-seg [role=tab]')[3].click()",
   read:"({v:viewOf('stats.scope',''),g:scopeOf('stats.scope',STATS_SCOPES,'gym')})",
   also:x=>is(x.g,'run','the screen\'s getter did not read the stored mode')},
  {name:'Friends on its Friends tab, tapped on the pinned Feed / Chats / Friends / Together switch',
   do:"CL().token='t';CL().user={handle:'ivan',name:'Ivan'};TAB='me';NAV=[{screen:'crew',params:{}}];render();document.querySelector('.crewseg [role=tab][data-i=\"2\"]').click()",
   read:"({v:viewOf('crew.tab',''),g:crewTab()})",
   also:x=>is(x,{v:'friends',g:'friends'},'the Friends screen did not open on the tab chosen before the reload')},
  /* Location (ui/screen-location.js, docs/redesign/location.md): the city picked from the list, the friends switch, a stored offers off */
  {name:'Location: Bergen picked in the city search',
   do:"NAV=[{screen:'loc',params:{}}];render();locFindCity();LOC_CITIES=[[3161732,'Bergen',60.39,5.32,'NO','\u0411\u0435\u0440\u0433\u0435\u043d',294]];locPickCity(3161732)",
   read:"({c:ST.profile.loc.city,cc:ST.profile.loc.country,s:ST.profile.loc.source,at:ST.profile.loc.at>0,line:locLine(),lang:LANGUAGE()})",
   also:x=>{is([x.c,x.cc,x.s,x.at],['Bergen','NO','list',true],'the stored place');is(x.line,(x.lang==='uk'?'\u0411\u0435\u0440\u0433\u0435\u043d':'Bergen')+', '+new Intl.DisplayNames([x.lang],{type:'region'}).of('NO'),'the row in Settings')}},
  /* no switch on screen since 15 Dec (Ivan: «Не повинно бути цього свіча»); an "off" already stored still holds */
  {name:'Location: local offers off, already in the state',
   do:"ST.profile.locOffers={on:false,at:Date.now()};save();NAV=[{screen:'loc',params:{}}];render()",
   read:"({on:localOffersOn(),at:ST.profile.locOffers.at>0})",
   also:x=>is(x,{on:false,at:true},'the reader did not honour the stored off')},
  {name:'Location: Visible to friends switched on',
   do:"NAV=[{screen:'loc',params:{}}];render();document.querySelectorAll('#view .swrow')[0].click()",
   read:"({on:locPref('share'),shared:locShared()})",
   also:x=>is(x,{on:true,shared:{country:'NO',city:'Bergen'}},'the friends switch')},
  /* the exercise page (Ivan, 15 Dec): Technique picked on its switch and History opened, kept
     for the visit — the page's own NAV entry carries the visit, which a reload restores; a new
     open has none and reads Statistics, folded */
  {name:'the exercise page: Technique picked on its switch, History opened',
   do:"NAV=[];TAB='train';go('ex',{id:'s_bench_press'});document.querySelectorAll('#seg-extab [role=tab]')[1].click();exHistSet(1)",
   read:"(()=>{const v=String(viewOf('ex.tab','')).split(':')[0], p={visit:v};return {tab:exTabOf(p),hist:exViewFor(p,'hist','0'),fresh:exTabOf({})}})()",
   also:x=>is(x,{tab:'tech',hist:'1',fresh:'stats'},'the screen\'s getter did not read the visit\'s tab, or a new open did not start on Statistics')},
  /* the tab shortcuts (ui/tabs.js): the one-time hint, shown the second time the open tab is tapped (Ivan, 20 Dec) */
  {name:'the tab shortcuts hint, seen after tapping the open Food tab twice',
   do:"ST.settings.newDesign=true;ST.settings.tabscHint=false;save();NAV=[];TAB='food';render();const b=()=>document.querySelector('#tabbar button[data-tab=\"food\"]');b().click();b().click()",
   read:"({v:ST.settings.tabscHint,g:tscHintSeen()})",
   also:x=>is(x,{v:true,g:true},'the hint is not kept as seen')},
  /* the Health day strip (ui/screen-health.js): the order of its tiles, set by holding one and dragging it (Ivan, 20 Dec);
     htDrop is what the drag calls on letting go. The weight moved to the front; the drawn strip reads it back. */
  {name:'the order of the Health day strip, the weight tile dragged to the front',
   do:"ST.settings.newDesign=true;NAV=[];TAB='health';render();const ids=[...document.querySelectorAll('#hdaystrip .ht-tile')].map(x=>x.dataset.k);ids.splice(ids.indexOf('weight'),1);ids.unshift('weight');htDrop(ids)",
   read:"({v:ST.settings.todayOrder&&ST.settings.todayOrder[0],g:healthCells()[0].k})",
   also:x=>is(x,{v:'weight',g:'weight'},'the strip did not draw the stored order')},
  /* hiding blocks (ui/card-edit.js, Ivan 20 Dec: one gear per screen puts it into edit mode, an eye per block).
     Each read draws the screen again after the reload and looks for the block: a getter that ignored the stored
     answer would draw it. */
  {name:'Body fat hidden with its eye in Health\'s edit mode, then Done',
   do:"ST.settings.newDesign=true;NAV=[];TAB='health';render();document.querySelector('.ced-foot .k-btn').click();document.querySelector('[data-card=\"fat\"]').click();document.querySelector('.ced-done .k-btn').click()",
   read:"({v:ST.settings.cards.fat,g:cardOn('fat'),drawn:cardBlock('fat',bodyFat(),{tab:'-'})!==''})",
   also:x=>is(x,{v:false,g:false,drawn:false},'the hidden block came back after a reload')},
  {name:'the Injury tile hidden in Health\'s edit mode',
   do:"ST.settings.newDesign=true;NAV=[];TAB='health';render();document.querySelector('.ced-foot .k-btn').click();document.querySelector('#hdaystrip [data-k=\"pain\"]').click();document.querySelector('.ced-done .k-btn').click()",
   read:"(()=>{NAV=[];TAB='health';render();const e=document.querySelector('#hdaystrip [data-k=\"pain\"]');return {v:ST.settings.cards['tpain'],drawn:!!e&&!e.classList.contains('ced-toff')}})()",
   also:x=>is(x,{v:false,drawn:false},'the hidden tile came back after a reload')},
  {name:'Health left in edit mode stays in edit mode',
   do:"ST.settings.newDesign=true;NAV=[];TAB='health';render();document.querySelector('.ced-foot .k-btn').click()",
   read:"(()=>{NAV=[];TAB='health';render();return {v:viewOf('cards.edit',''),g:cedOn('health'),eyes:document.querySelectorAll('.ced-b[data-card]').length>0}})()",
   also:x=>is(x,{v:'health',g:true,eyes:true},'edit mode was dropped by a reload')},
  /* breathing with a rhythm (ui/breath.js): the rhythm, the minutes, the sound, and the sound silenced in a session */
  {name:'the breathing rhythm, 4-7-8 tapped',
   do:"ST.settings.sportRun='';NAV=[{screen:'breath'}];render();document.querySelector('#br_pat').children[2].click()",
   read:"({v:viewOf('breath.pat',''),g:brPat()})",also:x=>is(x,{v:'478',g:'478'},'the rhythm was not kept')},
  {name:'the breathing length, 10 minutes tapped',
   do:"ST.settings.sportRun='';NAV=[{screen:'breath'}];render();document.querySelectorAll('#seg-br_len button')[2].click()",
   read:"({v:viewOf('breath.min',0),g:brMin()})",also:x=>is(x,{v:10,g:10},'the length was not kept')},
  {name:'the breathing sound, the bowl tapped, then silenced in the session',
   do:"ST.settings.sportRun='';NAV=[{screen:'breath'}];render();document.querySelectorAll('#seg-br_kind button')[1].click();brStart();document.querySelector('#br_snd').click();ST.settings.sportRun='';save();NAV=[];render()",
   read:"({v:viewOf('breath.snd',''),m:viewOf('breath.mute',0),g:brSnd()})",also:x=>is(x,{v:'bowls',m:1,g:'off'},'the sound was not kept')},
  /* cardio started in the app (ui/cardio.js; Ivan, 27 Dec) */
  {name:'where the cardio is done, and the machine chosen there',
   do:"ST.settings.sportRun='';NAV=[{screen:'cstart',params:{}}];render();document.querySelectorAll('#seg-cd_place button')[1].click();document.querySelector('.cd-tile[data-k=\"row\"]').click();NAV=[];render()",
   read:"({p:cardioPlaceNow(),k:cardioPicked('').k})",also:x=>is(x,{p:'home',k:'row'},'the choice was not kept')},
  {name:'the kind of run chosen from the Run page',
   do:"ST.settings.sportRun='';NAV=[{screen:'cstart',params:{mode:'run'}}];render();document.querySelector('.cd-tile[data-k=\"trail\"]').click();NAV=[];render()",
   read:"({k:cardioPicked('run').k})",also:x=>is(x,{k:'trail'},'the choice was not kept')},
  /* the bar back to a running session (ui/workout-bar.js; Ivan, 22 Dec): folded to the side with its own key */
  {name:'the bar of a running session, folded to the side',
   do:"ST.settings.sportRun='yoga@'+(Date.now()-60000);NAV=[];TAB='food';render();document.querySelector('.wkfoldb').click();ST.settings.sportRun='';save();render()",
   read:"({v:viewOf('bar.fold',0),g:wkbFolded()})",also:x=>is(x,{v:1,g:true},'the fold was not kept')},
  {name:'the folded session tab, dragged to the left edge half way up (Ivan, 22 Dec)',
   do:"wkbPlaceSet(true,.5);save()",
   read:"({v:viewOf('bar.at',''),g:wkbPlace()})",also:x=>is(x,{v:'l@0.5',g:{left:true,up:.5}},'the place was not kept')},
  /* the crew (ui/crew-look.js): a chat's background */
  {name:'a chat background, Dusk picked in its sheet',
   do:"clBgSet('dusk');closeSheet()",
   read:"({v:viewOf('chat.bg',''),g:chatBg()})",
   also:x=>is(x.g,'dusk','the getter did not read the stored background')},
  /* friend competitions (ui/screen-compete.js, Ivan, 20 Dec): the board's tab and the whole list opened in place */
  {name:'the competition board: Strength growth picked on its switch',
   do:"NAV=[{screen:'crew',params:{}}];TAB='me';go('compete');document.querySelectorAll('#seg-compete_tab [role=tab]')[1].click()",
   read:"({v:viewOf('compete.tab',''),g:cpTabOf()})",
   also:x=>is(x,{v:'grow',g:'grow'},'the screen\'s getter did not read the stored tab')},
  {name:'the competition board: all friends opened under your card',
   do:"CL().token='t';CL().user={handle:'ivan',name:'Ivan'};CPPLANSENT=true;"+
      "COMPETE={data:{people:[{handle:'ivan',name:'Ivan',me:true,w:[],plan:{}}].concat(['Masha','Olena','Taras','Iryna'].map(function(n,i){return{handle:'f'+i,name:n,ava:null,me:false,w:[],plan:{}}}))},busy:false,err:false};"+
      "viewSet('compete.seen',addDays(weekStart(today()),-7));NAV=[{screen:'crew',params:{}}];TAB='me';go('compete');document.querySelector('.cp-more').click();"+SIGNBACK,
   read:"({v:viewOf('compete.all',''),g:cpAllOpen()})",
   also:x=>is(x,{v:'1',g:true},'the screen\'s getter did not read the stored choice')},
  {name:'Compare: all lifts opened under the shared ones',
   do:"CL().token='t';CL().user={handle:'ivan',name:'Ivan'};CPVS={handle:'masha',data:{them:{handle:'masha',name:'Masha',ava:null},best:[['s_hip_thrust',140]]},busy:false,err:false};"+
      "TAB='me';NAV=[{screen:'crew',params:{}},{screen:'vs',params:{handle:'masha'}}];render();document.querySelector('.cp-vsall').click();"+SIGNBACK,
   read:"({v:viewOf('compete.vsAll',''),g:cpVsAll()})",
   also:x=>is(x,{v:'1',g:true},'the screen\'s getter did not read the stored choice')},
  /* Share your week, the card editor (ui/screen-compete.js, Ivan, 21 Dec: «Я б дав би людині можливість редагувати, поділитися»):
     style C, the square and the first item switched off, each tapped on the editor itself */
  {name:'Share your week: style C, the square and one item off, tapped in the card editor',
   do:"CL().token='t';CL().user={handle:'ivan',name:'Ivan'};CPPLANSENT=true;"+
      "COMPETE={data:{people:[{handle:'ivan',name:'Ivan',me:true,w:[],plan:{}},{handle:'f0',name:'Masha',ava:null,me:false,w:[],plan:{}}]},busy:false,err:false};"+
      "NAV=[{screen:'crew',params:{}},{screen:'compete',params:{}}];TAB='me';go('cpShare',{w:addDays(weekStart(today()),-7)});"+
      "document.querySelector('.cps-st[data-st=C]').click();"+
      "document.querySelector('#view .k-chip[onclick*=square]').click();"+
      "document.querySelector('.cps-sw .swrow').click();"+
      SIGNBACK,
   read:"({s:viewOf('share.cp.style',''),f:viewOf('share.cp.fmt',''),o:viewOf('share.cp.off',''),g:[cpsStyle(),cpsFmt(),cpsOff().join(',')]})",
   also:x=>{is([x.s,x.f],['C','square'],'the stored style and format');
     is(x.o.split(',').length,1,'exactly the one item tapped is off');
     is(x.g,['C','square',x.o],'the editor\'s getters did not read the stored choices')}},
  /* Priority muscles (Ivan, 22 Dec, variant 1), on the resting plan of the block-length row: the weekly report above edits the active one.
     The plan changed and then every muscle unticked; and, last, a tick that is not applied yet. */
  {name:'Priority muscles: the plan changed, then every muscle unticked — none is what stays',
   do:"NAV=[];const m=ST.mesos.find(x=>x.name==='Block length probe');"+
      "go('planPrio',{id:m.id});prioTap(m.id,'back');prioSave(m.id);go('planPrio',{id:m.id});prioTap(m.id,'back');prioSave(m.id)",
   read:"(function(){const m=ST.mesos.find(x=>x.name==='Block length probe');return{v:m.prio&&m.prio.v,at:!!(m.prio&&m.prio.at>0)}})()",
   also:x=>is(x,{v:[],at:true},'an empty list with its stamp')},
  {name:'Priority muscles: chest ticked, the plan not changed yet',
   do:"NAV=[];const m=ST.mesos.find(x=>x.name==='Block length probe');go('planPrio',{id:m.id});prioTap(m.id,'chest')",
   read:"(function(){const m=ST.mesos.find(x=>x.name==='Block length probe');return{p:prioPicked(m,m.id),plan:prioOf(m)}})()",
   also:x=>is(x,{p:['chest'],plan:[]},'the tick kept, the plan as it was')},
  /* Peak for a record (Ivan, 21 Dec): the lifts ticked, the weeks chosen, then started and postponed */
  {name:'Peak for a record: bench ticked and 3 weeks picked on its chip, before the start',
   do:"NAV=[];go('peak');peakPickToggle('s_bench_press');go('peakPlan');[...document.querySelectorAll('#pk-plan .k-chip')][0].click()",
   read:"({p:peakPicks(),w:peakWeeksPicked()})",
   also:x=>is(x,{p:['s_bench_press'],w:3},'the getters did not read the stored lift and weeks')},
  /* Peak follow-up (Ivan, 21 Dec: «3 повторення, чи одне повторення може обрати людина»): the test type and its day,
     picked before the start (the row below starts the plan with them), then the type changed once it runs */
  {name:'Peak for a record: 3 reps and a later test day picked before the start',
   do:"NAV=[];const m=ST.mesos.find(x=>x.active);m.peak=null;go('peakPlan');"+
      "[...document.querySelectorAll('#pk-plan .k-chip')][3].click();go('peakDate');[...document.querySelectorAll('#pk-date .k-row:not(.pk-dim)')][1].click()",
   read:"({r:peakRepsPicked(),d:peakDatePicked(),want:peakDateOptions(ST.mesos.find(x=>x.active),peakWeeksPicked(),today()).filter(o=>!o.guard)[1].date})",
   also:x=>{is(x.r,3,'the getter did not read the stored test type');is(x.d,x.want,'the getter did not read the stored test day')}},
  {name:'Peak for a record: started, then the test morning postponed — the new date stands',
   /* a short night (330 min against about 470) so the morning asks; the first of the two buttons is Postpone */
   do:"NAV=[];const m=ST.mesos.find(x=>x.active);m.peak=null;go('peakPlan');peakStartTap();"+
      "for(let i=1;i<=20;i++){const k=addDays(today(),-i);ST.daily[k]=Object.assign({},ST.daily[k],{sleep:{total:460+(i%3)*10}})}"+
      "ST.daily[today()]=Object.assign({},ST.daily[today()],{sleep:{total:330}});"+
      "m.peak=Object.assign({},m.peak,{test:today()});save();go('peakTest');document.querySelector('#pk-test .pk-two button').click()",
   read:"(function(){const p=peakOf(ST.mesos.find(x=>x.active));return p&&{test:p.test,want:addDays(today(),3),from:p.moved&&p.moved.from,today:today(),why:p.moved&&p.moved.why,lifts:p.lifts,at:p.at>0}})()",
   also:x=>is([x.test,x.from,x.why,x.lifts,x.at],[x.want,x.today,'ready',['s_bench_press'],true],'postponed 3 days from today, and why')},
  {name:'Peak for a record: started on 3 reps, then switched to 1 rep on its chip — the plan keeps 1',
   do:"NAV=[];go('peakPlan');[...document.querySelectorAll('#pk-plan .k-chip')][0].click()",
   read:"(function(){const p=peakOf(ST.mesos.find(x=>x.active));return p&&{r:p.reps,at:p.at>0,n:peakReps(p)}})()",
   also:x=>is(x,{r:1,at:true,n:1},'the plan\'s test type after a reload')},
  {name:'Share my activity: a year, the square, another figure on top',
   do:"ST.activities=(ST.activities||[]).concat({id:'shsp1',type:'run',date:today(),dur:30},{id:'shsp2',type:'bike',date:today(),dur:40});save();NAV=[];TAB='prog';shareSports();"+
      "document.querySelectorAll('#view .k-seg button')[2].click();[].find.call(document.querySelectorAll('.spsh-fig'),b=>/'bike'/.test(b.getAttribute('onclick'))).click();"+
      "[].find.call(document.querySelectorAll('#view .k-chip'),b=>/square/.test(b.getAttribute('onclick'))).click();NAV=[];render()",
   read:"({r:viewOf('share.sp.r',''),f:viewOf('share.sp.fmt',''),k:viewOf('share.sp.fig',''),g:[shspRange(),shspFmt(),shspData().lead]})",
   also:x=>is(x,{r:'y',f:'square',k:'bike',g:['y','square','bike']},'the picture came back with other choices')},
  {name:'Share my activity: the How far card picked for a month with a run',
   do:"ST.activities=(ST.activities||[]).concat({id:'shspf1',type:'run',date:today(),dur:40,dist:10.5});save();NAV=[];TAB='prog';go('shareSports');"+
      "[].find.call(document.querySelectorAll('#view .k-chip'),b=>/shspSetKind\\('far'/.test(b.getAttribute('onclick'))).click();NAV=[];render()",
   read:"({k:viewOf('share.sp.kind',''),g:shspKind(shspData())})",
   also:x=>is(x,{k:'far',g:'far'},'the distance card came back as the sports card')},
  /* the workout share sheet on the finish screen (ui/share-card.js): which card, which size, the photo on or off */
  {name:'Share workout: the fun-fact card in 1:1 picked in its sheet, the photo left out',
   do:"NAV=[];if(!ST.draft){const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))}"+
      "const s0=ST.draft.entries[0].sets[0];if(!s0.done){s0.w=s0.w||40;s0.reps=s0.reps||8;s0.done=true;save()}"+
      "shareFinKind('fact');shareFinFmt('square');shareFinPhotoUse('off');closeSheet()",
   read:"({k:viewOf('share.kind',''),f:viewOf('share.fmt',''),p:viewOf('share.photo',''),g:(function(){const s=shareFinSpec();return s&&[s.kind,s.fmt,s.usePhoto,s.can.fact]})()})",
   /* With no picture of an object in the app yet, the fun fact is not offered and the sheet draws the photo card;
      the choice is kept for when the pictures come. */
   also:x=>{is([x.k,x.f,x.p],['fact','square','off'],'the stored choices');
     is(x.g,[x.g[3]?'fact':'photo','square',false,x.g[3]],'the sheet\'s getter did not read the stored choices')}},
  {name:'the period of «Body composition» on Body, 12 weeks picked from its chip (Ivan, 21 Dec: version 3)',
   /* two made-up tape check-ins (tape.json) so the card is drawn */
   do:"ST.profile.sex='m';ST.profile.height=181;ST.profile.ms=(ST.profile.ms||[]).concat([{date:addDays(today(),-14),neck:37.5,abdomen:81,waist:79},{date:addDays(today(),-49),neck:38.5,abdomen:82,waist:79}]);save();"+
      "NAV=[];go('body');render();document.querySelector('#rccard .rcper').click();[...document.querySelectorAll('#scrim .rcopt')][3].click()",
   read:"({v:ST.settings.view['recomp.per'],r:rcPer()})",
   also:x=>is(x,{v:12,r:12},'the getter did not read the stored period')},
  /* near the end (they add Snow and change the modes), season first: it adds Snow, which the modes row then reads as it stands */
  {name:'Ski & snowboard on the season before, tapped on its ‹',
   do:"const was=viewOf('sport.scope','');ST.activities=(ST.activities||[]).concat("+JSON.stringify(SNOW)+");save();smoAdd('snow');NAV=[];TAB='train';viewSet('sport.scope','snow');render();"+
      "document.querySelector('#smo_season .smo-snav').click();viewSet('sport.scope',was);NAV=[];TAB='train';render()",
   read:"({v:viewOf('sport.season',''),g:smoSeasonCur(smoActs('snow')),n:smoSeasonsOf(smoActs('snow')).map(s=>s.id)})",
   also:x=>{is(x.g,x.n[1],'the screen shows the season before the newest');is(x.v,x.g,'the getter did not read the stored season')}},
  {name:'«Say each run aloud», switched on during a day on snow (ui/snow.js)',
   do:"const was=ST.settings.sportRun||'',n=Date.now(),g=viewOf('ride.gps','1'),open=GPS_OPEN;viewSet('ride.gps','1');GPS_OPEN=true;GPSM.st='on';ST.settings.sportRun='snow@'+(n-60000)+'@0@c:snowboard:out:'+(n-60000)+':::@'+n;NAV=[{screen:'srun'}];render();"+
      "[...document.querySelectorAll('#view .swrow')].find(e=>e.textContent.includes(t('ptile.snSay'))).click();GPS_OPEN=open;GPSM.st='';viewSet('ride.gps',g);ST.settings.sportRun=was;save();NAV=[];TAB='train';render()",
   read:"({v:viewOf('snow.say','0'),g:snowSays()})",
   also:x=>is([x.v,x.g],['1',true],'the switch was not stored')},
  {name:'Sport modes: Swim hidden with its eye and moved to the top, Meditation added from the picker — all inside «Редагувати екран» (Ivan, 21 Dec)',
   do:"const was=viewOf('sport.scope',''),ed=viewOf('cards.edit','');NAV=[];TAB='train';viewSet('sport.scope','gym');viewSet('cards.edit','');render();document.querySelector('.ced-foot button').click();"+
      "document.querySelector('#smo_list [data-k=swim] .ced-b').click();"+
      "smoMoved(null,[...document.querySelectorAll('#smo_list [data-sortrow]')].findIndex(r=>r.dataset.k==='swim'),0);"+
      "document.querySelector('#smo_add').click();smoPick('meditate');NAV=[];TAB='train';render();document.querySelector('.ced-done .k-btn').click();if(viewOf('cards.edit','')!=='')throw new Error('Done did not leave edit mode');viewSet('sport.scope',was);viewSet('cards.edit',ed)",
   read:"({v:ST.settings.sportModes,l:smoList().map(m=>(m.on?'':'-')+m.k),s:smoShown()})",
   also:x=>{is(x.l[0],'-swim','Swim, hidden, is first');ok(x.s[0]==='gym'&&x.s.indexOf('swim')<0&&x.s.indexOf('meditate')>0,'the switch: '+x.s.join())}},
  /* "How was your day" on the finish screen (ui/screen-finish.js wellBlock): an answer is kept the moment it is
     tapped — there is no confirm button to lose it behind (Ivan, 21 Dec). */
  {name:'energy, tapped on the finish screen\'s "How was your day"',
   do:"NAV=[];if(SHEET)closeSheet();if(!ST.draft){const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))}"+
      "NAV=[{screen:'finish',params:{}}];render();document.querySelectorAll('#view .scale')[1].children[1].click()",
   read:"(privDay(today())||{}).energy", also:x=>is(x,1,'the second answer to Energy')},
  /* a family's invitation (ui/screen-family.js famCard): «add my items» switched off on the card, then the page reloaded */
  {name:'«Add my items to it» switched off on a family invitation',
   do:"localStorage.setItem(FAMKEEP_KEY,JSON.stringify({[CL().user.id]:{me:CL().user.handle,max:5,fam:null,incoming:[{id:'i9',n:2,from:{handle:'olia',name:'Olia',ava:null}}]}}));const was=viewOf('food.scope','log');FAMSEEN=Date.now();ST.food.rshopx={'egg-raw':{at:2,on:1,b:'egg-raw',f:null,t:'',g:0,n:10}};save();viewSet('fam.mine',1);NAV=[];TAB='food';viewSet('food.scope','shop');render();document.getElementById('fam_mine').click();viewSet('food.scope',was);NAV=[];render()",
   read:"viewOf('fam.mine',1)",
   also:x=>is(x,0,'the switch did not store off')},
  /* learning the app (ui/guide.js): a tip closed with its ×, then Settings › Learn the app › Tips on screens off.
     The tip is the card a screen draws (guideTip), drawn here because this lifter has long passed Analytics' empty start. */
  {name:'a first-time tip closed with its ×',
   do:"document.body.insertAdjacentHTML('beforeend','<div id=\"gdtip\">'+guideTip('prog','T','S',true)+'</div>');document.querySelector('#gdtip .gd-x').click();const e=document.querySelector('#gdtip');if(e)e.remove()",
   read:"({v:guideState().t_prog,drawn:guideTip('prog','T','S',true)!==''})",
   also:x=>is(x,{v:true,drawn:false},'the closed tip came back after a reload')},
  {name:'Tips on screens switched off in Settings › Learn the app',
   do:"setSheet();go('guide');document.querySelector('#gd_tips').click()",
   read:"(()=>{NAV=[{screen:'guide',params:{}}];render();const sw=document.querySelector('#gd_tips');return {v:guideState().tips,on:guideTipsOn(),sw:sw&&sw.getAttribute('aria-checked')}})()",
   also:x=>is(x,{v:false,on:false,sw:'false'},'tips came back on after a reload')},
  /* Last, because it switches the questions off: "Stop asking", confirmed in its question, stays off. */
  {name:'"Stop asking" how the day was, confirmed in the Strategy sheet',
   do:"NAV=[];feelSheet();document.querySelector('#scrim .wellstop').click();document.querySelector('#scrim .wellq .k-btn.danger').click()",
   read:"asksWellbeing()", also:x=>is(x,false,'the questions came back on')}
];

(async function(){
  const p=await boot({lang:'uk',seed:'lifter'});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}

  const before=[];
  for(const c of CONTROLS){
    if(c.do)await p.page.evaluate(new Function(c.do));
    before.push(await p.page.evaluate(new Function('return ('+c.read+')')));
  }

  /* Closed and reopened: the app comes back off storage, nothing else. */
  await p.page.reload({waitUntil:'load'});
  await p.page.waitForTimeout(700);

  for(let i=0;i<CONTROLS.length;i++){
    const c=CONTROLS[i], was=before[i];
    const now=await p.page.evaluate(new Function('return ('+c.read+')'));
    t(c.name+' survives a reload',function(){
      ok(was!=null&&!(typeof was==='object'&&!Object.keys(was).length),
        'the control was never actually set, so this row proves nothing: '+JSON.stringify(was));
      is(now,was,'changed, reopened, and it is not what it was:');
      if(c.also)c.also(now);
    });
  }

  t('the reload drew the app without errors',function(){ok(p.clean(),p.errors.join(' ; '))});

  /* A view choice reaches storage in the same breath, not on the next
     redraw that happens to save for its own reasons. Read straight out of
     localStorage, because that is the only way to tell the two apart. */
  const wrote=await p.page.evaluate(function(){
    viewSet('probe.save','x');
    try{const raw=JSON.parse(localStorage.getItem(KEY));return raw.settings.view['probe.save']}catch(e){return 'unreadable: '+e.message}
  });
  t('a view choice is in storage the moment it is made',function(){
    is(wrote,'x','viewSet did not write through, so the choice survives only if something else saves');
  });

  /* And the one the merge used to undo: a choice carries when it was made,
     so a device holding an older copy cannot hand it back. */
  const stamped=await p.page.evaluate(function(){return typeof ST.food.phase.at==='number'});
  t('a chosen rate is stamped with when it was chosen',function(){
    ok(stamped,'the phase carries no `at`, so a stale device will overwrite it on the next sync');
  });

  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
