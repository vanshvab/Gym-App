/* OVERHUMAN — progress by exercise: the current movements first, the old
   history behind "All", sorted rising / holding / falling

   What the lifter saw: "Progress by exercise" listed every movement ever
   logged, the old Hevy history included, in no order.

   Data: the shared lifter fixture (an Upper/Lower block trained the last
   three weeks) plus the owner's real, de-identified Hevy export
   (test/fixtures/real/hevy-ivan-anon.csv, dated ~7 months back), imported
   through the real Hevy adapter in the running app.

   Expected values are computed here from the sessions themselves:
     current = the active plan's movements ∪ anything trained in 28 days;
     a trend = best Epley 1RM w·(1+(reps+RIR)/30) of the first vs the last of
     the last 6 sessions (Epley 1985), and the sort follows the sign.

     node test/ex-progress.test.js                                        */
const fs=require('fs'),path=require('path');
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-anon.csv'),'utf8');

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'lifter'});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;
    await p.evaluate(csv=>{importCommit([importInspect('workouts.csv',csv)],{});save()},CSV);
    /* Independent: which movements are current, which only in the old history. */
    const exp=await a.value("(function(){const since=addDays(today(),-28),m=ST.mesos.find(x=>x.active),plan={},last={};"+
      "m.days.forEach(d=>d.slots.forEach(s=>{plan[s.exId]=1}));"+
      "ST.sessions.forEach(s=>s.entries.forEach(en=>{if(en.sets.some(x=>x.done!==false&&!x.warm&&x.reps>0)&&(!last[en.exId]||s.date>last[en.exId]))last[en.exId]=s.date}));"+
      "const ids=Object.keys(last).filter(id=>{const e=exById(id);return e&&(e.track==null||e.track==='wr'||e.track==='reps')});"+
      "return{cur:ids.filter(id=>plan[id]||last[id]>=since).sort(),all:ids.sort()}})()");
    must(exp.all.length>exp.cur.length,'the Hevy file should bring movements that are not current: '+exp.all.length+' vs '+exp.cur.length);

    await a.screen("TAB='prog';NAV=[]",'#expscope');
    const shown=()=>a.value("[...document.querySelectorAll('[data-ex]')].map(r=>r.dataset.ex).sort()");
    is(await shown(),exp.cur,lang+': by default only the current movements are listed');

    await p.click('#expscope .k-chip[onclick*="\'all\'"]');await p.waitForTimeout(150);
    is(await shown(),exp.all,lang+': All lists the whole history');
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    await a.screen("TAB='prog';NAV=[]",'#expscope');
    is(await a.value("document.querySelector('#expscope .k-chip.on').getAttribute('onclick').indexOf('all')>=0"),true,lang+': the choice of All is kept after a reload');

    /* The sort: groups in order, and inside "rising" the biggest rise first. */
    const order=await a.value("[...document.querySelectorAll('[data-dir]')].map(c=>c.dataset.dir)");
    const rank={up:0,flat:1,down:2,new:3};
    is(order.every((d,i)=>i===0||rank[order[i-1]]<rank[d]),true,lang+': groups go rising, holding, falling, too few — each once ('+order.join(',')+')');

    /* One trend checked against Epley worked out here: the bench press. */
    const bench=await a.value("(function(){const ss=ST.sessions.filter(s=>s.entries.some(e=>e.exId==='s_bench_press')).sort((x,y)=>x.date<y.date?1:-1).slice(0,6).reverse();"+
      "const best=s=>{let b=0;s.entries.find(e=>e.exId==='s_bench_press').sets.forEach(x=>{if(x.warm||!(x.reps>0)||x.done===false)return;"+
      "const r=x.rir==null||x.rir===''?0:+x.rir;const v=x.w*(1+(x.reps+r)/30);if(v>b)b=v});return b};"+
      "const f=best(ss[0]),l=best(ss[ss.length-1]);return Math.round((l-f)/f*1000)/10})()");
    const pill=await a.value("(function(){const r=document.querySelector('[data-ex=\"s_bench_press\"] .pill');return r?parseFloat(r.textContent.replace('\u2212','-').replace(',','.')):null})()");
    const minus=await a.value("(function(){const r=document.querySelector('[data-ex=\"s_bench_press\"] .pill');return r?r.textContent:''})()");
    if(bench<0)is(minus.charAt(0),'\u2212',lang+': a fall is written with a real minus sign, not a hyphen');
    is(pill,bench,lang+': the bench press shows the change of its best Epley 1RM over its last 6 sessions');

    is(a.clean(),true,lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
