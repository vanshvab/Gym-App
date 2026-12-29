/* OVERHUMAN — zip archives and the Garmin export
   Everything here runs on synthetic files built in the test: zips made with
   zlib, a FIT file assembled byte by byte, and Garmin JSON shaped like the
   real export (a real 85 MB archive was used to build and check this code;
   it is personal data and is not in the repository).

   What is guarded:
     - a zip is read from its table of contents, stored and deflated entries,
       a zip inside a zip, a comment at the end
     - the FIT reader finds the file type, sport, start and every set, and
       stops early on files that are not strength sessions
     - Garmin's units: centimetres, milliseconds, grams, kilojoules
     - what is not training is not imported; a multisport container is not
       counted on top of its legs
     - the morning readiness wins over later readings of the same day
     - a strength session gets its sets from its FIT file, with names learned
       from the JSON summary
     - writing, a second import of the same archive, and undo

     node test/garmin.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
 'domain/activities.js','domain/fit.js','domain/sport-map.js','domain/snow-runs.js','domain/act-merge.js','domain/garmin.js','domain/programs.js','domain/rebuild.js','domain/session-time.js','domain/coach.js','domain/swap.js','domain/weekly.js','domain/stats.js','domain/draft.js',
 'domain/import-formats.js','domain/imports.js','data/zip.js','data/import.js','data/import-ai.js','data/hevy.js','data/garmin.js'];

function boot(){
  const mem={}, flag={full:false};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,
    Blob,Response,DecompressionStream,TextDecoder,DataView,Uint8Array,Map,Set,Promise,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{if(flag.full)throw new Error('QuotaExceededError');mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['uk-UA']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},api:async()=>null};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  ctx.__api.mem=mem; ctx.__api.flag=flag;
  return ctx.__api;
}

let pass=0,fail=0;
const LATER=[];
function t(name,fn){
  const yes=()=>{pass++;console.log('PASS '+name)}, no=e=>{fail++;console.log('FAIL '+name+': '+e.message)};
  try{const r=fn();if(r&&typeof r.then==='function')LATER.push(r.then(yes,no));else yes()}
  catch(e){no(e)}
}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* ---------- a zip, built here ---------- */
function crc32(b){let c,crc=0xffffffff;for(let i=0;i<b.length;i++){c=(crc^b[i])&0xff;for(let k=0;k<8;k++)c=c&1?(c>>>1)^0xedb88320:c>>>1;crc=(crc>>>8)^c}return(crc^0xffffffff)>>>0}
function makeZip(files,comment){
  const parts=[],cd=[];let off=0;
  files.forEach(f=>{
    const name=Buffer.from(f.name), data=Buffer.isBuffer(f.data)?f.data:Buffer.from(f.data);
    const store=f.store, body=store?data:zlib.deflateRawSync(data), crc=crc32(data);
    const lh=Buffer.alloc(30); lh.writeUInt32LE(0x04034b50,0); lh.writeUInt16LE(20,4); lh.writeUInt16LE(store?0:8,8);
    lh.writeUInt32LE(crc,14); lh.writeUInt32LE(body.length,18); lh.writeUInt32LE(data.length,22); lh.writeUInt16LE(name.length,26);
    lh.writeUInt16LE(4,28);                                   // a local extra field the central one does not have
    const extra=Buffer.from([0xfe,0xca,0,0]);
    parts.push(lh,name,extra,body);
    const ch=Buffer.alloc(46); ch.writeUInt32LE(0x02014b50,0); ch.writeUInt16LE(20,4); ch.writeUInt16LE(20,6); ch.writeUInt16LE(store?0:8,10);
    ch.writeUInt32LE(crc,16); ch.writeUInt32LE(body.length,20); ch.writeUInt32LE(data.length,24); ch.writeUInt16LE(name.length,28);
    ch.writeUInt32LE(off,42);
    cd.push(ch,name);
    off+=30+name.length+4+body.length;
  });
  const cdb=Buffer.concat(cd), com=Buffer.from(comment||'');
  const end=Buffer.alloc(22); end.writeUInt32LE(0x06054b50,0); end.writeUInt16LE(files.length,8); end.writeUInt16LE(files.length,10);
  end.writeUInt32LE(cdb.length,12); end.writeUInt32LE(off,16); end.writeUInt16LE(com.length,20);
  return Buffer.concat(parts.concat([cdb,end,com]));
}

