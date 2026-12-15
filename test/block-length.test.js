/* OVERHUMAN — the length of a block: seen, recommended, changed mid-block

   What the lifter asked for: the week label said "Тиждень 1/5" — five of
   what? And a block's length could not be changed once it ran. Now the label
   counts the deload ("Week 1 of 6 · 5 weeks building + deload"), the length
   is a choice of 3–8 accumulation weeks behind a tap, never below the weeks
   already trained, and the RIR of the weeks left is recomputed.

   Worked by hand on the real Full Body 3x programme (programMeso('fb3')):
   5 weeks, RIR 3 → 0, so rirSchedule(5,3,0) = 3 2 2 1 0 (one step a week from
   3 to 0 is four weeks; the fifth is spent at 2 first).
   Weeks 1 and 2 trained, the lifter now in week 3:
     · to 7 weeks: rirSchedule(7,3,0) — four steps and three extra weeks, at
       2, 3, 1 — is 3 3 2 2 1 1 0; weeks 1–2 keep 3 2, weeks 3–7 take the
       schedule's 2 2 1 1 0, none above the week before → 3 2 2 2 1 1 0;
       a slot of 3 sets a week carries 3 into weeks 6–7, the deload keeps its
       half, floor(3/2) = 1 (audit T18: half the sets, never more);
     · to 3 weeks: rirSchedule(3,3,0) = 3, round(1.5)=2, 0 → keep 3 2, then 0;
     · to 2 weeks: refused down to 3 (the floor, and two weeks are kept);
     · the deload week and a finished block cannot be resized.
   Recommendation, strongest first: an accepted learned length (5), else the
   block draft's level as the draft screen stores it (ST.draftIn.level; new 6 ·
   mid 5 · adv 4), else the plan's forecast.

     node test/block-length.test.js                                        */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

const SESS="(function(){const m=ST.mesos.find(x=>x.active);[1,2].forEach(w=>m.days.forEach((d,i)=>{beginDay(m,i,w);"+
  "ST.draft.entries.forEach(en=>en.sets.forEach(s=>{s.w=s.w||40;s.reps=10;s.rir=2;s.done=true}));commitSession(ST.draft,{now:Date.now()});ST.draft=null}));save();return mesoWeek(m)})()";
const M="ST.mesos.find(x=>x.active)";

(async()=>{
  /* Domain, through the running app. */
  {
    const a=await boot({lang:'uk',seed:'none',state:"activateMeso(programMeso('fb3',null,3));"});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    must(JSON.stringify(await a.value("(function(){const m="+M+";return [m.weeks,m.startRIR,m.endRIR,m.rirs]})()"))==='[5,3,0,[3,2,2,1,0]]','fb3 should start as 5 weeks, RIR 3 → 0');
    must(await a.value(SESS)===3,'with weeks 1 and 2 trained the lifter should be in week 3');
    is(await a.value("blockWeeksMin("+M+")"),3,'not shorter than 3: the floor, and two weeks are kept');
    await a.value("(blockSetWeeks("+M+",7),1)");
    is(await a.value("(function(){const m="+M+";const sl=m.days[0].slots[0];return [m.weeks,m.rirs,sl.ws.length,sl.ws[5],sl.ws[6],sl.dl]})()"),
      [7,[3,2,2,2,1,1,0],7,3,3,1],'to 7 weeks: RIR 3 2 2 2 1 1 0, the new weeks carry the last count, the deload keeps its sets');
    await a.value("(blockSetWeeks("+M+",3),1)");
    is(await a.value("(function(){const m="+M+";return [m.weeks,m.rirs,m.days[0].slots[0].ws.length]})()"),[3,[3,2,0],3],'to 3 weeks: the trained weeks keep 3 2, the last is 0');
    await a.value("(blockSetWeeks("+M+",2),1)");
    is(await a.value(M+".weeks"),3,'2 weeks is refused: it stays at 3');
    is(await a.value("blockCanResize("+M+")"),true,'week 3 of a 3-week block can still be resized');
    is(await a.value("(function(){const m="+M+";const k=m.weeks;m.weeks=2;const r=blockCanResize(m);m.weeks=k;return r})()"),false,'in the deload week the length is fixed');

    /* The recommendation. */
    is(await a.value("blockWeeksRec("+M+".days).why"),'forecast','no learned length, no level: the forecast');
    await a.value("(ST.draftIn=Object.assign(draftInputs(),{level:'new'}),1)");
    is(await a.value("JSON.stringify(blockWeeksRec("+M+".days))"),'{"weeks":6,"why":"level"}','a new lifter: 6');
    await a.value("(ST.draftIn=Object.assign(draftInputs(),{level:'adv'}),1)");
    is(await a.value("blockWeeksRec("+M+".days).weeks"),4,'an advanced lifter: 4');
    await a.value("(ST.learn=Object.assign({},ST.learn,{on:true,dec:{'weeks:gain':{choice:'accept',v:5,at:Date.now()}}}),ST.profile.goal='bulk',1)");
    is(await a.value("JSON.stringify(blockWeeksRec("+M+".days))"),'{"weeks":5,"why":"learned"}','an accepted learned length outranks the level');
    await a.close();
  }

  /* On screen, both languages: the label, the sheet, a change that stays. */
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'none',state:"activateMeso(programMeso('fb3',null,3));"});
    await a.value(SESS);
    await a.screen("TAB='train';NAV=[]",'#blockrow');
    const row=await a.value("document.querySelector('#blockrow').textContent");
    is(row.indexOf(lang==='uk'?'Тиждень 3 з 6':'Week 3 of 6')>=0&&row.indexOf(lang==='uk'?'5 тижнів накопичення + розвантаження':'5 weeks building + deload')>=0,true,lang+': the row says week 3 of 6 and the block\'s shape — '+row);
    await a.value("(document.querySelector('#blockrow .k-row').click(),1)");
    await a.page.waitForSelector('#blockweeks');
    is(await a.value("[...document.querySelectorAll('#blockweeks .k-chip')].map(c=>c.textContent.replace(' ★',''))"),['3','4','5','6','7','8'],lang+': the choice is 3 to 8 weeks');
    is(await a.value("!!document.querySelector('#blockrep')&&!!document.querySelector('#blockearly')"),true,lang+': 3 2 2 1 0 repeats a RIR, so why is said; and that the deload can come earlier');
    await a.value("(document.querySelector('#blockweeks .k-chip:nth-child(4)').click(),1)");
    await a.page.waitForTimeout(150);
    is(await a.value("[ST.mesos.find(x=>x.active).weeks,document.querySelector('#blockrirs').textContent.replace(/\\s+/g,' ')]"),
      [6,'W1 3 · W2 2 · W3 2 · W4 2 · W5 1 · W6 0 · DL'],lang+': 6 picked: the RIR line shows the new weeks');
    is(a.clean(),true,lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
