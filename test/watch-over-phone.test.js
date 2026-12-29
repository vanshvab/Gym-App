/* OVERHUMAN — one workout recorded by the phone and by a watch: kept once, and the watch gives the way

   Ivan, 29 Dec: «GPS теж повинен братися з годинника або іншого приладу, який більш спеціалізований».
   What he would have seen: a run recorded by the app with the phone in a pocket, then the watch's .FIT of the same run
   imported. Before: one workout, but with the phone's distance and climb, the watch's only filling what was empty.
   Now the device made for it gives the distance and the climb; the pulse from the phone's strap stays; undo and letting a
   service go give the phone's back. The watch's numbers are the real files' (test/fixtures/rides), read by another decoder
   (expected.json), not by this app.

     node test/watch-over-phone.test.js                                         */
process.env.TZ='Europe/Kyiv';
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib');
const JS=path.join(__dirname,'..','public','js'), FX=path.join(__dirname,'fixtures','rides');
const FILES=['core/dates.js','domain/activities.js','domain/act-merge.js','domain/sport-map.js','domain/ble-session.js','domain/fit.js','domain/garmin.js',
  'domain/imports.js','domain/import-tracks.js','domain/ride-trace.js','domain/snow-runs.js','domain/import-rides.js',
  'data/import-rides.js','data/garmin.js','data/links.js','data/ride-traces.js'];
const ctx={console,Math,Date,JSON,Object,Array,String,Number,DataView,Uint8Array,Int16Array,Uint16Array,Uint32Array,Float64Array,RegExp,isFinite,parseFloat,parseInt,Set,Map,Promise,
  ST:{activities:[],daily:{},imports:[]},save:()=>true,bulkWrite:f=>f(),exploring:()=>false,dropRec:()=>{},t:k=>k,photoDel:()=>Promise.resolve(),CL:()=>({})};
let n=0; ctx.uid=()=>'u'+(++n);
vm.createContext(ctx);
vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n')+
  '\n;globalThis.A={fitActivity,rideParcel,ridePlan,rideWrite,garminUndo,garminPlan,garminActivity,linkPurge,actFill,actTake,traceExts}',ctx);
const A=ctx.A, E=JSON.parse(fs.readFileSync(path.join(FX,'expected.json'),'utf8'));
let pass=0,fail=0;
const S=x=>JSON.stringify(x);
const is=(got,want,what)=>{if(S(got)===S(want)){pass++;console.log('PASS '+what)}else{fail++;console.log('FAIL '+what+' — got '+S(got)+', want '+S(want))}};
const R=(x,d)=>{const p=Math.pow(10,d||0);return Math.round(x*p)/p};
const parcel=f=>A.rideParcel([{name:f,o:A.fitActivity(new Uint8Array(zlib.gunzipSync(fs.readFileSync(path.join(FX,f)))))}],()=>190);

/* The bike: a Garmin Edge, 41.34 km and 514 m up by the other decoder. The phone rode in a pocket beside it. */
const BIKE='garmin-edge810-power.fit.gz', SB=E[BIKE].sessions[0], PB=parcel(BIKE), W=PB.acts[0];
const phone=(w,o)=>Object.assign({id:'p1',type:w.type,gtype:w.gtype,date:w.date,t:w.t,dur:w.dur,source:'file',ext:'file:'+(+w.ext.slice(5)+20),dev:'Bluetooth',phone:1,place:'out',hr:151},o);
const P=phone(W,{dist:43.1,elev:610});
let plan=A.ridePlan({activities:[P]},PB);
is([plan.acts.length,plan.fill.length,plan.fill[0].take,plan.fill[0].was],[0,1,{dist:R(SB.total_distance/1000,2),elev:SB.total_ascent},{dist:43.1,elev:610}],
  'the phone recorded the ride and the Edge\'s file comes in: one workout, the Edge\'s distance and climb in place of the phone\'s');
is([plan.fill[0].f.hr,'hr' in (plan.fill[0].take||{})],[undefined,false],'the pulse the phone took from its strap stays');

