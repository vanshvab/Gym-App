/* OVERHUMAN — the builder: a gradual change, a cadence, sets and a step until the Lap button, each by real taps
   Ivan, 25 Dec: «Можна робити і складні програми як на training peaks?», «Додавай звісно. Працюй.»
   The clock is Thursday 24 Dec 2026; thresholds: run 4 m/s (4:10 /km), bike 250 W.
     node test/build-more.test.js */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const t=(n,f)=>Promise.resolve().then(f).then(()=>{pass++;console.log('PASS '+n)},e=>{fail++;console.log('FAIL '+n+': '+e.message)});
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-24T09:00:00+01:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser\n\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), wait=n=>p.waitForTimeout(n||320), text=s=>ev(s=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent!==null).map(e=>e.textContent).join(' | ').replace(/[\u00a0\u202f]/g,' '),s);
  const open=async(sp,js)=>{await ev(([sp,js])=>{closeSheet();const T=today(),ago=n=>addDays(T,-n);ST.cal={};ST.stw=[];ST.forms={};ST.thr={};ST.activities=[];ST.injuries=[];
      thrSet('pace','run',4,ago(200));thrSet('power','bike',250,ago(200));thrSet('hr','all',170,ago(200));save();TAB='train';NAV=[];go('cal');go('calEdit',{sport:sp,date:today()});if(js)sbSet((0,eval)(js)())},[sp,js||'']);await wait()};
  const B=`()=>stwIds([stwS('warm',10,'power',50,60),stwS('work',10,'power',60,100),stwS('cool',5,'power',50)])`, RP=`()=>stwIds([stwS('warm',10,'pace',70),stwR(5,[stwS('work',1,'pace',110),stwS('rest',1,'pace',40,77)]),stwS('cool',10,'pace',70)])`;
  const step=async i=>{await wait(650);await p.locator('.sb-st').nth(i).tap();await wait()}, keys=async s=>{for(const k of s)await p.tap('#kpad [data-k="'+k+'"]')}, key=k=>p.tap('#kpad [data-k="'+k+'"]'), val=id=>ev(i=>$('#'+i).value,id);
  const type=async(id,s)=>{await wait(650);await p.locator('#'+id).scrollIntoViewIfNeeded();await p.tap('#'+id);await wait(260);await keys(s)}, leaf=i=>ev(i=>JSON.parse(JSON.stringify(stwFlat(SB.steps)[i],(k,v)=>k==='id'?undefined:v)),i);
  const row=async(w,sel)=>{await wait(650);if(!sel&&await ev(()=>!!sbCur())){await ev(()=>{if(!SB.more)sbMoreOn()});await wait()}await p.locator(sel||'.sb .k-row').filter({hasText:w}).first().tap();await wait()}, back=async()=>{await ev(()=>{const c=sbCur();if(c)sbStep(safeId(c.id))});await wait()}, undo=async()=>{await ev(()=>[...document.querySelectorAll('#island button')].find(b=>/Undo/.test(b.textContent)).click());await wait()};
  try{
    /* ---------- a gradual change ---------- */
    await t('one tap makes 150–250 W a rise from 150 to 250, a second tap a range again, and nothing else moves',async()=>{
      await open('bike',B);await step(1);await ev(()=>{if(!SB.more)sbMoreOn()});await wait();await p.locator('.sb .k-row').filter({hasText:'Gradual change'}).first().scrollIntoViewIfNeeded();const was=await leaf(1), y=await ev(()=>$('#sb_a').getBoundingClientRect().top);await row('Gradual change');
      is((await leaf(1)).tgt,{m:'power',lo:60,hi:100,ramp:'up'});is([await val('sb_a'),await val('sb_b')],['150','250']);must((await text('.sb-d')).includes('→'),await text('.sb-d'));is(await ev(()=>$('#sb_a').getBoundingClientRect().top),y);
      await row('Gradual change');is(await leaf(1),was);
    });
    await t('typed 250 then 150 it goes down and stays so, in the list, in the graph and after leaving and coming back',async()=>{
      await open('bike',B);await step(1);await row('Gradual change');await type('sb_a','250');await key('next');await keys('150');await key('hide');
      is((await leaf(1)).tgt,{m:'power',lo:60,hi:100,ramp:'down'});is([await val('sb_a'),await val('sb_b')],['250','150'],'not turned round');await back();must(/250 → 150 W/.test(await text('.sb-st')),await text('.sb-st'));
      const c=await ev(()=>document.querySelectorAll('.sb-gr i')[1].style.clipPath.match(/[\d.]+%/g));must(parseFloat(c[0])===0&&parseFloat(c[2])>20,'no slope down: '+c);
      await ev(()=>{closeSheet();NAV=[];go('cal');go('calEdit',{sport:'bike',date:today()})});await wait(500);must(/250 → 150 W/.test(await text('.sb-st')),'the draft lost it: '+await text('.sb-st'));
    });
    await t('the load of the rise is more than of its middle: 101.9 against 96 for an hour and a half',async()=>{
      /* threshold 250: 0.6→1.0 over 90 min; mean of x⁴ = (1−0.6⁵)/(5·0.4) = 0.46112, √ = 0.67906, × 1.5 h × 100 = 101.9; the middle 0.8² × 150 = 96 */
      const L=await ev(()=>['up',''].map(r=>stwTotals({sport:'bike',steps:[{k:'work',dur:{t:'time',v:5400},tgt:Object.assign({m:'power',lo:60,hi:100},r?{ramp:r}:{})}]},today()).load));must(Math.abs(L[0]-101.86)<.3&&Math.abs(L[1]-96)<.01,L.join());
    });
    await t('an emptied end of a rise is no number: the last good one comes back',async()=>{await open('bike',B);await step(1);await row('Gradual change');await type('sb_b',['del']);is(await ev(()=>$('#sb_b').getAttribute('aria-invalid')),'true');await key('hide');is(await val('sb_b'),'250');is((await leaf(1)).tgt.ramp,'up')});
    await t('a zone with no upper edge gets an end of its own; picking a zone ends the change',async()=>{
      await open('bike');await step(1);await wait(650);await ev(()=>sbHard(safeId(sbCur().id),5));await wait();await row('Gradual change');must(+(await val('sb_b'))>+(await val('sb_a'))&&+(await val('sb_b'))<400,await val('sb_a')+' '+await val('sb_b'));
      await ev(()=>sbHard(safeId(sbCur().id),3));is((await leaf(1)).tgt.ramp,undefined);
    });
    /* ---------- cadence ---------- */
    await t('a cadence is not there until it is asked for; 90 typed is 90, then up to 95; its row says so; the bin takes it away',async()=>{
      await open('bike',B);await step(1);must(!await ev(()=>!!$('#sb_c')),'there before it was asked for');await row('Cadence');must(await ev(()=>!!document.querySelector('#kpad')),'the pad is not open');await wait(300);await keys('90');is((await leaf(1)).cad,{lo:90,hi:90});
      await key('next');await keys('95');await key('hide');is([await val('sb_c'),await val('sb_e'),(await leaf(1)).cad],['90','95',{lo:90,hi:95}]);await back();must(/· 90–95 rpm/.test(await text('.sb-st')),await text('.sb-st'));
      await step(1);await wait(650);await ev(()=>document.querySelector('#sb_cad .sb-pm').click());await wait();is([(await leaf(1)).cad,await ev(()=>!!$('#sb_c'))],[null,false]);
    });
    await t('a run counts steps, 210 of them if it must; a slip of 17 is not kept; other sports are not asked',async()=>{
      await open('run',RP);await step(1);await ev(()=>{if(!SB.more)sbMoreOn()});await wait();must((await text('.sb .k-row')).includes('steps/min'),await text('.sb .k-row'));await row('Cadence');await wait(300);await keys('210');is((await leaf(1)).cad,{lo:210,hi:210});await key('hide');
      await type('sb_c','17');is(await ev(()=>$('#sb_c').getAttribute('aria-invalid')),'true');await key('hide');is([await val('sb_c'),(await leaf(1)).cad.hi],['210',210]);await open('other');await step(1);must(!/Cadence/.test(await text('.sb')),'asked in other');
    });
    /* ---------- until Lap ---------- */
    await t('until Lap: "from 15 min", the row says until Lap, no load is made up, and the length comes back with Time',async()=>{
      await open('bike',B);await step(1);await row('Gradual change');await wait(650);await ev(()=>[...document.querySelectorAll('.k-seg button')].find(b=>/Until Lap/.test(b.textContent)).click());await wait();
      is(await leaf(1),{k:'work',dur:{t:'lap',v:0},tgt:{m:'power',lo:60,hi:100}});must(!await ev(()=>!!$('#sb_d'))&&!/Gradual/.test(await text('.sb')),'a length is still asked for');must(/press Lap/.test(await text('.sb-lap')),await text('.sb-lap'));
      await back();must(/^from 15 min/.test(await text('.sb-sum')),await text('.sb-sum'));must(/until Lap/.test(await text('.sb-st')),'');is(await ev(()=>document.querySelectorAll('.sb-gr i.lap').length),1);
      await ev(()=>sbMore());await wait();must(/from 15 min/.test(await text('.cal-four'))&&/—load—weighted/.test(await text('.cal-four')),await text('.cal-four'));await ev(()=>closeSheet());await wait();
      await step(1);await wait(650);await ev(()=>[...document.querySelectorAll('.k-seg button')].find(b=>b.textContent.trim()==='Time').click());await wait();is(await leaf(1),{k:'work',dur:{t:'time',v:600},tgt:{m:'power',lo:60,hi:100,ramp:'up'}});
    });
    await t('saved with all of it, the calendar says "from", and another phone\u2019s copy brings every field back whole',async()=>{
      await open('bike',`()=>stwIds([{k:'warm',dur:{t:'lap',v:0},tgt:null},{k:'work',dur:{t:'time',v:600},tgt:{m:'power',lo:60,hi:100,ramp:'down'},cad:{lo:90,hi:95}},stwS('cool',5,'power',50)])`);await ev(()=>sbSave());await wait(500);
      const r=await ev(()=>{const x=calList()[0], w=stwList()[0], bare=l=>JSON.stringify(l), mine=JSON.parse(JSON.stringify(ST)), theirs=JSON.parse(JSON.stringify(ST));theirs.cal={};theirs.stw=[];const m=syncMerge(theirs,mine);return[calLine(x),bare(m.cal[x.id].steps)===bare(x.steps),bare(m.stw.find(y=>y.id===w.id).steps)===bare(w.steps),x.steps[1].tgt.ramp,x.steps[1].cad]});
      is(r,['from 15 min',true,true,'down',{lo:90,hi:95}]);await ev(()=>{NAV=[];go('calItem',{id:calList()[0].id})});await wait();const s=await text('#view');for(const w of ['until Lap','250 → 150 W','90–95 rpm'])must(s.includes(w),w+' is not in '+s);must(!/NaN|undefined/.test(s),s);
      const say=async k=>{await ev(k=>wsPlace(calList()[0].id,k),k);await wait();const x=await text('#scrim p');await ev(()=>closeSheet());await wait();return x};
      const g=await say('garmin'), z=await say('zwift');must(/staircase of level steps/.test(g),'Garmin: '+g);must(/steps until the Lap button/.test(z)&&/Warm-up until Lap/.test(z),'Zwift: '+z);
    });
    /* ---------- sets ---------- */
    await t('5 × 1 min becomes 3 sets with a long rest: read, counted, and one Undo away',async()=>{
      await open('run',RP);const was=await ev(()=>JSON.stringify(SB.steps));await wait(650);await p.tap('.sb-rept');await wait();await row('Make it sets','#scrim .k-row');
      must(/Sets/.test(await text('.sb-rept'))&&/Repeat/.test(await text('.sb-rept')),await text('.sb-rept'));is(await ev(()=>$('#sb_n').placeholder.replace(/\u00a0/g,' ')),'Intervals 3 × 5 × 1 min');must(/1 h 5 min/.test(await text('.sb-sum')),'20 + 3 × (5 × 2 + 5) = 65: '+await text('.sb-sum'));
      is(await ev(()=>document.querySelectorAll('.sb-gr i').length),2+3*11);await undo();is(await ev(()=>JSON.stringify(SB.steps)),was);
    });
    await t('both numbers of sets are typed, a step inside is changed, and no third level is offered',async()=>{
      await open('run',RP);await wait(650);await ev(()=>sbMkSets(safeId(SB.steps[1].id)));await wait(700);await p.locator('.sb-n input').nth(0).tap();await wait(260);await keys('4');await key('hide');await wait(700);await p.locator('.sb-n input').nth(1).tap();await wait(260);await keys('8');await key('hide');
      is(await ev(()=>[SB.steps[1].n,SB.steps[1].steps[0].n]),[4,8]);await step(1);await type('sb_d',['2',':','0','0']);await key('hide');await back();is(await ev(()=>SB.steps[1].steps[0].steps[0].dur.v),120);
      for(const i of [0,1]){await wait(650);await p.locator('.sb-rept').nth(i).tap();await wait();const x=await text('#scrim .k-row');must(/Remove the/.test(x)&&!/Make it sets/.test(x),'offered in '+i+': '+x);await ev(()=>closeSheet());await wait()}
    });
    await t('dropping the sets leaves the repeat as it was, without the rest between them; Undo brings the sets back',async()=>{
      await open('run',RP);const was=await ev(()=>JSON.stringify(SB.steps));await ev(()=>sbMkSets(safeId(SB.steps[1].id)));const sets=await ev(()=>JSON.stringify(SB.steps));await wait(700);await p.locator('.sb-rept').first().tap();await wait();await row('drop the sets','#scrim .k-row');
      is(await ev(()=>JSON.stringify(SB.steps)),was);await undo();is(await ev(()=>JSON.stringify(SB.steps)),sets);
    });
    await t('no error on the page',async()=>is(P.errors,[]));
  }catch(e){fail++;console.log('FAIL '+e.message)}
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
