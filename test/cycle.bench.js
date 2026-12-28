/* OVERHUMAN — how good is the cycle forecast? A measurement, not a test.

   domain/cycle.js is asked the two questions a person asks — when is my next
   period, when do I ovulate — over thousands of histories, and its answers are
   compared with what then happened. docs/science/cycle-prediction.md quotes
   the figures this prints.

     node test/cycle.bench.js                 the shipped forecast
     node test/cycle.bench.js --file <path>   another build of domain/cycle.js
     node test/cycle.bench.js --people 4000   more people per figure (default 3000)
     node test/cycle.bench.js --json          the figures as JSON

   Seeded: the same people give the same figures. About ten seconds.

   WHERE THE HISTORIES COME FROM

   1. SIMULATED people. No open, licensed set of real cycle histories exists
      that this repo may hold (docs/science/cycle-prediction.md lists the ones
      looked at and why each is out), so the people are drawn from published
      distributions. Every figure below about them is SIMULATED and says so.
      The numbers the simulation is built on, and the published numbers it is
      checked against when it starts (it prints both):

        cycle length, all cycles     29.3 ± 5.2 days   Bull 2019 (612 613 cycles)
                                     28.9 ± 3.4        Fehring 2006 (1 060 cycles)
        follicular phase             16.9 ± 5.3        Bull 2019 (ends on the day of ovulation)
        luteal phase                 12.4 ± 2.4        Bull 2019 (starts the day after)
        women whose own cycles differ
          by more than 7 days        42.5 %            Fehring 2006 (3–13 cycles each)
                                     43.0 %            Najmabadi 2020 (581 women, 3 324 cycles)
        women whose own luteal
          phases differ by > 3 days  58.8 %            Najmabadi 2020
        urinary LH rise before
          ovulation                  0.81 ± 0.89 days  Godbert 2015 (254 cycles)

      A person has her own usual length, her own spread and her own usual
      luteal phase. A cycle is a follicular phase (log-normal: it is the part
      that runs long, never the part that runs short) plus a luteal phase
      (normal). The split of each published SD into "between women" and
      "within one woman" is not published; it is set so that the shares above
      come out, and the bench prints how close it got.

      "Stable" and "irregular" are the truth about the simulated person, not
      what the app thinks of her: stable = her own SD is at most 2.75 days
      (shortest to longest of 12 cycles then expected within FIGO's 9 days),
      irregular = above it.

      Missed logs: each first day is left out with the stated chance. The
      forecast is still scored against the period that really came next.

   2. The Period Calendar FIXTURE (test/fixtures/made, one made-up person).
      Walked forward: at every first day the forecast is made from
      what was logged up to then and scored against the next first day. Gaps
      over 90 days are pauses in logging and are not scored. One made-up person
      says nothing about women — it is here to run a whole file end to end.

   WHAT IS MEASURED
     next period   error in days (forecast − truth): mean absolute error,
                   share within ±1 / ±2 / ±3 days, how often the stated range
                   held the truth (it says 80 %) and how wide it was.
     ovulation     the same for the ovulation day where one is given; how
                   often the drawn fertile days held the true ovulation day,
                   and how many of the six truly fertile days (the five before
                   ovulation and its day, Wilcox 1995) lay inside them.
     Also three calendar rules any app could use, as a yardstick: always 28
     days, the plain mean of the person's cycles, their median.            */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ARG=process.argv.slice(2), arg=(k,d)=>{const i=ARG.indexOf(k);return i>=0?ARG[i+1]:d};
const FILE=path.resolve(arg('--file',path.join(__dirname,'..','public','js','domain','cycle.js')));
const PEOPLE=+arg('--people',3000), JSON_OUT=ARG.includes('--json');

function boot(file){
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,isFinite,Infinity};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(file,'utf8')+'\n;globalThis.__api={CYC,cycNum,cycIso,cycCycles,cycModel,cycPredict};',ctx);
  return ctx.__api;
}
const A=boot(FILE);

