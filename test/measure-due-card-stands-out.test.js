/* "Time to measure lit up, but it isn't highlighted at all … it blends into the
   background and doesn't look like something to do" (Ivan, 20 Dec, of the due
   check-in card on Health). His pick, variant A: while measurements are due the
   card carries the tab's red "!" (named for VoiceOver), "Today" over the title,
   and how long ago the last check-in was; when they are not due there is no card.
   Clock Sunday 20 Dec 2026 (the check-in day). A tape on 13 Dec is 20 − 13 = 7
   days ago; one on 28 Nov is 30 − 28 + 20 = 22 days ago (Ukrainian "few" form). */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}

async function card(lang,ms,theme){
  const P=await boot({lang:lang,seed:'lifter',clock:'2026-12-20T09:30:00',page:{viewport:{width:390,height:844}}});
  if(!P)throw new Error('no browser');
  await P.page.evaluate(function(ms){ST.profile.ms=ms.ms;ST.settings.msRemind=true;if(ms.theme){ST.settings.theme=ms.theme;applyTheme()}save();TAB='health';NAV=[];render()},{ms:ms,theme:theme||null});
  await P.page.waitForTimeout(300);
  const r=await P.page.evaluate(function(){
    const c=document.querySelector('.bdue');if(!c)return null;
    const b=c.querySelector('.bdue-bang');
    return {bang:b?b.textContent:null,label:b?b.getAttribute('aria-label'):null,
      day:(c.querySelector('.bdue-day')||{}).textContent||null,title:(c.querySelector('b')||{}).textContent||null,
      sub:(c.querySelector('.grow>span')||{}).textContent||null,photos:bpList().length,
      bg:getComputedStyle(c).backgroundColor,tile:(function(){const x=document.createElement('div');x.style.background='var(--tile)';document.body.appendChild(x);const v=getComputedStyle(x).backgroundColor;x.remove();return v})()};
  });
  const errs=P.errors.slice();await P.close();
  if(r&&!theme){delete r.bg;delete r.tile}
  if(errs.length)throw new Error('page errors: '+errs[0]);
  return r;
}
(async function(){
  await t('en: due card says Today, has the red "!" and "Last — 13 Dec, 7 days ago"',async()=>{
    eq(await card('en',[{date:'2026-12-13',waist:85}]),{bang:'!',label:'Due today',day:'Today',title:'Time to measure',sub:'Last — 13 Dec, 7 days ago',photos:0},'card');
  });
  await t('uk: «Сьогодні», червоний «!» і «Минулі — 13 груд., 7 днів тому»',async()=>{
    eq(await card('uk',[{date:'2026-12-13',waist:85}]),{bang:'!',label:'Треба сьогодні',day:'Сьогодні',title:'Час замірів',sub:'Минулі — 13 груд., 7 днів тому',photos:0},'card');
  });
  await t('uk plural: «22 дні тому» for a tape on 28 Nov',async()=>{
    eq((await card('uk',[{date:'2026-11-28',waist:85}])).sub,'Минулі — 28 лист., 22 дні тому','sub');
  });
  await t('never measured: the badge and Today stay, the line says what it takes',async()=>{
    const r=await card('en',[]);if(!r)throw new Error('no card');
    eq([r.bang,r.day,r.sub],['!','Today','A tape and three photos — every week'],'card');
  });
  await t('measured today: not due, so no card at all',async()=>{
    eq(await card('en',[{date:'2026-12-20',waist:85}]),null,'card');
  });
  for(const th of ['dark','light'])await t(th+': the due card wears a faint Health tint, not the plain tile (Ivan, A2)',async()=>{
    const r=await card('en',[{date:'2026-12-13',waist:85}],th);
    const n=x=>x.match(/[\d.]+/g).slice(0,3).map(Number), b=n(r.bg), p=n(r.tile);
    if(r.bg===r.tile)throw new Error('card is the plain tile '+r.tile);
    // cherry mixed in: red rises against blue compared with the tile
    if(!((b[0]-b[2])>(p[0]-p[2])))throw new Error('not tinted toward cherry: '+r.bg+' vs tile '+r.tile);
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
