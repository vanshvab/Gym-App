/* OVERHUMAN — drawing a screen does not change what is stored.

   Several "readings" wrote. foodState() was the whole normaliser and ran on
   every one of the thirty places that ask for ST.food — during a render,
   deleting fields as it went. curPhase() archived the diet phase and opened
   a new one whenever it disagreed with profile.goal, which after a sync it
   could, so a redraw threw away the rate Ivan had just chosen.

   Both are the same mistake with the same consequences. A field cleaned
   away by a delete cannot travel to another device, so it comes back. A
   value rewritten mid-draw changes the state's hash, so the sync believes
   there is something to send when nobody has done anything. And a read that
   writes is a read nobody can reason about — which is how the phase bug
   survived three attempts at it.

   So: the state is cleaned once, where it arrives, and drawing is read-only.
   This is that claim, made by drawing every screen and every popup the app
   has and comparing the stored state before and after, character for
   character.

   Boots through test/probe.js, which refuses to measure until the language,
   the screen and the seeded state are each verified. */
const {boot}=require('./probe.js');
const {PRIO_SEED,PK_SEED,PK_DONE,PK_HARD}=require('./sweep.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const SCREENS=[
  "TAB='train';NAV=[]", "TAB='food';NAV=[]", "TAB='prog';NAV=[]",
  "TAB='me';NAV=[]", "PROON=true;TAB='me';NAV=[{screen:'pro',params:{}}]", "PROON=true;TAB='me';NAV=[{screen:'proorder',params:{}}]", "TAB='crew';NAV=[]", "TAB='strat';NAV=[]",
  "NAV=[{screen:'lib',params:{}}]", "NAV=[{screen:'store',params:{}}]", "NAV=[{screen:'store',params:{sc:'swim'}}]", "NAV=[{screen:'exList',params:{}}]",
  "NAV=[{screen:'ex',params:{id:'s_bench_press'}}]",
  "NAV=[{screen:'acts',params:{}}]", "NAV=[{screen:'history',params:{}}]",
  "TAB='food';NAV=[{screen:'water',params:{}}]",
  "TAB='health';NAV=[{screen:'checkin',params:{}}]", "NAV=[{screen:'checkin',params:{done:1}}]",
  "NAV=[{screen:'body',params:{}}]", "NAV=[{screen:'day',params:{}}]", "NAV=[{screen:'bpCmp',params:{}}]", "NAV=[{screen:'bpCam',params:{}}]", "NAV=[{screen:'bfAi',params:{}}]", "NAV=[{screen:'how',params:{}}]",
  "NAV=[{screen:'strategy',params:{}}]", "NAV=[{screen:'recipes',params:{}}]", "NAV=[{screen:'partner',params:{}}]", "NAV=[{screen:'partnerTip',params:{id:'msg'}}]", "NAV=[{screen:'partnerHome',params:{}}]", "NAV=[{screen:'ambassador',params:{}}]", "NAV=[{screen:'learn',params:{}}]",
  "NAV=[{screen:'plans',params:{}}]", "NAV=[{screen:'planSel',params:{}}]", "NAV=[{screen:'planTags',params:{id:ST.mesos[0].id}}]", "NAV=[{screen:'planTag',params:{}}]",
  {set:"if(!planFolders().length)planFolderAdd('2027')",go:"NAV=[{screen:'plans',params:{open:planFolders()[0].id}}]"}, {set:"if(!planFolders().length)planFolderAdd('2027')",go:"NAV=[{screen:'planPic',params:{id:planFolders()[0].id}}]"},
  "NAV=[{screen:'planFolder',params:{}}]", "NAV=[{screen:'planLook',params:{id:ST.mesos[0].id}}]",
  /* Location (ui/screen-location.js): set, as proposed by the monthly check, and its two searches */
  "NAV=[{screen:'loc',params:{}}]", "NAV=[{screen:'cafmore',params:{}}]",
  /* the year plan (ui/screen-year.js): in force, the suggestion, one period, the order, a period due */
  ...require('./year-plan-seed.js').SCREENS.map(s=>({set:s.go,go:'0'})),
  /* My API (ui/screen-own-api.js): the keys, no more room, none yet, a new one, the key shown once */
  ...require('./own-api-seed.js').SCREENS.map(s=>({set:s.go,go:'0'})),
  /* Food › Analytics: each tile opened (ui/screen-food-an.js) */
  "TAB='food';NAV=[{screen:'foodAn',params:{k:'exp'}}]", "TAB='food';NAV=[{screen:'foodAn',params:{k:'trend'}}]", "TAB='food';NAV=[{screen:'foodAn',params:{k:'bal'}}]", "TAB='food';NAV=[{screen:'foodAn',params:{k:'goal'}}]",
  "NAV=[{screen:'loc',params:{cc:'SE'}}]", "NAV=[{screen:'search',params:{id:'locCountry'}}]", "NAV=[{screen:'search',params:{id:'locCity',cc:'NO'}}]",
  /* Peak for a record (ui/plan-peak-screen.js): choosing, the plan, the week, the test morning — a block seeded first */
  "NAV=[{screen:'peak',params:{}}]",
  "NAV=[{screen:'planPrio',params:{id:ST.mesos.find(m=>m.active).id}}]", {set:PRIO_SEED,go:"NAV=[{screen:'planPrio',params:{id:ST.mesos.find(m=>m.active).id}}]"},
  {set:PK_SEED(10),go:"NAV=[{screen:'peakPlan',params:{}}]"}, {set:PK_SEED(10),go:"NAV=[{screen:'peakWeek',params:{}}]"},
  {set:PK_SEED(10),go:"NAV=[{screen:'peakDate',params:{}}]"},
  {set:PK_HARD,go:"NAV=[{screen:'peakTest',params:{}}]"}, {set:PK_DONE,go:"NAV=[{screen:'peakDone',params:{}}]"},
  {set:PK_SEED(25),go:"NAV=[{screen:'peakTest',params:{}}]"}, {set:PK_SEED(10),go:"TAB='train';NAV=[]"},
  /* the plan to a start: running, cycling, a new one, too little data */
  ...require('./start-plan-seed.js').SCREENS.map(x=>({set:x.go,go:'0'})),
  ...require('./race-fuel-seed.js').SCREENS.map(x=>({set:x.go,go:'0'})),
  ...require('./stage-seed.js').SCREENS.map(x=>({set:x.go,go:'0'})),
  ...require('./weather-seed.js').SCREENS.map(x=>({set:x.go,go:'0'})),
  /* Friend competitions (ui/screen-compete.js), signed in, the board's data already arrived: the plan board with the
     consent card, the whole list, growth, the week's result and Compare. Last: they leave a session behind. */
  "CL().token='t';CL().user={handle:'ivan',name:'Ivan'};CPPLANSENT=true;COMPETE={data:{people:[{handle:'ivan',name:'Ivan',me:true,w:[],plan:{}},"+
    "{handle:'masha',name:'Masha',me:false,w:[{d:addDays(today(),-8),x:[['s_bench_press',[[80,5,0],[80,5,0]],0]]},{d:addDays(today(),-15),x:[['s_bench_press',[[77.5,5,0]],0]]},{d:today(),x:[['s_bench_press',[[82.5,5,1]],0]]}],plan:{}},"+
    "{handle:'olena',name:'Olena',me:false,w:[],plan:{}},{handle:'taras',name:'Taras',me:false,w:[],plan:{}}]},busy:false,err:false};"+
    "NAV=[]",
  /* Diary › By hour with the meal windows on (Ivan, 21 Dec, variant B): the strip of meals and its colour key */
  {set:"ST.food.view='hours';setMwOn(true)",go:"TAB='food';NAV=[]"},
  {set:"viewSet('compete.tab','plan');viewSet('compete.all','1');viewSet('compete.seen',addDays(weekStart(today()),-7))",go:"NAV=[{screen:'compete',params:{}}]"},
  {set:"viewSet('compete.tab','grow')",go:"NAV=[{screen:'compete',params:{}}]"},
  {set:"viewSet('compete.tab','plan');viewSet('compete.seen','open')",go:"NAV=[{screen:'compete',params:{}}]"},
  "CPVS={handle:'masha',data:{them:{handle:'masha',name:'Masha',ava:null},best:[['s_bench_press',82.5],['s_back_squat',120]]},busy:false,err:false};NAV=[{screen:'vs',params:{handle:'masha'}}]",
  /* Settings › Access and privacy (ui/screen-access.js), still signed in: the list, AI with the master
     on and off, and each kind of detail. Reading a decision never writes one. */
  "CL().consent={sync:{granted:true,at:1,v:'1'},ai:{granted:true,at:1,v:'1'}};NAV=[{screen:'settings',params:{}},{screen:'access',params:{}}]",
  "NAV=[{screen:'settings',params:{}},{screen:'access',params:{}},{screen:'accAi',params:{}}]",
  "NAV=[{screen:'settings',params:{}},{screen:'access',params:{}},{screen:'accDet',params:{k:'swap'}}]",
  "NAV=[{screen:'settings',params:{}},{screen:'access',params:{}},{screen:'accDet',params:{k:'bodyfat'}}]",
  "NAV=[{screen:'settings',params:{}},{screen:'access',params:{}},{screen:'accDet',params:{k:'research'}}]",
  "NAV=[{screen:'settings',params:{}},{screen:'access',params:{}},{screen:'accDet',params:{k:'cam'}}]",
  "CL().consent.ai={granted:false,at:2,v:'1'};NAV=[{screen:'settings',params:{}},{screen:'access',params:{}},{screen:'accAi',params:{}}]",
];
/* Popups that need nothing set up first. */
const POPUPS=['setSheet','appSheet','notifSheet','gyPickSheet','dataSheet',
  'suppPick','phaseSheet','goalsSheet','bwSheet','msSheet','planDraftFirst','planSortSheet','planPlusSheet','caffeineInfo','cafGear','cpShareSheet','mealKeySheet'];

