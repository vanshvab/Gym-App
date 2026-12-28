/* A day on snow fills by itself (Ivan, 28 Dec: «воно автоматично має все заповнюватись з гарміна чи інших браслетів та годинників»):
   the runs and lifts told apart, one record whatever source it came from, a season that says what it does not know.
   The day on snow is constructed (test/snow-day.js, figures by hand); what must NOT look like a day on snow is real recordings.
     node test/snow-runs.test.js                                          */
process.env.TZ='Europe/Kyiv';
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib'), D=require('./snow-day.js');
const JS=path.join(__dirname,'..','public','js'), FX=path.join(__dirname,'fixtures','rides');
const FILES=['core/dates.js','domain/activities.js','domain/act-merge.js','domain/sport-map.js','domain/ble-session.js','domain/fit.js','domain/garmin.js','domain/imports.js','domain/import-tracks.js','domain/ride-trace.js','domain/snow-runs.js','domain/import-rides.js'];
const ctx={console,Math,Date,JSON,Object,Array,String,Number,DataView,Uint8Array,Int16Array,Uint16Array,Uint32Array,Float64Array,RegExp,isFinite,parseFloat,parseInt,Set,Map}; vm.createContext(ctx);
vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n')+'\n;globalThis.A={fitActivity,trackKind,tcxActivity,gpxActivity,rideParcel,ridePlan,actSame,actFill,snowRuns,snowOf,snowSeason,snowKey,snowIs,snowN}',ctx);
const A=ctx.A; let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))};
/* the height is averaged over 10 s and an end is within 3 m, so a time may stand a few seconds off and a height a few metres */
const near=(a,b,d,m)=>{if(!(Math.abs(a-b)<=d))throw new Error((m||'')+' got '+a+', want '+b+' ± '+d)};
const START=Date.UTC(2026,0,4,9,0,0)/1000, one=(...o)=>A.rideParcel(o.map((x,i)=>({name:'f'+i,o:x})),()=>190).acts;

