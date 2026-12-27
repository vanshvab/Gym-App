/* OVERHUMAN — a switch that does not fit slides, and the chosen name is never cut

   Ivan, 24 Dec, the step «Cool-down · 5 min» of a run: four names were squeezed into one row and the last lay on the
   edge of its pill. «Якщо є обмеження в розмірах і воно все починає ліпитися один до одного, ти робиш слайдером все».

   The step is a screen of its own since the builder of 25 Dec; before that it was a sheet. On three iPhones, a run's step:
     1. every name keeps at least 12 px of air inside its own pill;
     2. the screen opened on its last step shows the chosen «Cool-down» whole, not cut by the row's edge;
     3. a tap on another name and back leaves the chosen one whole, and the row does not start again from its beginning.

     node test/switch-in-sheet.test.js                                        */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const ok=(c,what,got)=>{if(c){pass++;console.log('PASS '+what)}else{fail++;console.log('FAIL '+what+' — '+JSON.stringify(got))}};
const look=p=>p.evaluate(()=>{const s=document.querySelector('#seg-sbkind'),v=s.getBoundingClientRect(),on=s.querySelector('[aria-selected="true"]'),r=on.getBoundingClientRect();
  return{name:on.textContent.trim(),left:r.left-v.left,right:v.right-r.right,x:s.scrollLeft,
    air:Math.min(...[...s.querySelectorAll('.k-segrow>button')].map(b=>{const a=b.getBoundingClientRect(),c=b.querySelector('.k-slb').getBoundingClientRect();return Math.min(c.left-a.left,a.right-c.right)}))}});
const tap=(p,name)=>p.evaluate(n=>[...document.querySelectorAll('#seg-sbkind .k-segrow>button')].find(b=>b.textContent.trim()===n).click(),name);
(async()=>{
  await Promise.all([[320,568],[390,844],[430,932]].map(async([width,height])=>{
    const P=await boot({lang:'en',seed:'lifter',page:{viewport:{width,height},isMobile:true,hasTouch:true}});
    if(!P){ok(false,width+': no browser');return}
    const p=P.page, whole=o=>o.left>=-0.5&&o.right>=-0.5;
    await p.evaluate(()=>{TAB='train';NAV=[];render();go('calEdit',{sport:'run'})});
    await p.waitForFunction(()=>SB&&SB.steps&&SB.steps.length>2);
    await p.evaluate(()=>{sbStep(safeId(SB.steps[SB.steps.length-1].id));sbMoreOn()});
    await p.waitForSelector('#seg-sbkind');await p.waitForTimeout(600);
    let o=await look(p);
    ok(o.air>=12,width+': every name has air inside its pill',o);
    ok(o.name==='Cool-down'&&whole(o),width+': the step opens with the chosen name whole',o);
    const was=o.x;
    await tap(p,'Recovery');await p.waitForTimeout(60);const mid=await look(p);
    ok(mid.name==='Recovery'&&(was===0||mid.x>0),width+': the row does not start again from its beginning',{was,mid});
    await tap(p,'Cool-down');await p.waitForTimeout(900);o=await look(p);
    ok(o.name==='Cool-down'&&whole(o),width+': chosen by a tap, the last name is whole',o);
    await P.browser.close();
  }));
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message+'\n'+pass+' passed, 1 failed');process.exit(1)});
