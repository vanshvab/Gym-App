/* OVERHUMAN — "Muscles this session" shows the plan before the first set

   What the lifter saw: opened before the first set, the sheet said only
   "No completed sets yet". It counted ticked sets and nothing else, so the
   one moment the question matters — what does today train, and where does
   it leave my week — it had nothing to say.

   Through the running app (test/probe.js), both languages, dark and light:
     · on the shared lifter fixture, a workout just started: one row per muscle
       the plan trains, and the header counts every set of the workout;
     · a hand-worked workout from the real catalogue:
         Bench Press            chest | triceps, front delts   4 sets, 2 ticked, + 1 warm-up
         Close Grip Bench Press triceps | chest, front delts   3 sets, none ticked
       and earlier the same block week a session of Bench Press, 3 sets.
       By the landmarks' rule (training.js): only DIRECT sets — the muscle the
       movement is for — are held against MEV/MRV; a muscle it also uses gets
       0.5 a set, shown beside the count and never in it. Warm-ups count nothing.
         chest    direct today 4 planned, 2 done; week before 3 (Bench)  → 7
                  assisting: 1.5 today (Close Grip), 0 before          → +1.5
         triceps  direct today 3 planned, 0 done; week before 0         → 3
                  assisting: 2 today (Bench), 1.5 before               → +3.5
         fdelt    direct 0; assisting 2 + 1.5 = 3.5 today, 1.5 before  → +5
         the workout: 7 sets, 2 done (the warm-up is not a set of it)
       rows in that order (most direct sets first); with the lifter's own chest
       MRV at 6 the chest row says 1 past MRV and paints the part past it. The
       old sheet added the half sets and said 2.5 — weeks the progress screen
       showed inside the range (audit A1 P0-1, A5 X3);
     · MEV and MRV are explained once, in the key, through abbrInfo;
     · every piece of text in the sheet is at least 4.5:1 against the sheet
       (WCAG AA), in both themes; nothing in it is wider than the sheet.

     node test/session-muscles.test.js                                     */
const {boot}=require('./probe.js');

let pass=0,fail=0;
const ok=(cond,what,detail)=>{if(cond){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+(detail?' — '+detail:''))}};

/* The hand-worked workout, built from the real catalogue by name. */
const HAND=`(function(){
  const id=n=>{const e=CAT.find(x=>x.name===n);if(!e)throw new Error('ASSUMPTION BROKEN: no '+n+' in the catalogue');return e.id};
  const m=ST.mesos.find(x=>x.active);
  beginDay(m,0,2);
  const set=(done)=>({w:60,reps:8,done:!!done});
  ST.draft.entries=[
    {exId:id('Bench Press'),sets:[{w:40,reps:8,done:true,warm:true},set(1),set(1),set(0),set(0)]},
    {exId:id('Close Grip Bench Press'),sets:[set(0),set(0),set(0)]}];
  ST.sessions=ST.sessions.filter(s=>!(s.mesoId===m.id&&s.week===2));
  ST.sessions.push({id:'earlier-w2',date:ST.draft.date,mesoId:m.id,week:2,dayIdx:1,
    entries:[{exId:id('Bench Press'),sets:[set(1),set(1),set(1)]}]});
  ST.profile.lmSet=Object.assign({},ST.profile.lmSet,{chest:{mev:2,mav:4,mrv:6,at:Date.now()}});
  return 1})()`;

/* Contrast of every text node's colour against the sheet, in the page. */
const CONTRAST=`(function(){
  const lum=c=>{const m=c.match(/[\\d.]+/g).map(Number);const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};
    return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2])};
  const sh=document.querySelector('#scrim .sheet'), bg=getComputedStyle(sh).backgroundColor, lb=lum(bg), bad=[];
  sh.querySelectorAll('*').forEach(e=>{
    if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return;
    const r=e.getBoundingClientRect(); if(r.width<1)return;
    const cs=getComputedStyle(e), lf=lum(cs.color), k=(Math.max(lf,lb)+0.05)/(Math.min(lf,lb)+0.05);
    const op=+cs.opacity; if(k<4.5||op<1)bad.push(e.className+' "'+e.textContent.trim().slice(0,20)+'" '+k.toFixed(2));
  });
  return bad})()`;

