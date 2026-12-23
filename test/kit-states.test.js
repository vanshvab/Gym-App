/* The kit's states (ui/kit.js): the one way the app shows it is waiting,
   working, done or failed. Ivan, 6 Dec: "Searching…" sat as still text for a
   minute and nothing said whether anything was happening. Each case drives
   the real app through test/probe.js on an iPhone 13 viewport, once with
   motion allowed and once with reduce-motion on. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

(async()=>{
  let P;
  try{P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true},
    wire:pg=>pg.route(/openfoodfacts/,()=>{})})}                    // the shop database never answers
  catch(e){P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page;
  /* navigator.vibrate is how Android feels a haptic; record what was asked. */
  await pg.evaluate(()=>{window.__vib=[];navigator.vibrate=function(p){window.__vib.push(p);return true}});
  const anim=sel=>pg.$eval(sel,e=>getComputedStyle(e).animationName);

  await t('a wait line is a live status with a turning spinner and the words',async()=>{
    await pg.evaluate(()=>{document.getElementById('view').innerHTML=uiWait('Шукаю в базі магазинів…')});
    const r=await pg.$eval('#view .k-wait',e=>[e.getAttribute('role'),e.getAttribute('aria-live'),!!e.querySelector('.k-spin'),e.textContent]);
    ok(r[0]==='status'&&r[1]==='polite','not announced as a status: '+r);
    ok(r[2],'no spinner');
    ok(/Шукаю в базі магазинів…/.test(r[3]),'the words are gone: '+r[3]);
    ok(await anim('#view .k-spin')==='k-rot','the spinner does not turn');
    const h=await pg.$eval('#view .k-wait',e=>e.getBoundingClientRect().height);
    ok(h>=44,'the wait line is shorter than a row, so results arriving would move the page: '+h);
  });

  await t('a skeleton shimmers and a progress bar shows how far, or breathes when unknown',async()=>{
    await pg.evaluate(()=>{document.getElementById('view').innerHTML=uiSkel(3)+uiProgress(0.4,'Читаю PDF…','pp')+uiProgress(null,'Відкриваю посилання…','pq')});
    ok((await pg.$$('#view .k-skel i')).length===3,'expected three placeholder rows');
    ok(await anim('#view .k-skel i')==='k-shim','the skeleton stands still');
    const k=await pg.$eval('#pp .k-prog',e=>[e.getAttribute('role'),e.getAttribute('aria-valuenow'),e.querySelector('i').style.width]);
    ok(k[0]==='progressbar'&&k[1]==='40'&&k[2]==='40%','0.4 is not drawn as 40 %: '+k);
    ok(await pg.$eval('#pq .k-prog',e=>e.classList.contains('ind')&&!e.hasAttribute('aria-valuenow')),'an unknown length claims a value');
    await pg.evaluate(()=>uiProgressSet('pq',0.75));
    const q=await pg.$eval('#pq .k-prog',e=>[e.classList.contains('ind'),e.getAttribute('aria-valuenow'),e.querySelector('i').style.width]);
    ok(!q[0]&&q[1]==='75'&&q[2]==='75%','uiProgressSet did not move the bar: '+q);
  });

  await t('a busy button keeps its width, takes no second tap, and comes back after success and after failure',async()=>{
    await pg.evaluate(()=>{
      document.getElementById('view').innerHTML='<button id="bb" class="btn primary">Надіслати код</button>';
      window.__runs=0;window.__done=null;
      window.__go=function(fail){return uiBusy('#bb',function(){window.__runs++;return new Promise(function(res,rej){window.__done=fail?function(){rej(new Error('x'))}:res})})};
    });
    const w0=await pg.$eval('#bb',e=>e.getBoundingClientRect().width);
    await pg.evaluate(()=>{window.__p=window.__go(false);window.__go(false)});
    const b=await pg.$eval('#bb',e=>[e.getAttribute('aria-busy'),e.disabled,!!e.querySelector('.k-spin'),e.getBoundingClientRect().width,e.textContent]);
    ok(b[0]==='true'&&b[1],'not marked busy or still tappable: '+b);
    ok(b[2],'no spinner in the button');
    ok(Math.abs(b[3]-w0)<0.5,'the button changed width while busy: '+w0+' → '+b[3]);
    ok(await pg.evaluate(()=>window.__runs)===1,'a second tap started the work again');
    await pg.evaluate(()=>{window.__vib=[];window.__done();return window.__p});
    const a=await pg.$eval('#bb',e=>[e.hasAttribute('aria-busy'),e.disabled,e.innerHTML]);
    ok(!a[0]&&!a[1]&&a[2]==='Надіслати код','not restored after success: '+a);
    ok(JSON.stringify(await pg.evaluate(()=>window.__vib))==='[14]','success gave no haptic');
    const r=await pg.evaluate(async()=>{window.__vib=[];const p=window.__go(true);window.__done();try{await p;return 'resolved'}catch(e){return e.message}});
    ok(r==='x','a failure was swallowed: '+r);
    const f=await pg.$eval('#bb',e=>[e.hasAttribute('aria-busy'),e.disabled]);
    ok(!f[0]&&!f[1],'not restored after a failure: '+f);
    ok(JSON.stringify(await pg.evaluate(()=>window.__vib))==='[[18,60,18]]','failure gave no haptic');
  });

  await t('a failure toast is an alert and is felt; a choice on a segment ticks',async()=>{
    await pg.evaluate(()=>{window.__vib=[];toast('Не вдалось зберегти — немає звʼязку')});
    ok(await pg.$eval('#island',e=>e.getAttribute('role'))==='alert','a failure is announced like news');
    ok(JSON.stringify(await pg.evaluate(()=>window.__vib))==='[[18,60,18]]','the failure toast gave no haptic');
    await pg.evaluate(()=>{window.__vib=[];document.getElementById('view').innerHTML='<div class="seg"><button id="sg1">А</button><button>Б</button></div>'});
    await pg.click('#sg1');
    ok(JSON.stringify(await pg.evaluate(()=>window.__vib))==='[6]','a segment choice gave no tick');
  });

  await t('the barcode lookup waits with the spinner, not still text (Ivan\'s "Searching…" sheet)',async()=>{
    await pg.evaluate(()=>{NAV=[];render();lookupCode('4260686521343')});
    /* Wait for the sheet, not a fixed 150 ms: under the parallel test run the
       sheet can take longer to draw, and the check turned red with nothing wrong. */
    await pg.waitForSelector('#lookup_wait',{timeout:5000}).catch(()=>{});
    ok(await pg.$('#lookup_wait .k-wait[role="status"] .k-spin'),'the lookup sheet has no live spinner');
    await pg.evaluate(()=>closeSheet());
  });

  await t('with reduce-motion nothing turns or slides: the spinner breathes, the skeleton stands still',async()=>{
    await pg.emulateMedia({reducedMotion:'reduce'});
    await pg.evaluate(()=>{document.getElementById('view').innerHTML=uiWait('Думаю…')+uiSkel(2)+uiProgress(null,'Читаю файл…')});
    ok(await anim('#view .k-spin')==='k-breathe','the spinner still turns with reduce-motion on');
    ok(await anim('#view .k-skel i')==='none','the skeleton still moves with reduce-motion on');
    ok(await anim('#view .k-prog.ind>i')==='k-breathe','the unknown progress still slides with reduce-motion on');
    await pg.emulateMedia({reducedMotion:'no-preference'});
  });

  console.log('errors',P.errors.length?P.errors:'none');
  if(P.errors.length){console.log('FAIL page errors');fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
