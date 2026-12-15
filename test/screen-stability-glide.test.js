/* Two jumps Ivan saw, read frame by frame on iPhone 13 (Ivan, 15 Dec: «Якого нахрін
   підтвердження? Роби!» — no screen may jump, ever; test/screen-stability.test.js
   is the check over every screen, this one holds what the eye sees in each fix).

   1. "the food-when sheet snaps taller when its section closes": the time section
      (409 px) pulled down stepped back to its sheet (508 px) in one frame. The
      sheet's top now glides from where it was to where it goes, through frames in
      between, and lands exactly on its place; a sheet that gets shorter does too,
      with nothing of the page showing under its bottom edge on the way. With
      reduce-motion it takes its place at once.
   2. "the gallery button slides across the bar when the camera is refused": the
      body-photo camera drew the shutter and the flip, then took them away and the
      gallery button slid 68 px. Once refused, the screen is drawn without the
      camera from its first frame: back to it from another screen, no frame ever
      shows the shutter.
   3. "the number pad stays up over the food-when sheet": the portion's amount pad
      hid the lower half of the sheet and of its time section. A sheet that opens
      or changes takes away a pad whose field is not inside it.

   @serial: it reads the sheet's position frame by frame; a loaded machine drops frames. */
const {boot}=require('./probe.js');
const {SHEETS}=require('./layout-lint.test.js');

let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}

/* Every frame for ms after code runs: the sheet's painted top, its laid-out top, the screen's bottom
   edge covered (the sheet's painted bottom plus the shadow that fills under it). */
function frames(pg,code,ms){
  return pg.evaluate(function(a){return new Promise(function(done){
    const out=[],t0=performance.now();
    (0,eval)(a.code);
    (function f(){
      const s=document.querySelector('#scrim .sheet');
      if(s){
        const r=s.getBoundingClientRect(), tr=getComputedStyle(s).transform, m=tr&&tr!=='none'?new DOMMatrix(tr).m42:0;
        const bs=getComputedStyle(s).boxShadow, dy=/^rgb/.test(bs)?(bs.match(/\)\s+0px\s+(-?[\d.]+)px/)||[])[1]:(bs.match(/^0px\s+(-?[\d.]+)px/)||[])[1];
        out.push({t:performance.now()-t0,top:r.top,lay:r.top-m,bottom:r.bottom+Math.max(0,+dy||0)});
      }
      if(performance.now()-t0<a.ms)requestAnimationFrame(f);else done({out:out,vh:innerHeight});
    })();
  })},{code:code,ms:ms});
}
const near=(a,b,d)=>Math.abs(a-b)<=(d||1);

