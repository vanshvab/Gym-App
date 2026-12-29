/* OVERHUMAN — workout files from any device: .FIT, .TCX, .GPX

   Ivan, 22 Dec: «маємо бути готові до всього, і старого обладнання і нового. і професійних атлетів і аматорів».
   Files that real devices wrote (test/fixtures/rides/README.md), against numbers
   worked out without the app (expected.py: another decoder, a slow search for
   the best efforts). Then the rule that one workout from two sources is one.

     node test/ride-files.test.js                                          */
process.env.TZ='Europe/Kyiv';
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib');
const JS=path.join(__dirname,'..','public','js'), FX=path.join(__dirname,'fixtures','rides');
const FILES=['core/dates.js','domain/activities.js','domain/act-merge.js','domain/sport-map.js','domain/ble-session.js','domain/fit.js','domain/garmin.js','domain/imports.js','domain/import-tracks.js','domain/ride-trace.js','domain/snow-runs.js','domain/import-rides.js'];
const ctx={console,Math,Date,JSON,Object,Array,String,Number,DataView,Uint8Array,Int16Array,Uint16Array,Uint32Array,Float64Array,RegExp,isFinite,parseFloat,parseInt,Set,Map};
vm.createContext(ctx);
vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n')+
  '\n;globalThis.A={fitActivity,trackKind,tcxActivity,gpxActivity,rideParcel,ridePlan,actSame,garminActivity,garminPlan}',ctx);
const A=ctx.A, E=JSON.parse(fs.readFileSync(path.join(FX,'expected.json'),'utf8'));
let pass=0,fail=0;
const S=x=>JSON.stringify(x);
const is=(got,want,what)=>{if(S(got)===S(want)){pass++;console.log('PASS '+what)}else{fail++;console.log('FAIL '+what+' — got '+S(got)+', want '+S(want))}};
const raw=f=>zlib.gunzipSync(fs.readFileSync(path.join(FX,f)));
const open=f=>{const b=raw(f);if(/\.fit/.test(f))return A.fitActivity(new Uint8Array(b));const s=b.toString();return A.trackKind(s)==='gpx'?A.gpxActivity(s):A.tcxActivity(s)};
const MAX=190, parcel=(...f)=>A.rideParcel(f.map(x=>({name:x,o:typeof x==='string'?open(x):x})),()=>MAX);
const one=f=>parcel(f).acts[0];
const R=(x,d)=>{const p=Math.pow(10,d||0);return Math.round(x*p)/p};

/* ---------- each device against the other decoder ---------- */
const totals=(f,name)=>{
  const a=one(f), s=E[f].sessions[0], o=k=>s[k]>0?s[k]:undefined;
  is([a.dur,a.dist,a.hr,a.hrMax,a.pw,a.cad,a.elev,a.kcal],
    [R(R(s.total_timer_time)/60,1),s.total_distance>0?R(s.total_distance/1000,2):undefined,o('avg_heart_rate'),o('max_heart_rate'),o('avg_power'),o('avg_cadence'),o('total_ascent'),o('total_calories')],
    name+': time, distance, pulse, power, cadence, climb and calories as the device wrote them');
  return a;
};
const ed=totals('garmin-edge810-power.fit.gz','Garmin Edge with a power meter');
totals('garmin-edge800-indoor.fit.gz','Garmin Edge on a trainer');
const zw=totals('zwift.fit.gz','Zwift');
const wa=totals('wahoo-elemnt.fit.gz','Wahoo ELEMNT');
const fr=totals('garmin-fr70-run.fit.gz','a 2012 Garmin watch');
const po=totals('garmin-pool.fit.gz','Garmin in the pool');
for(const f of ['garmin-edge810-power.fit.gz','garmin-edge800-indoor.fit.gz','wahoo-elemnt.fit.gz','zwift.fit.gz'])
  is(one(f).best,Object.fromEntries(Object.entries(E[f].best).map(([k,v])=>[k,R(v)])),f+': the best watts for 5 s to 1 h, as the slow search finds them; none across a pause');
is([ed.np,wa.np,zw.np],[301,157,R(E['zwift.fit.gz'].np)],'weighted power: the device\'s own, and counted from the trace where Zwift gives none');
for(const f of ['garmin-edge810-power.fit.gz','garmin-fr70-run.fit.gz','wahoo-elemnt.fit.gz'])
  is(one(f).zones,E[f].z190,f+': seconds in the five zones of a maximum of 190');