/* ---------- a FIT file, built here ----------
   file_id, sport, session and three sets — one rest between two active. */
const FIT0=631065600;
function makeFit(o){
  const rec=[];
  const def=(local,g,fields)=>{const b=[0x40|local,0,0,g&0xff,g>>8,fields.length];fields.forEach(f=>b.push(f[0],f[1],f[2]));rec.push(Buffer.from(b))};
  const data=(local,bytes)=>rec.push(Buffer.concat([Buffer.from([local]),Buffer.from(bytes)]));
  const u16=v=>[v&0xff,(v>>8)&0xff], u32=v=>[v&0xff,(v>>>8)&0xff,(v>>>16)&0xff,(v>>>24)&0xff];
  def(0,0,[[0,1,0]]); data(0,[o.type]);
  def(1,12,[[0,1,0],[1,1,0]]); data(1,[o.sport,o.sub]);
  def(2,18,[[2,4,0x86],[5,1,0],[6,1,0]]); data(2,u32(o.start-FIT0).concat([o.sport,o.sub]));
  def(3,225,[[0,4,0x86],[3,2,0x84],[4,2,0x84],[5,1,0],[6,4,0x86],[7,6,0x84],[8,6,0x84]]);
  (o.sets||[]).forEach(s=>data(3,u32(s.dur*1000).concat(u16(s.reps==null?0xffff:s.reps),u16(s.kg==null?0xffff:s.kg*16),[s.active?1:0],
    u32(o.start-FIT0+60),u16(s.cat),u16(s.cat),u16(s.cat),u16(s.sub),u16(s.sub),u16(s.sub))));
  const body=Buffer.concat(rec), h=Buffer.alloc(14);
  h[0]=14; h[1]=0x20; h.writeUInt16LE(2100,2); h.writeUInt32LE(body.length,4); h.write('.FIT',8);
  return Buffer.concat([h,body,Buffer.alloc(2)]);
}

/* ---------- Garmin JSON, shaped like the export ---------- */
const START=1763137559;            // 2025-11-14 16:25:59 UTC
const ACTS=[
  {activityId:1,activityType:'road_biking',name:'Voss Road Cycling',startTimeLocal:1762418612000,beginTimestamp:1762415012000,
   duration:841318,distance:519099,elevationGain:2800,avgHr:90,maxHr:120,calories:243.02,activityTrainingLoad:2.7,hrTimeInZone_1:60000,hrTimeInZone_2:0},
  {activityId:2,activityType:'lap_swimming',name:'Pool Swim',startTimeLocal:1758651649000,duration:763984,distance:50000,poolLength:2500,avgSwolf:47,avgHr:151,calories:636.88,workoutRpe:70},
  {activityId:3,activityType:'strength_training',name:'Gym',startTimeLocal:(START+3600)*1000,beginTimestamp:START*1000,duration:4325922,calories:1629.9,avgHr:109,
   summarizedExerciseSets:[{category:'WARM_UP',sets:1,reps:0,maxWeight:0},
     {category:'SQUAT',subCategory:'WEIGHTED_BACK_SQUATS',sets:2,reps:20,maxWeight:60000},
     {category:'BENCH_PRESS',subCategory:'INCLINE_BARBELL_BENCH_PRESS',sets:1,reps:8,maxWeight:70000}]},
  {activityId:4,activityType:'multi_sport',parent:true,startTimeLocal:1757283344000,duration:22725},
  {activityId:5,activityType:'running',parentId:4,startTimeLocal:1757283400000,duration:600000,distance:200000},
  {activityId:6,activityType:'transition_v2',parentId:4,startTimeLocal:1757283500000,duration:30000},
  {activityId:7,activityType:'flying',startTimeLocal:1757283600000,duration:3600000},
  {activityId:8,activityType:'paddleboarding',startTimeLocal:1757283700000,duration:1800000}
];
const FIT_STRENGTH={type:4,sport:10,sub:20,start:START+30,sets:[
  {active:true,reps:10,kg:60,dur:44.5,cat:28,sub:3},{active:false,dur:90,cat:0xffff,sub:0xffff},{active:true,reps:10,kg:57.5,dur:41,cat:28,sub:3},
  {active:true,reps:8,kg:70,dur:30,cat:0,sub:12}]};
