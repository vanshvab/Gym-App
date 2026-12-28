/* OVERHUMAN — TrainingPeaks' table of workouts (.CSV) and the workouts already here

   Ivan, 24 Dec: «Повтори з Garmin не мають подвоюватись». The table knows the day and not the hour, so the length, the
   distance and the pulse decide. The rows carry the numbers of our own workout files (test/fixtures/plans/README.md).

     node test/tp-summary.test.js */
process.env.TZ='Europe/Kyiv';
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib');
const JS=path.join(__dirname,'..','public','js'), FX=path.join(__dirname,'fixtures');
const FILES=['core/dates.js','domain/activities.js','domain/act-merge.js','domain/sport-map.js','domain/ble-session.js','domain/fit.js','domain/garmin.js','domain/imports.js','domain/import-tracks.js','domain/ride-trace.js','domain/snow-runs.js','domain/import-rides.js','domain/import-summary.js'];
const ctx={console,Math,Date,JSON,Object,Array,String,Number,DataView,Uint8Array,RegExp,isFinite,parseFloat,parseInt,Set,Map};
vm.createContext(ctx);
const A=vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n')+'\n;({fitActivity,rideParcel,ridePlan,garminPlan,parseTable,tpsIs,tpsParcel})',ctx);
let pass=0,fail=0;
const S=x=>JSON.stringify(x);
const is=(got,want,what)=>{if(S(got)===S(want)){pass++;console.log('PASS '+what)}else{fail++;console.log('FAIL '+what+'\n  got  '+S(got)+'\n  want '+S(want))}};
const csv=fs.readFileSync(path.join(FX,'plans/trainingpeaks-summary.csv'),'utf8'), tbl=A.parseTable(csv), P=A.tpsParcel(tbl);
const fit=f=>A.rideParcel([{name:f,o:A.fitActivity(new Uint8Array(zlib.gunzipSync(fs.readFileSync(path.join(FX,'rides',f)))))}],()=>190);
const N=(have,p,o)=>{const r=A.ridePlan({activities:have},p,o);return[r.n.acts,r.n.filled,r.n.same,r.n.twice,r.n.maybe]};
const only=(...i)=>Object.assign({},P,{acts:i.map(k=>P.acts[k])});

is([A.tpsIs(tbl),A.tpsIs(A.parseTable('Date,Weight\n2026-01-01,80\n'))],[true,false],'its table is known by its columns, another one is not');
is([P.acts.length,P.no.undone,P.no.ahead,P.no.date],[3,1,1,0],'three done; the missed one and the one planned for 2099 are not workouts done; a day off is nothing');
const bike=P.acts.find(a=>a.type==='bike'), run=P.acts.find(a=>a.type==='run'), swim=P.acts.find(a=>a.type==='swim');
is([bike.date,bike.t,bike.dur,bike.dist,bike.hr,bike.hrMax,bike.pw,bike.cad,bike.rpe,bike.name,bike.note],
  ['2013-08-16',undefined,78.3,41.34,154,176,276,87,7,'Threshold ride','Windy, "legs" fine\nlast lap hard'],'the ride: 1.3056 h is 78.3 min, 41339 m is 41.34 km; no hour is made up');
is([run.dur,run.dist,run.cad],[62.9,10.25,undefined],'the run: its cadence counts one foot and is not taken');
is([swim.dur,swim.dist],[58.1,1.7],'the swim');

