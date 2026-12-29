/* OVERHUMAN — Location, the arithmetic and the rules (domain/geo.js, docs/redesign/location.md).

   Ivan, 14 Dec: «Береться раз. Не постійно трекати. Перевіряти раз на місяць чи кілька.»
   On the real data the app ships: public/js/data/tz-country.js (IANA zone.tab) and
   public/data/cities.json (GeoNames cities1000). Expected values are worked out by hand:
   the distances from the radius (one degree of a meridian = π·R/180), the cities from a map.

     node test/location.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function near(a,b,d,m){if(!(Math.abs(a-b)<=d))throw new Error((m||'')+' got '+a+' want '+b+' ±'+d)}

/* The domain as the app loads it, with a store whose save() counts. */
function domain(){
  let saves=0;
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,RegExp,Intl,isFinite,
    ST:{profile:{name:'',bw:[],ms:[]}},save:()=>{saves++},
    stampAt:(()=>{let last=0;return()=>last=Math.max(Date.now(),last+1)})()};   // core/store.js: one decision, one later stamp
  vm.createContext(ctx);
  for(const f of ['public/js/data/tz-country.js','public/js/domain/geo.js'])
    vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'),ctx,{filename:f});
  vm.runInContext('globalThis.__g={locRows,locTzCountry,locCc,locDue,locVerdict,locKm,locNearest,locFind,locPlaces,locSetPlace,locClear,locGuess,locChecked,locPrefSet,'+
    'locPlace,locPref,localOffersOn,locShared,locCoachAnswer,locSummary,LOC_RECHECK_MS,LOC_RETRY_MS,get ST(){return ST},set ST(v){ST=v}}',ctx);
  const G=ctx.__g; G.saves=()=>saves; return G;
}
const CITIES=domain().locRows(JSON.parse(fs.readFileSync(path.join(ROOT,'public','data','cities.json'),'utf8')));
const D=864e5;

t('the time zone says the country, from the real zone.tab — and UTC says none',()=>{
  const G=domain();
  is(['Europe/Oslo','Europe/Kyiv','Europe/Kiev','America/Toronto','Europe/Stockholm','UTC','Etc/GMT+1',''].map(G.locTzCountry),
     ['NO','UA','UA','CA','SE','','','']);
});

t('the network country: two letters, and XX (unknown) and T1 (Tor) are none',()=>{
  const G=domain();
  is(['no','NO','XX','T1','NOR','',null].map(G.locCc),['NO','NO','','','','','']);
});

t('the distance is the great circle: a degree of a meridian and a quarter of the equator, by hand',()=>{
  const G=domain(), R=6371.0088;
  near(G.locKm(0,0,1,0),Math.PI*R/180,0.001,'one degree of latitude (111.195 km)');
  near(G.locKm(0,0,0,90),Math.PI*R/2,0.01,'a quarter of the equator (10 007.56 km)');
  /* Oslo to Bergen against the spherical law of cosines, an independent formula. */
  const r=Math.PI/180, a=[59.91,10.75], b=[60.39,5.32];
  const loc=R*Math.acos(Math.sin(a[0]*r)*Math.sin(b[0]*r)+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.cos((b[1]-a[1])*r));
  near(G.locKm(a[0],a[1],b[0],b[1]),loc,0.01,'Oslo–Bergen');
  near(loc,305,5,'Oslo–Bergen is about 305 km on a map');
});

t('"Use my location" turns a position into the nearest city of the real list',()=>{
  const G=domain();
  const name=c=>c&&c[1];
  is(name(G.locNearest(CITIES,59.9111,10.7528)),'Oslo','Oslo Central Station');
  is(name(G.locNearest(CITIES,60.3975,5.3235)),'Bergen','Bryggen, Bergen');
  is(name(G.locNearest(CITIES,50.4501,30.5234)),'Kyiv','Maidan, Kyiv');
  /* The Norwegian Sea halfway to Iceland: no town within 300 km. (64° N 2° W was the point while the
     list held only cities of 15 000+; Kirkja on the Faroes, 1 000 people, is 290 km from it.) The
     nearest towns to 66° N 2° W, from cities1000.txt by hand, are all more than 450 km away. */
  is(G.locNearest(CITIES,66.0,-2.0),null,'out at sea');
});

