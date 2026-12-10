const {chromium}=require('/opt/npm-tools/node_modules/playwright/index.js');const path=require('path'),fs=require('fs');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
 fs.mkdirSync('shots',{recursive:true});
 for(const th of ['dark','light']){
  const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,colorScheme:th});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.goto('file://'+path.join(__dirname,'index.html'));let n=0;const shot=async name=>{await p.waitForTimeout(120);await p.screenshot({path:'shots/'+th+'-'+String(++n).padStart(2,'0')+'-'+name+'.png'})};
  const tap=async sel=>{await p.click(sel)};
  await shot('welcome');await tap('[data-act=start]');
  await tap('[data-act=sport][data-v=run]');await tap('[data-act=sport][data-v=strength]');await shot('sports');await tap('[data-act=next]');
  await shot('goal');await tap('[data-act=goal][data-v=perform]');
  await tap('[data-act=lvE][data-v=mid]');await tap('[data-act=lvS][data-v=new]');await shot('level');await tap('[data-act=next]');
  await tap('[data-act=ev][data-v=yes]');await tap('[data-act=evk][data-v=half]');await p.fill('#evd','2027-04-18');await p.dispatchEvent('#evd','change');await shot('event');await tap('[data-act=next]');
  await tap('[data-act=place][data-v=gym]');await tap('[data-act=no][data-v=smith]');await shot('place');await tap('[data-act=next]');
  await tap('[data-act=days][data-v="5"]');await tap('[data-act=min][data-v="60"]');await shot('sched');await tap('[data-act=next]');
  await tap('[data-act=sex][data-v=f]');await p.fill('#bd','1993-06-30');await p.dispatchEvent('#bd','change');await p.fill('#ht','168');await p.dispatchEvent('#ht','change');await p.fill('#wt','58');await p.dispatchEvent('#wt','change');await shot('body');await tap('[data-act=next]');
  await shot('plan');const h=await p.evaluate(()=>{const e=document.querySelector('.body');return e.scrollHeight-e.clientHeight});
  await p.setViewportSize({width:390,height:844+h+10});await shot('plan-full');await p.setViewportSize({width:390,height:844});
  await tap('[data-act=save]');await shot('save');await tap('[data-act=done]');await shot('done');
  if(th==='dark'){await tap('[data-act=people]');await shot('people');
   for(const i of [2,7,6,13]){await p.click('[data-act=person][data-v="'+i+'"]');const hh=await p.evaluate(()=>{const e=document.querySelector('.body');return e.scrollHeight-e.clientHeight});
    await p.setViewportSize({width:390,height:844+hh+10});await shot('person-'+i);await p.setViewportSize({width:390,height:844});await p.evaluate(()=>{});await p.click('[data-act=back]');
    /* back from a person's plan walks their questions; return to the list for the next one */
    await p.evaluate(()=>{localStorage.clear()});await p.reload();await p.click('[data-act=people]')}}
  console.log(th,'shots',n,'errors',errs.slice(0,3));await c.close()}
 await b.close()})().catch(e=>{console.error(String(e.stack||e).slice(0,700));process.exit(1)});
