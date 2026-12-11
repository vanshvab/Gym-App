/* OVERHUMAN — energy availability (brain plan P5, docs/brain-spec.md §5)

   available = (eaten − training above rest) / fat-free mass, kcal/kg/day.
   Worked by hand (the independent side):
   · 2 500 eaten, 500 above rest, fat-free mass 60 → 2 000 / 60 = 33.3
   · seven days of 1 900 / 500 / 60, a man (threshold 25): 1 400 / 60 = 23.33
     → low; to reach 25: (25 − 23.333) × 60 = 100 kcal ≈ 25 g of carbohydrate
   · resting share: Mifflin–St Jeor 10w + 6.25h − 5a + 5 (man), ÷ 1 440 a minute
   · MET (2011 Compendium, codes in the table below): (MET − 1) × kg × hours
   · power: W × s / 1 000 = kJ ≈ kcal
   Fat-free mass 60: 75 kg at 20 % body fat. */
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
  ctx.__api.ctx=ctx;
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function near(a,b,tol,m){if(!(Math.abs(a-b)<=tol))throw new Error((m||'')+' got '+a+' want '+b+' ±'+tol)}

/* A man, 180 cm, 75 kg steady, 20 % body fat → 60 kg fat-free. */
function lifter(o){
  o=o||{};
  const A=boot();
  A.ST.profile.sex=o.sex===undefined?'m':o.sex;A.ST.profile.height=180;A.ST.profile.born=1996;
  A.ST.profile.bw=[];
  for(let i=40;i>=0;i--)A.ST.profile.bw.unshift({date:A.addDays(A.today(),-i),kg:o.kg?o.kg(i):75});
  if(o.bf!==false)A.ST.profile.bf=[{date:A.addDays(A.today(),-1),pct:20}];
  A.ST.activities=[];A.ST.food.log=[];
  return A;
}
const bmr=A=>10*75+6.25*180-5*A.ageNow()+5;          // Mifflin–St Jeor, a man, 75 kg
const ago=(A,i)=>A.addDays(A.today(),-i);
function eat(A,i,kcal){A.ST.food.log.push({id:'f'+i+'_'+A.ST.food.log.length,date:ago(A,i),name:'x',g:100,per:{kcal,p:0,c:0,f:0},meal:'m'})}
/* 500 kcal above rest by the watch, 60 min: watch total = 500 + resting share */
function train500(A,i){A.ST.activities.push({id:'a'+i+'_'+A.ST.activities.length,type:'run',date:ago(A,i),dur:60,kcal:Math.round(500+bmr(A)/1440*60)})}

