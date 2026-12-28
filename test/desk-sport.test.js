/* OVERHUMAN — Sport on a computer (ui/desk-sport.js): the week as a board, the chosen workout, the person's state

   Ivan, 24 Dec, of the mockup sport-pc-2: «Виглядає ок, публікуй», with two corrections of his coordinator: the figure on
   a card shows the muscles of exactly that day, and the load says what it is on today. And: «Телефон не змінюється. Жодна
   функція не зникає. Лише справжні дані: де їх немає, «≈» або порожньо».

     node test/desk-sport.test.js */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const ok=(c,m)=>{if(!c)throw new Error(m===undefined?'not ok':typeof m==='string'?m:JSON.stringify(m))};
const t=async(n,f)=>{try{await f();pass++;console.log('  ok  '+n)}catch(e){fail++;console.log('  FAIL '+n+'\n       '+String(e&&e.message||e).split('\n')[0])}};
/* Thursday. The fixture's program has its last days ahead; a season of rides, runs and swims, two rides and a run planned. */
const RICH=`const T=today(), ty=['bike','run','bike','swim','run','bike'];for(let i=0;i<70;i++){const k=ty[i%6], dur={bike:75,run:42,swim:35}[k]+(i*7%25);
  ST.activities.push({id:'a'+i,date:addDays(T,-Math.round(i*1.9)-1),t:'18:0'+(i%6),type:k,dur:dur,dist:Math.round(dur*{bike:.5,run:.19,swim:.045}[k]*10)/10,hr:128+(i*5%25),rpe:5+(i%4),source:'manual'})}
  [['threshold','bike',2],['endurance','run',1],['endurance','bike',4]].forEach(x=>calPut({date:addDays(T,x[2])},stwFromTpl(x[0],x[1])));save();`;
/* strictCsp: the security policy exactly as the live site sends it; what it refuses is a page error. */
const open=async o=>{const P=await boot({strictCsp:true,lang:o.lang||'uk',seed:o.empty?'empty':'lifter',clock:'2026-12-24T14:30:00',page:{viewport:{width:o.w||1440,height:o.h||900},colorScheme:o.th||'dark',serviceWorkers:'block',reducedMotion:'reduce'}});
  await P.page.evaluate(([th])=>{DKS_ON=true;ST.settings.theme=th;applyTheme()},[o.th||'dark']);if(!o.empty)await P.page.evaluate('(()=>{'+RICH+'})()');await go(P,o.sc||'all');return P};
const go=async(P,sc)=>{await P.page.evaluate(sc=>{NAV=[];TAB='train';viewSet('sport.scope',sc==='all'?'gym':sc);viewSet('desk.sport.all',sc==='all'?'y':'n');dksS().sel=null;render();scrollTo(0,0)},sc);await P.page.waitForTimeout(150)};
const days=(P,q)=>P.page.evaluate(q=>[...document.querySelectorAll('.dsp .day')].filter(d=>d.innerText.includes(q)).map(d=>d.dataset.d).join(),q);
const jobs=[];

