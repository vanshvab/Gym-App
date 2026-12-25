/* OVERHUMAN — strength falling on a cut → one step to a slower deficit (feature A, domain side)
   Spec docs/redesign/brain-ideas-2026-12-21.md §A; Ivan, 21 Dec: «Окей, тоді так і робимо». Rule S146.

   Real data: the owner's Hevy history (test/fixtures/real/hevy-ivan-full-anon.csv, 145 workouts)
   and his real weigh-ins (hevy-bodyweight-anon.json, placed by days before the last one, which is
   put on 1 Nov 2025). The cut phase is built here: the recommended preset (0.5–0.75 % a week),
   started 1 Oct 2025, so 31 days in and every main lift's last 3 sessions inside it.

   On 1 Nov 2025 the compound lifts liftTrend reads (S13, its own tests) are six: barbell row,
   incline press, dumbbell bench, seated cable row, iso-lateral row, one-arm dumbbell row. Three are
   down (the barbell row, the seated cable row and the one-arm row), none up:
     3 ≥ 2, 3 ≥ 6 × ½, 3 > 0 → broad enough.
   The weigh-ins of the 21 days (x = day, 0 = 11 Oct): 3 → 86.5, 4 → 85.8, 5 → 86.0, 6 → 85.6,
   7 → 84.8, 8 → 85.4, 13 → 84.4, 21 → 82.6. The least-squares slope, by hand below, is about
   −0.199 kg a day, −1.39 kg a week: losing, far past the scale's noise, and faster than the
   preset's band at ~85 kg (−0.43 to −0.64) — 'fast', not 'edge'. The step: rec → slow.

     node test/learn-cut.test.js                                                            */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
const mem={}, ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,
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
const eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),(m?m+': ':'')+JSON.stringify(a)+' ≠ '+JSON.stringify(b));

A.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8'));
const SESS=JSON.stringify(A.ST.sessions);
const BW=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-bodyweight-anon.json'),'utf8')).weighins;
const ASOF='2025-11-01';
function fresh(o){
  o=o||{};
  A.ST.sessions=JSON.parse(SESS);A.ST.mesos=[];A.ST.daily={};
  A.ST.profile.bw=(o.bw||BW).map(w=>({date:A.addDays(ASOF,-w.daysAgo),kg:w.kg}));
  A.ST.food.phase={id:'ph1',kind:o.kind||'cut',preset:o.preset||'rec',start:o.start||'2025-10-01',at:1};
}
/* The slope by hand: least squares over the weigh-ins of the 21 days. */
function handSlope(){
  const p=BW.filter(w=>w.daysAgo<=21).map(w=>({x:21-w.daysAgo,y:w.kg}));
  const mx=p.reduce((s,q)=>s+q.x,0)/p.length, my=p.reduce((s,q)=>s+q.y,0)/p.length;
  return p.reduce((s,q)=>s+(q.x-mx)*(q.y-my),0)/p.reduce((s,q)=>s+(q.x-mx)*(q.x-mx),0);
}

/* The main lifts of the day, worked out by hand (test/lift-hand.js, which calls nothing of the app): compound, trained
   in the 56 days, an answer to give, and the last three sessions that count all inside the cut. */
const HAND=require('./lift-hand.js')(JSON.parse(SESS),id=>{const e=A.exById(id);return !!e&&e.t==='compound'&&!/Assisted/i.test(e.n||'')});
function handMain(start){
  const ids=new Set(JSON.parse(SESS).filter(s=>s.date<=ASOF&&s.date>=A.addDays(ASOF,-56)).flatMap(s=>s.entries.map(e=>e.exId)).filter(id=>(A.exById(id)||{}).t==='compound'));
  return[...ids].map(id=>{const v=HAND.verdict(id,ASOF),last=HAND.dates(id,ASOF).slice(-3);return v&&last.length===3&&last[0]>=start?{id,state:v.state}:null}).filter(Boolean);
}
const MAIN=handMain('2025-10-01'), DOWN=MAIN.filter(x=>x.state==='down').map(x=>x.id).sort();

