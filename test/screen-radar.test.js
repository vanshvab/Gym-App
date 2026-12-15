/* OVERHUMAN — the distribution radar on screen

   The arithmetic is test/distribution.test.js. This is the drawing of it, in
   a real browser on a real iPhone viewport, on the seeded lifter's real
   training: that what the chart shows is what the state says, that the chart
   and the list cannot disagree, and that the two failures a chart like this
   actually has are not there —

     a name cut off by the card's edge (the card hides its overflow, so
     "Біцепс стегна" lost its first letters and read as another muscle), and

     a word that contradicts the number beside it ("Arms: not trained" against
     "8 sets", because the group takes its state from its weakest muscle).

   Since 14 Dec the drawing is the Hevy kind (Ivan picked variant A: «А -
   топ варіант»): the radius is an axis's sets over the largest axis of
   either period on screen, this period over the one before, and a legend
   with the two names. The radius is checked against that division done here,
   by hand, not against what the drawing code computes.

   Boots through test/probe.js, which refuses to measure until the language,
   the screen and the seeded state are each verified.

   Since 14 Dec the radar is one of three looks of the muscle volume card,
   the person's pick (Ivan: «шестикутник той … як опція #3»); every boot here
   picks it, the way its switch does (viewSet 'mus.look').

     node test/screen-radar.test.js                                         */
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))
  throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* Read inside the page: everything about the card that can be measured. */
const LOOK=function(){
  const card=document.querySelector('#rdrcard');
  if(!card)return{card:false};
  const box=card.getBoundingClientRect();
  const names=[...document.querySelectorAll('text.rdrname')].map(function(e){
    const b=e.getBoundingClientRect();return{n:e.textContent,l:b.left,r:b.right,t:b.top,b:b.bottom};
  });
  const clash=[];
  for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){
    const a=names[i],c=names[j];
    if(a.l<c.r-1&&c.l<a.r-1&&a.t<c.b-1&&c.t<a.b-1)clash.push(a.n+' / '+c.n);
  }
  const rows=[...document.querySelectorAll('#rdrlist .k-row')].map(function(e){
    const r=e.getBoundingClientRect();
    return{label:(e.querySelector('.k-label')||{}).textContent,
      sub:(e.querySelector('.k-sub')||{textContent:''}).textContent,
      end:(e.querySelector('.wk-num')||{textContent:''}).textContent,
      h:Math.round(r.height),
      /* A line the row had to cut short: the card hides its overflow, so a
         sub or an end value wider than its box is simply lost. */
      cut:[...e.querySelectorAll('.k-sub,.wk-num')].filter(function(x){return x.scrollWidth>x.clientWidth+1})
        .map(function(x){return x.textContent})};
  });
  /* The radius of each vertex of a shape, as a share of the outer grid ring:
     distance from the centre of the chart over the ring's own distance. */
  const pts=function(el){return el?el.getAttribute('d').match(/-?[\d.]+ -?[\d.]+/g).map(function(q){return q.split(' ').map(Number)}):null};
  const svg=card.querySelector('svg.rdr'), vb=svg?svg.getAttribute('viewBox').split(' ').map(Number):[0,0,0,0];
  const c=[vb[2]/2,vb[3]/2], d=function(q){return Math.hypot(q[0]-c[0],q[1]-c[1])};
  const edge=pts(card.querySelector('.rdrring.edge')), R=edge?d(edge[0]):0;
  const rad=function(el){const q=pts(el);return q?q.map(function(x){return Math.round(d(x)/R*1000)/1000}):null};
  return{card:true,names:names,clash:clash,rows:rows,
    now:rad(card.querySelector('.rdrnow')),was:rad(card.querySelector('.rdrprev')),
    keys:[...card.querySelectorAll('.rdrkey span')].map(function(e){return e.textContent}),
    aria:svg?svg.getAttribute('aria-label'):'',
    px:[...document.querySelectorAll('text.rdrname')].map(function(e){return parseFloat(getComputedStyle(e).fontSize)*e.getScreenCTM().a}),
    outside:names.filter(function(x){return x.l<box.left+1||x.r>box.right-1}).map(function(x){return x.n}),
    open:[...document.querySelectorAll('.rdrdet .rdrmus')].map(function(e){
      const a=e.querySelector('.rdradv');
      return{text:e.textContent.replace(/\s+/g,' ').trim(),adv:a?a.textContent.trim():''};
    })};
};

