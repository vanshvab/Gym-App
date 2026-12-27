/* Statistics: the ways in as one strip (ui/progress-strip.js). Ivan, 27 Dec, of the four cards one under another:
   «Прогрес певно слайдером. Зручніше і стильовіше. Редизайн блоку без втрати функцій».
   The days are laid by hand over the fixture's own workouts; every expected number is counted from the list below. */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const t=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', expected '+JSON.stringify(b))};
const ok=(c,m)=>{if(!c)throw new Error(m)};
/* Sunday 27 December 2026. The report is due on Friday at 18:00, so its week is Friday 18 to Thursday 24 December.
   Gym: 3, 10, 17 November; 19, 22, 25 December, each one movement of four sets. Runs: 2 November, 23 December. */
const STATE="const one=JSON.parse(JSON.stringify(ST.sessions.find(s=>s.entries.some(e=>e.sets.length&&e.sets[0].w>0))));"+
  "one.entries=[one.entries.find(e=>e.sets.length&&e.sets[0].w>0)];const s0=Object.assign({},one.entries[0].sets[0],{done:true});one.entries[0].sets=[1,2,3,4].map(()=>Object.assign({},s0));"+
  "ST.sessions=['2026-12-25','2026-12-22','2026-12-19','2026-11-17','2026-11-10','2026-11-03'].map((d,i)=>Object.assign(JSON.parse(JSON.stringify(one)),{id:'pg'+i,date:d,started:0}));"+
  "ST.activities=['2026-11-02','2026-12-23'].map((d,i)=>({id:'pga'+i,type:'run',date:d,dist:6,dur:35}));";
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-27T12:00:00',state:STATE,page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), wait=()=>pg.waitForTimeout(400);
  const home=async sc=>{await ev(sc=>{TAB='prog';NAV=[];viewSet('stats.scope',sc);render()},sc||'gym');await wait();must(await pg.$('#pgstrip'),'no strip')};
  const kinds=()=>ev(()=>[...document.querySelectorAll('#pgstrip>button')].map(b=>b.dataset.pg));
  const fig=k=>ev(k=>{const v=document.querySelector('[data-pg='+k+'] .antv');return v&&[...v.children].map(x=>x.textContent)},k);
  await home();
  await t('the four cards stood one under another: one row now, the next tile peeking, the pictures level',async()=>{
    const r=await ev(()=>{const s=document.querySelector('#pgstrip'),k=[...s.children],b=k.map(x=>x.getBoundingClientRect()),n=q=>new Set(k.map(x=>Math.round(x.querySelector(q).getBoundingClientRect().top))).size;
      return{rows:new Set(b.map(x=>Math.round(x.top))).size,hs:new Set(b.map(x=>Math.round(x.height))).size,peek:b[1].left<innerWidth-40&&b[1].right>innerWidth,pics:n('.antb'),page:document.documentElement.scrollWidth<=innerWidth}});
    is(await kinds(),['week','recap','duo','stats']);is(r,{rows:1,hs:1,peek:true,pics:1,page:true});
  });
  await t('nothing is lost: each tile keeps its name and its line and opens its screen, and Back returns to the same place in the strip',async()=>{
    for(const [k,name,scr] of [['week','Weekly report','weekly'],['recap','Monthly recaps','recapList'],['duo','Compare two periods','periods'],['stats','Statistics','stats']]){
      await home();const w=await ev(k=>{const s=document.querySelector('#pgstrip'),b=s.querySelector('[data-pg='+k+']');s.scrollLeft=b.offsetLeft-s.offsetLeft-18;return[b.innerText.split('\n')[0].trim(),b.querySelector('.ants').textContent.length>15]},k);
      is(w,[name,true]);await wait();const x=await ev(()=>Math.round(document.querySelector('#pgstrip').scrollLeft));if(k!=='week')ok(x>100,'precondition: the strip was swiped');
      await pg.tap('[data-pg='+k+']');await wait();is(await ev(()=>NAV.map(n=>n.screen)),[scr]);
      await ev(()=>navBack());await wait();is(await ev(()=>[NAV.length,Math.round(document.querySelector('#pgstrip').scrollLeft)]),[0,x],k);
    }
  });
  await t('the week of the report: two gym days full, the run quieter, the workout after it not counted',async()=>{
    is(await ev(()=>[...document.querySelectorAll('.pgwk i')].map(i=>i.className)),['','on','','','on','oth','']);is(await fig('week'),['2','workouts']);
  });
  await t('the last finished month: three gym days and a run are four active days; twelve sets in the last 30 days',async()=>{
    is(await fig('recap'),['4','active days · November']);
    await ev(()=>{ST.settings.stats=Object.assign({},ST.settings.stats,{per:'d30'});save();render()});await wait();
    is([await ev(()=>statsPref().per),await fig('stats')],['d30',['12','sets · 30 days']]);
    for(const per of ['d30','m3','y1','all'])is(await ev(per=>{ST.settings.stats.per=per;save();return pgsStats().v===fmtNum(statsSummary(per).cur.sets)},per),true,per);await ev(()=>{ST.settings.stats.per='d30';save();render()});
  });
  await t('two periods: the bars and the change are the ones the screen says',async()=>{
    /* November against December, the first 27 days of each: 3 gym and 1 run; 3 gym and 1 run */
    await ev(()=>{viewSet('periods.a','m:2026-12');viewSet('periods.b','m:2026-11');render()});await wait();
    is(await ev(()=>[...document.querySelectorAll('.pgduo b')].map(b=>b.textContent)),['4','4']);
    /* one workout of November away: 4 against 3 is a third more */
    await ev(()=>{window.__s=ST.sessions;ST.sessions=ST.sessions.filter(s=>s.date!=='2026-11-17');save();render()});await wait();
    is([await ev(()=>[...document.querySelectorAll('.pgduo b')].map(b=>b.textContent)),await fig('duo')],[['4','3'],['+33%','workouts']]);
    await ev(()=>{ST.sessions=window.__s;save()});
  });
  await t('the short questions of the strip answer what the whole ones do, on every kind of pair and with little data',async()=>{
    const r=await ev(()=>{const bad=[];let yes=0,no=0;
      const all=when=>{if(recapLast()!==(recapMonths()[0]||null))bad.push(when+' last month');if(duoSome()!==duoDays().length>0)bad.push(when+' any day');
        for(const a of ['m:2026-12','m:2026-11','s:2026-09','s:2026-12','y:2026','d:2026-12-01:2026-12-20'])for(const back of [duoYearBack,duoBefore]){
          const P=duoJoin(duoSpan(a),duoSpan(back(duoSpan(a)))), D=duoData(P), w=D.tot.find(x=>x.k==='work')||null;
          if(duoHas(P)!==D.areas.length>0)bad.push(when+' areas '+a);if(JSON.stringify(P.n<DUO_DAYS?null:duoWork(P))!==JSON.stringify(w))bad.push(when+' work '+a);D.areas.length?yes++:no++}};
      const keep=JSON.stringify(ST);all('full');ST.sessions=[];save();all('no gym');ST.activities=[];save();all('body');ST.profile.bw=[];ST.daily={};ST.food.log=[];save();all('empty');
      ST=JSON.parse(keep);save();return{bad,both:yes>0&&no>0}});
    is(r,{bad:[],both:true});
  });
  await t('the other scopes have the same strip without Statistics; a recap just ready keeps its own card and its close button',async()=>{
    for(const sc of ['all','bike','run']){await home(sc);is(await kinds(),['week','recap','duo'],sc)}
    await ev(()=>{const o=recapDue;window.__d=o;recapDue=()=>'2026-11';TAB='prog';NAV=[];viewSet('stats.scope','gym');render()});
    is(await ev(()=>[document.querySelectorAll('.rcopen .rchide').length>0,!!document.querySelector('#pgstrip')]),[true,true]);await ev(()=>{recapDue=window.__d});
  });
  await t('nothing recorded: one tile across the page, with no figure and no zero',async()=>{
    await ev(()=>{ST.sessions=[];ST.activities=[];ST.profile.bw=[];ST.food.log=[];ST.daily={};save()});await home('all');
    is(await kinds(),['week']);is(await fig('week'),null);ok(await ev(()=>{const b=document.querySelector('.pgtile').getBoundingClientRect();return b.width>innerWidth-50}),'not across the page');
    await home();is([await kinds(),await fig('stats')],[['week','stats'],null]);
  });
  await t('nothing broke on the page',async()=>is(P.errors,[]));
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.stack);console.log('\n0 passed, 1 failed');process.exit(1)});
