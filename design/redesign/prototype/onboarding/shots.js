/* Clicks through the built page and takes the screens.  node shots.js  (after python3 build.py) */
let chromium;try{({chromium}=require('playwright'))}catch(e){({chromium}=require('/opt/npm-tools/node_modules/playwright'))}
const path=require('path'),fs=require('fs');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
 fs.mkdirSync('shots',{recursive:true});
 for(const th of ['dark','light']){
  const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,colorScheme:th,locale:'uk-UA'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.goto('file://'+path.join(__dirname,'index.html'));let n=0;
  const shot=async(name,full)=>{await p.waitForTimeout(120);if(full){const h=await p.evaluate(()=>{const e=document.querySelector('.body');return e.scrollHeight-e.clientHeight});await p.setViewportSize({width:390,height:844+Math.max(0,h)+10});await p.waitForTimeout(80)}
    await p.screenshot({path:'shots/'+th+'-'+String(++n).padStart(2,'0')+'-'+name+'.png'});if(full)await p.setViewportSize({width:390,height:844})};
  const tap=sel=>p.click(sel);
  await shot('welcome');await tap('[data-act=start]');
  await tap('[data-act=sport][data-v=strength]');await tap('[data-act=sport][data-v=swim]');await tap('[data-act=sport][data-v=bike]');await shot('sports');await tap('[data-act=next]');
  await shot('goal');await tap('[data-act=grp]');await shot('goal-body');
  await tap('[data-act=info][data-v=recomp]');await shot('goal-info');await tap('[data-act=close]');
  await tap('.subs [data-act=goal][data-v=muscle]');
  await tap('[data-act=lvS][data-v=adv]');await tap('[data-act=lvE][data-v=mid]');await shot('level');await tap('[data-act=next]');
  await tap('[data-act=place][data-v=small]');await shot('place',true);
  await p.click('details[data-g=legs] summary');await tap('[data-act=st][data-v=hack]');await shot('place-legs',true);await tap('[data-act=next]');
  await shot('week',true);
  await tap('[data-act=ninc][data-v=swim]');await tap('[data-act=ninc][data-v=swim]');await tap('[data-act=perday][data-v="2"]');await shot('week-2',true);await tap('[data-act=next]');
  await tap('[data-act=sex][data-v=m]');await p.fill('#bd','1992-07-21');await p.dispatchEvent('#bd','change');await p.fill('#ht','183');await p.dispatchEvent('#ht','change');await p.fill('#wt','84');await p.dispatchEvent('#wt','change');await shot('body');await tap('[data-act=next]');
  await shot('plan',true);
  if(th==='dark'){for(const i of [9,7,3,12,5]){await p.evaluate(()=>localStorage.clear());await p.reload();await p.click('[data-act=people]');await p.click('[data-act=person][data-v="'+i+'"]');await shot('person-'+i,true)}}
  console.log(th,'shots',n,'errors',errs.slice(0,3));await c.close()}
 await b.close()})().catch(e=>{console.error(String(e.stack||e).slice(0,900));process.exit(1)});