/* ---------- a seeded source of chance ---------- */
let seed=20261222;
function rnd(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
function randn(){let u=0,v=0;while(!u)u=rnd();while(!v)v=rnd();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)}
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
const sd=a=>{const m=mean(a);return Math.sqrt(a.reduce((x,y)=>x+(y-m)*(y-m),0)/(a.length-1))};

/* ---------- the simulated population ---------- */
const POP={
  LEN_MEAN:29.3, LEN_BETWEEN:3.0,        // her usual length: between women
  SD_MEDIAN:2.5, SD_LOG:0.75,            // her own spread, log-normal between women
  LUT_MEAN:12.4, LUT_BETWEEN:1.83, LUT_WITHIN:1.55,
  STABLE_SD:2.75
};
/* A stress case, NOT from a published distribution: long and scattered
   cycles (usual length 34–48 days, own SD 5–10), the kind of history a
   forecast built for the average woman gets most wrong. */
let LONG=false;
function person(){
  if(LONG){let lut; do{lut=POP.LUT_MEAN+POP.LUT_BETWEEN*randn()}while(lut<7||lut>17);return{mu:34+14*rnd(),sd:5+5*rnd(),lut}}
  let mu; do{mu=POP.LEN_MEAN+POP.LEN_BETWEEN*randn()}while(mu<22||mu>45);
  const s=POP.SD_MEDIAN*Math.exp(POP.SD_LOG*randn());
  let lut; do{lut=POP.LUT_MEAN+POP.LUT_BETWEEN*randn()}while(lut<7||lut>17);
  return{mu,sd:s,lut};
}
/* One cycle of hers: {len, ov} — ov is the cycle day of ovulation, the last
   day of the follicular phase (Bull 2019's definition). */
function cycle(p){
  for(;;){
    const fm=p.mu-p.lut, fv=Math.max(0.6,p.sd*p.sd-POP.LUT_WITHIN*POP.LUT_WITHIN);
    const s2=Math.log(1+fv/(fm*fm)), f=Math.round(Math.exp(Math.log(fm)-s2/2+Math.sqrt(s2)*randn()));
    const l=Math.round(p.lut+POP.LUT_WITHIN*randn());
    if(f<7||l<5||f+l<15||f+l>90)continue;
    return{len:f+l,ov:f};
  }
}
/* A life: n+1 known first days (after misses) and the cycle that follows. */
const DAY0=20454;  // 2026-01-01 as a day number
function life(p,known,miss){
  const cs=[]; for(let i=0;i<known*3+6;i++)cs.push(cycle(p));
  /* first days, newest last; the target cycle is the last one generated */
  const starts=[0]; cs.forEach(c=>starts.push(starts[starts.length-1]+c.len));
  const target=cs[cs.length-1], lastStart=starts[starts.length-2], nextStart=starts[starts.length-1];
  /* what was logged: the last first day always (she is asking today), each earlier one with chance 1 − miss */
  const logged=[lastStart];
  for(let i=starts.length-3;i>=0&&logged.length<known+1;i--)if(!(rnd()<miss))logged.push(starts[i]);
  return{logged:logged.sort((a,b)=>a-b),lastStart,nextStart,ov:lastStart+target.ov-1,cs,p};
}
function iso(n){return A.cycIso(DAY0+n)}

/* ---------- scoring ---------- */
function score(){return{n:0,abs:0,w1:0,w2:0,w3:0,cover:0,width:0,bias:0,early:0,late:0}}
function add(s,err,inside,width){s.n++;s.abs+=Math.abs(err);s.bias+=err;if(Math.abs(err)<=1)s.w1++;if(Math.abs(err)<=2)s.w2++;if(Math.abs(err)<=3)s.w3++;
  if(inside!=null){s.cover+=inside===true?1:0;s.width+=width;if(inside==='early')s.early++;if(inside==='late')s.late++}}
