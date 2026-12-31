/* Layout lint — rule 12. Every screen of the running app (test/probe.js), on
   three iPhones, in both languages, and with the keyboard up on screens that
   take typing, is measured for the mistakes Ivan kept finding by hand:

     h-scroll    the page can be dragged sideways
     off-x       something sticks out past the screen edge
     spill       text runs out of its own box
     clip        a box that hides its overflow and is shorter than what is in
                 it, so a line of its text is cut off or hidden (Ivan, 10 Dec,
                 on the concept: a card of fixed height cut its last row —
                 Form −9, Theme/language/units, Weekly report, the lifts list).
                 A deliberate clamp (-webkit-line-clamp) is not a fault
     tap         a control smaller than 44 px (40 px inside a logger set row)
     centre      a button's content more than 1.5 px off its centre
     stick       a block's heading glued to the card above it (under 8 px)
     hgap        a group heading glued to the card under it (under 8 px)
     sgap        two blocks of a sheet closer than the sheet's gap token (16 px) or overlapping:
                 the sheet body is a gap container (Ivan, 13 Dec: an explanation sat on its button)
     tight       a paragraph and a control or surface stacked with less than --sp-2 (8 px)
                 between them, anywhere: 'touch' only knew surfaces against surfaces, so a paragraph
                 glued to a button passed
     touch       two surfaces (cards, chips, fields, bars) glued together or
                 overlapping, with no gap between them
     under-nav   the end of the page hidden under the tab bar
     bar-float   a bottom bar that is not on the bottom edge
     under-bar   the end of the page hidden under the screen's own bottom bar
     blank-bar   a bottom bar with nothing visible in it (its Save not yet shown)
                 that still paints its surface, a blank slab over the scrolling page
                 (Ivan, 20 Dec: «Якийсь чорний блок скролиться який перекриває контент»)
     old-back    the old blue "‹ Назад" text link instead of the kit's back
     title-gap   the screen title (uiTitle / uiScreen) is not one --sp-4
                 (16 px) above the first block (Progress had 0, Activities 32)
     title-raw   a screen title drawn by hand instead of uiTitle / uiScreen
     info-over-text  an (i) glyph lying over the text it explains (or any other text near it)
     x-scroll    a box that scrolls sideways and is not one of the deliberate
                 strips (HSCROLL): its content is wider than it
     x-axis      a box that scrolls up and down and leaves its x axis open
                 (overflow-y:auto alone makes overflow-x auto), so iOS lets
                 a finger drag it sideways even when nothing is wider
     seg         a segmented switch (role=tablist, or .seg with two buttons or more) not drawn by the
                 kit's one component, uiSeg (Ivan, 11 Dec 21:16: «one size, pinned, glass, icons»).
                 Today's others are on the list, which only shrinks as screens move onto uiSeg
     sep         a paragraph that starts on the separator line of the row above it, closer than --sp-2
     x-wide      content wider than a layer (page, sheet, search, chat): the
                 second way a screen ends up dragged or cut off at the side

   Sheets are drawn too (the list shared with the language sweeps, plus the
   plan's exercise sheet) and checked for the three x- rules, on every iPhone,
   in both languages, and with the keyboard up where they take typing.

   Themes do not move anything, so geometry is measured once; colours are the
   screenshots' job. Known violations are listed in layout-lint.baseline.json:
   a NEW one fails the test (and so blocks the push), a fixed one must be
   taken out of the list. The list may only get shorter.

   `node test/layout-lint.test.js --report` prints every violation, grouped by
   screen. `--prune` takes fixed ones out of the list. `--rebaseline` rewrites
   it whole (only when Ivan agrees). */
const fs=require('fs'),path=require('path');
const {boot,SIGNBACK}=require('./probe.js');
const DFILL=require('./day-fill-seed.js');
const {AN_LINT}=require('./food-an-seed.js');
const BASE=path.join(__dirname,'layout-lint.baseline.json');
const REPORT=process.argv.includes('--report'), REBASE=process.argv.includes('--rebaseline'), PRUNE=process.argv.includes('--prune');

const DEVICES=[['se',375,667],['13',390,664],['max',430,739]];
const LANGS=['uk','en'];
/* One fixed afternoon: what is due, the food timeline's "now" and the week of
   the plan all follow the clock, and a lint that changed with the hour of the
   run would fail at night on code nobody touched. */
const LINT_CLOCK='2026-12-05T14:00:00+01:00';
/* The only things allowed to scroll sideways: strips of cards, days, weeks,
   dots and charts that move their own content inside a still screen. Swipe
   rows move with a transform, not a scroll, so they need no entry. A new
   strip is added here on purpose, never to silence the check. */
/* .k-segstrip: the segmented switch's own slider (uiSeg, kit.js) — Ivan's decision 11 Dec 21:16: what does not
   fit in a switch scrolls sideways. The exception is this component only; a switch drawn any other way is 'seg'. */
/* .fs-cards, .fs-quiet: the first run's programs and its three quiet ways out (Ivan, 22 Dec: what runs into
   the edge is better made a slider). .plstrip: the gyms and the folders of My programs (Ivan, 24 Dec). .pro-strip: the cards of the Pro page (Ivan, 25 Dec: «Що доступно повинно бути слайдером»). */
const HSCROLL='.gy-car,.fselacts,.dashrow,.hstrip,.dots,.weeks,.vcscroll,.chartbox,.exreps,.daystrip,.favrow,.recslides,.k-segstrip,.exchips,.rc-pick,.fs-cards,.fs-quiet,.fsp-strip,.lk-foc,.lk-mus,.lk-time,.frstrip,.pt-strip,.plstrip,.pro-strip,.sb-zs,.pp-sets';
/* The layers a screen lives in: nothing inside them may be wider than they are. */
const LAYERS='#view,main,.scrim,.sheet,.sfscroll,.srch,.srchbody,.chatv,.thread';
const XCHECKS=['h-scroll','off-x','x-scroll','x-axis','x-wide'];
const {SAY_SEED,SAY_HEAR,SAY_ASK,SAY_CAM,SAY_SCAN,SAY_PHOTO,SHR_SCREENS,SHEETS:SWEEP_SHEETS,PRIO_SEED,PK_SEED,PK_DONE,PK_HARD}=require('./sweep.js');
/* Sheets: open over a plain screen. A sheet that cannot open on the fixture
   (it needs something the lifter has not got) is skipped, as in the sweeps. */
/* «Body composition» needs two tape check-ins, a sex and a height, which the lifter fixture has not: RC_SEED
   keeps what was there and puts in the two newest made-up tapes (made/tape.json, as days before today), with the
   reminder off so the Body screen shows the card and not the reminder's day picker; RC_UNDO, at the start of the
   next entry, puts the fixture back, so no other screen is measured on a state it was never measured on. */
const RC_SEED="if(!window.__rcKeep)window.__rcKeep=JSON.stringify({ms:ST.profile.ms||[],sex:ST.profile.sex,height:ST.profile.height,rem:ST.settings.msRemind});"+
  "ST.profile.sex='m';ST.profile.height=176;ST.profile.ms=[{date:addDays(today(),-14),neck:37.5,abdomen:81,waist:79},{date:addDays(today(),-49),neck:38.5,abdomen:82,waist:79}];ST.settings.msRemind=false;";
/* My programs with two gyms, a label and a folder open; PLG_UNDO, at the start of the entry after them, takes the
   gym and the choices back, so no screen drawn later has two gyms. Put in again where a test has given back the state it began with. */
const PLG="if(!window.__plg||!planFolders().length||!planLabels().length){window.__plg=JSON.stringify({g:ST.profile.gyms||null,c:ST.profile.gymCur,p:ST.plans||null,m:ST.mesos});"+
  "const a=programMeso('fb3',null,3),b=programMeso('ul4',null,4);a.active=b.active=false;ST.mesos.push(a,b);const h=gymAdd('Garage'),f=planFolderAdd('2029');"+
  "planFolderLook(f,{pic:'f-sun'});planGymSet(a,h);planGymSet(b,h);planMove(a,f);const l=planLabelAdd('Light','green');planLabelSet([a.id,b.id],l,true)}";
/* The folder open on My programs is kept on the list's place in NAV (screen-plans.js plansOpenSet), not as a view choice. */
const PLO="params:{open:(planFolderNamed('2029')||{}).id}";
const PLG_UNDO="if(window.__plg){const k=JSON.parse(window.__plg);ST.profile.gyms=k.g||undefined;ST.profile.gymCur=k.c;ST.plans=k.p||undefined;ST.mesos=k.m;viewSet('plans.gym','');window.__plg=null}";
const RC_UNDO="if(window.__rcKeep){const k=JSON.parse(window.__rcKeep);ST.profile.ms=k.ms;ST.profile.sex=k.sex;ST.profile.height=k.height;ST.settings.msRemind=k.rem;window.__rcKeep=null}";
/* The check-in: a tape and photos of late November, Saturday the measuring day; CK_UNDO puts the fixture back. */
const CK_SEED="if(!window.__ckKeep)window.__ckKeep=JSON.stringify({ms:ST.profile.ms||[],bp:ST.profile.bp||[],bw:ST.profile.bw||[],day:msSet().day});ST.settings.msDay=5;ST.profile.bw=[{date:'2026-12-01',kg:82.9}];";
const CK_UNDO="if(window.__ckKeep){const k=JSON.parse(window.__ckKeep);ST.profile.ms=k.ms;ST.profile.bp=k.bp;ST.profile.bw=k.bw;ST.settings.msDay=k.day;ST.settings.ckSkipP='';window.__ckKeep=null}";
/* The week's analysis with a measurement in it: the made-up week of food (food-week.json) repeated over
   four weeks and a weigh-in every other day, on a cut, the arithmetic open; WA_UNDO puts the fixture back. */
const WA_FOOD=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','made','food-week.json'),'utf8'));
const WA_SEED="if(!window.__waKeep)window.__waKeep=JSON.stringify(ST);(function(){const D="+JSON.stringify(Object.values(WA_FOOD.days))+";"+
  "ST.profile.sex='m';ST.profile.height=176;ST.food.log=[];ST.profile.bw=[];ST.food.plan=null;ST.food.checkins=[];ST.food.lastCheckIn=null;"+
  "for(let i=1;i<=30;i++){const x=D[i%D.length];ST.food.log.push({id:'wa'+i,date:addDays(today(),-i),t:720,name:'day',g:100,per:{kcal:x.kcal,p:x.p,c:x.c,f:x.f},meal:'M'});if(i%2===0)ST.profile.bw.push({date:addDays(today(),-i),kg:78+i*0.02})}"+
  "ST.food.goals="+JSON.stringify(WA_FOOD.goals)+";ST.profile.goal='cut';startPhase({kind:'cut',preset:'rec',start:addDays(today(),-40)})})();";
