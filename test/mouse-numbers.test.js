/* OVERHUMAN — four things a look over every page on a computer found (24 Dec): two of them a phone had too
     - a food opened with a mouse showed the phone's number pad over the whole width, and what was typed on the real
       keyboard went nowhere: 2 5 0 left the amount at 100;
     - Food: Strategy and back moved the strip of days two days on every time, until today was off it;
     - the faces of the people who liked a workout stood in a column (.fs of the first run had taken their class);
     - the first run said a day takes «≈ 73.2 min».

     node test/mouse-numbers.test.js
*/
const {boot,must}=require('./probe.js');
const L=require('./layout-lint.test.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('ok   '+n)}catch(e){fail++;console.log('FAIL '+n+'\n     '+String(e.message).split('\n')[0])}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
const RICE="openPortion({id:'t1',name:'Rice, cooked',src:'custom',per:{kcal:130,p:2.7,c:28,f:.3},units:[{n:'cup',g:158}]})";
const SCREENS=L.SCREENS.concat(L.CREW_SCREENS);

async function run(w,h,mouse){
  const P=await boot({lang:'en',seed:'lifter',clockRun:L.LINT_CLOCK,page:{viewport:{width:w,height:h},serviceWorkers:'block',reducedMotion:'reduce',...(mouse?{}:{isMobile:true,hasTouch:true})}});
  const pg=P.page;pg.setDefaultTimeout(5000);const ev=(f,a)=>pg.evaluate(f,a), wait=n=>pg.waitForTimeout(n||250), at=w+': ';
  const food=async()=>{await ev(()=>{if(SHEET)closeSheet();if(typeof padClose==='function')padClose();NAV=[];TAB='food';render();scrollTo(0,0)});await wait()};
  const val=()=>ev(()=>(document.getElementById('pf_q')||{}).value);
  const go=async id=>{const s=SCREENS.find(x=>x.id===id);must(s,'no screen '+id);await ev(a=>{eval(a[0]);eval(a[1]);render()},[L.CREW_OFF,s.go]);await wait(400)};

  /* where the open day stands in the strip: its middle against the strip's, in days */
  const off=()=>ev(()=>{const s=document.getElementById('daystrip'),o=s.querySelector('.on'),a=s.getBoundingClientRect(),b=o.getBoundingClientRect();
    return Math.round(((b.left+b.right)-(a.left+a.right))/2/b.width)});
  await t(at+'Strategy and back leaves the strip of days where it was, however many times',async()=>{
    await food();eq(await off(),0,'today is in the middle at first');
    const tap=i=>ev(i=>document.querySelectorAll('#barSeg .k-segrow>button')[i].click(),i);
    for(let n=1;n<=3;n++){
      await tap(1);await wait();eq(await ev(()=>!!document.getElementById('daystrip')),false,'Strategy has no strip');
      await tap(0);await wait();eq(await off(),0,'days off the middle after going there and back '+n+' times');
    }
  });

  if(mouse){
    await t(at+'a food opens with the cursor in its amount: 2 5 0 on the keyboard is 250, no pad over the page',async()=>{
      await food();await ev(RICE);await wait(400);
      eq(await val(),'100','what it opens with');
      eq(await ev(()=>({pad:!!document.getElementById('kpad'),focus:document.activeElement.id,sel:document.activeElement.value===String(getSelection())||
        document.activeElement.selectionEnd-document.activeElement.selectionStart===3})),{pad:false,focus:'pf_q',sel:true});
      await pg.keyboard.type('250');eq(await val(),'250');
      await pg.keyboard.press('Backspace');eq(await val(),'25','the last figure taken back');
    });
    await t(at+'a click inside the number puts the cursor there and does not pick the whole number again',async()=>{
      await ev(()=>{const e=document.getElementById('pf_q');e.value='1234';e.dispatchEvent(new Event('input',{bubbles:true}))});await wait(500);
      await pg.click('#pf_q');await ev(()=>document.getElementById('pf_q').setSelectionRange(1,1));
      await pg.keyboard.type('5');eq(await val(),'15234');
    });
    await t(at+'the unit chosen, the cursor is back in the amount',async()=>{
      await food();await ev(RICE);await wait(400);
      await pg.click('#pf_ub');await wait(300);
      const rows=await pg.$$('#scrim .pfwrow');must(rows.length>1,'the food has one unit only: nothing to choose');
      await rows[1].click();await wait(400);
      eq(await ev(()=>({sheet:!!document.getElementById('scrim'),focus:document.activeElement.id})),{sheet:false,focus:'pf_q'});
      await pg.keyboard.type('3');eq(await val(),'3');
    });
    await t(at+'Enter adds what was typed',async()=>{
      await food();await ev(()=>{ST.food.log=[]});await ev(RICE);await wait(400);
      await pg.keyboard.type('250');await pg.keyboard.press('Enter');await wait(400);
      eq(await ev(()=>ST.food.log.map(x=>[x.name,x.g])),[['Rice, cooked',250]]);
    });
  }else await t(at+'a finger still gets the pad, and no system keyboard',async()=>{
    await food();await ev(RICE);await wait(400);
    eq(await ev(()=>({pad:document.getElementById('kpad').offsetHeight>100,focus:document.activeElement.id})),{pad:true,focus:''});
    for(const k of '250')await pg.tap('#kpad [data-k="'+k+'"]');
    eq(await val(),'250');
  });

  await t(at+'the faces of those who liked a workout stand side by side, each over the next by 10 px',async()=>{
    await go('post');
    const r=await ev(()=>[...document.querySelectorAll('.pd-likes .fava')].map(e=>{const b=e.getBoundingClientRect();return[Math.round(b.left),Math.round(b.top)]}));
    must(r.length>1,'fewer than two faces: nothing to compare');
    eq(r.map(x=>x[1]-r[0][1]),r.map(()=>0),'one line');
    eq(r.map(x=>x[0]-r[0][0]),r.map((x,i)=>i*18),'28 px each, 10 of them over the next');
  });
  await t(at+'the first run counts a day in whole minutes',async()=>{
    await go('fr-start');
    const r=await ev(()=>document.getElementById('view').textContent.match(/≈ ?[\d.,]+/g));
    must(r&&r.length,'no minutes on the first screen');
    eq(r.filter(x=>/[.,]/.test(x)),[]);
  });
  await t(at+'no page errors',async()=>eq(P.errors,[]));
  await P.close();
}
(async()=>{
  await Promise.all([run(1440,900,true),run(390,844,false)]);
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