function fin(s){return s.n?{n:s.n,mae:+(s.abs/s.n).toFixed(2),bias:+(s.bias/s.n).toFixed(2),w1:Math.round(100*s.w1/s.n),w2:Math.round(100*s.w2/s.n),w3:Math.round(100*s.w3/s.n),
  cover:Math.round(100*s.cover/s.n),width:+(s.width/s.n).toFixed(1),early:Math.round(100*s.early/s.n),late:Math.round(100*s.late/s.n)}:{n:0}}

function runSim(known,miss,lh,pastLh){
  const out={};
  const g=k=>out[k]||(out[k]={next:score(),ov:score(),ovGiven:0,win:0,winIn:0,winDays:0,winN:0,b28:score(),bMean:score(),bMed:score()});
  for(let i=0;i<PEOPLE;i++){
    const p=person(), L=life(p,known,miss), grp=p.sd<=POP.STABLE_SD?'stable':'irregular';
    const periods=L.logged.map(n=>({start:iso(n)}));
    /* her tests in the cycles before this one: the first positive of each */
    let past=null;
    if(pastLh){past=[];let st=0;L.cs.slice(0,-1).forEach(c=>{const o=st+c.ov-1;if(st>=L.logged[0])past.push(iso(Math.max(st+5,Math.min(o+Math.round(-0.81+0.89*randn()),st+c.len-2))));st+=c.len})}
    const m=A.cycModel(periods,past?{lh:past}:undefined);
    /* asked the day after the first day for the period; for ovulation with a
       test, asked on the day of the first positive test */
    let today=L.lastStart+1, sig;
    if(lh){const pos=L.ov+Math.round(-0.81+0.89*randn());const d=Math.max(L.lastStart+5,Math.min(pos,L.nextStart-2));sig={lh:[iso(d)]};today=d}
    const f=A.cycPredict(m,iso(today),sig);
    [grp,'all'].forEach(k=>{
      const G=g(k);
      const nx=A.cycNum(f.next.date)-DAY0, lo=A.cycNum(f.next.lo)-DAY0, hi=A.cycNum(f.next.hi)-DAY0;
      add(G.next,nx-L.nextStart,L.nextStart<lo?'early':L.nextStart>hi?'late':true,hi-lo+1);
      if(f.ovulation){G.ovGiven++;add(G.ov,A.cycNum(f.ovulation.date)-DAY0-L.ov,null,0)}
      const w=f.fertile||f.approx;
      if(w){const a=A.cycNum(w.from)-DAY0,b=A.cycNum(w.to)-DAY0;G.winN++;G.winDays+=b-a+1;if(L.ov>=a&&L.ov<=b)G.win++;for(let d=L.ov-5;d<=L.ov;d++)if(d>=a&&d<=b)G.winIn++}
      /* the yardsticks: plain gaps between logged first days, 15–90 days */
      const gaps=[];for(let j=1;j<L.logged.length;j++){const d=L.logged[j]-L.logged[j-1];if(d>=15&&d<=90)gaps.push(d)}
      const srt=gaps.slice().sort((x,y)=>x-y), med=srt.length?(srt.length%2?srt[srt.length>>1]:(srt[srt.length/2-1]+srt[srt.length/2])/2):28;
      add(G.b28,L.lastStart+28-L.nextStart,null,0);
      add(G.bMean,L.lastStart+Math.round(gaps.length?mean(gaps):28)-L.nextStart,null,0);
      add(G.bMed,L.lastStart+Math.round(med)-L.nextStart,null,0);
    });
  }
  const res={};
  Object.keys(out).forEach(k=>{const G=out[k];res[k]={next:fin(G.next),ov:fin(G.ov),ovGiven:Math.round(100*G.ovGiven/G.next.n),
    window:G.winN?{drawn:Math.round(100*G.winN/G.next.n),holds:Math.round(100*G.win/G.winN),of6:+(G.winIn/G.winN).toFixed(1),days:+(G.winDays/G.winN).toFixed(1)}:{drawn:0},
    always28:fin(G.b28),plainMean:fin(G.bMean),median:fin(G.bMed)}});
  return res;
}

