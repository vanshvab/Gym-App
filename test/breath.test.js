/* OVERHUMAN — breathing with a rhythm (domain/breath.js, ui/breath.js). Ivan, 21 Dec: «щоб людина могла
   орієнтуватися, наскільки їй довго дихати, затримувати дихання»; 22 Dec: «Йога немає тієї анімації».

   Worked out by hand. The square 4-4-4-4 is 16 s a breath, so 5 minutes is 300 / 16 = 18.75 → 19 whole breaths,
   304 s. 4-7-8 is 19 s: 300 / 19 = 15.8 → 16 breaths, 304 s. Slow, 5.5 + 5.5, is 11 s: 300 / 11 = 27.3 → 28, 308 s.
   Ten seconds into the square: in ended at 4, the hold at 8, so 2 s into the breath out, 2 s left, half empty.

     node test/breath.test.js                                                                                  */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' expected '+y+', got '+x)};
const t=(n,f)=>{try{f();pass++;console.log('  ok   '+n)}catch(e){fail++;console.log('  FAIL '+n+'\n       '+e.message)}};
const RUN=(ago,plan,paused)=>"ST.mind=[];ST.settings.sportRun='meditate@'+(Date.now()-"+ago+")+'@0@"+plan+"'"+(paused?"+'@'+(Date.now()-"+paused+")":'')+";save();NAV=[{screen:'srun'}]";
(async function(){
  const p=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:664},isMobile:true,hasTouch:true}});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const E=js=>p.page.evaluate(js), wait=ms=>p.page.waitForTimeout(ms);

  const tot=await E("BREATHS.map(b=>{const x=brTotal(b.sec,5);return[b.k,x.n,x.sec]})");
  t('five minutes is a whole number of breaths in every rhythm',()=>is(tot,[['box',19,304],['slow',28,308],['478',16,304]]));
  const at=await E("[0,4,7.5,10,15.9,16].map(s=>{const a=brAt([4,4,4,4],s);return[a.cycle,a.k,a.left,Math.round(a.e*100)/100]})");
  t('the square: in, hold, out, hold, then the next breath',()=>
    is(at,[[0,'in',4,0],[0,'h1',4,1],[0,'h1',1,1],[0,'ex',2,0.5],[0,'h2',1,0],[1,'in',4,0]]));
  const slow=await E("[5.4,5.5,10.9,11].map(s=>{const a=brAt([5.5,0,5.5,0],s);return[a.cycle,a.k]})");
  t('a rhythm with no holds never says Hold',()=>is(slow,[[0,'in'],[0,'ex'],[0,'ex'],[1,'in']]));
  /* The height of the wave: half a breath in is half full, full through the hold, half again at half a breath out,
     empty through the second hold; a quarter of the breath in is (1 - cos 45°) / 2 = 0.15. A second before the start is
     the end of a breath (the wave to the left of the light): empty in the square, 1 s of 8 s out in 4-7-8 is 0.04. */
  const lev=await E("[[0,1,2,4,6,8,10,12,14,16,-1].map(s=>Math.round(100*brLevel([4,4,4,4],s))/100),Math.round(100*brLevel([4,7,8,0],-1))/100]");
  t('the wave: up on the breath in, flat on the holds, down on the breath out',()=>is(lev,[[0,0.15,0.5,1,1,1,0.5,0,0,0,0],0.04]));

  await p.screen("smoAdd('yoga');ST.settings.sportRun='';NAV=[];TAB='train';viewSet('sport.scope','yoga')",'#br_entry');
  await p.tap('#br_entry');
  const drawn=await E("(()=>{const c=document.querySelector('#brstage canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>20)n++;return n>500})()");
  t('Yoga opens the breathing wave, and it is drawn',()=>is(drawn,true));
  await p.tap('#br_start'); await wait(700);
  const word1=await p.textOf('.brword b'); await wait(4200); const word2=await p.textOf('.brword b');
  t('the word follows the breath: in, then hold',()=>is([word1,word2],['Breathe in','Hold']));
  const snd=await E("[SNDAC&&SNDAC.state,!!BRV]");
  t('the sound runs from the tap on Start',()=>is(snd,['running',true]));
  await p.tap('#br_snd'); await wait(200);
  const off=await E("[!!BRV,document.querySelector('#br_snd').getAttribute('aria-pressed')]");
  t('the sound button silences it',()=>is(off,[false,'false']));

  const w=await E("['#br_pause','#br_stop'].map(q=>Math.round(document.querySelector(q).getBoundingClientRect().width))");
  t('Pause and Finish are equally wide',()=>is(w[0]===w[1]&&w[0]>150,true,w));

  /* A pause of a minute, 10 s in: the breath stands where it was and goes on from there. */
  await p.screen(RUN(70000,'box-5',60000),'#br_pause'); await wait(300);
  /* breath 1 of 19, and 304 - 10 = 294 s = 4:54 are left; 10 of 304 s is 3.3 % */
  const row=await E("[document.querySelector('#br_time').textContent,document.querySelector('#br_prog i').style.width,document.querySelector('#br_line').textContent]");
  t('paused, it says so, with the time left and how much is done',()=>is(row,['4:54 left','3.3%','Paused']));
  const st=[await p.textOf('.brword b'),await E("Math.round(breathSec(smoRun()))")];
  await p.tap('#br_pause');
  const on=await E("[Math.round(breathSec(smoRun())),!!smoRun().tp]");
  t('a pause does not count, and the breath goes on from where it stood',()=>is([st,on],[['Breathe out',10],[10,false]]));

  /* Reload in the middle: the same breath. */
  await p.page.reload({waitUntil:'load'}); await wait(700); await E("NAV=[{screen:'srun'}];render()");
  const re=await E("[smoRun().br.k,smoRun().br.min,breathSec(smoRun())>=10&&breathSec(smoRun())<20]");
  t('a reload keeps the session',()=>is(re,['box',5,true]));

  /* The app was closed for two hours: the session ended after its 19th breath, not now. */
  await p.screen(RUN(7200000,'box-5'),'#sr_save');
  await wait(400);
  const len=await E("smoRun().t1-smoRun().t0");
  await p.tap('#sr_save');
  const rec=await E("[ST.mind.map(m=>[m.dur,m.src,m.pat]),ST.settings.sportRun]");
  t('left running for two hours it ends after its last breath and is saved as five minutes',()=>is([len,rec],[304000,[[[5,'timer','box']],'']]));
  t('no errors on the page',()=>is(p.errors,[]));

  /* ---- the picture, read off the canvas ----
     The stage is drawn at chosen seconds. `ink` is where the line is: the topmost solid pixel of a column, page px. */
  const LAB=`window.LAB=function(k,calm){
    const m=window.matchMedia; if(calm)window.matchMedia=q=>/reduce/.test(q)?{matches:true,addEventListener(){}}:m.call(window,q);
    const box=document.createElement('div'); box.innerHTML=brStage({k:k,run:'1'}); const el=box.firstChild; el.style.cssText='width:390px;height:560px;flex:none;margin:0'; document.body.appendChild(box);
    const sec=breathOf(k).sec, draw=brPainter(el,sec), cv=el.querySelector('canvas'), z=cv.width/390, c=cv.getContext('2d'); window.matchMedia=m;
    return{el,draw,sec,px:(x,y)=>c.getImageData(Math.round(x*z),Math.round(y*z),1,1).data,
      ink:x=>{const d=c.getImageData(Math.round(x*z),0,1,cv.height).data;let y=0,a=0;for(let i=0;i<cv.height;i++)if(d[i*4+3]>a+60){y=i;break}return y/z},
      row:y=>Array.from(c.getImageData(0,Math.round(y*z),cv.width,1).data).filter((v,i)=>i%4===3),
      all:()=>{const d=c.getImageData(0,0,cv.width,cv.height).data;let h=7;for(let i=0;i<d.length;i++)h=(h*31+d[i])|0;return h},
      end:()=>box.remove()}}`;
  await E(LAB); await E("ST.settings.theme='dark';document.documentElement.dataset.theme='dark'");
  /* The light: the one solid white disc of the dark theme. Its middle at each moment of the square. */
  const light=await E(`(()=>{const L=LAB('box'),c=L.el.querySelector('canvas'),z=c.width/390,out=[];
    [2,4,6,8,10,12,14].forEach(s=>{L.draw(16+s);const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0,X=0,Y=0;
      for(let i=0;i<d.length;i+=4)if(d[i]>250&&d[i+1]>250&&d[i+2]>250&&d[i+3]>250){n++;X+=(i/4)%c.width;Y+=Math.floor(i/4/c.width)}out.push([Math.round(X/n/z),Math.round(Y/n/z),n>100])});L.end();return out})()`);
  t('the light stands at one place across, and rides the wave up and down',()=>{
    is(light.every(q=>q[2]),true,'no light: '+JSON.stringify(light)); is(light.every(q=>Math.abs(q[0]-150)<=1),true,'it moved across: '+JSON.stringify(light));
    const y=light.map(q=>q[1]), top=y[1], foot=y[5]; is([y[2],y[3],y[6]],[top,top,foot],'the holds are not flat: '+y);
    is(foot-top>150&&Math.abs(y[0]-(top+foot)/2)<=1&&Math.abs(y[4]-(top+foot)/2)<=1,true,'half full is not half way: '+y)});
  /* What is coming comes from the right: the height at a place now is the height 50 px to the left of it two seconds later (25 px a second). */
  const run=await E("(()=>{const L=LAB('slow');L.draw(3);const a=[230,260,290,320].map(L.ink);L.draw(5);const b=[180,210,240,270].map(L.ink);L.end();return[a,b]})()");
  /* 5 px: the line is up to 2.5 px high for one across there, and its upper edge is read through its own fading */
  t('the wave travels left, 25 px a second',()=>is(run[0].every((y,i)=>Math.abs(y-run[1][i])<=5)&&run[0][3]-run[0][0]>200,true,JSON.stringify(run)));
  /* The mock had a vertical seam under the light, where two fills met. In the hold a row inside the fill has no step in it. */
  const seam=await E("(()=>{const L=LAB('box');L.draw(6);const r=L.row(400);L.end();let m=0;const z=r.length/390;for(let i=Math.round(100*z);i<240*z;i++)m=Math.max(m,Math.abs(r[i]-r[i-1]));return[m,Math.max.apply(null,r)>40]})()");
  t('the fill is one piece: no seam under the light',()=>is(seam[0]<=2&&seam[1],true,JSON.stringify(seam)));
  const place=await E("(()=>{const L=LAB('478'),o=[];for(let s=0;s<19;s+=.21){L.draw(19+s);const a=L.el.querySelector('.brword b').getBoundingClientRect(),n=L.el.querySelector('.brleft').getBoundingClientRect(),c=L.el.getBoundingClientRect();o.push([a.left-c.left,a.top-c.top,n.left-c.left,n.top-c.top,n.height].map(Math.round).join())}L.end();return[...new Set(o)]})()");
  t('the word and the number change without moving',()=>is(place.length,1,JSON.stringify(place)));
  const cost=await E("(()=>{const P=CanvasRenderingContext2D.prototype,was={};let n=0;['createLinearGradient','createRadialGradient','createPattern'].forEach(k=>{was[k]=P[k];P[k]=function(){n++;return was[k].apply(this,arguments)}});const mk=document.createElement;const L=LAB('box'),made=n;document.createElement=function(){n++;return mk.apply(document,arguments)};for(let i=0;i<120;i++)L.draw(i/60*8);delete document.createElement;Object.assign(P,was);L.end();return[made>0,n-made]})()");
  t('a frame makes no gradient, no pattern and no canvas',()=>is(cost,[true,0]));

  const calm=await E("(()=>{const L=LAB('box',true);L.draw(5);const a=L.all(),at=x=>L.px(x,L.ink(x)+2)[3],h=[120,150,180].map(at),o=[60,250,330].map(at);L.draw(7.6);const b=L.all();L.draw(9);const c=L.all();L.end();return{same:a===b,next:c!==a,lit:Math.min.apply(null,h)>240,rest:Math.max.apply(null,o)<170}})()");
  t('with reduce-motion the part under way lights up in place and nothing travels',()=>is(calm,{same:true,next:true,lit:true,rest:true}));

  /* The number has its own air: nothing of the wave comes up to it, in any rhythm, before the start and during it. The first
     drawing measures the text before its words are in, and the top of the square ran through the figure (25 Dec, a screenshot). */
  const air=[]; for(const k of ['box','slow','478'])for(const run of [0,1]){
    await p.screen(run?RUN(1000,k+'-5').replace("ST.settings.sportRun","viewSet('breath.mute',1);ST.settings.sportRun"):"ST.settings.sportRun='';viewSet('breath.pat','"+k+"');NAV=[{screen:'breath'}]",'#brstage');
    air.push(await E("(()=>{const L=BRL,c=L.el.querySelector('canvas'),n=L.el.querySelector('.brleft').getBoundingClientRect(),b=c.getBoundingClientRect();let hi=1e9;cancelAnimationFrame(L.raf);for(let s=0;s<20;s+=.5){L.draw(s);const d=c.getContext('2d').getImageData(0,0,Math.round(n.right-b.left),c.height).data,w=Math.round(n.right-b.left);for(let i=3;i<d.length;i+=4)if(d[i]>60){hi=Math.min(hi,Math.floor(i/4/w));break}}return Math.round(b.top+hi-n.bottom)})()"));
  }
  t('the wave never runs through the number',()=>is(air.every(x=>x>=4&&x<200),true,JSON.stringify(air)));

  /* An iPhone SE: scrolled to its end, the last line is clear of the bar; the tiles stand in one row, nothing is cut. */
  await p.page.setViewportSize({width:375,height:667});
  await p.screen("ST.settings.sportRun='';NAV=[{screen:'breath'}]",'#br_start'); await E("scrollTo(0,99999)"); await wait(150);
  const se=await E("(()=>{const r=q=>document.querySelector(q).getBoundingClientRect(),b=[...document.querySelectorAll('.brtile')];return[r('.k-bar').top-r('.brcare').bottom>=8,new Set(b.map(x=>x.getBoundingClientRect().top)).size,b.concat([...document.querySelectorAll('#view .k-segrow>button,.brsay,.brcare')]).filter(x=>x.scrollWidth>x.clientWidth+1).length,new Set(b.map(x=>x.querySelector('b').offsetHeight)).size]})()");
  t('on an iPhone SE nothing is cut and the end is clear of the bar',()=>is(se,[true,1,0,1]));
  t('no errors on the page at the end',()=>is(p.errors,[]));
  console.log('\n'+pass+' passed, '+fail+' failed');
  await p.close(); process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
