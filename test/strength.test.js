/* OVERHUMAN — my strength (domain/strength.js): the line, the pace, the next round weight, and when it is silent

   Worked by hand. Seven sessions every ten days, sets of three at (100 + b·ln((t + 30)/30)) / 1.1 kg, so that Epley
   (w × 1.1, S15) lands on the curve itself; the last one is today, t = 60.
     b = 15:  today 100 + 15·ln 3 = 116.479, up 16.479 since the first. In the last 30 days 15·ln(90/60) = 6.082,
              in the 30 before them 15·ln(60/30) = 10.397.
              The goal: 5 % over today is 122.30 → 130.  Steps of five from 2 % over (118.81): 120, 125, 130;
              as sets of three 109.09 → 110, 113.64 → 112.5, 118.18 → 117.5 on the bar.
     b = 3:   the slope is under two of its errors: x = ln 30 … ln 90, Σ(x − mean)² = 0.9222, no scatter, so 2 % of the
              load, 103.296: 2.0659 / √0.9222 = 2.151, twice that is 4.3. No clear change, and the goal still stands:
              108.46 → 110, one step, 110 / 1.1 = 100 on the bar.   b = −15: lower, no goal.
     node test/strength.test.js

   @reaches public/js/domain/strength.js public/js/domain/training.js */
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

t('a lift on the rise: today, the pace, the gain and the next goal, as worked out on paper',()=>{
  fresh(curve(15));const r=F();
  is([r.state,r.goal,r.n],['up',130,7]);near(r.now,116.479,.001,'now');near(r.month,6.082,.005,'the last 30 days');near(r.gain,16.479,.005,'since the first');
  is(A.sfSteps(r,T).map(s=>[s.kg,s.reps,s.w]),[[120,3,110],[125,3,112.5],[130,3,117.5]]);
});
t('nothing looks ahead: no day and no weight to come, neither on the lift nor on a step',()=>{
  const r=F();is(r.state,'up');is(Object.keys(r).filter(k=>!['id','state','n','pts','now','nowOn','set','last','fit','load','whole','month','gain','ref','cur','goal'].includes(k)),[]);
  is(Object.keys(A.sfSteps(r,T)[0]),['kg','reps','w']);
});
t('the line bends: its first month brought more than the last',()=>{
  const f=F().fit, v=k=>A.sfAt(f,day(k));near(v(-30)-v(-60),10.397,.005);near(v(0)-v(-30),6.082,.005);
});
t('sets of ten with two left are trained sets: such a lift is not "not trained lately"',()=>{
  /* 100 kg × 10 with two in reserve, every ten days: a twelve-rep max by Epley, 100 × (1 + 12/30) = 140, every time */
  const l=[0,1,2,3,4,5,6].map(i=>{const s=one(i*10-60,100);s.entries[0].sets.forEach(x=>{x.reps=10;x.rir=2});return s});
  fresh(l);const r=F();is([r.state,r.n],['flat',7]);near(r.now,140,.001,'now');near(r.month,0,.001,'the month');
});
t('a pace under its own error is no pace, and the goal still stands; a line down has no goal',()=>{
  fresh(curve(3));let r=F();is([r.state,r.goal],['flat',110]);is(A.sfSteps(r,T).map(s=>[s.kg,s.w]),[[110,100]]);
  fresh(curve(-15));r=F();is([r.state,r.goal],['down',undefined]);must(r.month<0&&r.gain<0,'the pace is not negative');is(A.sfSteps(r,T),[]);
});
t('one wild session does not turn the line',()=>{
  const l=curve(15);l[3]=one(-30,70);fresh(l);const r=F();is(r.state,'up');near(r.fit.b,15,.75,'the slope');
});
t('a deload week is not lost strength, and sessions in it are not points',()=>{
  /* Every fourth session at 60 %, inside a plan whose last week is the deload: the line must not see it. */
  const l=curve(15);fresh(l);const was=F();
  A.ST.mesos=[{id:'m',weeks:3,plain:false,days:[]}];
  A.ST.sessions=A.ST.sessions.concat([one(-3,60,{s:{id:'dl',mesoId:'m',week:4}})]);A.save();must(A.isDeload(A.ST.mesos[0],4),'week 4 is not the deload here');
  const r=F();is([r.state,r.n,r.goal,r.month],['up',7,was.goal,was.month]);
});
t('lighter and recovery entries are not points either',()=>{
  fresh(curve(15).concat([one(-4,60,{en:{lite:true}}),one(-2,50,{en:{rec:true}})]));is([F().state,F().n],['up',7]);
});
t('after a break the screen says so instead of saying the lift fell',()=>{
  /* sessions to 40 days ago, then nothing, then a light one yesterday */
  fresh([0,1,2,3,4,5,6].map(i=>one(i*10-100,(100+15*Math.log((i*10+30)/30))/1.1)).concat([one(-1,80)]),true);is([F().state,F().goal],['back',undefined]);
});
t('not trained for more than three weeks: no pace and no goal from old sessions',()=>{
  fresh([0,1,2,3,4,5,6].map(i=>one(i*10-85,(100+15*Math.log((i*10+30)/30))/1.1)));is([F().state,F().month,F().goal],['late',undefined,undefined]);
});
t('too little is said as how much is missing',()=>{
  fresh(curve(15).slice(4));is([F().state,F().need],['few',3]);
  /* six sessions in 25 days: 42 − 25 = 17 days, 2.4 → 3 weeks */
  fresh([0,5,10,15,20,25].map(k=>one(k-25,100+k/5)));is([F().state,F().weeks],['few',3]);
  fresh([0,1,2,3,4,5,6].map(i=>{const s=one(i*10-60,80);s.entries[0].sets.forEach(x=>{x.reps=15});return s}));is([F().state,F().why],['few','reps']);
});
t('a sore place this lift loads: no goal and no pace',()=>{
  fresh(curve(15));is(F().state,'up');A.injuriesEdit().push({area:'back',how:'tear',since:T});A.save();must(A.bodyBlocked(ID),'the mark does not touch the lift');
  const r=F();is([r.state,r.goal,r.month],['hurt',undefined,undefined]);is(A.sfSteps(r,T),[]);
});
t('goals are the round weights of the lift\'s size',()=>{
  is([151,58,97,142].map(v=>A.sfGoal(v,v)),[160,65,110,150]);
});
t('the list: compound lifts with weight, the most trained first; help from a machine and curls stay out',()=>{
  const l=curve(15);l.forEach((s,i)=>{const e=id=>({exId:id,sets:[{w:40,reps:5,rir:'',done:true}]});s.entries.push(e('s_barbell_curl'));if(i>3)s.entries.push(e('s_bench_press'));if(A.exById('s_assisted_pull_up'))s.entries.push(e('s_assisted_pull_up'))});
  fresh(l);const L=A.sfLifts(T);is([L.main.map(r=>r.id),L.more.map(r=>r.id)],[['s_deadlift'],['s_bench_press']]);
});