t('1 Nov 2025, 31 days into a cut: half the main lifts down and few up, losing 1.39 kg a week — one step slower, rec → slow',()=>{
  fresh();
  const c=A.cutStrength(ASOF);
  ok(c,'nothing offered');
  eq([c.main,c.down,c.up,c.quiet,c.next],[MAIN.length,DOWN.length,MAIN.filter(x=>x.state==='up').length,null,{preset:'slow'}]);
  ok(MAIN.length>=6&&DOWN.length>=MAIN.length/2,'the real day is a broad fall: '+DOWN.length+' of '+MAIN.length);
  eq(c.lifts.filter(x=>x.state==='down').map(x=>x.exId).sort(),DOWN);
  ok(Math.abs(c.pace.perWeek-handSlope()*7)<1e-9,c.pace.perWeek+' vs '+handSlope()*7);
  ok(Math.abs(handSlope()*7-(-1.39))<0.01,'hand slope '+handSlope()*7);
  eq(c.days,31);
});
t('the ladder: fast → rec, slow → a diet break',()=>{
  fresh({preset:'fast'});eq(A.cutStrength(ASOF).next,{preset:'rec'});
  fresh({preset:'slow'});eq(A.cutStrength(ASOF).next,{break:true});
});
t('not a cut: nothing (maintenance, a bulk)',()=>{
  fresh({kind:'maintain'});ok(A.cutStrength(ASOF)===null,'maintain');
  fresh({kind:'bulk'});ok(A.cutStrength(ASOF)===null,'bulk');
});
t('13 days in: too early to say anything',()=>{
  fresh({start:'2025-10-19'});ok(A.cutStrength(ASOF)===null,'13 days');
});
t('a lift whose last 3 sessions began before the cut is not counted: started 15 Oct, the rows from 2 and 9 Oct drop out',()=>{
  fresh({start:'2025-10-15'});const c=A.cutStrength(ASOF);
  /* Every main lift has one of its last 3 sessions before 15 Oct: none is left, so nothing is said. */
  ok(c===null,JSON.stringify(c&&[c.main,c.down]));
});
t('the weight not falling: the same weigh-ins held flat at 85 kg → nothing',()=>{
  fresh({bw:BW.map(w=>({daysAgo:w.daysAgo,kg:85}))});ok(A.cutStrength(ASOF)===null,'flat');
});
t('too few weigh-ins for a pace: nothing',()=>{
  fresh({bw:BW.slice(0,3)});ok(A.cutStrength(ASOF)===null,'3 weigh-ins');
});
/* Breadth, on the same real day, with liftTrend's answers stood in for by its own shape. */
function withStates(states,fn){
  const real=ctx.liftTrend;
  ctx.liftTrend=(id,asOf)=>{const r=real(id,asOf);if(!r)return r;const k=MAIN.findIndex(x=>x.id===id), st=typeof states==='function'?states(id):k<0?r.state:states[k];return st==='none'?null:Object.assign({},r,{state:st})};
  try{fresh();return fn()}finally{ctx.liftTrend=real}
}
t('one lift down is not broad: 1 of 8',()=>{
  eq(MAIN.length,8,'the patterns below are eight long');
  ok(withStates(['down','flat','flat','flat','flat','flat','flat','flat'],()=>A.cutStrength(ASOF))===null);
});
t('three down of eight is under half: nothing',()=>{
  ok(withStates(['down','down','down','flat','flat','flat','flat','flat'],()=>A.cutStrength(ASOF))===null);
});
t('four down and four up: not more down than up — nothing',()=>{
  ok(withStates(['down','up','down','up','down','up','down','up'],()=>A.cutStrength(ASOF))===null);
});
/* two of the day's main lifts answer, every other lift says nothing (a lift that is not a main one is asked too) */
const PAIR=(a,b)=>ID=>ID===MAIN[0].id?a:ID===MAIN[1].id?b:'none';
t('one lift down of two main lifts: half, more down than up, but under the 2 lifts needed — nothing',()=>{
  ok(withStates(PAIR('down','flat'),()=>A.cutStrength(ASOF))===null);
  ok(withStates(PAIR('down','down'),()=>A.cutStrength(ASOF))!==null,'2 of 2 down should speak');
});
t('13 days in with every lift\'s last 3 sessions inside: still too early',()=>{
  /* liftRows stood in for by its own rows, each moved to the cut's second week. */
  const real=ctx.liftRows;
  ctx.liftRows=(id,d)=>real(id,d).map(r=>Object.assign({},r,{date:r.date<'2025-10-19'?'2025-10-20':r.date}));
  let c13,c14;
  try{fresh({start:'2025-10-19'});c13=A.cutStrength(ASOF);fresh({start:'2025-10-18'});c14=A.cutStrength(ASOF)}finally{ctx.liftRows=real}
  ok(c13===null,'13 days');ok(c14&&c14.days===14,'14 days should speak');
});
t('a loss inside the scale\'s own noise says nothing: −0.3 kg a week with ±0.8 kg days',()=>{
  /* The ± pattern + − − + + − − + is balanced about the middle day, so the slope is the −0.3 alone
     and the standard error √(8 × 0.64 / 6 / 378) × 7 ≈ 0.33 (x = 0, 3 … 21; Σ(x − x̄)² = 378). */
  const bw=[0,3,6,9,12,15,18,21].map((x,i)=>({daysAgo:21-x,kg:85-0.3/7*x+[1,-1,-1,1,1,-1,-1,1][i]*0.8}));
  /* On the cautious preset (−0.21 to −0.43 kg a week at 85 kg) −0.3 is on pace: only the noise stops it. */
  fresh({bw,preset:'slow'});const wp=A.weightPace(ASOF);
  ok(wp&&wp.perWeek<0&&-wp.perWeek<=wp.se,'precondition: '+JSON.stringify(wp));
  ok(A.dietPace({kind:'cut',preset:'slow',weight:wp.kg,rate:wp.perWeek,rateSe:wp.se}).status==='on','precondition: on pace');
  ok(A.cutStrength(ASOF)===null,'within noise');
});
t('just past the cautious band by less than the noise ("edge"): no verdict, nothing',()=>{
  const bw=[0,3,6,9,12,15,18,21].map((x,i)=>({daysAgo:21-x,kg:Math.round((85-0.5/7*x+(i%2?0.3:-0.3))*100)/100}));
  fresh({bw,preset:'slow'});const wp=A.weightPace(ASOF);
  const pc=A.dietPace({kind:'cut',preset:'slow',weight:wp.kg,rate:wp.perWeek,rateSe:wp.se});
  ok(pc.status==='edge'&&-wp.perWeek>wp.se,'precondition: '+JSON.stringify([pc.status,pc.got,pc.lo,pc.se,wp.se]));
  ok(A.cutStrength(ASOF)===null,'edge');
});
t('a deload or a break of 10+ days in the last 14 (dlsQuiet): quiet',()=>{
  const real=ctx.dlsQuiet;ctx.dlsQuiet=()=>true;
  let c;try{fresh();c=A.cutStrength(ASOF)}finally{ctx.dlsQuiet=real}
  ok(c&&c.quiet==='deload'&&c.next===null,JSON.stringify(c&&[c.quiet,c.next]));
});
t('a deload week now: quiet, and no step offered',()=>{
  fresh();
  /* A one-week block whose week is closed: the week now is its deload (week 2 of 1 + 1). */
  const m=A.newMeso({name:'B',weeks:1,start:A.addDays(ASOF,-30),goal:'cut',kind:'rp',days:[{name:'A',slots:[{exId:'s_barbell_row',sets:3}]}]});
  m.closed={1:1};A.ST.mesos=[m];
  const c=A.cutStrength(ASOF);
  ok(c&&c.quiet==='deload'&&c.next===null,JSON.stringify(c&&[c.quiet,c.next,A.mesoWeek(m)]));
});
t('two of the last three sessions after a flagged night: quiet "night"',()=>{
  fresh();
  const real=ctx.nightOf, flagged={'2025-11-01':1,'2025-10-30':1};   // his last three: 30 Oct, 31 Oct, 1 Nov
  ctx.nightOf=(d,noRun)=>flagged[d]?{date:d,ok:true,flag:true}:{date:d,ok:false,why:'nosync'};
  let c;try{c=A.cutStrength(ASOF)}finally{ctx.nightOf=real}
  ok(c&&c.quiet==='night'&&c.next===null,JSON.stringify(c&&[c.quiet,c.next]));
  fresh();const c2=A.cutStrength(ASOF);ok(c2&&c2.quiet===null,'with no nights on file it is not quiet');
});
t('a reading does not write: the state is the same before and after',()=>{
  fresh();const before=JSON.stringify(A.ST);A.cutStrength(ASOF);eq(JSON.stringify(A.ST)===before,true);
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
