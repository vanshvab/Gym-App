/* OVERHUMAN — a builder workout as a file for Zwift (.ZWO) or for a watch by cable (.FIT), domain/workout-file.js
   Expected lines are written by hand from the tag reference and the FIT profile. The .FIT bytes were read outside the repo
   by Garmin's own @garmin/fitsdk Decoder on 23 Dec 2026 (its licence keeps it out of the repo): isFIT, integrity (both
   checksums) and every field of all eleven template workouts came back as written, no errors. Opening the file in the real
   Zwift is a check by a person and has NOT been done.
     node test/workout-file.test.js [folder: also writes the files there] */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/load.js','domain/stimulus.js','domain/meso.js',
  'domain/activities.js','domain/endur-stats.js','domain/thresholds.js','domain/train-load.js','domain/fit.js','domain/garmin-ex.js',
  'domain/garmin-workout.js','domain/workout-build.js','domain/swim-drills.js','domain/workout-file.js'];
const mem={}, ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,TextEncoder,TextDecoder,Uint8Array,DataView,navigator:{languages:['en-US']},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
vm.createContext(ctx);
const A=vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+
  '\n;({wofZwo,wofFit,wofName,stwFromTpl,stwFlat,STW_TPL,fitWalk,fitIs,blank,set ST(v){ST=v},get ST(){return ST}})',ctx);
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+'\n got  '+x+'\n want '+y)};
const D='2026-03-10';
A.ST=A.blank();A.ST.thr={p:{id:'p',kind:'power',sport:'bike',v:250,from:'2026-01-01',at:1,src:'typed',off:false},
  r:{id:'r',kind:'pace',sport:'run',v:4,from:'2026-01-01',at:1,src:'typed',off:false},s:{id:'s',kind:'css',sport:'swim',v:1.2,from:'2026-01-01',at:1,src:'typed',off:false}};
const T=(k,sec,lo,hi,x)=>Object.assign({id:k+sec,k,dur:{t:'time',v:sec},tgt:lo?{m:'power',lo,hi:hi||lo}:null},x);
const W=(steps,x)=>Object.assign({id:'w',name:'Test',sport:'bike',steps},x);
const body=r=>r.text.split('<workout>\n')[1].split('\n  </workout>')[0].split('\n').map(x=>x.trim());

t('sweet spot reads in Zwift as written: a warm-up that rises, 3 × 12 min at 90.5 %, a cool-down that falls',()=>{
  is(body(A.wofZwo(A.stwFromTpl('sweetspot','bike'),{name:'Sweet spot'})),[
    '<Warmup Duration="600" PowerLow="0.55" PowerHigh="0.65"/>',
    '<IntervalsT Repeat="3" OnDuration="720" OffDuration="300" OnPower="0.905" OffPower="0.525"/>',
    '<Cooldown Duration="600" PowerLow="0.55" PowerHigh="0.5"/>'])});
t('cadence, a step with no target and a repeat that is not work and rest',()=>{
  is(body(A.wofZwo(W([T('warm',60,50),{k:'rep',n:2,steps:[T('work',30,120,120,{cad:{lo:90,hi:100}}),T('rest',30,50),T('work',10)]},
    {k:'rep',n:3,steps:[T('work',40,100,110,{cad:{lo:90,hi:90}}),T('rest',20,40,50,{cad:{lo:70,hi:80}})]}]))),[
    '<SteadyState Duration="60" Power="0.5"/>',
    '<SteadyState Duration="30" Power="1.2" Cadence="95"/>','<SteadyState Duration="30" Power="0.5"/>','<FreeRide Duration="10" FlatRoad="1"/>',
    '<SteadyState Duration="30" Power="1.2" Cadence="95"/>','<SteadyState Duration="30" Power="0.5"/>','<FreeRide Duration="10" FlatRoad="1"/>',
    '<IntervalsT Repeat="3" OnDuration="40" OffDuration="20" OnPower="1.05" OffPower="0.45" Cadence="90" CadenceResting="75"/>'])});