t('one day: 2500 eaten, 500 above rest, 60 kg fat-free → 33.3',()=>{
  const A=lifter();
  is(A.leanMass().ffm,60,'precondition: fat-free mass');
  eat(A,1,2500);train500(A,1);
  near(A.exerciseKcal(ago(A,1)).kcal,500,1,'above rest');
  near(A.energyAvail(ago(A,1)),33.3,0.05);
});
t('seven days of 1900 / 500 / 60, a man → 23.3, low, +100 kcal ≈ 25 g',()=>{
  const A=lifter();
  for(let i=1;i<=7;i++){eat(A,i,1900);train500(A,i)}
  const w=A.energyWatch();
  is([w.ea7,w.state,w.thr,w.days,w.need],[23.3,'low',25,7,5]);
  near(w.add.kcal,100,1);near(w.add.carbs,25,1);
});
t('thresholds: a woman 30, sex not stated 30, a man 25',()=>{
  is(lifter({sex:'f'}).energyWatch().thr,30);
  is(lifter({sex:''}).energyWatch().thr,30);
  is(lifter().energyWatch().thr,25);
});
t('RF5: 4 complete days of 7 → silent: nodata, 4 of 5',()=>{
  const A=lifter();
  for(let i=1;i<=4;i++){eat(A,i,1500);train500(A,i)}
  const w=A.energyWatch();
  is([w.state,w.days,w.need],['nodata',4,5]);
});
t('today is not a day yet; a day with an uncounted activity is not complete',()=>{
  const A=lifter();
  eat(A,0,1000);is(A.energyAvail(A.today()),null,'today');
  eat(A,2,2500);A.ST.activities.push({id:'x',type:'other',date:ago(A,2)});
  is(A.exerciseKcal(ago(A,2)),null,'no minutes, no calories');
  is(A.energyAvail(ago(A,2)),null,'so the day is not complete');
});
t('14 days under → long',()=>{
  const A=lifter();
  for(let i=1;i<=14;i++){eat(A,i,1900);train500(A,i)}
  is(A.energyWatch().state,'long');
});
t('7 days under + 2 body signals → long; + 1 signal → low',()=>{
  /* weight falling 1.5 % a week: the trend drops 3 % over the 14 days */
  const fall=i=>Math.round(75*(1+0.015*i/7)*100)/100;
  const A=lifter({kg:fall});
  for(let i=1;i<=7;i++){eat(A,i,1900);train500(A,i)}
  const w1=A.energyWatch();
  is(w1.signals.map(s=>s.code),['weight'],'falling weight is a signal');
  ok(w1.signals[0].nums.pctWeek>1,'more than 1 % a week: '+w1.signals[0].nums.pctWeek);
  is(w1.state,'low');
  A.ctx.recoveryWeek=()=>({avail:3,worse:[{k:'hrv'},{k:'sleep'}]});vm.runInContext('var recoveryWeek=globalThis.recoveryWeek',A.ctx);
  const w2=A.energyWatch();
  is(w2.signals.map(s=>s.code),['weight','recovery']);is(w2.state,'long');
});
t('steady weight is not a signal',()=>{
  const A=lifter();for(let i=1;i<=7;i++){eat(A,i,1900);train500(A,i)}
  is(A.energyWatch().signals,[]);
});
t('enough food → quiet, and nothing to add',()=>{
  const A=lifter();for(let i=1;i<=7;i++){eat(A,i,2600);train500(A,i)}
  const w=A.energyWatch();is([w.state,w.add.kcal],['quiet',0]);near(w.ea7,35,0.05);
});
t('the sources: watch minus rest; power as kJ; MET without sensors; a gym session once',()=>{
  const A=lifter(), kg=75, rest=m=>bmr(A)/1440*m, d=ago(A,3);
  A.ST.activities=[{id:'w',type:'run',date:d,dur:45,kcal:600}];
  near(A.exerciseKcal(d).kcal,600-rest(45),0.6,'watch');is(A.exerciseKcal(d).src,'watch');
  A.ST.activities=[{id:'p',type:'bike',date:d,dur:60,kcal:900,pw:200}];
  near(A.exerciseKcal(d).kcal,200*3600/1000-rest(60),0.6,'power beats the watch on a ride');is(A.exerciseKcal(d).src,'power');
  A.ST.activities=[{id:'m',type:'run',date:d,dur:60}];
  near(A.exerciseKcal(d).kcal,(8.0-1)*kg,0.6,'MET 12150');is(A.exerciseKcal(d).src,'met');
  A.ST.activities=[{id:'n',type:'ski',date:d,dur:60,gtype:'cross_country_skiing'}];
  near(A.exerciseKcal(d).kcal,(9.0-1)*kg,0.6,'MET 19090 cross-country');
  A.ST.activities=[];A.ST.sessions=[{id:'s',date:d,durationMin:60,entries:[]}];
  near(A.exerciseKcal(d).kcal,(3.5-1)*kg,0.6,'gym by MET 02054');
  A.ST.activities=[{id:'g',type:'strength',date:d,dur:60,kcal:400}];
  near(A.exerciseKcal(d).kcal,400-rest(60),0.6,'the watch has the session: counted once');
  A.ST.activities=[];A.ST.sessions=[];
  is(A.exerciseKcal(d),{kcal:0,src:null},'a rest day');
});
t('the floor: no measured training → today\'s number exactly; 14 counted days → their 7-day mean',()=>{
  const A=lifter();A.ST.profile.goal='cut';
  const before=A.dietFloor({ffm:60,weight:75,sex:'m'}).kcal;
  is(before,Math.round((25+5)*60),'by hand: (25 + 5 allowance) × 60');
  is(A.dayFloor(),before,'nothing logged');
  for(let i=1;i<=13;i++)train500(A,i);
  is(A.dayFloor(),before,'13 days of record is not 14');
  train500(A,14);
  near(A.dayFloor(),25*60+500,2,'perKg 25 without the allowance × 60 + 500 measured');
});
t('property: more food never worsens the state, more training never improves it',()=>{
  const R=['quiet','low','long'];
  let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  let n=0;
  for(let k=0;k<150;k++){
    const kcal=[],ex=[];for(let i=1;i<=14;i++){kcal.push(1300+Math.floor(rnd()*1700));ex.push(rnd()<0.3?0:Math.floor(rnd()*900))}
    const run=(dk,dx)=>{const A=lifter();for(let i=1;i<=14;i++){eat(A,i,kcal[i-1]+(i<=7?dk:0));
      if(ex[i-1]+(i<=7?dx:0)>0)A.ST.activities.push({id:'e'+i,type:'run',date:ago(A,i),dur:60,kcal:Math.round(ex[i-1]+(i<=7?dx:0)+bmr(A)/1440*60)})}
      return R.indexOf(A.energyWatch().state)};
    const base=run(0,0), more=run(150,0), harder=run(0,150);
    ok(more<=base,'more food, worse: '+JSON.stringify([kcal,ex]));
    ok(harder>=base,'more training, better: '+JSON.stringify([kcal,ex]));
    n++;
  }
  ok(n===150);
});
t('source check: every MET carries its five-digit 2011 Compendium code, and the value of that row',()=>{
  /* Rows of the 2011 Compendium (Ainsworth et al. 2011), read from the published table. */
  const C={'12150':8.0,'01015':7.5,'02010':7.0,'18240':5.8,'17080':6.0,'17190':3.5,'19160':5.3,'19090':9.0,'02054':3.5};
  const A=boot();
  Object.keys(A.MET).forEach(k=>{const m=A.MET[k];ok(/^\d{5}$/.test(m.code),k+' code '+m.code);is(m.met,C[m.code],k+' ('+m.code+')')});
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
