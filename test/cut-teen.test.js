/* OVERHUMAN — a cut at 16 and 17 (Ivan, 27 Dec: «лиши хоча б обережний»). Open only over the normal weight for the
   height and age, only at the cautious pace, up to 12 weeks by the calendar, then eight weeks without one.

   By hand, from the published IOTF table (Cole 2000; S421): a boy of exactly 17 is over from a body mass index of 24.46,
   which at 178 cm is 24.46 × 1.78² = 77.5 kg; a girl from 24.70, 78.3 kg. At 17.25 a boy's line is 24.595, 77.93 kg.
   The cautious pace aims at 0.375 % of the weight a week: at 85 kg 0.319 kg, 351 kcal a day; at 150 kg it would be
   0.56 kg, held to 0.45 kg (Pediatrics 2017), 495 kcal a day. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const src=fs.readFileSync(path.join(__dirname,'..','public','js','domain','age-policy.js'),'utf8');
const ctx={};vm.createContext(ctx);vm.runInContext(src+';this.x={teenBmi,teenOver,teenYears}',ctx);const A=ctx.x;
t('the line is the published one, straight between two ages, and the higher one when sex is not stated',()=>{
  is([A.teenBmi(16,'m'),A.teenBmi(17,'m'),A.teenBmi(17,'f'),A.teenBmi(18,'f')],[23.9,24.46,24.7,25]);
  ok(Math.abs(A.teenBmi(17.25,'m')-24.595)<1e-9);is(A.teenBmi(17,''),24.7);
});
t('17, 178 cm: 77.4 kg is normal and 77.6 is over for a boy; for a girl 78.2 and 78.4',()=>{
  const o=(kg,sex)=>A.teenOver({kg,cm:178,sex,years:17});
  is([o(77.4,'m'),o(77.6,'m'),o(78.2,'f'),o(78.4,'f')],[false,true,false,true]);
  is([A.teenOver({kg:0,cm:178,years:17}),A.teenOver({kg:90,cm:null,years:17}),A.teenOver({kg:90,cm:178,years:null})],[false,false,false],'nothing known, nothing open');
});
t('only the year of birth known: the end of that year of life, which asks for more weight',()=>is(A.teenYears(null,16,'2026-12-26'),17));

const NOW='2026-12-26T12:00:00';
const teen=(kg,cm)=>"ST.profile.born=2009;ST.profile.bday='2009-09-26';ST.profile.sex='m';ST.profile.height="+(cm||178)+";ST.food.log=[];ST.food.phases=[];ST.food.plan=null;ST.food.checkins=[];"+
  "ST.food.style='auto';ST.food.ramp='';ST.food.cutSoon='';ST.profile.bw=[];for(let i=0;i<150;i++)ST.profile.bw.push({date:addDays(today(),-i),kg:"+kg+"});ST.food.phase=Object.assign(dietNewPhase('maintain',{id:'m1',start:addDays(today(),-100)}),{fresh:false,at:5});ST.profile.goal='maintain';retarget();";
(async function(){
  const p=await boot({lang:'en',seed:'lifter',clockRun:NOW,state:teen(85)});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const run=f=>p.page.evaluate(f), wait=()=>p.page.waitForTimeout(250);
  const state=()=>run(()=>({kind:curPhase().kind,preset:curPhase().preset,weeks:curPhase().weeks,kcal:ST.food.goals.kcal}));
  const shut=()=>run(()=>[...document.querySelectorAll('.choice')].map(b=>b.disabled));
  const o={};
  /* the open one, on the phase screen */
  o.est=(await state()).kcal;await run("PH=null;phaseSheet();phaseKind('cut')");await wait();
  o.screen=await shut();o.pick=await run(()=>{phasePick('rec');phasePick('fast');return[PH.kind,PH.preset,PH.weeks]});
  o.words=await run(()=>[...document.querySelectorAll('.choice.shut .pill')].map(e=>e.textContent));
  /* every way in gives the cautious pace, whatever pace was asked */
  o.ways=await run(()=>{const r={},was=JSON.stringify(ST.food),W={start:()=>startPhase({kind:'cut',preset:'fast',weeks:40}),goal:()=>switchGoal('cut'),change:()=>goalChange('cut',0,'fast')};
    for(const k in W){ST.food=JSON.parse(was);W[k]();const h=curPhase();r[k]=[h.kind,h.preset,h.weeks<=12]}
    ST.food=JSON.parse(was);const n=planPhase({kind:'cut',preset:'fast',start:addDays(today(),7)});r.plan=[n.kind,n.preset];ST.food=JSON.parse(was);save();return r});
  await run("startPhase({kind:'cut'})");o.cut=await state();
  /* the limits of rate and share */
  await run(teen(150)+"startPhase({kind:'cut'})");o.heavy=await run(()=>{const w=150,ph=curPhase();return[3000,1900].map(x=>x-targetsFor(x,ph,w,{ffm:40,pct:20}).t.kcal)});
  /* a normal weight, and nothing known */
  await run(teen(75)+"NAV=[];closeSheet();PH=null;phaseSheet();phaseKind('cut')");await wait();
  o.normal=await run(()=>({kind:PH.kind,said:!!document.querySelector('#teencut'),start:startPhase({kind:'cut'}).phase.kind}));
  await run("closeSheet();ST.profile.height=null;NAV=[];PH=null;phaseSheet();phaseKind('cut')");await wait();
  o.height=await run(()=>[teenCutWhy(),(document.querySelector('#scrim')||{}).innerText||'']);
  /* the last weigh-in is old: nothing new begins on it, what runs goes on, and a break still leads back */
  const OLD="ST.profile.bw=[{date:addDays(today(),-300),kg:85},{date:addDays(today(),-20),kg:85}];";
  o.old=await run(teen(85)+OLD+"[teenCutWhy(),startPhase({kind:'cut'}).phase.kind]");
  o.oldRuns=await run(teen(85)+"ST.food.phase=Object.assign(dietNewPhase('cut',{id:'c1',preset:'slow',start:addDays(today(),-60)}),{fresh:false,at:6});ST.profile.goal='cut';"+OLD+
    "const a=[phaseAgeCheck(),curPhase().kind,startPhase({kind:'cut',weeks:10}).phase.kind];dietBreak(1);a.concat([curPhase().next.kind,curPhase().next.preset])");
  /* a normal weight 20 days ago ends a running cut; a break that ends on an old weight waits for a new one, and says so */
  o.oldNormal=await run(teen(85)+"ST.food.phase=Object.assign(dietNewPhase('cut',{id:'c1',preset:'slow',start:addDays(today(),-60)}),{fresh:false,at:6});ST.profile.goal='cut';ST.profile.bw=[{date:addDays(today(),-20),kg:74}];phaseAgeCheck();curPhase().kind");
  await run(teen(85)+"ST.food.phase=Object.assign(dietNewPhase('maintain',{id:'m2',start:addDays(today(),-7)}),{fresh:false,at:7,next:{id:'n1',kind:'cut',preset:'slow',weeks:null,start:today(),at:7,bridge:true}});ST.profile.bw=[{date:addDays(today(),-16),kg:85}];closeSheet();NAV=[];TAB='food';resumeDay();render()");await wait();
  o.waits=await run(()=>[curPhase().kind,!!curPhase().next,!!document.querySelector('#cutweigh'),!!document.querySelector('#suggbridge')]);
  await run("addBW(85,today());render()");await wait();o.goes=await run(()=>[curPhase().kind,curPhase().preset,curPhase().start===today(),!!document.querySelector('#cutweigh')]);
  /* a second phone opened five days after the first: the same first day */
  o.phones=await run(teen(85)+"ST.food.phase=Object.assign(dietNewPhase('maintain',{id:'m2',start:addDays(today(),-20)}),{fresh:false,at:7,next:{id:'n1',kind:'cut',preset:'slow',weeks:null,start:addDays(today(),-5),at:7,bridge:true}});phaseDue();const a=dayGap(curPhase().start,today());"+
    "ST.food.phase=Object.assign(dietNewPhase('maintain',{id:'m2',start:addDays(today(),-20)}),{fresh:false,at:7,next:{id:'n1',kind:'cut',preset:'slow',weeks:null,start:addDays(today(),-5),at:7,bridge:true}});ST.profile.bw=[{date:addDays(today(),-2),kg:85},{date:addDays(today(),-40),kg:85}];phaseDue();[a,dayGap(curPhase().start,today())]");
  /* a weight far under the range */
  await run(teen(48)+"closeSheet();NAV=[];PH=null;phaseSheet();phaseKind('cut')");await wait();o.thin=await run(()=>[teenCutWhy(),(document.querySelector('#scrim')||{}).innerText||'']);
  o.first=await run(()=>[['',''],[178,75],[178,85]].map(x=>{const f=obPlan({goal:'lose',bday:'2009-09-26',sex:'m',height:x[0],weight:x[1],sports:['strength']},today()).food;return[f.phase,f.swapped,f.why]}));
  /* 15: closed at any weight */
  o.fifteen=await run(teen(110)+"ST.profile.born=2011;ST.profile.bday='2011-03-01';phaseKindFor('cut')");
  /* the weight comes back into the normal range: the cut ends, and Food says why */
  await run(teen(76)+"ST.food.phase=Object.assign(dietNewPhase('cut',{id:'c1',preset:'slow',start:addDays(today(),-40)}),{fresh:false,at:6});ST.profile.goal='cut';save();retarget();window.__k=ST.food.goals.kcal;resumeDay();closeSheet();NAV=[];TAB='food';render()");await wait();
  o.back=await run(()=>[curPhase().kind,!!document.querySelector('#cutnormal')]);o.up=await run(()=>[window.__k,ST.food.goals.kcal]);
  /* a cut at a faster pace found at 17 goes over to the cautious one, and does not end */
  await run(teen(90)+"ST.food.phase=Object.assign(dietNewPhase('cut',{id:'c1',preset:'rec',start:addDays(today(),-20)}),{fresh:false,at:6});ST.profile.goal='cut';phaseAgeCheck()");o.found=await run(()=>[curPhase().kind,curPhase().preset,phaseAgeCheck()]);
  /* weeks of eating over do not make it longer, and nobody is told that a week failed */
  const cut84="ST.food.phase=Object.assign(dietNewPhase('cut',{id:'c1',preset:'slow',start:addDays(today(),-84)}),{fresh:false,at:6});ST.profile.goal='cut';ST.food.plan={tdee:2600,n:3,date:addDays(today(),-90),held:0,kcal:2200,floor:null};for(let i=1;i<=28;i++)ST.food.log.push({id:'l'+i,date:addDays(today(),-i),name:'meal',g:100,per:{kcal:3200,p:120,c:400,f:120}});";
  o.over=await run(teen(90)+cut84+"[cutWeekOff(),cutRun().weeks,cutRun().off]");
  /* the limit, then eight weeks */
  await run("ST.food.cutSoon='c1;'+addDays(today(),-8);phaseDue()");
  o.rest=await run(()=>{const w=cutWait();startPhase({kind:'cut'});return[curPhase().kind,dayGap(today(),w),curPhase().next.start===w,curPhase().next.preset]});
  /* the first day moved forward does not give new weeks */
  o.moved=await run(teen(90)+"ST.food.phase=Object.assign(dietNewPhase('cut',{id:'c1',preset:'slow',start:addDays(today(),-70)}),{fresh:false,at:6});ST.profile.goal='cut';startPhase({kind:'cut',start:today()});Math.round(cutRun().weeks)");
  /* 18: as for anyone */
  o.adult=await run(teen(75)+"ST.profile.born=2008;ST.profile.bday='2008-06-01';startPhase({kind:'cut',preset:'rec'});[curPhase().kind,curPhase().preset]");
  const clean=p.clean(), errs=p.errors;await p.close();

  t('17, 85 kg at 178 cm: Cut opens with the cautious pace; the other two are locked, from 18',()=>{is(o.screen,[false,true,true]);is(o.pick,['cut','slow',12]);is(o.words,['From 18','From 18'])});
  t('every way in gives the cautious pace and no more than 12 weeks',()=>is(o.ways,{start:['cut','slow',true],goal:['cut','slow',true],change:['cut','slow',true],plan:['cut','slow']}));
  t('the calories: 351 under what is burned, to ten',()=>{is([o.cut.kind,o.cut.preset],['cut','slow']);ok(Math.abs(o.est-o.cut.kcal-351)<=10,o.est+' → '+o.cut.kcal)});
  t('150 kg: 0.45 kg a week, 495 kcal a day, and never over a fifth of what is burned',()=>{ok(Math.abs(o.heavy[0]-495)<=5,o.heavy[0]);ok(o.heavy[1]<=380,o.heavy[1])});
  t('75 kg, a normal weight: Cut is not chosen, a sheet says why, and the engine starts none',()=>is(o.normal,{kind:'maintain',said:true,start:'maintain'}));
  t('no height: closed, and the sheet asks for it',()=>{is(o.height[0],'height');ok(/height/i.test(o.height[1]),o.height[1])});
  t('15: closed at any weight',()=>is(o.fifteen,'maintain'));
  t('back in the normal range the cut ends by itself, with the reason on Food',()=>is(o.back,['maintain',true]));
  t('... and the calories go up by a step of at most 250, not at once',()=>ok(o.up[1]>o.up[0]&&o.up[1]-o.up[0]<=250,o.up.join(' → ')));
  t('the last weigh-in 20 days old: no new cut; one that runs goes on, a break leads back to it',()=>{is(o.old,['weight','maintain']);is(o.oldRuns,[false,'cut','cut','cut','slow'])});
  t('a normal weight 20 days ago ends the running cut',()=>is(o.oldNormal,'maintain'));
  t('a break that ends on a 16-day-old weight: the cut waits and Food asks for a weight; with one it begins that day',()=>{is(o.waits,['maintain',true,true,false]);is(o.goes,['cut','slow',true,false])});
  t('a phone opened later begins the planned cut on its own day, or on the day of the first weigh-in after it',()=>is(o.phones,[5,2]));
  t('48 kg at 178 cm: closed, and nobody is told that this is a normal weight',()=>{is(o.thin[0],'normal');ok(/not above the normal range/.test(o.thin[1])&&!/within the normal/.test(o.thin[1]),o.thin[1])});
  t('the first run: a cut only over the range, and "not filled in" when it is not',()=>is(o.first,[['maintain',true,'unknown'],['maintain',true,''],['cut',false,'']]));
  t('a faster cut found at 17 goes over to the cautious pace, once',()=>is(o.found,['cut','slow',false]));
  t('four weeks eaten over: still 12 weeks, and no card about them',()=>is(o.over,[null,12,0]));
  t('after the limit, eight weeks before the next one',()=>is(o.rest,['maintain',56,true,'slow']));
  t('moving the first day does not give new weeks',()=>is(o.moved,10));
  t('18: the recommended pace, at any weight, as before',()=>is(o.adult,['cut','rec']));
  t('no page errors',()=>ok(clean,errs.join(' | ')));
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
