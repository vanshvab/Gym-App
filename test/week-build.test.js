/* T43: the week assembly (domain/week-build.js) — the arrangement of a week from sessions per sport, held against the
   rules it claims to keep. The walker is the prototype's own (walk-week.js), unchanged but for the names; the expected
   rules are written in the file header of week-build.js, each with its source.
   @serial: it holds the week to a time budget (5 ms, iPhone SE); next to other tests it measured the load (13 Dec,
   22:41: 5.7 ms a week inside a merge-queue batch, 2.1 ms alone) and blocked a ticket as "main itself fails".
   The budget is the CPU time the walk itself used (process.cpuUsage), which other processes on the machine do not
   inflate the way they inflate the wall clock.
     node test/week-build.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const SRC=path.join(__dirname,'..','public','js','domain','week-build.js');
function load(src){
  const ctx=vm.createContext({console,Math,Date,JSON,Object,Array,Set});
  vm.runInContext(src+'\n;globalThis.__w={weekBuild,weekSuggest,weekCost,weekSessionsOf,weekTopLevel,WEEK_HARD_CAP,WEEK_BUDGET,WEEK_PER_DAY};',ctx);
  return ctx.__w;
}
/* the walker, run against whichever copy of the code it is handed */
function walk(W){
  const {weekBuild,weekCost,weekTopLevel,WEEK_HARD_CAP}=W;
  let seed=20261210;const rnd=n=>{seed=(seed*1664525+1013904223)>>>0;return seed%n};
  const fail=[];const must=(c,m,cfg)=>{if(!c&&fail.length<40)fail.push(m+'  '+JSON.stringify(cfg))};
  const GOALS=['muscle','lose','recomp','keep','perform','health'],LV=['new','mid','adv'];
  const DAYSETS=[[1,1,1,1,1,1,1],[1,1,1,1,1,1,0],[1,1,1,1,1,0,0],[1,0,1,0,1,1,0],[0,1,0,1,0,1,1],[1,1,0,1,1,0,1]];
  let n=0,t0=Date.now(),c0=process.cpuUsage(),clean=0,withRest=0,doubles=0;
  function check(c){
    const r=weekBuild(c), r2=weekBuild(c);n++;
    const flat=[].concat.apply([],r.days), free=c.days.filter(Boolean).length, K=['strength','run','bike','swim'].filter(k=>(c.n[k]||0)>0);
    const fits=K.reduce((t,k)=>t+Math.min(c.n[k],free),0), want=Math.min(fits,free*c.perDay), total=want;
    must(JSON.stringify(r.days.map(L=>L.map(s=>s.id)))===JSON.stringify(r2.days.map(L=>L.map(s=>s.id))),'not the same week twice',c);
    must(flat.length===want,'the week holds '+flat.length+' sessions where '+want+' fit',c);
    must(r.trimmed.reduce((t,x)=>t+x.asked-x.kept,0)===K.reduce((t,k)=>t+c.n[k],0)-want,'what was cut is not what is reported',c);
    const grow=(c.goal==='muscle'||c.goal==='recomp')&&(c.n.strength||0)>=2&&free>=2;
    if(free*c.perDay>=K.length+(grow?1:0))K.forEach(k=>must(flat.some(s=>s.sport===k),'a chosen sport cut to nothing: '+k,c));
    if(grow&&free*c.perDay>=2)must(flat.filter(s=>s.sport==='strength').length>=2,'a muscle goal cut under two strength days',c);
    must(new Set(flat.map(s=>s.id)).size===flat.length,'a session placed twice',c);
    r.days.forEach(function(L,d){
      must(!L.length||c.days[d],'a session on a day that is not free',c);
      must(L.length<=c.perDay,'more in a day than asked',c);
      must(new Set(L.map(s=>s.sport)).size===L.length,'one sport twice in a day',c);
      if(L.length>1){doubles++;
        const st=L.filter(s=>s.sport==='strength')[0], key=L.filter(s=>s.key)[0];
        if(c.goal==='perform'&&key)must(L[0]===key,'a performance goal and the key session is not first',c);
        else if(st)must(L[0]===st,'strength shares a day and is not first',c);
        L.forEach((s,i)=>{if(i)must(s.gap>=4,'two sessions with no gap between them',c)});
        L.forEach((s,i)=>{if(i&&(s.sport==='strength')!==(L[i-1].sport==='strength'))must(s.gap>=6,'strength and endurance closer than six hours',c)});
      }
    });
    const maxSport=Math.max(c.n.strength||0,c.n.run||0,c.n.bike||0,c.n.swim||0);
    const kinds=['strength','run','bike','swim'].filter(k=>(c.n[k]||0)>0).length;
    const lv=weekTopLevel(c);
    /* a day off is kept whenever one-a-day leaves one, and for anyone past the start whenever two-a-day leaves one.
       Three a day on six days to free the seventh is not asked for: that week is the problem, not its layout. */
    if(free===7&&maxSport<=6&&(total<=6||(lv!=='new'&&total<=6*Math.min(c.perDay,kinds,2)))){const rest=r.days.some(L=>!L.length);must(rest,'no day off though the week could hold one',c);if(rest)withRest++}
    const lvE=c.level.endur;
    must(flat.filter(s=>s.kind==='hard').length<=WEEK_HARD_CAP[lvE],'more hard sessions than the level is given',c);
    must(flat.filter(s=>s.kind==='long'&&s.sport!=='swim').length<=2,'three long days',c);
    if(c.goal!=='perform')must(!flat.some(s=>s.kind==='hard'),'a hard session without a performance goal',c);
    /* a light week has no reason to break a rule */
    if(free===7&&total<=4&&maxSport<=3){const bad=r.notes.filter(x=>['R2','R4','R7','R8'].indexOf(x.rule)>=0&&x.what!=='long→easy');
      must(!bad.length,'a light week breaks '+bad.map(x=>x.rule+':'+x.what).join(','),c);if(!bad.length)clean++}
    /* the same muscles never on days running while strength is three days or fewer and the week is open */
    if(free===7&&(c.n.strength||0)<=3)must(!r.notes.some(x=>x.rule==='R2'),'the same muscles on days running',c);
    /* what the notes say is what a recount finds */
    must(Math.abs(weekCost(r.days,r.cfg)-r.cost)<1e-6,'the cost reported is not the cost of the week',c);
  }
  /* every small mix exactly, then a seeded sample of the large space */
  for(const goal of GOALS)for(const s of [0,2,3,4])for(const a of [0,1,2,3])for(const b of [0,2])for(const perDay of [1,2])
    check({goal,level:{strength:'mid',endur:'mid'},n:{strength:s,run:a,swim:b,bike:0},days:DAYSETS[0],perDay,order:['run','swim']});
  for(let i=0;i<6000;i++){
    const c={goal:GOALS[rnd(6)],level:{strength:LV[rnd(3)],endur:LV[rnd(3)]},n:{strength:rnd(7),run:rnd(6),bike:rnd(6),swim:rnd(5)},
      days:DAYSETS[rnd(DAYSETS.length)],perDay:1+rnd(3),order:[['run','bike','swim'],['swim','bike','run'],['bike','run','swim']][rnd(3)]};
    if(c.n.strength+c.n.run+c.n.bike+c.n.swim===0)continue;check(c);
  }
  console.log('weeks built:',n,'·',Math.round((Date.now()-t0)/n*10)/10,'ms each · light weeks with no rule broken:',clean,'· weeks that kept a day off:',withRest,'· shared days checked:',doubles);
  console.log(fail.length?('FAILED '+fail.length+'\n'+fail.slice(0,14).join('\n')):'0 failed');
  const cpu=process.cpuUsage(c0);
  return{n,fail,clean,withRest,doubles,ms:(Date.now()-t0)/n,cpuMs:(cpu.user+cpu.system)/1000/n};
}
let pass=0,failN=0;
function t(name,f){try{f();pass++;console.log('ok  ',name)}catch(e){failN++;console.log('FAIL',name,'—',e.message)}}
const src=fs.readFileSync(SRC,'utf8');
t('the walker: every generated week keeps the rules it claims (0 violations)',()=>{
  const r=walk(load(src));
  if(r.fail.length)throw new Error(r.fail.slice(0,6).join(' | '));
  if(r.n<5000)throw new Error('only '+r.n+' weeks walked');
  console.log('     weeks',r.n,'· ms each',Math.round(r.ms*10)/10,'· light weeks clean',r.clean,'· day off kept',r.withRest,'· shared days',r.doubles);
});
t('a week is assembled in under 5 ms on average over the walked weeks (the phone budget, iPhone SE)',()=>{
  const r=walk(load(src));if(r.cpuMs>5)throw new Error('mean '+r.cpuMs.toFixed(1)+' ms of CPU a week ('+r.ms.toFixed(1)+' ms on the clock)');
});
t('the same answers give the same week, and no clock or chance is read',()=>{
  if(/Math\.random|Date\.now|new Date/.test(src.replace(/\/\*[\s\S]*?\*\//g,'')))throw new Error('code reads the clock or chance');
});

/* Checks the walker's grid does not reach (it samples weeks of four free days or more): the tight weeks, and key sessions
   on adjacent days. The expectations are the rules' own words (week-build.js header): R1 a muscle goal keeps two
   strength days wherever the week has room for them; R7 hard or long endurance days are not back to back. */
function hand(W){
  const bad=[],cyc=d=>(d+7)%7;
  [2,3,4].forEach(free=>[2,3,4].forEach(st=>[1,2,3,4].forEach(run=>[0,1,2].forEach(sw=>{
    const days=[1,1,1,1,1,1,1].map((x,i)=>i<free?1:0);
    const c={goal:'muscle',level:{strength:'mid',endur:'mid'},n:{strength:st,run,bike:0,swim:sw},days,perDay:1,order:['run','swim']};
    const got=W.weekBuild(c).days.flat().filter(x=>x.sport==='strength').length;
    if(got<2)bad.push('R1: a muscle goal on '+free+' free days is left with '+got+' strength day(s) '+JSON.stringify(c.n));
  }))));
  [{run:4},{run:3,bike:2},{run:5}].forEach(n=>{
    const c={goal:'perform',level:{strength:'adv',endur:'adv'},n:Object.assign({strength:0,run:0,bike:0,swim:0},n),days:[1,1,1,1,1,1,1],perDay:1,order:['run','bike']};
    const r=W.weekBuild(c),key=r.days.map(L=>L.some(x=>x.key));
    for(let d=0;d<7;d++)if(key[d]&&key[cyc(d+1)])bad.push('R7: key sessions on days '+d+' and '+cyc(d+1)+' '+JSON.stringify(n));
  });
  return bad;
}
t('tight weeks keep two strength days for a muscle goal, and key sessions are never on adjacent days',()=>{
  const b=hand(load(src));if(b.length)throw new Error(b.slice(0,4).join(' | '));
});

/* a rule broken on purpose must turn the walker red — otherwise it checks nothing */
const MUT=[
  ['the rest day is never kept',s=>s.replace("if(!empty)add(90,'R8',-1,{what:'no-rest-day'});","")],
  ['the same muscles on days running cost nothing (still noted when they happen)',s=>s.replace("t+=n;if(explain&&n>0)","t+=(rule==='R2'?0:n);if(explain&&n>0)")],
  ['the six-hour gap between strength and endurance is dropped',s=>s.replace("?6:4)})","?0:0)})")],
  ['a key session the day after another key session costs nothing (still noted)',s=>s.replace("t+=n;if(explain&&n>0)","t+=(x&&x.what==='key-back-to-back'?0:n);if(explain&&n>0)")],
  ['a muscle goal is not given two strength days',s=>s.replace("const weekLifts=g=>g==='muscle'||g==='recomp'||g==='strong'","const weekLifts=g=>false")]
];
MUT.forEach(([name,fn])=>t('mutation turns the walker red: '+name,()=>{
  const m=fn(src);if(m===src)throw new Error('mutation did not apply');
  const W=load(m),r=walk(W);if(!r.fail.length&&!hand(W).length)throw new Error('the checks stayed green');
}));
console.log(pass+' passed, '+failN+' failed');process.exit(failN?1:0);
