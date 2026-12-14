/* OVERHUMAN — the weekly correction, measured
   Not a test: a measurement. NUTRITION.md justifies two constants of the
   correction loop (a third of each gap, a step of at most 4 %) by how the loop
   behaves, and this is where those figures come from.

   A simulated lifter weighs in every morning on a scale with gaussian noise,
   eats exactly the target that is in force, checks in once a week and accepts.
   The truth — the real expenditure — is known, so the error of the plan is too.
   The engine is the real one: core/ and domain/ loaded as the tests load them,
   with a clock that can be moved.

     node test/nutrition.sim.js [lives per figure, default 60]

   Seeded, so the same count gives the same figures. About a minute and a half.
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/programs.js','domain/rebuild.js','domain/coach.js'];
const SRC=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
function boot(extra){
  const mem={};
  const ctx=Object.assign({console,Math,Date,JSON,Object,Array,String,Number,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['uk-UA']}},extra||{});
  vm.createContext(ctx);
  vm.runInContext(SRC+'\n;globalThis.__api={'+NAMES.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return ctx.__api;
}
function clock(start){
  let now=new Date(start+'T09:00:00').getTime();
  class D extends Date{constructor(...a){if(a.length)super(...a);else super(now)} static now(){return now}}
  D.advance=d=>{now+=d*86400000};
  return D;
}
let seed=1;
const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296};
const randn=()=>{let u=0,v=0;while(!u)u=rnd();while(!v)v=rnd();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)};
const mean=v=>v.reduce((a,b)=>a+b,0)/(v.length||1);
const sd=v=>{const m=mean(v);return Math.sqrt(mean(v.map(x=>(x-m)*(x-m))))};
const pct=(v,p)=>{const s=v.slice().sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.floor(p*s.length))]};
const flat=a=>[].concat(...a);

/* One life.
   o.kind   bulk | maintain | cut          o.days    how long
   o.sigma  day-to-day scale noise, kg     o.every   weigh every n-th day
   o.tdee   the truth, kcal or fn(day)     o.first   eaten until the first check-in
   o.hidden fn(day): kcal eaten and not logged
   o.water  fn(day): kg on the scale that is not tissue
   o.loop   overrides for DIET.LOOP, to try the neighbours of a constant      */
function life(o){
  const D=clock('2026-06-01'), B=boot({Date:D});
  if(o.loop)Object.assign(B.DIET.LOOP,o.loop);
  B.ST.profile.goal=o.kind||'bulk';
  if(o.bf)B.ST.profile.bf=[{date:B.today(),pct:o.bf}];
  let mass=84; const log=[];
  for(let day=0;day<o.days;day++){
    const tdee=typeof o.tdee==='function'?o.tdee(day):o.tdee;
    if(!o.every||day%o.every===0)
      B.ST.profile.bw.unshift({date:B.today(),kg:Math.round((mass+(o.water?o.water(day):0)+o.sigma*randn())*10)/10});
    if(day>=15&&(day-15)%7===0){
      const c=B.checkIn();
      if(c){B.acceptCheckIn(c);log.push({day,why:c.cor.why,step:c.cor.step,bound:c.cor.bound,plan:c.tdee,kcal:c.kcal,meas:c.measured.tdee,se:c.noise.tdeeSe})}
    }
    const eaten=B.ST.food.plan?B.ST.food.goals.kcal:(o.first||2950);
    B.ST.food.log.push({id:'f'+day,date:B.today(),name:'x',g:100,per:{kcal:eaten,p:0,c:0,f:0},meal:'m'});
    mass+=(eaten+(o.hidden?o.hidden(day):0)-tdee)/7700;
    D.advance(1);
  }
  return log;
}
const N=+process.argv[2]||60;
function many(o,fn){const out=[];for(let s=1;s<=N;s++){seed=s*104729+17;out.push(fn(life(o)))}return out}
const T=2900;                                            // the true expenditure throughout

console.log('lives per figure: '+N+'\n');

console.log('1. Nothing changes. Error of one measurement and of the plan, kcal:');
for(const sigma of [0.3,0.5,0.8]){
  const r=flat(many({kind:'bulk',days:183,sigma,tdee:T},x=>x.slice(4)));
  const plan=r.map(c=>c.plan-T), meas=r.map(c=>c.meas-T);
  console.log('   scale noise '+sigma+' kg: measurement sd '+sd(meas).toFixed(0)+', bias '+mean(meas).toFixed(0)+' (the engine says ±'+mean(r.map(c=>c.se)).toFixed(0)+
    ') | plan sd '+sd(plan).toFixed(0)+', bias '+mean(plan).toFixed(0)+', 95 % within ±'+pct(plan.map(Math.abs),0.95).toFixed(0)+
    ' | largest step / bound '+Math.max(...r.map(c=>Math.abs(c.step)/(c.bound||1))).toFixed(2));
}
for(const every of [2,3]){
  const r=flat(many({kind:'bulk',days:183,sigma:0.5,tdee:T,every},x=>x.slice(4)));
  console.log('   weighing every '+every+' days: plan sd '+sd(r.map(c=>c.plan-T)).toFixed(0)+', bias '+mean(r.map(c=>c.plan-T)).toFixed(0));
}

