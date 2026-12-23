/* OVERHUMAN — Bring a friend: a friend's camera reads MY link off the screen

   What must hold for the person: the code on the page is their own link and nothing else, read by a reader that has
   nothing to do with the library that drew it (zxing-cpp, js/scan-worker.js) from a picture of the screen — in dark
   and light, on iPhone SE and 13, with the app's sign over the middle; Share hands over that same link; Share is
   reachable on the SE without a scroll; no reward is promised while INVITE_REWARD is off, and the partner programme
   has no row and no page while PARTNER_ON is off; with no server the page says so and can be tried again.
     node test/bring.test.js */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const TOK='5e0c1d9a72b34f688d1e2f3a4b5c6d7e';      // 32 hex, the shape worker/invite.js makes
const SIGN="CL().token='t';CL().user={handle:'demo',name:'Demo'};";
let down=false, on=false, mine=TOK;
const wire=async function(p){
  await p.route('**/api/**',function(r){return !down&&r.request().url().includes('/invite/link')
    ?r.fulfill({contentType:'application/json',body:JSON.stringify({token:mine})}):r.fulfill({status:503,contentType:'application/json',body:'{"error":"server"}'})});
  /* the same app with the programme switched on: the pages must be whole on the day the constant is turned */
  await p.route('**/data/partner-terms.js*',function(r){const s=fs.readFileSync(path.join(__dirname,'../public/js/data/partner-terms.js'),'utf8');
    return r.fulfill({contentType:'text/javascript',body:on?s.replace('PARTNER_ON=false, INVITE_REWARD=false','PARTNER_ON=true, INVITE_REWARD=true'):s})});
};
const open=function(w,h){return boot({lang:'en',seed:'lifter',state:SIGN,wire:wire,page:{viewport:{width:w,height:h},deviceScaleFactor:2,hasTouch:true,isMobile:true,serviceWorkers:'block'}})};
/* The screenshot goes to the app's own barcode worker, the way a camera frame does. */
async function read(pg,png){
  return pg.evaluate(async function(b64){
    const bmp=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob());
    const w=new Worker('js/scan-worker.js');
    try{return await new Promise(function(res,rej){
      setTimeout(function(){rej(new Error('the reader did not answer'))},20000);
      w.onerror=function(e){rej(new Error(e.message))}; w.onmessage=function(e){if(e.data&&e.data.id===1)res(e.data.text)};
      w.postMessage({id:1,frame:bmp,still:true},[bmp]);
    })}finally{w.terminate()}
  },png.toString('base64'));
}
(async function(){
  for(const [w,h] of [[375,667],[390,844]]){
    const P=await open(w,h); if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const pg=P.page;
    for(const th of ['dark','light'])await t(w+' '+th+': another reader gets my own link off the screen',async function(){
      await pg.evaluate(function(th){ST.settings.theme=th;applyTheme();NAV=[];TAB='me';bringOpen()},th);
      await pg.waitForSelector('.br-qr',{timeout:8000}); await pg.waitForTimeout(400);
      is(await read(pg,await pg.screenshot()),new URL(pg.url()).origin+'/?inv='+TOK);
    });
    await t(w+': Share stands above the tab bar without a scroll, and hands over the same link',async function(){
      const g=await pg.evaluate(function(){window.scrollTo(0,0);const b=document.querySelector('.br-acts .k-btn').getBoundingClientRect();
        return{bottom:b.bottom,bar:document.querySelector('[data-tab="me"]').getBoundingClientRect().top}});
      ok(g.bottom<g.bar,'Share ends at '+g.bottom+', the bar starts at '+g.bar);
      const got=await pg.evaluate(async function(){let d=null;Object.defineProperty(navigator,'share',{configurable:true,value:async function(x){d=x}});navigator.canShare=function(){return true};
        document.querySelector('.br-acts .k-btn').click();await new Promise(function(r){setTimeout(r,100)});return d&&d.url});
      is(got,new URL(pg.url()).origin+'/?inv='+TOK);
    });
    await t(w+': no reward is promised, and there is no partner programme to be seen',async function(){
      ok(!/\bpro\b|reward|month|free/i.test(await pg.evaluate(function(){return document.querySelector('#view').innerText})),'a reward is promised');
      const p=await pg.evaluate(function(){NAV=[];TAB='me';render();const row=!!document.querySelector('[onclick*="partner"]');NAV=[{screen:'partner'}];render();return[row,!!document.querySelector('.pt-lead')]});
      is(p,[false,false]);
    });
    await P.close();
  }
  await t('no server: the page says so, and trying again brings the code',async function(){
    down=true; const P=await open(390,844), pg=P.page;
    await pg.evaluate(function(){CL().inv=null;bringOpen()});
    await pg.waitForSelector('[onclick="brAgain()"]',{timeout:8000});
    is(await pg.evaluate(function(){return document.querySelectorAll('.br-qr,.br-acts').length}),0);
    down=false; await pg.click('[onclick="brAgain()"]'); await pg.waitForSelector('.br-qr',{timeout:8000});
    await P.close();
  });
  await t('no connection: the code I once got opens from the phone after a reload, and never under another account',async function(){
    down=false; const P=await open(390,844), pg=P.page;
    await pg.evaluate(function(){bringOpen()}); await pg.waitForSelector('.br-qr',{timeout:8000});
    down=true; await pg.reload(); await pg.waitForFunction(function(){return typeof bringOpen==='function'&&!!ST.cloud});
    await pg.evaluate(function(){NAV=[];TAB='me';bringOpen()}); await pg.waitForSelector('.br-qr',{timeout:8000}); await pg.waitForTimeout(500);
    is(await read(pg,await pg.screenshot()),new URL(pg.url()).origin+'/?inv='+TOK);
    /* the way the app itself changes accounts: signed out, another one signed in, no reload */
    await pg.evaluate(function(){authForget(true);CL().token='t2';CL().user={handle:'other',name:'Other'};NAV=[];bringOpen()});
    await pg.waitForSelector('[onclick="brAgain()"]',{timeout:8000});
    is(await pg.evaluate(function(){return document.querySelectorAll('.br-qr').length}),0);
    down=false; await P.close();
  });
  await t('a link replaced on another device: the next opening shows the new code, not the dead one',async function(){
    const P=await open(390,844), pg=P.page;
    await pg.evaluate(function(){bringOpen()}); await pg.waitForSelector('.br-qr',{timeout:8000});
    mine='0a1b2c3d4e5f60718293a4b5c6d7e8f9';
    await pg.evaluate(function(){NAV=[];TAB='me';bringOpen()});
    await pg.waitForFunction(function(m){return CLINV&&CLINV.token===m},mine,{timeout:8000}); await pg.waitForTimeout(400);
    is(await read(pg,await pg.screenshot()),new URL(pg.url()).origin+'/?inv='+mine);
    mine=TOK; await P.close();
  });
  await t('turning the poster is no news for the sync, and all ten pictures are fetched for later',async function(){
    const P=await open(390,844), pg=P.page, got=new Set();
    pg.on('response',function(r){const m=/img\/bring\/(\w+)\.webp/.exec(r.url());if(m&&r.ok())got.add(m[1])});
    const h=await pg.evaluate(function(){const a=syncShown();bringOpen();return[a===syncShown()]}); is(h,[true]);
    await pg.waitForSelector('.br-qr',{timeout:8000}); await pg.waitForTimeout(2600); is(got.size,10); await P.close();
  });
  await t('ten openings show ten pictures, each with its headline, and the code stands still',async function(){
    for(const [w,h] of [[375,667],[390,844]]){
      const P=await open(w,h), pg=P.page, seen=[];
      for(let i=0;i<11;i++){
        await pg.evaluate(function(){NAV=[];TAB='me';bringOpen()}); await pg.waitForSelector('.br-qr',{timeout:8000});
        seen.push(await pg.evaluate(async function(){const im=document.querySelector('.br-pic');await im.decode();
          const q=document.querySelector('.br-qr').getBoundingClientRect(), hd=document.querySelector('.br-head');
          return{src:im.getAttribute('src'),head:hd.textContent,top:Math.round(q.top+scrollY),over:hd.scrollWidth>hd.clientWidth}}));
      }
      is(new Set(seen.slice(0,10).map(function(s){return s.src})).size,10); is(new Set(seen.slice(0,10).map(function(s){return s.head})).size,10);
      is(seen[10].src,seen[0].src); is(new Set(seen.map(function(s){return s.top})).size,1,'the code moves'); ok(!seen.some(function(s){return s.over}));
      await P.close();
    }
  });
  await t('switched on: every partner page opens from More, holds its pictures and nothing runs past the edge',async function(){
    on=true; const P=await open(375,667), pg=P.page;
    await pg.evaluate(function(){NAV=[];TAB='me';render();document.querySelector('[onclick*="\'partner\'"]').click()});
    for(const k of ['shop','gym','coach','food','blog','club','work','ambassador','partnerHome']){
      const r=await pg.evaluate(async function(k){
        if(k==='ambassador'||k==='partnerHome')go(k);else{viewSet('partner.kind',k);render()}
        const im=[...document.querySelectorAll('#view img')].filter(function(i){return getComputedStyle(i).display!=='none'});
        im.forEach(function(i){i.loading='eager'});
        const bad=[];for(const i of im){try{await i.decode()}catch(e){bad.push(i.src)}}
        return{n:im.length,bad:bad,wide:document.documentElement.scrollWidth,text:document.querySelector('#view').innerText};
      },k);
      is([r.bad,r.wide],[[],375],k);
      ok(r.n>=(k==='partnerHome'?0:6),k+' shows '+r.n+' pictures');
      ok(!/pyramid|multi-?level|recruit/i.test(r.text),k);
    }
    /* an idea opens its own page with four steps, and Back returns to the same kind of partner */
    const tip=await pg.evaluate(function(){NAV=[{screen:'partner'}];viewSet('partner.kind','gym');render();document.querySelector('.pt-strip .pt-tip').click();
      return{steps:document.querySelectorAll('.pt-how li').length,title:document.querySelector('#view').innerText.includes(t('ptip.t.tv'))}});
    is(tip,{steps:4,title:true});
    await pg.waitForTimeout(400); await pg.click('.k-back, [data-back], button[aria-label="Back"]'); await pg.waitForTimeout(400);
    is(await pg.evaluate(function(){return document.querySelector('#view [role=tab][aria-selected=true]').dataset.v}),'gym');
    /* the materials: seven kinds, each opens its designs, and with no print file there is no Download */
    const mats=await pg.evaluate(async function(){NAV=[{screen:'partner'}];go('partnerMats');const n=document.querySelectorAll('.pt-mat').length, out=[];
      for(const id of Object.keys(PT_MATS)){go('partnerMat',{id:id});const im=[...document.querySelectorAll('.pt-des img')];im.forEach(function(i){i.loading='eager'});
        for(const i of im)await i.decode();
        out.push([im.length,im.every(function(i){return i.alt&&Math.abs(i.naturalWidth/i.naturalHeight-PT_MATS[id].w/PT_MATS[id].h)<.02}),document.querySelectorAll('[download]').length,document.documentElement.scrollWidth]);back()}
      return{n:n,out:out}});
    is(mats.n,7); mats.out.forEach(function(m){is(m,[3,true,0,375])});
    /* what the app cannot do yet is not offered, not even by an old address */
    is(await pg.evaluate(function(){return[].concat(...Object.keys(PT_IDEAS).map(partnerIdeas)).filter(function(i){return PT_SOON.indexOf(i)>=0})}),[]);
    ok(await pg.evaluate(function(){return !viewPartnerTip({id:'recipe'}).includes(t('ptip.t.recipe'))}),'a hidden idea opens');
    await P.close();
  });
  await t('every idea has its picture in both languages, under 60 KB',function(){
    const ids=new Function(fs.readFileSync(path.join(__dirname,'../public/js/data/partner-tips.js'),'utf8')+';return [...new Set([].concat(...Object.values(PT_IDEAS)))].map(function(i){return PT_PIC[i]||i})')();
    const bad=[]; ids.forEach(function(i){['uk','en'].forEach(function(l){const f=path.join(__dirname,'../public/img/partner/'+i+'-'+l+'.webp');if(!fs.existsSync(f)||fs.statSync(f).size>6e4)bad.push(i+'-'+l)})});
    ok(ids.length>30); is(bad,[]);
  });
  await t('the share follows the people who ever started paying: 25, then 30, 35, 40, 45 at 10, 20, 50, 100',function(){
    const f=new Function(fs.readFileSync(path.join(__dirname,'../public/js/data/partner-terms.js'),'utf8')+';return partnerLevel')();
    is([0,9,10,19,20,49,50,99,100,500].map(function(n){return f(n).rate}),[25,25,30,30,35,35,40,40,45,45]);
    is([f(24).left,f(24).next,f(100).next],[26,40,null]);
  });
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})();