/* The real history, one lifter, 145 workouts, read as it stood on every Sunday from July 2025. The check is a plainer
   one than the line itself: the middle of the last third of the sessions against the middle of the first third. */
t('on the real history a lift called rising has its latest sessions above its first ones, and a goal stands only on a rise or no change',()=>{
  fresh([],true);const FX=path.join(ROOT,'test','fixtures','real');A.hevyImport(fs.readFileSync(path.join(FX,'hevy-ivan-full-anon.csv'),'utf8'));A.measureImport(fs.readFileSync(path.join(FX,'hevy-measures-anon.csv'),'utf8'));
  const ids=[...new Set([].concat(...A.ST.sessions.map(s=>s.entries.map(e=>e.exId))))].filter(A.sfLiftable), mid=a=>{const s=a.slice().sort((x,y)=>x-y);return(s[(s.length-1)>>1]+s[s.length>>1])/2}, seen={}, bad=[];
  ids.forEach(id=>{for(let o='2025-07-20';o<=T;o=A.addDays(o,7)){
    const r=A.sfLift(id,o), v=r.pts.map(p=>p.v), k=Math.max(2,Math.floor(v.length/3));seen[r.state]=(seen[r.state]||0)+1;
    if(r.state==='up'&&!(mid(v.slice(-k))>mid(v.slice(0,k))&&r.month>0&&r.gain>r.month))bad.push(id+' '+o);
    if(!!r.goal!==(r.state==='up'||r.state==='flat'))bad.push('goal '+id+' '+o);if(r.goal&&!(r.goal>=r.now+.05*r.load-1e-6))bad.push('low goal '+id+' '+o);
  }});
  console.log('     '+JSON.stringify(seen));must(seen.up>=30&&seen.flat>=100&&seen.down>0,'too few to say');is(bad,[]);
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