console.log('\n2. Expenditure really changes on day 71. Share of the change the plan has taken in, week by week:');
for(const jump of [400,-400,250,-250]){
  const r=many({kind:'bulk',days:120,sigma:0.5,tdee:d=>d<71?T:T+jump},x=>{const at=d=>x.find(c=>c.day===d).plan,b=at(71);return[78,85,92,99,106,113].map(d=>(at(d)-b)/jump*100)});
  console.log('   '+(jump>0?'+':'')+jump+' kcal: '+[0,1,2,3,4,5].map(i=>mean(r.map(x=>x[i])).toFixed(0)+' %').join(', '));
}

console.log('\n3. An honest log and nothing changing: check-ins held anyway, per half-year:');
for(const [kind,first] of [['bulk',2950],['cut',2350],['maintain',2900]]){
  const r=many({kind,first,days:183,sigma:0.5,tdee:T,bf:17},x=>x.filter(c=>c.why==='held').length);
  console.log('   '+kind.padEnd(8)+': '+mean(r).toFixed(2)+' per life; lives with any '+(r.filter(n=>n>0).length/r.length*100).toFixed(0)+' %');
}

console.log('\n4. A cut at 0.6 % a week; from day 71 food goes unlogged. Share of lives held at the 1st..4th check-in after:');
for(const hid of [300,550,800]){
  const r=many({kind:'cut',first:2350,days:127,sigma:0.5,tdee:T,bf:17,hidden:d=>d>=71?hid:0},x=>x.filter(c=>c.day>71));
  const share=(i,w)=>(r.filter(l=>l[i]&&l[i].why===w).length/r.length*100).toFixed(0)+' %';
  console.log('   '+hid+' kcal: held '+[0,1,2,3].map(i=>share(i,'held')).join(', ')+' | believed by the 4th '+share(3,'believed')+
    ' | plan moved '+mean(r.map(l=>l[2].plan-T)).toFixed(0)+' after 3 weeks, '+mean(r.map(l=>l[5].plan-T)).toFixed(0)+' after 6');
}

console.log('\n5. The neighbours of the bound. Plan sd | a real +400 taken in by week 3 and 5 | largest move of the target in the week of water (±2.5 kg, days 58-64):');
for(const b of [0.02,0.04,0.08]){
  const loop={bound:b};
  const st=flat(many({kind:'bulk',days:183,sigma:0.5,tdee:T,loop},x=>x.slice(4).map(c=>c.plan-T)));
  const jp=many({kind:'bulk',days:120,sigma:0.5,tdee:d=>d<71?T:T+400,loop},x=>{const at=d=>x.find(c=>c.day===d).plan,b0=at(71);return[(at(92)-b0)/4,(at(106)-b0)/4]});
  const swing=w=>many({kind:'bulk',days:100,sigma:0.5,tdee:T,loop,water:d=>d>=58&&d<65?w:0},x=>Math.max(...x.slice(1).map((c,i)=>Math.abs(c.kcal-x[i].kcal))));
  const sw=swing(2.5).concat(swing(-2.5));
  console.log('   '+(b*100)+' %: '+sd(st).toFixed(0)+' kcal | '+mean(jp.map(x=>x[0])).toFixed(0)+' %, '+mean(jp.map(x=>x[1])).toFixed(0)+' % | '+mean(sw).toFixed(0)+' kcal (worst '+Math.max(...sw)+')');
}

console.log('\n6. The neighbours of the memory. Plan sd | week-to-week move of the target, sd | a real +400 taken in by week 3 and 5:');
for(const [name,g] of [['all of each gap',1],['a half',2],['a third',3],['a quarter',4]]){
  const loop={gainFloor:g};
  const lives=many({kind:'bulk',days:183,sigma:0.5,tdee:T,loop},x=>x);
  const st=flat(lives.map(x=>x.slice(4).map(c=>c.plan-T))), kc=flat(lives.map(x=>x.slice(5).map((c,i)=>c.kcal-x[i+4].kcal)));
  const jp=many({kind:'bulk',days:120,sigma:0.5,tdee:d=>d<71?T:T+400,loop},x=>{const at=d=>x.find(c=>c.day===d).plan,b0=at(71);return[(at(92)-b0)/4,(at(106)-b0)/4]});
  console.log('   '+name.padEnd(16)+': '+sd(st).toFixed(0)+' kcal | '+sd(kc).toFixed(0)+' kcal | '+mean(jp.map(x=>x[0])).toFixed(0)+' %, '+mean(jp.map(x=>x[1])).toFixed(0)+' %');
}
