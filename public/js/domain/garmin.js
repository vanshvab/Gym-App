/* OVERHUMAN — the Garmin export, read
   What Garmin Connect's "Export your data" archive holds, and the part of it
   worth keeping. Shaped from a real archive, not from documentation — Garmin publishes none for it.

   Of 263 files and 18 000 FIT files, the useful part comes from:

     DI-Connect-Fitness/*_summarizedActivities.json   every activity, summarised
     DI-Connect-Aggregator/UDSFile_*.json             one row per day: resting HR,
                                                      steps, stress, Body Battery…
     DI-Connect-Wellness/*_sleepData.json             one row per night
     DI-Connect-Wellness/*_healthStatusData.json      overnight HRV
     DI-Connect-Metrics/TrainingReadinessDTO_*.json   readiness, several a day
     DI-Connect-Metrics/TrainingHistory_*.json        training status
     DI-Connect-Metrics/MetricsAcuteTrainingLoad_*    acute / chronic load
     DI-Connect-Metrics/MetricsMaxMetData_*           VO2max by sport
     DI-Connect-Uploaded-Files/*.zip → *.fit          the sets of strength sessions

   Left out on purpose: minute-by-minute monitoring FIT files (they repeat the
   day rows, and are 95% of the archive), golf, aviation, inReach, social,
   device backups, ECG, hydration estimates, race predictions, purchases,
   profile pictures. The lifestyle journal and body weight are real data but
   wait for their own step: the journal is health information and belongs in
   the intimate store; weight already has an import with its own overlap
   rules.

   Units in the export: distance and elevation in centimetres, durations in
   milliseconds, weights in grams, and "calories" in kilojoules — a 72-minute
   gym session reads 1630, which is 390 kcal.

   Pure: parsed JSON in, plain records out. Reading the zip is data/garmin.js.
*/

/* Garmin's activity type → this app's (domain/activities.js). null: not
   training, never imported. A type not listed becomes 'other'. */
const GARMIN_TYPE={
  running:'run',trail_running:'run',track_running:'run',street_running:'run',ultra_run:'run',virtual_run:'run',
  treadmill_running:'treadmill',indoor_running:'treadmill',
  cycling:'bike',road_biking:'bike',mountain_biking:'bike',gravel_cycling:'bike',cyclocross:'bike',e_bike_fitness:'bike',
  e_bike_mountain:'bike',bmx:'bike',recumbent_cycling:'bike',
  indoor_cycling:'spin',virtual_ride:'spin',
  lap_swimming:'swim',open_water_swimming:'swim',swimming:'swim',
  hiking:'hike',mountaineering:'hike',
  walking:'walk',casual_walking:'walk',speed_walking:'walk',
  resort_snowboarding:'snowboard',backcountry_snowboarding:'snowboard',
  resort_skiing:'ski',resort_skiing_snowboarding_ws:'ski',backcountry_skiing:'ski',cross_country_skiing_ws:'ski',
  skate_skiing_ws:'ski',cross_country_skiing:'ski',
  strength_training:'strength',
  multi_sport:null,transition:null,transition_v2:null,flying:null,incident_detected:null,assistance:null,
  breathwork:null,meditation:null,sleep:null,golf:null,driving_general:null,motorcycling:null
};
const garminKind=t=>Object.prototype.hasOwnProperty.call(GARMIN_TYPE,t)?GARMIN_TYPE[t]:'other';

/* Which file of the archive is which. Path, not name alone: the same name
   could sit anywhere in someone else's zip. */
