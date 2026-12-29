/* OVERHUMAN — a planned workout read from a file: .ZWO, .ERG, .MRC, .FIT (domain/workout-read.js)
   Ivan, 24 Dec: a bridge from TrainingPeaks through the files a person exports there. The files are real ones of open
   projects (test/fixtures/plans/README.md); the expected steps were written down by hand from the text of the files.
     node test/workout-read.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib');
const ROOT=path.join(__dirname,'..','public','js'), FX=path.join(__dirname,'fixtures','plans');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/load.js','domain/stimulus.js','domain/meso.js',
  'domain/activities.js','domain/endur-stats.js','domain/thresholds.js','domain/train-load.js','domain/fit.js','domain/garmin-ex.js',
  'domain/garmin-workout.js','domain/workout-build.js','domain/swim-drills.js','domain/imports.js','domain/snow-runs.js','domain/import-tracks.js','domain/workout-file.js','domain/workout-read.js'];
const mem={}, ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,TextEncoder,TextDecoder,Uint8Array,DataView,navigator:{languages:['en-US']},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
vm.createContext(ctx);
const A=vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+
  '\n;({wrdZwo,wrdErg,wrdFit,wrdKey,zwoIs,ergIs,wofZwo,wofFit,stwFromTpl,stwTotals,STW_TPL,blank,set ST(v){ST=v},get ST(){return ST}})',ctx);
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+'\n got  '+x+'\n want '+y)};
const D='2026-03-10';
A.ST=A.blank();A.ST.thr={p:{id:'p',kind:'power',sport:'bike',v:250,from:'2026-01-01',at:1,src:'typed',off:false},
  r:{id:'r',kind:'pace',sport:'run',v:4,from:'2026-01-01',at:1,src:'typed',off:false},s:{id:'s',kind:'css',sport:'swim',v:1.2,from:'2026-01-01',at:1,src:'typed',off:false}};
const txt=f=>fs.readFileSync(path.join(FX,f),'utf8'), bin=f=>new Uint8Array(fs.readFileSync(path.join(FX,f)));
const row=x=>x.k==='rep'?[x.n+'x'].concat(x.steps.map(row)):x.k+' '+x.dur.v+(x.dur.t==='time'?'s':'m')+(x.tgt?' '+(x.tgt.lo===x.tgt.hi?x.tgt.lo:x.tgt.lo+'-'+x.tgt.hi):'');
const steps=r=>r.w?r.w.steps.map(row):r;
const thr=()=>({power:250,hr:170,hrMax:190,speed:4});
const edit=(s,a,b)=>{if(s.indexOf(a)<0)throw new Error('the file has no '+a);return s.replace(a,b)};

const LONG=['warm 300s 50-65','work 600s 65',['3x','work 600s 88','rest 300s 55'],'work 300s 60',['4x','work 120s 110','rest 180s 60'],'work 2100s 70','cool 600s 45-60'];
t('a .ZWO opens as its own steps, and a cool-down written upwards still goes down',()=>{
  const r=A.wrdZwo(txt('long.zwo')); is(r.w.name,'60km SST + VO2'); is([r.w.sport,steps(r)],['bike',LONG]);
});
t('a warm-up in minutes and four openers of 8 seconds',()=>{
  is(steps(A.wrdZwo(txt('race-warmup.zwo'))),['warm 120s 35-55','work 60s 60','work 60s 65','work 60s 70','work 60s 75','work 60s 80','work 60s 85','work 60s 90','work 120s 100','work 120s 60',['4x','work 8s 140','rest 102s 55']]);
});
t('.MRC: two points at one minute are a jump, a round written three times is one repeat, the last ramp down is the cool-down',()=>{
  is(steps(A.wrdErg(txt('base.mrc'),null)),['warm 600s 50','work 600s 65',['3x','work 300s 82','rest 600s 50'],'work 3000s 65','cool 300s 50-65']);
});
t('one workout as .ERG in watts and as .MRC in percent is the same workout',()=>{
  const e=A.wrdErg(txt('criterium.erg'),999), m=A.wrdErg(txt('criterium.mrc'),null);
  if(!e.w||!m.w)throw new Error(JSON.stringify([e,m]));
  is([e.ftp,e.own],[200,false],'the FTP written in the file, not the person\'s'); is(steps(e),steps(m)); is(A.wrdKey(e.w)===A.wrdKey(m.w),true);
  is(steps(e).slice(0,4),['warm 300s 50','work 30s 110','work 150s 60','work 30s 130']);
});
t('an .ERG that names no FTP is counted from the person\'s own, and without one it says so',()=>{
  const s=edit(txt('criterium.erg'),'FTP = 200\n','');
  const r=A.wrdErg(s,250); is([r.ftp,r.own,row(r.w.steps[0])],[250,true,'warm 300s 40']);
  is(A.wrdErg(s,null),{err:'thr',need:'power'});
});
t('a ramp in the middle keeps its time and its average',()=>{
  const s='[COURSE HEADER]\nMINUTES PERCENT\n[END COURSE HEADER]\n[COURSE DATA]\n0 60\n5 60\n10 100\n15 100\n[END COURSE DATA]';
  /* one step that rises (Ivan, 25 Dec), where it used to be five level ones: 60 → 100 % in 5 min */
  const r=A.wrdErg(s,null); is(steps(r),['work 300s 60','work 300s 60-100','work 300s 100']); is(r.w.steps[1].tgt.ramp,'up'); is(A.stwTotals(r.w,D).sec,900);
});
t('the .FIT of the same long ride: the same lengths, watts from the threshold of today',()=>{
  const r=A.wrdFit(bin('long.fit'),thr); if(!r.w)throw new Error(JSON.stringify(r));
  const len=l=>l.reduce((s,x)=>s+(x.k==='rep'?x.n*len(x.steps):x.dur.v),0);
  is(len(r.w.steps),300+600+3*900+300+4*300+2100+600);
  is(r.w.steps[5].tgt,{m:'power',lo:68,hi:72}); is(A.wrdFit(bin('sst.fit'),thr).w.sport,'bike');
});
t('a done ride is not a plan',()=>{
  is(A.wrdFit(new Uint8Array(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures/rides/zwift.fit.gz')))),thr),null);
});
t('what cannot be said exactly is refused by name, never guessed',()=>{
  is(A.wrdZwo(edit(txt('long.zwo'),'>bike<','>run<')),{err:'run'});
  is(A.wrdZwo(edit(txt('long.zwo'),'Power="0.65"','Power="abc"')),{err:'unread'},'a target that is not a number');
  is(A.wrdZwo(edit(txt('long.zwo'),'<SteadyState','<Riddle')),{err:'unread'},'a step of a kind nobody knows');
  is(A.wrdErg('[COURSE HEADER]\nMINUTES PERCENT\n[COURSE DATA]\n[END COURSE DATA]',null),{err:'unread'});
  is([A.zwoIs('<gpx>'),A.ergIs('a,b\n1,2')],[false,false]);
});
t('what the app writes it reads back: every template, .ZWO and .FIT',()=>{
  let z=0,f=0;
  Object.keys(A.STW_TPL).forEach(name=>A.STW_TPL[name].sports.forEach(sp=>{
    const k=name+' '+sp, w=A.stwFromTpl(name,sp);
    const a=w.sport==='bike'?A.wofZwo(w):null;
    if(a&&a.text){const r=A.wrdZwo(a.text); if(!r.w)throw new Error(k+' zwo '+JSON.stringify(r)); is(A.stwTotals(r.w,D).sec,A.stwTotals(w,D).sec,k+' .ZWO length'); is(Math.abs(A.stwTotals(r.w,D).load-A.stwTotals(w,D).load)<1,true,k+' .ZWO load');z++}
    const b=A.wofFit(w,D), u=b.bytes;
    if(u){const th=w.sport==='bike'?{power:250}:w.sport==='run'?{speed:4}:{speed:1.2}, r=A.wrdFit(u,()=>th);
      if(!r.w)throw new Error(k+' fit '+JSON.stringify(r)); is([r.w.sport,A.stwTotals(r.w,D).sec],[w.sport,A.stwTotals(w,D).sec],k+' .FIT length');f++;
      if(sp==='bike')is(A.wrdFit(u,()=>({power:null})),{err:'thr',need:'power'},k+' in watts needs a threshold')}
  }));
  if(z<3||f<8)throw new Error('only '+z+' .ZWO and '+f+' .FIT were compared');
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