const DAYS={
  uds:[{calendarDate:'2026-08-26',restingHeartRate:52,totalSteps:10378,activeKilocalories:313,moderateIntensityMinutes:10,vigorousIntensityMinutes:5,
    allDayStress:{aggregatorList:[{type:'AWAKE',averageStressLevel:40},{type:'TOTAL',averageStressLevel:29}]},
    bodyBattery:{bodyBatteryStatList:[{bodyBatteryStatType:'HIGHEST',statsValue:100},{bodyBatteryStatType:'LOWEST',statsValue:16},{bodyBatteryStatType:'SLEEPEND',statsValue:95}]}}],
  sleep:[{calendarDate:'2026-08-26',deepSleepSeconds:4560,lightSleepSeconds:15120,remSleepSeconds:6120,awakeSleepSeconds:180,
    sleepStartTimestampGMT:'2026-08-25T22:22:01.0',sleepEndTimestampGMT:'2026-08-26T05:35:01.0',sleepScores:{overallScore:91}},{retro:false}],
  health:[{calendarDate:'2026-08-26',metrics:[{type:'HR',value:60},{type:'HRV',value:79}]}],
  ready:[{calendarDate:'2026-08-26',timestamp:'2026-08-26T13:54:54.0',inputContext:'AFTER_POST_EXERCISE_RESET',score:68},
         {calendarDate:'2026-08-26',timestamp:'2026-08-26T07:31:58.0',inputContext:'AFTER_WAKEUP_RESET',score:75}],
  status:[{calendarDate:'2026-08-26',trainingStatus:'PRODUCTIVE'}],
  load:[{calendarDate:Date.UTC(2026,7,26),dailyTrainingLoadAcute:0,dailyTrainingLoadChronic:137,dailyAcuteChronicWorkloadRatio:0.4}],
  vo2:[{calendarDate:'2026-08-26',sport:'RUNNING',vo2MaxValue:45}]
};
function makeExport(acts,first){
  const fitZip=makeZip([{name:'u_1.fit',data:first||Buffer.concat([makeFit(FIT_STRENGTH),Buffer.alloc(9000)])},   // real ones are tens of KB
    {name:'u_2.fit',data:Buffer.concat([makeFit({type:32,sport:0,sub:0,start:START}),Buffer.alloc(9000)])},   // monitoring: not a strength file
    {name:'u_3.fit',data:Buffer.concat([makeFit({type:4,sport:2,sub:0,start:START+500}),Buffer.alloc(9000)])}]);
  const F='DI_CONNECT/DI-Connect-Fitness/', W='DI_CONNECT/DI-Connect-Wellness/', M='DI_CONNECT/DI-Connect-Metrics/';
  return makeZip([
    {name:F+'me@x.com_1_summarizedActivities.json',data:JSON.stringify([{summarizedActivitiesExport:acts||ACTS}])},
    {name:'DI_CONNECT/DI-Connect-Aggregator/UDSFile_2026-08-01_2026-09-01.json',data:JSON.stringify(DAYS.uds)},
    {name:W+'2026-08-01_2026-09-01_1_sleepData.json',data:JSON.stringify(DAYS.sleep)},
    {name:W+'2026-08-01_2026-09-01_1_healthStatusData.json',data:JSON.stringify(DAYS.health)},
    {name:M+'TrainingReadinessDTO_20260801_20260901_1.json',data:JSON.stringify(DAYS.ready)},
    {name:M+'TrainingHistory_20260801_20260901_1.json',data:JSON.stringify(DAYS.status)},
    {name:M+'MetricsAcuteTrainingLoad_20260801_20260901_1.json',data:JSON.stringify(DAYS.load)},
    {name:M+'MetricsMaxMetData_20260801_20260901_1.json',data:JSON.stringify(DAYS.vo2)},
    {name:'DI_CONNECT/DI-GOLF/Golf-CLUB.json',data:'{"never":"read"}'},
    {name:'DI_CONNECT/DI-Connect-Uploaded-Files/UploadedFiles_0-_Part1.zip',data:fitZip,store:true}
  ],'Garmin export');
}

