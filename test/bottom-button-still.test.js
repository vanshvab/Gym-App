/* OVERHUMAN — the button at the bottom shook while the page scrolled

   Ivan, 24 Dec, a recording of «Build a workout»: «Нічого не повинно стрибати чи дрижати». Read off the recording: the
   button «Add to Thu 24 Dec» moved by up to 2 px in nearly every frame of a scroll and stood still whenever the page
   did; the tab bar under it never moved. The tab bar is fixed to the screen, the button was sticky to the page, and an
   iPhone works a sticky place out anew on every frame. No other browser shows the shake, so what is held here is the
   cause: under a scrolling finger the bar is fixed to the screen, and nobody can see it change over.

     1. a touch fixes the bar; its box is the same to the pixel, and the page is as long as it was;
     2. in every frame of a scroll it stands in one place, from the top of the page to its end, the last row above it;
     3. a sheet opened after a scroll, and closed, leaves it in the same place;
     4. a field with the keyboard up has the bar on the keyboard, and back after it;
     5. a screen left after a scroll and opened again has it in the same place;
     6. at the very end of a page a tap on a field gets the field: the page does not move under the finger (it was pulled up
        by the height of the bar, and a tap on the last set's weight opened the exercise).

     node test/bottom-button-still.test.js                                        */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const ok=(c,what,got)=>{if(c){pass++;console.log('PASS '+what)}else{fail++;console.log('FAIL '+what+' — '+JSON.stringify(got))}};
const read=()=>{const b=document.querySelector('#view .k-bar'),r=b.getBoundingClientRect(),p=b.previousElementSibling.getBoundingClientRect();
  return{pos:getComputedStyle(b).position,x:r.left,y:r.top,w:r.width,h:r.height,page:document.documentElement.scrollHeight,at:Math.round(scrollY),gap:Math.round((r.top-p.bottom)*10)/10}};
const near=(a,b)=>['x','y','w','h'].every(k=>Math.abs(a[k]-b[k])<0.6);
(async()=>{
  await Promise.all([[320,568],[390,844],[430,932]].map(async([width,height])=>{
    const P=await boot({lang:'en',seed:'lifter',page:{viewport:{width,height},isMobile:true,hasTouch:true}});
    if(!P){ok(false,width+': no browser');return}
    const p=P.page, look=()=>p.evaluate(read);
    const touch=()=>p.evaluate(()=>document.querySelector('#view .k-screen .k-body').dispatchEvent(new Event('touchstart',{bubbles:true})));
    const open=async()=>{await p.evaluate(()=>{go('calEdit',{sport:'run'});
      /* the builder's first workout fits a screen; a long one, as people build, does not */
      SB.steps=[].concat(...Array(6).fill(SB.steps)).map((s,i)=>Object.assign(JSON.parse(JSON.stringify(s)),{id:'t'+i}));render()});await p.waitForTimeout(700)};
    await p.evaluate(()=>{TAB='train';NAV=[];render()});await open();
    const a=await look();must(a.pos==='sticky'&&a.page>height+40,'the builder, its bar, a page that scrolls: '+JSON.stringify(a));
    await p.evaluate(()=>scrollTo(0,99999));await p.waitForTimeout(100);const end0=await look();
    await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(100);
    await touch();const b=await look();
    ok(b.pos==='fixed'&&near(a,b)&&a.page===b.page,width+': a touch fixes the bar where it stands, the page keeps its length',{a,b});
    const f=await p.evaluate(()=>new Promise(res=>{const o=[],e=document.querySelector('#view .k-bar'),max=document.documentElement.scrollHeight-innerHeight;let i=0;
      (function s(){scrollTo(0,max*i/30);requestAnimationFrame(()=>{o.push(e.getBoundingClientRect().top);if(++i>31)res(o);else s()})})()}));
    ok(new Set(f).size===1&&f[0]===b.y,width+': one place in every frame of a scroll',f);
    const end=await look();
    ok(near(end0,end)&&end.at===end0.at&&Math.abs(end.gap-end0.gap)<0.6,width+': the end of the page stands above the bar as before',{end0,end});
    await p.evaluate(()=>sbMore());await p.waitForTimeout(600);
    const sh=await p.evaluate(()=>getComputedStyle(document.querySelector('#view .k-bar')).position);
    await p.evaluate(()=>closeSheet());await p.waitForTimeout(700);
    /* a busy machine starts the page's own way back (.38 s) late: looked at once it has ended; three seconds later is a fault */
    await p.evaluate(async()=>{const m=document.querySelector('main');for(let i=0;i<75&&(m.getAnimations().length||getComputedStyle(m).transform!=='none');i++)await new Promise(r=>setTimeout(r,40))});const c=await look();
    ok(sh==='sticky'&&near(a,c)&&c.at===end0.at,width+': a sheet opened and closed leaves it in its place',{sh,c});
    await touch();const id=await p.evaluate(()=>{const i=document.querySelector('#view .sb-name');return'#'+i.id});
    await P.keyboard(300,id);await P.settled();const k=await look();
    await p.evaluate(()=>document.activeElement.blur());await P.keyboard(0);await P.settled();await p.waitForTimeout(500);const k2=await look();
    ok(Math.abs(k.y+k.h-(height-300))<=1&&near(a,k2),width+': on the keyboard while it is up, and back after it',{k,k2});
    /* CI, 25 Dec (card-hide): the room of a bar that a new drawing took away stayed until the next touch, which then moved the page */
    await touch();const gone=await p.evaluate(()=>{const v=document.getElementById('view'),on=!!BARDOCK;NAV=[];TAB='food';render();const a=document.documentElement.scrollHeight;barUndock();return{on,left:v.style.paddingBottom,a,b:document.documentElement.scrollHeight}});
    ok(gone.on&&gone.a===gone.b&&!gone.left,width+': a drawing without the bar keeps none of its room',gone);
    await p.evaluate(()=>{TAB='train';NAV=[];render()});await open();
    await touch();await p.evaluate(()=>back());await p.waitForTimeout(700);await open();const d=await look();
    ok(near(a,d),width+': the screen opened again has it in the same place',{a,d});
    await p.evaluate(()=>{TAB='train';NAV=[{screen:'history'},{screen:'sessEdit',params:{id:ST.sessions[0].id}}];render()});await p.waitForTimeout(700);
    await p.evaluate(()=>scrollTo(0,99999));await p.waitForTimeout(100);
    const last=await p.evaluate(()=>{const bar=document.querySelector('#view .k-bar').getBoundingClientRect().top;
      const f=[...document.querySelectorAll('#view input')].filter(e=>{const r=e.getBoundingClientRect();return e.id&&r.top>0&&r.bottom<bar}).pop();return f&&{id:f.id,y:f.getBoundingClientRect().top,at:scrollY}});
    must(last&&last.at>0,'a long workout with a field above the bar at its end: '+JSON.stringify(last));
    await p.tap('#'+last.id);
    const hit=await p.evaluate(()=>({id:document.activeElement.id,screen:NAV[NAV.length-1].screen}));
    ok(hit.id===last.id&&hit.screen==='sessEdit',width+': at the end of the page a tap on a field gets that field',{last,hit});
    ok(P.clean(),width+': no page errors',P.errors);
    await P.close();
  }));
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message+'\n'+pass+' passed, 1 failed');process.exit(1)});
