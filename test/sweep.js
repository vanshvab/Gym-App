/* OVERHUMAN — every screen and sheet the language sweeps draw
   Shared by test/ui-en.test.js (no Ukrainian left in English) and
   test/ui-uk.test.js (no English interface words left in Ukrainian), so both
   languages are checked over one list. Not a test file: it has no tests of
   its own and the runner skips it. Add a screen or a sheet here and both
   sweeps draw it. */
const PDS=require('./periods-seed.js');
/* A peak block for bench press on the active plan, started `ago` days back (25: today is
   the test day); the 1RM is set, the plan's own data has too few sessions to qualify. */
/* Priority muscles (ui/plan-prio-screen.js): three ticked on the active plan, not applied yet. */
const PRIO_SEED="(()=>{const m=ST.mesos.find(x=>x.active);viewSet('prio.for',m.id);viewSet('prio.pick','chest,back,triceps')})();";
const PK_SEED=ago=>"(()=>{const m=ST.mesos.find(x=>x.active)||ST.mesos[0];m.active=true;const s=addDays(today(),-"+ago+");"+
  "m.peak={lifts:['s_bench_press'],weeks:4,start:s,test:addDays(s,25),base:{s_bench_press:120},put:{s_bench_press:peakSlot(m,'s_bench_press',[])},at:1}})();";
/* The test done, three attempts made, for the result screen; and the test under way after a hard last warm-up.
   The test is filed two years back so the screens drawn after it (this week, today's food) do not change. */
const PK_DONE=PK_SEED(25)+"(()=>{ST.draft=null;const m=ST.mesos.find(x=>x.active);const d=peakTestDraft(m,m.peak,today());"+
  "[1,2,3].forEach(k=>peakAttemptSet(d,'s_bench_press',k,'easy'));d.fin={date:addDays(today(),-730)};commitSession(d,{})})();";
const PK_HARD=PK_SEED(25)+"ST.draft=null;peakBegin();ST.draft.pk={f_s_bench_press:'hard',p_s_bench_press:'no'};";
/* My gyms (ui/screen-gyms.js): three, the first one named and with things missing; GY_OFF puts the one gym back. */
const GY_SEED="(()=>{if(!ST.profile.gyms){const e=(a,b)=>LANGUAGE()==='en'?a:b;gymSet('main',{name:e('Gym by work','Зал біля роботи'),desc:e('Almost empty after eight','Після 20:00 майже порожньо')});"+
  "gymSet(gymAdd(e('Home','Дім'),''),{pic:'armchair'});gymSet(gymAdd(e('Hotel','Готель'),''),{pic:'hotelgym'});gymMark('main',GYM_CATS[1].items.concat('hack'),true)}GYM_HERE='main'})();";
const GY_OFF="delete ST.profile.gyms;delete ST.profile.gymCur;ST.profile.gym={eq:{},no:[],asked:false};GYM_HERE='';";
const GY_SHEET='(()=>{'+GY_SEED+'gyPickSheet();'+"})";
const GY_SCREENS=[...['myBody','bodyAreas','bodyPlace','bodyRoutine'].map(k=>[k,"NAV=[{screen:'"+k+"',params:{area:'shoulder'}}]"]),
  ['gyms',"NAV=[{screen:'gyms',params:{}}]"],['gym settings',"NAV=[{screen:'gymSet',params:{id:'main'}}]"],
  ['gym name',"NAV=[{screen:'gymName',params:{id:'main'}}]"],['gym new',"NAV=[{screen:'gymName',params:{id:''}}]"],['gym photo',"NAV=[{screen:'gymPic',params:{id:'main'}}]"],['gym fee',"NAV=[{screen:'gymFee',params:{id:'main'}}]"],
  ['gym missing',"NAV=[{screen:'gymMiss',params:{id:'main'}}]"],['gym category',"NAV=[{screen:'gymCat',params:{id:'main',cat:'bars'}}]"],
  ['gym grips',"NAV=[{screen:'gymCat',params:{id:'main',cat:'grips'}}]"],['gym household',"NAV=[{screen:'gymCat',params:{id:'main',cat:'home'}}]"]]
  .map(x=>[x[0],GY_SEED+x[1]]);
/* Routes (ui/screen-routes.js), off in Sport until Ivan has seen it: a real route of the map file (test/fixtures/maps), put in
   as if just fetched. There is no map server here, so the map says it is offline and draws the line alone. */
const TR_ROW=Object.assign({by:'© OpenStreetMap contributors',c:'8_122'},JSON.parse(require('fs').readFileSync(require('path').join(__dirname,'fixtures/maps/routes/osm/8_122.json'),'utf8')).rows[0]);
const TR_SEED="(()=>{const r="+JSON.stringify(TR_ROW)+";RT_SEQ++;RT_ERR=false;RT_ROWS=[r];RT_AT={lat:61.494,lon:8.811,n:'Gjendesheim'};RT_CUR={id:r.id,row:r,r:routeUnpack(r,r.by),saved:null,ph:[]}})();TAB='train';";
const TR_SCREENS=[['routes',"NAV=[{screen:'routes',params:{}}]"],['route one',"NAV=[{screen:'trail',params:{id:'osm:1417687',c:'8_122'}}]"],
  ['route follow',"RT_GO={at:null,st:null};NAV=[{screen:'trailGo',params:{id:'osm:1417687',c:'8_122'}}]"],['route safety',"NAV=[{screen:'trailSafe',params:{id:'osm:1417687',c:'8_122'}}]"],['routes mine',"NAV=[{screen:'trailsMine',params:{}}]"],['map credits',"NAV=[{screen:'mapBy',params:{}}]"]]
  .map(x=>[x[0],TR_SEED+x[1]]);
/* My map: real streets of Torshov and trails round Besseggen, a real street walked and the ridge */
const EX_D=id=>JSON.stringify(JSON.parse(require('fs').readFileSync(require('path').join(__dirname,'fixtures/maps/explore',id+'.json'),'utf8')));
const EX_SEED=id=>"(()=>{const d="+EX_D(id)+",r="+JSON.stringify(TR_ROW)+",P=explorePlace(d),K=exploreNew(P,d.v);exploreAdd(K,P,{id:'a',k:'run',at:'2026-05-01'},routeUnpack({p:d.s[0].slice(1)},'',true));exploreAdd(K,P,{id:'b',k:'hike',at:'2026-06-01'},d.kind==='hills'?routeUnpack(r,'',true):routeUnpack({p:d.s[1].slice(1)},'',true));viewSet('explored.place',d.id);EXP_M={id:d.id,list:[{id:'oslo',n:'Oslo',uk:'Осло'},{id:'jotunheimen',n:'Jotunheimen',uk:'Ютунгеймен'}],P:P,kind:d.kind,K:K,n:2,sum:{},unit:null}})();TAB='train';";
TR_SCREENS.push(['my map city',EX_SEED('oslo')+"NAV=[{screen:'explored',params:{}}]"],['my map hills',EX_SEED('jotunheimen')+"NAV=[{screen:'explored',params:{}}]"],['my map full',EX_SEED('oslo')+"NAV=[{screen:'exploredMap',params:{}}]"],
  ['my map all places',EX_SEED('oslo')+"EXP_ALL={wait:false,rows:[{id:'oslo',share:.011,m:14000,all:1241000}],km2:2.4};NAV=[{screen:'exploredAll',params:{}}]"]);
/* My routes: the two streets of the seed above as two routes, the second with a climb, and Torshov's share opened */
const MYR_SEED=EX_SEED('oslo')+"(()=>{const d="+EX_D('oslo')+",T=[{id:'a',k:'run',at:'2026-12-01T08:00:00Z',pts:routeUnpack({p:d.s[0].slice(1)},'',true)},{id:'b',k:'bike',at:'2026-12-03T08:00:00Z',pts:routeUnpack({p:d.s[1].slice(1)},'',true)}],pts={};T.forEach(x=>{pts[x.id]=x.pts});"+
  "MYR={wait:false,rows:myrRows(T,[{date:'2026-12-03',elev:85,ext:'b'}],EXP_M.K.gain||{}).reverse(),pts:pts,place:{id:'oslo',name:exNameOf(EXP_M.list[0]),share:.011,m:14000,all:1241000}}})();";