is([zw.hr,zw.zones,po.zones],[undefined,undefined,undefined],'a pulse of 0, or none in the trace, is no pulse and no zones');
is(ed.laps.length,8,'eight laps');
is(ed.laps.slice(0,3).map(l=>[l.s,l.km,l.hr,l.pw]),E['garmin-edge810-power.fit.gz'].lap3.map(l=>[R(l[0]),R(l[1]/1000,2),l[2],l[3]]),'the first three laps: seconds, km, pulse, watts');
is([wa.laps,zw.laps],[undefined,undefined],'one lap is the whole ride and is not repeated');

const climb=(...alt)=>A.rideParcel([{name:'x',o:{fmt:'gpx',off:0,legs:[{key:'cycling',start:1376676312,laps:[],recs:alt.map((h,i)=>({t:1376676312+i*10,alt:h}))}]}}],()=>null).acts[0].elev;
is([climb(100,102,100,103,99,102,100,101),climb(100,102,99,104,101,108,90,95)],[undefined,17],'climb where the device gives none: a height that trembles is no climb; 99 to 104, 101 to 108 and 90 to 95 are 17 m');

/* ---------- when it was, on the clock of the person ---------- */
is([wa.date,wa.t],['2019-02-17','14:26'],'Wahoo says UTC+8: 06:26 UTC was 14:26');
is([po.date,po.t],['2016-08-13','07:10'],'the pool, UTC−6: 13:10 UTC was 07:10');
is([ed.date,ed.t],['2013-08-16','21:05'],'the Edge does not say: 18:05 UTC on a phone in Kyiv');
is([zw.date,zw.t],['2017-10-05','03:04'],'Zwift says 1989: not believed, the phone\'s zone is used');
is([fr.date,fr.t],['2012-02-13','11:16'],'an old watch counts seconds since switched on: 12:21:03 at the end, 3887 s after the start');
const co=one('coros-pace2.fit.gz');
is([co.dev,co.type,co.t],['COROS','bike','13:10'],'COROS writes UTC as its local time: 11:10 UTC is 13:10 in Kyiv, not 11:10');

/* ---------- what the sport is ---------- */
const tri=parcel('garmin-triathlon.fit.gz');
is([tri.acts.map(a=>a.type),tri.no.skip],[['bike','run','run','other'],3],'a triathlon is its legs; three transitions are left out');
is(tri.acts.map(a=>a.dist),[28.93,12.74,2.25,25.07],'each leg with its own distance');
/* swim, T1, run, T1b, run, T2, bike: starts 1440844224 -> 1440844560, 1440846856 -> 1440846861, 1440853627 -> 1440853897 (expected.json) */
const legs=tri.acts.slice().sort((a,b)=>a.leg-b.leg);
is(legs.map(a=>[a.leg,a.dist,a.tr||null]),[[1,25.07,null],[2,2.25,336],[3,12.74,5],[4,28.93,270]],'the legs are numbered as they were done, each with the seconds of the transition before it');
is([new Set(legs.map(a=>a.multi)).size,!!legs[0].multi,legs.every(a=>a.multi!==a.ext)],[1,true,true],'one event joins the four legs');
is(tri.acts.reduce((s,a)=>s+Math.round(a.dur*60),0),[11738.24,2294.84,6764.48,3211].reduce((s,x)=>s+Math.round(x/6)*6,0),'the transitions add no minutes');
is([zw,ed,po,co].map(a=>[a.multi,a.leg,a.tr]),[[],[],[],[]].map(()=>[undefined,undefined,undefined]),'one workout alone is no event');
{
  const S0=1440000000, leg=(key,at,timer)=>({key:key,start:S0+at,timer:timer,km:5,recs:[],laps:[]});
  const of=l=>A.rideParcel([{name:'x',o:{fmt:'fit',kind:4,dev:'',off:0,legs:l,cut:false}}],()=>MAX).acts.slice().sort((a,b)=>a.leg-b.leg).map(a=>[a.type,a.leg,a.tr]);
  is(of([leg('transition',0,60),leg('running',60,600)]),[['run',undefined,undefined]],'a transition and one run: no event');
  is(of([leg('cycling',0,600),leg('transition',600,40),leg('transition',660,30),leg('running',700,600)]),[['bike',1,undefined],['run',2,100]],'a transition recorded in two parts is one, its pause counted');
  is(of([leg('cycling',0,600),leg('transition',600,40),leg('running',640,20),leg('running',700,600)]),[['bike',1,undefined],['run',2,undefined]],'a leg pressed by mistake after it: the time is not given to the next leg');
}
{const g=A.ridePlan({activities:[],gone:[]},tri,{});is([g.acts.length,g.maybe.length],[4,0],'the first leg says it ran into the second: still four workouts, and nothing is asked')}
is([zw.type,ed.type,po.type,po.pool],['spin','bike','swim',25],'Zwift is indoor riding, the pool is a swim of 25 m lengths');
const none=f=>{const p=parcel(f);return[p.acts.length,p.no.other,p.no.date>0]};
is(none('planned-workout.fit.gz'),[0,1,false],'a planned workout is not a done one');
is(none('route.gpx.gz'),[0,0,true],'a route with no times is not a workout');

