/* OVERHUMAN — on a computer nothing the phone has goes missing

   Ivan, 28 Dec, of fixing how the app looks on a computer: «При цьому без втрати функціоналу. Постав перевірку на це».

   Every screen of the sweep (test/sweep.js: the tabs, every pushed screen, the new design's screens) is drawn on an
   iPhone (390 px), and every button, link, field and tappable thing that a person can see there is written down by
   what it says (its aria-label, or its words). The same screen is then drawn at 1024, 1440 and 1920 px, and each of
   those must still be there and visible, as many times as on the phone. Moving is allowed (the desktop lays a
   screen's own nodes into columns and panes); hiding, dropping or cutting a control is a red test.

   Two exceptions, each checked elsewhere: Sport's own page on a computer (ui/desk-sport.js, .dsp) draws the week as
   a board in place of the strip of days, and test/desk-sport.test.js holds that nothing of it is lost; and a screen
   that does not draw at all is reported, not skipped.

     node test/desk-nothing-lost.test.js [1440] */
const {boot}=require('./probe.js');
const {SCREENS,ND_SCREENS}=require('./sweep.js');
let pass=0,fail=0;
const WIDTHS=process.argv[2]?[+process.argv[2]]:[1024,1440,1920];
const TABS=[['health',"TAB='health';NAV=[]"],['sport',"TAB='train';NAV=[]"],['food',"TAB='food';NAV=[]"],
  ['analytics',"TAB='prog';NAV=[]"],['more',"TAB='me';NAV=[]"]];
const ALL=TABS.concat(SCREENS,ND_SCREENS.map(x=>[x[0],x[1]]));

/* What a person can see and press, by what it says. */
function LIST(){
  const vis=e=>{if(!e.getClientRects().length)return false;
    for(let a=e;a&&a.nodeType===1;a=a.parentElement){const s=getComputedStyle(a);if(s.visibility==='hidden'||+s.opacity===0)return false}
    const r=e.getBoundingClientRect();return r.width>1&&r.height>1};
  const name=e=>(e.getAttribute('aria-label')||e.textContent||e.getAttribute('placeholder')||e.getAttribute('title')||'').replace(/\s+/g,' ').trim().slice(0,48);
  const q='#view button,#view a[href],#view a[onclick],#view input:not([type=hidden]),#view select,#view textarea,#view [role=button],#view [onclick]';
  return[...document.querySelectorAll(q)].filter(e=>!e.closest('.dkown')).filter(vis).map(e=>e.tagName+'|'+name(e))}

(async()=>{
  const P=await boot({lang:'uk',seed:'lifter',clock:'2026-12-21T17:30:00',page:{viewport:{width:390,height:844},colorScheme:'dark',reducedMotion:'reduce'}});
  if(!P){console.log('FAIL no browser\n\n0 passed, 1 failed');process.exit(1)}
  const p=P.page;
  const draw=async js=>{await p.evaluate(new Function(js+';ST.planDraft=null;render();scrollTo(0,0)'));await p.waitForTimeout(260)};
  let drawn=0;
  for(const [name,js] of ALL){
    let phone;
    try{await p.setViewportSize({width:390,height:844});await draw(js);phone=await p.evaluate(LIST)}
    catch(e){fail++;console.log('FAIL '+name+': would not draw on a phone — '+String(e.message||e).slice(0,80));continue}
    if(!phone.length)continue;
    drawn++;
    for(const w of WIDTHS){
      try{
        await p.setViewportSize({width:w,height:900});await p.evaluate(()=>{render();scrollTo(0,0)});await p.waitForTimeout(260);   // the same state, only wider: a seed run twice is another state
        if(await p.evaluate(()=>!!document.querySelector('#view .dsp')))continue;   // test/desk-sport.test.js
        const wide=await p.evaluate(LIST);
        const n=a=>a.reduce((m,k)=>(m[k]=(m[k]||0)+1,m),{}), A=n(phone), B=n(wide);
        const lost=Object.keys(A).filter(k=>(B[k]||0)<A[k]);
        if(lost.length){fail++;console.log('FAIL '+name+' at '+w+' px: '+lost.length+' of the phone\'s controls missing — '+lost.slice(0,5).join(' ; '))}
        else pass++;
      }catch(e){fail++;console.log('FAIL '+name+' at '+w+' px: '+String(e.message||e).slice(0,80))}
    }
  }
  if(drawn<100){fail++;console.log('FAIL premise: only '+drawn+' screens drew any control on a phone')}else pass++;
  if(!P.clean()){fail++;console.log('FAIL page errors: '+P.errors.slice(0,2).join(' | '))}else pass++;
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
