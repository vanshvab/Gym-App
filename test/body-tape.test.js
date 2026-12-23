/* OVERHUMAN — the Measurements card (design A, 11 Dec) on the owner's real tape

   What Ivan saw: the waist tile had no change under it while every other tile
   did. The waist was 84 cm on 1 Nov and 84 on 7 Dec — a change of 0 was
   treated as "nothing" and drawn blank, so an unchanged waist read as a
   missing one. Now every tile says its change with the unit ("0 cm"), from
   which date, and draws a trend over every check-in of that site.

   test/fixtures/real/tape-ivan.json. Expected by hand from the fixture:
     waist 84 − 84 = 0 cm; chest 115 − 114 = +1 cm; hips 99 − 102 = −3 cm;
     shoulders 123 − 125 = −2 cm; right biceps 36.5 − 37 = −0.5 cm;
     right thigh 59 − 60 = −1 cm — all against 1 Nov, the check-in before 7 Dec.
     All six sites are in 8 check-ins: 25 Oct measured the abdomen only.
     Tone (phase rule, msTone): the cut began 3 Dec, after 1 Nov — no change on
     the card is inside the phase, so nothing is called good or bad. With the
     phase starting 30 Oct the abdomen 87 → 86 (−1, a cut) is good, the waist
     0 is neither; on a bulk the abdomen going down is not judged.

     node test/body-tape.test.js
*/
const {boot}=require('./probe.js');
const F=require('./fixtures/real/tape-ivan.json');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  const out={};
  for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang,seed:'none',clock:'2026-12-11T15:22:00+01:00',page:{timezoneId:'Europe/Oslo'},
      state:"ST.profile.ms="+JSON.stringify(F.ms)+";startPhase({kind:'"+F.phase.kind+"',start:'"+F.phase.start+"',weeks:4});"})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page;
    await P.screen("NAV=[{screen:'body',params:{}}]",'.msgrid .mstile');
    const tiles=()=>pg.evaluate(()=>[...document.querySelectorAll('.msgrid .mstile')].map(b=>({
      d:b.querySelector('em').textContent,tone:b.classList.contains('good')?'good':b.classList.contains('bad')?'bad':'',
      pts:((b.querySelector('.msspark polyline')||{getAttribute:()=>''}).getAttribute('points')||'').split(' ').filter(Boolean).length})));
    const MIN='−', cm=lang==='en'?'cm':'см', dec=lang==='en'?'.':',';
    await t(lang+': every tile says its change with the unit — the unchanged waist says 0, not nothing',async()=>{
      const r=await tiles();
      eq(r.map(x=>x.d),['0 '+cm,'+1 '+cm,MIN+'3 '+cm,MIN+'2 '+cm,MIN+'0'+dec+'5 '+cm,MIN+'1 '+cm]);
    });
    await t(lang+': the trend runs over every check-in of that site',async()=>{
      eq((await tiles()).map(x=>x.pts),[8,8,8,8,8,8]);
    });
    await t(lang+': the cut began after 1 Nov, so no tile is called good or bad',async()=>{
      eq((await tiles()).map(x=>x.tone),['','','','','','']);
    });
    if(lang==='en'){
      await t('en: the card says what the change is measured against',async()=>{
        eq(await pg.evaluate(()=>document.querySelector('.mshead').textContent),'Latest 07 Dec · change vs 01 Nov');
      });
      await t('en: a tile opens that site with its history, newest first',async()=>{
        await pg.click('.msgrid .mstile:nth-child(1)');await pg.waitForTimeout(200);
        const s=await pg.evaluate(()=>[document.querySelector('#scrim h3').textContent,[...document.querySelectorAll('#scrim .mssite .msline')].map(e=>e.textContent)]);
        eq(s[0],'Waist');eq(s[1].length,8,'8 check-ins measured the waist');
        eq(s[1][0],'07 Dec84 cm0 cm');eq(s[1][1],'01 Nov84 cm'+MIN+'5 cm','89 on 24 Jun → 84');
        await pg.evaluate(()=>closeSheet());
      });
      await t('en: inside the phase the abdomen going down on a cut is good; on a bulk it is not judged',async()=>{
        await pg.evaluate("ST.profile.born=1990;startPhase({kind:'cut',start:'2026-10-30',weeks:8});render()");
        const cut=await pg.evaluate("[msTone('abdomen',{v:86},{d:'2026-11-01',v:87}),msTone('waist',{v:84},{d:'2026-11-01',v:84}),msTone('hips',{v:99},{d:'2026-11-01',v:102}),msTone('waist',{v:85},{d:'2026-11-01',v:84})]");
        eq(cut,['good','','','bad']);
        await pg.evaluate("startPhase({kind:'bulk',start:'2026-10-30',weeks:8});render()");
        eq(await pg.evaluate("[msTone('abdomen',{v:86},{d:'2026-11-01',v:87}),msTone('waist',{v:85},{d:'2026-11-01',v:84})]"),['','bad']);
      });
      await t('en: All measurements and History are rows that say what they hold',async()=>{
        eq(await pg.evaluate(()=>[...document.querySelectorAll('.msmore summary small')].map(e=>e.textContent)),['8 more: neck, left bicep, left forearm…','9 check-ins since 19 Jan']);
      });
    }
    await t(lang+': no page errors',async()=>{eq(P.errors,[])});
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