TR_SCREENS.push(['my routes',MYR_SEED+"NAV=[{screen:'myRoutes',params:{}}]"],['my routes all',MYR_SEED+"NAV=[{screen:'myRoutesAll',params:{}}]"],['my route',MYR_SEED+"NAV=[{screen:'myRoute',params:{id:'a'}}]"]);
const TR_SHEET=js=>'(()=>{'+TR_SEED+js+'})';
/* Every screen the app can draw, reached the way the app reaches it. */
const SAY_SEED="TAB='food';SAY={t:LANGUAGE()==='uk'?'два яйця, сир і хачапурі':'two eggs, juice and khachapuri',ed:{},w:null,on:'',err:'',R:null};";
/* the microphone on with an example under the bars, and the question before the first recording (28 Dec) */
const SAY_HEAR="TAB='food';SAY=null;NAV=[{screen:'say',params:{}}];sayEdit().on='hear';SAYTIP={i:0,last:0,timer:0};SAYTIP.first=sayTipNow();";
const SAY_ASK="TAB='food';SAY=null;NAV=[{screen:'say',params:{}}];sayEdit().on='note';SAY.img='img/recipes/salmon-mash-s.webp';";
const SAY_CAM="TAB='food';SAY=null;NAV=[{screen:'say',params:{}}];sayEdit().on='cam';";
const SAY_SCAN=SAY_ASK+"SAY.on='scan';SAY.note=LANGUAGE()==='uk'?'смажене на олії':'fried in oil';";
const SAY_PHOTO=SAY_ASK+"SAY.on='';SAY.note=LANGUAGE()==='uk'?'смажене на олії, половину зʼїдено':'fried in oil, half eaten';SAY.ph=[{names:['Rice, brown, cooked'],g:180,sure:.9},{names:['chicken breast, grilled'],g:130,sure:.9},{names:['cottage cheese','cheddar cheese'],g:30,sure:.4}];";
const SCREENS=[
  ...GY_SCREENS,
  ...TR_SCREENS,
  ['pro',           "PROON=true;NAV=[{screen:'pro',params:{}}]"],      // OVERHUMAN Pro, signed out (ui/screen-pro.js)
  ['training one gym', GY_OFF+"TAB='train';NAV=[]"],
  ['training',   "TAB='train';NAV=[]"],
  ['training: put it on the phone', "window.__due=window.__due||[instDue,instWay];instDue=()=>true;instWay=()=>'steps';setTimeout(()=>{[instDue,instWay]=window.__due},0);TAB='train';NAV=[]"],
  ['food',       "TAB='food';NAV=[]"],
  ['crew',       "TAB='crew';NAV=[]"],
  ['progress',   "TAB='prog';NAV=[]"],
  ['profile',    "TAB='me';NAV=[]"],
  ['library',    "NAV=[{screen:'lib',params:{}}]"],
  ['program library', "NAV=[{screen:'store',params:{}}]"],
  ['program library: running', "NAV=[{screen:'store',params:{sc:'run'}}]"],
  ['how',        "NAV=[{screen:'how',params:{}}]"],
  /* My programs: the list with a folder in it, and the folder's name screen. */
  ['my programs', "if(!planFolders().length){const x=programMeso('fb3',null,3);x.active=false;ST.mesos.push(x);const f=planFolderAdd('2027',{color:'blue',icon:'flame'});planFolderAdd('2028');planMove(ST.mesos[0],f);planLookSet(ST.mesos[0],{color:'pink',icon:'star'});}NAV=[{screen:'plans',params:{}}]"],
  ['folder name', "NAV=[{screen:'planFolder',params:{}}]"],
  ['add existing programs', "if(!planFolders().length){const x=programMeso('fb3',null,3);x.active=false;ST.mesos.push(x);const f=planFolderAdd('2027',{color:'blue',icon:'flame'});planFolderAdd('2028');planMove(ST.mesos[0],f);planLookSet(ST.mesos[0],{color:'pink',icon:'star'});}NAV=[{screen:'planPick',params:{folder:planFolders()[1].id,fresh:true}}]"],
  ['folder picture',"planFolders().length||planFolderAdd('2027');NAV=[{screen:'planPic',params:{id:planFolders()[0].id}}]"],
  ['labels',"NAV=[{screen:'planTags',params:{id:ST.mesos[0].id}}]"],['label',"NAV=[{screen:'planTag',params:{}}]"],['select programs',"NAV=[{screen:'planSel',params:{}}]"],
  ['program look', "NAV=[{screen:'planLook',params:{id:ST.mesos[0].id}}]"],
  ['exercises',  "NAV=[{screen:'exList',params:{}}]"],
  ['exercise',   "NAV=[{screen:'ex',params:{id:'s_bench_press'}}]"],
  ['activities', "NAV=[{screen:'acts',params:{}}]"],
  /* Swims, runs and rides with kilometres that are not whole: a decimal point
     was printed bare there. */
  ['activities: swim and run', "ST.activities=[];addAct({type:'swim',dist:1.4,dur:42,date:addDays(today(),-3)});addAct({type:'run',dist:8.3,dur:47,date:addDays(today(),-1)});addAct({type:'bike',dist:23.7,dur:70,date:addDays(today(),-5)});NAV=[{screen:'acts',params:{}}]"],
  ['my day',     "ST.profile.day={wk:{wake:450,meals:[480,780,1110,1260],sleep:1380},we:{wake:540,meals:[600,840,1200],sleep:1440},train:{days:[0,2,4],at:1080},at:1};NAV=[{screen:'day',params:{}}]"],
  ['when to eat', "mwEdit().on=true;NAV=[{screen:'mealTimes',params:{}}]"],
  ['body',       "NAV=[{screen:'body',params:{}}]"],
  /* Settings and its sections: screens since 20 Dec (they were the 'profile' sheet) */
  ['settings',   "NAV=[{screen:'settings',params:{}}]"],
  ['settings: theme, language, units', "NAV=[{screen:'settings',params:{}},{screen:'setApp',params:{}}]"],
  ['settings: notifications', "NAV=[{screen:'settings',params:{}},{screen:'setNotif',params:{}}]"],
  ['settings: profile', "NAV=[{screen:'settings',params:{}},{screen:'setId',params:{}}]"],
  /* Settings › Access and privacy, signed out (signed in: layout-lint's CREW_SCREENS, acc-*) */
  ['access and privacy', "NAV=[{screen:'settings',params:{}},{screen:'access',params:{}}]"],
  ['access: AI', "NAV=[{screen:'settings',params:{}},{screen:'access',params:{}},{screen:'accAi',params:{}}]"],
  ['access: one AI feature', "NAV=[{screen:'settings',params:{}},{screen:'access',params:{}},{screen:'accDet',params:{k:'explain'}}]"],
  /* food said in one sentence (ui/screen-say.js, Ivan, 28 Dec): before anything is said, listening, the question, then what was found with one unclear and one unknown */
  ['say',        "TAB='food';SAY=null;NAV=[{screen:'say',params:{}}]"],
  ['say found',  SAY_SEED+"NAV=[{screen:'say',params:{}}]"],
  ['say hear',   SAY_HEAR],['say ask', SAY_ASK],['say cam', SAY_CAM],['say scan', SAY_SCAN],['say photo', SAY_PHOTO],
  /* the water settings and the day's entries, behind the water card's gear (a screen since 14 Dec: it takes typing) */
  ['water',      "TAB='food';setWaterOn(true);if(!waterEntries(today()).length){waterAdd(250);waterAdd(500)}NAV=[{screen:'water',params:{}}]"],
  /* Food › Analytics, a tile opened (Ivan, 22 Dec) */
  ['weight trend', "TAB='food';NAV=[{screen:'foodAn',params:{k:'trend'}}]"],
  ['progress to goal', "TAB='food';NAV=[{screen:'foodAn',params:{k:'goal'}}]"],
  /* every caffeine source, behind the caffeine card's + (Ivan, 20 Dec): a screen, it takes an amount in mg */
  ['caffeine sources', "TAB='food';NAV=[{screen:'cafmore',params:{}}]"],
  /* a drink of one's own (Ivan, 22 Dec) */
  ['own drink', "NAV=[];TAB='food';openDrink();RC.name='Bumblebee';RC.items=[rcItem(drinkFoods()[0],30),rcItem(FOOD_BASE.find(x=>x.base==='orange-j'),210)]"],
  ['photo compare', "ST.profile.bp=[{date:'2026-11-29',poses:['front','side','back']},{date:'2026-11-01',poses:['front','side']}];NAV=[{screen:'bpCmp',params:{}}]"],
  ['photo AI consent', "ST.profile.sex='m';ST.profile.born=1995;ST.settings.bfAiOn=false;NAV=[{screen:'bfAi',params:{}}]"],
  ['photo AI on',    "ST.profile.sex='m';ST.profile.born=1995;ST.profile.bp=[{date:'2026-11-29',poses:['front','side','back']},{date:'2026-11-01',poses:['front','side']}];ST.profile.bfAi=[{id:'a1',date:'2026-11-29',pose:'front',prev:'2026-11-01',lo:13,hi:17,conf:'medium',comparable:true,trend:'leaner',notes:[],at:1},{id:'a2',date:'2026-11-01',pose:'front',prev:null,lo:15,hi:19,conf:'low',comparable:null,trend:null,notes:[],at:1}];ST.settings.bfAiOn=true;NAV=[{screen:'bfAi',params:{}}]"],
  ['photo camera',  "NAV=[{screen:'bpCam',params:{}}]"],
  /* Deleting the account: the code screen (ui/screen-erase.js). */
  ['delete account', "NAV=[{screen:'erase',params:{to:''}}]"],
  /* The full-screen search, once per kind of search there is. It used to be
     reached through the Add food sheet; it is a screen of its own now, so it
     is listed here or it would stop being checked in English at all. */
  ['search: food',     "NAV=[{screen:'search',params:{id:'food'}}]"],
  ['search: exercise', "window.__pick=function(){};window.__pickm='';window.__pickeq='';window.__pickn=0;"+
                       "NAV=[{screen:'search',params:{id:'exercise'}}]"],
  /* Location in the profile (Ivan, 14 Dec): the screen with a city set, the same with a new
     country proposed by the 30-day check, and its two full-screen searches. */
  ['location',          "ST.profile.loc={country:'NO',city:'Oslo',cityUk:'Осло',cityId:3143244,source:'pick',confirmed:1,at:1,checkedAt:Date.now()};NAV=[{screen:'loc',params:{}}]"],
  ['location: proposed',"ST.profile.loc={country:'NO',city:'Oslo',cityUk:'Осло',cityId:3143244,source:'pick',confirmed:1,at:1,checkedAt:Date.now()};NAV=[{screen:'loc',params:{cc:'SE'}}]"],
  ['search: city',      "NAV=[{screen:'search',params:{id:'locCity',cc:'NO'}}]"],
  ['search: country',   "NAV=[{screen:'search',params:{id:'locCountry'}}]"],
  /* openBuilder() takes a plan to start from now, not a mode: the RP choice
     moved to its own screen. Passing 'rp' here threw, which is this test
     being out of date rather than the app being broken. */
  ['builder',    "openBuilder();NAV=[{screen:'mesoNew',params:{}}]"],
  ['run',        "startPlan&&startPlan();NAV=[{screen:'run',params:{}}]"],
  /* Peak for a record (Ivan, 21 Dec): choosing the lifts, the plan, the week inside the plan,
     the test morning and the test under way. Before 'finish', which opens a day of its own in place of the test's. */
  ['peak: choose lifts', "ST.draft=null;NAV=[{screen:'peak',params:{}}]"],
  ['peak: plan',         PK_SEED(10)+"NAV=[{screen:'peakPlan',params:{}}]"],
  ['peak: test day pick',PK_SEED(10)+"NAV=[{screen:'peakDate',params:{}}]"],
  ['peak: your week',    PK_SEED(10)+"NAV=[{screen:'peakWeek',params:{}}]"],
  ['peak: test day',     PK_SEED(25)+"ST.draft=null;NAV=[{screen:'peakTest',params:{}}]"],
  ['peak: test running', PK_SEED(25)+"ST.draft=null;peakBegin();NAV=[{screen:'peakTest',params:{}}]"],
  ['peak: hard warm-up', PK_HARD+"NAV=[{screen:'peakTest',params:{}}]"],
  ['peak: result',       PK_DONE+"NAV=[{screen:'peakDone',params:{}}]"],
  /* The end of a session: the note, the duration and the four daily
     questions. It needs a day open to draw anything, hence beginDay. */
  ['finish',     "beginDay(ST.mesos[0],0,mesoWeek(ST.mesos[0]));NAV=[{screen:'finish',params:{}}]"],
  /* How it went, per muscle (Ivan, 21 Dec, variant B): every set done, in a week with a next one to plan,
     one muscle answered (its soreness from the workout) and the others not yet. */
  ['finish: how it went', "NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);m.weeks=Math.max(m.weeks,mesoWeek(m)+1);beginDay(m,0,mesoWeek(m));ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=s.reps||8;s.rir=2;s.done=true})});const k=feedbackMuscles(draftDone());ST.draft.fb={};ST.draft.fb[k[0]]={pump:0,sore:1,src:'logger',load:1};NAV=[{screen:'finish',params:{}}]"],
  ['finish: how it went, skipped', "NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);m.weeks=Math.max(m.weeks,mesoWeek(m)+1);beginDay(m,0,mesoWeek(m));ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=s.reps||8;s.rir=2;s.done=true})});const k=feedbackMuscles(draftDone());ST.draft.fb={};ST.draft.fb[k[0]]={pump:0,sore:1,src:'logger',load:1};(ST.draft.fin=ST.draft.fin||{}).fbSkip=true;NAV=[{screen:'finish',params:{}}]"],
  /* Mini-sets under a ticked set (Ivan, 21 Dec): the chips, the enough line, the open chip's row; then the one-time hint. */
  ['log: mini-sets', "NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));const en=ST.draft.entries[0],s=en.sets.filter(function(x){return!x.warm}).pop();en.sets.forEach(function(x){x.w=x.w||40;x.reps=x.reps||8;x.done=true});s.w=90;s.reps=12;s.rir=0;s.fail=true;ST.settings.miniHint=true;s.mk='myo';s.mini=[{w:90,reps:5},{w:90,reps:3}];s.my={open:true};MINI_ED={ei:0,si:en.sets.indexOf(s),mi:1};NAV=[{screen:'log',params:{}}]"],
  ['log: mini-set next', "NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));const en=ST.draft.entries[0],s=en.sets.filter(function(x){return!x.warm}).pop();en.sets.forEach(function(x){x.w=x.w||40;x.reps=x.reps||8;x.done=true});s.w=90;s.reps=12;s.rir=1;ST.settings.miniHint=true;MINI_ED=null;s.mk='myo';s.mini=[{w:90,reps:5},{w:90,reps:4}];NAV=[{screen:'log',params:{}}]"],
  ['log: mini-sets folded', "NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));const en=ST.draft.entries[0],s=en.sets.filter(function(x){return!x.warm}).pop();en.sets.forEach(function(x){x.w=x.w||40;x.reps=x.reps||8;x.done=true});s.w=90;s.reps=12;s.rir=1;ST.settings.miniHint=true;MINI_ED=null;s.mk='myo';s.mini=[{w:90,reps:5},{w:90,reps:3}];NAV=[{screen:'log',params:{}}]"],
  ['log: mini-set hint', "NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));const en=ST.draft.entries[0],s=en.sets.filter(function(x){return!x.warm}).pop();en.sets.forEach(function(x){x.w=x.w||40;x.reps=x.reps||8;x.done=true});s.w=90;s.reps=12;s.rir=0;s.fail=true;ST.settings.miniHint=false;en.mini='myo';MINI_ED=null;NAV=[{screen:'log',params:{}}]"]
];
/* Sheets are drawn over a screen and are easy to forget. */
/* Sheets are drawn over a screen and are easy to forget. Each one added here
   has caught something: the profile sheet was showing "REST ЗА
   ЗАМОВЧУВАННЯМ", a dictionary key matching the first word of a heading and
   leaving the rest of it in Ukrainian. */
/* Every sheet the app can draw with no arguments. Sheets are drawn over a
   screen and are the easiest thing to forget, which is why this list is now
   derived from what exists rather than kept by hand: three of the four
   entries it used to hold were names that no longer existed —
   `checkinSheet` for `checkInSheet`, and two that were renamed when the
   import was rebuilt — so they had been reporting SKIP, and a skipped check
   is a check that is not running.

   A sheet that needs state to open is still listed. It is counted as a skip
   with its reason printed, so the gap is visible rather than silent; the
   language sweeps open those with their state (LANG_SHEETS below). What
   became a screen of its own (the portion, the phase, a new exercise) left
   this list for LANG_SCREENS. */
/* A week of the training calendar (ui/screen-cal.js): every kind of entry on its own day, set and never added to, so a
   second pass draws the same. */
/* a sheet over the plan to a start, the fixture's own runs back once it is drawn */
const SPS=require('./start-plan-seed.js'), splSheet=f=>SPS.FILL+';'+SPS.ZERO+SPS.RUN+'(x=>{'+f+'(x);'+SPS.SPS_UNDO+'})';
/* the same over Sport › Run on a day of intervals (ui/sport-day-card.js) */
const spdSheet=f=>SPS.day(SPS.TODAY('int'))+'(()=>{'+f+"(calList().find(x=>x.prep&&x.date===today()).id);"+SPS.SPS_UNDO+'})';
const CAL_SEED="ST.cal={};(function(){const T=today(),put=(id,n,x)=>{ST.cal[id]=Object.assign({id:id,at:1,off:false,date:addDays(T,n),t:null,sport:'bike',sub:'',src:'free',kind:'easy',dur:60,dist:null,zone:null,name:'',stw:'',steps:null,meso:null,note:'',ser:'',skip:false,fact:null,by:null},x)},"+
  "w=(k,s)=>({src:'stw',kind:'',dur:null,stw:'tpl:'+k,sport:s,steps:stwFromTpl(k,s).steps});put('c1',0,w('vo2','bike'));put('c2',1,w('threshold','run'));put('c3',2,{sport:'swim',kind:'long',dur:90});put('c4',2,{skip:true});put('c5',-1,w('endurance','bike'));put('c6',5,{kind:'race',dur:120})})();";
/* a runner who has run hard: threshold 4 m/s, five laps of 1 km in 4:00 */
const BUILD_RUN="if(!window.__thr0){window.__thr0=ST.thr||{};ST.thr={}}if(!window.__acts0)window.__acts0=ST.activities||[];ST.cal={};thrSet('pace','run',4,addDays(today(),-90));ST.activities=[{id:'brun',type:'run',date:addDays(today(),-9),dur:45,dist:9,laps:[1,2,3,4,5].map(()=>({s:240,km:1}))}];";
const BUILD_SEED="ST.cal={};NAV=[{screen:'calEdit',params:{sport:'bike'}}];render();";
/* Gear (ui/screen-gear.js), switched on here and off again by GEAR_END: the owner's real rides, runs, hikes and snow days, moved to
   the last weeks; the question about the account answered (its sheet would open over the page and shrink it); two bikes with parts, one due, shoes, a board, cycling shoes, one retired, and names in files. */
const GEAR_ACTS=JSON.stringify([].concat(...['bike','hike','run','snowboard'].map(k=>JSON.parse(require('fs').readFileSync(require('path').join(__dirname,'fixtures','made','garmin.json'),'utf8')).acts.filter(a=>a.type===k).slice(-6))));
const GEAR_SEED="GEAR_OPEN=true;if(ST.cloud&&ST.cloud.consent)ST.cloud.consent.gear={granted:false,at:1,v:'1'};if(!ST.gear||!ST.gear.item){ST.gear={};ST.activities=ST.activities.concat("+GEAR_ACTS+".map(function(a,i){return Object.assign(a,{id:'gr'+i,ext:'gr'+i,date:addDays(today(),-1-i),gearN:i!==4?'':LANGUAGE()==='en'?'Winter bike':'Зимовий велосипед'})}));"+
  "(function(){const N=function(en,uk){return LANGUAGE()==='en'?en:uk},w=addDays(today(),-20)+'T00:00',b=gearAdd({kind:'bike',name:N('Black road bike','Чорний шосейний'),base:{km:1200},from:'2025-03-12'});gearAdd({kind:'bike',name:N('Gravel bike','Гравійний')});const f=gearAdd({kind:'bikeshoes',name:N('Summer cycling shoes','Літні велотуфлі')}),r=gearAdd({kind:'runshoes',name:N('Grey running shoes','Сірі бігові')}),s=gearAdd({kind:'snowboard',name:N('Piste board','Дошка для схилу')});gearRetire(gearAdd({kind:'runshoes',name:N('Old blue ones','Старі сині')}));"+
  "[['bike',b],['bike',f],['snowboard',s]].forEach(function(x){gearDefaultSet(x[0],x[1],w)});const c=gearAddSet(b,['chain','pads','tyre'],true);gearAddCare(c[1],{kind:'check',every:{m:'km',v:900}});const n=gearReplace(c[0],{when:addDays(today(),-5)});gearAddCare(n,{kind:'check',every:{m:'km',v:2000}});"+
  "gearCareDone(gearAddCare(b,{kind:'lube',every:{m:'km',v:300}}),addDays(today(),-4));gearAddCare(r,{kind:'check',every:{m:'km',v:700}});gearAddCare(s,{kind:'edge',every:{m:'days',v:3}})})()}";
/* My strength (ui/screen-strength.js): a deadlift on the rise, a squat rising slower, a bench press standing
   still and a press three sessions short, every five days up to yesterday. n: how many sessions the first three have.
   The lifter's own history is put aside; SFC_END, run by the screen after them, gives it back. */
