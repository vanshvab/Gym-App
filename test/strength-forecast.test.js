/* OVERHUMAN — the strength forecast (domain/strength-forecast.js): the line, the date, the range, and when it is silent

   Worked by hand. Seven sessions every ten days, sets of three at (100 + b·ln((t + 30)/30)) / 1.1 kg, so that Epley
   (w × 1.1, S15) lands on the curve itself; the last one is today, t = 60.
     b = 15:  today 100 + 15·ln 3 = 116.479.  Ten-kilogram marks, 5 % ahead: 122.30 → 130; the line needs
              90·(e^(13.521/15) − 1) = 131.7 days, past 42.  Half marks, 2 % ahead: 118.81 → 120;
              90·(e^(3.521/15) − 1) = 23.81 → day 24.  A month: 15·ln(120/90) = 4.315 kg.
              The range on day 24.  x = ln 30 … ln 90, mean 4.0324, Σ(x − mean)² = 0.9222; no scatter, so 2 % of the load:
              2.3296 / √0.9222 = 2.4258 a unit of x; three of them over ln(114/90) = 1.7204; the drift
              0.12 · 116.479 · √(24/56) = 9.1504; together √(1.7204² + 9.1504²) = 9.311.
              Steps: 120 / 1.1 = 109.09 → 110 on the bar; 130 / 1.1 = 118.18 → 117.5, and no date for it.
     b = 10:  today 110.986; 115 needs 90·(e^0.4014 − 1) = 44.5 days, past 42: no date. In 42 days
              110.986 + 10·ln(132/90) = 114.816.
     b = 3:   the slope is under two of its errors (2 · 2.15 = 4.3): no clear change.   b = −15: lower.
     node test/strength-forecast.test.js

   @reaches public/js/domain/strength-forecast.js public/js/domain/training.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
/* The page's clock stands on 6 May 2026, noon, the last day of the real history. */
const NOW=new Date('2026-05-06T12:00:00').getTime(), RD=Date;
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
const near=(a,b,e,m)=>{if(!(Math.abs(a-b)<=e))throw new Error((m||'')+' got '+a+', by hand '+b)};
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))};
const must=(c,m)=>{if(!c)throw new Error(m)};
const T='2026-05-06', ID='s_deadlift', day=k=>A.addDays(T,k);
/* Ten days with no workout at all are a break (S281), so a session of curls stands every four days between; still: none. */
const curls=[...Array(30).keys()].map(i=>({id:'c'+i,date:day(-2-4*i),dur:1800,entries:[{exId:'s_barbell_curl',sets:[{w:30,reps:8,rir:'',done:true}]}]}));
const fresh=(l,still)=>{A.ST.sessions=still?l:l.concat(curls).sort((a,b)=>a.date<b.date?-1:1);A.ST.mesos=[];A.injuriesEdit().length=0;A.ST.profile.injBack={};A.ST.profile.limb=[];A.save()};
const one=(d,w,o)=>Object.assign({id:'s'+d,date:day(d),dur:3600,entries:[Object.assign({exId:ID,sets:[0,1].map(()=>({w:w,reps:3,rir:'',done:true}))},o&&o.en)]},o&&o.s);
const curve=(b,o)=>[0,1,2,3,4,5,6].map(i=>one(i*10-60,(100+b*Math.log((i*10+30)/30))/1.1,o));
const F=()=>A.sfLift(ID,T);