const GARMIN_FILES=[
  ['acts',  /DI-Connect-Fitness\/[^/]*summarizedActivities\.json$/],
  ['uds',   /DI-Connect-Aggregator\/UDSFile_[^/]*\.json$/],
  ['sleep', /DI-Connect-Wellness\/[^/]*sleepData\.json$/],
  ['health',/DI-Connect-Wellness\/[^/]*healthStatusData\.json$/],
  ['ready', /DI-Connect-Metrics\/TrainingReadinessDTO_[^/]*\.json$/],
  ['status',/DI-Connect-Metrics\/TrainingHistory_[^/]*\.json$/],
  ['load',  /DI-Connect-Metrics\/MetricsAcuteTrainingLoad_[^/]*\.json$/],
  ['vo2',   /DI-Connect-Metrics\/MetricsMaxMetData_[^/]*\.json$/],
  ['fitzip',/DI-Connect-Uploaded-Files\/[^/]*\.zip$/]
];
function garminFileKind(name){
  for(const [k,re] of GARMIN_FILES)if(re.test(name))return k;
  return null;
}
const isGarminExport=names=>names.some(n=>garminFileKind(n)==='acts');

/* A Garmin "local" timestamp is the wall-clock time written as if it were
   UTC, so its ISO string is the local date and time as they were lived. */
const gLocal=ms=>{const d=new Date(+ms);return isNaN(d)?null:d.toISOString()};
const gDate=x=>{
  if(x==null)return null;
  if(typeof x==='string')return /^\d{4}-\d\d-\d\d/.test(x)?x.slice(0,10):null;
  /* a number is a midnight in ms; rounded to the nearest UTC day, so a local
     midnight written as 22:00Z the evening before still lands on its date */
  const s=gLocal(Math.round(+x/86400000)*86400000); return s?s.slice(0,10):null;
};
const gNum=(x,k,d)=>{x=+x;if(!isFinite(x)||x===0&&!k)return undefined;return d==null?x:Math.round(x*Math.pow(10,d))/Math.pow(10,d)};
const gList=data=>Array.isArray(data)?data:(data&&typeof data==='object'?[data]:[]);

/* 'WEIGHTED_BACK_SQUATS' → 'Weighted back squats'. Garmin's own exercise
   names are English; shown as they are until a session is linked to the
   catalogue, where the Ukrainian name lives. */
const gExName=s=>{if(s==='UNKNOWN')return'';s=String(s||'').replace(/_/g,' ').toLowerCase().trim();return s?s[0].toUpperCase()+s.slice(1):''};

/* ---------- one activity ---------- */
function garminActivity(a){
  if(!a||a.parent)return null;                       // a multisport container: its legs come on their own
  const type=garminKind(a.activityType);
  if(!type)return null;
  const start=gLocal(a.startTimeLocal);
  if(!start||!a.activityId)return null;
  const r={type:type,date:start.slice(0,10),t:start.slice(11,16),
    ext:'garmin:'+a.activityId,source:'garmin',gtype:String(a.activityType||'')};
  if(a.name)r.name=String(a.name).slice(0,60);
  const set=(k,v)=>{if(v!==undefined&&v!==null&&isFinite(v))r[k]=v};
  set('dur',gNum(a.duration/60000,0,1));
  if(type!=='strength')set('dist',gNum(a.distance/100000,0,2));
  set('elev',gNum(a.elevationGain/100,0,0));
  set('hr',gNum(a.avgHr,0,0)); set('hrMax',gNum(a.maxHr,0,0));
  set('kcal',gNum(a.calories/4.184,0,0));
  set('load',gNum(a.activityTrainingLoad,0,0));
  set('teA',gNum(a.aerobicTrainingEffect,0,1)); set('teN',gNum(a.anaerobicTrainingEffect,0,1));
  set('pw',gNum(a.avgPower,0,0)); set('np',gNum(a.normPower,0,0));
  set('cad',gNum(a.avgRunCadence||a.avgBikeCadence||a.avgSwimCadence,0,0));
  set('swolf',gNum(a.avgSwolf,0,0)); set('pool',gNum(a.poolLength/100,0,1));
  set('vo2',gNum(a.vO2MaxValue,0,0));
  /* Garmin Connect writes the felt effort as 10…100 (RPE × 10). Every value
     from 10 up is divided — the old `> 10` read raw 10 (RPE 1, "very light")
     as RPE 10. The raw number is kept so a stored value is never a guess. */
  if(a.workoutRpe){const raw=+a.workoutRpe; if(isFinite(raw)&&raw>0){r.rpeRaw=raw; set('rpe',gNum(raw>=10?raw/10:raw,0,0))}}
  const z=[1,2,3,4,5].map(i=>Math.round((+a['hrTimeInZone_'+i]||0)/1000));
  if(z.some(x=>x>0))r.zones=z;
  if(a.parentId)r.multi='garmin:'+a.parentId;
  if((type==='strength'||snowIs(r))&&a.beginTimestamp)r._start=Math.round(a.beginTimestamp/1000);   // to find its FIT file; not stored
  if(type==='strength'){
    const ex=(a.summarizedExerciseSets||[]).filter(e=>e&&e.category!=='WARM_UP'&&e.category!=='CARDIO'&&e.sets>0)
      .map(e=>({n:gExName(e.subCategory||e.category),cat:e.category||null,sub:e.subCategory||null,
                sets:e.sets,reps:e.reps||0,top:e.maxWeight?Math.round(e.maxWeight/10)/100:0}));
    if(ex.length)r.ex=ex;
  }
  return r;
}

