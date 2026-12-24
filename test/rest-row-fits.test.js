/* OVERHUMAN — on a narrow phone the rest time does not run under −15

   24 Dec, on a phone 320 px wide: the time of the rest stood over the −15 key. «Відпочинок», the time and three keys of
   44 px need more than such a screen has, and the word did not give way. It was the same at 360 px, and at 375 px from
   10:00 on. By hand, in the row's own width (screen − 36): clock 32 + 3 keys 132 + 4 gaps 32 = 196, so the word, a gap
   and the time have 88 px at 320 and 143 at 375; the Ukrainian word alone is about 75 and the time 46.

   Held here: the time is at least 4 px clear of the key, on every width, language and length of the time; the word is
   seen whole or not at all; a screen reader gets it either way; and where there was room (375 px and up under ten
   minutes, 390 px and up always) the word is there, as it was.

     node test/rest-row-fits.test.js                                                                          */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}
const WIDTHS=[320,340,360,375,390,430], TIMES=[['0:05',5],['2:23',143],['9:59',599],['10:00',600],['59:59',3599]];

(async()=>{
  await Promise.all(['uk','en'].map(async lang=>{
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:320,height:568},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'reduce'}});
    if(!P){fail++;console.log('FAIL playwright is not installed here');return}
    const pg=P.page;
    await P.screen("NAV=[];var m=ST.mesos.find(function(x){return x.active});beginDay(m,0,mesoWeek(m));openLog();startRest(143,0)",'.restrow');
    await pg.evaluate(async()=>{await document.fonts.ready;drawRest=function(){};updateHeader=function(){}});
    for(const w of WIDTHS)await t(lang+' · '+w+' px: the time is clear of −15, the word whole or not there',async()=>{
      await pg.setViewportSize({width:w,height:568});
      for(const [txt,s] of TIMES){
        const r=await pg.evaluate(txt=>{
          const q=x=>document.querySelector('.restrow '+x), box=e=>e.getBoundingClientRect();
          q('.rtext b').textContent=txt;
          const time=box(q('.rtext b')), word=box(q('.rtext span')), keys=[...document.querySelectorAll('.restrow .rkey')].map(box), well=box(q('.rwell')), line=box(q('.rtext'));
          return{t:txt,gap:keys[0].left-time.right,mid:(time.top+time.bottom)/2-(keys[0].top+keys[0].bottom)/2,right:keys[2].right,W:document.documentElement.clientWidth,
            keys:keys.map(k=>k.width),seen:word.top<line.bottom&&word.bottom>line.top,whole:word.left>=well.right&&word.right<=time.left&&word.top>=line.top&&word.bottom<=line.bottom,
            cut:getComputedStyle(q('.rtext')).clipPath,said:q('.rtext span').textContent.trim(),hid:getComputedStyle(q('.rtext span')).visibility+getComputedStyle(q('.rtext span')).display}},txt);
        const at=JSON.stringify(r);
        ok(r.gap>=4,'the time is over the key or against it: '+at);
        ok(Math.abs(r.mid)<=0.51,'the time left the middle line of the keys: '+at);
        ok(r.right<=r.W-17&&r.keys.every(k=>k===44),'the keys moved or shrank: '+at);
        ok(!r.seen||r.whole,'a piece of the word is seen: '+at);
        ok(r.seen||/^inset\(0/.test(r.cut),'the word that has no room is not cut off: '+at);
        ok(r.said.length>2&&!/hidden|none/.test(r.hid),'a screen reader lost the word: '+at);
        if(w>=390&&s<3599||w>=375&&s<600)ok(r.seen,'there is room for the word and it is gone: '+at);
      }});
    await t(lang+': no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
    await P.close();
  }));
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
