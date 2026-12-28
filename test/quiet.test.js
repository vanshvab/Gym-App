/* test/quiet.js is what the sweeps wait with in place of a fixed time. What it promises, on a real page:
   everything due within the time has happened when it returns, in the order it would have happened;
   nothing due later was touched; and a page that never rests gets the whole time. */
const {chromium}=require('playwright');
const Q=require('./quiet.js');
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m||'not ok')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+JSON.stringify(a)+' is not '+JSON.stringify(b))}
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
(async function(){
  const b=await chromium.launch(),p=await b.newPage();
  const fresh=async function(watch){
    await p.goto('about:blank');await p.setContent('<style>#a{width:10px;height:10px;transition:width 300ms linear}</style><div id="a"></div>');
    await p.evaluate(()=>{window.LOG=[]});if(watch!==false)await Q.watch(p)};
  const took=async function(f){const t0=Date.now();const r=await f();return{r,ms:Date.now()-t0}};

  await t('a timer due within the time has run when it returns, long before the time is up',async function(){
    await fresh();await p.evaluate(()=>{setTimeout(()=>LOG.push('guard'),900)});
    const v=await took(()=>Q.quiet(p,1000));
    is(await p.evaluate(()=>LOG),['guard']);is(v.r,'quiet');ok(v.ms<600,'it waited '+v.ms+' ms for a timer it could run at once');
  });
  await t('timers run in the order they were due, and so does what they set in turn',async function(){
    await fresh();await p.evaluate(()=>{setTimeout(()=>LOG.push('c'),600);setTimeout(()=>{LOG.push('a');setTimeout(()=>LOG.push('b'),200)},100);setTimeout(()=>LOG.push('a2'),100)});
    await Q.quiet(p,1000);
    is(await p.evaluate(()=>LOG),['a','a2','b','c']);
  });
  await t('a timer due after the time is left alone, and still runs when it is due',async function(){
    await fresh();await p.evaluate(()=>{setTimeout(()=>LOG.push('late'),1500);setTimeout(()=>LOG.push('soon'),300)});
    is(await Q.quiet(p,900),'quiet');
    is(await p.evaluate(()=>LOG),['soon'],'only what was due in 900 ms');
    await p.waitForTimeout(1700);
    is(await p.evaluate(()=>LOG),['soon','late'],'the late one was not lost');
  });
  await t('a timer set by one run early, due after the time, is left alone too',async function(){
    await fresh();await p.evaluate(()=>{setTimeout(()=>{LOG.push('first');setTimeout(()=>LOG.push('second'),800)},400)});
    await Q.quiet(p,900);
    is(await p.evaluate(()=>LOG),['first'],'400 + 800 is past 900');
  });
  await t('a cancelled timer does not run',async function(){
    await fresh();await p.evaluate(()=>{const id=setTimeout(()=>LOG.push('gone'),300);clearTimeout(id);setTimeout(()=>LOG.push('kept'),300)});
    await Q.quiet(p,900);
    is(await p.evaluate(()=>LOG),['kept']);
  });
  await t('an animation is waited for in its own time, and a timer is not run over it',async function(){
    await fresh();
    await p.evaluate(()=>{const a=document.getElementById('a');a.addEventListener('transitionend',()=>LOG.push('moved'));
      getComputedStyle(a).width;a.style.width='200px';setTimeout(()=>LOG.push('after'),50)});
    const v=await took(()=>Q.quiet(p,2000));
    is(v.r,'quiet');ok(v.ms>=250,'returned after '+v.ms+' ms, before a 300 ms transition could end');
    is((await p.evaluate(()=>LOG)).slice().sort(),['after','moved']);
    is(await p.evaluate(()=>document.getElementById('a').getBoundingClientRect().width),200,'read where it ended up');
  });
  await t('a frame callback and what it asks for next are waited for',async function(){
    await fresh();await p.evaluate(()=>{let n=0;(function f(){if(++n<10)requestAnimationFrame(f);else LOG.push('ten frames')})()});
    is(await Q.quiet(p,2000),'quiet');is(await p.evaluate(()=>LOG),['ten frames']);
  });
  await t('a step back in the history has landed when it returns',async function(){
    await fresh();await p.evaluate(()=>{history.pushState({n:1},'');history.pushState({n:2},'');window.addEventListener('popstate',e=>LOG.push('back to '+(e.state&&e.state.n)));history.back()});
    is(await Q.quiet(p,2000),'quiet');is(await p.evaluate(()=>LOG),['back to 1']);
  });
  await t('a page that never rests gets the whole time, no less',async function(){
    await fresh();await p.evaluate(()=>{(function f(){requestAnimationFrame(f)})()});
    const v=await took(()=>Q.quiet(p,700));
    is(v.r,'most');ok(v.ms>=700,'given '+v.ms+' ms of 700');
  });
  await t('a timer that throws is still a page error',async function(){
    await fresh();const errs=[];const on=e=>errs.push(e.message);p.on('pageerror',on);
    await p.evaluate(()=>{setTimeout(()=>{throw new Error('broke in a timer')},300);setTimeout(()=>LOG.push('next'),400)});
    await Q.quiet(p,900);await p.waitForTimeout(100);p.off('pageerror',on);
    is(errs,['broke in a timer']);is(await p.evaluate(()=>LOG),['next'],'and the ones after it still ran');
  });
  await t('a page nobody watches gets the whole time',async function(){
    await fresh(false);await p.evaluate(()=>{setTimeout(()=>LOG.push('x'),300)});
    const v=await took(()=>Q.quiet(p,600));
    is(v.r,'unwatched');ok(v.ms>=600,'given '+v.ms+' ms of 600');is(await p.evaluate(()=>LOG),['x']);
  });
  await t('hurried animations still run through and end, only sooner',async function(){
    await fresh();await Q.hurry(p,10);
    await p.evaluate(()=>{const a=document.getElementById('a');a.style.transition='width 3000ms linear';
      a.addEventListener('transitionend',()=>LOG.push('ended'));getComputedStyle(a).width;a.style.width='200px'});
    const v=await took(()=>Q.quiet(p,5000));
    is(v.r,'quiet');ok(v.ms<2000,'a 3 s transition at ten times the speed took '+v.ms+' ms');
    is(await p.evaluate(()=>LOG),['ended']);is(await p.evaluate(()=>document.getElementById('a').getBoundingClientRect().width),200);
    await Q.hurry(p,1);
  });
  await b.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
