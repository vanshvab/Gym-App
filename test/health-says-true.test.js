/* OVERHUMAN — six things Health said that were not so (the review of 28 Dec 2026), read off the running app

   The tape is made/tape.json moved 15 days on (2 Nov, 7 Dec); the measuring day is Sunday, every week, as the app starts.
   Due dates by hand: the first Sunday from 7 − 3 = 4 days after the last one; more than two days past, the next Sunday
   from today.
     Mon 14 Dec: the tape 7 Dec + 4 = 11 → Sun 13 Dec, yesterday: due now.
     Mon 28 Dec, photos on 22 Dec: 26 → Sun 27 Dec, due now; the tape's 13 Dec is long past → Sun 3 Jan.
   The watch is a Garmin history moved to end yesterday.
     node test/health-says-true.test.js                                                                              */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m)}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+', want '+y)}
const read=(d,f)=>JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures',d,f),'utf8')), G=read('real','garmin-ivan-anon.json');
const DAY=864e5, iso=m=>new Date(m).toISOString().slice(0,10), TAPE=read('made','tape.json').ms.map(m=>Object.assign({},m,{date:iso(Date.parse(m.date)+15*DAY)})), CLOCK='2026-12-28', SH=Date.parse(CLOCK)-DAY-Date.parse(G.to);
const DAYS=Object.fromEntries(Object.entries(G.days).map(([d,v])=>[iso(Date.parse(d)+SH),v]));
const W={
  en:{low:'Not visible yet: the changes are smaller than the error. ',now:'It’s time for the next measurement.',next:'Next measurement — ',
    pics:'Time for photos',tape:'Time to measure',last:'Last — ',own:/your own usual|without a colour/,day:'One day means little: look at the trend.',broken:/could not be drawn/,
    k:/^(0|\d+k)$/,same:'takes the length of your last cycle: 28 days. ',other:'your last cycle: 31 days instead of 28. '},
  uk:{low:'Поки не видно: зміни менші за похибку. ',now:'Час зробити наступний замір.',next:'Наступний замір — ',
    pics:'Час зробити фото',tape:'Час замірів',last:'Минулі — ',own:/Норма — твоє|без кольору/,day:'Один день мало що значить: дивись на тенденцію.',broken:/Не вдалось показати/,
    k:/^(0|\d+ тис\.)$/,same:'за довжиною останнього циклу: 28 днів. ',other:'останнього циклу: 31 день, а не 28. '}};
const line=s=>s.replace(/\s+/g,' ');

