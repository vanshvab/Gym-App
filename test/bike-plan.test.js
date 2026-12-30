/* OVERHUMAN — the hard rides of a cycling plan (domain/bike-plan.js; Ivan, 30 Dec: «Програма вело теж пріоритет. Треба
   зробити її якісною»)
   Counted here from the steps of each ride as a rider would add them up, never read off the plan's own words; the examples
   are worked out by hand beside their test.
     node test/bike-plan.test.js [riders, 200] */
const boot=require('./start-plan-boot.js');
const NAMES='blank,addDays,weekStart,thrSet,calList,calSet,prepEntry,prepRebuild,stpMake,stpOn,stpAgain,stpKm,stpSizes,stpSofterSlot,stwCheck,stwFlat,wofZwo,stfBaseMake';
const T='2026-12-14', N=+process.argv[2]||200;      // a Monday
let X=boot(NAMES), pass=0, fail=0;
const L=[], t=(n,f)=>L.push([n,f]), J=JSON.stringify, is=(a,b,m)=>{if(J(a)!==J(b))throw new Error((m||'')+' got '+J(a)+' want '+J(b))}, ok=(c,m)=>{if(!c)throw new Error(m||'not so')};
const day=(n,from)=>{const x=new Date((from||T)+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}, sum=l=>l.reduce((a,x)=>a+x,0);
/* fourteen weeks of rides at 25 km/h */
function rider(rows,o){
  o=Object.assign({ftp:220,kmh:25,weeks:14},o);X.fresh(T);
  for(let w=0;w<o.weeks;w++)rows.forEach(([d,km],i)=>X.ST.activities.push({id:'b'+w+i,type:'bike',date:day(d-7*(w+1)),dist:km,dur:km/o.kmh*60,source:'garmin'}));
  X.ST.activities.sort((a,b)=>a.date<b.date?1:-1);
  if(o.ftp)X.thrSet('power','bike',o.ftp,day(-60));if(o.hr)X.thrSet('hr','all',o.hr,day(-60));
}
const MID=[[1,25],[3,30],[5,60]], Q=o=>Object.assign({sport:'bike',km:100,date:'2027-04-11',days:[1,3,5,6],size:'mid',name:''},o);      // 17 weeks
/* every piece of a ride in its order: [kind, seconds, lo, hi, cad] */
const flat=l=>[].concat(...l.map(x=>Array.isArray(x[1])?[].concat(...Array.from({length:x[0]},()=>flat(x[1]))):[[x[0],x[1],x[2],x[3],(x[5]||{}).cad]]));
const work=s=>s.k==='easy'||!s.st||s.st.length<2?0:sum(flat(s.k==='long'?[s.st[1]]:s.f==='test'?s.st:[s.st[s.st.length-2]]).filter(x=>x[0]==='work').map(x=>x[1]));
const time=s=>sum(flat(s.st).map(x=>x[1]));
const fast=s=>s.k==='tempo'||s.k==='int', of=(p,f)=>[].concat(...p.weeks.map(w=>w.slots.filter(s=>f(s,w)).map(s=>Object.assign({w:w.w},s))));
const ANY=['ss','thr','ou','vo2','micro','force','open','test'];

/* what a set of weeks breaks, by this file's own sums */
function broken(weeks){
  const bad=[], hard=[];
  weeks.forEach(w=>{let h=0,m=0;
    w.slots.forEach(s=>{const g='week '+w.w+' '+(s.f||s.k)+': ', q=work(s);
      if(s.st&&Math.abs(time(s)/60-s.min)>1)bad.push(g+s.min+' min, its steps '+time(s)/60);
      if(s.st&&flat(s.st).some(x=>!(x[1]>0)||x[1]!==Math.round(x[1])))bad.push(g+'a step of no length');
      /* 30 s with 15 s easy: only the 30 s are hard work, and so it is counted */
      if(Math.abs(q-(s.hard||0))>31)bad.push(g+'says '+s.hard+' s hard, its steps '+q);
      if(fast(s)&&ANY.indexOf(s.f)>=0){const a=s.st[0], c=s.st[s.st.length-1];if(a[1]<600)bad.push(g+'warm-up '+a[1]);if(c[1]<300)bad.push(g+'cool-down '+c[1])}
      h+=q;m+=s.min*60;if(q)hard.push(day(s.d,w.from))});
    if(h>m*.2+30)bad.push('week '+w.w+': '+Math.round(h/60)+' hard of '+Math.round(m/60)+' min')});
  hard.sort().forEach((d,i)=>{if(i&&hard[i-1]>=day(-1,d))bad.push('hard two days running '+d)});
  return bad;
}
let seed=1;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648}, R=(a,b)=>a+rnd()*(b-a), RI=(a,b)=>Math.floor(R(a,b+1)), pick=l=>l[RI(0,l.length-1)];
t('whoever the rider: the steps add up to the ride, at most a fifth of a week is hard, and never two days running',()=>{
  let n=0;const seen={};
  for(let k=1;k<=N;k++){
    seed=k*7919+3;const c=RI(2,5), a=RI(15,60);
    rider(Array.from({length:c},(_,i)=>[i+1,i?a:a*R(1.2,2.2)]),{ftp:rnd()<.6?RI(120,340):0,hr:rnd()<.5?RI(150,178):0,kmh:R(19,33)});
    const q=Q({km:pick([50,100,160,200]),date:day(RI(50,190)),days:[0,1,2,3,4,5,6].sort(()=>rnd()-.5).slice(0,RI(2,6)).sort(),pain:rnd()<.15});
    X.stpSizes(q).list.filter(r=>r.b).forEach(r=>{n++;r.b.weeks.forEach(w=>w.slots.forEach(s=>{if(s.f)seen[s.f]=(seen[s.f]||0)+1}));const b=broken(r.b.weeks);if(b.length)throw new Error('rider '+k+' '+r.size+' '+J(q)+': '+b.slice(0,3).join('; '))});
  }
  ok(n>N/2,'ASSUMPTION BROKEN: '+n+' plans');ANY.concat('tempo').forEach(f=>ok(seen[f]>0,'ASSUMPTION BROKEN: no '+f+' in '+J(seen)));console.log('      '+n+' plans, '+J(seen));
});

