/* OVERHUMAN — the year plan, as a person walks it (Ivan, 25 Dec, of the picture: «Дуже кайфово»): the way in from
   Strategy, a suggestion that changes nothing by itself, one period edited, a refusal that cannot be saved, the order,
   the light gym week, a period that begins and is asked about, the plan deleted. The data is test/year-plan-seed.js.
     node test/year-plan-screen.test.js                                                                     */
const {boot,must}=require('./probe.js'), S=require('./year-plan-seed.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-07T14:00:00+01:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('FAIL playwright is not installed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), wait=()=>P.settled();
  const run=async js=>{await ev(j=>{(0,eval)(j);render()},js);await wait()};
  const tap=async sel=>{must(await pg.$(sel),'nothing at '+sel);await P.tap(sel)};
  const press=async(box,txt)=>{const h=await pg.evaluateHandle(([b,x])=>[...document.querySelectorAll(b+' button')].find(e=>e.textContent.trim()===x),[box,txt]);must(h.asElement(),'no button '+txt+' in '+box);await h.asElement().click();await wait()};
  const type=async(id,v)=>{await ev(([i,v])=>{const e=document.querySelector(i);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},[id,v]);await wait()};
  const nav=()=>ev(()=>NAV.map(x=>x.screen)), text=s=>ev(s=>(document.querySelector(s)||{textContent:''}).textContent.replace(/\u00a0/g,' '),s);
  const body=()=>ev(()=>JSON.stringify([ST.food.phase,ST.food.goals]));
  const list=()=>ev(()=>(yearRec()||{list:[]}).list.map(p=>p.kind+' '+p.weeks));
  await run(S.FILL+";yearDrop();TAB='food';NAV=[{screen:'strategy',params:{}}]");

  await t('one row on Strategy opens it; the suggestion follows the cut that runs, and nothing is written',async()=>{
    is(await ev(()=>document.querySelectorAll('#view [onclick^="yearPlanOpen"]').length),1,'rows');
    const s=await ev(()=>JSON.stringify(ST));await tap('#view [onclick^="yearPlanOpen"]');is(await nav(),['strategy','yearplan']);
    is(await ev(()=>[...document.querySelectorAll('.yp-ph b')].map(b=>b.textContent)),['Cut','Maintenance','Bulk']);is(await ev(()=>JSON.stringify(ST)),s);
    is(await ev(()=>!!document.querySelector('.yp-ch')),false,'a chart before the plan is made');
  });
  await t('"Make the plan" starts it, and the phase and the calories stay as they were',async()=>{
    const b=await body();await press('.yp .k-bar','Make the plan');is(await list(),['cut 8','maintain 5','bulk 16']);is(await body(),b);
    ok(await ev(()=>!!yearOn()&&!!document.querySelector('.yp-ch')));is(await text('.yp-3 div:nth-child(1) small:last-child'),'week 2');
  });
  await t('a period opens on its own screen; Save shows after a change; 78 kg makes the cut 13 weeks',async()=>{
    await tap('.yp-p');is((await nav()).pop(),'yearper');const idle=()=>ev(()=>document.querySelector('.yp .k-bar .k-btn').classList.contains('k-idle'));is(await idle(),true);
    await press('#yps_by','To a weight');await type('#yp_goal','78');is(await idle(),false);
    ok(/84 → 78 kg by the plan/.test(await text('#ypres')),await text('#ypres'));await press('.yp .k-bar','Save');
    is(await nav(),['strategy','yearplan']);is(await list(),['cut 13','maintain 5','bulk 16']);is(await text('.yp-top h2').then(s=>s.slice(0,7)),'84 → 78');
  });
  await t('what is refused says why in one line and cannot be saved',async()=>{
    await tap('.yp-p');await type('#yp_goal','59');
    is(await text('#ypres'),'For your height a weight under 60.7 kg is already too low. End the cut at 60.7 kg or higher.');
    is(await ev(()=>document.querySelector('.yp .k-bar .k-btn').disabled),true);is((await list())[0],'cut 13');
    await type('#yp_goal','86');ok(/must be under 83\.\d kg/.test(await text('#ypres')),await text('#ypres'));
  });
  await t('what was typed is there after the page was hidden and opened again',async()=>{
    await type('#yp_goal','79');await ev(()=>window.dispatchEvent(new Event('pagehide')));await run("NAV=[{screen:'strategy',params:{}},{screen:'yearplan',params:{}}]");await tap('.yp-p');
    is(await ev(()=>document.querySelector('#yp_goal').value),'79');ok(/→ 79 kg/.test(await text('#ypres')),'the result is of the old number: '+await text('#ypres'));await tap('.k-back');
  });
  await t('the running period keeps its place in the order; maintenance and the bulk change places',async()=>{
    await tap('[onclick="yearMore()"]');await press('.sheet','Order and start');is((await nav()).pop(),'yearorder');
    is(await ev(()=>document.querySelectorAll('.yp-o:first-child button').length),0,'the running one can be moved');
    await tap('.yp-o:nth-child(3) button');is(await ev(()=>[...document.querySelectorAll('.yp-o b')].map(b=>b.textContent)),['Cut','Bulk','Maintenance']);
    await press('.yp .k-bar','Save');is(await list(),['cut 13','bulk 16','maintain 5']);
  });
  await t('the light gym week right before a start is a row of its own; without a start there is none',async()=>{
    const light=await ev(()=>{const c=yearCycles(yearOn()).find(m=>m.on&&m.light);return c&&c.light});
    must(light,'the plan of the fixture has no light week ahead');
    await run("ST.cal={};save()");is(await ev(()=>!!document.querySelector('.yp-fit')),false,'a card with nothing in it');is(await ev(()=>document.querySelectorAll('.yp-st').length),0);
    await run("calPut({date:addDays('"+light[1]+"',2),sport:'run',kind:'race',name:'Ten'})");
    ok(/Light gym week before the start: Ten/.test(await text('.yp-fit')),await text('.yp-fit'));ok(/The start falls in: Tenthe cut/.test(await text('.yp-fit')),await text('.yp-fit'));
  });
  await t('a period begins: it is asked on Food, "Not now" keeps the calories and leaves the button on the plan',async()=>{
    await run(S.PLAN()+";const y=ST.food.year;ST.food.year=Object.assign({},y,{list:[Object.assign({},y.list[1],{id:'q',a:y.from,b:y.list[1].a,w0:84,w1:78})].concat(y.list.slice(1))});save();TAB='food';NAV=[]");
    const b=await body();ok(/The plan now begins: Maintenance/.test(await text('.yp-due')),await text('.yp-due'));
    await press('.yp-due','Not now');is(await body(),b);is(await ev(()=>!!document.querySelector('.yp-due')),false,'asked twice');
    await run("go('yearplan')");ok(/Now running: Cut\. By the plan: Maintenance\./.test(await text('.yp-due')),await text('.yp-due'));
  });
  await t('"Switch" goes through the app’s own question; only its yes changes the phase, and the journal says so',async()=>{
    const b=await body();await press('.yp-due','Switch');ok(await ev(()=>!!document.querySelector('#goalcf')),'no question');is(await body(),b,'changed before the yes');
    const n=await ev(()=>ST.phlog.length);await tap('.sheet .btn.primary');is(await ev(()=>ST.food.phase.kind),'maintain');ok(await ev(()=>ST.phlog.length)>n);is(await ev(()=>!!document.querySelector('.yp-due')),false);
  });
  await t('the plan deleted: the phase stays, and the screen offers a suggestion again',async()=>{
    const b=await body();await tap('[onclick="yearMore()"]');await press('.sheet','Delete the plan');await press('.sheet','Delete');is(await body(),b);is(await ev(()=>ST.food.year.st),'off');ok(/A first draft/.test(await text('.yp-say')));
  });
  await t('no weigh-in: one line and the way to weigh, no invented figures',async()=>{
    await run("window.__b=ST.profile.bw;ST.profile.bw=[]");is(await ev(()=>[document.querySelectorAll('.yp-no').length,document.querySelectorAll('.yp-p,.yp-3,.yp-ch').length]),[1,0]);await run('ST.profile.bw=window.__b');
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
