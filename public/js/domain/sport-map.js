/* OVERHUMAN — what sport an activity is: gym, bike, run, swim or other
   Ivan's rule (10 Dec, docs/redesign/ia.md): running of any kind is run; every
   way of riding is bike (e-bikes, indoor trainers, virtual, track, commuting,
   BMX, recumbent, hand cycles); pool and open water are swim; strength training
   is gym; EVERYTHING else is other — and an unknown type is never dropped, it
   goes to other with its own name as the subtype.

   The vocabulary is Garmin's own, from the FIT SDK profile (types.sport and
   types.subSport, FIT SDK 21.223, read 10 Dec 2026): a device writes these
   numbers into every activity file, and Garmin Connect's activity type keys are
   the same words in snake_case (trail_running = running + trail). So one table
   of rules over those words serves the .FIT file, the archive's JSON and the
   Starter push alike. docs/GARMIN-TYPES.md holds the decisions and the sources.

   Not an activity, so not imported (decided in docs/GARMIN-TYPES.md §2): a
   multisport container and its transitions (the legs are imported as their own
   sports), sleep, breathwork, meditation, an incident or assistance record, and
   being carried by a machine — driving, motorcycling, flying.
   Pure: words in, {sport, sub} out. No DOM. */

/* FIT sport number → its word, and sub_sport likewise (profile types). */
const SM_SPORT={0:'generic',1:'running',2:'cycling',3:'transition',4:'fitness_equipment',5:'swimming',10:'training',11:'walking',
  12:'cross_country_skiing',13:'alpine_skiing',14:'snowboarding',15:'rowing',16:'mountaineering',17:'hiking',18:'multisport',
  19:'paddling',20:'flying',21:'e_biking',22:'motorcycling',24:'driving',25:'golf',31:'rock_climbing',37:'stand_up_paddleboarding',
  38:'surfing',41:'kayaking',42:'rafting',43:'windsurfing',44:'kitesurfing',62:'hiit',64:'racket',67:'meditation',77:'wakesurfing',
  88:'canoeing'};
const SM_SUB={1:'treadmill',2:'street',3:'trail',4:'track',5:'spin',6:'indoor_cycling',7:'road',8:'mountain',9:'downhill',10:'recumbent',
  11:'cyclocross',12:'hand_cycling',13:'track_cycling',14:'indoor_rowing',15:'elliptical',16:'stair_climbing',17:'lap_swimming',
  18:'open_water',19:'flexibility_training',20:'strength_training',26:'cardio_training',27:'indoor_walking',28:'e_bike_fitness',
  29:'bmx',30:'casual_walking',31:'speed_walking',37:'backcountry',38:'resort',43:'yoga',44:'pilates',45:'indoor_running',46:'gravel_cycling',47:'e_bike_mountain',
  48:'commuting',49:'mixed_surface',58:'virtual_activity',59:'obstacle',62:'breathing',67:'ultra',70:'hiit',88:'indoor_hand_cycling',
  68:'indoor_climbing',69:'bouldering',84:'pickleball',85:'padel',94:'squash',123:'enduro',127:'e_bike_enduro'};
const SM_SKIP=/^(multi_?sport|transition(_v\d)?|.*_transition|sleep|breathwork|breathing|meditation|incident_detected|assistance|driving(_general)?|motorcycling|flying)$/;

/* One rule over Garmin's words. key: a Garmin Connect activity type key
   ("trail_running"), or "sport/sub" from a FIT file ("running/trail"). */
function sportOf(key){
  const k=String(key||'').trim().toLowerCase().replace(/[\s-]+/g,'_').replace(/\//g,'__');
  if(!k)return{sport:'other',sub:'unknown'};
  const [a,b]=k.split('__'), w=b?b:a, both=b?a+'_'+b:a;
  if(SM_SKIP.test(a)||(b&&SM_SKIP.test(b)))return null;
  const has=re=>re.test(both);
  if(has(/strength/))return{sport:'gym',sub:'strength'};
  if(has(/(^|_)(running|run)(_|$)|treadmill|ultra|obstacle/)&&!has(/wheelchair/))return{sport:'run',sub:smSub(w,a)};
  if(has(/cycling|biking|^bike|_bike|bmx|cyclocross|e_bike|virtual_ride|spin|hand_cycling/))return{sport:'bike',sub:smSub(w,a)};
  if(has(/swim|open_water|lap_swimming/))return{sport:'swim',sub:has(/open_water/)?'open_water':'pool'};
  return{sport:'other',sub:w==='generic'?a:w};
}
/* the subtype in plain words: what kind of run or ride. An e-bike is named as
   one first, whatever the terrain: its power is not the rider's alone. */
function smSub(w,a){
  const m=[[/treadmill|indoor_running/,'treadmill'],[/trail/,'trail'],[/track_cycling/,'track'],[/track/,'track'],[/virtual/,'virtual'],
    [/ultra/,'ultra'],[/obstacle/,'obstacle'],[/street|road/,'road'],[/e_bike/,'ebike'],[/gravel/,'gravel'],[/cyclocross/,'cyclocross'],[/mountain|enduro|downhill/,'mtb'],
    [/indoor_cycling|spin/,'indoor'],[/recumbent/,'recumbent'],[/bmx/,'bmx'],[/commut/,'commute'],[/hand_cycling/,'hand']];
  const s=w+' '+a; for(const [re,n] of m)if(re.test(s))return n;
  return a==='e_biking'?'ebike':'outdoor';
}
/* A FIT file's numbers → the same answer. */
const fitSportKey=(sport,sub)=>(sport==null?'generic':SM_SPORT[sport]||('sport_'+sport))+(sub?'/'+(SM_SUB[sub]||('sub_'+sub)):'');
const sportOfFit=(sport,sub)=>sportOf(fitSportKey(sport,sub));
