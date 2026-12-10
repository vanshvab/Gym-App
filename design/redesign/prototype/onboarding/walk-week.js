/* Builds thousands of weeks with week.js and holds each against the rules it claims to keep.  node walk-week.js */
const W=require('./week.js');
let seed=20261210;const rnd=n=>{seed=(seed*1664525+1013904223)>>>0;return seed%n};
const fail=[];const must=(c,m,cfg)=>{if(!c&&fail.length<40)fail.push(m+'  '+JSON.stringify(cfg))};
const GOALS=['muscle','lose','recomp','keep','perform','health'],LV=['new','mid','adv'];
const DAYSETS=[[1,1,1,1,1,1,1],[1,1,1,1,1,1,0],[1,1,1,1,1,0,0],[1,0,1,0,1,1,0],[0,1,0,1,0,1,1],[1,1,0,1,1,0,1]];
let n=0,t0=Date.now(),clean=0,withRest=0,doubles=0;
function check(c){
  const r=W.build(c), r2=W.build(c);n++;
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
  const lv=W.topLevel(c);
  /* a day off is kept whenever one-a-day leaves one, and for anyone past the start whenever two-a-day leaves one.
     Three a day on six days to free the seventh is not asked for: that week is the problem, not its layout. */
  if(free===7&&maxSport<=6&&(total<=6||(lv!=='new'&&total<=6*Math.min(c.perDay,kinds,2)))){const rest=r.days.some(L=>!L.length);must(rest,'no day off though the week could hold one',c);if(rest)withRest++}
  const lvE=c.level.endur;
  must(flat.filter(s=>s.kind==='hard').length<=W.HARD_CAP[lvE],'more hard sessions than the level is given',c);
  must(flat.filter(s=>s.kind==='long'&&s.sport!=='swim').length<=2,'three long days',c);
  if(c.goal!=='perform')must(!flat.some(s=>s.kind==='hard'),'a hard session without a performance goal',c);
  /* a light week has no reason to break a rule */
  if(free===7&&total<=4&&maxSport<=3){const bad=r.notes.filter(x=>['R2','R4','R7','R8'].indexOf(x.rule)>=0&&x.what!=='long→easy');
    must(!bad.length,'a light week breaks '+bad.map(x=>x.rule+':'+x.what).join(','),c);if(!bad.length)clean++}
  /* the same muscles never on days running while strength is three days or fewer and the week is open */
  if(free===7&&(c.n.strength||0)<=3)must(!r.notes.some(x=>x.rule==='R2'),'the same muscles on days running',c);
  /* what the notes say is what a recount finds */
  must(Math.abs(W.cost(r.days,r.cfg)-r.cost)<1e-6,'the cost reported is not the cost of the week',c);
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
console.log(fail.length?('FAILED '+fail.length+'\n'+fail.slice(0,14).join('\n')):'0 failed');process.exit(fail.length?1:0);