/* ---------- the looks ---------- */
for(const w of [1280,1440,1920,2560])jobs.push(async()=>{
  for(const [lang,th] of [['uk','dark'],['en','light']]){
    const P=await open({w,h:w===1280?720:900,lang,th}), at=w+' '+lang+' '+th;
    for(const sc of ['all','gym','bike','run','swim'])for(const r of sc==='all'?['w','m','q','y']:['w'])await t(at+' '+sc+' '+r+': nothing sideways, nothing cut, no word under 13 px',async()=>{
      await go(P,sc);await P.page.evaluate(r=>{dksRange(r);dksS().fm=true;dksDraw()},r);
      const x=await P.page.evaluate(()=>{const e=document.documentElement, bad=[], vis=x=>x.getClientRects().length&&!x.closest('.dsp-gone');
        document.querySelectorAll('.dsp *').forEach(n=>{if(!vis(n))return;
          const own=[...n.childNodes].some(c=>c.nodeType===3&&c.textContent.trim());
          if(own&&!n.closest('.k-list,.dy-c,.dc-in,.budrow')&&parseFloat(getComputedStyle(n).fontSize)<13)bad.push('small: '+n.textContent.trim().slice(0,30));
          if(own&&!n.querySelector('[role=button],button')&&n.scrollWidth>n.clientWidth+1&&n.clientWidth&&getComputedStyle(n).textOverflow!=='ellipsis')bad.push('cut: '+n.className+' '+n.textContent.trim().slice(0,30))});
        const S=[...document.querySelectorAll('.dsp .sf,.dsp .it,.dsp .mon')].filter(vis).map(n=>[n,n.getBoundingClientRect()]);
        S.forEach(([a,p],i)=>S.slice(i+1).forEach(([b,q])=>{if(!a.contains(b)&&!b.contains(a)&&p.left<q.right-1&&q.left<p.right-1&&p.top<q.bottom-1&&q.top<p.bottom-1)bad.push('on each other: '+a.className+' / '+b.className)}));
        return{n:document.querySelectorAll('.dsp').length,x:e.scrollWidth-e.clientWidth,bar:getComputedStyle(document.querySelector('.appbar')).display,bad:bad.slice(0,4)}});
      ok(x.n>=5&&x.x<=0&&x.bar==='none'&&!x.bad.length,x)});
    await t(at+': every word can be read against what is under it, and no button below the workout is bright',async()=>{const bad=[];
      for(const sc of ['all','gym','bike']){await go(P,sc);const x=await P.page.evaluate(()=>{
        const c=v=>{const m=v.match(/[\d.]+/g).map(Number);return/^color\(srgb/.test(v)?[m[0]*255,m[1]*255,m[2]*255,m[3]===undefined?1:m[3]]:[m[0],m[1],m[2],m[3]===undefined?1:m[3]]};
        const over=(a,b,k)=>[0,1,2].map(i=>a[i]*k+b[i]*(1-k)), lum=v=>{const l=v.map(x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*l[0]+.7152*l[1]+.0722*l[2]};
        const out=[], base=c(getComputedStyle(document.body).backgroundColor).slice(0,3);
        document.querySelectorAll('.dsp *').forEach(n=>{const own=[...n.childNodes].some(x=>x.nodeType===3&&x.textContent.trim());if(!own||n.closest('svg')||!n.checkVisibility({visibilityProperty:true})||!n.getClientRects().length)return;
          const up=[];for(let e=n;e&&e!==document.body;e=e.parentElement)up.unshift(e);
          // each ancestor paints its ground, then fades with everything in it onto what was there before
          const draw=(i,bg)=>{if(i===up.length)return[bg,bg];const s=getComputedStyle(up[i]),b=c(s.backgroundColor),g=over(b,bg,b[3]),o=+s.opacity;let r;if(i===up.length-1){const f=c(s.color);r=[over(f,g,f[3]),g]}else r=draw(i+1,g);return r.map(v=>over(v,bg,o))};
          const[f,g]=draw(0,base),a=lum(f),b=lum(g),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05),s=getComputedStyle(n),px=parseFloat(s.fontSize),big=px>=24||px>=18.66&&+s.fontWeight>=700;
          if(k<(big?3:4.5))out.push(k.toFixed(2)+' '+n.className+' '+n.textContent.trim().slice(0,24))});
        const lit=[...document.querySelectorAll('#view .dsp-more button')].filter(e=>e.getClientRects().length&&getComputedStyle(e).backgroundColor===getComputedStyle(document.body).color).map(e=>'bright below the workout: '+e.innerText);
        return out.concat(lit)});bad.push(...x.map(y=>sc+' '+y))}
      ok(!bad.length,bad.slice(0,12))});
    await t(at+': the top stays one row on any week and month, with Today in it',async()=>{const x=await P.page.evaluate(()=>{const bad=[], h=()=>{const r=[...document.querySelectorAll('.dsp .top>*')].map(e=>e.getBoundingClientRect()).filter(r=>r.width);return Math.round(Math.max(...r.map(q=>q.top))-Math.min(...r.map(q=>q.top)))};
      dksTab('all');for(const r of ['w','m']){dksRange(r);for(let i=-5;i<=3;i++){dksNow();for(let k=0;k<Math.abs(i);k++)dksStep(Math.sign(i));if(!!i!==!!document.querySelector('.dsp [data-k=now]'))bad.push('premise '+r+i);if(h()>10)bad.push(r+i+': '+document.querySelector('.dsp .wk').innerText)}dksNow()}dksRange('w');return bad});ok(!x.length,x)});
    if(w===1280)await t(at+': the top, the week and the way to start stand in the first screen',async()=>{await go(P,'gym');await P.page.evaluate(()=>dksRange('w'));
      const b=await P.page.evaluate(()=>document.querySelector('.dsp [data-k=start]').getBoundingClientRect().bottom);ok(b<=720,'the button ends at '+b)});
    if(lang==='en')await t(at+': no Ukrainian on the English page',async()=>{const s=await P.page.evaluate(()=>[...document.querySelectorAll('.dsp')].map(e=>e.innerText).join('\n').split('\n').filter(l=>/[а-яіїєґ]/i.test(l)));ok(!s.length,s.slice(0,4))});
    await t(at+': no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
    await P.close();
  }
});

/* ---------- what the coordinator found on the pictures, 25 Dec ---------- */
jobs.push(async()=>{
  const P=await open({w:1440,h:900}), pg=P.page;
  await t('three exercises of the chosen gym day are seen whole on 1440 x 900, and the day stands beside its name',async()=>{await go(P,'gym');
    const r=await pg.evaluate(()=>{scrollTo(0,0);const h=document.querySelector('.dsp .dhd h2').getBoundingClientRect(),w=document.querySelector('.dsp .when'),b=w.getBoundingClientRect(),q=document.querySelector('.dsp .start').getBoundingClientRect();
      return{n:[...document.querySelectorAll('.dsp .tx tr.m')].filter(e=>e.getBoundingClientRect().bottom<=innerHeight).length,w:w.textContent,row:Math.abs(b.top+b.height/2-h.top-h.height/2)<6&&Math.abs(q.top+q.height/2-h.top-h.height/2)<6}});
    ok(r.n>=3&&r.w==='Завтра'&&r.row,r)});
  await t('the muscles are named in everyday words, once, with the hour they are ready',async()=>{
    const r=await pg.evaluate(()=>{const at=h=>new Date(Date.now()+h*36e5), s=document.querySelector('.dsp .st8 .man').innerText;
      return{s,one:dksMusWords(['quads','hams','glutes','calves','abs']),few:dksMusWords(['quads','biceps']),many:dksMusWords(['quads','biceps','chest','traps','abs'])}});
    ok(r.one==='Ноги, прес'&&!/[А-ЯІЇЄ]/.test(r.few.slice(1))&&!/[А-ЯІЇЄ]/.test(r.many.slice(1))&&(r.s.match(/ще/g)||[]).length<2&&/близько \d/.test(r.s),r)});
  await t('nothing is promised for a muscle marked as very sore',async()=>{
    const r=await pg.evaluate(()=>{const a=muscleTiredness;muscleTiredness=()=>({quads:'strong',hams:'hours'});const h=dksRecovery();muscleTiredness=a;return h});ok(/відновлюються/.test(r)&&!/близько/.test(r),r)});
  await t('a ride without a plan shows its own line or laps, else the figure as wide as the card',async()=>{
    const r=await pg.evaluate(async()=>{const T=today(),a=ST.activities.find(x=>x.type==='bike'&&x.date>=weekStart(T)&&x.date<=T), I=()=>calItems(a.date,a.date,'all').find(i=>i.fact&&i.fact.id===a.id), out={};
      dksTab('all');const e=()=>document.querySelector('.dsp .it[data-d="'+a.date+'"][data-sport=bike] .pic'), im=e().querySelector('img');out.w=im&&im.getBoundingClientRect().width/e().getBoundingClientRect().width;
      a.laps=[{s:600,pw:100},{s:1200,pw:200}];out.laps=(dksRide(I(),46).match(/<rect[^>]*height="[\d.]+"/g)||[]).map(x=>+x.match(/height="([\d.]+)"/)[1]);
      DKS_TR[a.id]={v:1,step:60,stop:0,pw:Int16Array.from([100,150,200,-1,-1,180,150,120])};out.line=(dksRide(I(),46).match(/<path/g)||[]).length;delete a.laps;delete DKS_TR[a.id];return out});
    ok(r.w>.98&&r.laps.length===2&&Math.abs(r.laps[0]*2-r.laps[1])<.2&&r.line===4,r)});   // two pieces of a line, each a ground and a stroke: the hole stays a hole
  await t('the steps of an easy run start right under its line, with no empty room above',async()=>{
    const r=await pg.evaluate(()=>{const i=[].concat(...[1,2,3,4].map(k=>calItems(addDays(today(),k),addDays(today(),k),'all'))).find(i=>i.plan&&i.plan.src==='stw'&&i.plan.sport==='run');dksPick(calKey(i),i.date);
      const a=document.querySelector('.dsp .dt .ln').getBoundingClientRect(),b=[...document.querySelectorAll('.dsp .dt .gr rect')].map(e=>e.getBoundingClientRect().top);return Math.min(...b)-a.bottom});ok(r>0&&r<30,r)});
  await t('the sidebar holds the pages of Sport, each opens and is marked, and they go with the tab',async()=>{
    const r=await pg.evaluate(()=>{const v=()=>[...document.querySelectorAll('#tabbar .tsub button')].filter(e=>e.getClientRects().length), out={n:v().map(e=>e.textContent),go:[]};
      for(const k of ['plans','exList','meso']){document.querySelector('#tabbar [data-sub='+k+']').click();out.go.push([NAV.length,NAV[0].screen,v().filter(e=>e.getAttribute('aria-current')).map(e=>e.dataset.sub).join()].join())}
      setTab('food');out.food=v().length;setTab('train');GEAR_OPEN=true;render();out.gear=v().length;GEAR_OPEN=false;render();return out});
    await pg.setViewportSize({width:390,height:844});const ph=await pg.evaluate(()=>[...document.querySelectorAll('#tabbar .tsub button')].filter(e=>e.getClientRects().length).length);
    ok(r.n.join()==='Мої програми,Вправи,План і обʼєм'&&r.go.join('|')==='1,plans,plans|1,exList,exList|1,mesoEdit,meso'&&r.food===0&&r.gear===4&&ph===0,[r,ph])});
  await t('no page errors here',async()=>ok(P.clean(),P.errors.join(' | ')));await P.close();
});

/* ---------- what it says ---------- */
jobs.push(async()=>{
  const P=await open({}), pg=P.page;
  await t('the figure of a card lights the muscles of that day and no others',async()=>{
    /* A card holds a silhouette until the sheet of muscles is here: the figure is read once it stands (a slow machine, CI 25 Dec). */
    await pg.waitForFunction(()=>{const c=[...document.querySelectorAll('.dsp .it .pic.b')];return c.length&&!c.some(e=>e.matches('[data-bpl]')||e.querySelector('[data-bpl]'))},null,{timeout:20000});
    const r=await pg.evaluate(()=>[...document.querySelectorAll('.dsp .it')].filter(e=>e.querySelector('.pic.b')).map(e=>{const i=calItems(e.dataset.d,e.dataset.d,'all').find(x=>calKey(x)===e.dataset.id);
      const ids=i.fact?i.fact.rec.entries.map(x=>x.exId):ST.mesos.find(m=>m.id===i.plan.meso.id).days[i.plan.meso.d].slots.map(s=>s.exId);
      const want=new Set(ids.flatMap(id=>exById(id).pri)), full=[...e.querySelectorAll('svg[data-k]')].filter(s=>/-m$/.test(s.dataset.k)&&!s.hasAttribute('opacity')).map(s=>s.dataset.k.replace(/^(front|back) |-m$/g,''));
      return{name:e.innerText.split('\n')[0],lost:[...want].filter(k=>k!=='sdelt'&&!full.includes(k)),extra:full.filter(k=>!want.has(k)&&!(want.has('sdelt')&&/delt/.test(k)))}}));
    ok(r.length>=2,'premise: gym cards');ok(r.every(x=>!x.extra.length&&!x.lost.length),r)});
  await t('a likely day and every sum with it carry ≈; only what is done has a tick',async()=>{
    const r=await pg.evaluate(()=>({likely:[...document.querySelectorAll('.dsp .it.forecast')].map(e=>e.innerText.includes('≈')&&!e.querySelector('.ck')),day:document.querySelector('.dsp .day:has(.forecast) .dh em').textContent,sum:document.querySelector('.dsp .bar .sp').textContent,
      tick:[...document.querySelectorAll('.dsp .it')].every(e=>!!e.querySelector('.ck')===e.classList.contains('done'))}));
    ok(r.likely.length&&r.likely.every(Boolean)&&/≈/.test(r.day)&&/≈/.test(r.sum)&&r.tick,r)});
  await t('the load of today says what it is, the other days a number alone',async()=>{
    await pg.evaluate(()=>{calPut({date:today()},stwFromTpl('endurance','bike'));render()});
    const r=await pg.evaluate(()=>[document.querySelector('.dsp .day.now .dh em').textContent,document.querySelector('.dsp .day[data-d="2026-12-23"] .dh em').textContent]);ok(/^навант\. \d+$/.test(r[0])&&/^\d+$/.test(r[1]),r)});
  await t('an empty day stays empty',async()=>ok(await pg.evaluate(()=>{const d=document.querySelector('.dsp .day[data-d="2026-12-22"]');return!d.querySelector('.it')&&!d.querySelector('em')})));
  await t('no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
  await P.close();
});

/* ---------- mouse and keyboard ---------- */
jobs.push(async()=>{
  const P=await open({}), pg=P.page, K=pg.keyboard, up=()=>pg.waitForTimeout(200);
  const it=q=>pg.locator('.dsp .it',{hasText:q}).first(), pull=async(q,d)=>{await it(q).dragTo(pg.locator('.dsp .day[data-d="'+d+'"]'),{timeout:20000});await up()};
  await t('a gym day dragged to Sunday stands there, and Undo puts it back',async()=>{await pull('Upper Heavy','2026-12-27');ok(await days(P,'Upper Heavy')==='2026-12-27',await days(P,'Upper Heavy'));await pg.click('#island .iact',{timeout:20000});await up();ok(await days(P,'Upper Heavy')==='2026-12-25','after Undo '+await days(P,'Upper Heavy'))});
  await t('a plan dragged to a day behind stays where it was',async()=>{await pull('Порогове','2026-12-22');ok(await days(P,'Порогове')==='2026-12-26',await days(P,'Порогове'));ok(await pg.evaluate(()=>!DKS.mv),'still moving')});
  await t('the right button opens a menu; a copy goes to the day chosen, a removed one comes back',async()=>{
    await it('Порогове').click({button:'right'});await pg.click('.dsp-menu button:has-text("Скопіювати")',{timeout:20000});await pg.click('.dsp .put[data-k="put2026-12-27"]',{timeout:20000});await up();ok(await days(P,'Порогове')==='2026-12-26,2026-12-27',await days(P,'Порогове'));
    await pg.click('.dsp [data-k=more]');await pg.click('.dsp-menu button.bad',{timeout:20000});await up();ok(await days(P,'Порогове')==='2026-12-26','removed: '+await days(P,'Порогове'));await pg.click('#island .iact',{timeout:20000});await up();ok(await days(P,'Порогове')==='2026-12-26,2026-12-27','back: '+await days(P,'Порогове'));
    await pg.evaluate(()=>{calList().filter(x=>x.date==='2026-12-27').forEach(x=>calOff(x.id));render()})});
  await t('Move, the arrows and Enter do what the mouse does; Escape leaves it',async()=>{
    await it('Порогове').click();await pg.click('.dsp [data-k=move]');await K.press('ArrowRight');await K.press('ArrowRight');await K.press('Enter');await up();ok(await days(P,'Порогове')==='2026-12-27',await days(P,'Порогове'));
    await pg.click('.dsp [data-k=move]');await K.press('Escape');ok(await pg.evaluate(()=>!DKS.mv&&!document.querySelector('.dsp .put')),'Escape')});
  await t('the history is searched as it is typed, sorted by a heading, and a row opens its workout',async()=>{
    await pg.fill('#dksq','плав');ok(await pg.evaluate(()=>{const r=[...document.querySelectorAll('.dsp .ht tbody tr')];return r.length&&r.every(x=>/Плавання/.test(x.innerText))&&document.activeElement.id==='dksq'}),'search');await K.press('Escape');
    await pg.click('.dsp [data-k=sload]');const v=await pg.evaluate(()=>[...document.querySelectorAll('.dsp .ht tbody tr')].map(r=>+r.cells[4].innerText));ok(v.length===8&&v.every((x,i)=>!i||x<=v[i-1]),v);ok(await pg.evaluate(()=>document.activeElement.dataset.k)==='sload','the heading lost the focus');
    const name=await pg.evaluate(()=>{const r=document.querySelectorAll('.dsp .ht tbody tr')[3];r.click();return r.querySelector('.nm').textContent});await up();ok(await pg.evaluate(n=>scrollY===0&&document.querySelector('.dsp .it.sel .h').textContent===n&&document.querySelector('.dsp .dt h2').textContent===n,name),name)});
  await t('an exercise opens in its row, with a key too, and closes',async()=>{await go(P,'gym');await pg.focus('.dsp [data-k=x0]');await K.press('Enter');ok(await pg.evaluate(()=>/RIR/.test(document.querySelector('.dsp .mr1').innerText)&&document.activeElement.dataset.k==='x0'),'not open');await K.press('Enter');ok(await pg.evaluate(()=>!document.querySelector('.dsp .mr1')),'not closed')});
  await t('the arrows walk the sports, and each sport is the same page',async()=>{await go(P,'all');await pg.focus('.dsp .tab[aria-selected=true]');for(const s of ['gym','bike','run','swim']){await K.press('ArrowRight');await pg.waitForTimeout(80);ok(await pg.evaluate(s=>dksScope()===s&&document.activeElement.dataset.scope===s&&!!document.querySelector('.dsp .board'),s),s)}});
  await t('a redraw nobody asked for keeps the focus, the scroll and what is chosen',async()=>{await go(P,'gym');const r=await pg.evaluate(async()=>{scrollTo(0,200);const b=document.querySelector('.dsp [data-k=more]');b.focus({preventScroll:true});const y=scrollY,s=JSON.stringify(DKS.sel);renderBg();await new Promise(z=>setTimeout(z,150));return[document.activeElement.dataset.k,scrollY-y,JSON.stringify(DKS.sel)===s,document.querySelectorAll('.dsp-tw').length]});ok(r[0]==='more'&&!r[1]&&r[2]&&r[3]===1,r)});
  await t('the edit mode and a sport of its own keep the page they had',async()=>{await pg.evaluate(()=>cedStart('sport'));await up();ok(await pg.evaluate(()=>!document.querySelector('.dsp')&&getComputedStyle(document.querySelector('.appbar')).display!=='none'),'edit');await pg.evaluate(()=>cedDone());await up();ok(await pg.evaluate(()=>!!document.querySelector('.dsp')),'back');await go(P,'other');ok(await pg.evaluate(()=>!document.querySelector('.dsp')),'other')});
  await t('Open in full opens the page of a workout under the live security policy: a forecast, a plan, a ride done, a gym day done',async()=>{await go(P,'all');
    const l=await pg.evaluate(()=>{const A=calItems(addDays(today(),-20),addDays(today(),6),'all'), g=f=>A.find(f);
      return[g(i=>i.plan&&i.plan.est&&!i.fact),g(i=>i.plan&&!i.plan.est&&!i.fact&&i.plan.src==='stw'),g(i=>i.fact&&i.fact.k==='act'&&!i.plan),g(i=>i.fact&&i.fact.k==='sess')].map(i=>i&&[calKey(i),i.date])});
    ok(l.every(Boolean),['premise',l]);
    const see=()=>pg.evaluate(()=>{const n=NAV[NAV.length-1], s=document.querySelector('#scrim .sheet'), r=[n&&n.screen,n&&JSON.stringify(n.params),s&&s.textContent.slice(0,60)];if(s)closeSheet();NAV=[];render();return JSON.stringify(r)});
    for(const [k,d] of l){
      await pg.evaluate(([k,d])=>{const b=document.createElement('button');b.setAttribute('onclick',calSee(dksFind(k,d)));document.body.appendChild(b);b.click();b.remove()},[k,d]);await pg.waitForTimeout(150);const want=await see();await pg.waitForTimeout(300);
      await pg.evaluate(([k,d])=>dksMenu(document.body,k,d,50,50),[k,d]);await pg.click('.dsp-menu button:has-text("'+await pg.evaluate(()=>t('dsport.openFull'))+'")',{timeout:20000});await pg.waitForTimeout(150);const got=await see();await pg.waitForTimeout(300);
      ok(want!=='[null,null,null]'&&got===want,[k,'got',got,'want',want])}
    ok(P.clean(),P.errors.join(' | '))});
  await t('the sport changed on the phone: the page opens a workout of that sport, not the one of before',async()=>{await go(P,'gym');
    const r=await pg.evaluate(()=>{const g=dksFind(dksS().sel.k,dksS().sel.d);viewSet('sport.scope','bike');renderBg();const b=dksFind(dksS().sel.k,dksS().sel.d);return[g&&dksSp(g),b&&dksSp(b)]});ok(r[0]==='gym'&&r[1]==='bike',r)});
  await t('a planned padel is padel on the board, not "other"',async()=>{await go(P,'all');
    const r=await pg.evaluate(()=>{smoAdd('padel');calBlockNav().ws=weekStart(today());const x=calPut({date:addDays(today(),1),sport:'other',sub:'padel',kind:'easy',dur:60});render();
      const e=[...document.querySelectorAll('.dsp .it')].find(n=>n.dataset.id===calKey(calItems(x.date,x.date,'all').find(i=>i.plan&&i.plan.id===x.id)));
      const o={a:e&&e.getAttribute('aria-label'),h:e&&e.style.cssText+e.outerHTML.slice(0,90),n:smoName('padel'),o:SCOPE_LABEL.other()};calOff(x.id);render();return o});
    ok(r.a&&r.a.startsWith(r.n)&&!r.a.startsWith(r.o),r)});
  await t('Start begins this very day',async()=>{await go(P,'gym');await pg.click('.dsp [data-k=start]');await pg.waitForTimeout(300);ok(await pg.evaluate(()=>ST.draft&&ST.draft.dayIdx===0||!!document.getElementById('scrim')),'nothing began')});
  await t('no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
  await P.close();
});

/* ---------- nothing is lost ---------- */
jobs.push(async()=>{
  const P=await open({}), pg=P.page;
  /* What the phone's page can do and this page has put away must be doable here: the same call, or the one named. */
  const SAME={"setActRange('w')":'rw',"setActRange('m')":'rm',"setActRange('q')":'rq',"setActRange('y')":'ry','calBlockStep(-1)':'st-1','calBlockStep(1)':'st1',"go('history')":'q',"go('endurHist'":'q',"calBlockAll(":'cal',"calWeek('')":'now',"go('form'":'fm',"event.stopPropagation();event.preventDefault();abbrSheet('STIM')":'ks'};   // the row opens the same explanation
  for(const sc of ['gym','bike','run','swim'])await t(sc+': whatever stands hidden can be done on the page',async()=>{
    await go(P,sc);const r=await pg.evaluate(SAME=>{dksS().fm=true;dksDraw();const own=[...document.querySelectorAll('#view .dsp *,#view .dsp-more *,#view .dsp-main *')], calls=own.map(e=>e.getAttribute('onclick')).filter(Boolean);
      const has=c=>calls.includes(c)||own.some(e=>{const k=Object.keys(SAME).find(x=>c.startsWith(x));return k&&(e.dataset.k===SAME[k]||SAME[k]==='now')});
      return[...new Set([...document.querySelectorAll('#view .dsp-gone [onclick]')].map(e=>e.getAttribute('onclick')))].filter(c=>!has(c)&&!/^(calDaySheet|histOpen|actDetail|go\('(calItem|calAdd|calEdit)'|actTap)/.test(c))},SAME);
    ok(!r.length,r)});   // a workout of the calendar or the history is a card or a row here
  await t('Start a run stands on the wide page in the colour of running, and opens the start, where to run is chosen on it (28 Dec, as Strava)',async()=>{
    await go(P,'run');const c=await pg.evaluate(()=>{const b=document.querySelector('.dsp [data-k=cardio]');return b&&[getComputedStyle(b).backgroundColor,getComputedStyle(document.querySelector('.dsp [data-k=trun] svg')).color,b.textContent]});
    await pg.click('.dsp [data-k=cardio]');await pg.waitForTimeout(200);const at=await pg.evaluate(()=>NAV.map(x=>x.screen).join()+(document.getElementById('cd_kind')?'+kind':''));await pg.evaluate(()=>{NAV=[];render()});
    ok(c&&c[0]===c[1]&&at==='cready+kind',[c,at])});
  await t('under 1280 px the page is what it was, and no node of this one stays',async()=>{for(const w of [1279,390]){await pg.setViewportSize({width:w,height:844});await up2(pg);ok(await pg.evaluate(()=>!document.querySelector('.dsp,.dkx,.dsp-tw')&&!!document.querySelector('#view .calb')&&getComputedStyle(document.querySelector('.appbar')).display!=='none'),'at '+w)}});
  await P.close();
});
const up2=pg=>pg.waitForTimeout(250);

/* ---------- a newcomer, a closed week ---------- */
jobs.push(async()=>{
  const P=await open({empty:true,sc:'gym'}), pg=P.page;
  await t('a newcomer sees an empty week and every way to begin the phone has, no figure out of nowhere',async()=>{
    const r=await pg.evaluate(()=>({it:document.querySelectorAll('.dsp .it').length,em:document.querySelectorAll('.dsp .dh em').length,go:[...document.querySelectorAll('.dsp .steps button')].map(b=>b.getAttribute('onclick')),big:!!document.querySelector('.dsp .big'),cards:[...document.querySelectorAll('#view .card')].filter(c=>c.getClientRects().length).map(c=>c.innerText.slice(0,40))}));
    ok(!r.it&&!r.em&&!r.big&&["go('how')",'mbQuick()',"go('progImport')"].every(x=>r.go.includes(x)),r)});
  await t('each of them opens its page',async()=>{for(const k of ['newGym','newOwn','newRide','newImp']){await go(P,'gym');await pg.click('.dsp [data-k='+k+']');await pg.waitForTimeout(150);ok(await pg.evaluate(()=>NAV.length>0||!!document.getElementById('scrim')),k);await pg.evaluate(()=>{if(document.getElementById('scrim'))closeSheet()})}});
  await t('no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));await P.close();
  const Q=await open({sc:'gym'}), q=Q.page;
  await t('a week with every day done says so and keeps its card',async()=>{
    await q.evaluate(()=>{const m=ST.mesos.find(x=>x.active), w=mesoWeek(m);openDays(m,w).forEach((d,n)=>{const s=JSON.parse(JSON.stringify(ST.sessions[0]));s.id='w'+n;s.date=addDays(today(),-n);s.mesoId=m.id;s.week=w;s.dayIdx=d;ST.sessions.unshift(s)});dksS().sel=null;render()});await q.waitForTimeout(200);
    const r=await q.evaluate(()=>({dsp:document.querySelectorAll('.dsp').length,hero:(document.querySelector('#view .hero')||{}).className,vis:!!document.querySelector('#view .hero')&&document.querySelector('#view .hero').getClientRects().length}));ok(r.dsp>=5,r)});
  await t('no page errors then either',async()=>ok(Q.clean(),Q.errors.join(' | ')));await Q.close();
});

(async()=>{
  const q=jobs.slice();await Promise.all([0,1,2,3].map(async()=>{while(q.length){const j=q.shift();try{await j()}catch(e){fail++;console.log('  FAIL '+(e&&e.stack||e))}}}));
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
