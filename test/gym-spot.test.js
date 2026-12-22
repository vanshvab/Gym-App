/* OVERHUMAN — the gym a workout starts in, by where the person is (domain/gym-spot.js).

   Distances are worked out by hand from the mean Earth radius of geo.js: one degree of a meridian is
   6371.0088 km · π / 180 = 111.195 km, so 0.001° north is 111.2 m and 0.0013° is 144.6 m, 0.0014° is 155.7 m.
   At 60° north a degree east is half as long: 0.002° east is 111.2 m.

     node test/gym-spot.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const ctx={console,ST:{profile:{}},save:()=>{throw new Error('it wrote the state')}};
vm.createContext(ctx);
for(const f of ['public/js/data/tz-country.js','public/js/domain/geo.js','public/js/domain/gym-spot.js'])
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'),ctx,{filename:f});
vm.runInContext('globalThis.G={gymSpotOf,gymAtSpot}',ctx);
const G=ctx.G;

const gyms={work:{id:'work'},home:{id:'home'},hotel:{id:'hotel',off:true}};
const spots={work:{lat:60,lon:10},home:{lat:60.01,lon:10}};       // 1.1 km apart
const at=(lat,lon,acc)=>({lat,lon,acc});

t('a spot keeps four decimals and nothing else of the reading',()=>is(G.gymSpotOf({lat:59.913868,lon:10.752245,acc:12,speed:1}),{lat:59.9139,lon:10.7522}));
t('a reading good to 2 km makes no spot; one good to 150 m does',()=>{is(G.gymSpotOf(at(60,10,2000)),null);is(G.gymSpotOf(at(60,10,150)),{lat:60,lon:10})});
t('no reading, or a broken one, makes no spot',()=>{is(G.gymSpotOf(null),null);is(G.gymSpotOf(at(NaN,10)),null);is(G.gymSpotOf(at(91,10)),null);is(G.gymSpotOf({lat:'60',lon:10}),null)});
t('145 m away is there, 156 m is not',()=>{is(G.gymAtSpot(spots,gyms,at(60.0013,10,10)),'work');is(G.gymAtSpot(spots,gyms,at(60.0014,10,10)),'')});
t('east to west is measured at its own latitude: 0.002° at 60° north is 111 m, not 222 m',()=>is(G.gymAtSpot(spots,gyms,at(60,10.002,10)),'work'));
t('of two gyms in reach, the nearer one',()=>is(G.gymAtSpot({work:{lat:60,lon:10},home:{lat:60.001,lon:10}},gyms,at(60.0008,10,10)),'home'));
t('an archived gym and a spot whose gym is gone never come up',()=>is(G.gymAtSpot({hotel:{lat:60,lon:10},lost:{lat:60,lon:10}},gyms,at(60,10,10)),''));
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