t('the city list: names in Ukrainian only where they are sure, never a Russian spelling',()=>{
  const by={}; CITIES.forEach(c=>{if(!by[c[1]+c[4]])by[c[1]+c[4]]=c});
  const uk=(n,cc)=>(by[n+cc]||[])[5];
  is(['Kyiv','Odesa','Dnipro','Lviv','Kharkiv','Lutsk','Kerch','Uman'].map(n=>uk(n,'UA')),
     ['Київ','Одеса','Дніпро','Львів','Харків','Луцьк','Керч','Умань']);
  is([uk('Oslo','NO'),uk('Bergen','NO'),uk('Paris','FR'),uk('Moscow','RU'),uk('Minsk','BY')],['Осло','Берген','Париж','',''],
     'outside Ukraine only the names written by hand');
  ok(!CITIES.some(c=>/[ыэёъ]/.test(c[5]||'')),'a Russian letter in a Ukrainian name');
});

t('the city search: the start of a word first, the country already chosen first, bigger first',()=>{
  const G=domain();
  is(G.locFind(CITIES,'berg','NO',3).map(c=>c[1]).slice(0,1),['Bergen']);
  is(G.locFind(CITIES,'київ','',1).map(c=>c[1]),['Kyiv'],'searched in Ukrainian');
  is(G.locFind(CITIES,'kyiv','',1).map(c=>c[1]),['Kyiv']);
  is(G.locFind(CITIES,'trom','NO',1).map(c=>c[1]),['Tromsø'],'ø without the accent typed');
  is(G.locFind(CITIES,'','NO',5),[],'nothing typed, nothing found');
});

/* Ivan, 23 Dec, on the maps search: «європа, норвегія». "Bess" gave Algeria, the USA and Russia. Distances by the haversine
   formula from the rows' own coordinates; the coordinates are the towns' published ones. */
const PLACES=(q,at,n)=>{const G=domain();return G.locPlaces(CITIES,q,at,'NO',n||3).map(c=>c[1]+' '+c[4])};
const OSLO={lat:59.91,lon:10.75}, NEWYORK={lat:40.71,lon:-74.01};
t('a place on the map, nobody\'s location known: Norway, then the rest of Europe, then the others',()=>{
  is(PLACES('bergen',null).slice(0,3),['Bergen NO','Bergen NL','Bergen DE']);
  is(PLACES('boston',null),['Boston GB','Boston Spa GB','Boston US'],'Boston in the USA is fourteen times bigger');
  is(PLACES('sandn',null)[0],'Sandnes NO');
  ok(!PLACES('bess',null).some(x=>/ (DZ|US)$/.test(x)),'Algeria or the USA above Europe: '+PLACES('bess',null));
});
t('a place on the map, the person in Norway: nearest first, and none outside Europe above a European one',()=>{
  const G=domain(), r=G.locPlaces(CITIES,'bess',OSLO,'NO',3), d=r.map(c=>G.locKm(OSLO.lat,OSLO.lon,c[2],c[3]));
  is(r.length,3); ok(d[0]<=d[1]&&d[1]<=d[2],'not nearest first: '+d); is(r[0][1],'Bessancourt');
  is(PLACES('boston',OSLO)[0],'Boston GB','the full name before Boston Spa, which is nearer');
  is(PLACES('lima',OSLO)[2],'Lima PE','a capital typed in full is not crowded out by Limal and Limavady');
});
t('a place on the map, the person outside Europe: what is near them first',()=>{
  is(PLACES('boston',NEWYORK)[0],'Boston US'); is(PLACES('bess',NEWYORK)[0],'Bessemer US');
  is(PLACES('bergen',NEWYORK,2),['Bergen US','Bergen NO']);
  /* Ceuta is in Spain's rows and in Africa: from Málaga, 36.72 -4.42, Morocco's Tétouan at 35.57 -5.37 is 154 km away. */
  is(PLACES('tetouan',{lat:36.72,lon:-4.42})[0],'Tétouan MA');
});

/* Ivan, 15 Dec: «я не можу обрати місто Восс чи будь-яке інше місто. Воно обирає лише Берген, Осло,
   якісь великі місця.» The list was GeoNames cities15000, and Voss has 5 571 people. */