/* ---------- strength sets from FIT ----------
   The FIT file numbers each exercise (category, subtype); the JSON names it.
   Neither carries the other's key, so the numbers are learned from the
   person's own archive: within one session, a run of FIT sets with the same
   numbers and the same set count, reps and top weight as one JSON exercise
   is that exercise. What is learned once names that pair everywhere. No
   table of Garmin's thousands of exercise codes is typed in from memory. */
function garminGroups(sets){
  const g=[];
  sets.filter(s=>s.active&&(s.reps||s.kg)).forEach(s=>{
    const last=g[g.length-1];
    if(last&&last.cat===s.cat&&last.sub===s.sub)last.sets.push(s);
    else g.push({cat:s.cat,sub:s.sub,sets:[s]});
  });
  return g;
}
function garminLearnNames(pairs){
  const map={};
  pairs.forEach(({ex,sets})=>{
    const used={};
    garminGroups(sets).forEach(gr=>{
      if(gr.cat==null)return;                          // no exercise recorded: nothing to learn a name for
      const reps=gr.sets.reduce((a,s)=>a+(s.reps||0),0), top=Math.max.apply(null,gr.sets.map(s=>s.kg||0));
      const i=ex.findIndex((e,j)=>!used[j]&&e.sets===gr.sets.length&&e.reps===reps&&Math.abs(e.top-top)<0.6);
      if(i<0)return;
      used[i]=1; map[gr.cat+':'+gr.sub]={cat:ex[i].cat,sub:ex[i].sub};
    });
  });
  return map;
}
/* The sessions' exercises, set by set, where the FIT file was found.
   The JSON summary is the later word: it holds edits made in Garmin Connect
   after the watch wrote the FIT, and timed sets the FIT counts as nothing.
   So each JSON exercise keeps its own figures and only gains its sets when a
   FIT group agrees with it on set count, reps and top weight. A session the
   JSON has no exercises for takes the FIT groups, named where the archive
   taught a name and left unnamed otherwise. */
function garminAttachSets(r,sets,names){
  const groups=garminGroups(sets); if(!groups.length)return;
  const reps=g=>g.sets.reduce((a,s)=>a+(s.reps||0),0), top=g=>Math.max.apply(null,g.sets.map(s=>s.kg||0));
  const sl=g=>g.sets.map(s=>[s.reps||0,s.kg||0]);
  if(r.ex&&r.ex.length){
    const used={}; let hit=0;
    r.ex.forEach(e=>{
      const i=groups.findIndex((g,j)=>!used[j]&&g.sets.length===e.sets&&reps(g)===e.reps&&Math.abs(top(g)-e.top)<0.6);
      if(i<0)return;
      used[i]=1; e.s=sl(groups[i]); hit++;
    });
    if(hit)r.fit=1;
    return;
  }
  r.ex=groups.map(gr=>{
    const nm=gr.cat==null?null:names[gr.cat+':'+gr.sub];
    return{n:nm?gExName(nm.sub||nm.cat):'',cat:nm?nm.cat:null,sub:nm?nm.sub:null,
      sets:gr.sets.length,reps:reps(gr),top:top(gr),s:sl(gr)};
  });
  r.fit=1;
}

