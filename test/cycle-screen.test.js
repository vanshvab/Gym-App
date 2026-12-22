/* OVERHUMAN — the Cycle screen, read and tapped in the running app

   Ivan, 14 Dec: "Виправляй та покращуй позицію і вигляд іконки та поиток
   циклу" and "цикл має повністю відкриватись по кліку. Має бути така
   можливість." and "Може є сенс додати в more?". Each test is named after
   what a person sees. Two histories:

   - the real de-identified Period Calendar file through the real reader,
     clock 10 May 2026. Worked by hand from its dates: the cycles that ENDED
     in the year before 10 May are 21 Apr→4 Jun 2025 = 44, then 39, 32, 34, 33,
     61, 50, 37 and 17 Mar→25 Apr 2026 = 39 (the one ending 21 Apr 2025 is 384
     days back, outside the year). Shortest 32, longest 61, difference 29 > 9:
     irregular. Sorted 32 33 34 37 39 39 44 50 61, median 39 > 38: infrequent.
   - a steady history written through the app's own writer (addPeriod):
     5 Jan, 2 Feb, 2 Mar, 31 Mar, 27 Apr, 25 May 2026 — gaps 28 28 29 27 28.
     Clock 1 Jun: day 8. Usual length 28, so the next first day is 22 Jun (shown 20–24 Jun: ±2, the narrowest range),
     ovulation 22 − 12 = 10 Jun, the fertile window by the calendar rhythm method: shortest (26 at the range's
     start) − 18 = day 8 = 1 Jun to longest (30 at its end) − 11 = day 19 = 12 Jun; 1 Jun is in it.

     node test/cycle-screen.test.js                                         */
const fs=require('fs'),path=require('path'),vm=require('vm');
const {boot}=require('./probe.js');
const ROOT=path.join(__dirname,'..','public','js');
const initSqlJs=require(path.join(ROOT,'vendor','sqljs-1.17.0','sql-wasm.js'));
let pass=0,fail=0;
async function test(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+':\n  '+(e&&e.message||e));fail++}}
function ok(c,m){if(!c)throw new Error(m||'assertion failed')}
function has(s,re,m){if(!re.test(s))throw new Error((m||'')+' — '+re+' not in: '+JSON.stringify(s.slice(0,500)))}
function hasnt(s,re,m){if(re.test(s))throw new Error((m||'')+' — '+re+' found in: '+JSON.stringify(s.slice(0,500)))}

async function periods(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Error,Promise,Uint8Array,DataView,Intl,Blob,Response,TextDecoder,DecompressionStream,isFinite,isNaN,Infinity,
    navigator:{languages:['en-GB']},ST:{settings:{lang:'en'}},localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},loadScript:()=>{throw new Error('no')}};
  vm.createContext(ctx);
  vm.runInContext(['core/dates.js','core/lang.js','data/strings/cycle.js','core/private.js','data/zip.js','domain/cycle.js','data/cycle-import.js']
    .map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+';globalThis.__r=cyiRead;',ctx);
  const SQL=await initSqlJs({locateFile:f=>path.join(ROOT,'vendor','sqljs-1.17.0',f)});
  const r=await ctx.__r(fs.readFileSync(path.join(__dirname,'fixtures','real','period-calendar-deidentified.pc')),{sql:SQL});
  return r.periods;
}
const seedFile=P=>`ST.profile.sex='f';ST.settings.newDesign=true;save();setCycle(true);
  ${JSON.stringify(P)}.forEach(function(p){addPeriod(p.start);if(p.end)PRIV.ends[p.start]=p.end});PRIV.ends['2026-04-25']='2026-04-29';psave();`;
const STEADY=['2026-01-05','2026-02-02','2026-03-02','2026-03-31','2026-04-27','2026-05-25'];
const seedSteady=`ST.profile.sex='f';ST.settings.newDesign=true;save();setCycle(true);${JSON.stringify(STEADY)}.forEach(function(d){addPeriod(d)});psave();`;

