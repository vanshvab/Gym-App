/* One ecosystem (Ivan, 28 Dec: «щоб воно все працювало разом як одна екосистема»): a planned ride done step by step on this phone goes
   into the load, the form, the zones, the statistics of the weeks and the export; its plan is ticked; and the same ride from Garmin,
   by its push or in its archive, does not make a second one. Expected values are worked out from the published formulas below.

     node test/ride-ecosystem.test.js                                                         */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/activities.js','domain/endur-stats.js',
  'domain/thresholds.js','domain/train-load.js','domain/fuel.js','domain/workout-build.js','domain/swim-drills.js','domain/calendar.js','domain/sport-modes.js','domain/cardio.js','domain/step-play.js','domain/snow-runs.js','domain/import-tracks.js','domain/gps-live.js','domain/act-merge.js','domain/garmin.js','domain/imports.js','domain/export-tables.js'];
let NOW=new Date(2026,11,28,10,22,0).getTime();
class FakeDate extends Date{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return NOW}}
const mem={}, ctx={console,Math,Date:FakeDate,JSON,Object,Array,String,Number,Intl,encodeURIComponent,decodeURIComponent,navigator:{languages:['en-US']},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
vm.createContext(ctx);
/* The push of Garmin lands in a screen's file: the function as it stands there. */
const scr=fs.readFileSync(path.join(ROOT,'ui','screen-garmin.js'),'utf8'), g0=scr.indexOf('function garminApply('), push=scr.slice(g0,scr.indexOf('\n}\n',g0)+2);
if(g0<0)throw new Error('garminApply is not where it was');
const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+'\n;\n'+push;
const names=[...new Set([...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
vm.runInContext(src+'\n;globalThis.__a={'+names.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST},set ST(v){ST=v}};',ctx);
const A=ctx.__a;
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};

const near=(a,b,by,m)=>{if(!(Math.abs(a-b)<=by))throw new Error((m||'')+' got '+a+' want '+b+' ± '+by)};
/* 60 minutes planned for 10:22 today and done to the end on a spin bike, threshold 200 W. rec: what the sensors made of it. */
const ride=rec=>{
  NOW=new Date(2026,11,28,10,22,0).getTime(); A.ST=A.blank(); A.ST.activities=[]; A.ST.sessions=[]; A.ST.settings.sportRun=''; A.thrSet('power','bike',200); A.thrSet('max','all',190); A.thrSet('rest','all',50); A.thrSet('hr','all',165);
  const e=A.calPut({date:A.today()},{id:'w1',name:'',sport:'bike',steps:A.stwIds([{k:'work',dur:{t:'time',v:3600},tgt:{m:'power',lo:90,hi:100}}])});
  A.cardioStart('bike',{plan:e.id}); NOW+=3600e3; is(A.plrNow().pos.end,true); A.cardioStop(NOW); const t0=A.smoRun().t0;
  if(rec){A.cardioSave({},'');Object.assign(A.acts()[0],rec,{source:'file',ext:'file:'+Math.floor(t0/1000)})}else A.cardioSave({hr:160,dist:30,rpe:7},'');
  is(A.calGet(e.id).fact,{k:'act',id:A.acts()[0].id},'the plan knows its ride');
  return{e:e,a:A.acts()[0]};
};
const week=()=>{const m=A.endurSum(A.acts(),'bike','2026-12-28','2027-01-04');return[m.n,m.dur,m.dist]};
/* 192 W normalized of 200 W for an hour: 0.96² × 100 = 92.16, inside the 90–100 % of the plan */
const SENSED={np:192,pw:188,hr:150,hrMax:171,cad:88,dist:30,zones:[0,600,1200,1500,300]};
const GARMIN={type:'bike',gtype:'indoor_cycling',date:'2026-12-28',t:'10:23',ext:'garmin:77',dur:59.6,dist:29.6,hr:151,src:'Garmin'};

t('done with sensors: load by the power, form, the week, the zones, the row of the export, and the plan is ticked',()=>{
  const {e,a}=ride(SENSED), L=A.loadOfAct(a); is(L.src,'power'); near(L.load,92.16,1e-6);
  /* the first day: fitness is load × (1 − e^(−1/42)), fatigue load × (1 − e^(−1/7)) */
  const r=A.loadSeries('2026-12-28','2026-12-28')[0]; is(!!r,true); near(r.load,92.16,.01,JSON.stringify(r));
  is(week(),[1,60,30]); is(A.calStatus(A.calGet(e.id)),'done'); is(a.zones.reduce((x,y)=>x+y,0),3600);
  const x=A.extWorkouts(), at=k=>x.rows[0][x.head.indexOf(k)]; is([x.rows.length,at('duration_min'),at('distance_km'),at('heart_rate_avg')],[1,60,30,150]);
});
t('done with no sensor: the load is by the pulse typed at the finish, and the rest is the same',()=>{
  const {e,a}=ride(null); is(a.source,'manual'); const w=h=>{const x=(h-50)/140;return x*.64*Math.exp(1.92*x)}, L=A.loadOfAct(a);      // Banister, of the pulse reserve
  is(L.src,'hr'); near(L.load,w(160)/w(165)*100,.01); is(week(),[1,60,30]); is(A.calStatus(A.calGet(e.id)),'done');
});
const twice={push:()=>A.garminApply([{kind:'activity',source:'garmin_starter',device:'Edge',data:Object.assign({},GARMIN)}]),
  archive:()=>{const p=A.garminPlan({activities:A.acts(),daily:{}},{acts:[Object.assign({id:'g1'},GARMIN)],days:{}});p.acts.forEach(a=>A.acts().push(a));return p}};
for(const how of Object.keys(twice))t('the same ride from Garmin, '+how+': one ride with sensors, the load and the tick as they were',()=>{
  const {e}=ride(SENSED); twice[how](); is(week(),[1,60,30]); near(A.loadSeries('2026-12-28','2026-12-28')[0].load,92.16,.01); is(A.calStatus(A.calGet(e.id)),'done');
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
