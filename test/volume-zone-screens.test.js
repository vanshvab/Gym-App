/* OVERHUMAN — the volume review's statuses on screen (Ivan, 15 Dec: «А, підсвічувати»)

   The rule is test/volume-zone.test.js. This is what the person reads, in a
   real browser, on Ivan's real Hevy export, in the week of 23 Mar 2026:

     the zones card said "A muscle grows slowly" about Shoulders at 0 direct
     sets (front delts 0 + 5.5 assisting). Slow growth needs direct work; with
     none it is too little. The row must say the group's "too little" word.

     the radar's spoken label listed only "not trained" and "under MEV" as
     short of the growth zone, and volZone gives neither any more: a week with
     every group too little or growing slowly was read out as "everything is
     inside its range".

     the column chart's advice for a muscle with no direct set: start with
     MEV, not "N of 4 sets".

   Every expected word is read through t() in the page's own language, and the
   numbers are worked out here from the week: front delts 0 direct, MEV 2.

     node test/volume-zone-screens.test.js                                   */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(()=>{console.log('PASS '+n);pass++},e=>{console.log('FAIL '+n+': '+e.message);fail++})}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');

(async()=>{
  for(const lang of ['en','uk']){
    const p=await boot({lang,seed:'none',clock:'2026-03-29T18:00:00',
      state:'ST.sessions=[];ST.mesos=[];hevyImport('+JSON.stringify(CSV)+');save();',
      page:{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true}});
    if(!p){console.log('SKIP: no browser');process.exit(1)}
    try{
      is(await p.value('ST.sessions.length'),145,'ASSUMPTION BROKEN: the real export imports 145 workouts ');
      await p.page.evaluate(()=>{if(typeof closeSheet==='function')closeSheet()});
      /* the week on screen holds no direct shoulder set and 5.5 assisting front-delt sets: bench press 4, dumbbell
         bench press 2 + 3 and, since flat flies count toward the front delt (S24), cable fly 2 — 11 sets × 0.5 */
      const wk=await p.value("(function(){const d=distSets(weekSessions('2026-03-23'),1);return[d.dir.fdelt||0,d.ind.fdelt||0,d.dir.sdelt||0,d.dir.rdelt||0]})()");
      is(wk,[0,5.5,0,0],'ASSUMPTION BROKEN: shoulders that week ');

      await t(lang+': the zones card says Shoulders get too little, not "a muscle grows slowly" (0 direct sets)',async()=>{
        await p.screen("ST.settings.newDesign=false;TAB='prog';NAV=[];VWK=0;viewSet('mus.look','zones');ST.settings.distMode='group';DZ_OPEN=null",'#progvol .dz-row');
        const r=await p.page.evaluate(()=>{
          const row=[...document.querySelectorAll('#progvol .dz-row')].find(b=>b.getAttribute('onclick').indexOf("'shoulders'")>=0);
          const ws=weekStart(today()), d=distSets(weekSessions(ws),1);
          return row?{word:row.querySelector('.dz-st').textContent,low:t('dist.gr.low'),slow:t('dist.gr.slow'),loss:t('dist.gr.loss'),
            sd:(d.dir.sdelt||0)+(d.ind.sdelt||0),run:volLossRuns(ws).sdelt}:null});
        ok(r,'no Shoulders row');
        ok(r.word!==r.slow,'Shoulders read "'+r.word+'"');
        /* Since 15 Dec (Ivan: «де нічого не росте, тобто де ти деградуєш»; S114): side delts under their keeping line
           of 4 this week and for 3 finished weeks before it make the group "shrinking"; otherwise "too little". */
        is(r.word,r.sd<4&&r.run>=3?r.loss:r.low,'Shoulders (side delts '+r.sd+' this week, '+r.run+' weeks under before) ');
      });

      await t(lang+': the radar\'s spoken label names the groups short of the growth zone',async()=>{
        await p.screen("viewSet('mus.look','radar');ST.settings.distMode='group';RADAR_OPEN=null",'#rdrcard svg.rdr');
        const r=await p.page.evaluate(()=>{
          const aria=document.querySelector('#rdrcard svg.rdr').getAttribute('aria-label');
          const head=t('dist.altLow',{v:'\u0000'}).split('\u0000')[0];
          return{aria,head,all:t('dist.altAll')}});
        ok(r.aria.indexOf(r.all)<0,'the label says everything is inside its range: '+r.aria);
        ok(r.aria.indexOf(r.head)>=0,'the label does not say what is short of the zone: '+r.aria);
      });

      await t(lang+': the radar\'s open list advises front delts to start with MEV (2 sets)',async()=>{
        await p.screen("RADAR_OPEN='shoulders'",'#rdrlist .rdrdet');
        const r=await p.page.evaluate(()=>{
          const m=[...document.querySelectorAll('#rdrlist .rdrmus')].map(e=>e.querySelector('.rdradv').textContent);
          return{m,want:tr(t('vol.advNone',{n:2}))}});
        ok(r.m.indexOf(r.want)>=0,'front delts advice: '+JSON.stringify(r.m));
      });

      await t(lang+': the column chart says front delts start with MEV, not "5.5 of 4 sets"',async()=>{
        await p.screen("RADAR_OPEN=null;viewSet('mus.look','cols');VUSER=true;VSEL='fdelt'",'#progvol .vcadv');
        const r=await p.page.evaluate(()=>({got:document.querySelector('#progvol .vcadv').textContent,want:t('vol.advNone',{n:2}),
          word:document.querySelector('#progvol .vcst').textContent,low:t('dist.st.low')}));
        is(r.got,r.want,'advice ');
        is(r.word,r.low,'status ');
      });
      await t(lang+': Statistics says Below MEV while the zones card says slow growth — biceps reads slow growth on both',async()=>{
        /* biceps that week: 5 direct + 4.5 assisting, under MEV 10 with direct work: slow growth (volZone) */
        await p.screen("NAV=[{screen:'stats',params:{}}];STATS_UI.ws='2026-03-23';STATS_UI.day=null",'.st-body');
        const r=await p.page.evaluate(()=>{
          const row=[...document.querySelectorAll('.k-row')].find(e=>(e.querySelector('.k-label')||{}).textContent===tr(mn('biceps')));
          return row?{sub:(row.querySelector('.k-sub')||{}).textContent||'',slow:t('dist.st.slow'),below:t('stats.stBelow')}:null});
        ok(r,'no biceps row on Statistics');
        ok(r.sub.indexOf(r.below)<0,'Statistics still says "'+r.below+'": '+r.sub);
        ok(r.sub.indexOf(r.slow)===0,'biceps on Statistics: '+r.sub);
      });
      if(p.errors.length)throw new Error('page errors: '+p.errors.slice(0,3).join(' | '));
    }finally{await p.browser.close();p.srv.close()}
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
