/* The phone as a bike computer (Ivan, 28 Dec: «щоб вони могли запускати і бачити все, що можна бачити на Garmin комп'ютері»):
   what its GPS makes of a real ride, laps, and the pause at a stop.

   The ride is one of a Garmin Edge 1000 (test/fixtures/rides): its positions go in, and the metres are compared with the ones the
   Garmin counted itself, taken from the other file of the same ride. The rest is worked out by hand on a line due north, where
   0.0001° is 11.1195 m.

     node test/gps-live.test.js                                                               */
const zlib=require('zlib');
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/view.js','core/private.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/activities.js','domain/endur-stats.js',
  'domain/thresholds.js','domain/train-load.js','domain/fuel.js','domain/workout-build.js','domain/swim-drills.js','domain/calendar.js','domain/sport-modes.js','domain/cardio.js','domain/step-play.js','domain/ble-session.js','domain/snow-runs.js','domain/import-tracks.js','domain/gps-live.js','domain/play-fields.js','data/api.js','data/sync.js'];
let NOW=new Date(2026,11,28,10,22,0).getTime();
class FakeDate extends Date{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return NOW}}
const mem={}, ctx={console,Math,Date:FakeDate,JSON,Object,Array,String,Number,Intl,encodeURIComponent,decodeURIComponent,navigator:{languages:['en-US']},RegExp,Promise,isNaN,parseFloat,parseInt,setTimeout:()=>0,clearTimeout(){},fetch:()=>Promise.reject(),
  document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},
  render(){},toast(){},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
