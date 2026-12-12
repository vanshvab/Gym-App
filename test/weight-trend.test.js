/* The trend weight: per day, days between weigh-ins on a straight line.

   What it got wrong (audit A4 D5, 11 Dec): the trend stepped once per
   WEIGH-IN, so its lag in days was three weigh-ins — three days for someone
   weighing daily, twelve for someone weighing every fourth day. Expenditure
   is the trend's change over a window, so when the weighing rhythm changed
   inside the window the two ends lagged differently and the difference read
   as weight change. On the owner's real weigh-ins the trend sat at 84.78 kg
   while the last three were 85.4, 84.4 and 82.6.

   Expected values, worked out here without the app:
     - the trend: a daily series (the weigh-in on its day, a straight line
       between two, the last one held), then t += 0.25 × (value − t) a day;
       on the real fixture that is 83.26 kg (also by a separate Python script
       during the audit);
     - the property: a true weight known exactly — steady −0.7 kg a week —
       weighed in eight rhythms with 0.5 kg of scale noise; the trend's change
       over the 28 days must match the true change (−2.8 kg) within 0.1 kg on
       average (≈ 30 kcal a day of expenditure). The old trend: −160 to +480
       kcal a day by rhythm;
     - a daily weigher: exactly the per-weigh-in trend it replaced.

     node test/weight-trend.test.js                                           */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const DT=fs.readFileSync(path.join(__dirname,'domain.test.js'),'utf8');
const FILES=eval(DT.slice(DT.indexOf('const FILES=')+12,DT.indexOf('];',DT.indexOf('const FILES='))+1));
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

/* The independent trend: pts = [{d: days ago, kg}], returns the trend at day 0. */
function mine(pts){
  const p=pts.slice().sort((a,b)=>b.d-a.d); let t=null;
  for(let d=p[0].d;d>=0;d--){
    let i=0; while(i+1<p.length&&p[i+1].d>=d)i++;
    const a=p[i], b=p[i+1];
    const v=(a.d===d||!b)?a.kg:a.kg+(b.kg-a.kg)*(a.d-d)/(a.d-b.d);
    t=t==null?v:t+0.25*(v-t);
  }
  return t;
}
function put(A,pts){A.ST.profile.bw=[];pts.forEach(x=>A.ST.profile.bw.push({date:A.addDays(A.today(),-x.d),kg:x.kg}));
  A.ST.profile.bw.sort((a,b)=>a.date<b.date?1:-1)}

t('the owner\'s real weigh-ins: the trend today is the daily, interpolated one — 83.26 kg, among the last weigh-ins, not 84.78',()=>{
  const A=boot(), pts=FIX.weighins.map(w=>({d:w.daysAgo,kg:w.kg}));
  put(A,pts);
  const got=A.trendAt(A.trendSeries(120),A.today());
  is(Math.round(mine(pts)*100)/100,83.26,'by hand');
  is(got,83.26,'the app');
});

t('a daily weigher: exactly the per-weigh-in trend it replaced, every day for 90 days',()=>{
  const A=boot(); let seed=4;const u=()=>{seed=(seed*1664525+1013904223)>>>0;return (seed+0.5)/4294967296};
  const pts=[];for(let d=120;d>=0;d--)pts.push({d,kg:Math.round((80+d*0.02+(u()-0.5))*10)/10});
  put(A,pts);
  let tt=null;const want={};pts.forEach(p=>{tt=tt==null?p.kg:tt+0.25*(p.kg-tt);want[A.addDays(A.today(),-p.d)]=Math.round(tt*100)/100});
  A.trendSeries(90).forEach(x=>is(x.trend,want[x.date],x.date));
});

t('property: eight weighing rhythms, a known steady −0.7 kg a week — the trend\'s 28-day change is the true one',()=>{
  const A=boot(), LAST=120, W=28;
  let seed=3;const u=()=>{seed=(seed*1664525+1013904223)>>>0;return (seed+0.5)/4294967296};
  const g=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
  const truth=d=>85+0.1*d;                                     // d days ago; 0.7 kg a week down to today
  const R=[['daily',d=>true],['every 3rd day',d=>d%3===0],['daily, then every 4th day for the last 14',d=>d>14||d%4===0],
    ['every 4th day, then daily for the last 14',d=>d<=14||d%4===0],['weekly, then daily for the last 28',d=>d<=28||d%7===0],
    ['twice a week',d=>d%7===0||d%7===3],['every 2nd day',d=>d%2===0],['daily, every 4th day for the last 7',d=>d>7||d%4===0]];
  R.forEach(([name,on])=>{
    let err=0,N=150;
    for(let i=0;i<N;i++){
      const pts=[];for(let d=LAST;d>=0;d--)if(on(d))pts.push({d,kg:Math.round((truth(d)+0.5*g())*10)/10});
      put(A,pts);
      const s=A.trendSeries(W+40);
      err+=(A.trendAt(s,A.today())-A.trendAt(s,A.addDays(A.today(),-W)))-(truth(0)-truth(W));
    }
    const kcal=Math.round(-err/N*7700/W);
    ok(Math.abs(err/N)<0.1,name+': the trend moved '+(err/N).toFixed(2)+' kg off the truth, '+kcal+' kcal a day of expenditure');
  });
});

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
