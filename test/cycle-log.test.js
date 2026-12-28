/* OVERHUMAN — logging the cycle: what is tapped is what the forecast counts
   (cycle audit, 15 Dec: Ivan, «чи все працює правильно в циклі, базуючись на
   історії людини … чи правильно воно все логається … кнопки … відображення,
   графіки»). Each test is named after what a person saw.

   Two histories:
   - steady, written through the app's own writer: 5 Jan, 2 Feb, 2 Mar,
     31 Mar, 27 Apr, 25 May 2026 (gaps 28 28 29 27 28). Next first day
     25 May + 28 = 22 Jun, range 20–24 Jun (±2).
   - the made-up Period Calendar backup through the real reader
     (test/fixtures/made/period-calendar.pc).

     node test/cycle-log.test.js                                             */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function test(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+':\n  '+(e&&e.message||e));fail++}}
function ok(c,m){if(!c)throw new Error(m||'assertion failed')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))}
function has(s,re,m){if(!re.test(s))throw new Error((m||'')+' — '+re+' not in: '+JSON.stringify(String(s).slice(0,500)))}
function hasnt(s,re,m){if(re.test(s))throw new Error((m||'')+' — '+re+' found in: '+JSON.stringify(String(s).slice(0,500)))}

const STEADY=['2026-01-05','2026-02-02','2026-03-02','2026-03-31','2026-04-27','2026-05-25'];
const seed=(extra,th)=>`ST.profile.sex='f';ST.settings.newDesign=true;ST.settings.theme='${th||'light'}';save();applyTheme();setCycle(true);`+
  `${JSON.stringify(STEADY)}.forEach(function(d){addPeriod(d)});`+(extra||'')+`psave();`;
const FIX=fs.readFileSync(path.join(__dirname,'fixtures','made','period-calendar.pc'));
/* Round shapes: a filled or outlined box whose corner radius is half its short side, or an SVG circle. */
const circles=(pr,root)=>pr.page.evaluate(root=>{const out=[];document.querySelectorAll(root+' *').forEach(e=>{const r=e.getBoundingClientRect();if(r.width<2||r.height<2)return;
  const c=getComputedStyle(e);const rad=parseFloat(c.borderTopLeftRadius)||0;const vis=c.backgroundColor!=='rgba(0, 0, 0, 0)'||parseFloat(c.borderTopWidth)>0||c.boxShadow!=='none';
  if(vis&&rad>=Math.min(r.width,r.height)/2-0.5)out.push((typeof e.className==='string'?e.className:e.tagName)+' '+Math.round(r.width)+'x'+Math.round(r.height));
  if(e.tagName==='circle'||e.tagName==='ellipse')out.push('svg '+e.tagName)});return out},root);