const WA_UNDO="if(window.__waKeep){ST=JSON.parse(window.__waKeep);syncBaseReset();window.__waKeep=null}";   // the whole state: a phase started is remembered as a decision too
const SHEETS=SWEEP_SHEETS.map(([name,fn,args])=>({id:'sheet:'+name,go:"NAV=[];TAB='train';render();try{"+fn+"("+(args||'')+")}catch(e){}"}))
  .concat(require('./vol-seed.js').SHEETS,[{id:'sheet:recomp info',go:RC_SEED+"NAV=[{screen:'body'}];render();rcInfo()"},
    {id:'sheet:recomp period',go:RC_SEED+"NAV=[{screen:'body'}];render();rcPerSheet()"},
    {id:'sheet:recomp tips',go:RC_SEED+"NAV=[{screen:'body'}];render();rcTips()"},
    {id:'sheet:plan exercise',go:RC_UNDO+"NAV=[{screen:'mesoEdit',params:{id:ST.mesos.find(m=>m.active).id}}];render();peSlot(0,0)"},
    /* a supplement of one's own from the card: the note, the reminder, and later while a dose waits */
    {id:'sheet:supplement',go:"NAV=[];TAB='food';render();(function(){var d=suppCustom().find(function(x){return x.n==='Vitamin K2'})||suppSaveCustom({n:'Vitamin K2',note:'With breakfast, from the pharmacy',sched:{kind:'daily',start:today()},times:['00:01']});suppEntry(d.id);suppDropCustom(d.id)})()"},
    /* a programme's sheet and the question asked before switching away from a block */
    {id:'sheet:plan',go:"NAV=[{screen:'plans'}];render();planSheet(ST.mesos[0].id)"},
    {id:'sheet:plan page exercise',go:RC_UNDO+"NAV=[{screen:'plans'},{screen:'planView',params:{id:ST.mesos[0].id}}];render();planViewSlot(ST.mesos[0].id,0,0)"},
    {id:'sheet:plans plus',go:"NAV=[{screen:'plans'}];render();planPlusSheet()"},
    {id:'sheet:plan gym',go:PLG+"NAV=[{screen:'plans',"+PLO+"}];render();planGymSheet(ST.mesos[ST.mesos.length-1].id)"},
    {id:'sheet:plans to folder',go:PLG+"PLSEL={};PLSEL[ST.mesos[ST.mesos.length-1].id]=1;NAV=[{screen:'planSel'}];render();planSelMoveSheet()"},
    {id:'sheet:plan move',go:PLG_UNDO+"if(!planFolders().length){const x=programMeso('fb3',null,3);x.active=false;ST.mesos.push(x);const f=planFolderAdd('2027',{color:'blue',icon:'flame'});planFolderAdd('2028');planMove(ST.mesos[0],f);planLookSet(ST.mesos[0],{color:'pink',icon:'star'});}NAV=[{screen:'plans'}];render();planMoveSheet(ST.mesos[0].id)"},
    {id:'sheet:plan switch',go:"NAV=[{screen:'plans'}];render();planSwitch({off:planOffOf(ST.mesos[0]),go:function(){}})"},
    {id:'sheet:plan return',go:"NAV=[{screen:'plans'}];render();planReturnSheet(ST.mesos[0].id,{kind:'restart',gap:20,week:4,canRepeat:true})"},
    /* the analysis verdicts (Ivan, 13 Dec: «Fewer sets than MEV», its text on its button), the first and that one,
       and the same with its «Why» answered from the rule's template */
    {id:'sheet:coach',go:"NAV=[];TAB='prog';render();coachSheet(0)"},
    {id:'sheet:coach undermev',go:"NAV=[];TAB='prog';render();coachSheet(Math.max(0,COACHLIST.findIndex(function(x){return x.code==='undermev'})))"},
    /* the food page's When (Ivan, 14 Dec: «по кліку на той час повинна бути вибірка»), and its Another time on the wheels */
    {id:'sheet:food when',go:"NAV=[];openPortion({name:'Tine · Lettmelk 0,5% fett',src:'off',per:{kcal:37,p:3.6,f:0.5,c:4.7},nut:{}});render();pfWhenSheet()"},
    {id:'sheet:food when time',go:"NAV=[];openPortion({name:'Tine · Lettmelk 0,5% fett',src:'off',per:{kcal:37,p:3.6,f:0.5,c:4.7},nut:{}});render();pfWhenSheet();pfWhenTime()"},
    /* the food page's Unit (Ivan's option A, 14 Dec: the unit at the end of the amount; a tap lists every one):
       a drink (ml, g) and a shop product with a serving and a pack (OFF 4260686521343); and the (i) of Full composition */
    {id:'sheet:recipe meal',go:"NAV=[];TAB='food';viewSet('food.scope','recipes');render();rcpMealSheet()"},
    {id:'sheet:recipe level',go:"NAV=[];TAB='food';viewSet('food.scope','recipes');render();rcpLevelSheet()"},
    {id:'sheet:recipe labels',go:"NAV=[{screen:'rcp',params:{id:'spinach-omelette',n:1}}];render();rcpWhy('spinach-omelette')"},
    {id:'sheet:recipe swap',go:"NAV=[{screen:'rcp',params:{id:'yogurt-berries',n:1}}];ST.food.recent=[Object.assign(foodCore(baseById('yog-lf')),{g:150})].concat(ST.food.recent||[]);ST.food.rswap={'yogurt-berries/gy-0':{at:1,f:foodCore(baseById('gy-full'))}};render();rcpSwapSheet('gy-0')"},
    {id:'sheet:food unit',go:"NAV=[];openPortion({name:'Tine · Lettmelk 0,5% fett',src:'off',per:{kcal:37,p:3.6,f:0.5,c:4.7},nut:{}});render();pfUnitSheet()"},
    {id:'sheet:food unit pack',go:"NAV=[];openPortion({name:'Folkets · Kjøttdeig',src:'off',per:{kcal:235,p:17,f:18,c:0.5},nut:{},units:[{n:'порція (140g)',g:140},{n:'упаковка (400 г)',g:400}]});render();pfUnitSheet()"},
    {id:'sheet:food dri',go:"NAV=[];openPortion({name:'Tine · Lettmelk 0,5% fett',src:'off',per:{kcal:37,p:3.6,f:0.5,c:4.7},nut:{}});render();pfDriInfo()"},
    {id:'sheet:location still here',go:"NAV=[];TAB='me';render();ST.profile.loc={country:'NO',city:'Oslo',cityUk:'Осло',cityId:3143244,source:'pick',confirmed:1,at:1,checkedAt:Date.now()};locAsk('SE')"},
    {id:'sheet:location remove',go:"NAV=[];TAB='me';render();ST.profile.loc={country:'NO',city:'Oslo',cityUk:'Осло',cityId:3143244,source:'pick',confirmed:1,at:1,checkedAt:Date.now()};locRemoveAsk()"},
    /* the finish screen's Share workout (Ivan, 15 Dec): the sheet with the card, its chips and the photo strip */
    /* after Save on the finish screen (Ivan, 21 Dec): the joints question, then what changes next week */
    /* the plan is lengthened only while the sheet is drawn: the page is shared, and a block one week longer made the
       coach's verdicts of the sheets after it read differently (sheet:coach on the next iPhone) */
    {id:'sheet:joints',go:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active),w0=m.weeks;m.weeks=Math.max(m.weeks,mesoWeek(m)+1);beginDay(m,0,mesoWeek(m));ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=s.reps||8;s.rir=2;s.done=true})});const k=feedbackMuscles(draftDone());ST.draft.fb={};ST.draft.fb[k[0]]={pump:0,sore:1,src:'logger',load:1};NAV=[{screen:'finish',params:{}}];render();ST.draft.jp={};ST.draft.jp[ST.draft.entries[0].exId]=2;ST.draft.jpj={};ST.draft.jpj[ST.draft.entries[0].exId]='elbow';jpSheet(false);m.weeks=w0"},
    {id:'sheet:next week',go:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active),w0=m.weeks;m.weeks=Math.max(m.weeks,mesoWeek(m)+1);beginDay(m,0,mesoWeek(m));ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=s.reps||8;s.rir=2;s.done=true})});const k=feedbackMuscles(draftDone());ST.draft.fb={};ST.draft.fb[k[0]]={pump:0,sore:1,src:'logger',load:1};NAV=[];render();FBRES={mesoId:m.id,routine:false,rows:feedbackMuscles(draftDone()).map(function(x,i){return{k:x,sore:i?null:1,pump:i?null:0,load:i?2:1,perf:1,d:i?0:1,why:i?'heavy':'add'}}),offers:[{exId:ST.draft.entries[0].exId,lvl:1,n:2,to:swapCandidates(ST.draft.entries[0].exId,{max:1})[0].id,why:swapCandidates(ST.draft.entries[0].exId,{max:1})[0].why,pick:null,was:null,inj:null}]};fbkResSheet();m.weeks=w0"},
    /* the pinned Save of a day changed in the gym (Ivan, 22 Dec): what to do with the program */
    {id:'sheet:save changed day',go:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=s.reps||8;s.rir=2;s.done=true})});ST.draft.entries.pop();NAV=[{screen:'finish',params:{}}];render();document.getElementById('finsave').click()"},
    {id:'sheet:share workout',go:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=s.reps||8;s.rir=2;s.done=true})});NAV=[{screen:'finish',params:{}}];render();shareFinSheet()"},
    /* Fill the rest of the day: a row's sheet (Replace with, Remove for today) and How I pick */
    {id:'sheet:fill row',go:DFILL.dfillOnce("dfillRowSheet(dfillPlan(today()).rows[0].k)")+";render()"},
    {id:'sheet:fill info',go:DFILL.dfillOnce("dfillInfo()")+";render()"},
    {id:'sheet:coach why',go:"NAV=[];TAB='prog';render();var i=Math.max(0,COACHLIST.findIndex(function(x){return x.code==='undermev'}));coachSheet(i);coachWhy(i)"}]);
/* go: code that opens the screen. root: the layer to lint when the screen is
   a full-screen layer over the page. input: a field, if it takes typing. */
/* a plan of five days that is on, and three days ticked. CREW_OFF, run before every screen, puts back what stood: the
   screens are drawn again for the next language and phone, and must meet the same plan. */