/* A reader of its own, from the tag reference: the seconds and average power of every step in order. */
function readZwo(text){
  const out=[];
  (text.split('<workout>')[1].match(/<[A-Z][^>]*\/>/g)||[]).forEach(l=>{
    const a={};l.replace(/(\w+)="([^"]*)"/g,(m,k,v)=>{a[k]=+v});const tag=l.match(/<(\w+)/)[1];
    if(tag==='IntervalsT')for(let i=0;i<a.Repeat;i++)out.push([a.OnDuration,a.OnPower],[a.OffDuration,a.OffPower]);
    else out.push([a.Duration,tag==='FreeRide'?null:tag==='SteadyState'?a.Power:(a.PowerLow+a.PowerHigh)/2]);
  });return out;
}
t('every bike template keeps its time and its average power, step by step',()=>{
  const ks=Object.keys(A.STW_TPL).filter(k=>A.STW_TPL[k].sports.includes('bike')); if(ks.length!==5)throw new Error('templates: '+ks);
  ks.forEach(k=>{const w=A.stwFromTpl(k,'bike');
    is(readZwo(A.wofZwo(w,{name:k}).text).map(x=>[x[0],Math.round(x[1]*1000)]),A.stwFlat(w.steps).map(s=>[s.dur.v,Math.round((s.tgt.lo+s.tgt.hi)*5)]),k)})});
t('a step by pulse or by distance is refused with the step named, never turned into watts',()=>{
  is(A.wofZwo(W([T('warm',60,50),{id:'h',k:'work',dur:{t:'time',v:600},tgt:{m:'hr',lo:90,hi:95}},{id:'d',k:'work',dur:{t:'dist',v:5000},tgt:{m:'power',lo:80,hi:80}}])),
    {err:'unfit',steps:[{id:'h',why:'hr'},{id:'d',why:'dist'}]});
  is(A.wofZwo(A.stwFromTpl('threshold','run')).err,'power');is(A.wofZwo(W([])).err,'empty')});
t('a name with <, &, quotes and slashes breaks neither the file nor its name',()=>{
  const r=A.wofZwo(W([T('work',60,100)],{name:'Борщ & "2×20" <FTP>/1:2'}),{note:'a\u0001<b>'});
  if(!r.text.includes('<name>Борщ &amp; &quot;2×20&quot; &lt;FTP&gt;/1:2</name>')||!r.text.includes('<description>a&lt;b&gt;</description>'))throw new Error(r.text);
  is(r.file,'Борщ & 2×20 FTP 1 2.zwo');is(A.wofName(' ../ ','fit'),'workout.fit')});

/* CRC-16 bit by bit (polynomial 0xA001), not the half-byte table of the module. */
const crc=u8=>{let c=0;for(const b of u8){c^=b;for(let i=0;i<8;i++)c=c&1?(c>>1)^0xA001:c>>1}return c};
const NOW=Date.UTC(2026,2,10,9,0,0);
function readFit(u8){
  const all=n=>Object.fromEntries(Array.from({length:n},(_,i)=>[i,1])), f=[];
  const w=A.fitWalk(u8,{0:all(8),26:{4:1,6:1},27:Object.assign(all(23),{254:1})},(g,m)=>{f.push([g,m])});
  return{w,f};
}
t('the .FIT file is a whole one, its checksums right, and says it is a workout made today',()=>{
  const r=A.wofFit(A.stwFromTpl('sweetspot','bike'),D,{name:'Sweet spot',now:NOW}), u=r.bytes, x=readFit(u);
  is([r.file,A.fitIs(u),x.w.cut,u.length],['Sweet spot.fit',true,false,14+new DataView(u.buffer).getUint32(4,true)+2]);
  is([crc(u.subarray(0,12)),crc(u.subarray(0,u.length-2))],[u[12]|u[13]<<8,u[u.length-2]|u[u.length-1]<<8]);
  const id=x.f[0][1];is([id[0],id[1],id[4]+631065600],[5,255,NOW/1000]);is([x.f[1][1][4],x.f[1][1][6]],[2,5]);
  if(!Buffer.from(u).includes(Buffer.from('Sweet spot\0')))throw new Error('no name')});
