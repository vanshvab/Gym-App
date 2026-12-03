/* OVERHUMAN — cycle water against the weekly correction, measured
   Not a test: a measurement, and not a change to the engine. SEX-AND-CYCLE.md
   quotes its figures in the section on fluid shifts.

   The question: the engine measures expenditure from intake and the move of a
   smoothed weight trend over 14 days. Water held and released over a menstrual
   cycle moves that trend without any tissue behind it. How wrong does the
   measurement get, what does the correction loop do with it, and what happens
   if the window is one cycle long instead?

   The engine is the real one, loaded the way test/nutrition.sim.js loads it
   (the harness below is read from that file, not copied). The simulated woman
   eats exactly the target in force, weighs in every morning and accepts every
   check-in, so every error printed here is the engine's own.

   The window is changed without touching the engine: expenditure() and
   weightNoise() are wrapped inside the sandbox so that checkIn() gets a
   window of another length. Check-ins before day 58 are left out so that the
   settling rule is past for every row.

   WHAT HAPPENED NEXT. These figures are why the shipped window is now four
   weeks for everyone rather than two: the gain is not about cycles at all,
   and it holds for a man with no cycle water. The '14' rows below are
   therefore history — what the engine used to do — and the '28' rows are what
   it does now. The 'cycle' rows are what it does for someone who keeps period
   dates, which only sharpens an answer that is already most of the way
   there.

   The water curve is a model, not a measurement: highest on the first day of
   flow, falling over the first week, then climbing in a straight line to the
   next first day. White et al. 2011 give that timing for self-reported fluid
   retention; no study gives the shape in kilograms. `amp` is the distance
   from the lowest day to the highest.

     node test/cycle.sim.js [lives per figure, default 40]

   Seeded, so the same count gives the same figures. About a minute.
*/
const fs=require('fs'),path=require('path');
const HEAD=fs.readFileSync(path.join(__dirname,'nutrition.sim.js'),'utf8').split('\n/* One life.')[0]
  .replace('return ctx.__api;','ctx.__api.__ctx=ctx;return ctx.__api;');
const H=new Function('require','__dirname',HEAD+';return{boot,clock,randn,rnd,mean,sd,pct,setSeed:s=>{seed=s}}')(require,__dirname);
const {boot,clock,randn,rnd,mean,sd,pct}=H;

/* One life.
   o.amp     water, kg from the lowest day of a cycle to the highest; 0 = none
   o.len     'regular' 28 days · 'usual' 26-31 · 'wide' 24-38
   o.vary    the size of the swing changes from cycle to cycle, 0.3x to 1.7x
   o.mode    '14' as shipped · '28' a fixed four weeks · 'cycle' the length of
             the last completed cycle
   o.tdee    the truth, kcal or fn(day)
   o.slop    kcal/day of honest sloppiness: what is eaten wanders around the
             target, and what is LOGGED is short of what is eaten by a bias.
             [amount, bias] — 0 means the idealised eater of the lines above.
   o.weigh   chance of stepping on the scale on any given day, 1 = daily    */
