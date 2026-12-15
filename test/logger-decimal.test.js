/* OVERHUMAN — the set boxes write a fraction one way

   What Ivan saw (15 Dec, screenshot, Ukrainian): «Підтягування в гравітроні»,
   three sets of 27.3 kg. The box he had typed read "27,3" (the set pad types
   the Ukrainian comma, kit.js padSep), the two filled from the stored set read
   "27.3", and the "last time" column beside them "27,3" (kgStr).

   Expected, by hand: a stored 27.3 is drawn "27,3" in Ukrainian and "27.3" in
   English — in the box, in its grey suggestion, and in the question sheet
   ("27,3 кг × 15"); the box still reads back as 27.3 (decNum), so ticking or
   editing it stores the same number.

     node test/logger-decimal.test.js                                     */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'lifter'});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const sep=lang==='uk'?',':'.';
    await a.screen("NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));"+
      "ST.draft.entries.unshift({exId:'s_assisted_pull_up',src:null,note:'',rest:120,ss:null,tgt:{},sets:[0,1,2].map(i=>({w:27.3,reps:15,rir:'',done:i<2,warm:false}))});"+
      "save();NAV=[{screen:'log',params:{}}];render()",'#sw_0_0');
    must(await a.value("ST.draft.entries[0].exId")==='s_assisted_pull_up','the gravitron entry is not first');
    is(await a.value("[0,1,2].map(i=>document.getElementById('sw_0_'+i).value)"),['27'+sep+'3','27'+sep+'3','27'+sep+'3'],
      lang+': every weight box of 27.3 kg reads the same, the language\'s way');
    /* the box read back: typing the same text stores the same number */
    is(await a.value("(function(){const el=document.getElementById('sw_0_2');setVal(0,2,'w',el.value);return ST.draft.entries[0].sets[2].w})()"),27.3,
      lang+': the box reads back as 27.3');
    is(await a.value("(function(){oddSheet(0,2);const t=(document.querySelector('#scrim .num')||{}).textContent||'';closeSheet();return t})()"),
      lang==='uk'?'27,3 кг × 15':'27.3 kg × 15',lang+': the question sheet names the set the same way');
    await a.close&&a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+(e.stack||e.message));console.log('\n0 passed, 1 failed');process.exit(1)});
