/* OVERHUMAN — running plans that hold the usual week, and a trail climbed step by step (domain/start-more.js; Ivan, 30 Dec, of
   the picture: «Гарно. Подобається»). The runner runs 6 + 6 + 10 = 22 km a week for fourteen weeks. Every expected figure is
   worked out by hand beside its test.
     node test/start-more.test.js */
const boot=require('./start-plan-boot.js');
const NAMES='blank,save,prepGet,stpOn,stpMake,stpAgain,stpKm,stfEff,stmMake,stmBuild,stmMore,stmUpOf,stmFlat,stmUsualUp,wkoCut';
const T='2026-12-14', X=boot(NAMES);      // a Monday
let pass=0,fail=0;
const t=(n,f)=>{try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}};
const J=JSON.stringify, is=(a,b,m)=>{if(J(a)!==J(b))throw new Error((m||'')+' got '+J(a)+' want '+J(b))}, ok=(c,m)=>{if(!c)throw new Error(m||'not so')};
const day=(n,from)=>{const x=new Date((from||T)+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const runs=(rows,elev)=>{X.fresh(T);for(let w=0;w<14;w++)rows.forEach(([d,km],i)=>X.ST.activities.push(Object.assign({id:'r'+w+'-'+i,type:'run',date:day(-7*(w+1)+d),dist:km,dur:km*6,source:'garmin'},elev?{elev:km*elev}:{})))};
const usual=()=>runs([[1,6],[3,6],[6,10]]), make=q=>X.stmMake(Object.assign({sport:'run',pain:false},q));
const secs=st=>st.reduce((s,x)=>s+(Array.isArray(x[1])?x[0]*secs(x[1]):x[1]),0);
const full=p=>p.weeks.filter(w=>!w.light), top=p=>Math.max(...p.weeks.map(X.stpKm)), hard=w=>w.slots.filter(s=>s.hard>0).length;

/* ---------- the week held ---------- */
/* 67 % of 22 is 14.7, 50 % is 11, all of it 22; days step by half a kilometre, so a week may end up to one under */
t('Keep your form: eight weeks of two thirds, half or all of the usual week, one fast run in each full one',()=>{
  for(const [amt,days,km,n] of [['need',[1,6],14.7,2],['min',[1,6],11,2],['now',[1,3,6],22,3]]){
    usual();const p=make({mode:'keep',amt,days});is([p.free,p.mode,p.amt,p.weeks.length,p.race],['base','keep',amt,8,'']);
    ok(top(p)<=km+.05&&top(p)>=km-1,amt+' has '+top(p));full(p).forEach(w=>{is(w.slots.length,n,amt+' runs');is(hard(w),1,amt+' fast')});
  }
});
t('with no fast runs there is none; the kind chosen is the only one',()=>{
  usual();ok(make({mode:'keep',amt:'need',days:[1,6],fast:0}).weeks.every(w=>hard(w)===0));
  usual();const k=[].concat(...make({mode:'keep',amt:'need',days:[1,6],kinds:['int']}).weeks.map(w=>w.slots.filter(s=>s.hard>0).map(s=>s.k)));ok(k.length&&k.every(x=>x==='int'),J(k));
});
t('eight weeks more and a count again hold the week the plan was made from, not the smaller one it asked for',()=>{
  usual();const p=make({mode:'keep',amt:'need',days:[1,6]}), was=top(p);
  X.ST.activities=[];for(let w=0;w<14;w++)p.weeks[1].slots.forEach(s=>X.ST.activities.push({id:'k'+w+s.d,type:'run',date:day(7*(w-6)+s.d),dist:s.km,dur:s.km*6,source:'garmin'}));
  X.at(day(28));const a=X.stpAgain(X.prepGet(p.id),{}), later=(a.patch||a).weeks.filter(w=>w.from>=day(28));ok(Math.max(...later.map(X.stpKm))>=was-1,'again '+J(later.map(X.stpKm)));
  X.at(day(54));const m=X.stmMore(X.prepGet(p.id));is(m.hold,p.hold);is(m.amt,'need');ok(Math.abs(top(m)-was)<=1,was+' -> '+top(m));
});
t('Run faster: the usual kilometres and never more, two fast runs in full weeks, one when one is asked for',()=>{
  usual();const p=make({mode:'fast',days:[1,2,4,6]});is(p.weeks.length,8);ok(top(p)<=22&&top(p)>=20,'top '+top(p));full(p).forEach(w=>is(hard(w),2));
  usual();full(make({mode:'fast',days:[1,2,4,6],fast:1})).forEach(w=>is(hard(w),1));
});
/* three days: one is advised, two are the person's choice; after pain one stays */
t('two fast runs on three days: not given unasked, given when chosen, not after pain',()=>{
  for(const [q,n] of [[{},1],[{fast:2},2],[{fast:2,pain:true},1]]){usual();is(Math.max(...make(Object.assign({mode:'fast',days:[1,3,6]},q)).weeks.map(hard)),n,J(q))}
});
/* five climbs in week 1, one more a week */
t('Stronger hills: six weeks, uphill in every full one, the first with five climbs of a minute and never fewer later',()=>{
  usual();const p=make({mode:'hills',days:[1,3,6]});is(p.weeks.length,6);ok(top(p)<=22);
  const n=full(p).map(w=>{const s=w.slots.find(s=>s.f==='hill');ok(s,'no hills in week '+w.w);const r=s.st.find(x=>Array.isArray(x[1]));is(r[1][0][1],60);ok(secs(s.st)<=s.min*60+60,'longer than its run');return r[0]});
  is(n[0],5);ok(n.every((x,i)=>!i||x>=n[i-1])&&n[n.length-1]>5,J(n));
});
t('too few kilometres for hills is said, and the plan can still be made',()=>{
  runs([[1,3],[6,5]]);const S=X.stmBuild({sport:'run',mode:'hills',days:[1,3,6],pain:false});is([S.stop,S.none],[null,true]);ok(make({mode:'hills',days:[1,3,6]}),'closed');
  usual();is(X.stmBuild({sport:'run',mode:'hills',days:[1,3,6],pain:false}).none,false);
});
t('after pain no hills are given',()=>{usual();ok(make({mode:'hills',days:[1,3,6],pain:true}).weeks.every(w=>w.slots.every(s=>s.f!=='hill')))});

/* ---------- a trail ---------- */
/* 15 km with 600 m is 40 m a kilometre. Sixteen weeks, two of taper: the start's climb is reached in week 16-2-2 = 12.
   With no climb in the past runs week 1 has 10 m a kilometre: 11 flat km are 11 / 1.1 = 10 km with 100 m. */
const trail=(ground,q)=>X.stpMake(Object.assign({sport:'run',km:15,up:600,date:day(111),days:[1,3,6],pain:false,size:'mid'},ground?{ground}:{},q));
const long=w=>w.slots.find(s=>s.k==='long'), downs=p=>p.weeks.map(w=>{const s=w.slots.find(s=>s.f==='down');return s?s.st[1][0]:0});
t('the long run climbs a little more each week and reaches the start\'s own climb in week 12',()=>{
  usual();const p=trail('hills');is([p.ground,p.up0,p.weeks.length],['hills',10,16]);is([long(p.weeks[0]).km,long(p.weeks[0]).up],[10,100]);
  const d=p.weeks.slice(0,15).map(w=>long(w).up/long(w).km);d.forEach((x,i)=>ok(!i||x>=d[i-1]-1.2,'week '+(i+1)+' '+J(d.map(Math.round))));
  p.weeks.slice(11,15).forEach(w=>ok(Math.abs(long(w).up/long(w).km-40)<1,'week '+w.w));is(X.stmUpOf(p.weeks[15]),0);
});
/* a run is never harder by effort than the flat one it was counted as */
t('kilometres with their climb never weigh more than the flat run they stand for',()=>{
  for(const g of ['hills','hill']){usual();trail(g).weeks.forEach(w=>w.slots.filter(s=>s.up).forEach(s=>ok(X.stfEff(s.km,s.up)<=s.eff+.1,g+' week '+w.w+' '+J([s.km,s.up,s.eff]))))}
});
/* 3 pieces in weeks 3 and 4, then one more every two weeks to 6; three in the lighter weeks 4, 8, 12; the start is on day 111,
   its last fourteen days begin on day 97, in week 14 after Thursday */
t('a downhill run every week from the third, three pieces growing to six, none in the last fourteen days',()=>{
  usual();const p=trail('hills');is(downs(p),[0,0,3,3,4,4,5,3,6,6,6,3,6,6,0,0]);
  p.weeks.forEach(w=>w.slots.filter(s=>s.f==='down').forEach(s=>{is(secs(s.st),s.min*60,'its minutes');is(s.st[1][1],[['work',120],['rest',120]]);ok(!w.slots.some(x=>(x.k==='long'||x.hard>0)&&Math.abs(x.d-s.d)===1),'beside a hard day in week '+w.w)}));
});
t('one hill: only the long run climbs; flat land: nothing climbs and no downhill; after pain no downhill',()=>{
  usual();const h=trail('hill');ok(h.weeks.every(w=>w.slots.every(s=>!s.up||s.k==='long'))&&long(h.weeks[4]).up>0);ok(downs(h).some(Boolean));
  usual();const f=trail('flat');ok(f.weeks.every(w=>X.stmUpOf(w)===0));ok(!downs(f).some(Boolean));
  usual();ok(!downs(trail('hills',{pain:true})).some(Boolean));
});
/* made before the question: every long run at the start's 40 m a kilometre, and no downhill run */
t('a trail plan made before this has no ground and is counted as it was',()=>{
  usual();const p=trail('');ok(!p.ground);ok(!downs(p).some(Boolean));const l=long(p.weeks[0]);ok(Math.abs(l.up/l.km-40)<2,J([l.km,l.up]));
});
t('the person\'s own climb is where it starts; fewer than three runs with one say nothing',()=>{
  runs([[1,6],[3,6],[6,10]],25);is(X.stmUsualUp('run'),25);usual();is(X.stmUsualUp('run'),10);
});
/* 10 km with 400 m is 14 by effort; the long run of week 1, 10 km for 11 flat, done with no climb recorded, is 11 */
t('what was run is counted by its climb, or as the plan\'s own run of that day',()=>{
  usual();const p=trail('hills');is(X.stmFlat(p,{date:day(2),km:10,rec:{elev:400}}),14);is(X.stmFlat(p,{date:day(6),km:10,rec:{}}),11);is(X.stmFlat(p,{date:day(0),km:5,rec:{}}),5);
});
t('six weeks done as planned and counted again: the weeks ahead stay as they were',()=>{
  usual();const p=trail('hills'), was=p.weeks.map(w=>[X.stpKm(w),X.stmUpOf(w)]);
  p.weeks.slice(0,6).forEach(w=>w.slots.forEach(s=>X.ST.activities.push({id:'d'+w.w+s.d,type:'run',date:day(s.d,w.from),dist:s.km,dur:s.min,source:'garmin'})));
  X.at(day(42));const a=X.stpAgain(X.prepGet(p.id),{});(a.patch||a).weeks.forEach((w,i)=>{ok(Math.abs(X.stpKm(w)-was[i][0])<=1.5,'week '+w.w+' '+was[i][0]+' -> '+X.stpKm(w));ok(Math.abs(X.stmUpOf(w)-was[i][1])<=60,'climb of week '+w.w)});
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
