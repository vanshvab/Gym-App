/* Health → Photos with no photo yet (QA 11 Dec, no. 1): its button was named
   "New measurements" and opened the measurements form, while the Measurements
   block above it said "First measurements" for the same action. Now one action
   has one name: the Photos block's button is "Add photos" and opens the photos
   (the camera screen, which falls back to the gallery); the measurements block
   keeps "First measurements" and the form. Both views draw the same function. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
(async()=>{
  for(const lang of['en','uk'])for(const nd of['1','0']){
    let P;try{P=await boot({lang:lang,seed:'none',page:{viewport:{width:390,height:844}}})}catch(e){P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, tag=lang+(nd==='1'?' new design':' classic');
    await pg.evaluate(nd=>{ST.settings.newDesign=nd==='1';ST.measures=[];if(ST.profile)ST.profile.bp=[];TAB=nd==='1'?'health':'me';NAV=nd==='1'?[]:[{screen:'body',params:{}}];render()},nd);
    await pg.waitForTimeout(300);
    const cards=()=>pg.evaluate(()=>{const f=t=>[...document.querySelectorAll('.card')].find(c=>{const p=c.previousElementSibling;return p&&p.classList.contains('sectitle')&&p.textContent.trim()===t});
      const info=c=>c?[...c.querySelectorAll('button.primary')].map(b=>({txt:b.textContent.trim(),on:b.getAttribute('onclick')})):null;
      return{photos:info(f(typeof tr==='function'?tr('Фото'):'Фото')),tape:info(f(tr('Заміри')))}});
    await t(tag+': Photos button says "Add photos" and opens the photos, not the measurements form',async()=>{
      const c=await cards();ok(c.photos&&c.photos.length===1,'no photos button: '+JSON.stringify(c));
      ok(/go\('bpCam'\)/.test(c.photos[0].on),'opens '+c.photos[0].on);
      ok(c.photos[0].txt===(lang==='en'?'Add photos':'Додати фото'),'name: '+c.photos[0].txt);
    });
    await t(tag+': Measurements keeps its own name and its form; the two names differ',async()=>{
      const c=await cards();ok(c.tape&&c.tape.length===1,'no tape button: '+JSON.stringify(c));
      ok(/msSheet\(\)/.test(c.tape[0].on),'opens '+c.tape[0].on);
      ok(c.tape[0].txt!==c.photos[0].txt,'same name for two actions: '+c.tape[0].txt);
    });
    await t(tag+': tapping the Photos button lands on the photo screen',async()=>{
      await pg.evaluate(()=>{const c=[...document.querySelectorAll('.card')].find(c=>c.previousElementSibling&&c.previousElementSibling.textContent.trim()===tr('Фото'));c.querySelector('button.primary').click()});
      await pg.waitForTimeout(300);
      ok(await pg.evaluate(()=>NAV.length&&NAV[NAV.length-1].screen==='bpCam'),'not on bpCam');
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