/* ---------- zip ---------- */
t('zip: table of contents, stored and deflated entries, a comment',async()=>{
  const A=boot();
  const z=await A.zipOpen(new Blob([makeZip([{name:'a/one.csv',data:'x,y\n1,2'},{name:'two.txt',data:'hello',store:true}],'a comment')]));
  is(z.entries.map(e=>e.name),['a/one.csv','two.txt']);
  is(await z.readText(z.entries[0]),'x,y\n1,2','deflated: ');
  is(await z.readText(z.entries[1]),'hello','stored: ');
});
t('zip: an archive inside an archive opens, stored or deflated',async()=>{
  const A=boot(), inner=makeZip([{name:'in.csv',data:'a\n1'}]);
  for(const store of [true,false]){
    const z=await A.zipOpen(new Blob([makeZip([{name:'inner.zip',data:inner,store:store}])]));
    const z2=await z.open(z.entries[0]);
    is(await z2.readText(z2.entries[0]),'a\n1',(store?'stored':'deflated')+': ');
  }
});
t('zip: known by its first bytes, not its name; a non-zip is refused',async()=>{
  const A=boot();
  ok(await A.zipSniff(new Blob([makeZip([{name:'a',data:'b'}])])),'a zip');
  ok(!(await A.zipSniff(new Blob(['date,weight\n']))),'a CSV');
  let err=null; try{await A.zipOpen(new Blob(['date,weight\n2026-01-01,80\n'.repeat(3)]))}catch(e){err=e.message}
  is(err,'not-zip');
});

/* ---------- FIT ---------- */
t('FIT: type, sport, start and every set',()=>{
  const A=boot(), f=A.fitRead(new Uint8Array(makeFit(FIT_STRENGTH)));
  is([f.type,f.sport,f.sub,f.start],[4,10,20,START+30]);
  ok(A.fitIsStrength(f),'strength');
  is(f.sets.map(s=>[s.active,s.reps,s.kg,s.cat,s.sub]),[[true,10,60,28,3],[false,null,null,null,null],[true,10,57.5,28,3],[true,8,70,0,12]]);
  is(f.sets[0].dur,44.5,'duration in seconds: ');
});
t('FIT: a file that is not a strength session is left after its first records',()=>{
  const A=boot();
  const mon=A.fitRead(new Uint8Array(makeFit({type:32,sport:0,sub:0,start:START,sets:[FIT_STRENGTH.sets[0]]})),{strengthOnly:true});
  is([mon.type,mon.sets.length],[32,0],'monitoring: ');
  const run=A.fitRead(new Uint8Array(makeFit({type:4,sport:1,sub:0,start:START,sets:[FIT_STRENGTH.sets[0]]})),{strengthOnly:true});
  ok(!A.fitIsStrength(run)&&run.sets.length===0,'a run');
  is(A.fitRead(new Uint8Array(Buffer.from('not a fit file at all'))),null,'not FIT: ');
});

/* Users of other apps: a workout from a watch whose battery died is gone and nobody says why (23 Dec, the plan from
   people's reviews, item 2). The session message with the start stands at the END of a real file, so a file cut short
   has none. Built here in that order, then cut inside its third set: two sets are whole. */
function makeCutFit(made){
  const whole=makeFit({type:4,sport:10,sub:20,start:START+30,sets:FIT_STRENGTH.sets}), u32=v=>{const b=Buffer.alloc(4);b.writeUInt32LE(v);return b};
  /* file_id again, with time_created; then sport; the session (its definition and data) is left out */
  const id=Buffer.concat([Buffer.from([0x40,0,0,0,0,2, 0,1,0, 4,4,0x86, 0,4]),u32(made?made-FIT0:0xffffffff)]);
  const sport=Buffer.from([0x41,0,0,12,0,2, 0,1,0, 1,1,0, 1,10,20]);
  const sets=whole.subarray(whole.indexOf(Buffer.from([0x43,0,0,225,0]))), row=29, def=6+7*3;
  /* the readings of a real one, tens of KB nobody asks for: a message of 200 bytes, forty times */
  const trace=Buffer.concat([Buffer.from([0x42,0,0,20,0,1, 3,200,2])].concat(Array(41).fill(Buffer.concat([Buffer.from([2]),Buffer.alloc(200)]))));
  const body=Buffer.concat([id,sport,trace,sets.subarray(0,def+2*(row+1)+10)]), h=Buffer.from(whole.subarray(0,14));
  h.writeUInt32LE(90000,4);                                   // the header still promises the whole file
  return Buffer.concat([h,body]);
}
t('FIT: a strength file that stops short gives its whole sets and its start, and says it is cut',()=>{
  const A=boot(), a=A.fitRead(new Uint8Array(makeCutFit(START+30)),{strengthOnly:true});
  is([a.cut,a.start,A.fitIsStrength(a),a.sets.map(s=>s.kg)],[true,START+30,true,[60,null]],'by the time the file was made: ');
  is(A.fitRead(new Uint8Array(makeCutFit(0)),{strengthOnly:true}).start,START+90,'with none, by its first set: ');
  is(A.fitRead(new Uint8Array(makeFit(FIT_STRENGTH))).cut,false,'a whole file is not: ');
});

