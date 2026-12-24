/* OVERHUMAN — the workout on a computer (ui/desk-log.js, body.dk-work in index.html)

   Ivan, 24 Dec: «Тренування: бокова колонка (відпочинок, минулі рази, вправи)
   лишається на екрані під час гортання. Клавіші не спрацьовують, коли людина
   пише нотатку», «має бути видно «Болить»: в один-два кліки з картки вправи»,
   «Керування з клавіатури й видимий фокус», «телефон не змінюється».

   Checked at 1024, 1280, 1440 and 1920, dark and light, Ukrainian and English;
   the whole workout is logged with real key presses only. The numbers asserted
   are the ones typed here, never read off what the code returned.

     node test/desk-log.test.js */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const ok=(c,m)=>{if(!c)throw new Error(m||'not ok')};
const t=async(n,f)=>{try{await f();pass++;console.log('  ok  '+n)}catch(e){fail++;console.log('  FAIL '+n+'\n       '+String(e&&e.message||e).split('\n')[0])}};
const START="ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,2,4);NAV=[{screen:'log',params:{}}];render();scrollTo(0,0)";
const open=async(o)=>{const P=await boot({lang:o.lang||'uk',seed:'lifter',clock:'2026-12-21T17:30:00',page:Object.assign({viewport:{width:o.w,height:o.h||900},colorScheme:o.th||'dark',reducedMotion:'reduce'},o.page||{})});
  await P.page.evaluate(([th,c])=>{ST.settings.theme=th;applyTheme();(0,eval)('(function(){'+c+'})()')},[o.th||'dark',START]);await P.page.waitForTimeout(200);return P};
const focusId=pg=>pg.evaluate(()=>document.activeElement&&document.activeElement.id);

const WIDE=[[1024,768],[1280,800],[1440,900],[1920,1080]];
const jobs=[];

