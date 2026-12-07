/* OVERHUMAN — the self-learning reads a skipped week and a pause as no data

   Decided with the owner and the self-learning chat (2026-12-06):
   · a week ended by hand with a muscle's session skipped (m.skip[w]) is no
     data for that muscle — not a week that "held" fewer sets, not zero;
   · a block lengthened by "repeat the last week" after a pause
     (m.pauseWeeks) is read as lengthened by the pause, not as a block that
     climbed a week longer.

   On the shared lifter fixture (an Upper/Lower block, weeks 1-3 trained
   with RIR on every set), in the running app. Expected values by hand:
     · block length, block ended after week 3 by systemic fatigue
       (half the trained muscles at MRV): held 3, break 4;
       with week 2 ended with skips: held 2, break 3;
       with one week repeated after a pause: held 2, break 3;
     · "held" weekly sets for chest: the most of any week; a week with the
       chest session skipped is left out, never counted as fewer sets;
     · starting volume: week 1 or 2 with the muscle skipped → nothing learned.

     node test/learn-skip.test.js                                         */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

/* The block ended after week 3 because half its muscles reached MRV — the
   systemic signal lrnBlockWeeks learns a length from. */
const ENDED="(function(){const m=ST.mesos.find(x=>x.active);const ks=Object.keys(plannedDirect(m,3)).filter(k=>MUS[k]);"+
  "ks.slice(0,Math.ceil(ks.length/2)).forEach(k=>{m.mus[k]=Object.assign(m.mus[k]||{},{mrv:10,mrvWeek:3})});"+
  "m.ended={planned:m.weeks,at:3,date:today()};m.closed={1:1,2:1,3:1};save();return ks.length})()";
const WEEKS="(function(){const m=ST.mesos.find(x=>x.active);const r=lrnBlockWeeks(m);return r.obs.map(o=>[o.kind,o.v])})()";

(async()=>{
  const a=await boot({lang:'uk',seed:'lifter',state:ENDED});
  if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
  must(await a.value("lrnShare(ST.sessions.filter(s=>s.mesoId===ST.mesos.find(x=>x.active).id))>=LRN.rirShare"),'the fixture should carry RIR on enough sets to be read at all');

  is(await a.value(WEEKS),[['held',3],['break',4]],'a block ended after 3 weeks by fatigue: held 3, break 4');
  is(await a.value("(function(){const m=ST.mesos.find(x=>x.active);m.skip={2:{days:[1],mus:['quads'],prev:{},at:1}};return 1})()&&"+WEEKS),
    [['held',2],['break',3]],'with week 2 ended with skips, that week does not count as a week climbed');
  is(await a.value("(function(){const m=ST.mesos.find(x=>x.active);m.skip={};m.pauseWeeks=[2];return 1})()&&"+WEEKS),
    [['held',2],['break',3]],'with a week repeated after a pause, the block reads as lengthened by the pause');
  await a.value("(function(){const m=ST.mesos.find(x=>x.active);m.pauseWeeks=[];return 1})()");

  /* "held" weekly sets for chest, by hand from the fixture's sessions. */
  const byWeek=await a.value("(function(){const m=ST.mesos.find(x=>x.active),o={};ST.sessions.filter(s=>s.mesoId===m.id).forEach(s=>s.entries.forEach(en=>{const e=exById(en.exId);if(e&&e.pri.indexOf('chest')>=0)o[s.week]=(o[s.week]||0)+workSets(en).length}));return o})()");
  must(byWeek[1]&&byWeek[3],'chest should be trained in weeks 1-3: '+JSON.stringify(byWeek));
  const held=()=>a.value("(function(){const m=ST.mesos.find(x=>x.active);delete m.mus.chest;const r=lrnBlockObs(m,'chest');const h=r.obs.find(o=>o.kind==='held');return h?[h.v,h.week]:null})()");
  const maxW=Object.keys(byWeek).reduce((b,w)=>byWeek[w]>byWeek[b]?w:b);
  is(await held(),[byWeek[maxW],+maxW],'chest held the most sets of any week: '+byWeek[maxW]+' in week '+maxW);
  await a.value("(function(){ST.mesos.find(x=>x.active).skip={"+maxW+":{days:[0],mus:['chest'],prev:{},at:1}};return 1})()");
  const rest=Object.keys(byWeek).filter(w=>w!==maxW), max2=rest.reduce((b,w)=>byWeek[w]>byWeek[b]?w:b);
  is(await held(),[byWeek[max2],+max2],'with that week skipped for chest, it is left out — the next best week stands');

  /* Starting volume: a skipped week 1 for chest teaches nothing about it. */
  is(await a.value("(function(){const m=ST.mesos.find(x=>x.active);m.skip={1:{days:[0],mus:['chest'],prev:{},at:1}};const r=lrnBlockStart(m,'chest');return[r.obs.length,r.skip]})()"),
    [0,'skipped'],'week 1 skipped for chest: nothing is learned about its starting volume');

  is(a.clean(),true,'nothing threw'+(a.errors.length?': '+a.errors[0]:''));
  await a.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
