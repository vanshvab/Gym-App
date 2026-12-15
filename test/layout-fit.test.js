/* Three things Ivan saw on his phone on 4 Dec, each driven here through the
   real app (test/probe.js) on an iPhone 13 viewport, in English because the
   longest strings are English:
   - a short chat thread left the message field floating mid-screen;
   - the More tiles ran off the right edge (a long subtitle widened a 1fr column);
   - the other person's bubble was almost the colour of the chat behind it (classic, and the new design's Clean look). */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:664},colorScheme:'dark'},state:"ST.settings.theme='dark';"+
    /* the classic chat (.bub), where Ivan saw it; the new design is everyone's since 14 Dec, so the classic is the switch off */
    "ST.settings.newDesign=false;ST.settings.newDesignAll=1;"})}catch(e){P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page;
  await pg.evaluate(()=>{const n=Date.now();CHAT={id:'x',data:{with:{name:'m',handle:'m'},messages:[{at:n-60000,mine:false,body:'hi'},{at:n-1000,mine:true,body:'hey'}]},pending:[],draft:''};NAV=[{screen:'chat'}];TAB='me';render()});
  await pg.waitForTimeout(700);   // past the screen's push animation
  await t('a conversation fills the visible screen: field on the bottom edge, tab bar covered, the page behind locked',async()=>{
    const g=await pg.evaluate(()=>{const v=document.getElementById('chatv'),c=document.querySelector('.composer').getBoundingClientRect();
      return{c:c.bottom,vh:visualViewport.height,vtop:v.getBoundingClientRect().top,vhgt:v.getBoundingClientRect().height,
                lock:getComputedStyle(document.documentElement).overflow,scroller:getComputedStyle(document.getElementById('thread')).overflowY}});
    ok(Math.abs(g.c-g.vh)<=1,'field bottom '+Math.round(g.c)+' vs visible height '+g.vh);
    ok(Math.abs(g.vhgt-g.vh)<=1&&Math.abs(g.vtop)<=1,'conversation is not the visible rectangle');
    const top=await pg.evaluate(()=>{const e=document.elementFromPoint(195,visualViewport.height-20);return e&&e.closest('#chatv')?'':(e?e.tagName+'#'+e.id+'.'+e.className:'nothing')});
    ok(!top,top+' is drawn over the bottom of the conversation');
    ok(g.lock==='hidden','the page behind can still scroll');
    ok(g.scroller==='auto','the thread does not scroll on its own');
  });
  await t('leaving the conversation unlocks the page',async()=>{
    await pg.evaluate(()=>{window.__thread=CHAT;NAV=[];TAB='me';render()});await pg.waitForTimeout(200);
    ok(await pg.evaluate(()=>!document.documentElement.classList.contains('chat-open')),'the page is still locked');
    /* a thread left is closed (chatGone, #116): coming back puts the same one on screen again, as openChat does */
    await pg.evaluate(()=>{CHAT=window.__thread;NAV=[{screen:'chat'}];render()});await pg.waitForTimeout(200);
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
  await t('the exercise list keeps a gap between the filter buttons and the list',async()=>{
    await pg.evaluate(()=>{NAV=[{screen:'exList'}];render()});await pg.waitForTimeout(250);
    const gap=await pg.evaluate(()=>{const b=document.querySelector('.fltbar'),l=document.querySelector('.k-list,.card');return l.getBoundingClientRect().top-b.getBoundingClientRect().bottom});
    ok(gap>=10,'list starts '+Math.round(gap)+'px under the filters');
  });
  await t('food search: the category chips do not touch the list under them',async()=>{
    await pg.evaluate(()=>{NAV=[];render();addFoodSheet()});await pg.waitForTimeout(300);
    await pg.evaluate(()=>foodCat(FOOD_CATS[3][0]));await pg.waitForTimeout(300);
    const gap=await pg.evaluate(()=>{const c=document.querySelector('.fcats'),l=c&&c.nextElementSibling;return l?l.getBoundingClientRect().top-c.getBoundingClientRect().bottom:-1});
    ok(gap>=10,'the list starts '+Math.round(gap)+'px under the chips');
  });
  await t('a drink opens in millilitres, grams one tap away; a solid stays in grams',async()=>{
    const r=await pg.evaluate(()=>({milk:foodUnits({name:'Tine · Lettmelk 0,5% fett',per:{kcal:37,p:3.6,f:0.5,c:4.7}}).map(u=>u.n),
      base:foodUnits(FOOD_BASE.find(x=>x.base==='milk-32')||{}).map(u=>u.n+':'+u.g),
      rice:foodUnits({name:'Rice, cooked',per:{kcal:130,p:2.7,f:0.3,c:28}}).map(u=>u.n),
      chicken:foodUnits({name:'Chicken breast, cooked',per:{kcal:165,p:31,f:3.6,c:0}}).map(u=>u.n)}));
    ok(r.milk[0]==='мл'&&r.milk[1]==='г','milk units: '+r.milk);
    /* The catalogue's whole milk weighs 1.03 g per ml (USDA: 244 g a 237 ml cup). */
    ok(r.base[0]==='мл:1.03','base milk keeps its own density: '+r.base);
    ok(r.rice[0]==='г'&&r.rice.indexOf('мл')<0,'rice is not a drink: '+r.rice);
    ok(r.chicken[0]==='г','chicken: '+r.chicken);
  });
  if(P.errors.length){console.log('FAIL page errors',P.errors);fail++}
  await P.close();
  /* The new design is everyone's since 14 Dec (#81) and draws its own chat (ui/crew-look.js, the Clean
     look). Its friend's bubble was the card surface: rgb(20,20,23) on rgb(8,8,10) in dark, white on
     rgb(244,244,246) in light — 12 and 11 apart, the same thing Ivan saw in the classic chat. */
  let Q;
  try{Q=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:664},colorScheme:'dark'},state:"ST.settings.theme='dark';"+
    "ST.settings.newDesign=true;ST.settings.newDesignAll=1;"})}catch(e){Q=null}
  if(!Q){console.log('FAIL the new design did not boot');fail++}
  else{
    const qg=Q.page;
    for(const theme of ['dark','light']){
      await t('the friend\'s bubble stands apart from the chat background in the new design ('+theme+')',async()=>{
        await qg.evaluate(th=>{ST.settings.theme=th;applyTheme();const n=Date.now();
          CHAT={id:'x',data:{with:{name:'m',handle:'m'},messages:[{at:n-60000,mine:false,body:'hi'},{at:n-1000,mine:true,body:'hey'}]},pending:[],draft:''};
          NAV=[{screen:'chat'}];TAB='me';render()},theme);
        await qg.waitForTimeout(700);
        const c=await qg.evaluate(()=>{const b=document.querySelector('#thread .clb.you');if(!b)return null;
          /* the chat's own background: the layer the bubble sits on */
          let e=b.parentElement,bg='';while(e){const v=getComputedStyle(e).backgroundColor;if(v&&!/rgba\(0, 0, 0, 0\)|transparent/.test(v)){bg=v;break}e=e.parentElement}
          return{b:getComputedStyle(b).backgroundColor,bg,theme:document.documentElement.getAttribute('data-theme'),clean:!!b.closest('.cl-clean')}});
        ok(c,'no friend\'s bubble (.clb.you) in the new design\'s chat');
        ok(c.clean&&c.theme===theme,'ASSUMPTION BROKEN: look/theme '+JSON.stringify(c));
        const px=s=>{const k=/^color\(srgb/.test(s)?255:1, n=(s.match(/[\d.]+/g)||[]).map(Number);return{c:n.slice(0,3).map(v=>v*k),a:n.length>3?n[3]:1}};
        const L=a=>a.reduce((x,y)=>x+y,0)/3, B=px(c.bg).c, b=px(c.b), mix=b.c.map((v,i)=>v*b.a+B[i]*(1-b.a));
        const d=Math.abs(L(mix)-L(B));
        ok(d>=25,'bubble '+c.b+' vs background '+c.bg+' — only '+Math.round(d)+' apart');
      });
    }
    if(Q.errors.length){console.log('FAIL page errors (new design)',Q.errors);fail++}
    await Q.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