ctx.ST.activities=[JSON.parse(S(P))]; ctx.ST.imports=[];
const batch={id:'b1'}; A.rideWrite(plan,batch);
const x=ctx.ST.activities[0];
is([ctx.ST.activities.length,x.dist,x.elev,x.hr,x.pw>0,x.srcs.map(s=>s.ext)],[1,R(SB.total_distance/1000,2),SB.total_ascent,151,true,[W.ext]],
  'written: one ride, the Edge\'s way and climb, the phone\'s pulse, the power the phone lacked, the file joined');
A.garminUndo(batch,{});
is([x.dist,x.elev,x.hr,x.pw,(x.srcs||[]).length],[43.1,610,151,null,0],'undo gives the phone\'s distance and climb back and takes the file\'s power out');

/* The run: a 2012 Garmin watch, 10.25 km by the other decoder; the phone said 10.6. */
const RUN='garmin-fr70-run.fit.gz', PR=parcel(RUN), WR=PR.acts[0];
const run=A.ridePlan({activities:[phone(WR,{dist:10.6})]},PR).fill[0];
is([run&&run.take],[{dist:R(E[RUN].sessions[0].total_distance/1000,2)}],'a run: the watch\'s 10.25 km, not the phone\'s 10.6; it gives no climb, so the phone\'s none is not touched');

/* Where the phone's way is not GPS, or is not the phone's, nothing is taken. */
const none=o=>A.ridePlan({activities:[phone(W,Object.assign({dist:43.1,elev:610},o))]},PB,{maybe:'join'}).fill[0].take;
is([none({place:'home'}),none({phone:undefined,dev:'Assioma'}),none({source:'manual',ext:undefined})],[undefined,undefined,undefined],
  'indoors (a sensor\'s way), a device\'s own record, or one typed by hand: what is here stays, as before');
is(A.actTake(P,Object.assign({},W,{phone:1})),null,'phone against phone: nothing to choose');
is(A.actTake(Object.assign({},P,{dev:'Bluetooth',phone:undefined}),W)!==null,true,'a phone ride from before this mark (it says only "Bluetooth") is known as the phone\'s');

/* The Garmin archive of the same ride, the other path in. */
const G=A.garminActivity({activityId:77,activityType:'cycling',startTimeLocal:Date.UTC(2013,7,16,21,5,10),duration:SB.total_timer_time*1000,distance:SB.total_distance*100,elevationGain:SB.total_ascent*100,avgHr:154});
const gp=A.garminPlan({activities:[P],daily:{}},{acts:[G],days:{}},null,[]);
is([gp.acts.length,gp.fill[0]&&gp.fill[0].take&&gp.fill[0].take.dist],[0,R(SB.total_distance/1000,2)],'the Garmin archive of it: joined, its distance taken');

/* A service let go (Wahoo's terms): what it brought goes, and the phone's way comes back. */
ctx.ST.activities=[JSON.parse(S(P))];
const lk=A.ridePlan({activities:[P]},{acts:[Object.assign({},W,{via:'wahoo',ext:'wahoo:9'})]});
A.rideWrite(lk,{id:'b2'}); const y=ctx.ST.activities[0];
is([y.dist,y.srcs[0].was],[R(SB.total_distance/1000,2),{dist:43.1,elev:610}],'from a connected service the way is taken too, and the phone\'s is kept beside it');
A.linkPurge('wahoo');
is([y.dist,y.elev,y.srcs.length],[43.1,610,0],'the service let go: its way goes and the phone\'s is back');

/* The line drawn: the watch's, once it is joined. The flag stays the phone's own and is never carried to a watch's record. */
is(A.traceExts(Object.assign({},P,{srcs:[{ext:W.ext}]})),[W.ext,P.ext],'the map draws the watch\'s line first, the phone\'s is the spare');
is(A.traceExts(Object.assign({},W,{srcs:[{ext:P.ext}]})),[W.ext,P.ext],'a watch\'s record with the phone joined: its own line, as before');
is('phone' in A.actFill(Object.assign({},W),P),false,'the phone\'s mark is not filled into a watch\'s record');

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
