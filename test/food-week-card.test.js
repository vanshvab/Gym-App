/* OVERHUMAN — the week card on the Food dashboard says how far a day went past its target

   What Ivan saw (11 Dec): four days in a row ran well over the calorie target
   and fat went far past its own, yet the week grid drew those days exactly like
   days on target — every track filled to 100 % and stopped. Design A (his pick,
   11 Dec) draws each day as a calorie column against its own target line, says
   the overshoot over the column, and reads the open day out macro by macro.

   On a made-up week (test/fixtures/made/food-week.json, target 2050 / 172 / 205 / 60). Every expected
   number below is worked out by hand from the fixture, not read off the app:
     Mon 2596 − 2050 = +546, Tue 2415 − 2050 = +365, Wed 2538 − 2050 = +488,
     Thu 2419 − 2050 = +369; Fri 1384 is under, so it shows 1,384.
     The target line inside Monday's column: 2050 / 2596 = 78.97 %.
     Monday's split by energy: protein 148×4 = 592, fat 113×9 = 1017,
       carbs 246×4 = 984 → of 2596 kcal: 22.80 %, 39.18 %, 37.90 %
       (sum 2593, so 0.12 % is unexplained — under the 0.5 % floor, no grey part).
     Wednesday: 121×4 + 116×9 + 239×4 = 484 + 1044 + 956 = 2484 of 2538 →
       54 kcal (2.13 %) the macros do not explain: a neutral part, not stretched.
     Friday readout: fat 64 − 60 = +4 g over; Remaining: protein 172 − 82 = 90 g
       left, carbs 205 − 118 = 87 g left; the column says 2050 − 1384 = 666 left.
   Macro colours: protein, fat and carbs are drawn in --mp / --mf / --mc on the
   week card AND on the day card's tiles (they were --signal / --warn / --cool:
   protein and carbs both grey in light).

     node test/food-week-card.test.js
*/
const {boot}=require('./probe.js');
const W=require('./fixtures/made/food-week.json');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function near(a,b,d,m){if(!(Math.abs(a-b)<=d))throw new Error((m||'')+' expected ≈'+b+', got '+a)}

