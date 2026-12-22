/* OVERHUMAN — the monthly recap (Ivan, 22 Dec: «Дуже красиво. Прям дуже подобається»)

   One hand-made December 2026 with every kind of record in it, read on 2 January 2027, and the figures each screen
   of the story must say, worked out on paper beside the data below — none is read off what the code returns. Then:
     - the same figures against the app's own screens (Statistics, the trend's record dots, the weekly report);
     - months with little in them: only food, only a run, nothing, one weigh-in, 15 nights of 31;
     - no weight for anyone under 18, the cycle nowhere, the picture without weight, sleep and food until asked;
     - the tip goes into the plan and comes back; the card is put away for good, on the other device too;
     - tap, swipe, X and reload land where they should; reduce-motion moves nothing.

     node test/recap.test.js                                                                             */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* The month, by hand. December 2026 has 31 days = 31/7 = 4.4286 weeks.
   Gym: 4 workouts (1, 8, 15, 22 Dec; Tuesdays), 2 in November (3, 10), 1 on 30 October, so November is whole.
     Bench Press, 8 sets each time: 32 sets / 4.4286 = 7.2 a week; MEV 6, MRV 20 → in the growth zone.
     Barbell Curl, 3 sets each time: 12 / 4.4286 = 2.7 a week; MEV 10 → short. Two muscles, one growing.
     Bench 60 × 8 until 1 Dec, 62.5 × 8 on 8 and 15 Dec, 62.5 × 10 on 22 Dec: a record on the 8th, +2.5 kg.
     Curl 20 × 8, then 22 × 6 on 15 Dec: a record on the 15th, +2 kg. Two exercises; November had none.
   Other sport: runs on 6 and 8 Dec (the 8th is a gym day too), a swim on the 13th.
   Weight: 80 kg every day of November, 79 every day of December: the trend starts at 80, ends at
     79 + 0.75^31 = 79.0 → −1 kg.
   Food: 1–4 Dec 2000 kcal and 150 g, 5 Dec 2500 kcal and 200 g: 10500/5 = 2100 kcal, 800/5 = 160 g.
   Sleep: 15 nights of 420 min and one of 300: 6600/16 = 412.5 → 6:53; one night under 6 hours. November: 10 nights,
     under half of the month, so nothing to compare with. */
const SEED=`function rcSeed(){
  const S=(d,bw,br,cw,cr)=>({id:'s'+d,date:d,started:0,durationMin:60,dayName:'A',entries:[
    {exId:'s_bench_press',note:'',rest:120,ss:null,sets:Array.from({length:8},()=>({w:bw,reps:br,rir:2,done:true,warm:false,fail:false}))},
    {exId:'s_barbell_curl',note:'',rest:120,ss:null,sets:Array.from({length:3},()=>({w:cw,reps:cr,rir:2,done:true,warm:false,fail:false}))}]});
  ST.sessions=[S('2026-12-22',62.5,10,20,8),S('2026-12-15',62.5,8,22,6),S('2026-12-08',62.5,8,20,8),S('2026-12-01',60,8,20,8),
    S('2026-11-10',60,8,20,8),S('2026-11-03',60,8,20,8),S('2026-10-30',60,8,20,8)];
  ST.activities=[{id:'a3',date:'2026-12-13',type:'swim',dist:1,dur:30},{id:'a2',date:'2026-12-08',type:'run',dist:5,dur:30},{id:'a1',date:'2026-12-06',type:'run',dist:5,dur:30}];
  ST.profile.bw=[];for(let d='2026-11-01';d<='2026-12-31';d=addDays(d,1))ST.profile.bw.unshift({date:d,kg:d<'2026-12-01'?80:79});
  ST.food.log=[];ST.food.days={};
  [[1,2000,150],[2,2000,150],[3,2000,150],[4,2000,150],[5,2500,200]].forEach(x=>ST.food.log.push({id:'f'+x[0],date:'2026-12-0'+x[0],t:720,name:'x',g:100,per:{kcal:x[1],p:x[2],c:100,f:50},nut:{},meal:'x'}));
  ST.daily={};for(let i=1;i<=16;i++)ST.daily['2026-12-'+String(i).padStart(2,'0')]={sleep:{total:i===4?300:420}};
  for(let i=1;i<=10;i++)ST.daily['2026-11-'+String(i).padStart(2,'0')]={sleep:{total:400}};
  delete ST.recap;ST.profile.born=1990;ST.cycle={has:{v:false}};
}`;
const YM='2026-12';
const clone='window.__was=JSON.stringify(ST)', back='ST=JSON.parse(window.__was);save()';

