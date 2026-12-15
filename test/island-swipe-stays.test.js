/* OVERHUMAN — swiping the island away does not swipe the screen under it

   What Ivan saw (15 Dec, iPhone): on Food → Diary he deleted an entry, the
   island «Entry removed · Undo» came up at the bottom, and when he swiped it
   sideways to throw it away the screen underneath sometimes swiped too — the
   tab changed. «Якщо свайпати це вікно, яке вилітає, то часом можуть
   свайпнутись екрани. Це не ок».

   The rule: a gesture that starts on the island belongs to the island alone.
   The swipe between tabs listens on the document and stood aside only for
   controls, swipe rows and sideways strips; the island's text is none of them,
   so a flick on it was also a flick between tabs.

   The real app (test/probe.js) on an iPhone 13 (390 x 844), both languages, a
   real entry deleted with a real swipe and the trash, fingers through the
   DevTools input pipeline (test/thumb.js): touch, pointer and click events are
   the phone's own. Then the same on Statistics with an island of its own.

     node test/island-swipe-stays.test.js                                    */
const {boot,must}=require('./probe.js');
const {swipe,centre}=require('./thumb.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

const IPHONE13={viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2};
/* Two entries today, so the diary still has a row after one is deleted. */
const SEED="ST.food.log=(ST.food.log||[]).concat(["+
  "{id:'isw1',date:today(),min:8*60,name:'Oats',g:100,per:{kcal:380,p:13,c:60,f:7}},"+
  "{id:'isw2',date:today(),min:13*60,name:'Rice',g:150,per:{kcal:130,p:3,c:28,f:0}}]);"+
  "if(typeof normalizeFood==='function')normalizeFood();";
const island="!!document.getElementById('island')";
/* Where the person is: the tab, the stack of screens, the Food scope, the
   page's scroll. None of it may move when the island is swiped. */
const where="({tab:TAB,nav:NAV.length,scope:viewOf('food.scope','log'),y:Math.round(window.scrollY)})";

/* Delete the first diary entry the way the person does: swipe the row, tap
   the trash. The island with Undo comes up. */
async function delEntry(a){
  const p=a.page;
  const pt=await p.evaluate(()=>{
    const row=document.querySelector('.tlitem[data-del]');
    if(!row)return null;
    const el=row.querySelector('.nm')||row.firstElementChild;
    el.scrollIntoView({block:'center'});
    const b=el.getBoundingClientRect();return{x:b.x+b.width/2,y:b.y+b.height/2};
  });
  must(pt,'the Food diary drew no deletable entry, so there is nothing to delete');
  await swipe(p,pt.x,pt.y,-90,0);
  must(await a.value("!!document.querySelector('.tlitem.swopen .swdel')"),'the swipe did not uncover the trash on the entry');
  await p.click('.tlitem.swopen .swdel');await p.waitForTimeout(200);
  must(await a.value("!!document.querySelector('#island .iact')"),'deleting the entry did not show the island with Undo');
  await a.settled();
}

async function throwIsland(a,dx,label){
  const p=a.page, before=await a.value(where), n=await a.value('(ST.food.log||[]).length');
  const c=await centre(p,'#island .itext');
  await swipe(p,c.x,c.y,dx,0);
  is(await a.value(island),false,label+': the swipe hid the island');
  is(await a.value(where),before,label+': the tab, the screen and its scroll did not move');
  is(await a.value('(ST.food.log||[]).length'),n,label+': and nothing was undone');
}

(async()=>{
  for(const lang of ['en','uk']){
    const a=await boot({lang,seed:'lifter',page:IPHONE13,state:SEED+"viewSet('food.scope','log');TAB='food';"});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;
    await a.screen("TAB='food';NAV=[]",'.tlitem[data-del]');
    must(await a.value("SWIPE_TABS.indexOf('food')>0&&SWIPE_TABS.indexOf('food')<SWIPE_TABS.length-1"),
      'Food is not between two swipeable tabs, so a sideways flick could not have changed the tab either way');

    /* 1. Food → Diary, the island Ivan swiped: to the left, then to the right. */
    await delEntry(a);
    await throwIsland(a,-200,lang+' Food diary, swipe left');
    await delEntry(a);
    await throwIsland(a,200,lang+' Food diary, swipe right');

    /* 2. Statistics, with an island of its own (the one every Undo uses). */
    await a.screen("TAB='prog';NAV=[]",'#main, main');
    must(await a.value("TAB==='prog'&&SWIPE_TABS.indexOf('prog')>0&&SWIPE_TABS.indexOf('prog')<SWIPE_TABS.length-1"),
      'Statistics is not open between two swipeable tabs');
    for(const dx of [-200,200]){
      await p.evaluate(()=>toast(t('food.entryRemoved'),{kind:'info',icon:'trash',action:{label:t('train.undo'),fn:function(){window.__undone=1}}}));
      await a.settled();
      await throwIsland(a,dx,lang+' Statistics, swipe '+(dx<0?'left':'right'));
      is(await a.value('!!window.__undone'),false,lang+' Statistics: the swipe did not run Undo');
    }

    if(a.errors.length){fail++;console.log('FAIL page errors: '+a.errors.slice(0,3).join(' | '))}
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
