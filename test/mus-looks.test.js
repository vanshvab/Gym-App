/* OVERHUMAN — the muscle volume card's three looks, the person's choice

   Ivan, 14 Dec, on the zone bars beside the weekly volume columns: «У нас вже
   ж є така. Візуально гарно. Але що робити з цією? Вона ж ідентична. Дай тоді
   інший варіант як опційний / на вибір користувача … Також схема теж треба,
   шестикутник той. Як опція #3». So the card has a switch — Columns / Zones /
   Radar — on the weekly report and in Analytics · Gym, and every look is drawn
   whole, with what it always had:

     Columns  volchart: the "need more" chip, a column per muscle, Analytics'
              own ‹ week › and the body under it;
     Zones    the zone bars: Week / Block / Year, a row per group that opens;
     Radar    the hexagon: Groups / Detailed, the period before dashed.

   The pick is ONE view choice for both places; before any pick the weekly
   report opens on Zones and Analytics on Columns. Each place keeps its own
   period: the report's week there, Analytics' ‹ week › here — the zone bars
   and the radar in Analytics draw the week its arrows choose.

   A Hevy export, the clock at Sat 18 Apr 2026 20:00 (the report
   week 10–16 Apr; Analytics' calendar week 13–19 Apr, one back 6–12 Apr).
   Boots through test/probe.js.        node test/mus-looks.test.js            */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-full.csv'),'utf8');

/* What is on screen, by selector. */
const SEEN=function(place){
  const seg=document.getElementById('seg-muslook-'+place);
  const on=seg?[...seg.querySelectorAll('[role=tab]')].findIndex(function(b){return b.getAttribute('aria-selected')==='true'}):-1;
  const txt=(document.querySelector('.k-screen')||document.body).innerText;
  return{seg:!!seg,on:on,
    cols:!!document.getElementById('vcscroll'),chips:document.querySelectorAll('.vcchips .vcchip').length,
    zones:!!document.getElementById('dzcard'),period:!!document.getElementById('seg-dzper'),
    radar:!!document.getElementById('rdrcard'),radarChips:!!document.querySelector('[onclick^="radarSetMode"]'),
    prevDash:!!document.querySelector('.rdrprev'),
    week:!!document.querySelector('.vcweek'),body:!!document.querySelector('.vcbody .bm'),
    ring:/Hollow ring|Порожнє коло/.test(txt),
    strip:seg?seg.scrollWidth-seg.clientWidth:null};
};