const PDAYS5="(function(){if(!window.PDWAS)window.PDWAS=JSON.stringify({m:ST.mesos,d:ST.draft,p:ST.profile});ST.draft=null;ST.mesos.forEach(function(x){x.active=false});var m=ST.mesos.find(function(x){return x.id==='pdlint'})||programMeso('bro5',null,5);m.id='pdlint';m.active=true;if(ST.mesos.indexOf(m)<0)ST.mesos.push(m);dayEdit().train.days=[0,2,4]})();";
const SCREENS=[
  {id:'tab-train', go:"NAV=[];TAB='train'"},
  /* the card that puts the app on the phone (ui/install-card.js), for one drawing; without the history strip, measured on tab-train */
  {id:'install-card', go:"window.__due=window.__due||[instDue,instWay,historyStrip];instDue=()=>true;instWay=()=>'steps';historyStrip=()=>'';setTimeout(()=>{[instDue,instWay,historyStrip]=window.__due},0);NAV=[];TAB='train'"},
  {id:'tab-food',  go:"NAV=[];TAB='food'"},
  /* Diary › By hour with the meal windows on: the colour key beside the switch.
     On for this one drawing only (the wrapped render puts the switch back), and only the key is measured: the
     rest of the food tab stays the 'tab-food' entry's */
  {id:'food-windows', root:'.fdkey', go:"NAV=[];TAB='food';ST.food.view='hours';(function(){var s=mwEdit(),o=s.on,r0=render;s.on=true;render=function(){render=r0;r0.apply(this,arguments);s.on=o}})()"},
  /* the day's caffeine line under the water card (Ivan, 15 Dec): one espresso at 16:10 is in the state for this
     one drawing only — the wrapped render takes it out again once the screen is drawn — and only the line is
     measured, so the rest of the food tab stays the 'tab-food' entry's */
  {id:'food-caffeine', root:'.cafcard', go:"NAV=[];TAB='food';(function(){var e={id:'caf-lint',date:today(),t:970,name:LANGUAGE()==='en'?'Espresso':'Еспресо',g:30,per:{kcal:1,p:0.1,c:0,f:0}},r0=render;ST.food.log.push(e);render=function(){render=r0;r0.apply(this,arguments);ST.food.log=ST.food.log.filter(function(x){return x!==e})}})()"},
  /* Fill the rest of the day (Ivan, 21 Dec, v3; ui/day-fill.js): three weeks of the base foods are in the state for
     one drawing only (test/day-fill-seed.js), and only the card is measured — the card, its wheel open, Finish the pack */
  /* food for later on its cards and the day's ring, and yesterday's breakfast offered again (31 Dec 2026) */
  {id:'food-ahead', root:'.fagr', go:"NAV=[];TAB='food';(function(){var was=ST.food.log,r0=render,x=function(b,d,t,g,m){var f=baseById(b);return Object.assign(foodCore(f),{id:'ah-'+b+d,name:baseName(f),date:addDays(today(),d),t:t,g:g,mid:m})};ST.food.log=[x('oats-r',-1,0,80,'b'),x('banana',-1,0,118,'b'),x('coffee',-1,0,240,'b'),x('chk-cook',0,1439,200,'d'),x('rice-w-c',0,1439,250,'d')];render=function(){render=r0;r0.apply(this,arguments);ST.food.log=was}})()"},
  /* the entry is found by its id, on every redraw, and is never in the diary the other screens draw */
  {id:'food entry parts', root:'.feparts', go:"NAV=[];TAB='food';(function(){var m=function(n,g,k){return{name:n,g:g,per:{kcal:k,p:5,c:5,f:5}}},e=Object.assign(recipeFood({name:'Wok',items:[m(LANGUAGE()==='en'?'Rice noodles with sesame and soy sauce':'Рисова локшина із соєвим соусом і кунжутом',180,130),m(LANGUAGE()==='en'?'Beef':'Яловичина',120,165),m(LANGUAGE()==='en'?'Oil':'Олія',10,884)]}),{id:'parts-lint',ai:1,date:today(),t:780,g:310}),L=ST.food.log;Object.defineProperty(L,'find',{configurable:true,value:function(f){return Array.prototype.find.call(L,f)||(f(e)?e:undefined)}});NAV=[{screen:'foodedit',params:{id:e.id}}]})()"},
  {id:'food-fill', root:'#dfcard', go:DFILL.dfillOnce()},
  {id:'food-diary-full', root:'#daystrip', go:DFILL.dfillDiary()},
  {id:'food-fill-wheel', root:'#dfcard', go:DFILL.dfillOnce("dfillWheel(dfillPlan(today()).rows[0].k)")},
  {id:'food-fill-pack', root:'#dfcard', go:DFILL.dfillOnce('',DFILL.DFILL_PACK)},
  /* Food → Strategy → Phase: the When card (13 Dec, Ivan's screenshot: half columns, the wheel squeezed). */
  {id:'phase',     go:"NAV=[];phaseSheet()", input:'#ph_bf'},
  {id:'phase-edit',go:"NAV=[];phaseSheet();phaseWeeks(1)"},                                  // changed: Save is there
  {id:'phase-look',go:"NAV=[];phaseSheet();phaseKind(PH.was==='bulk'?'maintain':'bulk')"},   // another goal, only looked at
  /* a pregnancy said in the cycle records (28 Dec), for one drawing: the card with «This is not right» over the phase, and
     the switch on Settings › Health & cycle. The records are put back at once: nothing is saved. */
  {id:'phase-held',go:"window.__pv=window.__pv||JSON.stringify(PRIV);PRIV.cycle={has:true,asked:today()};PRIV.pg={on:true,since:today()};Promise.resolve().then(()=>{PRIV=JSON.parse(window.__pv)});NAV=[];phaseSheet()"},
  {id:'setHealth-pg',go:"window.__pv=window.__pv||JSON.stringify(PRIV);PRIV.cycle={has:true,asked:today()};PRIV.pg={on:true,since:today()};Promise.resolve().then(()=>{PRIV=JSON.parse(window.__pv)});NAV=[{screen:'settings'},{screen:'setHealth'}]"},
  {id:'tab-prog',  go:"NAV=[];TAB='prog'"},
  {id:'tab-me',    go:"NAV=[];TAB='me'"},
  ...require('./sweep.js').GY_SCREENS.map(([id,go])=>({id,go})),
  ...require('./sweep.js').TR_SCREENS.map(([id,go])=>({id,go})),
  {id:'gyms off',  go:require('./sweep.js').GY_OFF+"TAB='train';NAV=[{screen:'gyms'}]"},
  {id:'exList',    go:"NAV=[{screen:'exList'}]"},
  {id:'ex',        go:"NAV=[{screen:'ex',params:{id:'s_bench_press'}}]"},
  {id:'exTech',    go:"NAV=[{screen:'ex',params:{id:'s_bench_press'}}];render();exTabSet('tech')"},
  {id:'exHist',    go:"NAV=[{screen:'ex',params:{id:'s_bench_press'}}];render();exHistSet(1);const r=document.querySelector('#view .exhrow');if(r)exHistOne(r.dataset.s)"},
  {id:'exNever',   go:"NAV=[{screen:'ex',params:{id:'s_cable_fly'}}]"},
  {id:'newEx',     go:"NAV=[];newExSheet({})", input:'#nx_name'},
  {id:'exEdit',    go:"NAV=[];newExSheet({id:'s_bench_press'})", input:'#nx_name'},
  /* every fold open, then the form as it opens; one entry's reminder; the notice and the old records (test/supp-safety-screen) */
  {id:'suppOwn',   go:"NAV=[];suppOwn();['note','sched','rem','dose','pat'].forEach(soFoldOpen)", input:'#so_n'},
  {id:'suppOwn short',go:"NAV=[];suppOwn()", input:'#so_n'},
  {id:'suppItem',  go:"NAV=[];suppAdd('magnesium');suppReadySave('magnesium',{amount:2,unit:'own',uo:'big spoons',times:['08:30','21:45'],amts:[null,{amount:0.5,unit:'tbsp'}],days:'wd',wd:[1,3,5],food:'with',note:'After breakfast, with a full glass of water, not together with coffee'});suppItemOpen('magnesium')", input:'#so_nm'},
  {id:'suppRem',   go:"NAV=[];suppRemOpen(suppMine().length?suppMine()[0].id:'creatine')"},
  /* the caffeine card's More (Ivan, 20 Dec): every source in short groups and an own amount in mg */
  {id:'cafmore',   go:"NAV=[{screen:'cafmore'}]", input:'#caf_mg'},
  /* a drink of one's own (Ivan, 22 Dec): the dish builder in millilitres, with two parts and what one glass has */
  {id:'drink',     go:"NAV=[];TAB='food';openDrink();RC.name='Bumblebee';RC.items=[rcItem(drinkFoods()[0],30),rcItem(FOOD_BASE.find(x=>x.base==='orange-j'),210)]", input:'#rc_n'},
  {id:'pick',      go:"NAV=[];pickExercise(function(){})", root:'.srch', input:'#sq'},
  {id:'foodSearch',go:"BZSEL=[];NAV=[];addFoodSheet()", root:'.srch', input:'#sq'},
  /* the same screen with basic foods picked: the tray under the list */
  /* the pick moves the list up on an iPhone SE; surfaces are measured from the top, as on every other screen */
  {id:'foodBasics',go:"BZSEL=[];NAV=[];addFoodSheet();bzOpen('drinks');bzTap('d:espresso');bzTap('b:egg-boil');$('#sres').scrollTop=0", root:'.srch', input:'#sq'},
  {id:'portion',   go:"NAV=[];openPortion({name:'Tine · Lettmelk 0,5% fett',src:'off',per:{kcal:37,p:3.6,f:0.5,c:4.7},nut:{}})"},   // the amount is on the app's own number pad: no system keyboard to raise
  /* A food with its full nutrient breakdown (a recorded, real Open Food Facts
     reply): the long rows of numbers are where the page used to slide sideways. */
  {id:'portion-full',go:"NAV=[];openPortion(offFood(window.__OFF['4260686521343']))"},
  {id:'acts',      go:"NAV=[{screen:'acts'}]"},
  {id:'body',      go:"NAV=[{screen:'body'}]"},
  /* «Body composition» (Ivan, 21 Dec), on two made-up tape check-ins (tape.json); the entry after it puts the fixture back */
  {id:'body-recomp',go:RC_SEED+"NAV=[{screen:'body'}]"},
  {id:'day',       go:RC_UNDO+"NAV=[{screen:'day'}]"},
  /* Settings and its sections, screens since 20 Dec (Ivan: «Попереднє меню тоді не має напевно бути попапом») */
  {id:'settings',  go:"NAV=[{screen:'settings'}]"},
  {id:'setApp',    go:"NAV=[{screen:'settings'},{screen:'setApp'}]"},
  {id:'setNotif',  go:"NAV=[{screen:'settings'},{screen:'setNotif'}]"},
  {id:'setId',     go:"NAV=[{screen:'settings'},{screen:'setId'}]", input:'#p_n'},
  /* Settings › Access and privacy (Ivan, 20 Dec, variant B), signed out; signed in below (acc-*) */
  {id:'access',    go:"NAV=[{screen:'settings'},{screen:'access'}]"},
  {id:'accAi',     go:"NAV=[{screen:'settings'},{screen:'access'},{screen:'accAi'}]"},
  {id:'accDet',    go:"NAV=[{screen:'settings'},{screen:'access'},{screen:'accDet',params:{k:'explain'}}]"},
  /* its sections laid out the iPhone way (Ivan, 21 Dec: «Да, підходить тоді.») */
  {id:'setTrain',  go:"NAV=[{screen:'settings'},{screen:'setTrain'}]"},
  {id:'setEff',    go:"NAV=[{screen:'settings'},{screen:'setTrain'},{screen:'setEff'}]"},
  {id:'setRest',   go:"NAV=[{screen:'settings'},{screen:'setTrain'},{screen:'setRest'}]"},
  {id:'setFood',   go:"NAV=[{screen:'settings'},{screen:'setFood'}]"},
  {id:'setFoodMode',go:"NAV=[{screen:'settings'},{screen:'setFood'},{screen:'setFoodMode'}]"},
  {id:'setHealth', go:"NAV=[{screen:'settings'},{screen:'setHealth'}]"},
  {id:'setQuiet',  go:"notifPrefs().quiet.on=true;NAV=[{screen:'settings'},{screen:'setNotif'},{screen:'setQuiet'}]"},
  {id:'dayDays',   go:"NAV=[{screen:'day'},{screen:'dayDays'}]"},
  {id:'mealTimes', go:"NAV=[{screen:'settings'},{screen:'mealTimes'}]"},
  /* the water card's gear: its entries, the week, the goal and the two amounts (14 Dec) */
  {id:'say',       go:"TAB='food';SAY=null;NAV=[{screen:'say'}]", input:'#sy_t'},
  {id:'say hear',  go:SAY_HEAR},
  {id:'say ask',   go:SAY_ASK, input:'#sy_n'},
  {id:'say cam',   go:SAY_CAM},
  {id:'say scan',  go:SAY_SCAN},
  {id:'say photo', go:SAY_PHOTO},
  {id:'say meals', go:"TAB='food';SAY=null;NAV=[{screen:'say'}];SAY=sayNow();SAY.t='Tomorrow for breakfast porridge and a banana, for lunch rice, for dinner salmon'"},
  {id:'say found', go:SAY_SEED+"NAV=[{screen:'say'}]", input:'#sy_t'},
  {id:'water',     go:"TAB='food';setWaterOn(true);if(!waterEntries(today()).length){waterAdd(250);waterAdd(500)}NAV=[{screen:'water'}]", input:'#w_goal'},
  /* the check-in (Ivan, 22 Dec): what is due, one done and one put off, and the end of it */
  {id:'checkin',   go:CK_SEED+"ST.profile.ms=[{date:'2026-11-28',waist:85}];ST.profile.bp=[{date:'2026-11-28',poses:['front']}];NAV=[{screen:'checkin'}]", input:'#ck_w'},
  {id:'checkinDone',go:CK_SEED+"ST.settings.ckSkipP=today();ST.profile.bw=[{date:today(),kg:82.3}];ST.profile.ms=[{date:today(),waist:85,neck:38}];NAV=[{screen:'checkin',params:{done:1}}]"},
  {id:'bpCmp',     go:CK_UNDO+"ST.profile.bp=[{date:'2026-11-29',poses:['front','side','back']},{date:'2026-11-01',poses:['front','side']}];NAV=[{screen:'body'},{screen:'bpCmp'}]"},
  {id:'bpCmpSlide', go:"ST.profile.bp=[{date:'2026-11-29',poses:['front','side','back']},{date:'2026-11-01',poses:['front','side']}];ST.settings.bpMode='slide';NAV=[{screen:'body'},{screen:'bpCmp'}]"},
  {id:'bfAiOff',   go:"ST.profile.sex='m';ST.profile.born=1995;ST.settings.bfAiOn=false;NAV=[{screen:'body'},{screen:'bfAi'}]"},
  {id:'bfAiOn',    go:"ST.profile.sex='m';ST.profile.born=1995;ST.profile.bp=[{date:'2026-11-29',poses:['front','side','back']},{date:'2026-11-01',poses:['front','side']}];ST.profile.bfAi=[{id:'a1',date:'2026-11-29',pose:'front',prev:'2026-11-01',lo:13,hi:17,conf:'medium',comparable:true,trend:'leaner',notes:[],at:1},{id:'a2',date:'2026-11-01',pose:'front',prev:null,lo:15,hi:19,conf:'low',comparable:null,trend:null,notes:[],at:1}];ST.settings.bfAiOn=true;NAV=[{screen:'body'},{screen:'bfAi'}]"},
  {id:'bfAiLimit',    go:"ST.profile.sex='m';ST.profile.born=1995;ST.profile.bp=[{date:'2026-11-29',poses:['front','side','back']},{date:'2026-11-01',poses:['front','side']}];ST.profile.bfAi=[{id:'a1',date:'2026-11-29',pose:'front',prev:'2026-11-01',lo:13,hi:17,conf:'medium',comparable:true,trend:'leaner',notes:[],at:1},{id:'a2',date:'2026-11-01',pose:'front',prev:null,lo:15,hi:19,conf:'low',comparable:null,trend:null,notes:[],at:1}];ST.settings.bfAiOn=true;BFAI=Object.assign({},BFAI0,{limit:{data:{limit:'strong',retry:3600000},until:Date.now()+3600000}});NAV=[{screen:'body'},{screen:'bfAi'}]"},
  {id:'bpCam',     go:"ST.profile.bp=[{date:'2026-11-29',poses:['front','side','back']},{date:'2026-11-01',poses:['front','side']}];NAV=[{screen:'body'},{screen:'bpCam'}]"},
  {id:'wipe',      go:"NAV=[{screen:'dataio'},{screen:'wipe'}];WIPE={on:{food:true,work:true},where:'acc',pics:[]}"},
  {id:'eraseStart',go:"NAV=[{screen:'settings'},{screen:'setId'},{screen:'eraseStart'}]"},
  {id:'erase',     go:"NAV=[{screen:'erase',params:{to:''}}]", input:'#er_code'},
  {id:'history',   go:"NAV=[{screen:'history'}]"},
  /* Edit a finished workout (audit TRK-6): fields, set rows, the Save bar. */
  {id:'sessEdit',  go:"NAV=[{screen:'history'},{screen:'sessEdit',params:{id:ST.sessions[0].id}}]", input:'#se_w_0_0'},
  {id:'learn',     go:"NAV=[{screen:'learn'}]"},
  /* the week's analysis (Ivan, 22 Dec): too little data, the whole of it, and its card on Strategy */
  {id:'weekAnFew', go:"TAB='food';NAV=[{screen:'strategy'},{screen:'weekAn'}]"},
  {id:'weekAn',    go:WA_SEED+"TAB='food';NAV=[{screen:'strategy'},{screen:'weekAn',params:{why:true}}]"},
  {id:'strategyWeek', root:'#st_week', go:WA_SEED+"NAV=[{screen:'strategy'}]"},
  {id:'strategy',  go:WA_UNDO+"NAV=[{screen:'strategy'}]"},
  ...AN_LINT,   // Food › Analytics: the strip, and what each tile opens (Ivan, 22 Dec; ui/screen-food-an.js)
  {id:'weekly',    go:"NAV=[{screen:'weekly'}]"},
  {id:'weeklyArchive',go:"NAV=[{screen:'weeklyArchive'}]"},
  ...require('./vol-seed.js').SCREENS,   // the volume card of Analytics over any period (Ivan, 28 Dec; ui/volchart.js)
  /* the monthly recap (Ivan, 22 Dec): each screen of the story, its numbers, past months, the picture's editor */
  ...require('./recap-seed.js').SCREENS,
  ...require('./year-plan-seed.js').SCREENS,   // the year plan (Ivan, 25 Dec; ui/screen-year.js)
  ...require('./periods-seed.js').SCREENS,   // two periods side by side (Ivan, 25 Dec; ui/screen-periods.js)
  ...require('./start-plan-seed.js').SCREENS,
  ...require('./race-fuel-seed.js').SCREENS,   // food for a start (Ivan, 29 Dec; ui/screen-racefuel.js)   // the plan to a start (Ivan, 25 Dec; ui/screen-start.js)
  ...require('./weather-seed.js').SCREENS,   // the weather for a workout outside (Ivan, 28 Dec; ui/weather.js)
  {id:'mesoEdit',  go:"NAV=[{screen:'mesoEdit',params:{id:ST.mesos.find(m=>m.active).id}}]"},
  {id:'planEdit',  go:"NAV=[{screen:'plans'},{screen:'planView',params:{id:ST.mesos[0].id}},{screen:'planEdit',params:{id:ST.mesos[0].id}}]"},
  {id:'planView',  go:"NAV=[{screen:'plans'},{screen:'planView',params:{id:ST.mesos[0].id}}]"},
  {id:'mesoNew',   go:"NAV=[];openBuilder()"},
  {id:'lib',       go:"NAV=[{screen:'lib'}]"},
  {id:'store',     go:"NAV=[{screen:'store'}]"},   // the programme library (ui/screen-store.js)
  {id:'store-run', go:"viewSet('store.goal','all');NAV=[{screen:'store',params:{sc:'run'}}]"},
  {id:'planAsk',   go:"NAV=[{screen:'planAsk',params:{at:'goal'}}]"},
  {id:'planAskDays',go:"NAV=[{screen:'planAsk',params:{at:'days'}}]"},
  {id:'histImport',go:"NAV=[{screen:'histImport',params:{}}]"},
  {id:'plans',     go:"if(!planFolders().length){const x=programMeso('fb3',null,3);x.active=false;ST.mesos.push(x);const f=planFolderAdd('2027',{color:'blue',icon:'flame'});planFolderAdd('2028');planMove(ST.mesos[0],f);planLookSet(ST.mesos[0],{color:'pink',icon:'star'});}NAV=[{screen:'plans'}]"},
  /* An open folder stands over the page (Vanshvab, 27 Dec): the card is what is measured; the page under it is 'plans'. */
  {id:'plans-open',root:'#plfo',go:PLG+"NAV=[{screen:'plans',"+PLO+"}]"},
  {id:'plans-empty-folder',root:'#plfo',go:PLG+"NAV=[{screen:'plans',params:{open:planFolderNamed('2030')?planFolderNamed('2030').id:planFolderAdd('2030')}}]"},
  {id:'plans-gym', go:PLG+"viewSet('plans.gym',gymIds()[1]);NAV=[{screen:'plans'}]"},
  {id:'planPic',   go:PLG+"NAV=[{screen:'planPic',params:{id:planFolders()[0].id}}]"},
  {id:'planTags',  go:PLG+"NAV=[{screen:'planTags',params:{id:ST.mesos[ST.mesos.length-1].id}}]"},
  {id:'planTag',   go:PLG+"NAV=[{screen:'planTag',params:{id:planLabels()[0].id}}]", input:'#pt_name'},
  {id:'planSel',   go:PLG+"PLSEL={};PLSEL[ST.mesos[ST.mesos.length-1].id]=1;NAV=[{screen:'planSel'}]"},
  {id:'plans-none',go:PLG+"ST.mesos=[];ST.plans=null;NAV=[{screen:'plans',"+PLO+"}]"},
  {id:'planFolder',go:PLG_UNDO+"NAV=[{screen:'planFolder',params:{}}]", input:'#pf_name'},
  {id:'planPick',  go:"if(!planFolders().length){const x=programMeso('fb3',null,3);x.active=false;ST.mesos.push(x);const f=planFolderAdd('2027',{color:'blue',icon:'flame'});planFolderAdd('2028');planMove(ST.mesos[0],f);planLookSet(ST.mesos[0],{color:'pink',icon:'star'});}NAV=[{screen:'planPick',params:{folder:planFolders()[1].id,fresh:true}}]"},
  ...SHR_SCREENS.map(([id,go])=>({id:id.replace(' ','-'),go})),   // a program that was sent (ui/program-send.js)
  {id:'planLook',  go:"NAV=[{screen:'planLook',params:{id:ST.mesos[0].id}}]", input:'#pl_note'},
  {id:'finish fb', root:'#fbk', go:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);m.weeks=Math.max(m.weeks,mesoWeek(m)+1);beginDay(m,0,mesoWeek(m));ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=s.reps||8;s.rir=2;s.done=true})});const k=feedbackMuscles(draftDone());ST.draft.fb={};ST.draft.fb[k[0]]={pump:0,sore:1,src:'logger',load:1};NAV=[{screen:'finish',params:{}}]"},
  {id:'finish fb skipped', root:'#fbk', go:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);m.weeks=Math.max(m.weeks,mesoWeek(m)+1);beginDay(m,0,mesoWeek(m));ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=s.reps||8;s.rir=2;s.done=true})});const k=feedbackMuscles(draftDone());ST.draft.fb={};ST.draft.fb[k[0]]={pump:0,sore:1,src:'logger',load:1};(ST.draft.fin=ST.draft.fin||{}).fbSkip=true;NAV=[{screen:'finish',params:{}}]"},
  /* Peak for a record (Ivan, 21 Dec), before 'log', which opens a day in place of the test's */
  {id:'planPrio',  go:"NAV=[{screen:'mesoEdit',params:{id:ST.mesos.find(m=>m.active).id}},{screen:'planPrio',params:{id:ST.mesos.find(m=>m.active).id}}]"},
  {id:'planPrioOn',go:PRIO_SEED+"NAV=[{screen:'mesoEdit',params:{id:ST.mesos.find(m=>m.active).id}},{screen:'planPrio',params:{id:ST.mesos.find(m=>m.active).id}}]"},
  {id:'peak',      go:"ST.draft=null;NAV=[{screen:'peak'}]"},
  /* a lift that can be picked: the bench press done in six of the last weeks, for this drawing only */
  {id:'peakPick',  go:"ST.draft=null;(()=>{const was=ST.sessions;ST.sessions=was.concat([0,1,2,3,4,5].map(i=>{const d=addDays(today(),-3-i*7),at=new Date(d+'T18:00:00').getTime();"+
    "return{id:'pw'+i,date:d,start:at,end:at+36e5,entries:[{exId:'s_bench_press',sets:[{w:100,reps:5,done:true},{w:100,reps:5,done:true}]}]}}));setTimeout(()=>{ST.sessions=was},0)})();NAV=[{screen:'peak'}]"},
  {id:'peakPlan',  go:PK_SEED(10)+"NAV=[{screen:'peak'},{screen:'peakPlan'}]"},
  {id:'peakTestHard',go:PK_HARD+"NAV=[{screen:'peakWeek'},{screen:'peakTest'}]"},
  {id:'peakDone',  go:PK_DONE+"NAV=[{screen:'peakDone',params:{}}]"},
  {id:'peakDate',  go:PK_SEED(10)+"NAV=[{screen:'peakPlan'},{screen:'peakDate'}]"},
  {id:'peakWeek',  go:PK_SEED(10)+"NAV=[{screen:'peakPlan'},{screen:'peakWeek'}]"},
  {id:'peakTest',  go:PK_SEED(25)+"ST.draft=null;NAV=[{screen:'peakWeek'},{screen:'peakTest'}]"},
  {id:'peakTestOn',go:PK_SEED(25)+"ST.draft=null;peakBegin();NAV=[{screen:'peakWeek'},{screen:'peakTest'}]"},
  {id:'log',       go:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))"},
  /* Mini-sets under a ticked set (Ivan, 21 Dec): two myo chips, the second open on the set pad's row; and the hint the first time. */
  {id:'log mini', root:'[data-mini]', go:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));const en=ST.draft.entries[0],s=en.sets.filter(function(x){return!x.warm}).pop();en.sets.forEach(function(x){x.w=x.w||40;x.reps=x.reps||8;x.done=true});s.w=90;s.reps=12;s.rir=0;s.fail=true;ST.settings.miniHint=true;s.mk='myo';s.mini=[{w:90,reps:5},{w:90,reps:3}];s.my={open:true};MINI_ED={ei:0,si:en.sets.indexOf(s),mi:1};NAV=[{screen:'log',params:{}}]"},
  {id:'log mini hint', root:'[data-mini]', go:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));const en=ST.draft.entries[0],s=en.sets.filter(function(x){return!x.warm}).pop();en.sets.forEach(function(x){x.w=x.w||40;x.reps=x.reps||8;x.done=true});s.w=90;s.reps=12;s.rir=0;s.fail=true;ST.settings.miniHint=false;en.mini='myo';MINI_ED=null;NAV=[{screen:'log',params:{}}]"},
  /* Myo-reps (Ivan, 22 Dec): the next mini-set waiting for its tick; folded after the last one. */
  {id:'log mini next', root:'[data-mini]', go:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));const en=ST.draft.entries[0],s=en.sets.filter(function(x){return!x.warm}).pop();en.sets.forEach(function(x){x.w=x.w||40;x.reps=x.reps||8;x.done=true});s.w=90;s.reps=12;s.rir=1;ST.settings.miniHint=true;MINI_ED=null;s.mk='myo';s.mini=[{w:90,reps:5},{w:90,reps:4}];NAV=[{screen:'log',params:{}}]"},
  {id:'log mini fold', root:'[data-mini]', go:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));const en=ST.draft.entries[0],s=en.sets.filter(function(x){return!x.warm}).pop();en.sets.forEach(function(x){x.w=x.w||40;x.reps=x.reps||8;x.done=true});s.w=90;s.reps=12;s.rir=1;ST.settings.miniHint=true;MINI_ED=null;s.mk='myo';s.mini=[{w:90,reps:5},{w:90,reps:3}];NAV=[{screen:'log',params:{}}]"},
  {id:'swap',      go:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));NAV=[{screen:'swap',params:{ei:0}}]"},
  {id:'swapList', go:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));NAV=[{screen:'swap',params:{ei:0}}];render();swapWhy('plain')"},
  /* "It hurts" (ui/screen-hurt.js) */
  {id:'hurt',      go:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));NAV=[{screen:'hurt',params:{ei:0}}]"},
  {id:'swapOver',  go:"ST.draft=null;NAV=[{screen:'swap',params:{ei:0}}]"},
  {id:'stats',     go:"NAV=[{screen:'stats'}];STATS_UI.ws=null;STATS_UI.day=null;STATS_UI.zero=false"},
  {id:'statsDay',  go:"NAV=[{screen:'stats'}];const d=ST.sessions.reduce((a,s)=>s.date>a?s.date:a,'');STATS_UI.ws=weekStart(d);STATS_UI.day=d;STATS_UI.zero=true"},
  {id:'mesoDraft', go:"NAV=[{screen:'mesoDraft'}];render();draftMake()"},
  {id:'chat',      go:"NAV=[{screen:'chat'}];const n=Date.now();CHAT={id:'x',handle:'m',data:{with:{name:'masha',handle:'masha'},messages:[{at:n-90000000,mine:false,body:'Привіт'},{at:n-1000,mine:true,body:'Привіт!'}]},pending:[],draft:''}", root:'#chatv', input:'#msg_in'},
  /* Last, because they lengthen the block: with next week a hard one the
     report carries its decisions — as offered, then applied with Undo. */
  {id:'weeklyFocus',  go:"const m=ST.mesos.find(x=>x.active);if(m.weeks<6){m.weeks=6;m.days.forEach(d=>d.slots.forEach(s=>{while(s.ws.length<6)s.ws.push(s.ws[s.ws.length-1])}))}NAV=[{screen:'weekly'}]"},
  {id:'weeklyApplied',go:"const m=ST.mesos.find(x=>x.active);if(m.weeks<6){m.weeks=6;m.days.forEach(d=>d.slots.forEach(s=>{while(s.ws.length<6)s.ws.push(s.ws[s.ws.length-1])}))}NAV=[{screen:'weekly'}];render();const d=weeklyDecisions(weeklyFacts(weeklyWindow(new Date()).from))[0];if(d)weeklyApplyTap(d.id)"},
  {id:'search-exercises', go:"NAV=[{screen:'exList',params:{}}];openSearch('exlist');"},
  /* Location in the profile (Ivan, 14 Dec): the screen, a country proposed, its two searches */
  {id:'chat-rx', go:"ST.settings.newDesign=true;NAV=[{screen:'crew'},{screen:'chat'}];const n=Date.now();CHAT={id:'x',handle:'masha',data:{with:{name:'Masha',handle:'masha'},messages:[{id:'a',at:n-90000,mine:false,body:'New record today: 140 for 3',reactions:[{handle:'ivan',emoji:'🔥',at:n,mine:true},{handle:'masha',emoji:'💪',at:n,mine:false}]},{id:'b',at:n-1000,mine:true,body:'Wow',reactions:[{handle:'masha',emoji:'👍',at:n,mine:false}]}]},pending:[],draft:''}", root:'#chatv'},
  {id:'chat-rxbar', go:"ST.settings.newDesign=true;NAV=[{screen:'crew'},{screen:'chat'}];const n=Date.now();CHAT={id:'x',handle:'masha',data:{with:{name:'Masha',handle:'masha'},messages:[{id:'a',at:n-90000,mine:false,body:'New record today: 140 for 3'},{id:'b',at:n-1000,mine:true,body:'Wow'}]},pending:[],draft:''};setTimeout(function(){clRxOpen('a')},0)", root:'#chatv'},
  {id:'friend',    go:"CREWDATA.friends={friends:[{handle:'masha',name:'Masha Kovalenko-Sydorenko',status:'accepted',since:Date.now()-9e8,last_seen:Date.now()}]};CREWDATA.feed={feed:[{id:'w1',handle:'masha',date:'2026-12-06',title:'Legs · heavy day',duration_min:62,sets:18,volume_kg:9840},{id:'w2',handle:'masha',date:'2026-12-04',title:'Chest and back',duration_min:55,sets:16,volume_kg:7210}]};NAV=[{screen:'crew',params:{}},{screen:'friend',params:{handle:'masha'}}]"},
  {id:'location', go:"ST.profile.loc={country:'NO',city:'Oslo',cityUk:'Осло',cityId:3143244,source:'pick',confirmed:1,at:1,checkedAt:Date.now()};NAV=[{screen:'loc',params:{}}]"},
  {id:'location-proposed', go:"ST.profile.loc={country:'NO',city:'Oslo',cityUk:'Осло',cityId:3143244,source:'pick',confirmed:1,at:1,checkedAt:Date.now()};NAV=[{screen:'loc',params:{cc:'SE'}}]"},
  {id:'search-city', go:"NAV=[{screen:'search',params:{id:'locCity',cc:'NO'}}]"},
  {id:'search-country', go:"NAV=[{screen:'search',params:{id:'locCountry'}}]"}
].concat(
  /* the first run (test/sweep.js); its two screens that take typing are measured with the keyboard up too */
  require('./sweep.js').FR_SCREENS.map(([id,go])=>Object.assign({id,go},{'fr-foodbody':{input:'#view input[inputmode]'},'fr-auth':{input:'#view input[type=email]'}}[id])),
  /* the new design (beta): its tabs, modes and screens, last — they leave the setting on (test/sweep.js) */
  require('./sweep.js').ND_SCREENS.map(([id,go,root])=>({id,go,root})));
