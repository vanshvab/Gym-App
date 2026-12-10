/* The program card after "too much text": strength, growth without emphasis, growth with one zone; the style (i). */
let chromium;try{({chromium}=require('playwright'))}catch(e){({chromium}=require('/opt/npm-tools/node_modules/playwright'))}
const path=require('path');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
 for(const [w,th] of [[390,'dark'],[390,'light'],[320,'dark']]){
  for(const goal of ['strong','muscle']){
   const c=await b.newContext({viewport:{width:w,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,colorScheme:th,locale:'uk-UA'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
   await p.goto('file://'+path.join(__dirname,'index.html'));const tap=s=>p.click(s,{force:true});
   await tap('[data-act=start]');await tap('[data-act=sport][data-v=strength]');await tap('[data-act=next]');
   await tap('[data-act=goal][data-v='+goal+']');await tap('[data-act=lvS][data-v=mid]');await tap('[data-act=next]');
   await tap('[data-act=place][data-v=big]');await tap('[data-act=next]');await tap('[data-act=next]');await tap('[data-act=next]');
   await p.setViewportSize({width:w,height:2400});await p.waitForTimeout(200);
   const find=()=>p.evaluateHandle(()=>[...document.querySelectorAll('.card')].find(c=>c.querySelector('[data-act=mob]')));
   const meas=()=>p.evaluate(()=>{const c=[...document.querySelectorAll('.card')].find(c=>c.querySelector('[data-act=mob]'));const r=c.getBoundingClientRect();
     return{t:c.querySelector('h2').textContent,h:Math.round(r.height),words:c.innerText.split(/\s+/).length,over:[...c.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>r.right+0.5||e.scrollWidth>e.clientWidth+1).length,
       small:[...c.querySelectorAll('button,[role=button]')].filter(e=>{const q=e.getBoundingClientRect();return q.height<40||q.width<40}).length}});
   const tag=goal+'-'+w+'-'+th;
   await (await find()).asElement().screenshot({path:'shots/card-'+tag+'.png'});console.log(tag,JSON.stringify(await meas()),'errors',errs.length);
   if(goal==='muscle'){await tap('[data-act=focus][data-v=chest]');await p.waitForTimeout(150);await (await find()).asElement().screenshot({path:'shots/card-'+tag+'-chest.png'});console.log(tag,'chest',JSON.stringify(await meas()))}
   if(w===390&&th==='dark'){await p.setViewportSize({width:w,height:844});await tap('[data-act=note][data-v=style]');await p.waitForTimeout(200);await p.screenshot({path:'shots/card-'+tag+'-info.png'})}
   await c.close()}}
 await b.close()})().catch(e=>{console.error(String(e.stack||e).slice(0,700));process.exit(1)});
