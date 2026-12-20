/* OVERHUMAN — the training numbers say the same thing everywhere (statistics audit, wave 2)

   Ivan, 15 Dec: «Чи всі данні рахуються вірно. Чи вся статистика правильна і зрозуміла» and
   «По всіх неточностях і помилках - треба все виправити». Each case is what Ivan saw, with the
   expected value worked out by hand from test/fixtures/real/hevy-ivan-full-anon.csv (and
   hevy-measures-anon.csv for bodyweight), never read off the app.

   T6  "Sets" counted the Warm Up block. 30 days to 12 Apr 2026 (14 Mar – 12 Apr): the file has
       188 rows that are not warm-ups; 10 of them are "Warm Up", a block of minutes with no
       weight and no reps. Sets = 188 − 10 = 178 (Statistics showed 188).
   T7  A "New record" toast on Hammer Curl 17.5 kg × 11 on 11 Apr 2026. 17.5 × 12 was done on
       9 Jun 2025 (and 22.5 × 12 on 4 Aug 2025): the same weight for more reps is no record.
   T2  The exercise chart and the Records tile gave two estimated maxes for Weighted Pull Up.
       The newest session, 14 Mar 2026: belt 5 kg × 8, no reserve logged, bodyweight 86.5 kg
       (weigh-in in force that day). On top of bodyweight: (86.5 + 5) × (1 + 8/30) − 86.5
       = 115.9 − 86.5 = 29.4 kg — the chart's last point and the tile both.
   T8  Incline Barbell Press, 29 Sep 2025 (90 × 7 @RPE 7.5, 80 × 9 @8.5, 70 × 9 @8, 60 × 12 @7):
       the chart mixed sets with a reserve and sets without one. Read without the reserve, as
       every point of this chart is: 90 × (1 + 7/30) = 111.0. 9 Oct 2025, 90 × 10:
       90 × (1 + 10/30) = 120.0. 29 Sep is 111, not 120.
       Past 10 reps there is no Epley point (S16): Overhead Cable Extension, 29 May 2025, held
       54 × 12, 64 × 14, 64 × 12 — no set of 10 or fewer, so no point that day.
   T15 Hevy RPE 8.5 is 1.5 reps in reserve: the same 29 Sep row, 80 × 9 at RPE 8.5, imports as
       RIR 1.5 (it was rounded to 2), and 90 × 7 at RPE 7.5 as 2.5.
   T18 (a) a session dated after today is not in "the last 28 days" of failAudit;
       (b) plates of 5 and 2 make 32 kg on a 20 kg bar: (32 − 20) / 2 = 6 = 2 + 2 + 2 a side;
       (c) a deload keeps half the sets, never more: 3 sets → 1 (1.5 down), 4 → 2.
   Item 9 (T10 follow-up) Seated Cable Row logged under two titles in one session (V Grip, then
       Bar Wide Grip) is one movement: each set of the later day is compared at most once and each
       set of the earlier day at most once. Since audit 2 / TL2 (Ivan's decision: sets are scored
       top with top, ramp with ramp, back-off with back-off; a set with no partner of its kind is
       not scored) the count depends on the kinds of the two days, worked out in the case below.
       The defect (T10) paired each title with the earlier day's first title, so that title's sets
       were compared twice: 6 Sep -> 15 Sep gave 4 scores, 27 Aug -> 6 Sep gave 4.

     node test/training-numbers-agree.test.js                                                  */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
/* The page's clock stands on 12 Apr 2026, noon: "the last 30 days" is a fixed window. */
const NOW=new Date('2026-04-12T12:00:00').getTime(), RD=Date;
class FDate extends RD{constructor(...a){if(a.length===0)super(NOW);else super(...a)} static now(){return NOW}}
const mem={}, ctx={console,Math,Date:FDate,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,
  Blob,Response,Uint8Array,btoa,atob,URL,TextEncoder,TextDecoder,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},
  navigator:{languages:['en-US'],onLine:true},localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
  document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){}}},
  window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
  render(){},renderBg(){},toast(){},tr:s=>s,$:()=>null,sheet(){},closeSheet(){},fetch:async()=>{throw new Error('offline')}};
