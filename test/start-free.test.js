/* OVERHUMAN — running with no start, and a start on a trail (domain/start-free.js; Ivan, 28 Dec: «Так, напевно, роби професійно»)
   Every expected figure is worked out by hand beside its test: the minutes of Couch to 5K are the totals the NHS page prints
   for each run (warm-up and cool-down walks included), the trail's flat distance is ITRA's km + metres up / 100.
     node test/start-free.test.js */
const boot=require('./start-plan-boot.js');
const NAMES='blank,save,addDays,weekStart,calList,calGet,calAll,prepList,prepGet,stpOn,stpAsk,stpAgain,stpMake,stpSizes,stpKm,stpGk,stpBase,'+
  'stfEff,stfTrail,stfThree,stfC25k,stfC25kMake,stfC25kDays,stfC25kAgain,stfBaseSizes,stfBaseMake,stfBaseMore,stfTop,STF_C25K,STF_BASE';
const T='2026-12-14';      // a Monday
let X=boot(NAMES);
let pass=0,fail=0;
const L=[],t=(n,f)=>L.push([n,f]);
const J=x=>JSON.stringify(x);
const is=(a,b,m)=>{if(J(a)!==J(b))throw new Error((m||'')+' got '+J(a)+' want '+J(b))};
const ok=(c,m)=>{if(!c)throw new Error(m||'not so')};
const day=(n,from)=>{const x=new Date((from||T)+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
function past(rows,weeks){
  for(let w=0;w<weeks;w++)rows.forEach(([d,km],i)=>X.ST.activities.push({id:'r'+w+'-'+i,type:'run',date:day(-7*(w+1)+d),dist:km,dur:km*6,source:'garmin'}));
  X.ST.activities.sort((a,b)=>a.date<b.date?1:-1);
}
const secs=st=>st.reduce((s,x)=>s+(Array.isArray(x[1])?x[0]*secs(x[1]):x[1]),0);
const runSecs=st=>st.reduce((s,x)=>s+(Array.isArray(x[1])?x[0]*runSecs(x[1]):x[0]==='work'?x[1]:0),0);

/* ---------- from nothing ---------- */
/* The NHS page, run by run: total minutes with both walks, and the minutes of running in it. */
/* week 3 runs 1.5 + 3 + 1.5 + 3 = 9 minutes of its 25 */
const NHS=[[[28.5,8]],[[29,9]],[[25,9]],[[31.5,16]],[[31,15],[31,16],[30,20]],[[34,18],[33,20],[35,25]],[[35,25]],[[38,28]],[[40,30]]];
t('every run of the nine weeks is the NHS run: its whole time and its time running',()=>{
  X.fresh(T);const W=X.stfC25k(T,[1,3,6]);is(W.length,9,'weeks');
  W.forEach((w,i)=>{is(w.slots.length,3,'runs in week '+w.w);w.slots.forEach((s,j)=>{const n=NHS[i][Math.min(j,NHS[i].length-1)];
    is(secs(s.st)/60,n[0],'week '+w.w+' run '+(j+1)+' total');is(runSecs(s.st)/60,n[1],'week '+w.w+' run '+(j+1)+' running');
    is([s.st[0][0],s.st[0][1],s.st[s.st.length-1][0],s.st[s.st.length-1][1]],['warm',300,'cool',300],'the walks around it');
    is([s.k,s.f,s.km],['easy','walk',0])})});
  is(W.map(X.stfTop),[1,1.5,3,5,20,25,25,28,30],'the longest stretch of running a week');
});
t('three days a day apart when more are chosen, and the chosen days when three are',()=>{
  X.fresh(T);is(X.stfThree([1,3,6]),[1,3,6]);
  for(const l of [[0,1,2,3,4,5,6],[1,2,3,4,5],[0,1,2,5,6]]){const d=X.stfThree(l), g=Math.min(d[1]-d[0],d[2]-d[1],7-d[2]+d[0]);ok(d.length===3&&g>=2,J(l)+' -> '+J(d))}
});
/* made on a Monday, the plan starts that day: nine weeks end on the 63rd day, a Sunday */
t('a person with no runs at all gets the plan; it is the plan in force and asks nothing about kilometres',()=>{
  X.fresh(T);const p=X.stfC25kMake([0,2,4]);ok(p,'no plan');is([p.free,p.weeks.length,p.to,p.race],['c25k',9,day(62),'']);
  is(X.stpOn('run').id,p.id);is(X.stpAsk(p),null);is(X.stpAgain(p,{}),null);
  const e=X.calAll().filter(x=>x.prep&&x.prep.id===p.id).sort((a,b)=>a.date<b.date?-1:1);ok(e.length>=3,'entries '+e.length);
  is([e[0].date,e[0].kind,e[0].prep.f,e[0].dur],[T,'easy','walk',29]);
});
/* on day 9 the person is in week 2 (1.5 min running): it comes again from day 14, and ten weeks end on day 69 */
t('a week done again: the next week is the same and every later week one week later',()=>{
  X.fresh(T);const p=X.stfC25kMake([0,2,4]);X.at(day(9));const a=X.stfC25kAgain(X.prepGet(p.id));
  is(a.weeks.length,10);is(a.weeks.map(X.stfTop),[1,1.5,1.5,3,5,20,25,25,28,30]);is(a.weeks[2].from,day(14));is(a.to,day(69));
});
t('other days: the weeks ahead move, the week begun stays',()=>{
  X.fresh(T);const p=X.stfC25kMake([0,2,4]);X.at(day(9));const a=X.stfC25kDays(X.prepGet(p.id),[1,3,5]);
  is(a.weeks.length,9);is(a.weeks[1].slots.map(s=>s.d),[0,2,4]);is(a.weeks[2].slots.map(s=>s.d),[1,3,5]);is(a.weeks[2].from,day(14));
});

/* ---------- a trail ---------- */
t('a trail start is its distance and a kilometre for every 100 m up',()=>{
  X.fresh(T);is(X.stfEff(21,800),29);is(X.stfEff(50,2500),75);is(X.stfEff(10,0),10);
});
t('a long run of 11 flat kilometres before a 21 km trail with 800 m up: 7.5 km climbing 290 m in the same time',()=>{
  X.fresh(T);
  /* 800 / 21 = 38.1 m a km; 11 / (1 + 0.381) = 7.97, down to the half km: 7.5; 7.5 × 38.1 = 285.7, to ten metres: 290 */
  const w=[{w:1,from:T,slots:[{s:6,d:6,sp:'run',k:'long',km:11,min:74,st:[['work',11000,72,82,'m']]},{s:1,d:1,sp:'run',k:'easy',km:5,min:33,st:null}]}];
  const r=X.stfTrail(w,21,800)[0].slots;is([r[0].km,r[0].up,r[0].min,r[0].eff,r[0].st[0][1]],[7.5,290,74,11,7500]);is(r[1],w[0].slots[1],'an easy run stays flat');
});
t('a trail plan keeps its climb, puts its fast work on hills and is counted towards its flat distance',()=>{
  X.fresh(T);past([[1,6],[3,6],[6,10]],12);
  const q={sport:'run',km:21,up:800,date:day(7*16-1),days:[1,3,6],pain:false,size:'easy'}, p=X.stpMake(q);ok(p,'no plan');
  is([p.goal.km,p.goal.up,X.stpGk(p),p.own.kinds],[21,800,29,['hill']]);
  const L=[].concat(...p.weeks.map(w=>w.slots)), longs=L.filter(s=>s.k==='long'), fast=L.filter(s=>s.k==='tempo'||s.k==='int');
  ok(longs.length&&longs.every(s=>s.up>0&&Math.abs(s.up-s.km*800/21)<=10),'a long run without its climb');
  /* the calm weeks keep a tempo run (stpKindOf); every other fast workout is hills */
  ok(fast.some(s=>s.f==='hill')&&fast.every(s=>s.f==='hill'||!s.f),'fast work off the hills: '+J(fast.map(s=>s.f)));
  const a=X.stpAgain(p,{});ok(a&&a.patch.weeks.filter(w=>w.from>=T).every(w=>w.slots.filter(s=>s.k==='long').every(s=>s.up>0)),'counted again, the climb is gone');
});

/* ---------- running regularly ---------- */
t('running regularly: eight weeks, no start, no taper, and eight more from what was done',()=>{
  X.fresh(T);past([[1,6],[3,6],[6,10]],12);
  const S=X.stfBaseSizes({sport:'run',days:[1,3,6],pain:false});ok(!S.stop&&S.pick,'closed: '+J(S.stop));
  const p=X.stfBaseMake({sport:'run',days:[1,3,6],pain:false,size:S.pick});ok(p,'no plan');
  is([p.free,p.race,p.weeks.length,p.to],['base','',8,day(55)]);ok(p.weeks.every(w=>w.phase!=='taper'),'a taper in it');
  is(X.calList().filter(x=>x.kind==='race').length,0,'a start on the calendar');is(X.stpAsk(p),null);
  X.at(day(10));const a=X.stpAgain(X.prepGet(p.id),{});ok(a,'not counted again');is([a.patch.to,a.patch.weeks.length],[p.to,8]);
  /* the eight weeks run as planned */
  X.prepGet(p.id).weeks.forEach(w=>w.slots.forEach(z=>X.ST.activities.push({id:'d'+w.w+z.d,type:'run',date:day(z.d,w.from),dist:z.km,dur:z.min,source:'garmin'})));
  X.at(day(7*8+2));const n=X.stfBaseMore(X.prepGet(p.id));ok(n&&n.id!==p.id&&n.weeks.length===8,'no eight more');is(X.prepGet(p.id).st,'stopped');
});

/* ---------- the defects put back ---------- */
const without=(name,from,to,f)=>t('put back: '+name+' is caught',()=>{
  const keep=X;let hit=0;X=boot(NAMES,(file,src)=>{if(src.indexOf(from)<0)return src;hit++;return src.replace(from,to)});
  try{ok(hit===1,'ASSUMPTION BROKEN: the line is in '+hit+' files');let red=null;try{L.find(l=>l[0].indexOf(f)===0)[1]()}catch(e){red=e}ok(red,'still green')}
  finally{X=keep}});
without('no warm-up walk',"st=[['warm',sec(STF_C25K.WARM)]]","st=[]",'every run of the nine weeks');
without('a week of NHS with a walk left out','[[3,1.5,5,2.5,3,1.5,5]]','[[3,1.5,5,3,1.5,5]]','every run of the nine weeks');
without('a climb not counted','km+(up>0?up/STF_TRAIL.PER:0)','km','a trail start is its distance');
without('a trail long run left flat',"if(s.k!=='long')return s;","return s;",'a long run of 11 flat');
without('a plan with no start that asks for it','if(stfRaced(p)){','if(1){','running regularly');

console.log('running with no start, and trails');
L.forEach(([n,f])=>{try{f();pass++;console.log('  ok  '+n)}catch(e){fail++;console.log('  FAIL '+n+'\n      '+(e.stack||e).split('\n').slice(0,3).join('\n      '))}});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exitCode=fail?1:0;
