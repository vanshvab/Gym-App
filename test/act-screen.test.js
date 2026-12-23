/* OVERHUMAN — one workout on its own screen (ui/screen-act.js). Spec: docs/redesign/ia.md 3.2 (`act`), docs/team/specs/bike.md 4.
   The ride is a file a Garmin Edge 800 wrote (test/fixtures/rides); its numbers were read by another decoder (expected.json).
   On paper: 201 W for 37 min 42 s is 201 × 2262 = 454 662 J = 455 kJ; weighted 228 W at a threshold of 200 W is
   1.14² × 37.7/60 × 100 = 81.7, said as 82.
     node test/act-screen.test.js */
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const t=(n,f)=>Promise.resolve().then(f).then(()=>{pass++;console.log('PASS '+n)},e=>{fail++;console.log('FAIL '+n+': '+e.message)});
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
const FX=path.join(__dirname,'fixtures','rides'), FILE='garmin-edge800-indoor.fit.gz', E=JSON.parse(fs.readFileSync(path.join(FX,'expected.json'),'utf8'))[FILE], S=E.sessions[0];
const BYTES=[...zlib.gunzipSync(fs.readFileSync(path.join(FX,FILE)))];
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-10T19:00:00+01:00',page:{viewport:{width:390,height:844},timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser\n\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), wait=n=>p.waitForTimeout(n||350), text=s=>ev(s=>[...document.querySelectorAll(s)].map(e=>e.textContent).join(' | ').replace(/[\u00a0\u202f]/g,' '),s);
  const reset=()=>ev(b=>{closeSheet&&closeSheet();ST.cal={};ST.sessions=[];ST.thr={p:{id:'p',kind:'power',sport:'bike',v:200,from:'2010-01-01',at:1,src:'typed',off:false}};
    const a=rideParcel([{name:'r.fit',o:fitActivity(new Uint8Array(b))}],()=>190).acts[0];a.id='r';a.date=today();ST.activities=[a];save();TAB='train';viewSet('sport.scope','bike');NAV=[];render()},BYTES);
  const cells=()=>ev(()=>Object.fromEntries([...document.querySelectorAll('.actgrid>div')].map(d=>[d.querySelector('span').textContent.trim(),d.querySelector('b').textContent.replace(/[\u00a0\u202f]/g,' ')])));
  const plan=(steps,date)=>ev(([s,d])=>{ST.cal={c:{id:'c',at:1,off:false,date:d||today(),t:null,sport:'bike',sub:'',src:'stw',kind:'',dur:null,dist:null,zone:null,name:'Two hard tens',stw:'',steps:s,meso:null,note:'',ser:'',skip:false,fact:null,by:null}};save();render()},[steps,date]);
  const st=(k,s,lo,hi)=>({k:k,dur:{t:'time',v:s},tgt:{m:'power',lo:lo,hi:hi}});
  try{
    await t('a ride opens as a screen from the list, with the numbers of its file',async()=>{
      await reset();await ev(()=>document.querySelector('.actrow').click());await wait();is(await ev(()=>[NAV[NAV.length-1].screen,!!SHEET]),['act',false]);
      const c=await cells();is([c['Average power'],c['Weighted power'],c['Average heart rate'],c['Highest heart rate'],c.Cadence],[S.avg_power+' W',S.normalized_power+' W',S.avg_heart_rate+' bpm',S.max_heart_rate+' bpm',String(S.avg_cadence)]);
      is([c.Work,c.Time,c.Calories],['455 kJ','37 min 42 s',String(S.total_calories)]);must(/Load in the appCounted from power82/.test(await text('.k-row')),await text('.k-row'));
    });
    await t('its laps are there one by one, and no target is made up for them',async()=>{
      is(await ev(()=>[...document.querySelectorAll('.cv-t')][0].rows.length-1),E.laps);must(!/Target/.test(await text('.cv-t th')),'a target with no plan');
    });
    await t('ridden to a plan: the same laps carry its steps, targets and how many were on them',async()=>{
      const laps=await ev(()=>ST.activities[0].laps);is(laps.length,5);const g=(l,d)=>[Math.round(l.pw/2)-d,Math.round(l.pw/2)+d];
      const w=[['warm',0],['work',1],['rest',2],['work',3],['cool',4]].map(([k,i])=>st(k,laps[i].s,...g(laps[i],i===3?-10:3)));w[3].tgt={m:'power',lo:100,hi:110};     // lap 4 was 263 W; its step asks for 200–220
      await plan(w);const r=await ev(()=>[...document.querySelectorAll('.cv-t')][0].innerText);
      must(/Warm-up/.test(r)&&/Work 1/.test(r)&&/Work 2/.test(r)&&/200–220/.test(r),r);must((await text('.fm-card')).includes('1 of 2 work intervals were on target.'),await text('.fm-card'));
      must(/Two hard tens$/.test(await text('h1, .k-title')),'the plan does not name the ride');must(/Against the plan/.test(await text('.fm-card')),'no comparison');
    });
    await t('a plan whose steps are not these laps names nothing',async()=>{
      await plan([st('warm',300,50,60),st('work',1600,90,95),st('cool',300,40,50)]);must(!/Warm-up|Target/.test(await text('.cv-t')),await text('.cv-t'));
    });
    await t('a ride linked by hand to yesterday\'s plan is shown against it',async()=>{
      const d=await ev(()=>addDays(today(),-1));await plan([st('work',2262,80,100)],d);must(!/Against the plan/.test(await text('.fm-card')),'linked by itself');
      await ev(()=>{calFact('c',{k:'act',id:'r'});render()});must(/Against the plan/.test(await text('.fm-card')),'the hand link is not read');
    });
    await t('the all-time list opens the ride, and Back is the list again',async()=>{
      await reset();await ev(()=>{NAV=[{screen:'acts',params:{}}];render();actAllSheet()});await wait();await ev(()=>document.querySelector('#scrim .actrow').click());await wait(600);is(await ev(()=>[NAV[NAV.length-1].screen,!!SHEET]),['act',false]);
      await ev(()=>navBack());await wait(500);is(await ev(()=>[NAV[NAV.length-1].screen,!!document.querySelector('#scrim .actrow')]),['acts',true]);
    });
    await t('deleting asks first and goes back to where the ride was opened',async()=>{
      await reset();await ev(()=>actDetail('r'));await wait();await ev(()=>[...document.querySelectorAll('#view button')].find(b=>/Delete/.test(b.textContent)).click());await wait();is(await ev(()=>ST.activities.length),1,'gone unasked');
      await ev(()=>document.querySelector('#scrim .btn.danger').click());await wait(500);is(await ev(()=>[ST.activities.length,NAV.length]),[0,0]);
    });
    await t('a ride typed by hand with time alone draws, and claims no load',async()=>{
      await reset();await ev(()=>{ST.activities=[{id:'m',type:'bike',date:'2025-12-10',dur:45,note:'<b>rain</b>'}];save();actDetail('m')});await wait();is(await cells(),{Time:'45 min'});
      must(!/Load in the app/.test(await text('.k-row')),'a load out of nothing');must(/2025/.test(await text('.ac-head')),'the year is not said');must((await text('.card')).includes('<b>rain</b>'),'the note is not plain text');
    });
    await t('a run planned by heart rate shows the target beats and how many were on them; a single value is not counted',async()=>{
      await ev(()=>{ST.thr={h:{id:'h',kind:'hr',sport:'all',v:160,from:'2010-01-01',at:1,src:'test',off:false}};const S=(k,v,lo,hi)=>({id:k+lo,k:k,dur:{t:'time',v:v},tgt:{m:'hr',lo:lo,hi:hi}});
        ST.activities=[{id:'q',type:'run',date:today(),t:'07:00',dur:30,dist:6,hr:150,source:'garmin',laps:[{s:600,km:2,hr:130},{s:600,km:2,hr:158},{s:600,km:2,hr:120}]}];
        ST.cal={c:{id:'c',at:1,off:false,date:today(),t:null,sport:'run',sub:'',src:'stw',kind:'',dur:null,dist:null,zone:null,name:'',stw:'',steps:[S('warm',600,75,85),S('work',600,95,100),S('work',600,90,90)],meso:null,note:'',ser:'',skip:false,fact:null,by:null}};save();NAV=[];actDetail('q')});await wait();
      const r=await text('.cv-t');must(/152–160/.test(r)&&/5:00/.test(r)&&/\| 144|144120|144/.test(r)&&!/144–144/.test(r),r);must((await text('.fm-card')).includes('1 of 1 work interval was on target.'),await text('.fm-card'));   // 95–100 % of 160; 2 km in 10 min
    });
    await t('a ride logged with no time of day names the day its legs are ready, not a made-up hour; one with no load says nothing',async()=>{
      await ev(()=>{ST.cal={};ST.thr={};ST.activities=[{id:'n',type:'bike',date:today(),dur:90,rpe:8}];save();NAV=[];actDetail('n')});await wait();const a=await text('.k-row');must(/recovering until/.test(a)&&!/recovering until[^|]*\d\d:\d\d/.test(a),a);
      await ev(()=>{ST.activities=[{id:'n',type:'bike',date:today(),dur:25}].concat(Array.from({length:60},(_,k)=>({id:'h'+k,type:'bike',date:addDays(today(),-k-1),t:'08:00',dur:60,rpe:5})));save();NAV=[];actDetail('n')});await wait();must(!/What this workout changes/.test(await text('.sectitle')),'a change out of nothing');
    });
    await t('a typed threshold is not called an estimate because the sex is not set',async()=>{
      await ev(()=>{ST.profile.sex=null;ST.thr={h:{id:'h',kind:'hr',sport:'all',v:165,from:'2010-01-01',at:1,src:'typed',off:false},m:{id:'m',kind:'max',sport:'all',v:190,from:'2010-01-01',at:1,src:'typed',off:false}};ST.activities=[{id:'e',type:'bike',date:today(),dur:60,hr:140}];save();NAV=[];actDetail('e')});await wait();
      const a=await text('.k-row');must(!/threshold heart rate is an estimate/.test(a)&&/does not say your sex/.test(a),a);
    });
    is(P.errors,[]);
  }catch(e){fail++;console.log('FAIL '+e.message)}
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
