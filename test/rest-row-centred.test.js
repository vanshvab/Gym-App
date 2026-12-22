/* OVERHUMAN — what stands in the rest timer's keys stands in their middle

   Ivan, 22 Dec, of the rest row: «чому -15, 15 не по центру знаходяться? … Так само стрілочка, чому вона не по центру?»
   Two causes. A label's line box is centred by its font's ascent and descent, rounded to whole pixels, not by what is
   seen: in the system font that stands in when Onest is not there yet, the figures stood 1.2 px high and "Finish" 1.7.
   And the row is 47 px with keys of 44, so the keys, the clock and the arrow stood on half a pixel. «Відпочинок» and
   the time stood on one baseline, under the keys' middle line.

   Measured on the rendered pixels, never on DOM boxes (a DOM box is centred even when the figure in it is not): the
   ink of each piece, a text by its first capital or figure (a descender does not count), against its key. Every phone,
   dark and light, both languages, in Onest and in the system's own font. By hand: the middle of the ink is within
   0.5 px of the middle of the key, both ways; the keys end 7 px over the line and Finish starts 7 px under it
   (92 + 44 = 136, line 143–146, Finish 153, on a page that starts at 90).

     node test/rest-row-centred.test.js                                                                      */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}
const TOL=0.501;
const PIECES={clock:'.restrow .rwell',word:'.restrow .rtext span',time:'.restrow .rtext b',minus:'.restrow .rkey:nth-of-type(1)',
  plus:'.restrow .rkey:nth-of-type(2)',skip:'.restrow .rkey.skip',fold:'.logbar .iconbtn',finish:'.logbar .btn'};

/* Where to look: each piece's key, the area its ink is in, and for a text the column of its first capital or figure. */
const PLACES=function(P){
  const box=e=>{const r=e.getBoundingClientRect();return{t:r.top,b:r.bottom,l:r.left,r:r.right}};
  const row=box(document.querySelector(P.skip));
  return Object.keys(P).map(n=>{
    const e=document.querySelector(P[n]), free=n==='word'||n==='time', key=free?Object.assign(box(e),{t:row.t,b:row.b}):box(e);
    const all={t:key.t+5,b:key.b-5,l:key.l+(free?0:5),r:key.r-(free?0:5)}; let first=all;
    if(!e.querySelector('svg')){
      const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT).nextNode(), i=w.data.search(/\p{Lu}|\d/u), g=document.createRange();
      g.setStart(w,i);g.setEnd(w,i+1);const r=g.getBoundingClientRect();first={t:all.t,b:all.b,l:r.left,r:r.right}}
    return{n,free,key,first,all,bg:[free?key.l-2:key.l+4,(key.t+key.b)/2]}});
};
/* The ink in the screenshot: pixels that are not the surface under them. */
const INK=async function(a){
  const im=new Image();im.src='data:image/png;base64,'+a.png;await im.decode();
  const c=document.createElement('canvas');c.width=im.width;c.height=im.height;
  const x=c.getContext('2d');x.drawImage(im,0,0);const d=x.getImageData(0,0,c.width,c.height).data,k=im.width/a.w;
  const at=(X,Y)=>{const i=(Y*c.width+X)*4;return[d[i],d[i+1],d[i+2]]};
  const ink=(q,bg)=>{let t=1e9,b=-1,l=1e9,r=-1;
    for(let Y=Math.round(q.t*k);Y<Math.round(q.b*k);Y++)for(let X=Math.round(q.l*k);X<Math.round(q.r*k);X++){
      const p=at(X,Y);if(Math.max(Math.abs(p[0]-bg[0]),Math.abs(p[1]-bg[1]),Math.abs(p[2]-bg[2]))>60){t=Math.min(t,Y);b=Math.max(b,Y);l=Math.min(l,X);r=Math.max(r,X)}}
    return b<0?null:{y:(t+b+1)/2/k,x:(l+r+1)/2/k}};
  return a.places.map(p=>{const bg=at(Math.round(p.bg[0]*k),Math.round(p.bg[1]*k)),v=ink(p.first,bg),h=ink(p.all,bg);
    return{n:p.n,free:p.free,dy:v&&v.y-(p.key.t+p.key.b)/2,dx:h&&h.x-(p.key.l+p.key.r)/2}});
};

(async()=>{
  for(const own of [true,false])for(const lang of ['uk','en'])for(const [dsf,phones] of [[2,[['SE',375,667]]],[3,[['13',390,844],['Pro Max',430,932]]]]){
    const P=await boot({lang,seed:'lifter',wire:own?null:p=>p.route('**/onest-*.woff2',r=>r.abort()),
      page:{viewport:{width:phones[0][1],height:phones[0][2]},deviceScaleFactor:dsf,isMobile:true,hasTouch:true}});
    if(!P){console.log('FAIL playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page;
    await P.screen("NAV=[];var m=ST.mesos.find(function(x){return x.active});beginDay(m,0,mesoWeek(m));openLog();startRest(143,0)",'.restrow');
    /* the clocks stop, so the two readings are of one picture */
    await pg.evaluate(()=>{drawRest=function(){};updateHeader=function(){}});
    for(const [name,w,h] of phones)for(const theme of ['dark','light'])
      await t((own?'Onest':'the system font')+' · '+lang+' · '+name+' · '+theme+': every piece of the two rows stands in the middle of its key',async()=>{
        await pg.setViewportSize({width:w,height:h});
        await pg.evaluate(x=>{ST.settings.theme=x;applyTheme()},theme);
        await pg.evaluate(()=>document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}}));await pg.waitForTimeout(120);
        const places=await pg.evaluate(PLACES,PIECES);
        const got=await pg.evaluate(INK,{png:(await pg.screenshot()).toString('base64'),w,places});
        ok(got.length===8&&got.every(x=>x.dy!=null&&x.dx!=null),'ASSUMPTION BROKEN: no ink found: '+JSON.stringify(got));
        const bad=got.filter(x=>Math.abs(x.dy)>TOL||(!x.free&&Math.abs(x.dx)>TOL));
        ok(!bad.length,bad.map(x=>x.n+' '+x.dx.toFixed(2)+' across, '+x.dy.toFixed(2)+' down').join('; '));
        const b=n=>places.find(p=>p.n===n).key, line=await pg.evaluate(()=>{const r=document.querySelector('.restrow .rbar').getBoundingClientRect();return[r.top,r.bottom,r.left,r.right]});
        ok(line[0]-b('skip').b===7&&b('finish').t-line[1]===7,'the line is '+(line[0]-b('skip').b)+' under the keys and '+(b('finish').t-line[1])+' over Finish');
        ok(b('skip').r===b('finish').r&&b('skip').r===line[3]&&b('clock').l===b('fold').l&&b('clock').l===line[2],'the edges of the two rows and the line differ');
      });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