/* ---------- the archive ---------- */
t('Garmin: units, types, and what is not training',async()=>{
  const A=boot(), p=await A.garminReadZip(await A.zipOpen(new Blob([makeExport()])));
  const by=id=>p.acts.find(a=>a.ext==='garmin:'+id);
  const bike=by(1);
  is([bike.type,bike.dist,bike.dur,bike.elev,bike.kcal,bike.date,bike.t],['bike',5.19,14,28,58,'2025-11-06','08:43'],'bike: ');
  is(bike.zones,[60,0,0,0,0],'zones in seconds: ');
  const swim=by(2);
  is([swim.type,swim.dist,swim.pool,swim.swolf,swim.rpe],['swim',0.5,25,47,7],'swim: ');
  ok(!by(4),'the multisport container is not an activity');
  is(by(5).multi,'garmin:4','its leg is, and knows its parent: ');
  ok(!by(6)&&!by(7),'transitions and flights are not imported');
  is(by(8).type,'other','an unknown sport is kept as other: ');
  is(p.skipped,{transition_v2:1,flying:1});
});
t('Garmin: a strength session gets its sets from its FIT file, named from the summary',async()=>{
  const A=boot(), p=await A.garminReadZip(await A.zipOpen(new Blob([makeExport()])));
  const s=p.acts.find(a=>a.type==='strength');
  is(s.kcal,390,'kilojoules to kcal: ');
  ok(s.fit,'FIT found');
  is(s.ex.map(e=>[e.n,e.sets,e.s]),[['Weighted back squats',2,[[10,60],[10,57.5]]],['Incline barbell bench press',1,[[8,70]]]]);
  ok(!('_start' in s)&&!('_fit' in s),'working fields are not kept');
  is([p.n.strength,p.n.sets],[1,1]);
});
t('Garmin: a strength file that stops short in the archive gives the sets it holds and is counted',async()=>{
  const acts=ACTS.map(a=>a.activityId===3?Object.assign({},a,{summarizedExerciseSets:[{category:'SQUAT',subCategory:'WEIGHTED_BACK_SQUATS',sets:1,reps:10,maxWeight:60000},
    {category:'BENCH_PRESS',subCategory:'INCLINE_BARBELL_BENCH_PRESS',sets:1,reps:8,maxWeight:70000}]}):a);
  const A=boot(), p=await A.garminReadZip(await A.zipOpen(new Blob([makeExport(acts,makeCutFit(START+30))])));
  const s=p.acts.find(a=>a.type==='strength');
  is(s.ex.map(e=>[e.n,e.sets,e.s]),[['Weighted back squats',1,[[10,60]]],['Incline barbell bench press',1,undefined]],'the lost exercise keeps the summary: ');
  is([p.n.strength,p.n.sets,p.n.cut],[1,1,1]);
  is((await A.garminReadZip(await A.zipOpen(new Blob([makeExport()])))).n.cut,0,'a whole archive says nothing: ');
});
t('Garmin: one day from six files, the morning readiness, nothing from golf',async()=>{
  const A=boot(), p=await A.garminReadZip(await A.zipOpen(new Blob([makeExport()])));
  const d=p.days['2026-08-26'];
  is([d.rhr,d.steps,d.stress,d.im,d.hrv,d.ready,d.status,d.acwr,d.chronic,d.acute,d.vo2r],[52,10378,29,20,79,75,'PRODUCTIVE',0.4,137,0,45]);
  is(d.bb,{hi:100,lo:16,wake:95});
  is([d.sleep.total,d.sleep.deep,d.sleep.score,d.sleep.s],[430,76,91,Date.UTC(2026,7,25,22,22,1)/1000]);
  is(Object.keys(p.days),['2026-08-26'],'the empty sleep row adds no day: ');
});