/* ---------- TCX and GPX ---------- */
const tc=one('run.tcx.gz'), te=E['run.tcx.gz'];
is([tc.type,tc.date,tc.t,tc.dur,tc.dist,tc.kcal,tc.hrMax,tc.laps.length],['run','2012-12-26','23:29',R(te.secs/60,1),R(te.m/1000,2),te.kcal,te.hrMax,te.laps],'TCX: the sum of its laps');
const ot=one('other.tcx.gz');
is([ot.type,ot.gtype,ot.hrMax],['other',undefined,E['other.tcx.gz'].hrMax],'TCX "Other": the sport is left to the person');
const gx=open('track.gpx.gz'), sum=k=>gx.legs.reduce((s,l)=>s+(l[k]||0),0);
is([R(sum('km')*1000,1),sum('timer')],[R(E['track.gpx.gz'].m,1),E['track.gpx.gz'].secs],'GPX: distance and time from its points, as the vector formula gives them');
const ext='<?xml version="1.0"?><gpx creator="Garmin Connect" xmlns:ns3="x"><trk><type>road_biking</type><trkseg>'+[0,1,2].map(i=>'<trkpt lat="50.0" lon="'+(30+i/1000)+'"><ele>100</ele><time>2026-05-01T06:0'+i+':00Z</time><extensions><power>20'+i+'</power><ns3:TrackPointExtension><ns3:hr>14'+i+'</ns3:hr><ns3:cad>8'+i+'</ns3:cad></ns3:TrackPointExtension></extensions></trkpt>').join('')+'</trkseg></trk></gpx>';
const gp=A.gpxActivity(ext).legs[0];
is([gp.key,gp.recs.map(r=>[r.hr,r.cad,r.pw])],['cycling',[[140,80,200],[141,81,201],[142,82,202]]],'GPX extensions: pulse, cadence and power, whatever their prefix');

is(['1','4','9','10','16','77',''].map(n=>A.gpxActivity(ext.replace('road_biking',n)).legs[0].key),['cycling','hiking','running','walking','swimming','',''],'GPX sports written as numbers, as Strava did; an unknown one is left to the person');

/* ---------- damaged files ---------- */
const lost=raw('garmin-edge810-power.fit.gz'), mark=Buffer.alloc(4); mark.writeUInt32LE(E['garmin-edge810-power.fit.gz'].sessions[0].start_time-631065600);
lost.fill(0xff,lost.lastIndexOf(mark),lost.lastIndexOf(mark)+4);
const lo=A.rideParcel([{o:A.fitActivity(new Uint8Array(lost))}],()=>MAX).acts[0]||{};
is([lo.date,lo.t,lo.dur],[ed.date,ed.t,ed.dur],'totals with no start time: it is the first reading\'s, the ride is not lost');
const cut=A.fitActivity(new Uint8Array(raw('garmin-edge810-power.fit.gz')).subarray(0,120000)), ca=A.rideParcel([{o:cut}],()=>MAX).acts[0];
is([cut.cut,ca&&ca.type,ca&&ca.gtype,ca&&ca.date,ca&&ca.dur>40&&ca.dur<78.3,ca&&ca.pw>200],[true,'other',undefined,'2013-08-16',true,true],
  'a file cut short (the battery died) still gives the ride up to there, with its power; the sport stood at the end, so it is asked');
is([cut,A.fitActivity(new Uint8Array(raw('garmin-edge810-power.fit.gz')))].map(o=>A.rideParcel([{o:o}],()=>MAX).no.cut),[1,0],'and the person is told: the file is counted as cut, a whole one is not');
is(parcel(null,{fmt:'fit',kind:4,legs:[]}).no.unread,2,'an unreadable file is counted, not lost silently');

