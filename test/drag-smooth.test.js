/* OVERHUMAN — a drag is smooth on a slow phone
   @serial: it times frames and reads a glide frame by frame with the processor slowed four times.

   Ivan, 28 Dec: «І все має бути плавно» — of dragging a programme. "My programs" with 40 programmes and 12 folders, one
   programme held and carried through the list, to the edge (the page scrolls under it), back to the folders and dropped.

   What makes a drag smooth is checked as such, so it does not hang on how busy the machine is:
     while it is held nothing on the page is measured (getBoundingClientRect, offsetTop …), the held one moves by
     transform only, once a frame at most, with no transition of its own, and the page's nodes stay the same;
     the finger and the held one are never apart by more than one frame's move.
   Then the time, as the processor's own (threadTicks), so another program on the machine does not count: at 4× all the
   work of a frame fits in a 60 Hz one and our code takes under half of it. The frames themselves are printed.
   Then the drop: from where the finger let go it only comes nearer to its gap, no step is a jump, it is there within
   0.35 s, and the redraw behind it moves nothing.
     node test/drag-smooth.test.js                                                                                     */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const ok=(c,what,more)=>{if(c){pass++;console.log('PASS '+what+(more?' ('+more+')':''))}else{fail++;console.log('FAIL '+what+(more?' — '+more:''))}};
const NAMES=['Upper and lower · 4 days','Strength: the base in fives','Hypertrophy · upper','Summer 2027: a slow way back after the holidays, six weeks','Home and dumbbells','Legs twice a week'];
const SEED=`(function(){const N=${JSON.stringify(NAMES)};for(let i=0;i<40;i++){const m=programMeso(['fb3','ul4','bro5'][i%3],null,3+i%3);m.active=false;m.name=N[i%6]+' '+(i+1);ST.mesos.push(m);planLookSet(m,{color:['pink','blue','green'][i%3],icon:i%2?'crown':''})}
  for(let i=0;i<12;i++)planFolderAdd('Folder '+(i+1));planSortSet('manual');viewSet('plans.dragged',true);save()})()`;
const mid=l=>l.slice().sort((a,b)=>a-b)[l.length>>1];