/* ---------- days ----------
   One object per date with only the fields that day has. Several readiness
   readings a day: the morning one, which is what a day is planned on. */
function garminDays(src){
  const days={}, day=d=>days[d]||(days[d]={});
  const put=(d,k,v)=>{if(d&&v!==undefined&&v!==null&&v!==''&&!(typeof v==='number'&&!isFinite(v)))day(d)[k]=v};
  (src.uds||[]).forEach(u=>{
    const d=gDate(u.calendarDate); if(!d)return;
    put(d,'rhr',gNum(u.restingHeartRate||u.currentDayRestingHeartRate,0,0));
    put(d,'steps',gNum(u.totalSteps,0,0));
    put(d,'akcal',gNum(u.activeKilocalories,0,0));
    put(d,'spo2',gNum(u.averageSpo2Value,0,0));
    const im=(+u.moderateIntensityMinutes||0)+2*(+u.vigorousIntensityMinutes||0); if(im)put(d,'im',im);
    /* Garmin writes −1 / −2 for "not enough data": not a stress level, as the push reader knows too. */
    ((u.allDayStress||{}).aggregatorList||[]).forEach(a=>{if(a.type==='TOTAL'&&+a.averageStressLevel>=0)put(d,'stress',gNum(a.averageStressLevel,0,0))});
    const bb={};
    ((u.bodyBattery||{}).bodyBatteryStatList||[]).forEach(s=>{
      if(s.bodyBatteryStatType==='HIGHEST')bb.hi=s.statsValue;
      if(s.bodyBatteryStatType==='LOWEST')bb.lo=s.statsValue;
      if(s.bodyBatteryStatType==='SLEEPEND')bb.wake=s.statsValue;
    });
    if(Object.keys(bb).length)put(d,'bb',bb);
    put(d,'resp',gNum((u.respiration||{}).avgWakingRespirationValue,0,0));
  });
  (src.sleep||[]).forEach(s=>{
    const d=gDate(s.calendarDate); if(!d||s.deepSleepSeconds==null)return;
    const m=x=>Math.round((+x||0)/60);
    const sl={deep:m(s.deepSleepSeconds),light:m(s.lightSleepSeconds),rem:m(s.remSleepSeconds),awake:m(s.awakeSleepSeconds)};
    sl.total=sl.deep+sl.light+sl.rem;
    const sc=(s.sleepScores||{}).overallScore; if(sc!=null)sl.score=sc;
    const t=x=>{const v=Date.parse(String(x||'')+'Z');return isFinite(v)?Math.round(v/1000):undefined};
    if(t(s.sleepStartTimestampGMT))sl.s=t(s.sleepStartTimestampGMT);
    if(t(s.sleepEndTimestampGMT))sl.e=t(s.sleepEndTimestampGMT);
    if(sl.total>0)put(d,'sleep',sl);
  });
  (src.health||[]).forEach(h=>{
    const d=gDate(h.calendarDate);
    (h.metrics||[]).forEach(m=>{if(m.type==='HRV')put(d,'hrv',gNum(m.value,0,0))});
  });
  const morning={};
  (src.ready||[]).forEach(r=>{
    const d=gDate(r.calendarDate); if(!d||r.score==null)return;
    const am=r.inputContext==='AFTER_WAKEUP_RESET', t=String(r.timestamp||'');
    const was=morning[d];
    if(!was||(am&&!was.am)||(am===was.am&&t<was.t)){morning[d]={am:am,t:t};put(d,'ready',r.score)}
  });
  (src.status||[]).forEach(s=>{if(s.trainingStatus)put(gDate(s.calendarDate),'status',String(s.trainingStatus))});
  (src.load||[]).forEach(l=>{
    const d=gDate(l.calendarDate);
    put(d,'acute',gNum(l.dailyTrainingLoadAcute,1,0));
    put(d,'chronic',gNum(l.dailyTrainingLoadChronic,1,0));
    put(d,'acwr',gNum(l.dailyAcuteChronicWorkloadRatio,1,1));
  });
  (src.vo2||[]).forEach(v=>{
    const d=gDate(v.calendarDate), sp=String(v.sport||'');
    if(sp==='RUNNING')put(d,'vo2r',gNum(v.vo2MaxValue,0,0));
    else if(sp==='CYCLING')put(d,'vo2c',gNum(v.vo2MaxValue,0,0));
  });
  Object.keys(days).forEach(d=>{if(!Object.keys(days[d]).length)delete days[d]});
  return days;
}