vm.createContext(ctx);
vm.runInContext(SRC+'\n;globalThis.__x={'+NAMES.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
const A=ctx.__x;
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const FX=path.join(__dirname,'fixtures','real');
const CSV=fs.readFileSync(path.join(FX,'hevy-ivan-full-anon.csv'),'utf8');
A.hevyImport(CSV);
A.measureImport(fs.readFileSync(path.join(FX,'hevy-measures-anon.csv'),'utf8'));
const sessOn=(d,id)=>A.ST.sessions.find(s=>s.date===d&&s.entries.some(e=>e.exId===id));
const setsOf=(d,id)=>[].concat(...sessOn(d,id).entries.filter(e=>e.exId===id).map(e=>e.sets.filter(x=>!x.warm)));

t('precondition: the clock reads 12 Apr 2026 and the history is in',()=>{
  ok(A.today()==='2026-04-12','today '+A.today());
  ok(A.ST.sessions.length>100,'sessions '+A.ST.sessions.length);
});

t('T6 — Statistics, 30 days to 12 Apr 2026: 178 sets, not 188 (the Warm Up block is no set)',()=>{
  const r=A.statsTotals('2026-03-14','2026-04-12');
  ok(r.sets===178,'sets '+r.sets);
});
t('T6 — the Warm Up block is not a set in the session summary either',()=>{
  /* 12 Apr 2026 has no session; the newest session with a Warm Up block in the window, counted by hand. */
  const s=A.ST.sessions.filter(s=>s.date>='2026-03-14'&&s.date<='2026-04-12'&&s.entries.some(e=>{const x=A.exById(e.exId);return x&&x.name==='Warm Up'}))
    .sort((a,b)=>a.date<b.date?1:-1)[0];
  ok(s,'a session with Warm Up');
  const byHand=s.entries.filter(e=>{const x=A.exById(e.exId);return !(x&&x.name==='Warm Up')}).reduce((n,e)=>n+e.sets.filter(x=>!x.warm&&x.done!==false&&!x.odd).length,0);
  const got=A.sessionStats(s).sets;
  ok(got===byHand,s.date+': '+got+' against '+byHand);
});

t('T7 — Hammer Curl 17.5 kg × 11 on 11 Apr 2026 is no record (17.5 × 12 done on 9 Jun 2025)',()=>{
  const H='s_hammer_curl', s=sessOn('2026-04-11',H);
  ok(s,'the session'); ok(setsOf('2025-06-09',H).some(x=>x.w===17.5&&x.reps===12),'17.5 × 12 on 9 Jun 2025');
  ok(A.isPR(H,{w:17.5,reps:11},s.id,s.date)===false,'isPR said yes');
});

t('T2 — Weighted Pull Up: the chart and the tile give one estimate, 29.4 kg on top of bodyweight',()=>{
  const W='s_weighted_pull_up';
  ok(A.bwOn('2026-03-14')===86.5,'bodyweight '+A.bwOn('2026-03-14'));
  ok(setsOf('2026-03-14',W).some(x=>x.w===5&&x.reps===8),'5 × 8 on 14 Mar 2026');
  const last=A.exTrend(W).filter(r=>r.date==='2026-03-14')[0];
  ok(last&&last.e1c===29.4,'chart '+(last&&last.e1c));
  const est=A.liftBests(W).est;
  ok(est&&Math.round(est.kg*10)/10===29.4,'tile '+(est&&est.kg));
});

t('T8 — Incline Barbell Press: 29 Sep 2025 is 111 kg, not 120 (no reserve mixed into the chart)',()=>{
  const I='s_incline_barbell_press', tr=A.exTrend(I);
  const p=d=>tr.filter(r=>r.date===d)[0];
  ok(p('2025-09-29')&&p('2025-09-29').e1c===111,'29 Sep '+(p('2025-09-29')&&p('2025-09-29').e1c));
  ok(p('2025-10-09')&&p('2025-10-09').e1c===120,'9 Oct '+(p('2025-10-09')&&p('2025-10-09').e1c));
});
t('T8 — no Epley point past 10 reps: Overhead Cable Extension, 29 May 2025 (12, 14, 12 reps)',()=>{
  const O='s_overhead_cable_extension';
  ok(setsOf('2025-05-29',O).every(x=>x.reps>10),'every set over 10 reps');
  const p=A.exTrend(O,999).filter(r=>r.date==='2025-05-29')[0];
  ok(p,'the session is in the chart'); ok(!(p.e1c>0),'a point of '+p.e1c);
});

t('T15 — Hevy RPE 8.5 imports as 1.5 in reserve, not 2',()=>{
  const row=CSV.split('\n').find(l=>/^.*"29 Sep 2025, 17:19".*,Incline Bench Press \(Barbell\),,,4,normal,80,9,,,8\.5\s*$/.test(l));
  ok(row,'the CSV row 80 × 9 at RPE 8.5');
  const S=setsOf('2025-09-29','s_incline_barbell_press');
  const a=S.find(x=>x.w===80&&x.reps===9), b=S.find(x=>x.w===90&&x.reps===7);
  ok(a&&a.rir===1.5,'80 × 9: '+(a&&a.rir)); ok(b&&b.rir===2.5,'90 × 7: '+(b&&b.rir));
});

t('T18a — a session dated after today is not in failAudit\'s last 28 days',()=>{
  const before=JSON.stringify(A.failAudit(28));
  A.ST.sessions.push({id:'__future',date:A.addDays(A.today(),3),entries:[{exId:'s_hammer_curl',sets:[{w:20,reps:8,rir:0,done:true,fail:true}]}]});
  const after=JSON.stringify(A.failAudit(28));
  A.ST.sessions=A.ST.sessions.filter(s=>s.id!=='__future');
  ok(after===before,before+' → '+after);
});
t('T18b — plates of 5 and 2 make 32 kg on a 20 kg bar: 2 + 2 + 2 a side',()=>{
  const r=A.platesFor(32,20,[5,2]);
  ok(r.exact===true,'exact '+r.exact); ok(JSON.stringify(r.side)==='[2,2,2]','side '+JSON.stringify(r.side)); ok(r.total===32,'total '+r.total);
});
t('T18b — the standard set is still greedy: 100 kg on 20 is 25 + 15 a side',()=>{
  const r=A.platesFor(100,20,[25,20,15,10,5,2.5,1.25]);
  ok(r.exact&&JSON.stringify(r.side)==='[25,15]','side '+JSON.stringify(r.side));
});
t('T18c — a deload keeps half the sets, never more: 3 → 1, 4 → 2',()=>{
  const m=A.newMeso({name:'t',weeks:4,days:[{name:'A',slots:[{exId:'s_hammer_curl',sets:3},{exId:'s_incline_barbell_press',sets:4}]}]});
  A.ST.mesos=A.ST.mesos.filter(x=>x.id!==m.id);
  ok(m.days[0].slots[0].dl===1,'3 sets → '+m.days[0].slots[0].dl);
  ok(m.days[0].slots[1].dl===2,'4 sets → '+m.days[0].slots[1].dl);
});

/* Item 9 by hand. Hevy RPE r imports as r ≥ 10 → failure, RIR 0; otherwise RIR (10 − r);
   no RPE → no RIR. Estimated max (Epley, S16) = w × (1 + (reps + RIR) / 30), no RIR → 0.
   A cable row carries no bodyweight, so the load is the weight. Warm-ups are not sets.
   The two titles are one movement, V Grip's sets first (the order of the file).
   Kinds (TL2): top = best estimate; ramp = a lighter set before it; back = every other set.

   27 Aug 2025  86×7 @0 (RPE 10) 106.07 · 86×7 @0 106.07 · 80×8 – 101.33 · 80×9 – 104.00 · 80×8 – 101.33
                top = the first 86×7 (the first of two equal); nothing before it → ramp none;
                back = 86×7, 80×8, 80×9, 80×8.
   6 Sep 2025   86×7 @0.5 (RPE 9.5) 107.50 · 86×7 @0 (RPE 10) 106.07 · 80×10 @0.5 108.00 ·
                80×9 @0.5 105.33 · 80×8 @0.5 102.67
                top = 80×10 (108.0); the two 86×7 before it are heavier, so they are back-off,
                not ramp → ramp none; back = 86×7 @0.5, 86×7 @0, 80×9, 80×8.
   15 Sep 2025  79×9 @0 (RPE 10) 102.70 · 66×12 @2 (RPE 8) 96.80 · 80×8 @1 (RPE 9) 104.00 ·
                66×12 @1 94.60 · 66×12 @2 96.80
                top = 80×8 @1 (104.0); 79×9 and 66×12 before it are lighter → ramp;
                back = 66×12 @1, 66×12 @2.

   (a) 27 Aug as week 1, 6 Sep as week 2: top 1 + ramp min(0,0) + back min(4,4) = 5 scores,
       pairs  86×7@0→80×10@0.5 | 86×7@0→86×7@0.5, 80×8@-→86×7@0, 80×9@-→80×9@0.5, 80×8@-→80×8@0.5.
   (b) 6 Sep as week 1, 15 Sep as week 2: top 1 + ramp min(0,2) = 0 + back min(4,2) = 2 → 3 scores,
       pairs  80×10@0.5→80×8@1 | 86×7@0.5→66×12@1, 86×7@0→66×12@2. 79×9 and 66×12 (V Grip,
       ramp) have no ramp partner on 6 Sep and are not scored (TL2); 6 Sep's 80×9 and 80×8 have
       no back-off partner left.
   Under the T10 defect each title of the later day met the earlier day's FIRST title (V Grip:
   top 86×7, back 86×7): (a) 2 + 2 = 4 scores, (b) 2 + 2 = 4, the V Grip sets compared twice. */
const item9=(d1,d2)=>{
  const R='s_seated_cable_row', w1=sessOn(d1,R), w2=sessOn(d2,R);
  ok(w1.entries.filter(e=>e.exId===R).length===2&&w2.entries.filter(e=>e.exId===R).length===2,'two titles each day');
  ok(setsOf(d1,R).length===5&&setsOf(d2,R).length===5,'5 + 5 sets');
  const m=A.newMeso({name:'t',weeks:4,start:d1,days:[{name:'A',slots:[{exId:R,sets:5}]}]});
  /* the two days as logged, this movement's entries only: the other lifts of the day train the back too */
  const only=s=>s.entries.filter(e=>e.exId===R);
  const k1=Object.assign({},w1,{mesoId:m.id,week:1,dayIdx:0,entries:only(w1)}), k2=Object.assign({},w2,{mesoId:m.id,week:2,dayIdx:0,entries:only(w2)});
  /* every comparison the score makes, as the two set objects it compared */
  const pairs=[], orig=ctx.perfOfSet;
  ctx.perfOfSet=function(p,c){pairs.push([p,c]);return orig.apply(this,arguments)};
  const keep=A.ST.sessions; A.ST.sessions=[k1,k2];
  let r; try{ r=A.perfByMuscle(m,k2); } finally { ctx.perfOfSet=orig; A.ST.sessions=keep; A.ST.mesos=A.ST.mesos.filter(x=>x.id!==m.id); }
  const own=(s,x)=>only(s).some(e=>e.sets.indexOf(x)>=0);
  const nm=x=>x.w+'x'+x.reps+'@'+(A.setRIR(x)==null?'-':A.setRIR(x));
  return{r,pairs,pri:A.exById(R).pri[0],
    uniq:i=>new Set(pairs.map(p=>p[i])).size===pairs.length,
    homes:pairs.every(p=>own(w1,p[0])&&own(w2,p[1])),
    names:pairs.map(p=>nm(p[0])+'>'+nm(p[1])).join(' ')};
};
t('item 9 — Seated Cable Row under two titles, 27 Aug → 6 Sep 2025: each of the 5 sets is compared once',()=>{
  const x=item9('2025-08-27','2025-09-06');
  ok(x.homes,'every pair is an earlier-day set with a later-day set');
  ok(x.uniq(1),'a 6 Sep set compared twice: '+x.names);
  ok(x.uniq(0),'a 27 Aug set compared twice: '+x.names);
  ok(x.names==='86x7@0>80x10@0.5 86x7@0>86x7@0.5 80x8@->86x7@0 80x9@->80x9@0.5 80x8@->80x8@0.5','pairs '+x.names);
  ok(x.r[x.pri]&&x.r[x.pri].n===5,x.pri+': '+(x.r[x.pri]&&x.r[x.pri].n)+' scores');
});
t('item 9 — Seated Cable Row under two titles, 6 Sep → 15 Sep 2025: top with top, back-off with back-off, no set twice (3 scores)',()=>{
  const x=item9('2025-09-06','2025-09-15');
  ok(x.homes,'every pair is an earlier-day set with a later-day set');
  ok(x.uniq(1),'a 15 Sep set compared twice: '+x.names);
  ok(x.uniq(0),'a 6 Sep set compared twice: '+x.names);
  ok(x.names==='80x10@0.5>80x8@1 86x7@0.5>66x12@1 86x7@0>66x12@2','pairs '+x.names);
  ok(x.r[x.pri]&&x.r[x.pri].n===3,x.pri+': '+(x.r[x.pri]&&x.r[x.pri].n)+' scores');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
