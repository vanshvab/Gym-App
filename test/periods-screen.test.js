/* OVERHUMAN — the comparison of two periods, as a person walks it (Ivan, 25 Dec, of the picture: «Супер», «Дуже
   кайфово»): the way in from Statistics, the two cards, the switch, the choice, own dates, the swap, too little data.
   The data is test/periods-seed.js. Expected figures are counted from it by hand:
     food, autumn 2026 against 2025: the days that are not a multiple of three, five steps round 2480 and 2610 kcal,
       so 2480 and 2610, −5 % (2480 / 2610 = 0.950); protein 148 and 112, +32 % (1.321).
     pulse: 54 and 59 with −1, 0, +1 by turns: 54 and 59, −5.

     node test/periods-screen.test.js                                                                     */
const {boot,must}=require('./probe.js'), S=require('./periods-seed.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-07T14:00:00+01:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('FAIL playwright is not installed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), wait=()=>P.settled();
  const run=async js=>{await ev(j=>{(0,eval)(j);render()},js);await wait()};
  const tap=async sel=>{must(await pg.$(sel),'nothing at '+sel);await P.tap(sel)};
  /* now, then, the change, as they stand on the row in the look that is on */
  const cell=(a,r)=>ev(([a,r])=>{const x=document.querySelector('.pp-area[data-a="'+a+'"] [data-r="'+r+'"]');if(!x)return null;if(x.tagName==='TR')return[...x.querySelectorAll('td')].map(c=>c.textContent);
    return['.va','.vb','.pp-d'].map(c=>x.querySelector(c).textContent)},[a,r]);
  const nums=()=>ev(()=>['.va','.vb'].map(c=>document.querySelector('.pp-read '+c).textContent));
  const nav=()=>ev(()=>NAV.map(x=>x.screen)), pair=()=>ev(()=>{const p=ppPair();return[p.a.id,p.b.id]});
  await run(S.FILL+';'+S.CLEAR);

  await t('one row in Statistics opens it, and Back returns there',async()=>{
    await run("TAB='prog';NAV=[];viewSet('stats.scope','gym')");
    is(await ev(()=>document.querySelectorAll('#view [onclick^="periodsOpen"]').length),1,'rows');
    await tap('#view [onclick^="periodsOpen"]');is(await nav(),['periods']);is(await pair(),['s:2026-09','s:2025-09']);
    await tap('.k-back');is(await nav(),[]);
  });
  await t('the figures on the page are the ones counted by hand, and the change is of the two figures shown',async()=>{
    await run("NAV=[{screen:'periods',params:{}}]");
    is(await cell('food','kcal'),['2,480','2,610','−5%']);is(await cell('food','prot'),['148','112','+32%']);is(await cell('body','rhr'),['54','59','−5']);
  });
  await t('bars, lines and the table say the same figures; the table is the look the screen always had',async()=>{
    for(const l of ['lines','table','bars']){await run("viewSet('periods.look','"+l+"')");is(await cell('food','kcal'),['2,480','2,610','−5%'],l);is(await cell('body','rhr'),['54','59','−5'],l)}
  });
  await t('the change in both ways, and the kilometres of the whole period',async()=>{
    await run("viewSet('periods.diff','b');viewSet('periods.vol','a')");is(await cell('food','kcal'),['2,480','2,610','−5%−130']);is(await cell('body','rhr'),['54','59','−5−8%']);
    const km=await ev(()=>sum(ST.activities.filter(a=>a.type==='run'&&a.date>='2026-09-01'&&a.date<='2026-11-30').map(a=>a.dist)));is((await cell('run','dist'))[0],String(Math.round(km*10)/10));
    await run("viewSet('periods.diff','p');viewSet('periods.vol','w')");
  });
  await t('no change is coloured: less weight and fewer calories read as every other figure',async()=>{
    const c=await ev(()=>[...new Set([...document.querySelectorAll('.pp-area .pp-d b')].map(b=>getComputedStyle(b).color))]);is(c.length,1,c.join(' '));
    is(c[0],await ev(()=>getComputedStyle(document.querySelector('.pp-area .pp-m b')).color));
  });
  await t('the way the chart counts changes the line and nothing else moves; a finger reads a week in the numbers over it',async()=>{
    await run("viewSet('periods.chart','run')");
    const y=()=>ev(()=>[document.querySelector('.pp-ch').offsetHeight,document.querySelector('.pp-area').offsetTop]), y0=await y();
    const l=await ev(()=>duoLine(ppPair(),'run')), f=v=>String(Math.round(v*10)/10), add=x=>x.reduce((a,b)=>a+b,0);
    const svg=await pg.$('.pp-svg');await svg.scrollIntoViewIfNeeded();const b=await svg.boundingBox();await pg.touchscreen.tap(b.x+await ev(()=>PPNOW.x0/PPNOW.W)*b.width+2,b.y+80);is(await nums(),[f(l.a[0]),f(l.b[0])]);is(await y(),y0,'reading moved the page');
    await tap('#seg-periodmode button[data-v="c"]');is(await nums(),[f(add(l.a)),f(add(l.b))]);is(await y(),y0);
    await tap('#seg-periodmode button[data-v="d"]');is(await ev(()=>document.querySelectorAll('.pp-svg .pp-dot').length),13);is(await y(),y0);
    await tap('#seg-periodmode button[data-v="w"]');
  });
  await t('the screen reads by its middle: title, swap, names and bars; the first period is always on the left',async()=>{
    const m=await ev(()=>['.k-htitle','.pp-swap','.pp-tot .pp-m','.pp-area .pp-m','.pp-read .pp-m'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return Math.abs((r.left+r.right)/2-innerWidth/2)<1.5}));is(m,[true,true,true,true,true]);
    ok(await ev(()=>[...document.querySelectorAll('.pp-h')].every(h=>h.querySelector('.va').getBoundingClientRect().right<=h.querySelector('.vb').getBoundingClientRect().left&&[...h.children].every(c=>c.scrollWidth<=c.clientWidth+1))),'a figure does not fit');
  });
  await t('the chart opens on the whole period, the figures of its row, not on an empty last week; the same week tapped twice returns there',async()=>{
    await run("viewSet('periods.chart','gym');viewSet('periods.mode','d');window.__s0=ST.sessions;ST.sessions=ST.sessions.filter(s=>!(s.date>='2026-11-24'&&s.date<='2026-11-30'||s.date>='2025-11-24'&&s.date<='2025-11-30'));save()");
    const whole=(await cell('gym','sets')).slice(0,2);is(await nums(),whole);ok(+whole[0]>0&&+whole[1]>0,whole.join());
    const svg=await pg.$('.pp-svg');await svg.scrollIntoViewIfNeeded();const b=await svg.boundingBox(), at=[b.x+b.width-16,b.y+80];
    await pg.touchscreen.tap(...at);is(await nums(),['0','0']);await pg.touchscreen.tap(...at);is(await nums(),whole);
    await run("ST.sessions=window.__s0;save();viewSet('periods.mode','w');viewSet('periods.chart','run')");
  });
  await t('no records on a side: the number of its strength workouts is said beside the zero',async()=>{
    /* the log begins on 1 September 2025 with one workout done three times over: nothing in it beats anything */
    await run("window.__s0=ST.sessions;{const f=ST.sessions.find(s=>s.id==='pd2025-0-0');ST.sessions=ST.sessions.filter(s=>s.date>'2025-11-30').concat([0,9,20].map(n=>Object.assign(JSON.parse(JSON.stringify(f)),{id:'one'+n,date:addDays('2025-09-01',n)})))}save()");
    const w=await ev(()=>{const r=document.querySelector('.pp-tot [data-r="rec"]');return[r.querySelector('.vb').textContent,r.querySelector('.pp-why').textContent]});
    await run("ST.sessions=window.__s0;save()");is(w,['0','2025: 3 strength workouts']);is(await ev(()=>document.querySelectorAll('.pp-why').length),0,'with records on both sides nothing is said');
  });
  await t('a row opens its chart on the whole screen, with every week in a table; Back returns; another figure is chosen from a list',async()=>{
    await tap('.pp-area[data-a="run"] [data-r="far"]');is(await nav(),['periods','periodChart']);
    is(await ev(()=>[document.querySelectorAll('.pp-wk tbody tr').length,document.querySelectorAll('#seg-periodmode button').length]),[13,2],'a longest run does not add up');
    await tap('.k-back');is(await nav(),['periods']);await tap('.pp-what');await tap('.sheet [onclick*="\'weight\'"]');is(await ev(()=>[!!SHEET,viewOf('periods.chart','')]),[false,'weight']);
  });
  await t('previous and a year ago at one tap; the button between the two swaps them',async()=>{
    await tap('.pp-vs button:nth-child(2)');is(await pair(),['s:2026-09','s:2026-06']);await tap('.pp-vs button:nth-child(1)');is(await pair(),['s:2026-09','s:2025-09']);
    await tap('.pp-swap');is(await pair(),['s:2025-09','s:2026-09']);await tap('.pp-swap');is(await pair(),['s:2026-09','s:2025-09']);
  });
  await t('a set of my own: named, food off, body first; the ready-made one stays; deleting asks and leaves the records',async()=>{
    await tap('.pp-sets .add');await pg.fill('#ps_name','Mine');await tap('[data-save]');is(await nav(),['periods','periodTune']);
    await tap('[data-k="food"] .pp-sw');await run("periodsAreaMove('0',4,0)");await tap('.k-back');
    const areas=()=>ev(()=>[...document.querySelectorAll('.pp-area')].map(x=>x.dataset.a));is(await areas(),['body','gym','run','bike','other']);
    await tap('.pp-sets button:nth-child(1)');is(await areas(),['gym','run','bike','other','body','food']);
    await tap('.pp-sets button:nth-child(4)');await run("go('periodTune')");const n=await ev(()=>ST.sessions.length);await tap('.k-btn.danger');await tap('.sheet .btn.danger');
    is(await ev(()=>[duoSetNow().id,duoSets().length,ST.sessions.length]),['all',3,n]);await tap('.k-back');
  });
  await t('October chosen on the first card: the second becomes October a year earlier, on 31 days each',async()=>{
    await tap('#pp_a');await tap('.pp-kinds button[data-v="m"]');await tap('.pp-pk [onclick*="m:2026-10"]');
    is(await nav(),['periods']);is(await pair(),['m:2026-10','m:2025-10']);
  });
  await t('September chosen on the second: both are the first 30 days, and the page says so',async()=>{
    await tap('#pp_b');await tap('.pp-pk [onclick*="m:2026-09"]');is(await pair(),['m:2026-10','m:2026-09']);
    is(await ev(()=>document.querySelector('.pp-note').textContent),'The periods differ in length, so only the start of each is compared: 30 days.');
    ok(/1 Oct – 30 Oct/.test(await ev(()=>document.querySelector('#pp_a').textContent)),'the card names days that were not compared');
  });
  await t('the dots swap the two',async()=>{
    await tap('.k-headr .iconbtn:last-child');await tap('#scrim [onclick="periodsSwap()"]');is(await pair(),['m:2026-09','m:2026-10']);is(await ev(()=>!!SHEET),false);
  });
  await t('own dates: Compare shows after a change, fewer than seven days are not taken, seven are',async()=>{
    await tap('#pp_a');await tap('.pp-kinds button[data-v="d"]');
    const save='[onclick^="periodsSave"]', shown=()=>ev(s=>getComputedStyle(document.querySelector(s)).display!=='none'&&!document.querySelector(s).classList.contains('k-idle'),save);
    is(await shown(),false,'before a change');
    await pg.fill('#pp_from','2026-10-05');await pg.fill('#pp_to','2026-10-10');is(await shown(),true,'after a change');
    await tap(save);is(await nav(),['periods','periodPick'],'six days were taken');
    await pg.fill('#pp_to','2026-10-11');await tap(save);is(await nav(),['periods']);is(await pair(),['d:2026-10-05:2026-10-11','d:2025-10-05:2025-10-11']);
  });
  await t('«там і там обрав весну», and it said winter: spring stands beside spring, a year apart, even with no records in it',async()=>{
    await run("viewSet('periods.a','s:2026-09');viewSet('periods.b','');NAV=[{screen:'periods',params:{}}]");
    await run("periodsPick('a');periodsSet('a','s:2026-03')");is(await pair(),['s:2026-03','s:2025-03']);
    ok(/Spring 2025: no records\./.test(await ev(()=>document.querySelector('.pp-no').textContent)),'the page does not name the empty period');
    /* spring on the second card first, then the same spring on the first */
    await run("viewSet('periods.a','s:2026-09');viewSet('periods.b','s:2026-03');periodsPick('a');periodsSet('a','s:2026-03')");is(await pair(),['s:2026-03','s:2025-03']);
  });
  await t('«обрав 28-й, а воно поставило 21»: a week stands beside the same week a year earlier, and both say their days and year',async()=>{
    await run("viewSet('periods.b','');periodsPick('a');periodsSet('a','w:2026-11-09')");is(await pair(),['w:2026-11-09','w:2025-11-10']);
    is(await ev(()=>['a','b'].map(k=>[...document.querySelectorAll('#pp_'+k+' b,#pp_'+k+' small')].map(x=>x.textContent))),[['9–15 Nov','week, 2026'],['10–16 Nov','week, 2025']]);
  });
  await t('a year ago, previous and other say which period each of them is',async()=>{
    await run("viewSet('periods.a','s:2026-03');viewSet('periods.b','')");const sub=()=>ev(()=>[...document.querySelectorAll('.pp-vs small')].map(x=>x.textContent));
    is(await sub(),['Spring 2025','Winter 2025/26','choose']);await run("viewSet('periods.b','s:2026-09')");is(await sub(),['Spring 2025','Winter 2025/26','Autumn 2026']);
  });
  await t('the week chosen on the first card stays in the list of the second, named, and cannot be taken twice',async()=>{
    await run("viewSet('periods.a','w:2026-11-09');viewSet('periods.b','');periodsPick('b')");
    is(await ev(()=>[...document.querySelectorAll('.k-row')].filter(r=>/First period/.test(r.textContent)).map(r=>[r.tagName,r.querySelector('.k-sub').textContent])),[['DIV','9 Nov – 15 Nov · First period']]);
  });
  await t('«Automatically» still falls back to the period before when a year back is empty, and stays ticked',async()=>{
    await run("viewSet('periods.a','m:2026-12');viewSet('periods.b','');periodsPick('b')");await tap('.k-row[onclick*="\'auto\'"]');is(await pair(),['m:2026-12','m:2026-11']);
    await run("periodsPick('b')");is(await ev(()=>document.querySelector('.k-row[onclick*="\'auto\'"]').getAttribute('aria-current')),'true');
    await run("viewSet('periods.a','d:2026-10-05:2026-10-11');viewSet('periods.b','');NAV=[{screen:'periods',params:{}}]");
  });
  await t('dates being typed survive a reload of the drawing',async()=>{
    await tap('#pp_a');await pg.fill('#pp_from','2026-10-01');await ev(()=>{document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('pagehide'));render()});await wait();
    is(await ev(()=>document.querySelector('#pp_from').value),'2026-10-01');await tap('.k-back');
  });
  await t('too little on one side: no table, one plain line a kind with its counts',async()=>{
    await run(S.PDS_UNDO+';'+S.CLEAR+"NAV=[{screen:'periods',params:{}}]");
    is(await ev(()=>[document.querySelectorAll('.pp-area,.pp-ch,.pp-tot').length,document.querySelector('.pp-no h3').textContent]),[0,'Not enough data to compare']);
    ok(/At least 3 are needed in each period\./.test(await ev(()=>document.querySelector('.pp-miss').textContent)),'nothing says what is missing');
  });
  await t('six days into a period: the day the comparison comes is named',async()=>{
    await run("viewSet('periods.a','d:2026-12-02:2026-12-12');viewSet('periods.b','')");
    const s=await ev(()=>document.querySelector('.pp-no').textContent);await run(S.CLEAR);
    ok(/at least 7 days\. It appears on 8 December/.test(s),s);
  });
  await t('a person with no records has no tile for it',async()=>{
    is(await ev(()=>{const w=JSON.stringify(ST);ST.sessions=[];ST.activities=[];ST.profile.bw=[];ST.food.log=[];ST.daily={};save();const h=[progStrip('gym'),progStrip('all')].map(x=>/data-pg="duo"/.test(x)).join();ST=JSON.parse(w);save();return h}),'false,false');
  });
  await t('nothing broke on the page',async()=>is(P.errors,[]));
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.stack);process.exit(1)});