vm.createContext(ctx);
const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const names=[...new Set([...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
vm.runInContext(src+'\n;globalThis.__a={'+names.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST},set ST(v){ST=v}};',ctx);
const A=ctx.__a;
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};


const near=(a,b,by,m)=>{if(!(Math.abs(a-b)<=by))throw new Error((m||'')+' got '+a+' want '+b+' ± '+by)};
const read=f=>zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures','rides',f))).toString();
const FIX=[...read('edge1000-pulse.gpx.gz').matchAll(/<trkpt lat="([^"]+)" lon="([^"]+)">\s*<ele>([^<]+)<\/ele>\s*<time>([^<]+)</g)].map(m=>({t:Date.parse(m[4]),lat:+m[1],lon:+m[2],acc:5,alt:+m[3],altAcc:5,spd:null}));
const OWN={}; [...read('edge1000-power.tcx.gz').matchAll(/<Time>([^<]+)<\/Time>(?:(?!<\/Trackpoint>)[\s\S])*?<DistanceMeters>([^<]+)</g)].forEach(m=>{OWN[Date.parse(m[1])]=+m[2]});
const T=s=>Date.parse('2020-06-01T'+s+'Z'), DEG=11.1195/1e-4;
/* metres north of a point, a fix a second */
const line=(l,o)=>l.map((m,i)=>Object.assign({t:i*1000,lat:50+m/DEG,lon:8,acc:5,alt:null,spd:null},o&&o(i)));
const feed=l=>{const G=A.gpsNew();l.forEach(f=>A.gpsAdd(G,f));return G};
const go=(k,plan)=>{A.ST=A.blank();A.ST.activities=[];A.ST.sessions=[];A.ST.settings.sportRun='';A.cardioStart(k,plan||{})};

t('a real ride: the metres and the speed are the Garmin’s own, the metres within 3 %, the speed within 1.5 km/h',()=>{
  is([FIX.length>90,Object.keys(OWN).length>90],[true,true],'the files were read'); const G=A.gpsNew(), m={};
  FIX.forEach(f=>{A.gpsAdd(G,f);m[f.t]=[G.live.m,G.live.kmh]});
  [['14:52:52.000','14:53:26.000'],['14:54:08.000','14:54:43.000']].forEach(([a,b])=>{const want=OWN[T(b)]-OWN[T(a)];near(m[T(b)][0]-m[T(a)][0],want,want*.03,a);near(m[T(b)][1],(OWN[T(b)]-OWN[T(b)-6000])/6*3.6,1.5,'km/h '+a)});
});
t('37 seconds with no fix in the middle of it: the way between is not known, not counted, and said',()=>{
  const G=feed(FIX), gap=FIX.map((f,i)=>i?(f.t-FIX[i-1].t)/1000:0).filter(x=>x>30); is(gap.length,1); is(G.gap,gap[0]); near(G.m,OWN[FIX[95].t]-OWN[FIX[0].t],25,'the Garmin did not count it either');
});
t('10 m in 2 seconds, 18 km/h; the phone’s own speed goes first where it gives one',()=>{
  const l=Array.from({length:21},(_,i)=>i*5); let G=feed(line(l)); near(G.live.m,100,.5); near(G.live.kmh,18,.2); G=feed(line(l,()=>({spd:4}))); near(G.live.kmh,14.4,1e-9);
});
t('a phone lying still drifts by a metre or two: no distance and no speed',()=>{const G=feed(line([0,1.2,-1,1.4,.5,-1.4,1,0,1.4,-1]));is([G.m,G.live.kmh],[0,0])});
t('a fix that is not sure, or 400 m away for a second, is left out; the third one there is believed',()=>{
  let G=feed(line([0,5,10,410,20,25])); near(G.m,25,.2); G=feed(line([0,5,500,15,20],i=>i===2?{acc:80}:null)); near(G.m,20,.2);
  G=feed(line([0,5,10,900,905,910,915,920])); near(G.m,20,.6,'10 m before and 10 after, the jump between is not a way');
});
t('paused, the way is not counted, and it goes on from where the person is',()=>{
  const G=A.gpsNew(), l=line([0,10,20,30,40,50,60]); l.forEach((f,i)=>A.gpsAdd(G,f,i>=3&&i<=4)); near(G.m,40,.1,'20 before the pause, 20 after');
});
t('a climb of 60 m over a kilometre is 6 %, a wave of 6 m is none, and what was climbed and descended are told apart',()=>{
  const l=Array.from({length:101},(_,i)=>i*10), G=feed(line(l,i=>({alt:200+i*.6}))); is(Math.round(G.live.up),51,'counted when it is sure, 10.2 m at a time, so up to 10 m short'); near(G.live.grade,6,.1); is(G.live.down,0);
  is(feed(line(l,i=>({alt:200+3*Math.sin(i)}))).live.up,0); const D=feed(line(l,i=>({alt:i<50?200+i:250-(i-50)}))); is([D.live.up,D.live.down].map(x=>Math.round(x/10)),[5,5]);
});
t('the signal lost for 5 seconds: the speed is gone, the metres stay; a wheel’s speed goes before the sky’s',()=>{
  const G=feed(line([0,10,20,30])); is(A.gpsNow(G,8000).kmh!=null,true); const n=A.gpsNow(G,8001); is([n.kmh,Math.round(n.m)],[null,30]); is(A.gpsJoin({w:200,kmh:31},A.gpsNow(G,4000)).kmh,31); is(A.gpsJoin({w:200,kmh:null},n).w,200); is(A.gpsNow(A.gpsNew(),0),null);
});
/* Greenwich, 21 June: 20:21 UTC; 21 December: 15:53; the equator at the equinox: ten past six; Tromsø in December: none (public almanacs) */
t('sunset where the phone is',()=>{
  const hm=(d,la,lo)=>{const s=A.gpsSunset(Date.parse(d+'T12:00:00Z'),la,lo);return s==null?null:(s-Date.parse(d+'T00:00:00Z'))/60000};
  near(hm('2026-06-21',51.48,0),20*60+21,3); near(hm('2026-12-21',51.48,0),15*60+53,3); near(hm('2026-03-20',0,0),18*60+11,3); is(hm('2026-12-21',69.65,18.96),null);
});
t('standing for 3 seconds stops the clock at the moment of the stop; moving starts it; Pause by hand stays',()=>{
  go('ride'); const t0=NOW, S={}, step=(s,kmh)=>{NOW=t0+s*1000;const x=A.gpsAuto(S,A.smoRun(),kmh,NOW);if(x==='pause')A.gpsAutoPause(S.since);if(x==='go')A.cardioGo(NOW);return x};
  is([[60,20],[61,1],[63,0],[64,0]].map(x=>step(...x)),['','','','pause']); is(A.smoRun().tp-t0,61000); NOW=t0+100e3; is(Math.round(A.plrMs(A.smoRun(),NOW)/1000),61);
  is([[101,10],[102,12]].map(x=>step(...x)),['','go']); is(!!A.smoRun().tp,false); NOW=t0+112e3; is(A.plrMs(A.smoRun(),NOW)/1000,71);
  A.cardioPause(NOW); is([[113,15],[114,15],[115,15]].map(x=>step(...x)),['','','']); is([5,5,5,5].map((k,i)=>A.gpsAuto({},A.smoRun(),null,NOW+i)),['','','',''],'no speed known: nothing is decided');
});
t('laps by the button, with a plan and without, through a pause, a reload and beside the step of the plan',()=>{
  go('ride'); const t0=NOW; NOW+=90e3; is(A.lapAdd(NOW,612.4),true); is(A.lapAdd(NOW+400,615),false,'a double tap is one lap'); A.cardioPause(NOW+30e3); NOW+=630e3; A.cardioGo(NOW); NOW+=30e3; A.lapAdd(NOW,1000);
  A.ST=JSON.parse(JSON.stringify(A.ST)); NOW+=10e3; is(A.lapList(A.smoRun(),NOW,1100),[{at:0,sec:90,m:612},{at:90,sec:60,m:388},{at:150,sec:10,m:100}]); is(A.smoRun().c.go,null);
  go('bike'); const e=A.calPut({date:A.today()},{id:'w1',name:'',sport:'bike',steps:A.stwIds([{k:'warm',dur:{t:'time',v:60},tgt:null},{k:'work',dur:{t:'time',v:600},tgt:null}])}); A.ST.settings.sportRun=''; A.cardioStart('bike',{plan:e.id});
  NOW+=30e3; A.lapAdd(NOW,null); A.plrHop(1); NOW+=5000; is([A.plrNow().pos.i,A.lapList(A.smoRun(),NOW).map(l=>[l.sec,l.m])],[1,[[30,null],[5,null]]]); A.lapAdd(NOW); is([A.smoRun().c.laps.length,A.smoRun().c.go.i,A.smoRun().c.plan],[2,1,e.id]);
});
t('a lap every kilometre ends on its mark, and starts again after one by the button; a hundred laps are kept',()=>{
  go('run'); const due=m=>A.lapDue(A.smoRun(),m,1); is([due(999),due(1004),due(null),A.lapDue(A.smoRun(),5000,0)],[0,1000,0,0]); NOW+=300e3; A.lapAdd(NOW,due(1004)); is([due(1999),due(2001)],[0,2000]); NOW+=60e3; A.lapAdd(NOW,1300); is([due(2200),due(2300)],[0,2300]);
  go('run'); for(let i=0;i<120;i++){NOW+=60e3;A.lapAdd(NOW,i*200)} is(A.smoRun().c.laps.length,100); is(A.ST.settings.sportRun.length<1500,true,'one string');
});
t('no place is kept: neither the state, nor what the screen reads, nor a session that ended has a position',()=>{
  go('ride'); const G=A.gpsNew(); FIX.forEach(f=>A.gpsAdd(G,f)); NOW+=60e3; A.lapAdd(NOW,G.live.m); A.cardioStop(NOW+1000);
  const out=JSON.stringify([A.ST,A.gpsNow(G,G.at),A.cardioRecord(A.smoRun(),{},'')]); if(/"l(at|on|ng)"/.test(out)||out.indexOf('52.15')>=0||out.indexOf('35.5')>=0)throw new Error('a position is in it');
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
