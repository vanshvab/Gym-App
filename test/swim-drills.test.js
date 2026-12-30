/* OVERHUMAN — technique drills and the pool kit in a swim plan (domain/swim-drills.js; Ivan, 29 Dec: «Роби все одночасно», of
   the swim drills with the kickboard, pull buoy, fins and paddles). Every expected figure is worked out by hand beside its
   test from S595: warm-up 20 %, cool-down 10 % (100–200 m), drills 12 % in 50 m, a kick 8 % in 50 m, a pull 12 % in 100 m,
   all rounded to whole pieces; a drill or kick takes 1.4 times the easy time.
     node test/swim-drills.test.js */
const boot=require('./start-plan-boot.js');
const NAMES='blank,save,addDays,calAll,calPlan,prepGet,stpMake,stfC25k,swdEasy,swdHard,swfWeeks,swdFirst,swdGear,swdShown,swdKit,swdKitSet,swdIn,gwCardio,gwFitSteps,prepSteps,SWD,SWD_TURN';
const T='2026-12-14';      // a Monday
const X=boot(NAMES);
let pass=0,fail=0;
const L=[],t=(n,f)=>L.push([n,f]);
const J=x=>JSON.stringify(x);
const is=(a,b,m)=>{if(J(a)!==J(b))throw new Error((m||'')+' got '+J(a)+' want '+J(b))};
const ok=(c,m)=>{if(!c)throw new Error(m||'not so')};
const day=(n,from)=>{const x=new Date((from||T)+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
/* the same swimmer as test/start-swim.test.js: 1.2, 1.5 and 2 km a week for twelve weeks, 22 minutes a kilometre */
function swims(){
  for(let w=0;w<12;w++)[[1,1.2],[3,1.5],[6,2]].forEach(([d,km],i)=>X.ST.activities.push({id:'s'+w+'-'+i,type:'swim',date:day(-7*(w+1)+d),dist:km,dur:km*22,source:'garmin'}));
  X.ST.activities.sort((a,b)=>a.date<b.date?1:-1);
}
const css=v=>{X.ST.thr={c:{id:'c',kind:'css',sport:'swim',v:v,from:'2026-01-01',at:1,src:'typed',off:false}}};
const flat=st=>[].concat(...st.map(x=>Array.isArray(x[1])?Array.from({length:x[0]},()=>x[1]).flat():[x]));
const metres=st=>flat(st).filter(x=>x[4]==='m').reduce((a,x)=>a+x[1],0);
const plan=(km,weeks)=>X.stpMake({sport:'swim',km:km,date:day(7*weeks),days:[1,3,6],size:'easy',pain:false,name:''});
const drills=st=>(st||[]).filter(x=>Array.isArray(x[1])&&x[1][0][5]).map(x=>x[1][0][5].dr);
const kit=l=>{X.ST.profile.swim={eq:l}};

/* ---------- one swim ---------- */
/* 1400 m at 80–88 % of 1.0 m/s in 28 min (1400 / 0.84 / 60 = 27.8): warm-up 20 % = 280 -> 300; cool-down 10 % = 140 -> 150;
   drills 12 % = 168 -> 3 × 50 = 150; a pull 12 % = 168 -> 2 × 100 = 200; the swim 1400 - 300 - 150 - 150 - 200 = 600.
   Minutes: the speed 1400 / (28 × 60) = 0.833 m/s; the drills take 150 / 0.833 × 0.4 = 72 s more, the rests 3 × 15 + 2 × 20 =
   85 s: 28 + 157 / 60 = 30.6 -> 31. */
t('an easy swim of 1.4 km: warm-up, three drill pieces of 50 m, two pulls of 100 m, 600 m easy and the cool-down',()=>{
  X.fresh(T);
  const s=X.swdEasy({k:'easy',km:1.4,min:28,st:[['work',1400,80,88,'m']]},'catchup','pull');
  is(s.st,[['warm',300,80,88,'m'],[3,[['work',50,null,null,'m',{dr:'catchup',half:1}],['rest',15]]],[2,[['work',100,null,null,'m',{dr:'pull'}],['rest',20]]],['work',600,80,88,'m'],['cool',150,80,88,'m']]);
  is([metres(s.st),s.min],[1400,31]);
});
/* a kick of 8 % = 112 -> 2 × 50 = 100, the swim 1400 - 300 - 150 - 150 - 100 = 700, and the kick is slow: (150 + 100) / 0.833 × 0.4 = 120 s, rests 45 + 40: 28 + 205 / 60 = 31.4 -> 31 */
t('the same swim with a kick: two pieces of 50 m with 20 s, and the kick counted slow like the drills',()=>{
  X.fresh(T);const s=X.swdEasy({k:'easy',km:1.4,min:28,st:[['work',1400,80,88,'m']]},'side','kick');
  is(s.st[2],[2,[['work',50,null,null,'m',{dr:'kick'}],['rest',20]]]);is(s.st[3],['work',700,80,88,'m']);is(s.min,31);
});
/* 600 m: warm-up 120 -> 100 (the least), cool-down 60 -> 100, drills 72 -> 1, at least 2 = 100; a pull 72 -> 1 × 100: the swim
   would be 600 - 100 - 100 - 100 - 100 = 200, just enough. 500 m: 100 with the pull, too little, so 200 without it.
   400 m: 400 - 100 - 100 - 100 = 100 even without the pull: as it was. */
t('a short swim keeps what fits: at 600 m all of it, at 500 m no pull, at 400 m nothing is added',()=>{
  X.fresh(T);is(X.swdEasy({k:'easy',km:.6,min:12,st:null},'side','pull').st,[['warm',100,null,null,'m'],[2,[['work',50,null,null,'m',{dr:'side',half:1}],['rest',15]]],[1,[['work',100,null,null,'m',{dr:'pull'}],['rest',20]]],['work',200,null,null,'m'],['cool',100,null,null,'m']]);
  is(drills(X.swdEasy({k:'easy',km:.5,min:10,st:null},'side','pull').st),['side']);
  is(X.swdEasy({k:'easy',km:.4,min:8,st:null},'side','pull').st,null);
});
/* a hard swim of 1400 m: 7 % = 98 -> 2 × 50, out of the 500 m warm-up */
t('a hard swim takes two drill pieces out of its warm-up and keeps the main set and the metres',()=>{
  X.fresh(T);const set=[5,[['work',100,95,100,'m'],['rest',20]]];
  const s=X.swdHard({k:'tempo',km:1.4,min:30,st:[['warm',500,80,88,'m'],set,['cool',400,80,88,'m']]},'s616');
  is(s.st,[['warm',400,80,88,'m'],[2,[['work',50,null,null,'m',{dr:'s616',half:1}],['rest',15]]],set,['cool',400,80,88,'m']]);is(metres(s.st),1400);
});

/* ---------- the plan ---------- */
t('in a plan every easy and hard swim has one drill set right after its warm-up; a long swim stays one swim; the metres add up',()=>{
  X.fresh(T);swims();css(1);const p=plan(1.9,12);ok(p,'ASSUMPTION BROKEN: no plan');let n=0;
  p.weeks.forEach(w=>w.slots.forEach(s=>{
    is(metres(s.st),Math.round(s.km*1000),'metres of '+s.k);
    if(s.f==='test')return;                       // 400 and 200 m: its warm-up has no drill (test/swim-free.test.js)
    if(s.k==='long'){is(drills(s.st),[]);return}
    const d=drills(s.st);ok(d.length>=1&&d.length<=2,s.k+' '+J(d));ok(s.st[0][0]==='warm'&&Array.isArray(s.st[1][1])&&s.st[1][1][0][5].half,'the drill comes second');
    ok(d.slice(1).every(k=>k==='kick'||k==='pull'),'only a kick or a pull after the drill');n++;
  }));
  ok(n>20,'swims with drills '+n);
});
/* since 30 Dec a pull may close the hard swim of a week whose one easy swim has the kick (Ivan, of the picture plavannia) */
t('a week has at most one kick and one pull, the kick only in easy swims; with one easy swim a week they take turns',()=>{
  X.fresh(T);swims();css(1);const p=plan(1.9,12);
  p.weeks.forEach(w=>{const all=[].concat(...w.slots.map(s=>drills(s.st).map(k=>[s.k,k])));
    ['kick','pull'].forEach(k=>ok(all.filter(x=>x[1]===k).length<=1,'week '+w.w+' '+k));all.filter(x=>x[1]==='kick').forEach(x=>is(x[0],'easy'))});
  const one=[{w:1,slots:[{k:'easy',sp:'swim',km:1.4,min:28,st:null}]},{w:2,slots:[{k:'easy',sp:'swim',km:1.4,min:28,st:null}]}];
  X.swfWeeks(one,{level:'mid'});is(one.map(w=>drills(w.slots[0].st)[1]),['pull','kick']);
});
t('sighting is drilled in every second hard swim of the last six weeks, and never before',()=>{
  X.fresh(T);swims();css(1);const p=plan(1.9,12), N=p.weeks.length;
  p.weeks.forEach((w,i)=>{const h=w.slots.filter(s=>s.k==='tempo'||s.k==='int');
    h.forEach((s,j)=>{const d=drills(s.st)[0];if(d==null)return;if(N-i<=6&&j%2===0)is(d,'sight','week '+w.w);else ok(d!=='sight','sighting in week '+w.w)})});
});
t('a new swimmer\'s plan has no front scull and no fists; the turn of the others is kept',()=>{
  const W=[1,2,3,4,5,6,7].map(w=>({w:w,slots:[{k:'easy',sp:'swim',km:1.4,min:28,st:null},{k:'easy',sp:'swim',km:1.4,min:28,st:null}]}));
  X.swfWeeks(W,{level:'new'});const all=[].concat(...W.map(w=>w.slots.map(s=>drills(s.st)[0])));
  ok(all.indexOf('scull')<0&&all.indexOf('fist')<0,J(all));is(new Set(all).size,5);
});

/* ---------- the swim from nothing ---------- */
/* week 1: 2 × 25 m of breathing out before 8 × 25; the second session of week 1 kicks on the side; week 5 (5 × 100): 100 m
   easy, then 4 × 25 of 6-1-6 (first of week 5), 700 m in all */
t('from nothing: every session starts with lengths of one drill, in the order breathing, balance, rotation, timing',()=>{
  X.fresh(T);const W=X.stfC25k(T,[1,3,5],1,'swim');
  is(W[0].slots.map(s=>drills(s.st)[0]),['bbb','side','bbb']);
  is(W[4].slots[0].st,[['warm',100,null,null,'m'],[4,[['work',25,null,null,'m',{dr:'s616'}],['rest',20]]],[5,[['work',100,null,null,'m'],['rest',40]]]]);
  is(Math.round(W[4].slots[0].km*1000),700);
  is(W.map(w=>w.slots[0].st.find(x=>Array.isArray(x[1])&&x[1][0][5])[1][0][5].dr),['bbb','bbb','side','side','s616','catchup','catchup','onearm','finger','finger']);
});

/* ---------- the kit ---------- */
t('nothing ticked: a kick is kicked on the side, a pull is an easy swim, no fins; ticked, each is used where it belongs',()=>{
  X.fresh(T);kit([]);
  is([X.swdShown({dr:'kick'}),X.swdShown({dr:'pull'}),J(X.swdGear({dr:'side'},null))],['kickSide',null,'[]']);
  kit(['board','buoy','fins','paddles']);const mid={level:'mid',pain:false};
  is([X.swdGear({dr:'kick'},mid),X.swdGear({dr:'pull'},mid),X.swdGear({dr:'side'},mid),X.swdGear({dr:'catchup'},mid)],[['board'],['buoy','paddles'],['fins'],[]]);
  is(X.swdGear({dr:'pull'},{level:'new',pain:false}),['buoy'],'no paddles in a first plan');
  is(X.swdGear({dr:'pull'},{level:'mid',pain:true}),['buoy'],'no paddles after pain');
  is(X.swdGear({dr:'pull'},null),['buoy'],'no paddles in a swim of no plan');
  is(X.swdGear({k:'work'},mid),null,'a swim that is no drill');
});
t('the kit is one answer in the order of the list, a tick taken off and put back',()=>{
  X.fresh(T);X.swdKitSet('fins',true);X.swdKitSet('board',true);is(X.swdKit(),['board','fins']);
  X.swdKitSet('board',false);is(X.ST.profile.swim.eq,['fins']);ok(!X.swdKitSet('snorkel',true),'not on the list');
});

/* ---------- the calendar and the watch ---------- */
/* by feel: the plan's 31 minutes, and the load of an easy swim of zone 2 (78–87 % of the swim threshold: 0.825³ × 100 =
   56.15 an hour), 31 / 60 × 56.15 = 29.0 — what a swim with no steps counted */
t('a swim by feel with drills has the plan\'s minutes on the calendar and the load of an easy swim',()=>{
  X.fresh(T);const steps=X.prepSteps([['warm',300,null,null,'m'],[3,[['work',50,null,null,'m',{dr:'catchup',half:1}],['rest',15]]],['work',800,null,null,'m'],['cool',150,null,null,'m']],null,'x');
  ok(X.swdIn(steps),'ASSUMPTION BROKEN: no drill');
  const q=X.calPlan({id:'x1',src:'stw',sport:'swim',kind:'easy',date:T,dur:31,steps:steps,at:1});is([q.min,Math.round(q.load*10)/10,q.dist],[31,29,1.4]);
});
/* FIT: target type 11 is the stroke, 4 a drill and 0 freestyle; kit 2 a kickboard, 4 a pull buoy, 1 fins (@garmin/fitsdk profile) */
t('on the watch a drill is the stroke "drill" with its fins, a kick a drill with the board, a pull freestyle with the buoy',()=>{
  X.fresh(T);kit(['board','buoy','fins','paddles']);
  const steps=X.prepSteps([['warm',300,null,null,'m'],[2,[['work',50,null,null,'m',{dr:'side',half:1}],['rest',15]]],[2,[['work',50,null,null,'m',{dr:'kick'}],['rest',20]]],[2,[['work',100,null,null,'m',{dr:'pull'}],['rest',20]]],['cool',100,null,null,'m']],null,'y');
  const g=X.gwCardio({name:'s',sport:'swim',steps:steps},T), f=X.gwFitSteps(g.model).filter(x=>x.durationType===1);
  is(f.map(x=>[x.durationValue/100,x.targetType,x.targetValue,x.equipment]),[[300,2,undefined,undefined],[50,11,4,1],[50,11,4,2],[100,11,0,4],[100,2,undefined,undefined]]);
  kit([]);const e=X.gwFitSteps(X.gwCardio({name:'s',sport:'swim',steps:steps},T).model).filter(x=>x.durationType===1);
  is(e.map(x=>[x.targetType,x.targetValue,x.equipment]),[[2,undefined,undefined],[11,4,undefined],[11,4,undefined],[2,undefined,undefined],[2,undefined,undefined]],'no kit: the pull is a plain swim');
});

(async function(){
  for(const [n,f] of L){try{f();pass++;console.log('PASS',n)}catch(e){fail++;console.log('FAIL',n+': '+e.message)}}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