(async()=>{
  let pr=await boot({lang:'en',seed:'lifter',clock:'2026-06-27T09:00:00',state:seed()});
  if(!pr){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=pr.page;
  const cy=async()=>{await pr.screen("NAV=[{screen:'cycle'}]",'.cyhero')};

  await test('bleeding logged on 26 Jun without "Started": the calendar drew a period the forecast ignored — it now starts one, with Undo (C6)',async()=>{
    await cy();
    has(await pr.textOf('.cyhero'),/5\s+days past the forecast/,'precondition: late on 27 Jun');
    await pg.evaluate(()=>{cycleLog('2026-06-26');cySet('flow',2)});await pg.waitForTimeout(300);
    is(await pr.value('PRIV.periods.slice(-2)'),['2026-05-25','2026-06-26']);
    ok(await pg.$('#island .iact'),'no Undo on the island');
    await pg.evaluate(()=>closeSheet());await cy();
    const hero=await pr.textOf('.cyhero');
    hasnt(hero,/past the forecast/,'still late after the period was logged');
    /* the 32-day cycle 25 May → 26 Jun now counts: 28 28 29 27 28 32 weighted toward the recent = 28.85 → 29 */
    has(hero,/day 2 of 29/);
    /* Undo takes the first day back off */
    await pg.evaluate(()=>{cycleLog('2026-06-26');cySet('flow',3)});            // same day again: already a first day, nothing added
    is(await pr.value("PRIV.periods.filter(function(d){return d==='2026-06-26'}).length"),1);
    await pg.evaluate(()=>{cycleLog('2026-06-26');PRIV.days['2026-06-26'].flow=0;removePeriod('2026-06-26');cySet('flow',2)});
    await pg.waitForTimeout(200);
    await pg.click('#island .iact');await pg.waitForTimeout(200);
    is(await pr.value("PRIV.periods.indexOf('2026-06-26')"),-1,'Undo did not take it back');
  });
  await test('bleeding on the second day of a period does not start another one',async()=>{
    await pg.evaluate(()=>{cycleLog('2026-05-26');cySet('flow',2);closeSheet()});
    is(await pr.value('PRIV.periods.slice(-1)'),['2026-05-25']);
  });
  await test('the 25 May period removed from the history: "26 May, Period" was still drawn — its flow goes with it (C7)',async()=>{
    await pg.evaluate(()=>{setPrivDay('2026-05-26',{flow:2});cyDropPeriod('2026-05-25')});
    await pr.screen("NAV=[{screen:'cycle'}]",'.cycal');
    const marks=await pg.$$eval('.cyc.p',e=>e.map(x=>x.getAttribute('aria-label')));
    is(marks.filter(m=>/May/.test(m)),[],'May period cells');
    is(await pr.value("[PRIV.periods.indexOf('2026-05-25'),(PRIV.days['2026-05-25']||{}).flow||0,PRIV.days['2026-05-26'].flow]"),[-1,0,0]);
    /* and it stays gone after a reload */
    await pg.reload();await pg.waitForTimeout(800);
    is(await pr.value("[PRIV.periods.indexOf('2026-05-25'),PRIV.days['2026-05-26'].flow]"),[-1,0]);
  });
  await pr.close();

  pr=await boot({lang:'en',seed:'lifter',clock:'2026-06-06T09:00:00',state:seed()});
  await test('un-marking "Started" left the day drawn as a period: its flow is cleared too (C7)',async()=>{
    await pg2(pr,()=>{cycleLog('2026-06-01');cyStart()});
    ok(await pr.value("PRIV.periods.indexOf('2026-06-01')<0"),'a start within 15 days of 25 May was added as a new period');
    await pg2(pr,()=>{closeSheet();cycleLog('2026-05-25');cyStart()});
    is(await pr.value("[PRIV.periods.indexOf('2026-05-25'),(PRIV.days['2026-05-25']||{}).flow||0]"),[-1,0]);
    await pg2(pr,()=>{cyStart();closeSheet()});                                    // put it back for the next tests
    is(await pr.value("PRIV.periods.indexOf('2026-05-25')>=0"),true);
  });
  await test('a second "Started" two days into a bleed moved every day number: it asks to move the first day instead (C16)',async()=>{
    await pg2(pr,()=>{cycleLog('2026-05-27');cyStart()});
    has(await pr.textOf('#scrim'),/This is day 3 of the period that started 25 May/);
    is(await pr.value('PRIV.periods.slice(-1)'),['2026-05-25'],'nothing written before the answer');
    await pg2(pr,()=>cyMoveStart('2026-05-25','2026-05-27'));
    is(await pr.value('PRIV.periods.slice(-1)'),['2026-05-27']);
    await pg2(pr,()=>{cyMoveStart('2026-05-27','2026-05-25');closeSheet()});
  });
  await test('the end of an older period could not be set: "Ended" on 30 Apr closes the 27 Apr period (C15)',async()=>{
    await pg2(pr,()=>cycleLog('2026-04-30'));
    ok(await pr.page.$('#scrim .cystart.end'),'no "Ended" for a period before the newest');
    await pg2(pr,()=>cyEnd());
    is(await pr.value("PRIV.ends['2026-04-27']"),'2026-04-30');
    await pg2(pr,()=>closeSheet());
  });
  await test('the day log has no round dot or pill: bars and rounded squares (C8)',async()=>{
    await pg2(pr,()=>{setPrivDay('2026-06-04',{pain:1});cycleLog('2026-06-05')});
    is((await circles(pr,'#scrim')).filter(x=>!/^grab /.test(x)),[],'the sheet grabber is the kit\'s');
    await pg2(pr,()=>closeSheet());
  });
  await test('the ovulation test and morning temperature the (i) promised: a positive test on 5 Jun puts ovulation on 6 Jun and the period after 12 luteal days (C4)',async()=>{
    await pg2(pr,()=>{cycleLog('2026-06-05');cyLh('pos')});
    /* 5 Jun + 1 = 6 Jun; luteal days 7–18 Jun, next period 19 Jun ±3; window 1–6 Jun */
    is(JSON.parse(await pr.value("JSON.stringify(cycleNow().p.ovulation)")).source,'lh');
    is(await pr.value("[cycleNow().p.ovulation.date,cycleNow().p.next.date,cycleNow().p.next.lo,cycleNow().p.next.hi,cycleNow().p.fertile.from,cycleNow().p.fertile.to]"),
       ['2026-06-06','2026-06-19','2026-06-16','2026-06-22','2026-06-01','2026-06-06']);
    await pg2(pr,()=>cyLh('pos'));                                              // tapped again: the answer is cleared
    is(await pr.value("[PRIV.days['2026-06-05'].lh,cycleNow().p.ovulation.source]"),[null,'calendar']);
    /* temperatures by the steppers, three-over-six: 36.40 36.45 36.40 36.50 36.45 36.40 then 36.60 36.65 36.75
       → the highest low 36.50; the third high 36.75 is 0.25 above it → ovulation the day before the first high */
    const T=[['2026-05-27',36.40],['2026-05-28',36.45],['2026-05-29',36.40],['2026-05-30',36.50],['2026-05-31',36.45],['2026-06-01',36.40],
             ['2026-06-02',36.60],['2026-06-03',36.65],['2026-06-04',36.75]];
    for(const [d,v] of T){
      /* the first reading starts at 36.50 (no earlier one), then each starts from the reading before: step to v */
      await pg2(pr,new Function(`cycleLog('${d}');cyTemp(null)`));
      let cur=await pr.value(`PRIV.days['${d}'].temp`), guard=0;
      while(Math.abs(cur-v)>1e-9&&guard++<20){await pg2(pr,new Function(`cyTemp(${v>cur?1:-1})`));cur=await pr.value(`PRIV.days['${d}'].temp`)}
      is(cur,v,d);
    }
    has(await pr.textOf('#scrim'),/36\.75 °C/);
    is(await pr.value("[cycleNow().p.ovulation.source,cycleNow().p.ovulation.date]"),['bbt','2026-06-01']);
    await pg2(pr,()=>closeSheet());
    await pr.page.reload();await pr.page.waitForTimeout(800);
    is(await pr.value("[cycleNow().p.ovulation.source,cycleNow().p.ovulation.date]"),['bbt','2026-06-01'],'after a reload');
  });
  await pr.close();

  /* The hero between the most likely day and the end of the range (C13). */
  for(const [clock,big,line,sub] of [['2026-06-23','2',/Up to 2 more days/,/Due since 22 Jun · expected by 25 Jun/],      // the range is 20–25 Jun (test/cycle.test.js)
                                     ['2026-06-25','0',/Expected by today at the latest/,/Due since 22 Jun · expected by 25 Jun/],
                                     ['2026-06-27','5',/5\s+days past the forecast/,/Expected around 22 Jun/]]){
    pr=await boot({lang:'en',seed:'lifter',clock:clock+'T09:00:00',state:seed()});
    await test('on '+clock+' the hero read "0 days to your period · day 31 of 28": it says '+line,async()=>{
      await pr.screen("NAV=[{screen:'cycle'}]",'.cyhero');
      const h=(await pr.textOf('.cyhero')).replace(/ /g,' ');
      is(await pr.textOf('.cyhero .dbig'),big);
      has(h,line);has(h,sub);
      hasnt(h,/0 days to your period|of 28\b.*of|most likely/i);
      if(clock>'2026-06-21')hasnt(h,/day \d+ of 28/,'day past the usual length read "of 28"');
    });
    await pr.close();
  }

  /* The backup file (C5, C9, C17, C21). */
  pr=await boot({lang:'en',seed:'lifter',clock:'2019-09-01T09:00:00',
    state:`ST.profile.sex='f';ST.settings.newDesign=true;save();setCycle(true);psave();`});
  await test('importing the Period Calendar backup on the phone: 57 periods found, nothing written before Import (C9)',async()=>{
    await pr.screen("NAV=[{screen:'cycle'}]",'.k-screen');
    ok(await pr.page.$('[data-cycle="import"]'),'no import row on the Cycle screen');
    await pr.page.evaluate(async b64=>{const b=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));await cycleImportRead(new File([b],'backup.pc'))},FIX.toString('base64'));
    await pr.page.waitForSelector('#scrim [data-cycle="import-go"]',{timeout:20000});
    const s=(await pr.textOf('#scrim')).replace(/ /g,' ');
    has(s,/57 periods from 10 May to 21 Apr 2026/);   // the clock is in 2019: this year's date is written without its year
    has(s,/57 new first days/);
    is(await pr.value('PRIV.periods.length'),0,'written before Import');
    await pr.page.click('#scrim [data-cycle="import-go"]');await pr.page.waitForTimeout(300);
    is(await pr.value('[PRIV.periods.length,PRIV.periods[0],PRIV.periods[56],Object.keys(PRIV.ends).length]'),[57,'2019-05-10','2026-04-21',17]);
    /* the same file again adds nothing */
    await pr.page.evaluate(async b64=>{const b=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));await cycleImportRead(new File([b],'backup.pc'))},FIX.toString('base64'));
    await pr.page.waitForTimeout(500);
    has(await pr.textOf('#scrim'),/Nothing new in this file/);
    await pr.page.evaluate(()=>closeSheet());
  });
  await test('21 Jul 2019 not logged: a 67-day cycle shows as "possibly a missed first day", and she can say it was one cycle (C5)',async()=>{
    await pr.page.evaluate(()=>{PRIV.periods=PRIV.periods.filter(function(d){return d<='2019-08-22'&&d!=='2019-07-21'});PRIV.ends={};psave()});
    await pr.screen("NAV=[{screen:'cycle'}]",'.cyhero');
    has(await pr.textOf('.cyhero'),/expected 18 Sept?\s?–\s?1 Oct/,'her one cycle of 37 days and the usual 29: 33 days from 22 Aug, 6 early to 7 late (test/cycle.test.js)');
    const row=await pr.textOf('[data-cycle="missed"]');
    has(row,/67-day cycle from 16 Jun/);has(row,/Possibly a missed first day/);
    await pr.page.click('[data-cycle="missed"]');await pr.page.waitForTimeout(250);
    has(await pr.textOf('#scrim'),/From 16 Jun to 22 Aug: 67 days/);
    await pr.page.evaluate(()=>cyMissedSet('2019-06-16',true));
    is(await pr.value('cycleNow().m.used'),[37,67]);
    /* 37 and 67: 48 days, 28 early to 66 late (test/cycle.test.js), held to days 15–90 from 22 Aug: 11 Sep … 20 Nov — never before the last period */
    is(await pr.value('[cycleNow().p.next.lo,cycleNow().p.next.hi]'),['2019-09-11','2019-11-20']);
    await pr.page.reload();await pr.page.waitForTimeout(800);
    is(await pr.value("PRIV.real['2019-06-16']"),true,'after a reload');
  });
  await test('a tile range across two months read "23–26 / Mar – Apr": each number keeps its month (C17)',async()=>{
    is(await pr.value("cyTileRange('2019-03-23','2019-04-26')"),['23 Mar','– 26 Apr']);
    is(await pr.value("cyTileRange('2019-03-23','2019-03-26')"),['23–26','March']);
  });
  await test('a forecast day on the calendar is read out by VoiceOver: it has a role, not a bare label (C21)',async()=>{
    await pr.screen("NAV=[{screen:'cycle'}]",'.cycal');
    const bare=await pr.page.$$eval('.cycal span.cyc[aria-label]',e=>e.filter(x=>!x.getAttribute('role')).length);
    is(bare,0);
  });
  await test('the first day on the weight chart was drawn in the colour that means "bad": it is the cycle\'s own (C19)',async()=>{
    const m=JSON.parse(await pr.value("JSON.stringify(cycleMarks([{date:'2019-08-22'},{date:'2019-08-23'}]))"));
    ok(m.length&&m[0].c&&!/--bad/.test(m[0].c),JSON.stringify(m));
  });
  await pr.close();

  /* The Strategy tile (C8, C14). There is one design now (Ivan, 21 Dec: «у всіх користувачів завжди має бути
     лише новий дизайн»): the classic Strategy tab is gone and Strategy is a screen of its own, drawn the same
     for a phone that still holds the old design's false. */
  pr=await boot({lang:'en',seed:'lifter',clock:'2026-06-06T09:00:00',state:seed().replace('ST.settings.newDesign=true','ST.settings.newDesign=false')});
  await test('the old Strategy tile drew a ring and "~28" from its own average: the badge and the forecast\'s length (C8, C14)',async()=>{
    await pr.page.evaluate(()=>{NAV=[{screen:'strategy'}];render()});await pr.page.waitForTimeout(500);
    ok(await pr.page.$('.vcyc .cyb'),'no badge on the Strategy tile');
    is(await circles(pr,'.vcyc'),[]);
    has(await pr.value("document.querySelector('.vcyc').closest('button,[onclick]').innerText"),/Day 13 of 28/);
  });
  await pr.close();

  /* C10 (Ivan, 15 Dec: «дані цифри ми переносимо між пристроями і все має бути збережено»): a phone that
     ran the old version holds its cycle under the device-only key. After the update and a real reload the
     history is in ST.cycle, whole, and the screen draws it. */
  pr=await boot({lang:'en',seed:'lifter',clock:'2026-06-06T09:00:00',state:"ST.profile.sex='f';ST.settings.newDesign=true;save();"});
  await test('a cycle kept on the phone by the old version was not on the laptop: after the update it is in the synced state, every entry kept (C10)',async()=>{
    const ends={}; STEADY.forEach(d=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+4);ends[d]=x.toISOString().slice(0,10)});
    const old={v:1,cycle:{has:true,asked:'2026-01-05'},periods:STEADY,ends,days:{'2026-05-25':{flow:3,pain:2},'2026-05-26':{flow:2,lh:'neg'}},ask:true};
    await pr.page.evaluate(o=>{localStorage.setItem('overhuman.private.v1',JSON.stringify(o))},old);
    await pr.page.reload();await pr.page.waitForTimeout(800);
    is(await pr.value('PRIV.periods'),STEADY,'first days');
    is(await pr.value('PRIV.ends'),ends,'ends');
    is(await pr.value('PRIV.days'),old.days,'day records');
    is(await pr.value("JSON.parse(localStorage.getItem('overhuman.v1')).cycle.periods.length"),6,'not in the saved state');
    is(await pr.value("localStorage.getItem('overhuman.private.v1')"),null,'the old key is still there');
    await pr.screen("NAV=[{screen:'cycle'}]",'.cyhero');
    is(await pr.value("cycleNow().p.next.date"),'2026-06-22','the forecast does not read the moved history');
  });
  await pr.close();

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});

async function pg2(pr,fn){await pr.page.evaluate(fn);await pr.page.waitForTimeout(150)}
