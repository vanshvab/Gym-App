/* OVERHUMAN — the body-weight icon (ui/icons.js `weight`) is a bathroom scale, not a balance.

   Ivan, 28 Dec, of the coach screen's «Вага й обміри»: «Що це за херня? Виправи». Asked whether the app's own
   weight icon, a courtroom balance (a beam on a post with two pans), should become the bathroom scale drawn
   for that screen, he answered «Іконки ок, підходять». The strokes below are copied by hand from that drawing
   (project files coach-screens-2026-12-28/icons.html): a rounded square body, a half-dial and its needle.
   The test reads the icon where it is drawn in the running app: the weight tile on Health.

     node test/weight-icon-scale.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n    '+e.message)}}

const SCALE={rect:{x:'3.5',y:'3.5',width:'17',height:'17',rx:'4.5'},paths:['M8 10.5a4 4 0 0 1 8 0z','m12 10.5 1.6-2.4']};
const BEAM='M4 5.5h16';   // the balance's beam, the icon he asked to replace

(async function(){
  const p=await boot({lang:'en',seed:'lifter'});
  if(!p){console.log('FAIL playwright is not installed\n0 passed, 1 failed');process.exit(1)}
  try{
    const r=await p.page.evaluate(function(){
      const b=document.createElement('div');b.innerHTML=icon('weight',24);const svg=b.querySelector('svg');
      const rc=svg.querySelector('rect');
      return{rect:rc&&{x:rc.getAttribute('x'),y:rc.getAttribute('y'),width:rc.getAttribute('width'),height:rc.getAttribute('height'),rx:rc.getAttribute('rx')},
        paths:[...svg.querySelectorAll('path')].map(x=>x.getAttribute('d')),fill:svg.getAttribute('fill'),w:svg.getAttribute('stroke-width')};
    });
    await t('the weight icon is the approved bathroom scale',async function(){
      if(JSON.stringify(r.rect)!==JSON.stringify(SCALE.rect))throw new Error('body '+JSON.stringify(r.rect));
      if(JSON.stringify(r.paths)!==JSON.stringify(SCALE.paths))throw new Error('strokes '+JSON.stringify(r.paths));
    });
    await t('the courtroom balance is gone',async function(){ if(r.paths.includes(BEAM))throw new Error('the beam is still drawn') });
    await t('it is a line icon like the rest: never filled, weight 2',async function(){ if(r.fill!=='none'||r.w!=='2')throw new Error('fill '+r.fill+', weight '+r.w) });
    await t('the app drew no page errors',async function(){ if(!p.clean())throw new Error(p.errors.join('\n')) });
  } finally { await p.browser.close(); p.srv.close() }
  console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})();
