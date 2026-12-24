/* "A finished workout cannot be edited, only deleted whole" (audit TRK-6, 15 Dec).

   102.5 typed for 92.5, or one rep too many, stayed in records, the estimated
   max, volume and progression for good. Now the session's own page has Edit:
   a screen where a set's weight, reps and reserve change, a set or a movement
   is added or taken out, and the date and note move. Saved, the record is
   replaced whole and stamped, every number that reads the sessions follows,
   a real reload keeps it, and the other device takes it whole.

   The workout is the lifter fixture's latest (12 Dec, Upper Light). Expected
   values are worked out here from the sets themselves, by hand arithmetic
   (weight × reps over the work sets), never read off sessionStats:
     the first set of the first movement typed 72.5 → 102.5: + (102.5 − 72.5) × 10 = +300 kg
     its second set taken out:                               − 72.5 × 10 = −725 kg, one set fewer
     the last movement taken out:                            − its own tonnage and sets
     Bench Press added, 60 kg × 5:                           + 300 kg, one set more            */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}

(async function(){
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-15T18:00:00',page:{viewport:{width:390,height:844}}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  const settle=()=>pg.waitForTimeout(350);
  const reload=async function(){
    const url=pg.url().split('?')[0];
    await pg.goto('about:blank');await pg.goto(url,{waitUntil:'load'});
    await pg.waitForFunction(function(){return typeof render==='function'&&document.getElementById('view')&&document.getElementById('view').children.length>0});
    await pg.waitForTimeout(700);
  };
  const S0=await pg.evaluate(function(){const s=ST.sessions[0];return JSON.parse(JSON.stringify(s))});
  must(S0&&S0.entries.length>=3,'the fixture\'s latest workout has at least three movements');
  const ID=S0.id, E0=S0.entries[0], LAST=S0.entries[S0.entries.length-1];
  must(+E0.sets[0].w===72.5&&+E0.sets[0].reps===10&&+E0.sets[1].w===72.5&&+E0.sets[1].reps===10,'the first movement opens with 72.5 × 10, 72.5 × 10');
  /* independent arithmetic: the work sets, weight × reps */
  const work=x=>x.done!==false&&!x.warm&&(+x.reps>0);
  /* two dumbbells of the logged weight (Ivan, 23 Dec 2026): the workout's incline press and lateral raise */
  const two=en=>en.exId==='s_incline_dumbbell_press'||en.exId==='s_lateral_raise'?2:1;
  const ton=en=>two(en)*en.sets.filter(work).reduce((a,x)=>a+(+x.w||0)*(+x.reps),0);
  const nset=en=>en.sets.filter(work).length;
  const vol0=S0.entries.reduce((a,en)=>a+ton(en),0), sets0=S0.entries.reduce((a,en)=>a+nset(en),0);
  const VOL=vol0+300-725-ton(LAST)+300, SETS=sets0-1-nset(LAST)+1;
  const deviceA=await pg.evaluate(function(){return JSON.stringify(ST)});

  await t('the workout\'s page has Edit, and it opens the edit screen with no Save showing',async function(){
    await pg.evaluate(function(id){TAB='me';NAV=[];render();histOpen(id)},ID);await settle();
    const ok=await pg.evaluate(function(){const b=document.querySelector('#scrim .hhead .iconbtn');if(!b)return false;b.click();return true});
    must(ok,'an Edit button on the workout sheet');await settle();
    eq(await pg.evaluate(function(){return NAV.map(x=>x.screen)}),['sessEdit'],'stack');
    eq(await pg.evaluate(function(){return document.querySelector('[data-save]').classList.contains('k-idle')}),true,'Save hidden before a change');
  });
  await t('typing 102.5 shows Save, and the typing survives a real reload',async function(){
    await pg.fill('#se_w_0_0','102.5');await settle();
    eq(await pg.evaluate(function(){return document.querySelector('[data-save]').classList.contains('k-idle')}),false,'Save shown after a change');
    await reload();
    await pg.evaluate(function(id){if(SHEET)closeSheet();TAB='me';NAV=[];render();histEdit(id)},ID);await settle();
    eq(await pg.evaluate(function(){return document.getElementById('se_w_0_0').value}),'102.5','weight after the reload');
  });
  await t('a set and a movement are taken out, one is added, the date and note move',async function(){
    await pg.evaluate(function(){document.getElementById('se_w_0_1').closest('.se-row').querySelector('.iconbtn').click()});await settle();
    const n=await pg.evaluate(function(){return document.querySelectorAll('.se-ex').length});
    await pg.evaluate(function(i){document.querySelectorAll('.se-ex')[i].querySelector('.se-exh .iconbtn').click()},n-1);await settle();
    await pg.evaluate(function(){document.querySelector('#scrim .btn.danger').click()});await settle();
    await pg.evaluate(function(){seAddEx();pickTake('s_bench_press')});await settle();
    const k=await pg.evaluate(function(){return document.querySelectorAll('.se-ex').length-1});
    await pg.fill('#se_w_'+k+'_0','60');await pg.fill('#se_r_'+k+'_0','5');
    await pg.fill('#se_date','2026-12-11');await pg.fill('#se_note','Typo fixed');await settle();
    await pg.evaluate(function(){document.querySelector('[data-save]').click()});await settle();
    eq(await pg.evaluate(function(){return NAV.length}),0,'back on the page the workout was opened from');
  });
  const read=function(){return pg.evaluate(function(id){
    const s=ST.sessions.find(x=>x.id===id), st=sessionStats(s);
    const lb=liftBests(s.entries[0].exId);
    TAB='me';NAV=[{screen:'history'}];render();
    const row=[].find.call(document.querySelectorAll('#view .hrow'),b=>(b.getAttribute('onclick')||'').indexOf(id)>=0);
    return {date:s.date,note:s.note,stamped:typeof s.at==='number',vol:st.vol,sets:st.sets,
      first:[s.entries[0].sets[0].w,s.entries[0].sets[0].reps],n:s.entries.length,last:s.entries[s.entries.length-1].exId,
      best:lb&&lb.real?[lb.real.w,lb.real.reps]:null,row:row?row.textContent:null,index:ST.sessions.indexOf(s)};
  },ID)};
  await t('saved: the set, the movements, the date and note, stamped',async function(){
    const r=await read();
    eq([r.date,r.note,r.stamped,r.first,r.n,r.last],['2026-12-11','Typo fixed',true,[102.5,10],S0.entries.length,'s_bench_press'],'the record');
  });
  await t('tonnage, sets and the real best follow: hand arithmetic, '+VOL+' kg, '+SETS+' sets, 102.5 × 10',async function(){
    const r=await read();
    eq([r.vol,r.sets,r.best],[Math.round(VOL),SETS,[102.5,10]],'derived numbers');
    if(!r.row||r.row.indexOf(String(SETS))<0)throw new Error('History row does not say '+SETS+' sets: '+r.row);
  });
  await t('a real reload: every number is the same',async function(){
    const a=await read(); await reload(); const b=await read();
    eq(b,a,'after the reload');
  });
  await t('the other device takes the edit whole, the set taken out stays out',async function(){
    const r=await pg.evaluate(function(o){
      const A=JSON.parse(o.a), B=JSON.parse(JSON.stringify(ST));
      const pick=st=>{const s=st.sessions.find(x=>x.id===o.id);return [s.date,s.entries.length,s.entries[0].sets.length,s.entries[0].sets[0].w]};
      return [pick(syncMerge(A,B)),pick(syncMerge(B,A))];
    },{a:deviceA,id:ID});
    const want=['2026-12-11',S0.entries.length,E0.sets.length-1,102.5];
    eq(r,[want,want],'merged both ways');
  });
  if(P.errors.length)console.log('page errors: '+P.errors.join(' | '));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
