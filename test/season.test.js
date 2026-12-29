/* OVERHUMAN — a season with several starts (domain/season.js; Ivan, 29 Dec: «Роби все одночасно»)
   The numbers are the table of docs/science/sources.md S930–S936, worked out by hand beside each check; the plan around a
   start is read off the weeks domain/start-plan.js counts. node test/season.test.js */
const boot=require('./start-plan-boot.js');
const NAMES='blank,prepRebuild,addDays,wdOf,calPut,calGet,calList,calSet,stpSizes,stpMake,stpOn,stpAsk,seaPrio,seaRest,seaTaper,seaAs,seaMarks,seaGap,seaList,seaNext,seaSet,seaCross,seaTheme';
const T='2026-12-14';      // a Monday
let X=boot(NAMES);
let pass=0,fail=0;
const L=[],t=(n,f)=>L.push([n,f]);
const J=x=>JSON.stringify(x);
const is=(a,b,m)=>{if(J(a)!==J(b))throw new Error((m||'')+' got '+J(a)+' want '+J(b))};
const ok=(c,m)=>{if(!c)throw new Error(m||'not so')};
const day=(n,from)=>{const x=new Date((from||T)+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
/* 14 weeks of five runs, 64 km a week at 5:30 a km: a runner of the third level (over 40 km a week, ten weeks with two runs) */
const RUN64=[[0,10],[1,12],[3,12],[5,10],[6,20]];
function past(rows,weeks){for(let w=0;w<weeks;w++)rows.forEach(([d,km],i)=>X.ST.activities.push({id:'r'+w+'-'+i,type:'run',date:day(-7*(w+1)+d),dist:km,dur:km*5.5,source:'garmin'}));X.ST.activities.sort((a,b)=>a.date<b.date?1:-1)}
const ask=o=>Object.assign({sport:'run',km:42.2,date:'2027-04-04',days:[0,1,3,5,6],size:'mid'},o);
function fresh(){X.fresh(T);past(RUN64,14)}
/* the planned runs of the mid size by date: {date: slot} */
function plan(q){const S=X.stpSizes(ask(q)), r=S.list.find(x=>x.size==='mid');ok(r&&r.b,'ASSUMPTION BROKEN: no mid plan '+J(S.stop||null));const o={};r.b.weeks.forEach(w=>w.slots.forEach(s=>{o[day(s.d,w.from)]=s}));return o}
const hard=s=>s&&(s.k==='tempo'||s.k==='int'||s.hard>0&&s.k!=='long');
const span=(a,b)=>{const l=[];for(let d=a;d<=b;d=day(1,d))l.push(d);return l};

/* ---------- the table ---------- */
t('days after a run: 5 km 0 and 3, 10 km 0 and 5, a half 1 and 7, a marathon 2 and 14, an ultra 3 and 21',()=>{
  fresh();
  is([5,10,21.1,42.2,60].map(km=>X.seaRest('run',km,{kmh:12})),[{rest:0,calm:3},{rest:0,calm:5},{rest:1,calm:7},{rest:2,calm:14},{rest:3,calm:21}]);
  /* a half at 10 km/h is 2 h 7 min, over two hours: one day more of rest */
  is(X.seaRest('run',21.1,{kmh:10}),{rest:2,calm:7});
});
t('days after a ride, by its hours: 50 km at 25 km/h (2 h) 0 and 1, 100 km (4 h) 1 and 2, 150 km (6 h) 1 and 5, 200 km 2 and 7',()=>{
  fresh();is([50,100,150,200].map(km=>X.seaRest('bike',km,{kmh:25})),[{rest:0,calm:1},{rest:1,calm:2},{rest:1,calm:5},{rest:2,calm:7}]);
});
t('as a workout: calm days halved up to the half (10 km: 5 to 3, half: 7 to 4), a marathon 2 and 10, an ultra never lighter',()=>{
  fresh();
  is(X.seaRest('run',10,{prio:'train',kmh:12}),{rest:0,calm:3});is(X.seaRest('run',21.1,{prio:'train',kmh:12}),{rest:0,calm:4});
  is(X.seaRest('run',42.2,{prio:'train',kmh:12}),{rest:2,calm:10});is(X.seaRest('run',60,{prio:'train',kmh:12}),{rest:3,calm:21});
});
t('a first-timer takes half as many calm days again (10 km: 5 to 8), a runner of 50 a quarter more (5 to 7), a rider of 50 none',()=>{
  fresh();is(X.seaRest('run',10,{kmh:12,level:'new'}),{rest:0,calm:8});is(X.seaRest('run',10,{kmh:12,age:50}),{rest:0,calm:7});is(X.seaRest('bike',100,{kmh:25,age:60}),{rest:1,calm:2});
});
t('before a start: on the way over 15 km 5 days without intervals, 4 without tempo and the longest, 4 halved; up to 15 km 3 of each; as a workout 1 day up to 10 km, else 2',()=>{
  fresh();
  is(X.seaTaper('second','run',21.1),{int:5,tempo:4,long:4,half:4});is(X.seaTaper('second','run',10),{int:3,tempo:3,long:3,half:3});
  is(X.seaTaper('train','run',10),{int:1,tempo:1,long:1,half:0});is(X.seaTaper('train','run',21.1),{int:2,tempo:2,long:2,half:0});is(X.seaTaper('main','run',42.2),{int:0,tempo:0,long:0,half:0});
});
t('a start on the way too close before the main one is run as a workout: a half 27 days before a marathon, 10 km 13 days before; inside 7 days only easy',()=>{
  fresh();const M={date:'2027-04-04',km:42.2,sport:'run'};
  is(X.seaAs({date:'2027-03-07',km:21.1,prio:'second'},M),{prio:'second',near:0});      // 28 days: enough
  is(X.seaAs({date:'2027-03-08',km:21.1,prio:'second'},M),{prio:'train',near:27,easy:false});
  is(X.seaAs({date:'2027-03-21',km:10,prio:'second'},M),{prio:'second',near:0});        // 14 days
  is(X.seaAs({date:'2027-03-22',km:10,prio:'second'},M),{prio:'train',near:13,easy:false});
  is(X.seaAs({date:'2027-03-29',km:5,prio:'second'},M),{prio:'train',near:6,easy:true});
});
t('two main starts: 21 days apart one peak, 55 too near for a second build, 83 a shorter one, 84 a full one',()=>{
  fresh();const a={date:'2027-04-04'};is([21,55,83,84].map(n=>X.seaGap(a,{date:day(n,'2027-04-04')}).k),['one','near','short','full']);
});

/* ---------- the plan around a start ---------- */
t('a half on the way, 28 days before the marathon: nothing on its day, the day before and two days after; nothing hard 5 days before or 7 after; no longest 4 before',()=>{
  /* 64 km a week at 5:30 is 10.9 km/h: the half is 1 h 56 min, one day of rest (S931), seven calm */
  fresh();X.calPut({date:'2027-03-07',sport:'run',kind:'race',dist:21.1,name:''});const P=plan();
  is(['2027-03-06','2027-03-07','2027-03-08'].filter(d=>P[d]),[],'the start, the day before, the day of rest');
  is(span('2027-03-02','2027-03-06').concat(span('2027-03-08','2027-03-14')).filter(d=>hard(P[d])),[],'hard work beside the start');
  is(span('2027-03-03','2027-03-06').concat(span('2027-03-08','2027-03-14')).filter(d=>P[d]&&P[d].k==='long'),[],'the longest beside the start');
  ok(Object.keys(P).some(d=>d>'2027-03-14'&&d<'2027-03-28'&&hard(P[d])),'ASSUMPTION BROKEN: no hard work after the calm days');
});
t('a half on a Wednesday: the weekend before it holds no hard run and no longest',()=>{
  /* 5 days without intervals: Friday 26 Feb to Tuesday; 4 without the longest: Saturday to Tuesday */
  fresh();X.calPut({date:'2027-03-03',sport:'run',kind:'race',dist:21.1,name:''});const P=plan();
  is(span('2027-02-26','2027-03-02').filter(d=>hard(P[d])),[],'hard work');is(span('2027-02-27','2027-03-02').filter(d=>P[d]&&P[d].k==='long'),[],'the longest');
  fresh();const Q=plan();ok(span('2027-02-22','2027-02-28').some(d=>Q[d]&&Q[d].k==='long'&&d>='2027-02-27'),'ASSUMPTION BROKEN: no longest on that weekend without the start');
});
t('a half on a Monday: the Wednesday to Sunday before it hold no hard run, though that week has no start in it',()=>{
  /* 1 March is 34 days before the marathon: on the way, so 5 days without intervals, 24 to 28 February */
  fresh();X.calPut({date:'2027-03-01',sport:'run',kind:'race',dist:21.1,name:''});const P=plan();is(span('2027-02-24','2027-02-28').filter(d=>hard(P[d])),[],'hard work');
  fresh();const Q=plan();ok(span('2027-02-24','2027-02-28').some(d=>hard(Q[d])),'ASSUMPTION BROKEN: no hard run in those days without the start');
});
t('the days just before it hold at most half an ordinary run, never under 3 km',()=>{
  fresh();X.calPut({date:'2027-03-07',sport:'run',kind:'race',dist:21.1,name:''});const P=plan(), ord=Math.max(...Object.keys(P).filter(d=>d>='2027-02-15'&&d<'2027-03-01'&&P[d].k!=='long').map(d=>P[d].km));
  span('2027-03-03','2027-03-05').filter(d=>P[d]).forEach(d=>ok(P[d].km<=Math.max(3,ord/2)+1e-9,d+' '+P[d].km+' km, an ordinary one '+ord));
  ok(span('2027-03-03','2027-03-05').some(d=>P[d]),'ASSUMPTION BROKEN: nothing to look at in those days');
});
t('the same 10 km as a workout keeps one hard run in its week, on the way none',()=>{
  const n=q=>{fresh();const x=X.calPut(Object.assign({date:'2027-02-14',sport:'run',kind:'race',dist:10,name:''},q));ok(x,'no start');const P=plan();return span('2027-02-08','2027-02-14').filter(d=>hard(P[d])).length};
  is(n({prio:'second'}),0,'on the way');is(n({prio:'train'}),1,'as a workout');
  /* a run of this level has two hard ones a week: the start is one of them */
  fresh();const P=plan();ok(span('2027-02-08','2027-02-14').filter(d=>hard(P[d])).length===2,'ASSUMPTION BROKEN: not two hard runs in an ordinary week');
});
t('a start kept from the calendar keeps how it is run; seaSet changes it with a new time; a start of no kind is on the way',()=>{
  fresh();const x=X.calPut({date:'2027-02-14',sport:'run',kind:'race',dist:10,name:'',prio:'train'});is(x.prio,'train');
  const y=X.calPut({date:'2027-02-21',sport:'run',kind:'race',dist:10,name:''});is(X.seaPrio(y,null),'second');
  const was=X.calGet(x.id).at;X.at('2026-12-15');const z=X.seaSet(x.id,'second');is(z.prio,'second');ok(z.at>was,'no new time');is(X.seaSet(x.id,'best'),null);
});
t('the season: the plan\'s own start is main, a start after it marked main is the next, with its gap',()=>{
  fresh();const p=X.stpMake(ask());ok(p,'no plan');X.calPut({date:'2027-03-07',sport:'run',kind:'race',dist:21.1,name:''});X.calPut({date:'2027-06-13',sport:'run',kind:'race',dist:42.2,name:'',prio:'main'});
  const l=X.seaList('run');is(l.map(s=>[s.x.date,s.prio,s.plan]),[['2027-03-07','second',false],['2027-04-04','main',true],['2027-06-13','main',false]]);
  is(X.seaNext('run').gap,{n:70,k:'short'});is([l[0].rest,l[0].calm],[1,7]);is([l[1].rest,l[1].calm],[2,14]);
});

t('a start put into a plan in force is asked about until the weeks are counted again or left as they are; one before the plan was made is not',()=>{
  fresh();X.calPut({date:'2027-02-14',sport:'run',kind:'race',dist:10,name:''});const p=X.stpMake(ask());ok(p,'no plan');is(X.stpAsk(p),null,'a start already there when the plan was made');
  X.at('2026-12-15');const x=X.calPut({date:'2027-03-07',sport:'run',kind:'race',dist:21.1,name:'',prio:'train'});is(X.stpAsk(X.stpOn('run')),{k:'race',id:x.id,date:'2027-03-07',km:21.1,prio:'train'});
  X.at('2026-12-16');X.prepRebuild(p.id,{});const a=X.stpAsk(X.stpOn('run'));ok(!a||a.k!=='race','left as it is, still asked: '+J(a));
});
/* ---------- across sports (rule B4 of docs/team/specs/load-rules.md: one start eases every plan) ---------- */
t('a 100 km ride on the way eases the run plan too: no run the day before, of and after; nothing hard 2 days before (the easing of a workout, not a run taper) and 2 after (a 4-hour ride, 1 and 2)',()=>{
  fresh();const Q=plan();
  ok(['2027-02-13','2027-02-14','2027-02-15'].some(d=>Q[d]),'ASSUMPTION BROKEN: no run around that Sunday without the ride');
  ok(span('2027-02-12','2027-02-16').some(d=>hard(Q[d])),'ASSUMPTION BROKEN: no hard run in those days without the ride');
  fresh();X.calPut({date:'2027-02-14',sport:'bike',kind:'race',dist:100,name:''});const P=plan();
  /* no rides behind: 25 km/h, 100 km is 4 h: 1 day off, 2 calm; before it the easing of a ride over 40 km run as a workout: 2 days */
  ['2027-02-13','2027-02-14','2027-02-15'].forEach(d=>ok(!P[d],'a run on '+d+': '+J(P[d])));
  span('2027-02-12','2027-02-16').forEach(d=>ok(!hard(P[d]),'hard on '+d+': '+J(P[d])));
});
t('the ride is read with its own sport, as it is run: seaCross gives it to the run plan, not to the bike one',()=>{
  fresh();X.calPut({date:'2027-02-14',sport:'bike',kind:'race',dist:100,name:'',prio:'train'});X.calPut({date:'2027-02-21',sport:'run',kind:'race',dist:10,name:''});
  is(X.seaCross('run','2027-04-04').map(r=>[r.date,r.sport,r.km,r.prio]),[['2027-02-14','bike',100,'train']]);
  is(X.seaCross('bike','2027-04-04').map(r=>[r.date,r.sport]),[['2027-02-21','run']]);
  is(X.seaCross('run','2027-02-14'),[],'a start on or after the plan\'s own day');
});
t('the start that leads now: inside the days around a half it is the half; outside them the plan\'s own start from its first day; nothing with neither',()=>{
  fresh();is(X.seaTheme(),null);
  const p=X.stpMake(ask());ok(p,'no plan');const h=X.calPut({date:'2027-03-07',sport:'run',kind:'race',dist:21.1,name:'Half'});
  const m=X.seaTheme();is([m.kind,m.id,m.day,m.from,m.prio],['start',String(p.race).slice(2),'2027-04-04',p.from,'main']);
  /* the half on the way: taper 5 days before (2 Mar); 1 off and 7 calm, but on 3 Mar the twelve weeks behind hold no run
     (the history ends in December), so the person reads as a first-timer: 7 x 1.5 = 10.5, 11 calm days, to 18 Mar */
  X.at('2027-03-03');const a=X.seaTheme();is([a.id,a.from,a.day,a.to,a.prio,a.sport,a.name],[h.id,'2027-03-02','2027-03-07','2027-03-18','second','run','Half']);
  X.at('2027-03-18');is(X.seaTheme().id,h.id);X.at('2027-03-19');is(X.seaTheme().id,String(p.race).slice(2));
});
t('beyond a marathon or 8 hours on the bike the ultra table answers the days after, when it is there',()=>{
  const keep=X;X=boot(NAMES,(f,s)=>/domain\/season\.js$/.test(f)?s+'\n;function ultraTail(x){return x.sport==="run"&&x.km>60?{rest:5,calm:21,back:7}:{rest:2,calm:7,back:7}}':s);
  try{fresh();is(X.seaRest('run',80,{kmh:9}),{rest:5,calm:21});is(X.seaRest('bike',250,{kmh:25}),{rest:2,calm:7});
    is(X.seaRest('run',42.2,{kmh:12}),{rest:2,calm:14},'a marathon stays this table\'s');is(X.seaRest('bike',175,{kmh:25}),{rest:2,calm:7},'7 hours stays this table\'s')}
  finally{X=keep}
});
t('a triathlon is one start: its legs on one date are read through multiRace by its hours, the run plan keeps no 10 km of its own there',()=>{
  /* multiRace stands in as PR 792 describes it: {id, date, name, legs, sports, km, dur in minutes} */
  const keep=X;X=boot(NAMES,(f,s)=>/domain\/season\.js$/.test(f)?s+'\n;function multiRace(x){return{id:x.multi.id,date:x.date,name:"Tri",legs:3,sports:["swim","bike","run"],km:113,dur:330}}':s);
  try{
    fresh();/* calEntry keeps multi once PR 792 lands; until then it is written on the stored entry the way that PR stores it */
    const leg=(sport,dist)=>{const x=X.calPut({date:'2027-02-14',sport:sport,kind:'race',dist:dist,name:''});X.ST.cal[x.id].multi={id:'t1',kind:'tri',dist:'half'}};
    leg('swim',1.9);leg('bike',90);leg('run',21.1);
    /* one entry, as a whole: 5.5 h, a ride's row up to 6 h: 1 day off, 5 calm; as the run plan's cross start */
    is(X.seaCross('run','2027-04-04').map(r=>[r.sport,r.km,r.hours]),[['multi',113,5.5]]);
    is(X.seaRest('multi',113,{hours:5.5}),{rest:1,calm:5});
    const P=plan();['2027-02-13','2027-02-14','2027-02-15'].forEach(d=>ok(!P[d],'a run on '+d+': '+J(P[d])));
    span('2027-02-15','2027-02-19').forEach(d=>ok(!hard(P[d]),'hard on '+d+': '+J(P[d])));
  }finally{X=keep}
});
/* ---------- the defects put back ---------- */
const without=(name,from,to,f)=>t('put back: '+name+' is caught',()=>{
  const keep=X;let hit=0;X=boot(NAMES,(file,src)=>{if(src.indexOf(from)<0)return src;hit++;return src.replace(from,to)});
  try{ok(hit===1,'ASSUMPTION BROKEN: the line is in '+hit+' files');let red=null;try{const f0=L.find(l=>l[0].indexOf(f)===0);f0[1]()}catch(e){red=e}ok(red&&!/ASSUMPTION/.test(red.message),'it still passes: '+(red&&red.message))}
  finally{X=keep}});
without('calm days after a start not looked at','put(addDays(r.date,i),\'noHard\');','0;','a half on the way');
without('the taper days before it not looked at','for(let i=1;i<=Math.max(P.int,P.tempo);i++)','for(let i=1;i<=0;i++)','a half on a Monday');
without('no longest before it not looked at','for(let i=1;i<=P.long;i++)','for(let i=1;i<=0;i++)','a half on a Wednesday');
without('the days before it not halved','if(kms[d]>0&&mk(addDays(from,d)).half)','if(0)','the days just before');
without('a start as a workout taking no hard run','nh=other&&oth===\'train\'?Math.max(0,nh0-1):nh0;','nh=other?0:nh0;','the same 10 km');
without('a start put into the plan not asked about','x.at>dec).sort(','false).sort(','a start put into a plan');
without('a start of another sport not looked at','ways.concat(o.cross||[])','ways','a 100 km ride');
without('the leading start taken from outside its days','s.from<=T&&s.to>=T','false','the start that leads');
without('a start too close kept on the way','return n<(big?SEA_NEAR.BIG:SEA_NEAR.SMALL)?','return false?','a start on the way too close');

(async()=>{for(const [n,f] of L){try{await f();pass++;console.log('  ok  '+n)}catch(e){fail++;console.log('  FAIL '+n+'\n      '+e.message)}}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0)})();