const SFC_ASIDE="window.SFCWAS=window.SFCWAS||{s:ST.sessions,d:ST.draft,i:ST.profile.inj,b:ST.profile.injBack};";
const SFC_SEED=n=>"(()=>{"+SFC_ASIDE+"ST.draft=null;ST.profile.inj=[];ST.profile.injBack={};const w=(a,b,i)=>a+Math.round((b-a)*Math.log(1+i/3)/Math.log(5)/2.5)*2.5, out=[];"+
  "for(let i=0;i<"+n+";i++){const e=(id,k,r)=>({exId:id,sets:[0,1,2].map(()=>({w:k,reps:r,rir:'',done:true}))});"+
  "const E=[e('s_deadlift',w(125,137.5,i),3),e('s_bench_press',[85,87.5,82.5,87.5][i%4],5)];if(i%2==="+(n-1)%2+")E.push(e('s_back_squat',w(105,112.5,i),4));if(i>"+(n-4)+")E.push(e('s_overhead_press',50,5));"+
  "out.push({id:'sfc'+i,date:addDays(today(),-1-("+(n-1)+"-i)*5),start:0,dur:3600,entries:E})}ST.sessions=out;viewSet('sfc.lift','s_deadlift')})();";
/* The same bench press for the body weight: a man of thirty, 86 down to 80 kg over the sixty days. */
const SFC_REL=n=>SFC_SEED(n)+"window.SFCP=window.SFCP||{b:ST.profile.bw,s:ST.profile.sex,y:ST.profile.born,d:ST.profile.bday};ST.profile.sex='m';ST.profile.born=+today().slice(0,4)-30;ST.profile.bday=null;ST.profile.bw=[0,1,2,3,4,5,6].map(i=>({date:addDays(today(),-10*i),kg:80+i}));viewSet('sfc.lift','s_bench_press');";
const SFC_RELOFF="if(window.SFCP){ST.profile.bw=SFCP.b;ST.profile.sex=SFCP.s;ST.profile.born=SFCP.y;ST.profile.bday=SFCP.d;window.SFCP=null}viewSet('sfc.y','kg');";
const SFC_REL_FN="()=>{"+SFC_REL(13)+"srInfo();"+SFC_RELOFF+"if(window.SFCWAS){ST.sessions=SFCWAS.s;ST.draft=SFCWAS.d;ST.profile.inj=SFCWAS.i;ST.profile.injBack=SFCWAS.b;window.SFCWAS=null}}";
const SFC_END=SFC_RELOFF+"if(window.SFCWAS){ST.sessions=SFCWAS.s;ST.draft=SFCWAS.d;ST.profile.inj=SFCWAS.i;ST.profile.injBack=SFCWAS.b;window.SFCWAS=null}";
const GEAR_END="GEAR_OPEN=false;ST.gear={};ST.activities=ST.activities.filter(function(a){return!/^gr\\d/.test(a.id)});";
const SHEETS=[
  ['said food: change', SAY_SEED+"NAV=[{screen:'say',params:{}}];render();sayChange", '0'],
  ['said food: which meal', SAY_SEED+"NAV=[{screen:'say',params:{}}];render();sayWhenSheet"],
  ['said food: how', SAY_SEED+"SAYTIP=null;NAV=[{screen:'say',params:{}}];render();sayHowSheet"],
  ['said food: language', SAY_SEED+"NAV=[{screen:'say',params:{}}];render();sayLangSheet"],
  ['said food: ask voice', SAY_SEED+"NAV=[{screen:'say',params:{}}];render();sayAsk", "'voice',sayListen"],
  ['said food: ask AI', SAY_SEED+"NAV=[{screen:'say',params:{}}];render();sayAsk", "'meal',sayLook"],
  ['install: steps', 'instShow', "{photos:2,cycle:true,rides:true,gyms:true},true"],
  ['install: a copy first', 'instMsg', "'inst.onlyT','inst.onlyS',uiBtn(t('inst.onlyB'),'closeSheet()','primary')"],
  ['year plan: more', 'yearMore'],
  ['year plan: how it is counted', 'yearHow'],
  ['calendar: pause',        CAL_SEED+'calPauseSheet', "3,'shift'"],
  ['calendar: another day',  CAL_SEED+'calDays', "'c2'"],
  ['zones: what a threshold is', 'thrInfo'],
  ['AI: off everywhere', 'accAiOffSheet'],
  ['curve: what the power curve is', 'curveInfo'],
  ['strength: more', 'sfcMore'],
  ['strength: how it is counted', 'sfcInfo'],
  ['strength: how the level is counted', '('+SFC_REL_FN+')'],
  ['periods: more', 'periodsMore'],
  ['periods: how it is counted', 'periodsHow'],
  ['periods: what the chart shows', PDS.WHAT],   // the list is of the figures the two periods have, so it brings its own two autumns
  ['plan to a start: menu',  splSheet('splMore'), "'run'"],
  ['plan to a start: a day of the week', splSheet('(y=>splWeekTap(y,3))'), "'run'"],
  ['plan to a start: the long one by hand', splSheet("(y=>{splTunePut(y,{st_long:'6'});splWeekTap(y,6)})"), "'run'"],
  ['plan to a start: a free day', splSheet('(y=>splWeekTap(y,0))'), "'run'"],
  ['plan to a start: how it is counted', splSheet('splHow'), "'run'"],
  ['plan to a start: counted again', splSheet('splAgain'), "'run'"],
  ['plan today: another way', spdSheet('spdChange'), ''],
  ['plan today: swap', spdSheet('spdSwapSheet'), ''],
  ['plan today: where', spdSheet('spdPlaceSheet'), ''],
  ['workout: what weighted power is', 'actNpInfo'],
  ['workout: what SWOLF is', 'actSwInfo'],
  ['form: how to read',      'formInfo', "'bike'"],
  ['builder: more',         BUILD_SEED+'sbMore'],
  ['ready workout: its card', CAL_SEED+"NAV=[{screen:'calAdd',params:{sport:'run',only:'ready'}}];render();calTplSheet", "'threshold'"],   // Start now, Today, Tomorrow, Choose a day, Change a copy (28 Dec)
  ['new workout: its day',    BUILD_SEED+"render();sbWhen", '{}'],   // asked on Save, when no day was chosen (28 Dec)
  ['ready workout: its day',  CAL_SEED+"NAV=[{screen:'calAdd',params:{sport:'run',only:'ready'}}];render();calDays", "{put:['tpl','vo2']}"],
  ['builder: a repeat',     BUILD_SEED+"sbSet(stwFromTpl('vo2','bike').steps);sbRepSheet", "safeId(SB.steps[1].id)"],
  ['builder: a template',   BUILD_SEED+'sbTplSheet'],
  ['send a workout: where',  CAL_SEED+'wsSheet', "'c1'"],
  ['send a workout: Zwift',  CAL_SEED+'wsPlace', "'c1','zwift'"],
  /* to a watch, as in the iPhone app: the shell stands only while the sheet is drawn (test/watch-stand.js has the live one) */
  ['send to a watch',        CAL_SEED+"(function(id,k){const C=window.Capacitor;window.Capacitor={getPlatform:()=>'ios'};window.OverhumanShell={watch:{}};const g=ST.settings.garminOn;ST.settings.garminOn=true;ST.calSent={};ST.calSent[id]={id:id,at:1,apple:true,garmin:null};"+
    "WT.gres={code:'garmin.training_off',rows:{},bad:{}};WT.res={state:'ok',on:[id],lost:{c1:['cad']},refused:{},max:15,named:true,bad:{},stairs:{c1:true}};wtSheet(id);window.Capacitor=C;if(!C)delete window.Capacitor;delete window.OverhumanShell;ST.settings.garminOn=g})", "'c1'"],
  ['send to a watch: Garmin asks', CAL_SEED+'wtGarminAsk', "'c1','garmin',false"],
  ['calendar: why likely',   'ST.cal={};calEstInfo'],
  /* the order of the basic foods' groups (ui/basic-foods.js), one moved, so the way back to the usual order is there */
  ['basic foods order', "basicOrderSet(['veg'].concat(basicOrder().filter(k=>k!=='veg')));bzOrderSheet"],
  ['activity',       'actSheet'],
  /* the profile photo: your own picture or one of the ready avatars (ui/screen-profile.js) */
  ['profile photo',  'avaTap'],
  ['profile photo: own photos', "['ant','bear','camel','cat','cow'].forEach((k,i)=>{ST.profile.avaMine=(ST.profile.avaMine||[]).filter(x=>x.id!=='sw'+i).concat({id:'sw'+i,at:i+1,src:'/img/ava/'+k+'.jpg'})});avaTap"],
  ['data on this phone','signinData'],           // signing in is a screen of its own since 22 Dec: layout-lint's `signin` rows
  ['profile photo: an animal large', 'avaView', "'raccoon'"],
  ['profile photo: own photo large', "ST.profile.avaMine=[{id:'sw0',at:1,src:'/img/ava/ant.jpg'}];avaView", "'my:sw0'"],
  ['enter code',     'codeSheet'],
  ['coverage',       'coverageSheet'],
  ['food colours',   'mealKeySheet'],   // Diary › By hour: the colour key's sheet (Ivan, 21 Dec, variant B)
  ['goals',          'goalsSheet'],
  ['import',         'importSheet'],
  ['file from Hevy', 'lkSrc', "'hevy'"],
  ['file from Garmin','lkSrc', "'garmin'"],
  ['file from another app','lkSrc', "'oth'"],
  ['new food',       'newFoodSheet'],
  /* the food search's Own: own food or own dish (Ivan's variant C, 20 Dec) */
  ['food own',       'foodOwnSheet'],
  ['partial days',   'partialDaysSheet'],
  ['label camera',   'scanSheet', "'label'"],
  ['quick add',      'quickAddSheet'],
  ['scan',           'scanSheet'],
  ['stimulus',       'stimSheet'],
  ['undo import',    'undoImportSheet'],
  ['discard draft',  'mbDiscardSheet'],
  ['eating goal',    'mbGoalSheet'],
  ['plan half built',"(()=>{const k=ST.planDraft;ST.planDraft={mb:{name:'',days:[{slots:[{}]}]}};mbQuick();ST.planDraft=k})"],
  ['gym choice',     GY_SHEET],
  ['routes filter',  TR_SHEET('rtFilters()')],
  ['routes order',   TR_SHEET('rtOrder()')],
  ['route worked out', TR_SHEET('rtHow()')],['route safety', TR_SHEET('rtSafeInfo()')],
  ['my map counted', '(()=>{'+EX_SEED('oslo')+'exHow()})'],
  ['my map delete', '(()=>{'+EX_SEED('oslo')+'exDrop()})'],
  ['workout open',   'planDraftFirst'],
  ['cycle day log',  'cycleLog'],
  ['cycle marks',    'cycleMarksSheet'],
  /* the day's caffeine (i), with one espresso at 16:10 logged for the drawing only: the entry leaves the
     state right after the sheet is drawn, so the screens after it see the fixture as it was */
  /* Food › Analytics: how a figure is worked out, its (i) */
  ['food analytics', 'anHow', "'exp'"],
  /* the caffeine card's gear: show or hide it, and where bedtime comes from (Ivan, 20 Dec) */
  ['caffeine card',  'cafGear'],
  ['erase data',     'wipeAsk', "(WIPE={on:{work:true,plans:true,photos:true,me:true},where:'acc',pics:['bp-2026-12-01-front']})"],
  ['caffeine',       'caffeineInfo', "(function(){var e={id:'caf-lint',date:today(),t:970,name:LANGUAGE()==='en'?'Espresso':'Еспресо',g:30,per:{kcal:1,p:0.1,c:0,f:0}};ST.food.log.push(e);setTimeout(function(){ST.food.log=ST.food.log.filter(function(x){return x!==e})},0);return today()})()"],
  /* last: they leave the gear switched on */
  ['gear: a part', GEAR_SEED+';gearPartSheet', "gearParts(gearThings().find(function(x){return x.base.km>0}).id).now[0].id"],
  ['gear: what an odometer is made of', GEAR_SEED+';gearOdoSheet', "gearThings().find(function(x){return x.base.km>0}).id"],
  ['gear: move a part', GEAR_SEED+';gearMoveSheet', "gearParts(gearThings().find(function(x){return x.base.km>0}).id).now[0].id"],
  ['gear: which thing takes past workouts', GEAR_SEED+";NAV=[{screen:'gearOld',params:{}}];render();gearOldTo"],
  ['gear: what a name in a file is', GEAR_SEED+';gearFileSheet', '0'],
  ['gear: what a workout was done on', GEAR_SEED+';gearPick', "ST.activities.find(function(a){return a.type==='bike'&&/^gr/.test(a.id)}).id,''"],
];

/* Screens only the two LANGUAGE sweeps draw (test/ui-en.test.js and
   test/ui-uk.test.js): the ones reached through a function rather than a bare
   route, and the ones that came after the sweeps were written. The accessibility
   lint has its own list and does not read this one, so adding a screen here
   cannot turn its baseline red. The audit of 6–7 December found decimal points,
   hyphens and two-digit years on exactly these: the logger, the portion, the
   phase, the strategy, the activity heat map. */
