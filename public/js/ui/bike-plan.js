/* OVERHUMAN — the hard rides of a cycling plan in words and bars (domain/bike-plan.js works them out)
     bkpSub(p,s,date)   one line: 3 × 10 min at 194–209 W
     bkpOf(p,s,date,at) {n, len, what, note} for the Today card (ui/sport-day-card.js)
     bkpProf(s)         the bars of a ride: every turn and every short piece stands by itself
   Their names join the other kinds of fast work, so the calendar and the week say them too. */
Object.assign(SPL_FNAME,{ss:'bkplan.ss',thr:'bkplan.thr',ou:'bkplan.ou',vo2:'bkplan.vo2',micro:'bkplan.micro',force:'bkplan.force',open:'bkplan.open',test:'bkplan.test'});

/* The hard part: {n, steps, x: its first piece, len: how long one of the n is, in minutes and seconds}. */
function bkpMain(s){
  const w=s.st[s.st.length-2], rep=Array.isArray(w[1]), x=rep?w[1][0]:w, set=Array.isArray(x[1]), inn=set?x[1][0]:x;
  return{n:rep?w[0]:1,rest:rep?w[1][1]:null,x:inn,set:set?x:null,sec:set?x[0]*x[1].reduce((a,y)=>a+y[1],0):x[1]};
}
/* The hard part without its target: 4 × 8 min, 2 × (10 × 30 s). */
function bkpLen(s){const m=bkpMain(s), len=s.f==='micro'?m.set[0]+' × '+splLen(m.x):splHM(m.sec/60);return m.n>1?t('splan.lenN',{n:m.n,len:s.f==='micro'?'('+len+')':len}):len}
function bkpSub(p,s,date){
  const m=bkpMain(s), by=(p.by||{}).bike, aim=x=>x&&x[2]!=null?splAim(by,[x[2],x[3]],'bike',date,1):'', a=aim(m.x), len=splHM(m.sec/60);
  if(s.f==='test')return t('bkplan.testWhat');
  if(s.f==='ou')return a?t('bkplan.ouAim',{n:m.n,len,a,b:aim(m.set[1][1])}):t('bkplan.ouFeel',{n:m.n,len});
  if(s.f==='micro')return t(a?'bkplan.microAim':'bkplan.microFeel',{n:m.n,m:m.set[0],aim:a});
  if(s.f==='force')return t(a?'bkplan.forceAim':'bkplan.forceFeel',{n:m.n,len,aim:a,a:BKP_CAD[0],b:BKP_CAD[1]});
  if(!a)return t(s.k==='int'?'splan.feelInt':'splan.feelTempo',{len:m.n>1?t('splan.lenN',{n:m.n,len}):len});
  return m.n>1?t('splan.parts',{n:m.n,len,aim:a}):t('splan.part',{len,aim:a});
}
function bkpOf(p,s,date){
  const m=bkpMain(s), a=s.st[0], c=s.st[s.st.length-1];
  return{n:m.n,len:splHM(m.sec/60),what:bkpSub(p,s,date),
    note:s.f==='test'?t('bkplan.testNote',{warm:splLen(s.st[0]),blow:splLen(s.st[1]),rest:splLen(s.st[2])}):m.rest?t('spd.partsN',{warm:splLen(a),rest:splLen(m.rest),cool:splLen(c)}):t('spd.parts1',{warm:splLen(a),cool:splLen(c)})};
}
/* Height by the target, or by the step's own kind where it is told by feel. */
function bkpProf(s){
  const out=[], main=s.st[s.st.length-2], h=(x,hard)=>x[0]==='rest'?9:!hard?13:x[2]!=null&&(x[2]+x[3])/2<100?25:31;
  const put=(x,hard)=>{if(Array.isArray(x[1]))for(let i=0;i<x[0];i++)x[1].forEach(y=>put(y,hard));else out.push([x[1],h(x,hard)])};
  s.st.forEach(x=>put(x,x===main));
  return out;
}