t('its steps are the watts of that day: 250 W threshold, 88–93 % is 220–233 W, back to step 1 three times',()=>{
  const s=readFit(A.wofFit(A.stwFromTpl('sweetspot','bike'),D,{now:NOW}).bytes).f.slice(2).map(x=>x[1]);
  is(s.map(m=>[m[254],m[7],m[1],m[2],m[3],m[4],m[5],m[6]]),[
    [0,2,0,600000,4,0,1138,1163],[1,0,0,720000,4,0,1220,1233],[2,4,0,300000,4,0,1125,1138],[3,null,6,1,null,3,null,null],[4,3,0,600000,4,0,1125,1138]])});
t('with no threshold a .FIT is refused and says which one is missing; the .ZWO needs none',()=>{
  const thr=A.ST.thr;A.ST.thr={};const w=A.stwFromTpl('vo2','bike');
  is(A.wofFit(w,D),{err:'thr',need:'power'});is(!!A.wofZwo(w).text,true);A.ST.thr=thr});
t('a long name is cut on a whole letter',()=>{
  const u=A.wofFit(W([T('work',60,100)],{name:'Щ'.repeat(40)}),D,{now:NOW}).bytes, s=Buffer.from(u).toString('utf8');
  is([s.includes('Щ'.repeat(24)+'\0'),s.includes('Щ'.repeat(25))],[true,false])});
t('every template of every sport makes a .FIT',()=>{
  let n=0;Object.keys(A.STW_TPL).forEach(k=>A.STW_TPL[k].sports.forEach(sp=>{const w=A.stwFromTpl(k,sp),r=A.wofFit(w,D,{name:k+' '+sp,now:NOW});
    if(!r.bytes)throw new Error(k+' '+sp+' '+JSON.stringify(r));n++;
    if(process.argv[2]){fs.writeFileSync(path.join(process.argv[2],k+'-'+sp+'.fit'),r.bytes);if(sp==='bike')fs.writeFileSync(path.join(process.argv[2],k+'.zwo'),A.wofZwo(w,{name:k}).text)}}));
  is(n,11)});
/* Read back with a reader of its own: the workout message (26) and the intensity of every step (27). */
const read=(r)=>{const m={head:null,steps:[]};const all=n=>{const o={};for(let i=0;i<n;i++)o[i]=1;return o};A.fitWalk(r.bytes,{26:all(20),27:all(23)},function(num,f){if(num===26)m.head=f;if(num===27)m.steps.push(f)});return m};
t('a swim says it is a swim in a pool, of 25 m or of the length chosen, and that the wall is a rest; a run says neither',()=>{
  /* FIT profile: sport 5, sub sport 17 = lap swimming, pool length in centimetres, unit 0 = metric; intensity 1 = rest, 4 = recovery */
  const s=A.stwFromTpl('threshold','swim'), a=read(A.wofFit(s,D,{name:'Swim',now:NOW})), b=read(A.wofFit(s,D,{name:'Swim',now:NOW,pool:50}));
  is([a.head[4],a.head[11],a.head[14],a.head[15],b.head[14]],[5,17,2500,0,5000]);
  is(a.steps.map(x=>x[7]),[2,0,1,null,3]);
  const r=read(A.wofFit(A.stwFromTpl('threshold','run'),D,{name:'Run',now:NOW,pool:50})); is([r.head[4],11 in r.head,14 in r.head],[1,false,false]); is(r.steps.map(x=>x[7]),[2,0,4,null,3])});
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
