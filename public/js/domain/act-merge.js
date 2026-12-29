/* OVERHUMAN — the same workout from two sources is one workout
   A ride recorded by a watch reaches the app from Garmin and again as a file
   from the bike computer or from Zwift. Two records would count its Load, its
   minutes and its calories twice (docs/redesign/architecture.md 6.5,
   docs/team/specs/devices.md 4). So a record that arrives is first held
   against those already here:

     'same'   the same sport, begun within a few minutes and as long: one record.
              What the one here lacks is filled in; what it has stays.
     A record with a day and no hour is the same when the distance agrees too, or the length and the average pulse.
     'maybe'  it could be: they overlap for half of the shorter one, or are
              alike but whole hours apart (a file in another time zone), or the
              one here was typed by hand. The person is asked, nothing is merged silently.
     null     another workout.

   A record remembers every source it came from: `ext` and `srcs` [{ext, app}],
   so none of them brings it in again (actExts, domain/activities.js). Pure: records in, an answer out. */

const ACTM_START=5;      /* @source S270 — minutes between the two starts */
const ACTM_DUR=0.10;     /* @source S270 — share the lengths may differ by */
const ACTM_ALIKE=0.01;   /* @source S270 — the same length and distance, whatever the clock says */
const ACTM_GROUP={treadmill:'run',spin:'bike',walk:'foot',hike:'foot'};
const actmGroup=a=>ACTM_GROUP[a.type]||a.type;
const actmAt=a=>a&&a.date&&/^\d\d:\d\d/.test(a.t||'')?Date.parse(a.date+'T'+a.t.slice(0,5)+':00Z')/60000:null;   // minutes, on the wall clock
/* The moment itself, where a file told it: two devices set to different zones
   (Zwift writes none, a watch keeps the one it was in) agree on this and not on the clock. */
const actmMoment=a=>{const m=/(?:^|,)file:(\d+)/.exec(actExts(a).join(','));return m?+m[1]/60:null};

function actSame(a,b){
  if(!a||!b||!(a.dur>0)||!(b.dur>0))return null;
  /* Two records of one day on snow: a watch that sleeps on the lifts and an app that does not differ in length by hours, and one says
     ski where the other says snowboard. Nobody rides two hills at once, so to overlap is to be the same day. */
  const snow=snowIs(a)&&snowIs(b), ga=snow?'snow':actmGroup(a), gb=snow?'snow':actmGroup(b);
  if(ga!==gb&&ga!=='other'&&gb!=='other')return null;
  const near=(x,y,k)=>Math.abs(x-y)<=k*Math.max(x,y), hand=a.source==='manual'||b.source==='manual';
  const sa=actmAt(a), sb=actmAt(b), long=near(a.dur,b.dur,ACTM_DUR);
  if(sa==null||sb==null){
    if(ga!==gb||a.date!==b.date||!long)return null;
    /* A table knows the day and not the hour (domain/import-summary.js). The distance, or else the length and the average pulse, says it is the one. */
    const far=a.dist>0&&b.dist>0;
    return!hand&&(far?near(a.dist,b.dist,ACTM_ALIKE):a.hr>0&&b.hr>0&&Math.abs(a.hr-b.hr)<=1&&near(a.dur,b.dur,ACTM_ALIKE))?'same':'maybe';
  }
  const ma=actmMoment(a), mb=actmMoment(b), gaps=[sb-sa]; if(ma!=null&&mb!=null)gaps.push(mb-ma);      // minutes from a's start to b's
  if(long&&gaps.some(g=>Math.abs(g)<=ACTM_START))return hand||ga!==gb?'maybe':'same';
  if(gaps.some(g=>(Math.min(a.dur,g+b.dur)-Math.max(0,g))*2>=Math.min(a.dur,b.dur)))return snow&&!hand?'same':'maybe';
  /* the same ride written in another zone: alike to 1 %, the starts whole half-hours apart */
  const d=Math.abs(sa-sb), r=d%30;
  if(ga===gb&&d<=14*60+1&&(r<=1||r>=29)&&near(a.dur,b.dur,ACTM_ALIKE)&&a.dist>0&&b.dist>0&&near(a.dist,b.dist,ACTM_ALIKE))return'maybe';
  return null;
}
/* The best match in a list: {a, how} or null. 'same' beats 'maybe'. */
function actTwin(list,rec){
  let hit=null;
  const from=x=>String(x||'').split(':')[0], app=from(rec.ext);
  for(const a of list||[]){
    /* With no hour nothing tells two rides to work apart, so a row that already answers for one workout of a source is not its second one. */
    if(!a.t&&app&&actExts(a).some(x=>from(x)===app&&x!==rec.ext))continue;
    const how=actSame(a,rec);
    if(how==='same')return{a:a,how:how};
    if(how&&!hit)hit={a:a,how:how};
  }
  return hit;
}
/* What `from` has and `to` lacks. Zones are the exception: a watch's are
   counted against the watch's own maximum and ours against the app's, and
   train-load.js tells them apart by `source`, so they are not carried over. */
const ACTM_OWN={id:1,ext:1,source:1,src:1,srcs:1,imp:1,dev:1,via:1,zones:1,hrCov:1,date:1,t:1,type:1,gtype:1,ebike:1,phone:1};
function actFill(to,from){
  const f={}, no=v=>v===undefined||v===null||v==='';
  Object.keys(from).forEach(k=>{if(!ACTM_OWN[k]&&!no(from[k])&&(no(to[k])||Array.isArray(to[k])&&!to[k].length))f[k]=from[k]});
  /* What a table could not say: the hour, and the zones of a trace counted the same way as ours. */
  if(!to.t&&from.t)f.t=from.t;
  if(from.zones&&!to.zones&&from.source==='file'&&to.source==='file')f.zones=from.zones;
  return f;
}
/* Recorded by this phone (domain/trainer.js trnInto): outdoors its way and its climb are the phone's GPS. Older ones say only
   'Bluetooth' where a maker would stand. */
const actPhone=a=>!!a&&a.source==='file'&&(a.phone===1||a.dev==='Bluetooth');
/* The same workout from a watch or a bike computer and from the phone in a pocket: the device made for it gives the way and the
   climb (Ivan, 29 Dec: «GPS теж повинен братися з годинника або іншого приладу, який більш спеціалізований»). The pulse stays:
   a phone has none of its own, so the one it holds came from a strap. Indoors the phone's way is a sensor's, and it stays too.
   What `from` puts in place of what `to` has: {dist, elev}, and the old values so that undo gives them back. */
const ACTM_WAY=['dist','elev'];
function actTake(to,from){
  const f={}, was={};
  if(!actPhone(to)||actPhone(from)||to.place!=='out'||snowIs(to)||!(from.source==='file'||from.source==='garmin'))return null;
  ACTM_WAY.forEach(k=>{if(from[k]>0&&to[k]>0&&from[k]!==to[k]){f[k]=from[k];was[k]=to[k]}});
  return Object.keys(f).length?{f:f,was:was}:null;
}
/* The source as the person knows it: the maker the file names, else "File". */
const actFileSrc=a=>a&&a.dev?String(a.dev):t('acts.srcFile');