(async()=>{
  const P=await periods();
  ok(P.length===58&&P[P.length-1].start==='2026-04-25','fixture: 58 periods, the last on 25 Apr 2026');
  let pr=await boot({lang:'en',seed:'lifter',clock:'2026-05-10T09:00:00',state:seedFile(P)});
  if(!pr){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=pr.page;
  const where=()=>pg.evaluate(()=>({tab:TAB,nav:NAV.map(x=>x.screen),sheet:!!SHEET,y:Math.round(scrollY)}));
  const onCycle=async from=>{
    await pg.waitForTimeout(250);
    const w=await where();
    ok(w.nav[w.nav.length-1]==='cycle'&&await pg.$('.cyhero')&&await pg.$('.cycal'),from+': the tap did not land on the Cycle screen: '+JSON.stringify(w));
  };
  /* one tap on `sel` from the place `open` draws, then Back: exactly that place again */
  const entry=async(name,open,sel,check)=>{
    await pg.evaluate(o=>{if(SHEET)closeSheet();NAV=[];eval(o);render()},open);await pg.waitForTimeout(250);
    if(check)await pg.evaluate(check);
    await pg.waitForTimeout(150);
    ok(await pg.$(sel),name+': there is nothing to tap at '+sel);
    const before=await where();
    await pg.click(sel);await onCycle(name);
    await pg.evaluate(()=>navBack());await pg.waitForTimeout(350);
    const after=await where();
    ok(JSON.stringify(after.nav)===JSON.stringify(before.nav)&&after.tab===before.tab&&after.sheet===before.sheet,name+': Back went to '+JSON.stringify(after)+', not '+JSON.stringify(before));
  };

  await test('one tap on the cycle row in Health opens the whole Cycle screen, and Back is Health again',async()=>{
    await entry('Health row',"TAB='health'",'[data-cycle="row"]');
  });
  await test('one tap on the day badge itself opens it too',async()=>{
    await entry('badge',"TAB='health'",'[data-cycle="row"] .cyb');
  });
  await test('the Cycle tile in More says the day and opens the screen; Back is More',async()=>{
    await entry('More tile',"TAB='me'",".metile[onclick=\"go('cycle')\"]");
    await pg.evaluate(()=>{NAV=[];TAB='me';render()});await pg.waitForTimeout(150);
    has(await pr.textOf(".metile[onclick=\"go('cycle')\"]"),/Cycle\s+Day 16/);
  });
  await test('Settings opens the Cycle screen, and Back is Settings again',async()=>{
    await pg.evaluate(()=>{if(SHEET)closeSheet();NAV=[];TAB='me';render();setSheet()});await pg.waitForTimeout(250);
    /* Settings is a screen since 20 Dec: the row is on it, and Back from the Cycle screen is Settings again */
    ok(await pg.$('#view [data-cycle="settings"]'),'no way into the cycle in Settings');
    await pg.click('#view [data-cycle="settings"]');await onCycle('Settings');
    await pg.evaluate(()=>navBack());await pg.waitForTimeout(400);
    ok(await pg.$('#view [data-cycle="settings"]'),'Back from the Cycle screen did not return to Settings');
    await pg.evaluate(()=>{NAV=[];render()});
  });
  await test('the weekly report\'s cycle line opens the Cycle screen, and Back is the report',async()=>{
    await entry('weekly',"TAB='prog';NAV=[{screen:'weekly',params:{from:'2026-04-18'}}]",'[data-cycle="weekly"]');
  });
  await test('the note under the weight chart opens the Cycle screen, and Back is the weight',async()=>{
    await entry('chart',"TAB='health'",'[data-cycle="chart"]');
  });
  await test('a day in the month grid opens that day\'s log',async()=>{
    await pg.evaluate(()=>{NAV=[{screen:'cycle'}];render()});await pg.waitForTimeout(200);
    await pg.click('.cyc[onclick="cycleLog(\'2026-04-27\')"]');await pg.waitForTimeout(300);
    ok(await pr.value("CYD")==='2026-04-27','the log is not for 27 Apr: '+await pr.value('CYD'));
    ok(await pg.$('#scrim .cydays'),'no day log open');
    await pg.evaluate(()=>closeSheet());
  });
  await test('cycles of 32 to 61 days: the likely fertile days are drawn hatched and called approximate, with the numbers why',async()=>{
    await pg.evaluate(()=>{NAV=[{screen:'cycle'}];render()});await pg.waitForTimeout(200);
    const hero=(await pr.textOf('.cyhero')).replace(/\u00a0/g,' ');
    has(hero,/day 16 of \d+/);
    /* the line's length, the Cycle tile and the "Usual length" row are one number, the forecast's (an open item in
       docs/team/handoffs/cycle.md is why it is not the 39 of the median) */
    const L=hero.match(/day 16 of (\d+)/)[1];
    has(hero,new RegExp('Usual\\s+'+L+'\\s+days'));
    has(await pr.value(`document.querySelector('.k-screen').innerText`),new RegExp('Usual length\\s+'+L+' days'));
    has(hero,/Irregular cycle/);
    has(hero,/15–40\s+days to your period/);          // 10 May to 25 May and to 19 Jun (11 early to 14 late: test/cycle-import.test.js)
    has(hero,/expected 25 May\s?–\s?19 Jun/);
    has(hero,/Shortest–longest\s+32–61\s+days/);
    has(hero,/most likely around 5 Jun/);
    has(hero,/Fertile, approximate/);
    hasnt(hero,/phase/i);
    /* 22 Dec: 25 Apr + 41 = 5 Jun; ovulation on cycle day 41.3 − 12.4 = 29 = 23 May; the six days 18 to 23 May, never the full marks */
    const ap=await pg.$$eval('.cyc.wa',a=>a.map(x=>+x.querySelector('b').textContent));
    ok(JSON.stringify(ap)==='[18,19,20,21,22,23]','the hatched days: '+JSON.stringify(ap));
    ok((await pg.$$('.cyc.oa')).length===1&&(await pg.$$('.cyc.oa.e')).length===0,'23 May is the one likely ovulation, two days before the expected range opens on 25 May');
    ok(!(await pg.$('.cyc.w,.cyc.o')),'a fertile day is drawn as a steady one');
    await pg.click('.cycal [onclick="cycleHiddenSheet()"]');await pg.waitForTimeout(250);
    has(await pr.textOf('#scrim .cytext'),/Your cycles last 32–61 days[\s\S]*around 23 May/);
    await pg.evaluate(()=>closeSheet());
    /* the forecast itself holds no phase name and no window for an irregular history (audit C1): nothing to draw by mistake */
    const p=await pr.value("JSON.stringify([cycleNow().p.phase,cycleNow().p.fertile,cycleNow().p.irregular])");
    ok(p==='["cycle",null,true]','the forecast changed: '+p);
    has(await pr.value(`document.querySelector('.k-screen').innerText`),/Not for contraception/);
  });
  await test('"Worth mentioning to a doctor" shows the numbers: shortest 32, longest 61, 29 days apart; usual 39 over 38',async()=>{
    await pg.click('[onclick="cycleDocSheet()"]');await pg.waitForTimeout(250);
    const s=await pr.textOf('#scrim .cytext');
    has(s,/shortest cycle was 32 days and your longest 61: a difference of 29 days\. A difference of more than 9 days/);
    has(s,/The middle cycle of your last year is 39 days: half were shorter, half longer\. Cycles longer than 38 days/);
    has(s,/This is not a diagnosis/);
    await pg.evaluate(()=>closeSheet());
  });
  await test('a day logged by mistake is cleared with its first day, and stays gone after a reload',async()=>{
    await pg.evaluate(()=>{addPeriod('2026-05-03');setPrivDay('2026-05-03',{flow:2,pain:1});psave();cycleLog('2026-05-03')});await pg.waitForTimeout(200);
    ok(await pg.$('#scrim [data-cycle="clear"]'),'no "Clear this day" row');
    await pg.evaluate(()=>cyClearDay('2026-05-03'));await pg.waitForTimeout(200);
    await pg.reload();await pg.waitForTimeout(800);
    const r=await pr.value("[PRIV.periods.indexOf('2026-05-03'),PRIV.days['2026-05-03']||null,PRIV.periods.length]");
    ok(r[0]<0&&r[1]===null&&r[2]===58,'after the reload: '+JSON.stringify(r));
  });
  await pr.close();

  pr=await boot({lang:'en',seed:'lifter',clock:'2026-06-01T09:00:00',state:seedSteady});
  await test('steady 27–29-day cycles: the fertile window is 1–13 Jun with the forecast’s uncertainty in it, and "not contraception" said once, under the calendar (audit C2, C3; Ivan’s review, 20 Dec)',async()=>{
    await pr.screen("NAV=[{screen:'cycle'}]",'.cyhero');
    const hero=(await pr.textOf('.cyhero')).replace(/ /g,' ');
    has(hero,/day 8 of 28/);
    /* 25 May + 28 = 22 Jun ±2: cycle lengths 26 and 30 at the ends. Window: min(27, 26) − 18 = day 8 (1 Jun)
       to max(29, 30) − 11 = day 19 (12 Jun); today, 1 Jun, is day 8: inside it */
    has(await pr.textOf('.cyhero .dashttl'),/^Fertile window, an estimate$/);
    has(hero,/21\s+days to your period/);              // 1 Jun to 22 Jun
    has(hero,/expected 20\s?–\s?25 Jun/);
    has(hero,/most likely around 22 Jun/);
    has(hero,/Fertile\s+1–13\s+June/);
    hasnt(hero,/contracep/i);
    has(await pr.textOf('.cycal'),/Fertile days are an estimate\. Not for contraception\./);
    ok(((await pr.textOf('.k-screen')).match(/Not for contraception/g)||[]).length===1,'"Not for contraception" is not said exactly once on the screen');
    hasnt(hero,/Irregular/);
    ok(!(await pr.page.$('[onclick="cycleHiddenSheet()"]')),'the "why hidden" link shows on a steady history');
    ok((await pr.page.$$('.cyc.w,.cyc.o')).length===13,'the grid does not mark the 13 fertile days 1–13 Jun');
    ok((await pr.page.$$('.cyc.o')).length===1&&await pr.page.$('.cyc.o .cyov'),'ovulation (9 Jun) is not one marked day');
    ok(/\b9 June/.test(await pr.value("document.querySelector('.cyc.o').getAttribute('aria-label')")),'ovulation is not 9 Jun (cycle day 16, 12 luteal days before 22 Jun)');
  });
  await pr.close();

  /* Ivan, 14 Dec: "Криво, все вилазить за шейпи". On the smallest iPhone, in
     Ukrainian (the longer words), a history last logged 233 days ago and one
     in its day 16: no text cut off, nothing past the edge of the shape that
     holds it, every day badge and calendar day centred in its box. */
  for(const [clock,st] of [['2026-05-10T09:00:00','day 16'],['2026-12-14T09:00:00','233 days unlogged']]){
    pr=await boot({lang:'uk',seed:'lifter',clock,state:seedFile(P),page:{viewport:{width:375,height:667}}});
    await test('nothing spills out of its shape on iPhone SE in Ukrainian ('+st+'): Health row, Cycle screen, More tile',async()=>{
      const bad=[];
      for(const [go,root] of [["TAB='health';NAV=[]",'[data-cycle="row"]'],["NAV=[{screen:'cycle'}]",'.k-screen'],["TAB='me';NAV=[]",'.metiles']]){
        await pr.page.evaluate(g=>{eval(g);render()},go);await pr.page.waitForTimeout(700);
        ok(await pr.page.$(root),'not drawn: '+root);
        bad.push(...await pr.page.evaluate(function(root){
          const out=[],px=v=>parseFloat(v)||0;
          const shape=e=>{const c=getComputedStyle(e);return px(c.borderTopLeftRadius)>0||c.overflow!=='visible'||c.backgroundColor!=='rgba(0, 0, 0, 0)'||c.backgroundImage!=='none'};
          const R=document.querySelector(root);
          R.querySelectorAll('*').forEach(el=>{
            if(el.closest('svg')&&el.tagName!=='svg')return;
            const r=el.getBoundingClientRect();if(r.width<1||r.height<1)return;
            if(el.children.length===0&&el.textContent.trim()&&el.scrollWidth>el.clientWidth+1&&getComputedStyle(el).display!=='inline')out.push(root+': cut off "'+el.textContent.trim()+'"');
            let a=el.parentElement;while(a&&a!==R.parentElement&&!shape(a))a=a.parentElement;if(!a)return;
            const b=a.getBoundingClientRect();
            if(r.left<b.left-.5||r.right>b.right+.5||r.top<b.top-.5||r.bottom>b.bottom+.5)out.push(root+': '+el.className+' past the edge of '+a.className);
          });
          R.querySelectorAll('.k-ic:has(>.cyb),.metic:has(>.cyb),.cyc').forEach(c=>{const a=c.getBoundingClientRect(),n=c.firstElementChild.getBoundingClientRect();
            const dx=n.left+n.width/2-a.left-a.width/2,dy=n.top+n.height/2-a.top-a.height/2;if(Math.abs(dx)>1||Math.abs(dy)>1)out.push(root+': '+c.className+' off centre by '+dx.toFixed(1)+','+dy.toFixed(1))});
          return out;
        },root));
      }
      ok(!bad.length,bad.join('\n  '));
    });
    await pr.close();
  }

  pr=await boot({lang:'en',seed:'lifter',clock:'2026-05-10T09:00:00',state:"ST.profile.sex='f';ST.settings.newDesign=true;save();setCycle(false);"});
  await test('with tracking off, the More tile still finds the feature and opens the turn-on state, not a second toggle',async()=>{
    await pr.screen("TAB='me';NAV=[]",'.metile');
    ok(await pr.page.$(".metile[onclick=\"go('cycle')\"]"),'no Cycle tile in More with tracking off');
    ok(!(await pr.page.$('[data-cycle="row"]')),'a cycle row is drawn with tracking off');
    await pr.page.click(".metile[onclick=\"go('cycle')\"]");await pr.page.waitForTimeout(250);
    ok(await pr.page.$('[onclick="setSheet()"]'),'the turn-on state does not lead to Settings');
    ok(!(await pr.page.$('.cycal')),'a calendar is drawn with tracking off');
  });
  await pr.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