/* The Feed signed in (Ivan, 15 Dec «Ці ок»): post cards with long names, a long title, records and the
   programme; the Find athletes strip; the Find athletes screen; the one-time «Хто бачить твої тренування».
   Signed in for as long as the screen stands: whoever walks these runs CREW_OFF before it draws the next one, so
   no screen drawn after them (another language, theme or iPhone) is drawn signed in. It used to be dropped on the
   next tick, while the screen was read 260 ms later: any answer that arrived in between redrew the owner's panel
   signed out, and its rows were gone (`adm-sync|button|#u#`, 22 Dec). The answers a screen needs are in place. */
const CREW_SIGN="CL().token='t';CL().user={handle:'ivan',name:'Ivan'};ST.settings.feedVis={v:'all',at:1};VISASKED=true;VISSENT=true;"+
  "window.__crew=true;";
const PDAYS_OFF="if(window.PDWAS){(function(w){ST.mesos=w.m;ST.draft=w.d;ST.profile=w.p})(JSON.parse(window.PDWAS));window.PDWAS=null}";
/* the age screens stand in front of the whole app: whoever walks these lists puts the age back before the next scene */
const AGE_OFF="if(window.__age!==undefined){AGE_STOP=false;CL().age=window.__age.was;CL().fresh=false;window.__age=undefined}";
const CREW_OFF=PDAYS_OFF+"if(window.__la)langAsk=window.__la;PROON=false;"+AGE_OFF+"if(window.__crew){window.__crew=false;"+SIGNBACK+"}";   // back to the seeded account: nobody signed out sees any of these screens (22 Dec)
const CREW_DATA="var __id=function(n){return(CAT.find(function(e){return e.name===n})||{}).id};FIND.busy=false;"+
  "FIND.data={know:[{handle:'taras.m',name:'Taras Melnyk',why:{k:'mutual',n:3},rel:'none'},{handle:'oleksandra.bondarenko_lift',name:'Oleksandra Bondarenko-Hrytsenko',why:{k:'via',name:'Masha Kovalenko-Sydorenko'},rel:'accepted'}],"+
  "active:[{handle:'dmytro',name:'Dmytro Savchenko',why:{k:'active',n:5},rel:'none'},{handle:'iryna.fit',name:'Iryna Shevchuk',why:{k:'active',n:4},rel:'pending'}],near:[]};"+
  "CREWDATA={feed:{feed:[{id:'w1',handle:'oleksandra.bondarenko_lift',name:'Oleksandra Bondarenko-Hrytsenko',friend:false,date:today(),at:Date.now()-2*3600e3,"+
  "title:'D3 · Upper Light · W1 · Shoulders and arms finisher',meso:'Hybrid Upper/Lower Split · 2',week:1,duration_min:104,sets:26,volume_kg:18420,stim:67,prs:2,likes:12,liked:true,comments:3,ex_n:6,chat:'pending',"+
  "exercises:[{id:__id('Bench Press'),name:'Bench Press',sets:4},{id:__id('Romanian Deadlift'),name:'Romanian Deadlift',sets:3},{name:'Single Arm Dumbbell Row With A Very Long Name',sets:2}]},"+
  "{id:'w2',handle:'ivan',name:'Ivan',mine:true,date:addDays(today(),-1),at:Date.now()-26*3600e3,title:'Push day',duration_min:58,sets:16,volume_kg:6150,stim:null,likes:0,comments:0,ex_n:1,exercises:[{name:'Pull Up',sets:4}]}]}};"+
  "CREWBUSY={};crewSet('feed');CHAT=null;";
/* More with friends (ui/more-friends.js; Ivan, 22 Dec): long names, a long title, two requests waiting; and with none */
const MOREFR="FRM={tok:'t',at:Date.now(),busy:false};";
const MOREFR_DATA=MOREFR+"PULSE={requests:2,unread:0,invites:0,last:null};CREWDATA={friends:{friends:["+
  "{handle:'oleksandra.bondarenko_lift',name:'Oleksandra Bondarenko-Hrytsenko',status:'accepted'},{handle:'masha',name:'Masha Kovalenko-Sydorenko',status:'accepted'},{handle:'dmytro',name:'Dmytro',status:'accepted'},"+
  "{handle:'iryna.fit',name:'Iryna',status:'accepted'},{handle:'taras.m',name:'Taras',status:'accepted'},{handle:'lev',name:'Lev',status:'accepted'},"+
  "{handle:'konstantyn',name:'Kostiantyn Dobrovolskyi-Zahorodnii',status:'pending',incoming:true},{handle:'olha',name:'Olha',status:'pending',incoming:true}]},"+
  "feed:{feed:[{id:'w1',handle:'oleksandra.bondarenko_lift',name:'Oleksandra Bondarenko-Hrytsenko',friend:true,date:addDays(today(),-1),at:Date.now()-26*3600e3,title:'D3 · Upper Light · W1 · Shoulders and arms finisher',duration_min:104,sets:26}]}};";
const POST_DATA="POST={id:'w1',comms:[{id:'c1',handle:'masha.kovalenko_sydorenko',name:'Masha Kovalenko-Sydorenko',body:'Plus ten on pull-ups for eight reps, a very long sentence to wrap across lines.',at:Date.now()-3600e3},{id:'c2',handle:'ivan',name:'Ivan',body:'104',at:Date.now()-60e3,mine:true}],"+
  "data:{id:'w1',handle:'oleksandra.bondarenko_lift',name:'Oleksandra Bondarenko-Hrytsenko',friend:false,chat:'pending',date:today(),at:Date.now()-2*3600e3,"+
  "title:'D3 · Upper Light · W1 · Shoulders and arms finisher',meso:'Hybrid Upper/Lower Split · 2',week:1,duration_min:104,sets:26,volume_kg:7104,stim:67,prs:2,likes:3,liked:true,comments:2,ex_n:2,"+
  "likers:[{handle:'masha',name:'Masha Kovalenko-Sydorenko'},{handle:'andriy',name:'Andriy'},{handle:'olena',name:'Olena'}],"+
  "exercises:[{id:__id('Bench Press'),name:'Bench Press',sets:4,rows:[{w:14,r:12,k:'w',pr:0},{w:28.5,r:10,k:'',pr:1},{w:28,r:9,k:'',pr:0},{w:20,r:8,k:'d',pr:0},{w:28,r:7,k:'f',pr:0}]},"+
  "{id:__id('Pull Up'),name:'Pull Up',sets:3,bw:1,rows:[{w:10,r:8,k:'',pr:0},{w:0,r:7,k:'',pr:0},{w:10,r:6,k:'f',pr:0}]},{name:'Single Arm Dumbbell Row With A Very Long Name',sets:2}]}};";