/* ---------- the whole archive as one parcel ----------
   src: {acts:[...], uds:[...], …} as arrays of parsed records; fits: what
   fitRead() gave for each strength FIT file found; snow: what fitActivity() gave for the days on snow, whose runs, descent and
   top speed the archive's summaries are not known to hold. Nothing is written. */
function garminParcel(src,fits,snow){
  const acts=[], skipped={};
  const seen={};
  (src.acts||[]).forEach(a=>{
    const r=garminActivity(a);
    if(r&&seen[r.ext])return;                         // the same activity listed twice
    if(r){seen[r.ext]=1;acts.push(r)}
    else if(a&&!a.parent){const k=String(a.activityType||'?');skipped[k]=(skipped[k]||0)+1}
  });
  /* each strength session to its FIT file, by start time */
  const strength=acts.filter(a=>a.type==='strength'&&a._start), pairs=[], byStart=new Map();
  (fits||[]).forEach(f=>{if(f&&f.start)byStart.set(f.start,f)});
  const findFit=s=>{for(let d=0;d<=120;d++){const f=byStart.get(s+d)||byStart.get(s-d);if(f)return f}return null};
  strength.forEach(a=>{const f=findFit(a._start);if(f){a._fit=f;if(a.ex)pairs.push({ex:a.ex,sets:f.sets})}});
  const names=garminLearnNames(pairs);
  strength.forEach(a=>{if(a._fit)garminAttachSets(a,a._fit.sets,names)});
  const cut=strength.filter(a=>a._fit&&a._fit.cut).length;   // files that stop short: what survived is taken, and the person is told
  const hills=[].concat(...(snow||[]).map(o=>o&&o.legs||[])).filter(l=>l.start!=null&&snowKey(l.key));
  acts.filter(a=>a._start&&snowIs(a)).forEach(a=>{const l=hills.find(x=>Math.abs(x.start-a._start)<=120);if(l)Object.assign(a,snowOf(l))});
  acts.forEach(a=>{delete a._fit;delete a._start});
  acts.sort((x,y)=>(x.date+x.t)<(y.date+y.t)?1:-1);
  const days=garminDays(src), dk=Object.keys(days).sort();
  const dates=acts.map(a=>a.date).concat(dk).sort();
  const byType={}; acts.forEach(a=>byType[a.type]=(byType[a.type]||0)+1);
  return{acts:acts,days:days,skipped:skipped,from:dates[0]||null,to:dates[dates.length-1]||null,
    n:{cut:cut,acts:acts.length,strength:strength.length,sets:strength.filter(a=>a.fit).length,days:dk.length,byType:byType}};
}

/* ---------- effort read by the old rule ----------
   Until 11 Dec a raw Garmin effort of 10 (RPE 1) was stored as RPE 10 — 183 of
   Ivan's activities, at an average heart rate of 118. A stored 10 without its
   raw number cannot be told apart from a real RPE 10 (raw 100), so it is not
   guessed at: the value is set aside (`rpeWas`), `rpe` becomes null, and the
   next import of the archive writes the true one. Runs where state arrives
   (boot, after a sync); once marked (`rpeRaw` present) a record is left alone.
   Returns how many records changed. */
