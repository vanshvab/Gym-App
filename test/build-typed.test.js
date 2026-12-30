/* OVERHUMAN — the workout builder: numbers are typed, every sport by one logic, and nothing moves under the finger
   Ivan, 24 Dec: «додавати, змінювати числа лише плюсом або мінусом. Це не окей. Я хочу ще прописувати»; «всюди треба зробити
   за однією логікою».
   Real taps on the app's own number pad. The clock is Thursday 24 Dec 2026. The numbers of a person, all by hand:
     run   threshold 4 m/s (4:10 /km); 5 laps of 1 km in 4:00 twelve days ago; otherwise easy 9 km in 50 min
     bike  threshold 250 W · swim threshold 1 m/s (1:40 /100 m) · pulse threshold 170, highest 190
     node test/build-typed.test.js */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const t=(n,f)=>Promise.resolve().then(f).then(()=>{pass++;console.log('PASS '+n)},e=>{fail++;console.log('FAIL '+n+': '+e.message)});
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-24T09:00:00+01:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser\n\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), wait=n=>p.waitForTimeout(n||320), text=s=>ev(s=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent!==null).map(e=>e.textContent).join(' | ').replace(/[\u00a0\u202f]/g,' '),s);
  // End the previous form before clearing fixtures. Its pending save can otherwise restore 9:00 between seed and open.
  const seed=()=>ev(()=>{closeSheet();TAB='train';NAV=[];go('cal');const T=today(),ago=n=>addDays(T,-n);ST.cal={};ST.stw=[];ST.forms={};ST.thr={};ST.activities=[];ST.injuries=[];if(ST.profile)ST.profile.limb=[];
    thrSet('pace','run',4,ago(200));thrSet('power','bike',250,ago(200));thrSet('css','swim',1,ago(200));thrSet('hr','all',170,ago(200));thrSet('max','all',190,ago(200));thrSet('rest','all',50,ago(200));
    for(let i=1;i<=20;i++)ST.activities.push({id:'r'+i,type:'run',date:ago(i*3),dur:50,dist:9});ST.activities.push({id:'ri',type:'run',date:ago(12),dur:45,dist:9,laps:[1,2,3,4,5].map(()=>({s:240,km:1}))});save()});
  const R=`r=>stwIds([stwS('warm',10,'pace',70),stwR(4,[stwS('work',3,'pace',95,98),stwS('rest',2,'pace',40,77)]),stwS('cool',10,'pace',70)])`;
  const open=async(sp,steps)=>{await seed();await ev(([sp,js])=>{go('calEdit',{sport:sp,date:today()});if(js)sbSet((0,eval)(js)())},[sp,steps||'']);await wait()};
  const step=async i=>{await p.locator('.sb-st').nth(i).tap();await wait()}, keys=async s=>{for(const k of s)await p.tap('#kpad [data-k="'+k+'"]')}, key=k=>p.tap('#kpad [data-k="'+k+'"]');
  const type=async(id,s)=>{await p.tap('#'+id);await wait(260);await keys(s)}, val=id=>ev(i=>$('#'+i).value,id), leaf=i=>ev(i=>JSON.parse(JSON.stringify(stwFlat(SB.steps)[i],(k,v)=>k==='id'?undefined:v)),i), seg=async w=>{await wait(650);await ev(w=>{const b=[...document.querySelectorAll('.sb button')].find(b=>b.textContent.trim()===w);b.click()},w);await wait()};
  try{
    /* ---------- typing ---------- */
    await t('9 0 typed as a length is 90 minutes: kept at once, written as 1:30:00 on leaving the field; 3:00 is three minutes',async()=>{
      await open('run',R);await step(1);await type('sb_d','90');is((await leaf(1)).dur,{t:'time',v:5400});is(await val('sb_d'),'90','what is typed stays as typed');await key('next');is(await val('sb_d'),'1:30:00');
      await type('sb_d',['3',':','0','0']);await key('hide');is([await val('sb_d'),(await leaf(1)).dur.v],['3:00',180]);await type('sb_d',['1','2',':','3','0']);await key('hide');is((await leaf(1)).dur.v,750);
      await ev(()=>{const c=sbCur();if(c)sbStep(safeId(c.id))});await wait();must(/12 min 30 s/.test(await text('.sb-st')),await text('.sb-st'));
    });
    await t('a pace typed as 4 1 0 is read back as 4:10, here, in the list and after opening the step again',async()=>{
      await open('run',R);await step(1);await type('sb_a','410');await key('next');await keys(['4',':','2','5']);await key('next');must(await ev(()=>!document.querySelector('#kpad')),'Done on the last field puts the pad away');
      is([await val('sb_a'),await val('sb_b')],['4:10','4:25']);await ev(()=>{const c=sbCur();if(c)sbStep(safeId(c.id))});await wait();must(/4:10–4:25 \/km/.test(await text('.sb-st')),await text('.sb-st'));await step(1);is([await val('sb_a'),await val('sb_b')],['4:10','4:25']);
    });
    await t('the slow number typed first is turned the right way round; one typed past the other takes it along; the same twice is one number',async()=>{
      await open('run',R);await step(1);await type('sb_a','500');await key('hide');is([await val('sb_a'),await val('sb_b')],['5:00','5:00'],'the 4:23 that was there');
      await type('sb_a','530');await key('next');await keys('450');await key('hide');is([await val('sb_a'),await val('sb_b')],['4:50','5:30']);
      await type('sb_a','445');await key('next');await keys('445');await key('hide');await ev(()=>{const c=sbCur();if(c)sbStep(safeId(c.id))});await wait();must(/Work4:45 \/km/.test(await text('.sb-st')),await text('.sb-st'));
    });
    await t('what is no number is never kept: the last good one comes back on leaving',async()=>{
      await open('run',R);await step(1);const was=await leaf(1), a=await val('sb_a');await type('sb_a','9');is(await ev(()=>$('#sb_a').getAttribute('aria-invalid')),null);await ev(()=>{const c=sbCur();if(c)sbStep(safeId(c.id))});
      await open('run',R);await step(1);is(await val('sb_a'),a,'fresh run before invalid input');await type('sb_a',['4',':','7','5']);is(await ev(()=>$('#sb_a').getAttribute('aria-invalid')),'true');await key('hide');is(await val('sb_a'),a);is(await leaf(1),was,'nor the 4:07 on the way to 4:75');is(await ev(()=>$('#sb_a').hasAttribute('aria-invalid')),false);
    });
    await t('an emptied edge is no limit on that side',async()=>{
      await open('bike');await step(1);await type('sb_b',['del']);await key('hide');is((await leaf(1)).tgt.hi,150);is(await val('sb_b'),'');await ev(()=>{const c=sbCur();if(c)sbStep(safeId(c.id))});await wait();must(/from 163 W/.test(await text('.sb-st')),await text('.sb-st'));
    });
    await t('the pad\u2019s − and + move a pace by 5 seconds, watts by 5, a pulse by 1, a length as the round buttons do',async()=>{
      await open('run',R);await step(1);await type('sb_a','420');await key('up');is(await val('sb_a'),'4:25');await key('dn');await key('dn');is(await val('sb_a'),'4:15');await key('hide');
      await p.tap('#sb_d');await key('up');is(await val('sb_d'),'4:00');await key('hide');await wait(700);await p.tap('.sb-pm');is([await val('sb_d'),(await leaf(1)).dur.v],['3:00',180]);
      await open('bike');await step(1);await type('sb_a','200');await key('up');is(await val('sb_a'),'205');await key('hide');await seg('Heart rate');const h=+(await val('sb_a'));await p.tap('#sb_a');await key('up');is(+(await val('sb_a')),h+1);
    });
    await t('how many times is typed too: 12, and the total follows',async()=>{
      await open('run',R);await p.locator('.sb-n input').tap();await wait(260);await keys('12');is(await ev(()=>SB.steps[1].n),12);must(/1 h 20 min/.test(await text('.sb-sum')),await text('.sb-sum'));is(await ev(()=>$('#sb_n').placeholder),'Intervals 12 × 3 min');await key('next');
      await p.locator('.sb-n input').tap();await wait(260);await keys('0');await key('hide');is([await ev(()=>SB.steps[1].n),await ev(()=>document.querySelector('.sb-n input').value)],[12,'12'],'no zero repeats');
    });
    await t('under a typed pace stands its zone, and it follows the number: 4:15 is the threshold, 5:10 endurance',async()=>{
      /* threshold 4:10 = 250 s: 255 s is 98 %; 310 s is 81 % */
      await open('run',R);await step(1);await type('sb_a','415');await key('next');await keys('415');await key('hide');await wait(600);must(/4 · Threshold/.test(await text('#sb_stv')),await text('#sb_stv'));
      await wait(200);await type('sb_b','510');await key('hide');await type('sb_a','510');await key('hide');await wait(600);must(/2 · Endurance/.test(await text('#sb_stv')),await text('#sb_stv'));
    });
    await t('a length typed with three digits is one change back, by a tap on the arrow',async()=>{
      await open('run',R);await step(1);await type('sb_d','120');await key('hide');is((await leaf(1)).dur.v,7200);await wait(700);await ev(()=>scrollTo(0,0));await wait();await p.tap('#sb_undo');await wait();is((await leaf(1)).dur.v,180);is(await ev(()=>!!sbCur()),true,'the step folded');
    });
    /* ---------- one logic for every sport ---------- */
    for(const [sp,first,typed,back,list] of [['run','Pace','355','3:55','3:55'],['bike','Power','260','260','260'],['swim','Pace','130','1:30','1:30'],['other','Heart rate','150','150','150']])await t(sp+': the same screen, its own measure and heart rate, typed and read back; a zone shows its real numbers',async()=>{
      await open(sp);await step(1);const m=await ev(()=>[...document.querySelectorAll('#sbhow button, [data-seg="sbhow"] button')].map(b=>b.textContent.trim()).filter(Boolean)), all=await text('.sb button');
      for(const w of [first,'Heart rate','Zone','Time','Distance'])must(all.includes(w),sp+' has no '+w+': '+all);
      if(sp==='other')must(!/Power|Pace/.test(all),all);
      await seg(first);await type('sb_a',typed);await key('next');await keys(typed);await key('hide');is([await val('sb_a'),await val('sb_b')],[back,back],m.join());
      await ev(()=>{const c=sbCur();if(c)sbStep(safeId(c.id))});await wait();must((await text('.sb-st')).includes(list),await text('.sb-st'));await step(1);await seg('Zone');const z=await text('.sb-zs');must(({run:/2 · Endurance\S*.*\/km/,bike:/2 · Endurance.*W/,swim:/2 · Endurance.*\/100 m/,other:/2 · Endurance.*bpm/})[sp].test(z)&&!/%/.test(z),z);
    });
    await t('a distance: 1,5 is a kilometre and a half on a run, 200 is metres in the pool',async()=>{
      await open('run',R);await step(1);await seg('Distance');await type('sb_d',['1','.','5']);await key('hide');is((await leaf(1)).dur,{t:'dist',v:1500});await open('swim');await step(1);await seg('Distance');await type('sb_d','400');await key('hide');is((await leaf(1)).dur,{t:'dist',v:400});
    });
    await t('without a threshold: zones and by feel, and a quiet way to set it, and nothing invented',async()=>{
      await open('run',R);await ev(()=>{ST.thr={};save();render()});await step(1);must(/Zone/.test(await text('.sb button'))&&/1 · Easy/.test(await text('.sb-zs')),'no zones');must(!/\/km/.test(await text('.sb')),await text('.sb'));await seg('Pace');must(/Set your threshold/.test(await text('.k-row')),'no way');await p.tap('.k-row:has-text("Set your threshold")');await wait();is(await ev(()=>NAV[NAV.length-1].screen),'thrEdit');await ev(()=>navBack());await wait();is(await ev(()=>[NAV[NAV.length-1].screen,!!sbCur()]),['calEdit',true],'back on the open step');
    });
    await t('no threshold: 4:30 to 4:10 typed all the same, read back in the list and after opening again; no zone and no load is said; a threshold set later leaves it 4:10–4:30',async()=>{
      await open('run',R);await ev(()=>{ST.thr={};save();render()});await step(1);await seg('Pace');await type('sb_a','410');await key('next');await keys(['4',':','3','0']);await key('hide');is([await val('sb_a'),await val('sb_b')],['4:10','4:30']);
      is(await ev(()=>[stwZ(sbCur().tgt),stwTotals({sport:'run',steps:SB.steps}).load]),[0,null]);await ev(()=>{const c=sbCur();sbStep(safeId(c.id))});await wait();const row=()=>ev(()=>document.querySelectorAll('.sb-st')[1].textContent);must(/4:10–4:30 \/km/.test(await row()),await row());
      await step(1);is([await val('sb_a'),await val('sb_b')],['4:10','4:30']);await type('sb_a','4300');must(await ev(()=>$('#sb_a').getAttribute('aria-invalid'))==='true','43:00 taken');await key('hide');is(await val('sb_a'),'4:10');
      await ev(()=>{ST.thr={r:{id:'r',kind:'pace',sport:'run',v:4,from:'2026-01-01',at:Date.now(),src:'typed',off:false}};save();render()});await wait();is([await val('sb_a'),await val('sb_b')],['4:10','4:30']);is(await ev(()=>stwZ(sbCur().tgt)),4);
    });
    await t('no threshold on a bike: 200 W, + makes it 205, a rise, and by heart rate and back; the page draws it with no error',async()=>{
      await open('bike');await ev(()=>{ST.thr={};save();render()});await step(1);await seg('Power');await type('sb_a','200');await key('hide');is([await val('sb_a'),await val('sb_b')],['200','200']);
      await ev(()=>{const e=$('#sb_b');e.value=sbBump(e,1);sbAimIn(safeId(sbCur().id),e)});await ev(()=>sbLeave($('#sb_b')));is([await val('sb_a'),await val('sb_b')],['200','205']);
      await ev(()=>sbRamp(safeId(sbCur().id)));await wait();is([await val('sb_a'),await val('sb_b'),(await leaf(1)).tgt.ramp],['200','205','up']);await ev(()=>sbRamp(safeId(sbCur().id)));await wait();is([await val('sb_a'),await val('sb_b')],['200','205']);
      await seg('Heart rate');await seg('Power');is([await val('sb_a'),await val('sb_b')],['200','205']);
    });
    /* ---------- what is said ---------- */
    await t('3:20 typed for 3 minutes, the best being 4:00: said under the field with both numbers, and in the workout with one button that answers it, and Undo',async()=>{
      await open('run',R);await step(1);await type('sb_a','320');await wait(700);must(/^3:20 is too fast\. Your best pace for 3 min is 4:00 \/km\.$/.test((await text('#sb_stv')).trim()),await text('#sb_stv'));await key('hide');await ev(()=>{const c=sbCur();if(c)sbStep(safeId(c.id))});await wait();
      must(/3:20 is too fast/.test(await text('#sb_ver'))&&/4:00 \/km/.test(await text('#sb_ver')),await text('#sb_ver'));const was=await leaf(1);await p.tap('.sb-fix');await wait();must(!/too fast/.test(await text('#sb_ver')),'still said');must(/4:00–/.test(await text('.sb-st')),await text('.sb-st'));
      await ev(()=>[...document.querySelectorAll('#island button')].find(b=>/Undo/.test(b.textContent)).click());await wait();is(await leaf(1),was);
    });
    await t('advice never stops a save: too fast is saved as it is',async()=>{await ev(()=>sbSave());await wait();is(await ev(()=>calList().length),1)});
    await t('twelve repeats are longer than any run: "Keep 3 repeats" does it',async()=>{
      /* 10 min at 2.8 m/s twice = 3360 m; 3 min at 96.5 % (3.86 m/s) 694.8 m + 2 min at 58.5 % (2.34) 280.8 m = 975.6 m. Nine kilometres leave 5640 m: five. */
      await open('run',R.replace('stwR(4','stwR(12'));must(/Longer than you have ever done: 15.1 km/.test(await text('#sb_ver')),await text('#sb_ver'));await p.tap('.sb-fix');await wait();is(await ev(()=>SB.steps[1].n),5);must(/5/.test(await val((await ev(()=>document.querySelector('.sb-n input').id)))),'the box');
    });
    await t('a person with no history gets no advice',async()=>{await open('run',R);await ev(()=>{ST.activities=[];ST.thr={};save();render()});await wait();is((await text('#sb_ver')).trim(),'')});
    /* ---------- kept ---------- */
    await t('typed on the step and iOS stops the app at once: the number is there, on the same step, and Back leads to the workout',async()=>{
      await open('run',R);await wait(500);await step(1);await type('sb_a','402');await ev(()=>window.dispatchEvent(new Event('pagehide')));await p.reload();await p.waitForFunction(()=>typeof ST!=='undefined'&&ST.thr&&typeof NAV!=='undefined');await wait(900);
      await ev(()=>{if(!NAV.length||NAV[NAV.length-1].screen!=='calEdit'){NAV=[];TAB='train';go('cal');go('calEdit',{sport:'run',date:today(),open:'1.0'})}});await wait(600);is([await val('sb_a'),await val('sb_d')],['4:02','3:00']);await ev(()=>{const c=sbCur();if(c)sbStep(safeId(c.id))});await wait();must(/4:02–/.test(await text('.sb-st')),await text('.sb-st'));
    });
    await t('folding a step returns to the same place of the workout',async()=>{
      await open('run',`r=>stwIds([1,2,3,4,5,6,7,8,9,10,11,12,13,14].map(i=>stwS('work',i,'pace',80,85)))`);await ev(()=>scrollTo(0,420));await wait();const row=()=>ev(()=>[...document.querySelectorAll('.sb-st')].map(e=>Math.round(e.getBoundingClientRect().top)));const y=(await row())[7], sy=await ev(()=>scrollY);must(sy>300&&y>60&&y<600,'not scrolled '+sy+' '+y);
      const at=()=>p.touchscreen.tap(195,y+20);await at();await wait();is([(await row())[7],await ev(()=>SB.steps.indexOf(sbCur()))],[y,7],'the tapped row moved as it opened');await at();await wait(700);is([(await row())[7],await ev(()=>scrollY),await ev(()=>sbCur())],[y,sy,null]);
      await at();await wait(700);const z=(await row())[8];await ev(d=>scrollBy(0,d),z-300);await wait();const q=(await row())[8];await p.touchscreen.tap(195,q+20);await wait();is([(await row())[8],await ev(()=>SB.steps.indexOf(sbCur()))],[q,8],'the next one opened, the one above it folded: '+z);
    });
    /* ---------- nothing moves ---------- */
    const watch=async(sel,f)=>{await ev(sel=>{window.__y=[];const me=window.__on={};const f=()=>{if(__on!==me)return;const e=document.querySelector(sel);if(e)__y.push(Math.round(e.getBoundingClientRect().top*10)/10);requestAnimationFrame(f)};requestAnimationFrame(f)},sel);await f();const r=await ev(()=>{__on=null;return[Math.min(...__y),Math.max(...__y),__y.length]});return r};
    await t('while a pace is typed and the word about it comes and goes, no frame moves the field, nor the rows below it',async()=>{
      for(const s of ['#sb_a','.sb-more']){await open('run',R);await step(1);await p.tap('#sb_a');await wait(500);const r=await watch(s,async()=>{await keys('320');await wait(700);must(/too fast/.test(await text('#sb_stv')),'nothing was said');for(let i=0;i<4;i++)await key('del');await keys('430');await wait(700)});must(r[2]>30&&r[1]-r[0]<=1,s+' moved '+JSON.stringify(r))}
    });
    await t('+ on the repeat until the card about too much appears, and − until it goes: the button stays under the finger in every frame',async()=>{
      await open('run',R);const b='[aria-label="One repeat more"]',c='[aria-label="One repeat fewer"]';let seen=[];
      /* a finger stays on one point of the glass; p.tap looks for the button anew and may scroll the page to it */
      const at=sel=>ev(sel=>{const r=document.querySelector(sel).getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]},sel), B=await at(b), C=await at(c);
      const r=await watch(b,async()=>{for(let i=0;i<6;i++){await p.touchscreen.tap(...B);await wait(120);seen.push(!!(await ev(()=>document.querySelector('.sb-ad'))))}for(let i=0;i<7;i++){await p.touchscreen.tap(...C);await wait(120);seen.push(!!(await ev(()=>document.querySelector('.sb-ad'))))}});
      is(await ev(()=>SB.steps[1].n),3,'six more and seven fewer than four');must(seen.includes(true)&&seen.includes(false),'the card never came or never went '+seen);must(r[1]-r[0]<=1,'moved '+JSON.stringify(r)+' '+seen);
    });
    await t('the number of repeats typed: its box and the pad stay where they are while the card appears',async()=>{
      await open('run',R);await p.locator('.sb-n input').tap();await wait(500);const r=await watch('.sb-n input',async()=>{await keys('12');await wait(800)});must(await ev(()=>!!document.querySelector('.sb-ad')),'no card');must(r[1]-r[0]<=1,JSON.stringify(r));
    });
    await t('the page never moves sideways, on the narrowest phone too, in both languages',async()=>{
      for(const l of ['uk','en'])for(const w of [320,390]){await p.setViewportSize({width:w,height:700});await ev(l=>{ST.settings.lang=l;render()},l);await open('swim');for(const f of [()=>0,()=>step(1)]){await f();const r=await ev(()=>[document.documentElement.scrollWidth-innerWidth,[...document.querySelectorAll('.sb *')].filter(e=>e.offsetParent&&!e.closest('.seg,.segslot,[class*=seg],.sb-zs')&&e.getBoundingClientRect().right>innerWidth+.5).length]);is(r,[0,0],l+' '+w)}}
    });
    is(P.errors,[]);
  }catch(e){fail++;console.log('FAIL '+e.message)}
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
