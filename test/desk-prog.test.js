/* OVERHUMAN — the program editor on a computer (ui/desk-prog.js)
   Ivan, 25 Dec, of the mockup prog-pc-1: «На екрані комп'ютера наче виглядає ок», «Публікуй». His coordinator's terms: only a
   computer from 1024 px, the phone does not change; Undo gives everything back, after a drag to another day and a removal
   too; nothing is lost without the network and with two tabs open; what is dragged is done from the menu and the keys as
   well; the numbers are those of the rest of the app.

     node test/desk-prog.test.js */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const ok=(c,m)=>{if(!c)throw new Error(m===undefined?'not ok':typeof m==='string'?m:JSON.stringify(m))};
const is=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),(m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b));
const t=async(n,f)=>{try{await f();pass++;console.log('  ok  '+n)}catch(e){fail++;console.log('  FAIL '+n+'\n       '+String(e&&e.message||e).split('\n')[0].slice(0,900))}};
const MOD=process.platform==='darwin'?'Meta':'Control';
/* The fixture's program: three days, its last week. strictCsp: the policy exactly as the live site sends it. */
const open=async(o={})=>{const P=await boot({strictCsp:true,lang:o.lang||'uk',seed:'lifter',clock:'2026-12-24T14:30:00',wire:async p=>{await p.context().route('**/api/**',r=>r.abort())},
    page:{viewport:{width:o.w||1440,height:o.h||900},colorScheme:o.th||'dark',serviceWorkers:'block',reducedMotion:'reduce'}});
  await P.page.evaluate(th=>{ST.settings.theme=th;applyTheme();window.M=()=>ST.mesos.find(m=>m.active);NAV=[{screen:'plans'},{screen:'mesoEdit',params:{id:M().id}}];TAB='train';render()},o.th||'dark');await P.page.waitForTimeout(150);return P};
/* The whole state that an edit may touch, as the browser has stored it; the clocks of the notes aside. */
const all=P=>P.page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('overhuman.v1')), so=x=>Array.isArray(x)?x.map(so):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,so(x[k])])):x, n=s.profile.exNote||{};Object.values(n).forEach(x=>{delete x.at});return JSON.stringify(so([s.mesos,s.sessions.map(x=>[x.id,x.dayIdx]),s.draft&&s.draft.dayIdx,n]))});
const plan=P=>P.page.evaluate(()=>M().days.map((d,di)=>dayBare(d.name)+': '+d.slots.map((s,si)=>exById(s.exId).name+' '+plannedSets(M(),di,si,dpeW(M()))).join(', ')));
const names=P=>P.page.$$eval('.dpe tr.m .xn',e=>e.map(x=>x.textContent)), sets=P=>P.page.$$eval('.dpe tr.m .st b',e=>e.map(x=>+x.textContent)), days=P=>P.page.$$eval('.dpe .dc b',e=>e.map(x=>x.textContent));
const undo=async P=>{await P.page.click('.dpe [data-k=undo]');await P.page.waitForTimeout(30)};
const foc=P=>P.page.evaluate(()=>document.activeElement.dataset&&document.activeElement.dataset.k||document.activeElement.tagName);
const jobs=[];

