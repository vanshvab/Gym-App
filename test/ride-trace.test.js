/* OVERHUMAN — the second-by-second record of a ride (domain/ride-trace.js), for its chart

   Files real devices wrote (test/fixtures/rides): .FIT of two Garmin computers, a Garmin watch, a Wahoo, a Zwift
   ride and a COROS, .TCX with and without breaks, .GPX. What they should give was worked out without the app
   (`trace` in expected.py: another decoder; the standard library for the XML).

     node test/ride-trace.test.js                                          */
process.env.TZ='Europe/Kyiv';
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib');
const JS=path.join(__dirname,'..','public','js'), FX=path.join(__dirname,'fixtures','rides');
const FILES=['core/dates.js','domain/activities.js','domain/act-merge.js','domain/sport-map.js','domain/ble-session.js','domain/fit.js','domain/garmin.js','domain/imports.js','domain/import-tracks.js','domain/thresholds.js','domain/ride-trace.js','domain/snow-runs.js','domain/import-rides.js'];
const ctx={console,Math,Date,JSON,Object,Array,String,Number,DataView,Uint8Array,Int16Array,Uint16Array,Uint32Array,Float64Array,RegExp,isFinite,parseFloat,parseInt,Set,Map};
vm.createContext(ctx);
vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n')+
  '\n;globalThis.A={fitActivity,trackKind,tcxActivity,gpxActivity,rideParcel,rideTrace,traceLine,traceSpan,tracePoint,tracePowerZones}',ctx);
const A=ctx.A, E=JSON.parse(fs.readFileSync(path.join(FX,'expected.json'),'utf8'));
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
const ok=(c,m)=>{if(!c)throw new Error(m)};
const open=f=>{const b=zlib.gunzipSync(fs.readFileSync(path.join(FX,f)));if(/\.fit/.test(f))return A.fitActivity(new Uint8Array(b));const s=b.toString();return A.trackKind(s)==='gpx'?A.gpxActivity(s):A.tcxActivity(s)};
const tr=f=>A.rideTrace(open(f).legs[0]);
const mean=(x,k,a,n)=>{const l=Array.from(x[k].slice(Math.round(a/x.step),Math.round((a+n)/x.step))).filter(v=>v>=0);return l.reduce((s,v)=>s+v,0)/l.length};
const NAMED=Object.keys(E).filter(f=>E[f].trace);

t('nine files have an expected chart, of all three kinds',()=>{
  is(NAMED.length,9);ok(NAMED.some(f=>/tcx/.test(f))&&NAMED.some(f=>/gpx/.test(f))&&NAMED.some(f=>/fit/.test(f)),NAMED.join());
});
for(const f of NAMED){const w=E[f].trace;
  t(f+': length, pauses, lost sensors and lap starts as another decoder reads them',()=>{
    const x=tr(f);is([x.stop,x.hr?x.noHr:w.span-w.stop,x.pw?x.noPw:w.span-w.stop,x.at||null],[w.stop,w.noHr,w.noPw,w.at||null]);
    ok(A.traceSpan(x)>=w.span&&A.traceSpan(x)<w.span+x.step,'length '+A.traceSpan(x)+' for '+w.span);
    is([!!x.hr,!!x.pw],[!!w.hrMean,!!w.pwMean],'which lines there are');
  });
  t(f+': whole minutes and hours of the line average what the device wrote',()=>{
    const x=tr(f);[['hr','hrMean'],['pw','pwMean']].forEach(([k,m])=>Object.entries(w[m]||{}).forEach(([r,v])=>{
      const [a,n]=r.split('+').map(Number);if(x.step>2)return;       // a long ride's averages do not end on whole minutes: its single points are held below
      const g=mean(x,k,a,n);ok(Math.abs(g-v)<(x.step>1?.6:.01),k+' '+r+': '+g+' for '+v)}));
  });
  t(f+': single points of the line',()=>{const x=tr(f);[['hr','hrPoint'],['pw','pwPoint']].forEach(([k,m])=>{if(w[m])is(Object.fromEntries(Object.keys(w[m]).map(i=>[i,x[k][i]])),w[m],k)})});
  if(w.z250)t(f+': seconds in the power zones of a 250 W threshold',()=>is(A.tracePowerZones(tr(f),250),w.z250));
}
t('a second with no reading is a hole, and coasting is a real zero',()=>{
  const l={recs:[0,1,2,3,4].map(i=>({t:i,pw:[200,0,null,100,0][i]})),laps:[]}, x=A.rideTrace(l);
  is([Array.from(x.pw),x.noPw],[[0,-1,100,0],1]);
});
t('a pause is left empty for as long as it lasted',()=>{
  const x=A.rideTrace({recs:[0,1,2,602,603].map(s=>({t:s,hr:120})),laps:[]});is([A.traceSpan(x),x.stop],[603,600]);
  is([x.hr[1],x.hr[2],x.hr[601],x.hr[602]],[120,-1,-1,120]);
});
t('the longest ride keeps no more values than an hour of seconds, and its zones still count every second',()=>{
  const x=tr('wahoo-elemnt.fit.gz'),w=E['wahoo-elemnt.fit.gz'].trace;ok(x.pw.length<=3600&&x.step===7,x.pw.length+' × '+x.step);
  is(A.tracePowerZones(x,250).reduce((s,v)=>s+v,0),w.span-w.stop-w.noPw);
});
t('a line is at most 150 points and never bridges a hole',()=>{
  const x=tr('wahoo-elemnt.fit.gz'),l=A.traceLine(x,'pw');ok(l.length<=150&&l.length>100,l.length);ok(l.some(p=>p.v===null),'2 h 49 min of pauses and no hole');
});
t('a file with no pulse and no power, two .GPX here, has no chart and still is a workout',()=>{
  ['track.gpx.gz','route.gpx.gz'].forEach(f=>{const o=open(f);if(o.legs&&o.legs.length)is(A.rideTrace(o.legs[0]),null,f)});
  const P=A.rideParcel([{name:'t',o:open('track.gpx.gz')}],()=>190);ok(P.acts.length>0,'no workout');is(Object.keys(P.traces),[]);
});
t('a clock that jumped by years, a single reading and an empty leg give no chart',()=>{
  is(A.rideTrace({recs:[{t:0,hr:100},{t:1,hr:100},{t:4e8,hr:100}]}),null);is(A.rideTrace({recs:[{t:0,hr:100}]}),null);is(A.rideTrace({}),null);is(A.rideTrace(null),null);
});
t('the parcel carries a chart under the name its workout remembers, and never inside the workout',()=>{
  const P=A.rideParcel([{name:'r',o:open('garmin-edge810-power.fit.gz')}],()=>190), a=P.acts[0];is(Object.keys(P.traces),[a.ext]);
  ok(JSON.stringify(a).length<2000,'the workout itself grew to '+JSON.stringify(a).length);ok(!('hist'in a)&&!('stop'in a),'trace in the state');
});
t('pulse for part of a ride is said on the workout, a whole one says nothing',()=>{
  const c=f=>A.rideParcel([{name:'r',o:open(f)}],()=>190).acts[0].hrCov;ok(c('coros-pace2.fit.gz')>0&&c('coros-pace2.fit.gz')<90,'COROS '+c('coros-pace2.fit.gz'));is(c('garmin-edge810-power.fit.gz')||null,null);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
