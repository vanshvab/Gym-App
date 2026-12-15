/* OVERHUMAN — the Water card is found by its colour

   What the person saw (forwarded by Ivan, 15 Dec): «Можна воду виділити якось кольором наприклад? Мені важко її
   знайти кожного разу.» The card was a grey tile like every card around it, with a white drop, and the Supplements
   card right under it showed the same drop. Ivan picked variant B of the pictures: «Це ок».

   What is checked, in dark and in light, on the real food screen:
     - the drop and the big figure are drawn in --water, read off the page's own token;
     - the card's surface is not the plain tile: it is the tile with --water mixed in, so it is bluer than the
       tile (its blue channel rises against it) — worked out from the two colours, not read off the card;
     - Supplements no longer wears the water drop: its icon is the pill;
     - every text on the tinted card meets WCAG AA against what is really behind it (4.5:1, large text 3:1),
       the figure and the status line included. test/a11y-lint.test.js does not see this card: its food screen has
       the tracker off, it skips aria-hidden text (the figure is read out as one sentence instead) and it reads
       backgrounds only as rgb()/rgba(), while color-mix() computes to color(srgb …). So the check is made here,
       with the same arithmetic (WCAG 2.x relative luminance, layers composed by alpha).
   Boots through test/probe.js. */
const {boot}=require('./probe.js');

let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m)}
/* rgb(20, 20, 23) or, from color-mix, color(srgb 0.09 0.13 0.19): both to 0–255 */
const rgb=s=>{s=String(s);const m=s.match(/[\d.]+/g);if(!m)return null;const k=/^color\(srgb/.test(s)?255:1;return m.slice(0,3).map(v=>+v*k)};

const SEED="setWaterOn(true);setWaterGoal(2950);setWaterServe(250);ST.water.log={};";

(async()=>{
  for(const th of ['dark','light']){
    const p=await boot({lang:'en',seed:'lifter',state:SEED+"ST.settings.theme='"+th+"';",page:{colorScheme:th}});
    if(!p){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    await p.screen("TAB='food';NAV=[];FDAY=null",'#wcard .wbtns');
    const c=await p.page.evaluate(()=>{
      /* a probe element resolves a token to the colour the browser computes for it */
      const as=(prop,v)=>{const e=document.createElement('i');e.style[prop]=v;document.querySelector('#wcard').parentElement.appendChild(e);
        const r=getComputedStyle(e)[prop];e.remove();return r};
      const w=document.querySelector('#wcard');
      const pill=document.querySelector('.spempty .metic svg');
      return {water:as('color','var(--water)'),tile:as('backgroundColor','var(--tile)'),
        drop:getComputedStyle(w.querySelector('.wdrop')).color,fig:getComputedStyle(w.querySelector('.wnum b')).color,
        bg:getComputedStyle(w).backgroundColor,pill:pill?pill.innerHTML:null,pillWant:icon('pill',20),dropIc:icon('drop',20)};
    });
    await t(th+': the drop is drawn in --water',async()=>is(c.drop,c.water));
    await t(th+': the big figure is drawn in --water',async()=>is(c.fig,c.water));
    await t(th+': the card surface is the tile tinted toward --water, not the plain tile',async()=>{
      const bg=rgb(c.bg),tile=rgb(c.tile),wt=rgb(c.water);
      ok(bg&&tile&&wt,'colours unreadable: '+JSON.stringify(c));
      ok(c.bg!==c.tile,'card is the plain tile '+c.bg);
      /* mixing in a colour whose blue exceeds its red moves the card's blue-minus-red up from the tile's */
      ok(wt[2]-wt[0]>0,'--water is not blue: '+c.water);
      ok((bg[2]-bg[0])>(tile[2]-tile[0]),'card '+c.bg+' is not bluer than the tile '+c.tile);
    });
    await t(th+': Supplements shows the pill, not the water drop',async()=>{
      ok(c.pill!==null,'the empty Supplements card is not on the page');
      ok(c.pillWant.indexOf(c.pill.slice(0,40))>=0||c.pillWant.indexOf(c.pill)>=0,'supplements icon is not the pill');
      ok(c.dropIc.indexOf(c.pill)<0,'supplements still shows the drop');
    });
    for(const goal of [false,true]){
      if(goal)await p.page.evaluate("waterAdd(3500,today());render()");
      else await p.page.evaluate("ST.water.log={};ST.water.ent=[];waterAdd(1250,today());render()");
      await p.settled();
      const bad=await p.page.evaluate(()=>{
        const out=[],cs=e=>getComputedStyle(e);
        const parse=s=>{s=String(s);let m=s.match(/rgba?\(([^)]+)\)/);if(m){const v=m[1].split(/[ ,/]+/).filter(Boolean).map(Number);return{r:v[0],g:v[1],b:v[2],a:v.length>3?v[3]:1}}
          m=s.match(/color\(srgb ([^)]+)\)/);if(m){const v=m[1].split(/[ /]+/).filter(Boolean).map(Number);return{r:v[0]*255,g:v[1]*255,b:v[2]*255,a:v.length>3?v[3]:1}}return null};
        const over=(t,b)=>{const a=t.a+b.a*(1-t.a);return{r:(t.r*t.a+b.r*b.a*(1-t.a))/a,g:(t.g*t.a+b.g*b.a*(1-t.a))/a,b:(t.b*t.a+b.b*b.a*(1-t.a))/a,a}};
        const lum=c=>{const f=x=>{x/=255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4)};return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b)};
        const ratio=(a,b)=>{const A=lum(a),B=lum(b);return(Math.max(A,B)+0.05)/(Math.min(A,B)+0.05)};
        const behind=e=>{const L=[];for(let p=e;p;p=p.parentElement){const bg=parse(cs(p).backgroundColor);if(bg&&bg.a>0){L.push(bg);if(bg.a>=1)break}}
          return L.reverse().reduce((acc,l)=>over(l,acc),parse(cs(document.body).backgroundColor)||{r:0,g:0,b:0,a:1})};
        const tw=document.createTreeWalker(document.querySelector('#wcard'),NodeFilter.SHOW_TEXT);let n=0;
        for(let x=tw.nextNode();x;x=tw.nextNode()){if(!x.nodeValue.trim())continue;const e=x.parentElement;if(e.closest('button:disabled'))continue;
          const c=cs(e),px=parseFloat(c.fontSize),fg=parse(c.color),bg=behind(e),r=ratio(over(fg,bg),bg),large=px>=24||(px>=18.66&&+c.fontWeight>=700);n++;
          if(r<(large?3:4.5))out.push(x.nodeValue.trim()+' '+r.toFixed(2)+(large?' (large)':''))}
        return n?out:['no text found on the card']});
      await t(th+(goal?', goal passed':', under the goal')+': every text on the tinted card meets WCAG AA',async()=>ok(!bad.length,bad.join(' | ')));
    }
    if(!p.clean())await t(th+': no page errors',async()=>{throw new Error(p.errors.join('|'))});
    await p.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL crash: '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
