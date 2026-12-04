/* Three things Ivan saw on his phone on 4 Dec, each driven here through the
   real app (test/probe.js) on an iPhone 13 viewport, in English because the
   longest strings are English:
   - a short chat thread left the message field floating mid-screen;
   - the More tiles ran off the right edge (a long subtitle widened a 1fr column);
   - the other person's bubble was almost the colour of the chat behind it. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:664},colorScheme:'dark'},state:"ST.settings.theme='dark'"})}catch(e){P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page;
  await pg.evaluate(()=>{const n=Date.now();CHAT={id:'x',data:{with:{name:'m',handle:'m'},messages:[{at:n-60000,mine:false,body:'hi'},{at:n-1000,mine:true,body:'hey'}]},pending:[],draft:''};NAV=[{screen:'chat'}];TAB='me';render()});
  await pg.waitForTimeout(300);
  await t('with a short thread the message field sits on the tab bar, not under the last message',async()=>{
    const g=await pg.evaluate(()=>({c:document.querySelector('.composer').getBoundingClientRect().bottom,t:document.getElementById('tabbar').getBoundingClientRect().top}));
    ok(Math.abs(g.c-g.t)<=2,'composer bottom '+Math.round(g.c)+' vs tab bar top '+Math.round(g.t));
  });
  await t('the other person\'s bubble stands apart from the chat background',async()=>{
    const c=await pg.evaluate(()=>{const x=document.createElement('div');x.style.background='var(--bg)';document.body.appendChild(x);
      const bg=getComputedStyle(x).backgroundColor;x.remove();return{b:getComputedStyle(document.querySelector('.bub.you')).backgroundColor,bg}});
    /* A see-through bubble is the background showing through it: composite. */
    const px=s=>{const k=/^color\(srgb/.test(s)?255:1, n=(s.match(/[\d.]+/g)||[]).map(Number);return{c:n.slice(0,3).map(v=>v*k),a:n.length>3?n[3]:1}};
    const L=a=>a.reduce((x,y)=>x+y,0)/3, B=px(c.bg).c, b=px(c.b), mix=b.c.map((v,i)=>v*b.a+B[i]*(1-b.a));
    const d=Math.abs(L(mix)-L(B));
    ok(d>=25,'bubble '+c.b+' vs background '+c.bg+' — only '+Math.round(d)+' apart');
  });
  await t('no More tile reaches past the right edge of the screen',async()=>{
    /* With a watch archive in, the Activities tile carries its longest line. */
    await pg.evaluate(()=>{ST.daily=ST.daily||{};ST.daily[today()]={sleep:{total:430,score:70},hrv:45,rhr:55};if(!acts().length)addAct({type:'bike',date:today(),dist:10,dur:30,source:'garmin'});NAV=[];TAB='me';render()});await pg.waitForTimeout(250);
    const sub=await pg.evaluate(()=>tr(actsSub()));
    ok(/everything but/.test(sub),'the long Activities subtitle is not the one drawn: '+sub);
    const r=await pg.evaluate(()=>Math.max(...[...document.querySelectorAll('.metile')].map(e=>e.getBoundingClientRect().right)));
    ok(r<=390,'a tile ends at '+Math.round(r)+'px on a 390px screen');
  });
  if(P.errors.length){console.log('FAIL page errors',P.errors);fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
