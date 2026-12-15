/* OVERHUMAN — the island (Undo / info message) is swiped away with a finger

   What Ivan asked for (11 Dec): the island with Undo sat over the logger and
   could only be flicked DOWN, toward the tab bar it stands on. Then it went
   with a swipe up or sideways too; since 15 Dec it moves along one line only,
   left or right («щоб була одна траєкторія»). It stays 4–5 s, a swipe only hides it — the
   deleted set stays deleted, Undo is the button — the page under it does not
   scroll, VoiceOver has a "Hide" button, and with reduce-motion it leaves
   without an animation.

   The real app (test/probe.js), the real lifter fixture and its plan day,
   a real delete of a set; fingers through the DevTools input pipeline
   (test/thumb.js), so touch, pointer and click events are the phone's own.

     node test/island-swipe.test.js                                          */
const {boot,must}=require('./probe.js');
const {swipe,tap,centre}=require('./thumb.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
const ok=(c,what)=>is(!!c,true,what);

const MARK="beginDay(ST.mesos.find(m=>m.active),0,4);"+
  "ST.draft.entries[0].sets.forEach((s,i)=>{s.w=100+i;s.reps=8});save();";
const weights="ST.draft.entries[0].sets.map(s=>s.w)";
const island="!!document.getElementById('island')";

/* Delete set 1 the way the lifter does (swipe the row, tap the trash): the
   island with Undo appears. Returns the weights before the delete. */
async function delFirst(a){
  const p=a.page;
  await a.screen("NAV=[];openLog()",'.exblock .setrow');
  const before=await a.value(weights);
  must(before.length>=3,'the plan day has '+before.length+' sets on its first movement; the test needs 3');
  const pt=await p.evaluate(()=>{const r=document.querySelector('.exblock .setrow .prev');r.scrollIntoView({block:'center'});
    const b=r.getBoundingClientRect();return{x:b.x+b.width/2,y:b.y+b.height/2}});
  await swipe(p,pt.x,pt.y,-90,0);
  await p.click('.setrow.swopen .swdel');await p.waitForTimeout(200);
  must(await a.value("!!document.querySelector('#island .iact')"),'deleting a set did not show the island with Undo');
  await a.settled();
  return before;
}
async function islandAt(p){return centre(p,'#island .itext')}

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:664},hasTouch:true,isMobile:true},state:MARK});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;

    /* 1. Sideways: gone, the set stays deleted, the page did not move. */
    let before=await delFirst(a);
    await p.evaluate(()=>window.scrollTo(0,120));
    const y0=await a.value('window.scrollY');
    let c=await islandAt(p);
    await swipe(p,c.x,c.y,-160,0);
    is(await a.value(island),false,lang+': a swipe to the left hides the island');
    is(await a.value(weights),before.slice(1),lang+': and the set stays deleted (a swipe is not Undo)');
    is(await a.value('window.scrollY'),y0,lang+': the page under it did not scroll sideways or down');

    /* 2. One line only (Ivan, 15 Dec): a drag up does not move or hide it,
       a drag to the right hides it, and a diagonal drag moves it along x only. */
    before=await delFirst(a);
    await p.evaluate(()=>window.scrollTo(0,120));
    const y1=await a.value('window.scrollY');
    c=await islandAt(p);
    await swipe(p,c.x,c.y,0,-90);
    ok(await a.value(island),lang+': a swipe up leaves the island in place');
    is(await a.value('window.scrollY'),y1,lang+': and the page did not scroll with the finger');
    await p.evaluate(()=>{const e=document.getElementById('island');window.__ty=[];
      new MutationObserver(()=>window.__ty.push(e.style.transform)).observe(e,{attributes:true,attributeFilter:['style']})});
    c=await islandAt(p);
    await swipe(p,c.x,c.y,160,70);
    is(await a.value(island),false,lang+': a diagonal swipe to the right hides it');
    is(await a.value("window.__ty.some(t=>/translate\\(|translateY/.test(t))"),false,lang+': and it travelled along x only, never up or down');
    is(await a.value(weights),before.slice(1),lang+': the set stays deleted');

    /* 3. A finger that barely moves is not a swipe: the island snaps back and stays. */
    before=await delFirst(a);
    c=await islandAt(p);
    await swipe(p,c.x,c.y,20,0,4);
    ok(await a.value(island),lang+': a 20 px nudge leaves the island where it is');
    is(await a.value("document.getElementById('island').style.transform"),'',lang+': and it is back in its place');

    /* 4. Undo still undoes, after a nudge too. */
    const u=await centre(p,'#island .iact');
    await tap(p,u.x,u.y);
    is(await a.value(weights),before,lang+': a tap on Undo puts the set back');

    /* 5. A swipe that starts ON Undo hides the island and does not undo. */
    before=await delFirst(a);
    const u2=await centre(p,'#island .iact');
    await swipe(p,u2.x,u2.y,140,0);
    is(await a.value(island),false,lang+': a swipe starting on Undo hides the island');
    is(await a.value(weights),before.slice(1),lang+': and does not undo');

    /* 6. VoiceOver: a named button hides it without undoing. */
    before=await delFirst(a);
    is(await a.value("document.querySelector('#island .ihide').getAttribute('aria-label')"),
      lang==='uk'?'Сховати повідомлення':'Hide the message',lang+': VoiceOver has a Hide button with a name');
    await p.evaluate(()=>document.querySelector('#island .ihide').click());await p.waitForTimeout(320);
    is(await a.value(island),false,lang+': it hides the island');
    is(await a.value(weights),before.slice(1),lang+': and the set stays deleted');

    /* 7. It stays 4–5 s on its own: there at 4 s, gone by 5 s. */
    await delFirst(a);
    await p.clock.install();
    await p.evaluate(()=>{const e=document.getElementById('island');toast(e.msg,{action:{label:'Відмінити',fn:function(){window.__undone=1}}})});
    await p.clock.runFor(4000);
    ok(await a.value(island),lang+': the island is still there after 4 s');
    await p.clock.runFor(1000);
    is(await a.value(island),false,lang+': and gone by 5 s');
    is(await a.value('!!window.__undone'),false,lang+': hiding by itself never runs Undo');
    await a.close();

    /* 8. Reduce-motion: thrown away, it is gone at once — no fly-out, no fade. */
    const b=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:664},hasTouch:true,isMobile:true,reducedMotion:'reduce'},state:MARK});
    const q=b.page;
    await delFirst(b);
    c=await islandAt(q);
    const cdp=await q.context().newCDPSession(q);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:c.x,y:c.y}]});
    for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:c.x-i*20,y:c.y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    is(await b.value(island),false,lang+': with reduce-motion the swiped island is gone at once');
    if(a.errors.length||b.errors.length){fail++;console.log('FAIL page errors: '+a.errors.concat(b.errors).slice(0,3).join(' | '))}
    await b.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
