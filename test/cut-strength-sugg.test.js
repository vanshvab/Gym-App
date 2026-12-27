/* OVERHUMAN — strength falling on a cut, offered in Food's Suggested changes (feature A, the card's logic)
   Ivan, 21 Dec: «Окей, тоді так і робимо» (variant 2: Food's Suggested changes). Rule S146.

   Real data, as test/learn-cut.test.js: the owner's Hevy history (145 workouts) and his real
   weigh-ins placed so the last one is on 1 Nov 2025; a recommended cut (0.5–0.75 % a week) from
   1 Oct. The clock of the whole domain is set to 1 Nov 2025 12:00, so "today" is that day.

   Worked by hand:
     lifts down: barbell row, seated cable row, one-arm dumbbell row — 3 of 6 main lifts.
     weeks: the earliest of the 6 sessions liftTrend compares for those three, to 1 Nov, in weeks.
     pace: the least-squares slope of the weigh-ins of the 21 days, −0.199 kg a day = −1.39 kg a week;
           as a share of the weight trend (the weigh-in regression's own kg) −1.39 / kg × 100.
     the step: recommended 0.5–0.75 % → cautious 0.25–0.5 %.
   Apply writes the phase through startPhase (preset 'slow', pct 0.375), journals why with
   phaseNote, and is quiet for 21 days after (the pace is a 21-day slope). Not now is quiet a week.

     node test/cut-strength-sugg.test.js                                                       */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
/* The clock: a Date whose "now" is NOW (moved by the test), everything else the real Date. */
let NOW=Date.parse('2025-11-01T12:00:00');
const RD=Date;
class FD extends RD{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return NOW}}
const mem={}, ctx={console,Math,Date:FD,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,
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
  NOW=Date.parse(ASOF+'T12:00:00');
  A.ST.sessions=JSON.parse(SESS);A.ST.mesos=[];A.ST.daily={};A.ST.phlog=[];
  A.ST.profile.bw=BW.map(w=>({date:A.addDays(ASOF,-w.daysAgo),kg:w.kg}));
  A.ST.profile.goalW=0;
  A.ST.food.phase={id:'ph1',kind:'cut',preset:o.preset||'rec',pct:o.preset==='fast'?0.875:0.6,start:'2025-10-01',at:1};
  A.ST.food.suggNoStr=o.no||'';A.ST.food.lastCheckIn=ASOF;
}
/* The slope by hand: least squares over the weigh-ins of the 21 days (as learn-cut.test.js). */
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

t('1 Nov 2025, recommended cut: the card names the lifts that fell, the weeks, the pace and the step to cautious',()=>{
  fresh();
  const o=A.cutSlowOffer();
  ok(o,'nothing offered');
  eq(o.kind,'strength');
  eq([o.down.length,o.main],[DOWN.length,MAIN.length]);
  eq(o.down.map(x=>x.exId).sort(),DOWN);
  o.down.forEach(x=>{ok(x.d<0,x.exId+' '+x.d);ok(Math.abs(x.d-(x.now/x.ref-1)*100)<1e-9,'d is now/ref')});
  /* the line speaks of the last 30 days; a comparison of six sessions, of the days they took */
  const from=DOWN.map(id=>HAND.verdict(id,ASOF).step?HAND.dates(id,ASOF).slice(-6)[0]:A.addDays(ASOF,-30)).sort()[0];
  eq(o.weeks,Math.round(A.dayGap(from,ASOF)/7),'weeks from '+from);
  ok(Math.abs(o.pace.perWeek-handSlope()*7)<1e-9,'pace');
  ok(Math.abs(o.pace.pct-(-handSlope()*7/o.pace.kg*100))<1e-9,'pct');
  eq([o.from,o.to],[{id:'rec',lo:0.5,hi:0.75},{id:'slow',lo:0.25,hi:0.5}]);
});
t('it is in the Suggested changes list on the check-in day, whoever sets the targets',()=>{
  fresh();
  ok(A.suggList().some(s=>s.kind==='strength'),'not in the list: '+A.suggList().map(s=>s.kind));
});
t('on an aggressive cut the step is one, to recommended (0.75–1 % → 0.5–0.75 %)',()=>{
  fresh({preset:'fast'});
  const o=A.cutSlowOffer();eq([o.from,o.to],[{id:'fast',lo:0.75,hi:1},{id:'rec',lo:0.5,hi:0.75}]);
});
t('already cautious: the next step would be a diet break, which is nutrition\'s own card — silent here',()=>{
  fresh({preset:'slow'});ok(A.cutStrength(ASOF).next.break,'precondition');ok(A.cutSlowOffer()===null);
});
t('quiet (a deload in the last 14 days): no card',()=>{
  const real=ctx.dlsQuiet;ctx.dlsQuiet=()=>true;
  try{fresh();ok(A.cutSlowOffer()===null);ok(!A.suggList().some(s=>s.kind==='strength'))}finally{ctx.dlsQuiet=real}
});
t('Apply: the same cut at the cautious pace, through startPhase, journalled with the reason',()=>{
  fresh();
  ok(A.suggApply('strength'),'apply refused');
  const ph=A.ST.food.phase;
  eq([ph.id,ph.kind,ph.preset,ph.pct,ph.start,ph.fresh],['ph1','cut','slow',0.375,'2025-10-01',false]);
  ok(ph.at>1,'the decision is stamped');
  const who=A.ST.phlog.map(e=>e.who);
  ok(who.indexOf('startPhase')>=0,'startPhase wrote it: '+who);
  const mine=A.ST.phlog.find(e=>/^cutSlowApply/.test(e.who));
  ok(mine&&mine.preset==='slow'&&mine.note.includes(DOWN.length+' of '+MAIN.length+' main lifts down')&&/rec -> slow/.test(mine.note),JSON.stringify(mine));
  eq(A.ST.food.suggNoStr,ASOF+'|slow');
});
t('after Apply nothing more is asked for 21 days: the pace would still be the old rate\'s',()=>{
  fresh({preset:'fast'});
  ok(A.suggApply('strength'));eq(A.ST.food.phase.preset,'rec');
  /* recommended, same lifts, same weigh-ins: cutStrength alone would ask again at once, rec → slow */
  ok(A.cutStrength(ASOF).next&&A.cutStrength(ASOF).next.preset==='slow','precondition');
  ok(A.cutSlowOffer()===null,'asked again the same day');
  /* The same step taken 20 and 21 days before 1 Nov (the weigh-ins stay where they are). */
  A.ST.food.suggNoStr=A.addDays(ASOF,-20)+'|rec';ok(A.cutSlowOffer()===null,'day 20');
  A.ST.food.suggNoStr=A.addDays(ASOF,-21)+'|rec';ok(A.cutSlowOffer()!==null,'day 21 may speak again');
});
t('Not now: off the list for a week, back on the eighth day',()=>{
  fresh();
  ok(A.suggNotNow('strength'));eq(A.ST.food.suggNoStr,ASOF);
  ok(!A.suggList().some(s=>s.kind==='strength'),'still offered');
  eq(A.ST.food.phase.preset,'rec','Not now changed the pace');
  fresh({no:A.addDays(ASOF,-7)});ok(A.suggList().some(s=>s.kind==='strength'),'a week later it should come back');
});
t('a reading does not write',()=>{
  fresh();const before=JSON.stringify(A.ST);A.cutSlowOffer();A.suggList();eq(JSON.stringify(A.ST)===before,true);
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
