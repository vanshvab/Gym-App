/* The combined body fat is carried along the weight TREND, never one weigh-in.

   What the owner saw (Ivan, 14 Dec, the Body fat card, his own data): the
   combined estimate jumped from day to day with no new reading — 14.x % one
   day, 15.1 % the next — while the tape (14.4 ± 3.5, 7 Dec) and the photo
   (13–17 %, 7 Dec) had not changed and the weight trend was falling
   0.31 kg a week. bfCombine took the raw weigh-in nearest each day (within
   three days) and moved the reading along that with Forbes' fat share, so a
   kilo of water on the scale read as about half a point of fat; on a day
   with no weigh-in within three days it went back to the reading as taken.

   Expected values, worked out here without bfCombine:
     - the trend on each day is the app's trend line (trendSeries — checked
       independently in test/weight-trend.test.js);
     - Forbes 1987: of a change in weight, the share that is fat is
       FM / (FM + 10.4 kg); the reading is FM' / W' with FM' = FM + share·ΔW;
     - two readings are weighed by 1/se² (tape 3.5 + the carry error
       0.25·|ΔW|/W·100, photo 4 for "medium"), written out below;
     - on 7 Dec itself nothing is carried: (14.4/3.5² + 15/4²)/(1/3.5² + 1/4²)
       = 14.66 → 14.7 %; the photo was asked with that tape beside it, so the ±
       is w₁·3.5 + w₂·4 = 0.5664·3.5 + 0.4336·4 = 3.72 → 3.7, not the
       independent √(1/0.14413) = 2.63 the card showed (Ivan, 14 Dec: too optimistic).

   Data: the owner's real weigh-ins (fixtures/real/hevy-bodyweight-anon.json,
   dates given as days before the last one) placed so the last weigh-in is
   today, and his real 7 Dec tape check-in (fixtures/real/tape-ivan.json:
   neck 41, abdomen 86; at 181 cm that is the card's 14.4 %) with his 13–17 %
   photo estimate of the same day, both put a week before today — the same
   gap as on the card (7 → 14 Dec).

     node test/bodyfat-trend.test.js                                          */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const DT=fs.readFileSync(path.join(__dirname,'domain.test.js'),'utf8');
const FILES=eval(DT.slice(DT.indexOf('const FILES=')+12,DT.indexOf('];',DT.indexOf('const FILES='))+1)).concat(['domain/bodyfat.js']);
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['uk-UA']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  try{ctx.__api.normalizeFood()}catch(e){}
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const FIX=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-bodyweight-anon.json'),'utf8'));
const TAPE=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','tape-ivan.json'),'utf8')).ms.find(r=>r.date==='2026-12-07');

/* By hand, not through bfCombine: Forbes carry, then inverse-variance. */
function carry(bf,w0,w1){const fm=bf/100*w0,s=fm/(fm+10.4);return (fm+s*(w1-w0))/w1*100}
function mineComb(parts,w0,w1){
  let sw=0,sv=0;
  parts.forEach(p=>{const at=w0&&w1?carry(p.v,w0,w1):p.v, e=w0&&w1?0.25*Math.abs(w1-w0)/w1*100:0, se=Math.sqrt(p.se*p.se+e*e);
    sw+=1/(se*se);sv+=at/(se*se)});
  return Math.round(sv/sw*10)/10;
}
function setup(){
  const A=boot(), T=A.today();
  A.ST.profile.bw=FIX.weighins.map(w=>({date:A.addDays(T,-w.daysAgo),kg:w.kg})).sort((a,b)=>a.date<b.date?1:-1);
  const R=A.addDays(T,-7);
  const ms=[Object.assign({},TAPE,{date:R})], photos=[{date:R,lo:13,hi:17,conf:'medium'}];
  const ser=A.trendSeries(200), wt=d=>A.trendAt(ser,d);
  /* bw is handed in too: the old bfCombine read it, so this test is red on it. */
  const at=d=>A.bfCombine({sex:'m',height:181,ms,photos,bw:A.ST.profile.bw,wt,asOf:d});
  return{A,T,R,wt,at,days:Array.from({length:8},(_,i)=>A.addDays(R,i))};
}

t('the owner\'s readings on their own day: 14.7 ± 3.7 % (tape 14.4 ± 3.5 and photo 13–17 read against it, by hand)',()=>{
  const {R,at}=setup(), c=at(R);
  is(c.parts.map(p=>[p.kind,p.v]),[['tape',14.4],['photo',15]],'the readings as taken');
  is([c.bf,c.se,c.dep],[14.7,3.7,true]);
});

