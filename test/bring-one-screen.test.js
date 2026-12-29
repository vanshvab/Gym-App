/* OVERHUMAN — «Приведи друга» is one screen, above the tab bar, with no empty room

   Ivan, 28 Dec, with two screenshots a minute apart: «Чому вжалось? Має займати одну висоту екрану!», then «Тю, саме
   розтягнулось тепер … Якась фігня, виправи». ("Why did it shrink? It must take one screen height", then "now it
   stretched by itself".) Once the card, the octopus and the code were small and a fifth of the screen under «Новий
   лінк» stood empty; once they were large, the page scrolled and the tab bar covered «Поділитися». A (max-height:700px)
   step read the layout viewport, which iOS shortens for a moment around a keyboard, and the page with nothing to
   bound it was taller than the phone on every iPhone but the Pro Max.

   On iPhone SE, 13 and Pro Max: the page does not scroll, «Новий лінк» ends above the tab bar and close to it (the
   card takes the room, no empty fifth)).
   The size is read off 100lvh, which a keyboard does not move on iOS; Chromium has no such moment to replay, so that
   part rests on the rule in index.html, not on this file. */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}
const OPEN="CL().token='t';CL().user={handle:'ivan',name:'Ivan'};ST.settings.feedVis={v:'all',at:1};VISASKED=true;VISSENT=true;"+
  "CL().inv={who:clInvWho(),tok:'0123456789abcdef0123456789abcdef'};CLINV=null;NAV=[{screen:'bring'}];TAB='me';render()";
const PHONES=[['iPhone SE',375,667],['iPhone 13',390,844],['iPhone Pro Max',430,932]];
function measure(){
  const q=function(s){const e=document.querySelector(s);return e?e.getBoundingClientRect():null};
  const acts=q('.br-acts'), last=[].slice.call(document.querySelectorAll('#view .k-btn')).pop().getBoundingClientRect();
  const tab=q('nav.tabbar');
  return{scroll:document.scrollingElement.scrollHeight-innerHeight,acts:acts&&acts.bottom,last:last.bottom,
    tab:tab?tab.top:innerHeight,card:q('.br-card').height,qr:q('.br-qr').width,pic:q('.br-pic').height};
}
(async function(){
  for(const [name,w,h] of PHONES){
    const p=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:w,height:h}}});
    if(!p){console.log('FAIL playwright is not installed');process.exit(1)}
    await p.page.evaluate(function(c){eval(c)},OPEN); await p.page.waitForTimeout(900);
    must(await p.page.evaluate(function(){return !!document.querySelector('#view .br-card .br-qr')}),'the Bring a friend page with its code is drawn on '+name);
    const a=await p.page.evaluate(measure);
    await t(name+': the page does not scroll',function(){ok(a.scroll<=0,'it scrolls by '+a.scroll+' px')});
    await t(name+': «Поділитися» and «Новий лінк» stand above the tab bar',function(){
      ok(a.acts<=a.tab&&a.last<=a.tab,'Share ends at '+Math.round(a.acts)+', New link at '+Math.round(a.last)+', the tab bar starts at '+Math.round(a.tab))});
    await t(name+': no empty room under «Новий лінк» (the card takes it)',function(){
      ok(a.tab-a.last<=32,Math.round(a.tab-a.last)+' px stand empty above the tab bar')});
    await p.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})();
