/* OVERHUMAN — a switch that does not fit slides, and the chosen name is never cut

   Ivan, 24 Dec, the step «Cool-down · 5 min» of a run: four names were squeezed into one row and the last lay on the
   edge of its pill. «Якщо є обмеження в розмірах і воно все починає ліпитися один до одного, ти робиш слайдером все».

   The step is a screen of its own since the builder of 25 Dec; before that it was a sheet. On three iPhones, a run's step:
     1. the kinds of a step stand two by two since 31 Dec (Ivan's yes to the picture: a strip hid «Warm-up»): all four whole,
        each name with 12 px of air, the chosen one marked, and a tap chooses another;
   and the weeks of a new workout, a strip that does not fit:
     2. every name keeps at least 12 px of air inside its own pill;
     3. the chosen «12 weeks» is whole, not cut by the row's edge, and a tap on another and back leaves it whole.

     node test/switch-in-sheet.test.js                                        */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const ok=(c,what,got)=>{if(c){pass++;console.log('PASS '+what)}else{fail++;console.log('FAIL '+what+' — '+JSON.stringify(got))}};
const look=p=>p.evaluate(()=>{const s=document.querySelector('#seg-caladdrep'),v=s.getBoundingClientRect(),on=s.querySelector('[aria-selected="true"]'),r=on.getBoundingClientRect();
  return{name:on.textContent.trim(),left:r.left-v.left,right:v.right-r.right,x:s.scrollLeft,
    air:Math.min(...[...s.querySelectorAll('.k-segrow>button')].map(b=>{const a=b.getBoundingClientRect(),c=b.querySelector('.k-slb').getBoundingClientRect();return Math.min(c.left-a.left,a.right-c.right)}))}});
const tap=(p,name)=>p.evaluate(n=>[...document.querySelectorAll('#seg-caladdrep .k-segrow>button')].find(b=>b.textContent.trim()===n).click(),name);
(async()=>{
  await Promise.all([[320,568],[390,844],[430,932]].map(async([width,height])=>{
    const P=await boot({lang:'en',seed:'lifter',page:{viewport:{width,height},isMobile:true,hasTouch:true}});
    if(!P){ok(false,width+': no browser');return}
    const p=P.page, whole=o=>o.left>=-0.5&&o.right>=-0.5;
    await p.evaluate(()=>{TAB='train';NAV=[];render();go('calEdit',{sport:'run'})});
    await p.waitForFunction(()=>SB&&SB.steps&&SB.steps.length>2);
    await p.evaluate(()=>{sbStep(safeId(SB.steps[SB.steps.length-1].id));sbMoreOn()});
    await p.waitForSelector('#seg-sb_kind');await p.waitForTimeout(600);
    const kd=()=>p.evaluate(()=>{const v=document.querySelector('#seg-sb_kind').getBoundingClientRect(),B=[...document.querySelectorAll('#seg-sb_kind button')];
      return{names:B.map(b=>b.textContent),on:B.filter(b=>b.getAttribute('aria-selected')==='true').map(b=>b.textContent).join(),
        air:Math.min(...B.map(b=>{const r=document.createRange();r.selectNodeContents(b);const c=r.getBoundingClientRect(),a=b.getBoundingClientRect();return Math.min(c.left-a.left,a.right-c.right,a.left-v.left+12,v.right-a.right+12)}))}});
    let o=await kd();
    ok(o.names.join()==='Warm-up,Work,Recovery,Cool-down'&&o.on==='Cool-down'&&o.air>=12,width+': all four kinds are whole, the step\'s own is marked',o);
    await p.evaluate(()=>document.querySelector('#seg-sb_kind button').click());await p.waitForTimeout(200);o=await kd();
    ok(o.on==='Warm-up',width+': a tap chooses another kind',o);
    await p.evaluate(()=>{NAV=[];render();go('calAdd',{sport:'run',rep:12})});await p.waitForTimeout(700);
    o=await look(p);
    ok(o.air>=12,width+': every name has air inside its pill',o);
    ok(o.name==='12 weeks'&&whole(o),width+': the strip opens with the chosen name whole',o);
    await tap(p,'8 weeks');await p.waitForTimeout(300);await tap(p,'12 weeks');await p.waitForTimeout(900);o=await look(p);
    ok(o.name==='12 weeks'&&whole(o),width+': chosen by a tap, the last name is whole',o);
    await P.browser.close();
  }));
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message+'\n'+pass+' passed, 1 failed');process.exit(1)});