const LANG_SCREENS=[
  ['week analysis', "TAB='food';NAV=[{screen:'strategy'},{screen:'weekAn'}]"],   // the old check-in sheet (Ivan, 22 Dec)
  ['logger',        "NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))"],
  ['portion: base food', "NAV=[];openPortion(FOOD_BASE[20])"],
  ['portion: own food',  "NAV=[];openPortion({name:'Fjordland · Proteinbowl',per:{kcal:153,p:10,c:17,f:4.4},units:[{n:'порція',g:400}],nut:{fiber:2.8,sugars:5.1,sat:0.7,sodium:308}})"],
  ['phase',         "NAV=[];phaseSheet()"],
  /* a pregnancy said in the cycle records, for one drawing (28 Dec): the card over the phase and the switch in Settings;
     the same two entries as test/layout-lint.test.js, the records put back at once */
  ['phase-held',    "window.__pv=window.__pv||JSON.stringify(PRIV);PRIV.cycle={has:true,asked:today()};PRIV.pg={on:true,since:today()};Promise.resolve().then(()=>{PRIV=JSON.parse(window.__pv)});NAV=[];phaseSheet()"],
  ['setHealth-pg',  "window.__pv=window.__pv||JSON.stringify(PRIV);PRIV.cycle={has:true,asked:today()};PRIV.pg={on:true,since:today()};Promise.resolve().then(()=>{PRIV=JSON.parse(window.__pv)});NAV=[{screen:'settings'},{screen:'setHealth'}]"],
  ['strategy',      "NAV=[{screen:'strategy',params:{}}]"],
  ['own supplement',"NAV=[];suppOwn()"],
  ['stats',         "NAV=[{screen:'stats',params:{}}];if(typeof STATS_UI!=='undefined'){STATS_UI.ws=null;STATS_UI.day=null;STATS_UI.zero=false}"],
  ['weekly',        "NAV=[{screen:'weekly',params:{}}]"],
  ['weekly archive',"NAV=[{screen:'weeklyArchive',params:{}}]"],
  ...require('./recap-seed.js').SCREENS.map(s=>[s.id,s.go]),
  ...require('./year-plan-seed.js').SCREENS.map(s=>[s.id,s.go]),   // the year plan (Ivan, 25 Dec)
  ...require('./periods-seed.js').SCREENS.map(s=>[s.id,s.go]),   // two periods side by side (Ivan, 25 Dec)
  ...require('./start-plan-seed.js').SCREENS.map(s=>[s.id,s.go]),   // the plan to a start (Ivan, 25 Dec)
  ...require('./race-fuel-seed.js').SCREENS.map(s=>[s.id,s.go]),   // food for a start (Ivan, 29 Dec)
  ...require('./weather-seed.js').SCREENS.map(s=>[s.id,s.go]),   // the weather for a workout outside (Ivan, 28 Dec)
  ['history',       "NAV=[{screen:'history',params:{}}]"],
  ['learn',         "NAV=[{screen:'learn',params:{}}]"],
  ['day',           "NAV=[{screen:'day',params:{}}]"],
  ['plan',          "NAV=[{screen:'mesoEdit',params:{id:ST.mesos.find(m=>m.active).id}}]"],
  ['program edit',  "NAV=[{screen:'plans',params:{}},{screen:'planView',params:{id:ST.mesos[0].id}},{screen:'planEdit',params:{id:ST.mesos[0].id}}]"],
  ['program page',  "NAV=[{screen:'plans',params:{}},{screen:'planView',params:{id:ST.mesos[0].id}}]"],   // one program, looked at first (ui/plan-view.js)
  ['priority muscles', PRIO_SEED+"NAV=[{screen:'planPrio',params:{id:ST.mesos.find(m=>m.active).id}}]"],
  ['swap',          "NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));NAV=[{screen:'swap',params:{ei:0}}]"],
  ['new exercise',  "NAV=[];newExSheet({})"],
  /* The day's new screens: the exercise filters (a tile is a muscle or a piece
     of equipment, the sheet drills into a group), the list with nothing in it,
     and the diary with entries on it. */
  /* In-place updates: a tap on a column rewrites its detail card without a
     redraw of the screen. That text once skipped the translator. (The tap runs
     after the draw that follows this line.) */
  ['volume: a column opened', "NAV=[{screen:'mesoEdit',params:{id:ST.mesos.find(m=>m.active).id}}];setTimeout(function(){vcPick('chest')},0)"],
  ['volume: the last column opened', "NAV=[{screen:'mesoEdit',params:{id:ST.mesos.find(m=>m.active).id}}];setTimeout(function(){vcPick(VCH.keys[VCH.keys.length-1])},0)"],
  ['exercises: nothing found', "window.__exq='zzqqxx';NAV=[{screen:'exList',params:{}}]"],
  ['exercises: filtered',      "window.__exq='';window.__exm='chest';window.__exeq='barbell';NAV=[{screen:'exList',params:{}}]"],
  ['food: diary with entries', "TAB='food';NAV=[];ST.food.log=[];[[LANGUAGE()==='en'?'Kefir':'Кефір',250,{kcal:40,p:3.4,c:4.7,f:1}],[LANGUAGE()==='en'?'Oats':'Вівсянка',80,{kcal:370,p:13,c:60,f:7}],[LANGUAGE()==='en'?'Cola':'Кола',330,{kcal:42,p:0,c:10.6,f:0}]].forEach(function(r,i){addFood({name:r[0],g:r[1],per:r[2],meal:['Сніданок','Обід','Вечеря'][i],t:480+i*240})})"],
  ['plan: goal',    "NAV=[{screen:'planAsk',params:{at:'goal'}}]"],
  ['plan: days',    "NAV=[{screen:'planAsk',params:{at:'days'}}]"],
  ['history files', "NAV=[{screen:'histImport',params:{}}]"],
  ['block draft',   "NAV=[{screen:'mesoDraft',params:{}}];render();if(typeof draftMake==='function')draftMake()"],
];

/* Sheets only the language sweeps open, each with the state it needs: the
   account sheet needs someone signed in, the superset and odd-set sheets an
   open workout. (In SHEETS they can only report "needs state".) */
const LANG_SHEETS=[
  /* A programme's own sheet and what it leads to (ui/plan-sheet.js, plan-switch.js).
     The fixture's block stands at its last week, so the switch sheet is the
     "finish the block" one; the stop one is drawn by test/plan-switch.test.js. */
  ['plan',          "planSheet(ST.mesos[0].id)"],
  ['plan: exercise from its page', "NAV=[{screen:'plans',params:{}},{screen:'planView',params:{id:ST.mesos[0].id}}];render();planViewSlot(ST.mesos[0].id,0,0)"],
  ['plan: approach', "planWaySheet(ST.mesos[0].id)"],
  ['plan: move',    "if(!planFolders().length){const x=programMeso('fb3',null,3);x.active=false;ST.mesos.push(x);const f=planFolderAdd('2027',{color:'blue',icon:'flame'});planFolderAdd('2028');planMove(ST.mesos[0],f);planLookSet(ST.mesos[0],{color:'pink',icon:'star'});}planMoveSheet(ST.mesos[0].id)"],
  ['plan: add',     "if(!planFolders().length){const x=programMeso('fb3',null,3);x.active=false;ST.mesos.push(x);const f=planFolderAdd('2027',{color:'blue',icon:'flame'});planFolderAdd('2028');planMove(ST.mesos[0],f);planLookSet(ST.mesos[0],{color:'pink',icon:'star'});}planAddSheet(planFolders()[0].id)"],
  ['plan: sort',    "planSortSheet()"], ['plans: plus', "planPlusSheet()"], ['plan: gym', "planGymSheet(ST.mesos[0].id)"], ['plans: to folder', "planSelMoveSheet()"],
  ['plan: folder',  "if(!planFolders().length){const x=programMeso('fb3',null,3);x.active=false;ST.mesos.push(x);const f=planFolderAdd('2027',{color:'blue',icon:'flame'});planFolderAdd('2028');planMove(ST.mesos[0],f);planLookSet(ST.mesos[0],{color:'pink',icon:'star'});}planFolderSheet(planFolders()[0].id)"],
  ['plan: switch',  "planSwitch({off:planOffOf(ST.mesos[0]),go:function(){}})"],
  ['plan: one-off', "planSwitch({off:planOffOf(ST.mesos[0]),go:function(){}});planOffSheet()"],
  ['ill: easier week', "ST.draft=null;ST.profile.events=[{kind:'ill',date:addDays(today(),-5),end:null}];illBetter()"],
  ['ill: start asked', "ST.draft=null;ST.profile.events=[{kind:'ill',date:addDays(today(),-1),end:null}];const m=ST.mesos.find(x=>x.active);startDay(m.id,0,mesoWeek(m))"],
  ['plan: return',  "planReturnSheet(ST.mesos[0].id,{kind:'restart',gap:20,week:4,canRepeat:true})"],
  ['account',  "CL().token='t';CL().user={handle:'ivan',name:'Ivan'};editAccount()"],
  ['location: still here', "ST.profile.loc={country:'NO',city:'Oslo',cityUk:'Осло',cityId:3143244,source:'pick',confirmed:1,at:1,checkedAt:Date.now()};locAsk('SE')"],
  ['location: remove',     "ST.profile.loc={country:'NO',city:'Oslo',cityUk:'Осло',cityId:3143244,source:'pick',confirmed:1,at:1,checkedAt:Date.now()};locRemoveAsk()"],
  ['filter: muscles',       "window.__exm='';window.__exeq='';NAV=[{screen:'exList',params:{}}];render();fltOpen('ex','m')"],
  ['filter: a muscle group',"window.__exm='arms';NAV=[{screen:'exList',params:{}}];render();fltOpen('ex','m')"],
  ['filter: equipment',     "window.__exm='';window.__exeq='';NAV=[{screen:'exList',params:{}}];render();fltOpen('ex','eq')"],
  ['filter: an equipment group',"window.__exeq=EQ_GROUPS[0].eq[0];NAV=[{screen:'exList',params:{}}];render();fltOpen('ex','eq')"],
  ['first food is junk',    "TAB='food';NAV=[];ST.food.log=[];junkSheet(junkFirstTip({kind:'liquid',kcal:139,protein:150,meals:4}))"],
  ['first sweet is junk',   "TAB='food';NAV=[];ST.food.log=[];junkSheet(junkFirstTip({kind:'sweet',kcal:520,protein:150,meals:4}))"],
  ['superset', "ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));ssSheet(0)"],
  ['odd set',  "ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));ST.draft.entries[0].sets[0].w=900;oddSheet(0,0)"],
  /* after Save on the finish screen: a joint that hurt, then what changes next week with a stand-in offer */
  ['joints',    "NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);m.weeks=Math.max(m.weeks,mesoWeek(m)+1);beginDay(m,0,mesoWeek(m));ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=s.reps||8;s.rir=2;s.done=true})});const k=feedbackMuscles(draftDone());ST.draft.fb={};ST.draft.fb[k[0]]={pump:0,sore:1,src:'logger',load:1};NAV=[{screen:'finish',params:{}}];render();ST.draft.jp={};ST.draft.jp[ST.draft.entries[0].exId]=2;ST.draft.jpj={};ST.draft.jpj[ST.draft.entries[0].exId]='elbow';jpSheet(false)"],
  ['next week', "NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);m.weeks=Math.max(m.weeks,mesoWeek(m)+1);beginDay(m,0,mesoWeek(m));ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=s.reps||8;s.rir=2;s.done=true})});const k=feedbackMuscles(draftDone());ST.draft.fb={};ST.draft.fb[k[0]]={pump:0,sore:1,src:'logger',load:1};NAV=[];render();FBRES={mesoId:m.id,routine:false,rows:feedbackMuscles(draftDone()).map(function(x,i){return{k:x,sore:i?null:1,pump:i?null:0,load:i?2:1,perf:1,d:i?0:1,why:i?'heavy':'add'}}),offers:[{exId:ST.draft.entries[0].exId,lvl:1,n:2,to:swapCandidates(ST.draft.entries[0].exId,{max:1})[0].id,why:swapCandidates(ST.draft.entries[0].exId,{max:1})[0].why,pick:null,was:null,inj:null}]};fbkResSheet()"],
];

/* Latin words that are the same in every language: brands, units, the names a
   lifter uses for an exercise. Shared by the Ukrainian sweeps. */
const UK_ALLOWED=new Set([
  /* Routes: the places of the one real route in the fixture, the standard its time comes from, a satellite programme */
  'Gjendesheim','Besseggen','Memurubu','Gjendesheim-Besseggen-Memurubu','Veslfjellet','DIN','Copernicus','Sentinel',
  'GPS','yr','no','varsom',   // the safety note before a route is followed names GPS and the Norwegian weather and avalanche sites yr.no and varsom.no
  'OVERHUMAN','OH','Hevy','Strong','Fitbod','Excel','Sheets','Garmin','garmin','MacroFactor','Google','USDA','DRI','Strava','Zwift','Wahoo','Polar','Hammerhead','Apple','iPhone',
  'CSV','PDF','QR-','zip','https','com',
  'Marta','marta','lifts',  // the name and handle of the seeded session (test/probe.js), on every screen that names the account
  'Salomon',  // the brand in the gear forms' example (strings/gear.js brandPh): a maker's name is not translated
  'http','localhost','prog',   // the address of a program's link on the test server
  'Olena','olena','Taras','taras',   // the friends a program is sent to (SHR_SCREENS)
  'NHS','Couch','ITRA',   // the sources a plan names by their own names: NHS Couch to 5K, the ITRA effort (ui/screen-free.js)
  'Unsplash','Sonny','Mauricio',   // the credit under a recipe's photograph (nd-recipe): the site and its author, spelled as the author spells it
  'HRV','Body','Battery',
  'OpenPowerlifting','openpowerlifting','org',   // whose competition data the strength score is read against, and its address (Analytics, 28 Dec)
  'GPS','Bluetooth',   // the same in every language: the phone's position and the sensors' radio (Sport, 28 Dec)
  'Cloudflare',   // the company that turns speech into words, named in the question before the first recording (sayAsk)
  'Slopes',   // the ski app whose files the season on snow is filled from (smode.snFile)
  'ROUVY','Safari',  // the iPhone browser the install steps are for (ui/install-card.js)
  'Hammerhead','Karoo','MyWhoosh','Mac','Windows',  // where a planned workout is sent, and the computers its folder is on
  'Edge',                   // the bike computer of the seeded ride (nd-act), named on the bike's page too
  'GPS','Bluetooth',        // the phone's position and the radio the sensors use: the same word in every language
  'Connect',                // Garmin Connect, the name of the source the watch's figures come from
  'KICKR','CORE','HRM-Dual',
  'Slopes',                 // the ski app a day's runs are read from, by its own name (ui/snow.js)   // the seeded trainer and strap (nd-trn-*): devices are named as their maker names them
  'SWOLF',                  // seconds and strokes of a pool length: the same abbreviation in every language, explained behind its (i)
  /* watches and platforms named on Connections, the watch file formats, and API (Sport modes, Ivan 21 Dec) */
  'Android','Whoop','Polar','Coros','COROS','Suunto','Oura','FIT','GPX','TCX','API',
  'TrainingPeaks','ZWO','ERG','MRC',   // a file from another app: whose it is and the formats of a planned workout
  'MEV','MAV','MRV','RIR','RPE','RP','DL','e1RM','kcal','kg','lb',
  'AI','Claude','Anthropic','DEXA',
  'JM','TRX','EZ-','EZ',
  /* The L- of an amino acid (L-цитрулін, L-теанін, ацетил-L-карнітин) is the chemical
     stereodescriptor, written in Latin in every language, like EZ- of the EZ bar. */
  'L-',
  /* V-подібна: the bar is named after the shape of the Latin letter. */
  'V-',
  /* The surname of the researcher whose study a meal tip names, «(Res та ін., 2012)»: a name is written as its owner writes it. */
  'Res'
]);

/* Latin words on screen that are data or quotation, not interface text. */
const UK_KNOWN={
  /* The lifter fixture: plan and day names a person typed, the account name,
     and a packaged food passed to the food page by name. Data, not interface.
     (Exercise names are the catalogue's Ukrainian ones now — exNameIn.) */
  fixture:['Upper','Lower','Heavy','Light','Ivan','Fjordland','Proteinbowl'],
  /* The trainer and the strap of the sweep (nd-trn-mine), as each names itself over Bluetooth: said again in the
     label of the button that forgets it. */
  devices:['KICKR','CORE','HRM-Dual'],
  /* The language picker (Settings → Theme, language, units; a screen of its own since 20 Dec, so the sweep
     draws it now): it names each language in that language, and its label carries "Language" beside «Мова»,
     so someone who cannot read Ukrainian still finds English. */
  langPicker:['Language','English'],
  /* Hevy's own menu, quoted so the person can find the export there. */
  hevyMenu:['Profile','Settings','Export','Data'],
  /* MacroFactor's own menu, quoted for the same reason (the history screen, 23 Dec). */
  mfMenu:['More','Management'],
  /* Titles and journals of the papers the phase sheet cites — a citation is
     quoted in its own language. */
  citations:['Bulk','Bulking','Eur','Fast','Gain','Garthe','Helms','How','Like','Med','Nippard','Nuckols','Open',
    'Pro','Sci','Science','Sport','Sports','To','Using','Weight','When','al','an','choose','effective','et','gain',
    'muscle','phase','to'],
};
const UK_KNOWN_SET=new Set([].concat.apply([],Object.keys(UK_KNOWN).map(k=>UK_KNOWN[k])));

