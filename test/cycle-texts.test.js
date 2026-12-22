/* OVERHUMAN — what the cycle row, the Cycle screen, its day log and Settings say, read off the running app

   Each test is named after what a person saw. The history is the real
   de-identified Period Calendar file read through the real reader; the clock
   is frozen. Expected values are worked out by hand from the dates:
     last first day 25 Apr 2026 (end logged 29 Apr), the one before 17 Mar:
       17 Mar → 25 Apr = 14 + 25 = 39 days (inside 21–40, so it is the window);
     20 Dec 2025 → 8 Feb 2026 = 11 + 31 + 8 = 50 days;
     25 Apr → 14 Dec 2026 = 5+31+30+31+31+30+31+30+14 = 233 days.

     node test/cycle-texts.test.js                                         */
const fs=require('fs'),path=require('path'),vm=require('vm');
const {boot}=require('./probe.js');
const ROOT=path.join(__dirname,'..','public','js');
const initSqlJs=require(path.join(ROOT,'vendor','sqljs-1.17.0','sql-wasm.js'));
let pass=0,fail=0;
async function test(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+':\n  '+(e&&e.message||e));fail++}}
function ok(c,m){if(!c)throw new Error(m||'assertion failed')}
function has(s,re,m){if(!re.test(s))throw new Error((m||'')+' — '+re+' not in: '+JSON.stringify(s.slice(0,400)))}
function hasnt(s,re,m){if(re.test(s))throw new Error((m||'')+' — '+re+' found in: '+JSON.stringify(s.slice(0,400)))}

/* the real file through the real reader, in a bare context */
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
function seed(P,o){return `ST.profile.sex='f';ST.settings.newDesign=${o.nd!==false};save();setCycle(true);
  ${JSON.stringify(P)}.forEach(function(p){addPeriod(p.start);if(p.end)PRIV.ends[p.start]=p.end});
  ${o.noEnd?'':"PRIV.ends['2026-04-25']='2026-04-29';"}psave();`}
const textOf=html=>html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();