t('the owner\'s week after the readings: every day the estimate is the readings carried along the TREND, by hand',()=>{
  const {R,wt,at,days}=setup();
  days.forEach(d=>is(at(d).bf,mineComb([{v:14.4,se:3.5},{v:15,se:4}],wt(R),d===R?wt(R):wt(d)),d));
});

t('Body fat card: no jump with no new reading — it moves with the falling trend, at most 0.2 a day, never up',()=>{
  const {wt,at,days}=setup();
  ok(wt(days[7])<wt(days[0]),'the trend falls over the week ('+wt(days[0])+' → '+wt(days[7])+')');
  for(let i=1;i<days.length;i++){
    const a=at(days[i-1]).bf, b=at(days[i]).bf, ta=wt(days[i-1]), tb=wt(days[i]);
    ok(Math.abs(b-a)<=0.2+1e-9,days[i]+': '+a+' → '+b+' in one day');
    if(tb<=ta)ok(b<=a,days[i]+': the trend fell ('+ta+' → '+tb+') and body fat rose '+a+' → '+b);
  }
  ok(at(days[7]).bf<at(days[0]).bf,'a week of falling trend lowers the estimate');
});

t('with no trend on a day nothing is carried — the readings as taken',()=>{
  const {A,R}=setup();
  const c=A.bfCombine({sex:'m',height:181,ms:[Object.assign({},TAPE,{date:R})],photos:[],wt:()=>null,asOf:A.today()});
  is([c.parts[0].carried,c.bf],[false,14.4]);
  const c2=A.bfCombine({sex:'m',height:181,ms:[Object.assign({},TAPE,{date:R})],photos:[],asOf:A.today()});
  is([c2.parts[0].carried,c2.bf],[false,14.4],'no trend handed in at all');
});

t('the chart\'s combined line ends on the card\'s number, from the same function',()=>{
  const {A,T,R,wt}=setup();
  const o={sex:'m',height:181,ms:[Object.assign({},TAPE,{date:R})],photos:[{date:R,lo:13,hi:17,conf:'medium'}],wt,asOf:T};
  const L=A.bfLines(o), last=L.comb[L.comb.length-1];
  is([last.date,last.v],[T,A.bfCombine(o).bf]);
});

/* Property: a person whose true weight does not move, weighed daily with
   scale noise. σ 0.36 kg is the owner's own: the spread of his six daily
   weigh-ins in the fixture around their straight line. The old way, the
   reading carried along the raw weigh-in (Forbes by hand), is the comparison. */
t('property: flat true weight, daily scale noise — the estimate holds still; the raw-weigh-in carry did not',()=>{
  const A=boot(), T=A.today(), R=A.addDays(T,-28);
  let seed=11;const u=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  const g=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
  const pct=(a,p)=>{a=a.slice().sort((x,y)=>x-y);return a[Math.floor(p*(a.length-1))]};
  [[0.36,0.1,0.2],[1,0.3,0.5]].forEach(([sd,p95,max])=>{
    const step=[],raw=[];
    for(let run=0;run<120;run++){
      const bw=[];for(let d=120;d>=0;d--)bw.push({date:A.addDays(T,-d),kg:Math.round((83+sd*g())*10)/10});
      A.ST.profile.bw=bw;
      const ser=A.trendSeries(130), kg=d=>bw.find(b=>b.date===d).kg;
      let p=null,rp=null;
      for(let i=0;i<=28;i++){
        const d=A.addDays(R,i), c=A.bfCombine({sex:'m',height:181,ms:[Object.assign({},TAPE,{date:R})],photos:[],wt:x=>A.trendAt(ser,x),asOf:d}).bf;
        const r=carry(14.4,kg(R),kg(d));
        if(p!=null){step.push(Math.abs(c-p));raw.push(Math.abs(r-rp))}p=c;rp=r;
      }
    }
    const s95=pct(step,.95), smax=Math.max.apply(null,step), r95=pct(raw,.95);
    ok(s95<=p95+1e-9,'σ '+sd+': 95 % of days move ≤ '+p95+' pt, got '+s95);
    ok(smax<=max+1e-9,'σ '+sd+': no day moves more than '+max+' pt, got '+smax);
    ok(r95>=3*s95&&r95>=0.3,'σ '+sd+': the raw-weigh-in carry moved '+r95.toFixed(2)+' pt on its 95th-percentile day — the comparison must show the noise');
  });
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
