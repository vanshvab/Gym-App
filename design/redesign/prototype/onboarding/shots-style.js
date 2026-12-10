/* The strength goal and the mobility block. */
let chromium;try{({chromium}=require('playwright'))}catch(e){({chromium}=require('/opt/npm-tools/node_modules/playwright'))}
const path=require('path');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
  const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,colorScheme:'dark',locale:'uk-UA'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.goto('file://'+path.join(__dirname,'index.html'));const tap=s=>p.click(s,{force:true});
  await tap('[data-act=start]');await tap('[data-act=sport][data-v=strength]');await tap('[data-act=sport][data-v=run]');await tap('[data-act=next]');
  await p.waitForTimeout(200);await p.screenshot({path:'shots/s-goal.png'});
  await tap('[data-act=goal][data-v=strong]');await tap('[data-act=lvS][data-v=mid]');await tap('[data-act=lvE][data-v=mid]');await tap('[data-act=next]');
  await tap('[data-act=place][data-v=big]');await tap('[data-act=next]');await tap('[data-act=next]');await tap('[data-act=next]');
  await p.setViewportSize({width:390,height:2000});await tap('[data-act=mob][data-v=hips]');await tap('[data-act=mob][data-v=ankles]');await p.waitForTimeout(200);
  const card=await p.evaluateHandle(()=>[...document.querySelectorAll('.card')].find(c=>c.querySelector('[data-act=mob]')));
  console.log(await p.evaluate(()=>{const c=[...document.querySelectorAll('.card')].find(c=>c.querySelector('[data-act=mob]'));const r=c.getBoundingClientRect();return{t:c.querySelector('h2').textContent,focus:!!c.querySelector('[data-act=focus]'),mob:[...c.querySelectorAll('[data-act=mob][aria-pressed=true]')].map(e=>e.textContent).join(),over:[...c.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>r.right+0.5).length}}),'errors',errs.slice(0,2));
  await card.asElement().screenshot({path:'shots/s-plan.png'});
  await b.close()})().catch(e=>{console.error(String(e.stack||e).slice(0,700));process.exit(1)});
