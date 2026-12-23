/* OVERHUMAN — thresholds, heart-rate anchors, zones and proposals (B1, Task P1)

   Spec: docs/redesign/load-model.md, sections 2.1 (heart-rate anchors) and
   2.6 (thresholds, tests, zones). Thresholds are decisions a person makes,
   so each is a stamped record (`at`) in ST.thr, never removed, only switched
   off, and listed in SYNC_DECISIONS so a stale device cannot take one back.
   Expected values are worked out by hand in the comment beside them.

     node test/thresholds.test.js                                          */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js',
  'domain/activities.js','domain/endur-stats.js','domain/thresholds.js'];

function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['en-US']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return {A:ctx.__api,mem};
}

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
function is(got,want,label){if(JSON.stringify(got)!==JSON.stringify(want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}
function near(got,want,label,tol){tol=tol==null?1e-6:tol;if(typeof got!=='number'||!(Math.abs(got-want)<=tol))throw new Error((label||'')+' got '+got+', want '+want)}

const {A,mem}=boot();
const fresh=()=>{A.ST=A.blank();A.ST.activities=[];A.ST.daily={};return A.ST};
const D='2026-12-10';

/* ---------- the record ---------- */
t('a threshold is stamped with when it was decided and saved',()=>{
  fresh();
  const before=Date.now();
  const r=A.thrSet('power','bike',250,'2026-11-01','test');
  ok(r.at>=before&&r.at<=Date.now(),'at is the moment of the decision');
  is([r.kind,r.sport,r.v,r.from,r.src,r.off],['power','bike',250,'2026-11-01','test',false]);
  is(A.ST.thr[r.id],r,'kept under its id');
  ok(mem['overhuman.v1']&&JSON.parse(mem['overhuman.v1']).thr[r.id],'written through save()');
});
t('the value in force on a date is the one set from the latest date not after it',()=>{
  fresh();
  A.thrSet('power','bike',250,'2026-11-01'); A.thrSet('power','bike',270,'2026-12-01');
  is(A.thrAt('power','bike','2026-10-31'),null,'before any');
  is(A.thrAt('power','bike','2026-11-15'),250);
  is(A.thrAt('power','bike','2026-12-01'),270);
  is(A.thrAt('power','run','2026-12-05'),null,'another sport has none');
});
t('switched off, a threshold no longer counts; nothing is removed',()=>{
  fresh();
  A.thrSet('power','bike',250,'2026-11-01'); const b=A.thrSet('power','bike',270,'2026-12-01');
  A.thrOff(b.id);
  is(A.thrAt('power','bike',D),250);
  is(Object.keys(A.ST.thr).length,2,'the record stays'); is(A.ST.thr[b.id].off,true);
  ok(A.ST.thr[b.id].at>=b.at,'switching off is a decision too, stamped again');
});
t('two set for the same date: the later decision wins',()=>{
  fresh();
  const a=A.thrSet('hr','all',165,'2026-12-01'); const b=A.thrSet('hr','all',168,'2026-12-01');
  A.ST.thr[a.id].at=1; A.ST.thr[b.id].at=2;
  is(A.thrAt('hr','all',D),168);
});
t('a sport falls back to a threshold set for all sports',()=>{
  fresh();
  A.thrSet('hr','all',165,'2026-12-01');
  is(A.thrAt('hr','run',D),165);
  A.thrSet('hr','run',170,'2026-12-01');
  is(A.thrAt('hr','run',D),170); is(A.thrAt('hr','bike',D),165);
});
t('thresholds are decisions the sync protects (SYNC_DECISIONS has thr.*)',()=>{
  const src=fs.readFileSync(path.join(ROOT,'data/sync.js'),'utf8');
  const m=/const SYNC_DECISIONS=(\[[^;]*\]);/.exec(src); ok(m,'SYNC_DECISIONS not found');
  ok(JSON.parse(m[1].replace(/'/g,'"')).some(p=>p.join('.')==='thr.*'),'thr.* is not listed');
});

/* ---------- heart-rate anchors (2.1) ---------- */
t('no entered values: rest from 30 days, max the third highest, threshold estimated',()=>{
  const st=fresh();
  for(let i=0;i<30;i++)st.daily[A.addDays(D,-i)]={rhr:50};
  st.activities=[195,192,190,185].map((h,i)=>({id:'a'+i,type:'run',date:A.addDays(D,-i*10),dur:40,hrMax:h}));
  /* third highest of 195, 192, 190, 185 is 190 (a single spike is left out);
     threshold 50 + 0.85 × (190 − 50) = 169 */
  is(A.hrOn(D),{rest:50,max:190,thr:169,sex:'m',est:true});
});
t('entered values win; the threshold from a test is not an estimate',()=>{
  const st=fresh(); st.profile.sex='f';
  st.activities=[{id:'a',type:'run',date:D,dur:40,hrMax:200}];
  A.thrSet('max','all',192,'2026-01-01'); A.thrSet('rest','all',48,'2026-01-01'); A.thrSet('hr','all',172,'2026-01-01');
  /* no daily data: rest is the entered 48 */
  is(A.hrOn(D),{rest:48,max:192,thr:172,sex:'f',est:false});
});
t('nothing at all: 208 − 0.7 × age, rest 60',()=>{
  const st=fresh(); st.profile.bday='1990-12-10';
  /* 36 years on 2026-12-10: 208 − 25.2 = 182.8; threshold 60 + 0.85 × 122.8 = 164.38 */
  const p=A.hrOn(D); near(p.max,182.8); is(p.rest,60); near(p.thr,164.38); is(p.est,true);
  fresh(); is(A.hrOn(D).max,null,'no age, no watch: no maximum'); is(A.hrOn(D).thr,null);
});
/* Ivan, 23 Dec: after three easy rides the threshold came out near 120 and the Load too high */
t('three easy rides do not lower the maximum: the age formula stands until the heart has been near it',()=>{
  const at=(hs,bday)=>{const st=fresh(); if(bday)st.profile.bday=bday;
    st.activities=hs.map((h,i)=>({id:'a'+i,type:'bike',date:A.addDays(D,-i),dur:40,hr:105,hrMax:h})); return A.hrOn(D)};
  const B='1990-12-10';                      /* 36 years: 182.8; one standard error below is 172.0 */
  near(at([128,124,120],B).max,182.8); near(at([128,124,120],B).thr,164.38);
  near(at([190,188,171],B).max,182.8,'171: still under 172.0');
  is(at([190,188,173],B).max,173,'173: a measurement, though under the formula');
  is(at([199,198,197],B).max,197,'above the formula');
  is(at([128,124,120]).max,120,'no birthday: nothing to compare with');
});
t('an easy ride weighs no more for having been one of three',()=>{
  const load=n=>{const st=fresh(); st.profile.bday='1990-12-10'; st.profile.sex='m';
    st.activities=Array.from({length:n},(_,i)=>({id:'a'+i,type:'bike',date:A.addDays(D,-i),dur:60,hr:105,hrMax:120})); return A.hrOn(D).thr};
  is(load(3),load(2));
});
t('a typed maximum wins over both',()=>{
  const st=fresh(); st.profile.bday='1990-12-10'; A.thrSet('max','all',160,'2026-01-01');
  st.activities=[128,124,120].map((h,i)=>({id:'a'+i,type:'bike',date:A.addDays(D,-i),dur:40,hrMax:h}));
  is(A.hrOn(D).max,160);
});
t('the maximum looks back 24 months only',()=>{
  const st=fresh();
  st.activities=[{id:'o',type:'run',date:'2024-11-01',dur:40,hrMax:205},{id:'b',type:'run',date:'2024-11-02',dur:40,hrMax:204},
    {id:'c',type:'run',date:'2024-11-03',dur:40,hrMax:203},
    {id:'n1',type:'run',date:'2026-01-01',dur:40,hrMax:185},{id:'n2',type:'run',date:'2026-02-01',dur:40,hrMax:184},{id:'n3',type:'run',date:'2026-03-01',dur:40,hrMax:183}];
  is(A.hrOn(D).max,183);
});

/* ---------- zones (2.6) ---------- */
t('zones by percent of threshold',()=>{
  /* power < 56 · 56–75 · 76–90 · 91–105 · > 105; heart rate < 81 · 81–89 · 90–93 · 94–99 · ≥ 100 */
  is([0.50,0.56,0.80,1.00,1.10].map(p=>A.zoneOf('power',p)),[1,2,3,4,5]);
  is([0.80,0.81,0.92,0.95,1.00].map(p=>A.zoneOf('hr',p)),[1,2,3,4,5]);
  is([0.70,0.80,0.90,1.00,1.05].map(p=>A.zoneOf('pace',p)),[1,2,3,4,5]);
});

/* ---------- proposals (2.6) ---------- */
t('power: 95 % of the best ride of 20 min or more, if at least 3 % above the current',()=>{
  const st=fresh();
  st.activities=[{id:'r',type:'bike',date:A.addDays(D,-5),dur:30,pw:280},{id:'old',type:'bike',date:A.addDays(D,-50),dur:30,pw:400},
    {id:'short',type:'bike',date:A.addDays(D,-3),dur:15,pw:350}];
  A.thrSet('power','bike',250,'2026-01-01');
  /* 280 × 0.95 = 266; 266 / 250 = 1.064 → proposed. The 50-day-old ride and the 15-min one do not count. */
  const p=A.thrPropose(D).find(x=>x.kind==='power');
  ok(p,'no proposal'); is([p.sport,p.was,p.v,p.act],['bike',250,266,'r']);
  A.thrSet('power','bike',260,'2026-01-02');
  ok(!A.thrPropose(D).some(x=>x.kind==='power'),'266 / 260 = 1.023, under 3 %');
  A.thrSet('power','bike',300,'2026-01-03');
  ok(!A.thrPropose(D).some(x=>x.kind==='power'),'never a lower value');
});
t('power: a ride from a file gives its measured best 20 minutes, not its average',()=>{
  const st=fresh(); A.thrSet('power','bike',250,'2026-01-01');
  /* two hours at 190 W on average with 20 minutes at 300 W inside: 300 × 0.95 = 285, not 190 × 0.95 = 181 */
  st.activities=[{id:'f',type:'bike',date:A.addDays(D,-4),dur:120,pw:190,best:{300:330,1200:300}},{id:'w',type:'bike',date:A.addDays(D,-2),dur:30,pw:280}];
  const p=A.thrPropose(D).find(x=>x.kind==='power'); ok(p,'no proposal'); is([p.v,p.act],[285,'f']);
  st.activities[0].date=A.addDays(D,-50); A.save();
  is(A.thrPropose(D).find(x=>x.kind==='power').act,'w','past 42 days: the other ride, by its average (266)');
});
t('run pace: the best flat run of 30 min or more, faster than the current',()=>{
  const st=fresh();
  st.activities=[{id:'r',type:'run',date:A.addDays(D,-2),dur:40,dist:10,elev:50},{id:'h',type:'run',date:A.addDays(D,-1),dur:40,dist:12,elev:400}];
  A.thrSet('pace','run',3.9,'2026-01-01');
  /* 10 km in 40 min = 4.1667 m/s; the hilly one (33 m/km) is skipped */
  const p=A.thrPropose(D).find(x=>x.kind==='pace'); ok(p,'no proposal'); near(p.v,10000/2400); is(p.act,'r');
  A.thrSet('pace','run',4.2,'2026-01-02'); ok(!A.thrPropose(D).some(x=>x.kind==='pace'),'never slower');
});
t('swim: critical speed from the best 400 m and 200 m',()=>{
  const st=fresh();
  st.activities=[{id:'a',type:'swim',date:A.addDays(D,-3),dist:0.4,dur:6},{id:'b',type:'swim',date:A.addDays(D,-2),dist:0.2,dur:170/60}];
  /* (400 − 200) / (360 − 170) = 200 / 190 = 1.0526 m/s */
  const p=A.thrPropose(D).find(x=>x.kind==='css'); ok(p,'no proposal'); near(p.v,200/190); is(p.was,null);
});
t('maximum heart rate: the third highest over 24 months, if above the current',()=>{
  const st=fresh();
  st.activities=[195,192,190,185].map((h,i)=>({id:'a'+i,type:'run',date:A.addDays(D,-i*10),dur:40,hrMax:h}));
  A.thrSet('max','all',188,'2026-01-01');
  const p=A.thrPropose(D).find(x=>x.kind==='max'); ok(p,'no proposal'); is([p.was,p.v],[188,190]);
  A.thrSet('max','all',191,'2026-01-02'); ok(!A.thrPropose(D).some(x=>x.kind==='max'),'not lower');
});
t('threshold heart rate: from the run or ride that gave the pace or power, only upward',()=>{
  const st=fresh();
  st.activities=[{id:'r',type:'run',date:A.addDays(D,-2),dur:40,dist:10,elev:50,hr:171}];
  A.thrSet('hr','all',165,'2026-01-01');
  const p=A.thrPropose(D).find(x=>x.kind==='hr'); ok(p,'no proposal'); is([p.was,p.v,p.act],[165,171,'r']);
  A.thrSet('hr','all',175,'2026-01-02'); ok(!A.thrPropose(D).some(x=>x.kind==='hr'),'not lower');
});
t('proposing reads only',()=>{
  const st=fresh();
  st.activities=[{id:'r',type:'bike',date:A.addDays(D,-5),dur:30,pw:280}];
  const before=JSON.stringify(A.ST); A.thrPropose(D); A.hrOn(D); A.thrAt('power','bike',D);
  is(JSON.stringify(A.ST),before);
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
