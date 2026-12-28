/* OVERHUMAN — the volume card of Analytics over any period, on the running app (ui/volchart.js, ui/radar.js)

   Ivan's photo of 28 Dec: Monday, the radar grey with last week alone and no word about it, a spike where a group had
   nothing, and only a week to look at. A Hevy history, moved so that it ends on Sun 27 Dec 2026; the clock says
   Mon 28 Dec. The numbers of the periods are test/vol-period.test.js.

     node test/vol-period-ui.test.js                                         */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-full.csv'),'utf8');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
(async()=>{
  const P=await boot({lang:'en',seed:'none',clock:'2026-12-28T13:53:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}), pg=P.page;
  const ev=(f,a)=>pg.evaluate(f,a), wait=()=>pg.waitForTimeout(250);
  await ev(csv=>{ST.sessions=[];importCommit([importInspect('w.csv',csv)],{});if(SHEET)closeSheet();
    ST.sessions.forEach(s=>{s.date=addDays(s.date,245)});ST.sessions=ST.sessions.filter(s=>s.date<='2026-12-27');
    /* December without its ab work: a month with one group that had nothing */
    ST.sessions.forEach(s=>{if(s.date>='2026-12-01')s.entries=s.entries.filter(e=>!(exById(e.exId).pri||[]).some(k=>k==='abs'||k==='obliques'))});
    ST.settings.newDesign=true;ST.settings.distMode='group';viewSet('stats.scope','gym');save()},CSV);
  await P.screen("TAB='prog';NAV=[]",'#progvol');
  const first=await ev(()=>({look:musLook('prog'),per:volPer(),title:$('#voltitle').textContent,set:!!$('[data-k=volset]'),seg:[...document.querySelectorAll('#seg-volper [role=tab]')].map(b=>b.dataset.v)}));
  t('before anything is chosen: the zone bars, this week',()=>is([first.look,first.per,first.title,first.set],['zones','w','Weekly volume',true]));
  t('a week, a month, three months, a year, all time, own dates and the block, on one switch',()=>is(first.seg,['w','m','q','y','a','d','b']));

  await ev(()=>{viewSet('mus.look','radar');render();window.scrollTo(0,$('#voltitle').getBoundingClientRect().top+scrollY-110)});
  const mon=await ev(()=>({head:$('#progvol .vcwt').textContent,key:$('#rdrcard .rdrkey').textContent,now:!!$('#rdrcard .rdrnow'),prev:!!$('#rdrcard .rdrprev')}));
  t('Monday morning: the card says there are no workouts yet and names last week, and draws only last week',()=>{
    is(mon.head,'This weekNo workouts yet'); is(mon.key,'Last week, to compare'); is([mon.now,mon.prev],[false,true])});

  /* every period and every step back, with nothing moving above the picture */
  const spot=()=>ev(()=>['#voltitle','#volper','#progvol','#rdrcard svg.rdr'].map(q=>{const e=$(q);return e?Math.round(e.getBoundingClientRect().top):'none'}).concat(scrollY));
  const at0=await spot(), moved=[], titles=[];
  for(const p of ['m','q','y','a','b','w']){
    await ev(v=>document.querySelector('#seg-volper [data-v='+v+']').click(),p);
    const now=await spot(); if(JSON.stringify(now)!==JSON.stringify(at0))moved.push(p+' '+now);
    titles.push(await ev(()=>$('#voltitle').textContent)); await wait();
    const then=await spot(); if(JSON.stringify(then)!==JSON.stringify(at0))moved.push(p+' later '+then);
  }
  t('switching the period moves nothing: title, switch, picture and scroll stay where they were',()=>is(moved,[]));
  t('the title follows the period',()=>is(titles,['Monthly volume','3-month volume','Yearly volume','All-time volume','Block volume','Weekly volume']));

  await ev(()=>document.querySelector('#seg-volper [data-v=m]').click()); await wait();
  const h0=await ev(()=>$('.vcwt b').textContent); await pg.tap('[data-k="vc-prev"]'); await wait();
  const h1=await ev(()=>[$('.vcwt b').textContent,$('#rdrcard .rdrkey').textContent]);
  t('the arrows step by the period chosen: December, then November beside October',()=>is([h0].concat(h1),['December','November','NovemberOctober']));
  await pg.tap('[data-k="vc-next"]'); await wait();

  /* a corner tapped: legs, the lower left one of six */
  /* the clock stands still here, so every second tap looks like a double one to app.js (LASTTAP) */
  const tap=async()=>{const b=await ev(()=>{LASTTAP=0;const r=$('#rdrcard svg.rdr').getBoundingClientRect();return[r.left+r.width*.22,r.top+r.height*.7]});await pg.touchscreen.tap(b[0],b[1]);await wait()};
  const y0=await spot(); await tap();
  const c1=await ev(()=>({t:$('#rdrcard .rdrkey').textContent,row:[...document.querySelectorAll('#progvol .rdrrow')].map(r=>r.textContent).find(x=>/^Legs/.test(x)),dots:document.querySelectorAll('.rdrdot').length}));
  const y1=await spot(); await tap(); const c2=await ev(()=>$('#rdrcard .rdrkey').textContent);
  t('a corner tapped says its two numbers in the legend and moves nothing; tapped again, the legend is back',()=>{
    const n=/^Legs([\d.]+) sets?([\d.]+) sets?$/.exec(c1.t); ok(n,'reads: '+c1.t); ok(c1.row.endsWith(n[1]+' sets'),'the row says '+c1.row); is(c1.dots,2); is(y1,y0); is(c2,'DecemberNovember')});

  const hub=await ev(()=>{const s=$('#rdrcard svg.rdr'),p=s.querySelector('.rdrnow').getAttribute('d').match(/-?[\d.]+/g).map(Number),v=s.viewBox.baseVal,g=s.querySelectorAll('line')[0];
    const cx=+g.getAttribute('x2'),cy=RADAR_SEE.cy;let m=1e9;for(let i=0;i<p.length;i+=2)m=Math.min(m,Math.hypot(p[i]-cx,p[i+1]-cy));return{m:m,zero:RADAR_SEE.cur.some(a=>!a.n)}});
  t('a group with no sets sits on the inner ring, not at the centre, so the figure keeps its shape',()=>{ok(hub.zero,'no empty group in this month: the picture tells nothing');ok(hub.m>10,'the nearest corner is '+hub.m+' from the centre')});

  /* the settings: each changes the picture behind the sheet at once */
  const shape=()=>ev(()=>[...document.querySelectorAll('#rdrcard .rdrnow,#rdrcard .rdrprev')].map(x=>x.getAttribute('d')).join('|'));
  await pg.tap('[data-k=volset]'); await wait(); const s0=await shape(), diff={};
  let was=s0; for(const [k,q] of [['kg','#seg-volmet [data-v=kg]'],['assist','#scrim .swrow'],['none','#seg-volvs [data-v=none]']]){await ev(x=>$(x).click(),q);await wait();const n=await shape();diff[k]=n!==was;was=n}
  const rows=await ev(()=>{closeSheet();return[...document.querySelectorAll('#progvol .rdrrow')].map(r=>r.textContent)});
  t('every setting changes the picture',()=>is(diff,{kg:true,assist:true,none:true}));
  t('in kilograms a row gives the weight and no verdict on sets',()=>{ok(rows.some(r=>/ (t|kg)$/.test(r)),rows.join(' / '));ok(!rows.some(r=>/zone|trained|ceiling/i.test(r)),rows.join(' / '))});
  /* the body under the bars says no number the bars already say */
  const rest=await ev(()=>{const g=()=>$('#vcdetail').textContent;VUSER=false;viewSet('mus.look','zones');viewSet('vol.per','m');ST.settings.distMode='group';render();const a=!!$('#vcdetail .vcdh');
    dzTap('arms');const b=g();DZ_OPEN=null;ST.settings.distMode='muscle';render();const c=g();vcPick('glutes');return{a,b,c,d:$('#vcdetail .vcdh b').textContent}});
  t('while the bars show each muscle the body waits for a tap, and then answers',()=>is(rest,{a:true,b:'Tap a muscle to see its sets and limits.',c:'Tap a muscle to see its sets and limits.',d:'Glutes'}));
  const gap=await ev(()=>{const c=$('.vol-rest').getBoundingClientRect(),h=[...document.querySelectorAll('.sectitle')].map(e=>{const r=document.createRange();r.selectNodeContents(e);return[r.getBoundingClientRect().top-c.bottom,e.textContent]}).filter(x=>x[0]>-5)[0];return h});
  t('the next heading stands clear of the card under the bars',()=>ok(gap[0]>=24,gap.join(' ')));
  t('no page errors',()=>is(P.errors,[]));
  await P.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.stack+'\n\n'+pass+' passed, 1 failed');process.exit(1)});
