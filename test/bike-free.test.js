/* OVERHUMAN — cycling programs with no start, a mountain start, a ride explained and cut short, a threshold that has moved
   (domain/bike-free.js, domain/bike-day.js; Ivan, 30 Dec: «Так, будуй усі»). The rider does 40 + 40 + 40 + 61 = 181 km a week at
   25 km/h, 7 h 14 min, for fourteen weeks. Every expected figure is worked out beside its test.
     node test/bike-free.test.js */
const boot=require('./start-plan-boot.js');
const NAMES='blank,save,prepGet,prepEntry,calGet,calList,stpOn,stpMake,stpAgain,stpKm,stfEff,stmMake,stmBuild,stmMore,stfC25kMake,stfC25kAgain,stmUpOf,bkfHours,bkfHold,bkfTimed,bkdShort,bkdShortDo,bkdAdvice,bkdTake,bkdKeep,bkdWhy,bkpIs,staUndo,thrAt,BKF_ZERO';
const T='2026-12-14', X=boot(NAMES);      // a Monday
let pass=0,fail=0;
const t=(n,f)=>{try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}};
const J=JSON.stringify, is=(a,b,m)=>{if(J(a)!==J(b))throw new Error((m||'')+' got '+J(a)+' want '+J(b))}, ok=(c,m)=>{if(!c)throw new Error(m||'not so')};
const day=(n,from)=>{const x=new Date((from||T)+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const rides=(rows,watt=220)=>{X.fresh(T);for(let w=0;w<14;w++)rows.forEach(([d,km],i)=>X.ST.activities.push({id:'r'+w+'-'+i,type:'bike',date:day(-7*(w+1)+d),dist:km,dur:km*60/25,source:'garmin'}));if(watt)X.ST.thr={a:{id:'a',kind:'power',sport:'bike',v:watt,from:'2026-01-01',at:1,src:'typed',off:false}}};
const usual=w=>rides([[1,40],[3,40],[5,40],[6,61]],w), make=q=>X.stmMake(Object.assign({sport:'bike',pain:false},q)), D4=[1,3,5,6];
const min=w=>w.slots.reduce((a,s)=>a+s.min,0), hard=w=>w.slots.filter(s=>s.hard>0&&s.k!=='long'), full=p=>p.weeks.filter(w=>!w.light), secs=st=>st.reduce((s,x)=>s+(Array.isArray(x[1])?x[0]*secs(x[1]):x[1]),0);
const kinds=p=>p.weeks.map(w=>hard(w).map(s=>s.f));

/* ---------- raise the threshold, stronger uphill ---------- */
t('Raise the threshold: under it for three weeks, at it or around it for three, the eighth is lighter with a test',()=>{
  usual();const p=make({mode:'lift',days:D4}), k=kinds(p);is([p.free,p.mode,p.weeks.length,p.race],['base','lift',8,'']);
  [0,1,2].forEach(i=>is(k[i][0],'ss','week '+(i+1)));[4,5,6].forEach(i=>ok(['thr','ou'].indexOf(k[i][0])>=0,'week '+(i+1)+' '+k[i]));is(k[5][0],'ou');is(k[7],['test']);
  is(p.weeks.map(w=>w.light),[false,false,false,true,false,false,false,true]);
});
/* 1.25 of 181 km is 226; never more than a tenth over the longest: 61 km -> at most 67.1 */
t('its weeks grow from the usual one to a quarter more and never past it; firm time stays under a fifth',()=>{
  usual();const p=make({mode:'lift',days:D4}), km=full(p).map(X.stpKm);ok(km[0]>181&&km.every(v=>v<=226.3),J(km));ok(km[5]>km[0],J(km));
  ok(p.weeks[0].slots.find(s=>s.k==='long').km<=67.1);p.weeks.forEach(w=>ok(w.slots.reduce((a,s)=>a+s.hard,0)/60<=.2*min(w)+.1,'week '+w.w));
});
t('Stronger uphill: a heavy gear first, then the threshold, and a test at the end',()=>{
  usual();const p=make({mode:'climb',days:D4}), k=kinds(p);is(k[0][0],'force');is(k[1][0],'force');is(k[4][0],'thr');is(k[6][0],'thr');is(k[7],['test']);
});
t('after pain there is one firm ride a week, never over the threshold and in no heavy gear; with no meter there is no test',()=>{
  usual();kinds(make({mode:'lift',days:D4,pain:true})).forEach((l,i)=>ok(l.length<2&&l.every(f=>['ss','thr',undefined].indexOf(f)>=0),(i+1)+' '+l));
  usual(0);ok(kinds(make({mode:'lift',days:D4})).every(l=>l.indexOf('test')<0));
});

/* ---------- the hours held ---------- */
/* 3 h at 25 km/h are 75 km; 6 h are 150: both under the usual 181, so the first full week is already there */
t('Little time: the hours asked for are the hours of the week, in every full one, with two firm rides on three days',()=>{
  for(const h of [3,6]){usual();const p=make({mode:'time',amt:h,days:[1,3,5]});is(X.bkfHours(p),h);full(p).forEach(w=>{ok(Math.abs(min(w)-h*60)<=12,h+' h, week '+w.w+': '+min(w));is(hard(w).length,2,'week '+w.w);is(w.slots.length,3)})}
});
t('more hours than now are reached step by step, and one ride never outgrows the longest by over a tenth',()=>{
  rides([[2,20],[5,30]]);const p=make({mode:'time',amt:6,days:[1,3,5]});ok(min(p.weeks[0])<200,'first '+min(p.weeks[0]));ok(Math.max(...p.weeks.map(min))>min(p.weeks[0])*1.2);
  ok(p.weeks[0].slots.every(s=>s.km<=33.1));
});
t('Keep your form: one firm ride in every full week, at the threshold and over it by turns',()=>{
  usual();const p=make({mode:'form',amt:4,days:[1,3,5]});full(p).forEach(w=>is(hard(w).length,1));is(kinds(p).slice(0,3).map(l=>l[0]),['thr','micro','thr']);
});
t('counted again and eight weeks more keep the hours; other hours are taken over',()=>{
  usual();const p=make({mode:'form',amt:4,days:[1,3,5],where:'mix'});let a=X.stpAgain(X.prepGet(p.id),{});a.patch.weeks.filter(w=>!w.light).forEach(w=>ok(Math.abs(min(w)-240)<=12,min(w)));
  a=X.stpAgain(X.prepGet(p.id),{amt:6});is(a.patch.amt,6);a.patch.weeks.filter(w=>!w.light).forEach(w=>ok(Math.abs(min(w)-360)<=15,min(w)));
  const m=X.stmMore(X.prepGet(p.id));is([m.mode,m.amt,m.where],['form',4,'mix']);
});

/* ---------- from nothing ---------- */
t('Start riding: three rides, 65 minutes in the first week, 150 in the eighth, none longer than an hour, by feel',()=>{
  X.fresh(T);const p=X.stfC25kMake([1,3,5],'bike');is(p.weeks.map(min),[65,75,85,95,110,125,140,150]);ok(p.weeks.every(w=>w.slots.length===3&&w.slots.every(s=>s.min<=60&&!s.st&&s.sp==='bike')));
  for(let i=1;i<8;i++)p.weeks[i].slots.forEach((s,k)=>{const d=s.min-p.weeks[i-1].slots[k].min;ok(d>=0&&d<=10,'week '+(i+1)+' +'+d)});
  is(X.calList().filter(x=>x.prep).length>0,true);X.at(day(2));is(X.stfC25kAgain(X.prepGet(p.id)).weeks.length,9);
});

/* ---------- a start in the mountains ---------- */
/* the power equation of road cycling, solved here on its own: seconds for 100 m up at a grade and down at 45 km/h against the flat */
t('45 m climbed as one flat kilometre stands inside what the power equation gives',()=>{
  const v=(P,m,g)=>{let a=.1,b=40;for(let i=0;i<60;i++){const x=(a+b)/2;(m*9.81*(g+.005)*x+.5*1.225*.36*x**3)/.976<P?a=x:b=x}return a}, l=[];
  [[140,80],[180,85],[220,85]].forEach(([P,m])=>[.05,.07].forEach(g=>{const d=100/g, f=v(P,m,0);l.push(((d/v(P,m,g)+d/12.5)*f-2*d)/1000)}));
  const per100=X.stfEff(0,900,'bike')/9;ok(per100>Math.min(...l)&&per100<Math.max(...l),per100+' of '+J(l.map(x=>+x.toFixed(2))));is(X.stfEff(100,1500,'bike'),133.33);is(X.stfEff(21,800,'run'),29);
});
const mount=(ground,q)=>X.stpMake(Object.assign({sport:'bike',km:100,up:1500,ground,date:day(139),days:D4,size:'easy',name:''},q));
t('a mountain start: the long ride climbs, up to the start\'s own 15 m a kilometre, and every ride costs no more than on the flat',()=>{
  usual();const p=mount('hills');ok(p,'no plan');is(p.goal.up,1500);const L=p.weeks.map(w=>w.slots.find(s=>s.k==='long')).filter(Boolean), d=L.map(s=>s.up/s.km);
  ok(d[0]<d[8]&&Math.max(...d)>14&&Math.max(...d)<16,J(d.map(x=>+x.toFixed(1))));p.weeks.forEach(w=>w.slots.filter(s=>s.up).forEach(s=>ok(X.stfEff(s.km,s.up,'bike')<=s.eff+.3)));
  ok(p.weeks.every(w=>w.slots.every(s=>s.f!=='down'&&s.f!=='hill')),'a runner\'s hills on a bike');
});
t('on flat land nothing climbs and a heavy gear comes more often than in the mountains',()=>{
  const n=p=>kinds(p).flat().filter(f=>f==='force').length;usual();const a=n(mount('hills'));usual();const p=mount('flat');ok(p.weeks.every(w=>X.stmUpOf(w)===0));ok(n(p)>a,n(p)+' and '+a);
});
t('a mountain plan counted again keeps its climbs and its kinds',()=>{
  usual();const p=mount('hills'), a=X.stpAgain(X.prepGet(p.id),{});is(a.patch.weeks.map(X.stmUpOf),p.weeks.map(X.stmUpOf));is(a.patch.weeks.map(w=>hard(w).map(s=>s.f)),kinds(p));
});

/* ---------- a ride cut short ---------- */
const aims=st=>[...new Set((function f(l){return[].concat(...l.map(x=>Array.isArray(x[1])?f(x[1]):x[0]==='work'?[x[2]+'-'+x[3]]:[]))})(st))].sort();
const all=p=>[].concat(...p.weeks.map(w=>w.slots.map(s=>({w,s}))));
t('cut to 40 minutes: a firm ride keeps its kind and its watts, has no more hard minutes, and its steps add up to 40',()=>{
  usual();const p=make({mode:'lift',days:D4});let n=0;
  all(p).filter(({s})=>X.bkpIs(s)&&s.f!=='test').forEach(({w,s})=>{const c=X.bkdShort(p,X.prepEntry(p,w,s),s);ok(c,'none for '+s.f+' '+s.min);is([c.slot.min,c.slot.f,secs(c.slot.st)],[40,s.f,2400]);ok(c.slot.hard>0&&c.slot.hard<=s.hard);n++;
    is(aims(c.slot.st),aims(s.st))});
  ok(n>8);
});
t('the longest is cut to 90; a test, a ride already cut and one of 45 minutes are left alone',()=>{
  usual();const p=make({mode:'lift',days:D4}), g=f=>all(p).find(f), L=g(({s})=>s.k==='long');is(X.bkdShort(p,{},L.s).slot.min,90);
  is(X.bkdShort(p,{},g(({s})=>s.f==='test').s),null);is(X.bkdShort(p,{},Object.assign({},L.s,{short:true})),null);is(X.bkdShort(p,{},Object.assign({},g(({s})=>s.k==='easy').s,{min:45})),null);
});
t('a cut is one tap, stands on the calendar and can be taken back',()=>{
  usual();const p=make({mode:'lift',days:D4}), x=X.calList().find(x=>x.prep&&x.kind==='tempo'), s=p.weeks[0].slots.find(s=>s.s===x.prep.s), was=x.dur, u=X.bkdShortDo(p,x,s);is(X.calGet(x.id).dur,40);X.staUndo(u);is(X.calGet(x.id).dur,was);
});

/* ---------- why ---------- */
t('why: each ride has its own reason, and a firm one names the firm ride before it',()=>{
  usual();const p=make({mode:'lift',days:D4}), h=all(p).filter(({s})=>X.bkpIs(s));is(X.bkdWhy(p,h[0].s,h[0].w).last,null);const y=X.bkdWhy(p,h[2].s,h[2].w);is([y.last.f,y.last.d],[h[1].s.f,h[1].s.d]);
  const e=p.weeks[0].slots.find(s=>s.k==='easy');is(X.bkdWhy(p,e,p.weeks[0]).k,'easy');is(X.bkdWhy(p,e,p.weeks[3]).k,'light');
});

/* ---------- a threshold that has moved ---------- */
/* 95 % of 243 W is 230.85, said as 231; of 200 W it is 190; of 232 W it is 220.4: what it already is */
const tested=w=>{usual();const p=make({mode:'lift',days:D4}), wk=p.weeks[7], s=wk.slots.find(s=>s.f==='test'), d=day(s.d,wk.from), x=X.prepEntry(p,wk,s);X.at(day(1,d));X.ST.cal[x.id]=x;X.ST.activities.push({id:'tst',type:'bike',date:d,dist:s.km,dur:s.min,best:{1200:w},source:'fit'});X.save();return X.prepGet(p.id)};
t('after a test of 243 W the threshold of 220 is offered as 231, and only a tap changes it',()=>{
  const p=tested(243), a=X.bkdAdvice(p);is([a.was,a.v,a.p20,a.src],[220,231,243,'test']);is(X.thrAt('power','bike'),220);X.bkdTake(a);is(X.thrAt('power','bike'),231);is(X.bkdAdvice(p),null);
});
t('a lower test is offered too; kept once, it is not asked again; a test that says the same says nothing',()=>{
  let p=tested(200);const a=X.bkdAdvice(p);is(a.v,190);X.bkdKeep(a);is(X.bkdAdvice(p),null);is(X.thrAt('power','bike'),220);
  p=tested(243);X.bkdKeep(X.bkdAdvice(p));is(X.bkdAdvice(p),null,'higher, kept');
  p=tested(232);is(X.bkdAdvice(p),null);
});
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
