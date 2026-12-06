/* OVERHUMAN — any set in the live workout can be swiped away, with Undo

   What the lifter saw: only the last set could be taken off ("− Сет"); a
   wrong set in the middle stayed. Now a swipe on any set removes THAT set at
   once, and the island offers Undo, which puts the same set back in the same
   place. A long swipe deletes without the extra tap.

   Real TouchEvents on the running app (test/probe.js), the real lifter
   fixture and its real plan, and a real reload for persistence.

     node test/logger-set-delete.test.js                                   */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
const ok=(c,what)=>is(!!c,true,what);

/* Give each set of the first movement a weight of its own, so "which set went"
   is read off the data rather than off a count. */
const MARK="beginDay(ST.mesos.find(m=>m.active),0,4);"+
  "ST.draft.entries[0].sets.forEach((s,i)=>{s.w=100+i;s.reps=8});save();";
const weights="ST.draft.entries[0].sets.map(s=>s.w)";

/* Drag set `si` of the first movement sideways by dx px, as a thumb does. */
async function swipe(p,si,dx){
  return p.evaluate(async(a)=>{
    const row=document.querySelectorAll('.exblock')[0].querySelectorAll('.setrow')[a.si];
    const el=row.querySelector('.prev');
    const bb=el.getBoundingClientRect(),x=bb.x+bb.width/2,y=bb.y+bb.height/2;
    const mk=(t,cx,cy)=>new TouchEvent(t,{bubbles:true,cancelable:true,
      touches:t==='touchend'?[]:[new Touch({identifier:1,target:el,clientX:cx,clientY:cy})],
      changedTouches:[new Touch({identifier:1,target:el,clientX:cx,clientY:cy})]});
    el.dispatchEvent(mk('touchstart',x,y));
    for(let i=1;i<=10;i++){el.dispatchEvent(mk('touchmove',x+a.dx*i/10,y));await new Promise(s=>setTimeout(s,16))}
    el.dispatchEvent(mk('touchend',x+a.dx,y));
    await new Promise(s=>setTimeout(s,300));
  },{si,dx});
}

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'lifter',page:{hasTouch:true,isMobile:true},state:MARK});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;
    await a.screen('openLog()','.exblock .setrow');
    const before=await a.value(weights);
    must(before.length>=3,'the first movement of the plan day has '+before.length+' sets; the test needs at least 3');

    /* 1. Short swipe on the FIRST set uncovers the trash; the trash removes it at once. */
    await swipe(p,0,-90);
    ok(await p.$('.setrow.swopen .swdel'),lang+': a swipe on the first set uncovers its delete');
    await p.click('.setrow.swopen .swdel');
    await p.waitForTimeout(200);
    is(await a.value(weights),before.slice(1),lang+': the first set — not the last — is the one that went');
    is(await a.value("!!document.querySelector('#scrim')"),false,lang+': no confirm sheet in the way');
    const island=await p.$('#island .iact');
    ok(island,lang+': the island offers to take it back');
    is(await a.value("document.querySelector('#island .ibody').textContent"),
       lang==='uk'?'Сет 1 прибрано':'Set 1 removed',lang+': and says which set went');
    is(await a.value("document.querySelector('#island .iact').textContent"),lang==='uk'?'Відмінити':'Undo',lang+': the action is Undo');

    /* 2. Undo puts the same set back in the same place. */
    await island.click();
    await p.waitForTimeout(150);
    is(await a.value(weights),before,lang+': Undo puts the same set back where it was');

    /* 3. A long swipe on a middle set deletes it with no extra tap. */
    await swipe(p,1,-330);
    is(await a.value(weights),[before[0]].concat(before.slice(2)),lang+': a long swipe deletes the middle set outright');

    /* 4. It stays deleted after a reload. */
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    is(await a.value(weights),[before[0]].concat(before.slice(2)),lang+': the deletion survives a reload');

    /* 5. The last set standing cannot be swiped away. */
    is(await a.value("(function(){const en=ST.draft.entries[0];en.sets.splice(1);save();openLog();render();"+
       "return !!document.querySelectorAll('.exblock')[0].querySelector('.setrow[data-del]')})()"),false,
       lang+': a movement\'s only set has no swipe-delete');

    ok(a.clean(),lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