t('a Norwegian town of 6,000 (Voss) could not be found',()=>{
  const G=domain();
  /* GeoNames' own row for Voss (cities1000.txt): 3131329, 60.62869, 6.41474, NO, 5 571 people.
     By hand: 60.63, 6.41 to a hundredth of a degree, 6 thousand people. */
  is(G.locFind(CITIES,'Voss','NO',1),[[3131329,'Voss',60.63,6.41,'NO','',6,'voss','']],'typed with Norway chosen');
  ok(G.locFind(CITIES,'voss','',5).some(c=>c[0]===3131329),'typed with no country chosen');
  /* A smaller town still: Sandnessjøen, 5 778 people, typed as a Norwegian keyboard and as an English one. */
  is(G.locFind(CITIES,'Sandnessjøen','NO',1).map(c=>c[0]),[3140301]);
  is(G.locFind(CITIES,'sandnessjoen','NO',1).map(c=>c[0]),[3140301]);
});

t('the places of 15,000 or more still come first: the small towns added below them push none out',()=>{
  const G=domain();
  /* Each of these starts more than thirty cities of 15 000+ people (San…, Ber…, New…), so all
     thirty found are of that size; and the list itself runs biggest first. */
  for(const q of ['san','ber','new'])
    ok(G.locFind(CITIES,q,'',30).every(c=>c[6]>=15),q+': a town under 15 000 among the first thirty');
  is(G.locFind(CITIES,'berg','NO',2).map(c=>c[1]),['Bergen','Berger'],'Bergen (294 000) before Berger (1 000)');
  is(G.locFind(CITIES,'os','NO',1).map(c=>c[1]),['Oslo']);
  ok(CITIES.every((c,i)=>!i||CITIES[i-1][6]>=c[6]),'the rows run biggest first');
  ok(CITIES.length>150000,'cities1000 has about 170 000 rows, got '+CITIES.length);
});

t('letters with marks are found typed with them and without: Tromsø, Ålesund, Svolvær',()=>{
  const G=domain();
  for(const q of ['Tromsø','Tromso','tromsø','TROMSO'])is(G.locFind(CITIES,q,'',1).map(c=>c[0]),[3133895],q);
  for(const q of ['Ålesund','Alesund','alesund'])is(G.locFind(CITIES,q,'NO',1).map(c=>c[0]),[3163392],q);
  for(const q of ['Svolvær','svolvaer'])is(G.locFind(CITIES,q,'NO',1).map(c=>c[0]),[3135020],q);
});

t('Ukrainian names are still found, the new small towns included',()=>{
  const G=domain();
  is(G.locFind(CITIES,'київ','',1).map(c=>c[0]),[703448]);
  is(G.locFind(CITIES,'осло','',1).map(c=>c[0]),[3143244]);
  is(G.locFind(CITIES,'берген','',1).map(c=>c[0]),[3161732]);
  /* Yaremche, 8 094 people, was not in cities15000: its Ukrainian name is matched by transliteration. */
  is(G.locFind(CITIES,'яремче','',1).map(c=>[c[0],c[1],c[5]]),[[709701,'Yaremche','Яремче']]);
});

t('the check is due once in 30 days, and a day after the signals disagreed',()=>{
  const G=domain(), now=Date.UTC(2026,11,14);
  G.ST.profile.loc={country:'NO',city:'Oslo',source:'list',confirmed:1,at:now-90*D,checkedAt:now-29*D};
  is(G.locDue(G.ST,now,0),false,'29 days');
  G.ST.profile.loc.checkedAt=now-31*D;
  is(G.locDue(G.ST,now,0),true,'31 days');
  is(G.locDue(G.ST,now,now-12*3600e3),false,'disagreed 12 hours ago');
  is(G.locDue(G.ST,now,now-25*3600e3),true,'disagreed 25 hours ago');
  G.ST.profile.loc={country:'',city:'',source:'none',confirmed:1,at:now-D,checkedAt:now-400*D};
  is(G.locDue(G.ST,now,0),false,'removed: never asked again, never guessed');
  delete G.ST.profile.loc;
  is(G.locDue(G.ST,now,0),true,'never asked: the guess is due');
  is([G.LOC_RECHECK_MS,G.LOC_RETRY_MS],[30*D,D]);
});

