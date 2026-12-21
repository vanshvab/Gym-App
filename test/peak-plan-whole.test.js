/* OVERHUMAN — a peak for a record leaves the mesocycle whole (Ivan, 21 Dec: «От воно псує весь мій
   мезосайкл, чи як?»)

   Through the running app: the workout the plan's day opens (beginDay) before a peak, during it and
   after it is stopped. During: the peaked lift in its slot (a lift the plan lacks stands in the
   closest slot), every other slot at half its sets, rounded up. After: the same workout as before,
   movement for movement and set for set; the block's week and its deload untouched. */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(()=>{console.log('PASS '+n);pass++},e=>{console.log('FAIL '+n+': '+e.message);fail++})}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))}
(async function(){
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-07T14:00:00+01:00'});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  /* every day of the plan as beginDay opens it: [movement, working sets] per entry */
  const days=()=>P.page.evaluate(function(){
    const m=ST.mesos.find(x=>x.active), w=mesoWeek(m), out=[];
    for(let i=0;i<m.days.length;i++){ST.draft=null;beginDay(m,i,w);
      out.push(ST.draft.entries.map(en=>[en.exId,en.sets.filter(s=>!s.warm).length]))}
    ST.draft=null;return{days:out,week:w,weeks:m.weeks,dl:[1,2,3,4,5,6].map(k=>isDeload(m,k)),plan:JSON.stringify(m.days)};
  });
  try{
    const before=await days();
    must(before.days.some(d=>d.length>1),'the seeded plan has no day with two movements');
    /* the dips are in no day of the seeded plan: they take the closest free slot */
    const put=await P.page.evaluate(function(){
      const m=ST.mesos.find(x=>x.active);ST.profile.bw=[{date:today(),kg:84}];
      const s=addDays(today(),-10), pd=peakSlot(m,'s_weighted_dip',[]);
      m.peak={lifts:['s_weighted_dip'],weeks:4,start:s,test:addDays(s,25),base:{s_weighted_dip:131.5},put:{s_weighted_dip:pd},at:Date.now()};save();
      return pd;
    });
    must(put&&put.was,'the dips did not take another movement\'s slot');
    const during=await days();
    await t('during the peak: the dips in the slot they took, every other slot at half its sets, the plan not rewritten',function(){
      const d=during.days[put.di];
      is(d[put.si][0],'s_weighted_dip','the peaked lift');
      before.days.forEach((day,di)=>day.forEach((e,si)=>{if(di===put.di&&si===put.si)return;
        const got=during.days[di].find(x=>x[0]===e[0]);
        is(got&&got[1],Math.max(1,Math.ceil(e[1]/2)),'day '+(di+1)+' '+e[0])}));
      is(during.plan,before.plan,'m.days');
    });
    await P.page.evaluate(function(){peakStop(ST.mesos.find(x=>x.active))});
    const after=await days();
    await t('stopped: every day opens exactly as before — '+put.was+' back in its slot, every set count',function(){
      is(after.days,before.days);is(after.plan,before.plan,'m.days');
    });
    await t('the week counter and the deload did not move',function(){
      is([during.week,during.weeks,during.dl],[before.week,before.weeks,before.dl],'during');
      is([after.week,after.weeks,after.dl],[before.week,before.weeks,before.dl],'after');
    });
    await t('no errors',function(){if(!P.clean())throw new Error(P.errors.join(' ; '))});
  }finally{await P.close()}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