/* The previous week, made real: every session of the week on screen copied
   seven days back with a third of its exercises dropped, so there is
   something for the dashed outline to be. */
const PREVWEEK=`
const cur=weeklyWindow(new Date()).from, to=addDays(cur,6);
ST.sessions.filter(s=>s.date>=cur&&s.date<=to).forEach(function(s,i){
  const c=JSON.parse(JSON.stringify(s));
  c.id='prevwk'+i; c.date=addDays(s.date,-7);
  c.entries=(c.entries||[]).filter((e,j)=>j%3!==0);
  ST.sessions.push(c);
});
save();`;

(async function(){
  const SIZES={se:{width:320,height:568},i13:{width:390,height:844},max:{width:430,height:932}};
  const seen=[];
  for(const lang of ['uk','en'])for(const dev of ['se','i13','max'])for(const mode of ['group','muscle']){
    const p=await boot({lang:lang,seed:'lifter',clock:'2026-12-05T10:00:00',
      page:Object.assign({isMobile:true,hasTouch:true},{viewport:SIZES[dev]}),
      state:PREVWEEK+"ST.settings.distMode='"+mode+"';viewSet('mus.look','radar');save();"});
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await p.screen("NAV=[{screen:'weekly'}]",'#rdrcard');
    const look=await p.page.evaluate(LOOK);
    const facts=await p.page.evaluate(function(){
      const f=weeklyFacts(weeklyWindow(new Date()).from);
      const was=weeklyFacts(addDays(weeklyWindow(new Date()).from,-7));
      return{dir:f.dist.dir,shape:distShape(f.dist.dir,f.dist.ind,radarMode(),f.dist.hip),
        prev:distShape(was.dist.dir,null,radarMode()),bal:distBalance(f.dist.dir),
        names:[t('dist.leg.thisWeek'),t('dist.leg.lastWeek')]};
    });
    seen.push({lang:lang,dev:dev,mode:mode,look:look,facts:facts,clean:p.clean(),errors:p.errors.slice()});
    await p.close();
  }

  const each=(name,fn)=>t(name,function(){seen.forEach(function(s){
    try{fn(s)}catch(e){throw new Error('['+s.lang+' '+s.dev+' '+s.mode+'] '+e.message)}
  })});

  each('the card is drawn, on every phone, in both languages and both views',function(s){
    ok(s.look.card,'no card');
    ok(s.clean,'the screen drew with errors: '+s.errors.join(' ; '));
    ok(s.look.rows.length>=4,'only '+s.look.rows.length+' rows under the chart');
  });

  each('an axis name is never cut off by the card and never sits on another',function(s){
    is(s.look.outside,[],'name(s) past the edge of the card');
    is(s.look.clash,[],'name(s) on top of each other');
    ok(s.look.names.length>=5,'only '+s.look.names.length+' axes drawn');
  });

  each('there is a vertex for every axis, and a row for every vertex',function(s){
    is(s.look.names.length,s.facts.shape.length,'names against axes');
    is(s.look.now.length,s.facts.shape.length,'vertices against axes');
    /* The rows are the axes plus the one that explains the abbreviations. */
    is(s.look.rows.length,s.facts.shape.length+1,'rows against axes');
  });

  each('no row says something its own number contradicts',function(s){
    s.look.rows.slice(0,-1).forEach(function(r,i){
      const a=s.facts.shape.slice().sort(function(x,y){return x.pos-y.pos})[i];
      const sets=Math.round(a.n*10)/10;
      ok(r.end.length,'"'+r.label+'" shows no number of sets');
      /* The number in the row is this axis's own direct sets. */
      ok(r.end.replace(/[^\d.,]/g,'').replace(',','.').indexOf(String(sets).replace('.',''))>=0||
         r.end.indexOf(String(sets))>=0||r.end.indexOf(String(sets).replace('.',','))>=0,
        '"'+r.label+'" shows '+r.end+' where the state says '+sets+' sets');
      /* And nothing with sets in it is called untrained. */
      if(a.n>0)ok(!/^(Not trained|Не тренується)/.test(r.sub),
        '"'+r.label+'" logged '+sets+' sets and the line under it reads "'+r.sub+'"');
      if(a.n===0)ok(/Not trained|Не тренується|no work|без роботи/.test(r.sub),
        '"'+r.label+'" logged nothing and the line under it reads "'+r.sub+'"');
    });
  });

  each('nothing in a row is cut short, and every row is a 44 px target',function(s){
    s.look.rows.forEach(function(r){
      is(r.cut,[],'"'+r.label+'" had to cut a line short');
      ok(r.h>=44,'"'+r.label+'" is '+r.h+' px tall');
    });
  });

  each('a spoke is its sets over the largest axis of either week, the two weeks on one scale',function(s){
    const cur=s.facts.shape.map(function(a){return a.n});
    const by={}; s.facts.prev.forEach(function(a){by[a.k]=a.n});
    const was=s.facts.shape.map(function(a){return by[a.k]||0});
    const max=Math.max.apply(null,cur.concat(was));
    ok(max>0,'the seeded weeks hold no sets');
    const r=x=>Math.round(x/max*1000)/1000;
    s.look.now.forEach(function(v,i){ok(Math.abs(v-r(cur[i]))<=0.006,'this week, axis '+i+': drawn at '+v+', '+cur[i]+' of '+max+' is '+r(cur[i]))});
    ok(s.look.was,'the week before was seeded and no shape was drawn for it');
    s.look.was.forEach(function(v,i){ok(Math.abs(v-r(was[i]))<=0.006,'last week, axis '+i+': drawn at '+v+', '+was[i]+' of '+max+' is '+r(was[i]))});
    /* the largest of the two reaches the outer ring */
    ok(Math.max.apply(null,s.look.now.concat(s.look.was))>0.994,'nothing reaches the edge');
  });

  each('the legend names both weeks, and the spoken label says the sets of each',function(s){
    is(s.look.keys,s.facts.names,'legend');
    s.facts.names.forEach(function(n){ok(s.look.aria.indexOf(n+':')>=0,'the label does not name "'+n+'": '+s.look.aria)});
    ok(s.look.aria.split(/\d/).length-1>=s.facts.shape.length*2,'the label does not carry the sets of every axis in both weeks: '+s.look.aria);
  });

  each('a name on the chart is never under 11 px',function(s){
    s.look.px.forEach(function(v,i){ok(v>=10.95,'name '+i+' is '+v.toFixed(2)+' px')});
  });

  const alone=await boot({lang:'en',seed:'lifter',clock:'2026-12-05T10:00:00',
    page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true},
    /* Everything before this week removed: there is no period to compare to. */
    state:"const cur=weeklyWindow(new Date()).from;ST.sessions=ST.sessions.filter(s=>s.date>=cur);viewSet('mus.look','radar');save();"});
  if(alone){
    await alone.screen("NAV=[{screen:'weekly'}]",'#rdrcard');
    const look=await alone.page.evaluate(LOOK);
    t('with no week before it, no grey shape and no legend about one',function(){
      is(look.was,null,'a shape was drawn for a week that holds no training');
      is(look.keys,['This week'],'the legend promises a comparison');
    });
    await alone.close();
  }

  /* Opening an axis, by tapping the row the way a thumb does. */
  const p=await boot({lang:'en',seed:'lifter',clock:'2026-12-05T10:00:00',
    page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true},
    state:"viewSet('mus.look','radar');save();"});
  if(p){
    await p.screen("NAV=[{screen:'weekly'}]",'#rdrcard');
    const before=await p.page.evaluate(LOOK);
    const which=before.rows.findIndex(function(r){return/A muscle /.test(r.sub)});
    await p.page.evaluate(function(i){document.querySelectorAll('#rdrlist .k-row')[i].click()},which);
    await p.page.waitForTimeout(250);
    const after=await p.page.evaluate(LOOK);
    const facts=await p.page.evaluate(function(){
      const f=weeklyFacts(weeklyWindow(new Date()).from);
      return{shape:distShape(f.dist.dir,f.dist.ind,'group',f.dist.hip).slice().sort(function(a,b){return a.pos-b.pos}),
        bal:distBalance(f.dist.dir),
        balRows:[...document.querySelectorAll('.k-screen .k-list .k-row')].map(function(e){
          return(e.querySelector('.k-label')||{textContent:''}).textContent})};
    });
    t('a tap on an axis opens every muscle in it, worst first, each with its own numbers',function(){
      ok(which>=0,'no group in the real week is reported by a weak muscle, so nothing was opened');
      is(before.open,[],'something was open before anything was tapped');
      const want=facts.shape[which].parts;
      is(after.open.length,want.length,'lines against muscles in the group');
      want.forEach(function(m,i){
        const L=after.open[i];
        ok(L.text.indexOf(String(m.n))>=0,'line '+i+' ("'+L.text+'") does not carry '+m.n+' sets');
        ok(L.text.indexOf(String(m.mev))>=0&&L.text.indexOf(String(m.mrv))>=0,
          'line '+i+' ("'+L.text+'") does not carry the range '+m.mev+'–'+m.mrv);
        /* And what to do about it, in a sentence with a number in it — the
           same advice the volume chart gives, from one place. */
        ok(L.adv.length>10&&/\d/.test(L.adv),'line '+i+' says nothing to do about it: "'+L.text+'"');
      });
    });
    t('a balance line is on screen exactly when the numbers call for one',function(){
      const said=facts.balRows.filter(function(x){return/sets to/.test(x)});
      is(said.length,facts.bal.length,'balance lines on screen against the ones the data asks for: '+JSON.stringify(facts.bal));
      facts.bal.forEach(function(b){
        const hi=b.lead==='a'?b.a:b.b, lo=b.lead==='a'?b.b:b.a;
        ok(said.some(function(x){return x.indexOf(String(hi))>=0&&x.indexOf(String(lo))>=0}),
          'no line carries '+hi+' against '+lo+': '+JSON.stringify(said));
      });
    });
    /* The scale on numbers worked out by hand. Ivan's own April and March
       (hevy-ivan-full-anon.csv, direct sets a week by group, distSets): the
       largest of the twelve is April's arms, 8.9, so it reaches the edge and
       every other spoke is its sets / 8.9 — chest 6.6 / 8.9 = 0.742, March's
       back 7.4 / 8.9 = 0.831, March's shoulders 0 at the centre. */
    const hand=await p.page.evaluate(function(){
      const G=['chest','back','shoulders','arms','legs','core'];
      const sh=ns=>G.map(function(k,i){return{k:k,n:ns[i],state:'prod',pos:1}});
      const box=document.createElement('div');
      box.innerHTML=radarSvg(sh([6.6,5.4,5.4,8.9,6.2,0.8]),sh([5.6,7.4,0,7.4,5.2,0.9]),'group',['April','March']);
      const svg=box.querySelector('svg'), vb=svg.getAttribute('viewBox').split(' ').map(Number);
      const pts=el=>el.getAttribute('d').match(/-?[\d.]+ -?[\d.]+/g).map(function(q){return q.split(' ').map(Number)});
      const d=q=>Math.hypot(q[0]-vb[2]/2,q[1]-vb[3]/2), R=d(pts(box.querySelector('.rdrring.edge'))[0]);
      const rad=el=>pts(el).map(function(q){return Math.round(d(q)/R*1000)/1000});
      return{now:rad(box.querySelector('.rdrnow')),was:rad(box.querySelector('.rdrprev')),aria:svg.getAttribute('aria-label')};
    });
    t('Ivan\'s April over his March: each spoke is its sets over the 8.9 of April\'s arms',function(){
      const near=(got,want,m)=>got.forEach(function(v,i){ok(Math.abs(v-want[i])<=0.002,m+' axis '+i+': '+v+' against '+want[i])});
      near(hand.now,[0.742,0.607,0.607,1,0.697,0.090],'April');
      near(hand.was,[0.629,0.831,0,0.831,0.584,0.101],'March');
      ok(/April: .*Arms 8\.9 sets/.test(hand.aria)&&/March: .*Back 7\.4 sets/.test(hand.aria),'the spoken label: '+hand.aria);
    });

    /* The clamp itself. The real muscle names on a real phone are not long
       enough to exercise it, and the card hides its overflow, so a name that
       outgrew the chart would be silently cut by the card's edge instead —
       which is how a label once read as a different muscle. */
    const cut=await p.page.evaluate(function(){
      return{long:radarShort('Spinal erectors and more',' muscle'.trim()),
        exact:radarShort('Rotator cuff','muscle'),
        short:radarShort('Chest','group'),
        max:RADAR_NAME_MAX};
    });
    t('a name too long for the chart is cut here, not by the card',function(){
      is(cut.long,'Spinal erec…','a long name in the detailed view:');
      is(cut.long.length,cut.max.muscle,'the cut name is as long as the limit allows');
      is(cut.exact,'Rotator cuff','a name exactly at the limit must be left whole');
      is(cut.short,'Chest','a short name must be left alone');
    });

    t('the screen drew without errors through all of it',function(){ok(p.clean(),p.errors.join(' ; '))});
    await p.close();
  }

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
