/* A new user and an existing user without the setting both open in the new
   design; a stored false is moved once and the move syncs.

   Ivan, 14 Dec, of Settings › App › "New design (beta)": «Він вже має бути у
   всіх» — the new design must already be on for everyone. Until then ndOn()
   (ui/tabs.js) was true only for a stored true, so everybody who had never
   found the switch was still in the classic app.

   What is held here, each through the running app with a real reload:
     1. A fresh install (first run still showing) is in the new design, and
        nothing was written to get there (a read never writes).
     2. An existing lifter who never touched the switch opens in the new design
        after a reload.
     3. A false stored while the design was opt-in is moved once where state
        arrives: newDesign becomes true and newDesignAll records the move. Both
        are stamped by save(), so the move wins the merge over the account's
        older false — it syncs like any decision. The field is never deleted.
     4. Once moved, a false the person chooses with the switch stays false across
        a reload: the move happens once.
     5. Signed in, the move runs where the account's copy arrives (syncApply): an
        arriving legacy false is moved; an arriving false that carries
        newDesignAll (chosen after the move, on another device) is kept as stored.
     6. Ivan, 15 Dec: «ця штука, її взагалі не повинна бути. Тут повинен бути
        просто один дизайн… Він не повинен бути доступний, лише новий. Для всіх.»
        Settings has no design switch, and no stored false — chosen on this
        device or arriving by sync from an old one — brings the classic app back. */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n    '+e.message)}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}
