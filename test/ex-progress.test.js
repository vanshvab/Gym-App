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
     a trend = the one rule of domain/training.js liftTrend (audit A4 D2):
     each session's best Epley 1RM w·(1+(reps+RIR)/30) (Epley 1985), RIR
     only when every compared session has it; the last 3 sessions against the
     3 before, six at least in the 56 days to the day (deload weeks, recovery
     entries and week 1 of a block are no evidence), the newest within 42;
     up / down only for a change of at least 2.5 % (one rep at ten) with at
     least 8 of the 9 session pairs agreeing, otherwise holding; fewer than
     six sessions: too few. Worked out again below, in the page, for every
     listed movement.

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

    await a.screen("TAB='prog';NAV=[];viewSet('prog.exOpen',1)",'#expscope');
    const shown=()=>a.value("[...document.querySelectorAll('[data-ex]')].map(r=>r.dataset.ex).sort()");
    is(await shown(),exp.cur,lang+': by default only the current movements are listed');

    await p.click('#expscope [role=tab][onclick*="\'all\'"]');await p.waitForTimeout(150);
    is(await shown(),exp.all,lang+': All lists the whole history');
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    await a.screen("TAB='prog';NAV=[]",'#expscope');
    is(await a.value("document.querySelector('#expscope [role=tab][aria-selected=true]').getAttribute('onclick').indexOf('all')>=0"),true,lang+': the choice of All is kept after a reload');

    /* The sort: groups in order, and inside "rising" the biggest rise first. */
    const order=await a.value("[...document.querySelectorAll('[data-dir]')].map(c=>c.dataset.dir)");
    const rank={up:0,flat:1,down:2,new:3};
    is(order.every((d,i)=>i===0||rank[order[i-1]]<rank[d]),true,lang+': groups go rising, holding, falling, too few — each once ('+order.join(',')+')');

    /* Every listed movement, its group and its percent, against the rule
       worked out here (current movements as of today, old ones as of their
       last session). */
    const raw=JSON.parse(await a.value("JSON.stringify({day:today(),ids:[...document.querySelectorAll('[data-ex]')].map(r=>r.dataset.ex),comp:CAT.filter(e=>e.t==='compound'&&!/Assisted/i.test(e.n||'')).map(e=>e.id),"+
      "ss:ST.sessions.map(s=>({date:s.date,started:s.started,entries:s.entries}))})")), want={};
    {
      const H=require('./lift-hand.js')(raw.ss,id=>raw.comp.indexOf(id)>=0);
      raw.ids.forEach(id=>{
        const last=raw.ss.filter(s=>s.entries.some(e=>e.exId===id&&e.sets.some(x=>x.done&&!x.warm&&x.reps>0))).map(s=>s.date).sort().pop();
        const old=(Date.parse(raw.day)-Date.parse(last))/864e5>21, v=H.verdict(id,old?last:raw.day);
        want[id]=v?{dir:v.state,pct:Math.round((v.now/v.ref-1)*1000)/10}:{dir:'new',pct:null,n:H.count(id,old?last:raw.day),rest:H.resting(id,old?last:raw.day)};
      });
    }
    const got=await a.value("(function(){const o={};document.querySelectorAll('[data-dir]').forEach(c=>c.querySelectorAll('[data-ex]').forEach(r=>{"+
      "const p=r.querySelector('.pill');o[r.dataset.ex]={dir:c.dataset.dir,pct:p?parseFloat(p.textContent.replace('−','-').replace(',','.')):null,txt:p?p.textContent:''}}));return o})()");
    const ids=Object.keys(want);
    is(ids.length>0&&ids.every(id=>got[id]&&got[id].dir===want[id].dir),true,lang+': every movement sits in the group the rule gives it ('+ids.filter(id=>!got[id]||got[id].dir!==want[id].dir).join(',')+')');
    is(ids.filter(id=>!(got[id]&&got[id].pct===want[id].pct)),[],lang+': every percent is the change worked out by hand: along the line in a month, or the last 3 sessions against the 3 before');
    /* The verdicts themselves are held on the owner's full export, every
       third week, against the same rule: test/lift-trend.test.js. Here it is
       the screen: the group, the percent and how a fall is written. */
    const falls=ids.filter(id=>want[id].pct<0);
    is(falls.every(id=>got[id].txt.charAt(0)==='−'),true,lang+': a fall is written with a real minus sign, not a hyphen ('+falls.length+' falls)');

    /* "Too few" says what it counted: 3 of 6 sessions; a lift with six says in words why there is no answer yet, never
       "6 sessions" under "too few" (Ivan, 13 Dec). */
    const fewTxt=await a.value("(function(){const o={};document.querySelectorAll('[data-dir=new] [data-ex]').forEach(r=>{o[r.dataset.ex]=r.querySelector('.pxpl .num').textContent});return o})()");
    const news=ids.filter(id=>want[id].dir==='new');
    is(news.length>0,true,lang+': the data has movements with no answer yet ('+news.length+')');
    is(news.filter(id=>{const x=fewTxt[id]||'';return want[id].rest?!/After a break|Після перерви/.test(x):want[id].n<6?!new RegExp('\\b'+want[id].n+' (of|із) 6\\b').test(x):!x||/6 (of|із) 6/.test(x)}).map(id=>id+' '+want[id].n+': '+fewTxt[id]),[],lang+': each such row gives the sessions counted, or the reason in words');

    is(a.clean(),true,lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
