/* OVERHUMAN — a gym tied to a place: which gym a workout starts in (docs/team/specs/my-gyms.md).

   Ivan, 22 Dec: «Що могла прив'язувати локацію до залів. Тобто, якщо в локації на певній знаходиться людина, то
   автоматично вибирається першим оцей зал».

   A spot is {lat, lon}, cut to four decimals (about 11 m) before it is kept, one per gym id. Spots are never part of ST:
   ST is what the sync sends and what the backup file holds. They live under a key of this phone's own, one per owner of
   the phone's state, and the last position read is not kept at all.

   Pure: no DOM, no network, no storage. Reading the position and keeping the spots belong to the screen and to core. */

/* Ivan, 22 Dec: about 150 m. A big building and a phone's error indoors fit in it; the next block's gym does not.
   @source S255 */
const GYM_NEAR_M=150;
/* A reading less certain than this says a district, not a door: no spot is made of it and no gym is picked by it.
   @source S255 */
const GYM_FIX_M=150;
/* Four decimals of a degree: 11 m north to south, less east to west. @source S255 */
const GYM_SPOT_STEP=10000;

const gymNum=(x,m)=>typeof x==='number'&&isFinite(x)&&Math.abs(x)<=m;
/* A position as the phone gives it, {lat, lon, acc in metres}, as a spot; null when it is no use. */
function gymSpotOf(p){
  if(!p||!gymNum(p.lat,90)||!gymNum(p.lon,180)||(p.acc!=null&&!(p.acc<=GYM_FIX_M)))return null;
  const r=x=>Math.round(x*GYM_SPOT_STEP)/GYM_SPOT_STEP;
  return{lat:r(p.lat),lon:r(p.lon)};
}
/* The nearest linked gym within GYM_NEAR_M of a position, or ''. gyms: the records, archived ones (off) never count. */
function gymAtSpot(spots,gyms,p){
  if(!gymSpotOf(p))return'';
  let best='',bd=Infinity;
  Object.keys(spots||{}).forEach(function(id){
    const s=spots[id], g=(gyms||{})[id];
    if(!g||g.off||!s||!gymNum(s.lat,90)||!gymNum(s.lon,180))return;
    const d=locKm(p.lat,p.lon,s.lat,s.lon)*1000;
    if(d<=GYM_NEAR_M&&d<bd){bd=d;best=id}
  });
  return best;
}