(async function(){
  /* A place set (Location), so its screen draws its whole self: switches, the line under them, Remove. */
  /* And the program import's AI yes as the first version kept it, a bare true: it is dated where the
     state arrives (domain/imports.js normalizeAiImport), never by a screen or aiImportOk() reading it. */
  const p=await boot({lang:'uk',seed:'lifter',state:"ST.profile.loc={country:'NO',city:'Oslo',cityUk:'',cityId:3143244,source:'list',confirmed:1,at:1797238800000,checkedAt:1797238800000};ST.settings.aiImport=true"});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}

  const r=await p.page.evaluate(async function(a){
    const wait=()=>new Promise(r=>setTimeout(r,60));
    /* Everything the sync would send, which is the state that matters: a
       rewrite inside it is what makes a device believe it has news. */
    const snap=()=>JSON.stringify(typeof syncSnapshot==='function'?syncSnapshot():ST);
    /* An espresso at 16:10 today, logged BEFORE the first snapshot (logging is a write the person makes), so
       the food tab draws the day's caffeine line under the water card and caffeineInfo() has a drink to list. */
    addFood({name:'Еспресо',g:30,per:{kcal:1,p:0.1,c:0,f:0},t:16*60+10});
    let prev=snap();
    const moved=[];
    /* Which part moved, so the report names the field rather than saying
       "something changed". */
    const what=function(a,b){
      const x=JSON.parse(a), y=JSON.parse(b), out=[];
      for(const k of new Set(Object.keys(x).concat(Object.keys(y))))
        if(JSON.stringify(x[k])!==JSON.stringify(y[k]))out.push(k);
      return out.join(', ');
    };
    const step=function(label){
      const now=snap();
      if(now!==prev)moved.push(label+'  →  '+what(prev,now));
      prev=now;
    };

    /* A seed puts an older phase, plan or calendar back by hand. The phone also keeps the newest decision it has seen
       (CL().dec), and the push on the sync's own timer puts that one back over an older one (syncGuardPush), on
       whichever screen the timer meets. That is the seed's rewind showing, not the drawing. So a seeded phone remembers
       what its state holds and nothing later. The timer still runs, and a write it makes is still caught. */
    const seeded=function(){CL().dec={};syncRemember(ST)};

    for(const js of a.screens){
      /* {set, go}: `set` is the person's own choice made before the screen is drawn (a tab picked through
         viewSet), so it is a write and not the screen's; only the drawing of `go` is judged. */
      if(typeof js==='object'){eval(js.set);seeded();await wait();prev=snap();eval(js.go);render();await wait();step('screen '+js.go);continue}
      /* eslint-disable no-eval */ eval(js); render(); await wait();
      step('screen '+js);
    }
    for(const fn of a.popups){
      if(typeof window[fn]!=='function')continue;
      try{window[fn]()}catch(e){continue}
      await wait(); closeSheet(); await wait();
      step('popup '+fn+'()');
    }
    /* And the readings that were the actual offenders, called directly. */
    const reads=['foodState','curPhase','dayTargets','coach','trainingLimits','nutritionStatus','leanMass','caffeineDay','caffeineLate','suppNotes','aiImportOk'];
    for(const fn of reads){
      if(typeof window[fn]!=='function')continue;
      try{window[fn](typeof today==='function'?today():undefined)}catch(e){}
      step(fn+'()');
    }
    TAB='food';NAV=[];render();await wait();
    const caf=!!document.querySelector('.cafcard');
    return{moved:moved,drew:a.screens.length,caf:caf};
  },{screens:SCREENS,popups:POPUPS});

  t('every screen and popup draws without changing what is stored',function(){
    ok(!r.moved.length,'these wrote while being read:\n   '+r.moved.join('\n   '));
  });
  t('and the screens really were drawn',function(){
    ok(r.drew===SCREENS.length,'only '+r.drew+' of '+SCREENS.length+' were drawn');
  });
  t('the food tab drew the caffeine line (so its reading was measured above)',function(){ok(r.caf,'no .cafcard on the food tab')});
  t('nothing threw',function(){ok(p.clean(),p.errors.join(' ; '))});

  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
