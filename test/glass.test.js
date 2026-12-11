/* OVERHUMAN — the glass is glass: the page shows through it, blurred

   What Ivan saw (11 Dec, beta, iPhone): "the bottom menu is not glass with a
   blurred background — why?" The bar read as solid grey. Cause: the capsule
   was the nav's ::before tinted with the page colour at 72 % over a nav that
   was itself tinted, so 28 % of the page or less came through. The glass is
   now one kit surface, .k-glass (--glass-a 55 %, blur, saturate, hairline),
   on a real element, with nothing painted behind it.

   Checked in the running app (test/probe.js, iPhone 13), light and dark:
     1. half black, half white under the bar: the glass over white is much
        lighter than over black (the page comes through), and
     2. the black/white edge under it is soft (blurred), not a hard step;
     3. the text colour of the icons keeps 3:1 over the worst page under the
        glass (white in dark, black in light), worked out from the tokens;
     4. a glass mode switch (uiScope {glass:true}) is pinned, on the same
        glass, and carries its icons.

     node test/glass.test.js                                                 */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}

/* WCAG relative luminance and contrast */
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const lin=c=>c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4);
const lum=rgb=>{const [r,g,b]=rgb.map(lin);return 0.2126*r+0.7152*g+0.0722*b};
const contrast=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)};

(async()=>{
  const html=fs.readFileSync(path.join(__dirname,'..','public','index.html'),'utf8');
  const A=+((html.match(/--glass-a:(\d+)%/)||[])[1])/100;
  const dark=html.slice(html.indexOf(':root{'),html.indexOf('@media (prefers-color-scheme:light)'));
  const light=html.slice(html.indexOf(':root[data-theme="light"]{'));
  const tok=(b,n)=>(b.match(new RegExp('--'+n+':\\s*(#[0-9A-Fa-f]{6})'))||[])[1];
  await t('the icons keep 3:1 over the worst page under the glass, light and dark (--glass-a '+Math.round(A*100)+' %)',async function(){
    ok(A>0&&A<1,'no --glass-a');
    for(const [th,b,worst] of [['dark',dark,[1,1,1]],['light',light,[0,0,0]]]){
      /* the glass over that page: A of the page colour, the rest the page under it (sRGB mix, as color-mix does) */
      const bg=hex(tok(b,'bg')),mix=bg.map((v,i)=>A*v+(1-A)*worst[i]);
      const c=contrast(hex(tok(b,'fg')),mix);
      ok(c>=3,th+': '+c.toFixed(2)+':1');
    }
  });

  for(const th of ['light','dark']){
    const P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true}});
    if(!P){console.log('SKIP no browser');process.exit(1)}
    const pg=P.page;
    await pg.emulateMedia({colorScheme:th});
    await pg.evaluate(a=>{ST.settings.theme=a;applyTheme();ST.settings.newDesign=true;NAV=[];TAB='health';render();
      const d=document.createElement('div');d.style.cssText='position:fixed;left:0;right:0;bottom:0;height:200px;z-index:2;background:linear-gradient(90deg,#000 0 50%,#fff 50% 100%)';
      document.body.appendChild(d)},th);
    await P.settled();await pg.waitForTimeout(250);
    /* a 1-px row of the glass just above the buttons, across the whole capsule */
    const y=await pg.evaluate(()=>Math.round(document.querySelector('#tabbar button').getBoundingClientRect().top-3));
    const png=await pg.screenshot({clip:{x:0,y,width:390,height:1}});
    const row=await pg.evaluate(async b64=>{const im=new Image();im.src='data:image/png;base64,'+b64;await im.decode();
      const c=document.createElement('canvas');c.width=im.width;c.height=1;const x=c.getContext('2d');x.drawImage(im,0,0);
      const d=x.getImageData(0,0,im.width,1).data,o=[];for(let i=0;i<d.length;i+=4)o.push(Math.round(0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2]));return o},png.toString('base64'));
    const avg=(a,b)=>row.slice(a,b).reduce((s,v)=>s+v,0)/(b-a);
    await t(th+': the page shows through the glass (over white vs over black: at least 90 of 255 apart)',async function(){
      const L=avg(40,90),R=avg(300,350);ok(R-L>=90,'over black '+L.toFixed(0)+', over white '+R.toFixed(0)+' — only '+(R-L).toFixed(0)+' apart');
    });
    await t(th+': and blurred: the black/white edge under it is a soft ramp, no step over 25 of 255',async function(){
      let step=0;for(let x=160;x<230;x++)step=Math.max(step,Math.abs(row[x+1]-row[x]));ok(step<=25,'a step of '+step);
      ok(row[215]-row[175]>=40,'no ramp at all ('+row[175]+' → '+row[215]+')');
    });
    await t(th+': the bar is the kit glass on a real element, nothing painted behind it',async function(){
      const r=await pg.evaluate(()=>{const n=document.getElementById('tabbar'),g=n.querySelector('.tglass'),cs=g&&getComputedStyle(g);
        return{g:!!g,kit:g&&g.classList.contains('k-glass'),bf:cs&&(cs.backdropFilter||cs.webkitBackdropFilter),nav:getComputedStyle(n).backgroundImage+' '+getComputedStyle(n).backgroundColor,before:getComputedStyle(n,'::before').content}});
      ok(r.g&&r.kit,'no .tglass.k-glass');ok(/blur/.test(r.bf),'backdrop '+r.bf);
      ok(/^none rgba\(0, 0, 0, 0\)$/.test(r.nav),'the nav paints '+r.nav);ok(r.before==='none'||r.before==='normal','the nav still draws a ::before');
    });
    await t(th+': a glass mode switch is pinned (a row of the sticky app bar) on the same glass and carries its icons',async function(){
      const r=await pg.evaluate(()=>{const v=document.getElementById('view');v.insertAdjacentHTML('afterbegin',uiScope({key:'x.t',items:[['a','Bike','bike'],['b','Run','run']],cur:'a',label:'x'}));
        segDock();const w=document.querySelector('.appbar .k-segbar'),cs=getComputedStyle(w);const o={pos:getComputedStyle(document.querySelector('.appbar')).position,bf:cs.backdropFilter||cs.webkitBackdropFilter,icons:w.querySelectorAll('button .k-sic svg').length,
          names:[...w.querySelectorAll('button')].map(b=>b.textContent.trim())};render();return o});
      ok(r.pos==='sticky','position '+r.pos);ok(/blur/.test(r.bf),'backdrop '+r.bf);ok(r.icons===2,r.icons+' icons');ok(r.names.join()==='Bike,Run','names '+r.names);
    });
    if(P.errors.length){fail++;console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '))}
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
