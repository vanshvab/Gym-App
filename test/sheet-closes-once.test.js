/* Ivan, 23 Dec, a recording of Settings › Access and privacy: «Це не повинно так працювати. Виправи ці та інші
   подібні помилки». «Who sees you» was pulled down; the sheet slid away, the page stayed blurred with nothing on
   it for two seconds and the same sheet came back by itself. The way back to the parent was run through eval, which
   the page's Content-Security-Policy refuses on every phone and the probe allowed. So this test runs under the
   policy exactly as a phone gets it, and every sheet with a way back is closed every way a person can:
   a real pull by touch, the backdrop, Esc, its own "‹ …" link, the browser's back. */
const {boot,must,SIGNBACK}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}

/* where a sheet is opened from, how, and what its closing leaves: nothing, or its parent sheet (a selector in it) */
const CASES=[
  {n:'Access › Who sees you',nav:['settings','access'],btn:'#acc_vis'},
  {n:'Access › Weekly plan for friends',nav:['settings','access'],btn:'#acc_plan'},
  {n:'Training › Warm-up',nav:['settings','setTrain'],btn:'#p_wc'},
];
const WAYS=['pull','backdrop','esc','link','back'];

(async function(){
  const P=await boot({lang:'en',seed:'lifter',strictCsp:true,page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, cdp=await pg.context().newCDPSession(pg);
  const state=()=>pg.evaluate(function(){return {nav:NAV.map(function(x){return x.screen}).join('>'),sheet:SHEET?((document.querySelector('#scrim h3')||{}).textContent||'?'):null,
    scrim:!!document.querySelector('.scrim'),locked:document.documentElement.classList.contains('sheet-open')}});
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type:type,touchPoints:type==='touchEnd'?[]:[{x:x,y:y}]});
  async function close(way){
    if(way==='pull'){
      const b=await pg.evaluate(function(){const r=document.querySelector('#scrim .sheet').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+10,h:r.height}});
      await touch('touchStart',b.x,b.y);
      for(let i=1;i<=8;i++){await touch('touchMove',b.x,Math.min(840,b.y+b.h*0.08*i));await pg.waitForTimeout(16)}
      await touch('touchEnd');
    }
    else if(way==='backdrop')await pg.touchscreen.tap(195,60);
    else if(way==='esc')await pg.keyboard.press('Escape');
    else if(way==='link')await pg.tap('#scrim .backlink');
    else await pg.goBack();
  }
  try{
    await t('the page runs under the policy a phone gets: code from a string is refused',async function(){
      const r=await pg.evaluate(function(){return new Promise(function(done){
        /* on a timer: what a probe runs directly is let off the policy, what the page runs by itself is not */
        setTimeout(function(){let v='allowed';try{(0,eval)('1')}catch(e){v='refused'}done(v)},20)})});
      must(r==='refused','eval is '+r+' here, so this test would pass whatever the app does');
    });
    for(const c of CASES)for(const way of WAYS)await t(c.n+', closed by '+way+': gone at once and it stays gone',async function(){
      await pg.evaluate(function(nav){if(SHEET)closeSheet();CL().token='t';CL().user={handle:'ivan',name:'Ivan'};TAB='me';NAV=[];render();nav.forEach(function(s){go(s)})},c.nav);
      await pg.waitForTimeout(350);
      must(await pg.$('#view '+c.btn),'no row '+c.btn);
      await pg.tap('#view '+c.btn);await pg.waitForTimeout(500);
      must((await state()).sheet,'the row did not open its sheet');
      await close(way);
      await pg.waitForTimeout(450);
      const a=await state();
      if(a.sheet||a.scrim||a.locked)throw new Error('0.45 s later the page is still covered: '+JSON.stringify(a));
      await pg.waitForTimeout(way==='pull'?2300:300);                  // the guard's 0.9 s and 2 s looks put a hung sheet back
      const b=await state();
      if(b.sheet||b.scrim)throw new Error('the sheet came back: '+JSON.stringify(b));
      if(b.nav!==c.nav.join('>'))throw new Error('landed on '+b.nav);
    });
    await t('a sheet inside a sheet steps back to its parent, once, by every way',async function(){
      const bad=[];
      for(const [name,parent] of [['the picture sheet','avaTap']]){
        const has=await pg.evaluate(function(n){return typeof window[n]==='function'},parent);
        must(has,parent+' is gone');
        for(const way of WAYS){
          await pg.evaluate(function(p){if(SHEET)closeSheet();NAV=[];render();window[p]();
            window.__h=document.querySelector('#scrim h3').textContent;
            sheet('<button class="backlink" onclick="'+p+'()">‹</button><h3>child</h3><p>text</p><p>text</p><p>text</p><p>text</p>')},parent);
          await pg.waitForTimeout(500);
          await close(way);await pg.waitForTimeout(600);
          const s=await state(), h=await pg.evaluate(function(){return window.__h});
          if(s.sheet!==h)bad.push(name+' by '+way+': '+JSON.stringify(s));
          await pg.evaluate(function(){closeSheet()});await pg.waitForTimeout(200);
        }
      }
      if(bad.length)throw new Error(bad.join('; '));
    });
    await t('a parent that cannot be drawn still lets the sheet close',async function(){
      await pg.evaluate(function(){sheet('<button class="backlink" onclick="noSuchSheet()">‹</button><h3>child</h3><p>text</p><p>text</p><p>text</p>')});
      await pg.waitForTimeout(500);await close('pull');await pg.waitForTimeout(500);
      const s=await state();
      if(s.sheet||s.scrim)throw new Error(JSON.stringify(s));
    });
    await t('a screen opened from a sheet: Back reopens that sheet',async function(){
      await pg.evaluate(function(){TAB='food';NAV=[];FDAY=null;render();cafDrinkAdd('coffee',today());caffeineInfo(today())});
      await pg.waitForTimeout(500);
      await pg.tap('#scrim .cafed button:not(.del)');await pg.waitForTimeout(500);
      must((await state()).nav==='foodedit','the pencil did not open the entry');
      await pg.tap(':is(#view,#pinhost) .k-back');await pg.waitForTimeout(500);
      if(!await pg.$('#scrim .cafed'))throw new Error('the caffeine list is gone: '+JSON.stringify(await state()));
    });
    await t('nothing the app wanted was refused by the policy',async function(){
      const bad=P.errors.filter(function(e){return /CSP|EvalError/.test(e)});
      if(bad.length>1)throw new Error(bad.slice(1).join(' | '));       // the first one is this test's own question above
    });
  }finally{await P.close()}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL '+(e.stack||e));console.log('\n'+pass+' passed, 1 failed');process.exit(1)});