/* ---------- writing ---------- */
t('Garmin: written, a second import adds nothing, undo takes it all back',async()=>{
  const A=boot(), p=await A.garminReadZip(await A.zipOpen(new Blob([makeExport()])));
  A.ST.daily['2026-08-26']={weight:80,src:'other'};                 // a field from elsewhere survives
  const f=A.garminImportFile('export.zip',p);
  const plan=A.importPlan([f],{});
  is([plan.files[0].n.acts,plan.files[0].n.days],[5,1]);
  const res=A.importCommit([f],{});
  is(A.ST.activities.length,5);
  is(A.ST.daily['2026-08-26'].weight,80,'other fields kept: ');
  is(A.ST.daily['2026-08-26'].src,'Garmin');
  ok(A.mem['overhuman.v1'].includes('garmin:3'),'saved');
  const again=A.importPlan([A.garminImportFile('export.zip',p)],{});
  is([again.files[0].n.acts,again.files[0].n.actsSame,again.files[0].n.days,again.files[0].n.daysSame],[0,5,0,1],'second time: ');
  const u=A.undoImport(res.results[0].batch);
  is([u.acts,u.days,u.back],[5,1,1]);
  is(A.ST.activities.length,0);
  is(A.ST.daily['2026-08-26'],{weight:80,src:'other'},'the day as it was: ');
});
t('Garmin: switched off, a part is not written',async()=>{
  const A=boot(), p=await A.garminReadZip(await A.zipOpen(new Blob([makeExport()])));
  A.importCommit([A.garminImportFile('export.zip',p)],{'garmin:days':'off'});
  is([A.ST.activities.length,Object.keys(A.ST.daily).length],[5,0]);
});
/* F12, 15 Dec: Garmin's archive writes −1 / −2 for a day with "not enough data". Stored as a stress
   level, it would pull the week's average down; the push reader already drops it. By hand: the 26th
   keeps 31, the 27th (−1) and 28th (−2) have no stress at all. */
t('a day Garmin marks "not enough data" (stress −1) has no stress level',()=>{
  const S=v=>({allDayStress:{aggregatorList:[{type:'TOTAL',averageStressLevel:v}]}});
  const D=boot().garminDays({uds:[Object.assign({calendarDate:'2026-08-26',totalSteps:100},S(31)),
    Object.assign({calendarDate:'2026-08-27',totalSteps:100},S(-1)),Object.assign({calendarDate:'2026-08-28',totalSteps:100},S(-2))]});
  is([D['2026-08-26'].stress,'stress' in D['2026-08-27'],'stress' in D['2026-08-28']],[31,false,false]);
});
t('a watch strength session on a logged day is counted once',()=>{
  const A=boot();
  A.ST.sessions.push({id:'s1',date:A.today(),ex:[]});
  A.ST.activities=[{id:'a1',type:'strength',date:A.today(),dur:60},{id:'a2',type:'run',date:A.today(),dur:30}];
  is(A.actsIn(A.addDays(A.today(),-1),A.addDays(A.today(),1)).map(a=>a.id),['a2']);
});