(async()=>{
  for(const lang of ['en','uk']){
    const w=W[lang];
    const at=async(clock,photos)=>{
      const P=await boot({lang,clock:clock+'T09:00:00',page:{viewport:{width:390,height:844}}});
      if(!P)throw new Error('no browser');
      await P.page.evaluate(o=>{ST.profile.ms=o.ms;ST.profile.sex='m';ST.profile.height=181;ST.profile.born=1995;ST.profile.bp=o.photos.map(d=>({date:d,poses:['front','side','back']}));
        ST.profile.bfAi=[{id:'x',date:'2026-12-07',prev:'2026-11-02',src:'2026-12-07',lo:12,hi:17,pt:14,conf:'medium',comparable:true,trend:'leaner',poses:['front'],notes:[]}];
        ST.settings.bfAiOn=true;ST.settings.msRemind=true;save();TAB='health';NAV=[];render()},{ms:TAPE,photos});
      return P;
    };
    const low=P=>P.page.evaluate(()=>{const e=document.querySelector('#rccard [data-k=low]');return e?e.textContent:null}).then(s=>s&&line(s));
    const fmt=(P,d)=>P.value("fmtD('"+d+"')").then(line);
    const due=P=>P.page.evaluate(()=>{const c=document.querySelector('.bdue');return c&&[c.querySelector('b').textContent,c.querySelector('.grow>span').textContent]}).then(a=>a&&a.map(line));

    let P=await at('2026-12-14',[]);
    await t(lang+': the measuring day has passed (13 Dec, read on the 14th) — it is time now, not «next — 13 Dec»',async()=>{
      is(await low(P),w.low+w.now);
      ok(await P.value("(rcReading().next||{date:today()}).date>=today()"),'«shows around» names a day gone by');
      is((await due(P))[0],w.tape,'the red card, the tape due');
    });
    await P.close();

    P=await at(CLOCK,['2026-12-22']);
    await t(lang+': only the photos are due — the red card names them and their own last day',async()=>{
      is(await P.value("[tapeDue(),photoDue()]"),['2027-01-03','2026-12-27'],'the dates by hand');
      const c=await due(P);is(c[0],w.pics);ok(c[1].startsWith(w.last+await fmt(P,'2026-12-22')),'under it: '+c[1]);
      await P.page.evaluate(()=>{ST.profile.bp=[];render()});
      ok(!(await due(P))||(await due(P))[0]===w.tape,'no photos ever: the round keeps its name');
      await P.page.evaluate(()=>{ST.profile.bp=[{date:'2026-12-22',poses:['front','side','back']}];render()});
    });
    await t(lang+': the tape is not due then, so Body composition gives the tape’s own next day, 3 January',async()=>{
      is(await low(P),w.low+w.next+await fmt(P,'2027-01-03'));
    });
    await t(lang+': the photo pill on Body composition opens the photo estimate, not «could not be drawn»',async()=>{
      await P.page.evaluate(()=>document.querySelector('#rccard .rcphoto').click());await P.page.waitForTimeout(400);
      is(await P.value("NAV[NAV.length-1].screen"),'bfAi');
      const s=await P.value("document.querySelector('#view').textContent");ok(!w.broken.test(s),s.slice(0,120));
      ok(s.includes(await P.value("t('body.aiTitle')")),'not the estimate: '+s.slice(0,120));
    });
    await t(lang+': (i) of Body Battery, stress and steps speaks of no usual that sets the colour; sleep, HRV and pulse still do',async()=>{
      const said={};for(const k of ['bb','stress','steps','sleep','hrv','rhr']){
        await P.page.evaluate(k=>{recInfo(k)},k);said[k]=line(await P.value("document.querySelector('#scrim .sheet').textContent"));await P.page.evaluate(()=>closeSheet())}
      for(const k of ['bb','stress','steps']){ok(!w.own.test(said[k]),k+': '+said[k]);ok(said[k].includes(w.day),k+' lost: '+w.day)}
      for(const k of ['sleep','hrv','rhr'])ok(w.own.test(said[k]),k+': '+said[k]);
    });
    for(const per of ['month','q'])await t(lang+' · '+per+': Body Battery and stress end at 100, nothing is under 0, steps stand on whole thousands',async()=>{
      const r=await P.page.evaluate(a=>{ST.daily=a.days;viewSet('rec.period',a.per);NAV=[];TAB='health';render();
        return[...document.querySelectorAll('.rec .recslide')].map(sl=>{const s=sl.querySelector('svg.recchart');
          return{k:sl.dataset.k,ax:[...s.querySelectorAll('text[text-anchor="end"]')].filter(x=>+x.getAttribute('x')<100).map(x=>x.textContent.replace(/\s+/g,' ')),
            ys:[...s.querySelectorAll('path')].flatMap(p=>(p.getAttribute('d').match(/ [\d.-]+/g)||[]).map(Number))}})},{days:DAYS,per});
      is(r.length,6,'slides');
      const raw=(f,n)=>Object.keys(DAYS).sort().slice(-n).map(d=>f(DAYS[d])).filter(v=>v!=null), bb=raw(d=>d.bb&&d.bb.wake,per==='month'?30:90);
      ok(Math.max(...bb)+0.12*(Math.max(...bb)-Math.min(...bb))>100,'ASSUMPTION BROKEN: the Body Battery never comes near 100');
      const bad=[], must=(c,m)=>{if(!c)bad.push(m)};
      for(const s of r){must(s.ax.length>=2,s.k+': fewer than two marks');
        /* the plot: 10 from the top, 22 kept under it of 140 */
        must(s.ys.length>9&&s.ys.every(y=>y>=9.9&&y<=118.1),s.k+': the line leaves the chart');
        if(s.k==='bb'||s.k==='stress')must(s.ax.every(x=>+x>=0&&+x<=100),s.k+': axis '+s.ax.join(' | '));
        if(s.k==='steps')must(s.ax.every(x=>w.k.test(x)),'steps: axis '+s.ax.join(' | '))}
      is(bad,[]);
    });
    await t(lang+': a cycle of exactly 28 days is not compared with 28; one of 31 still is',async()=>{
      const say=d=>P.page.evaluate(d=>{ST.profile.sex='f';setCycle(true);PRIV.periods=[];d.forEach(x=>addPeriod(x));psave();cycleHowSheet();const s=document.querySelector('#scrim .sheet').textContent;closeSheet();return s},d).then(line);
      const a=await say(['2026-11-08','2026-12-06']);ok(a.includes(w.same),a);
      const b=await say(['2026-11-05','2026-12-06']);ok(b.includes(w.other),b);
    });
    is(P.errors,[],'page errors');await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