const POST_SAF="SAF={handle:'oleksandra.bondarenko_lift',name:'Oleksandra Bondarenko-Hrytsenko',kind:'workout',id:'w1'};";
/* Friend competitions (Ivan, 20 Dec): long names, ties, a friend with no number, a friend with a shared plan and
   one measured against the usual week; Compare with a long name and a lift only one side has. Answers in place. */
const COMPETE_DATA="(function(){var T=today(),ws=weekStart(T),B='s_bench_press',S='s_back_squat',R='s_barbell_row';"+
  "function w(days,sets,base,rate){return days.map(function(d){return{d:addDays(T,-d),x:[[B,Array.from({length:sets},function(){return[Math.round(base*(1-d*rate)/2.5)*2.5,5,0]}),0],[S,Array.from({length:sets},function(){return[Math.round((base+40)*(1-d*rate)/2.5)*2.5,5,1]}),0]]}})}"+
  "var ppl=[{handle:'ivan',name:'Ivan',me:true,w:[],plan:{}}],nm=['Oleksandra Bondarenko-Hrytsenko','Masha Kovalenko-Sydorenko','Dmytro','Olena','Taras','Iryna'];"+
  "nm.forEach(function(n,i){var days=[];for(var d=0;d<84;d+=2+(i%3))days.push(d);var p={handle:'f'+i,name:n,ava:null,me:false,w:w(days,3+(i%2),60+i*8,(i%4+1)/2500),plan:{}};if(i%2===0)p.plan[ws]={s:30,n:3};ppl.push(p)});"+
  "ppl.push({handle:'quiet.one',name:'Quiet One',ava:null,me:false,w:[],plan:{}});"+
  "COMPETE={data:{people:ppl},busy:false,err:false};CPPLANSENT=true;"+
  "CPVS={handle:'masha',data:{them:{handle:'masha',name:'Masha Kovalenko-Sydorenko',ava:null},best:[[B,135],[S,140],['s_deadlift',175],['s_overhead_press',65],[R,95],['s_romanian_deadlift',130]]},busy:false,err:false};})();";
/* Access and privacy signed in, with both account answers on record (or the AI one off) */
const ACC_SIGN=CREW_SIGN+"CL().consent={sync:{granted:true,at:Date.parse('2026-12-03T10:00:00Z'),v:'1'},ai:{granted:true,at:Date.parse('2026-12-03T10:00:00Z'),v:'1'}};";
/* The owner's admin panel (ui/screen-admin.js): signed in as the owner with the replies the real Worker gave on
   the test stand (test/fixtures/admin-replies.json, recorded through test/worker-harness.js over schema.sql) put
   where the screen keeps them for this page's life, so the screens draw their data, not their wait. */
const ADM_FIX=require('./fixtures/admin-replies.json');
const ADM_SIGN=CREW_SIGN+"(function(){var f="+JSON.stringify(ADM_FIX)+";ADM_TOK=String(CL().token);ADM_OWNER={until:Date.now()+9*36e5,email:'ivan@example.no'};ADM_ASKED=true;"+
  "['overview','growth','people','locations','sync','ai','garmin','push','access','pro/items','pro/given'].forEach(function(k){ADMC[k]={at:Date.now(),data:f[k]}});"+
  "ADMC['people/'+f.person]={at:Date.now(),data:f['people/'+f.person]};ADMH={id:f.person,handle:'olena_k',data:f.health};window.__admP=f.person})();";
const ADM_P=ADM_FIX.person;
const ADM_SCREENS=[
  {id:'adm-overview', go:ADM_SIGN+"NAV=[{screen:'admin'}]"},
  {id:'adm-people',   go:ADM_SIGN+"NAV=[{screen:'admin'},{screen:'adminPeople'}]"},
  {id:'adm-person',   go:ADM_SIGN+"NAV=[{screen:'adminPeople'},{screen:'adminPerson',params:{id:'"+ADM_P+"'}}]"},
  {id:'adm-why',      go:ADM_SIGN+"NAV=[{screen:'adminPerson',params:{id:'"+ADM_P+"'}},{screen:'adminWhy',params:{id:'"+ADM_P+"',m:'health'}}]", input:'#adm_note'},
  {id:'adm-export',   go:ADM_SIGN+"NAV=[{screen:'adminPerson',params:{id:'"+ADM_P+"'}},{screen:'adminWhy',params:{id:'"+ADM_P+"',m:'export'}}]"},
  {id:'adm-data',     go:ADM_SIGN+"NAV=[{screen:'adminPerson',params:{id:'"+ADM_P+"'}},{screen:'adminData',params:{id:'"+ADM_P+"'}}]"},
  {id:'adm-log',      go:ADM_SIGN+"NAV=[{screen:'admin'},{screen:'adminLog'}]"},
  {id:'adm-pro',      go:ADM_SIGN+"NAV=[{screen:'admin'},{screen:'adminPro'}]"},
  /* the food search with the microphone in its field: signed in, and the server has speech on */
  {id:'adm-food-voice', go:ADM_SIGN+"CL().user=Object.assign({},CL().user,{id:'1'});seenSet('voice',1);TAB='food';BZSEL=[];NAV=[];addFoodSheet()", root:'.srch'},
  /* Voice check: a sentence recognised by both recognisers, one of them marked */
  {id:'adm-voice',    go:ADM_SIGN+"CL().user=Object.assign({},CL().user,{id:'1'});VT={n:0,on:'',ask:false,err:'',r:{by:'Whisper',raw:VOICE_TEN[LANGUAGE()][0],text:VOICE_TEN[LANGUAGE()][0],other:{by:'Azure',text:VOICE_TEN[LANGUAGE()][0],off:false}}};seenSet('voiceten',{uk:{Whisper:{0:1,1:0}},en:{Whisper:{0:1,1:0}}});NAV=[{screen:'admin'},{screen:'adminVoice'}]"},
  /* a plan given by the owner (ui/screen-give.js): the list, a gift that runs, a person's own date, an address that waits, the last question */
  {id:'adm-give',     go:ADM_SIGN+"NAV=[{screen:'admin'},{screen:'adminGive'}]"},
  {id:'adm-give-to',  go:ADM_SIGN+"GIVEN_={"+ADM_P+":{tier:'max',per:'6',date:'',note:'',open:true}};NAV=[{screen:'adminGive'},{screen:'adminGiveTo',params:{id:'"+ADM_P+"'}}]", input:'#give_note'},
  {id:'adm-give-day', go:ADM_SIGN+"GIVEN_={"+ADM_P+":{tier:'pro',per:'date',date:addDays(today(),40),note:''}};NAV=[{screen:'adminGive'},{screen:'adminGiveTo',params:{id:'"+ADM_P+"'}}]"},
  {id:'adm-give-mail',go:ADM_SIGN+"GIVEMAIL='oleksandra.bondarenko-hrytsenko@example.no';GIVEN_={mail:{tier:'max',per:'6',date:'',note:''}};NAV=[{screen:'adminGive'},{screen:'adminGiveTo',params:{id:'mail'}}]"},
  {id:'adm-places',   go:ADM_SIGN+"NAV=[{screen:'admin'},{screen:'adminSec',params:{s:'locations'}}]"},
  {id:'adm-ai',       go:ADM_SIGN+"NAV=[{screen:'admin'},{screen:'adminSec',params:{s:'ai'}}]"},
  {id:'adm-garmin',   go:ADM_SIGN+"NAV=[{screen:'admin'},{screen:'adminSec',params:{s:'garmin'}}]"},
  {id:'adm-sync',     go:ADM_SIGN+"NAV=[{screen:'admin'},{screen:'adminSec',params:{s:'sync'}}]"},
  {id:'adm-push',     go:ADM_SIGN+"NAV=[{screen:'admin'},{screen:'adminSec',params:{s:'push'}}]"},
  {id:'more-friends', go:CREW_SIGN+MOREFR_DATA+"NAV=[];TAB='me'"},
  {id:'more-nofriends',go:CREW_SIGN+MOREFR+"PULSE={requests:0,unread:0,invites:0,last:null};CREWDATA={friends:{friends:[]},feed:{feed:[]}};NAV=[];TAB='me'"},
  {id:'adm-more',     go:ADM_SIGN+"NAV=[];TAB='me'"},
  {id:'adm-row',      go:ADM_SIGN+"NAV=[{screen:'settings'}];TAB='me'"},
  /* a session past 12 hours: the code to his own address, and the screen it is typed on (Ivan, 21 Dec) */
  {id:'adm-stale',    go:ADM_SIGN+"ADMC.overview={at:Date.now()+36e5,err:'stale'};NAV=[{screen:'admin'}]"},
  {id:'adm-code',     go:ADM_SIGN+"NAV=[{screen:'admin'},{screen:'adminCode'}]", input:'#adm_code'},
  /* the plan on another number of days (ui/plan-days.js), with its row under the days and the comparison.
     Last: they change the training days, which every screen before them reads */
  {id:'dayDaysPlan',go:PDAYS5+"NAV=[{screen:'day'},{screen:'dayDays'}]"},
  {id:'planDays',  go:PDAYS5+"NAV=[{screen:'day'},{screen:'dayDays'},{screen:'planDays'}]"},
];
/* OVERHUMAN Pro (ui/screen-pro.js): the server's answer stood in, one entry per look of the screen; and the PRO row at
   the places where AI adds to the app's own answer. */
const {proAnswers,proSet}=require('./pro-seed.js'), PRO_NOW=proAnswers(LINT_CLOCK), PRO_SIGN=k=>CREW_SIGN+"ST.profile.born=1995;"+proSet(PRO_NOW[k]);
const PRO_AT="NAV=[{screen:'pro',params:{}}];", PRO_ORDER="NAV=[{screen:'pro',params:{}},{screen:'proorder',params:{}}];";
const PRO_SCREENS=[
  {id:'pro-free',    go:PRO_SIGN('free')+"viewSet('pro.plan','month');"+PRO_AT},
  {id:'pro-soon',    go:PRO_SIGN('soon')+PRO_AT},
  {id:'me-pro',      go:PRO_SIGN('early')+"ST.profile.name='Oleksandra Bondarenko-Hrytsenko';NAV=[];TAB='me'"},
  {id:'me-tester',   go:PRO_SIGN('tester')+"NAV=[];TAB='me'"},
  {id:'pro-order',   go:PRO_SIGN('free')+"viewSet('pro.plan','month');"+PRO_ORDER},
  {id:'pro-need',    go:PRO_SIGN('trial')+"viewSet('pro.plan','year');PROUI.need=true;"+PRO_ORDER},
  {id:'pro-month',   go:PRO_SIGN('monthOnly')+"PROUI.ok=true;"+PRO_ORDER},
  {id:'pro-off',     go:PRO_SIGN('off')+PRO_AT},
  {id:'pro-early',   go:PRO_SIGN('early')+PRO_AT},
  {id:'pro-tester',  go:PRO_SIGN('tester')+PRO_AT},
  {id:'pro-paid',    go:PRO_SIGN('fresh')+PRO_AT},
  {id:'pro-ending',  go:PRO_SIGN('ending')+PRO_AT},
  {id:'pro-failing', go:PRO_SIGN('failing')+PRO_AT},
  {id:'pro-hold',    go:PRO_SIGN('hold')+PRO_AT},
  {id:'pro-thanks',  go:PRO_SIGN('fresh')+"PROUI.back='done';"+PRO_AT},
  {id:'pro-gift',    go:PRO_SIGN('gift')+PRO_AT},
  {id:'pro-none',    go:PRO_SIGN('free')+"PROUI.back='none';"+PRO_AT},
  {id:'pro-left',    go:PRO_SIGN('free')+"PROUI.back='left';PROUI.at=Date.now();"+PRO_AT},
  {id:'pro-age',     go:PRO_SIGN('minor')+"ST.profile.born=null;"+PRO_AT},
  {id:'pro-row',     go:PRO_SIGN('early')+"NAV=[];TAB='me'"},
  {id:'pro-why', go:PRO_SIGN('free')+"PROUI.why='stats';"+PRO_AT},
  {id:'pro-conn', go:PRO_SIGN('free')+"CSTAT={url:'https://overhuman.app/mcp',services:['a','b'],grants:[]};CONNS=['a','b'];PROUI.why='integrations';"+PRO_AT},
  {id:'pro-prog', go:PRO_SIGN('free')+"window.__room=window.__room||planRoom;planRoom=function(){return false};setTimeout(function(){planRoom=window.__room},0);PROUI.why='programs';"+PRO_AT},
  {id:'pro-stats',   go:PRO_SIGN('free')+"NAV=[{screen:'stats'}]"},
  {id:'pro-weekly',  go:PRO_SIGN('free')+"NAV=[{screen:'weekly'}]"},
  {id:'pro-swap',    go:PRO_SIGN('free')+"NAV=[];ST.draft=null;var m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));NAV=[{screen:'swap',params:{ei:0}}];render();swapWhy('plain')"},
  {id:'pro-supp',    go:PRO_SIGN('free')+"NAV=[];suppOwn()"},
];
/* The sign-in screen (Ivan, 22 Dec): signed out for as long as it stands, CREW_OFF signs the lifter back in. The email step with
   the tallest and the widest picture, the code step, and an error on each. */
const SIGN_OUT=(pic,code,msg)=>"window.__crew=true;CL().token=null;CL().user=null;CL().email="+JSON.stringify(code?'marta.kovalenko@example.com':'')+";CL().codeAt="+(code?'Date.now()':'0')+
  ";SIGN_PIC="+JSON.stringify(pic)+";SIGN_MSG="+(msg||"''")+";NAV=[]";
/* What others see in a profile (Ivan, 27 Dec; ui/profile-view.js, ui/screen-profvis.js): long names and every block; the
   answers stand in for the server's, and nothing is asked again. */
const PROF_ME="ST.settings.profVis={on:true,strangers:true,hide:'online',mine:'',at:1};ST.profile.bio={v:'Barbell, mountains and a very patient dog in the northernmost part of the city',at:1};ST.profile.pron={v:'she',at:1};ST.profile.loc={country:'NO',city:'Oslo',cityUk:'Осло',cityId:3143244,source:'pick',confirmed:1,at:1,checkedAt:Date.now()};ST.profile.locShare={on:true,at:1};PVBUSY=true;";
const PROF_DATA=PROF_ME+"(function(){const h='oleksandra.bondarenko_lift',g=pvProgram(),W=ST.sessions.slice(-3).map(function(s,i){const x=toPayload(s);return{id:'pf'+i,date:x.date,title:x.title,meso:x.meso,week:x.week,duration_min:x.duration_min,volume_kg:x.volume_kg,sets:x.sets,prs:3,fig:'f',exercises:x.payload.exercises}});"+
  "PROFV[h]={at:Date.now()*2,data:{handle:h,name:'Oleksandra Bondarenko-Hrytsenko',rel:'friend',relation:'friends',follow:'none',chat:'friend',pro:true,compare:true,since:Date.now()-9e8,last_seen:Date.now(),bio:'Barbell, mountains and a very patient dog in the northernmost part of the city',pron:'she/her',city:{country:'NO',city:'Oslo',cityUk:'Осло'},sports:['gym','run','xcski','yoga'],stats:{n:12,prs:5,weeks:4},program:g?Object.assign({},g,{goal:'A stronger back and no pain in the shoulder',add:true}):null,history:{rows:W,total:48}}};"+
  "PVW={h:h,rows:W,total:48,busy:false,err:false}})();";