t('two runs and two lifts: a dip on the chair is no run, a stop on the slope does not cut one in two',()=>{
  const x=A.snowRuns(D.day(0)); is(x.runs.length,2);
  near(x.runs[0].at,720,12);near(x.runs[0].s,300,12);near(x.runs[0].down,250,3);near(x.runs[0].v,54,.1);
  near(x.runs[1].at,1670,12);near(x.runs[1].s,550,12);near(x.runs[1].down,250,3);near(x.runs[1].v,43.2,.1);
  near(x.down,500,5);near(x.rideT,850,20);near(x.liftT,1100,30);near(x.vmax,54,.1);
});
t('29 metres down is no run, 60 is',()=>{
  is(A.snowRuns(D.day(0,[[60,0,0],[60,-29,8],[60,0,0]])).runs.length,0); is(A.snowRuns(D.day(0,[[60,0,0],[60,-60,8],[60,0,0]])).runs.length,1);
});
t('a watch that sleeps on the lift, ten minutes without a reading: the same two runs',()=>{
  const x=A.snowRuns(D.day(0).filter(r=>!(r.t>70&&r.t<650))); is(x.runs.length,2); near(x.down,500,5);
});
t('speed worked out from the way when the source gives none; a jump of the signal is not a record',()=>{
  const l=D.day(0).map(r=>({t:r.t,alt:r.alt,km:r.km})); near(A.snowRuns(l).vmax,54,.6);
  l.forEach(r=>{if(r.t>=900)r.km+=3}); near(A.snowRuns(l).vmax,54,.6);
});
t('while it goes: on the lift after a run, then the next run, then done',()=>{
  const at=s=>A.snowRuns(D.day(0).filter(r=>r.t<=s)); is([at(300).now.k,at(300).runs.length],['lift',0]);
  const r=at(900).now; is(r.k,'run'); near(r.down,150,8); is(!!r.end,false);
  is([at(1200).now.k,at(1200).runs.length],['lift',1]); is(at(2280).now.end,true);
});
t('a tour: the climb is one\'s own, there is no lift in it',()=>{
  const l={key:'backcountry_skiing',start:START,recs:D.day(START)}; const f=A.snowOf(l); is([f.runs.length,'liftT' in f],[2,false]); is('liftT' in A.snowOf(Object.assign({},l,{key:'alpine_skiing'})),true); is(A.snowRuns(D.day(0),true).liftT,0);
});
t('the watch\'s own file: its totals and its own runs go first',()=>{
  const a=one(A.fitActivity(new Uint8Array(D.dayFit({start:START,down:512,vmax:16.4,splits:[{type:28,s:600,at:60},{type:29,s:290,at:725,down:255,v:16.4},{type:28,s:505,at:1048},{type:29,s:541,at:1675,down:257,v:12.1}]}))))[0];
  /* 16.4 m/s = 59.04 km/h; 12.1 = 43.56; runs 290 + 541 = 831 s; lifts 600 + 505 = 1105 s */
  is([a.type,a.down,a.vmax,a.rideT,a.liftT],['snowboard',512,59,831,1105]);
  is(a.runs.map(r=>[r.at,r.s,r.down,r.v]),[[725,290,255,59],[1675,541,257,43.6]]); is(a.prof.h.length>100,true);
});
t('a file with heights alone gives the same day, and no place in what is kept',()=>{
  const a=one(A.fitActivity(new Uint8Array(D.dayFit({start:START,sport:13}))))[0]; is([a.type,a.runs.length],['ski',2]); near(a.down,500,5); if(/"l(at|on)"/.test(JSON.stringify(a)))throw new Error('a place is kept');
});
t('an alpine .GPX lands in Snow, not in cross-country, which is where it went before; a nordic one stays cross-country',()=>{
  const k=x=>one(A.gpxActivity(D.gpx(START,x)))[0]; is(['skiing','alpine skiing','snowboarding','backcountry skiing'].map(x=>A.snowIs(k(x))),[true,true,true,true]);
  is(['nordic skiing','cross-country skiing'].map(x=>A.snowIs(k(x))),[false,false]); is(A.snowN(k('snowboarding')),2);
});
t('the same day from the watch and from another app is one record, and the runs fill what the watch lacked',()=>{
  const w={id:'w',type:'snowboard',gtype:'resort_snowboarding',source:'garmin',ext:'garmin:123',date:'2026-01-04',t:'11:00',dur:38,hr:131,elev:565}, s=one(A.gpxActivity(D.gpx(START,'skiing')))[0];
  is(A.actSame(w,s),'same'); const f=A.actFill(w,s); is([f.runs.length,f.hr,f.elev],[2,undefined,undefined]);
  const p=A.ridePlan({activities:[w]},A.rideParcel([{name:'s',o:A.gpxActivity(D.gpx(START,'skiing'))}],()=>190),{}); is((p.acts||p.add||[]).length,0,'a second record is made');
});
t('real rides, a real run and a real swim are not days on snow',()=>{
  fs.readdirSync(FX).filter(f=>/\.gz$/.test(f)&&!/planned|route/.test(f)).forEach(f=>{const b=zlib.gunzipSync(fs.readFileSync(path.join(FX,f))), s=/\.fit/.test(f)?null:b.toString();
    const o=s?A.trackKind(s)==='gpx'?A.gpxActivity(s):A.tcxActivity(s):A.fitActivity(new Uint8Array(b)); one(o).forEach(a=>{if(A.snowIs(a)||'runs' in a||'down' in a)throw new Error(f)})});
});
t('a season says on how many of its days the runs are known, and does not make the rest up',()=>{
  const S=A.snowSeason([{date:'2026-01-01',down:3000,vmax:50,runs:[{},{}]},{date:'2026-01-01',down:500,runs:[{}]},{date:'2026-01-02',elev:900},{date:'2026-01-03',down:4000,vmax:61}]);
  is([S.nDays,S.down,S.dDown,S.n,S.dRuns,S.vmax,S.best.date,S.most.date,S.fast.date],[3,7500,2,3,1,61,'2026-01-03','2026-01-01','2026-01-03']);
  const e=A.snowSeason([{date:'2026-01-02',elev:900}]); is([e.down,e.n,e.vmax,e.dRuns],[null,null,null,0]);
});
console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
