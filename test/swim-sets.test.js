/* OVERHUMAN — the key swim of a week in the swimming programs (domain/swim-sets.js, S1130, S1131). Every expected figure is worked
   out by hand beside its test.
     node test/swim-sets.test.js */
const boot=require('./start-plan-boot.js');
const X=boot('blank,swtSet,swtSlot,swtTest,thrCss');X.fresh('2026-12-14');
let pass=0,fail=0;
const t=(n,f)=>{try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}};
const J=JSON.stringify, is=(a,b,m)=>{if(J(a)!==J(b))throw new Error((m||'')+' got '+J(a)+' want '+J(b))}, ok=(c,m)=>{if(!c)throw new Error(m||'not so')};
const flat=st=>[].concat(...st.map(x=>Array.isArray(x[1])?[].concat(...Array.from({length:x[0]},()=>x[1])):[x])), metres=st=>flat(st).filter(x=>x[4]==='m').reduce((a,x)=>a+x[1],0);
const C=100/105;      // 1:45 for 100 m

/* 400 m in 6:32 and 200 m in 3:08 leave 3:24 for the other 200 m: 1:42 for 100 m */
t('the test gives the pace: 6:32 and 3:08 are 1:42 for 100 m',()=>is(Math.round(100/X.thrCss(392,188)*10)/10,102));

/* 60 % of 2000 m is 1200 m; the lighter weeks are not counted, so the full ones go on from where they stopped */
t('2 km a swim: the pieces grow in number, then in length; a lighter week has six hundreds',()=>{
  is([0,1,2,3,4,5,6].map(i=>{const x=X.swtSet('fast',i,2000,C);return x.n+'x'+x.m}),['8x100','10x100','6x200','12x100','6x200','3x400','12x100']);const l=X.swtSet('fast',3,2000,C,true);is([l.n,l.m],[6,100]);
  is([0,1,2].map(i=>{const x=X.swtSet('hold',i,2000,C);return x.n+'x'+x.m}),['10x100','6x200','10x100']);
});
/* 105 s + 4 and + 6 s are 109 and 111 s: 96.3 % and 94.6 % of the speed */
t('hundreds at the threshold, longer pieces four to six seconds slower',()=>{
  is(X.swtSet('fast',1,2000,C),{n:10,m:100,rest:15,a:[98,102]});is(X.swtSet('fast',2,2000,C),{n:6,m:200,rest:20,a:[95,96]});
});
/* 60 % of 1000 m is 600 m: one piece of 400 m is too few, three of 200 m are enough; of 500 m it is 300 m, under four hundreds */
t('a short swim takes shorter pieces, a very short one none',()=>{
  const x=X.swtSet('fast',5,1000,C);is([x.n,x.m],[3,200]);is(X.swtSet('fast',5,500,C),null);
});
t('a set never takes more than 60 % of the swim or the metres a week allows it',()=>{
  for(let M=300;M<=5000;M+=100)for(let i=0;i<8;i++)for(const cap of [0,700]){const x=X.swtSet('fast',i,M,C,i===3,cap);if(x)ok(x.n*x.m<=M*.6+1e-6&&(!cap||x.n*x.m<=cap),i+' '+M+' '+J(x))}
});
/* 2000 m: 1000 m of hundreds take 1050 s and 150 s at the wall; the other 1000 m at 84 % of 1:45 take 125 s for 100 m = 1250 s.
   2450 s are 40.8 min. 60 % of 1000 easy metres go before. */
t('ten hundreds in a swim of 2 km: the metres stay, the minutes are counted',()=>{
  const s=X.swtSlot({sp:'swim',k:'tempo',km:2,min:40},X.swtSet('fast',1,2000,C),C);
  is(s.st,[['warm',600,80,88,'m'],[10,[['work',100,98,102,'m'],['rest',15]]],['cool',400,80,88,'m']]);is([s.km,s.hard,s.min],[2,1050,41]);is(metres(s.st),2000);
});
t('with no threshold the pieces have no target',()=>{
  const s=X.swtSlot({sp:'swim',k:'tempo',km:2,min:44},X.swtSet('fast',2,2000,0),0);ok(flat(s.st).every(x=>x[2]==null));is(metres(s.st),2000);
});
/* 400 + 4 × 50 + 400 + 200 are 1200 m, a swim of 2 km leaves 800 m easy; 1 km grows to 1.3 km with 100 m easy */
t('the test is 400 m, six minutes, 200 m, neither with a target; a short swim grows to hold it',()=>{
  const a=X.swtTest({sp:'swim',k:'easy',km:2,min:42},C), b=X.swtTest({sp:'swim',k:'easy',km:1,min:21},C);
  is(a.st.slice(2,5),[['work',400,null,null,'m'],['rest',360],['work',200,null,null,'m']]);is([a.km,metres(a.st),b.km,metres(b.st)],[2,2000,1.3,1300]);
});
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
