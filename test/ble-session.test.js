/* OVERHUMAN — a live Bluetooth session, and a trainer driven by a workout (integrations §3, step 2)

   The stream of readings (heart rate, power, cadence) becomes, second by
   second: moving time, averages and maxima, time in heart-rate zones, the
   weighted power of spec 2.1 (30-s rolling mean, 4th power), and in the end
   an activity record in the shape the app already keeps, whose load is B1's
   loadOfAct. A strap that drops out leaves a gap that counts as time but not
   as readings; a pause counts as neither. Expected values are worked by
   hand, or (weighted power) by an independent loop written here.

     node test/ble-session.test.js                                         */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js',
  'domain/activities.js','domain/endur-stats.js','domain/thresholds.js','domain/train-load.js','domain/workout-build.js','domain/ble.js','domain/ble-session.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,Uint8Array,DataView,ArrayBuffer,navigator:{languages:['en-US']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
function is(got,want,label){if(JSON.stringify(got)!==JSON.stringify(want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}
function near(got,want,label,tol){tol=tol==null?0.05:tol;if(typeof got!=='number'||!(Math.abs(got-want)<=tol))throw new Error((label||'')+' got '+got+', want '+want)}

const A=boot();
const fresh=()=>{A.ST=A.blank();A.ST.activities=[];A.ST.daily={};return A.ST};
const T0=Date.UTC(2026,11,10,17,0,0);      // 2026-12-10 17:00 UTC
const feed=(s,from,n,r)=>{for(let i=0;i<n;i++)A.bleSessAdd(s,Object.assign({t:T0+(from+i)*1000},typeof r==='function'?r(from+i):r))};

t('ten steady minutes: time, averages, zones',()=>{
  fresh();
  const s=A.bleSessNew('spin',T0);
  feed(s,0,601,{hr:150,w:200,rpm:90});
  const r=A.bleSessSum(s,{max:190});
  /* 600 s between the first and last reading; 150/190 = 79 % of max → zone 3 (70–80 %) */
  is(r.sec,600); is(r.hr,150); is(r.hrMax,150); is(r.w,200); is(r.wMax,200); is(r.rpm,90);
  near(r.np,200,'',1e-9); is(r.zones,[0,0,600,0,0]);
});
t('weighted power: the 30-s rolling mean to the 4th power, as an independent loop computes it',()=>{
  fresh();
  const s=A.bleSessNew('spin',T0), w=i=>i<300?300:100;
  feed(s,0,601,i=>({w:w(i)}));
  const r=A.bleSessSum(s,{max:190});
  /* one value per second (seconds 1…600, each the reading at its end) */
  const p=[];for(let i=1;i<=600;i++)p.push(w(i));
  const roll=[];for(let i=29;i<p.length;i++){let a=0;for(let k=i-29;k<=i;k++)a+=p[k];roll.push(a/30)}
  const np=Math.pow(roll.reduce((a,x)=>a+Math.pow(x,4),0)/roll.length,0.25);
  near(r.w,p.reduce((a,b)=>a+b,0)/600,'average',1e-9); near(r.np,np,'weighted',1e-6);
  ok(r.np>r.w,'weighted power is above the average on an uneven ride');
});
t('a pause counts as neither time nor readings',()=>{
  fresh();
  const s=A.bleSessNew('spin',T0);
  feed(s,0,301,{hr:140,w:150});
  A.bleSessPause(s,T0+300000);
  feed(s,301,119,{hr:100,w:0});                       // readings while paused are not the ride
  A.bleSessResume(s,T0+420000);
  feed(s,420,301,{hr:160,w:250});
  const r=A.bleSessSum(s,{max:190});
  /* 300 + 300 s moving; averages (140×300 + 160×300)/600 = 150, (150×300 + 250×300)/600 = 200 */
  is(r.sec,600); near(r.hr,150,'',1e-9); near(r.w,200,'',1e-9); is(r.paused,120);
});
t('a strap that drops out: the gap is time, not readings',()=>{
  fresh();
  const s=A.bleSessNew('spin',T0);
  feed(s,0,301,{hr:140});
  feed(s,360,241,{hr:160});                           // 59 s with nothing, then back
  const r=A.bleSessSum(s,{max:190});
  /* 600 s of time; readings for 300 + 240 s; the first second back closes the gap */
  is(r.sec,600); is(r.gaps,1); near(r.hr,(140*300+160*240)/540,'',1e-9);
});
t('readings that are not numbers are left out',()=>{
  fresh();
  const s=A.bleSessNew('spin',T0);
  feed(s,0,61,i=>i%2?{hr:150}:{hr:null,w:NaN});
  const r=A.bleSessSum(s,{max:190}); is(r.hr,150); is(r.w,null);
});
t('the session becomes an activity record, and its load is B1\'s',()=>{
  fresh(); A.thrSet('power','bike',250,'2026-01-01');
  const s=A.bleSessNew('spin',T0);
  feed(s,0,3601,{hr:150,w:200,rpm:90});
  const a=A.bleSessAct(s,{max:190});
  is([a.type,a.source,a.dur,a.hr,a.hrMax,a.pw,a.np,a.cad],['spin','ble',60,150,150,200,200,90]);
  ok(/^\d{4}-\d\d-\d\d$/.test(a.date)&&/^\d\d:\d\d$/.test(a.t),'date and time');
  is(a.zones,[0,0,3600,0,0]); is(a.ext,'ble:'+T0);
  /* 1 h × (200/250)² × 100 = 64 */
  near(A.loadOfAct(a).load,64,'',1e-9);
});
t('an empty session is no record',()=>{
  fresh(); const s=A.bleSessNew('spin',T0); is(A.bleSessAct(s,{max:190}),null);
  A.bleSessAdd(s,{t:T0,hr:120}); is(A.bleSessAct(s,{max:190}),null,'one reading is not a session');
  feed(s,1,30,{hr:120}); is(A.bleSessAct(s,{max:190}),null,'30 s is not a session');
});

/* ---------- a trainer driven by a workout ---------- */
const W={id:'w',sport:'bike',steps:[{k:'warm',dur:{t:'time',v:60},tgt:{m:'power',lo:50,hi:50}},
  {k:'rep',n:2,steps:[{k:'work',dur:{t:'time',v:120},tgt:{m:'power',lo:95,hi:105}},{k:'rest',dur:{t:'time',v:60},tgt:null}]}]};
t('the step at a moment, its target in watts (ERG) and what is left of it',()=>{
  fresh(); A.thrSet('power','bike',250,'2026-01-01');
  const plan=A.bleCtlPlan(W,'2026-12-10');
  is(plan.map(p=>[p.k,p.sec,p.w]),[['warm',60,125],['work',120,250],['rest',60,null],['work',120,250],['rest',60,null]]);
  /* 95–105 % of 250 → mid-point 100 % = 250 W; 50 % = 125 W; no target: free riding */
  is(A.bleCtlAt(plan,0),{i:0,left:60,w:125});
  is(A.bleCtlAt(plan,61),{i:1,left:119,w:250});
  is(A.bleCtlAt(plan,185),{i:2,left:55,w:null});
  is(A.bleCtlAt(plan,420),null,'done after 420 s');
});
t('the commands to send: only on a change of step, and a pause stops the clock',()=>{
  fresh(); A.thrSet('power','bike',250,'2026-01-01');
  const c=A.bleCtlNew(A.bleCtlPlan(W,'2026-12-10'),T0);
  is([...A.bleCtlTick(c,T0)],[0x05,0x7D,0x00],'125 W at the start');
  is(A.bleCtlTick(c,T0+30000),null,'same step, nothing to send');
  is([...A.bleCtlTick(c,T0+60000)],[0x05,0xFA,0x00],'250 W at 60 s');
  A.bleCtlPause(c,T0+100000);
  is(A.bleCtlTick(c,T0+300000),null,'paused: the step does not run out');
  A.bleCtlResume(c,T0+400000);
  /* 100 s done before the pause; at T0+480 s, 180 s done → the rest step: free riding = resistance 0 */
  is([...A.bleCtlTick(c,T0+480000)],[0x04,0x00]);
  is(c.done,false);
  A.bleCtlTick(c,T0+900000); is(c.done,true);
});
t('a lost trainer: the same target is sent again on reconnect',()=>{
  fresh(); A.thrSet('power','bike',250,'2026-01-01');
  const c=A.bleCtlNew(A.bleCtlPlan(W,'2026-12-10'),T0);
  A.bleCtlTick(c,T0+70000);
  A.bleCtlLost(c);
  is([...A.bleCtlTick(c,T0+75000)],[0x05,0xFA,0x00]);
});
t('with no power threshold the plan has no watts: nothing to send but resistance 0',()=>{
  fresh();
  const plan=A.bleCtlPlan(W,'2026-12-10'); ok(plan.every(p=>p.w===null),'no FTP, no watts');
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
