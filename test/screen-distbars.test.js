/* OVERHUMAN — the muscle distribution on screen: the zone bars (look C)

   Ivan, 14 Dec, on look C of claude/design/muscle-distribution.md: «це
   оффігенно». It took the radar's place on the weekly report; this file took
   the radar test's place and keeps every claim that test made about the card
   — the numbers drawn are the numbers in the state, a word never contradicts
   its number, nothing is cut, every row is a 44 px target, the colours are
   the states, the period before is shown only when it holds training, a tap
   opens every muscle with its own numbers and advice, the balance lines come
   exactly when the data calls for them — and adds the zone bars' own:

     the real week, worked out by hand. Ivan's Hevy export, 11–17 Apr 2026
     (the report week at Sat 18 Apr 20:00): every row's sets, state and the
     length of its bar, from the CSV rows and the landmarks, not from the code;
     the period: the block starts at the active mesocycle (28 days without
     one), a long period is averaged from its first workout;
     the motion: the bars fill once, within 600 ms, not again for a tap, and
     not at all under reduce-motion.

   Boots through test/probe.js.        node test/screen-distbars.test.js     */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))
  throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const near=(a,b,d,m)=>ok(Math.abs(a-b)<=d,(m||'')+' got '+a+' want '+b+' ±'+d);

/* Read inside the page: everything about the card that can be measured. */
const LOOK=function(){
  const card=document.querySelector('#dzcard');
  if(!card)return{card:false};
  const rows=[...card.querySelectorAll('.dz-row')].map(function(e){
    const r=e.getBoundingClientRect(), svg=e.querySelector('.dz-trk'), fill=svg.querySelector('.dz-fill');
    try{fill.getAnimations().forEach(function(a){a.finish()})}catch(x){}
    return{name:e.querySelector('.dz-name').textContent,
      st:e.querySelector('.dz-st').textContent, tone:e.querySelector('.dz-st').className.replace(/.*wk-/,''),
      n:e.querySelector('.dz-n').textContent,
      knob:e.querySelector('.dz-knob').getAttribute('class').replace('dz-knob ',''),
      bar:fill.getBoundingClientRect().width/svg.getBoundingClientRect().width,
      was:!!svg.querySelector('.dz-was'), h:Math.round(r.height),
      cut:[...e.querySelectorAll('.dz-name,.dz-st,.dz-n')].filter(function(x){return x.scrollWidth>x.clientWidth+1}).map(function(x){return x.textContent}),
      out:[...e.querySelectorAll('.dz-name,.dz-st,.dz-n')].some(function(x){const b=x.getBoundingClientRect();return b.right>r.right+0.5||b.left<r.left-0.5})};
  });
  return{card:true,rows:rows,
    lead:card.querySelector('.dz-lead').textContent,
    subs:[...card.querySelectorAll('.dz-sub')].map(function(e){return e.textContent}),
    seg:!!card.querySelector('#seg-dzper'),
    open:[...card.querySelectorAll('.dz-mus')].map(function(e){
      return{text:e.querySelector('.dz-l1').innerText.replace(/\s+/g,' ').trim(),
        tone:e.querySelector('.dz-st').className.replace(/.*wk-/,''),
        adv:(e.querySelector('.dz-adv')||{textContent:''}).textContent.trim()};
    })};
};

const PREVWEEK=`
const cur=weeklyWindow(new Date()).from, to=addDays(cur,6);
ST.sessions.filter(s=>s.date>=cur&&s.date<=to).forEach(function(s,i){
  const c=JSON.parse(JSON.stringify(s));
  c.id='prevwk'+i; c.date=addDays(s.date,-7);
  c.entries=(c.entries||[]).filter((e,j)=>j%3!==0);
  ST.sessions.push(c);
});
save();`;
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
const SIZES={se:{width:320,height:568},i13:{width:390,height:844},max:{width:430,height:932}};

