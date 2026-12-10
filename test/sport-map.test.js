/* OVERHUMAN — every Garmin activity type has a sport (domain/sport-map.js, T21)

   Expected answers are Ivan's rule (docs/redesign/ia.md, 10 Dec) applied by
   hand to Garmin's own words: the FIT SDK profile's sport/sub_sport (21.223)
   and the Garmin Connect type keys this app already meets in exports
   (domain/garmin.js GARMIN_TYPE). An invented type must come out as other with
   its own name, never dropped.

     node test/sport-map.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ctx={};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','public','js','domain','sport-map.js'),'utf8')+';globalThis.o={sportOf,sportOfFit};',ctx);
const {sportOf,sportOfFit}=ctx.o;
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))}
const S=(sport,sub)=>({sport,sub});

t('run: every kind of running, with what kind',()=>{
  for(const [k,sub] of [['running','outdoor'],['street_running','road'],['trail_running','trail'],['track_running','track'],['treadmill_running','treadmill'],
    ['indoor_running','treadmill'],['virtual_run','virtual'],['ultra_run','ultra'],['obstacle_run','obstacle']])is(sportOf(k),S('run',sub),k);
});
t('bike: every way of riding, an e-bike named as one first',()=>{
  for(const [k,sub] of [['cycling','outdoor'],['road_biking','road'],['mountain_biking','mtb'],['gravel_cycling','gravel'],['cyclocross','cyclocross'],
    ['indoor_cycling','indoor'],['virtual_ride','virtual'],['track_cycling','track'],['e_bike_fitness','ebike'],['e_bike_mountain','ebike'],
    ['bmx','bmx'],['recumbent_cycling','recumbent'],['hand_cycling','hand'],['bike_commuting','commute']])is(sportOf(k),S('bike',sub),k);
});
t('swim: pool and open water',()=>{
  is(sportOf('lap_swimming'),S('swim','pool')); is(sportOf('swimming'),S('swim','pool')); is(sportOf('open_water_swimming'),S('swim','open_water'));
});
t('gym is strength training; yoga, HIIT, rowing, hiking, skiing, golf and walking are other',()=>{
  is(sportOf('strength_training'),S('gym','strength'));
  for(const k of ['yoga','hiit','indoor_rowing','rowing','hiking','walking','casual_walking','resort_skiing','cross_country_skiing','golf','rock_climbing','soccer'])is(sportOf(k).sport,'other',k);
});
t('not an activity: the multisport container, transitions, sleep, breathing, meditation, being driven or flown',()=>{
  for(const k of ['multi_sport','transition','transition_v2','sleep','breathwork','meditation','incident_detected','assistance','driving_general','motorcycling','flying'])is(sportOf(k),null,k);
});
t('an unknown type is never lost: other, with its own name',()=>{
  is(sportOf('zorbing_downhill_v3'),S('other','zorbing_downhill_v3')); is(sportOf(''),S('other','unknown')); is(sportOf(null),S('other','unknown'));
});
t('a FIT file\'s numbers give the same answer (profile: 1 running, 2 cycling, 5 swimming, 10 training, 21 e_biking; sub 1 treadmill, 6 indoor_cycling, 18 open_water, 20 strength_training)',()=>{
  is(sportOfFit(1,1),S('run','treadmill')); is(sportOfFit(2,6),S('bike','indoor')); is(sportOfFit(21,0),S('bike','ebike'));
  is(sportOfFit(5,18),S('swim','open_water')); is(sportOfFit(10,20),S('gym','strength')); is(sportOfFit(18,0),null);
  is(sportOfFit(250,0),S('other','sport_250'),'a sport number the profile does not have yet');
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