(async()=>{
  let P;
  try{P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'}})}catch(e){P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page;
  const S=SHEETS.find(s=>s.id==='sheet:food when time');
  if(!S)throw new Error('ASSUMPTION BROKEN: the lint no longer lists the food-when-time sheet');
  const open=async()=>{
    await pg.evaluate(()=>{if(SHEET)closeSheet();NAV=[];TAB='me';render()});
    await pg.evaluate(c=>{(0,eval)(c)},S.go);
    await pg.waitForTimeout(700);
    const has=await pg.evaluate(()=>!!document.querySelector('#scrim .sheet')&&!!NAVPARENT);
    if(!has)throw new Error('ASSUMPTION BROKEN: the time section did not open as a section of the food-when sheet');
  };

  await t('the food-when sheet glides taller when its time section is pulled down, it does not snap',async()=>{
    await open();
    const top0=await pg.evaluate(()=>document.querySelector('#scrim .sheet').getBoundingClientRect().top);
    const {out}=await frames(pg,'sheetSoftClose()',500);
    const end=out[out.length-1];
    if(!(end.lay<top0-40))throw new Error('ASSUMPTION BROKEN: the parent sheet is not taller (section top '+Math.round(top0)+', parent '+Math.round(end.lay)+')');
    if(!near(out[0].top,top0,1))throw new Error('the first frame drew the sheet at '+Math.round(out[0].top)+', it was at '+Math.round(top0));
    /* Judged by time, not by how many frames a loaded machine managed to draw: every frame painted
       in its first 120 ms (of 250; it eases out, so the last ones are a pixel from the end) is on its way, at neither end. */
    const way=out.filter(f=>f.t>20&&f.t<120), stuck=way.filter(f=>!(f.top<top0-2&&f.top>end.lay+2));
    if(!way.length||stuck.length)throw new Error('frames inside the glide not on the way ('+Math.round(top0)+' to '+Math.round(end.lay)+'): '+out.map(f=>Math.round(f.t)+'ms '+Math.round(f.top)).join(', '));
    for(let i=1;i<out.length;i++)if(out[i].top>out[i-1].top+0.5)throw new Error('it went back down on the way: '+out.map(f=>Math.round(f.top)).join(' '));
    if(!near(end.top,end.lay,0.5))throw new Error('it did not land on its place: drawn at '+end.top+', laid out at '+end.lay);
  });

  await t('the food-when sheet glides shorter into its time section, the page never shows under it',async()=>{
    await open();
    await pg.evaluate(()=>sheetSoftClose());await pg.waitForTimeout(500);
    const top0=await pg.evaluate(()=>document.querySelector('#scrim .sheet').getBoundingClientRect().top);
    const {out,vh}=await frames(pg,'pfWhenTime()',500);
    const end=out[out.length-1];
    if(!(end.lay>top0+40))throw new Error('ASSUMPTION BROKEN: the section is not shorter (sheet '+Math.round(top0)+', section '+Math.round(end.lay)+')');
    if(!near(out[0].top,top0,1))throw new Error('the first frame drew the sheet at '+Math.round(out[0].top)+', it was at '+Math.round(top0));
    const way=out.filter(f=>f.t>20&&f.t<120), stuck=way.filter(f=>!(f.top>top0+2&&f.top<end.lay-2));
    if(!way.length||stuck.length)throw new Error('frames inside the glide not on the way: '+out.map(f=>Math.round(f.t)+'ms '+Math.round(f.top)).join(', '));
    const gap=out.filter(f=>f.bottom<vh-1);
    if(gap.length)throw new Error('the page showed under the sheet: its bottom at '+gap.map(f=>Math.round(f.bottom)).join(' ')+' of '+vh);
  });

  await t('with reduce-motion the sheet takes its new place at once',async()=>{
    await pg.emulateMedia({reducedMotion:'reduce'});
    try{
      await open();
      const {out}=await frames(pg,'sheetSoftClose()',300);
      const moving=out.filter(f=>!near(f.top,f.lay,0.5));
      if(moving.length)throw new Error(moving.length+' frames drawn away from its place');
    }finally{await pg.emulateMedia({reducedMotion:'no-preference'})}
  });

  await t('the sheet that glided still closes when pulled down by its grab bar',async()=>{
    await open();
    await pg.evaluate(()=>sheetSoftClose());await pg.waitForTimeout(500);
    const b=await pg.evaluate(()=>{const r=document.querySelector('#scrim .grabwrap').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}});
    await pg.mouse.move(b.x,b.y);await pg.mouse.down();
    for(let i=1;i<=10;i++)await pg.mouse.move(b.x,b.y+i*40);
    await pg.mouse.up();await pg.waitForTimeout(900);
    const left=await pg.evaluate(()=>({sheet:!!SHEET,scrim:!!document.getElementById('scrim')}));
    if(left.sheet||left.scrim)throw new Error('the sheet is still open after a 400 px pull');
  });

  /* 3. "the number pad stays up over the food-when sheet": the portion's amount pad, opened on the page,
     stood over the sheet and its time section and hid their lower half, and stayed when the section
     stepped back. A sheet covers the page, so a pad for a field on the page goes when one opens. */
  await t('the number pad does not stay over the food-when sheet: after its time section steps back the sheet is whole',async()=>{
    await pg.evaluate(()=>{if(SHEET)closeSheet();if(typeof padClose==='function')padClose();NAV=[];
      openPortion({name:'Tine · Lettmelk 0,5% fett',src:'off',per:{kcal:37,p:3.6,f:0.5,c:4.7},nut:{}});render()});
    await pg.waitForTimeout(500);
    await pg.evaluate(()=>{if(typeof padClose==='function')padClose()});
    await pg.click('#pf_q');await pg.waitForTimeout(300);
    const up=await pg.evaluate(()=>!!document.getElementById('kpad')&&PADEL&&PADEL.id==='pf_q');
    if(!up)throw new Error('ASSUMPTION BROKEN: a tap on the amount did not bring up the number pad');
    await pg.evaluate(()=>{pfWhenSheet();pfWhenTime()});await pg.waitForTimeout(500);
    if(!(await pg.evaluate(()=>!!NAVPARENT&&!!document.querySelector('#scrim .sheet'))))throw new Error('ASSUMPTION BROKEN: the time section did not open');
    await pg.evaluate(()=>sheetSoftClose());await pg.waitForTimeout(600);
    const got=await pg.evaluate(()=>{
      const s=document.querySelector('#scrim .sheet'), r=s.getBoundingClientRect(), hid=[];
      for(let y=Math.ceil(r.top)+8;y<Math.min(innerHeight,r.bottom)-4;y+=24){const e=document.elementFromPoint(r.left+r.width/2,y);if(!e||!s.contains(e))hid.push(y+':'+(e?(e.id||e.className||e.tagName):'none'))}
      return{pad:!!document.getElementById('kpad'),padel:!!PADEL,bottom:Math.round(r.bottom),vh:innerHeight,hid:hid}});
    if(got.pad||got.padel)throw new Error('the number pad is still up over the sheet');
    if(got.bottom>got.vh+1)throw new Error('the sheet runs past the screen: bottom '+got.bottom+' of '+got.vh);
    if(got.hid.length)throw new Error('the sheet is covered at '+got.hid.slice(0,5).join(', '));
  });

  await t('the gallery button does not slide across the bar: back on the refused camera, no frame shows the shutter',async()=>{
    await pg.evaluate(()=>{if(SHEET)closeSheet();
      navigator.mediaDevices.getUserMedia=function(){return Promise.reject(new DOMException('refused','NotAllowedError'))};
      ST.profile.bp=[{date:'2026-11-29',poses:['front','side','back']}];NAV=[{screen:'body'}];go('bpCam')});
    await pg.waitForTimeout(600);
    const first=await pg.evaluate(()=>({shoot:!!document.getElementById('bpshoot'),gal:!!document.querySelector('.k-bar label.k-btn.primary.grow')}));
    if(first.shoot||!first.gal)throw new Error('ASSUMPTION BROKEN: after the refusal the bar is not the gallery alone ('+JSON.stringify(first)+')');
    await pg.evaluate(()=>go('learn'));await pg.waitForTimeout(500);
    const seen=await pg.evaluate(()=>new Promise(function(done){
      const out=[],t0=performance.now();navBack();
      (function f(){
        const l=document.querySelector('.k-bar label.k-btn');
        out.push({shoot:!!document.getElementById('bpshoot'),flip:!!document.querySelector('.k-bar button[onclick="bpCamFlip()"]'),x:l?Math.round(l.getBoundingClientRect().x):null});
        if(performance.now()-t0<800)requestAnimationFrame(f);else done(out)})();
    }));
    const bad=seen.filter(f=>f.shoot||f.flip);
    if(bad.length)throw new Error(bad.length+' of '+seen.length+' frames drew the shutter or the flip again');
    const xs=[...new Set(seen.map(f=>f.x).filter(x=>x!=null))];
    if(xs.length!==1)throw new Error('the gallery button stood at '+xs.join(', '));
  });

  if(P.errors.length){console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '));fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
