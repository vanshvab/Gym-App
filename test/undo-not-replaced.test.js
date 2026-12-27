/* OVERHUMAN — "Time to measure" took the place of an Undo

   27 Dec, a Sunday, CI: a place marked with a doctor's words was taken off within the first seconds of opening the app;
   the reminder of the measurement day came 1.2 s after the start and stood where Undo had been. The tap meant for Undo
   opened the check-in, and the mark was lost. An Undo now keeps its place until it is used or gone; the reminder comes after.

     node test/undo-not-replaced.test.js                                    */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const ok=(c,what,got)=>{if(c){pass++;console.log('PASS '+what)}else{fail++;console.log('FAIL '+what+' — '+JSON.stringify(got))}};
(async()=>{
  await Promise.all(['en','uk'].map(async lang=>{
    /* Sunday 27 Dec 2026, the lifter's measurement day; the clock runs, so the reminder's timer does too. */
    const P=await boot({lang,seed:'lifter',clockRun:'2026-12-27T12:00:00+01:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
    if(!P){ok(false,lang+': no browser');return}
    const p=P.page, said=()=>p.evaluate(()=>{const i=document.querySelector('#island');return i?i.msg:null});
    const mark={area:'knee',how:'tweak',since:'2026-11-02',off:[],dx:'meniscus, no deep bend',clinic:true};
    must(await p.evaluate(()=>msIsDue()&&msSet().on),'the measurement day is today and its reminder is on');
    /* the reminder as the app's start calls it, with a mark taken off right after */
    const start=()=>p.evaluate(m=>{document.querySelector('#island')?.remove();ST.settings.msNagged='';ST.profile.inj=[m];save();
      remindBanner();painSheet();painAdd('knee');return document.querySelector('#island').msg},mark);
    const undo=await start();
    await p.waitForTimeout(2200);
    ok(await said()===undo,lang+': two seconds later Undo still stands',{undo,now:await said()});
    await p.locator('#island .iact').tap({timeout:4000});
    const back=await p.waitForFunction(()=>injuries().length,null,{timeout:3000}).then(()=>p.evaluate(()=>injuries()),()=>[]);
    ok(back.length===1&&back[0].dx===mark.dx&&back[0].since===mark.since,lang+': the tap on it puts the mark back whole',back);
    const later=()=>p.waitForFunction(u=>{const i=document.querySelector('#island');return i&&i.msg!==u&&i.querySelector('.iact')},undo,{timeout:9000}).then(()=>true,()=>false);
    ok(await later(),lang+': the reminder comes after Undo was used',await said());
    await start();
    ok(await later(),lang+': the reminder comes after an Undo nobody used is gone',await said());
    ok(P.clean(),lang+': no page errors',P.errors);
    await P.close();
  }));
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message+'\n'+pass+' passed, 1 failed');process.exit(1)});
