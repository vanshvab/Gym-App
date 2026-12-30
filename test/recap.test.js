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
    /* By hand: 5 + 5 km of runs are 25 laps of 400 m, near no place; the 1 km swim is 20 lengths of 50 m. One screen each. */
    is(r.screens,['gym','weeks','fact','far','far1','rec','mus','wt','sleep','end'],'the screens');
    is(r.fars.map(x=>[x.kind,x.km,x.f.id,x.f.n]),[['run',10,'lap',25],['swim',1,'pool',20]],'the distances');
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
  await t('the screens say those figures',async()=>{
    const want={gym:['4','gym workouts','2 more than in November. Plus 2 runs and 1 swim.'],rec:['2','exercises with a new record','2 more than in November.','60 → 62.5 kg × 10','+2.5 kg'],
      mus:['1 of 2','muscle in the growth zone','2.7 of 10'],wt:['−1 kg','weight over the month','80 kg','79 kg','2,100','160 g','Over 5 days'],sleep:['6:53','of sleep a night','1 night under 6 hours'],end:['+2','biceps in January','It was 2.7 a week in December, and growth starts from 10.','Add to plan','Share','All numbers']};
    for(const k of Object.keys(want)){const s=await show(k);want[k].forEach(w=>ok(s.replace(/\s/g,' ').includes(w)||s.replace(/\s/g,'').includes(w.replace(/\s/g,'')),k+' does not say «'+w+'»: '+s))}
    const c=await ev(()=>{viewSet('recap.at','2026-12:gym');render();return{on:document.querySelectorAll('.rc-t.on').length,mix:document.querySelectorAll('.rc-t.mix').length,bar:document.querySelectorAll('.rc-t.on u').length,all:document.querySelectorAll('.rc-t').length}});
    is(c,{on:4,mix:2,bar:1,all:31},'the calendar: gym days, other sport, both on the 8th');
  });
  /* 1 December 2026 is a Tuesday. The weeks whose Thursday is in December: 30 Nov–6 Dec, 7–13, 14–20, 21–27; 28 Dec–3 Jan has
     not ended on 2 January. A session of 11 sets on the 1st, 8th, 15th and 22nd. Food: five days in the first week, 2100.
     Weight: 79 + 0.75^6 = 79.18 on the 6th, + 0.75^13 = 79.02 on the 13th, 79.0 after. Sleep: (5·420 + 300)/6 = 400, then 420
     for 7–13 and for the three nights of 14–16. */
  const wk=(key,v)=>ev(a=>{viewSet(a[0],a[1])},[key,v]);
  await t('the month by weeks, each worked out by hand: whole weeks only, one on the edge goes to the month of its Thursday, one not ended waits',async()=>{
    const w=(await R()).weeks, col=k=>w.map(x=>x[k]);
    is(w.map(x=>x.from+' '+x.to),['2026-11-30 2026-12-06','2026-12-07 2026-12-13','2026-12-14 2026-12-20','2026-12-21 2026-12-27']);
    is([col('n'),col('sets'),col('acts')],[[1,1,1,1],[11,11,11,11],[1,2,0,0]]);
    is([col('kcal'),col('kg'),col('sleep')],[[2100,null,null,null],[79.2,79,79,79],[400,420,420,null]]);
    /* 26 Oct – 1 Nov has its Thursday in October */
    is(await ev(()=>recapWeeks(monthRange('2026-11')).map(x=>x.from.slice(5))),['11-02','11-09','11-16','11-23']);
  });
  await t('a week says what its weekly report says, and opens it; Back returns to the weeks',async()=>{
    await wk('recap.wk','');await wk('recap.wkm','sets');
    const x=await ev(()=>recapMonth('2026-12').weeks.map(w=>{const f=weeklyFacts(w.from);
      return[[w.to,w.n,w.kcal,w.kg,w.sleep==null?null:weeklyR(w.sleep/60,1)],[f.to,f.sessions.done,f.food&&f.food.kcal,f.weight&&f.weight.trend,f.recovery&&f.recovery.sleep?f.recovery.sleep.now:null]]}));
    must(x.length===4);x.forEach(p=>is(p[0],p[1]));
    const s=(await show('weeks')).replace(/[\u00a0\u202f\u2009]/g,' ');['11 sets in the week','30 November – 6 December','+1 other workout','Kcal 2,100','79.2 kg','6:40'].forEach(w=>ok(s.includes(w),'no '+w+' in '+s));
    ok(!/most this month/.test(s),'four equal weeks have a best one');
    is(await ev(()=>[document.querySelectorAll('.rcs .rc-t').length,document.querySelectorAll('.rcs .rc-wk').length]),[31,4],'tiles, weeks');
    await pg.click('.rcs .rc-wk:nth-of-type(2)');await pg.waitForTimeout(700);
    ok(/7 – 13 December.*\+2 other workouts/.test((await text()).replace(/[\u00a0\u202f\u2009]/g,' ')),'the second week is not told: '+await text());
    await pg.click('.rcs .rc-bot .k-btn');await pg.waitForSelector('.wk-range');
    is(await ev(()=>NAV[NAV.length-1].params.from),'2026-12-07');await ev(()=>navBack());await pg.waitForSelector('.rcs');is(await ev(()=>[...document.querySelectorAll('.rcs .rc-wk')].map(b=>b.getAttribute('aria-pressed'))),['false','true','false','false'],'Back, the week chosen');
  });
  await t('the switch of the weeks: columns in proportion from zero, the weight as marks, the tone of its area; a week with nothing has no column',async()=>{
    await with_("ST.sessions=ST.sessions.filter(s=>s.date!=='2026-12-08');ST.sessions.find(s=>s.date==='2026-12-15').entries.pop();ST.profile.bw.forEach(b=>{if(b.date>='2026-12-07')b.kg=77})",async()=>{
      /* 11, 0, 8 and 11 sets */
      const bars=()=>ev(()=>[...document.querySelectorAll('.rcs .rc-t:not(.ghost)')].map(e=>e.offsetHeight));
      await wk('recap.wk','');await wk('recap.wkm','sets');await show('weeks');let h=await bars();is(h.length,4);ok(Math.abs(h[2]/h[0]-8/11)<.02&&h[1]===8&&h[3]===h[0],'sets '+h);
      const tap=async k=>{await pg.click('#seg-recap-wkm [data-v="'+k+'"]');await pg.waitForTimeout(700);return[await bars(),await ev(()=>document.querySelector('.rcs').dataset.a)]};
      let r=await tap('kg');is(r,[[8,8,8,8],'food']);
      const y=await ev(()=>[...document.querySelectorAll('.rcs .rc-t:not(.ghost)')].map(e=>e.offsetTop));ok(y[0]<y[1]&&y[1]<=y[3],'a lower weight stands higher '+y);
      r=await tap('kcal');is([r[0].length,r[1]],[1,'food']);is(await ev(()=>document.querySelector('.rc-num').textContent),'2,100','the week with food is the one told');
      r=await tap('sleep');is([r[0].length,r[1]],[3,'health']);ok(Math.abs(r[0][0]/r[0][1]-400/420)<.02,'sleep '+r[0]);
    });
    await wk('recap.wkm','sets');
  });
  await t('the weeks on the narrowest phone: figures keep inside their place, a weight over 100 kg and five-figure calories included; every tap is 44 px',async()=>{
    const over=()=>ev(()=>{const w=e=>{const g=document.createRange();g.selectNodeContents(e);return g.getBoundingClientRect().width};
      const L=[...document.querySelectorAll('.rcs .rc-wr>div')].filter(d=>[...d.querySelectorAll('b')].some(b=>w(b)>d.clientWidth-8)).map(d=>d.textContent);
      const C=[...document.querySelectorAll('.rcs .rc-wk')].map(b=>{const g=document.createRange();g.selectNodeContents(b.querySelector('b'));return g.getBoundingClientRect()});
      const clip=[...document.querySelectorAll('.rcs .rc-wk b')].filter(b=>{const c=b.parentNode;return b.scrollWidth>b.clientWidth||getComputedStyle(c).overflow!=='visible'}).map(b=>b.textContent);
      return{L,clip,C:C.filter((r,i)=>i&&r.left<C[i-1].right+2||r.right>innerWidth-14).length,low:[...document.querySelectorAll('.rcs .rc-main button')].filter(b=>b.offsetHeight<44||b.offsetWidth<44).map(b=>b.textContent),main:(m=>m.scrollHeight-m.clientHeight)(document.querySelector('.rcs .rc-main'))}});
    try{await pg.setViewportSize({width:320,height:568});await with_("ST.profile.bw.forEach(b=>{b.kg+=63});ST.food.log=ST.food.log.concat(ST.food.log.map(f=>Object.assign({},f,{id:f.id+'b',date:addDays(f.date,7)})));ST.food.log.forEach(f=>{f.per.kcal*=5.1})",async()=>{
      for(const k of['sets','kcal','kg','sleep']){await wk('recap.wkm',k);await show('weeks');is(await over(),{L:[],clip:[],C:0,low:[],main:0},k)}});
      /* October 2026 has five Thursdays */
      await with_("for(let i=1;i<=31;i++){const d='2026-10-'+String(i).padStart(2,'0');ST.daily[d]={sleep:{total:420}};ST.food.log.push({id:'o'+i,date:d,t:720,name:'x',g:100,per:{kcal:3430,p:150,c:100,f:50},nut:{},meal:'x'});if(i%7===2)ST.sessions.push(Object.assign(JSON.parse(JSON.stringify(ST.sessions[0])),{id:'o'+i,date:d}))}",async()=>{for(const [w,h] of[[320,568],[375,667]]){await pg.setViewportSize({width:w,height:h});for(const k of['sets','kcal','sleep']){await wk('recap.wkm',k);
        await ev(()=>{viewSet('recap.at','2026-10:weeks');NAV=[{screen:'recap',params:{ym:'2026-10'}}];render()});is(await ev(()=>document.querySelectorAll('.rcs .rc-wk').length),5);is(await over(),{L:[],clip:[],C:0,low:[],main:0},'five weeks '+w+' '+k)}}})}
    finally{await wk('recap.wkm','sets');await pg.setViewportSize({width:390,height:844})}
  });
  await t('a weekly report opened from the weeks has no "next week" that does nothing',async()=>{
    await ev(()=>{NAV=[{screen:'weekly',params:{from:'2026-12-21'}}];render()});
    is(await ev(()=>[...document.querySelectorAll('.wk-step')].map(b=>b.disabled)),[false,true]);
    await ev(()=>{NAV=[{screen:'weekly',params:{from:'2026-12-07'}}];render()});is(await ev(()=>[...document.querySelectorAll('.wk-step')].map(b=>b.disabled)),[false,false]);
  });
  await t('the weeks keep quiet: no weight under 18, no figure from three days of food or two nights, no screen for one week alone',async()=>{
    /* An account under 18 is stopped (adults-only.test.js); here the calmer limits under that screen are seen to hold by themselves. */
    await with_("window.ageBlocked=()=>false;ST.profile.born=2010",async()=>{is((await R()).weeks.map(x=>x.kg),[null,null,null,null]);await wk('recap.wkm','kg');const s=await show('weeks');ok(!/kg|weight/i.test(s)&&/sets in the week/.test(s),'a weight: '+s);await wk('recap.wkm','sets')});
    await with_("ST.food.log=ST.food.log.slice(0,3);delete ST.daily['2026-12-16']",async()=>{const w=(await R()).weeks;is([w[0].kcal,w[2].sleep],[null,null]);ok(!/Kcal/.test(await show('weeks')),'a figure no week has')});
    await with_("ST.sessions=ST.sessions.filter(s=>s.date<'2026-12-02');ST.activities=[];ST.daily={};ST.profile.bw=[]",async()=>{const r=await R();is(r.weeks,null);ok(!r.screens.includes('weeks'))});
    await with_("ST.activities.forEach(a=>{a.date=addDays(a.date,14)})",async()=>{const s=(await ev(()=>viewSet('recap.wk','2026-12-21')),await show('weeks'));must(/21/.test(s));await with_("ST.sessions=ST.sessions.filter(s=>s.date<'2026-12-21')",async()=>ok(/\+2 other workouts/.test(await show('weeks')),'a week of other sport without the gym says nothing of it'));await wk('recap.wk','')});
    await with_("ST.sessions=[];ST.daily={};ST.profile.bw=[];ST.food.log=[]",async()=>{const s=await show('weeks');ok(/2 workouts in the week/.test(s)&&/7/.test(s),'other sport alone: '+s)});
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
    await with_("ST.daily={};ST.profile.bw=[];ST.food.log=[]",async()=>{is((await R()).screens,['gym','weeks','fact','far','far1','rec','mus','end']);await open();
      is(await ev(()=>document.querySelectorAll('.rc-seg i').length),8,'segments')});
  });
  const BARE="ST.sessions=[];ST.activities=[];ST.daily={};ST.profile.bw=[];ST.food.log=[];";
  await t('a month of food alone tells the food; a month of runs alone counts the runs; an empty month offers nothing',async()=>{
    await with_("ST.sessions=[];ST.activities=[];ST.daily={};ST.profile.bw=[]",async()=>{is((await R()).screens,['wt','end']);
      const s=await show('wt');ok(/2,100/.test(s)&&/calories a day/.test(s)&&!/kg/.test(s),s);ok(!/Add to plan|workout/.test(await show('end')),'a tip or workouts out of nothing')});
    await with_(BARE+"ST.activities=[{id:'r',date:'2026-12-06',type:'run',dist:5,dur:30}]",async()=>{is((await R()).screens,['gym','far','end']);
      const s=await show('gym');ok(/^.*1 workout in the month 1.run\./.test(s.replace(/\u00a0/g,' ')),s);is(await ev(()=>document.querySelectorAll('.rc-t.on').length),1,'the run on the calendar')});
    await with_(BARE,async()=>{is([(await R()).screens,await ev(()=>recapDue()),await ev(()=>recapMonths())],[[],null,[]]);
      await ev(()=>{TAB='prog';NAV=[];render()});ok(!await pg.$('.rcopen'),'a card for an empty month');
      await ev(()=>{NAV=[{screen:'recap',params:{ym:'2026-12'}}];render()});ok(await pg.$(':is(#view,#pinhost) .k-back'),'an empty month has no way back')});
  });
  await t('someone under 18 sees no weight: not in the story, the numbers or the picture',async()=>{
    /* An account under 18 is stopped (adults-only.test.js); here the calmer limits under that screen are seen to hold by themselves. */
    await with_("window.ageBlocked=()=>false;ST.profile.born=2010",async()=>{must(await ev(()=>ageMinorNow()),'the profile is not read as a minor');
      const r=await R();is(r.wt,null);ok(!/weight/i.test(await show('wt')),'the food screen names weight');
      ok(!await ev(()=>/kg\b/.test(JSON.stringify(recapShareSpec(recapMonth('2026-12'),['wt'],'post').items))),'weight in the picture');
      await ev(()=>{NAV=[];go('recapShare',{ym:'2026-12'})});ok(!await ev(()=>/recapTogWt/.test(document.querySelector('#view').innerHTML)),'a weight switch is offered')});
  });
  await t('the cycle never appears: with it on, the month, its screens and its picture are the same to the letter',async()=>{
    const all=()=>ev(()=>{const r=recapMonth('2026-12');return JSON.stringify(r)+r.screens.map(k=>JSON.stringify(RECAP_SCREENS[k](r)).replace(/bm\d+|dzh\d+/g,'')).join('')+JSON.stringify(recapShareSpec(r,['wt','sleep','food'],'post'))});
    const a=await all();
    await with_("ST.cycle={has:{v:true,at:1},periods:[{id:'p1',from:'2026-12-03',to:'2026-12-07'}],days:[{id:'d1',date:'2026-12-04',flow:2}]}",async()=>is(await all()===a,true,'something moved with the cycle'));
    const src=['domain/recap.js','ui/screen-recap.js'].map(f=>require('fs').readFileSync(require('path').join(__dirname,'..','public','js',f),'utf8')).join('').replace(/\/\*[\s\S]*?\*\//g,'');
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
    is(await at(),1);await pg.touchscreen.tap(330,500);is(await at(),2);await pg.touchscreen.tap(330,170);is(await at(),3);/* the four things are buttons since 30 Dec: a tap beside them steps */await pg.touchscreen.tap(40,170);is(await at(),2);
    await pg.waitForTimeout(800);is(await ev(()=>viewOf('recap.at','')),'2026-12:weeks');
    await ev(()=>{render()});is(await at(),2,'after a redraw');
    await ev(()=>recapStep(1));await ev(()=>window.dispatchEvent(new Event('pagehide')));is(await ev(()=>viewOf('recap.at','')),'2026-12:fact','a step just before the app is stopped');
    await open();is(await at(),1,'opened again from the card it starts over');
  });
  await t('X and a swipe down close the story where one was; a short pull does not; a sideways swipe steps',async()=>{
    const drag=(dx,dy)=>ev(([dx,dy])=>{const r=document.querySelector('.rcs'),T=(x,y)=>new Touch({identifier:1,target:r,clientX:x,clientY:y});
      const f=(n,l)=>r.dispatchEvent(new TouchEvent(n,{bubbles:true,cancelable:true,touches:l,changedTouches:l}));
      f('touchstart',[T(200,300)]);for(let i=1;i<=6;i++)f('touchmove',[T(200+dx*i/6,300+dy*i/6)]);f('touchend',[])},[dx,dy]);
    for(const how of['x','swipe']){
      await ev(()=>{TAB='prog';NAV=[];viewSet('stats.scope','all');render();window.scrollTo(0,500)});await pg.waitForTimeout(450);const y=await ev(()=>Math.round(scrollY));must(y>=400,'the page is too short');
      await ev(()=>recapOpen('2026-12'));await pg.waitForTimeout(450);
      if(how==='x')await pg.click('.rc-x[data-back]');else{await drag(0,50);ok(await pg.$('#view .rcs'),'closed by a short pull');await drag(-120,5);is(await ev(()=>RECAP_NOW.i),1,'sideways');await pg.waitForTimeout(400);await drag(4,200)}
      await pg.waitForTimeout(450);ok(!await pg.$('#view .rcs'),how+' did not close');is(await ev(()=>TAB),'prog');ok(Math.abs(await ev(()=>scrollY)-y)<=4,how+': the page is at '+await ev(()=>scrollY)+', it was at '+y);
    }
  });
  await t('VoiceOver: every screen has its place, its picture in words and named buttons; the ends do not step past',async()=>{
    for(const k of['gym','weeks','fact','far','far1','rec','mus','wt','sleep','end']){await show(k);
      const a=await ev(()=>({step:document.querySelector('.rc-text .vh').textContent,img:(document.querySelector('.rc-stage[role=img],.rcs .rc-wk')||{getAttribute:()=>null}).getAttribute('aria-label')||(document.querySelector('.rc-thg')||{}).innerText,
        no:[...document.querySelectorAll('.rcs button')].filter(b=>!(b.getAttribute('aria-label')||b.innerText).trim()).length,l:document.querySelector('.rc-tap.l').disabled,r:document.querySelector('.rc-tap.r').disabled}));
      ok(/^Screen \d+ of 10$/.test(a.step),a.step);ok(a.img||k==='end',k+' has no words for its picture');is(a.no,0,k+' buttons without a name');is([a.l,a.r],[k==='gym',k==='end'],k)}
  });
  /* Ivan, 28 Dec: the drawn animals with a true fact in the monthly report too. December by hand, weight × reps of the working sets:
     1st 60×8×8 + 20×8×3 = 4,320; 8th 62.5×8×8 + 480 = 4,480; 15th 4,000 + 22×6×3 = 4,396; 22nd 62.5×10×8 + 480 = 5,480; 18,676 kg. */
  await t('the month\'s 18,676 kg are told as one of the drawn things, with its fact, its arithmetic and its picture',async()=>{
    const f=(await R()).fact;is(f.total,18676,'the month\'s kilograms');
    ok(Math.abs(f.n-18676/f.kg)<1e-9,'the count is the kilograms over the thing\'s own weight: '+f.n+' for '+f.kg+' kg');
    await ev(id=>viewSet('recap.thing',id),f.id);
    const s=await show('fact'), q=await ev(()=>({src:(document.querySelector('.rc-art')||{}).getAttribute&&document.querySelector('.rc-art').getAttribute('src'),
      fact:(document.querySelector('.rc-fact')||{}).textContent||'',calc:(document.querySelector('.rc-calc')||{}).textContent||'',img:document.querySelector('.rc-stage[role=img]')&&document.querySelector('.rc-stage[role=img]').getAttribute('aria-label')}));
    ok(/19 t lifted in December/.test(s.replace(/\u00a0/g,' ')),s);
    ok(q.src&&q.src.indexOf('img/things/'+f.scene+'.')===0,'the picture of the pick: '+q.src+' for '+f.scene);
    ok(q.fact.length>10,'no fact under the noun');ok(/^18[ ,\u00a0\u202f]?676 kg ÷ /.test(q.calc),q.calc);ok(q.img&&/^Picture: /.test(q.img),'no words for the picture');
  });
  /* Ivan, 30 Dec: several beside each other. By hand: 18,676 ÷ 1,540 = 12.1 cars, ÷ 6,000 = 3.1 elephants, said "3". */
  await t('the month\'s weight stands beside several things; its Share opens the picture of the one chosen',async()=>{
    await ev(()=>viewSet('recap.thing','all'));const s=(await show('fact')).replace(/\s+/g,' ');
    ok(/≈ 12 cars/.test(s)&&/≈ 3 African elephants/.test(s)&&/lifted in December/.test(s),s);is(await ev(()=>[document.querySelectorAll('.rc-thg').length,document.querySelector('.rc-shot').hidden]),[4,false]);
    await show('gym');is(await ev(()=>document.querySelector('.rc-shot').hidden),true,'Share on a screen that has none');
    await show('fact');await ev(()=>document.querySelector('.rc-shot').click());await pg.waitForSelector('#rcthimg[src]');is(await ev(()=>NAV[NAV.length-1]),{screen:'recapThing',params:{ym:'2026-12'}});
  });
  await t('a month of runs tells its kilometres as a real distance with the place drawn',async()=>{
    await with_(BARE+"ST.activities=[{id:'r1',date:'2026-12-06',type:'run',dist:21.1,dur:120}]",async()=>{
      const r=await R();is([r.far.kind,r.far.km],['run',21.1]);const s=await show('far');
      ok(/21\.1 ?km/.test(s.replace(/\u00a0/g,' ')),s);ok(/half marathon/i.test(s),'21.1 km is a half marathon: '+s);
      /* Ivan, 28 Dec: the animals in motion for runs and rides; a run as long as a race is the elephant breaking the tape */
      const pic=()=>ev(async()=>{const e=document.querySelector('.rc-art');await e.decode().catch(()=>{});return[e.getAttribute('src'),e.naturalWidth>0]});
      is(await pic(),['img/far/elephantrun.webp',true],'the half marathon\'s picture')});
    await with_(BARE+"ST.activities=[{id:'b1',date:'2026-12-06',type:'bike',dist:440,dur:900}]",async()=>{
      const r=await R();is(r.far&&r.far.kind,'bike');await show('far');
      is(await ev(async()=>{const e=document.querySelector('.rc-art');await e.decode().catch(()=>{});return[e.getAttribute('src'),e.naturalWidth>0]}),['img/far/giraffebike.webp',true],'a ride\'s picture')});
  });
  /* Ivan, 28 Dec: «по кілька заготовок, типу різних, щоб не повторювалося те саме». Worked out by hand: a month's number is
     year × 12 + month, so December 2025 is 24,312, January 2026 24,313, February 24,314; a ride takes picture 24,312 mod 3 = 0
     (the giraffe), then 1 (the tortoise), then 2 (the place). October to December 2026 are 24,322, 24,323, 24,324, so mod 3
     they are 1, 2, 0: a swim takes the hippo, the bathtub, then the pool; a 10 km run (25 laps, not a race) the alarm
     clock, the pile of trainers, then the picture of the place it is compared with. Side by side, never the same picture, and across the new year too. */
  await t('the recap takes turns among several pictures per sport, so two months side by side never show the same one',async()=>{
    const pic=ym=>ev(async ym=>{viewSet('recap.at',ym+':far');NAV=[{screen:'recap',params:{ym}}];render();const e=document.querySelector('.rc-art');await e.decode().catch(()=>{});return[e.getAttribute('src'),e.naturalWidth>0]},ym);
    await with_(BARE+"ST.activities=[{id:'b1',date:'2025-12-06',type:'bike',dist:440,dur:900},{id:'b2',date:'2026-01-06',type:'bike',dist:440,dur:900},{id:'b3',date:'2026-02-06',type:'bike',dist:440,dur:900}]",async()=>{
      is(await pic('2025-12'),['img/far/giraffebike.webp',true],'December 2025');
      is(await pic('2026-01'),['img/far/tortoisebike.webp',true],'January 2026');
      const p=await pic('2026-02');ok(/^img\/(far|things)\/\w+\.webp$/.test(p[0])&&!/giraffebike|tortoisebike/.test(p[0])&&p[1],'February 2026, the place: '+p[0]);
    });
    await with_(BARE+"ST.activities=[{id:'s0',date:'2026-10-06',type:'swim',dist:1,dur:30},{id:'s1',date:'2026-11-06',type:'swim',dist:1,dur:30},{id:'s2',date:'2026-12-06',type:'swim',dist:1,dur:30}]",async()=>{
      is(await pic('2026-10'),['img/things/hippopool.webp',true],'a swim in October');
      is(await pic('2026-11'),['img/far/bathswim.webp',true],'a swim in November');
      is(await pic('2026-12'),['img/far/pool.webp',true],'a swim in December');
    });
    await with_(BARE+"ST.activities=[{id:'r0',date:'2026-10-06',type:'run',dist:10,dur:55},{id:'r1',date:'2026-11-06',type:'run',dist:10,dur:55},{id:'r2',date:'2026-12-06',type:'run',dist:10,dur:55}]",async()=>{
      is(await pic('2026-10'),['img/far/clockrun.webp',true],'a run in October');
      is(await pic('2026-11'),['img/far/shoepeak.webp',true],'a run in November');
      const dec=await ev(()=>{const f=recapMonth('2026-12').fars[0].f;return'img/far/'+FAR_ART[f.id]+'.webp'});
      ok(!/clockrun|shoepeak|elephantrun/.test(dec),dec);is(await pic('2026-12'),[dec,true],'a run in December, the place of its comparison');
    });
    /* A 10 km run in October takes the alarm clock (24,322 mod 3 = 1, the runs' list); 21.1 km in November is a half marathon
       (2.7 crossings of the Øresund Bridge, no whole number within 5 %), so the races' list, whose place 24,323 mod 3 = 2 is the alarm clock again: it steps on to place 0, the elephant. */
    await with_(BARE+"ST.activities=[{id:'r0',date:'2026-10-06',type:'run',dist:10,dur:55},{id:'r1',date:'2026-11-06',type:'run',dist:21.1,dur:120}]",async()=>{
      is(await pic('2026-10'),['img/far/clockrun.webp',true],'10 km in October');
      is(await pic('2026-11'),['img/far/elephantrun.webp',true],'a half marathon in November, not the alarm clock again');
    });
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
  await t('no page errors',async()=>is(P.errors,[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
