/* OVERHUMAN — workout files written as XML: .TCX and .GPX
   Every watch, bike computer and training app can give one of these when it
   cannot give a .FIT (domain/fit.js). Both become the same shape fitActivity()
   returns — {fmt, dev, off, legs:[{key, start, timer, …, laps, recs}]} — and
   domain/import-rides.js makes the record.

     TCX  laps with their own totals (time, distance, calories, heart rate),
          then points; the sport is Running, Biking or Other.
     GPX  points only, and often no sport: time and distance are counted from
          the points here, and `key` is '' when the file does not say.

   Pure: text in, plain object out, no DOMParser — the reader runs in Node too. */

/* A small tree: {n: name without its prefix, a: attributes as text, c: children, t: text}. */
function trackXml(text){
  const root={n:'',a:'',c:[],t:''}, st=[root];
  const re=/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<!(?!\[)[^>]*>|<(\/?)([^\s>\/]+)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>|([^<]+)/g;
  let m;
  while((m=re.exec(text))){
    const top=st[st.length-1];
    if(m[1]!=null)top.t+=m[1];
    else if(m[6]!=null)top.t+=m[6];
    else if(m[3]){
      if(m[2]){if(st.length>1)st.pop();continue}
      const e={n:m[3].replace(/^.*:/,''),a:m[4]||'',c:[],t:''};
      top.c.push(e); if(!m[5])st.push(e);
    }
  }
  return root;
}
const trackKids=(e,n)=>e?e.c.filter(x=>x.n===n):[];
const trackKid=(e,n)=>e&&e.c.find(x=>x.n===n)||null;
/* the first of that name anywhere below: extensions nest differently in every app */
function trackDeep(e,n){
  if(!e)return null;
  for(const x of e.c){if(x.n===n)return x;const d=trackDeep(x,n);if(d)return d}
  return null;
}
const trackText=e=>e?xmlDecode(e.t).trim():'';
const trackNum=e=>{const s=trackText(e);if(s==='')return null;const x=+s;return isFinite(x)?x:null};
const trackTime=e=>{const x=Date.parse(trackText(e));return isFinite(x)?x/1000:null};
const trackAttr=(e,k)=>{const m=new RegExp('(?:^|\\s)'+k+'\\s*=\\s*("([^"]*)"|\'([^\']*)\')').exec(e?e.a:'');return m?xmlDecode(m[2]!=null?m[2]:m[3]):''};

/* 'tcx' | 'gpx' | null, by the root element near the top of the text. */
function trackKind(text){
  const m=/<(?:[\w.-]+:)?(TrainingCenterDatabase|gpx)[\s>]/.exec(String(text||'').slice(0,4000));
  return m?(m[1]==='gpx'?'gpx':'tcx'):null;
}
const TRACK_MAKER=[/garmin/i,'Garmin',/wahoo/i,'Wahoo',/zwift/i,'Zwift',/polar/i,'Polar',/suunto/i,'Suunto',/coros/i,'COROS',/strava/i,'Strava',
  /rouvy/i,'ROUVY',/mywhoosh/i,'MyWhoosh',/runkeeper/i,'Runkeeper',/komoot/i,'komoot',/hammerhead|karoo/i,'Hammerhead',/bryton/i,'Bryton',/slopes/i,'Slopes'];
function trackMaker(s){for(let i=0;i<TRACK_MAKER.length;i+=2)if(TRACK_MAKER[i].test(s))return TRACK_MAKER[i+1];return''}

function tcxActivity(text){
  const db=trackKid(trackXml(text),'TrainingCenterDatabase'); if(!db)return null;
  const o={fmt:'tcx',kind:4,dev:'',off:null,legs:[],cut:false}, list=[];
  trackKids(db,'Activities').forEach(as=>{
    list.push(...trackKids(as,'Activity'));
    trackKids(as,'MultiSportSession').forEach(ms=>ms.c.forEach(x=>list.push(...trackKids(x,'Activity'))));
  });
  list.forEach(a=>{
    if(!o.dev)o.dev=trackMaker(trackText(trackKid(trackKid(a,'Creator'),'Name')));
    const l={key:({Running:'running',Biking:'cycling'})[trackAttr(a,'Sport')]||'',start:trackTime(trackKid(a,'Id')),recs:[],laps:[]};
    let kcal=0;
    trackKids(a,'Lap').forEach(lap=>{
      const at=Date.parse(trackAttr(lap,'StartTime'))/1000, s=trackNum(trackKid(lap,'TotalTimeSeconds')), m=trackNum(trackKid(lap,'DistanceMeters'));
      l.laps.push({at:isFinite(at)?at:null,s:s,km:m==null?null:m/1000,hr:trackNum(trackKid(trackKid(lap,'AverageHeartRateBpm'),'Value')),
        hrMax:trackNum(trackKid(trackKid(lap,'MaximumHeartRateBpm'),'Value')),cad:trackNum(trackKid(lap,'Cadence'))});
      kcal+=trackNum(trackKid(lap,'Calories'))||0;
      trackKids(lap,'Track').forEach(tr=>trackKids(tr,'Trackpoint').forEach(p=>{
        const t=trackTime(trackKid(p,'Time')); if(t==null)return;
        const x=trackKid(p,'Extensions'), d=trackNum(trackKid(p,'DistanceMeters'));
        const at=trackKid(p,'Position');
        l.recs.push({t:t,lat:trackNum(trackKid(at,'LatitudeDegrees')),lon:trackNum(trackKid(at,'LongitudeDegrees')),hr:trackNum(trackKid(trackKid(p,'HeartRateBpm'),'Value')),alt:trackNum(trackKid(p,'AltitudeMeters')),km:d==null?null:d/1000,
          cad:x&&trackDeep(x,'RunCadence')?trackNum(trackDeep(x,'RunCadence')):trackNum(trackKid(p,'Cadence')),pw:x?trackNum(trackDeep(x,'Watts')):null});
      }));
    });
    const add=k=>l.laps.reduce((s,x)=>s+(x[k]||0),0);
    if(l.laps.length&&l.laps[0].at!=null)l.start=l.laps[0].at;      // Id is a name; the first lap's start is the time
    l.timer=add('s')||null; l.km=add('km')||null; l.kcal=kcal||null;
    o.legs.push(l);
  });
  return o;
}

/* Metres between two points on the Earth (haversine, mean radius). */
const TRACK_EARTH=6371008.8;  // @source S272
function trackStep(a,b){
  const r=Math.PI/180, la=(b.lat-a.lat)*r/2, lo=(b.lon-a.lon)*r/2;
  const h=Math.pow(Math.sin(la),2)+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.pow(Math.sin(lo),2);
  return 2*TRACK_EARTH*Math.asin(Math.min(1,Math.sqrt(h)));
}
/* The words apps put in <type>; a number is what Strava wrote for years. @source S274 */
const TRACK_SPORT=[[/e-?bik|ebike/i,'e_biking'],[/virtual.?rid/i,'cycling/virtual_activity'],[/cycl|bik|ride|^1$/i,'cycling'],[/trail.?run/i,'running/trail'],
  [/run|jog|^9$/i,'running'],[/swim|^16$/i,'swimming'],[/hik|^4$/i,'hiking'],[/walk|^10$/i,'walking'],[/snowboard/i,'snowboarding'],
  [/(back.?country|touring|randonn).{0,3}ski|ski.{0,3}(touring|mountaineer)/i,'backcountry_skiing'],[/(cross.?country|nordic|classic|skat\w*).{0,3}ski|roller.?ski|xc.?ski/i,'cross_country_skiing'],[/ski/i,'alpine_skiing']];
function trackSport(word){const w=String(word||'').trim();if(!w)return'';const f=TRACK_SPORT.find(x=>x[0].test(w));return f?f[1]:''}
/* One <trk> is one activity; its segments are the stretches between pauses. A
   track with no times is a route to follow, not something anyone did: no `start`. */
function gpxActivity(text){
  const g=trackKid(trackXml(text),'gpx'); if(!g)return null;
  const o={fmt:'gpx',kind:4,dev:trackMaker(trackAttr(g,'creator')),off:null,legs:[],cut:false};
  trackKids(g,'trk').forEach(trk=>{
    const l={key:trackSport(trackText(trackKid(trk,'type'))),start:null,recs:[],laps:[]};
    let m=0, sec=0;
    trackKids(trk,'trkseg').forEach(seg=>{
      let prev=null, first=null, last=null;
      trackKids(seg,'trkpt').forEach(p=>{
        const at={lat:parseFloat(trackAttr(p,'lat')),lon:parseFloat(trackAttr(p,'lon'))}, t=trackTime(trackKid(p,'time')), x=trackKid(p,'extensions');
        if(prev&&isFinite(at.lat)&&isFinite(at.lon))m+=trackStep(prev,at);
        if(isFinite(at.lat)&&isFinite(at.lon))prev=at;
        if(t==null)return;
        if(first==null)first=t; last=t;
        l.recs.push({t:t,lat:isFinite(at.lat)?at.lat:null,lon:isFinite(at.lon)?at.lon:null,km:m/1000,alt:trackNum(trackKid(p,'ele')),hr:x?trackNum(trackDeep(x,'hr')):null,cad:x?trackNum(trackDeep(x,'cad')):null,
          pw:x?trackNum(trackDeep(x,'PowerInWatts')||trackDeep(x,'power')||trackDeep(x,'watts')):null});
      });
      if(first!=null)sec+=Math.max(0,last-first);
    });
    if(!l.recs.length&&!m)return;                       // an empty track
    if(l.recs.length)l.start=l.recs[0].t;
    l.timer=sec||null; l.km=m/1000||null;
    o.legs.push(l);
  });
  return o;
}