/* ---------- the population against the published figures ---------- */
function census(){
  seed=7;
  const all=[],fol=[],lut=[];let wide=0,lwide=0,stable=0;const N=4000;
  for(let i=0;i<N;i++){const p=person();if(p.sd<=POP.STABLE_SD)stable++;
    const cs=[];for(let j=0;j<7;j++)cs.push(cycle(p));
    cs.forEach(c=>{all.push(c.len);fol.push(c.ov);lut.push(c.len-c.ov)});
    const ls=cs.map(c=>c.len);if(Math.max(...ls)-Math.min(...ls)>7)wide++;
    const lu=cs.slice(0,6).map(c=>c.len-c.ov);if(Math.max(...lu)-Math.min(...lu)>3)lwide++}
  return{cycle:[+mean(all).toFixed(1),+sd(all).toFixed(1)],follicular:[+mean(fol).toFixed(1),+sd(fol).toFixed(1)],luteal:[+mean(lut).toFixed(1),+sd(lut).toFixed(1)],
    rangeOver7:Math.round(100*wide/N),lutealOver3:Math.round(100*lwide/N),stableShare:Math.round(100*stable/N)};
}

/* ---------- the fixture's history, walked forward ---------- */
async function fixture(){
  const ROOT=path.join(__dirname,'..','public','js'), FIX=path.join(__dirname,'fixtures','made','period-calendar.pc');
  if(!fs.existsSync(FIX))return null;
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Error,Promise,Uint8Array,DataView,Blob,Response,TextDecoder,DecompressionStream,isFinite,Infinity,
    loadScript:()=>{throw new Error('the engine is handed in')}};
  vm.createContext(ctx);
  const src=['data/zip.js','domain/cycle.js','data/cycle-import.js'].map(f=>fs.readFileSync(f==='domain/cycle.js'?FILE:path.join(ROOT,f),'utf8')).join('\n;\n');
  vm.runInContext(src+'\n;globalThis.__api={cyiRead,cycModel,cycPredict,cycNum,cycIso};',ctx);
  const R=ctx.__api, SQL=await require(path.join(ROOT,'vendor','sqljs-1.17.0','sql-wasm.js'))({locateFile:f=>path.join(ROOT,'vendor','sqljs-1.17.0',f)});
  const got=await R.cyiRead(new Uint8Array(fs.readFileSync(FIX)),{sql:SQL});
  const ps=got.periods.slice().sort((a,b)=>a.start<b.start?-1:1);
  const s=score(), b28=score(), bMed=score();
  for(let i=1;i<ps.length-1;i++){
    const truth=R.cycNum(ps[i+1].start), last=R.cycNum(ps[i].start), gap=truth-last;
    if(gap>90||gap<15)continue;                       // a pause in logging, or the same bleed: nothing to score
    const hist=ps.slice(0,i+1), m=R.cycModel(hist);
    if(!m.personal)continue;                          // scored from two of her own cycles on
    const f=R.cycPredict(m,R.cycIso(last+1));
    add(s,R.cycNum(f.next.date)-truth,truth<R.cycNum(f.next.lo)?'early':truth>R.cycNum(f.next.hi)?'late':true,R.cycNum(f.next.hi)-R.cycNum(f.next.lo)+1);
    add(b28,last+28-truth,null,0);
    const gs=[];for(let j=1;j<=i;j++){const d=R.cycNum(ps[j].start)-R.cycNum(ps[j-1].start);if(d>=15&&d<=90)gs.push(d)}
    const srt=gs.sort((x,y)=>x-y);add(bMed,last+Math.round(srt.length%2?srt[srt.length>>1]:(srt[srt.length/2-1]+srt[srt.length/2])/2)-truth,null,0);
  }
  return{forecast:fin(s),always28:fin(b28),median:fin(bMed)};
}

