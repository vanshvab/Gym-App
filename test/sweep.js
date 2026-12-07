/* OVERHUMAN — every screen and sheet the language sweeps draw
   Shared by test/ui-en.test.js (no Ukrainian left in English) and
   test/ui-uk.test.js (no English interface words left in Ukrainian), so both
   languages are checked over one list. Not a test file: it has no tests of
   its own and the runner skips it. Add a screen or a sheet here and both
   sweeps draw it. */
/* Every screen the app can draw, reached the way the app reaches it. */
const SCREENS=[
  ['training',   "TAB='train';NAV=[]"],
  ['food',       "TAB='food';NAV=[]"],
  ['crew',       "TAB='crew';NAV=[]"],
  ['progress',   "TAB='prog';NAV=[]"],
  ['profile',    "TAB='me';NAV=[]"],
  ['library',    "NAV=[{screen:'lib',params:{}}]"],
  ['how',        "NAV=[{screen:'how',params:{}}]"],
  /* My programs: the list with a folder in it, and the folder's name screen. */
  ['my programs', "if(!planFolders().length){const x=programMeso('fb3',null,3);x.active=false;ST.mesos.push(x);const f=planFolderAdd('2027',{color:'blue',icon:'flame'});planFolderAdd('2028');planMove(ST.mesos[0],f);planLookSet(ST.mesos[0],{color:'pink',icon:'star'});}NAV=[{screen:'plans',params:{}}]"],
  ['folder name', "NAV=[{screen:'planFolder',params:{}}]"],
  ['add existing programs', "if(!planFolders().length){const x=programMeso('fb3',null,3);x.active=false;ST.mesos.push(x);const f=planFolderAdd('2027',{color:'blue',icon:'flame'});planFolderAdd('2028');planMove(ST.mesos[0],f);planLookSet(ST.mesos[0],{color:'pink',icon:'star'});}NAV=[{screen:'planPick',params:{folder:planFolders()[1].id,fresh:true}}]"],
  ['program look', "NAV=[{screen:'planLook',params:{id:ST.mesos[0].id}}]"],
  ['exercises',  "NAV=[{screen:'exList',params:{}}]"],
  ['exercise',   "NAV=[{screen:'ex',params:{id:'s_bench_press'}}]"],
  ['activities', "NAV=[{screen:'acts',params:{}}]"],
  ['my day',     "ST.profile.day={wk:{wake:450,meals:[480,780,1110,1260],sleep:1380},we:{wake:540,meals:[600,840,1200],sleep:1440},train:{days:[0,2,4],at:1080},at:1};NAV=[{screen:'day',params:{}}]"],
  ['body',       "NAV=[{screen:'body',params:{}}]"],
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
  /* openBuilder() takes a plan to start from now, not a mode: the RP choice
     moved to its own screen. Passing 'rp' here threw, which is this test
     being out of date rather than the app being broken. */
  ['builder',    "openBuilder();NAV=[{screen:'mesoNew',params:{}}]"],
  ['run',        "startPlan&&startPlan();NAV=[{screen:'run',params:{}}]"],
  /* The end of a session: the note, the duration and the four daily
     questions. It needs a day open to draw anything, hence beginDay. */
  ['finish',     "beginDay(ST.mesos[0],0,mesoWeek(ST.mesos[0]));NAV=[{screen:'finish',params:{}}]"]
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
const SHEETS=[
  ['activity',       'actSheet'],
  ['sign in',        'authSheet'],
  ['check-in',       'checkInSheet'],
  ['enter code',     'codeSheet'],
  ['coverage',       'coverageSheet'],
  ['delete account', 'eraseAsk'],
  ['goals',          'goalsSheet'],
  ['import files',   'importFilesSheet'],
  ['import',         'importSheet'],
  ['new food',       'newFoodSheet'],
  ['partial days',   'partialDaysSheet'],
  ['label camera',   'scanSheet', "'label'"],
  ['profile',        'profileSheet'],
  ['quick add',      'quickAddSheet'],
  ['scan',           'scanSheet'],
  ['stimulus',       'stimSheet'],
  ['undo import',    'undoImportSheet'],
  ['discard draft',  'mbDiscardSheet'],
  ['gym and body',   'gymSheet'],
  ['workout open',   'planDraftFirst']
];

/* Screens only the two LANGUAGE sweeps draw (test/ui-en.test.js and
   test/ui-uk.test.js): the ones reached through a function rather than a bare
   route, and the ones that came after the sweeps were written. The accessibility
   lint has its own list and does not read this one, so adding a screen here
   cannot turn its baseline red. The audit of 6–7 December found decimal points,
   hyphens and two-digit years on exactly these: the logger, the portion, the
   phase, the strategy, the activity heat map. */
const LANG_SCREENS=[
  ['logger',        "NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))"],
  ['portion: base food', "NAV=[];openPortion(FOOD_BASE[20])"],
  ['portion: own food',  "NAV=[];openPortion({name:'Fjordland · Proteinbowl',per:{kcal:153,p:10,c:17,f:4.4},units:[{n:'порція',g:400}],nut:{fiber:2.8,sugars:5.1,sat:0.7,sodium:308}})"],
  ['phase',         "NAV=[];phaseSheet()"],
  ['strategy',      "NAV=[{screen:'strategy',params:{}}]"],
  ['own supplement',"NAV=[];suppOwn()"],
  ['stats',         "NAV=[{screen:'stats',params:{}}];if(typeof STATS_UI!=='undefined'){STATS_UI.ws=null;STATS_UI.day=null;STATS_UI.zero=false}"],
  ['weekly',        "NAV=[{screen:'weekly',params:{}}]"],
  ['weekly archive',"NAV=[{screen:'weeklyArchive',params:{}}]"],
  ['history',       "NAV=[{screen:'history',params:{}}]"],
  ['learn',         "NAV=[{screen:'learn',params:{}}]"],
  ['day',           "NAV=[{screen:'day',params:{}}]"],
  ['plan',          "NAV=[{screen:'mesoEdit',params:{id:ST.mesos.find(m=>m.active).id}}]"],
  ['swap',          "NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));NAV=[{screen:'swap',params:{ei:0}}]"],
  ['new exercise',  "NAV=[];newExSheet({})"],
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
  ['plan: move',    "if(!planFolders().length){const x=programMeso('fb3',null,3);x.active=false;ST.mesos.push(x);const f=planFolderAdd('2027',{color:'blue',icon:'flame'});planFolderAdd('2028');planMove(ST.mesos[0],f);planLookSet(ST.mesos[0],{color:'pink',icon:'star'});}planMoveSheet(ST.mesos[0].id)"],
  ['plan: add',     "if(!planFolders().length){const x=programMeso('fb3',null,3);x.active=false;ST.mesos.push(x);const f=planFolderAdd('2027',{color:'blue',icon:'flame'});planFolderAdd('2028');planMove(ST.mesos[0],f);planLookSet(ST.mesos[0],{color:'pink',icon:'star'});}planAddSheet(planFolders()[0].id)"],
  ['plan: sort',    "planSortSheet()"],
  ['plan: folder',  "if(!planFolders().length){const x=programMeso('fb3',null,3);x.active=false;ST.mesos.push(x);const f=planFolderAdd('2027',{color:'blue',icon:'flame'});planFolderAdd('2028');planMove(ST.mesos[0],f);planLookSet(ST.mesos[0],{color:'pink',icon:'star'});}planFolderSheet(planFolders()[0].id)"],
  ['plan: switch',  "planSwitch({off:planOffOf(ST.mesos[0]),go:function(){}})"],
  ['plan: one-off', "planSwitch({off:planOffOf(ST.mesos[0]),go:function(){}});planOffSheet()"],
  ['plan: return',  "planReturnSheet(ST.mesos[0].id,{kind:'restart',gap:20,week:4,canRepeat:true})"],
  ['account',  "CL().token='t';CL().user={handle:'ivan',name:'Ivan'};editAccount()"],
  ['superset', "ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));ssSheet(0)"],
  ['odd set',  "ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));ST.draft.entries[0].sets[0].w=900;oddSheet(0,0)"],
];

module.exports={SCREENS,SHEETS,LANG_SCREENS,LANG_SHEETS};