/* ---------- the looks ---------- */
const VIEWS=['whole','row','muscle','picker','swap','deload','past','seven','empty','plain'];
for(const w of [1024,1280,1440,1920])jobs.push(async()=>{
  for(const [lang,th] of [['uk','dark'],['en','light']]){
    const P=await open({w,h:w===1024?768:w===1280?800:w===1440?900:1080,lang,th}), at=w+' '+lang+' '+th;
    for(const v of VIEWS){
      await P.page.evaluate(([v,en])=>{const m=M();({whole(){},row(){dpeOpen(null,document.querySelector('.dpe tr.m'))},muscle(){DPE.op=-1;dpeView1('desk.prog.all');dpeView1('desk.prog.pace');dpeMu('biceps')},picker(){dpePick('=biceps')},
        swap(){dpePickEnd();dpeSwap(document.querySelector('.dpe tr.m'))},deload(){dpePickEnd();dpeWeek(totalWeeks(m))},past(){dpeWeek(1)},seven(){dpeWeek(mesoWeek(m));while(m.days.length<7)planCopyDay(m,0,(en?'Copy of the day ':'Копія дня ')+m.days.length);dpeDraw()},
        empty(){planDropDay(m,6);DPE.d=planAddDay(m,en?'New':'Новий');dpeDraw()},plain(){m.plain=true;DPE.d=0;dpeDraw()}})[v]()},[v,lang==='en']);
      await P.page.waitForTimeout(60);
      const x=await P.page.evaluate(()=>{const e=document.documentElement,bad=[],R=n=>n.getBoundingClientRect(), q=s=>[...document.querySelectorAll('.dpe '+s)].filter(n=>n.getClientRects().length&&!n.closest('svg'));
        q('*').forEach(n=>{const own=[...n.childNodes].some(c=>c.nodeType===3&&c.textContent.trim());
          if(own&&parseFloat(getComputedStyle(n).fontSize)<13)bad.push('small: '+n.textContent.trim().slice(0,30));
          if(own&&n.clientWidth&&!n.querySelector('.k-info')&&n.scrollWidth>n.clientWidth+1)bad.push('cut: '+n.className+' '+n.textContent.trim().slice(0,30));
          if(own&&n.closest('.sf')){const a=R(n),b=R(n.closest('.sf'));if(a.right>b.right+1||a.left<b.left-1)bad.push('past its card: '+n.textContent.trim().slice(0,30))}});
        const S=q('.sf,.dpe .dc,.dpe .addd').concat(q('.top>*'),q('.ttl>*')).map(n=>[n,R(n)]);
        S.forEach(([a,p],i)=>S.slice(i+1).forEach(([b,r])=>{if(!a.closest('.top')&&!b.closest('.top')&&!a.contains(b)&&!b.contains(a)&&p.left<r.right-1&&r.left<p.right-1&&p.top<r.bottom-1&&r.top<p.bottom-1)bad.push('on each other: '+a.className+' / '+b.className)}));
        q('button,input,textarea,[role=button]:not(.k-info)').forEach(n=>{const r=R(n);if(r.height<(n.matches('.xn')?24:n.matches('.lk,.meta button')?32:36)||r.width<30)bad.push('small target: '+n.className+' '+(n.dataset.k||'')+' '+Math.round(r.width)+'x'+Math.round(r.height));
          if(!(n.getAttribute('aria-label')||n.textContent.trim()||n.closest('label')))bad.push('no name: '+n.dataset.k)});
        q('*').forEach(n=>{const r=R(n),c=getComputedStyle(n),b=parseFloat(c.borderTopLeftRadius);if(n.tagName!=='TD'&&r.width>2&&c.backgroundColor!=='rgba(0, 0, 0, 0)'&&(/%/.test(c.borderTopLeftRadius)?b>45:b>Math.min(r.width,r.height)*.45))bad.push('oval: '+n.tagName+' '+n.className+' '+Math.round(r.width)+'x'+Math.round(r.height)+' '+b)});
        const pg=e.scrollWidth-e.clientWidth;return{n:q('*').length,pg,bar:getComputedStyle(document.querySelector('.appbar')).display,bad:[...new Set(bad)].slice(0,5)}});
      await t(at+' '+v+': nothing sideways, cut, on each other, oval, too small to read or to click',async()=>ok(x.n>20&&x.pg<=0&&x.bar==='none'&&!x.bad.length,x));
      const con=await P.page.evaluate(()=>{const c=v=>{const m=v.match(/[\d.]+/g).map(Number),k=/^color\(srgb/.test(v)?255:1;return[m[0]*k,m[1]*k,m[2]*k,m[3]===undefined?1:m[3]]};
        const over=(a,b,k)=>[0,1,2].map(i=>a[i]*k+b[i]*(1-k)), lum=v=>{const l=v.map(x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*l[0]+.7152*l[1]+.0722*l[2]}, out=[], base=c(getComputedStyle(document.body).backgroundColor).slice(0,3);
        document.querySelectorAll('.dpe *').forEach(n=>{if(!n.getClientRects().length||n.closest('svg')||n.closest('[disabled]')||![...n.childNodes].some(x=>x.nodeType===3&&x.textContent.trim()))return;
          const up=[];for(let e=n;e&&e!==document.body;e=e.parentElement)up.unshift(e);
          const draw=(i,bg)=>{if(i===up.length)return[bg,bg];const s=getComputedStyle(up[i]),b=c(s.backgroundColor),g=over(b,bg,b[3]),o=+s.opacity;let r;if(i===up.length-1){const f=c(s.color);r=[over(f,g,f[3]),g]}else r=draw(i+1,g);return r.map(v=>over(v,bg,o))};
          const[f,g]=draw(0,base),a=lum(f),b=lum(g),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(k<4.5)out.push(k.toFixed(2)+' '+n.className+' '+n.textContent.trim().slice(0,24))});return[...new Set(out)].slice(0,6)});
      await t(at+' '+v+': every word can be read against what is under it',async()=>ok(!con.length,con));
      if(lang==='en')await t(at+' '+v+': no Ukrainian on the English page',async()=>{const s=await P.page.evaluate(()=>document.querySelector('.dpe').innerText.split('\n').concat([...document.querySelectorAll('.dpe [aria-label],.dpe [title],.dpe [placeholder]')].flatMap(e=>['aria-label','title','placeholder'].map(a=>e.getAttribute(a)||''))).filter(l=>/[а-яіїєґ]/i.test(l)));ok(!s.length,s.slice(0,4))});
    }
    await t(at+': no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
    await P.close();
  }
});

/* ---------- the top, and the numbers are the app's ---------- */
jobs.push(async()=>{
  const P=await open(), pg=P.page;
  await t('the head says the week and the reps to spare in plain words',async()=>{
    const s=()=>pg.$eval('.dpe .meta span',e=>e.innerText.trim());is(await s(),'Тиждень 4 з 4, запас 0 повторів');
    await pg.click('.dpe [data-k=w1]');const r=await pg.evaluate(()=>rirFor(M(),1));ok((await s()).startsWith('Тиждень 1 з 4, запас '+r+' повтор'),await s());
    await pg.click('.dpe [data-k=w5]');is(await s(),'Розвантаження, запас 5+ повторів');await pg.click('.dpe [data-k=w4]')});
  await t('a week behind is read, not written',async()=>{const was=await all(P);await pg.click('.dpe [data-k=w2]');
    ok(await pg.$$eval('.dpe .st button',b=>b.length>5&&b.every(x=>x.disabled)));await pg.focus('.dpe [data-k=x0]');await pg.keyboard.press('+');is(await all(P),was);await pg.click('.dpe [data-k=w4]')});
  await t('every muscle stands with the number of the phone’s chart, and «still needed» is what its advice says',async()=>{
    const r=await pg.evaluate(()=>{const m=M(),w=mesoWeek(m),pv=plannedWeeklyVol(m,w),pi=plannedIndirect(m,w),pd=plannedDirect(m,w),bad=[];let need=0;if(viewOf('desk.prog.all','n')!=='y')dpeView1('desk.prog.all');
      const rows=[...document.querySelectorAll('.dpe .vb')];
      rows.forEach(b=>{const k=b.dataset.k.slice(2),s=b.querySelector('em').textContent,n=Math.round((pv[k]||0)*10)/10,a=vcAdvice(k,n,Math.round((pi[k]||0)*10)/10,undefined,m,pd[k]);
        if(n&&!s.startsWith(fmtNum(n)))bad.push([k,s,n]);const q=s.match(/ще ([\d,]+)$/);if(q){need++;if(!a.includes(q[1]))bad.push([k,s,a])}
        const z=volZone(k,pv[k]||0,pi[k]||0);if((z==='prod')!==/^[\d,]+ сет/.test(s)&&!/залегкі|форму/.test(s))bad.push([k,s,z])});
      const chart=Object.keys(MUS).filter(k=>pv[k]);return{bad,need,lost:chart.filter(k=>!rows.some(b=>b.dataset.k==='mu'+k)),n:rows.length}});
    ok(!r.bad.length&&!r.lost.length&&r.need>1&&r.n>10,r)});
  await t('a muscle opens its advice, its limits and the way to change them',async()=>{
    await pg.click('.dpe [data-k=mubiceps]');const x=await pg.$eval('.dpe .vd',e=>e.innerText);ok(/MEV[\s\S]*MAV[\s\S]*MRV/.test(x),x);
    await pg.click('.dpe [data-k=mlbiceps]');await pg.waitForSelector('#vl_mev');await pg.keyboard.press('Escape');await pg.waitForSelector('#scrim',{state:'detached'})});
  await t('the pace is the app’s forecast',async()=>{await pg.click('.dpe [data-k=pace]');const r=await pg.evaluate(()=>[mesoForecast(M()).length,document.querySelectorAll('.dpe .fc span').length/3]);is(r[0],r[1])});
  await t('what was opened stays open after a reload, and so does the chosen day',async()=>{
    await pg.click('.dpe [data-k=d1]');await pg.waitForTimeout(100);await pg.reload();await pg.waitForTimeout(700);
    is(await pg.evaluate(()=>{const m=ST.mesos.find(m=>m.active);NAV=[{screen:'mesoEdit',params:{id:m.id}}];TAB='train';render();return[DPE.d,viewOf('desk.prog.all','n'),viewOf('desk.prog.pace','n')]}),[1,'y','y'])});
  await t('the way back says where it leads',async()=>{const r=await pg.evaluate(()=>{const m=ST.mesos.find(m=>m.active),s=()=>document.querySelector('.dpe [data-k=back]').innerText.trim(),o=[];NAV=[{screen:'plans'},{screen:'mesoEdit',params:{id:m.id}}];render();o.push(s());document.querySelector('.dpe [data-k=back]').click();o.push(NAV.map(n=>n.screen).join());NAV=[{screen:'mesoEdit',params:{id:m.id}}];render();o.push(s());return o});is(r,['Мої програми','plans','Назад'])});
  await t('no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));await P.close();
});

/* ---------- the mouse ---------- */
jobs.push(async()=>{
  const P=await open(), pg=P.page, was=await all(P), n0=await names(P), s0=await sets(P), d0=await days(P);
  const back=async n=>{await undo(P);is(await all(P)===was,true,n+': everything is as it was;')};
  await t('a set more: from this week on, and back',async()=>{await pg.click('.dpe [data-k=m0]');is((await sets(P))[0],s0[0]-1);is((await days(P)).length,3);await back('sets')});
  await t('a row dragged within the day',async()=>{await pg.dragAndDrop('.dpe tr.m[data-x="0"] .xn','.dpe tr.m[data-x="2"]',{targetPosition:{x:200,y:50}});is((await names(P)).slice(0,3),[n0[1],n0[2],n0[0]]);await back('drag')});
  await t('a row dragged onto another day goes there whole, and Undo brings it back to its place',async()=>{const b=await plan(P);
    await pg.dragAndDrop('.dpe tr.m[data-x="1"] .xn','.dpe .dc[data-d="1"]');const a=await plan(P);is(a[1],b[1]+', Barbell Row 6');is((await names(P)).length,4);ok(/Lower/.test(await pg.$eval('#island',e=>e.innerText)));await back('to a day')});
  await t('a day dragged: the logged workouts go with their day, there and back',async()=>{
    const ix=()=>pg.evaluate(()=>ST.sessions.filter(s=>s.mesoId===M().id).map(s=>s.dayIdx)), i0=await ix();ok(i0.includes(2)&&i0.includes(0),i0);
    await pg.dragAndDrop('.dpe .dc[data-d="2"]','.dpe .dc[data-d="0"]');is(await days(P),[d0[2],d0[0],d0[1]]);is(await ix(),i0.map(x=>[1,2,0][x]));is(await pg.$eval('.dpe .dc.sel b',e=>e.textContent),d0[0],'the chosen day stays chosen');await back('day')});
  await t('an exercise removed is back from the message itself',async()=>{await pg.click('.dpe [data-k=x2]');await pg.click('.dpe [data-k=del2]');is((await names(P)).length,4);await pg.click('#island .iact');await pg.waitForTimeout(50);is(await all(P),was)});
  await t('a day deleted, with its workouts’ place in the program, is back',async()=>{await pg.click('.dpe .dc[data-d="1"]');await pg.click('.dpe [data-k=dacts]');await pg.click('.dsp-menu .bad');is(await days(P),[d0[0],d0[2]]);
    ok((await pg.evaluate(()=>ST.sessions.map(s=>s.dayIdx))).includes(-1));await back('day deleted');is(await days(P),d0);await pg.click('.dpe .dc[data-d="0"]')});
  await t('a day copied, a day renamed, the program renamed, and all three taken back',async()=>{
    await pg.click('.dpe [data-k=dacts]');await pg.click('.dsp-menu button:nth-of-type(2)');is(await days(P),d0.concat(d0[0]+' (копія)'));
    await pg.click('.dpe [data-k=nmday]');await pg.keyboard.type('Верх сили');await pg.keyboard.press('Enter');await pg.waitForTimeout(50);is((await days(P))[3],'Верх сили');
    await pg.click('.dpe [data-k=nmplan]');await pg.keyboard.type('Моя');await pg.click('.dpe [data-k=d0]');await pg.waitForTimeout(80);is(await pg.$eval('.dpe h1',e=>e.innerText.trim()),'Моя');is(await pg.$eval('.dpe .dc.sel',e=>e.dataset.d),'0','the click that ended the typing did its own work;');
    await pg.click('.dpe [data-k=nmplan]');await pg.keyboard.type('Ні');await pg.keyboard.press('Escape');await pg.waitForTimeout(50);is(await pg.$eval('.dpe h1',e=>e.innerText.trim()),'Моя');
    await undo(P);await undo(P);await back('three')});
  await t('reps never cross, rest is read as people write it, a wrong word changes nothing',async()=>{
    const row=i=>pg.$eval('.dpe tr.m[data-x="0"] td:nth-child('+i+')',e=>e.textContent), put=async(k,v)=>{await pg.click('.dpe [data-k='+k+']');await pg.keyboard.type(v);await pg.keyboard.press('Tab');await pg.waitForTimeout(40)};
    await pg.click('.dpe [data-k=x0]');await put('flo0','14');is(await row(4),'14');is(await foc(P),'fhi0','Tab goes on;');await put('fhi0','9');is(await row(4),'9');await put('frest0','1:45');is(await row(5),'1:45');await put('frest0','90');is(await row(5),'1:30');await put('frest0','3');is(await row(5),'3:00');
    const a=await all(P);await put('frest0','абв');is(await pg.inputValue('.dpe [data-k=frest0]'),'3:00');is(await all(P),a);for(let i=0;i<5;i++)await undo(P);is(await all(P),was)});
  await t('a number typed and then a click elsewhere: both are done',async()=>{await pg.click('.dpe [data-k=x0]');await pg.click('.dpe [data-k=flo0]');await pg.keyboard.type('6');await pg.click('.dpe [data-k=p1]');await pg.waitForTimeout(60);
    is([await pg.$eval('.dpe tr.m[data-x="0"] td:nth-child(4)',e=>e.textContent),(await sets(P))[1]],['6–12',s0[1]+1]);await undo(P);await back('two')});
  await t('a note is kept as it is typed, and is one step',async()=>{await pg.click('.dpe [data-k=x0]');await pg.click('.dpe [data-k=fnote0]');await pg.keyboard.type('Сидіння 4');
    is(await pg.evaluate(()=>JSON.parse(localStorage.getItem('overhuman.v1')).mesos.find(m=>m.active).days[0].slots[0].note),'Сидіння 4');await pg.click('.dpe h1',{position:{x:2,y:2}}).catch(()=>{});await pg.keyboard.press('Escape');await pg.evaluate(()=>{document.activeElement.blur();DPE.ren='';dpeDraw()});await back('note');await pg.evaluate(()=>{DPE.op=-1;dpeDraw()})});
  await t('the picker: what the week lacks, the search, adding, the full search, the swap',async()=>{
    await pg.click('.dpe [data-k=mpbiceps]');is(await foc(P),'q');is(await pg.$eval('.dpe .chips [aria-pressed=true]',e=>e.textContent),'Біцепс');
    const pr=await pg.$eval('#dpelist .pr:not(:has(small:first-child:empty)) small',e=>e.textContent), v=await pg.evaluate(()=>plannedWeeklyVol(M(),4).biceps);
    const id=await pg.$eval('#dpelist .pr',e=>e.dataset.e);await pg.click('#dpelist .pr');await pg.waitForTimeout(40);const v2=await pg.evaluate(()=>plannedWeeklyVol(M(),4).biceps);is(pr,'Біцепс '+v+' → '+v2,'what the row promises is what the week gets;');
    is(await pg.evaluate(()=>M().days[0].slots.at(-1).exId),id);ok(await pg.$('#dpelist'),'the picker stays for the next one');
    await pg.fill('#dpeq','молот');ok(/молот/i.test(await pg.$eval('#dpelist .pr b',e=>e.textContent)));await pg.keyboard.press('Escape');await pg.keyboard.press('Escape');is(await pg.$('#dpelist'),null);await back('add');
    await pg.click('.dpe [data-k=x0]');await pg.click('.dpe [data-k=sw0]');is(await pg.$eval('.dpe .chips [aria-pressed=true]',e=>e.textContent),'Схожі');
    const st=await pg.evaluate(()=>{const d=M().days[0],s=d.slots[0];return swapCandidates(s.exId,{taken:d.slots.map(x=>x.exId),lo:s.repLow,hi:s.repHigh}).map(x=>x.id)}), li=await pg.$$eval('#dpelist .pr',e=>e.map(x=>x.dataset.e));is(li,st,'the app’s own stand-ins;');
    await pg.click('#dpelist .pr');await pg.waitForTimeout(40);is([await pg.evaluate(()=>M().days[0].slots[0].exId),(await sets(P))[0]],[li[0],s0[0]]);await back('swap');
    await pg.click('.dpe [data-k=add]');await pg.click('.dpe [data-k=full]');await pg.waitForSelector('#sq');await pg.fill('#sq','присід');await pg.waitForTimeout(300);await pg.click('#slocal .exrow');await pg.waitForSelector('.dpe');is((await names(P)).length,6);await pg.click('.dpe [data-k=pdone]');await back('full')});
  await t('the row’s menu does what dragging does',async()=>{
    const pick=async(k,tx)=>{await pg.click('.dpe [data-k='+k+']');await pg.click('.dsp-menu button:has-text("'+tx+'")');await pg.waitForTimeout(30)};
    await pick('xm0','нижче');is((await names(P)).slice(0,2),[n0[1],n0[0]]);await back('menu down');await pick('xm1','Перенести в «Upper Light»');is((await names(P)).length,4);is((await plan(P))[2].endsWith('Barbell Row 6'),true);await back('menu to a day');
    await pg.click('.dpe .dc[data-d="0"]',{button:'right'});await pg.click('.dsp-menu button:has-text("пізніше")');is(await days(P),[d0[1],d0[0],d0[2]]);await back('menu day')});
  await t('seven days and no more; an empty day says how to begin',async()=>{for(let i=0;i<4;i++){await pg.click('.dpe .addd');await pg.click('.dpe [data-k=pdone]')}is([(await days(P)).length,await pg.$$eval('.dpe .addd',e=>e.length)],[7,0]);ok(await pg.$('.dpe .emp [data-k=add]'));for(let i=0;i<3;i++)await undo(P);await back('days')});
  await t('the program’s menu keeps what the phone offers',async()=>{await pg.click('.dpe [data-k=acts]');const l=await pg.$$eval('.dsp-menu button',b=>b.map(x=>x.innerText.trim()));is(l,['Перейменувати','Пріоритет','Як ведеться','Клавіатура','Видалити програму']);
    await pg.click('.dsp-menu .bad');await pg.waitForSelector('#scrim');await pg.keyboard.press('Escape');await pg.waitForSelector('#scrim',{state:'detached'});is(await all(P),was,'deleting asks first;')});
  await t('no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));await P.close();
});

/* ---------- the keys ---------- */
jobs.push(async()=>{
  const P=await open({lang:'en'}), pg=P.page, was=await all(P), n0=await names(P), s0=await sets(P), d0=await days(P), k=async x=>{await pg.keyboard.press(x);await pg.waitForTimeout(25)}, z=()=>k(MOD+'+z');
  await t('arrows choose an exercise, + and − change its sets, the keys stay on it',async()=>{await k('ArrowDown');await k('ArrowDown');is(await foc(P),'x1');await k('-');await k('-');is((await sets(P))[1],s0[1]-2);is(await foc(P),'x1');await k('+');is((await sets(P))[1],s0[1]-1);await z();await z();await z();is(await all(P),was)});
  await t('Alt and arrows move it within the day and to another day, and back',async()=>{await pg.focus('.dpe [data-k=x1]');await k('Alt+ArrowUp');is((await names(P)).slice(0,2),[n0[1],n0[0]]);is(await foc(P),'x0');await z();is(await all(P),was);
    await pg.focus('.dpe [data-k=x1]');await k('Alt+ArrowRight');is((await names(P)).length,4);is(await foc(P),'x1');await z();is(await all(P),was);await pg.focus('.dpe [data-k=x0]');await k('Alt+ArrowLeft');await k('Alt+ArrowUp');is(await all(P),was,'nowhere to go;')});
  await t('a day card is moved, chosen and walked with the keys',async()=>{await pg.focus('.dpe [data-k=d0]');await k('Alt+ArrowRight');is(await days(P),[d0[1],d0[0],d0[2]]);is(await foc(P),'d1');await z();is(await all(P),was);await pg.focus('.dpe [data-k=d0]');await k('ArrowRight');is(await foc(P),'d1');await k('Enter');is(await pg.$eval('.dpe .sel',e=>e.dataset.d),'1');await k('1');is(await pg.$eval('.dpe .sel',e=>e.dataset.d),'0')});
  await t('Enter opens the row, Escape closes it, Delete removes and Undo brings back, redo removes again',async()=>{await pg.focus('.dpe [data-k=x2]');await k('Enter');ok(await pg.$('.dpe [data-k=flo2]'));await k('Escape');is([await pg.$('.dpe [data-k=flo2]'),await foc(P)],[null,'x2']);
    await k('Delete');is((await names(P)).length,4);is(await foc(P),'x2');await z();is(await all(P),was);await k(MOD+'+Shift+z');is((await names(P)).length,4);await z();is(await all(P),was)});
  await t('A opens the picker, Enter adds the first found, Escape twice closes; also on a Ukrainian keyboard',async()=>{await pg.evaluate(()=>document.activeElement.blur());await pg.evaluate(()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ф',code:'KeyA',bubbles:true,cancelable:true})));is(await foc(P),'q');
    await pg.keyboard.type('hammer curl');await k('Enter');is((await names(P)).length,6);await k('Escape');await k('Escape');is(await pg.$('#dpelist'),null);await z();is(await all(P),was)});
  await t('letters and digits typed into a field stay there',async()=>{await pg.focus('.dpe [data-k=x0]');await k('Enter');await pg.focus('.dpe [data-k=fnote0]');await pg.keyboard.type('a 2 + ?');is([await pg.inputValue('.dpe [data-k=fnote0]'),await pg.$('#dpelist'),(await sets(P))[0]],['a 2 + ?',null,s0[0]]);await k('Escape');await z();is(await all(P),was)});
  await t('in English every menu, message and name read out is in English',async()=>{const no=async w=>{const x=await pg.evaluate(()=>[...document.querySelectorAll('.dsp-menu,#island,.dpe')].map(e=>e.innerText+' '+[...e.querySelectorAll('[aria-label]')].map(n=>n.getAttribute('aria-label')).join(' ')+(e.getAttribute('aria-label')||'')).join(' '));ok(!/[а-яіїєґ]/i.test(x),w+': '+(x.match(/.{0,40}[а-яіїєґ]+.{0,30}/i)||[''])[0])};
    await pg.click('.dpe [data-k=xm0]');await no('row menu');await pg.click('.dsp-menu button:has-text("Move to")');await no('moved');await z();await pg.click('.dpe [data-k=dacts]');await no('day menu');await pg.click('.dsp-menu .bad');await no('day deleted');await z();
    await pg.focus('.dpe [data-k=x0]');await k('Delete');await no('removed');await z();await pg.click('.dpe [data-k=add]');await pg.click('#dpelist .pr');await no('added');await z();await pg.click('.dpe [data-k=pdone]');is(await all(P),was)});
  await t('a message shows whole beside its Undo',async()=>{await pg.focus('.dpe [data-k=x0]');await k('Delete');await pg.waitForTimeout(300);const x=await pg.$$eval('#island .itext *',e=>e.map(n=>[n.textContent,n.scrollWidth-n.clientWidth]));ok(x.length===2&&x.every(v=>v[1]<=1),x);await z()});
  await t('? lists the keys; the menu opens and closes from the keyboard and gives the focus back',async()=>{await k('?');ok(/Undo|undo/.test(await pg.$eval('#scrim .dpe-keys',e=>e.innerText)));await k('Escape');await pg.waitForSelector('#scrim',{state:'detached'});
    await pg.focus('.dpe [data-k=xm0]');await k('Enter');ok(await pg.$('.dsp-menu'));await k('ArrowDown');await k('Escape');is([await pg.$('.dsp-menu'),await foc(P)],[null,'xm0'])});
  await t('no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));await P.close();
});

/* ---------- nothing is lost ---------- */
jobs.push(async()=>{
  const P=await open(), pg=P.page;
  await t('without the network a change is kept here, said so, and there after a reload',async()=>{await pg.context().setOffline(true);await pg.evaluate(()=>window.dispatchEvent(new Event('offline')));await pg.click('.dpe [data-k=m0]');is(await pg.$eval('.dpe .saved',e=>e.innerText.trim()),'Збережено на цьому комп’ютері');
    const a=await all(P);await pg.context().setOffline(false);await pg.reload();await pg.waitForTimeout(600);is(await all(P),a)});
  const go=()=>pg.evaluate(()=>{window.M=()=>ST.mesos.find(m=>m.active);NAV=[{screen:'mesoEdit',params:{id:M().id}}];TAB='train';render()});
  await t('a number still being typed when the page is closed is kept',async()=>{await go();await pg.click('.dpe [data-k=x0]');await pg.click('.dpe [data-k=flo0]');await pg.keyboard.type('5');await pg.reload();await pg.waitForTimeout(600);is(await pg.evaluate(()=>ST.mesos.find(m=>m.active).days[0].slots[0].repLow),5)});
  await t('a storage that refuses is said in red, and the next save that works clears it',async()=>{await go();await pg.evaluate(()=>{window.__s=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new Error('full')}});await pg.click('.dpe [data-k=m0]');await pg.waitForTimeout(60);ok(/Не збережено/.test(await pg.$eval('.dpe .saved.bad',e=>e.innerText)));
    await pg.evaluate(()=>{Storage.prototype.setItem=window.__s});await pg.click('.dpe [data-k=p0]');await pg.waitForTimeout(60);is(await pg.$('.dpe .saved.bad'),null)});
  await t('changed since by something else: Undo says so and touches nothing',async()=>{await pg.click('.dpe [data-k=m1]');await pg.evaluate(()=>{setPlannedFrom(M(),1,0,4,2)});const a=await all(P);await undo(P);is(await all(P),a);ok(/змінено/.test(await pg.$eval('#island',e=>e.innerText)));ok(await pg.$eval('.dpe [data-k=undo]',b=>b.disabled))});
  await t('a warm-up has minutes and no sets, a hold has seconds',async()=>{const r=await pg.evaluate(()=>{const D=allEx().find(e=>exTrack(e)==='dur'),H=allEx().find(e=>exTrack(e)==='time');planAddSlot(M(),0,D.id);planAddSlot(M(),0,H.id);dpeDraw();return M().days[0].slots.length});
    is(await pg.$$eval('.dpe tr.m[data-x="'+(r-2)+'"] .st',e=>e.length),0);await pg.click('.dpe [data-k=x'+(r-2)+']');await pg.click('.dpe [data-k=fsec'+(r-2)+']');await pg.keyboard.type('12');await pg.keyboard.press('Enter');await pg.waitForTimeout(40);
    await pg.click('.dpe [data-k=x'+(r-1)+']');await pg.click('.dpe [data-k=fsec'+(r-1)+']');await pg.keyboard.type('50');await pg.keyboard.press('Enter');await pg.waitForTimeout(40);is(await pg.evaluate(()=>M().days[0].slots.slice(-2).map(s=>s.sec)),[720,50])});
  await t('the phone, and a window under 1024 px, keep the editor they had',async()=>{for(const w of [390,1023]){await pg.setViewportSize({width:w,height:844});await pg.waitForTimeout(120);is(await pg.evaluate(()=>[!!document.querySelector('.dpe'),!!document.querySelector('#peday0'),!!document.querySelector('.vchart'),document.querySelectorAll('.pesetn').length>5]),[false,true,true,true],String(w))}
    await pg.setViewportSize({width:1024,height:800});await pg.waitForTimeout(120);ok(await pg.$('.dpe'))});
  await t('no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));await P.close();
});

(async()=>{
  const probe=await boot({lang:'en'});if(!probe){console.log('SKIP: no browser');process.exit(1)}await probe.close();
  const only=process.argv[2]; const Q=only?[jobs[+only]]:jobs.slice(); await Promise.all([0,1,2,3].map(async()=>{while(Q.length)await Q.shift()()}));
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL crash',e.stack);process.exit(1)});
