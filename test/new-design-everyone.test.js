/* One design for everyone: whatever ST.settings.newDesign holds — never set, a
   false kept from the opt-in days, a false chosen on an old phone, a false
   arriving with the account's copy — the app is the new design, and Settings
   has no switch to leave it.

   Ivan, 14 Dec: «Він вже має бути у всіх»; 15 Dec, of the switch: «ця штука,
   її взагалі не повинна бути. Тут повинен бути просто один дизайн… Він не
   повинен бути доступний, лише новий. Для всіх.» and «старого дизайну не
   повинно бути взагалі ні в кого».

   What is held here, each through the running app with a real reload:
     1. A fresh install (first run still showing) is in the new design, and
        nothing was written to get there (a read never writes).
     2. An existing lifter who never had the setting opens in the new design.
     3. Settings has no design switch, and a stored false — chosen or kept —
        still opens the new design after a reload; the stored field is left as
        it is (nothing reads it, nothing rewrites it).
     4. Signed in, an account copy arriving with a false (an old phone that
        still had the switch) leaves the new design on screen.
   The bar is written out by hand from Ivan's order (10 Dec): Health · Sport ·
   Food · Analytics · More. */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n    '+e.message)}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}
const VIEW={viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'};
const NEW_BAR=['health','train','food','prog','me'];
const bar=pg=>pg.evaluate(()=>{NAV=[];render();return [...document.querySelectorAll('#tabbar > button')].map(b=>((b.getAttribute('onclick')||'').match(/setTab\('(\w+)'\)/)||[])[1])});
const reload=async pg=>{await pg.reload({waitUntil:'load'});await pg.waitForTimeout(700)};

(async function(){
  /* ---------- 1. a fresh install ---------- */
  const F=await boot({lang:'en',seed:'none',onboarded:false,page:VIEW});
  if(!F){console.log('SKIP no browser');console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)}
  await t('a new user: a fresh install is in the new design and nothing was written to put it there',async function(){
    eq(await F.page.evaluate(()=>['newDesign' in ST.settings,'newDesignAll' in ST.settings]),[false,false],'a field written');
    await F.page.evaluate(()=>{ST.onboard={done:true,auth:true,imp:true,you:true};save()});
    await reload(F.page);
    eq(await F.page.evaluate(()=>'newDesign' in ST.settings),false,'after the first run, reloaded: a field written');
    eq(await bar(F.page),NEW_BAR,'tab bar after the first run');
  });
  if(F.errors.length){console.log('FAIL page errors: '+F.errors.slice(0,3).join(' | '));fail++}
  await F.close();

  const P=await boot({lang:'en',seed:'lifter',page:VIEW,state:'delete ST.settings.newDesign;delete ST.settings.newDesignAll;'});
  must(P,'no browser');
  const pg=P.page;

  /* ---------- 2. an existing user ---------- */
  await t('an existing user without the setting opens in the new design after a reload',async function(){
    await reload(pg);
    must(await pg.evaluate(()=>ST.sessions.length>0),'the lifter\'s history did not survive the reload');
    eq(await pg.evaluate(()=>ST.settings.newDesign),undefined,'setting');
    eq(await bar(pg),NEW_BAR,'tab bar');
  });

  /* ---------- 3. no switch, and a stored false changes nothing ---------- */
  await t('one design: Settings has no design switch, and a false chosen on an old device still opens the new design after a reload',async function(){
    /* Settings is a screen of its own since #224: it is read where it is drawn, in #view; since 21 Dec (#280) its sections are rows of their own, Training the first. */
    const r=await pg.evaluate(()=>{NAV=[];TAB='me';render();setSheet();
      const top=NAV.length?NAV[NAV.length-1].screen:null, v=document.getElementById('view');
      const out={settings:top==='settings'&&!!v.querySelector('.setpage #p_train'),row:!!document.querySelector('#p_nd'),fn:typeof setNdS,
        text:top==='settings'?/New design|Новий дизайн/.test(v.textContent):null};NAV=[];render();return out});
    eq(r,{settings:true,row:false,fn:'undefined',text:false},'the Settings screen');
    for(const all of [1,undefined]){
      await pg.evaluate(a=>{ST.settings.newDesign=false;if(a)ST.settings.newDesignAll=a;else delete ST.settings.newDesignAll;save()},all);
      await reload(pg);
      eq(await pg.evaluate(()=>[ST.settings.newDesign,ST.settings.newDesignAll]),[false,all],'the stored fields are left as they are');
      eq(await bar(pg),NEW_BAR,'tab bar with a stored false'+(all?' chosen after 14 Dec':' from the opt-in days'));
    }
  });

  /* ---------- 4. signed in: the account's copy arrives with a false ---------- */
  await t('an account copy arriving with a false from an old phone leaves the new design on screen',async function(){
    const r=await pg.evaluate(()=>{
      const old=JSON.parse(JSON.stringify(syncSnapshot()));old.settings.newDesign=false;old.settings.newDesignAll=1;
      syncApply(old);NAV=[];render();
      return [ST.settings.newDesign,[...document.querySelectorAll('#tabbar > button')].map(b=>((b.getAttribute('onclick')||'').match(/setTab\('(\w+)'\)/)||[])[1])]});
    eq(r,[false,NEW_BAR],'stored newDesign / tab bar');
  });
  if(P.errors.length){console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '));fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