(async function(){
  const P=await boot({lang:'en',seed:'none',clock:'2026-04-18T20:00:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
  if(!P){console.log('SKIP: no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const n=await P.page.evaluate(function(csv){ST.sessions=[];hevyImport(csv);if(SHEET)closeSheet();ST.settings.distMode='group';
    ST.settings.newDesign=true;viewSet('stats.scope','gym');save();return ST.sessions.length},CSV);
  t('the history went in',function(){is(n,202)});
  const weekly=async()=>{await P.screen("TAB='prog';NAV=[{screen:'weekly',params:{}}]",'#seg-muslook-weekly');return P.page.evaluate(SEEN,'weekly')};
  const prog=async()=>{await P.screen("TAB='prog';NAV=[]",'#seg-muslook-prog');return P.page.evaluate(SEEN,'prog')};

  let w=await weekly(), p=await prog();
  t('before any pick the weekly report and Analytics open on Zones, and Analytics has no Columns (Ivan, 28 Dec: «Окей. Згоден.»)',function(){
    is(w.on,1,'weekly'); ok(w.zones&&w.period&&w.ring,'the zone bars are not whole: '+JSON.stringify(w));
    ok(!w.cols&&!w.radar,'another look is drawn as well');
    is(p.on,0,'analytics'); ok(p.zones&&p.week&&!p.period,'the zone bars are not whole: '+JSON.stringify(p));
    ok(p.chips>0&&p.body,'what the columns had is not under the bars: '+JSON.stringify(p));
    ok(!p.cols&&!p.radar,'another look is drawn as well');
  });
  const stored0=await P.value("viewOf('mus.look','')");
  t('opening a place does not store a pick',function(){is(stored0,'')});

  /* Radar, tapped on the weekly report's switch. */
  await P.screen("TAB='prog';NAV=[{screen:'weekly',params:{}}]",'#seg-muslook-weekly');
  await P.page.tap('#seg-muslook-weekly [role=tab][data-i="2"]'); await P.page.waitForTimeout(200);
  w=await P.page.evaluate(SEEN,'weekly');
  t('a tap on Radar draws the hexagon whole on the report, with the week before dashed',function(){
    is(w.on,2); ok(w.radar&&w.radarChips,'no radar or no Groups / Detailed'); ok(w.prevDash,'4–10 Apr holds training and no dashed shape');
    ok(!w.zones&&!w.cols&&!w.ring,'another look is still drawn');
  });
  p=await prog();
  t('the pick is one choice: Analytics opens on the radar too, under its own ‹ week ›',function(){
    is(p.on,1); ok(p.radar&&p.week,'no radar or no week arrows: '+JSON.stringify(p)); ok(!p.cols,'the columns are still drawn');
  });

  /* Zones, picked in Analytics, one week back with the card's own ‹. */
  await P.page.tap('#seg-muslook-prog [role=tab][data-i="0"]'); await P.page.waitForTimeout(200);
  await P.page.tap('.ml-week .vcweek button[data-k="vc-prev"]'); await P.page.waitForTimeout(250);
  const z=await P.page.evaluate(function(){
    const wk=addDays(weekStart(today()),-7*VWK), v=weeklyVol(wk);
    const rows=[...document.querySelectorAll('#dzcard .dz-row')].map(function(r){return r.querySelector('.dz-n').textContent});
    const want=['chest','shoulders','arms','core','legs','back'].map(function(g){
      const G=MUS_GROUPS.find(function(x){return x.k===g});
      const n=G.mus.filter(function(k){const L=lm(k);return L&&L.mev>0}).reduce(function(s,k){return s+(v[k]||0)},0);
      return t('dist.sets',{n:Math.round(n*10)/10})});
    return{vwk:VWK,wk:wk,on:document.querySelector('#seg-muslook-prog [aria-selected=true]').dataset.i,rows:rows,want:want,
      head:document.querySelector('.ml-week .vcweek b').textContent,lead:document.querySelector('#dzcard .dz-lead').textContent};
  });
  t('Zones in Analytics draws the week its ‹ › chose, the same sets the columns count',function(){
    is(z.on,'0'); is(z.vwk,1); is(z.wk,'2026-04-06','one week back is the calendar week of 6 Apr');
    is(z.rows,z.want,'a group\'s sets against weeklyVol of that week');
  });
  /* Ivan, 14 Dec («виправ заголовок Зон»): a week one ‹ back still read "Chest led this week". Worked out by hand:
     today Sat 18 Apr 2026, the calendar week is 13–19 Apr, one back is Mon 6 – Sun 12 Apr. */
  t('Zones says \'this week\' on a past week — no: the headline names 6–12 Apr',function(){
    ok(!/this week/i.test(z.lead),'a past week still reads: '+z.lead); ok(/ led 6–12 Apr$/.test(z.lead),'the headline reads: '+z.lead);
  });
  await P.page.tap('.ml-week .vcweek button[data-k="vc-next"]'); await P.page.waitForTimeout(250);
  const zn=await P.page.evaluate(function(){return{vwk:VWK,lead:document.querySelector('#dzcard .dz-lead').textContent}});
  t('back on the current week the headline says this week again',function(){is(zn.vwk,0);ok(/ led this week$/.test(zn.lead),'reads: '+zn.lead)});
  /* Since 28 Dec (Ivan: «за тиждень, місяць, рік») the period stands over the card, one for every look, and a year is a
     calendar year: today 18 Apr 2026, so Year is 2026 and one ‹ back is 2025. */
  await P.page.tap('#seg-volper [role=tab][data-v="y"]'); await P.page.waitForTimeout(250);
  const zy=await P.page.evaluate(function(){return{lead:document.querySelector('#dzcard .dz-lead').textContent,own:!!document.querySelector('#dzcard #seg-dzper')}});
  t('Year over the card: the headline says this year, and the zone bars carry no second period switch',function(){
    ok(/ led this year$/.test(zy.lead),'reads: '+zy.lead); is(zy.own,false)});
  await P.page.tap('.ml-week .vcweek button[data-k="vc-prev"]'); await P.page.waitForTimeout(250);
  const zp=await P.page.evaluate(function(){return document.querySelector('#dzcard .dz-lead').textContent});
  t('a past Year is named: led in 2025',function(){ok(/ led in 2025$/.test(zp),'the headline reads: '+zp)});
  await P.page.tap('#seg-volper [role=tab][data-v="w"]'); await P.page.waitForTimeout(250);
  await P.page.tap('.ml-week .vcweek button[data-k="vc-prev"]'); await P.page.waitForTimeout(250);
  w=await weekly();
  t('and the report follows the pick, on its own week',function(){is(w.on,1);ok(w.zones&&!w.radar&&!w.cols)});
  const wl=await P.page.evaluate(function(){return document.querySelector('#dzcard .dz-lead').textContent});
  t('the latest report (10–16 Apr) is this week\'s, and says so',function(){ok(/ led this week$/.test(wl),'reads: '+wl)});

  /* Columns on the report: volchart, drawn on the report's week. */
  await P.page.tap('#seg-muslook-weekly [role=tab][data-i="0"]'); await P.page.waitForTimeout(200);
  const c=await P.page.evaluate(function(){
    /* by hand: 10 Apr incline dumbbell press 3, dumbbell press 2; 13 Apr bench 2, dumbbell press 3, dip 3, fly 3 */
    const f=weeklyFacts(weeklyWindow(new Date()).from), b=document.querySelector('.vccol[data-k="chest"]');
    return{chest:b?b.getAttribute('aria-label'):null,want:f.dist.dir.chest};
  });
  const cs=await P.page.evaluate(SEEN,'weekly');
  t('Columns on the report is volchart, with its chip, on the report\'s week (chest 16 sets, 10–16 Apr)',function(){
    ok(cs.cols&&cs.chips>0,'no columns or no chip'); ok(!cs.ring,'the ring line is drawn under Columns');
    is(c.want,16); ok(/ 16$/.test(c.chest||''),'the chest column reads '+c.chest);
  });
  t('nothing drew with an error',function(){ok(P.clean(),P.errors.join(' ; '))});
  await P.close();

  /* The same past week in Ukrainian: the dates lead the sentence. */
  const U=await boot({lang:'uk',seed:'none',clock:'2026-04-18T20:00:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
  await U.page.evaluate(function(csv){ST.sessions=[];hevyImport(csv);if(SHEET)closeSheet();ST.settings.distMode='group';
    ST.settings.newDesign=true;viewSet('stats.scope','gym');viewSet('mus.look','zones');viewSet('dist.period','week');VWK=1;save();},CSV);
  await U.screen("TAB='prog';NAV=[]",'#dzcard');
  const ul=await U.page.evaluate(function(){return{vwk:VWK,lead:document.querySelector('#dzcard .dz-lead').textContent}});
  t('uk: a past week reads "6–12 квіт. попереду …", not "Цього тижня"',function(){
    is(ul.vwk,1); ok(!/Цього тижня/.test(ul.lead),'reads: '+ul.lead); ok(/^6–12 квіт\. попереду /.test(ul.lead),'reads: '+ul.lead);
  });
  t('uk: nothing drew with an error',function(){ok(U.clean(),U.errors.join(' ; '))});
  await U.close();

  /* iPhone SE, both languages: the switch fits, it does not slide sideways. */
  for(const lang of ['en','uk']){
    const S=await boot({lang:lang,seed:'lifter',clock:'2026-12-05T10:00:00',page:{viewport:{width:320,height:568},isMobile:true,hasTouch:true},
      state:"ST.settings.newDesign=true;viewSet('stats.scope','gym');save();"});
    await S.screen("TAB='prog';NAV=[{screen:'weekly',params:{}}]",'#seg-muslook-weekly');
    const a=await S.page.evaluate(SEEN,'weekly');
    await S.screen("TAB='prog';NAV=[]",'#seg-muslook-prog');
    const b=await S.page.evaluate(SEEN,'prog');
    t(lang+' SE: the look switch fits in both places, no sideways strip',function(){
      ok(a.strip<=1,'weekly strip overflows by '+a.strip); ok(b.strip<=1,'analytics strip overflows by '+b.strip);
    });
    await S.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