const PROF_NAV=s=>"NAV=[{screen:'crew',params:{}},{screen:'"+s+"',params:{handle:'oleksandra.bondarenko_lift'}}]";
const CREW_SCREENS=[
  {id:'friend full', go:CREW_SIGN+CREW_DATA+PROF_DATA+PROF_NAV('friend')},
  {id:'friend program', go:CREW_SIGN+CREW_DATA+PROF_DATA+PROF_NAV('friendProg')},
  {id:'friend workouts', go:CREW_SIGN+CREW_DATA+PROF_DATA+PROF_NAV('friendWork')},
  {id:'friend stranger', go:CREW_SIGN+CREW_DATA+"PROFV['someone_new']={at:Date.now()*2,data:{handle:'someone_new',name:'Oleksandra Bondarenko-Hrytsenko',rel:'stranger',relation:'none',follow:'none',chat:'follow',limited:true,bio:'Barbell and mountains'}};NAV=[{screen:'crew',params:{}},{screen:'friend',params:{handle:'someone_new'}}]"},
  {id:'profile shown', go:CREW_SIGN+PROF_ME+"NAV=[{screen:'profVis',params:{}}]"},
  {id:'profile first', go:CREW_SIGN+PROF_ME+"ST.settings.profVis=null;NAV=[{screen:'profVis',params:{}}]"},
  {id:'profile hidden', go:CREW_SIGN+PROF_ME+"ST.settings.profVis.on=false;NAV=[{screen:'profVis',params:{}}]"},
  {id:'profile about', go:CREW_SIGN+PROF_ME+"ST.profile.pron={v:'~xe/xem',at:1};NAV=[{screen:'profVis',params:{}},{screen:'profAbout',params:{}}]"},
  {id:'signin', go:SIGN_OUT('rheli')},
  {id:'lang-first', go:"window.__la=window.__la||langAsk;langAsk=()=>true;"+SIGN_OUT('rheli')},   // the very first screen, ui/screen-lang.js
  {id:'signin-wide', go:SIGN_OUT('huskies',false,"t('signin.noMail')")},
  {id:'signin-have', go:SIGN_OUT('elephant2')+";CL().fresh={via:'apple',at:Date.now(),step:'ask'}"},
  {id:'signin-have-in', go:SIGN_OUT('elephant2')+";CL().fresh={via:'apple',at:Date.now(),step:'in'}"},
  /* 18 and over (ui/screen-age.js): the date of birth before an account, the stop without one, and an account stopped */
  {id:'signin-age', go:SIGN_OUT('sloth')+";window.__age={was:CL().age};CL().email='x@example.no';CL().fresh={via:'email',at:Date.now(),step:'age'}"},
  {id:'signin-under', go:SIGN_OUT('sloth')+";window.__age={was:CL().age};AGE_STOP=true"},
  {id:'age-stopped', go:ACC_SIGN+"NAV=[];window.__age={was:CL().age};CL().age={decl:true,born:1990,bday:'1990-05-01',at:1,store:null,gate:'age.under18'}"},
  {id:'signin-code', go:SIGN_OUT('crab',true)+";CL().fresh=false"},
  {id:'signin-code-error', go:SIGN_OUT('elephant2',true,"t('signin.noCode')")},
  /* Settings › Access and privacy signed in: the whole list, AI with the master on and off, the details with the most text */
  {id:'acc-list',    go:ACC_SIGN+"NAV=[{screen:'settings'},{screen:'access'}]"},
  {id:'acc-ai',      go:ACC_SIGN+"NAV=[{screen:'settings'},{screen:'access'},{screen:'accAi'}]"},
  {id:'acc-ai-off',  go:ACC_SIGN+"CL().consent.ai={granted:false,at:1,v:'1'};NAV=[{screen:'settings'},{screen:'access'},{screen:'accAi'}]"},
  {id:'acc-bodyfat', go:ACC_SIGN+"NAV=[{screen:'settings'},{screen:'access'},{screen:'accDet',params:{k:'bodyfat'}}]"},
  {id:'acc-sync',    go:ACC_SIGN+"NAV=[{screen:'settings'},{screen:'access'},{screen:'accDet',params:{k:'sync'}}]"},
  /* reading programs with AI: the switch that stood on the Settings root until it became sections (21 Dec) */
  {id:'acc-import',  go:ACC_SIGN+"NAV=[{screen:'settings'},{screen:'access'},{screen:'accAi'},{screen:'accDet',params:{k:'import'}}]"},
  /* the posts and the strip only: the tab switch above them is the crew's own, not this change's */
  {id:'crew-feed', go:CREW_SIGN+CREW_DATA+"NAV=[{screen:'crew',params:{}}]", root:'.feed'},
  {id:'bring',     go:CREW_SIGN+"CL().inv={who:clInvWho(),tok:'0123456789abcdef0123456789abcdef'};CLINV=null;NAV=[{screen:'bring'}];TAB='me'"},
  {id:'athletes',  go:CREW_SIGN+CREW_DATA+"NAV=[{screen:'crew',params:{}},{screen:'athletes'}]"},
  /* the post screen (Ivan, 15 Dec: «Екран 1, як у Hevy»): long names, every set kind, a record, a weighted body-weight lift, comments */
  /* the profile of someone followed, opened from their post (Ivan, 22 Dec) */
  {id:'friend followed', go:CREW_SIGN+CREW_DATA+"NAV=[{screen:'crew',params:{}},{screen:'friend',params:{handle:'oleksandra.bondarenko_lift',name:'Oleksandra Bondarenko-Hrytsenko',follow:true,chat:'ask'}}]"},
  {id:'post', go:CREW_SIGN+CREW_DATA+POST_DATA+"NAV=[{screen:'crew',params:{}},{screen:'post',params:{id:'w1'}}]"},
  /* the same post for someone who only follows: a line in place of the field (Ivan, 28 Dec: only friends comment) */
  {id:'post shut', go:CREW_SIGN+CREW_DATA+POST_DATA+"POST.shut=true;NAV=[{screen:'crew',params:{}},{screen:'post',params:{id:'w1'}}]"},
  /* friend competitions (ui/screen-compete.js): the plan board with the consent card, the whole list open, growth, Compare */
  {id:'compete', go:CREW_SIGN+COMPETE_DATA+"ST.settings.planShare=null;viewSet('compete.tab','plan');viewSet('compete.all','0');viewSet('compete.seen',addDays(weekStart(today()),-7));NAV=[{screen:'crew',params:{}},{screen:'compete'}]"},
  {id:'compete-all', go:CREW_SIGN+COMPETE_DATA+"ST.settings.planShare={v:'yes',at:1};viewSet('compete.tab','plan');viewSet('compete.all','1');viewSet('compete.seen',addDays(weekStart(today()),-7));NAV=[{screen:'crew',params:{}},{screen:'compete'}]"},
  {id:'compete-grow', go:CREW_SIGN+COMPETE_DATA+"viewSet('compete.tab','grow');viewSet('compete.all','1');NAV=[{screen:'crew',params:{}},{screen:'compete'}]"},
  {id:'compete-result', go:CREW_SIGN+COMPETE_DATA+"ST.settings.planShare={v:'yes',at:1};viewSet('compete.tab','plan');viewSet('compete.seen','open');NAV=[{screen:'crew',params:{}},{screen:'compete'}]"},
  {id:'vs', go:CREW_SIGN+COMPETE_DATA+"NAV=[{screen:'crew',params:{}},{screen:'vs',params:{handle:'masha'}}]"},
  /* Share your week (Ivan, 21 Dec): the card editor over the week result, every item on */
  {id:'compete-share', go:CREW_SIGN+COMPETE_DATA+"ST.settings.planShare={v:'yes',at:1};viewSet('compete.tab','plan');viewSet('compete.seen','open');viewSet('share.cp.off','');NAV=[{screen:'crew',params:{}},{screen:'compete'},{screen:'cpShare',params:{w:addDays(weekStart(today()),-7)}}]"}].concat(PRO_SCREENS,ADM_SCREENS);
/* The label camera as a free account sees it: with the row of what Pro adds under it. */
SHEETS.find(x=>x.id==='sheet:label camera').go=PRO_SIGN('free')+"NAV=[];TAB='food';render();scanSheet('label')";
/* The copy's question, first time and asked again of an older yes, and the safety screen: the state is put back once each is drawn. */
const CN_AT="NAV=[];TAB='train';render();", CN_ASK=v=>CN_AT+"(function(){const c=CL().consent;CL().consent={sync:"+v+"};sheet(consentHtml('sync'));CL().consent=c})()";
const CREW_SHEETS=[
  {id:'sheet:consent copy',go:CN_ASK('null')},
  {id:'sheet:consent copy again',go:CN_ASK("{granted:true,at:1,v:'2'}")},
  /* the cycle's question asked again of a yes that did not name a pregnancy (28 Dec, data/consent.js cycleAskAgain) */
  {id:'sheet:consent cycle pregnancy',go:CN_AT+"(function(){const c=CL().consent;CL().consent={sync:{granted:true,at:1,v:'9'},cycle:{granted:true,at:1,v:'1'}};sheet(consentHtml('cycle'));CL().consent=c})()"},
  /* the owner gives a plan: the last question */
  {id:'sheet:adm give',go:ADM_SIGN+"GIVEN_={};NAV=[{screen:'adminGive'},{screen:'adminGiveTo',params:{id:'"+ADM_P+"'}}];render();giveDate('"+ADM_P+"')"},
  {id:'sheet:adm give about',go:ADM_SIGN+"NAV=[{screen:'adminGive'}];render();giveAbout()"},
  {id:'sheet:safety',go:CN_AT+"(function(){const s=ST.settings,a=s.safety,r=s.sportRun,d=ST.draft,c=CL().consent;s.safety=null;s.sportRun='';ST.draft=null;CL().consent=null;safetyFirst(function(){});s.safety=a;s.sportRun=r;ST.draft=d;CL().consent=c})()"},
  {id:'sheet:shown in a program', go:CREW_SIGN+PROF_ME+"NAV=[{screen:'profVis',params:{}}];render();pvIn('prog')"},
  {id:'sheet:shown in a workout', go:CREW_SIGN+PROF_ME+"NAV=[{screen:'profVis',params:{}}];render();pvIn('work')"},
  {id:'sheet:pro pop', go:PRO_SIGN('free')+"NAV=[];TAB='food';render();proOpen('stats')"},
  {id:'sheet:pro cancel', go:PRO_SIGN('fresh')+PRO_AT+"render();proCancelAsk()"},
  {id:'sheet:pro withdraw', go:PRO_SIGN('fresh')+PRO_AT+"render();var __u=uiBusy;uiBusy=async function(){return{confirm:'w1',name:'Oleksandra Bondarenko-Hrytsenko',contract:'OVERHUMAN Pro',ordered:Date.now(),to:'oleksandra.bondarenko@example.com',amount:4900,currency:'NOK'}};proWithdrawAsk();uiBusy=__u"},
  /* the analysis is on Analytics · Gym: chosen here, as with a ride among the workouts the tab opens on all of them */
  {id:'sheet:pro why', go:PRO_SIGN('free')+"window.__sc=ST.settings.view;ST.settings.view=Object.assign({},__sc,{'stats.scope':'gym'});NAV=[];TAB='prog';render();var i=Math.max(0,COACHLIST.findIndex(function(x){return x.code==='undermev'}));coachSheet(i);coachWhy(i);ST.settings.view=__sc"},
  /* the "⋯" of a post (Ivan, 22 Dec: no block on a post) and its steps; then the "⋯" of a friend's profile and of someone
     only followed, where Block, Unfriend and Unfollow are */
  {id:'sheet:post menu', go:CREW_SIGN+CREW_DATA+"NAV=[{screen:'crew',params:{}}];render();"+POST_SAF+"safDraw()"},
  {id:'sheet:post why', go:CREW_SIGN+CREW_DATA+"NAV=[{screen:'crew',params:{}}];render();"+POST_SAF+"safWhySeen()"},
  {id:'sheet:post reasons', go:CREW_SIGN+CREW_DATA+"NAV=[{screen:'crew',params:{}}];render();"+POST_SAF+"safReasons()"},
  {id:'sheet:post thanks', go:CREW_SIGN+CREW_DATA+"NAV=[{screen:'crew',params:{}}];render();"+POST_SAF+"safPostThanks('selfharm')"},
  {id:'sheet:friend menu', go:CREW_SIGN+CREW_DATA+"NAV=[{screen:'crew',params:{}}];render();safMore({handle:'oleksandra.bondarenko_lift',name:'Oleksandra',kind:'user',friend:true})"},
  {id:'sheet:friend card menu', go:CREW_SIGN+MOREFR_DATA+"NAV=[];TAB='me';render();frMore('oleksandra.bondarenko_lift')"},
  {id:'sheet:followed menu', go:CREW_SIGN+CREW_DATA+"NAV=[{screen:'crew',params:{}}];render();safMore({handle:'oleksandra.bondarenko_lift',name:'Oleksandra',kind:'user',follow:true})"},
  {id:'sheet:plan share', go:CREW_SIGN+"NAV=[];render();cpShareSheet()"},
  {id:'sheet:vis first', go:CREW_SIGN.replace("ST.settings.feedVis={v:'all',at:1};","ST.settings.feedVis=null;")+"NAV=[];render();VISPICK='all';visSheet(true)"},
  /* under 18 (Ivan, 15 Dec, «Це ок»): the extra switch; the birth year goes back on the next tick */
  {id:'sheet:vis teen', go:CREW_SIGN+"var __b=ST.profile.born;ST.profile.born=2009;setTimeout(function(){ST.profile.born=__b},0);NAV=[];render();VISPICK='all';VISTEEN=false;visSheet(true)"}];

