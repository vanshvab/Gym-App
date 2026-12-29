/* OVERHUMAN — the map on the ride, without guidance: where you are, which way you face, and the line you have ridden so far
   (Ivan, 29 Dec: «карти нема… я не бачу, куди я їду»; picture 2 approved, the map with tiles). No planned route and no turns:
   those wait on their own branch for the company form (ground rules 6.4).

   The line ridden is kept in memory only while the ride lasts, thinned to a point every RL_STEP metres, and dropped when the
   ride ends or the page is closed: never written, never sent (data/gps.js keeps only the last seconds; this is the same
   promise, longer). Under it, where the person is in one of My map's towns, that town's streets from the files that come
   with the app (public/data/explore); elsewhere the line alone, on the map's ground.

   For the ride's pages (ui/play-tiles.js):
     rideLiveFix(p)      each live fix {lat, lon, acc} of the ride, with the ride's own key (the start); returns nothing
     rideLive({compact}) the map slot, any height
     rideLiveDraw()      after the page is drawn: heading-up and close on the person
     rideLiveEnd()       the ride is over: the line is dropped */
const RL_STEP=8, RL_ZOOM=16;
let RL=null;      // {key, pts:[{lat,lon}], at, dir, town:{id, lines}|null, asked}
function rideLiveFix(key,p){
  if(!p||p.lat==null||!isFinite(p.lat)||!isFinite(p.lon))return;
  if(!RL||RL.key!==key)RL={key:key,pts:[],at:null,dir:null,town:null,asked:false};
  const last=RL.pts[RL.pts.length-1];
  if(!last||locKm(last.lat,last.lon,p.lat,p.lon)*1000>=RL_STEP){
    if(last)RL.dir=rlBearing(last,p);
    RL.pts.push({lat:p.lat,lon:p.lon});
  }
  RL.at={lat:p.lat,lon:p.lon,acc:p.acc,dir:RL.dir};
  if(!RL.asked){RL.asked=true;rideLiveTown(RL)}
}
const rlBearing=(a,b)=>{const r=Math.PI/180,y=Math.sin((b.lon-a.lon)*r)*Math.cos(b.lat*r),x=Math.cos(a.lat*r)*Math.sin(b.lat*r)-Math.sin(a.lat*r)*Math.cos(b.lat*r)*Math.cos((b.lon-a.lon)*r);return(Math.atan2(y,x)/r+360)%360};
function rideLiveEnd(){RL=null}
/* The town round the first fix, if My map has it: its streets, once. */
async function rideLiveTown(R){
  try{
    const ix=await exploreIndex(), p=R.at, one=((ix&&ix.explore)||[]).find(o=>o.box&&p.lon>=o.box[0]&&p.lon<=o.box[2]&&p.lat>=o.box[1]&&p.lat<=o.box[3]);
    if(!one||RL!==R)return;
    const d=await exploreJson(one.id+'.json'); if(RL!==R)return;
    R.town={id:one.id,lines:exploreRest(explorePlace(d),new Map()).map(l=>l.c)};
    if(document.querySelector('.rlv-map'))renderBg();
  }catch(e){}
}
function rideLive(o){
  const R=RL;
  mapWant({key:'live/'+(R?R.key:''),live:true,sport:'bike',routes:R&&R.pts.length>1?[{id:'trk',pts:R.pts}]:[],on:'trk',me:true,
    streets:R&&R.town?R.town.lines:null,at:R&&R.at?{lat:R.at.lat,lon:R.at.lon,z:RL_ZOOM}:{lat:59.91,lon:10.75,z:12}});
  return mapSlot({cls:'rlv-map'+(o&&o.compact?' compact':''),label:t('rlive.map')});
}
function rideLiveDraw(){const R=RL;if(R&&R.at)mapNav(R.at,R.dir,RL_ZOOM)}