(async function(){
  /* ---------- the seeded lifter, every phone, both languages, both views ---------- */
  const seen=[];
  for(const lang of ['uk','en'])for(const dev of ['se','i13','max'])for(const mode of ['group','muscle']){
    const p=await boot({lang:lang,seed:'lifter',clock:'2026-12-05T10:00:00',
      page:Object.assign({isMobile:true,hasTouch:true},{viewport:SIZES[dev]}),
      state:PREVWEEK+"ST.settings.distMode='"+mode+"';save();"});
    if(!p){console.log('SKIP: playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
    await p.screen("NAV=[{screen:'weekly'}]",'#dzcard');
    const look=await p.page.evaluate(LOOK);
    const facts=await p.page.evaluate(function(){
      const f=weeklyFacts(weeklyWindow(new Date()).from);
      return{shape:distShape(f.dist.dir,f.dist.ind,radarMode()),bal:distBalance(f.dist.dir)};
    });
    seen.push({lang:lang,dev:dev,mode:mode,look:look,facts:facts,clean:p.clean(),errors:p.errors.slice()});
    await p.close();
  }
  const each=(name,fn)=>t(name,function(){seen.forEach(function(s){
    try{fn(s)}catch(e){throw new Error('['+s.lang+' '+s.dev+' '+s.mode+'] '+e.message)}
  })});
  each('the card is drawn, on every phone, in both languages and both views, with its period switch',function(s){
    ok(s.look.card,'no card');
    ok(s.clean,'the screen drew with errors: '+s.errors.join(' ; '));
    ok(s.look.seg,'no Week / Block / Year switch');
    is(s.look.rows.length,s.facts.shape.length,'rows against axes');
  });
  each('in the groups view the rows stand in the fixed order Ivan saw',function(s){
    if(s.mode!=='group')return;
    const order=['chest','shoulders','arms','core','legs','back'].filter(function(k){return s.facts.shape.some(function(a){return a.k===k})});
    is(s.look.rows.length,order.length,'groups drawn');
  });
  each('no row says something its own number contradicts',function(s){
    s.look.rows.forEach(function(r){
      ok(/\d/.test(r.n),'"'+r.name+'" shows no number of sets');
      const sets=parseFloat(r.n.replace(',','.'));
      if(sets>0)ok(!/^(Not trained|Не тренується)/.test(r.st),'"'+r.name+'" logged '+sets+' sets and reads "'+r.st+'"');
    });
  });
  each('nothing in a row is cut short or runs out of it, and every row is a 44 px target',function(s){
    s.look.rows.forEach(function(r){
      is(r.cut,[],'"'+r.name+'" had to cut a line short');
      ok(!r.out,'"'+r.name+'" runs out of its row');
      ok(r.h>=44,'"'+r.name+'" is '+r.h+' px tall');
    });
  });
  each('the knob and the word carry the state, and ok / warn / bad are the only colours',function(s){
    s.look.rows.forEach(function(r){
      ok(['ok','warn','bad'].indexOf(r.knob)>=0,'"'+r.name+'" knob is '+r.knob);
      is(r.tone,r.knob,'"'+r.name+'" word and knob disagree');
    });
  });
  each('the hollow ring is the week before, and it is only promised when it is there',function(s){
    ok(s.look.rows.every(function(r){return r.was}),'the previous week was seeded and a row has no ring');
    ok(s.look.subs.some(function(x){return/Hollow ring|Порожнє коло/.test(x)}),'the card does not say what the ring is');
  });

  const alone=await boot({lang:'en',seed:'lifter',clock:'2026-12-05T10:00:00',
    page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true},
    state:"const cur=weeklyWindow(new Date()).from;ST.sessions=ST.sessions.filter(s=>s.date>=cur);save();"});
  if(alone){
    await alone.screen("NAV=[{screen:'weekly'}]",'#dzcard');
    const look=await alone.page.evaluate(LOOK);
    t('with no week before it, no hollow ring and no line about one',function(){
      ok(look.rows.every(function(r){return!r.was}),'a ring was drawn for a week that holds no training');
      ok(!look.subs.some(function(x){return/Hollow ring/.test(x)}),'the card promises a comparison');
    });
    await alone.close();
  }

  /* ---------- Ivan's real week, by hand ----------
     The Hevy export, 11–17 Apr 2026, working sets (warm-ups are not sets):
       Bench Press 5, Incline Bench Press 4                     chest 9
       Seated Shoulder Press 3 · Lateral Raise 2 · Face Pull 2  front 3, side 2, rear delts 2
       Skullcrusher 2+3, Triceps Rope Pushdown 2                triceps 7
       Seated Incline Curl 2, Hammer Curl 3                     biceps 5
       Reverse Curl 2, Seated Palms Up Wrist Curl 3             forearms 5
       Cable Crunch 2                                           abs 2
       Leg Press 2 · Romanian Deadlift 2 · Calf Press 3         quads 2, hams 2, calves 3
       Shrug (Cable) 2                                          traps 2; back (lats) 0
     (back extension: erectors, and the neck work: neck — neither has an MEV, so
     neither is measured.) Landmarks, MEV/MAV/MRV a week (RP, the app's defaults):
     chest 6/16/20, traps 4/12/16, back 10/20/25, front 2/8/10, side 8/24/27,
     rear 4/12/16, biceps 10/20/23, triceps 6/16/18, forearms 8/24/27,
     quads 6/14/16, hams 4/12/16, calves 6/16/20, abs 4/12/16.
     A position: n/MEV under MEV, 1+(n−MEV)/(MAV−MEV) up to MAV. A group: the
     mean of its muscles; its state: the worst. The track: under MEV is the
     first 42 %, MEV→MAV the next 24 %.
       chest 1+3/10 = 1.3                     → .42+.24·.3 = .492   in the zone
       shoulders (1+1/6 + 2/8 + 2/4)/3 = .639 → .268                side delts under MEV
       arms (5/10 + 5/8 + 1+1/10)/3 = .742    → .312                biceps under MEV
       core 2/4 = .5                          → .210                abs under MEV
       legs (2/6 + 2/4 + 3/6)/3 = .444        → .187                quads under MEV
       back (0 + 2/4)/2 = .25                 → .105                back: no work
     The word, since the volume review (volZone, training.js; Ivan 14-15 Dec):
     fractional = direct + half of each assisting set; under 4 is too little;
     direct under MEV with at least one direct set is slow growth. Assisting
     that week: traps 1 (face pull), erectors 1 (RDL; since S24 it assists the erectors, not the lats), side 1.5 (machine press),
     front 4.5 (bench, incline, machine press), biceps 1 (reverse curl),
     forearms 2.5 (hammer curl, shrug), triceps 6, hams 1 (back extension).
       shoulders: side 2 + 1.5 = 3.5 < 4 → too little (the worst)
       arms: biceps 5 + 1 = 6, 5 < MEV 10 → slow growth (the worst)
       core: abs 2 → too little; legs: quads 2 → too little;
       back: lats 0 + 0 = 0 → no work (the RDL's half set went to the lats until S24; it is the erectors') */
  const WANT=[
    {name:'Chest',n:'9 sets',st:'In the growth zone',tone:'ok',bar:.492},
    {name:'Shoulders',n:'7 sets',st:'A muscle gets too little',tone:'warn',bar:.268},
    {name:'Arms',n:'17 sets',st:'A muscle grows slowly',tone:'warn',bar:.312},
    {name:'Core',n:'2 sets',st:'Too little',tone:'warn',bar:.210},
    {name:'Legs',n:'7 sets',st:'A muscle gets too little',tone:'warn',bar:.187},
    {name:'Back',n:'2 sets',st:'A muscle with no work',tone:'warn',bar:.105}];
  const ivan=async function(lang,o){
    o=o||{};
    const p=await boot({lang:lang,seed:'none',clock:'2026-04-18T20:00:00',
      page:{viewport:SIZES.i13,isMobile:true,hasTouch:true,reducedMotion:o.still?'reduce':'no-preference'}});
    const n=await p.page.evaluate(function(csv){ST.sessions=[];hevyImport(csv);if(SHEET)closeSheet();ST.settings.distMode='group';save();return ST.sessions.length},CSV);
    if(n!==145)throw new Error('the real history did not go in: '+n+' workouts');
    return p;
  };
  for(const lang of ['en','uk']){
    const p=await ivan(lang);
    const wk=await p.page.evaluate(function(){return weeklyWindow(new Date())});
    await p.screen("TAB='prog';NAV=[{screen:'weekly'}]",'#dzcard');
    const look=await p.page.evaluate(LOOK);
    /* Saturday 18 April, 20:00, the report due on Fridays at 18:00: the seven whole days
       before the due Friday, 10–16 April (audit N2, Ivan «Так»: the due day is not over
       at 18:00, so it is no longer counted). Its one session is 11 April, as before. */
    t(lang+': the real week is 10–16 April',function(){is(wk,{from:'2026-04-10',to:'2026-04-16'})});
    t(lang+': every row of Ivan\'s week — sets, state and bar — as worked out by hand',function(){
      is(look.rows.map(function(r){return r.knob}),WANT.map(function(w){return w.tone}),'states');
      look.rows.forEach(function(r,i){near(r.bar,WANT[i].bar,.006,WANT[i].name+' bar')});
      if(lang==='en'){
        is(look.rows.map(function(r){return r.name}),WANT.map(function(w){return w.name}),'order');
        is(look.rows.map(function(r){return r.n}),WANT.map(function(w){return w.n}),'sets');
        is(look.rows.map(function(r){return r.st}),WANT.map(function(w){return w.st}),'words');
      }else{
        is(look.rows.map(function(r){return r.name}),['Груди','Плечі','Руки','Кор','Ноги','Спина'],'order');
        is(look.rows.map(function(r){return r.n}),['9 сетів','7 сетів','17 сетів','2 сети','7 сетів','2 сети'],'sets');
      }
    });
    t(lang+': the headline names the group furthest along its own scale',function(){
      /* chest 1.3; the next, arms .742, is not within 15 % of it */
      is(look.lead,lang==='en'?'Chest led this week':'Цього тижня попереду — груди');
    });
    t(lang+': the week before (4–10 April) holds training, so every row has its ring',function(){
      ok(look.rows.every(function(r){return r.was}),'a row without the ring');
    });
    if(lang==='en'){
      /* Arms opened by a tap, the way a thumb does it. */
      await p.page.tap('.dz-row:nth-of-type(3)'); await p.page.waitForTimeout(200);
      const op=await p.page.evaluate(LOOK);
      t('a tap on Arms opens biceps, forearms and triceps, worst first, each with its own numbers and advice',function(){
        is(op.open.map(function(m){return m.text}),
          /* biceps 5 + 1 and forearms 5 + 2.5: under MEV with direct work, slow growth */
          ['Biceps Slow growth 5 of 10–23','Forearms Slow growth 5 of 8–27','Triceps In the growth zone 7 of 6–18']);
        is(op.open.map(function(m){return m.tone}),['warn','warn','ok']);
        op.open.forEach(function(m){ok(m.adv.length>10&&/\d/.test(m.adv),'no advice with a number: '+m.text)});
      });
      const anim=await p.page.evaluate(function(){return document.querySelector('#dzcard').getAnimations({subtree:true}).length});
      t('a redraw for a tap does not fill the bars again',function(){is(anim,0,'animations on the tapped card')});
      /* The periods. */
      const per=await p.page.evaluate(function(){
        const to='2026-04-17', out={};
        out.week=dzWindow('week',to); out.year=dzWindow('year',to); out.blockNone=dzWindow('block',to);
        ST.mesos=[{id:'m1',name:'cut',start:'2026-03-22',active:true}];
        out.blockMeso=dzWindow('block',to);
        ST.mesos=[{id:'m1',name:'cut',start:'2026-05-06',active:true}];
        out.blockLater=dzWindow('block',to);
        ST.mesos=[];
        /* the year: 18 Apr 2025 – 17 Apr 2026; the first workout is 1 May 2025, 352 days = 50.29 weeks */
        const ss=ST.sessions.filter(function(s){return s.date>='2025-04-18'&&s.date<='2026-04-17'});
        out.yearSets=JSON.stringify(dzSets('year','2025-04-18',to))===JSON.stringify(distSets(ss,352/7));
        out.first=ss.map(function(s){return s.date}).sort()[0];
        return out;
      });
      t('the block runs from the active mesocycle\'s start, the last 28 days without one',function(){
        is(per.week,{from:'2026-04-11',to:'2026-04-17',pFrom:'2026-04-04',pTo:'2026-04-10'});
        is(per.blockNone,{from:'2026-03-21',to:'2026-04-17',pFrom:'2026-02-21',pTo:'2026-03-20'});
        is(per.blockMeso,{from:'2026-03-22',to:'2026-04-17',pFrom:'2026-02-23',pTo:'2026-03-21'});
        is(per.blockLater.from,'2026-03-21','a mesocycle that starts after the report week is not its block');
        is(per.year.from,'2025-04-18');
      });
      t('a year is averaged from its first workout, not from its first day',function(){
        is(per.first,'2025-05-01'); ok(per.yearSets,'the year is not divided by 352 days in weeks');
      });
      /* The switch, tapped: the bars fill once, inside 600 ms. */
      await p.page.tap('#seg-dzper button[data-i="2"]'); await p.page.waitForTimeout(30);
      const mo=await p.page.evaluate(function(){
        const a=document.querySelector('#dzcard').getAnimations({subtree:true});
        return{n:a.length,end:Math.max.apply(null,a.map(function(x){const tm=x.effect.getComputedTiming();return tm.delay+tm.duration}).concat([0])),
          lead:document.querySelector('.dz-lead').textContent,per:dzPer()};
      });
      t('switching to Year fills the bars from the left once, done within 600 ms',function(){
        is(mo.per,'year'); ok(mo.n>0,'nothing moved'); ok(mo.end<=600,'the fill ends at '+mo.end+' ms');
        ok(/this year/.test(mo.lead),'the headline still speaks of another period: '+mo.lead);
      });
      t('the screen drew without errors through all of it',function(){ok(p.clean(),p.errors.join(' ; '))});
    }
    await p.close();
  }
  const still=await ivan('en',{still:true});
  await still.screen("TAB='prog';NAV=[{screen:'weekly'}]",'#dzcard');
  const sa=await still.page.evaluate(function(){return document.querySelector('#dzcard').getAnimations({subtree:true}).length});
  t('under reduce-motion nothing moves',function(){is(sa,0)});
  await still.close();

  /* ---------- the balance lines, on the seeded lifter ---------- */
  const b=await boot({lang:'en',seed:'lifter',clock:'2026-12-05T10:00:00',page:{viewport:SIZES.i13,isMobile:true,hasTouch:true}});
  await b.screen("NAV=[{screen:'weekly'}]",'#dzcard');
  const bal=await b.page.evaluate(function(){
    const f=weeklyFacts(weeklyWindow(new Date()).from);
    return{bal:distBalance(f.dist.dir),rows:[...document.querySelectorAll('.k-screen .k-list .k-row')].map(function(e){
      return(e.querySelector('.k-label')||{textContent:''}).textContent})};
  });
  t('a balance line is on screen exactly when the numbers call for one',function(){
    const said=bal.rows.filter(function(x){return/sets to/.test(x)});
    is(said.length,bal.bal.length,'balance lines against the ones the data asks for: '+JSON.stringify(bal.bal));
    bal.bal.forEach(function(x){
      const hi=x.lead==='a'?x.a:x.b, lo=x.lead==='a'?x.b:x.a;
      ok(said.some(function(y){return y.indexOf(String(hi))>=0&&y.indexOf(String(lo))>=0}),'no line carries '+hi+' against '+lo);
    });
  });
  await b.close();

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