(async()=>{
  for(const [lang,theme] of [['uk','dark'],['en','light'],['uk','light'],['en','dark']]){
    const tag=lang+' '+theme+': ';
    const a=await boot({lang,seed:'lifter',page:{isMobile:true,hasTouch:true},
      state:"setTheme('"+theme+"');beginDay(ST.mesos.find(m=>m.active),0,4);"});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;

    /* 1. Fresh workout, nothing ticked. */
    await a.screen('openLog()','.logsub button');
    await p.evaluate(()=>document.querySelector('.logsub button').click());
    await p.waitForSelector('#scrim .smrow');
    const fresh=await p.evaluate(()=>{
      let sets=0;const mus=new Set();
      ST.draft.entries.forEach(en=>{const ex=exById(en.exId);const n=en.sets.filter(s=>!s.warm&&!s.odd).length;sets+=n;
        if(ex&&exCountsVolume(ex)&&n){ex.pri.forEach(k=>mus.add(k));(ex.sec||[]).forEach(k=>mus.add(k))}});
      return{rows:document.querySelectorAll('#scrim .smrow').length,mus:[...mus].filter(k=>MUS[k]).length,sets,
        sum:document.querySelector('#scrim .smsum').textContent,ticked:ST.draft.entries.some(en=>en.sets.some(s=>s.done))}});
    ok(!fresh.ticked,tag+'the workout has no ticked set yet');
    ok(fresh.rows>0&&fresh.rows===fresh.mus,tag+'before the first set, one row for each muscle the workout trains',fresh.rows+' rows, '+fresh.mus+' muscles');
    ok(new RegExp('\\b0\\b.*\\b'+fresh.sets+'\\b').test(fresh.sum),tag+'the header counts every set of the workout: 0 of '+fresh.sets,fresh.sum);

    /* 2. The hand-worked workout. */
    await a.value('(closeSheet(),1)');
    await a.value(HAND);
    await a.screen('openLog()','.logsub button');
    await p.evaluate(()=>showMuscles());
    await p.waitForSelector('#scrim .smrow');
    const got=await p.evaluate(()=>[...document.querySelectorAll('#scrim .smrow')].map(r=>({
      n:r.querySelector('.smn').textContent,d:r.querySelector('.smd').textContent,
      wk:r.querySelector('.smwk span').textContent,bad:!!r.querySelector('.smwk .bad'),over:!!r.querySelector('.smx'),
      note:(r.querySelector('div.bad')||{}).textContent||'',ind:(r.querySelector('.smind')||{}).textContent||''})));
    const names=await p.evaluate(()=>['chest','triceps','fdelt'].map(k=>tr(mn(k))));
    ok(JSON.stringify(got.map(r=>r.n))===JSON.stringify(names),tag+'rows: chest, triceps, front delts — most sets first',got.map(r=>r.n).join(', '));
    const dec=lang==='uk'?s=>s.replace('.',','):s=>s;
    const want=lang==='uk'
      ?[['2 з 4 сьогодні','Тиждень 3 → 7'],['0 з 3 сьогодні','Тиждень 0 → 3'],['3,5 допоміжних сьогодні','Тиждень 0 → 0']]
      :[['2 of 4 today','Week 3 → 7'],['0 of 3 today','Week 0 → 3'],['3.5 assisting today','Week 0 → 0']];
    want.forEach((w,i)=>{const r=got[i]||{};
      ok(r.d===w[0]&&r.wk===w[1],tag+names[i]+': '+w[0]+' · '+w[1],(r.d||'')+' · '+(r.wk||''))});
    ['1.5','3.5','5'].forEach((n,i)=>{const r=got[i]||{};
      ok(new RegExp('^\\+'+dec(n).replace('.','\\.')+'\\s').test(r.ind||''),tag+names[i]+': +'+n+' assisting this week, beside the count',r.ind)});
    const sum=await p.evaluate(()=>document.querySelector('#scrim .smsum').textContent);
    ok(sum===(lang==='uk'?'Зроблено 2 з 7 сетів':'2 of 7 sets done'),tag+'the workout: 2 of its 7 sets done, the warm-up not among them',sum);
    ok(got[0]&&got[0].bad&&got[0].over&&/(^|\D)1(\D|$)/.test(got[0].note)&&got[0].note.indexOf(dec('2.5'))<0,tag+'chest goes 1 past its MRV of 6 by direct sets: said, and the part past it painted',JSON.stringify(got[0]));
    ok(got.slice(1).every(r=>!r.bad&&!r.over),tag+'triceps and front delts stay under MRV and are not coloured');

    /* 3. MEV and MRV explained once, in the key. */
    const key=await p.evaluate(()=>{const k=document.querySelector('#scrim .smkey');
      return{abbr:k?k.querySelectorAll('[role=button]').length:0,rows:document.querySelectorAll('#scrim .smrow [role=button]').length}});
    ok(key.abbr===2&&key.rows===0,tag+'MEV and MRV each have their (i) in the key, not repeated on every row',JSON.stringify(key));

    /* 4. Contrast and width. */
    const low=await p.evaluate(CONTRAST);
    ok(!low.length,tag+'every text in the sheet is at least 4.5:1 against it',low.slice(0,4).join(' | '));
    const wide=await p.evaluate(()=>{const s=document.querySelector('#scrim .sheet');return s.scrollWidth-s.clientWidth});
    ok(wide<=0,tag+'nothing in the sheet is wider than the sheet',String(wide));

    ok(a.clean(),tag+'nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
