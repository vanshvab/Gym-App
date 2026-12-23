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
    const want=await a.value("(function(){"+
      "const add=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};"+
      "const td=add(today(),0),last={};ST.sessions.forEach(s=>s.entries.forEach(en=>{if(en.sets.some(x=>x.done&&!x.warm&&x.reps>0)&&(!last[en.exId]||s.date>last[en.exId]))last[en.exId]=s.date}));"+
      "const dn=d=>Math.round(Date.parse(d+'T00:00:00Z')/864e5),all=[...new Set(ST.sessions.map(s=>dn(s.date)))].sort((x,y)=>x-y),ret=all.filter((n,i)=>i&&n-all[i-1]>=10);"+   // the first 14 days back after 10 or more off are no evidence (Ivan, 23 Dec)
      "const out={};[...document.querySelectorAll('[data-ex]')].map(r=>r.dataset.ex).forEach(id=>{"+
      "const asOf=last[id]>=add(td,-42)?td:last[id],rows=[];"+
      "ST.sessions.forEach(s=>{if(s.date<add(asOf,-56)||s.date>asOf)return;const m=s.mesoId&&ST.mesos.find(x=>x.id===s.mesoId);"+
      "if(m&&!m.plain&&(s.week>m.weeks||s.week===1)||ret.some(r=>dn(s.date)>=r&&dn(s.date)-r<=14))return;"+
      "let full=0,rated=false,bare=0,any=false;s.entries.filter(e=>e.exId===id&&!e.rec).forEach(e=>e.sets.forEach(x=>{if(!x.done||x.warm||x.odd||!(x.reps>0))return;any=true;"+
      "const r=x.fail?0:(typeof x.rir==='number'&&x.rir>=0?x.rir:null),L=loadOf(x,id,s.date),v=L*(1+(x.reps+(r||0))/30),bv=L*(1+x.reps/30);if(v>full){full=v;rated=r!=null}if(bv>bare)bare=bv}));"+
      "if(any&&full>0)rows.push({d:s.date,at:s.started||0,full,bare,rated})});"+
      "rows.sort((x,y)=>x.d<y.d?-1:x.d>y.d?1:x.at-y.at);"+
      "if(rows.length<6||rows[rows.length-1].d<add(asOf,-42)){out[id]={dir:'new',pct:null,n:rows.length,late:rows.length>=6};return}"+
      "const u=rows.slice(-6),all=u.every(r=>r.rated),v=u.map(r=>all?r.full:r.bare),A=v.slice(0,3),B=v.slice(3);"+
      "const ref=Math.max(...A),now=Math.max(...B),d=now/ref-1;let pr=0;B.forEach(x=>A.forEach(y=>{pr+=x>y?1:x===y?0.5:0}));"+
      "out[id]={dir:d>=0.025-1e-9&&pr>=8?'up':d<=-0.025+1e-9&&pr<=1?'down':'flat',pct:Math.round(d*1000)/10}});return out})()");
    const got=await a.value("(function(){const o={};document.querySelectorAll('[data-dir]').forEach(c=>c.querySelectorAll('[data-ex]').forEach(r=>{"+
      "const p=r.querySelector('.pill');o[r.dataset.ex]={dir:c.dataset.dir,pct:p?parseFloat(p.textContent.replace('−','-').replace(',','.')):null,txt:p?p.textContent:''}}));return o})()");
    const ids=Object.keys(want);
    is(ids.length>0&&ids.every(id=>got[id]&&got[id].dir===want[id].dir),true,lang+': every movement sits in the group the rule gives it ('+ids.filter(id=>!got[id]||got[id].dir!==want[id].dir).join(',')+')');
    is(ids.filter(id=>!(got[id]&&got[id].pct===want[id].pct)),[],lang+': every percent is the rule\'s change of the best 1RM, last 3 sessions against the 3 before');
    /* The verdicts themselves are held on the owner's full export, every
       third week, against the same rule: test/lift-trend.test.js. Here it is
       the screen: the group, the percent and how a fall is written. */
    const falls=ids.filter(id=>want[id].pct<0);
    is(falls.every(id=>got[id].txt.charAt(0)==='−'),true,lang+': a fall is written with a real minus sign, not a hyphen ('+falls.length+' falls)');

    /* "Too few" says what it counted, in the rule's window: 3 of 6 sessions in 8 weeks, or that the newest is over
       six weeks old — never "6 sessions" under "too few" (Ivan, 13 Dec). */
    const fewTxt=await a.value("(function(){const o={};document.querySelectorAll('[data-dir=new] [data-ex]').forEach(r=>{o[r.dataset.ex]=r.querySelector('.tiny.num').textContent});return o})()");
    const news=ids.filter(id=>want[id].dir==='new');
    is(news.length>0,true,lang+': the data has movements the rule cannot read ('+news.length+')');
    is(news.filter(id=>{const x=fewTxt[id]||'';return want[id].late?!/over 6 weeks|понад 6 тижнів/.test(x):!new RegExp('\\b'+want[id].n+' (of|із) 6\\b').test(x)}),[],lang+': each too-few row gives the sessions the rule counted, or that the newest is too old');

    is(a.clean(),true,lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
