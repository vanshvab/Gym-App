/* Two zones: the pair, the refusal of a third, a pair that does not fit on three days; and the larger chevron. */
let chromium;try{({chromium}=require('playwright'))}catch(e){({chromium}=require('/opt/npm-tools/node_modules/playwright'))}
const path=require('path');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
 const run=async(th,dec,name)=>{
  const c=await b.newContext({viewport:{width:390,height:2400},deviceScaleFactor:2,isMobile:true,hasTouch:true,colorScheme:th,locale:'uk-UA'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.goto('file://'+path.join(__dirname,'index.html'));const tap=s=>p.click(s,{force:true});
  await tap('[data-act=start]');await tap('[data-act=sport][data-v=strength]');await tap('[data-act=next]');
  if(name==='pair'){await p.setViewportSize({width:390,height:844});await p.waitForTimeout(150);await p.screenshot({path:'shots/g-'+th+'-goal-closed.png'});await tap('[data-act=grp]');await p.waitForTimeout(300);await p.screenshot({path:'shots/g-'+th+'-goal-open.png'});await p.setViewportSize({width:390,height:2400})}
  else await tap('[data-act=grp]');
  await tap('.subs [data-act=goal][data-v=muscle]');await tap('[data-act=lvS][data-v=mid]');await tap('[data-act=next]');
  await tap('[data-act=place][data-v=big]');
  if(name==='pair'){await p.setViewportSize({width:390,height:844});await p.waitForTimeout(150);await p.screenshot({path:'shots/g-'+th+'-place.png'});await p.setViewportSize({width:390,height:2400})}
  await tap('[data-act=next]');
  for(let i=0;i<dec;i++)await tap('[data-act=ndec][data-v=strength]');
  await tap('[data-act=next]');await tap('[data-act=next]');
  const card=async n=>{await p.waitForTimeout(150);const el=await p.evaluateHandle(()=>[...document.querySelectorAll('.card')].find(c=>c.querySelector('.fx')));await el.asElement().screenshot({path:'shots/g-'+th+'-'+n+'.png'})};
  const st=()=>p.evaluate(()=>{const c=[...document.querySelectorAll('.card')].find(c=>c.querySelector('.fx'));const r=c.getBoundingClientRect();return{t:c.querySelector('h2').textContent,on:[...c.querySelectorAll('.fx [aria-pressed=true]')].map(e=>e.textContent).join(','),dim:[...c.querySelectorAll('.fx [aria-disabled=true]')].map(e=>e.textContent).join(','),why:(c.querySelector('p.w[role=status]')||{}).textContent||'',over:[...c.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>r.right+0.5).length}});
  if(name==='pair'){
   await tap('[data-act=focus][data-v=chest]');await tap('[data-act=focus][data-v=back]');console.log(th,JSON.stringify(await st()));await card('pair');
   await tap('[data-act=focus][data-v=back]');await tap('[data-act=focus][data-v=arms]');console.log(th,'chest+arms →',JSON.stringify(await st()));await card('apart');await tap('[data-act=focus][data-v=back]');
   await tap('[data-act=focus][data-v=legs]');console.log(th,JSON.stringify(await st()));await card('third');
   await tap('[data-act=focus][data-v=chest]');console.log(th,'chest off →',JSON.stringify(await st()));
   await tap('[data-act=focus][data-v=""]');console.log(th,'none →',JSON.stringify(await st()));
  }else{
   await tap('[data-act=focus][data-v=back]');console.log(th,name,JSON.stringify(await st()));
   await tap('[data-act=focus][data-v=delts]');console.log(th,name,JSON.stringify(await st()));await card(name);
   await tap('[data-act=focus][data-v=arms]');console.log(th,name,JSON.stringify(await st()));
  }
  console.log('  errors',errs.slice(0,3));await c.close()};
 await run('dark',0,'pair');await run('light',0,'pair');await run('dark',1,'three-days');await run('dark',2,'two-days');
 await b.close()})().catch(e=>{console.error(String(e.stack||e).slice(0,900));process.exit(1)});