/* The new design (beta, Settings → App; ui/tabs.js): its tabs, every mode of the
   three switches and its new screens. Each entry turns the setting on, so these
   go LAST in any list that draws them: after them the setting stays on. A mode is
   put in the view state as its switch would put it. */
const nd=(go)=>"ST.settings.newDesign=true;"+go;
/* a recipe of ours made one's own: chicken instead of the beef, a carrot added */
const ndOwnRcp="ST.food.rswap={};ST.food.custom=ST.food.custom.filter(function(d){return!d.rcp});TAB='food';NAV=[{screen:'rcp',params:{id:'chili',n:1}}];rcpMake('chili');rcpOwnPut(0,baseById('chk-raw'));RC.items=RC.items.concat(rcpPart(baseById('carrot'),80));rcpOwnKeep();";
/* a workout of these steps on today, run on this kind for so many seconds and paused */
const PT="window.__pt=window.__pt||{cal:ST.cal,thr:ST.thr,tl:ST.settings.tiles};ST.thr={p:{id:'p',kind:'power',sport:'bike',v:175,from:'2020-01-01',at:1,src:'typed',off:false},m:{id:'m',kind:'max',sport:'all',v:186,from:'2020-01-01',at:1,src:'typed',off:false}};ST.cal={};TRNREC=null;";
/* The phone's GPS in a scene is what the scene says. A browser refuses the position a moment after it is asked, so a real watch
   would turn the very same screen from "on" to "not allowed" between two drawings of it; -1 is a watch that never answers. */
const PTGPS=st=>"if(GPSM.id>0)navigator.geolocation.clearWatch(GPSM.id);GPSM.id=-1;GPSM.st='"+st+"';";
const SNDAY=JSON.stringify([].concat(...[0,1,2].map(i=>require('./snow-day.js').day(0).map(r=>({t:r.t+i*2280,alt:r.alt,v:r.v})))).filter(r=>r.t%5===0));
const SNREC="{const r=smoRun(),n=Math.floor((r.tp-r.t0)/1000);"+SNDAY+".forEach(x=>{for(let s=x.t;s<x.t+5&&s<=n;s++)trnRecAdd(r,s*1000,{w:null,rpm:null,hr:120,kmh:x.v,m:s*5,alt:x.alt,up:0,dev:''},0)})}";
const PTREC="{const r=smoRun(),n=Math.floor((r.tp-r.t0)/1000),out=r.c.k==='ride';for(let s=0;s<=n;s++)trnRecAdd(r,s*1000,{w:out?null:160+s%7,rpm:out?null:88+s%4,hr:Math.min(162,96+Math.round(s/12)),kmh:out?27:null,m:out?s*7.5:null,alt:out?110:null,up:out?Math.floor(s/14):null,dev:'KICKR'},0)}";
const PLAY=(sp,k,steps,sec)=>"{const e=calPut({date:today()},{id:'sw-pl',name:'',sport:'"+sp+"',tpl:'',steps:stwIds("+steps+")}),n=Date.now(),t0=n-"+sec+"000;ST.settings.sportRun='"+sp+"@'+t0+'@0@c:"+k+":gym:'+t0+':::'+encodeURIComponent(e.id)+'@'+n}NAV=[{screen:'srun'}]";
/* A swim resting at the wall; the end of a swim starts from it, so each place stands on its own. */
/* the player of a day on snow, on the lift: the scene after Finish starts from it too, whichever part of a lint it lands in */
const SNOWLIFT="TRNREC=null;{const n=Date.now(),t0=n-1400000;ST.settings.sportRun='snow@'+t0+'@0@c:snowboard:out:'+t0+':::@'+n}"+PTGPS('on')+"NAV=[{screen:'srun'}];"+SNREC;
const SWIMREST="ST.thr={c:{id:'c',kind:'css',sport:'swim',v:100/115,from:'2020-01-01',at:1,src:'typed',off:false}};ST.cal={};"+PLAY('swim','pool',"[{k:'warm',dur:{t:'dist',v:300},tgt:null},{k:'rep',n:4,steps:[{k:'work',dur:{t:'dist',v:100},tgt:{m:'css',lo:100,hi:104}},{k:'rest',dur:{t:'time',v:20},tgt:null}]},{k:'cool',dur:{t:'dist',v:200},tgt:null}]",0)+";{const r=smoRun(),n=Date.now();r.t0=n-490000;r.tp=0;r.c.laps=[[360000,1],[480000,2]];r.c.go={i:2,at:480000,load:100};cardioWrite(r);cardioPause(n)}";
/* A family of three with its shared list (ui/screen-family.js), on this phone's copy (core/family-keep.js): Olia's eggs,
   paper towels in the bag from both, a line that waits for a connection, an invitation out to Max. */
const FAM_SEED="(()=>{const me=CL().user.handle, now=Date.now();localStorage.setItem(FAMKEEP_KEY,JSON.stringify({[CL().user.id]:{me:me,max:5,incoming:[],"+
  "fam:{id:'f1',mine:true,members:[{handle:me,name:'Ivan',me:true,runs:true},{handle:'olia',name:'Olia',ava:null},{handle:'max.lifts',name:'Max',ava:null}],sent:[{id:'i1',link:1}]},"+
  "people:[{handle:'olia',name:'Olia'},{handle:'max.lifts',name:'Max'}],"+
  "items:[{id:'egg-raw',b:'egg-raw',name:'Eggs',g:0,mine:0,n:10,on:1,got:0,by:'olia',at:now},{id:'banana',b:'banana',name:'Banana',g:600,mine:0,n:0,on:1,got:0,by:'max.lifts',at:now},"+
  "{id:'txt:paper towels',t:'Paper towels',name:'Paper towels',g:0,mine:0,n:2,on:1,got:1,gotBy:'olia',also:me,by:me,at:now},{id:'txt:soap',t:'Soap',name:'Soap',on:0,got:0,by:'olia',at:now}],"+
  "log:[{at:now-6e4,who:'olia',kind:'got',id:'txt:paper towels',name:'Paper towels'},{at:now-3e5,who:'olia',kind:'off',id:'txt:soap',name:'Soap'},{at:now-864e5,who:me,kind:'new'}],"+
  "q:[{op:'put',id:'broc-raw',data:{b:'broc-raw',name:'Broccoli'},g:300,at:now}]}}));FAMSEEN=Date.now()})();";
const FAM_NONE="(()=>{localStorage.setItem(FAMKEEP_KEY,JSON.stringify({[CL().user.id]:{me:CL().user.handle,max:5,fam:null,incoming:[{id:'i9',n:2,from:{handle:'olia',name:'Olia',ava:null}}]}}));FAMSEEN=Date.now()})();";
const ndMode=(k,v)=>"ST.settings.view=Object.assign({},ST.settings.view,{'"+k+"':'"+v+"'});";
const CYCLE_STARTS=['2025-06-05','2025-07-19','2025-09-04','2025-10-11','2025-12-04','2026-01-03','2026-02-17',
  '2026-04-03','2026-05-29','2026-07-19','2026-09-01','2026-10-08','2026-11-22'];
const CYCLE_ON="if(window.__sex0===undefined)window.__sex0=ST.profile.sex;ST.profile.sex='f';setCycle(true);"+
  JSON.stringify(CYCLE_STARTS)+".forEach(function(d){addPeriod(d)});PRIV.ends['2026-11-22']='2026-11-26';psave();";
/* every block shown again and edit mode ended, as Done and the eyes would leave it */
const CED_OFF="ST.settings.cards={};ST.settings.cafCard=true;"+ndMode('cards.edit','');
/* The snow days of the watch fixture (test/fixtures/made/garmin.json), as a JS literal for the page. */
const SNOW=JSON.stringify(JSON.parse(require('fs').readFileSync(require('path').join(__dirname,'fixtures','made','garmin.json'),'utf8'))
  .acts.filter(a=>a.type==='snowboard'||a.type==='ski'));
