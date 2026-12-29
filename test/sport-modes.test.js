/* OVERHUMAN — the person's own Sport modes and Meditation (domain/sport-modes.js; Ivan, 21 Dec:
   «щоб щось можна ховати, щось можна додавати», «біг, плавання, велосипед, має бути по дефолту»,
   «додав би медитацію»).

   The data: test/fixtures/made/garmin.json, a Garmin history as the import stores it.
   The expected numbers were counted from the file with a separate script (python, by gtype and date),
   not read off this code:
     · snow (resort/backcountry skiing and snowboarding): 49 activities; 8 hikes; 2 walks
     · the snow days fall in June–August, so the seasons read as the south's calendar years:
         2024: 17 activities on 16 days, 2863.8 min, climb 53 601 m, longest day 2024-08-18 (309 min, two outings), max HR 203
         2025: 32 activities on 28 days, 5953.8 min, climb 106 953 m, longest day 2025-06-29 (480.1 min, two outings), max HR 157
     node test/sport-modes.test.js                                                                   */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/sport-map.js','domain/sport-modes.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/coach.js','domain/swap.js','domain/recovery.js',
  'domain/week-flow.js','domain/soreness.js','domain/thresholds.js','domain/train-load.js','domain/cardio-rest.js',
  'domain/deload.js','domain/learn.js','domain/learn-obs.js','domain/muscle-rest.js','domain/day-ready.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['uk-UA']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},
    api:async()=>null,signedIn:()=>false,toast(){}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
