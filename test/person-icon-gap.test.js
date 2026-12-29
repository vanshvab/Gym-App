/* OVERHUMAN — the person icons (ui/icons.js): the head stands clear of the shoulders.

   Ivan, 28 Dec, of the profile icon: «іконка профіля дуже хірово, треба переробити». At weight 2 the head
   ring of `me` (Settings › Account) and of `userPlus` (Add friend, top of More) ran into the shoulder arc:
   head bottom 12.1, shoulders top 12.7, so the two 2-px strokes overlapped. He approved the redraw with a clear
   gap («Ставимо обидва», 28 Dec). The gap is measured on the drawn SVG in the running app (getBBox), not
   read off the path strings: between the outer edge of the head stroke and the outer edge of the shoulder
   stroke there must be at least 1 unit of the 24-unit grid.

     node test/person-icon-gap.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n    '+e.message)}}

(async function(){
  const p=await boot({lang:'en',seed:'lifter'});
  if(!p){console.log('FAIL playwright is not installed\n0 passed, 1 failed');process.exit(1)}
  try{
    for(const name of ['me','userPlus'])
    await t('the '+name+' icon: the head does not touch the shoulders',async function(){
      const r=await p.page.evaluate(function(n){
        const box=document.createElement('div');box.innerHTML=icon(n,96);document.body.appendChild(box);
        const svg=box.querySelector('svg'), c=svg.querySelector('circle'), body=svg.querySelector('path');
        const w=+svg.getAttribute('stroke-width'), cb=c.getBBox(), pb=body.getBBox();
        box.remove();
        return{headBottom:cb.y+cb.height, bodyTop:pb.y, w:w};
      },name);
      const gap=r.bodyTop-r.headBottom-r.w;   // each stroke spreads w/2 outward
      if(!(gap>=1))throw new Error('clear gap '+gap.toFixed(2)+' (head bottom '+r.headBottom+', shoulders top '+r.bodyTop+', weight '+r.w+'), want ≥ 1');
    });
    await t('the app drew no page errors',async function(){ if(!p.clean())throw new Error(p.errors.join('\n')) });
  } finally { await p.browser.close(); p.srv.close() }
  console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})();