const grAt=(scr,par)=>nd(GEAR_SEED+";NAV=[{screen:'gear',params:{}},{screen:'"+scr+"',params:"+(par||'{}')+"}]");
const grId=k=>"{id:gearThings().find(function(x){return x.kind==='"+k+"'}).id}";
const docAt=cc=>nd("window.__lz=window.__lz||locZone;locZone=()=>'Etc/UTC';setTimeout(()=>{locZone=window.__lz},0);ST.profile.loc={country:'"+cc+"',city:'',cityUk:'',cityId:0,source:'list',confirmed:1,at:1,checkedAt:Date.now()};TAB='me';NAV=[{screen:'myBody',params:{}},{screen:'doctor',params:{}}]");
const ND_SCREENS=[
  /* the sports of a month as a picture (ui/share-sports.js) */
  ['nd-share-sports',  nd("viewSet('share.sp.r','m');viewSet('share.sp.fig','');SHSP_OFF=0;NAV=[{screen:'shareSports',params:{}}];TAB='prog'")],
  ['nd-health',        nd("NAV=[];TAB='health'")],
  ['nd-sport-gym-month',nd(ndMode('sport.scope','gym')+"viewSet('act.range','m');NAV=[];TAB='train'")],   // the calendar of Gym on its month
  ['nd-sport-gym',     nd(ndMode('sport.scope','gym')+"viewSet('act.range','w');NAV=[];TAB='train'")],
  ['nd-sport-bike',    nd(ndMode('sport.scope','bike')+"NAV=[];TAB='train'")],
  ['nd-sport-run',     nd(ndMode('sport.scope','run')+"NAV=[];TAB='train'")],
  ['nd-sport-swim',    nd(ndMode('sport.scope','swim')+"NAV=[];TAB='train'")],
  ['nd-sport-other',   nd(ndMode('sport.scope','other')+"NAV=[];TAB='train'")],
  ['nd-food-log',      nd(ndMode('food.scope','log')+"NAV=[];TAB='food'")],
  ['nd-food-strategy', nd(ndMode('food.scope','strategy')+"NAV=[];TAB='food'")],
  ['nd-food-recipes',  nd(ndMode('food.scope','recipes')+"NAV=[];TAB='food'")],
  /* a recipe of the catalogue (ui/screen-recipes.js), for one and for two; the catalogue with one meal chosen, then nothing found */
  ['nd-recipe',        nd("NAV=[{screen:'rcp',params:{id:'chicken-rice-broccoli',n:1}}]")],
  ['nd-recipe-two',    nd("NAV=[{screen:'rcp',params:{id:'chili',n:2}}]")],
  ['nd-recipe-own',    nd("ST.food.rswap={'chicken-rice-broccoli/chk-raw':{at:1,f:foodCore(baseById('beef90-r'))}};NAV=[{screen:'rcp',params:{id:'chicken-rice-broccoli',n:1}}]")],
  ['nd-recipe-cook',   nd("viewSet('rcp.cook','chicken-rice-broccoli');viewSet('rcp.cki',5);viewSet('rcp.cks',2);NAV=[{screen:'rcp',params:{id:'chicken-rice-broccoli',n:1}}]")],
  ['nd-recipe-shop',   nd("localStorage.removeItem(FAMKEEP_KEY);ST.food.rshop={'chicken-rice-broccoli':2,'cod-greens':1};ST.food.rgot={'olive-oil':1};ST.food.rshopx={'txt:paper towels':{at:1,on:1,b:null,f:null,t:'Paper towels',g:0,n:0},'egg-raw':{at:2,on:1,b:'egg-raw',f:null,t:'',g:0,n:10}};"+ndMode('food.scope','shop')+"NAV=[];TAB='food'")],
  ['nd-shop-item',     nd("ST.food.rshopx={'egg-raw':{at:2,on:1,b:'egg-raw',f:null,t:'',g:0,n:10}};NAV=[{screen:'shopitem',params:{k:'egg-raw'}}]")],
  /* a family and its one shopping list (ui/screen-family.js) */
  ['nd-fam-shop',      nd(FAM_SEED+ndMode('food.scope','shop')+"NAV=[];TAB='food'")],
  ['nd-family',        nd(FAM_SEED+"NAV=[{screen:'family',params:{}}]")],
  ['nd-family-none',   nd(FAM_NONE+"ST.food.rshopx={'egg-raw':{at:2,on:1,b:'egg-raw',f:null,t:'',g:0,n:10}};NAV=[{screen:'family',params:{}}]")],
  ['nd-fam-card',      nd(FAM_NONE+"ST.food.rshopx={'egg-raw':{at:2,on:1,b:'egg-raw',f:null,t:'',g:0,n:10}};"+ndMode('food.scope','shop')+"NAV=[];TAB='food'")],
  ['nd-fam-invite',    nd(FAM_SEED+"FAMFRIENDS=[{handle:'olia',name:'Olia',status:'accepted'},{handle:'kat',name:'Kat',status:'accepted'}];NAV=[{screen:'faminvite',params:{}}]")],
  ['nd-fam-log',       nd(FAM_SEED+"NAV=[{screen:'famlog',params:{}}]")],
  ['nd-fam-item',      nd(FAM_SEED+"NAV=[{screen:'famitem',params:{k:'egg-raw'}}]")],
  ['nd-recipe-shop0',  nd("localStorage.removeItem(FAMKEEP_KEY);ST.food.rshop={};ST.food.rshopx={};"+ndMode('food.scope','shop')+"NAV=[];TAB='food'")],
  ['nd-recipe-mine',   nd(ndOwnRcp+"render()")],
  ['nd-recipe-kept',   nd(ndOwnRcp+"rcpOwnSave()")],
  ['nd-recipes-mine',  nd(ndOwnRcp+"rcpOwnSave();"+ndMode('food.scope','recipes')+"NAV=[];TAB='food'")],
  ['nd-recipes-mine0', nd("ST.food.custom=ST.food.custom.filter(function(d){return!d.rcp});NAV=[];TAB='food'")],
  ['nd-recipes-meal',  nd(ndMode('food.scope','recipes')+ndMode('rcp.meal','dinner')+ndMode('rcp.level','balanced')+"NAV=[];TAB='food'")],
  ['nd-recipes-none',  nd(ndMode('food.scope','recipes')+ndMode('rcp.meal','')+ndMode('rcp.level','')+"viewSet('rcp.fav',1);NAV=[];TAB='food'")],
  ['nd-recipes-reset', nd("viewSet('rcp.fav',0);NAV=[];TAB='food'")],
  ['nd-stats-all',     nd(ndMode('stats.scope','all')+"NAV=[];TAB='prog'")],
  ['nd-stats-gym',     nd(ndMode('stats.scope','gym')+"NAV=[];TAB='prog'")],
  /* without the thirty rides nd-form lays down for itself: whether it was drawn before this one depends on where the parts of the lint are cut */
  ['nd-stats-bike',    nd("ST.activities=(ST.activities||[]).filter(a=>!/^fmx/.test(a.id));"+ndMode('stats.scope','bike')+"NAV=[];TAB='prog'")],
  ['nd-stats-swim',    nd(ndMode('stats.scope','swim')+"NAV=[];TAB='prog'")],
  ['nd-stats-other',   nd(ndMode('stats.scope','other')+"NAV=[];TAB='prog'")],
  ['nd-more',          nd("NAV=[];TAB='me'")],
  ['nd-history-bike',  nd("NAV=[{screen:'endurHist',params:{sc:'bike'}}]")],
  /* the training calendar (ui/screen-cal.js): all sports, one sport, a workout, a gym day, adding; the last one empties it */
  ['nd-cal',           nd(CAL_SEED+ndMode('cal.scope','all')+"NAV=[{screen:'cal',params:{}}]")],
  ['nd-cal-bike',      nd(CAL_SEED+ndMode('cal.scope','bike')+"NAV=[{screen:'cal',params:{ws:addDays(weekStart(today()),7)}}]")],
  ['nd-cal-month',     nd(CAL_SEED+ndMode('cal.scope','all')+ndMode('cal.view','m')+"NAV=[{screen:'cal',params:{}}]")],
  ['nd-cal-moving',    nd(CAL_SEED+ndMode('cal.view','m')+"NAV=[{screen:'cal',params:{mv:'c1'}}]")],
  ['nd-cal-day',       nd(CAL_SEED+ndMode('cal.view','d')+"NAV=[{screen:'cal',params:{}}]")],
  ['nd-cal-item',      nd(CAL_SEED+"NAV=[{screen:'cal',params:{}},{screen:'calItem',params:{id:'c1'}}]")],
  ['nd-cal-gymday',    nd("ST.cal={};NAV=[{screen:'cal',params:{}},{screen:'calItem',params:(x=>({m:safeId(x.meso.id),w:x.meso.w,d:x.meso.d}))(calGymAhead(addDays(today(),60))[0])}]")],
  ['nd-cal-add',       nd("ST.cal={};NAV=[{screen:'cal',params:{}},{screen:'calAdd',params:{sport:'bike'}}]")],
  ['nd-cal-add-gym',   nd("ST.cal={};NAV=[{screen:'cal',params:{}},{screen:'calAdd',params:{sport:'gym'}}]")],
  /* from Sport › Run and Bike: only the ready ones, only one's own */
  ['nd-cal-ready',     nd("ST.cal={};NAV=[{screen:'calAdd',params:{sport:'run',only:'ready'}}]")],
  ['nd-cal-mine',      nd("ST.cal={};window.__stw0=ST.stw;ST.stw=[Object.assign(stwFromTpl('vo2','bike'),{id:'mine1',name:LANGUAGE()==='en'?'Tuesday hills':'Горби у вівторок',at:1,off:false})];NAV=[{screen:'calAdd',params:{sport:'bike',only:'mine'}}]")],
  ['nd-cal-mine-none', nd("ST.stw=window.__stw0||[];NAV=[{screen:'calAdd',params:{sport:'swim',only:'mine'}}]")],
  ['nd-cal-edit',      nd("ST.cal={};NAV=[{screen:'cal',params:{}},{screen:'calEdit',params:{sport:'bike'}}]")],
  /* one step of it on a screen of its own (Ivan, 24 Dec: «Я хочу ще прописувати»): by zones here; with the two typed
     numbers, and a run with the card about it, further down (nd-cal-step-typed) */
  ['nd-cal-step',      nd("ST.cal={};NAV=[{screen:'cal',params:{}},{screen:'calEdit',params:{sport:'bike',open:'1'}}];render();SB.more=1")],
  ['nd-cal-edit-plan', nd(CAL_SEED+"NAV=[{screen:'cal',params:{}},{screen:'calItem',params:{id:'c1'}},{screen:'calEdit',params:{cal:'c1'}}]")],
  ['nd-cal-empty',     nd("ST.cal={};"+ndMode('cal.view','w')+ndMode('cal.scope','swim')+"NAV=[{screen:'cal',params:{}}]")],
  /* Form and Fitness (ui/screen-form.js): a plan with a race ahead, and a history too short; the sport's page with a plan for today */
  ['nd-form',          nd(CAL_SEED+"if(window.__thr0===undefined)window.__thr0=ST.thr||{};ST.thr={p:{id:'p',kind:'power',sport:'bike',v:250,from:'2020-01-01',at:1,src:'typed',off:false}};ST.activities=ST.activities.filter(a=>!/^fmx/.test(a.id)).concat(Array.from({length:30},(_,k)=>({id:'fmx'+k,type:'bike',date:addDays(today(),-2*k-1),dur:60,np:190,dist:28,source:'garmin'})));NAV=[{screen:'form',params:{sc:'bike'}}]")],
  ['nd-form-home',     nd(CAL_SEED+"ST.cal.c5.date=today();"+ndMode('sport.scope','bike')+"NAV=[];TAB='train'")],
  /* thresholds and zones (ui/screen-zones.js): a value with a history and a proposal, typing it in, the tests */
  ['nd-zones',         nd("ST.thr={p:{id:'p',kind:'power',sport:'bike',v:250,from:'2020-01-01',at:1,src:'typed',off:false}};ST.thr.o={id:'o',kind:'power',sport:'bike',v:230,from:'2024-01-01',at:2,src:'test',off:false};ST.activities.push({id:'fmxp',type:'bike',date:addDays(today(),-2),dur:42,pw:290,np:292,hr:160,dist:22,source:'garmin'});NAV=[{screen:'zones',params:{sc:'bike'}}]")],
  /* one workout (ui/screen-act.js): a ride with everything a file and a watch give, a swim, one no longer there */
  ['nd-act',           nd(CAL_SEED+"ST.activities=ST.activities.filter(a=>a.id!=='acx').concat({id:'acx',type:'bike',date:today(),t:'06:20',dur:70,pw:191,np:211,hr:144,hrMax:171,cad:89,dist:36.6,elev:256,kcal:700,load:120,source:'garmin',dev:'Edge 540',zones:[600,1500,1200,600,100],best:{5:700,60:420,300:300,1200:250},laps:[{s:900,pw:149,hr:122},{s:1200,pw:244,hr:161},{s:600,pw:127,hr:128},{s:1500,pw:131,hr:122}],note:'Wet road'});NAV=[{screen:'act',params:{id:'acx'}}]")],
  ['nd-act-swim',      nd("ST.activities=ST.activities.filter(a=>a.id!=='acs').concat({id:'acs',type:'swim',date:addDays(today(),-1),dur:58.1,hr:103,hrMax:133,dist:1.7,kcal:138,swolf:44,pool:25,source:'garmin'});NAV=[{screen:'act',params:{id:'acs'}}]")],
  ['nd-gear',          nd(GEAR_SEED+";NAV=[{screen:'gear',params:{}}]")],
  ['nd-gear-in',       nd(GEAR_SEED+";"+ndMode('sport.scope','bike')+"NAV=[];TAB='train'")],
  ['nd-gear-bike',     grAt('gearItem',"{id:gearThings().find(function(x){return x.base.km>0}).id}")],
  ['nd-gear-shoes',    grAt('gearItem',grId('runshoes'))],
  ['nd-gear-board',    grAt('gearItem',grId('snowboard'))],
  ['nd-gear-new',      grAt('gearEdit')],
  ['nd-gear-new-name', grAt('gearEdit',"{kind:'runshoes'}")],
  ['nd-gear-new-open', grAt('gearEdit',"{kind:'runshoes',open:['rem','more']}")],
  ['nd-gear-set',      grAt('gearEdit',grId('bike'))],
  ['nd-gear-kit',      grAt('gearKit',grId('bike'))],
  ['nd-gear-part',     grAt('gearPart',"{g:gearThings().find(function(x){return x.base.km>0}).id}")],
  ['nd-gear-part-name',grAt('gearPart',"{kind:'chain',g:gearThings().find(function(x){return x.base.km>0}).id}")],
  ['nd-gear-part-open',grAt('gearPart',"{kind:'cassette',open:['when','rem'],g:gearThings().find(function(x){return x.base.km>0}).id}")],
  ['nd-gear-part-set', grAt('gearPart',"{id:gearParts(gearThings().find(function(x){return x.base.km>0}).id).now[0].id}")],
  ['nd-gear-swap',     grAt('gearSwap',"{id:gearParts(gearThings().find(function(x){return x.base.km>0}).id).now[0].id}")],
  ['nd-gear-rem',      grAt('gearRem',"{of:gearThings().find(function(x){return x.base.km>0}).id}")],
  ['nd-gear-rem-set',  grAt('gearRem',"{id:gearCare(gearThings().find(function(x){return x.base.km>0}).id)[0].id}")],
  ['nd-gear-old',      grAt('gearOld',"{g:gearThings().find(function(x){return x.kind==='runshoes'}).id,on:gearRides().filter(function(r){return r.type==='run'}).slice(0,2).map(function(r){return r.key})}")],
  ['nd-gear-file',     grAt('gearFile')],
  ['nd-gear-out',      grAt('gearOut')],
  ['nd-gear-was',      grAt('gearWas',"{id:gearThings().find(function(x){return x.base.km>0}).id}")],
  ['nd-gear-all',      grAt('gearAll',grId('bike'))],
  ['nd-gear-none',     nd(GEAR_SEED+";ST.gear={off:1};NAV=[{screen:'gear',params:{}}]")],
  ['nd-gear-off',      nd(GEAR_END+ndMode('sport.scope','bike')+"NAV=[];TAB='train'")],
  ['nd-links',         nd("LINKSTAT={links:[{id:'wahoo',name:'Wahoo',ready:true,on:true},{id:'polar',name:'Polar',ready:true},{id:'hammerhead',name:'Hammerhead',ready:true,lost:true}]};GSTAT=GSTAT||{available:true};CSTAT=CSTAT||{grants:[]};NAV=[{screen:'connect',params:{}}]")],
  ['nd-link',          nd("LINKSTAT={links:[{id:'wahoo',name:'Wahoo',ready:true,on:true},{id:'polar',name:'Polar',ready:true},{id:'hammerhead',name:'Hammerhead',ready:true,lost:true}]};GSTAT=GSTAT||{available:true};CSTAT=CSTAT||{grants:[]};NAV=[{screen:'connect',params:{}},{screen:'link',params:{p:'polar'}}]")],
  ['nd-link-on',       nd("LINKSTAT={links:[{id:'wahoo',name:'Wahoo',ready:true,on:true},{id:'polar',name:'Polar',ready:true},{id:'hammerhead',name:'Hammerhead',ready:true,lost:true}]};GSTAT=GSTAT||{available:true};CSTAT=CSTAT||{grants:[]};LINKHOLD.wahoo=[{id:'1',f:null}];NAV=[{screen:'connect',params:{}},{screen:'link',params:{p:'wahoo'}}]")],
  ['nd-link-lost',     nd("LINKSTAT={links:[{id:'wahoo',name:'Wahoo',ready:true,on:true},{id:'polar',name:'Polar',ready:true},{id:'hammerhead',name:'Hammerhead',ready:true,lost:true}]};GSTAT=GSTAT||{available:true};CSTAT=CSTAT||{grants:[]};NAV=[{screen:'connect',params:{}},{screen:'link',params:{p:'hammerhead'}}]")],
  ['nd-curve',         nd("ST.activities=ST.activities.filter(a=>!/^cv/.test(a.id)).concat([['cv1',-200,934,466,310,262],['cv2',-20,890,452,321,274]].map(x=>({id:x[0],type:'bike',date:addDays(today(),x[1]),dur:70,pw:200,dist:35,source:'garmin',best:{5:x[2],60:x[3],300:x[4],1200:x[5],3600:236}})));NAV=[{screen:'curve',params:{}}]")],
  ['nd-curve-empty',   nd("ST.activities=ST.activities.filter(a=>!/^(cv|ac[xs]$)/.test(a.id));NAV=[{screen:'curve',params:{}}]")],
  ['nd-strength',      nd(SFC_SEED(13)+"TAB='prog';NAV=[{screen:'strength',params:{}}]")],
  ['nd-strength-rel',  nd(SFC_REL(13)+"viewSet('sfc.y','x');TAB='prog';NAV=[{screen:'strength',params:{}}]")],
  ['nd-strength-all',  nd("NAV=[{screen:'strength',params:{}},{screen:'search',params:{id:'sfcAll'}}]")],
  ['nd-strength-few',  nd(SFC_SEED(3)+"TAB='prog';NAV=[{screen:'strength',params:{}}]")],
  ['nd-strength-empty',nd(SFC_ASIDE+"ST.sessions=[];ST.draft=null;TAB='prog';NAV=[{screen:'strength',params:{}}]")],
  ['nd-zones-swim',    nd(SFC_END+"NAV=[{screen:'zones',params:{sc:'swim'}}]")],
  ['nd-thr-edit',      nd("NAV=[{screen:'zones',params:{sc:'bike'}},{screen:'thrEdit',params:{kind:'power',sc:'bike'}}]")],
  ['nd-thr-pace',      nd("NAV=[{screen:'zones',params:{sc:'run'}},{screen:'thrEdit',params:{kind:'pace',sc:'run'}}]")],
  ['nd-thr-test',      nd("NAV=[{screen:'zones',params:{sc:'bike'}},{screen:'thrTest',params:{kind:'power',sc:'bike'}}]")],
  ['nd-thr-swim',      nd("NAV=[{screen:'zones',params:{sc:'swim'}},{screen:'thrTest',params:{kind:'css',sc:'swim'}}]")],
  ['nd-form-short',    nd("ST.cal={};ST.activities=ST.activities.filter(a=>!/^fmx/.test(a.id)).concat({id:'fmx0',type:'swim',date:addDays(today(),-3),dur:40,dist:1.5,source:'manual'});NAV=[{screen:'form',params:{sc:'swim'}}]")],
  ['nd-form-all',      nd("ST.cal={};ST.thr=window.__thr0||{};ST.activities=ST.activities.filter(a=>!/^fmx/.test(a.id));NAV=[{screen:'form',params:{sc:'all'}}]")],
  ['nd-patterns',      nd("NAV=[{screen:'recPat',params:{}}]")],
  ['nd-improve',       nd("NAV=[{screen:'recHow',params:{}}]")],
  /* The partner programme (ui/screen-partner.js): the page for each kind, a tip, a tip to order, the look inside, the ambassador, the materials */
  ['partner-page', nd("TAB='me';viewSet('partner.kind','shop');NAV=[{screen:'partner',params:{}}]")],
  ['partner-gym', nd("TAB='me';viewSet('partner.kind','gym');NAV=[{screen:'partner',params:{}}]")],
  ['partner-coach', nd("TAB='me';viewSet('partner.kind','coach');NAV=[{screen:'partner',params:{}}]")],
  ['partner-food', nd("TAB='me';viewSet('partner.kind','food');NAV=[{screen:'partner',params:{}}]")],
  ['partner-blog', nd("TAB='me';viewSet('partner.kind','blog');NAV=[{screen:'partner',params:{}}]")],
  ['partner-club', nd("TAB='me';viewSet('partner.kind','club');NAV=[{screen:'partner',params:{}}]")],
  ['partner-work', nd("TAB='me';viewSet('partner.kind','work');NAV=[{screen:'partner',params:{}}]")],
  ['partner-tip', nd("TAB='me';viewSet('partner.kind','coach');NAV=[{screen:'partner',params:{}},{screen:'partnerTip',params:{id:'msg'}}]")],
  ['partner-order', nd("TAB='me';viewSet('partner.kind','coach');NAV=[{screen:'partner',params:{}},{screen:'partnerTip',params:{id:'vcard'}}]")],
  ['partner-home', nd("TAB='me';viewSet('partner.kind','coach');NAV=[{screen:'partner',params:{}},{screen:'partnerHome',params:{}}]")],
  ['partner-amb', nd("TAB='me';viewSet('partner.kind','coach');NAV=[{screen:'partner',params:{}},{screen:'ambassador',params:{}}]")],
  ['partner-mats', nd("TAB='me';viewSet('partner.kind','coach');NAV=[{screen:'partner',params:{}},{screen:'partnerMats',params:{}}]")],
  ['partner-mat', nd("TAB='me';viewSet('partner.kind','coach');NAV=[{screen:'partner',params:{}},{screen:'partnerMat',params:{id:'vcard'}}]")],
  ['nd-connect',       nd("NAV=[{screen:'connect'}]")],
  ['nd-dataio',        nd("NAV=[{screen:'dataio'}]")],
  ['nd-wipe',          nd("NAV=[{screen:'dataio'},{screen:'wipe'}];WIPE={on:{},where:'acc',pics:[]}")],
  /* My API (ui/screen-own-api.js): the keys, three of them (no more room), a new one, the key shown once. The answers
     are the shapes worker/own-api.js gives; the last puts it all back. */
  ...require('./own-api-seed.js').SCREENS.map(s=>[s.id,nd(s.go)]),
  ['nd-tabsc',         nd("NAV=[{screen:'tabsc'}]")],      // Settings → Tab shortcuts (ui/tabs.js)
  /* A screen in edit mode (ui/card-edit.js, Ivan 20 Dec): an eye on every optional block, one block and one
     tile hidden and dimmed in place, Done as the bottom bar. The cycle entry after them puts it all back. */
  ['nd-health-edit',   nd("ST.settings.cards={fat:false,tpain:false};"+ndMode('cards.edit','health')+"NAV=[];TAB='health'")],
  ['nd-food-edit',     nd("ST.settings.cafCard=false;"+ndMode('cards.edit','food')+ndMode('food.scope','log')+"NAV=[];TAB='food'")],
  /* The person's own Sport modes (ui/sport-modes.js, Ivan 21 Dec): Sport in edit mode with the modes editor (Swim
     hidden), a mode with nothing yet (Padel), Meditation with two sessions, Ski & snowboard on Ivan's real snow days
     with its seasons, a mode in Analytics, Start / Stop running and stopped, a past session by hand, a mode's whole
     history. Every value is set, never added to, so a second pass draws the same; the last puts it all back. */
  ['nd-sport-edit',    nd("ST.settings.sportModes='bike,run,-swim,other,padel,meditate,snow';"+ndMode('cards.edit','sport')+ndMode('sport.scope','bike')+"NAV=[];TAB='train'")],
  ['nd-sport-gym-edit',nd(ndMode('sport.scope','gym')+"NAV=[];TAB='train'")],
  ['nd-sport-padel',   nd(ndMode('cards.edit','')+ndMode('sport.scope','padel')+"NAV=[];TAB='train'")],
  ['nd-sport-meditate',nd("ST.mind=[{id:'sw-m1',date:'2026-12-05',t:'07:40',dur:12,src:'timer',note:'Box breathing'},{id:'sw-m2',date:'2026-12-03',dur:20,src:'manual'}];"+
                          ndMode('sport.scope','meditate')+"NAV=[];TAB='train'")],
  ['nd-sport-snow',    nd("window.__acts0=window.__acts0||ST.activities;ST.activities=window.__acts0.concat("+SNOW+");"+ndMode('sport.scope','snow')+"NAV=[];TAB='train'")],
  ['nd-stats-padel',   nd(ndMode('stats.scope','padel')+"NAV=[];TAB='prog'")],
  ['nd-srun',          nd("ST.settings.sportRun='meditate@'+(Date.now()-683000);NAV=[{screen:'srun'}]")],
  ['nd-srun-done',     nd("ST.settings.sportRun='padel@'+(Date.now()-3600000)+'@'+Date.now();NAV=[{screen:'srun'}]")],
  /* Cardio started in the app (ui/cardio.js, Ivan 27 Dec): what to start, before the start, the clock (paused, so it
     stands still) and the result. */
  ['nd-cstart',        nd("ST.settings.sportRun='';"+ndMode('cardio.place','gym')+"NAV=[{screen:'cstart',params:{}}]")],
  ['nd-cready',        nd("NAV=[{screen:'cready',params:{k:'treadmill'}}]")],
  ['nd-cready-kind',   nd("ST.settings.sportRun='';NAV=[{screen:'cready',params:{mode:'run',k:'run',pick:1}}]")],
  ['nd-cstart-kind',   nd("ST.settings.sportRun='';NAV=[{screen:'cready',params:{mode:'run',k:'run',pick:1}},{screen:'cstart',params:{mode:'run',ready:1}}]")],
  ['nd-cardio-run',    nd("ST.settings.sportRun='run@'+(Date.now()-1104000)+'@0@c:treadmill:gym:'+(Date.now()-1104000)+':::@'+Date.now();NAV=[{screen:'srun'}]")],
  ['nd-cardio-done',   nd("ST.settings.sportRun='run@'+(Date.now()-1104000)+'@'+Date.now()+'@c:trail:out:'+(Date.now()-1104000)+':::';NAV=[{screen:'srun'}]")],
  /* A trainer and the sensors (ui/trainer.js), over a stand-in that answers nothing: the first look, devices of every state
     with others near, Bluetooth off, and the player with the live card. The last puts it all back. */
  ['nd-trn',           nd("viewSet('trn.web','1');TRNWEB={pick:true,state:async()=>'on',watch(){},scan:async()=>{},stop:async()=>{},connect:async()=>[],close:async()=>{},write:async()=>{},settings(){}};trnKnownSet([]);TRNM.dev={};TRNM.found={};TRNM.scan=0;TRNM.bt='on';ST.settings.sportRun='';NAV=[{screen:'trn'}]")],
  ['nd-trn-mine',      nd("trnKnownSet([{id:'a',name:'KICKR CORE 5A3F',kinds:['ftms','power']},{id:'b',name:'HRM-Dual',kinds:['hr']},{id:'c',name:'',kinds:['csc']}]);"+
                          "TRNM.dev={a:{id:'a',st:'on',kinds:['ftms','power']},b:{id:'b',st:'busy',kinds:['hr']}};TRNM.wheel=true;TRNM.found={d:{id:'d',name:'Assioma 1207',kinds:['power']},e:{id:'e',name:'',kinds:['ftms']}};NAV=[{screen:'trn'}]")],
  ['nd-trn-off',       nd("TRNM.bt='off';NAV=[{screen:'trn'}]")],
  ['nd-trn-ride',      nd("TRNM.bt='on';window.__cal0=ST.cal;ST.cal={swt:{id:'swt',date:today(),sport:'bike',src:'stw',name:'',steps:stwFromTpl('threshold','bike').steps,at:1}};"+
                          "ST.settings.sportRun='bike@'+(Date.now()-900000)+'@0@c:bike:gym:'+(Date.now()-900000)+':::swt@'+Date.now();NAV=[{screen:'srun'}]")],
  ['nd-trn-none',      nd("ST.cal=window.__cal0;ST.settings.sportRun='';viewSet('trn.web','');TRNWEB=null;trnKnownSet([]);TRNM.dev={};TRNM.found={};TRNM.wheel=false;TRNM.bt='';NAV=[{screen:'trn'}]")],
  /* the figures of a photo of the machine's display in the result (ui/cardio.js, Ivan 27 Dec) */
  ['nd-cardio-disp',   nd("ST.settings.sportRun='run@'+(Date.now()-1104000)+'@'+Date.now()+'@c:treadmill:gym:'+(Date.now()-1104000)+':::';CD_READ={id:smoRun().t0,"+
                          "got:{sec:1110,dist:2.97,speedAvg:9.6,incline:1.5,hrAvg:144,steps:2900,kcal:260,other:[{label:'Fat',value:'31 g'}]}};NAV=[{screen:'srun'}]")],
  /* A planned workout as it is run (ui/step-play.js, Ivan 28 Dec): before the start, the library opened from a start, a step
     with the person's own watts and no threshold for the next one (a distance), standing still, and the plan done. Paused,
     so every pass measures the same picture. The last puts the calendar and the thresholds back. */
  ['nd-cready-plan',   nd("ST.settings.sportRun='';NAV=[{screen:'cready',params:{mode:'bike',k:'bike',pick:1,put:'tpl|threshold|bike|1'}}]")],
  ['nd-cal-pick',      nd("ST.settings.sportRun='';NAV=[{screen:'cready',params:{mode:'bike',k:'bike',pick:1,put:'tpl|threshold|bike|1'}},{screen:'calAdd',params:{sport:'bike',only:'pick'}}]")],
  ['nd-play',          nd("window.__pl=window.__pl||{cal:ST.cal,thr:ST.thr};ST.thr={p:{id:'p',kind:'power',sport:'bike',v:175,from:'2020-01-01',at:1,src:'typed',off:false}};ST.cal={};"+PLAY('bike','bike',"stwFromTpl('threshold','bike').steps",1398))],
  ['nd-play-dist',     nd("ST.thr={};ST.cal={};"+PLAY('run','treadmill',"[{k:'warm',dur:{t:'time',v:600},tgt:null},{k:'rep',n:5,steps:[{k:'work',dur:{t:'dist',v:1000},tgt:{m:'pace',lo:101,hi:104}},{k:'rest',dur:{t:'time',v:120},tgt:null}]}]",800))],
  ['nd-play-swim',     nd("ST.thr={};ST.cal={};"+PLAY('swim','pool',"stwFromTpl('threshold','swim').steps",700))],
  ['nd-swim-rest',     nd(SWIMREST)],
  ['nd-swim-sets',     nd("NAV=[{screen:'srun'},{screen:'swsets'}]")],
  ['nd-swim-end',      nd(SWIMREST+";{const r=smoRun();r.t1=r.tp;r.tp=0;cardioWrite(r)}NAV=[{screen:'srun'}]")],
  ['nd-play-done',     nd("ST.thr={};ST.cal={};"+PLAY('bike','airbike',"stwFromTpl('threshold','bike').steps",4300))],
  /* The figures of a running workout (ui/play-tiles.js, Ivan 28 Dec): the readings are written by the app's own recorder.
     A plan with a trainer and a strap, the pulse, the big numbers, the choice of tiles and every figure there is; then a free
     ride, its laps, GPS not allowed. The last puts the state back. */
  ['nd-tiles',         nd(PT+PLAY('bike','bike',"stwFromTpl('threshold','bike').steps",1398)+';'+PTREC)],
  ['nd-tiles-hr',      nd("viewSet('ride.page.bike','hr');NAV=[{screen:'srun'}]")],
  ['nd-tiles-big',     nd("viewSet('ride.page.bike','big');NAV=[{screen:'srun'}]")],
  ['nd-ptiles',        nd("viewSet('ride.page.bike','main');NAV=[{screen:'srun'},{screen:'ptiles',params:{k:'bike'}}]")],
  ['nd-pset-run',      nd("NAV=[{screen:'srun'},{screen:'pset',params:{k:'bike'}}]")],
  ['nd-ptiles-all',    nd("NAV=[{screen:'srun'},{screen:'ptiles',params:{k:'bike'}}];NAV.push({screen:'search',params:{id:'ptile'}})")],
  ['nd-tiles-free',    nd(PT+"{const n=Date.now(),t0=n-1500000;ST.settings.sportRun='bike@'+t0+'@0@c:ride:out:'+t0+':::@'+n}"+PTGPS('on')+"NAV=[{screen:'srun'}];"+PTREC)],
  ['nd-tiles-laps',    nd("viewSet('ride.page.ride','laps');NAV=[{screen:'srun'}]")],
  ['nd-tiles-gps',     nd("viewSet('ride.page.ride','main');"+PTGPS('denied')+"NAV=[{screen:'srun'}]")],
  ['nd-ptiles-out',    nd("NAV=[{screen:'srun'},{screen:'ptiles',params:{k:'ride'}}]")],
  ['nd-tiles-end',     nd("ST.settings.sportRun='';TRNREC=null;"+PTGPS('')+"if(window.__pt){ST.cal=window.__pt.cal;ST.thr=window.__pt.thr;ST.settings.tiles=window.__pt.tl}NAV=[{screen:'cready',params:{mode:'bike',k:'ride'}}]")],
  ['nd-pset',          nd("NAV=[{screen:'cready',params:{mode:'bike',k:'ride'}},{screen:'pset',params:{k:'ride'}}]")],
  ['nd-play-end',      nd("ST.settings.sportRun='';if(window.__pl){ST.cal=window.__pl.cal;ST.thr=window.__pl.thr}NAV=[{screen:'cready',params:{mode:'bike',k:'bike',pick:1}}]")],
  /* a day on snow (ui/snow.js); its runs are constructed (test/snow-day.js): the player on a run and on the lift, its list, after Finish, the day, the season */
  ['nd-snow-run',      nd("TRNREC=null;{const n=Date.now(),t0=n-900000;ST.settings.sportRun='snow@'+t0+'@0@c:snowboard:out:'+t0+':::@'+n}"+PTGPS('on')+"NAV=[{screen:'srun'}];"+SNREC)],
  ['nd-snow-lift',     nd(SNOWLIFT)],
  ['nd-snow-list',     nd("viewSet('ride.page.snow','laps');NAV=[{screen:'srun'}]")],
  ['nd-snow-tiles',    nd("viewSet('ride.page.snow','main');NAV=[{screen:'srun'},{screen:'ptiles',params:{k:'snowboard'}}]")],
  ['nd-snow-end',      nd("if(!smoRun()||!smoRun().tp){"+SNOWLIFT+"}{const r=smoRun();r.t1=r.tp;r.tp=0;cardioWrite(r)}NAV=[{screen:'srun'}]")],
  ['nd-snow-day',      nd(""+PTGPS('')+"ST.settings.sportRun='';TRNREC=null;ST.activities=ST.activities.filter(a=>a.id!=='acsn').concat(Object.assign({id:'acsn',type:'snowboard',gtype:'resort_snowboarding',date:today(),t:'10:05',dur:38,hr:131,hrMax:168,elev:565,kcal:400,source:'garmin'},snowOf({key:'resort_snowboarding',start:0,recs:"+SNDAY+"})));NAV=[{screen:'act',params:{id:'acsn'}}]")],
  ['nd-snow-season',   nd("window.__sm=window.__sm||ST.settings.sportModes||'';ST.settings.sportModes='bike,run,-swim,other,snow';"+ndMode('sport.scope','snow')+"NAV=[];TAB='train'")],
  ['nd-snow-off',      nd("ST.activities=ST.activities.filter(a=>a.id!=='acsn');ST.settings.sportModes=window.__sm;NAV=[{screen:'cready',params:{mode:'snow',k:'snowboard',pick:1}}]")],
  /* Breathing with a rhythm (ui/breath.js): the screen that starts it, a session paused five breaths in (it stands
     still, so every pass measures the same picture), and Yoga with its way in. */
  ['nd-breath',        nd("ST.settings.sportRun='';"+ndMode('breath.pat','box')+"NAV=[{screen:'breath'}]")],
  ['nd-breath-run',    nd("ST.settings.sportRun='meditate@'+(Date.now()-86000)+'@0@box-5@'+Date.now();NAV=[{screen:'srun'}]")],
  /* The bar back to a session that runs (ui/workout-bar.js; Ivan, 22 Dec), over Food: folded to the side, with a gym
     workout running too, and alone. Paused, so it stands still; 'nd-slog' ends the session.
     The third item is what is measured: the bar stands outside the page. */
  ['nd-runbar-fold',   nd("window.__dr0=ST.draft;ST.draft=null;ST.settings.sportRun='meditate@'+(Date.now()-86000)+'@0@box-5@'+Date.now();viewSet('bar.fold',1);NAV=[];TAB='food'"),'#wkbar'],
  ['nd-runbar-two',    nd("viewSet('bar.fold',0);{const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));ST.draft.started=Date.now()-1800000}NAV=[];TAB='food'"),'#wkbar'],
  ['nd-runbar',        nd("ST.draft=null;viewSet('bar.fold',0);NAV=[];TAB='food';window.__dr1=1"),'#wkbar'],
  ['nd-slog',          nd("if(window.__dr1){ST.draft=window.__dr0||null;window.__dr1=0}ST.settings.sportRun='';NAV=[{screen:'slog',params:{k:'padel'}}]")],
  ['nd-smhist',        nd("NAV=[{screen:'smhist',params:{k:'snow'}}]")],
  ['nd-smode-search',  nd("NAV=[{screen:'search',params:{id:'smode'}}]")],
  ['nd-sport-yoga',    nd("ST.settings.sportRun='';ST.settings.sportModes='bike,run,-swim,other,padel,meditate,snow,yoga';"+ndMode('sport.scope','yoga')+"NAV=[];TAB='train'")],
  /* the builder over a history of its own, put back by the next one; drawn as opened (SB.was), so no draft is left to be
     asked about at the next start */
  ['nd-cal-step-typed', nd(BUILD_RUN+"NAV=[{screen:'cal',params:{}},{screen:'calEdit',params:{sport:'run'}}];render();SB.steps=stwIds([stwS('warm',10,'pace',60,70),stwR(4,[stwS('work',3,'pace',95,130),stwS('rest',2,'pace',40,77)])]);SB.was=sbPack();SB.e.params.open='1.0';SB.more=1")],
  ['nd-cal-edit-run',  nd(BUILD_RUN+"NAV=[{screen:'cal',params:{}},{screen:'calEdit',params:{sport:'run'}}];render();SB.steps=stwIds([stwS('warm',10,'pace',60,70),stwR(4,[stwS('work',3,'pace',95,130),stwS('rest',2,'pace',40,77)])]);SB.was=sbPack()")],
  /* a ramp, a cadence, sets, a step until the Lap button (Ivan, 25 Dec) */
  ['nd-cal-edit-more', nd(BUILD_RUN+"thrSet('power','bike',235,addDays(today(),-60));NAV=[{screen:'cal',params:{}},{screen:'calEdit',params:{sport:'bike'}}];render();SB.steps=stwIds([{k:'warm',dur:{t:'lap',v:0},tgt:stwZoneTgt('power',1)},stwR(3,[stwR(5,[stwS('work',1,'power',110),stwS('rest',1,'power',50)]),stwS('rest',5,'power',50)]),{k:'work',dur:{t:'time',v:600},tgt:{m:'power',lo:60,hi:100,ramp:'up'},cad:{lo:90,hi:95}},{k:'cool',dur:{t:'time',v:600},tgt:{m:'power',lo:40,hi:65,ramp:'down'}}]);SB.was=sbPack()")],
  ['nd-cal-step-more', nd(BUILD_RUN+"thrSet('power','bike',235,addDays(today(),-60));NAV=[{screen:'cal',params:{}},{screen:'calEdit',params:{sport:'bike'}}];render();SB.steps=stwIds([{k:'warm',dur:{t:'lap',v:0},tgt:stwZoneTgt('power',1)},stwR(3,[stwR(5,[stwS('work',1,'power',110),stwS('rest',1,'power',50)]),stwS('rest',5,'power',50)]),{k:'work',dur:{t:'time',v:600},tgt:{m:'power',lo:60,hi:100,ramp:'up'},cad:{lo:90,hi:95}},{k:'cool',dur:{t:'time',v:600},tgt:{m:'power',lo:40,hi:65,ramp:'down'}}]);SB.was=sbPack();SB.e.params.open='2';SB.more=1")],
  ['nd-cal-step-lap',  nd(BUILD_RUN+"thrSet('power','bike',235,addDays(today(),-60));NAV=[{screen:'cal',params:{}},{screen:'calEdit',params:{sport:'bike'}}];render();SB.steps=stwIds([{k:'warm',dur:{t:'lap',v:0},tgt:stwZoneTgt('power',1)},stwR(3,[stwR(5,[stwS('work',1,'power',110),stwS('rest',1,'power',50)]),stwS('rest',5,'power',50)]),{k:'work',dur:{t:'time',v:600},tgt:{m:'power',lo:60,hi:100,ramp:'up'},cad:{lo:90,hi:95}},{k:'cool',dur:{t:'time',v:600},tgt:{m:'power',lo:40,hi:65,ramp:'down'}}]);SB.was=sbPack();SB.e.params.open='0';SB.more=1")],
  ['nd-sport-reset',   nd("if(window.__thr0){ST.thr=window.__thr0;window.__thr0=null;ST.cal={}}if(window.__acts0)ST.activities=window.__acts0;window.__acts0=null;ST.mind=[];ST.settings.sportModes='';"+
                          ndMode('sport.scope','gym')+ndMode('stats.scope','all')+ndMode('sport.season','')+"NAV=[];TAB='train'")],
  /* The cycle (🌸). The 13 most recent period starts of the made-up Period Calendar
     backup (test/fixtures/made/period-calendar.pc), every gap kept and
     the whole run moved 215 days later so the last start falls just before the
     lints' clocks (5 and 7 Dec) instead of being 7 months stale. The intimate store
     lives beside ST, so the last entry switches tracking off and puts the lifter's
     sex back: the screens that follow on the next pass draw as before. */
  ['nd-cycle',         nd(CED_OFF+CYCLE_ON+"NAV=[{screen:'cycle'}]")],
  ['nd-cycle-health',  nd(CYCLE_ON+"NAV=[];TAB='health'")],
  ['nd-cycle-more',    nd(CYCLE_ON+"NAV=[];TAB='me'")],
  ['nd-cycle-off',     nd("setCycle(false);if(window.__sex0!==undefined)ST.profile.sex=window.__sex0;NAV=[{screen:'cycle'}]")],
  /* when to see a doctor (ui/screen-doctor.js): with the two calls, and in a country whose numbers are not known */
  ['nd-doctor',        docAt('NO')],
  ['nd-doctor-local',  docAt('US')],
];
/* The language sweeps draw them too (after everything else in their list). */
LANG_SCREENS.push(...ND_SCREENS);
/* The first run (ui/screen-onboard-start.js, Ivan's A2 of 22 Dec). The fixture's lifter has a plan and would never be
   shown it, so each place is drawn as if onboardStep() said "start" (the last ones: the empty workout and the end of the
   first workout, over a history with nothing in it). The state is a first run's for as long as the place is the one
   open: every draw of it, a background redraw and the way back to it too, not only the first — else a redraw would show
   the lifter's own app and read as a jump. Between draws, on a screen opened over it, and once another place is opened
   (it brings its own NAV), everything is the lifter's again. A new workout opens at its top (LOGY, as beginEmpty does). */
