/* OVERHUMAN — on iPhone SE the last set's field is typed into under the Save bar.

   What the person saw (20 Dec, found by layout-stability on the one design): editing a past
   workout on an iPhone SE, scrolled to the end, tapping the last set's weight. The keyboard came
   up, the bottom bar (Save) stood on it — and covered the field. The browser only keeps a field
   above the keyboard; the bar is ours, so it is ours to clear.

   Expected, measured through the running app with the keyboard raised the iOS way (probe.js):
     - with the keyboard up the focused field ends at least 8 px above the bar's top, so what is
       typed is seen; it got there by the smallest scroll (no more than 8 px past the bar's top
       plus the one row of slack the layout-stability bound allows);
     - scrolled to the end with the keyboard up, the last row ends above the bar's top: the room the
       page gets at its end is the keyboard's height (main's padding), and no more than that;
     - with the keyboard down nothing changed: the page has the same height and the bar the same
       place as before the tap.
   Both languages, because the labels differ in length. If Playwright is missing it says so and
   fails (a SKIP is a failure). */
const {boot}=require('./probe.js');

let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const SE={w:375,h:667,kb:304};   // iPhone SE and its keyboard with the suggestion bar (layout-stability DEV.se)

async function run(lang){
  const P=await boot({lang,seed:'lifter',page:{viewport:{width:SE.w,height:SE.h},isMobile:true,hasTouch:true}});
  if(!P)return null;
  const pg=P.page;
  await pg.evaluate(()=>{NAV=[{screen:'history'},{screen:'sessEdit',params:{id:ST.sessions[0].id}}];render()});
  await P.settled();
  const q=await pg.evaluate(()=>{const l=[...document.querySelectorAll('#view .k-screen.has-bar input[id^="se_w_"]')];
    return l.length?'#'+l[l.length-1].id:null});
  if(!q)throw new Error('ASSUMPTION BROKEN: no set field on the workout editor');
  if(!(await pg.$('#view .k-screen.has-bar .k-bar')))throw new Error('ASSUMPTION BROKEN: the workout editor has no bottom bar');
  /* scrolled to the end, as far as the page goes */
  await pg.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  await pg.waitForTimeout(80);
  const look=()=>pg.evaluate(q=>{const f=document.querySelector(q).getBoundingClientRect(),b=document.querySelector('#view .k-screen.has-bar .k-bar').getBoundingClientRect();
    return{ft:f.top,fb:f.bottom,bt:b.top,bb:b.bottom,sh:document.documentElement.scrollHeight,vv:visualViewport.height}},q);
  const o={q};
  o.down0=await look();
  const c=await pg.evaluate(q=>{const r=document.querySelector(q).getBoundingClientRect();return[r.left+Math.min(r.width/2,40),r.top+r.height/2]},q);
  await pg.touchscreen.tap(c[0],c[1]);
  await P.keyboard(SE.kb,q);
  await P.settled();
  o.up=await look();
  o.focused=await pg.evaluate(q=>document.activeElement===document.querySelector(q),q);
  /* scrolled to the end with the keyboard up: where the last row ends, and how much room the page got */
  o.endUp=await pg.evaluate(()=>{window.scrollTo(0,document.documentElement.scrollHeight);
    const b=document.querySelector('#view .k-screen.has-bar .k-bar'), last=b.previousElementSibling;
    return{lastEnd:last.getBoundingClientRect().bottom,bt:b.getBoundingClientRect().top,sh:document.documentElement.scrollHeight,
      kbh:parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--kbh'))||0}});
  await P.keyboard(0);
  await pg.evaluate(()=>document.activeElement&&document.activeElement.blur&&document.activeElement.blur());
  await P.settled(); await pg.waitForTimeout(450);
  o.down1=await look();
  o.errors=P.errors.slice();
  await (P.close?P.close():P.browser.close());
  return o;
}

(async function(){
  for(const lang of ['en','uk']){
    const o=await run(lang);
    if(!o){console.log('SKIP: playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
    const L=lang+': ';
    await t(L+'the field was below the bar\'s top once the keyboard came up, so this checks something',async()=>{
      ok(o.focused,'the tap did not focus '+o.q);
      ok(o.down0.fb>o.up.bt-8,'the field was already clear of where the bar stands on the keyboard (field bottom '+o.down0.fb+', bar top '+o.up.bt+')');
    });
    await t(L+'on iPhone SE the last set\'s field is typed into above the Save bar, not under it',async()=>{
      ok(o.up.fb<=o.up.bt-8+0.5,'the field ends at '+o.up.fb.toFixed(1)+', the bar starts at '+o.up.bt.toFixed(1)+': it is covered');
      ok(o.up.ft>=0,'the field went off the top of the screen ('+o.up.ft+')');
    });
    await t(L+'it rose by the smallest scroll, not more',async()=>{
      const need=o.down0.fb-(o.up.bt-8), moved=o.down0.ft-o.up.ft;
      ok(moved<=need+48,'moved '+moved.toFixed(1)+' px where '+need.toFixed(1)+' were needed');
    });
    await t(L+'scrolled to the end with the keyboard up, the last row comes out from under the bar',async()=>{
      ok(o.endUp.kbh>0,'ASSUMPTION BROKEN: the keyboard covers nothing of the page (--kbh '+o.endUp.kbh+')');
      ok(o.endUp.lastEnd<=o.endUp.bt+0.5,'the last row ends at '+o.endUp.lastEnd.toFixed(1)+', under the bar that starts at '+o.endUp.bt.toFixed(1));
    });
    await t(L+'the page gets the keyboard\'s height at its end and no more, so it scrolls no further than it must',async()=>{
      ok(o.endUp.sh<=o.down0.sh+o.endUp.kbh+0.5,'page height '+o.down0.sh+' → '+o.endUp.sh+' with a '+o.endUp.kbh+' px keyboard');
    });
    await t(L+'with the keyboard down nothing changed: the same page height and the bar in the same place',async()=>{
      ok(Math.abs(o.down1.sh-o.down0.sh)<=0.5,'page height '+o.down0.sh+' → '+o.down1.sh);
      ok(Math.abs(o.down1.bt-o.down0.bt)<=0.5,'bar top '+o.down0.bt+' → '+o.down1.bt);
    });
    await t(L+'no page errors',async()=>{ok(!o.errors.length,o.errors.join(' | '))});
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
