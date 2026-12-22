/* OVERHUMAN — «Почати» on the plan screen did not start the program or the diet phase

   The new first run (ui/screen-onboard-new.js, behind ST.settings.obNew) ends on "Your plan": the week as a calendar,
   the strength program with its days a week, the diet phase. "Start" only marked onboarding done, so everything that
   screen showed was thrown away: no plan running, no phase, the week forgotten.

   Driven through the running app with real taps and a real reload (probe.js). The expected values are READ OFF THE
   PLAN SCREEN as a person sees it — the program card's title and "N days a week", the weekdays of the calendar that
   hold a session, the food card's phase — and translated with the English strings and a hand-written table of
   weekday and phase names, never taken from what obnStart returns.

     node test/onboard-start.test.js                                        */
const {boot,must}=require('./probe.js');
const fs=require('fs'),path=require('path');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* the program names as the English screen writes them: obn.pr_<id> */
const SRC=fs.readFileSync(path.join(__dirname,'..','public','js','data','strings','onboard.js'),'utf8');
const PROG={};SRC.replace(/pr_(\w+):\['([^']+)'/g,(_,id,en)=>{PROG[en]=id});
const WD=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const PHASE={'Muscle gain':'bulk','Cut':'cut','Maintenance':'maintain','Recomposition':'maintain'};

/* what the plan screen shows, read from its cards by structure, the words as drawn */
const SHOWN=()=>{
  const cards=[...document.querySelectorAll('.obn-plan .obn-card')], head=c=>c.querySelector('.obn-ch h3').textContent;
  const val=c=>{const v=c.querySelector('.obn-ch .k-value');return v?v.textContent:''};
  const week=cards.find(c=>c.querySelector('.obn-cal')), prog=cards.find(c=>c.querySelector('.obn-3'));
  const food=cards.filter(c=>c!==week&&c!==prog&&val(c))[0];
  const perSess=prog?[...prog.querySelectorAll('.k-row')].map(r=>r.textContent).find(x=>/≈\s*\d+/.test(x)):null;
  return{cal:week?[...week.querySelectorAll('.obn-cal')].map(r=>({d:r.querySelector('.obn-cd').textContent,on:!!r.querySelector('.obn-sess')})):null,
    prog:prog?head(prog).split(' · ').slice(0,head(prog).split(' · ').length):null,progTitle:prog?head(prog):null,
    days:prog?val(prog):null,perSess:perSess?+/≈\s*(\d+)/.exec(perSess)[1]:null,phase:food?val(food):null,
    run:document.body.innerText.indexOf('Mesocycle')>=0,
    note:(document.querySelector('.obn-note[role=status]')||{}).textContent||'',
    offers:[...document.querySelectorAll('[onclick^="obnFit"]')].map(b=>b.textContent),mins:((ST.profile.week||{}).mins||{}).strength,focus:ST.profile.focus};
};
const STATE=()=>({done:ST.onboard.done,obn:!!document.querySelector('.obn'),
  mesos:(ST.mesos||[]).map(m=>({tpl:m.tpl,active:m.active,run:m.run&&m.run.s,plain:!!m.plain,days:m.days.length,
    sets:m.days.map(d=>d.slots.reduce((a,s)=>a+s.ws[0],0)),
    pair:m.days.map(d=>d.slots.some(s=>s.ss)),
    /* a day's minutes by the rule of S74, written out here: 8, a set 6 multi-joint / 3 one-joint / 2 in a superset, 2 of warm-up
       before a muscle's first multi-joint movement */
    mins:m.days.map(d=>{const seen={};return d.slots.reduce((a,s)=>{const e=exById(s.exId),c=e.t==='compound';let w=0;
      if(c&&!e.pri.some(k=>seen[k])){e.pri.forEach(k=>seen[k]=1);w=2}return a+w+s.ws[0]*(s.ss?2:c?6:3)},8)}),name:tr(m.name),prio:m.prio?m.prio.v:null,
    by:m.days.reduce((o,d)=>(d.slots.forEach(s=>exById(s.exId).pri.forEach(k=>o[k]=(o[k]||0)+s.ws[0])),o),{})})),
  train:ST.profile.day&&ST.profile.day.train?ST.profile.day.train.days:null,dayAt:!!(ST.profile.day&&ST.profile.day.at),
  phase:ST.food&&ST.food.phase?{id:ST.food.phase.id,kind:ST.food.phase.kind,start:ST.food.phase.start,fresh:ST.food.phase.fresh,at:ST.food.phase.at}:null,
  log:(ST.phlog||[]).filter(e=>e.who==='onboard').map(e=>({id:e.id,kind:e.kind})),today:today()});