/* Runs inside the page. Returns [{c, s, d}]. */
function LINT(o){
  /* Measure the screen as it rests: an entrance still running (a tab, a sheet)
     reads as out of place, and under a loaded machine it is still running. */
  try{document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}})}catch(e){}
  const out=[], W=innerWidth, H=window.visualViewport?visualViewport.height:innerHeight;
  const root=(o.root&&document.querySelector(o.root))||document.getElementById('view');
  const cs=e=>getComputedStyle(e);
  const vis=e=>{const r=e.getBoundingClientRect();if(r.width<1||r.height<1)return false;
    for(let p=e;p&&p!==document;p=p.parentElement){const c=cs(p);if(c.display==='none'||c.visibility==='hidden'||+c.opacity<0.02)return false}return true};
  const sel=e=>{const a=[];for(let p=e,i=0;p&&p!==root&&i<3;p=p.parentElement,i++){
    let t=p.tagName.toLowerCase();if(p.id)t+='#'+p.id;else{const k=[...p.classList].filter(c=>!/^(on|open|acc|done|kb|active)$/.test(c)).slice(0,2);if(k.length)t+='.'+k.join('.')}a.unshift(t)}return a.join('>')};
  const clipX=e=>{for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){const x=cs(p).overflowX;if(x!=='visible')return true}return false};
  const skip=e=>e.closest('nav.tabbar,#appbar,.appbar,[data-lint-skip]');
  if(document.documentElement.scrollWidth>W+1)out.push({c:'h-scroll',s:'document',d:document.documentElement.scrollWidth+'>'+W});
  /* the screen's Back stands beside the page (#pinhost, ui/kit.js) and is that screen's */
  const els=[...root.querySelectorAll('*'),...(root.id==='view'?document.querySelectorAll('#pinhost>*'):[])].filter(e=>!skip(e)&&vis(e));
  const surf=[];
  /* clip: text of the box lies outside it, and the box hides it */
  els.forEach(e=>{
    const c=cs(e); if(!/hidden|clip/.test(c.overflowY))return;   /* not scrollHeight: content centred in a short box spills out at the top too, and that is not counted */
    if(c.webkitLineClamp&&c.webkitLineClamp!=='none')return;
    const r=e.getBoundingClientRect(), tw=document.createTreeWalker(e,NodeFilter.SHOW_TEXT); let cut='';
    for(let n=tw.nextNode();n&&!cut;n=tw.nextNode()){
      if(!n.nodeValue.trim()||!n.parentElement||!vis(n.parentElement))continue;
      /* text inside a scroller of its own is meant to go past the edge: it scrolls */
      let scrolls=false;for(let p=n.parentElement;p&&p!==e;p=p.parentElement)if(/auto|scroll/.test(cs(p).overflowY)){scrolls=true;break}
      if(scrolls)continue;
      /* a cut line: more than 40 % of its height hidden. A glyph box a little
         taller than its line (a display face at line-height 1.1) is not a cut */
      const rg=document.createRange();rg.selectNodeContents(n);
      for(const q of rg.getClientRects())if(q.bottom-r.bottom>0.4*q.height||r.top-q.top>0.4*q.height){cut=n.nodeValue.trim().slice(0,24);break}
    }
    if(cut)out.push({c:'clip',s:sel(e),d:e.scrollHeight+'>'+e.clientHeight+' '+JSON.stringify(cut)});
  });
  els.forEach(e=>{
    const r=e.getBoundingClientRect(), c=cs(e);
    if((r.right>W+1.5||r.left<-1.5)&&!clipX(e))out.push({c:'off-x',s:sel(e),d:Math.round(r.left)+'..'+Math.round(r.right)+' of '+W});
    const own=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
    /* A drawing's name set in two lines (tspans, each at its own x) has no box: Chromium's scrollWidth is then both
       lines laid end to end ("Біцепсстегна", 93 px, where the wider line is 47). off-x still judges where it stands. */
    const lines=e.localName==='text'&&!!e.querySelector('tspan[x]');
    if(own&&!lines&&c.overflowX==='visible'&&e.clientWidth>0&&e.scrollWidth>e.clientWidth+1&&c.textOverflow!=='ellipsis')
      out.push({c:'spill',s:sel(e),d:e.scrollWidth+'>'+e.clientWidth});
    if(e.matches('button,a[href],input:not([type=hidden]),select,textarea,[role=button],[onclick]')&&!e.disabled){
      const need=e.closest('.setrow,.sets')?39.5:43.5, m=Math.min(r.width,r.height);
      if(m<need)out.push({c:'tap',s:sel(e),d:Math.round(r.width)+'x'+Math.round(r.height)});
    }
    if(e.matches('button,.btn,.k-btn,.k-chip,.pill,.iconbtn')&&/flex/.test(c.display)&&c.justifyContent==='center'&&c.alignItems==='center'){
      const rg=document.createRange();rg.selectNodeContents(e);const b=rg.getBoundingClientRect();
      if(b.width>0&&b.height>0){
        const pl=parseFloat(c.paddingLeft),pr=parseFloat(c.paddingRight),pt=parseFloat(c.paddingTop),pb=parseFloat(c.paddingBottom);
        const cx=r.left+pl+(r.width-pl-pr)/2, cy=r.top+pt+(r.height-pt-pb)/2;
        const dx=Math.abs((b.left+b.width/2)-cx), dy=Math.abs((b.top+b.height/2)-cy);
        if(dx>1.5||dy>1.5)out.push({c:'centre',s:sel(e),d:'dx '+dx.toFixed(1)+' dy '+dy.toFixed(1)});
      }
    }
    const bg=c.backgroundColor, a=(bg.match(/[\d.]+/g)||[]).map(Number);
    const filled=bg!=='transparent'&&!(a.length>3&&a[3]<0.03)&&!/rgba\(0, 0, 0, 0\)/.test(bg);
    /* A sticky bottom bar is an overlay: the page scrolls under it by design, so
       it is checked against the END of the page below (under-bar), not here. The pinned Back (#pinhost, Ivan
       28 Dec) floats over the page the same way; test/back-pinned.test.js keeps it clear of the title at rest. */
    if((filled||parseFloat(c.borderTopWidth)>0)&&c.position!=='absolute'&&c.position!=='fixed'&&!e.closest('.k-bar')&&!e.closest('#pinhost')&&r.height>=20)surf.push({e,r});
  });
  /* Surfaces stacked one above the other with less than 6 px between them,
     neither inside the other. Rows of one list share a card and have no
     background of their own, so they are not surfaces. */
  for(let i=0;i<surf.length;i++)for(let j=0;j<surf.length;j++){
    if(i===j)continue;const A=surf[i],B=surf[j];
    if(A.e.contains(B.e)||B.e.contains(A.e))continue;
    /* Rows of one list (same parent, same kind) are separated by their own hairline. */
    if(A.e.parentElement===B.e.parentElement&&A.e.className===B.e.className)continue;
    const hx=Math.min(A.r.right,B.r.right)-Math.max(A.r.left,B.r.left); if(hx<8)continue;
    const gap=B.r.top-A.r.bottom;
    if(gap>-0.5&&gap<5.5&&B.r.top>A.r.top)out.push({c:'touch',s:sel(A.e)+' / '+sel(B.e),d:'gap '+gap.toFixed(1)});
    else if(gap<=-0.5&&B.r.top>A.r.top&&B.r.top<A.r.bottom-2&&A.r.bottom<B.r.bottom)out.push({c:'touch',s:sel(A.e)+' / '+sel(B.e),d:'overlap '+(-gap).toFixed(1)});
  }
  /* sgap: the blocks of a sheet (its body's children in the flow), one token apart. */
  /* in the flow: not absolute, fixed or sticky (a sticky bar is an overlay, judged by under-bar) */
  const flow=e=>{const c=cs(e);return vis(e)&&!skip(e)&&c.position!=='absolute'&&c.position!=='fixed'&&c.position!=='sticky'&&!e.classList.contains('vh')};
  const CTL='button,input,select,textarea,.btn,[role=button],[role=tab]';
  /* a paragraph: a p (or the kit's note) with words, nothing to tap inside, not itself inside a control or a row */
  const para=e=>e.matches('p,.anp,.k-note')&&!!(e.textContent||'').trim()&&!e.querySelector(CTL)&&!e.closest(CTL+',.k-row,label,summary');
  [...root.querySelectorAll('.sheetc')].forEach(function(sc){
    const kids=[...sc.children].filter(flow);
    for(let i=1;i<kids.length;i++){const a=kids[i-1].getBoundingClientRect(),b=kids[i].getBoundingClientRect();
      if(a.height<1||b.height<1)continue;
      const gap=b.top-a.bottom;if(gap<15.5)out.push({c:'sgap',s:sel(kids[i-1])+' / '+sel(kids[i]),d:'gap '+gap.toFixed(1)})}
  });
  /* tight: a paragraph and a control or surface stacked closer than --sp-2 (Ivan, 13 Dec: the MEV sheet's text on
     its «Why» button — the button sat in a wrapper, so neighbours alone did not see it) */
  /* the text of a closed <details> is not on the screen, though Chromium still gives it a box (content-visibility) */
  const paras=[...root.querySelectorAll('p,.anp,.k-note')].filter(e=>flow(e)&&para(e)&&!e.closest('details:not([open])'));
  const ctls=[...root.querySelectorAll(CTL)].filter(e=>vis(e)&&!skip(e)).concat(surf.map(A=>A.e));
  paras.forEach(function(P){const a=P.getBoundingClientRect();
    /* the BottomBar floats over a page that scrolls under it: its words and what passes behind it are not stacked
       (28 Dec: a card's tick on the Pro order page, half under the bar's edge, read as glued to the bar's line) */
    const inBar=P.closest('.k-bar');
    ctls.forEach(function(C){if(C.contains(P)||P.contains(C))return;if(!!inBar!==!!C.closest('.k-bar'))return;const b=C.getBoundingClientRect();
      const hx=Math.min(a.right,b.right)-Math.max(a.left,b.left);if(hx<8)return;
      const gap=b.top>=a.top?b.top-a.bottom:a.top-b.bottom;
      if(gap>-0.5&&gap<7.5)out.push({c:'tight',s:sel(P)+' / '+sel(C),d:'gap '+gap.toFixed(1)});
    });
  });
  /* sep: a paragraph that starts on a separator line — the border under the row before it — closer than --sp-2
     (Ivan, 20 Dec, Settings · Private: «треба зробити відступ від лінії, вона прилипла»). 'tight' sees controls and
     surfaces only; a row's hairline is neither. Text pulled over the line by a negative margin counts too. */
  paras.forEach(function(P){
    let S=P.previousElementSibling; while(S&&!vis(S))S=S.previousElementSibling; if(!S)return;
    const st=cs(S), w=parseFloat(st.borderBottomWidth)||0;
    if(w<0.5||st.borderBottomStyle==='none'||/rgba\([^)]*,\s*0\)$|transparent/.test(st.borderBottomColor))return;
    const gap=P.getBoundingClientRect().top-S.getBoundingClientRect().bottom;
    if(gap>-8&&gap<7.5)out.push({c:'sep',s:sel(S)+' / '+sel(P),d:'gap '+gap.toFixed(1)});
  });
  /* stick: a card and the heading of the next block right under it, with no
     space between them (Ivan, 11 Dec, on the beta's Health: Weight under How
     to improve, Reminders under Body photos — a block moved from another
     screen lost its top margin). The heading of a block is at least --sp-2
     below the card above it. */
  [...root.querySelectorAll('.sectitle,.k-sectitle,.ptitle,h2,h3')].filter(e=>vis(e)&&!skip(e)).forEach(hd=>{
    const hr=hd.getBoundingClientRect(); let near=null;
    surf.forEach(A=>{if(A.e.contains(hd)||hd.contains(A.e))return;
      const hx=Math.min(A.r.right,hr.right)-Math.max(A.r.left,hr.left); if(hx<8||A.r.top>=hr.top)return;
      if(!near||A.r.bottom>near.r.bottom)near=A});
    if(near){const gap=hr.top-near.r.bottom;if(gap>-0.5&&gap<7.5)out.push({c:'stick',s:sel(near.e)+' / '+sel(hd),d:'gap '+gap.toFixed(1)})}
  });
  /* hgap: a group heading and the card right under it, at least --sp-2 apart (Ivan, 11 Dec: More · «Дані» sat on
     its card). 'stick' only looked at the card ABOVE a heading and did not know the kit's own .k-sec; the
     heading's margin of --sp-2 minus --sp-3 relied on a parent gap that a plain wrapper does not have. */
  [...root.querySelectorAll('.k-sec,.sectitle,.k-sectitle')].filter(e=>vis(e)&&!skip(e)).forEach(hd=>{
    const hr=hd.getBoundingClientRect(); let below=null;
    surf.forEach(A=>{if(A.e.contains(hd)||hd.contains(A.e))return;
      const hx=Math.min(A.r.right,hr.right)-Math.max(A.r.left,hr.left); if(hx<8||A.r.top<hr.top+1)return;
      if(!below||A.r.top<below.r.top)below=A});
    if(below){const gap=below.r.top-hr.bottom;if(gap>-30&&gap<7.5)out.push({c:'hgap',s:sel(hd)+' / '+sel(below.e),d:'gap '+gap.toFixed(1)})}
  });
  /* The screen title and the first block: one gap, --sp-4. The first thing
     after the title group, in document order, that is not inside it. */
  const tg=[...root.querySelectorAll('.k-tgroup,.k-screen>.k-title')].find(vis);
  if(tg){
    const gb=tg.getBoundingClientRect().bottom;
    const nx=[...root.querySelectorAll('*')].find(e=>!tg.contains(e)&&!e.contains(tg)&&vis(e)&&
      (tg.compareDocumentPosition(e)&Node.DOCUMENT_POSITION_FOLLOWING)&&cs(e).position!=='fixed');
    if(nx){const gap=nx.getBoundingClientRect().top-gb;if(Math.abs(gap-16)>1.5)out.push({c:'title-gap',s:sel(tg),d:Math.round(gap)+' px'})}
  }
  [...root.querySelectorAll('h2.ptitle')].filter(vis).forEach(h=>{if(!h.closest('.k-tgroup'))out.push({c:'title-raw',s:sel(h),d:'uiTitle()'})});
  /* seg: every segmented switch is the kit's uiSeg (.k-seg). One drawn by hand — role=tablist or the old .seg with
     two buttons or more — is a finding; the list of today's others only gets shorter. A strip of days or cards
     (HSCROLL) is a list to swipe, not a switch. */
  [...root.querySelectorAll('[role=tablist],.seg')].filter(e=>vis(e)&&!skip(e)&&!e.closest('.k-seg')&&!(o.hscroll&&e.matches(o.hscroll))&&e.querySelectorAll('button').length>=2)
    .forEach(e=>out.push({c:'seg',s:sel(e),d:'uiSeg()'}));
  /* seg-tight: a name on a switch keeps air to the edge of its pill, and the pill to the end of its row. Ivan, 24 Dec,
     of «Cool-down» standing on the edge: «якщо є обмеження в розмірах… ти робиш слайдером». What does not fit slides. */
  [...root.querySelectorAll('.k-segrow>button .k-slb')].filter(vis).forEach(l=>{
    const g=document.createRange();g.selectNodeContents(l);const x=g.getBoundingClientRect(), b=l.closest('button').getBoundingClientRect(), w=l.closest('.k-segrow').getBoundingClientRect();
    const air=Math.min(x.left-Math.max(b.left,w.left),Math.min(b.right,w.right)-x.right);
    if(air<3.5)out.push({c:'seg-tight',s:sel(l.closest('.k-segstrip')),d:air.toFixed(1)+' px'});
  });
  /* The old blue "‹ Назад" text link: screens use the kit's back (uiBack). */
  [...root.querySelectorAll('.backlink')].filter(vis).forEach(e=>out.push({c:'old-back',s:sel(e),d:'uiBack()'}));
  /* An (i) never lies over the words it explains. Ivan, 7 Dec: on the muscle
     volume card the circles sat on the first letters of MEV, MAV and MRV - a
     screen rule ('.vcticks span{position:absolute}') caught the glyph too.
     Every visible glyph is held against the text of the block around it. */
  [...root.querySelectorAll('.k-ig')].filter(vis).forEach(g=>{
    const r=g.getBoundingClientRect(); if(r.width<2)return;
    let host=g.parentElement; for(let i=0;i<3&&host&&host.parentElement&&host!==root;i++)host=host.parentElement;
    const tw=document.createTreeWalker(host,NodeFilter.SHOW_TEXT); let n,hit='';
    while(!hit&&(n=tw.nextNode())){
      if(!n.nodeValue.trim()||g.contains(n))continue;
      const pe=n.parentElement; if(!pe||!vis(pe)||getComputedStyle(pe).visibility==='hidden')continue;
      const rg=document.createRange(); rg.selectNodeContents(n);
      for(const q of rg.getClientRects()){
        const w=Math.min(r.right,q.right)-Math.max(r.left,q.left), h=Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top);
        /* A line box is taller than its letters: a touch of 1-2 px between the
           lines above and below is not an overlap. */
        if(w>2&&h>3&&w*h>12){hit=n.nodeValue.trim().slice(0,16);break}
      }
    }
    if(hit)out.push({c:'info-over-text',s:sel(g.parentElement),d:JSON.stringify(hit)});
  });
  /* The end of the page must clear the tab bar. */
  /* What stands inside a drawing that clips is measured by the drawing: Chrome gives a nested <svg> the box of all it
     holds, cut away or not, so a figure ending at 244 counted as reaching 678 (22 Dec). */
  const clipped=e=>{for(let s=e.ownerSVGElement;s;s=s.ownerSVGElement)if(!s.ownerSVGElement)return cs(s).overflow!=='visible';return false};
  const tb=document.getElementById('tabbar');
  if(!o.root&&tb&&vis(tb)){
    window.scrollTo(0,document.documentElement.scrollHeight);
    const top=tb.getBoundingClientRect().top;
    let low=null;[...root.querySelectorAll('*')].filter(e=>vis(e)&&cs(e).position!=='fixed'&&!e.closest('.k-bar')&&!clipped(e)).forEach(e=>{const b=e.getBoundingClientRect().bottom;if(!low||b>low.b)low={b,e}});
    if(low&&low.b>top+1)out.push({c:'under-nav',s:sel(low.e),d:Math.round(low.b)+'>'+Math.round(top)});
    window.scrollTo(0,0);
  }
  /* A bottom bar sits on the bottom edge: the tab bar's top, or the screen's. */
  [...root.querySelectorAll('.k-bar,.fdbar,.composer')].filter(vis).forEach(e=>{
    window.scrollTo(0,document.documentElement.scrollHeight);
    /* With the app's own number pad up (kit.js padOpen) the edge is the pad's top. */
    const pad=document.getElementById('kpad');
    const r=e.getBoundingClientRect(), edge=pad&&vis(pad)?pad.getBoundingClientRect().top:(tb&&vis(tb)&&!o.root)?tb.getBoundingClientRect().top:H;
    if(Math.abs(r.bottom-edge)>1.5)out.push({c:'bar-float',s:sel(e),d:Math.round(r.bottom)+' vs '+Math.round(edge)});
    /* blank-bar: a bar with nothing in it to see (its Save still hidden, .k-idle) that paints a surface
       over the page. Ivan, 20 Dec, Add caffeine: «Якийсь чорний блок скролиться який перекриває контент». */
    const shows=[...e.querySelectorAll('*')].some(vis), bg=cs(e).backgroundColor, painted=bg!=='transparent'&&!/,\s*0\)$/.test(bg);
    if(!shows&&painted)out.push({c:'blank-bar',s:sel(e),d:bg});
    /* Scrolled to the end, the last of the page clears the bar. */
    const scr=e.parentElement, body=scr&&scr.querySelector(':scope>.k-body');
    if(body){let low=null;[...body.querySelectorAll('*')].filter(vis).forEach(x=>{const b=x.getBoundingClientRect().bottom;if(!low||b>low.b)low={b,e:x}});
      if(low&&low.b>r.top+1)out.push({c:'under-bar',s:sel(low.e),d:Math.round(low.b)+'>'+Math.round(r.top)});}
    window.scrollTo(0,0);
  });
  /* Sideways (x-scroll, x-axis, x-wide). */
  const seen=new Set(), cand=[root];
  for(let p=root.parentElement;p&&p!==document.body;p=p.parentElement)cand.push(p);
  cand.push(...root.querySelectorAll('*'));
  cand.forEach(e=>{
    if(seen.has(e))return;seen.add(e);
    if(e.closest(o.hscroll)||!vis(e))return;
    const c=cs(e), ox=c.overflowX, oy=c.overflowY, wide=e.scrollWidth>e.clientWidth+1;
    if(ox==='auto'||ox==='scroll'){
      if(wide)out.push({c:'x-scroll',s:sel(e),d:e.scrollWidth+'>'+e.clientWidth});
      else if(oy==='auto'||oy==='scroll')out.push({c:'x-axis',s:sel(e),d:'overflow-x '+ox});
    }else if(wide&&e.matches(o.layers))out.push({c:'x-wide',s:sel(e),d:e.scrollWidth+'>'+e.clientWidth});
  });
  return o.only?out.filter(x=>o.only.indexOf(x.c)>=0):out;
}