t('the same firm ride does not come back week after week: the base is sweet spot, the build takes turns, each kind asks for more than its last time',()=>{
  rider(MID);const p=X.stpMake(Q()), full=(s,w)=>fast(s)&&!w.light&&w.phase!=='taper';
  is([...new Set(of(p,(s,w)=>full(s,w)&&w.phase==='base').map(s=>s.f))],['ss']);
  const b=of(p,(s,w)=>full(s,w)&&w.phase!=='base');is([...new Set(b.map(s=>s.f))].sort(),['micro','ou','thr','vo2'].sort());
  /* never the same kind twice running, and in two weeks side by side one is at the threshold and one over it */
  b.forEach((s,i)=>{if(i){ok(s.f!==b[i-1].f,s.f+' twice running, week '+s.w);if(s.w===b[i-1].w+1)ok((s.k==='int')!==(b[i-1].k==='int'),s.f+' after '+b[i-1].f+' in week '+s.w)}});
  ['thr','ou','vo2'].forEach(f=>{const q=b.filter(s=>s.f===f), l=q.map(work);ok(l.length>1,'ASSUMPTION BROKEN: one '+f);
    /* more minutes, or the same ones in longer pieces */
    l.forEach((v,i)=>{if(i)ok(v>l[i-1]||v===l[i-1]&&q[i].st[1][0]<q[i-1].st[1][0],f+': '+l)})})});
t('a mid rider, 220 W: week 5 is 3 × 8 min at 95–100 %, week 6 is 5 × 3 min at 106–115 %, by hand',()=>{
  /* base 115 km a week at 25 km/h; the ladders start one rung up: threshold 2 × 8 -> 3 × 8, short ones 4 × 3 -> 5 × 3 */
  rider(MID);const p=X.stpMake(Q()), g=w=>{const s=p.weeks[w-1].slots.find(fast), l=flat([s.st[1]]).filter(x=>x[0]==='work');return[s.f,l.length,l[0][1]/60,l[0][2],l[0][3]]};
  is(g(5),['thr',3,8,95,100]);is(g(6),['vo2',5,3,106,115])});
t('over-unders are two minutes under and one over the threshold; 30/15 is thirty seconds hard and fifteen easy',()=>{
  rider(MID);const p=X.stpMake(Q()), o=of(p,s=>s.f==='ou')[0], m=of(p,s=>s.f==='micro')[0];
  const a=flat([o.st[1]]);is(a.slice(0,2).map(x=>x[1]),[120,60]);ok(a[0][3]<100&&a[1][2]>100,J(a.slice(0,2)));
  const b=flat([m.st[1]]);is(b.slice(0,2).map(x=>[x[0],x[1]]),[['work',30],['rest',15]]);ok(b[0][2]>=115&&b[1][3]<=60,J(b.slice(0,2)))});

