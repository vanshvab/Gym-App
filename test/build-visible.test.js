/* OVERHUMAN — building a workout is in sight on Bike, Run and Swim (Ivan, 24 Dec: «Скласти одне тренування вже можна, але воно
   заховане: зроби видимим і очевидним»). It was the last row of Manage, 870–2039 px down on a 390 × 844 phone.

   Real taps on what is under the finger: an element below the fold or behind the tab bar cannot be tapped and fails.
   The clock is Thursday 10 Dec 2026; the builder's first workout is 10 + 30 + 5 = 45 min.
     node test/build-visible.test.js */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const t=(n,f)=>Promise.resolve().then(f).then(()=>{pass++;console.log('PASS '+n)},e=>{fail++;console.log('FAIL '+n+': '+e.message)});
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
const W={en:{build:'Build your own',ready:'Ready workouts',mine:'My workouts',log:'Log a finished workout',today:'Today',startBike:'Start a ride'},
  uk:{build:'Скласти своє',ready:'Готові тренування',mine:'Мої тренування',log:'Записати зроблене тренування',today:'Сьогодні',startBike:'Почати вело'}};
(async()=>{
  await Promise.all(['en','uk'].map(async lang=>{
    const P=await boot({lang,seed:'lifter',clock:'2026-12-10T09:00:00+01:00',page:{viewport:{width:390,height:844},timezoneId:'Europe/Oslo'}});
    if(!P){console.log('SKIP no browser\n\n0 passed, 1 failed');process.exit(1)}
    const p=P.page, ev=(f,a)=>p.evaluate(f,a), wait=n=>p.waitForTimeout(n||400), w=W[lang];
    const top=()=>ev(()=>NAV.length?NAV[NAV.length-1].screen:'');
    /* Sport as it is opened: the stored mode is another one, so the mode is a tap of its own */
    const sport=(sc,o)=>ev(([sc,o])=>{closeSheet();ST.cal={};ST.forms={};ST.activities=[];ST.stw=[];
      if(o.acts)for(let i=0;i<12;i++)addAct({type:sc,dist:sc==='swim'?1.5:9,dur:50,date:addDays(today(),-i*2)});
      if(o.mine)stwSave({id:'mine1',name:'Tuesday hills',sport:sc,tpl:'',steps:stwFromTpl('endurance',sc).steps});
      if(o.plan)calPut({date:today()},stwFromTpl('endurance',sc));
      viewSet('sport.scope',sc==='swim'?'run':'gym');save();TAB='health';NAV=[];render();window.scrollTo(0,0)},[sc,o||{}]).then(()=>wait());
    /* A tap where a finger would land; what is not in sight is not tapped. */
    /* A finger goes for what stands still. On a loaded machine a sheet or a tab can still be moving after any fixed wait,
       and the press then landed where the row had been (CI, 28 Dec): the place is read until two reads agree. */
    const still=async f=>{let was=JSON.stringify(await f()),now=null;for(let i=0;i<50;i++){await wait(60);now=await f();const j=JSON.stringify(now);if(j===was&&Array.isArray(now))return now;was=j}return now};
    const tap=async(sel,txt)=>{
      const at=await still(()=>ev(([s,x])=>{const e=[...document.querySelectorAll(s)].find(b=>b.offsetParent!==null&&((b.getAttribute('aria-label')||'')+' '+b.textContent).replace(/[\u00a0\u202f]/g,' ').includes(x||''));
        if(!e)return'not there';const r=e.getBoundingClientRect(),x0=r.left+r.width/2,y0=r.top+r.height/2,h=document.elementFromPoint(x0,y0);return h&&(h===e||e.contains(h))?[x0,y0]:'not in sight at '+Math.round(r.top)},[sel,txt||'']));
      must(Array.isArray(at),sel+' '+(txt||'')+': '+at);await p.mouse.click(at[0],at[1]);await wait();
    };
    /* today's card and the programmes stand above planning ahead (Ivan, 29 Dec, «Кльово вийшло»): a flow that starts lower on
       the page scrolls there first, as a thumb would; what is in sight without scrolling is checked on its own above */
    const reach=async s=>{await ev(s=>{const e=document.querySelector(s);if(e)e.scrollIntoView({block:'center'})},s);await wait()};
    const toSport=async sc=>{
      /* A loaded machine can hold the press past 450 ms (TSC_HOLD), and the tab then opens its hold menu, as it should:
         this is a tap, so the menu is closed and the tab tapped again. */
      const tab=async()=>tap(await ev(()=>innerWidth>=1024)?'nav button, .tabbar button':'.tabbar button',lang==='en'?'Sport':'Спорт');
      await tab();
      for(let i=0;i<3&&await ev(()=>{const held=!!TSC_OPEN;tscClose(false);return held});i++){await wait();await tab()}
      await wait(200);const seg=await still(()=>ev(sc=>{const b=[...document.querySelectorAll('.seg button,.segslot button,[role=tab],[role=radio]')].find(e=>e.getClientRects().length&&((e.getAttribute('onclick')||'').includes("'"+sc+"'")||e.dataset.k===sc||e.dataset.v===sc));if(!b)return null;b.scrollIntoView({inline:'center',block:'nearest'});const r=b.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]},sc));
      must(seg,'no mode '+sc+' in the switch');await p.mouse.click(seg[0],seg[1]);
      await p.waitForFunction(x=>TAB==='train'&&scopeOf('sport.scope',sportScopes(),'gym')===x&&(!STW_METRICS[x]||document.querySelector('#sportplan')),sc,{timeout:15000});await wait(500);   // the screen itself, then its slide
    };
    for(const [vw,vh] of [[320,568],[390,844],[1200,900]]){
      await p.setViewportSize({width:vw,height:vh});
      for(const sc of ['bike','run','swim'])for(const o of [{},{acts:1,mine:1,plan:1}])await t('['+lang+' '+vw+'] '+sc+(o.acts?' with workouts':' empty')+': from Sport to the builder of this sport in two taps, nothing scrolled',async()=>{
        await sport(sc,o);await toSport(sc);
        is(await ev(()=>Math.round(window.scrollY)),0,'scrolled');
        const seen=await ev(()=>[...document.querySelectorAll('#sportplan .k-btn,#sportplan .k-row')].map(e=>{const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return[(e.querySelector('.k-label')||e).textContent.replace(/\u00a0/g,' '),!!h&&e.contains(h)]}));
        /* on the smallest phone (320 × 568) today's own card and what is done now fill the screen; planning ahead is the next thing a
           thumb scrolls to (28 Dec: Start first, as the best apps do). Everywhere else it is in sight. */
        /* Vanshvab, 29 Dec: the ready workouts are cards to swipe, and building one's own is the first row under them («Слайдер, там нема
           скласти своє»). The saved ones come next; with today's plan card on the page they are the next thing a thumb scrolls to. */
        /* A day with no programme (today's card, sportFree): the page Ivan approved on 29 Dec («Кльово вийшло», sport-simple-2026-12-29/
           5-bike-top-two-screens) puts today's card with its Start first and the programmes strip right under it; planning ahead follows,
           and «Build your own» is then one screen of scrolling away, never more (two on a 320 px phone, where today's card alone fills one). */
        const tight=vw===320;
        const free=await ev(()=>!!document.getElementById('spdcard')&&!!document.querySelector('#sportprogs'));
        const inSight=s=>ev(s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.left+Math.min(r.width/2,40),r.top+Math.min(r.height/2,20));return!!h&&e.contains(h)},s);
        if(free){
          is(await inSight('#spdstart'),true,'today\'s Start is in sight');
          if(vw!==320)is(await inSight('#sportprogs .spd-h h3'),true,'the start of the programmes is in sight');
          const below=await ev(()=>{const e=[...document.querySelectorAll('#sportplan .k-btn,#sportplan .k-row')][0];return e?Math.round(e.getBoundingClientRect().bottom-innerHeight):null});
          must(below!=null&&below<=await ev(()=>innerHeight)*(tight?2:1),'«Build your own» within one screen of scrolling ('+below+' px below the screen)');
          is(seen.map(x=>x[0]).slice(0,o.mine?2:1),[w.build].concat(o.mine?[w.mine]:[]),'build your own first, then the saved ones');
        }else{
        /* on the smallest phone the strip of ready workouts is what is in sight, and the builder is the row right under it */
        const need=[[w.build,true]].slice(0,tight?0:1);is(seen.slice(0,need.length),need,'in sight');
        is(seen.map(x=>x[0]).slice(0,o.mine?2:1),[w.build].concat(o.mine?[w.mine]:[]),'build your own first, then the saved ones');
        if(!(tight&&o.plan))is(await ev(()=>{const e=document.querySelector('#sportplan .pa-c'),r=e.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return!!h&&e.contains(h)}),true,'the first ready workout is in sight');
        is(await ev(()=>{const e=document.querySelector('#sportgo .k-btn'),r=e.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return!!h&&e.contains(h)}),true,'what is done now is in sight');
        }
        /* the order (Ivan, 28 Dec: «як це роблять найкращі застосунки»): today, what is done now, planning ahead, the open week, the week in figures, the last ones; "coming" is far below */
        const pos=await ev(()=>['.cal-head','#sportgo','#sportplan','.calb','.k-tiles:not([data-x])','.actlist'].map(s=>{const e=document.querySelector(s);return e?Math.round(e.getBoundingClientRect().top+scrollY):null}).concat([...document.querySelectorAll('.ndsoon b')].map(e=>e.getBoundingClientRect().top+scrollY).pop()));
        const y=pos.filter(v=>v!=null);is(y,y.slice().sort((a,b)=>a-b),'order');must(o.plan?pos[0]!=null:pos[0]==null,'today');
        if(tight||free){await ev(()=>document.querySelector('#sport_build').scrollIntoView({block:'center'}));await wait()}
        await tap('#sport_build',w.build);
        is([await top(),await ev(()=>SB.sport)],['calEdit',sc]);
      });
    }
    /* From 1280 px Sport is a page of its own (ui/desk-sport.js): the button is in its top row, on the smallest laptop too */
    for(const [vw,vh] of [[1280,720],[1440,900]]){
      await p.setViewportSize({width:vw,height:vh});
      for(const sc of ['bike','run','swim'])for(const o of [{},{acts:1,mine:1,plan:1}])await t('['+lang+' '+vw+'] '+sc+(o.acts?' with workouts':' empty')+': on a computer the builder is two taps from Sport, nothing scrolled, and what is ready is on the page',async()=>{
        await sport(sc,o);await toSport(sc);is(await ev(()=>Math.round(window.scrollY)),0,'scrolled');
        const rows=await ev(()=>[...document.querySelectorAll('#sportplan .k-row')].filter(e=>e.getClientRects().length).map(e=>(e.querySelector('.k-label')||e).textContent.replace(/\u00a0/g,' ')));
        must(rows.includes(w.build)&&(!o.mine||rows.includes(w.mine)),'rows '+rows);
        is(await ev(()=>[...document.querySelectorAll('#sportplan .pa-c:not(.pa-add)')].filter(e=>e.getClientRects().length).length),await ev(sc=>calTplKeys(sc).length,sc),'every ready workout is a card');
        await tap('.dsp [data-k=build]');is([await top(),await ev(()=>SB.sport)],['calEdit',sc]);
      });
    }
    await p.setViewportSize({width:390,height:844});
    /* Ivan, 24 Dec, circled the button of the empty Run screen: «Виправити». The profile now sits behind one row on the page
       (sportSet, 29 Dec), so what follows close is the next block, whatever it is. */
    await t('['+lang+'] a sport with no workouts yet: the button is one line, the card has the same room above and below, the profile follows close',async()=>{
      for(const vw of [320,360,390])for(const sc of ['bike','run','swim']){
        await p.setViewportSize({width:vw,height:844});await sport(sc);await toSport(sc);
        const m=await ev(()=>{const c=document.querySelector('.ndempty'),b=c.querySelector('.k-btn'),box=e=>e.getBoundingClientRect(),g=e=>{const r=document.createRange();r.selectNodeContents(e);return[...r.getClientRects()].filter(q=>q.width>1)};
          const w=g(b),x=g(c.querySelector('p')),C=box(c),B=box(b),k=c.closest('.k-blk')||c,h=k.nextElementSibling,up=c;
          return{say:b.textContent.trim(),lines:new Set(w.map(q=>Math.round(q.top))).size,top:x[0].top-C.top,bot:C.bottom-B.bottom,gap:B.top-x[x.length-1].bottom,next:box(h).top-box(up).bottom,txt:c.querySelector('p').textContent}});
        must(m.say===(lang==='en'?'Connect a watch':'Підключити годинник')&&m.lines===1&&Math.abs(m.top-m.bot)<=4&&m.gap>=12&&m.gap<=24&&m.next<=32&&!/—/.test(m.txt),vw+' '+sc+' '+JSON.stringify(m));
      }
      await p.setViewportSize({width:390,height:844});
    });
    await t('['+lang+'] built for another day: it opens on that day in the calendar, says both places, and stands on Sport under My workouts',async()=>{
      await sport('bike');await toSport('bike');await reach('#sport_build');await tap('#sport_build',w.build);
      await tap('.iconbtn',lang==='en'?'More options':'Ще');await tap('.sheet .k-row',lang==='en'?'Day':'День');await tap('.sheet .k-row',lang==='en'?'12 Dec':'12 груд');
      await p.waitForFunction(x=>$('#view').textContent.replace(/\u00a0/g,' ').includes(x),lang==='en'?'Sat 12 December':'сб 12 грудня',{timeout:8000}).catch(()=>0);
      must((await ev(()=>$('#view').textContent)).replace(/\u00a0/g,' ').includes(lang==='en'?'Sat 12 December':'сб 12 грудня'),'the day is not in the header');await tap('.k-bar .k-btn',lang==='en'?'Add to calendar':'Додати в календар');
      is(await ev(()=>calList().map(x=>[x.date,x.sport,Math.round(stwTotals(x,x.date).sec/60)])),[['2026-12-12','bike',45]]);
      is([await top(),await ev(()=>calNav().at)],['cal','2026-12-12']);
      const said=await ev(()=>$('#island').textContent.replace(/\u00a0/g,' '));must(said.includes(lang==='en'?'12 Dec':'12 груд')&&said.includes(lang==='en'?'My workouts':'Моїх тренуваннях'),said);
      const cut=await ev(()=>[...document.querySelectorAll('#island .itext>*')].filter(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+2).map(e=>e.textContent));is(cut,[],'cut off');
      const g=await ev(()=>{const r=document.querySelector('.cal-day[data-d="2026-12-12"]').getBoundingClientRect(),i=$('#island').getBoundingClientRect();return[r.top>=0,r.bottom<=i.top]});is(g,[true,true],'the day is hidden');
      must((await ev(()=>$('#view').textContent)).includes(await ev(()=>calName(calList()[0]))),'not seen in the calendar');
      await ev(()=>navBack());await wait();is(await top(),'','Back leads to Sport');
      must(/1/.test(await ev(()=>[...document.querySelectorAll('#sportplan .k-row')][1].textContent)),'My workouts does not count it');
      await ev(()=>document.querySelector('#sportplan').scrollIntoView({block:'center'}));await wait();   // today's card stands above it (29 Dec)
      await tap('#sportplan .k-row',w.mine);is(await ev(()=>document.querySelectorAll('.sb-mine').length),1);
    });
    await t('['+lang+'] not kept: the message names only the day',async()=>{
      await sport('run');await toSport('run');await reach('#sport_build');await tap('#sport_build',w.build);await ev(()=>{sbSet(null,false)});await ev(()=>sbSave());await wait(600);await tap('#sb_today',await ev(()=>t('cal.today')));await wait();
      must(!(await ev(()=>$('#island').textContent)).includes(lang==='en'?'My workouts':'Моїх'),'says it is in My workouts');is(await ev(()=>stwList().length),0);
    });
    await t('['+lang+'] a day chosen, the app stopped: the draft comes back with its steps and its day',async()=>{
      await sport('bike');await toSport('bike');await reach('#sport_build');await tap('#sport_build',w.build);await ev(()=>{calDays(null);calDayPick('2026-12-15')});await wait();await ev(()=>{sbLong(safeId(SB.steps[1].id),1);closeSheet()});await wait();
      await ev(()=>{TAB='train';NAV=[];render();go('calEdit',{sport:'bike'})});await wait(600);
      is(await ev(()=>[SB.steps[1].dur.v,sbDate()]),[2100,'2026-12-15']);await ev(()=>{uiFormDone('sb:n:bike');navBack()});
    });
    /* The open week (Ivan, 24 Dec: «І календар зроби відкритим блоком для кожного спорту»). Thu 10 Dec: the week is 7–13 Dec. */
    const cells=()=>ev(()=>[...document.querySelectorAll('.calb-c')].map(e=>({d:e.dataset.d,own:!e.classList.contains('none'),oth:[...e.querySelectorAll('.calb-o .cal-ic')].map(x=>x.dataset.sport),now:e.getAttribute('aria-current')==='date',btn:e.tagName==='BUTTON',w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height,x:e.getBoundingClientRect()})));
    await t('['+lang+'] the open week: seven days of 44 px and more, today marked, this sport and quietly the others, one strip and no row of its own in Manage',async()=>{
      for(const vw of [320,390,1200]){await p.setViewportSize({width:vw,height:vw===320?568:844});
        for(const sc of ['bike','run','swim']){
          const o=sc==='run'?'bike':'run';
          await sport(sc);await ev(([a,b])=>{ST.sessions=[];ST.mesos=[];calPut({date:'2026-12-12'},stwFromTpl('endurance',a));calPut({date:'2026-12-12'},stwFromTpl('endurance',b));calPut({date:'2026-12-13'},stwFromTpl('endurance',b));save()},[sc,o]);await toSport(sc);
          const c=await cells();is(c.map(x=>x.d.slice(8)).join(),'07,08,09,10,11,12,13');is(c.map(x=>+x.own),[0,0,0,0,0,1,0],sc);is(c.map(x=>x.oth.join()),['','','','','',o,o],sc);
          is(c.map(x=>+x.now),[0,0,0,1,0,0,0]);is(c.map(x=>+x.btn),[0,0,0,1,1,1,1],'a past empty day leads nowhere');
          must(c.every(x=>x.w>=44&&x.h>=44&&x.x.left>=0&&x.x.right<=vw),vw+' '+JSON.stringify(c.map(x=>[x.w,x.h])));
          is(await ev(()=>[document.querySelectorAll('.fm-week').length,[...document.querySelectorAll('.k-row')].filter(e=>(e.getAttribute('onclick')||'').startsWith('calOpen(')).length]),[1,0]);
        }}
      await p.setViewportSize({width:390,height:844});
    });
    await t('['+lang+'] the arrows walk the week, This week returns, and Full calendar opens the month of this sport',async()=>{
      await sport('run');await toSport('run');await ev(()=>document.querySelector('.calb').scrollIntoView({block:'center'}));await wait();await tap('.calb .cal-nav .iconbtn:last-child');is((await cells()).map(x=>x.d.slice(8)).join(),'14,15,16,17,18,19,20');
      await ev(()=>document.querySelector('.calb').scrollIntoView({block:'center'}));await tap('.calb .k-btn',lang==='en'?'This week':'Цей тиждень');is((await cells())[0].d,'2026-12-07');
      await tap('.calb .k-btn',lang==='en'?'Full calendar':'Увесь календар');is([await top(),await ev(()=>[calView(),viewOf('cal.scope','')])],['cal',['m','run']]);await ev(()=>navBack());is(await ev(()=>calView()),'w','the kept view');
    });
    await t('['+lang+'] a tap on a day: its workout opens, an empty day ahead builds one for it, two workouts ask which, and Back returns to them',async()=>{
      await sport('bike');await toSport('bike');await ev(()=>document.querySelector('.calb').scrollIntoView({block:'center'}));await wait();await tap('.calb-c[data-d="2026-12-11"]');is([await top(),await ev(()=>[SB.sport,sbDate()])],['calEdit',['bike','2026-12-11']]);
      await ev(()=>sbSave());await wait();is(await top(),'cal');await ev(()=>navBack());await wait();is(await top(),'');
      await ev(()=>document.querySelector('.calb').scrollIntoView({block:'center'}));await tap('.calb-c[data-d="2026-12-11"]');is([await top(),await ev(()=>calGet(calNav().id).date)],['calItem','2026-12-11']);
      await ev(()=>{navBack();calPut({date:'2026-12-11'},stwFromTpl('vo2','bike'));render()});await wait();await ev(()=>document.querySelector('.calb').scrollIntoView({block:'center'}));await tap('.calb-c[data-d="2026-12-11"]');
      is(await ev(()=>document.querySelectorAll('.sheet .k-row').length),3);await tap('.sheet .k-row');is(await top(),'calItem');await ev(()=>navBack());await wait(600);is(await ev(()=>[NAV.length,document.querySelectorAll('.sheet .k-row').length]),[0,3]);await ev(()=>closeSheet());
    });
    await t('['+lang+'] calBlock only reads: Gym with a program, without one, and every sport leave the state as it was',async()=>{
      is(await ev(()=>{const m=ST.mesos,a=JSON.stringify(ST),h=['gym','bike','run','swim'].map(s=>calBlock(s).length>500);const b=JSON.stringify(ST);ST.mesos=[];const n=calBlock('gym').length>500;ST.mesos=m;return[h,n,a===b]}),[[true,true,true,true],true,true]);
    });
    await t('['+lang+'] ready workouts: only those, of this sport; one is looked at first, and Today puts it on the day',async()=>{
      await sport('swim',{mine:1});await toSport('swim');await reach('#sportplan_all');await tap('#sportplan_all',w.ready);
      is(await ev(()=>[document.querySelectorAll('.sb-mine').length,document.querySelectorAll('.cal-simple').length,document.querySelectorAll('.cal-tpl').length===Object.values(STW_TPL).filter(x=>x.sports.includes('swim')).length]),[0,0,true]);
      /* looked at first, as a workout library does it; nothing is planned until a day is chosen (Ivan, 28 Dec) */
      await tap('.cal-tpl');is(await ev(()=>[calList().length,!!document.querySelector('.sheet #calw_pick')]),[0,true]);
      await tap('.sheet .k-row',w.today);is(await ev(()=>calList().map(x=>[x.date,x.sport])),[['2026-12-10','swim']]);is(await top(),'cal');
    });
    /* the slider itself: a card is looked at first, the same sheet the library gives, and Tomorrow puts THIS sport on the day,
       whatever sport the calendar was last on; the card at the end of the strip builds one's own (Vanshvab, 29 Dec) */
    await t('['+lang+'] a ready workout card on Sport: looked at first, Tomorrow plans it for this sport; the strip ends on Build your own',async()=>{
      await sport('swim',{});await ev(()=>{viewSet('cal.scope','bike');save()});await toSport('swim');
      const k0=await ev(()=>document.querySelector('#sportplan .pa-c').getAttribute('onclick').match(/'swim','(\w+)'/)[1]), first=await ev(k=>calTplName(k,'swim').replace(/[\u00a0\u202f]/g,' '),k0);   // a name such as «5 × 5» holds no-break spaces; the finger's search reads them as spaces
      await reach('#sportplan .pa-strip');await tap('#sportplan .pa-c',first);is(await ev(()=>[calList().length,!!document.querySelector('.sheet #calw_pick')]),[0,true]);
      await tap('.sheet .k-row',lang==='en'?'Tomorrow':'Завтра');
      is(await ev(()=>calList().map(x=>[x.date,x.sport,x.stw])),[['2026-12-11','swim','tpl:'+k0]]);
      await sport('run',{});await toSport('run');await reach('#sportplan .pa-strip');
      await ev(()=>{const s=document.querySelector('#sportplan .pa-strip');s.scrollLeft=s.scrollWidth});await wait();
      await tap('#sportplan .pa-add',lang==='en'?'Build your own':'Скласти своє');is([await top(),await ev(()=>SB.sport)],['calEdit','run']);
    });
    await t('['+lang+'] logging what is done has other words and a quieter look than Start, and stands under it',async()=>{
      await sport('bike',{acts:1});await toSport('bike');
      const r=await ev(()=>{const a=document.querySelector('#cd_entry'),b=document.querySelector('#sportlog .k-btn');return{a:a.textContent,b:b.textContent,same:getComputedStyle(a).backgroundColor===getComputedStyle(b).backgroundColor,go:b.getAttribute('onclick'),under:a.getBoundingClientRect().bottom<=b.getBoundingClientRect().top}});
      is([r.a,r.b,r.same,r.go,r.under],[w.startBike,w.log,false,"actSheet('bike')",true]);
    });
    await t('['+lang+'] Plan a workout: one’s own stands above the weeks and the templates; the calendar of a sport has it too',async()=>{
      await ev(()=>{ST.stw=[];NAV=[];TAB='train';go('cal');go('calAdd',{sport:'run'})});await wait();
      const y=await ev(()=>{const e=s=>document.querySelector(s).getBoundingClientRect().top;return[e('[onclick*="calEdit"]'),e('#caladdrep, [onclick*="calAddRep"]'),e('.cal-tpl')]});must(y[0]<y[1]&&y[0]<y[2],JSON.stringify(y));
      await ev(()=>{viewSet('cal.scope','run');NAV=[];go('cal')});await wait();await tap('.cal .k-row',w.build);is([await top(),await ev(()=>SB.sport)],['calEdit','run']);
    });
    await P.close();
  }));
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log(e);process.exit(1)});