const SEED="ST.food.goals="+JSON.stringify(W.goals)+";ST.food.log=[];"+
  Object.keys(W.days).map(d=>"ST.food.log.push({id:uid(),date:'"+d+"',t:600,name:'day',g:100,per:"+JSON.stringify(W.days[d])+",meal:'Прийом'});").join('');

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'none',clock:W.today+'T15:22:00+01:00',page:{timezoneId:'Europe/Oslo',viewport:{width:390,height:844}},state:SEED})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, v=e=>P.value(e);
  await P.screen("viewSet('food.week','consumed');TAB='food';NAV=[];FDAY=null",'.dwgrid .dwcol');
  eq(await v('today()'),W.today,'the frozen clock');
  const cols=()=>pg.evaluate(()=>[...document.querySelectorAll('.dwgrid .dwcol')].map(b=>{
    const lab=b.querySelector('.dwlab'), tin=b.querySelector('.dwtin');
    return{lab:lab?lab.textContent:'',over:!!(lab&&lab.classList.contains('over')),tin:tin?parseFloat(tin.style.bottom):null,
      parts:[...b.querySelectorAll('.dwbar i')].map(i=>[i.className,+i.style.flexGrow||parseFloat(i.style.flex)]),
      ghost:!!b.querySelector('.dwghost'),name:b.textContent.replace(/[^A-Za-z]/g,'')}}));

  await t('days past the target say by how much, a day under says what it ate',async()=>{
    const c=await cols();
    eq(c.map(x=>x.lab),['+546','+365','+488','+369','1,384','','']);
    eq(c.map(x=>x.over),[true,true,true,true,false,false,false]);
  });
  await t('the target line crosses a column that went past it, at the target height',async()=>{
    const c=await cols();
    near(c[0].tin,78.97,0.06,'Monday');
    eq(c[4].tin,null,'Friday is under: no line inside its column');
  });
  await t('a column is split by where its calories came from',async()=>{
    const c=await cols(), m=c[0].parts;   // drawn top-down: carbs, fat, protein
    eq(m.map(x=>x[0]),['m-c','m-f','m-p'],'Monday has no unexplained part');
    near(m[0][1],0.3790,0.0005,'carbs');near(m[1][1],0.3918,0.0005,'fat');near(m[2][1],0.2280,0.0005,'protein');
    const w=c[2].parts;
    eq(w[0][0],'m-x','Wednesday: what the macros do not explain is its own part');
    near(w[0][1],0.0213,0.0005,'Wednesday unexplained');
  });
  await t('the open day is read out macro by macro, the overshoot in words',async()=>{
    const r=await pg.evaluate(()=>[...document.querySelectorAll('.wkread .wkrr')].map(e=>({k:e.className,v:e.querySelector('.wkrv').textContent,
      x:(e.querySelector('.wkrx')||{}).textContent||'',hatch:!!e.querySelector('.wkrb')})));
    eq(r,[{k:'wkrr m-p',v:'82 / 172',x:'',hatch:false},{k:'wkrr m-f',v:'64 / 60',x:'+4 g over',hatch:true},{k:'wkrr m-c',v:'118 / 205',x:'',hatch:false}]);
  });
  await t('Remaining: what is left, on the column and per macro',async()=>{
    await pg.evaluate("dashWkMode('left')");await pg.waitForTimeout(120);
    const c=await cols();
    eq(c[4].lab,'666');eq(c[4].ghost,true,'Friday shows the room left up to the line');
    eq(c[0].lab,'+546','a day over stays over');
    const x=await pg.evaluate(()=>[...document.querySelectorAll('.wkread .wkrx')].map(e=>e.textContent));
    eq(x,['90 g left','+4 g over','87 g left']);
    await pg.evaluate("dashWkMode('consumed')");
  });
  await t('a tap on a column opens its day, and the readout follows',async()=>{
    await pg.click('.dwgrid .dwcol:nth-child(1)');await pg.waitForTimeout(150);
    eq(await v('foodDay()'),'2026-11-16');
    eq(await pg.evaluate(()=>document.querySelector('.wkread').classList.contains('moved')),true,'the readout slides to the new day');
    const x=await pg.evaluate(()=>[...document.querySelectorAll('.wkread .wkrx')].map(e=>e.textContent));
    eq(x,['+53 g over','+41 g over'],'Monday: fat 113 − 60, carbs 246 − 205');
    await pg.evaluate("pickDay(today())");
  });
  await t('a column keeps its name: the weekday, the figures as its description',async()=>{
    const r=await pg.evaluate(()=>{const b=document.querySelector('.dwgrid .dwcol');const d=document.getElementById(b.getAttribute('aria-describedby'));
      return[b.querySelector('.dwn').textContent,d?d.textContent:null,[...b.children].filter(e=>!e.hidden&&e.getAttribute('aria-hidden')!=='true').map(e=>e.className)]});
    eq(r,['Mon','Mon: 2,596 of 2,050 kcal',['dwn']]);
  });
  await t('one colour per macro: the week card and the day tiles use --mp / --mf / --mc',async()=>{
    const got=await pg.evaluate(()=>{
      const css=k=>{const e=document.createElement('i');e.style.background='var('+k+')';document.body.appendChild(e);const c=getComputedStyle(e).backgroundColor;e.remove();return c};
      const want={p:css('--mp'),f:css('--mf'),c:css('--mc')};
      const week=['p','f','c'].map(k=>getComputedStyle(document.querySelector('.wkrr.m-'+k+' .wkrn i')).backgroundColor===want[k]);
      const tiles=[...document.querySelectorAll('.mtile .mt-n i')].map(i=>getComputedStyle(i).backgroundColor);
      return{week,tiles,want:[want.p,want.f,want.c],distinct:new Set([want.p,want.f,want.c]).size}});
    eq(got.week,[true,true,true],'week readout dots');
    eq(got.tiles,got.want,'day tiles: protein, fat, carbs');
    eq(got.distinct,3,'three different colours');
  });
  await t('no page errors',async()=>{eq(P.errors,[])});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