t('the week of the start is short: no ride of it is longer than three quarters of the longest ordinary one, and one is short and sharp',()=>{
  /* before 30 December its rides were 101 min long in a plan whose ordinary ones were 77 */
  [[50,60],[100,118],[160,130],[200,160]].forEach(([km,n])=>{rider([[1,40],[3,40],[5,50],[6,90]]);const p=X.stpMake(Q({km:km,date:day(n)}));ok(p,'no plan '+km);
    const top=Math.max(...of(p,(s,w)=>s.k!=='long'&&!w.light&&w.phase!=='taper').map(s=>s.km)), last=p.weeks[p.weeks.length-1];
    ok(last.slots.length,'ASSUMPTION BROKEN: nothing in it');last.slots.forEach(s=>ok(s.km<=top*.75+1e-6,km+' km: '+s.km+' of '+top));
    const o=last.slots.filter(fast);is(o.map(s=>s.f),['open']);is(work(o[0]),540)})});
t('a beginner and a year with pain: under the threshold only, no low cadence, no test, no blocks in the long ride',()=>{
  rider([[2,20],[5,35]],{kmh:22});const p=X.stpMake(Q({km:50,date:day(90),days:[1,3,6],size:'easy'}));is(p.level,'new');
  rider([[1,40],[3,50],[5,50],[6,90]]);const q=X.stpMake(Q({pain:true}));
  [p,q].forEach(x=>{const f=[...new Set(of(x,s=>s.hard).map(s=>s.f||s.k))];ok(f.every(k=>['ss','thr','tempo'].indexOf(k)>=0),J(f));ok(!of(x,s=>s.k==='long'&&s.hard).length,'blocks in the long one')})});
t('low cadence is a cadence and not more watts, and only beside another hard ride in the base',()=>{
  rider([[1,60],[2,60],[3,60],[5,70],[6,120]],{kmh:28,ftp:280});const p=X.stpMake(Q({days:[1,2,3,5,6],size:'hard'})), l=of(p,s=>s.f==='force');is(p.level,'adv');ok(l.length,'ASSUMPTION BROKEN: none');
  l.forEach(s=>{const w=p.weeks[s.w-1];is(w.phase,'base');ok(w.slots.some(x=>x.f==='ss'),'alone in week '+s.w);flat([s.st[1]]).filter(x=>x[0]==='work').forEach(x=>{is(x[4],{lo:55,hi:65});ok(x[3]<95,J(x))})})});
t('the threshold is measured in week 8, a lighter one: 20 minutes flat out; never without a power meter',()=>{
  rider(MID);const p=X.stpMake(Q()), l=of(p,s=>s.f==='test');is(l.map(s=>s.w),[8]);ok(p.weeks[7].light);ok(flat(l[0].st).some(x=>x[0]==='work'&&x[1]===1200&&x[2]>=100));
  rider(MID,{ftp:0,hr:165});is(of(X.stpMake(Q()),s=>s.f==='test').length,0)});
t('the long ride has firm blocks late in it in some weeks of the build, more each time, and is steady in the others',()=>{
  rider(MID);const p=X.stpMake(Q()), l=of(p,s=>s.k==='long'&&s.hard), all=of(p,(s,w)=>s.k==='long'&&!w.light&&w.phase!=='taper');ok(l.length>=2&&l.length<all.length,l.length+' of '+all.length);
  l.map(work).forEach((v,i,a)=>{if(i)ok(v>a[i-1],J(a))});l.forEach(s=>{ok(s.min>=120);ok(s.st[0][1]>=s.min*60*.4,'the blocks come early');ok(p.weeks[s.w-1].phase!=='base')})});
t('by pulse the short pieces have no target, by feel nothing has one, and every ride is still whole',()=>{
  rider(MID,{ftp:0,hr:165});let p=X.stpMake(Q());is(p.by.bike,'pulse');of(p,s=>s.f==='micro').forEach(s=>ok(flat([s.st[1]]).filter(x=>x[1]<=30).every(x=>x[2]==null),J(s.st)));
  of(p,s=>s.f==='thr').forEach(s=>ok(flat(s.st).every(x=>x[2]>0),J(s.st)));
  rider(MID,{ftp:0});p=X.stpMake(Q());is(p.by.bike,'min');of(p,s=>s.st&&s.hard).forEach(s=>ok(flat(s.st).every(x=>x[2]==null),J(s.st)))});

