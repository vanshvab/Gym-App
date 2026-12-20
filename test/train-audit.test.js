/* OVERHUMAN — design audit 2026-12-06, training: V8 and V9

   V8 — right after importing from Hevy with no plan chosen, the training tab
        showed only "Where to start": the imported workouts and the tiles
        were nowhere, nothing said the import had worked.
   V9 — the warning that unticked sets will not be saved was tiny grey text in
        the middle of the finish screen, far from Save.

   Data: the owner's real, de-identified Hevy export (9 workouts) and the
   shared lifter fixture, through the running app.

     node test/train-audit.test.js                                        */
const fs=require('fs'),path=require('path');
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-anon.csv'),'utf8');

(async()=>{
  for(const lang of ['uk','en']){
    /* V8 */
    const a=await boot({lang,seed:'none'});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await a.page.evaluate(csv=>{importCommit([importInspect('workouts.csv',csv)],{});save()},CSV);
    must(await a.value("ST.sessions.length")===9,'the real Hevy file should bring 9 workouts');
    await a.screen("TAB='train';NAV=[]",'#nohist');
    is(await a.value("({start:!!document.querySelector('.card .ptitle'),tiles:!!document.querySelector('.bento'),n:/^9 /.test(document.querySelector('#nohist .k-sub').textContent)})"),
      {start:true,tiles:true,n:true},lang+': with no plan, an imported history shows on the training tab: 9 workouts and the tiles');
    await a.page.click('#nohist .k-row');await a.page.waitForTimeout(150);
    is(await a.value("NAV[NAV.length-1]&&NAV[NAV.length-1].screen"),'history',lang+': and the row opens the history');
    await a.close();

    /* V9 */
    const b=await boot({lang,seed:'lifter',state:"beginDay(ST.mesos.find(m=>m.active),0,4);ST.draft.entries[0].sets[0].done=true;"});
    const open=await b.value("ST.draft.entries.reduce((n,en)=>n+en.sets.filter(s=>!s.done).length,0)");
    await b.screen("openLog();go('finish')",'#finopen');
    /* Save is pinned in the kit's bottom bar since 15 Dec (Ivan: «зроби щоб вона їздила за тб по екрану»), so
       "right above Save" is what the eye sees: with the warning on screen, Save stands below it, in sight. */
    await b.page.evaluate(()=>document.querySelector('#finopen').scrollIntoView({block:'center'}));await b.page.waitForTimeout(150);
    const r=await b.value("(function(){const w=document.querySelector('#finopen'),back=w.nextElementSibling,save=document.querySelector('#finsave');"+
      "const wr=w.getBoundingClientRect(),sr=save&&save.getBoundingClientRect();"+
      "return{warn:getComputedStyle(w.querySelector('svg')).color!==getComputedStyle(document.body).color,n:(w.textContent.match(/\\d+/)||[])[0],"+
      "next:back&&back.id,save:!!(save&&/finishSession/.test(save.getAttribute('onclick')||save.innerHTML)&&wr.bottom<=sr.top&&sr.bottom<=innerHeight&&wr.top>=0)}})()");
    is(r,{warn:true,n:String(open),next:'finback',save:true},lang+': the '+open+' unticked sets are said in the warning colour right above Save, with the way back');
    await b.page.click('#finback');await b.page.waitForTimeout(150);
    is(await b.value("NAV[NAV.length-1]&&NAV[NAV.length-1].screen"),'log',lang+': "Back to tick them" returns to the workout');
    await b.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
