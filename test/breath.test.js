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
  /* The light climbs the left side on the breath in and goes down the right one on the breath out. */
  const walk=await E("(()=>{const s=[4,4,4,4],G=brShape(s,200);return[0,4,8,12,16].map(x=>{const q=G.pt(G.head(brAt(s,Math.min(x,15.999))));return[Math.sign(Math.round(q[0]/10)),Math.sign(Math.round(q[1]/10))]})})()");
  t('every change of phase is at a corner of the square',()=>is(walk,[[-1,1],[-1,-1],[1,-1],[1,1],[-1,1]]));

  await p.screen("smoAdd('yoga');ST.settings.sportRun='';NAV=[];TAB='train';viewSet('sport.scope','yoga')",'#br_entry');
  await p.tap('#br_entry');
  const drawn=await E("(()=>{const c=document.querySelector('#brstage canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>20)n++;return n>500})()");
  t('Yoga opens the breathing square, and it is drawn',()=>is(drawn,true));
  await p.tap('#br_start'); await wait(700);
  const word1=await p.textOf('.brword b'); await wait(4200); const word2=await p.textOf('.brword b');
  t('the word follows the breath: in, then hold',()=>is([word1,word2],['Breathe in','Hold']));
  const snd=await E("[SNDAC&&SNDAC.state,!!BRV]");
  t('the sound runs from the tap on Start',()=>is(snd,['running',true]));
  await p.tap('#br_snd'); await wait(200);
  const off=await E("[!!BRV,document.querySelector('#br_snd').getAttribute('aria-pressed')]");
  t('the sound button silences it',()=>is(off,[false,'false']));

  /* A pause of a minute, 10 s in: the breath stands where it was and goes on from there. */
  await p.screen(RUN(70000,'box-5',60000),'#br_pause'); await wait(300);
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

  const still=await E("(()=>{const m=window.matchMedia;window.matchMedia=q=>/reduce/.test(q)?{matches:true,addEventListener(){}}:m.call(window,q);const e=document.createElement('div');e.innerHTML=brStage({k:'box'});document.body.appendChild(e);const s=e.firstChild,d=brPainter(s,[4,4,4,4]);const px=(x,y)=>{const c=s.querySelector('canvas'),k=c.width/s.clientWidth;return c.getContext('2d').getImageData(Math.round(x*k),Math.round(y*k),1,1).data[3]};d(4.8);const W=s.clientWidth,x=W/2,y=W/2-W*.37;const a=px(x-W*.15,y),b=px(x+W*.15,y);e.remove();window.matchMedia=m;return[a>60,Math.abs(a-b)<6]})()");
  t('with reduce-motion the whole side lights up in place, nothing travels',()=>is(still,[true,true]));
  console.log('\n'+pass+' passed, '+fail+' failed');
  await p.close(); process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
