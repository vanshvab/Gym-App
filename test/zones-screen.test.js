/* OVERHUMAN — thresholds and zones on the screen (ui/screen-zones.js). Spec: docs/redesign/load-model.md 2.6.
   On paper, for 250 W: zone 1 up to 55 %, and a percent is rounded, so up to 55.49 % = 138 W; 75.49 % = 188; 90.49 % = 226;
   105.49 % = 263. 95 % of 274 W = 260.3 → 260. Critical swim speed of 6:00 and 2:50: 200 m in 190 s, 1:35 for 100 m.
     node test/zones-screen.test.js */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const t=(n,f)=>Promise.resolve().then(f).then(()=>{pass++;console.log('PASS '+n)},e=>{fail++;console.log('FAIL '+n+': '+e.message)});
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-10T09:00:00+01:00',page:{viewport:{width:390,height:844},timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser\n\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), wait=n=>p.waitForTimeout(n||350), text=s=>ev(s=>[...document.querySelectorAll(s)].map(e=>e.textContent).join(' | ').replace(/\u00a0/g,' '),s);
  const tap=async(sel,txt)=>{const ok=await ev(([s,x])=>{const e=[...document.querySelectorAll(s)].find(b=>b.offsetParent!==null&&((b.getAttribute('aria-label')||'')+' '+b.textContent).includes(x||''));if(!e)return false;e.click();return true},[sel,txt||'']);must(ok,'nothing to tap: '+sel+' «'+txt+'»');await wait()};
  const reset=(v)=>ev(v=>{ST.cal={};ST.sessions=[];ST.activities=[];ST.thr=v?{p:{id:'p',kind:'power',sport:'bike',v:v,from:'2026-10-01',at:1,src:'test',off:false}}:{};ST.profile.bday=null;save();TAB='train';viewSet('sport.scope','bike');NAV=[];render()},v||0);
  const open=(s,q)=>ev(([s,q])=>{NAV=[];TAB='train';viewSet('sport.scope',q.sc);render();go('zones',{sc:q.sc});if(s!=='zones')go(s,q)},[s,q]).then(()=>wait());
  const thr=(k,sp)=>ev(([k,s])=>thrAt(k,s,today()),[k,sp]);
  try{
    await t('typed in: from the bike page to 250 W, its zones, and still there after a reload',async()=>{
      await reset();await tap('.k-row','Threshold power');await tap('.k-btn','Type it in');await p.fill('#th_v','250');await tap('.k-bar .k-btn','Save');
      is(await ev(()=>NAV[NAV.length-1].screen),'zones');is(await thr('power','bike'),250);
      const z=await text('.k-row');['≤ 138 W','139–188 W','189–226 W','227–263 W','> 263 W'].forEach(x=>must(z.includes(x),x+' not in '+z));
      await p.reload();await p.waitForFunction(()=>typeof ST!=='undefined'&&ST.thr);await wait(500);is(await thr('power','bike'),250,'after the reload');
    });
    await t('the zones on the screen are the zones the workouts are counted in',async()=>{
      for(const v of [250,187,301])is(await ev(v=>{const b=zoneEdges('power',v);return b.map((w,k)=>[zoneOf('power',w/v),zoneOf('power',(w+1)/v)])},v),[[1,2],[2,3],[3,4],[4,5]],'at '+v);
    });
    await t('a new value leaves the load of past rides alone',async()=>{
      await reset(250);await ev(()=>{ST.activities.push({id:'r',type:'bike',date:'2026-12-01',dur:60,np:200,dist:30,source:'garmin'});save()});
      const load=()=>ev(()=>Math.round(loadOfAct(ST.activities[0]).load));is(await load(),64);await open('thrEdit',{kind:'power',sc:'bike'});await p.fill('#th_v','280');await tap('.k-bar .k-btn','Save');is(await thr('power','bike'),280);is(await load(),64);
    });
    await t('the test: 274 W for 20 minutes is said to be 260 W before it is saved',async()=>{
      await reset();await open('thrTest',{kind:'power',sc:'bike'});await p.fill('#th_a','274');is(await text('#th_res'),'95 % of 274 W is 260 W.');await tap('.k-bar .k-btn','Save');
      is([await thr('power','bike'),await ev(()=>thrRec('power','bike',today()).src)],[260,'test']);
    });
    await t('the swim test: 400 m in 6:00 and 200 m in 2:50 is 1:35 for 100 m',async()=>{
      await reset();await open('thrTest',{kind:'css',sc:'swim'});for(const [i,v] of [['am','6'],['as','00'],['bm','2'],['bs','50']])await p.fill('#th_'+i,v);
      must((await text('#th_res')).includes('1:35 min/100 m'),await text('#th_res'));await tap('.k-bar .k-btn','Save');must(/1:35/.test(await text('.zn-big')),await text('.zn-big'));
    });
    await t('a slip of the finger is not stored: 2500 W and a day to come are refused in words',async()=>{
      await reset(250);await open('thrEdit',{kind:'power',sc:'bike'});await p.fill('#th_v','2500');await tap('.k-bar .k-btn','Save');must(/from 30 to 600/.test(await text('#th_err')),await text('#th_err'));is(await thr('power','bike'),250);
      await p.fill('#th_v','255');await p.fill('#th_d','2026-12-11');await tap('.k-bar .k-btn','Save');must(/up to today/.test(await text('#th_err')),'a future date passed');
    });
    await t('what is being typed is there after iOS stops the app',async()=>{
      await reset(250);await open('thrEdit',{kind:'power',sc:'bike'});await p.fill('#th_v','262');await wait(500);await p.reload();await p.waitForFunction(()=>typeof ST!=='undefined'&&ST.thr);await wait(500);
      await open('thrEdit',{kind:'power',sc:'bike'});is(await p.inputValue('#th_v'),'262');await ev(()=>uiFormDone('thr:power:bike'));
    });
    await t('a stronger ride is offered as was → would be; "Not now" holds after a reload; a still stronger one is offered',async()=>{
      await reset(250);await ev(()=>{ST.activities.push({id:'h',type:'bike',date:'2026-12-08',dur:40,pw:274,hr:165,dist:24,source:'garmin'});save();render()});
      const c=await text('.zn-offer');must(/250/.test(c)&&/260 W/.test(c)&&/274 W/.test(c),c);await tap('.zn-offer .k-btn','Not now');is(await text('.zn-offer'),'');is(await thr('power','bike'),250);
      await p.reload();await p.waitForFunction(()=>typeof ST!=='undefined'&&ST.thr);await wait(500);is(await ev(()=>thrOffers().length),0,'asked again');
      await ev(()=>{ST.activities.push({id:'h2',type:'bike',date:'2026-12-09',dur:40,pw:290,hr:165,dist:25,source:'garmin'});save();NAV=[];TAB='train';viewSet('sport.scope','bike');render()});
      await tap('.zn-offer .k-btn','Set 276 W');is(await thr('power','bike'),276);await tap('#island button','Undo');is(await thr('power','bike'),250,'Undo');   // 290 × 0.95 = 275.5
    });
    await t('a ride from a file is offered by its best 20 minutes, and the card says so',async()=>{
      await reset(250);await ev(()=>{ST.activities.push({id:'f',type:'bike',date:'2026-12-08',dur:120,pw:190,best:{1200:300},dist:60,source:'file'});save();NAV=[];TAB='train';viewSet('sport.scope','bike');render()});
      const c=await text('.zn-offer');must(/best 20 minutes averaged 300 W/.test(c)&&/285 W/.test(c)&&!/190/.test(c),c);   // 300 × 0.95
    });
    await t('one easy ride with a pulse does not become a threshold heart rate',async()=>{
      await reset(250);await ev(()=>{ST.activities.push({id:'e',type:'bike',date:'2026-12-08',dur:60,pw:120,hr:118,dist:24,source:'garmin'});save()});is(await ev(()=>thrOffers()),[]);
    });
    await t('pace zones on the screen are the ones the runs are counted in, to the second',async()=>{
      is(await ev(()=>{const thr=1000/252,b=zoneEdges('pace',thr),bad=[];for(let s=200;s<420;s++){const v=1000/s,said=1+b.filter(e=>s<=thrSec('pace',e)).length,real=zoneOf('pace',v/thr);if(said!==real)bad.push([s,said,real])}return bad}),[]);
      await ev(()=>{ST.thr={r:{id:'r',kind:'pace',sport:'run',v:1000/252,from:'2026-10-01',at:1,src:'test',off:false}};save()});await open('zones',{sc:'run'});must((await text('.k-row')).includes('slower than 5:25'),await text('.k-row'));   // 252 s / 0.775 = 325.2 s
    });
    await t('a run a hair faster than the threshold is not offered as "4:12 → 4:12"',async()=>{
      const n=pace=>ev(pace=>{ST.activities=[{id:'q',type:'run',date:'2026-12-08',dur:40,dist:40*60/pace,hr:160,source:'garmin'}];save();return thrOffers().filter(o=>o.kind==='pace').length},pace);
      is([await n(251.8),await n(251)],[0,1]);
    });
    await t('against the app\'s own estimate the offer says it is an estimate',async()=>{
      await reset(250);await ev(()=>{ST.profile.bday='1990-01-01';ST.activities=[{id:'w',type:'bike',date:'2026-12-08',dur:40,pw:240,hr:175,dist:24,source:'garmin'}];save();render()});
      const c=await text('.zn-offer');must(/Higher than the app's estimate/.test(c)&&/≈/.test(c),c);await ev(()=>{ST.profile.bday=null;save()});
    });
    await t('the swim test names the time that is missing, and its four fields have four names',async()=>{
      await reset();await open('thrTest',{kind:'css',sc:'swim'});await p.fill('#th_am','6');await tap('.k-bar .k-btn','Save');is(await text('#th_err'),'Enter both times, for 400 m and for 200 m.');
      is(await ev(()=>['am','as','bm','bs'].map(x=>$('#th_'+x).getAttribute('aria-label'))),['400 m, minutes','400 m, seconds','200 m, minutes','200 m, seconds']);
    });
    await t('nobody is sent to swim 30 minutes at full effort for a heart rate',async()=>{
      await open('thrEdit',{kind:'hr',sc:'swim'});must(!/Take the test/.test(await text('.k-btn')),'the test is offered');await open('thrTest',{kind:'hr',sc:'swim'});must(/lifeguard/.test(await text('.fm-card'))&&!/30 minutes/.test(await text('.fm-card')),await text('.fm-card'));
    });
    await t('75 seconds, and a highest heart rate under the threshold, are said and not stored',async()=>{
      await reset();await open('thrEdit',{kind:'pace',sc:'run'});await p.fill('#th_vm','4');await p.fill('#th_vs','75');await tap('.k-bar .k-btn','Save');must(/0 to 59/.test(await text('#th_err')),await text('#th_err'));
      await ev(()=>thrSet('hr','all',170,'2026-10-01','test'));await open('thrEdit',{kind:'max',sc:'bike'});await p.fill('#th_v','150');await tap('.k-bar .k-btn','Save');must(/170 bpm/.test(await text('#th_err')),await text('#th_err'));is(await thr('max','all'),null);
    });
    await t('a form left on Friday and opened on Wednesday counts from Wednesday, unless the day was chosen',async()=>{
      await ev(()=>uiFormDone('thr:power:bike'));await reset(250);await open('thrEdit',{kind:'power',sc:'bike'});await p.fill('#th_v','262');await wait(600);await ev(()=>{NAV=[];render()});
      await p.clock.setFixedTime(new Date('2026-12-15T09:00:00+01:00'));is(await ev(()=>today()),'2026-12-15');await open('thrEdit',{kind:'power',sc:'bike'});is([await p.inputValue('#th_v'),await p.inputValue('#th_d')],['262','2026-12-15']);
      await p.fill('#th_d','2026-12-01');await wait(600);await ev(()=>{NAV=[];render()});await open('thrEdit',{kind:'power',sc:'bike'});is(await p.inputValue('#th_d'),'2026-12-01');await ev(()=>uiFormDone('thr:power:bike'));await p.clock.setFixedTime(new Date('2026-12-10T09:00:00+01:00'));
    });
    await t('a value can be removed, and the one before it is in force again',async()=>{
      await reset(250);await ev(()=>thrSet('power','bike',265,'2026-12-01','typed'));await open('thrEdit',{kind:'power',sc:'bike'});await tap('.iconbtn','Remove this value: 265 W');is(await thr('power','bike'),265,'gone before the answer');
      await tap('.sheet button','Remove');is(await thr('power','bike'),250);
    });
    await t('no errors on the page',()=>is(P.errors,[]));
  }finally{await P.close()}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message+'\n\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