t('a plan done and counted again goes on up the ladders, and one left undone does not',()=>{
  const go=does=>{rider(MID);const p=X.stpMake(Q());/* undone: one easy ride a week and nothing else */
    p.weeks.slice(0,8).forEach(w=>w.slots.slice(does?0:1,does?9:2).forEach(s=>X.ST.activities.push({id:'d'+w.w+s.s,type:'bike',date:day(s.d,w.from),dist:s.km,dur:s.min,source:'garmin'})));X.at(day(56,p.from));return[p,X.stpAgain(p)]};
  const [p,a]=go(true), f=(q,n)=>q.weeks.slice(8,n).map(w=>w.slots.filter(fast).map(s=>[s.f,work(s)]));is(f(a.patch,12),f(p,12),'another plan after it was done');
  const [,b]=go(false), l=[].concat(...b.patch.weeks.slice(8).map(w=>w.slots)).filter(s=>s.f==='thr')[0];ok(!l||work(l)<=24*60,'three rungs up with nothing done: '+(l&&work(l)))});
t('the person’s own choice of hard work is kept as it was',()=>{
  rider(MID);const p=X.stpMake(Q()), a=X.stpAgain(p,{own:{kinds:['hill']}}), l=[].concat(...a.patch.weeks.map(w=>w.slots)).filter(s=>fast(s)&&!s.soft);ok(l.some(s=>s.f==='hill'),J(l.map(s=>s.f)));ok(!l.some(s=>ANY.indexOf(s.f)>=0),J(l.map(s=>s.f)))});
t('every kind on the calendar is a workout the app and Zwift can read, with its length and cadence',()=>{
  const seen={};
  [MID,[[1,60],[2,60],[3,60],[5,70],[6,120]]].forEach((r,i)=>{rider(r,{kmh:i?28:25});const p=X.stpMake(Q({days:i?[1,2,3,5,6]:[1,3,5,6],size:i?'hard':'mid'}));
    p.weeks.forEach(w=>w.slots.filter(s=>s.hard).forEach(s=>{const e=X.prepEntry(p,w,s), x={sport:'bike',steps:e.steps,name:'x',id:'x'};is(X.stwCheck(x),[],s.f);
      is(sum(X.stwFlat(e.steps).map(y=>y.dur.v)),time(s),s.f);const z=X.wofZwo(x,{name:'x'});ok(z.text,s.f+' '+J(z).slice(0,90));if(s.f==='force')ok(/Cadence="60"/.test(z.text),'no cadence');seen[s.f]=1}))});
  is(ANY.filter(f=>!seen[f]),[])});
t('two hard ones that felt hard: the next has less work in the same minutes, whatever its kind',()=>{
  rider(MID);const p=X.stpMake(Q()), n={};
  of(p,(s,w)=>fast(s)&&ANY.indexOf(s.f)>=0&&s.f!=='test').forEach(s=>{const r=X.stpSofterSlot(s,'watt');ok(r,s.f);is(time(r),time(s),s.f+' '+J(r.st));ok(work(r)<work(s),s.f);ok(Math.abs(work(r)-r.hard)<=31,s.f+' says '+r.hard+' is '+work(r));n[s.f]=1});ok(Object.keys(n).length>=6,J(n))});

/* ---------- the defects put back ---------- */
const without=(name,from,to,f)=>t('put back: '+name+' is caught',()=>{
  const keep=X;let hit=0;X=boot(NAMES,(file,src)=>{if(src.indexOf(from)<0)return src;hit++;return src.replace(from,to)});
  try{ok(hit===1,'ASSUMPTION BROKEN: the line is in '+hit+' files');let red=null;const log=console.log;console.log=()=>{};try{L.find(l=>l[0].indexOf(f)===0)[1]()}catch(e){red=e}finally{console.log=log}ok(red&&!/ASSUMPTION/.test(red.message),'it still passes: '+(red&&red.message))}finally{X=keep}});
without('a week of the start with longer rides than any other','bkpRaceMax(topE)','Infinity','the week of the start');
without('ladders that never climb','BK.n[f]=(BK.n[f]||0)+1','0','the same firm ride');
without('a recount that starts the ladders over','held:p.weeks.slice(0,i)','held:[]','a plan done and counted');
without('sets that are lost when a ride is made softer','Array.isArray(x[1])?x[0]*stpSum(x[1].map(part)):','','two hard ones that felt');

console.log('the hard rides of a cycling plan');
L.forEach(([n,f])=>{try{f();pass++;console.log('  ok  '+n)}catch(e){fail++;console.log('  FAIL '+n+'\n      '+(e.stack||e).split('\n').slice(0,3).join('\n      '))}});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exitCode=fail?1:0;
