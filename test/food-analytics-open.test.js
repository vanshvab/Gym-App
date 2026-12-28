/* OVERHUMAN — Food › Analytics: the tiles are a strip, and each opens

   Ivan, 22 Dec: «Оця аналітика знизу біля Habits в Food: оці плитки треба зробити слайдером, раз, а по-друге, щоб вони
   відкривалися по кліку на них.» They were a two-by-two grid of cards that did nothing when tapped.

   Real data: the owner's weigh-ins (Hevy export, moved so 25 Oct 2025 is 15 Dec 2026) and his four complete food days of
   7–10 Dec 2026 laid in turn over 28 days: 2 888, 2 723, 2 823, 2 706 kcal, 2 785 a day on average.

     node test/food-analytics-open.test.js                                                                        */
const {weighins}=require('./real-nutrition.js');
const {boot,must}=require('./probe.js');
const {D4}=require('./food-an-seed.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const DELTA=Math.round((Date.parse('2026-12-15')-Date.parse('2025-10-25'))/864e5);
const shift=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const W=weighins().filter(([d])=>d<='2025-10-25').map(([d,kg])=>[shift(d,DELTA),kg]);
const STATE="ST.profile.bw=[];"+JSON.stringify(W)+".forEach(function(w){addBW(w[1],w[0])});ST.profile.sex='m';ST.profile.height=181;"+
  "ST.food.log=[];ST.food.plan=null;ST.food.checkins=[];var D4="+JSON.stringify(D4)+";for(var i=1;i<=28;i++){var x=D4[i%4];"+
  "ST.food.log.push({id:'m'+i,date:addDays(today(),-i),t:720,name:'day',g:100,per:{kcal:x.kcal,p:x.p,c:x.c,f:x.f},meal:'M'})}"+
  "ST.profile.goal='cut';startPhase({kind:'cut',preset:'rec',start:addDays(today(),-40)});";
const KINDS=['exp','trend','bal','goal'];

(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-15T12:00:00',state:STATE,page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(450);
  const home=async()=>{await ev(()=>{if(SHEET)closeSheet();NAV=[];TAB='food';render()});await settle()};
  await home();
  must(await ev(()=>!!document.querySelector('#anstrip')),'the analytics are not drawn: no food in the last two weeks');

  await t('the four analytics tiles were a grid: one row now, wider than half the page, the next one peeking',async()=>{
    const r=await ev(()=>{const s=document.querySelector('#anstrip'),k=[...s.children],b=k.map(x=>x.getBoundingClientRect());
      return{kinds:k.map(x=>x.dataset.an),rows:new Set(b.map(x=>Math.round(x.top))).size,hs:new Set(b.map(x=>Math.round(x.height))).size,
        w:b[0].width/innerWidth,peek:b[1].left<innerWidth-40&&b[1].right>innerWidth,slides:s.scrollWidth>s.clientWidth,tag:k.every(x=>x.tagName==='BUTTON')}});
    is(r.kinds,KINDS,'tiles');is(r.rows,1,'rows');is(r.hs,1,'heights');ok(r.w>.5&&r.w<.8,'tile is '+r.w+' of the page');ok(r.peek,'the second tile does not peek');ok(r.slides,'the strip does not slide');ok(r.tag,'a tile is not a button');
  });
  for(const k of KINDS){
    await t('the '+k+' tile did nothing when tapped: it opens its own screen with the same figure and a chart, and Back returns to the same place in the strip',async()=>{
      await home();
      const was=await ev(k=>{const b=document.querySelector('.antile[data-an='+k+']'),s=document.querySelector('#anstrip');
        window.scrollTo(0,b.getBoundingClientRect().top+scrollY-300);s.scrollLeft=b.offsetLeft-s.offsetLeft;
        return{v:b.querySelector('.antv').textContent}},k);
      await settle();
      Object.assign(was,await ev(()=>({y:Math.round(scrollY),x:Math.round(document.querySelector('#anstrip').scrollLeft)})));
      if(k!=='exp')ok(was.x>100,'precondition: the strip was swiped ('+was.x+')');
      ok(was.y>300,'precondition: the page is scrolled');
      await pg.tap('.antile[data-an='+k+']');await settle();
      const o=await ev(()=>({nav:NAV.map(n=>[n.screen,n.params.k]),v:document.querySelector('#view .ancard .antv').textContent,
        mean:document.querySelector('#view .ancard p').textContent,chart:!!document.querySelector('#view svg.anch'),
        seg:document.querySelectorAll('#seg-foodan [role=tab]').length,next:document.querySelectorAll('#view .k-list button.k-row').length,y:scrollY}));
      is(o.nav,[['foodAn',k]],'the screen');is(o.v,was.v,'the figure');ok(/\d/.test(o.v),'no figure: '+o.v);
      ok(o.mean.length>40&&/\d/.test(o.mean),'no sentence with a number: '+o.mean);ok(o.chart,'no chart');is(o.seg,3,'periods');ok(o.next>0,'no next step');is(o.y,0,'opens at its top');
      await pg.tap(':is(#view,#pinhost) .k-back');await settle();
      const b=await ev(()=>({nav:NAV.length,y:Math.round(scrollY),x:Math.round(document.querySelector('#anstrip').scrollLeft)}));
      is(b.nav,0,'back');ok(Math.abs(b.y-was.y)<=1,'page at '+b.y+', left at '+was.y);ok(Math.abs(b.x-was.x)<=1,'strip at '+b.x+', left at '+was.x);
    });
  }
  await t('the numbers inside add up: food 2,785 minus expenditure is the balance, and expenditure is the engine\'s',async()=>{
    await home();
    const r=await ev(()=>{go('foodAn',{k:'bal'});const q=[...document.querySelectorAll('#view .eqrow b')].map(b=>+b.textContent.replace(/[^\d−-]/g,'').replace('−','-'));
      return{q,e:checkIn().measured}});
    is(r.q[0],2785,'food by hand');is(r.q[0]-r.q[1],r.q[2],'food − expenditure');is(r.q[1],r.e.tdee,'the engine\'s expenditure');
  });
  await t('a longer period changes the chart, never the figure',async()=>{
    await home();
    const r=await ev(()=>{const read=()=>({v:document.querySelector('#view .antv').textContent,n:document.querySelectorAll('#view svg.anch .anbar,#view svg.anch .anno').length});
      go('foodAn',{k:'exp'});const a=read();document.querySelectorAll('#seg-foodan [role=tab]')[2].click();const b=read();document.querySelectorAll('#seg-foodan [role=tab]')[1].click();return[a,b]});
    is(r[0].n,28,'28 days');is(r[1].n,90,'90 days');is(r[0].v,r[1].v,'the figure moved');
  });
  for(const [name,w,h] of [['SE',375,667],['13',390,844],['Pro Max',430,932]]){
    await t('an opened tile scrolled down stays where it was after a redraw and after Back from a screen over it (iPhone '+name+')',async()=>{
      await pg.setViewportSize({width:w,height:h});
      const bad=[];
      for(const k of KINDS){
        await home();await ev(k=>go('foodAn',{k}),k);await settle();
        await ev(()=>window.scrollTo(0,99999));await pg.waitForTimeout(120);
        const y=await ev(()=>Math.round(scrollY));if(y<20){bad.push(k+': nothing to scroll ('+y+')');continue}
        await ev(()=>renderBg());await settle();const r=await ev(()=>Math.round(scrollY));
        await ev(()=>go('learn'));await settle();await ev(()=>navBack());await settle();const b=await ev(()=>Math.round(scrollY));
        if(Math.abs(r-y)>1||Math.abs(b-y)>1)bad.push(k+': left at '+y+', redrawn '+r+', back '+b);
      }
      await pg.setViewportSize({width:390,height:844});
      is(bad,[]);
    });
  }
  await t('every "What next" row leads somewhere; a due week opens Week analysis from Expenditure (its old sheet left with PR 375 and the row did nothing)',async()=>{
    const bad=[];
    for(const k of KINDS){
      await home();await ev(k=>{foodState().lastCheckIn=null;go('foodAn',{k})},k);await settle();
      const n=await ev(()=>document.querySelectorAll('#view .k-list button.k-row').length);
      for(let i=0;i<n;i++){
        await home();await ev(k=>go('foodAn',{k}),k);await settle();
        const l=await ev(i=>{const b=document.querySelectorAll('#view .k-list button.k-row')[i];b.click();return b.textContent},i);await settle();
        const w=await ev(()=>({top:NAV.length?NAV[NAV.length-1].screen+(NAV[NAV.length-1].params.k||''):TAB,sheet:!!SHEET}));
        if(w.top==='foodAn'+k&&!w.sheet)bad.push(k+': '+l);
        if(k==='exp'&&i===0)is([/^Week analysis/.test(l),w.top],[true,'weekAn'],'the first row of Expenditure');
      }
    }
    is(bad,[],'rows that open nothing');
  });
  await t('(i) says how the figure is worked out',async()=>{
    await home();await ev(()=>go('foodAn',{k:'exp'}));await settle();
    await ev(()=>document.querySelector('#view .k-info').click());await settle();
    ok(/7,700 kcal/.test(await ev(()=>document.querySelector('#scrim').textContent)),'no 7,700 kcal a kilogram in the (i)');
  });
  await t('with three days of food and one weigh-in a tile still opens, says what is missing and offers to add it',async()=>{
    await ev(()=>{ST.food.log=ST.food.log.filter(x=>x.date>=addDays(today(),-3));ST.food.plan=null;ST.profile.bw=ST.profile.bw.slice(0,1);save()});
    await home();
    const out={};
    for(const k of KINDS)out[k]=await ev(k=>{const tile=document.querySelector('.antile[data-an='+k+']');const o={fig:!!tile.querySelector('.antv')};tile.click();
      const v=document.querySelector('#view');o.t=v.querySelector('.ancard').textContent;o.b=[...v.querySelectorAll('.k-btn')].map(b=>b.textContent);NAV=[];render();return o},k);
    KINDS.forEach(k=>is(out[k].fig,false,k+' tile invents a figure'));
    ok(/Days with food logged3 of 7/.test(out.exp.t),out.exp.t);is(out.exp.b,['Add food','Log weight']);
    is(out.trend.b,['Log weight']);ok(/5 weigh-ins spread over at least 10 days of the last 21/.test(out.goal.t),out.goal.t);is(out.goal.b,['Log weight']);
  });
  await t('nothing threw',()=>is(P.errors,[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
