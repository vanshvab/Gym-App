/* OVERHUMAN — the training area's items from the design audit recheck (7 Dec)

   What the audit saw, and what is checked here through the running app in
   both languages:
     D6   "How to run this plan" with no plan said "No plan chosen" and offered
          nothing to tap — now a button that opens the programme choice;
     D7   the activities "History" sheet with no activities was an empty
          sheet — now it says why and offers to log one;
     D10  "Delete" in the block draft's sheet looked like "Keep" — now it is
          the danger button with the trash icon;
     RIR  "RIR 0 (i)" in the training card had a 51 × 20 px target — now at
          least 44 px tall, and its line keeps its height (the target is
          pulled into the line by its margins).

     node test/train-recheck.test.js                                      */
const {boot}=require('./probe.js');

let pass=0,fail=0;
const ok=(c,what,d)=>{if(c){pass++;console.log('PASS '+what)}else{fail++;console.log('FAIL '+what+(d?' — '+d:''))}};

(async()=>{
  for(const lang of ['uk','en']){
    /* D6, D7: a fresh install, no plan, no activities. */
    let a=await boot({lang,seed:'none'});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await a.screen("RUN=null;ST.planDraft=null;NAV=[{screen:'run'}]",'#runpick');
    await a.page.click('#runpick');await a.page.waitForTimeout(150);
    ok(await a.value("NAV.length&&NAV[NAV.length-1].screen==='how'"),lang+' D6: "No plan chosen" has a button, and it opens the programme choice');
    ok(await a.value("acts().length===0"),lang+': a fresh install has no activities');
    await a.value("(actAllSheet(),1)");
    ok(await a.value("!!document.querySelector('#scrim #actnone')&&document.querySelector('#scrim #actnone').textContent.length>40&&!!document.querySelector('#scrim #actnoneadd')"),
      lang+' D7: the empty History sheet says why and offers to log an activity');
    await a.value("(document.querySelector('#actnoneadd').click(),1)");await a.page.waitForTimeout(150);
    ok(await a.value("!document.querySelector('#scrim #actnone')&&!!document.querySelector('#scrim .sheet')"),lang+': and that opens the log form in the same sheet, not a second one');
    await a.close();

    /* D10 and the RIR target, on the lifter fixture. */
    a=await boot({lang,seed:'lifter'});
    await a.value("(ST.planDraft={mb:{name:'Draft',days:[]}},closeSheet&&closeSheet(),mbDiscardSheet(),1)");
    ok(await a.value("(function(){const b=document.querySelector('#scrim #mbdrop');return !!b&&b.classList.contains('danger')&&!!b.querySelector('svg')})()"),lang+' D10: Delete in the draft sheet is the danger button with the trash icon');
    await a.value("(closeSheet(),1)");
    await a.screen("NAV=[];ST.draft=null;TAB='train'",'.sechead .k-info');
    const m=await a.value(`(function(){const b=document.querySelector('.sechead .k-info'),line=b.parentElement;
      const r=b.getBoundingClientRect(),h0=line.getBoundingClientRect().height;b.style.display='none';const h1=line.getBoundingClientRect().height;b.style.display='';
      return{w:r.width,h:r.height,dh:Math.abs(h0-h1)}})()`);
    /* Within one layout unit (1/64 px): 44 laid out at a fractional offset
       can read 43.9992 depending on when the font arrived. */
    const LU=1/64;
    ok(m.w>=44-LU&&m.h>=44-LU,lang+' RIR: the "RIR (i)" target is at least 44 × 44',JSON.stringify(m));
    ok(m.dh<=0.5,lang+': and the line it sits in keeps its height',JSON.stringify(m));
    ok(a.clean(),lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
