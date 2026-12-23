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
    await t('a person without power sees no row; an e-bike ride does not make one',async()=>{
      await seed([{id:'e',date:'2026-12-01',gtype:'e_bike_fitness',best:{1200:400}},{id:'p',date:'2026-12-02'}]);must(!/Power curve/.test(await text('.k-row')),'the row is there');
      await open();must(/No power yet/.test(await text('.fm-card')),await text('.fm-card'));
    });
    is(P.errors,[]);
  }catch(e){fail++;console.log('FAIL '+e.message)}
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
