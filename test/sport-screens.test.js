/* OVERHUMAN — the Sport screens of the new design (beta), 🎨A's zone
   (ui/screen-sport.js). One regression per thing the QA pass of 11 Dec found:

     №3  a week with nothing in it showed "0 · 0 h · 0.0 h vs last week": nothing compared with nothing.
         It says "nothing this week, the last one was on …" instead, and keeps no figure tiles.
         "Log a workout" stood as a big card on Other and as a row at the bottom on Bike/Run: now ONE button,
         in the same place (#sportlog, under what the mode shows), on every mode — empty or not.

   Expected values are written out here by hand from the seeded workouts, not read off the app.

     №4  Bike / Run / Swim / Other began straight with the switch: no wordmark, no line naming the screen, while Gym has
         the app bar. Now every mode wears the same bar (the wordmark + one line: "Bike · 0.5 h this week").

     №5  Analytics · Bike/Run/Swim/Other "Time by week · 12 weeks": columns with no scale and no figures, so it was
         impossible to tell how many hours a week was. Now a scale on the left, the hours above each column and a
         tap on a column that reads its week out.

     A1  Progress · volume chart: a muscle's name wider than its column ("Квадрицепс", "Hamstrings", "Передпліччя") was cut
         off at the edge with no "…". Now a word that does not fit ends in "…", and a tap on the column names it in full.

     node test/sport-screens.test.js
*/
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n    '+e.message)}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}
const CLOCK='2026-12-09T12:00:00';           // a Wednesday: this week starts Mon 7 Dec
/* The page for one mode: the new design on, that mode chosen, these workouts and no others. */
const SEED=(sc,acts)=>"ST.settings.newDesign=true;ST.settings.view=Object.assign({},ST.settings.view,{'sport.scope':'"+sc+"'});ST.activities=[];"+
  acts.map(a=>"addAct("+JSON.stringify(a)+");").join('')+"NAV=[];TAB='train'";
/* Last week's ride, 10 km on Tue 1 Dec — and nothing since. */
const OLD=[{type:'bike',dist:10,dur:30,date:'2026-12-01'}];

