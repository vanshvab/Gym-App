/* OVERHUMAN — the lamp in the Sport header and the page behind it (ui/screen-advice.js; Ivan, 29 Dec: a small, slightly
   lit button that opens what to improve)

   Monday 14 December 2026, the seeded lifter with a program running.
   1. With a long run planned for tomorrow the lamp stands in the Sport header, 44 px, lit, and names itself for
      VoiceOver; the page says the long workout is tomorrow, in the reader's language, and lists the three areas.
   2. A tap on an area opens the coach's notes of that area; Back returns to the page, then to Sport, and the lamp is
      not on the page itself.
   3. With nothing planned and no note that warns the lamp is there but not lit: light means there is something to read.
     node test/advice-screen.test.js                                                                             */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const PAGE={viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:'Europe/Oslo'};
(async()=>{
  for(const [lang,title,now,label] of [['en','Advice','A long workout tomorrow','Advice, something new'],['uk','Поради','Довге тренування завтра','Поради, є нове']]){
    const P=await boot({lang,seed:'lifter',clock:'2026-12-14T09:00:00+01:00',page:PAGE});
    if(!P){console.log('FAIL playwright is not installed');process.exit(1)}
    const pg=P.page, errs=[];pg.on('pageerror',e=>errs.push(e.message));
    const ev=(f,a)=>pg.evaluate(f,a), wait=()=>P.settled();
    const text=sel=>ev(s=>{const e=document.querySelector(s);return e?e.innerText.replace(/\s+/g,' ').trim():null},sel);
    const lamp=()=>ev(()=>{const b=document.getElementById('barLamp'),r=b.getBoundingClientRect();return{shown:!b.hidden&&r.width>0,lit:b.classList.contains('lit'),w:Math.round(r.width),h:Math.round(r.height),name:b.getAttribute('aria-label'),sameLine:Math.abs(r.top+r.height/2-(document.getElementById('barTitle').getBoundingClientRect().bottom))<30}});
    await t('['+lang+'] a long run tomorrow: the lamp stands in the Sport header, 44 px, lit and named',async()=>{
      await ev(()=>{calPut({date:addDays(today(),1),sport:'run',kind:'long',dur:100,name:''});save();NAV=[];setTab('train');render()});await wait();
      must(await ev(()=>!!ST.mesos.find(x=>x.active)),'ASSUMPTION BROKEN: the seed has no program running');
      is(await lamp(),{shown:true,lit:true,w:44,h:44,name:label,sameLine:true});
    });
    await t('['+lang+'] the page says what bears on today and lists strength, muscle and food',async()=>{
      await P.tap('#barLamp');await wait();
      is(await ev(()=>NAV.map(x=>x.screen)),['advice']);is(await text('.k-screen .k-title'),title);is(await text('.k-screen .adv-c b'),now);
      is(await ev(()=>document.querySelectorAll('.k-screen .k-list .k-row').length),3,'areas');
      is(await ev(()=>document.getElementById('barLamp').getBoundingClientRect().width),0,'the lamp on its own page');
    });
    await t('['+lang+'] an area opens the coach\'s notes of that area; Back returns to the page, then to Sport',async()=>{
      const want=await ev(()=>adviceAreas().find(a=>a.id==='muscle').notes.length);
      must(want>0,'ASSUMPTION BROKEN: the seed gives no note about muscle');
      await P.tap('.k-screen .k-list .k-row:nth-child(2)');await wait();
      is(await ev(()=>[NAV.map(x=>x.screen),document.querySelectorAll('.k-screen .anlist>*').length>0]),[['advice','adviceArea'],true]);
      await ev(()=>history.back());await wait();is(await ev(()=>NAV.map(x=>x.screen)),['advice']);
      await ev(()=>history.back());await wait();is([await ev(()=>NAV.length),(await lamp()).shown],[0,true]);
    });
    await t('['+lang+'] nothing planned and no program: the lamp is there, not lit',async()=>{
      await ev(()=>{ST.cal=[];ST.mesos=[];ST.sessions=[];save();NAV=[];setTab('train');render()});await wait();
      const l=await lamp();is([l.shown,l.lit,await ev(()=>adviceLit())],[true,false,false]);
    });
    await t('['+lang+'] no script error',async()=>is(errs,[]));
    await P.browser.close();P.srv.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
