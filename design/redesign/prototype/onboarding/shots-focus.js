/* The emphasis question on the plan: none, one zone, two-muscle zone, two days (the warning), the info sheet. */
let chromium;try{({chromium}=require('playwright'))}catch(e){({chromium}=require('/opt/npm-tools/node_modules/playwright'))}
const path=require('path'),fs=require('fs');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});fs.mkdirSync('shots',{recursive:true});
 for(const th of ['dark','light']){
  const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,colorScheme:th,locale:'uk-UA'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.goto('file://'+path.join(__dirname,'index.html'));
  const tap=s=>p.click(s);
  const card=async name=>{await p.waitForTimeout(150);const el=await p.evaluateHandle(()=>[...document.querySelectorAll('.card')].find(c=>c.querySelector('.fx')));
    await el.asElement().scrollIntoViewIfNeeded();await p.waitForTimeout(80);await el.asElement().screenshot({path:'shots/f-'+th+'-'+name+'.png'})};
  await tap('[data-act=start]');await tap('[data-act=sport][data-v=strength]');await tap('[data-act=next]');
  await tap('[data-act=grp]');await tap('.subs [data-act=goal][data-v=muscle]');
  await tap('[data-act=lvS][data-v=mid]');await tap('[data-act=next]');
  await tap('[data-act=place][data-v=big]');await tap('[data-act=next]');
  const n=await p.evaluate(()=>{const e=document.querySelector('[data-act=ninc][data-v=strength]');return e?e.parentElement.textContent:''});
  await tap('[data-act=next]');await tap('[data-act=next]');
  const title=()=>p.evaluate(()=>{const c=[...document.querySelectorAll('.card')].find(c=>c.querySelector('.fx'));return c?c.querySelector('h2').textContent:'NO CARD'});
  console.log(th,'week stepper:',n.trim().slice(0,30),'| title:',await title());
  await card('1-none');
  await tap('[data-act=focus][data-v=chest]');console.log('  ',await title());await card('2-chest');
  await tap('[data-act=focus][data-v=arms]');console.log('  ',await title());await card('3-arms');
  await tap('[data-act=note][data-v=focus]');await p.waitForTimeout(250);await p.screenshot({path:'shots/f-'+th+'-4-info.png'});await tap('[data-act=close]');
  await tap('[data-act=focus][data-v=""]');console.log('  ',await title());
  /* widths: nothing wider than the card, every chip at least 44 high */
  const m=await p.evaluate(()=>{const c=[...document.querySelectorAll('.card')].find(c=>c.querySelector('.fx'));const r=c.getBoundingClientRect();
    return{over:[...c.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>r.right+0.5).length,minH:Math.min(...[...c.querySelectorAll('.fx button')].map(e=>e.getBoundingClientRect().height)),sx:document.documentElement.scrollWidth-innerWidth}});
  console.log('  ',JSON.stringify(m),'errors',errs.slice(0,3));
  await p.screenshot({path:'shots/f-'+th+'-5-plan.png'});
  await c.close()}
 /* 320-wide (SE) check of the chips */
 const c=await b.newContext({viewport:{width:320,height:1900},deviceScaleFactor:2,isMobile:true,hasTouch:true,colorScheme:'dark',locale:'uk-UA'});const p=await c.newPage();
 await p.goto('file://'+path.join(__dirname,'index.html'));const tap=s=>p.click(s);
 await tap('[data-act=start]');await tap('[data-act=sport][data-v=strength]');await tap('[data-act=next]');await tap('[data-act=grp]');await tap('.subs [data-act=goal][data-v=muscle]');
 await tap('[data-act=lvS][data-v=mid]');await tap('[data-act=next]');await tap('[data-act=place][data-v=big]');await tap('[data-act=next]');
 await tap('[data-act=ndec][data-v=strength]');await tap('[data-act=ndec][data-v=strength]');await tap('[data-act=next]');await tap('[data-act=next]');
 await tap('[data-act=focus][data-v=delts]');await p.waitForTimeout(150);
 const el=await p.evaluateHandle(()=>[...document.querySelectorAll('.card')].find(c=>c.querySelector('.fx')));await el.asElement().scrollIntoViewIfNeeded();
 await el.asElement().screenshot({path:'shots/f-se-delts-fewdays.png'});
 console.log('SE',await p.evaluate(()=>{const c=[...document.querySelectorAll('.card')].find(c=>c.querySelector('.fx'));const r=c.getBoundingClientRect();return{title:c.querySelector('h2').textContent,over:[...c.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>r.right+0.5).length,sx:document.documentElement.scrollWidth-innerWidth}}));
 await b.close()})().catch(e=>{console.error(String(e.stack||e).slice(0,900));process.exit(1)});
