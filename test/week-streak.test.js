/* OVERHUMAN — one week streak: the Training card, the profile and the month agree
   (integration audit A5, "one function per number": week streak).

   What the owner saw: two different "weeks in a row" on two screens. The
   Training card's Activity streak counted a week with a workout OR another
   activity (its (i) says so); the profile counted workouts only, and any
   session at all. With the owner's real rides and runs between lifting
   blocks, the two numbers parted on many weeks. Now both read weekStreak()
   (domain/training.js), and the month report's run of weeks uses the same
   weekTrained().

   On the owner's real data — the Hevy export (145 workouts) and the Garmin
   history (770 activities), test/fixtures/real — with the clock set to
   every day of the span the files cover:
     · weekStreak() equals the streak counted here from the files' dates alone,
       by the rule the (i) states: a week with a workout or another activity;
       the week still going waits until it has one;
     · in the running app (test/probe.js) on real days where the old profile
       rule and the card's rule disagree, the profile's number and the card's
       number are the same, and both are the hand count.

     node test/week-streak.test.js                                            */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
let NOW=Date.parse('2026-01-01T12:00:00');
class FDate extends Date{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return NOW}}
function bootApp(){
  const mem={};
  const ctx={console,Math,Date:FDate,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,
    Blob,Response,Uint8Array,btoa,atob,URL,TextEncoder,TextDecoder,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},
    navigator:{languages:['en-US'],onLine:true},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){}}},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},renderBg(){},toast(){},tr:s=>s,$:()=>null,sheet(){},closeSheet(){},fetch:async()=>{throw new Error('offline')}};
  vm.createContext(ctx);
  vm.runInContext(SRC+'\n;globalThis.__x={'+NAMES.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  const X=ctx.__x; try{X.normalizeFood()}catch(e){}
  return X;
}
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
const G=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','garmin-ivan-anon.json'),'utf8'));
const ACTS=G.acts.map((a,i)=>Object.assign({id:'g'+i},a));
const A=bootApp();
A.hevyImport(CSV); A.ST.activities=ACTS.map(a=>Object.assign({},a));

/* ---- the independent side: plain date arithmetic on the files' dates ---- */
const DAY=864e5, num=d=>Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10))/DAY;
const iso=n=>new Date(n*DAY).toISOString().slice(0,10);
const monday=d=>{const n=num(d);return n-((new Date(n*DAY).getUTCDay()+6)%7)};
const LIFT=new Set(A.ST.sessions.map(s=>s.date)), MOVE=new Set(ACTS.map(a=>a.date));
function handStreak(today,days){
  let n=0;
  for(let w=0;w<=520;w++){
    const m=monday(today)-7*w; let any=false;
    for(let i=0;i<7;i++){const d=iso(m+i);if(d<=today&&days(d)){any=true;break}}
    if(any)n++; else if(w>0)break;
  }
  return n;
}
const both=d=>LIFT.has(d)||MOVE.has(d), liftOnly=d=>LIFT.has(d);
function oldProfile(today){                       // the profile's old rule, for picking the days it was wrong
  let s=0,w=monday(today);const has=w0=>[...LIFT].some(d=>num(d)>=w0&&num(d)<w0+7&&d<=today);
  if(!has(w))w-=7;while(has(w)){s++;w-=7}return s;
}

(async()=>{
  const first=[...LIFT,...MOVE].sort()[0], last=[...LIFT,...MOVE].sort().pop();
  await t('the real data is what the files hold: 145 workouts, 770 activities',async()=>{
    ok(A.ST.sessions.length===145&&A.ST.activities.length===770,A.ST.sessions.length+' / '+A.ST.activities.length);
  });
  const DIFF=[];
  await t('weekStreak() is the hand count on every day of the real span, '+first+' to 3 weeks after '+last,async()=>{
    const bad=[]; let days=0;
    for(let n=num(first);n<=num(last)+21;n++){
      const d=iso(n); NOW=Date.parse(d+'T12:00:00'); days++;
      const want=handStreak(d,both), got=A.weekStreak();
      if(got!==want)bad.push(d+': '+got+', by hand '+want);
      if(oldProfile(d)!==want&&DIFF.length<400)DIFF.push({d,want});
    }
    ok(days>900,'precondition: '+days+' days');
    ok(!bad.length,bad.length+' of '+days+' days disagree, e.g. '+bad.slice(0,4).join(' | '));
  });
  await t('the profile\'s old rule really was a different number on the owner\'s data',async()=>{
    ok(DIFF.length>20,'precondition: only '+DIFF.length+' real days where the two rules parted');
  });

  /* ---- the screens, in the running app, on four real days where the rules parted ---- */
  const {boot}=require('./probe.js');
  const pick=[0,0.33,0.66,0.99].map(f=>DIFF[Math.floor(f*(DIFF.length-1))]);
  for(const p of pick){
    await t(p.d+': the profile and the Training card both say '+p.want+' weeks in a row',async()=>{
      const a=await boot({lang:'en',seed:'none',clock:p.d+'T12:00:00'});
      if(!a){console.log('SKIP: playwright is not installed here');process.exit(1)}
      try{
        const got=await a.page.evaluate(([csv,acts])=>{
          hevyImport(csv); ST.activities=acts; save();
          const P=new DOMParser(), num=(h,sel)=>{const e=P.parseFromString(h,'text/html').querySelector(sel);return e?+e.textContent:null};
          return{today:today(),profile:num(viewMe(),'.mestats > div:nth-child(2) b.num'),
            card:num(activityCard(),'.actstats > div:last-child b.num'),stats:activityStats(1).streak};
        },[CSV,ACTS]);
        ok(got.today===p.d,'ASSUMPTION BROKEN: the page clock reads '+got.today);
        ok(got.profile===p.want&&got.card===p.want&&got.stats===p.want,JSON.stringify(got)+', by hand '+p.want);
      }finally{await a.close()}
    });
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