function is(got,want,label){if(JSON.stringify(got)!==JSON.stringify(want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}

const A=boot();
const REAL=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','made','garmin.json'),'utf8'));
const fresh=(acts,extra)=>{A.ST=A.blank();A.ST.sessions=[];A.ST.mesos=[];A.ST.activities=JSON.parse(JSON.stringify(acts||[]));Object.assign(A.ST,extra||{});return A.ST};

t('a new person starts with Gym, Run, Swim, Bike — nothing else, nothing written',()=>{
  const st=fresh([]);
  is(A.smoShown(),['gym','run','swim','bike']);
  ok(!('sportModes' in st.settings),'the read wrote the setting');
});
t('someone with data keeps the five modes the app always showed, plus every mode their activities belong to, in the order they first appear',()=>{
  fresh(REAL.acts);
  is(A.smoShown(),['gym','bike','run','swim','hike','walk','snow','other']);   // hike, walk, snow: the order they first appear in the file (counted in python)
});
t('Other is always the last on the right and does not move (25 Dec), also with an order stored before and with a sport added after it',()=>{
  fresh([]);A.ST.settings.sportModes='run,other,padel';
  is(A.smoShown(),['gym','run','padel','other']); is(A.ST.settings.sportModes,'run,other,padel','the read wrote');
  A.smoAdd('yoga'); is(A.smoShown(),['gym','run','padel','yoga','other']);
  is(A.smoMove(3,0),false); A.smoMove(0,3); is(A.smoShown(),['gym','padel','yoga','run','other']);
});
t('the activities land in their modes, counted by hand from the file',()=>{
  fresh(REAL.acts);
  is(A.smoActs('snow').length,49,'snow');
  is(A.smoActs('hike').length,8,'hike');
  is(A.smoActs('walk').length,2,'walk');
  is(A.smoActs('bike').length,A.sportActs(A.ST.activities,'bike').length,'a ride stays a ride');
});
t('a mode that is not added gives its activities back to Other, none lost',()=>{
  fresh(REAL.acts);A.smoWrite([{k:'run',on:true},{k:'other',on:true}]);
  is(A.smoActs('snow').length,0);
  const other=A.REAL_OTHER=A.smoActs('other').length;
  is(other,A.sportActs(A.ST.activities,'other').length,'Other holds every non-run/ride/swim activity again');
});
t('hide, add back, move: one stored value, Gym never in it',()=>{
  fresh([]);
  A.smoAdd('padel'); is(A.ST.settings.sportModes,'run,swim,bike,padel');
  A.smoFlip('swim'); is(A.ST.settings.sportModes,'run,-swim,bike,padel');
  is(A.smoShown(),['gym','run','bike','padel'],'a hidden mode leaves the switch');
  A.smoAdd('swim'); is(A.ST.settings.sportModes,'run,swim,bike,padel','added back where it was');
  A.smoMove(3,0); is(A.ST.settings.sportModes,'padel,run,swim,bike');
  ok(!A.smoAdd('gym'),'Gym is not added — it is always first');
  is(A.smoParse('gym,run,run,nonsense,-bike'),[{k:'run',on:true},{k:'bike',on:false}]);
});
t('every mode hidden stays an answer (not the defaults again)',()=>{
  fresh([]);['run','swim','bike'].forEach(k=>A.smoFlip(k));
  is(A.smoShown(),['gym']);
});
t('a hidden mode keeps its workouts: they are still there, only the card goes',()=>{
  fresh(REAL.acts);A.smoWrite(A.smoList());A.smoFlip('snow');
  is(A.smoActs('snow').length,49);
  ok(A.smoShown().indexOf('snow')<0);
});
t('ski seasons of the snow days, hemisphere read from the months',()=>{
  fresh(REAL.acts);
  const list=A.smoActs('snow');
  ok(A.smoSouth(list),'snow in June–August reads as the south');
  const s=A.smoSeasons(list,true,a=>+a.load||0);
  is(s.map(x=>x.id),['2025','2024']);
  is([s[1].n,s[1].nDays,Math.round(s[1].dur*10)/10,s[1].elev,s[1].hrMax,s[1].longest.date,s[1].longest.dur],[17,16,2863.8,53601,203,'2024-08-18',309]);
  is([s[0].n,s[0].nDays,Math.round(s[0].dur*10)/10,s[0].elev,s[0].hrMax,s[0].longest.date,s[0].longest.dur],[32,28,5953.8,106953,157,'2025-06-29',480.1]);
});
t('the north\'s season runs July to June and is named 2024/25',()=>{
  is(A.smoSeason('2025-01-09',false).id,'2024/25');
  is(A.smoSeason('2025-07-01',false).id,'2025/26');
  is(A.smoSeason('2025-06-30',false).id,'2024/25');
  is(A.smoSeason('2025-06-30',true).id,'2025');
});
t('Stop finds the watch activity that overlaps the session; a hand-logged one never stands in',()=>{
  const a=REAL.acts.find(x=>x.gtype==='resort_snowboarding'&&x.date==='2025-06-20'&&x.dur>200);
  fresh([a]);
  const s=new Date(a.date+'T'+a.t+':00').getTime();
  is(A.smoOverlap(s+10*60000,s+a.dur*60000-5*60000).ext,a.ext);
  is(A.smoOverlap(s-120*60000,s-60*60000),null,'before it: nothing');
  A.ST.activities[0].source='manual';
  is(A.smoOverlap(s+10*60000,s+100*60000),null);
});
t('Start / Stop is one value: running, stopped, cleared',()=>{
  fresh([]);
  A.smoStart('padel',1000000); is(A.smoRun(),{k:'padel',t0:1000000,t1:0});
  A.smoStop(1000000+3600e3); is(A.smoRun(),{k:'padel',t0:1000000,t1:1000000+3600e3});
  A.smoRunClear(); is(A.smoRun(),null); is(A.ST.settings.sportRun,'');
});
t('a meditation session changes no load, no training calories and no trained day',()=>{
  const st=fresh(REAL.acts);
  st.profile.bw=[{date:'2025-06-01',kg:80}];
  const day='2025-06-08', from='2025-05-01', to='2025-06-30';
  const before={load:JSON.stringify(A.loadDays(from,to)),kcal:JSON.stringify(A.exerciseKcal(day)),td:JSON.stringify(A.trainedDays())};
  A.mindAdd({date:day,dur:20,note:'breath',src:'timer'});
  A.mindAdd({date:'2025-06-09',dur:15,src:'manual'});
  is(A.mindList().length,2);
  is(JSON.stringify(A.loadDays(from,to)),before.load,'load');
  is(JSON.stringify(A.exerciseKcal(day)),before.kcal,'training kcal');
  is(JSON.stringify(A.trainedDays()),before.td,'trained days');
  ok(!A.ST.activities.some(a=>a.dur===20&&a.date===day&&!a.ext),'not stored as an activity');
});
t('a meditation session removed leaves a tombstone, as every record does',()=>{
  fresh([]);const r=A.mindAdd({date:'2026-12-20',dur:10});
  A.mindRm(r.id);
  is(A.mindList().length,0);
  ok(A.isGone('mind',r.id),'no tombstone');
});
t('a padel session logged by hand lands in Padel and carries its effort\'s load',()=>{
  fresh([]);A.smoAdd('padel');
  A.addAct({type:'other',gtype:'padel',date:'2026-12-20',dur:60,rpe:7,source:'manual'});
  is(A.smoActs('padel').length,1);
  /* RPE 7 is 100 an hour in train-load's table (LOAD.RPE_RATE, Foster 2001): an hour is 100 */
  is(Math.round(A.loadOfAct(A.smoActs('padel')[0]).load),100);
});

t('table tennis lands in Table tennis, not in Tennis (Garmin names it table_tennis)',()=>{
  fresh([]);A.smoAdd('tennis');A.smoAdd('tabletennis');
  A.addAct({type:'other',gtype:'table_tennis',date:'2026-12-20',dur:45,source:'manual'});
  A.addAct({type:'other',gtype:'tennis',date:'2026-12-19',dur:60,source:'manual'});
  is(A.smoActs('tabletennis').map(a=>a.date),['2026-12-20']);
  is(A.smoActs('tennis').map(a=>a.date),['2026-12-19']);
});

/* The main sport first, then the others in the person's order (Ivan, 29 Dec: «виносити першим не зал тоді, а от primary sport,
   а потім все інше за послідовністю чи за ієрархією, яку людина обере»). The lists below are written out by hand. */
t('the first run puts the main sport first and the gym where it was picked',()=>{
  fresh([]);A.smoOrder(['run','gym','snow']);
  is(A.smoShown(),['run','gym','snow','swim','bike']);is(A.smoMain(),'run');
  is(A.ST.settings.sportModes,'run,gym,snow,swim,bike','stored');
});
t('a gym not picked stands after the picks; the gym picked first stays first',()=>{
  fresh([]);A.smoOrder(['bike','swim']);is(A.smoShown(),['bike','swim','gym','run']);
  fresh([]);A.smoOrder(['gym','run']);is(A.smoShown(),['gym','run','swim','bike']);is(A.ST.settings.sportModes,'run,swim,bike','no mark when the gym is first');
});
t('someone who never chose keeps the gym first, and Other stays last',()=>{
  fresh(REAL.acts);is(A.smoShown()[0],'gym');is(A.smoShown().slice(-1)[0],'other');
  fresh([]);A.ST.settings.sportModes='run,other,gym,padel';is(A.smoShown(),['run','gym','padel','other'],'one mode before the gym: Other does not count');
});
t('the gym keeps its place when modes are added, moved or hidden later',()=>{
  fresh([]);A.smoOrder(['run','gym']);A.smoAdd('yoga');is(A.smoShown(),['run','gym','swim','bike','yoga']);
  A.smoFlip('run');is(A.smoShown(),['gym','swim','bike','yoga'],'main hidden: the gym is next');
  A.smoFlip('run');A.smoMove(0,2);is(A.smoShown(),['swim','gym','bike','run','yoga'],'the gym stays after one mode');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