t('the verdict: guessed only when both signals agree, asked only when both point elsewhere',()=>{
  const G=domain(), now=Date.UTC(2026,11,14);
  is([G.locVerdict(G.ST,'NO','NO'),G.locVerdict(G.ST,'SE','NO'),G.locVerdict(G.ST,'','NO'),G.locVerdict(G.ST,'NO','')],
     ['guess','retry','retry','retry'],'nothing stored');
  G.ST.profile.loc={country:'NO',city:'Oslo',source:'list',confirmed:1,at:now-90*D,checkedAt:now-31*D};
  is(G.locVerdict(G.ST,'NO','NO'),'checked','both still say Norway');
  is(G.locVerdict(G.ST,'SE','NO'),'checked','a VPN in Sweden, the phone in Norway: it still fits');
  is(G.locVerdict(G.ST,'NO','SE'),'checked','the clock set to Sweden by hand');
  is(G.locVerdict(G.ST,'SE','SE'),'ask','both now say Sweden: the person is asked');
  is(G.locVerdict(G.ST,'SE','DE'),'retry','they disagree with each other: nothing');
});

t('a guess never overwrites anything, is not stamped, and a removal is a value',()=>{
  const G=domain(), now=Date.UTC(2026,11,14);
  ok(G.locGuess('NO',now),'nothing stored: guessed');
  is([G.ST.profile.loc.country,G.ST.profile.loc.source,G.ST.profile.loc.confirmed,G.ST.profile.loc.at],['NO','net',0,0],'the app\'s guess carries at 0');
  ok(!G.locGuess('SE',now),'a second guess over the first');
  G.locClear();
  is([G.ST.profile.loc.source,G.ST.profile.loc.country],['none',''],'removed is written down');
  ok(G.ST.profile.loc.at>0,'and stamped: it travels to the other devices');
  ok(!G.locGuess('NO',now),'a guess over a removal');
  is(G.locPlace(),null,'removed reads as nothing set');
});

t('no coordinates are ever kept: whatever is handed to the writer, only these fields are stored',()=>{
  const G=domain();
  G.locSetPlace({country:'no',city:'Oslo',cityId:3143244,source:'gps',lat:59.9111,lon:10.7528,accuracy:35,coords:{latitude:59.9}});
  is(Object.keys(G.ST.profile.loc).sort(),['at','checkedAt','city','cityId','cityUk','confirmed','country','source']);
  ok(!/59\.9|10\.75/.test(JSON.stringify(G.ST)),'a coordinate is in the state');
  is(G.ST.profile.loc.country,'NO');
});

t('the switches: offers on until turned off, friends off until turned on, the coach unasked; each stamped',()=>{
  const G=domain();
  is([G.localOffersOn(),G.locPref('share'),G.locCoachAnswer(),G.locShared()],[true,false,null,null],'nothing answered');
  G.locSetPlace({country:'NO',city:'Oslo',source:'list'});
  G.locPrefSet('offers',false); G.locPrefSet('share',true); G.locPrefSet('coach',false);
  is([G.localOffersOn(),G.locShared(),G.locCoachAnswer()],[false,{country:'NO',city:'Oslo'},false]);
  ['locOffers','locShare','locCoach'].forEach(k=>ok(G.ST.profile[k].at>0&&typeof G.ST.profile[k].on==='boolean',k+' is a value with its time'));
  G.locPrefSet('offers',true);
  is(G.ST.profile.locOffers.on,true,'turned back on is a value, not a deleted field');
  const s=G.locSummary();
  is([s.country,s.city,s.source,s.share,s.offers,s.coach],['NO','Oslo','list',true,true,false],'the one shape the admin panel reads');
});

t('reading writes nothing',()=>{
  const G=domain();
  const before=JSON.stringify(G.ST), n=G.saves();
  G.locPlace();G.localOffersOn();G.locShared();G.locSummary();G.locDue(G.ST,Date.now(),0);G.locVerdict(G.ST,'NO','NO');
  is(JSON.stringify(G.ST),before,'a read changed the state');
  is(G.saves(),n,'a read saved');
});

/* Static: the position is asked for once in one place, on a tap; it is watched in one place, only while a route is followed.
   Ivan, 24 Dec 2026, GPS only from Start to Finish: «GPS ДОЗВОЛЕНО лише від «Почати» до «Завершити», місце лишається на
   телефоні: не на сервер, не друзям, не в ШІ.» */
const files=[];
(function walk(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);
  if(fs.statSync(p).isDirectory()){if(f!=='vendor')walk(p)}else if(/\.(js|html)$/.test(f))files.push(p)}})(path.join(ROOT,'public'));
