/* OVERHUMAN — the toast is a layer of its own, at the bottom

   What Ivan saw on his iPhone (7 Dec): after deleting a set in the logger,
   "Set 2 removed / Undo" appeared over the header (Training, the subtitle,
   the timer): the icon a big grey blot over the text, "Set 2 removed" wrapped
   onto two lines and cut off under the Undo button, no background, all of it
   merged with the header.

   Checked on the running app (real lifter fixture, the real delete path that
   shows the Undo toast), SE and 13, dark and light, both languages:
     - it has a background (opaque enough) and a shadow;
     - the message is ONE line and is not cut (scrollWidth fits);
     - the icon is 20 px;
     - it sits in the bottom half, above the tab bar and above a screen's own
       bottom bar, never touching the header or any fixed bar;
     - the page content does not move when it appears;
     - text and the Undo button are AA (4.5:1) on the toast surface.
   Red on the old top "island": it sat at the top over the header.

     node test/toast-layer.test.js
*/
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const t=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const ok=(c,m)=>{if(!c)throw new Error(m)};
const MARK="beginDay(ST.mesos.find(m=>m.active),0,4);ST.draft.entries[0].sets.forEach((s,i)=>{s.w=100+i;s.reps=8});save();";

const MEASURE=()=>{
  const el=document.querySelector('#island'); if(!el)return null;
  const R=e=>{const r=e.getBoundingClientRect();return{t:r.top,b:r.bottom,l:r.left,r:r.right,h:r.height}};
  const cs=getComputedStyle(el), body=el.querySelector('.ibody'), act=el.querySelector('.iact'), ic=el.querySelector('.iwell svg');
  const lh=parseFloat(getComputedStyle(body).lineHeight);
  const lum=c=>{const v=c.map(x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
  const rgba=s=>{const m=s.match(/[\d.]+/g).map(Number);return{r:m[0],g:m[1],b:m[2],a:m.length>3?m[3]:1}};
  /* the toast surface over the page behind it */
  const page=rgba(getComputedStyle(document.body).backgroundColor.startsWith('rgba(0, 0, 0, 0)')?getComputedStyle(document.documentElement).backgroundColor:getComputedStyle(document.body).backgroundColor);
  const sf=rgba(cs.backgroundColor), mix=(a,b,al)=>a*al+b*(1-al);
  const bg=[mix(sf.r,page.r,sf.a),mix(sf.g,page.g,sf.a),mix(sf.b,page.b,sf.a)];
  const ratio=(fg,al)=>{const f=rgba(fg),c=[mix(f.r,bg[0],al*f.a),mix(f.g,bg[1],al*f.a),mix(f.b,bg[2],al*f.a)];
    const a=lum(c),b=lum(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
  const op=parseFloat(getComputedStyle(body).opacity);
  /* what is fixed at the top and the bottom */
  const fixed=[...document.querySelectorAll('.appbar,#tabbar,.k-bar,#wbar,.resttimer,.k-head,header')].filter(e=>e.getBoundingClientRect().height>0&&getComputedStyle(e).display!=='none').map(e=>({n:e.className||e.id||e.tagName,...R(e)}));
  return{box:R(el),vh:innerHeight,vw:innerWidth,bgAlpha:sf.a,shadow:cs.boxShadow,oneLine:body.getBoundingClientRect().height<=lh*1.2,
    cut:body.scrollWidth>body.clientWidth+1,icon:ic?ic.getBoundingClientRect().width:0,
    cText:ratio(getComputedStyle(body).color,op),cAct:act?ratio(getComputedStyle(act).color,1):99,
    actH:act?act.getBoundingClientRect().height:99,fixed,scrollY};
};

(async()=>{
  for(const [dev,w,h] of [['SE',375,667],['13',390,844]]) for(const theme of ['dark','light']) for(const lang of ['uk','en']){
    const A=await boot({lang,seed:'lifter',page:{viewport:{width:w,height:h},isMobile:true,hasTouch:true,colorScheme:theme},state:MARK+"ST.settings.theme='"+theme+"';"});
    if(!A){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const p=A.page, at=dev+' · '+theme+' · '+lang;
    await A.screen('openLog()','.exblock .setrow');
    await p.evaluate(()=>window.scrollTo(0,0));
    const y0=await p.evaluate(()=>[scrollY,document.querySelector('.exblock').getBoundingClientRect().top]);
    /* the same call a swipe-delete makes */
    await p.evaluate(()=>{const k=delKey('','',function(){return rmSet(0,1)},t('train.setRemoved',{n:2}));askDel(k)});
    await p.waitForTimeout(500);
    await p.evaluate(()=>document.getAnimations().forEach(a=>{if(a.effect&&a.effect.getComputedTiming().endTime!==Infinity)a.finish()}));
    const m=await p.evaluate(MEASURE);
    await t(at+': the toast is there',async()=>ok(m,'no #island'));
    if(!m){await A.close();continue}
    await t(at+': it is as wide as the screen allows (not shrunk by another class)',async()=>{
      const w=m.box.r-m.box.l;ok(w>=Math.min(m.vw-24,400)-2,'width '+w)});
    await t(at+': it has a background and a shadow',async()=>{ok(m.bgAlpha>=.9,'background alpha '+m.bgAlpha);ok(m.shadow&&m.shadow!=='none','no shadow')});
    await t(at+': the message is one line and not cut',async()=>{ok(m.oneLine,'the message wraps');ok(!m.cut,'the message is cut')});
    await t(at+': the icon is 20 px',async()=>ok(Math.round(m.icon)===20,'icon '+m.icon));
    await t(at+': it stands in the lower half, inside the screen sides',async()=>{
      ok(m.box.t>m.vh/2,'top '+m.box.t+' of '+m.vh);ok(m.box.l>=0&&m.box.r<=m.vw,'sides '+m.box.l+'…'+m.box.r)});
    await t(at+': it touches no header, tab bar or bottom bar',async()=>{
      for(const f of m.fixed){ok(m.box.b<=f.t+0.5||m.box.t>=f.b-0.5,'overlaps '+f.n+' ('+f.t+'…'+f.b+') with the toast '+m.box.t+'…'+m.box.b)}});
    await t(at+': text and Undo are AA on the toast surface',async()=>{
      ok(m.cText>=4.5,'text '+m.cText.toFixed(2));ok(m.cAct>=4.5,'Undo '+m.cAct.toFixed(2));ok(m.actH>=44,'Undo is '+m.actH+' px tall')});
    await t(at+': the page did not move for it',async()=>{
      const y1=await p.evaluate(()=>[scrollY,document.querySelector('.exblock').getBoundingClientRect().top]);
      ok(Math.abs(y1[1]-y0[1])<=1&&Math.abs(y1[0]-y0[0])<=1,'content moved '+y0+' → '+y1)});
    await t(at+': no page errors',async()=>ok(!A.errors.length,A.errors.join(' | ')));
    await A.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
