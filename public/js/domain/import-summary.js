/* OVERHUMAN — TrainingPeaks: the summary table of workouts (.CSV) into activity records
   TrainingPeaks › Settings › Export Data › Workout Summary gives one row for each workout of a stretch of time, planned or
   done. Forty-five columns, the same in the eight exports of different people the shape was read from (24 Dec 2026):
   Title, WorkoutType, WorkoutDay, PlannedDuration, TimeTotalInHours, DistanceInMeters, HeartRateAverage, PowerAverage, Rpe …

   Taken: the sport, the day, time, distance, average and highest pulse, average power, effort, title, the person's own
   comment. Left out: TSS and IF (the load is counted here, one way for every source), minutes in zones (the borders are
   not in the file), pace and energy (they repeat time, distance and power), a coach's words, a runner's cadence (steps of one foot).
   There is no hour in it, only the day: whether a row is a workout already here is domain/act-merge.js.
   Pure: a table in, a parcel in the shape of rideParcel (domain/import-rides.js) out. */

const TPS_NEED=['workouttype','workoutday','timetotalinhours','distanceinmeters','plannedduration'];
const tpsIs=tbl=>!!tbl&&TPS_NEED.every(c=>tbl.head.indexOf(c)>=0);
/* TrainingPeaks' word -> [our kind, the watch's word for it]; null is a day off or a note, not a workout. */
const TPS_SPORT={bike:['bike','cycling'],mtb:['bike','mountain_biking'],run:['run','running'],swim:['swim','swimming'],walk:['walk','walking'],
  strength:['strength','strength_training'],'xc-ski':['ski','cross_country_skiing'],rowing:['other','rowing'],'day off':null,note:null};
function tpsParcel(tbl){
  const ix={}; tbl.head.forEach((h,i)=>{if(!(h in ix))ix[h]=i});
  const acts=[], no={unread:0,other:0,skip:0,date:0,short:0,cut:0,undone:0,ahead:0};
  tbl.rows.forEach(function(r){
    if(!r.some(x=>String(x||'').trim()))return;
    const s=c=>String(ix[c]==null||r[ix[c]]==null?'':r[ix[c]]).trim(), n=c=>{const v=s(c);return v!==''&&isFinite(+v)&&+v>0?+v:null};
    const word=s('workouttype').toLowerCase(), kind=Object.prototype.hasOwnProperty.call(TPS_SPORT,word)?TPS_SPORT[word]:['other','other'];
    if(!kind)return;                                                     // a day off is not left out, there was nothing in it
    const date=s('workoutday').slice(0,10), h=n('timetotalinhours');
    if(!/^\d{4}-\d\d-\d\d$/.test(date)||addDays(date,0)!==date||date<'1990-01-01'){no.date++;return}
    if(!h){no[date>=today()?'ahead':'undone']++;return}                  // planned, and nothing says it was done
    if(date>today()){no.date++;return}
    const sec=Math.round(h*3600); if(sec<RIDE_MIN){no.short++;return}
    const m=n('distanceinmeters'), a={type:kind[0],date:date,ext:['tp',date,word,sec,Math.round(m||0)].join(':'),source:'file',dur:Math.round(sec/6)/10,gtype:kind[1]};
    const put=(k,v)=>{if(v!=null&&Math.round(v)>0)a[k]=Math.round(v)};
    if(m&&a.type!=='strength'&&m>=5)a.dist=Math.round(m/10)/100;
    put('hr',n('heartrateaverage')); put('hrMax',n('heartratemax'));
    if(a.type==='bike'){put('pw',n('poweraverage'));put('cad',n('cadenceaverage'))}
    const e=n('rpe'); if(e>=1&&e<=10)a.rpe=Math.round(e);
    if(s('title'))a.name=s('title').slice(0,120);
    if(s('athletecomments'))a.note=s('athletecomments').slice(0,2000);
    acts.push(a);
  });
  acts.sort((x,y)=>x.date<y.date?1:x.date>y.date?-1:0);
  const byType={}; acts.forEach(a=>byType[a.type]=(byType[a.type]||0)+1);
  return{acts:acts,no:no,from:acts.length?acts[acts.length-1].date:null,to:acts.length?acts[0].date:null,
    n:{acts:acts.length,files:1,byType:byType,strength:byType.strength||0}};
}
