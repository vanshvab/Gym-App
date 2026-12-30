/* OVERHUMAN — the bars of a workout (calGraph, ui/screen-cal.js): today's card, the ready workouts, the calendar, the player.
   Ivan, 29 Dec, of the bars on today's card: «Воно і має бути таким тусклим?» The easy steps stood at a quarter of the colour and a
   steady ride filled only the lower half of its box.
   Worked out by hand from the targets of STW_TPL (domain/workout-build.js), box 40 high, height = .15 + .85 × (target − .3) / (top − .3)
   with top the hardest step but never under .9:
     endurance on the bike: warm-up 50–60 % → .55 → 20.2; the ride 65–75 % → .70 → 28.7; cool-down 50–55 % → .525 → 18.75
     short hard 5 × 3 on the bike: efforts 106–120 % → 1.13 = top → 40; rests 45–60 % → .525 → 15.2; warm-up 55–70 % → .625 → 19.3
     node test/workout-bars.test.js */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
const near=(a,b,m)=>{if(Math.abs(a-b)>.15)throw new Error((m?m+': ':'')+'got '+a+' want '+b)}, ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-28T15:20:00+01:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,colorScheme:'dark'}});
  if(!P){console.log('FAIL playwright is not installed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), errs=[];pg.on('pageerror',e=>errs.push(e.message));
  /* the bars as drawn: each one's height and opacity, in order */
  const bars=k=>ev(k=>{const w=stwFromTpl(k,'bike'), svg=calGraph({src:'stw',sport:'bike',date:today(),steps:w.steps},40),
    d=new DOMParser().parseFromString(svg,'image/svg+xml');return[...d.querySelectorAll('rect')].map(r=>({h:+r.getAttribute('height'),o:+r.getAttribute('opacity')}))},k);

  await t('a steady ride is not faint: every step has at least half the colour, and the ride fills most of its box',async()=>{
    const b=await bars('endurance');must(b.length===3,'endurance has three steps, got '+b.length);
    near(b[0].h,20.17,'warm-up');near(b[1].h,28.67,'the ride');near(b[2].h,18.75,'cool-down');
    ok(b.every(x=>x.o>=.5),'an easy step is faint: '+JSON.stringify(b.map(x=>x.o)));
    ok(b[1].h>b[0].h&&b[1].h>b[2].h,'the warm-up and the cool-down stand lower than the ride');
  });
  await t('a hard workout still stands out from an easy one: its efforts reach the top in the full colour, its rests stay low',async()=>{
    const b=await bars('vo2');must(b.length===12,'warm-up, 5 × (effort, rest), cool-down: got '+b.length);
    const on=b.filter((x,i)=>i%2===1&&i<11), off=b.filter((x,i)=>i%2===0&&i>0&&i<11);
    on.forEach(x=>{near(x.h,40,'an effort');ok(x.o===1,'an effort is not in the full colour: '+x.o)});
    off.forEach(x=>near(x.h,15.2,'a rest'));near(b[0].h,19.3,'warm-up');
    const e=await bars('endurance');ok(Math.max(...on.map(x=>x.o))>Math.max(...e.map(x=>x.o)),'the hard efforts are no stronger than a steady ride');
  });
  await t('the ready workouts draw those very bars on the screen',async()=>{
    await ev(()=>{NAV=[];TAB='train';viewSet('sport.scope','bike');go('calAdd',{sport:'bike',only:'ready'})});await P.settled();
    const o=await ev(()=>[...document.querySelectorAll('.cal-tpl .cal-g rect')].map(r=>+getComputedStyle(r).opacity));
    ok(o.length>0,'no bars on the ready workouts');ok(Math.min(...o)>=.5,'a faint bar on the screen: '+Math.min(...o));
  });
  ok(!errs.length||console.log('page errors',errs));
  console.log(pass+' passed, '+fail+' failed');await P.close();process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