function normalizeGarminRpe(){
  let n=0;
  (ST.activities||[]).forEach(a=>{
    if(!a||a.src!=='Garmin'||'rpeRaw' in a)return;
    if(a.rpe===10){a.rpeWas=10;a.rpe=null;a.rpeRaw=null;n++}
  });
  return n;
}

/* ---------- what writing it would do ----------
   view: {activities, daily}. An activity already here by its Garmin id keeps
   every value it has — a second, newer archive adds only what is new. What
   it lacks, the archive fills in, field by field (audit G2, 15 Dec): an
   activity Garmin Connect pushed first carries no sets, load, zones or
   training effect, and stayed without them for good. A day
   already holding Garmin values takes the archive's (the newer export is the
   later word on the same watch); fields from other sources stay. */
function garminPlan(view,parcel,want,taken){
  want=want||{acts:true,days:true};
  const have={}; (view.activities||[]).forEach(a=>actExts(a).forEach(x=>{have[x]=a}));
  const files=(view.activities||[]).filter(a=>a&&a.source==='file');   // workouts that came as a file: this may be one of them
  (taken||[]).forEach(x=>have[x]=1);                  // what an earlier file of the same pick already adds
  const gone={}; (view.gone||[]).forEach(x=>gone[x]=1);
  /* claim: what this archive holds that is here already. Written by another
     import, it is still this one's too — undoing that other import must not
     take away what this archive also brought. */
  const out={acts:[],days:{},claim:{acts:[],days:[]},fix:[],fill:[],n:{acts:0,actsSame:0,actsGone:0,days:0,daysNew:0,daysSame:0,sets:0,fixed:0,filled:0}};
  const empty=v=>v===undefined||v===null||v==='';
  if(want.acts)parcel.acts.forEach(a=>{
    if(gone[a.ext]){out.n.actsGone++;return}
    if(have[a.ext]){
      out.n.actsSame++;out.claim.acts.push(a.ext);
      /* The one field an older reading got wrong: effort. An activity already
         here takes the archive's raw value, so importing the archive again
         repairs what the `> 10` rule stored. Nothing else is touched. */
      const o=have[a.ext];
      if(o!==1&&a.rpeRaw!=null&&(o.rpeRaw!==a.rpeRaw||o.rpe!==a.rpe)){out.fix.push({ext:a.ext,rpe:a.rpe==null?null:a.rpe,rpeRaw:a.rpeRaw});out.n.fixed++}
      if(o!==1){
        const f={}; Object.keys(a).forEach(k=>{if(k!=='rpe'&&k!=='rpeRaw'&&!empty(a[k])&&empty(o[k]))f[k]=a[k]});
        if(Object.keys(f).length){out.fill.push({ext:a.ext,f:f});out.n.filled++;if(f.fit)out.n.sets++}
      }
      return}
    const tw=actTwin(files.filter(x=>x.t||!out.fill.some(f=>f.src&&f.ext===x.ext)),a);
    if(tw&&tw.how==='same'){
      const tk=actTake(tw.a,a);      // the watch's way in place of the phone's (domain/act-merge.js)
      out.n.actsSame++; out.fill.push(Object.assign({ext:tw.a.ext,f:actFill(tw.a,a),src:a.ext},tk?{take:tk.f,was:tk.was}:{})); out.n.filled++; return;
    }
    out.acts.push(a); out.n.acts++; if(a.fit)out.n.sets++;
  });
  if(want.days){
    const daily=view.daily||{};
    Object.keys(parcel.days).forEach(d=>{
      const neu=parcel.days[d], old=daily[d];
      if(old&&Object.keys(neu).every(k=>JSON.stringify(old[k])===JSON.stringify(neu[k]))){out.n.daysSame++;out.claim.days.push(d);return}
      out.days[d]=neu; out.n.days++; if(!old)out.n.daysNew++;
    });
  }
  return out;
}