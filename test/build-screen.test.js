/* OVERHUMAN — building a workout by taps (ui/screen-build.js). Spec: docs/team/specs/bike.md 4 (7).
   On paper, threshold 250 W: zone 4 is 91–105 %, so 228–263 W; the template "Short hard 5 × 3" is 12 + 5 × (3 + 3) + 8 = 50 min;
   with one repeat fewer 44 min.
     node test/build-screen.test.js */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const t=(n,f)=>Promise.resolve().then(f).then(()=>{pass++;console.log('PASS '+n)},e=>{fail++;console.log('FAIL '+n+': '+e.message)});
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-10T09:00:00+01:00',page:{viewport:{width:390,height:844},hasTouch:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser\n\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), wait=n=>p.waitForTimeout(n||350), text=s=>ev(s=>[...document.querySelectorAll(s)].map(e=>e.textContent).join(' | ').replace(/[\u00a0\u202f]/g,' '),s);
  const tap=async(sel,txt)=>{const ok=await ev(([s,x])=>{const e=[...document.querySelectorAll(s)].find(b=>b.offsetParent!==null&&((b.getAttribute('aria-label')||'')+' '+b.textContent).replace(/\u00a0/g,' ').includes(x||''));if(!e)return false;e.click();return true},[sel,txt||'']);must(ok,'nothing to tap: '+sel+' '+(txt||''));await wait()};
  const reset=(sp)=>ev(sp=>{closeSheet();ST.cal={};ST.stw=[];ST.forms={};ST.thr={p:{id:'p',kind:'power',sport:'bike',v:250,from:'2026-01-01',at:1,src:'typed',off:false}};save();TAB='train';NAV=[];go('cal');go('calAdd',{sport:sp||'bike',date:'2026-12-12'})},sp).then(()=>wait());
  const steps=()=>ev(()=>JSON.parse(JSON.stringify(SB.steps),(k,v)=>k==='id'?undefined:v)), cal=()=>ev(()=>calList().map(x=>[x.date,x.name,Math.round(stwTotals(x,x.date).sec/60)])), where=()=>ev(()=>NAV[NAV.length-1].screen);
  try{
    await t('from "Plan a workout": a template, one repeat fewer, on the chosen day and in My workouts',async()=>{
      await reset();await tap('.k-row','Build your own');is(await where(),'calEdit');await tap('.k-chip','Template');await tap('.sheet .cal-tpl','Short hard');must((await text('.cal-four')).startsWith('50 min'),await text('.cal-four'));
      await tap('.sb-rep button','One repeat fewer');must((await text('.cal-four')).startsWith('44 min'),await text('.cal-four'));await p.fill('#sb_n','Tuesday hills');await tap('.k-bar .k-btn','Add to Sat 12 Dec');
      is(await cal(),[['2026-12-12','Tuesday hills',44]]);is(await where(),'cal');is(await ev(()=>stwList().map(w=>w.name)),['Tuesday hills']);
    });
    await t('one step by taps: kind, length, zone with its watts, exact range',async()=>{
      await reset();await tap('.k-row','Build your own');await tap('.sb-node .k-row','Work · 30 min');must(/228–263 W/.test(await text('.sheet .k-row')),await text('.sheet .k-row'));
      await tap('.sheet .k-row','4 · Threshold');await tap('.sheet button','Shorter');await tap('.sheet button','To higher');await tap('.sheet .k-segrow button','Warm-up');
      is((await steps())[1],{k:'warm',dur:{t:'time',v:1740},tgt:{m:'power',lo:91,hi:106}});await tap('.sheet .k-btn','Done');must(!(await ev(()=>!!SHEET)),'the sheet stayed');
    });
    await t('the lower edge pushed over the upper one takes it along: never a range upside down',async()=>{
      await ev(()=>{const id=safeId(SB.steps[1].id);sbStep(id);for(let i=0;i<20;i++)sbEdge(id,'lo',1)});const g=(await steps())[1].tgt;is([g.lo,g.hi],[111,111]);
    });
    await t('a removed step comes back with Undo, in its place',async()=>{
      await reset();await tap('.k-row','Build your own');const was=await steps();await tap('.sb-node .k-row','Work');await tap('.sheet .k-row','Remove the step');is((await steps()).length,2);await tap('#island button','Undo');is(await steps(),was);
    });
    await t('the last step of a repeat takes the empty repeat with it; the very last step cannot be removed',async()=>{
      await reset();await tap('.k-row','Build your own');await ev(()=>{sbSet(stwIds([stwR(3,[stwS('work',2,'power',100)]),stwS('cool',5,'power',50)]))});await tap('.sb-list.in .k-row','Work');await tap('.sheet .k-row','Remove the step');is((await steps()).map(x=>x.k),['cool']);
      await tap('.sb-node .k-row','Cool-down');must(!/Remove the step/.test(await text('.sheet .k-row')),'an empty workout is offered');await ev(()=>closeSheet());
    });
    await t('held and dragged, a step changes places; with buttons too',async()=>{
      await reset();await tap('.k-row','Build your own');await ev(()=>scrollTo(0,0));const b=await p.locator('.sb-node').first().boundingBox();
      await p.mouse.move(b.x+60,b.y+20);await p.mouse.down();await wait(500);await p.mouse.move(b.x+60,b.y+50,{steps:4});await p.mouse.move(b.x+60,b.y+95,{steps:4});await p.mouse.up();await wait(500);is((await steps()).map(x=>x.k),['work','warm','cool']);
      await tap('.sb-node .k-row','Warm-up');await tap('.sheet .k-row','Move up');is((await steps()).map(x=>x.k),['warm','work','cool']);await ev(()=>closeSheet());
    });
    await t('aimed by heart rate the zones stay the same ones',async()=>{
      await ev(()=>sbTpl('vo2'));const z=()=>ev(()=>stwFlat(SB.steps).map(s=>sbZone(s))), was=await z();await tap('.k-segrow button','Heart rate');is(await z(),was);is(await ev(()=>[...new Set(stwFlat(SB.steps).map(s=>s.tgt.m))]),['hr']);
    });
    await t('what is being built is there after iOS stops the app, and Back does not add it',async()=>{
      await reset();await tap('.k-row','Build your own');await ev(()=>sbTpl('sweetspot'));await wait(600);const was=await steps();await p.reload();await p.waitForFunction(()=>typeof ST!=='undefined'&&ST.thr);await wait(700);
      await ev(()=>{closeSheet();NAV=[];go('cal');go('calAdd',{sport:'bike'});go('calEdit',{sport:'bike'})});await wait(500);is(await steps(),was);await ev(()=>navBack());is(await cal(),[]);
    });
    await t('the steps of a planned workout change for that day only, and Save shows only after a change',async()=>{
      await reset();await ev(()=>{NAV=[];go('cal');const w=stwFromTpl('vo2','bike');calSeries({date:'2026-12-12'},2,w);go('calItem',{id:calList()[0].id})});await wait();await tap('.k-row','Change the steps');must(await ev(()=>{const b=document.querySelector('.k-bar .k-btn');return b.classList.contains('k-idle')}),'Save with nothing changed');
      await tap('.sb-rep button','One repeat more');must(await ev(()=>!document.querySelector('.k-bar .k-btn').classList.contains('k-idle')),'no Save after a change');await tap('.k-bar .k-btn','Save');
      is((await cal()).map(x=>[x[0],x[2]]),[['2026-12-12',56],['2026-12-19',50]]);is(await where(),'calItem');
    });
    await t('one of My workouts is changed and removed, what stands in the calendar stays',async()=>{
      await reset();await ev(()=>{stwSave(Object.assign(stwFromTpl('vo2','bike'),{name:'Mine'}));calPut({date:'2026-12-12'},stwList()[0]);render()});await tap('.sb-mine .iconbtn','Change: Mine');await tap('.sb-rep button','One repeat fewer');await tap('.k-bar .k-btn','Save');is(await ev(()=>stwTotals(stwList()[0]).sec/60),44);is((await cal())[0][2],50);
      await tap('.sb-mine .iconbtn','Change: Mine');await tap('.k-btn','Remove from My workouts');is(await ev(()=>stwList().length),1,'gone unasked');await tap('.sheet .btn','Remove');is(await ev(()=>stwList().length),0);is((await cal()).length,1);
    });
    await t('a swim is built in metres; without a threshold the screen offers to set one and draws no invented pace',async()=>{
      await reset('swim');await tap('.k-row','Build your own');await tap('.sb-node .k-row','Work');await tap('.sheet .k-segrow button','Distance');await tap('.sheet button','Longer');is((await steps())[1].dur,{t:'dist',v:225});must(/225 m/.test(await text('.sheet h3')),await text('.sheet h3'));await ev(()=>closeSheet());
      must(/Set your threshold/.test(await text('.k-row')),'no offer');must(/^—/.test(await text('.cal-four')),'a time out of nothing: '+await text('.cal-four'));
    });
    await t('"Other" has no steps to build: the row is not offered, so it cannot turn into a bike workout',async()=>{
      await reset('other');must(!(await text('.k-row')).includes('Build your own'),'offered');
    });
    await t('heart rate and back to power brings the exact targets back; the change has Undo',async()=>{
      const open=async()=>{await reset();await tap('.k-row','Build your own');await ev(()=>sbTpl('sweetspot'));await wait()};
      await open();const was=(await steps());await tap('.k-segrow button','Heart rate');must(JSON.stringify(await steps())!==JSON.stringify(was),'no change');await tap('.k-segrow button','Power');is(await steps(),was);
      await tap('.k-segrow button','Heart rate');await tap('#island button','Undo');is(await steps(),was);
    });
    await t('90 seconds and 90 minutes read differently',async()=>{
      await ev(()=>sbSet(stwIds([stwS('work',90),stwS('cool',1.5)])));await wait();const s=await text('.sb-node .k-row');must(/Work · 90 min/.test(s)&&/Cool-down · 1 min 30 s/.test(s),s);
    });
    await t('with a step without a target the load is unknown, as in the calendar, not 0',async()=>{
      const s=await text('.cal-four');must(/—load/.test(s),s);
    });
    await t('no targets at all: the measure can still be chosen, and the next zone is of it',async()=>{
      await tap('.k-segrow button','Heart rate');await ev(()=>sbHard(safeId(SB.steps[0].id),2));is((await steps())[0].tgt.m,'hr');await ev(()=>closeSheet());
    });
    await t('the top heart-rate zone ends at the highest pulse, not at 150 % of the threshold',async()=>{
      /* threshold 170, highest 187: 187 / 170 = 110 % */
      const hi=await ev(()=>{ST.thr.h={id:'h',kind:'hr',sport:'all',v:170,from:'2026-01-01',at:1,src:'typed',off:false};ST.thr.m={id:'m',kind:'max',sport:'all',v:187,from:'2026-01-01',at:1,src:'typed',off:false};save();return sbTgt('hr',5).hi});is(hi,110);
    });
    await t('30 minutes at 102-105 % are above the threshold',async()=>{
      await ev(()=>sbSet(stwIds([stwS('work',30,'power',102,105)])));await wait();must(/30 minabove threshold/.test(await text('.cal-four')),await text('.cal-four'));
    });
    await t('Undo goes with the next change, so it cannot take that one back too',async()=>{
      await ev(()=>{sbSet(stwIds([stwS('warm',10,'power',50,60),stwR(3,[stwS('work',5,'power',90,95)]),stwS('cool',5,'power',50,55)]));sbOpenRep(safeId(SB.steps[1].id))});must(/Undo/.test(await text('#island')),'no Undo');await ev(()=>{sbLong(safeId(SB.steps[0].id),1);closeSheet()});must(!/Undo/.test(await text('#island')),'Undo stayed');is((await steps())[0].dur.v,660);
    });
    await t('exact targets come back even when a length was changed in between',async()=>{
      await ev(()=>{sbTpl('sweetspot')});const g=await ev(()=>stwFlat(SB.steps).map(x=>x.tgt));await tap('.k-segrow button','Heart rate');await ev(()=>{sbLong(safeId(SB.steps[0].id),1);closeSheet()});await tap('.k-segrow button','Power');is(await ev(()=>stwFlat(SB.steps).map(x=>x.tgt)),g);
    });
    await t('a draft opened for another day or other weeks: the screen stands still and the steps are there',async()=>{
      await reset();await tap('.k-row','Build your own');await ev(()=>{sbLong(safeId(SB.steps[0].id),1);closeSheet()});await wait(400);await ev(()=>navBack());await wait();await tap('.k-segrow button','8 weeks');await tap('.k-row','Build your own');await wait();
      const n=await ev(()=>new Promise(ok=>{let n=0;const v=document.querySelector('#view'),o=new MutationObserver(()=>n++);o.observe(v,{childList:true,subtree:true});setTimeout(()=>{o.disconnect();ok(n)},700)}));is(n,0);is((await steps())[0].dur.v,660);must(/Add 8/.test(await text('.k-bar')),'weeks');
    });
    await t('a draft of a planned workout comes back when the plan is the same, also after a reload',async()=>{
      await ev(()=>{ST.cal={};calPut({date:'2026-12-14'},stwFromTpl('vo2','bike'));const x=calList()[0];NAV=[];go('cal');go('calItem',{id:x.id});go('calEdit',{cal:x.id})});await wait(400);await ev(()=>{sbLong(safeId(SB.steps[0].id),1);closeSheet()});await wait(500);
      await ev(()=>{navBack();go('calEdit',{cal:calList()[0].id})});await wait(400);is((await steps())[0].dur.v,780);must(!/unsaved changes/.test(await text('.k-row')),'called outdated');
      await p.reload();await p.waitForFunction(()=>typeof ST==='object'&&ST&&document.querySelector('#view').children.length);await ev(()=>{closeSheet();NAV=[];go('cal');go('calEdit',{cal:calList()[0].id})});await wait(500);is((await steps())[0].dur.v,780);
    });
    await t('a name made by the app follows the steps',async()=>{
      await ev(()=>{sbSet(stwIds([stwS('work',30,'power',65,75)]))});await tap('.k-bar .k-btn','Save');is((await cal())[0][1],'Endurance 30 min');
      await ev(()=>go('calEdit',{cal:calList()[0].id}));await wait();await ev(()=>{sbLong(safeId(SB.steps[0].id),1);closeSheet()});await tap('.k-bar .k-btn','Save');is((await cal())[0][1],'Endurance 35 min');
    });
    await t('a plan changed by another device while the builder is open: the new plan, and the work so far one tap away',async()=>{
      await ev(()=>go('calEdit',{cal:calList()[0].id}));await wait();await ev(()=>{sbLong(safeId(SB.steps[0].id),1);closeSheet()});await wait();await ev(()=>{calSet(calList()[0].id,{steps:stwIds([stwS('work',20,'power',60,70)])});renderBg()});await wait();
      is((await steps())[0].dur.v,1200);await tap('.k-row','unsaved changes');is((await steps())[0].dur.v,2400);
    });
    await t('a done one keeps its steps: neither a draft nor the series rewrites it',async()=>{
      await ev(()=>{ST.cal={};calSeries({date:'2026-12-10'},3,stwFromTpl('endurance','bike'));const l=calList().sort((a,b)=>a.date<b.date?-1:1);ST.activities.push({id:'dn',type:'bike',date:today(),dur:75,pw:160,source:'garmin'});calFact(l[0].id,{k:'act',id:'dn'});calSet(l[1].id,{date:today()});NAV=[];go('cal');go('calEdit',{cal:l[0].id})});await wait(400);
      must(/stay as they are/.test(await text('#view')),await text('#view'));
      await ev(()=>{const l=calList().filter(x=>!x.fact).sort((a,b)=>a.date<b.date?-1:1);NAV=[];go('cal');go('calEdit',{cal:l[0].id})});await wait(400);must(/1 more/.test(await text('.k-row')),await text('.k-row'));await ev(()=>{sbLong(safeId(SB.steps[0].id),1);closeSheet()});await tap('.k-row','later ones');await tap('.k-bar .k-btn','Save');
      const r=await ev(()=>calList().map(x=>[!!x.fact,x.steps[0].dur.v]));is(r.filter(x=>x[0]).length,1);const d=r.find(x=>x[0])[1];must(r.filter(x=>!x[0]).every(x=>x[1]>d),JSON.stringify(r));
    });
    await t('saved without the tick and ticked later: still one in My workouts',async()=>{
      await ev(()=>{ST.stw=[];ST.cal={};const w=stwSave({id:'mine',name:'Mine',sport:'bike',tpl:'',steps:stwFromTpl('vo2','bike').steps});calPut({date:'2026-12-14'},w)});
      for(const tick of [0,1]){await ev(()=>{NAV=[];go('cal');go('calEdit',{cal:calList()[0].id})});await wait(400);await ev(()=>{sbLong(safeId(SB.steps[0].id),1);closeSheet()});if(tick)await tap('.k-row','My workouts too');await tap('.k-bar .k-btn','Save')}
      is(await ev(()=>stwList().map(w=>w.name)),['Mine']);await reset();await tap('.k-row','Build your own');await wait();
    });
    await t('more than 500 steps is said as steps, not as a day',async()=>{
      await ev(()=>sbSet([stwR(84,Array.from({length:6},()=>stwS('work',.5)))]));await wait(100);must(/500 steps/.test(await text('#island')),await text('#island'));
    });
    await t('eight weeks chosen: the button says so, and a draft carried on after a restart keeps the day and the weeks',async()=>{
      await reset();await tap('.k-segrow button','8 weeks');await tap('.k-row','Build your own');must(/Add 8, weekly from Sat 12 Dec/.test(await text('.k-bar')),await text('.k-bar'));await ev(()=>sbRep&&sbLong(safeId(SB.steps[1].id),1));await ev(()=>closeSheet());await wait(500);
      await ev(()=>{NAV=[];SB=null;render();const id=Object.keys(ST.forms).find(k=>/^sb:n/.test(k));FORM_DEFS.sb.open({},id)});await wait(500);must(/Add 8, weekly from Sat 12 Dec/.test(await text('.k-bar')),await text('.k-bar'));
      await tap('.k-bar .k-btn','Add 8');const c=await cal();is([c.length,c[0][0],c[7][0]],[8,'2026-12-12','2027-01-30']);must(/Endurance 35 min/.test(c[0][1]),c[0][1]);
    });
    await t('the steps of one of a series: this day, or the later ones too',async()=>{
      await ev(()=>{const x=calList().sort((a,b)=>a.date<b.date?-1:1)[2];NAV=[];go('cal');go('calItem',{id:x.id});go('calEdit',{cal:x.id})});await wait(500);await ev(()=>{sbLong(safeId(SB.steps[1].id),1);closeSheet()});await tap('.k-row','Change the later ones too');must(/5 more/.test(await text('.k-row')),await text('.k-row'));await tap('.k-bar .k-btn','Save');
      is((await cal()).sort((a,b)=>a[0]<b[0]?-1:1).map(x=>x[2]),[50,50,55,55,55,55,55,55]);
    });
    await t('a plan out of My workouts: ticked, that same one changes and no second one appears',async()=>{
      await ev(()=>{const x=calList()[0];NAV=[];go('cal');go('calItem',{id:x.id});go('calEdit',{cal:x.id})});await wait(500);const had=await ev(()=>stwList().length);
      await ev(()=>{ST.stw=[];const w=stwSave({id:'mine',name:'Mine',sport:'bike',tpl:'',steps:stwFromTpl('vo2','bike').steps});ST.cal={};calPut({date:'2026-12-14'},w);const x=calList()[0];NAV=[];go('cal');go('calItem',{id:x.id});go('calEdit',{cal:x.id})});await wait(500);
      await ev(()=>{sbLong(safeId(SB.steps[0].id),1);closeSheet()});await tap('.k-row','Change it in My workouts too');await tap('.k-bar .k-btn','Save');is(await ev(()=>stwList().map(w=>[w.id,w.name,w.steps[0].dur.v])),[['mine','Mine',780]]);
    });
    await t('a cleared name stays cleared, and the workout is called by its main part',async()=>{
      await ev(()=>{const x=calList()[0];NAV=[];go('cal');go('calItem',{id:x.id});go('calEdit',{cal:x.id})});await wait(500);await p.fill('#sb_n','');await tap('.sb-rep button','One repeat more');is(await ev(()=>$('#sb_n').value),'');await tap('.k-bar .k-btn','Save');is((await cal())[0][1],'Above threshold 6 × 3 min');
    });
    await t('the plan changed meanwhile: the new one is shown, the draft is one tap away',async()=>{
      await ev(()=>{const x=calList()[0];go('calEdit',{cal:x.id})});await wait(500);await tap('.sb-rep button','One repeat fewer');await wait(400);await ev(()=>{navBack();calSet(calList()[0].id,{steps:stwIds([stwS('work',20,'power',60,70)]),name:'From tablet'});go('calEdit',{cal:calList()[0].id})});await wait(500);
      is(await ev(()=>[$('#sb_n').value,SB.steps.length]),['From tablet',1]);await tap('.k-row','unsaved changes');is((await steps())[1].n,5);
    });
    await t('the planned one removed meanwhile: Save says so and goes back',async()=>{
      await ev(()=>{calOff(calList()[0].id);sbSave()});await wait(100);must(/gone|no longer/i.test(await text('#island')),await text('#island'));must((await where())!=='calEdit','stayed');
    });
    await t('hostile text in a name is text',async()=>{
      await reset();await ev(()=>{stwSave(Object.assign(stwFromTpl('vo2','bike'),{id:"x');alert(1)//",name:'<img src=x onerror=alert(1)>'}));render()});must(await ev(()=>!document.querySelector('.sb-mine img')),'markup ran');await tap('.sb-mine .iconbtn');is(await ev(()=>$('#sb_n').value),'<img src=x onerror=alert(1)>');
    });
    is(P.errors,[]);
  }catch(e){fail++;console.log('FAIL '+e.message)}
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