async function walk(o){
  const p=await boot({lang:'en',onboarded:false,state:"ST.settings.obNew=true;ST.onboard={done:false,auth:false,imp:false};",
    page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
  if(!p)return null;
  const pg=p.page, tap=async sel=>{await pg.tap(sel);await pg.waitForTimeout(120)}, row=fn=>'[onclick="'+fn+'"]';
  const at=()=>pg.evaluate(()=>ST.onboard.at);
  await tap('.obn-welcome .k-bar .k-btn.primary');
  for(const s of o.sports)await tap(row("obnSport('"+s+"')"));
  await tap('.k-bar .k-btn.primary');
  must(await at()==='goal','after the sports comes the goal');
  if(o.goal)await tap(row("obnGoalSet('"+o.goal+"')"));else await tap('.obn-skip');
  if(await at()==='level'){
    if(o.sports.indexOf('strength')>=0)await tap(row("obnLevelSet('strength','mid')"));
    if(o.sports.some(s=>s!=='strength'))await tap(row("obnLevelSet('endur','new')"));
  }
  if(await at()==='place'){await tap(row("obnPlaceSet('big')"));await tap('.k-bar .k-btn.primary')}
  must(await at()==='week','the week is asked');
  if(o.sports.indexOf('strength')>=0){
    for(let i=0;i<(o.less||0);i++)await tap(row("obnN('strength',-1)"));
    if(!o.less)await tap(row("obnN('strength',1)"));                                    // four strength days
    await tap('[onclick^="(function(v){obnMins(\'strength\',v)})(\''+(o.mins||45)+'\'"]');  // 45–60 min unless asked
  }
  await tap(row('obnFree(6)'));                                              // Sunday is busy
  await tap('.k-bar .k-btn.primary');
  must(await at()==='body','the body is asked');
  await tap(row("obnSex('m')"));
  await pg.evaluate(()=>obnBday('1991-03-14'));await pg.waitForTimeout(150);  // the date picker's own handler
  await pg.fill('#obn_h','181');await pg.fill('#obn_w','84.5');
  await tap('.k-bar .k-btn.primary');
  must(await at()==='plan','the plan is shown');
  for(const z of o.zones||[])await tap('[onclick="obnFocusTap(\''+z+'\')"]');
  const before=await pg.evaluate(SHOWN);
  if(o.act){await tap('[onclick^="'+o.act+'"]');await pg.reload({waitUntil:'load'});await pg.waitForTimeout(800);must(await at()==='plan','still on the plan after the reload')}
  const shown=await pg.evaluate(SHOWN);
  await tap('.k-bar .k-btn.primary');                                        // Start
  await pg.reload({waitUntil:'load'});await pg.waitForTimeout(800);
  const st=await pg.evaluate(STATE);
  const errors=p.errors.slice();
  await p.close();
  return{before,shown,st,errors};
}

(async()=>{
  /* 1 · strength and running, goal "lose weight", a big gym, 45–60 min, Sunday busy */
  const A=await walk({sports:['strength','run'],goal:'lose'});
  if(!A){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const s=A.shown, st=A.st;
  must(s.cal&&s.cal.length===7,'the plan screen draws a seven-day calendar');
  must(s.progTitle&&s.days&&s.phase,'the plan screen shows a program and a phase: '+JSON.stringify(s));
  const tpl=PROG[s.progTitle.split(' · ')[0]], per=+/(\d+)/.exec(s.days)[1], wantDays=s.cal.filter(x=>x.on).map(x=>WD.indexOf(x.d));
  must(tpl,'the program title is one of the English names: '+s.progTitle);

  t('«Почати» on the plan screen did not start the program or the diet phase — the shown program runs after a reload',()=>{
    const on=st.mesos.filter(m=>m.active);
    is(on.length,1,'plans running:');
    is(on[0].tpl,tpl,'the program on the card ('+s.progTitle+'):');
    is(on[0].days,per,'days a week on the card:');
    is(on[0].run,'on','its run record:');is(on[0].plain,!s.run,'run as the card says (Mesocycle):');
  });
  t('the program is fitted to the minutes the card counted its sets from (≈ '+s.perSess+' sets a session)',()=>{
    if(s.perSess==null)throw new Error('no "per session" on the card');
    /* the card's figure is a mixed session of those minutes; a day with a superset can hold more sets in the same
       time, never fewer; the week's average and the minutes of each day (45–60 answered: 52) are held too */
    const x=st.mesos[0].sets, mean=x.reduce((a,n)=>a+n,0)/x.length;
    if(Math.abs(mean-s.perSess)>2)throw new Error('days of '+x+' sets, the card says ≈ '+s.perSess);
    x.forEach((n,i)=>{const over=n-s.perSess;
      if(over<-2||(over>2&&!st.mesos[0].pair[i]))throw new Error('day '+(i+1)+(st.mesos[0].pair[i]?' (with a superset)':'')+' has '+n+' sets, the card says ≈ '+s.perSess)});
    st.mesos[0].mins.forEach((n,i)=>{if(n>52)throw new Error('day '+(i+1)+' takes '+n+' min of 52')});
  });
  t('the week is kept: the weekdays of the calendar that hold a session are the training days of My day',()=>{
    is(st.train,wantDays,'training days (0 = Monday):');is(st.dayAt,true,'stamped as the person\'s decision:');
    is(wantDays.indexOf(6),-1,'Sunday, marked busy, holds nothing:');
  });
  t('the diet phase on the food card ('+s.phase+') is the running phase, journalled as onboarding\'s',()=>{
    if(!st.phase)throw new Error('no phase');
    is(st.phase.kind,PHASE[s.phase],'phase:');is(st.phase.start,st.today,'starts today:');
    is(st.phase.fresh,false,'aimed, not asking:');if(!(st.phase.at>0))throw new Error('the phase carries no decision stamp');
    is(st.log,[{id:st.phase.id,kind:PHASE[s.phase]}],'ST.phlog entries by onboarding:');
  });
  t('after Start and a reload the first run is over',()=>{is(st.done,true);is(st.obn,false,'the onboarding drawn:')});
  t('no page error on the way',()=>{if(A.errors.length)throw new Error(A.errors.join(' | '))});

  /* 2 · running only, the goal skipped: no program to start, no phase decided — the week is still kept */
  const B=await walk({sports:['run'],goal:null});
  const wB=B.shown.cal.filter(x=>x.on).map(x=>WD.indexOf(x.d));
  t('with no strength and a skipped goal Start starts no plan and no phase, and keeps the week',()=>{
    is(B.shown.progTitle,null,'program card:');
    is(B.st.mesos.length,0,'plans:');is(B.st.log,[],'phase journal by onboarding:');
    is(B.st.train,wB,'training days:');is(B.st.done,true,'first run over:');
  });
  t('no page error on the second walk',()=>{if(B.errors.length)throw new Error(B.errors.join(' | '))});

  /* 3 · two zones. Before 22 Dec the card said «Chest + Arms» and the plan was built for the first zone alone: arms
     stood at their maintenance, triceps 4 and biceps 8. The library's tables (domain/programs.js, S21), added up by
     hand for upper/lower: chest alone — chest 14, biceps 8, triceps 4. In the pair both arm
     muscles must be over that and over the ordinary week (biceps 10, triceps 6), and chest no lower than alone. */
  const big={sports:['strength'],goal:'muscle',mins:90};
  const C=await walk(Object.assign({zones:['chest']},big)), D=await walk(Object.assign({zones:['chest','arms']},big));
  const by=w=>w.st.mesos[0].by;
  t('«Chest + Arms» started the same plan as Chest alone: now the arms grow too, and the chest is no worse',()=>{
    is([by(C).chest,by(C).biceps,by(C).triceps],[14,8,4],'Chest alone:');
    is(C.st.mesos[0].prio,['chest'],'the choice is kept on the plan:');
    if(!(by(D).chest>=14&&by(D).biceps>10&&by(D).triceps>6))throw new Error('Chest + Arms: '+JSON.stringify(by(D)));
    is(D.st.mesos[0].prio.slice().sort(),['biceps','chest','triceps'],'the choice:');
    if(D.st.mesos[0].sets.some(n=>n>25))throw new Error('a session over 25 sets: '+D.st.mesos[0].sets);
  });
  t('the plan is called what the card called it, both zones or one',()=>{
    is([/Chest/.test(D.shown.progTitle),/Arms/.test(D.shown.progTitle),D.st.mesos[0].name],[true,true,'Upper / lower · Chest + Arms']);
    is([/Arms/.test(C.shown.progTitle),C.st.mesos[0].name],[false,'Upper / lower · Chest']);
  });
  const E=await walk({sports:['strength'],goal:'muscle',mins:45,zones:['chest','arms']});
  t('a pair the minutes cannot hold is refused with the reason, and neither the card nor the plan names it',()=>{
    if(!/don’t both fit into 5 workouts a week of about \d+ min/.test(E.shown.note))throw new Error('the reason: '+E.shown.note);
    is([/Chest/.test(E.shown.progTitle),/Arms/.test(E.shown.progTitle),E.st.mesos[0].prio,E.st.mesos[0].name],[true,false,['chest'],'Upper / lower · Chest']);
  });
  /* The refusal was a dead end: it said no and left the person to guess what would fit. Each offer is one tap, and what it
     did is still there after a real reload. */
  const pair={sports:['strength'],goal:'muscle',mins:45,zones:['chest','arms']};
  const F=await walk(Object.assign({act:'obnFitLonger('},pair)), G=await walk(Object.assign({act:'obnFitKeep('},pair));
  t('a refused pair said only no: it now offers the session length that holds it, and nothing changes before the tap',()=>{
    is(F.before.offers,['Fits with sessions up to 90 min','Keep one zone']);
    is([F.before.mins,F.before.focus],[45,['chest']],'before the tap:');
  });
  t('«Fits with sessions up to 90 min»: the length and both zones are kept over a reload, and the plan that starts grows both',()=>{
    is([F.shown.mins,F.shown.focus,F.shown.note,F.shown.offers],[60,['chest','arms'],'',[]]);
    is([/Chest/.test(F.shown.progTitle),/Arms/.test(F.shown.progTitle),F.st.mesos[0].name],[true,true,'Upper / lower · Chest + Arms']);
    const b=by(F);if(!(b.chest>8&&b.biceps>10&&b.triceps>6))throw new Error('not over the ordinary week: '+JSON.stringify(b));
  });
  t('«Keep one zone»: the first zone and the length stay, the question is gone after a reload',()=>{
    is([G.shown.mins,G.shown.focus,G.shown.note,G.shown.offers,G.st.mesos[0].name],[45,['chest'],'',[],'Upper / lower · Chest']);
  });
  const H=await walk(Object.assign({},pair,{less:2,zones:['arms','legs']}));
  t('a pair that fits at no length is refused with that alone, no button',()=>{
    is([H.before.days,H.before.offers],['2 days a week',[]]);
    if(!/^These two don’t fit together on this many days/.test(H.before.note))throw new Error(H.before.note);
  });
  t('no page error on these walks',()=>{const e=[].concat(C.errors,D.errors,E.errors,F.errors,G.errors,H.errors);if(e.length)throw new Error(e.join(' | '))});
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