/* ---------- from the review ---------- */
t('an unidentified exercise does not lend its name to every other one',()=>{
  const A=boot();
  const pairs=[{ex:[{cat:'CURL',sub:'BICEP_CURL',sets:1,reps:12,top:10}],sets:[{active:true,reps:12,kg:10,cat:null,sub:null}]}];
  is(A.garminLearnNames(pairs),{},'nothing learned from a set with no exercise: ');
});
t('the JSON summary stays when the FIT disagrees; sets join only where they agree',()=>{
  const A=boot();
  const r={ex:[{n:'Bench press',cat:'BENCH_PRESS',sub:null,sets:3,reps:30,top:80},{n:'Plank',cat:'PLANK',sub:null,sets:2,reps:0,top:0},
               {n:'Back squat',cat:'SQUAT',sub:null,sets:2,reps:20,top:100}]};
  A.garminAttachSets(r,[{active:true,reps:9,kg:80,cat:0,sub:1},{active:true,reps:10,kg:80,cat:0,sub:1},{active:true,reps:10,kg:80,cat:0,sub:1},
    {active:true,reps:10,kg:100,cat:28,sub:3},{active:true,reps:10,kg:95,cat:28,sub:3}],{});
  is(r.ex.map(e=>[e.n,e.reps,e.s||null]),[['Bench press',30,null],['Plank',0,null],['Back squat',20,[[10,100],[10,95]]]]);
  ok(r.fit,'matched at least one');
});
t('one pick with the same archive twice writes each activity once',async()=>{
  const A=boot(), buf=makeExport();
  const p1=await A.garminReadZip(await A.zipOpen(new Blob([buf]))), p2=await A.garminReadZip(await A.zipOpen(new Blob([buf])));
  A.importCommit([A.garminImportFile('a.zip',p1),A.garminImportFile('b.zip',p2)],{});
  is(A.ST.activities.length,5);
});
t('a load row dated by a local midnight lands on its own day',()=>{
  const A=boot();
  is(A.garminDays({load:[{calendarDate:Date.UTC(2026,7,25,22),dailyTrainingLoadChronic:100}]}),{'2026-08-26':{chronic:100}});
});

/* ---------- second review ---------- */
t('undoing an older archive leaves what a newer one also holds',async()=>{
  const A=boot(), p=await A.garminReadZip(await A.zipOpen(new Blob([makeExport()])));
  const r1=A.importCommit([A.garminImportFile('old.zip',p)],{});
  const r2=A.importCommit([A.garminImportFile('new.zip',p)],{});
  is(r2.results[0].plan.n.actsSame,5);
  A.undoImport(r1.results[0].batch);
  is([A.ST.activities.length,Object.keys(A.ST.daily).length],[5,1],'kept for the newer archive: ');
  A.undoImport(r2.results[0].batch);
  is([A.ST.activities.length,Object.keys(A.ST.daily).length],[0,0],'and gone with it: ');
});
t('an activity deleted by hand does not come back with the next archive',async()=>{
  const A=boot(), p=await A.garminReadZip(await A.zipOpen(new Blob([makeExport()])));
  A.importCommit([A.garminImportFile('a.zip',p)],{});
  A.rmAct(A.ST.activities.find(a=>a.ext==='garmin:1').id);
  const plan=A.importPlan([A.garminImportFile('b.zip',p)],{});
  is([plan.files[0].n.acts,plan.files[0].n.actsGone],[0,1]);
});
t('an import the browser cannot store is put back, not reported done',async()=>{
  const A=boot(), p=await A.garminReadZip(await A.zipOpen(new Blob([makeExport()])));
  const before=JSON.stringify(A.ST);
  A.flag.full=true;
  let err=null;
  try{A.importCommit([A.garminImportFile('a.zip',p)],{})}catch(e){err=e.message}
  A.flag.full=false;
  ok(err&&/заповнена/.test(err),'said so: '+err);
  const now=JSON.parse(JSON.stringify(A.ST)); if(now.activities&&!now.activities.length)delete now.activities;
  is(JSON.stringify(now),before,'store as before: ');
});

/* ---------- effort (RPE) — 11 Dec ----------
   What Ivan saw: 183 activities at RPE 10 with an average pulse of 118.
   Garmin Connect stores the felt effort as RPE × 10 (10…100); the reader
   divided only values above 10, so raw 10 — "very light", RPE 1 — went in as
   RPE 10. Expected values by hand: 10/10 = 1, 100/10 = 10, 70/10 = 7. */
const RPE_ACTS=[
  {activityId:7,activityType:'walking',name:'Walk',startTimeLocal:1762418612000,duration:1800000,distance:200000,avgHr:118,workoutRpe:10},
  {activityId:8,activityType:'running',name:'Race',startTimeLocal:1762505012000,duration:1500000,distance:500000,avgHr:182,workoutRpe:100},
  {activityId:9,activityType:'cycling',name:'Ride',startTimeLocal:1762591412000,duration:3600000,distance:2500000,avgHr:140,workoutRpe:70}];