t('a lift on the rise: the next round weight, its day and the range, as worked out on paper',()=>{
  fresh(curve(15));const r=F();
  is([r.state,r.goal,r.days,r.date,r.n],['up',120,24,'2026-05-30',7]);near(r.now,116.479,.001,'now');near(r.month,4.315,.005,'a month');near(r.half,9.311,.002,'the range');
  is(r.daysOff,null,'a range of days wider than the wait is not said');
  is(A.sfSteps(r,T).map(s=>[s.kg,s.reps,s.w,s.date]),[[120,3,110,'2026-05-30'],[130,3,117.5,null]]);
});
t('the range starts at today and only opens',()=>{
  const r=F(), h=[0,1,7,14,24,42].map(k=>{const p=A.sfAt(r,day(k),T);return p.hi-p.v});is(h[0],0);must(h.every((v,i)=>!i||v>h[i-1]),h.join());
});
t('gains slow down: the second month of the line brings less than the first',()=>{
  const r=F(), v=k=>A.sfAt(r,day(k),T).v;near(v(30)-v(0),4.315,.005);near(v(60)-v(30),15*Math.log(150/120),.005);
});
t('a goal further than six weeks has no date, only where six weeks lead',()=>{
  fresh(curve(10));const r=F();is([r.state,r.goal,r.date===undefined],['far',115,true]);near(r.at,114.816,.001);is(A.sfSteps(r,T),[]);
});
t('a pace under its own error is no pace; a line down is said as one',()=>{
  fresh(curve(3));is(F().state,'flat');fresh(curve(-15));const r=F();is(r.state,'down');must(r.month<0,'the pace is not negative');
});
t('one wild session does not turn the line',()=>{
  const l=curve(15);l[3]=one(-30,70);fresh(l);const r=F();is(r.state,'up');near(r.fit.b,15,.75,'the slope');
});
t('a deload week is not lost strength, and sessions in it are not points',()=>{
  /* Every fourth session at 60 %, inside a plan whose last week is the deload: the line must not see it. */
  const l=curve(15);fresh(l);const was=F();
  A.ST.mesos=[{id:'m',weeks:3,plain:false,days:[]}];
  A.ST.sessions=A.ST.sessions.concat([one(-3,60,{s:{id:'dl',mesoId:'m',week:4}})]);A.save();must(A.isDeload(A.ST.mesos[0],4),'week 4 is not the deload here');
  const r=F();is([r.state,r.n,r.goal,r.days],['up',7,was.goal,was.days]);
});
t('lighter and recovery entries are not points either',()=>{
  fresh(curve(15).concat([one(-4,60,{en:{lite:true}}),one(-2,50,{en:{rec:true}})]));is([F().state,F().n],['up',7]);
});
t('after a break the forecast waits instead of saying the lift fell',()=>{
  /* sessions to 40 days ago, then nothing, then a light one yesterday */
  fresh([0,1,2,3,4,5,6].map(i=>one(i*10-100,(100+15*Math.log((i*10+30)/30))/1.1)).concat([one(-1,80)]),true);is(F().state,'back');
});
t('not trained for more than three weeks: no forecast from old sessions',()=>{
  fresh([0,1,2,3,4,5,6].map(i=>one(i*10-85,(100+15*Math.log((i*10+30)/30))/1.1)));is([F().state,F().date],['late',undefined]);
});
t('too little is said as how much is missing',()=>{
  fresh(curve(15).slice(4));is([F().state,F().need],['few',3]);
  /* six sessions in 25 days: 42 − 25 = 17 days, 2.4 → 3 weeks */
  fresh([0,5,10,15,20,25].map(k=>one(k-25,100+k/5)));is([F().state,F().weeks],['few',3]);
  fresh([0,1,2,3,4,5,6].map(i=>{const s=one(i*10-60,80);s.entries[0].sets.forEach(x=>{x.reps=15});return s}));is([F().state,F().why],['few','reps']);
});
t('a sore place this lift loads: no goal and no date',()=>{
  fresh(curve(15));is(F().state,'up');A.injuriesEdit().push({area:'back',how:'tear',since:T});A.save();must(A.bodyBlocked(ID),'the mark does not touch the lift');
  const r=F();is([r.state,r.goal,r.date],['hurt',undefined,undefined]);is(A.sfSteps(r,T),[]);
});
t('goals are the round weights of the lift\'s size',()=>{
  is(A.sfGoals(151,151),[160,155]);is(A.sfGoals(58,58),[65,60]);is(A.sfGoals(97,97),[110,100]);is(A.sfGoals(142,142),[150,145]);
});
t('the list: compound lifts with weight, the most trained first; help from a machine and curls stay out',()=>{
  const l=curve(15);l.forEach((s,i)=>{const e=id=>({exId:id,sets:[{w:40,reps:5,rir:'',done:true}]});s.entries.push(e('s_barbell_curl'));if(i>3)s.entries.push(e('s_bench_press'));if(A.exById('s_assisted_pull_up'))s.entries.push(e('s_assisted_pull_up'))});
  fresh(l);const L=A.sfLifts(T);is([L.main.map(r=>r.id),L.more.map(r=>r.id)],[['s_deadlift'],['s_bench_press']]);
});

/* The real history, one lifter, 145 workouts. Every Sunday from July 2025 a forecast is made from what was known that
   day, and six weeks later compared with the estimate the exercise page then shows. The words of sfc.info3 stand on this. */
t('on the real history the lift stands inside the range about 8 times of 10, and dated goals came true 3 of 10',()=>{
  fresh([],true);const FX=path.join(ROOT,'test','fixtures','real');A.hevyImport(fs.readFileSync(path.join(FX,'hevy-ivan-full-anon.csv'),'utf8'));A.measureImport(fs.readFileSync(path.join(FX,'hevy-measures-anon.csv'),'utf8'));
  const ids=[...new Set([].concat(...A.ST.sessions.map(s=>s.entries.map(e=>e.exId))))].filter(A.sfLiftable), H=A.SF_AHEAD;
  let n=0,inside=0,err=0,up=0,upIn=0,dated=0,came=0;const lifts=new Set();
  ids.forEach(id=>{for(let o='2025-07-20';A.addDays(o,H)<=T;o=A.addDays(o,7)){
    const r=A.sfLift(id,o), later=k=>{const e=A.liftBests(id,A.addDays(o,k)).est;return e&&!e.rough&&e.date>o?e.kg:null};if(!r.fit)continue;
    const real=later(H);
    if(real!=null){const p=A.sfAt(r,A.addDays(o,H),o), ok=real>=p.lo&&real<=p.hi;n++;inside+=ok;err+=Math.abs(real-p.v)/r.load;lifts.add(id);if(r.state==='up'||r.state==='far'){up++;upIn+=ok}}
    if(r.state==='up'){dated++;for(let k=1;k<=r.days+7;k++)if(later(k)>=r.goal-.05){came++;break}}
  }});
  console.log('     '+n+' forecasts of '+lifts.size+' lifts, 6 weeks ahead: inside '+(100*inside/n).toFixed(0)+' %, mean miss '+(100*err/n).toFixed(1)+' %; rising '+upIn+' of '+up+' inside; dated goals reached '+came+' of '+dated);
  must(n>=200&&lifts.size>=10,'too few to say');must(inside/n>=.75&&inside/n<.9,'inside '+inside+' of '+n);must(upIn/up>=.75,'rising: '+upIn+' of '+up);
  must(Math.round(10*came/dated)===3,'the screen says 3 of 10, here '+came+' of '+dated);
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
