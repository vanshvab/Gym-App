/* OVERHUMAN — what the Cycle tile, the Cycle screen, its day log and Settings say, read off the running app

   Each test is named after what a person saw. The history is the
   Period Calendar fixture (a made-up person) read through the real reader; the clock
   is frozen. Expected values are worked out by hand from the dates:
     last first day 21 Apr 2026 (end logged 25 Apr), the one before 7 Mar:
       7 Mar → 21 Apr = 24 + 21 = 45 days (over 40, so it is not the window);
     28 Jan → 7 Mar = 3 + 28 + 7 = 38 days (inside 21–40, so it is);
     26 Oct 2025 (no end logged) → 16 Dec 2025 = 5 + 30 + 16 = 51 days;
     21 Apr → 14 Dec 2026 = 9+31+30+31+31+30+31+30+14 = 237 days.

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

/* the fixture through the real reader, in a bare context */
async function periods(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Error,Promise,Uint8Array,DataView,Intl,Blob,Response,TextDecoder,DecompressionStream,isFinite,isNaN,Infinity,
    navigator:{languages:['en-GB']},ST:{settings:{lang:'en'}},localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},loadScript:()=>{throw new Error('no')}};
  vm.createContext(ctx);
  vm.runInContext(['core/dates.js','core/lang.js','data/strings/cycle.js','core/private.js','data/zip.js','domain/cycle.js','data/cycle-import.js']
    .map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+';globalThis.__r=cyiRead;',ctx);
  const SQL=await initSqlJs({locateFile:f=>path.join(ROOT,'vendor','sqljs-1.17.0',f)});
  const r=await ctx.__r(fs.readFileSync(path.join(__dirname,'fixtures','made','period-calendar.pc')),{sql:SQL});
  return r.periods;
}
function seed(P,o){return `ST.profile.sex='f';ST.settings.newDesign=${o.nd!==false};save();setCycle(true);
  ${JSON.stringify(P)}.forEach(function(p){addPeriod(p.start);if(p.end)PRIV.ends[p.start]=p.end});
  ${o.noEnd?'':"PRIV.ends['2026-04-21']='2026-04-25';"}psave();`}

(async()=>{
  const P=await periods();
  ok(P.length===57&&P[P.length-1].start==='2026-04-21','fixture: 57 periods, the last on 21 Apr 2026, got '+P.length);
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
  await test('"How the app uses your cycle" says the window the engine uses: 38 days instead of 28 — not "45 days instead of 14"',async()=>{
    await pr.sheet('cycleHowSheet()');
    const s=await pr.value(`document.querySelector('#scrim').innerText`);
    await pr.page.evaluate(()=>closeSheet());
    has(s,/38 days instead of 28/);
    hasnt(s,/instead of 14|4[45] days instead/);
    ok(await pr.value('loopWindow()')===38,'the engine window is not 38: the hand-worked expectation or the fixture moved');
  });
  await test('the tile and the Cycle screen do not say "Nothing is predicted" while the app holds a forecast',async()=>{
    ok(await pr.value('!!cycleTile()'),'no forecast on 10 May: the test needs one');
    await pr.screen("NAV=[{screen:'cycle'}]",'.cyhero');
    const s=(await pr.value('cycleTile().sub')).replace(/\u00a0/g,' ')+' '+await pr.value(`document.querySelector('.cyhero').parentNode.innerText.replace(/\u00a0/g,' ')`);
    hasnt(s,/Nothing is predicted|Нічого не прогнозується/);
    has(s,/Next period in 16–37 days/);  // the tile's line: 26 May − 10 May = 16, 16 Jun − 10 May = 37 (44 days, 9 early to 12 late: test/cycle-import.test.js)
    has(s,/expected 26 May\s?–\s?16 Jun/); // the screen
    await pr.page.evaluate(()=>{NAV=[];render()});
  });
  await test('the period list writes last year\'s dates with the year, and a past period with no end shows its cycle — "end not marked" only where the end is missing on the open period',async()=>{
    await pr.sheet('cycleAllSheet()');
    const rows=await pr.value(`[...document.querySelectorAll('#scrim .cyper .grow')].map(b=>b.innerText.replace(/\\s+/g,' ').trim())`);
    ok(rows.length===57,'all 57 periods, got '+rows.length);
    ok(rows.some(r=>r==='7 Mar 45-day cycle'),'no "7 Mar 45-day cycle" row (a leading zero, "07 Mar", was what the list showed): '+JSON.stringify(rows.slice(0,4)));
    ok(rows.some(r=>r==='26 Oct 2025 51-day cycle'),'no "26 Oct 2025 51-day cycle" row: '+JSON.stringify(rows));
    ok(!rows.some(r=>/end not marked/.test(r)),'"end not marked" on a period that has a cycle after it: '+JSON.stringify(rows));
    ok(/^21\s?–\s?25 Apr 5 days$/.test(rows[0]),'the open period with its logged end reads "21–25 Apr 5 days": '+rows[0]);
    await pr.page.evaluate(()=>closeSheet());
  });
  /* one design since 15 Dec (Ivan: «старого дизайну не повинно бути взагалі ні в кого»): a newDesign false left
     from an old phone no longer sends the note to a Strategy tile */
  await test('Settings says the cycle calendar is in Health, whatever newDesign holds, and has the way in',async()=>{
    const s=await pr.value(`(function(){const a=cycleWhereNote();ST.settings.newDesign=false;const b=cycleWhereNote();ST.settings.newDesign=true;return[a,b]})()`);
    has(s[0],/in Health/);hasnt(s[0],/Strategy/);
    has(s[1],/in Health/);hasnt(s[1],/Strategy/);
    await pr.page.evaluate(()=>{setSheet();go('setHealth')});await pr.page.waitForTimeout(150);
    has(await pr.value(`document.querySelector('#view').innerText`),/The cycle calendar is in Health/,'Settings › Health & cycle (since 21 Dec)');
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
    await test('a history last logged 7 months ago says "Last period 21–25 Apr" and 237 days — never "No first day logged yet" ('+lang+')',async()=>{
      const card=(await pr.value('cycleMoreTile().join(" ")')).replace(/\u00a0/g,' ');   // More's tile
      has(card,lang==='en'?/237 days not logged/:/237 днів без записів/);
      hasnt(card,/перший день ще не записано|No first day/i);
      await pr.screen("NAV=[{screen:'cycle'}]",'.cyhero');
      const sh=await pr.value(`document.querySelector('.cyhero').innerText`);
      has(sh,lang==='en'?/Last period 21\s?–\s?25 Apr/:/Останні місячні 21\s?–\s?25 квіт\./);
      has(sh,lang==='en'?/Nothing logged for 237 days/:/237 днів без записів/);
      hasnt(sh,/No first day logged yet|Перший день ще не записано/);
    });
    await pr.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
