/* OVERHUMAN — a planned workout handed over as a file (ui/workout-send.js). Spec: docs/team/specs/bike.md 2.7.
   On paper: the template "Short hard 5 × 3" is five repeats, so one IntervalsT Repeat="5" with 180 s and 180 s.
     node test/workout-send.test.js */
const fs=require('fs'),{boot,must}=require('./probe.js');
let pass=0,fail=0;
const t=(n,f)=>Promise.resolve().then(f).then(()=>{pass++;console.log('PASS '+n)},e=>{fail++;console.log('FAIL '+n+': '+e.message)});
const is=(a,b)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error('got '+x+' want '+y)};
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-10T09:00:00+01:00',page:{viewport:{width:390,height:844},acceptDownloads:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser\n\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), wait=n=>p.waitForTimeout(n||350), sheetText=()=>ev(()=>document.querySelector('.sheet').textContent.replace(/\u00a0/g,' '));
  const tap=async(sel,txt)=>{const ok=await ev(([s,x])=>{const e=[...document.querySelectorAll(s)].find(b=>b.offsetParent!==null&&b.textContent.replace(/\u00a0/g,' ').includes(x));if(!e)return false;e.click();return true},[sel,txt]);must(ok,'nothing to tap: '+txt);await wait()};
  /* steps(W) may change the template before it is planned */
  const plan=(sport,tpl,o)=>ev(([sport,tpl,o])=>{closeSheet();ST.thr=o&&o.noThr?{}:{p:{id:'p',kind:'power',sport:'bike',v:250,from:'2026-01-01',at:1,src:'typed',off:false},h:{id:'h',kind:'hr',sport:'bike',v:165,from:'2026-01-01',at:1,src:'typed',off:false}};
    const W=stwFromTpl(tpl,sport);let st=W.steps;if(o&&o.aim)st=stwAim(st,o.aim);if(o&&o.dist)st[0].dur={t:'dist',v:5000};
    ST.cal={c:{id:'c',at:1,off:false,date:addDays(today(),1),t:null,sport:sport,src:'stw',kind:'',stw:'tpl:'+tpl,steps:st,ser:'',skip:false,fact:null,name:'Hills: 5/3'}};save();TAB='train';NAV=[];go('cal');go('calItem',{id:'c'})},[sport,tpl,o||null]).then(()=>wait());
  const file=async b=>{const [d]=await Promise.all([p.waitForEvent('download',{timeout:8000}),tap('.sheet .k-btn',b)]);return{name:d.suggestedFilename(),body:fs.readFileSync(await d.path())}};
  try{
    await t('Zwift: the file of the plan, in percent, with what to do and the threshold to keep the same',async()=>{
      await plan('bike','vo2');await tap('.k-row','Send to…');await tap('.sheet .k-row','Zwift');
      const s=await sheetText();must(/Workouts/.test(s)&&/250 W/.test(s),s);
      const f=await file('Download the file');is(f.name,'Hills 5 3.zwo');const x=f.body.toString();must(/<IntervalsT Repeat="5" OnDuration="180" OffDuration="180"/.test(x),x);
    });
    await t('Zwift: a computer, the Mac and Windows folders, a restart, the 64 KB limit with the file\'s own size, and Send straight to Zwift switched off',async()=>{
      await plan('bike','vo2');await ev(()=>wsPlace('c','zwift'));await wait();const s=await sheetText();
      must(/needs a computer/.test(s)&&/Finder/.test(s)&&/Documents › Zwift › Workouts/.test(s)&&/Open Logs Folder/.test(s)&&/Zwift ID/.test(s)&&/Restart Zwift/.test(s)&&/iPad, iPhone or Apple TV/.test(s),s);
      const soon=await ev(()=>{const b=[...document.querySelectorAll('.sheet button')].find(e=>/Send straight to Zwift/.test(e.textContent));return b?[b.disabled,/Coming soon/.test(b.textContent)]:null});is(soon,[true,true]);
      const f=await file('Download the file for Zwift');is(f.name,'Hills 5 3.zwo');
      /* the size the sheet names is the downloaded file's, in whole KB rounded up */
      must(s.includes('up to 64 KB')&&s.includes('This one is '+Math.ceil(f.body.length/1024)+' KB'),s);
      await ev(()=>{const b=[...document.querySelectorAll('.sheet button')].find(e=>/Send straight to Zwift/.test(e.textContent));b.click()});await wait();must(/Send straight to Zwift/.test(await sheetText()),'the sheet changed on a switched-off button');
    });
    await t('the place used last stands first next time, also after a reload',async()=>{
      await plan('bike','vo2');await tap('.k-row','Send to…');await tap('.sheet .k-row','Karoo');await file('Download the file');await p.waitForTimeout(600);await p.reload();await p.waitForFunction(()=>typeof ST==='object'&&ST&&ST.settings&&document.querySelector('#view').children.length);
      await plan('bike','vo2');await tap('.k-row','Send to…');const r=await ev(()=>[...document.querySelectorAll('.sheet .k-row')].map(e=>e.textContent));must(/Karoo/.test(r[0])&&/last time/.test(r[0]),r.join('|'));is(r.length,5);
    });
    await t('Garmin: a FIT file, 14-byte header and the .FIT mark',async()=>{
      await plan('bike','vo2');await tap('.k-row','Send to…');await tap('.sheet .k-row','Garmin');const f=await file('Download the file');is(f.name,'Hills 5 3.fit');is([f.body[0],f.body.slice(8,12).toString()],[14,'.FIT']);
    });
    await t('steps by heart rate are never turned into watts: the reason, and Garmin instead',async()=>{
      await plan('bike','endurance',{aim:'hr'});await tap('.k-row','Send to…');await tap('.sheet .k-row','Zwift');const s=await sheetText();must(/steps by heart rate/.test(s)&&!/Download/.test(s),s);await tap('.sheet .k-btn','Garmin');must(/Download the file/.test(await sheetText()),await sheetText());
    });
    await t('a step by distance names distance as the reason',async()=>{
      await plan('bike','endurance',{dist:1});await tap('.k-row','Send to…');await tap('.sheet .k-row','ROUVY');must(/steps by distance/.test(await sheetText()),await sheetText());
    });
    await t('by heart rate and by distance at once: both reasons, and the steps by name',async()=>{
      await plan('bike','endurance',{dist:1,aim:'hr'});await ev(()=>{ST.cal.c.steps[0].tgt={m:'power',lo:50,hi:60};save();wsPlace('c','zwift')});const s=await sheetText();must(/heart rate and by distance/.test(s)&&/Warm-up 5 km/.test(s)&&/Work/.test(s),s);
    });
    await t('Back from the threshold screen comes back to the sheet',async()=>{
      await plan('bike','vo2',{noThr:1});await ev(()=>wsPlace('c','garmin'));await wait();await tap('.sheet .k-btn','Set the threshold');await ev(()=>navBack());await wait();must(/not set yet/.test(await sheetText()),'the sheet did not come back');await ev(()=>closeSheet());
    });
    await t('no threshold: Zwift still gets percent, Garmin asks for the threshold and leads to it',async()=>{
      await plan('bike','vo2',{noThr:1});await tap('.k-row','Send to…');await tap('.sheet .k-row','Zwift');let s=await sheetText();must(/Download/.test(s)&&!/null|NaN|250 W/.test(s),s);
      await tap('.sheet .k-btn','Another place');await tap('.sheet .k-row','Garmin');must(/not set yet/.test(await sheetText()),await sheetText());await tap('.sheet .k-btn','Set the threshold');is(await ev(()=>NAV[NAV.length-1].screen),'thrEdit');
    });
    await t('a phone shares the file; closing the share window leaves everything as it was',async()=>{
      await ev(()=>{window._mm=matchMedia;window.matchMedia=q=>q==='(pointer:coarse)'?{matches:true}:_mm.call(window,q);navigator.canShare=()=>true;navigator.share=o=>{window._sh=o.files[0].name;return window._no?Promise.reject(new DOMException('x','AbortError')):Promise.resolve()}});
      await plan('bike','vo2');await ev(()=>{window._no=1;wsPlace('c','zwift')});await wait();await tap('.sheet .k-btn','Share the file');is(await ev(()=>[_sh,!!SHEET]),['Hills 5 3.zwo',true]);
      await ev(()=>{window._no=0});await tap('.sheet .k-btn','Share the file');is(await ev(()=>!!SHEET),false);await ev(()=>{window.matchMedia=_mm});
    });
    await t('a run offers a Garmin only; a swim too, for the pool it is swum in',async()=>{
      await plan('run','endurance');await ev(()=>{ST.thr={r:{id:'r',kind:'pace',sport:'run',v:300,from:'2026-01-01',at:1,src:'typed',off:false}}});await tap('.k-row','Send to…');const s=await sheetText();must(/NewFiles/.test(s)&&/Download/.test(s)&&!/Another place/.test(s),s);
      await ev(()=>{viewSet('send.to','zwift')});await file('Download the file');is(await ev(()=>viewOf('send.to','')),'zwift');
      /* The pool's length stands in the file in centimetres, low byte first: 25 m = 2500 = C4 09, 50 m = 5000 = 88 13. */
      await plan('swim','endurance');await ev(()=>{ST.thr={s:{id:'s',kind:'css',sport:'swim',v:1.2,from:'2026-01-01',at:1,src:'typed',off:false}}});await tap('.k-row','Send to…');const q=await sheetText();must(/Pool Swim/.test(q)&&/Your pool/.test(q)&&!/Another place/.test(q),q);
      const m25=Buffer.from([0xC4,0x09]),m50=Buffer.from([0x88,0x13]);
      const a=(await file('Download the file')).body;is([a.includes(m25),a.includes(m50)],[true,false]);
      await tap('.sheet button','50 m');const b=(await file('Download the file')).body;is([b.includes(m25),b.includes(m50)],[false,true]);
    });
    await t('no error on the page',()=>is(P.errors,[]));
  }catch(e){fail++;console.log('FAIL '+e.stack)}
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