(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clockRun:'2027-01-02T09:00:00Z',state:SEED+';window.rcSeed=rcSeed;rcSeed();ST.mesos.find(m=>m.active).weeks=6',
    page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('FAIL playwright is not installed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
  /* a state of its own for one check, put back after it */
  const with_=async(js,f)=>{await ev(s=>{(0,eval)(s[0]);(0,eval)(s[1]);save()},[clone,js]);try{return await f()}finally{await ev(s=>{(0,eval)(s);NAV=[];render()},back)}};
  const R=()=>ev(ym=>recapMonth(ym),YM), text=()=>ev(()=>document.querySelector('.rcs').innerText.replace(/\s+/g,' '));
  const open=()=>ev(ym=>{TAB='prog';NAV=[];render();recapOpen(ym)},YM);
  const show=async k=>{await ev(k=>{viewSet('recap.at','2026-12:'+k);NAV=[{screen:'recap',params:{ym:'2026-12'}}];render()},k);await pg.waitForTimeout(60);return text()};

  await t('every figure of the month is the one worked out by hand',async()=>{
    const r=await R();
    is(r.screens,['gym','rec','things','mus','sp-run','sp-swim','wt','sleep','end'],'the screens');
    /* 8 × 62.5 × 10 + 3 × 20 × 8 = 5480 on the 22nd; 8 × 62.5 × 8 + 3 × 22 × 6 = 4396; 4480; 8 × 60 × 8 + 480 = 4320 */
    is(r.things.map(x=>[x.k,x.kg]),[['day',5480],['month',18676]],'the lifted weight');
    is([r.gym.n,r.gym.prev,r.acts.length],[4,2,3],'workouts, November, other sport');
    is([r.rec.n,r.rec.prev],[2,0],'exercises with a record');
    is(r.rec.dates,['2026-12-08','2026-12-15'],'the days the records came');
    is(r.rec.rows.map(x=>[x.id,x.was,x.now,x.reps,x.gain]),[['s_bench_press',60,62.5,10,2.5],['s_barbell_curl',20,22,6,2]],'what moved');
    is(r.mus.all.map(x=>[x.m,x.v]),[['chest',7.2],['biceps',2.7]],'sets a week');
    is([r.mus.ok.map(x=>x.m),r.mus.low.map(x=>x.m)],[['chest'],['biceps']],'growing and short');
    is([r.wt.start,r.wt.end,r.wt.d],[80,79,-1],'weight');
    is([r.food.days,r.food.kcal,r.food.p],[5,2100,160],'food');
    is([r.sleep.avg,r.sleep.prev,r.sleep.short,r.sleep.nights.length],[413,null,1,16],'sleep');
  });
  await t('a figure in the recap is the figure of its own screen',async()=>{
    const x=await ev(()=>{const r=recapMonth('2026-12'),m=trdData('1y').cols.find(c=>c.a==='2026-12-01');
      return{gym:[r.gym.n,statsTotals('2026-12-01','2026-12-31').workouts,m.n],rec:[r.rec.n,m.pl.length],
        wt:[r.wt.end,weeklyWeight('2026-12-01','2026-12-31').trend],food:[r.food.kcal,weeklyFood('2026-12-01','2026-12-31').kcal],
        mus:[r.mus.all.map(z=>z.v),r.mus.all.map(z=>distSets(ST.sessions.filter(s=>s.date.slice(0,7)==='2026-12'),31/7).dir[z.m])],
        sleep:[r.sleep.avg,Math.round(rcvMean('sleep','2026-12-01','2026-12-31'))]}});
    Object.keys(x).forEach(k=>x[k].forEach(v=>is(v,x[k][0],k)));
  });
  await t('the six screens say those figures',async()=>{
    const want={gym:['4','gym workouts','2 more than in November. Plus 2 runs and 1 swim.'],rec:['2','exercises with a new record','2 more than in November.','60 → 62.5 kg × 10','+2.5 kg'],
      mus:['1 of 2','muscle in the growth zone','2.7 of 10'],wt:['−1 kg','weight over the month','80 kg','79 kg','2,100','160 g','Over 5 days'],sleep:['6:53','of sleep a night','1 night under 6 hours'],end:['+2','biceps in January','It was 2.7 a week in December, and growth starts from 10.','Add to plan','Share','All numbers']};
    for(const k of Object.keys(want)){const s=await show(k);want[k].forEach(w=>ok(s.replace(/\s/g,' ').includes(w)||s.replace(/\s/g,'').includes(w.replace(/\s/g,'')),k+' does not say «'+w+'»: '+s))}
    const c=await ev(()=>{viewSet('recap.at','2026-12:gym');render();return{on:document.querySelectorAll('.rc-t.on').length,mix:document.querySelectorAll('.rc-t.mix').length,bar:document.querySelectorAll('.rc-t.on u').length,all:document.querySelectorAll('.rc-t').length}});
    is(c,{on:4,mix:2,bar:1,all:31},'the calendar: gym days, other sport, both on the 8th');
  });
  await t('the radar of the muscles screen is the one of Statistics: the same axes, the same sets, November under it',async()=>{
    /* groups, by hand: chest 7.2 a week, arms the curl's 2.7; November 16 bench sets and 6 curls over 30/7 weeks: 3.7 and 1.4 */
    await show('mus');await ev(()=>recapLookSet('group'));const s=await text();
    ok(/Chest took the most sets in December/i.test(s)&&/7\.2/.test(s)&&/2\.7/.test(s),s);
    const x=await ev(()=>{const r=recapMonth('2026-12'),d=distSets(statsSessions('2026-12-01','2026-12-31'),31/7),b=distSets(statsSessions('2026-11-01','2026-11-30'),30/7);
      const e=document.createElement('div');e.innerHTML=radarSvg(distShape(d.dir,d.ind,'group',d.hip),distShape(b.dir,null,'group'),'group',['December','November']);
      return{same:e.querySelector('.rdrnow').getAttribute('d')===document.querySelector('.rcs .rdrnow').getAttribute('d')&&e.querySelector('.rdrprev').getAttribute('d')===document.querySelector('.rcs .rdrprev').getAttribute('d'),b:[r.mus.before.chest,r.mus.before.biceps]}});
    is(x,{same:true,b:[3.7,1.4]});
    is(await ev(()=>[...document.querySelectorAll('.rc-sw [role=tab]')].map(b=>b.textContent+':'+b.getAttribute('aria-selected'))),['Body:false','Groups:true','Detailed:false']);
    await ev(()=>{recapStep(1);recapStep(-1)});ok(await pg.$('.rcs .rdrnow'),'the look was forgotten');
    await ev(()=>recapLookSet('body'));ok(!await pg.$('.rcs .rdrnow')&&await pg.$('.rcs .rc-body'),'the body did not come back');
  });
  await t('a muscle the plan holds on purpose is not listed as short',async()=>{
    await with_("(()=>{const m=ST.mesos.find(x=>x.active);m.prio={v:['chest'],at:1,was:{}};ST.sessions.forEach(s=>s.mesoId=m.id)})()",async()=>is((await R()).mus.low,[]));
  });
  await t('weight is said plainly: nothing on its screen praises or blames, and it has no judging colour',async()=>{
    const s=await show('wt');ok(!/great|good|well done|lost|gained|progress|bad/i.test(s),s);
    ok(!await pg.$('.rcs .ok, .rcs .bad, .rcs .rc-t.warn'),'a judging colour on the weight screen');
  });

  await t('November recorded only in part is not compared with',async()=>{
    await with_("ST.sessions=ST.sessions.filter(s=>s.date>'2026-11-04')",async()=>{const r=await R();is([r.gym.prev,r.rec&&r.rec.prev],[null,null]);
      ok(!/November/.test(await show('gym')),'compared with a part month')});
  });
  await t('a screen with too little behind it is left out and the segments follow',async()=>{
    await with_("delete ST.daily['2026-12-16']",async()=>ok(!(await R()).screens.includes('sleep'),'15 nights of 31 made a sleep screen'));
    await with_("ST.profile.bw=ST.profile.bw.filter(b=>b.date==='2026-12-03')",async()=>ok((await R()).wt===null,'one weigh-in made a weight line'));
    await with_("ST.sessions=ST.sessions.filter(s=>s.date<'2026-12-02')",async()=>ok((await R()).mus===null,'one trained week judged the muscles of a month'));
    await with_("ST.daily={};ST.profile.bw=[];ST.food.log=[]",async()=>{is((await R()).screens,['gym','rec','things','mus','sp-run','sp-swim','end']);await open();
      is(await ev(()=>document.querySelectorAll('.rc-seg i').length),7,'segments')});
  });
  const BARE="ST.sessions=[];ST.activities=[];ST.daily={};ST.profile.bw=[];ST.food.log=[];";
  await t('a month of food alone tells the food; a month of runs alone counts the runs; an empty month offers nothing',async()=>{
    await with_("ST.sessions=[];ST.activities=[];ST.daily={};ST.profile.bw=[]",async()=>{is((await R()).screens,['wt','end']);
      const s=await show('wt');ok(/2,100/.test(s)&&/calories a day/.test(s)&&!/kg/.test(s),s);ok(!/Add to plan|workout/.test(await show('end')),'a tip or workouts out of nothing')});
    await with_(BARE+"ST.activities=[{id:'r',date:'2026-12-06',type:'run',dist:5,dur:30}]",async()=>{is((await R()).screens,['gym','sp-run','end']);
      const s=await show('gym');ok(/^.*1 workout in the month 1.run\./.test(s.replace(/\u00a0/g,' ')),s);is(await ev(()=>document.querySelectorAll('.rc-t.on').length),1,'the run on the calendar')});
    await with_(BARE,async()=>{is([(await R()).screens,await ev(()=>recapDue()),await ev(()=>recapMonths())],[[],null,[]]);
      await ev(()=>{TAB='prog';NAV=[];render()});ok(!await pg.$('.rcopen'),'a card for an empty month');
      await ev(()=>{NAV=[{screen:'recap',params:{ym:'2026-12'}}];render()});ok(await pg.$('#view .k-back'),'an empty month has no way back')});
  });
  await t('someone under 18 sees no weight: not in the story, the numbers or the picture',async()=>{
    await with_("ST.profile.born=2010",async()=>{must(await ev(()=>ageMinorNow()),'the profile is not read as a minor');
      const r=await R();is(r.wt,null);ok(!/weight/i.test(await show('wt')),'the food screen names weight');
      ok(!await ev(()=>/kg\b/.test(JSON.stringify(recapShareSpec(recapMonth('2026-12'),['wt'],'post').items))),'weight in the picture');
      await ev(()=>{NAV=[];go('recapShare',{ym:'2026-12'})});ok(!await ev(()=>/recapTogWt/.test(document.querySelector('#view').innerHTML)),'a weight switch is offered')});
  });
  await t('the cycle never appears: with it on, the month, its screens and its picture are the same to the letter',async()=>{
    const all=()=>ev(()=>{const r=recapMonth('2026-12');return JSON.stringify(r)+r.screens.map(k=>JSON.stringify(RECAP_SCREENS[k](r)).replace(/bm\d+|dzh\d+/g,'')).join('')+JSON.stringify(recapShareSpec(r,['wt','sleep','food'],'post'))});
    const a=await all();
    await with_("ST.cycle={has:{v:true,at:1},periods:[{id:'p1',from:'2026-12-03',to:'2026-12-07'}],days:[{id:'d1',date:'2026-12-04',flow:2}]}",async()=>is(await all()===a,true,'something moved with the cycle'));
    const src=['domain/recap.js','ui/screen-recap.js','domain/recap-facts.js','ui/screen-recap-facts.js'].map(f=>require('fs').readFileSync(require('path').join(__dirname,'..','public','js',f),'utf8')).join('').replace(/\/\*[\s\S]*?\*\//g,'');
    ok(!/cycle/i.test(src),'the recap reads the cycle');
  });

  await t('the picture has no weight, sleep or food until each is turned on, and only for this month',async()=>{
    const spec=()=>ev(()=>{const r=recapMonth('2026-12');return JSON.stringify(recapShareSpec(r,recapShOn('2026-12'),'post'))});
    const a=await spec();ok(!/kcal|sleep|weight, kg|6:53|2,100/.test(a),a);
    await ev(()=>{NAV=[];go('recapShare',{ym:'2026-12'})});
    await pg.click('.swrow >> nth=1');is(await ev(()=>recapShOn('2026-12')),['sleep']);
    const b=await spec();ok(/6:53/.test(b)&&!/kcal|weight, kg/.test(b),b);
    is(await ev(()=>recapShOn('2027-01')),[],'the next month starts private again');
    await ev(()=>viewSet('share.mo.on',''));
  });
  for(const lang of['en','uk'])await t(lang+': nothing in the picture is cut or crosses its frame, in any shape, with everything on it',async()=>{
    const bad=await ev(async lang=>{const L=ST.settings.lang;ST.settings.lang=lang;await document.fonts.ready;const r=recapMonth('2026-12'),out=[];
      for(const f of['story','post','square'])for(const on of[[],['wt','sleep','food']]){const c=shareCanvas(recapShareSpec(r,on,f));if(c.shareOverflow.length||c.shareCut.length)out.push([f,on.length,c.shareOverflow,c.shareCut]);
        const B=c.shareBoxes,of=k=>B.filter(b=>b.b===k),bot=k=>Math.max(...of(k).map(b=>b.y1)),top=k=>Math.min(...of(k).map(b=>b.y0));
        if(!(bot('head')<top('num')&&bot('num')<top('lab')&&bot('lab')<top('cal')&&bot('cal')<top('items')&&bot('items')<top('foot')))out.push([f,on.length,'blocks touch',['head','num','lab','cal','items','foot'].map(k=>[k,Math.round(top(k)),Math.round(bot(k))])])}
      ST.settings.lang=L;return out},lang);
    is(bad,[]);
  });

  await t('the tip goes into the plan by the weekly report’s way in, stays after a reload of the screen, and Undo puts the plan back',async()=>{
    const plan=()=>ev(()=>JSON.stringify(ST.mesos.find(m=>m.active).days.map(d=>d.slots.map(s=>s.ws))));
    const dir=()=>ev(()=>{const m=ST.mesos.find(x=>x.active);return plannedDirect(m,weeklyNextWeek(m)).biceps});
    const was=await plan(), d0=await dir();
    await show('end');await pg.click('.rc-bot .k-btn.primary');
    is(await dir(),d0+2,'biceps sets next week');
    ok(/In the plan/.test(await show('end')),'the screen forgot it was added');
    ok(!await pg.$('.rc-bot .k-btn.primary'),'it can be added twice');
    await pg.click('.rc-done .k-btn');
    is(await plan(),was,'the plan after Undo');
    is(await ev(()=>[ST.recap['2026-12'].undone,typeof ST.recap['2026-12'].at]),[true,'number']);
  });
  await t('no plan, a plan that already gives enough, or an older month: no tip, and the way to the numbers stays',async()=>{
    const none=async()=>{is((await R()).tip,null);const s=await show('end');ok(!/Add to plan/.test(s)&&/All numbers/.test(s)&&/December/.test(s),s)};
    await with_("ST.mesos.forEach(m=>{m.active=false})",none);
    await with_("(()=>{const m=ST.mesos.find(x=>x.active),w=weeklyNextWeek(m);for(let i=0;i<12;i++)weeklySlotsOf(m,'biceps').forEach(o=>setPlannedFrom(m,o.di,o.si,w,SLOT_MAX));if(plannedDirect(m,w).biceps<10){const s=weeklySlotsOf(m,'biceps')[0];for(let k=0;k<3;k++)m.days[s.di].slots.push(JSON.parse(JSON.stringify(m.days[s.di].slots[s.si])))}})()",async()=>{
      must(await ev(()=>{const m=ST.mesos.find(x=>x.active);return plannedDirect(m,weeklyNextWeek(m)).biceps})>=10,'the plan still gives biceps too little');await none()});
    is(await ev(()=>recapMonth('2026-11').tip),null,'November');
  });

  await t('the month still going is told up to today, held against no other, and grows with the days',async()=>{
    await pg.clock.setSystemTime(new Date('2026-12-09T19:00:00Z'));await with_("ST.sessions=ST.sessions.filter(s=>s.date<='2026-12-09')",async()=>{
      is(await ev(()=>recapMonths()[0]),'2026-12');const r=await R();is([r.now,r.gym.n,r.gym.prev,r.mus,r.tip,r.range.to],[true,2,null,null,null,'2026-12-09']);
      const s=await show('gym');ok(s.includes('December 2026 so far')&&!/November/.test(s),s);is(await ev(()=>recapDue()),null)});
    await pg.clock.setSystemTime(new Date('2027-01-02T09:00:00Z'));
  });
  await t('the card stands in Statistics for the first week of the month and is put away for good, on the other device too',async()=>{
    const due=async d=>{await pg.clock.setSystemTime(new Date(d+'T09:00:00Z'));return ev(()=>recapDue())};
    is([await due('2027-01-01'),await due('2027-01-07'),await due('2027-01-08')],[YM,YM,null]);await due('2027-01-02');
    await ev(()=>{TAB='prog';NAV=[];viewSet('stats.scope','all');render()});const card='.rchide[aria-label="Hide the monthly recap"]';ok(await pg.$(card),'no card');   // the year's card stands beside it until 14 January
    
    const other=await ev(()=>JSON.stringify(ST));
    await pg.click(card);ok(!await pg.$(card),'the card is still there');
    is(await ev(()=>ST.recap['2026-12'].closed),true);
    for(const flip of[false,true])is(await ev(([o,flip])=>{const a=JSON.parse(JSON.stringify(ST)),b=JSON.parse(o);const m=flip?syncMerge(b,a,0):syncMerge(a,b,0);return(m&&m.recap||{})['2026-12'].closed},[other,flip]),true,'merged with a device that had not closed it');
    ok(await ev(()=>SYNC_DECISIONS.some(p=>p.join('.')==='recap.*')),'recap is not a decision the push guards');
    ok(await pg.$('[onclick="go(\'recapList\')"]'),'the way to past months went with the card');
    is(await ev(()=>recapMonths()),['2026-12','2026-11','2026-10'],'months that have a story');
    await ev(()=>{delete ST.recap;save()});
  });

  await t('a tap on the right goes on, on the left goes back, and a stopped app comes back to the same screen',async()=>{
    await open();const at=()=>ev(()=>[...document.querySelectorAll('.rc-seg i.on')].length);
    is(await at(),1);await pg.touchscreen.tap(330,500);is(await at(),2);await pg.touchscreen.tap(330,500);is(await at(),3);await pg.touchscreen.tap(40,500);is(await at(),2);
    await pg.waitForTimeout(800);is(await ev(()=>viewOf('recap.at','')),'2026-12:rec');
    await ev(()=>{render()});is(await at(),2,'after a redraw');
    await ev(()=>recapStep(1));await ev(()=>window.dispatchEvent(new Event('pagehide')));is(await ev(()=>viewOf('recap.at','')),'2026-12:things','a step just before the app is stopped');
    await open();is(await at(),1,'opened again from the card it starts over');
  });
  await t('X and a swipe down close the story where one was; a short pull does not; a sideways swipe steps',async()=>{
    const drag=(dx,dy)=>ev(([dx,dy])=>{const r=document.querySelector('.rcs'),T=(x,y)=>new Touch({identifier:1,target:r,clientX:x,clientY:y});
      const f=(n,l)=>r.dispatchEvent(new TouchEvent(n,{bubbles:true,cancelable:true,touches:l,changedTouches:l}));
      f('touchstart',[T(200,300)]);for(let i=1;i<=6;i++)f('touchmove',[T(200+dx*i/6,300+dy*i/6)]);f('touchend',[])},[dx,dy]);
    for(const how of['x','swipe']){
      await ev(()=>{TAB='prog';NAV=[];viewSet('stats.scope','all');render();window.scrollTo(0,500)});await pg.waitForTimeout(450);const y=await ev(()=>Math.round(scrollY));must(y>=400,'the page is too short');
      await ev(()=>recapOpen('2026-12'));await pg.waitForTimeout(450);
      if(how==='x')await pg.click('.rc-hd button:last-child');else{await drag(0,50);ok(await pg.$('#view .rcs'),'closed by a short pull');await drag(-120,5);is(await ev(()=>RECAP_NOW.i),1,'sideways');await pg.waitForTimeout(400);await drag(4,200)}
      await pg.waitForTimeout(450);ok(!await pg.$('#view .rcs'),how+' did not close');is(await ev(()=>TAB),'prog');ok(Math.abs(await ev(()=>scrollY)-y)<=4,how+': the page is at '+await ev(()=>scrollY)+', it was at '+y);
    }
  });
  await t('VoiceOver: every screen has its place, its picture in words and named buttons; the ends do not step past',async()=>{
    for(const k of['gym','rec','things','mus','sp-run','sp-swim','wt','sleep','end']){await show(k);
      is(await ev(()=>document.querySelector('.rc-shot').hidden),['wt','sleep','end'].includes(k),k+': Share');
      const a=await ev(()=>({step:document.querySelector('.rc-text .vh').textContent,img:(document.querySelector('.rc-stage[role=img]')||{getAttribute:()=>null}).getAttribute('aria-label'),
        no:[...document.querySelectorAll('.rcs button')].filter(b=>!(b.getAttribute('aria-label')||b.innerText).trim()).length,l:document.querySelector('.rc-tap.l').disabled,r:document.querySelector('.rc-tap.r').disabled}));
      ok(/^Screen \d of 9$/.test(a.step),a.step);ok(a.img||k==='end',k+' has no words for its picture');is(a.no,0,k+' buttons without a name');is([a.l,a.r],[k==='gym',k==='end'],k)}
  });
  await t('with reduce-motion the screens change and nothing moves; without it the same 31 tiles travel',async()=>{
    const run=async()=>{await open();await pg.waitForTimeout(500);return ev(()=>{recapStep(1);return[...document.querySelectorAll('.rcs .rc-t')].filter(e=>e.getAnimations().some(a=>a instanceof Animation&&!(a instanceof CSSTransition))).length})};
    is(await run(),31);
    await pg.emulateMedia({reducedMotion:'reduce'});is(await run(),0);is(await ev(()=>document.getAnimations().filter(a=>a.playState==='running'&&a.effect.target.closest('.rcs')&&!(a instanceof CSSTransition)).length),0);
    await pg.emulateMedia({reducedMotion:'no-preference'});
  });
  await t('all the numbers of the month are on their own screen',async()=>{
    await ev(()=>{NAV=[];go('recapNums',{ym:'2026-12'})});const s=(await ev(()=>document.querySelector('#view').innerText)).replace(/\s+/g,' ');
    ['4','November: 2','44','2,100','160 g','6:53','80 kg','79 kg','1 of 2','62.5 kg'].forEach(w=>ok(s.includes(w),'no '+w+' in '+s));
  });
  /* By hand. The watch adds strength on 8 Dec (logged that day: the same workout), twice on 10 Dec (45 and 10 min, one
     visit) and on 17 Dec (50 min); 4 + 2 = 6 workouts, 4 × 60 + 45 + 10 + 50 = 345 min; November 2 + 1 = 3. It knows no
     weight and no sets: 4 × 11 = 44 sets and 18 676 kg stay. On 20 Dec a triathlon left a piece with nothing in it. */
  const W="const w=(id,date,dur,x)=>Object.assign({id,date,type:'strength',dur},x);ST.activities.push(w('w1','2026-12-08',55),w('w2','2026-12-10',45),w('w3','2026-12-10',10),w('w4','2026-12-17',50),w('w5','2026-11-05',40),w('p1','2026-12-20',0,{type:'run',multi:'garmin:1'}),w('p2','2026-12-20',0,{multi:'garmin:1'}))";
  await t('a gym workout only the watch recorded is a gym workout, once a day, with no weight made up for it',async()=>{
    await with_(W,async()=>{
      const r=await R(), S=r.sum.cur;
      is([r.gym.n,r.gym.prev,S.workouts,S.minutes,S.sets,S.volume],[6,3,6,345,44,18676]);
      is(r.days.filter(d=>d.trained).map(d=>d.n),[1,8,10,15,17,22],'the days of the calendar');
      is([r.rec.n,r.mus.all.map(x=>[x.m,x.v]),r.things.map(x=>x.kg)],[2,[['chest',7.2],['biceps',2.7]],[5480,18676]],'records, muscles, weight');
      ok((await show('gym')).includes('3 more than in November'),await text());
      await ev(()=>{NAV=[{screen:'recapList'}];render()});const l=(await ev(()=>document.querySelector('#view').innerText)).replace(/\s+/g,' ');
      ok(/December 2 runs(,| and) 1 swim 6 workouts/.test(l),l);
    });
    await with_("ST.sessions[2].frag={ok:false};"+W,async()=>is((await R()).gym.n,6,'a day whose logged workout does not count has the watch\'s'));
  });
  await t('a year of the watch alone has its gym, and no line about sets, records or weight it cannot know',async()=>{
    await with_("ST.sessions=[];ST.activities=[];"+W,async()=>{
      const r=await R();is([r.gym.n,r.gym.prev,r.sum.cur.minutes,r.rec,r.mus,r.things,r.tip],[3,null,160,null,null,null,null]);
      ok((await show('gym')).includes('3 gym workouts'),await text());
      await ev(()=>{NAV=[{screen:'recapNums',params:{ym:'2026-12'}}];render()});const l=(await ev(()=>document.querySelector('#view').innerText)).replace(/\s+/g,' ');
      ok(l.includes('2 h 40 min')&&!/Sets/.test(l),l);
    });
  });
  await t('a piece of a triathlon with no time and no distance is not a run; a run typed in without them is',async()=>{
    await with_(W,async()=>{const r=await R();is([r.acts.length,r.sports.map(x=>[x.k,x.n])],[3,[['run',2],['swim',1]]])});
    await with_("ST.activities.push({id:'h',date:'2026-12-20',type:'run'},{id:'q',date:'2026-12-21',type:'run',dur:3,multi:'garmin:1'})",async()=>is((await R()).sports[0].n,4));
  });
  await t('no page errors',async()=>is(P.errors,[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