(async function(){
  const probes=[];
  async function page(lang,sc,acts){
    const p=await boot({lang,seed:'lifter',clock:CLOCK,state:SEED(sc,acts)});
    if(!p){throw new Error('SKIP: playwright is not installed')}
    probes.push(p);
    await p.screen("TAB='train'",'#sportlog');
    return p;
  }
  const read=(p)=>p.page.evaluate(()=>({
    log:document.querySelectorAll('#sportlog').length,
    logIn:document.querySelectorAll('[onclick*="actSheet("]').length,
    logParent:(document.querySelector('#sportlog').parentElement||{}).className,
    tiles:document.querySelectorAll('.k-tiles').length,
    week0:(document.querySelector('.ndweek0')||{}).innerText||null,
    text:document.body.innerText}));

  for(const lang of ['en','uk'])await t('['+lang+'] a week with nothing in it has no figure tiles and says when the last workout was',async function(){
    const p=await page(lang,'bike',OLD), r=await read(p);
    eq(r.tiles,0,'figure tiles on a week with no workouts');
    must(r.week0,'the empty-week card (.ndweek0) is not drawn');
    must(/1\s(Dec|груд)/i.test(r.week0),'the empty week does not name the last workout (Tue 1 Dec): '+r.week0);
    must(!/\.\./.test(r.week0),'a doubled full stop after the short month ("груд.."): '+r.week0);
    must(!/0[.,]0/.test(r.text),'a "0,0" comparison is still on screen');
    await p.close();
  });
  await t('a week WITH a workout still shows its figures: 1 workout, 0.5 h (30 min), and no comparison with a zero last week',async function(){
    const p=await page('en','bike',OLD.concat([{type:'bike',dist:12,dur:30,date:'2026-12-08'}])), r=await read(p);
    eq(r.tiles>0,true,'tiles');eq(r.week0,null,'empty-week card on a week that has a workout');
    must(/\b1\b/.test(r.text)&&/0\.5 h/.test(r.text),'workouts 1 / time 0.5 h not shown');
    // last week had 30 min, so the comparison is real: 0.5 − 0.5 = 0
    await p.close();
  });
  await t('logging a finished workout is one button in one place on every mode, empty or not',async function(){
    const seen=[];
    for(const [sc,acts] of [['bike',OLD],['run',[]],['swim',[]],['other',[]],['other',[{type:'hike',dur:90,date:'2026-12-08'}]],['bike',[]]]){
      const p=await page('en',sc,acts), r=await read(p);
      eq(r.log,1,sc+' '+acts.length+': rows');
      eq(r.logIn,1,sc+' '+acts.length+': places that open the workout form');
      seen.push(r.logParent);
      await p.close();
    }
    eq(new Set(seen).size,1,'the button sits in a different kind of block on different modes: '+seen.join(' | '));
  });
  await t('the button opens the form for its own sport (Other starts as a hike)',async function(){
    const p=await page('en','other',[]);
    const on=await p.page.evaluate(()=>document.querySelector('#sportlog [onclick]').getAttribute('onclick'));
    eq(on,"actSheet('hike')",'what the button opens');
    await p.close();
  });
  await t('№4: every Sport mode has the same app bar — wordmark on top, one line naming the mode and its week; same height as Gym',async function(){
    const rows=[['gym',[]],['bike',OLD],['bike',OLD.concat([{type:'bike',dist:12,dur:30,date:'2026-12-08'}])],['run',[]],['swim',[]],['other',[]]];
    const hs=[],subs=[];
    for(const [sc,acts] of rows){
      const p=await boot({lang:'en',seed:'lifter',clock:CLOCK,state:SEED(sc,acts)});
      probes.push(p);
      await p.screen("TAB='train'",'.appbar');
      const r=await p.page.evaluate(()=>{const b=document.querySelector('.appbar');return{hide:b.classList.contains('hide'),h:Math.round(b.getBoundingClientRect().height),title:document.getElementById('barTitle').textContent,sub:document.getElementById('barSub').textContent}});
      eq(r.hide,false,sc+': app bar hidden');eq(r.title,'OVERHUMAN',sc+': wordmark');
      hs.push(r.h);subs.push(r.sub);await p.close();
    }
    eq(new Set(hs).size,1,'the bar differs in height between modes: '+hs.join(','));
    // worked out by hand from the seeds: no ride this week (the only one is Tue 1 Dec); a 30 min ride on Tue 8 Dec = 0.5 h
    eq(subs.slice(1),['Bike · no workouts this week','Bike · 0.5 h this week','Run · no workouts this week','Swim · no workouts this week','Other · no workouts this week'],'the line under the wordmark');
    must(subs[0]&&!/this week/.test(subs[0]),'Gym keeps its own line (the plan): '+subs[0]);
  });
  /* Hand-worked from three rides (minutes → hours, one decimal): Mon 16 Nov week 60 min = 1 h; Mon 30 Nov week 90 min = 1.5 h;
     this week (Mon 7 Dec, clock Wed 9 Dec) 30 min = 0.5 h. Tallest 1.5 → top = ceil(1.5 × 1.1) = 2 → the scale reads 0 · 1 · 2. */
  const RIDES=[{type:'bike',dist:20,dur:60,date:'2026-11-17'},{type:'bike',dist:30,dur:90,date:'2026-12-01'},{type:'bike',dist:12,dur:30,date:'2026-12-08'}];
  const ANA=(sc,acts)=>"ST.settings.newDesign=true;ST.settings.view=Object.assign({},ST.settings.view,{'stats.scope':'"+sc+"'});ST.activities=[];"+
    acts.map(a=>"addAct("+JSON.stringify(a)+");").join('')+"NAV=[];TAB='prog'";
  for(const lang of ['en','uk'])await t('№5 ['+lang+'] the weeks chart has a scale, the hours on its columns and a tap that reads a week out',async function(){
    const p=await boot({lang,seed:'lifter',clock:CLOCK,state:ANA('bike',RIDES)});probes.push(p);
    await p.screen("TAB='prog'",'.wkread');
    const r=await p.page.evaluate(()=>{const svg=document.querySelector('.wkhit').ownerSVGElement;
      const tx=[].map.call(svg.querySelectorAll('text'),x=>x.textContent.trim());
      return{tx,read:document.querySelector('.wkread').textContent,hits:svg.querySelectorAll('.wkhit').length}});
    const D=lang==='en'?'.':',';
    for(const want of ['0','1','2'])must(r.tx.indexOf(want)>=0,'scale label '+want+' missing: '+r.tx.join('|'));
    for(const want of ['0'+D+'5','1'+D+'5'])must(r.tx.indexOf(want)>=0,'column figure '+want+' missing: '+r.tx.join('|'));
    must(r.tx.filter(x=>x==='1').length>=2,'the 1 h week has no figure of its own (a second "1" next to the scale one): '+r.tx.join('|'));
    eq(r.hits,12,'one tap area per week');
    must(new RegExp((lang==='en'?'^Week of 0?7\\sDec · 0\\.5 h$':'^Тиждень з 0?7\\sгруд\\.? · 0,5 год$')).test(r.read),'opens on this week: '+r.read);
    await p.page.evaluate(()=>document.querySelectorAll('.wkhit')[10].dispatchEvent(new MouseEvent('click',{bubbles:true})));
    const r2=await p.page.evaluate(()=>document.querySelector('.wkread').textContent);
    must(new RegExp(lang==='en'?'Nov · 1\\.5 h$':'лист\\.? · 1,5 год$').test(r2)&&/30/.test(r2),'a tap on the week of 30 Nov reads 1.5 h: '+r2);
    await p.close();
  });
  for(const lang of ['uk','en'])await t('A1 ['+lang+'] no muscle name is cut off without an ellipsis, and the full name is one tap away',async function(){
    const p=await boot({lang,seed:'lifter',clock:CLOCK,state:"ST.settings.newDesign=true;NAV=[];TAB='prog'"});probes.push(p);
    await p.screen("TAB='prog'",'#progvol');
    const r=await p.page.evaluate(()=>{
      const keys=Object.keys(MUS).filter(k=>lm(k));
      document.querySelector('#view').innerHTML=tr(volChart({},{},keys));
      const out=[];
      document.querySelectorAll('.vccol').forEach(c=>{
        const lab=c.querySelector('.vclab'),ws=[].slice.call(lab.querySelectorAll('.vcw'));
        out.push({name:c.getAttribute('aria-label').replace(/\s+\d+(\.\d+)?$/,''),shown:lab.textContent,
          clipped:ws.filter(w=>w.scrollWidth>w.clientWidth+0.5).map(w=>({t:w.textContent,ell:getComputedStyle(w).textOverflow})),
          tall:lab.scrollHeight>lab.clientHeight+1,wide:lab.scrollWidth>lab.clientWidth+0.5});
      });
      return out});
    must(r.length>=20,'the page did not draw the whole list of muscles: '+r.length);
    const cut=r.filter(x=>x.clipped.some(w=>w.ell!=='ellipsis'));
    eq(cut.map(x=>x.name),[],'names cut off with no ellipsis');
    eq(r.filter(x=>x.tall||x.wide).map(x=>x.name),[],'names that overflow their label box');
    // the muscles of this release whose single word is wider than the 56 px label (measured: 64–69 px in uk, 58–66 in en)
    const long=lang==='uk'?['Квадрицепс','Передпліччя']:['Hamstrings'];
    long.forEach(n=>must(r.some(x=>x.name===n&&x.clipped.length&&x.clipped[0].ell==='ellipsis'),'expected the long name "'+n+'" to be drawn shortened — if it now fits, drop it from this list: '+JSON.stringify(r.map(x=>x.name))));
    await p.close();
  });
  for(const p of probes)await p.close().catch(()=>{});
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