/* ---------- one workout, two sources ---------- */
const s0=E['garmin-edge810-power.fit.gz'].sessions[0];
const gj=(o)=>A.garminActivity(Object.assign({activityId:77,activityType:'cycling',startTimeLocal:Date.UTC(2013,7,16,21,5,10),duration:s0.total_timer_time*1000,distance:s0.total_distance*100,avgHr:154,maxHr:176,calories:1293*4.184,hrTimeInZone_1:4700000},o));
const G=Object.assign({id:'g1'},gj());
const P=parcel('garmin-edge810-power.fit.gz');
let pl=A.ridePlan({activities:[G]},P);
is([pl.acts.length,pl.fill.length,pl.fill[0]&&pl.fill[0].id,Object.keys(pl.fill[0]?pl.fill[0].f:{}).sort()],[0,1,'g1',['best','cad','elev','laps','np','pw']],
  'the ride is here from Garmin: the file adds no second one, only what Garmin\'s lacks, and not its zones');
is(A.ridePlan({activities:[Object.assign({},G,{srcs:[{ext:P.acts[0].ext}]})]},P).n.same,1,'the same file again: nothing to do');
is(A.ridePlan({activities:[],gone:[P.acts[0].ext]},P).n,Object.assign(A.ridePlan({activities:[]},{acts:[]}).n,{gone:1}),'one deleted by the person is not brought back');
const F=Object.assign({id:'f1'},P.acts[0]);
const gpz=A.garminPlan({activities:[F],daily:{}},{acts:[gj()],days:{}},null,[]);
is([gpz.acts.length,gpz.fill.map(f=>[f.ext,f.src])],[0,[[F.ext,'garmin:77']]],'the other way round: the Garmin archive joins the ride that came as a file');
is(A.ridePlan({activities:[]},{acts:[P.acts[0],Object.assign({},P.acts[0],{ext:'file:1376676312',laps:undefined})]}).n,Object.assign(A.ridePlan({activities:[]},{acts:[]}).n,{acts:1,twice:1}),'a .FIT and a .GPX of one ride in one pick: one workout');

const base={type:'bike',date:'2026-05-01',t:'10:00',dur:60,dist:30,source:'garmin'}, w=o=>A.actSame(base,Object.assign({},base,{source:'file'},o));
is([w({}),w({t:'10:05',dur:55}),w({type:'spin'})],['same','same','same'],'five minutes and 10 % apart, or indoor for outdoor: the same ride');
is([w({t:'10:06',dur:55}),w({t:'10:30',dur:30}),w({dur:100})],['maybe','maybe','maybe'],'overlapping, but less alike: asked');
is([w({t:'12:00'}),w({t:'12:30'}),w({t:'12:10'}),w({t:'12:00',dist:33})],['maybe','maybe',null,null],'whole hours apart: asked only when length and distance are alike');
is([w({source:'manual'}),w({t:undefined,source:'manual'}),w({type:'other'})],['maybe','maybe','maybe'],'typed by hand, or no sport in the file: asked');
is([w({type:'run'}),w({date:'2026-05-02'}),w({t:'11:00',dist:25})],[null,null,null],'another sport, another day, or one straight after the other: two workouts');
/* Zwift writes no zone and the watch beside it kept London's: 21:52 and 20:52 are one moment (22 Jul 2021, 18:52:06 and 18:52:28 UTC). */
const turbo=(t,sec,dur)=>({type:'spin',date:'2021-07-22',t:t,dur:dur,source:'file',ext:'file:'+sec});
is([A.actSame(turbo('21:52',1626979926,53),turbo('20:52',1626979948,52.6)),A.actSame(turbo('21:52',1626979926,53),turbo('20:52',1626976348,52.6))],['same',null],'two devices on different clocks: the moment decides; an hour apart on both is two workouts');
const M=Object.assign({id:'m1'},base,{source:'manual',note:'windy',dist:null}), MP={acts:[Object.assign({},base,{source:'file',ext:'file:1',pw:200,zones:[0,3600,0,0,0],note:'x'})]}, mp=say=>A.ridePlan({activities:[M]},MP,{maybe:say});
is([mp().acts.length+mp().fill.length,mp('add').acts.length,mp('join').fill[0].f],[0,1,{dist:30,pw:200}],'unsure: left out until the person says; joining keeps their note, and brings no zones: Garmin\'s and ours count from different maximums');

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