const FR_HOLD=(set,after)=>"(function(){var r0=render,own=NAV,n=NAV.length;render=function(){"+
  "if(NAV!==own){render=r0;return r0.apply(this,arguments)}if(NAV.length!==n)return r0.apply(this,arguments);"+
  "var o=onboardStep,st=ST,a=ST.onboard.at,f=ST.onboard.first,s=ST.sessions;"+set+
  "try{r0.apply(this,arguments)}finally{onboardStep=o;st.onboard.at=a;st.onboard.first=f;st.sessions=s;"+(after||'')+"}}})()";
const FR=(at,more,after)=>"NAV=[];ST.draft=null;"+FR_HOLD("onboardStep=function(){return 'start'};ST.onboard.at='"+at+"';"+(more||''),after);
const FR_APP=(nav,more,after)=>"ST.draft=null;NAV="+nav+";"+FR_HOLD(more||'',after);
/* Sending a program (ui/program-send.js): what came, a folder and a program, the card in a thread, the page behind a
   link, and the sheet that asks who to. The network is not asked: what it would answer is put where it lands. */
const SHR_D="(function(){const m=ST.mesos[0],p={v:1,folder:null,programs:[Object.assign({},sharePackOf('plan',m.id).programs[0],{note:'3 × 5'})]};"+
  "SHARED.s1={id:'s1',from:{handle:'olena',name:'Olena'},pack:p};SHARED.s2={id:'s2',from:{handle:'olena',name:'Olena'},pack:{v:1,folder:{name:'2027',color:'blue',icon:'flame'},programs:[p.programs[0],Object.assign({},p.programs[0],{name:'2028'})]}}})();";