function life(o){
  const D=clock('2026-06-01'), B=boot({Date:D}), ctx=B.__ctx;
  const next=()=>o.len==='wide'?24+Math.floor(rnd()*15):(o.len==='usual'?26+Math.floor(rnd()*6):28);
  const starts=[-o.phase]; while(starts[starts.length-1]<o.days+40)starts.push(starts[starts.length-1]+next());
  const amps=starts.map(()=>o.vary?o.amp*(0.3+1.4*rnd()):o.amp);
  const at=day=>{let i=0;while(starts[i+1]<=day)i++;return i};
  const water=day=>{const i=at(day),len=starts[i+1]-starts[i],d=day-starts[i];
    return d<7?amps[i]*(1-d/7):amps[i+1]*(d-7)/(len-7)};
  let now=0;
  const win=()=>{if(o.mode==='28')return 28;const i=at(now);return i>0?starts[i]-starts[i-1]:28};
  if(o.mode!=='14'){const e0=ctx.expenditure,n0=ctx.weightNoise;ctx.expenditure=()=>e0(win());ctx.weightNoise=()=>n0(win())}
  B.ST.profile.goal='cut'; B.ST.profile.bf=[{date:B.today(),pct:26}];
  let mass=64; const log=[];
  for(let day=0;day<o.days;day++){now=day;
    if(!o.weigh||rnd()<o.weigh)
      B.ST.profile.bw.unshift({date:B.today(),kg:Math.round((mass+(o.amp?water(day):0)+0.3*randn())*10)/10});
    if(day>=30&&(day-30)%7===0){
      const c=B.checkIn();
      if(c){B.acceptCheckIn(c);log.push({day,why:c.cor.why,plan:c.tdee,meas:c.measured.tdee,se:c.noise.tdeeSe,pace:c.paceLine?c.paceLine.code:null})}
    }
    const want=B.ST.food.plan?B.ST.food.goals.kcal:1800;
    /* Sloppiness, which is the state everyone outside a metabolic ward is in:
       what is eaten wanders around the target, and what is written down is
       short of it by a steady bias — the oil, the handful, the weekend. The
       engine sees the log, the body sees the food. */
    const slop=o.slop?o.slop[0]:0, bias=o.slop?o.slop[1]:0;
    const eaten=want+(slop?slop*randn():0)+bias;
    const logged=want+(slop?slop*randn():0);
    B.ST.food.log.push({id:'f'+day,date:B.today(),name:'x',g:100,per:{kcal:logged,p:0,c:0,f:0},meal:'m'});
    mass+=(eaten-(typeof o.tdee==='function'?o.tdee(day):o.tdee))/7700;
    D.advance(1);
  }
  return log;
}
const N=+process.argv[2]||40, T=2150;
const base={tdee:T,days:212,len:'regular',amp:0};
function run(label,o){
  const err=[],se=[],plan=[],why={},pace={};
  for(let s=1;s<=N;s++){H.setSeed(s*104729+17);
    life(Object.assign({phase:(s*5)%28},base,o)).filter(x=>x.day>=58).forEach(x=>{
      err.push(x.meas-T);se.push(x.se);plan.push(x.plan-T);why[x.why]=(why[x.why]||0)+1;if(x.pace)pace[x.pace]=(pace[x.pace]||0)+1})}
  const share=(k,n)=>Math.round((k[n]||0)/err.length*100);
  console.log('  '+label.padEnd(44)+' measured sd '+String(Math.round(sd(err))).padStart(3)+' (engine says '+String(Math.round(mean(se))).padStart(3)+')'+
    ' | plan '+(mean(plan)>=0?'+':'')+Math.round(mean(plan))+' ± '+Math.round(sd(plan))+
    ' | held '+share(why,'held')+'%  on pace '+share(pace,'on')+'%  "weight going up" '+share(pace,'wrong')+'%');
}
console.log('A woman of 64 kg at 26 % body fat on the recommended cut. True expenditure '+T+' kcal, scale noise 0.3 kg,');
console.log('weighed daily, eats exactly the target. '+N+' lives per line; check-ins from day 58. kcal a day throughout.\n');
[['14','14-day window, as shipped'],['28','28-day window'],['cycle','window = the last completed cycle']].forEach(m=>{
  console.log(m[1]);
  run('no cycle water',{mode:m[0]});
  if(m[0]==='14')run('0.5 kg, regular 28-day cycle',{mode:m[0],amp:0.5});
  run('1 kg, regular 28-day cycle',{mode:m[0],amp:1});
  run('1 kg, cycle 26-31 days',{mode:m[0],amp:1,len:'usual'});
  run('1 kg, cycle 24-38 days',{mode:m[0],amp:1,len:'wide'});
  run('1 kg on average, size varies, 26-31 days',{mode:m[0],amp:1,len:'usual',vary:1});
  run('2 kg, cycle 26-31 days',{mode:m[0],amp:2,len:'usual'});
  console.log('');
});
/* The lines above have the person eating exactly the target and weighing every
   morning, which nobody does. Before the window is made longer for EVERYONE —
   men included, who have no cycle water at all — the win has to survive a
   realistic person: intake wandering by 250 kcal a day, 200 kcal a day of it
   never written down, and the scale used four or five mornings a week. */
console.log('The same, for someone with ordinary discipline: intake wanders ±250 kcal/day,');
console.log('200 kcal/day never gets logged, weighs in about 4-5 mornings a week.\n');
[['14','14-day window, as shipped'],['28','28-day window'],['cycle','window = the last completed cycle']].forEach(m=>{
  console.log(m[1]);
  run('no cycle water',{mode:m[0],slop:[250,200],weigh:0.65});
  run('1 kg, cycle 26-31 days',{mode:m[0],amp:1,len:'usual',slop:[250,200],weigh:0.65});
  console.log('');
});

console.log('What the longer window costs: expenditure really drops by 200 kcal on day 100, no cycle water.');
console.log('Mean error of the plan at each check-in after it:');
[['14','14-day'],['28','28-day']].forEach(m=>{
  const by={};
  for(let s=1;s<=N;s++){H.setSeed(s*104729+17);
    life(Object.assign({phase:0},base,{mode:m[0],tdee:d=>d<100?T:T-200})).forEach(x=>{(by[x.day]=by[x.day]||[]).push(x.plan-(x.day<100?T:T-200))})}
  console.log('  '+m[1]+'  '+Object.keys(by).filter(d=>d>=100&&d<=163).map(d=>'day '+d+': '+Math.round(mean(by[d]))).join('   '));
});