const VIEW={viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'};
/* The new design's bar, written out by hand from Ivan's order (10 Dec): Health · Sport · Food · Analytics · More. */
const NEW_BAR=['health','train','food','prog','me'];
const bar=pg=>pg.evaluate(()=>{NAV=[];render();return [...document.querySelectorAll('#tabbar > button')].map(b=>((b.getAttribute('onclick')||'').match(/setTab\('(\w+)'\)/)||[])[1])});
const reload=async pg=>{await pg.reload({waitUntil:'load'});await pg.waitForTimeout(700)};

(async function(){
  /* ---------- 1. a fresh install ---------- */
  const F=await boot({lang:'en',seed:'none',onboarded:false,page:VIEW});
  if(!F){console.log('SKIP no browser');console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)}
  await t('a new user: a fresh install is in the new design and nothing was written to put it there',async function(){
    eq(await F.page.evaluate(()=>[ndOn(),'newDesign' in ST.settings,'newDesignAll' in ST.settings]),[true,false,false],'ndOn / a field written');
    await F.page.evaluate(()=>{ST.onboard={done:true,auth:true,imp:true,you:true};save()});
    await reload(F.page);
    eq(await F.page.evaluate(()=>[ndOn(),'newDesign' in ST.settings]),[true,false],'after the first run, reloaded');
    eq(await bar(F.page),NEW_BAR,'tab bar after the first run');
  });
  if(F.errors.length){console.log('FAIL page errors: '+F.errors.slice(0,3).join(' | '));fail++}
  await F.close();

  const P=await boot({lang:'en',seed:'lifter',page:VIEW,state:'delete ST.settings.newDesign;delete ST.settings.newDesignAll;'});
  must(P,'no browser');
  const pg=P.page;

  /* ---------- 2. an existing user who never touched the switch ---------- */
  await t('an existing user without the setting opens in the new design after a reload',async function(){
    await reload(pg);
    must(await pg.evaluate(()=>ST.sessions.length>0),'the lifter\'s history did not survive the reload');
    eq(await pg.evaluate(()=>[ST.settings.newDesign,ndOn()]),[undefined,true],'setting / ndOn');
    eq(await bar(pg),NEW_BAR,'tab bar');
  });
  await t('one design: Settings has no design switch, and a false chosen on an old device still opens the new design after a reload',async function(){
    const r=await pg.evaluate(()=>{setSheet();const sh=document.querySelector('#scrim .sheet');
      const out={sheet:!!sh,row:!!document.querySelector('#p_nd'),fn:typeof setNdS,
        text:sh?/New design|Новий дизайн/.test(sh.textContent):null};closeSheet();return out});
    eq(r,{sheet:true,row:false,fn:'undefined',text:false},'the Settings sheet');
    await pg.evaluate(()=>{ST.settings.newDesign=false;ST.settings.newDesignAll=1;save()});
    await reload(pg);
    eq(await pg.evaluate(()=>[ST.settings.newDesign,ndOn()]),[false,true],'stored false kept as it is / ndOn');
    eq(await bar(pg),NEW_BAR,'tab bar');
    await pg.evaluate(()=>{delete ST.settings.newDesignAll;save()});
  });

  /* ---------- 3. a stored false is moved once, stamped, and the move syncs ---------- */
  let before=0;
  await t('a stored false from the opt-in days is moved to the new design on the next start, as stamped values',async function(){
    before=await pg.evaluate(()=>{ST.settings.newDesign=false;delete ST.settings.newDesignAll;save();return Date.now()});
    eq(await pg.evaluate(()=>JSON.parse(localStorage.getItem('overhuman.v1')).settings.newDesign),false,'stored before the reload');
    await reload(pg);
    const r=await pg.evaluate(()=>{const s=JSON.parse(localStorage.getItem('overhuman.v1'));
      return {nd:s.settings.newDesign,all:s.settings.newDesignAll,on:ndOn(),
        st:[+(s.stamps||{})['settings.newDesign']||0,+(s.stamps||{})['settings.newDesignAll']||0]}});
    eq([r.nd,r.all,r.on],[true,1,true],'stored newDesign / newDesignAll / ndOn');
    must(r.st[0]>=before&&r.st[1]>=before,'the move was not stamped as a change made on this device: '+JSON.stringify(r.st)+' before '+before);
    eq(await bar(pg),NEW_BAR,'tab bar');
  });
  await t('the move syncs: merged with the account\'s older false, the moved value wins',async function(){
    const r=await pg.evaluate(function(t0){
      const local=JSON.parse(JSON.stringify(syncSnapshot()));
      const server=JSON.parse(JSON.stringify(local));
      server.settings.newDesign=false;delete server.settings.newDesignAll;
      server.stamps=Object.assign({},server.stamps,{'settings.newDesign':t0-60000});delete server.stamps['settings.newDesignAll'];
      const out=syncByTime(syncMerge(server,local,blank()),local,server);
      return [out.settings.newDesign,out.settings.newDesignAll]},before);
    eq(r,[true,1],'merged newDesign / newDesignAll');
  });

  /* ---------- 4. once ---------- */
  await t('moved once: a false stored after the move is left as it is, and the app is still in the new design',async function(){
    await pg.evaluate(()=>{ST.settings.newDesign=false;save()});
    await reload(pg);
    eq(await pg.evaluate(()=>[ST.settings.newDesign,ST.settings.newDesignAll,ndOn()]),[false,1,true],'newDesign / newDesignAll / ndOn');
    eq(await bar(pg),NEW_BAR,'the one bar');
  });

  /* ---------- 5. signed in: where the account's copy arrives ---------- */
  await t('an account copy arriving with a legacy false is moved where it arrives; one chosen after the move is kept',async function(){
    const r=await pg.evaluate(()=>{
      const legacy=JSON.parse(JSON.stringify(syncSnapshot()));legacy.settings.newDesign=false;delete legacy.settings.newDesignAll;
      const t0=Date.now();syncApply(legacy);
      const a=[ST.settings.newDesign,ST.settings.newDesignAll,ndOn(),(+ST.stamps['settings.newDesign']||0)>=t0];
      const chosen=JSON.parse(JSON.stringify(syncSnapshot()));chosen.settings.newDesign=false;chosen.settings.newDesignAll=1;
      syncApply(chosen);
      return [a,[ST.settings.newDesign,ST.settings.newDesignAll,ndOn()]]});
    eq(r[0],[true,1,true,true],'legacy false: newDesign / newDesignAll / ndOn / stamped');
    eq(r[1],[false,1,true],'a false chosen after the move: kept as stored, the design is still the new one');
  });
  if(P.errors.length){console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '));fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
