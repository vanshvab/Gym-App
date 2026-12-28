/* OVERHUMAN — the Measurements card (design A, 11 Dec) on a made-up tape

   What Ivan saw: the waist tile had no change under it while every other tile
   did. The waist had measured the same twice — a change of 0 was
   treated as "nothing" and drawn blank, so an unchanged waist read as a
   missing one. Now every tile says its change with the unit ("0 cm"), from
   which date, and draws a trend over every check-in of that site.

   test/fixtures/made/tape.json. Expected by hand from the fixture:
     waist 79 − 79 = 0 cm; chest 103 − 104 = −1 cm; hips 96.5 − 95 = +1.5 cm;
     shoulders 116 − 114 = +2 cm; right biceps 33.5 − 34 = −0.5 cm;
     right thigh 55 − 57 = −2 cm — all against 18 Oct, the check-in before 22 Nov.
     All six sites are in 8 check-ins: 4 Oct measured the abdomen only.
     Tone (phase rule, msTone): the cut began 15 Nov, after 18 Oct — no change on
     the card is inside the phase, so nothing is called good or bad. With the
     phase starting 16 Oct the abdomen 82 → 81 (−1, a cut) is good, the waist
     0 is neither; on a bulk the abdomen going down is not judged.

     node test/body-tape.test.js
*/
const {boot}=require('./probe.js');
const F=require('./fixtures/made/tape.json');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  const out={};
  for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang,seed:'none',clock:'2026-11-26T15:22:00+01:00',page:{timezoneId:'Europe/Oslo'},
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
      eq(r.map(x=>x.d),['0 '+cm,MIN+'1 '+cm,'+1'+dec+'5 '+cm,'+2 '+cm,MIN+'0'+dec+'5 '+cm,MIN+'2 '+cm]);
    });
    await t(lang+': the trend runs over every check-in of that site',async()=>{
      eq((await tiles()).map(x=>x.pts),[8,8,8,8,8,8]);
    });
    await t(lang+': the cut began after 18 Oct, so no tile is called good or bad',async()=>{
      eq((await tiles()).map(x=>x.tone),['','','','','','']);
    });
    if(lang==='en'){
      await t('en: the card says what the change is measured against',async()=>{
        eq(await pg.evaluate(()=>document.querySelector('.mshead').textContent),'Latest 22 Nov · change vs 18 Oct');
      });
      await t('en: a tile opens that site with its history, newest first',async()=>{
        await pg.click('.msgrid .mstile:nth-child(1)');await pg.waitForTimeout(200);
        const s=await pg.evaluate(()=>[document.querySelector('#scrim h3').textContent,[...document.querySelectorAll('#scrim .mssite .msline')].map(e=>e.textContent)]);
        eq(s[0],'Waist');eq(s[1].length,8,'8 check-ins measured the waist');
        eq(s[1][0],'22 Nov79 cm0 cm');eq(s[1][1],'18 Oct79 cm'+MIN+'3 cm','82 on 23 Aug → 79');
        await pg.evaluate(()=>closeSheet());
      });
      await t('en: inside the phase the abdomen going down on a cut is good; on a bulk it is not judged',async()=>{
        await pg.evaluate("ST.profile.born=1990;startPhase({kind:'cut',start:'2026-10-16',weeks:8});render()");
        const cut=await pg.evaluate("[msTone('abdomen',{v:81},{d:'2026-10-18',v:82}),msTone('waist',{v:79},{d:'2026-10-18',v:79}),msTone('hips',{v:96.5},{d:'2026-10-18',v:95}),msTone('waist',{v:80},{d:'2026-10-18',v:79})]");
        eq(cut,['good','','','bad']);
        await pg.evaluate("startPhase({kind:'bulk',start:'2026-10-16',weeks:8});render()");
        eq(await pg.evaluate("[msTone('abdomen',{v:81},{d:'2026-10-18',v:82}),msTone('waist',{v:80},{d:'2026-10-18',v:79})]"),['','bad']);
      });
      await t('en: All measurements and History are rows that say what they hold',async()=>{
        eq(await pg.evaluate(()=>[...document.querySelectorAll('.msmore summary small')].map(e=>e.textContent)),['8 more: neck, left bicep, left forearm…','9 check-ins since 15 Feb']);
      });
    }
    await t(lang+': no page errors',async()=>{eq(P.errors,[])});
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
