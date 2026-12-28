/* OVERHUMAN — what a gym costs: a year of the membership and one visit (domain/gym-cost.js).

   Vanshvab, 28 Dec: «що я плачу щомісяця … загальні витрати». Every expected figure below is worked out by hand:
     a year is the month × 12: 450 × 12 = 5 400;
     one visit is the month × the months the visits cover ÷ the visits, the months running from the first visit of the
     last 365 days to today, a month being 365/12 = 30.4167 days, at least 1 and at most 12.

     node test/gym-cost.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const ctx={console};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT,'public/js/domain/gym-cost.js'),'utf8'),ctx,{filename:'gym-cost.js'});
vm.runInContext('globalThis.G={gymCost,gymDaysLeft}',ctx);
const G=ctx.G, s=(date,gym)=>gym===undefined?{date}:{date,gym};
const T='2026-12-28';

t('no price, a zero, a word or a negative price: nothing is worked out',()=>{
  for(const p of [undefined,'',0,-450,'abc',NaN,Infinity])is(G.gymCost(p,[],'main',T),null,String(p));
});
t('450 a month is 5 400 a year, and with no workout here there is no price per visit',()=>{
  is(G.gymCost(450,[],'main',T),{year:5400,visits:0,months:0,perVisit:null});
});
t('96 workouts over the year: from 1 Jan, 362 days = 11.9 months, 450 × 11.9 ÷ 96 = 55.8, so 56 a visit',()=>{
  /* one every 3.76 days, the first on 2026-01-01 */
  const S=[];for(let i=0;i<96;i++){const d=new Date(Date.UTC(2026,0,1)+Math.floor(i*3.76)*864e5);S.push(s(d.toISOString().slice(0,10),'work'))}
  is(G.gymCost(450,S,'work',T),{year:5400,visits:96,months:11.9,perVisit:56});
});
t('joined six weeks ago: 10 workouts from 16 Nov, 43 days = 1.4137 months, 450 × 1.4137 ÷ 10 = 63.6, so 64',()=>{
  const S=['2026-11-16','2026-11-19','2026-11-23','2026-11-26','2026-11-30','2026-12-03','2026-12-07','2026-12-10','2026-12-14','2026-12-17'].map(d=>s(d,'work'));
  is(G.gymCost(450,S,'work',T),{year:5400,visits:10,months:1.4,perVisit:64});
});
t('a first visit last week still counts a whole month: 300 × 1 ÷ 2 = 150',()=>{
  is(G.gymCost(300,[s('2026-12-21','g'),s('2026-12-27','g')],'g',T).perVisit,150);
});
t('only this gym: another gym, a day after today and a day more than 365 days back do not count',()=>{
  const S=[s('2026-12-01','g'),s('2026-12-01','other'),s('2026-12-29','g'),s('2025-12-28','g'),s('2025-12-29','g')];
  /* in: 2026-12-01 and 2025-12-29 (364 days back); out: other gym, tomorrow, 2025-12-28 (365 days back) */
  const c=G.gymCost(400,S,'g',T);is(c.visits,2);is(c.months,12);is(c.perVisit,2400);
});
t('workouts from before gyms had a mark belong to the first gym, «main», and to no other',()=>{
  const S=[s('2026-12-01'),s('2026-12-10')];
  is(G.gymCost(500,S,'main',T).visits,2);is(G.gymCost(500,S,'work',T).visits,0);
});
t('a price typed with a fraction: 449.5 × 12 = 5 394',()=>is(G.gymCost(449.5,[],'main',T).year,5394));
t('days left: 0 on the day, 5 five days before, -3 three days after, across a year and a month',()=>{
  is(G.gymDaysLeft('2026-12-28',T),0);is(G.gymDaysLeft('2027-01-02',T),5);is(G.gymDaysLeft('2026-12-25',T),-3);
  is(G.gymDaysLeft('2027-03-31','2027-03-01'),30);is(G.gymDaysLeft('',T),null);is(G.gymDaysLeft('31.03.2027',T),null);
});
t('the summer-time change does not cut a day: 2027-03-28 to 2027-04-01 is 4',()=>is(G.gymDaysLeft('2027-04-01','2027-03-28'),4));
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
