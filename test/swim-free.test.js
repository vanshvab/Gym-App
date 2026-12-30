/* OVERHUMAN — swimming programs with no start, the swim explained, cut short and the pace after a test (Ivan, 30 Dec, of the
   picture plavannia: «Так, будуй усе»). domain/swim-free.js, swim-day.js.

   Worked out by hand: 14 weeks of 1.8, 1.6 and 2 km are 5.4 km a week and 2 km at the longest, 22 minutes a kilometre is
   2.727 km an hour. 40 minutes at that is 1.82 km. The test of 6:32 and 3:08 leaves 204 s for 200 m: 1:42.
     node test/swim-free.test.js */
let pass=0,fail=0;
const t=(n,f)=>{try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')}, is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m?m+': ':'')+'got '+x+' want '+y)};
const T='2026-12-14', X=require('./start-plan-boot.js')('blank,stmMake,stpMake,stpKm,stpOn,calAll,calSet,stpAgain,stmMore,stpMain,swfMain,swfCount,swfCountSet,swfCounts,swfDays,prepEntry,prepGet,prepRebuild,normalizePrep,swyWhy,swyShort,swySteps,swyAdvice,swyTest,swyTake,swyKeep,thrRec,swyShortDo,staUndo,calGet');
const day=n=>{const x=new Date(T+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const fresh=thr=>{X.fresh(T);for(let w=0;w<14;w++)[[1,1.8],[3,1.6],[5,2]].forEach(([d,km],i)=>X.ST.activities.push({id:'s'+w+i,type:'swim',date:day(-7*(w+1)+d),dist:km,dur:km*22,source:'garmin'}));
  if(thr!==0)X.ST.thr={c:{id:'c',kind:'css',sport:'swim',v:100/105,from:'2026-01-01',at:1,src:'typed',off:false}}};
const make=(mode,o,thr)=>{fresh(thr);const p=X.stmMake(Object.assign({sport:'swim',mode,days:[1,3,5],pain:false},o));ok(p,'no plan');return p};
const all=p=>[].concat(...p.weeks.map(w=>w.slots.map(s=>({w,s})))), met=s=>s.st?s.st.reduce((a,x)=>a+(Array.isArray(x[1])?x[0]*(x[1][0][4]==='m'?x[1][0][1]:0):x[4]==='m'?x[1]:0),0):null, set=s=>{const m=X.stpMain(s);return Array.isArray(m[1])?m[0]+'x'+m[1][0][1]:m[1]};
const kids=s=>(s.st||[]).filter(x=>Array.isArray(x[1])&&(x[1][0][5]||{}).dr).map(x=>x[1][0][5].dr);

t('swim faster: eight weeks, one hard swim in each, every fourth week lighter, the test in the eighth',()=>{
  const p=make('sfast');is(p.weeks.length,8);is(p.weeks.map(w=>!!w.light),[0,0,0,1,0,0,0,1].map(Boolean));
  p.weeks.forEach(w=>is(w.slots.filter(s=>s.hard>0).length,1,'week '+w.w));is(p.weeks.map(w=>w.slots.some(s=>s.f==='test')),[0,0,0,0,0,0,0,1].map(Boolean));
  const top=Math.max(...p.weeks.map(X.stpKm));ok(top>5.4&&top<=5.4*1.25+.15,'top '+top);
});
t('the metres of a swim are the metres of its steps, in every program',()=>['sfast','stech','sopen','sform','stime'].forEach(m=>all(make(m,{amt:m==='sopen'?2:40})).forEach(({w,s})=>{if(s.st)is(met(s),Math.round(s.km*1000),m+' week '+w.w+' '+s.k)})));
t('cleaner technique: six weeks, nothing hard, strokes counted in one swim of each, a quarter of an easy swim in drills',()=>{
  const p=make('stech');is(p.weeks.length,6);ok(all(p).every(x=>!x.s.hard));p.weeks.forEach(w=>is(w.slots.filter(X.swfCounts).length,1));
  is(p.weeks[0].slots.filter(s=>s.k==='easy').every(s=>kids(s).filter(k=>k!=='count').every(k=>k==='bbb')),true);
  const e=all(p).map(x=>x.s).find(s=>s.k==='easy'&&!X.swfCounts(s)), m=e.st.filter(x=>Array.isArray(x[1])).reduce((a,x)=>a+x[0]*x[1][0][1],0);ok(Math.abs(m-e.km*250)<=25,m+' of '+e.km);
});
t('open water of 2 km: sighting, then no wall, three pieces of 600 m, two of 900 m, then all of it',()=>{
  const p=make('sopen',{amt:2,where:'summer'}), k=n=>p.weeks[n-1].slots, long=n=>k(n).find(s=>s.k==='long');
  is([1,2,3,4].map(n=>k(n).filter(s=>s.k==='tempo'||s.k==='int').every(s=>kids(s)[0]===(n<3?'sight':'nowall'))),[true,true,true,true]);
  is([set(long(5)),set(long(6))],['3x600','2x900']);is(long(7).km,2);ok(!long(7).f);ok(all(p).every(x=>!x.s.ow));
  ok(all(make('sopen',{amt:2,where:'now'})).every(x=>!!x.s.ow===(x.s.k==='long')),'the long one is in open water when there is water');
});
t('a distance too far for eight weeks grows safely instead of jumping to it',()=>{
  const p=make('sopen',{amt:10}), L=all(p).filter(x=>x.s.k==='long').map(x=>x.s.km);ok(Math.max(...L)<4,L.join());
  L.reduce((a,v)=>{ok(v<=Math.max(a,2)*1.1+.11,a+' -> '+v);return Math.max(a,v)},2);
});
t('40 minutes a swim: the longest is 1.8 km, no swim is longer; the share of drills is the one chosen',()=>{
  const p=make('stime',{amt:40,tech:40}), full=all(p).filter(x=>!x.w.light);is(Math.max(...full.map(x=>x.s.km)),1.8);
  const e=full.map(x=>x.s).find(s=>s.k==='easy'), d=e.st.filter(x=>Array.isArray(x[1])&&['kick','pull'].indexOf(x[1][0][5].dr)<0).reduce((a,x)=>a+x[0]*50,0);ok(Math.abs(d-e.km*400)<=50,d+' of '+e.km*1000);
  const none=all(make('stime',{amt:40,tech:0})).map(x=>x.s).filter(s=>s.k==='easy');ok(none.every(s=>kids(s).every(k=>k==='kick'||k==='pull')));
});
t('keep the form: the weeks do not grow',()=>{const p=make('sform',{amt:40}), k=p.weeks.filter(w=>!w.light).map(X.stpKm);ok(Math.max(...k)-Math.min(...k)<=.6,k.join())});
t('after pain and with no threshold there is no target over it, and never a test after pain',()=>{
  ok(all(make('sfast',{pain:true})).every(x=>x.s.f!=='test'&&x.s.f!=='key'));ok(all(make('sfast',{},0)).every(x=>!x.s.st||x.s.st.every(y=>(Array.isArray(y[1])?y[1][0]:y)[2]==null)));
});
t('changed on the way: minutes, drills, stroke and place go into the plan and stay after Recount',()=>{
  const p=make('stime',{amt:40,tech:20}), a=X.stpAgain(p,{amt:60,tech:0,sty:'back',where:'open'}).patch;is([a.amt,a.tech,a.sty,a.where],[60,0,'back','open']);
  X.prepRebuild(p.id,a);const b=X.stpAgain(X.prepGet(p.id),{}).patch;is([b.amt,b.tech,b.sty,b.where],[60,0,'back','open']);
  const c=[].concat(...b.weeks.map(w=>w.slots)).filter(s=>s.st&&s.st[s.st.length-1][0]==='cool');ok(c.length&&c.every(s=>(s.st[s.st.length-1][5]||{}).sty==='back'));
});
t('days as far apart as they can be',()=>is([2,3,4,5,6,9].map(n=>X.swfDays(n).length),[2,3,4,5,6,6]));
t('strokes said after a swim are kept with it and read by weeks; a slip of the finger is held in what is possible',()=>{
  const p=make('stech'), at=n=>X.calAll().find(x=>x.prep&&x.prep.w===n&&X.swfCounts(p.weeks[n-1].slots.find(s=>s.s===x.prep.s)));
  X.swfCountSet(at(1).id,22);X.swfCountSet(at(2).id,20);is(X.swfCount(p),[{w:1,n:22},{w:2,n:20}]);X.swfCountSet(at(2).id,400);is(X.swfCount(p)[1].n,45);
});

/* ---------- the day ---------- */
const slot=(p,n,f)=>{const w=p.weeks[n-1], s=w.slots.find(f);return[s,w]};
t('why: the second week has ten after eight, the third another length',()=>{
  const p=make('sfast'), k=s=>s.f==='key', a=X.swyWhy(p,...slot(p,1,k)), b=X.swyWhy(p,...slot(p,2,k)), c=X.swyWhy(p,...slot(p,3,k));
  is([a.last,a.k],[null,'css']);is([set(b.last),b.more],['8x100',true]);is([set(c.last),c.more,c.k],['10x100',false,'far']);is(X.swyWhy(p,...slot(p,4,k)).k,'light');is(X.swyWhy(p,...slot(p,8,s=>s.f==='test')).k,'test');
});
/* a hundred at 1:45 with 15 s is 2:00; 500 easy metres at 84 % of the threshold are 625 s; 1800 s leave 1175 s: nine of them */
t('the same swim in half an hour: nine hundreds instead of ten at the same pace; Undo brings it back; never twice',()=>{
  const p=make('sfast'), w=p.weeks[1], s=w.slots.find(s=>s.f==='key'), x=X.calAll().find(x=>x.prep&&x.prep.w===2&&x.prep.s===s.s), c=X.swyShort(p,x,s);
  is([set(s),set(c.slot),c.slot.km],['10x100','9x100',1.4]);ok(c.min<=30);is(X.stpMain(c.slot)[1][0].slice(2,4),X.stpMain(s)[1][0].slice(2,4));is(met(c.slot),1400);
  const u=X.swyShortDo(p,x,s), now=X.prepGet(p.id).weeks[1].slots.find(y=>y.s===s.s);is(now.km,1.4);is(X.swyShort(X.prepGet(p.id),X.calGet(x.id),now),null);X.staUndo(u);is(X.prepGet(p.id).weeks[1].slots.find(y=>y.s===s.s).km,s.km);
});
t('lengths only where they come out whole: 100 m is 4 of 25 m, 2 of 50 m; 50 m pieces are one of 50; none in a 33 m pool or a lake',()=>{
  const p=make('sfast'), s=p.weeks[1].slots.find(s=>s.f==='key'), of=n=>X.swySteps(s,n).find(x=>x.k==='main').len;is([of(25),of(50),of(33),of(0)],[40,20,0,0]);
});
/* the test two days ago, as the wall gave it: the warm-up of 400 m, four of 50 m, 400 m, 200 m, 200 m easy */
const tested=laps=>{const p=make('sfast'), w=p.weeks[7], s=w.slots.find(s=>s.f==='test'), n=Math.round((Date.parse(T)-Date.parse(w.from))/864e5)-s.d-2, add=(d,k)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+k);return x.toISOString().slice(0,10)};
  p.v+=n*864e5;p.weeks.forEach(w=>{w.from=add(w.from,n)});p.from=p.weeks[0].from;p.to=add(p.to,n);X.ST.cal={};const x=X.prepEntry(p,w,s);X.ST.cal[x.id]=x;X.normalizePrep();
  X.ST.activities=X.ST.activities.filter(a=>a.date!==x.date);X.ST.activities.unshift({id:'test',type:'swim',date:x.date,t:'07:30',dist:s.km,dur:s.min,source:'manual',plan:x.id,laps});return X.stpOn('swim')};
const LAPS=[{s:480,km:.4},{s:55,km:.05},{s:54,km:.05},{s:53,km:.05},{s:52,km:.05},{s:392,km:.4},{s:188,km:.2},{s:240,km:.2}];
t('after the test: 1:45 -> 1:42 from the 400 and the 200 beside it, not from the warm-up; applied only when it is taken',()=>{
  const p=tested(LAPS), a=X.swyAdvice(p);ok(a,'no advice');is([a.t4,a.t2,Math.round(100/a.v),Math.round(100/a.was)],[392,188,102,105]);is(Math.round(100/X.thrRec('css','swim',T).v),105);
  X.swyTake(a);is(Math.round(100/X.thrRec('css','swim',T).v),102);is(X.swyAdvice(p),null);
});
t('kept as it was, it is not asked about again',()=>{const p=tested(LAPS), a=X.swyAdvice(p);X.swyKeep(a);is(X.swyAdvice(p),null);is(Math.round(100/X.thrRec('css','swim',T).v),105);is(X.swyTest(p),null)});
t('swum without the times: they are asked for, and nothing is guessed',()=>{const p=tested(undefined);is(X.swyAdvice(p),null);ok(X.swyTest(p))});
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