for(const [w,h] of WIDE)for(const [lang,th] of [['uk','dark'],['en','light']])jobs.push(async()=>{
  const P=await open({w,h,lang,th}), pg=P.page, at=w+' '+lang+' '+th;
  const box=()=>pg.evaluate(()=>{const s=document.getElementById('dkside'),r=s.getBoundingClientRect(),v=[...document.querySelectorAll('#view .setrow')].map(e=>e.getBoundingClientRect().right);
    return{l:r.left,r:r.right,t:r.top,b:r.bottom,sets:Math.max(...v),bar:document.querySelector('.appbar').getBoundingClientRect().bottom,W:document.documentElement.clientWidth,H:innerHeight}});
  await t(at+': the column stands beside the sets, under the header, inside the window',async()=>{
    const b=await box();ok(b.sets<=b.l-12&&b.t>=b.bar-1&&b.r<=b.W&&b.b<=b.H+1,JSON.stringify(b))});
  await t(at+': it stays where it is while the sets scroll',async()=>{
    const a=await box();await pg.evaluate(()=>scrollTo(0,900));await pg.waitForTimeout(100);const y=await pg.evaluate(()=>scrollY), b=await box();
    await pg.evaluate(()=>scrollTo(0,0));ok(y>300&&a.t===b.t&&a.l===b.l,y+' '+a.t+' '+b.t)});
  await t(at+': nothing scrolls sideways and no text of the column is cut',async()=>{
    const r=await pg.evaluate(()=>{const e=document.documentElement;return{x:e.scrollWidth-e.clientWidth,cut:[...document.querySelectorAll('#dkside *')].filter(n=>n.scrollWidth>n.clientWidth+1&&n.clientWidth>0&&getComputedStyle(n).display!=='inline').map(n=>n.className+':'+n.textContent.slice(0,30))}});
    ok(r.x<=0&&!r.cut.length,JSON.stringify(r))});
  await t(at+': a rest starting and ending moves nothing, and the header keeps its title',async()=>{
    const m=()=>pg.evaluate(()=>({tops:[...document.querySelectorAll('#dkside>*,.exblock')].map(e=>Math.round(e.getBoundingClientRect().top*10)/10).join(),title:document.getElementById('barTitle').offsetHeight>0,v:document.getElementById('dkrest_v').textContent,dis:document.querySelector('.dkkeys button').disabled}));
    const a=await m();await pg.evaluate(()=>startRest(90,0));const b=await m();await pg.evaluate(()=>skipRest());const c=await m();
    ok(a.tops===b.tops&&b.tops===c.tops,'moved');ok(b.title,'the title went');ok(/^1:(30|29)$/.test(b.v)&&!b.dis,'rest says '+b.v);ok(a.dis&&c.dis,'the keys of a rest that is not running answer')});
  await t(at+': the sidebar is the height of the window, with a set field in use too',async()=>{
    await pg.focus('#sr_0_0');await pg.waitForTimeout(80);
    const r=await pg.evaluate(()=>{const b=document.getElementById('tabbar').getBoundingClientRect(),k=document.getElementById('kpad');return{t:b.top,h:b.height,H:innerHeight,pad:k?k.offsetHeight:0}});
    ok(r.t===0&&Math.abs(r.h-r.H)<=1&&r.pad===0,JSON.stringify(r))});
  await t(at+': the field in use has a visible ring',async()=>{
    const r=await pg.evaluate(()=>{const f=document.getElementById('sr_0_1'),k=e=>{const c=getComputedStyle(e);return c.outlineStyle+c.outlineWidth+c.borderColor+c.boxShadow};return[k(document.activeElement),k(f)]});ok(r[0]!==r[1],r[0])});
  await t(at+': no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
  await P.close();
});

jobs.push(async()=>{
  const P=await open({w:1440}), pg=P.page, K=pg.keyboard;
  const set=(e,s)=>pg.evaluate(([e,s])=>{const x=ST.draft.entries[e].sets[s];return{w:x.w,reps:x.reps,done:!!x.done}},[e,s]);
  await t('keyboard: Tab reaches the first set, typing and Enter save it and the focus is on the next',async()=>{
    let n=0;await pg.evaluate(()=>{document.activeElement.blur()});
    const first=await pg.evaluate(()=>{const b=[...document.querySelectorAll('#view .setrow input')][0];return b.id});
    while(await focusId(pg)!==first&&n++<60)await K.press('Tab');
    ok(await focusId(pg)===first,'not reached in 60 Tabs');
    const [,e,s]=/_(\d+)_(\d+)/.exec(first).map(Number);
    await K.type('42,5');await K.press('Tab');await K.type('9');await K.press('Enter');await pg.waitForTimeout(80);
    const x=await set(e,s);ok(x.done&&x.w===42.5&&x.reps===9,JSON.stringify(x));
    ok(await focusId(pg)==='sw_'+e+'_'+(s+1),'focus on '+await focusId(pg));
  });
  await t('keyboard: ↑ and ↓ change the weight by its step, 2.5',async()=>{
    await K.type('50');await K.press('ArrowUp');await K.press('ArrowUp');await K.press('ArrowDown');
    ok(await pg.evaluate(()=>document.activeElement.value)==='52,5',await pg.evaluate(()=>document.activeElement.value))});
  await t('keyboard: Enter on a set already saved never takes it back',async()=>{
    const id=await pg.evaluate(()=>[...document.querySelectorAll('#view .setrow.done input')][0].id);
    await pg.focus('#'+id);await K.press('Enter');await pg.waitForTimeout(60);
    ok(await pg.evaluate(id=>document.getElementById(id).closest('.setrow').classList.contains('done'),id),'the set was unticked')});
  await t('keyboard: ticking with the ✓ button keeps the place, Tab goes on from it',async()=>{
    await pg.evaluate(()=>{const r=document.querySelector('.setrow:not(.done)');r.querySelectorAll('input')[0].focus()});
    await K.type('40');await K.press('Tab');await K.type('8');await K.press('Tab');await K.press('Tab');
    ok(await pg.evaluate(()=>document.activeElement.classList.contains('ck')),'not on ✓');
    const w=await pg.evaluate(()=>document.activeElement.getAttribute('onclick'));
    await K.press('Enter');await pg.waitForTimeout(80);
    ok(await pg.evaluate(()=>document.activeElement.getAttribute('onclick'))===w,'the focus went to '+await pg.evaluate(()=>document.activeElement.tagName))});
  await t('keyboard: a note types freely, nothing in the workout moves',async()=>{
    const snap=()=>pg.evaluate(()=>JSON.stringify(ST.draft.entries.map(e=>e.sets)));const a=await snap();
    await pg.evaluate(()=>document.querySelector('.exchips [onclick^="editNote("]').focus());await K.press('Enter');await pg.waitForTimeout(150);
    const f=await pg.$('#scrim textarea, #scrim input, #view textarea');ok(f,'no note field');await f.focus();
    await K.type('75 на 10');await K.press('ArrowUp');await K.press('ArrowDown');await K.press('Enter');await K.type('легко');
    ok(await snap()===a,'the sets changed');ok(/75 на 10/.test(await f.evaluate(e=>e.value))&&/легко/.test(await f.evaluate(e=>e.value)),'the note lost text');
    await K.press('Escape');await pg.waitForTimeout(150);ok(await pg.evaluate(()=>!document.getElementById('scrim')),'Escape left it open')});
  await t('«Болить» is on every movement\'s card once, and one press opens it',async()=>{
    const n=await pg.evaluate(()=>[...document.querySelectorAll('.exblock')].map((e,i)=>[ST.draft.entries[i]&&ST.draft.entries[i].wc?-1:0,[...e.querySelectorAll('.exchips button')].filter(b=>/^Болить$/.test(b.textContent.trim())&&b.offsetHeight>=40).length]).filter(x=>x[0]===0).map(x=>x[1]));
    ok(n.length>0&&n.every(x=>x===1),JSON.stringify(n));
    await pg.click('.exblock [onclick^="go(\'hurt\'"]');await pg.waitForTimeout(200);
    ok(await pg.evaluate(()=>!document.querySelector('.exblock')&&!document.getElementById('dkside')),'the screen did not open');
    await pg.evaluate(()=>back());await pg.waitForTimeout(250);ok(await pg.evaluate(()=>!!document.getElementById('dkside')),'the column did not come back');
    await pg.click('.exblock [onclick^="editRest("]');await pg.waitForTimeout(150);
    ok(await pg.evaluate(()=>document.getElementById('dkside').inert),'the column behind the dialog still answers');await K.press('Escape');await pg.waitForTimeout(150)});
  await t('the list goes to the movement; Alt+↓ moves it, with the focus on it',async()=>{
    const ids=()=>pg.evaluate(()=>ST.draft.entries.filter(e=>!e.wc).map(e=>e.exId));const a=await ids();
    await pg.click('.dkex:nth-child(2)');await pg.waitForTimeout(80);
    ok(await pg.evaluate(()=>document.querySelector('.dkex:nth-child(2)').getAttribute('aria-current')==='true'&&/^s[wr]_/.test(document.activeElement.id)),'not on its set');
    await pg.focus('.dkex:nth-child(1)');await K.press('Alt+ArrowDown');await pg.waitForTimeout(80);
    const b=await ids();ok(b[0]===a[1]&&b[1]===a[0],a+' → '+b);
    ok(await pg.evaluate(()=>document.activeElement===document.querySelector('.dkex:nth-child(2)')),'the focus did not go with it')});
  await t('the whole workout is logged with Enter alone, then Finish is reached with Tab',async()=>{
    await pg.evaluate(()=>{const r=document.querySelector('#view .setrow:not(.done) input');r.focus()});
    const left=()=>pg.evaluate(()=>ST.draft.entries.reduce((a,e)=>a+e.sets.filter(s=>!s.done).length,0));
    let n=await left(), guard=0;ok(n>5,'only '+n+' sets to do');
    while(n&&guard++<80){
      await K.press('Enter');await pg.waitForTimeout(40);
      if(await pg.evaluate(()=>!!document.getElementById('scrim'))){await K.press('Tab');
        while(!await pg.evaluate(()=>/^wPick/.test(document.activeElement.getAttribute('onclick')||''))&&guard++<80)await K.press('Tab');
        await K.press('Enter');await pg.waitForTimeout(200)}
      else if(await pg.evaluate(()=>document.activeElement.value==='')){const was=await left();if(was===n)await K.type('10')}
      n=await left()}
    ok(n===0,n+' sets left, focus '+await focusId(pg));
    let k=0;while(!await pg.evaluate(()=>document.activeElement.getAttribute('onclick')==='finishPrompt()')&&k++<120)await K.press('Tab');
    await K.press('Enter');await pg.waitForTimeout(200);
    ok(await pg.evaluate(()=>!!document.getElementById('scrim')||SCREEN==='finish'),'Finish did nothing')});
  await t('keyboard: no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
  await P.close();
});

jobs.push(async()=>{
  const P=await open({w:1440}), pg=P.page;
  await t('last times: newest first, four at most, only finished working sets, today\'s not among them',async()=>{
    const r=await pg.evaluate(()=>{const id=ST.draft.entries.find(e=>!e.wc).exId;
      const mine=ST.sessions.filter(s=>s.id!==ST.draft.id&&s.entries.some(e=>e.exId===id&&e.sets.some(x=>x.done&&!x.warm&&(+x.reps>0||+x.sec>0||+x.km>0)&&!x.odd))).map(s=>s.date).sort().reverse().slice(0,4);
      return{n:mine.length,want:mine.map(d=>+d.slice(8)),got:[...document.querySelectorAll('.dkpast dt')].map(e=>parseInt(e.textContent,10))}});
    ok(r.n>0&&JSON.stringify(r.want)===JSON.stringify(r.got),JSON.stringify(r))});
  await t('leaving the workout takes the column away; a narrowed window too, and it comes back',async()=>{
    await pg.setViewportSize({width:900,height:900});await pg.waitForTimeout(150);ok(await pg.evaluate(()=>!document.getElementById('dkside')&&!document.body.classList.contains('dk-work')),'at 900');
    await pg.setViewportSize({width:1440,height:900});await pg.waitForTimeout(150);ok(await pg.evaluate(()=>!!document.getElementById('dkside')),'not back');
    await pg.evaluate(()=>minimizeLog());await pg.waitForTimeout(200);ok(await pg.evaluate(()=>!document.getElementById('dkside')&&!document.body.classList.contains('dk-work')),'still there on the tab')});
  await P.close();
});

for(const [w,h] of [[320,568],[390,844]])for(const th of ['dark','light'])jobs.push(async()=>{
  const P=await open({w,h,th,page:{isMobile:true,hasTouch:true}}), pg=P.page, at='phone '+w+' '+th;
  await t(at+': no column, and every element drawn the same with the desktop block off',async()=>{
    const s=await pg.evaluate(()=>({a:!!document.getElementById('dkside'),d:document.body.classList.contains('dk-work')}));
    ok(!s.a&&!s.d,JSON.stringify(s));
    /* Both readings in one go, nothing can load or tick between them. Two pictures a moment apart differed on a slow
       machine while the screen was still settling (CI, 24 Dec). Every property of every element, ::before and ::after,
       and its place: finer than a picture. */
    const d=await pg.evaluate(()=>{const els=[...document.querySelectorAll('body, body *')], S=document.getElementById('desktop');
      const one=c=>{let s='';for(let i=0;i<c.length;i++)s+=c[i]+':'+c.getPropertyValue(c[i])+';';return s};
      const snap=()=>els.map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].join()+';'+one(getComputedStyle(e))+one(getComputedStyle(e,'::before'))+one(getComputedStyle(e,'::after'))});
      if(!(S.sheet&&S.sheet.cssRules.length>3))return 'no desktop rules to switch off';
      const on=snap();S.disabled=true;const off=snap();S.disabled=false;
      const i=on.findIndex((x,j)=>x!==off[j]);if(i<0)return '';
      const x=on[i].split(';'),y=off[i].split(';'),k=x.findIndex((v,j)=>v!==y[j]);return (els[i].id||els[i].className||els[i].tagName)+' '+x[k]+' vs '+y[k]});
    ok(!d,d)});
  await t(at+': the set keys and Enter work as before (Next, not save)',async()=>{
    const id=await pg.evaluate(()=>document.querySelector('#view .setrow input').id);
    await pg.focus('#'+id);await pg.waitForTimeout(250);ok(await pg.evaluate(()=>document.getElementById('kpad').offsetHeight>100),'no pad');
    await pg.keyboard.press('Enter');await pg.waitForTimeout(60);
    ok(await focusId(pg)===id.replace('sw_','sr_')&&await pg.evaluate(()=>!document.querySelector('.setrow.done')),await focusId(pg))});
  await P.close();
});

(async()=>{
  const q=jobs.slice();await Promise.all([0,1,2,3].map(async()=>{while(q.length){const j=q.shift();try{await j()}catch(e){fail++;console.log('  FAIL '+e.message)}}}));
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