const only0=(sheet,kb)=>sheet||kb==='x';
let pass=0,fail=0;
function t(n,f){return f().then(()=>{console.log('PASS '+n);pass++},e=>{console.log('FAIL '+n+': '+e.message);fail++})}
/* The screens and the sheets apart (test/layout-lint-sheets.test.js has the sheets). They share the one baseline; each
   run judges only its own lines (sheet ones start "sheet:"). */
/* The screens in PARTS runs of about the same length, in their order (a file each: this one is part 1). In one piece
   they took over 10 minutes on GitHub: the time limit stopped the test in every pull request, it ran again alone, and
   the shard it was in ended at 23 of its 25 minutes, or was cut off (24 Dec, #549). Every screen is in exactly one. */
const PARTS=5;
function partOf(n){const a=SCREENS.concat(CREW_SCREENS), at=i=>Math.round(a.length*i/PARTS);return a.slice(at(n-1),at(n))}
async function main(part){
  const list=part==='sheets'?SHEETS.concat(CREW_SHEETS):part?partOf(part):SCREENS.concat(CREW_SCREENS), ids=new Set(list.map(x=>x.id));
  /* A line of the list is judged by the part that draws its screen. One whose screen is in no part (renamed, taken out)
     is part 1's, so it is still said. */
  const lost=id=>!SCREENS.concat(CREW_SCREENS).some(x=>x.id===id);
  const mine=k=>{const id=k.split('|')[0];return part==='sheets'?k.startsWith('sheet:'):!k.startsWith('sheet:')&&(!part||ids.has(id)||part===1&&lost(id))};
  let P;
  try{P=await boot({lang:'uk',seed:'lifter',clock:LINT_CLOCK,page:{viewport:{width:390,height:664},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}})}catch(e){P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page; await pg.addScriptTag({content:'window.__LINT='+LINT.toString()});
  await pg.addScriptTag({content:'window.__OFF='+fs.readFileSync(path.join(__dirname,'fixtures','real','off-products.json'),'utf8')});
  const found={}; // key -> first context
  /* Every pass (a phone, a language) starts from the state the first one started from. What the screens lay down for
     themselves (food, rides, folders) used to stay for the next pass, so a screen was judged by whoever shared its part:
     adding screens elsewhere moved the cut between parts and turned Food and Bike red (24 Dec, #569). */
  await pg.evaluate(()=>{window.__ST0=JSON.stringify(ST)});
  for(const [dev,w,h] of DEVICES)for(const lang of LANGS){
    await pg.setViewportSize({width:w,height:h});
    /* A seed is put back by the screen after it. Where a part ends between the two, the next pass began on the seed's state:
       25 Dec, one new screen moved the cut behind weekAn and the food tab was measured on another person's week. */
    await pg.evaluate(function(u){eval(u)},RC_UNDO+CK_UNDO+WA_UNDO+require('./sweep.js').SFC_END);
    await pg.evaluate(()=>{ST=JSON.parse(window.__ST0)});
    for(const S of list){
      const sheet=S.id.startsWith('sheet:');
      /* Full rules: with the keyboard on the iPhone 13. The sideways rules:
         with the keyboard on every iPhone. */
      const kbs=!S.input?[false]:dev==='13'?[false,true]:[false,'x'];
      for(const kb of kbs){
        try{
          await pg.evaluate(function(a){
            eval(a.off);
            if(typeof closeSearch==='function'&&typeof SEARCH_ID!=='undefined'&&SEARCH_ID)try{closeSearch()}catch(e){}
            if(SHEET)closeSheet(); document.documentElement.classList.remove('kb');
            ST.settings.lang=a.lang; ST.settings.newDesign=false;
            /* the new design's screens draw body maps too; their numbers must not shift the next pass's ids */
            window.__bodyn=a.nd?BODYN:null;
            eval(a.go); if(!a.sheet)render();
          },{lang,go:S.go,sheet,off:CREW_OFF,nd:S.id.indexOf('nd-')===0});
          if(sheet){
            if(!(await pg.$('#scrim .sheet')))continue;          // cannot open on the fixture
            /* A sheet that takes typing is also checked with the keyboard up. */
            if(!kb&&!S.input&&await pg.$('#scrim input:not([type=hidden]):not([type=checkbox]):not([type=radio]),#scrim textarea'))
              {S.input='#scrim input:not([type=hidden]):not([type=checkbox]):not([type=radio]),#scrim textarea';kbs.push(dev==='13'?true:'x')}
          }
          /* The keyboard as iOS raises it: the window keeps its height, only
             visualViewport shrinks (probe.keyboard). */
          if(kb)await P.keyboard(300,S.input);
          await pg.waitForTimeout(only0(sheet,kb)?140:260);
          /* sheets: the sideways rules, and 'seg' — a value picker in a sheet is the kit's switch too */
          const only=sheet?(kb?XCHECKS:XCHECKS.concat('seg','sgap','tight','blank-bar')):kb==='x'?XCHECKS:null;
          const v=await pg.evaluate(function(o){return window.__LINT(o)},{root:sheet?'#scrim':(S.root||null),only,hscroll:HSCROLL,layers:LAYERS});
          v.forEach(x=>{const k=S.id+'|'+x.c+'|'+x.s;if(!found[k])found[k]=dev+'/'+lang+(kb?'/kb':'')+' '+x.d});
          await pg.evaluate(function(){if(window.__bodyn!=null)BODYN=window.__bodyn});
          if(kb)await P.keyboard(0);
        }catch(e){const k=S.id+'|broken|'+String(e.message).slice(0,60);if(!found[k])found[k]=dev+'/'+lang;if(kb)await P.keyboard(0)}
        if(sheet)await pg.evaluate(function(){if(SHEET)closeSheet()});
      }
    }
  }
  const keys=Object.keys(found).sort();
  if(REPORT){
    let cur='';keys.forEach(k=>{const [s,c,sl]=k.split('|');if(s!==cur){cur=s;console.log('\n## '+s)}console.log('  '+c.padEnd(10)+sl+'   ('+found[k]+')')});
    const by={};keys.forEach(k=>{const c=k.split('|')[1];by[c]=(by[c]||0)+1});console.log('\nby check:',JSON.stringify(by),' total',keys.length);
  }
  const all=fs.existsSync(BASE)?JSON.parse(fs.readFileSync(BASE,'utf8')):[];
  const others=all.filter(k=>!mine(k)), base=all.filter(mine);
  if(REBASE){fs.writeFileSync(BASE,JSON.stringify(others.concat(keys).sort(),null,1)+'\n');console.log('baseline written: '+keys.length)}
  /* The new design (beta) draws today's blocks in new places (screen ids 'nd-…'). A
     violation of a kept block is the block's own, already on the list under its
     old screen: it is not new, and it is fixed where it is listed. Anything else
     on a new screen is new. The body map numbers its drawings (#bm5, #bm6 …) as
     it goes, so the number is left out of that match. */
  const tailOf=k=>k.slice(k.indexOf('|')).replace(/#bm\d+/g,'#bm');
  const known=new Set((part==='sheets'?base:all.filter(k=>!k.startsWith('sheet:'))).map(tailOf));   // the old screen may be in another part
  const inherited=k=>k.indexOf('nd-')===0&&known.has(tailOf(k));
  let fresh=REBASE?[]:keys.filter(k=>base.indexOf(k)<0&&!inherited(k)), gone=REBASE?[]:base.filter(k=>keys.indexOf(k)<0);
  /* --prune takes fixed lines out — the only edit to the list that needs no agreement. */
  if(PRUNE&&gone.length){fs.writeFileSync(BASE,JSON.stringify(others.concat(base.filter(k=>keys.indexOf(k)>=0)).sort(),null,1)+'\n');console.log('pruned '+gone.length);gone=[]}
  await t('no screen has a layout violation that is not already on the list',async()=>{
    if(fresh.length)throw new Error(fresh.length+' new:\n    '+fresh.map(k=>k+'  ('+found[k]+')').join('\n    '));
  });
  await t('the list holds only violations that still exist (take fixed ones out)',async()=>{
    if(gone.length)throw new Error(gone.length+' fixed but still listed:\n    '+gone.join('\n    '));
  });
  await t('every screen in the lint opened without breaking',async()=>{
    const b=keys.filter(k=>k.split('|')[1]==='broken');if(b.length)throw new Error(b.join('; '));
  });
  /* The body figure at the end of a page: with the page's own room it stands clear of the tab bar though the pictures
     cut inside it reach under it; without that room it ends under the bar and is caught. */
  if(!part||part===1)await t('a body figure that does end under the tab bar is still caught, one that ends above it is not',async()=>{
    await pg.setViewportSize({width:375,height:667});
    const at=low=>pg.evaluate(async a=>{
      NAV=[{screen:'ex',params:{id:'s_bench_press'}}];render();exTabSet('tech');
      const v=document.getElementById('view'), f=document.querySelector('.bmfig'), sp=document.createElement('div');
      for(let i=0;i<100&&f.querySelector('.bplstill');i++)await new Promise(r=>setTimeout(r,100));
      sp.style.height='800px';v.innerHTML='';v.append(sp,f);if(a.low)document.body.style.paddingBottom=document.querySelector('main').style.paddingBottom='0px';
      window.scrollTo(0,1e6);const top=document.getElementById('tabbar').getBoundingClientRect().top, end=e=>e.getBoundingClientRect().bottom;
      const out={ends:end(f)>top+1,cut:Math.max(...[...f.querySelectorAll('svg svg')].map(end))>top+1};
      out.said=(0,eval)('('+a.fn+')')({hscroll:'x-none',layers:'x-none',only:['under-nav']}).map(x=>x.s);
      document.body.style.paddingBottom=document.querySelector('main').style.paddingBottom='';return out},{low,fn:LINT.toString()});
    const fine=await at(false), low=await at(true), all=JSON.stringify({fine,low});
    if(fine.ends||!fine.cut||!low.ends)throw new Error('ASSUMPTION BROKEN: '+all);
    if(fine.said.length||low.said.length!==1||!/bmfig|bplmap/.test(low.said[0]))throw new Error(all);
  });
  if(P.errors.length){console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '));fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
}
module.exports={main,PARTS,partOf,SCREENS,SHEETS,CREW_SCREENS,CREW_SHEETS,CREW_OFF,AGE_OFF,RC_UNDO,CK_UNDO,WA_UNDO,LINT_CLOCK,LINT};
/* By hand the whole list at once with --all, and always with --report, --prune and --rebaseline. */
if(require.main===module)main(process.argv.includes('--sheets')?'sheets':REPORT||PRUNE||REBASE||process.argv.includes('--all')?0:1);