const SHR_CARD="[{id:'a',mine:false,body:'x',at:n-90000,share:Object.assign({id:'s1'},shareMeta(SHARED.s1.pack))},{id:'b',mine:true,body:'y',at:n-60000,share:Object.assign({id:'s2'},shareMeta(SHARED.s2.pack))}]";
const SHR_SCREENS=[
  ['shared',       SHR_D+"NAV=[{screen:'shared',params:{id:'s1'}}]"],
  ['shared folder',SHR_D+"NAV=[{screen:'shared',params:{id:'s2'}}]"],
  ['shared gone',  "SHARED.s0={gone:true};NAV=[{screen:'shared',params:{id:'s0'}}]"],
  ['chat program', SHR_D+"{const n=Date.now();CHAT={id:'x',handle:'olena',data:{with:{name:'Olena',handle:'olena'},messages:"+SHR_CARD+"}}};NAV=[{screen:'crew'},{screen:'chat'}]"],
];
/* `step` leads the sheet to the one of its states wanted. */
const SHR_SHEET=step=>"(function(){const L=psLoad;psLoad=function(){};progSendSheet('plan',ST.mesos[0].id);psLoad=L;PSEND.who=[{handle:'olena',name:'Olena'},{handle:'taras_k',name:'Taras'}];"+
  "PSEND.links=[{id:'k1',token:'0'.repeat(32),meta:shareMeta(sharePackOf('plan',ST.mesos[0].id))}];PSEND.sent={taras_k:1};"+step+"})";
const SHR_SHEETS=[['send program',SHR_SHEET('psDraw()')],['send link',SHR_SHEET("psLink('k1')")],['send links',SHR_SHEET('psLinks()')],
  ['send link off',SHR_SHEET("psOffAsk('k1')")],['send ask',SHR_SHEET("PSEND.mine=false;ST.mesos[0].orig='file';psAsk(0);ST.mesos[0].orig='own'")]];
SCREENS.push(...SHR_SCREENS);SHEETS.push(...SHR_SHEETS);
const FR_SCREENS=[
  ['fr-sports',   FR('sports',"viewSet('start.sports','gym,run');","viewSet('start.sports','');")],
  ['fr-main',     FR('main',"viewSet('start.sports','run,gym,bike');","viewSet('start.sports','');")],
  ['fr-from',     FR('from')],
  ['fr-start',    FR('welcome',"viewSet('start.place','gym');viewSet('start.prog','fb3');viewSet('start.min',75);")],
  ['fr-start-low',FR('welcome',"viewSet('start.place','gym');viewSet('start.prog','ppl6');viewSet('start.per_ppl6',4);viewSet('start.min',90);")],
  ['fr-start-home',FR('welcome',"viewSet('start.place','home');","viewSet('start.place','gym');")],
  ['fr-goal',     FR('goal')],
  ['fr-days',     FR('days')],
  ['fr-place',    FR('place')],
  ['fr-exact',    FR('exact')],
  ['fr-own',      FR_APP("[{screen:'progImport',params:{}}]","onboardStep=function(){return 'start'};")],
  ['fr-import',   FR('import')],
  ['fr-auth',     FR('auth')],
  ['fr-tune',     FR('tune')],
  ['fr-food',     FR('food')],
  ['fr-foodbody', FR('foodbody')],
  ['fr-blank',    FR_APP("[{screen:'log'}];LOGY=0","ST.onboard.first=true;ST.sessions=[];ST.draft={id:'fr',date:today(),started:Date.now(),mesoId:null,week:0,dayIdx:0,fb:{},dayName:t('train.emptyTitle',{date:fmtD(today())}),title:{empty:true},entries:[],plan:planSnapshot([]),rest:null,restOwn:true,fin:{}};","ST.draft=null;")],
  ['fr-done',     FR_APP("[{screen:'fsdone',params:{id:ST.sessions[ST.sessions.length-1].id}}]")],
  ['fr-done-auth',FR_APP("[{screen:'fsauth',params:{id:ST.sessions[ST.sessions.length-1].id}}]")],
];
LANG_SCREENS.push(...FR_SCREENS);
module.exports={SAY_SEED,SAY_HEAR,SAY_ASK,SAY_CAM,SAY_SCAN,SAY_PHOTO,SFC_SEED,SFC_REL,SFC_RELOFF,SFC_END,SHR_SCREENS,TR_SCREENS,GY_SCREENS,GY_OFF,FR_SCREENS,PRIO_SEED,PK_SEED,PK_DONE,PK_HARD,SCREENS,SHEETS,LANG_SCREENS,LANG_SHEETS,UK_ALLOWED,UK_KNOWN_SET,ND_SCREENS};
