/* OVERHUMAN — my strength on the screen (ui/screen-strength.js). The numbers of the seed, on paper:
   13 deadlift sessions every five days, sets of three from 125 to 137.5 kg: the last is 137.5 × 1.1 = 151.25 → "151 kg".
   5 % over it is 158.8 → the goal 160, 160 − 151 = 9 kg to go. The first was 61 days ago → 9 weeks. Three sets a session:
   six sessions in the last 28 days, 18 / 4 = 4.5 → 5 sets a week, five in the 28 before, 15 / 4 → 4.
   A set of three for 155: 155 / 1.1 = 140.9 → 140 on the bar; for 160: 145.5 → 145. Three sessions: 6 − 3 = 3 more.
     node test/strength-screen.test.js

   @reaches public/js/ui/screen-strength.js public/js/domain/strength.js */
const {boot,must}=require('./probe.js'), {SFC_SEED,SFC_REL}=require('./sweep.js');
let pass=0,fail=0;
const t=(n,f)=>Promise.resolve().then(f).then(()=>{pass++;console.log('PASS '+n)},e=>{fail++;console.log('FAIL '+n+': '+e.message)});
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-25T09:00:00+01:00',page:{viewport:{width:320,height:568},timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser\n\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), wait=n=>p.waitForTimeout(n||400), text=s=>ev(s=>[...document.querySelectorAll(s)].map(e=>e.textContent).join(' | ').replace(/[\u00a0\u202f]/g,' '),s);
  const seed=n=>ev(s=>{(0,eval)(s);save()},SFC_SEED(n)), top=()=>ev(()=>NAV.length?NAV[NAV.length-1].screen:''), rows=s=>ev(s=>[...document.querySelectorAll(s)].map(r=>[...r.children].map(c=>c.textContent.replace(/[\u00a0\u202f]/g,' '))),s);
  try{
    await t('from Statistics · Gym, one row, and Back returns there',async()=>{
      await seed(13);await ev(()=>{NAV=[];TAB='prog';viewSet('prog.scope','gym');render()});await wait();
      const n=await ev(()=>[...document.querySelectorAll('.wkopen')].filter(b=>/My strength/.test(b.textContent)).length);
      if(!n)await ev(()=>{const b=[...document.querySelectorAll('[role=tab]')].find(b=>b.dataset.v==='gym');b.click()}).then(()=>wait());
      is(await ev(()=>{const l=[...document.querySelectorAll('.wkopen')].filter(b=>/My strength/.test(b.textContent));if(l[0])l[0].click();return l.length}),1);await wait();
      is(await top(),'strength');await p.click('.k-back');await wait();is(await top(),'');
    });
    await t('today, the pace, the three figures, the steps and the chart; nothing about the days to come',async()=>{
      await ev(()=>strengthOpen('s_deadlift'));await wait();
      /* the same line worked out here: the median slope over ln(days + 30) */
      const w=[...Array(13).keys()].map(i=>1.1*(125+Math.round(12.5*Math.log(1+i/3)/Math.log(5)/2.5)*2.5)), X=d=>Math.log(d+30), sl=[];
      w.forEach((v,i)=>{for(let j=i+1;j<13;j++)sl.push((w[j]-v)/(X(j*5)-X(i*5)))});sl.sort((a,b)=>a-b);
      const b=(sl[38]+sl[39])/2, month=(b*(X(61)-X(31))).toFixed(1), gain=Math.round(b*(X(61)-X(0)));
      is(await text('.sf-hero'),'Now, for one rep151 kg+'+month+' kg in a month');
      is((await rows('.sf-three'))[0],['In 9 weeks+'+gain+' kgon the chart','A week5 setswas 4','Goal160 kg9 kg to go']);
      is((await rows('.sf-card .sf-r')).slice(0,4),[['155 kg','3 × 140 kg'],['160 kg','3 × 145 kg'],['Sessions counted','13'],['Best set','3 × 137.5 kg']]);
      const s=await text('.k-body');must(!/January|February|forecast|likely|in 6 weeks|±/i.test(s),s);
      const g=await ev(()=>{const c=document.querySelector('.sf-ch'), W=c.viewBox.baseVal.width;return{al:c.getAttribute('aria-label'),hi:[...c.querySelectorAll('.hi')].map(x=>x.textContent),last:Math.max(...[...c.querySelectorAll('rect')].map(r=>+r.getAttribute('x')))/W,bad:/NaN|Infinity|undefined/.test(document.querySelector('.sf-all').innerHTML)}});
      must(/The next goal is 160 kg/.test(g.al)&&!g.bad&&g.last>.9,JSON.stringify(g));is(g.hi,['160','151']);
    });
    /* One sentence may repeat: "151 kg is 1.8 times your weight" says how the two big figures belong together. It is in the
       picture Ivan approved on 28 Dec 2026. Everything else there still says each number once. */
    await t('no number is said twice above the chart, but for the one sentence that ties the ratio to the lift',async()=>{
      const is1=await text('.sfr-top + p');must(/^\d+ kg is [\d.]+ times your weight/.test(is1),is1);
      const n=(await text('.sf-top')).replace(is1,'').match(/\d+(\.\d+)?( [a-z]+)?/g);is(n.length,new Set(n).size,n.join());
    });
    await t('the chosen lift stands at the first edge of the strip, every one of them, with no cut name before it',async()=>{
      for(const id of ['s_back_squat','s_deadlift','s_bench_press','s_back_squat']){
        await p.click('#seg-sfc button[data-v="'+id+'"]');await wait(900);
        const g=await ev(()=>{const s=document.querySelector('#seg-sfc'),b=s.querySelector('[aria-selected=true]');return[b.dataset.v,Math.round(b.getBoundingClientRect().left-s.getBoundingClientRect().left),s.classList.contains('fl')]});
        must(g[0]===id&&Math.abs(g[1])<=1&&!g[2],JSON.stringify(g));
      }
    });
    await t('a lift that stands still says so, and keeps its goal and steps',async()=>{
      await p.click('#seg-sfc button[data-v="s_bench_press"]');await wait();
      const h=await text('.sf-hero'), s=await text('.sf-all');must(/no clear change$/.test(h)&&!/in a month/.test(h)&&/too small to call it a rise or a drop/.test(s)&&/Steps to the goal/.test(s),s);is(await ev(()=>document.querySelectorAll('.sf-three').length),1);
    });
    await t('the chosen lift stays after a reload',async()=>{
      await p.reload();await p.waitForFunction(()=>typeof ST!=='undefined'&&ST.sessions.length===13);await wait(600);await ev(()=>strengthOpen());await wait();
      is(await ev(()=>document.querySelector('#seg-sfc [aria-selected=true]').dataset.v),'s_bench_press');
    });
    await t('another lift is opened from the list, at the top of the page',async()=>{
      await ev(()=>window.scrollTo(0,9999));await p.click('.sf-o[data-id="s_overhead_press"]');await wait();
      must(/3 more sessions to see the pace/.test(await text('.sf-card')),await text('.sf-card'));is(await ev(()=>window.scrollY),0);
    });
    await t('a sore back: it is said, no goal is pushed',async()=>{
      await ev(()=>{injuriesEdit().push({area:'back',how:'tear',since:today()});save();strengthOpen('s_deadlift')});await wait();
      const s=await text('.sf-all');must(/A sore spot is marked/.test(s)&&!/160 kg|to go|in a month/.test((await text('.sf-top'))+(await text('.sf-ch')))&&!/Steps to the goal/.test(s),s);await ev(()=>{injuriesEdit().length=0;save()});
    });
    await t('three sessions: how many more it takes, no goal',async()=>{
      await seed(3);await ev(()=>{NAV=[];strengthOpen('s_deadlift')});await wait();
      const s=await text('.sf-all');must(/3 more sessions to see the pace/.test(s)&&/143 kg/.test(await text('.sf-hero'))&&!/Steps to the goal/.test(s),s);
    });
    /* The same history for the body weight. The best bench set of the last six weeks is 87.5 × 5: 87.5 · (1 + 5/30) = 102.08.
       At 80 kg that is 1.28; between 75 and 83 kg, 5/8 of the way, 25 % of competitors stand under 110.375 → 111 kg, 111 − 102 = 9
       more; the share 10 + 15·(102.08 − 98.375)/12 = 14.6 → 14. */
    const rel=()=>ev(s=>{(0,eval)(s);viewSet('sfc.y','kg');save();NAV=[];strengthOpen('s_bench_press')},SFC_REL(13));
    await t('how much my bench is for my body weight: the ratio, the level, the way to the next, the share of those who compete',async()=>{
      await rel();await wait();const s=await text('.sfr');
      must(/Confident/.test(s)&&/1\.28/.test(s)&&/9 kg more to “Advanced”/.test(s)&&/compete in powerlifting/.test(s)&&/more than 14 in 100\(14%\)/.test(s)&&/111 kg/.test(await text('.sfr-at')),s);
      must(/people in this data: OpenPowerlifting, 156,577 people in all, 26 December 2026/.test(s),'the share stands without its data, size and date: '+s);
    });
    await t('in a cut the bar stands and the ratio rises, and it is said with the numbers',async()=>{
      await p.click('#seg-sfcy button[data-v="x"]');await wait();const s=await text('.sf-card');must(/6 kg lighter/.test(s)&&/86 → 80 kg/.test(s),s);
    });
    await t('a sore chest: the level stays, no next one is named',async()=>{
      await ev(()=>{injuriesEdit().push({area:'chestA',how:'tear',since:today()});save();render()});await wait();const s=await text('.sfr');must(/Confident/.test(s)&&!/more to/.test(s)&&!(await text('.sfr-at')),s);await ev(()=>{injuriesEdit().length=0;save()});
    });
    await t('sex not known: the ratio and the way to the profile, where it is confirmed; nothing is saved here',async()=>{
      await ev(()=>{ST.profile.sex='';save();render()});await wait();const s=await text('.sfr');must(/1\.28/.test(s)&&!/Level/.test(s),s);
      await p.click('.sfr button');await wait();is(await top(),'setId');is(await ev(()=>ST.profile.sex),'');await ev(()=>navBack());await wait();is(await top(),'strength');
    });
    await t('under 18: the ratio and no level; no weigh-in: a way to add it',async()=>{
      await ev(()=>{window.ageBlocked=()=>false;/* An account under 18 is stopped (adults-only.test.js); here the calmer limits under that screen are seen to hold by themselves. */ST.profile.sex='m';ST.profile.born=+today().slice(0,4)-17;ST.profile.bday=null;save();render()});await wait();must(/Until 18/.test(await text('.sfr'))&&!/in 100/.test(await text('.sfr')),await text('.sfr'));
      await ev(()=>{ST.profile.born-=13;window.__bw=ST.profile.bw;ST.profile.bw=[];save();render()});await wait();await p.click('.sfr button');await wait();is(await top(),'checkin');await ev(()=>{ST.profile.bw=window.__bw;save();navBack()});await wait();
    });
    await t('a finger to the side goes to the next lift, to the other side back',async()=>{
      await ev(()=>{NAV=[];strengthOpen(sfLifts().main[0].id)});await wait();const ids=await ev(()=>sfLifts().main.map(r=>r.id));
      const swipe=dx=>ev(dx=>{const e=document.querySelector('.sf-hero'),mk=x=>new Touch({identifier:1,target:e,clientX:x,clientY:200});e.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[mk(160)],changedTouches:[mk(160)]}));e.dispatchEvent(new TouchEvent('touchend',{bubbles:true,touches:[],changedTouches:[mk(160+dx)]}))},dx);
      const cur=()=>ev(()=>sfcPick(sfLifts()).id);await swipe(-90);await wait();is(await cur(),ids[1]);await swipe(90);await wait();is(await cur(),ids[0]);
    });
    await t('every lift trained is found by its name, and a tap opens it',async()=>{
      await ev(()=>openSearch('sfcAll'));await wait();is(await ev(()=>document.querySelectorAll('#slocal .sf-o').length),4);await p.fill('#sq','overhead');await wait(600);
      is(await ev(()=>[...document.querySelectorAll('#slocal .sf-o')].map(b=>b.dataset.id)),['s_overhead_press']);await p.click('#slocal .sf-o');await wait();is([await top(),await ev(()=>sfcPick(sfLifts()).id)],['strength','s_overhead_press']);
    });
    await t('no gym session at all: one plain line, and no row in Statistics',async()=>{
      await ev(()=>{ST.sessions=[];save();NAV=[];go('strength')});await wait();must(/Nothing to show yet/.test(await text('.k-body')),await text('.k-body'));is(await ev(()=>sfcOpenRow()),'');
    });
    await t('the menu explains how the maximum is estimated and that it is no call to try it',async()=>{
      await seed(13);await ev(()=>{NAV=[];strengthOpen('s_deadlift')});await wait();await p.click('.k-headr button');await wait();await ev(()=>document.querySelector('#scrim .menu button').click());await wait();
      must(/sets of 10 reps or fewer.*not a call to try that weight/.test(await text('#scrim')),await text('#scrim'));
    });
    await t('on the smallest iPhone nothing is wider than the page',async()=>{await ev(()=>closeSheet());is(await ev(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.sf-three>div')].every(d=>d.scrollWidth<=d.clientWidth+1)),true)});
  }catch(e){fail++;console.log('FAIL '+e.message)}
  await P.browser.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