t('Garmin effort: raw 10 is RPE 1, not RPE 10',async()=>{
  const A=boot(), p=await A.garminReadZip(await A.zipOpen(new Blob([makeExport(RPE_ACTS)])));
  const by=id=>p.acts.find(a=>a.ext==='garmin:'+id);
  is([by(7).rpe,by(8).rpe,by(9).rpe],[1,10,7],'rpe: ');
  is([by(7).rpeRaw,by(8).rpeRaw,by(9).rpeRaw],[10,100,70],'raw kept: ');
});
t('Garmin effort: an RPE 10 stored by the old reader is set aside, and importing the archive again writes the true one',async()=>{
  const A=boot(), p=await A.garminReadZip(await A.zipOpen(new Blob([makeExport(RPE_ACTS)])));
  A.importCommit([A.garminImportFile('old.zip',p)],{});
  const act=id=>A.ST.activities.find(a=>a.ext==='garmin:'+id);
  /* what the old reader left: raw 10 and raw 100 both as 10, no raw number */
  [7,8].forEach(id=>{const a=act(id);delete a.rpeRaw;a.rpe=10});
  delete act(9).rpeRaw;                                   // a 7 was read right; it stays 7
  A.ST.activities.push({id:'hand1',type:'run',date:'2025-11-01',rpe:10});   // not from Garmin: not touched
  is(A.normalizeGarminRpe(),2,'two set aside: ');
  is([act(7).rpe,act(8).rpe,act(7).rpeWas,act(8).rpeWas],[null,null,10,10],'no guess, old value kept aside: ');
  is(act(9).rpe,7,'a stored 7 is not ambiguous: ');
  is(A.ST.activities.find(a=>a.id==='hand1').rpe,10,'a hand-entered 10 stays: ');
  is(A.normalizeGarminRpe(),0,'idempotent: ');
  const plan=A.importPlan([A.garminImportFile('new.zip',p)],{});
  is(plan.files[0].n.fixed,3,'the archive repairs 7, 8 and gives 9 its raw: ');
  is(plan.files[0].n.acts,0,'and adds nothing: ');
  A.importCommit([A.garminImportFile('new.zip',p)],{});
  is([act(7).rpe,act(8).rpe,act(9).rpe],[1,10,7],'true values: ');
  is([act(7).rpeRaw,act(8).rpeRaw,act(7).rpeWas],[10,100,null],'raw written, aside cleared: ');
  is(A.ST.activities.filter(a=>/^garmin:[789]$/.test(a.ext||'')).length,3,'no duplicate: ');
  is(A.normalizeGarminRpe(),0,'a real RPE 10 with its raw number is left alone: ');
  is(A.importPlan([A.garminImportFile('again.zip',p)],{}).files[0].n.fixed,0,'nothing left to repair: ');
});

/* The day is constructed (test/snow-day.js): a watch that counted two runs itself, 255 and 257 m. */
t('a day on snow already here, without runs, gets them from the archive\'s own file; the climb and the load it had stay',async()=>{
  const D=require('./snow-day.js'), S0=1767517200, day={activityId:77,activityType:'resort_snowboarding',name:'Voss',startTimeLocal:(S0+3600)*1000,beginTimestamp:S0*1000,duration:2280000,elevationGain:56500,avgHr:131};
  const A=boot(); let p=await A.garminReadZip(await A.zipOpen(new Blob([makeExport([day])]))); A.importCommit([A.garminImportFile('old.zip',p)],{});
  const was=A.ST.activities[0]; is([was.type,was.elev,'runs' in was],['snowboard',565,false]);
  const file=D.dayFit({start:S0+20,down:512,vmax:16.4,splits:[{type:29,s:290,at:725,down:255,v:16.4},{type:29,s:541,at:1675,down:257,v:12.1}]});
  p=await A.garminReadZip(await A.zipOpen(new Blob([makeExport([day],file)]))); A.importCommit([A.garminImportFile('new.zip',p)],{});
  const a=A.ST.activities[0]; is([A.ST.activities.length,a.runs&&a.runs.map(r=>r.down),a.down,a.elev,'_start' in a],[1,[255,257],512,565,false]);
});

Promise.all(LATER).then(()=>{
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
});