(async()=>{
  const out={file:path.relative(path.join(__dirname,'..'),FILE),people:PEOPLE,census:census(),sim:{},fixture:null};
  [1,3,6,12].forEach(k=>{seed=1000+k;out.sim['known'+k]=runSim(k,0,false)});
  seed=2006;out.sim.missed6=runSim(6,0.10,false);
  seed=2012;out.sim.missed12=runSim(12,0.10,false);
  seed=3006;out.sim.lh6=runSim(6,0,true);
  seed=3106;out.sim.pastlh6=runSim(6,0,false,true);
  LONG=true;[1,3,6,12].forEach(k=>{seed=4000+k;out.sim['long'+k]=runSim(k,0,false)});LONG=false;
  out.fixture=await fixture();
  if(JSON_OUT){console.log(JSON.stringify(out));return}
  const c=out.census;
  console.log('build: '+out.file+'   people per figure: '+PEOPLE+'\n');
  console.log('THE SIMULATED POPULATION against the published figures');
  console.log('  cycle length        '+c.cycle[0]+' ± '+c.cycle[1]+'   (published 29.3 ± 5.2 Bull 2019; 28.9 ± 3.4 Fehring 2006)');
  console.log('  follicular phase    '+c.follicular[0]+' ± '+c.follicular[1]+'   (16.9 ± 5.3 Bull 2019)');
  console.log('  luteal phase        '+c.luteal[0]+' ± '+c.luteal[1]+'   (12.4 ± 2.4 Bull 2019)');
  console.log('  own cycles differ by more than 7 days, 7 cycles: '+c.rangeOver7+' %   (42.5 % Fehring 2006; 43.0 % Najmabadi 2020)');
  console.log('  own luteal phases differ by more than 3 days, 6 cycles: '+c.lutealOver3+' %   (58.8 % Najmabadi 2020)');
  console.log('  stable (own SD ≤ '+POP.STABLE_SD+' d): '+c.stableShare+' % of people\n');
  const row=(label,r)=>r&&r.n!==0&&console.log('  '+label.padEnd(26)+String(r.mae).padStart(5)+String(r.bias).padStart(7)+String(r.w1+' %').padStart(7)+String(r.w2+' %').padStart(7)+String(r.w3+' %').padStart(7)+
    (r.cover||r.width?String(r.cover+' %').padStart(8)+String(r.width).padStart(7):''));
  const head=()=>console.log('  '+''.padEnd(26)+'  MAE   bias    ±1     ±2     ±3   in range  days');
  const block=(title,R)=>{console.log(title);['stable','irregular','all'].forEach(k=>{const r=R[k];if(!r)return;
    console.log(' '+k+' (n '+r.next.n+')');head();
    row('next period',r.next);row('  always 28',r.always28);row('  plain mean',r.plainMean);row('  median',r.median);
    if(r.ov.n)row('ovulation ('+r.ovGiven+' % given)',r.ov);
    if(r.window.drawn)console.log('  fertile days drawn for '+r.window.drawn+' %, '+r.window.days+' days wide; they hold the true ovulation day in '+r.window.holds+' % and '+r.window.of6+' of the 6 truly fertile days')});console.log('')};
  [1,3,6,12].forEach(k=>block('SIMULATED — '+k+' known cycle'+(k>1?'s':'')+', nothing missed',out.sim['known'+k]));
  block('SIMULATED — up to 6 known cycles, every tenth first day not logged',out.sim.missed6);
  block('SIMULATED — up to 12 known cycles, every tenth first day not logged',out.sim.missed12);
  block('SIMULATED — 6 known cycles, asked on the day of a positive LH test',out.sim.lh6);
  block('SIMULATED — 6 known cycles with a positive LH test logged in each, asked before any test in this one',out.sim.pastlh6);
  [1,3,6,12].forEach(k=>block('SIMULATED STRESS CASE (not a published distribution) — long, scattered cycles, '+k+' known',{all:out.sim['long'+k].irregular}));
  if(out.fixture){console.log('FIXTURE — one made-up history, walked forward (n '+out.fixture.forecast.n+' forecasts)');head();
    row('next period',out.fixture.forecast);row('  always 28',out.fixture.always28);row('  median',out.fixture.median)}
})();