(async()=>{
  const P=await periods();
  ok(P.length===58&&P[P.length-1].start==='2026-04-25','fixture: 58 periods, the last on 25 Apr 2026, got '+P.length);
  const open=async(lang,clock,o)=>{
    const pr=await boot({lang,seed:'lifter',clock,state:seed(P,o||{})});
    if(!pr){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    return pr;
  };
  let pr=await open('en','2026-05-10T09:00:00');
  await test('Sleep in English reads Bad, OK, Good — not Bad, OK, OK',async()=>{
    await pr.sheet('cycleLog(today())');
    const got=await pr.value(`[...document.querySelectorAll('#scrim .cyrow')].map(r=>[...r.querySelectorAll('.cyseg button')].map(b=>b.innerText.trim())).filter(a=>a.length===3)[0]`);
    ok(JSON.stringify(got)===JSON.stringify(['Bad','OK','Good']),'sleep answers: '+JSON.stringify(got));
    await pr.page.evaluate(()=>closeSheet());
  });
  await test('"How the app uses your cycle" says the window the engine uses: 39 days instead of 28 — not "43 days instead of 14"',async()=>{
    await pr.sheet('cycleHowSheet()');
    const s=await pr.value(`document.querySelector('#scrim').innerText`);
    await pr.page.evaluate(()=>closeSheet());
    has(s,/39 days instead of 28/);
    hasnt(s,/instead of 14|43 days instead/);
    ok(await pr.value('loopWindow()')===39,'the engine window is not 39: the hand-worked expectation or the fixture moved');
  });
  await test('the row and the Cycle screen do not say "Nothing is predicted" while the app holds a forecast',async()=>{
    ok(await pr.value('!!cycleTile()'),'no forecast on 10 May: the test needs one');
    await pr.screen("NAV=[{screen:'cycle'}]",'.cyhero');
    const s=textOf(await pr.value('cycleRow()'))+' '+await pr.value(`document.querySelector('.cyhero').parentNode.innerText.replace(/\u00a0/g,' ')`);
    hasnt(s,/Nothing is predicted|Нічого не прогнозується/);
    has(s,/Next period 25 May\s?–\s?19 Jun/);  // the row (41 days, 11 early to 14 late: test/cycle-import.test.js)
    has(s,/expected 25 May\s?–\s?19 Jun/); // the screen
    await pr.page.evaluate(()=>{NAV=[];render()});
  });
  await test('the period list writes last year\'s dates with the year, and a past period with no end shows its cycle — "end not marked" only where the end is missing on the open period',async()=>{
    await pr.sheet('cycleAllSheet()');
    const rows=await pr.value(`[...document.querySelectorAll('#scrim .cyper .grow')].map(b=>b.innerText.replace(/\\s+/g,' ').trim())`);
    ok(rows.length===58,'all 58 periods, got '+rows.length);
    ok(rows.some(r=>r==='8 Feb 37-day cycle'),'no "8 Feb 37-day cycle" row (a leading zero, "08 Feb", was what the list showed): '+JSON.stringify(rows.slice(0,4)));
    ok(rows.some(r=>r==='20 Dec 2025 50-day cycle'),'no "20 Dec 2025 50-day cycle" row: '+JSON.stringify(rows));
    ok(!rows.some(r=>/end not marked/.test(r)),'"end not marked" on a period that has a cycle after it: '+JSON.stringify(rows));
    ok(/^25\s?–\s?29 Apr 5 days$/.test(rows[0]),'the open period with its logged end reads "25–29 Apr 5 days": '+rows[0]);
    await pr.page.evaluate(()=>closeSheet());
  });
  /* one design since 15 Dec (Ivan: «старого дизайну не повинно бути взагалі ні в кого»): a newDesign false left
     from an old phone no longer sends the note to a Strategy tile */
  await test('Settings says the cycle calendar is in Health, whatever newDesign holds, and has the way in',async()=>{
    const s=await pr.value(`(function(){const a=cycleWhereNote();ST.settings.newDesign=false;const b=cycleWhereNote();ST.settings.newDesign=true;return[a,b]})()`);
    has(s[0],/in Health/);hasnt(s[0],/Strategy/);
    has(s[1],/in Health/);hasnt(s[1],/Strategy/);
    await pr.page.evaluate(()=>{setSheet()});await pr.page.waitForTimeout(150);
    has(await pr.value(`document.querySelector('#view').innerText`),/The cycle calendar is in Health/,'Settings (a screen since 20 Dec) in the new design');
    ok(await pr.value(`!!document.querySelector('#view [data-cycle="settings"]')`),'Settings has no row that opens the Cycle screen');
    await pr.page.evaluate(()=>{NAV=[];render()});
  });
  await pr.close();
  pr=await open('en','2026-05-10T09:00:00',{noEnd:true});
  await test('"end not marked" shows on the open period whose end is really missing, and on no other row',async()=>{
    await pr.sheet('cycleAllSheet()');
    const rows=await pr.value(`[...document.querySelectorAll('#scrim .cyper .grow')].map(b=>b.innerText.replace(/\\s+/g,' ').trim())`);
    ok(rows.filter(r=>/end not marked/.test(r)).length===1&&/end not marked/.test(rows[0]),JSON.stringify(rows));
  });
  await pr.close();
  for(const lang of ['en','uk']){
    pr=await open(lang,'2026-12-14T09:00:00');
    await test('a history last logged 7 months ago says "Last period 25–29 Apr" and 233 days — never "No first day logged yet" ('+lang+')',async()=>{
      const card=textOf(await pr.value('cycleRow()'));
      has(card,lang==='en'?/Last period 25\s?–\s?29 Apr; nothing logged for 233 days/:/Останні місячні 25\s?–\s?29 квіт\.; 233 дні без записів/);
      hasnt(card,/перший день ще не записано|No first day/i);
      await pr.screen("NAV=[{screen:'cycle'}]",'.cyhero');
      const sh=await pr.value(`document.querySelector('.cyhero').innerText`);
      has(sh,lang==='en'?/Last period 25\s?–\s?29 Apr/:/Останні місячні 25\s?–\s?29 квіт\./);
      has(sh,lang==='en'?/Nothing logged for 233 days/:/233 дні без записів/);
      hasnt(sh,/No first day logged yet|Перший день ще не записано/);
    });
    await pr.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