/* ---------- the same workout from Garmin ---------- */
const g=o=>Object.assign({id:'g1',type:'bike',date:'2013-08-16',t:'21:05',dur:78.3,dist:41.34,hr:154,source:'garmin',ext:'garmin:5'},o), iB=P.acts.indexOf(bike);
is(N([g()],only(iB)),[0,1,0,0,0],'Garmin has it: no second ride, only what was missing is filled in');
const f=A.ridePlan({activities:[g()]},only(iB)).fill[0];
is([f.id,f.f.t,f.f.pw,f.f.dur],['g1',undefined,276,undefined],'Garmin\'s hour and length stay');
is(N([g({dur:80.5})],only(iB)),[0,1,0,0,0],'Garmin counted 80.5 minutes and TrainingPeaks 78.3, one distance: still one ride');
is(N([g({dist:null})],only(iB)),[0,1,0,0,0],'no distance at Garmin: the length and the pulse agree');
is(N([g({dist:null,hr:null})],only(iB)),[0,0,0,0,1],'only the length agrees: asked');
is(N([g({dist:38})],only(iB)),[0,0,0,0,1],'as long but 3 km shorter: asked');
is([N([g({dur:40,dist:20})],only(iB)),N([g({date:'2013-08-17'})],only(iB)),N([g({type:'run'})],only(iB))],[[1,0,0,0,0],[1,0,0,0,0],[1,0,0,0,0]],'a short ride, another day, another sport: a workout of its own');
is(N([g({source:'manual',ext:undefined})],only(iB)),[0,0,0,0,1],'typed by hand: asked, never merged silently');

/* ---------- the same workout as a file ---------- */
const F=fit('garmin-edge810-power.fit.gz'), kept=Object.assign({id:'f1'},F.acts[0]), both=l=>({acts:l,no:{}});
is(N([kept],only(iB)),[0,1,0,0,0],'the file came first, then the table: one ride, its title and effort filled in');
is(N([g()],both([F.acts[0],bike])),[0,1,0,1,0],'Garmin has it, and the pick holds its file and its row: one workout is completed, not two');
is(N([],both([F.acts[0],bike])),[1,0,0,1,0],'the file and the table in one pick: one ride');
is(N([],both([bike,F.acts[0]])),[1,0,0,1,0],'in the other order too');
const later=A.ridePlan({activities:[Object.assign({id:'t1'},bike)]},F);
is([later.acts.length,later.fill.length,later.fill[0].f.t,(later.fill[0].f.laps||[]).length,!!later.fill[0].f.zones],[0,1,'21:05',8,true],'the table first and the file a month later: the row gains its hour, laps and zones');
is(N(P.acts.map((a,i)=>Object.assign({id:'t'+i},a)),P),[0,0,3,0,0],'the same table again adds nothing');

/* ---------- Garmin after the table ---------- */
const two=[1,2].map(i=>Object.assign({id:'r'+i},bike,{ext:'tp:'+i,dur:30,dist:10,hr:130})), GA=(e,t,o)=>g(Object.assign({id:undefined,ext:e,t:t,dur:30,dist:10,hr:130},o));
const ga=(have,...l)=>{const r=A.garminPlan({activities:have,daily:{}},{acts:l,days:{}},null,[]);return[r.acts.length,r.fill.map(f=>[f.ext,f.f.t])]};
is(ga(two,GA('garmin:1','08:00'),GA('garmin:2','18:00')),[0,[['tp:1','08:00'],['tp:2','18:00']]],'the archive of Garmin with both rides to work: each row gets its own hour');
is(ga(two.slice(0,1),GA('garmin:1','08:00'),GA('garmin:2','18:00')),[1,[['tp:1','08:00']]],'the table knew one of the two: the second ride is added, not swallowed');

/* ---------- to work and back ---------- */
const way=(ext,o)=>Object.assign({},bike,{ext:ext,dur:30,dist:10,hr:130,name:undefined,note:undefined},o), am=g({t:'08:00',dur:30,dist:10,hr:130}), pm=g({id:'g2',ext:'garmin:6',t:'18:00',dur:30,dist:10,hr:130});
is(N([am,pm],both([way('tp:1'),way('tp:2',{dur:30.1})])),[0,2,0,0,0],'two alike rides in both places stay two');
is(N([am],both([way('tp:1'),way('tp:2',{dur:30.1})])),[0,1,0,0,1],'Garmin has one of the two: the other is asked about, not lost and not added silently');
is(N([],both([way('tp:1'),way('tp:2',{dur:30.1})])),[2,0,0,0,0],'nothing here yet: two rows are two rides');

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
