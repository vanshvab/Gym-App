/* OVERHUMAN — the power curve on the screen (ui/screen-curve.js). Spec: docs/team/specs/bike.md 4 (10).
   On paper: 890 W against a best of 934 W is 44 W and 4.7 % under, said as 5 %; 274 W at 75 kg is 3.65, said as 3.7 W/kg.
   90 days end today, so with today 10 December the first of them is 12 September; the 11th is outside.
     node test/curve-screen.test.js */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const t=(n,f)=>Promise.resolve().then(f).then(()=>{pass++;console.log('PASS '+n)},e=>{fail++;console.log('FAIL '+n+': '+e.message)});
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
const JUL={id:'j',date:'2026-07-14',best:{5:934,60:466,300:310,1200:262,3600:236}}, NOV={id:'n',date:'2026-11-24',best:{5:890,60:452,300:321,1200:274,3600:236}};
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-10T09:00:00+01:00',page:{viewport:{width:390,height:844},timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser\n\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), wait=n=>p.waitForTimeout(n||350), text=s=>ev(s=>[...document.querySelectorAll(s)].map(e=>e.textContent).join(' | ').replace(/\u00a0/g,' '),s);
  const seed=(l,kg)=>ev(([l,kg])=>{ST.activities=l.map(a=>Object.assign({type:'bike',dur:70,pw:200,dist:35,source:'garmin'},a));ST.profile.bw=kg?[{date:'2026-11-20',kg:kg}]:[];ST.thr={};viewSet('curve.per','90');save();TAB='train';viewSet('sport.scope','bike');NAV=[];render()},[l,kg||0]).then(()=>wait());
  const open=()=>ev(()=>go('curve')).then(()=>wait()), per=async v=>{await ev(v=>[...document.querySelectorAll('.k-seg button')].find(b=>b.dataset.v===v).click(),v);await wait()};
  const rows=()=>ev(()=>[...document.querySelectorAll('.cv-t tbody tr')].map(r=>[...r.cells].map(c=>c.textContent.replace(/\u00a0/g,' '))));
  try{
    await t('from the bike page: 90 days beside all time, how far each length is from its best',async()=>{
      await seed([JUL,NOV],75);await ev(()=>[...document.querySelectorAll('.k-row')].find(r=>/Power curve/.test(r.textContent)).click());await wait();
      is(await ev(()=>NAV[NAV.length-1].screen),'curve');
      is(await rows(),[['5 s','890','11.9','24 Nov','−44 W'],['1 min','452','6.0','24 Nov','−14 W'],['5 min','321','4.3','24 Nov','best'],['20 min','274','3.7','24 Nov','best'],['1 h','236','3.1','24 Nov','best']]);
      const c=await text('.fm-card');must(c.includes('Best ever at 20 min: 274 W.')&&c.includes('At 5 s you are 5 % under your best: 890 against 934 W, 14 Jul.')&&c.includes('From 1 ride'),c);
    });
    await t('the first of the 90 days counts, the day before it does not',async()=>{
      await seed([JUL,Object.assign({},NOV,{date:'2026-09-12'})]);await open();is((await rows()).length,5);
      await seed([JUL,Object.assign({},NOV,{date:'2026-09-11'})]);await open();is(await rows(),[]);must(/No rides with power in this period/.test(await text('.fm-card')),await text('.fm-card'));
      await per('y');is((await rows()).length,5);
    });
    await t('the period stays chosen after a reload',async()=>{
      await per('all');await p.reload();await p.waitForFunction(()=>typeof ST!=='undefined'&&ST.activities.length);await wait(500);await open();
      is(await ev(()=>document.querySelector('.k-seg [aria-selected=true]').dataset.v),'all');must((await text('.fm-card')).includes('The newest best is'),'nothing to compare with, yet a comparison is said');
    });
    await t('without a weight there is no W/kg column, not an empty one',async()=>{
      await seed([JUL,NOV]);await open();is((await rows())[0],['5 s','890','24 Nov','−44 W']);
    });
    await t('one short ride draws a point, not an error, and says there is nothing to compare with',async()=>{
      await seed([{id:'s',date:'2026-12-01',best:{5:400}}]);await open();is(await rows(),[['5 s','400','1 Dec','best']]);must(await ev(()=>!/NaN|Infinity/.test(document.querySelector('.cv-ch').outerHTML)&&!!document.querySelector('.cv-ch rect')),'the chart is broken');
      must((await text('.fm-card')).includes('nothing to compare'),await text('.fm-card'));
    });
    await t('a finger on the chart reads the nearest measured length',async()=>{
      await seed([JUL,NOV]);await open();const b=await p.locator('.cv-ch').boundingBox();await p.mouse.click(b.x+b.width*.13,b.y+60);is(await text('.fm-read'),'5 s: 890 W, 24 Nov. All-time best 934 W');
    });
    /* On paper: 95 % of 274 W is 260.3, said as 260; of 262 it is 248.9 → 249. 260 / 250 is 4 % up, past the 3 % the proposal starts from. */
    const thr=(v,from,src)=>ev(([v,from,src])=>{ST.thr={};thrSet('power','bike',v,from,src);render()},[v,from,src]).then(()=>wait()), page=()=>ev(()=>document.querySelector('main').textContent.replace(/\u00a0/g,' '));
    const force=()=>ev(()=>thrAt('power','bike',today()));
    await t('threshold 250 beside a best 20 min of 274 W: where the 250 came from, and 260 offered, set only by a tap',async()=>{
      await seed([JUL,NOV]);await thr(250,'2026-03-02','typed');await open();const s=await page();
      must(/Typed in, 2 Mar/.test(s)&&/250 W/.test(s)&&s.includes('Set 260 W')&&/274 W/.test(s),s);is(await force(),250,'opening the screen changed it');
      await p.click('.zn-offer .k-btn');await wait();is(await force(),260);
      is(await ev(()=>thrAt('power','bike','2026-11-24')),250,'a past ride keeps the threshold of its day');
      const a=await page();must(/From a workout, 10 Dec/.test(a)&&a.includes('close to your threshold')&&!a.includes('Set 260 W'),a);
    });
    await t('«Not now» leaves 250, and the screen says it was a choice',async()=>{
      await seed([JUL,NOV]);await thr(250,'2026-03-02','test');await open();must(/Test, 2 Mar/.test(await page()),await page());
      await p.click('.zn-offer .k-btn:nth-child(2)');await wait();is(await force(),250);const s=await page();
      must(s.includes('you chose to leave it as it is')&&!s.includes('Set 260 W')&&s.includes('274 W, 24 Nov')&&s.includes('260 W'),s);
    });
    await t('a ride never lowers the threshold; one older than six weeks does not raise it',async()=>{
      await seed([JUL,NOV]);await thr(290,'2026-03-02','typed');await open();let s=await page();must(s.includes('A ride does not lower it')&&!(await p.$('.zn-offer')),s);
      await seed([JUL,Object.assign({},NOV,{date:'2026-10-20'})]);await thr(250,'2026-03-02','typed');await open();s=await page();must(s.includes('older than six weeks')&&!(await p.$('.zn-offer')),s);
    });
    await t('the threshold row opens its own screen, and Back returns to the curve; the year does not change what is said',async()=>{
      await per('y');must((await page()).includes('274 W, 20 Oct'),await page());
      await p.click('.k-row.zn-row');await wait();is(await ev(()=>NAV[NAV.length-1].screen),'thrEdit');await ev(()=>navBack());await wait();is(await ev(()=>NAV[NAV.length-1].screen),'curve');
    });
    await t('a person without power sees no row; an e-bike ride does not make one',async()=>{
      await seed([{id:'e',date:'2026-12-01',gtype:'e_bike_fitness',best:{1200:400}},{id:'p',date:'2026-12-02'}]);must(!/Power curve/.test(await text('.k-row')),'the row is there');
      await open();must(/No power yet/.test(await text('.fm-card')),await text('.fm-card'));
    });
    is(P.errors,[]);
  }catch(e){fail++;console.log('FAIL '+e.message)}
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