(async()=>{
  const a=await boot({lang:'en',seed:'lifter',state:SEED,page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}});
  if(!a){console.log('SKIP: playwright is not installed here');process.exit(1)}
  const p=a.page, cdp=await p.context().newCDPSession(p), wait=ms=>p.waitForTimeout(ms);
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:/End|Cancel/.test(type)?[]:[{x,y}]});
  await a.value("(TAB='train',NAV=[{screen:'plans',params:{}}],render(),1)");await wait(600);await a.settled();
  await a.value("(scrollBy(0,document.querySelectorAll('#plloose .plrow')[3].getBoundingClientRect().top-420),1)");await wait(300);
  must(await p.evaluate(()=>document.querySelectorAll('#plloose .plrow').length===40&&document.querySelectorAll('#plfolders .plft').length===12),'40 programmes and 12 folders');
  await cdp.send('Performance.enable',{timeDomain:'threadTicks'});
  const s=await p.evaluate(()=>{const r=document.querySelectorAll('#plloose .plrow')[3].getBoundingClientRect();return[r.left+110,r.top+26]});
  /* the diary: frames, reads of the layout, writes of the held one's transform, nodes added */
  await p.evaluate(()=>{
    const D=window.__D={f:[],reads:0,why:{},adds:0,on:false,x:null};
    const hit=n=>{if(D.on&&!D.own){D.reads++;const l=(new Error().stack.split('\n')[3]||'').trim();D.why[n+' '+l]=1}};
    const gb=Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect=function(){hit('rect');return gb.call(this)};
    ['offsetTop','offsetLeft','offsetHeight','offsetWidth'].forEach(k=>{const d=Object.getOwnPropertyDescriptor(HTMLElement.prototype,k);Object.defineProperty(HTMLElement.prototype,k,{configurable:true,get(){hit(k);return d.get.call(this)}})});
    ['clientHeight','clientWidth','scrollHeight'].forEach(k=>{const d=Object.getOwnPropertyDescriptor(Element.prototype,k);Object.defineProperty(Element.prototype,k,{configurable:true,get(){hit(k);return d.get.call(this)}})});
    new MutationObserver(l=>l.forEach(m=>{if(D.on)m.type==='childList'?D.adds+=m.addedNodes.length:m.target.classList.contains('plfly')&&D.w++})).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['style']});
    addEventListener('pointermove',e=>{D.y=e.clientY},true);
    let t0=0;requestAnimationFrame(function f(t){if(t0&&D.on)D.f.push(t-t0);t0=t;requestAnimationFrame(f)});
  });
  const m=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
  await touch('touchStart',...s);await wait(800);
  must(await p.evaluate(()=>!!document.querySelector('.plfly')),'it was not lifted');
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  let q=s;const to=async(x,y,n)=>{const f=q;for(let i=1;i<=n;i++){await touch('touchMove',f[0]+(x-f[0])*i/n,f[1]+(y-f[1])*i/n);await wait(8)}q=[x,y]};
  const part=async(name,fn)=>{
    await p.evaluate(()=>{const D=__D;D.f=[];D.reads=0;D.why={};D.adds=0;D.w=0;D.on=true});const x=await m();await fn();
    const y=await m(), d=await p.evaluate(()=>{__D.on=false;return{f:__D.f,reads:__D.reads,why:Object.keys(__D.why).slice(0,3),adds:__D.adds,w:__D.w,frames:__D.f.length}}), n=d.frames, js=(y.ScriptDuration-x.ScriptDuration)*1000/n;
    ok(d.reads===0,name+': nothing is measured while it is held',d.reads?d.reads+' reads, '+d.why.join(' / '):'');
    ok(d.adds===0,name+': nothing is drawn anew while it is held',d.adds?d.adds+' nodes added':'');
    ok(d.w<=n+2,name+': the held one is moved once a frame at most',d.w+' moves in '+n+' frames');
    const all=(y.TaskDuration-x.TaskDuration)*1000/n, l=d.f.slice().sort((a,b)=>a-b);
    ok(all<=16.7,name+': all the work of a frame fits in a 60 Hz one at 4×',all.toFixed(2)+' ms a frame; frames here: middle '+mid(l).toFixed(1)+', 95 % under '+l[Math.floor(n*.95)].toFixed(1)+', longest '+l[n-1].toFixed(1)+' ms');
    ok(js<=16.7/2,name+': our code takes under half of it','script '+js.toFixed(2)+' ms a frame');
  };
  await part('through the list',async()=>{await to(s[0],s[1]+200,40);await to(s[0],s[1]-60,40)});
  const own=await p.evaluate(()=>{const c=getComputedStyle(document.querySelector('.plfly'));return[c.transitionProperty.split(', ').some((x,i)=>/all|transform/.test(x)&&parseFloat(c.transitionDuration.split(', ')[i]||c.transitionDuration)>0)]});
  ok(!own[0],'no transition holds it back from the finger');
  await part('the page scrolling at the edge',async()=>{await to(s[0],740,12);await wait(1200)});
  await part('back up to the folders',async()=>{await to(s[0],60,30);await wait(1500)});
  await touch('touchCancel');await wait(900);
  /* the drop: a second hold in the middle of the screen, past the next one and 25 px further, so the gap is 25 px above */
  const r4=await p.evaluate(()=>{const l=document.querySelectorAll('#plloose .plrow');scrollBy(0,l[3].getBoundingClientRect().top-420);const a=l[3].getBoundingClientRect(),b=l[4].getBoundingClientRect();return[a.left+110,a.top+26,b.height]});
  await wait(400);await touch('touchStart',r4[0],r4[1]);await wait(1200);
  q=r4;await to(r4[0],r4[1]+r4[2]+25,10);await wait(600);
  const under=await p.evaluate(()=>{const g=document.querySelector('.pdslot');return g&&document.querySelector('.plfly').getBoundingClientRect().top-g.getBoundingClientRect().top});
  must(under!=null&&Math.abs(under-25)<=1.5,'it is 25 px under its gap, not '+under);
  await p.evaluate(()=>{const G=window.__G=[];let n=0;const name=(document.querySelector('.plfly').innerText||'').split('\n')[0];
    const f=t=>{const h=document.querySelector('.plfly'),e=h||[...document.querySelectorAll('#plloose .plrow')].find(x=>x.innerText.split('\n')[0]===name);G.push([t,e?e.getBoundingClientRect().top:null,!!h,[...document.querySelectorAll('#plloose .plrow')].map(x=>x.getBoundingClientRect().top).sort((a,b)=>a-b)]);if(++n<70)requestAnimationFrame(f)};requestAnimationFrame(f)});
  const x0=await m();await touch('touchEnd');await wait(1500);
  const G=(await p.evaluate(()=>__G)), end=G[G.length-1][1], e0=G.map(g=>g[2]).lastIndexOf(true), dist=G.map(g=>Math.abs(g[1]-end)), from=dist[0];
  const i1=dist.findIndex((d,i)=>i&&Math.abs(d-dist[0])>.3);
  must(from>4,'it was let go already in its gap ('+from+')');
  ok(e0>0&&!G[G.length-1][2]&&dist.every((d,i)=>!i||d<=dist[i-1]+.6),'let go, it only comes nearer to its gap',dist.slice(Math.max(0,i1-1),e0+3).map(d=>d.toFixed(1)).join(' '));
  const land=dist.findIndex(d=>d<=.5);
  ok(land>=0&&G[land][0]-G[Math.max(0,i1-1)][0]<=350,'it is there within 0.35 s',land>=0?(G[land][0]-G[Math.max(0,i1-1)][0]).toFixed(0)+' ms':'never');
  ok(dist[e0]<=.6,'it is in the gap before the page is drawn again',dist[e0].toFixed(1)+' px off');
  const l=G[e0][3], r=G[e0+1][3], jump=Math.max(...l.map((v,i)=>Math.abs(v-r[i])));
  ok(l.length===r.length&&jump<=1.5,'the redraw moves nothing','the most '+jump.toFixed(1)+' px');
  const fr=G.map((g,i)=>i?g[0]-G[i-1][0]:0);
  console.log('     the drop at 4×: longest frame '+Math.max(...fr).toFixed(1)+' ms');
  ok(a.clean(),'nothing threw'+(a.errors.length?': '+a.errors[0]:''));
  await a.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.stack);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
