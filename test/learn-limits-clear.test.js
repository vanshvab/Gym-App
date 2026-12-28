/* «Мої межі» made plain (Ivan, 28 Dec: «що це, навіщо це і як це можна покращити?», then «виглядає теж окей» of
   the mock-up). What he saw: the «Крок ваги» row did nothing when tapped, the 70 % of sets with a logged reserve
   had no progress anywhere, and every muscle's limits hid behind «М'язи без прямих сетів · 22». */
const {boot,must}=require('./probe.js');
const assert=require('node:assert/strict');
let passed=0,failed=0;
const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name)}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e))}};
(async()=>{
 const P=await boot({lang:'en',seed:'lifter'});must(P,'browser');
 try{
  const p=P.page;
  const m=await p.evaluate(()=>{const m=(ST.mesos||[]).find(x=>x.active);return m&&{id:m.id,name:m.name}});
  must(m,'the lifter seed runs a block');
  await test('tapping «Load steps» opens what it is: +5 % typical, own after 6 weight increases',async()=>{
    await p.evaluate(()=>{NAV=[];go('learn')});
    const row=p.locator('.k-row',{hasText:'Load steps'});
    assert.equal(await row.evaluate(e=>e.tagName),'BUTTON');
    await row.click();
    const txt=await p.locator('#scrim').innerText();
    assert.match(txt,/How much the weight in one exercise may go up/);
    assert.match(txt,/60 kg → 63 kg/);            // 60 × 1.05, RP's five per cent by hand
    assert.match(txt,/after 6 weight increases/);
    await p.evaluate(()=>closeSheet());
  });
  await test('a block with no reserve on any set shows 0 % of 70 %, and counts as left out',async()=>{
    const r=await p.evaluate(id=>{
      ST.sessions.filter(s=>s.mesoId===id).forEach(s=>(s.entries||[]).forEach(en=>(en.sets||[]).forEach(x=>{x.rir=null;x.fail=false})));
      NAV=[];go('learn');
      const rows=[...document.querySelectorAll('.k-row')].map(e=>e.innerText.replace(/\s+/g,' '));
      return{logged:rows.find(t=>/^Reserve logged/.test(t)),blocks:rows.find(t=>/^Blocks in the app/.test(t))};
    },m.id);
    assert.match(r.logged,/0% of sets · 70% needed/);
    assert.match(r.blocks,/0 counted · 1 left out/);
  });
  await test('a reserve on every set shows 100 %, and the block counts',async()=>{
    const r=await p.evaluate(id=>{
      ST.sessions.filter(s=>s.mesoId===id).forEach(s=>(s.entries||[]).forEach(en=>(en.sets||[]).forEach(x=>{x.rir=2})));
      NAV=[];go('learn');
      const rows=[...document.querySelectorAll('.k-row')].map(e=>e.innerText.replace(/\s+/g,' '));
      return{logged:rows.find(t=>/^Reserve logged/.test(t)),blocks:rows.find(t=>/^Blocks in the app/.test(t))};
    },m.id);
    assert.match(r.logged,/100% of sets/);
    assert.match(r.blocks,/1 counted · 0 left out/);
  });
  await test('with nothing trained this week the first muscles and their limits are in sight, not behind a tap',async()=>{
    const r=await p.evaluate(()=>{
      const wk=weekStart(today());ST.sessions.forEach(s=>{if(s.date>=wk)s.date=addDays(wk,-3)});
      NAV=[];go('learn');
      const shown=[...document.querySelectorAll('.lrn-mus')].filter(e=>!e.closest('details'));
      return{shown:shown.length,sub:shown[0]&&shown[0].querySelector('.k-sub').textContent,L:lm(Object.keys(MUS)[0])};
    });
    assert.equal(r.shown,5);
    assert.equal(r.sub,'typical · '+r.L.mev+' · '+r.L.mav+' · '+r.L.mrv);
  });
  assert.deepEqual(P.errors,[]);
 }finally{await P.close()}
 console.log('\n'+passed+' passed, '+failed+' failed');if(failed)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