const code=f=>fs.readFileSync(f,'utf8').replace(/\/\*[^]*?\*\//g,''), rel=f=>path.relative(path.join(ROOT,'public','js'),f);
const PLACE=code(path.join(ROOT,'public/js/data/place-source.js')), ROUTE=code(path.join(ROOT,'public/js/ui/screen-routes.js')), MAPV=code(path.join(ROOT,'public/js/ui/map-view.js'));
/* one top-level function of a file, whole */
const fn=(s,name)=>{const m=new RegExp('^(?:async )?function '+name+'\\(.*$','m').exec(s); if(!m)throw new Error('no function '+name); return /\}\s*(\/\/.*)?$/.test(m[0])&&(m[0].match(/\{/g)||[]).length===(m[0].match(/\}/g)||[]).length?m[0]:s.slice(m.index,s.indexOf('\n}',m.index)+2)};
const inside=(s,call)=>{const out=[];for(const m of s.matchAll(/^(?:async )?function (\w+)\(/gm)){const b=fn(s,m[1]).replace(/^(?:async )?function \w+\(/,'');const n=b.split(call).length-1;if(n)out.push(m[1]+':'+n)}
  is(out.reduce((n,x)=>n+ +x.split(':')[1],0),s.split(call).length-1-(s.match(new RegExp('function '+call.replace(/\W/g,'\\$&'),'g'))||[]).length,call+' also stands outside a function');return out.sort()};

t('a route is watched in one file, by one call, and the way to stop it is given back with it; the only other watcher is a workout outdoors',()=>{
  const watch=[], clear=[];
  for(const f of files){const s=code(f);for(let i=s.split('watchPosition').length;i>1;i--)watch.push(rel(f));for(let i=s.split('clearWatch').length;i>1;i--)clear.push(rel(f))}
  is(watch.sort(),['data/gps.js','data/place-source.js'],'who watches (data/gps.js: a workout outdoors, which keeps no place; held by gps-live.test.js)'); is(clear.sort(),['data/gps.js','data/place-source.js','ui/play-tiles.js'],'who stops it (ui/play-tiles.js: the workout GPS asked again)');
  const on=[],off=[], src=vm.runInNewContext(PLACE+';PLACE_SRC',{navigator:{geolocation:{watchPosition:()=>{on.push(1);return 41},clearWatch:id=>{off.push(id)}}}});
  const stop=src.watch(()=>{},()=>{}); is([on.length,off.length],[1,0]); stop(); is(off,[41],'stopping does not clear the watch');
});
t('it starts from "Start" only, once the safety text is agreed to, and ends at "Finish" and with the screen',()=>{
  is(files.filter(f=>/PLACE_SRC\b/.test(code(f))).map(rel).sort(),['data/place-source.js','ui/screen-routes.js'],'who knows the source');
  is(inside(ROUTE,'PLACE_SRC.watch('),['rtAsk:1']); is(inside(ROUTE,'rtAsk('),['rtBeat:1','rtBegin:1'],'who begins the watch, or asks again');
  is(inside(ROUTE,'rtBegin('),['rtGo:1','rtSafeYes:1'],'who starts'); files.filter(f=>rel(f)!=='ui/screen-routes.js').forEach(f=>ok(!/\b(rtBegin|rtAsk|rtSafeYes)\b/.test(code(f)),rel(f)+' starts it'));
  ok(/if\(rtSafeOk\(\)\)rtBegin\(id,c\);else go\('trailSafe'/.test(fn(ROUTE,'rtGo')),'Start does not ask for the safety text'); ok(/trailSafe=\{v:RT_SAFE_V,at:stampAt\(\)\};save\(\);.*rtBegin\(/.test(fn(ROUTE,'rtSafeYes')),'the answer is not kept');
  ok(/^function rtBeat\(\)\{\s*const G=RT_GO; if\(!G\|\|!G\.at\)return;/.test(fn(ROUTE,'rtBeat')),'the beat asks with no route followed');
  const end=fn(ROUTE,'rtEnd'); ok(/if\(G\.w\)G\.w\(\)/.test(end)&&/clearInterval\(G\.beat\)/.test(end)&&/mapForget\(\)/.test(end),'the end does not stop the watch');
  ok(/function\(\)\{rtEnd\(\);back\(\)\}/.test(fn(ROUTE,'rtStop')),'Finish does not end it'); ok(/if\(now!=='trailGo'\)rtEnd\(\)/.test(fn(ROUTE,'routesAfterRender')),'leaving does not end it');
  ok(/NOT_RESUMABLE=\[[^\]]*'trailGo'/.test(fs.readFileSync(path.join(ROOT,'public/js/core/resume.js'),'utf8')),'the app opens on it by itself');
});
t('nothing where the position goes is saved or sent',()=>{
  const way=['rtBegin','rtEnd','rtPanel','rtPut','rtCentre','rtMoved','rtMark','rtBeat','rtAsk'].map(n=>fn(ROUTE,n)).concat(['mapWent','mapAcc','mapMe','mapForget'].map(n=>fn(MAPV,n)),PLACE).join('\n');
  const bad=way.match(/\b(fetch|save|saveUI|api|sendBeacon|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|mapKv\w*|trackPut|postMessage|console|viewSet|ST|NAV|CL)\b/g); is(bad,null,'on the way of the position');
  const reads=ROUTE.split('RT_GO').length-1, own=['rtStop','rtBegin','rtEnd','rtPanel','rtCentre','rtMoved','rtMark','rtBeat','rtAsk','rtAwake','viewTrailGo','routesAfterRender'].reduce((n,f)=>n+fn(ROUTE,f).split('RT_GO').length-1,0);
  is(reads-own,1,'RT_GO is read elsewhere too (1: where it is declared)'); files.filter(f=>rel(f)!=='ui/screen-routes.js').forEach(f=>ok(!/\bRT_GO\b/.test(code(f)),rel(f)+' reads RT_GO')); is(files.filter(f=>/\bMAPME\b/.test(code(f))).map(rel),['ui/map-view.js'],'who reads the mark');
});
t('the Geolocation API: one getCurrentPosition, in ui/screen-location.js',()=>{
  const get=[];
  for(const f of files){const n=(fs.readFileSync(f,'utf8').match(/getCurrentPosition\(/g)||[]).length; if(n)get.push(rel(f)+':'+n)}
  is(get,['ui/screen-location.js:1']);
  /* and the one call is reached only from the button's handler */
  const ui=fs.readFileSync(path.join(ROOT,'public','js','ui','screen-location.js'),'utf8');
  /* since 22 Dec also where a gym is linked to a place, and where the start of a workout looks which linked gym is near
     (Ivan: «прив'язувати локацію до залів… автоматично вибирається першим оцей зал»): these three, and
     the weather of a workout outdoors, for the person who asked for it here or let it (Ivan, 28 Dec; ui/weather.js), and no other */
  is((ui.match(/locPosition\(\)/g)||[]).length,1,'called once in ui/screen-location.js (locGpsWork)');
  is((ui.match(/function locPosition\(exact,fresh\)/g)||[]).length,1,'defined once');
  const calls={};files.filter(f=>f.endsWith('.js')).forEach(f=>{const s=fs.readFileSync(f,'utf8').replace(/function locPosition\(/g,'');const n=(s.match(/locPosition\(/g)||[]).length;if(n)calls[path.basename(f)]=n});
  /* and the Start of a planned route from "My location": asked in that tap, the moment guidance begins (Ivan, 24 Dec: GPS only
     from Start to Finish; ui/screen-route-plan.js rpGoNow), never while planning */
  is(calls,{'screen-gyms.js':2,'screen-location.js':1,'screen-route-plan.js':1,'weather.js':2},'who asks where the phone is');
  const rp=fs.readFileSync(path.join(ROOT,'public','js','ui','screen-route-plan.js'),'utf8');
  const go=rp.slice(rp.indexOf('async function rpGoNow('),rp.indexOf('\n}',rp.indexOf('async function rpGoNow('))); ok(go.indexOf('locPosition()')>0&&rp.split('locPosition(').length===2,'the planner asks only in its Start');
  ok(!/locGps\(|locPosition\(/.test(ui.slice(ui.indexOf('async function locOnOpen'))),'the check on app open reaches the Geolocation API');
});

t('the security headers let this page, and only this page, ask for the position',()=>{
  const h=fs.readFileSync(path.join(ROOT,'public','_headers'),'utf8'), w=fs.readFileSync(path.join(ROOT,'worker','headers.js'),'utf8');
  ok(/geolocation=\(self\)/.test(h)&&/geolocation=\(self\)/.test(w),'geolocation is not allowed for self in both');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
