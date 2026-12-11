/* OVERHUMAN — "how steady the habit is" counts a day as taken when every dose
   of it was taken (claude/qa/algo-audit-nutrition.md, N9).

   What was wrong: suppPattern counted a day as taken only when its log entry
   was `true`. An item taken several times a day stores a COUNT of the doses
   taken (suppMark), so ten days of both doses taken read as 0 % taken.

   There is no real supplement log among the fixtures (test/fixtures/real has
   none); the items are the app's own: a catalogue item (creatine, one dose)
   and an own item as the custom form saves it (suppSaveCustom), twice a day.
   Expected by hand: 10 days fully taken → 10 of 10 = 100 %; 6 full days,
   2 with one dose of two, 2 with none → 6 of 10 = 60 %.

     node test/supp-adherence.test.js                                         */
const {boot}=require('./real-nutrition.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const DAY='2026-12-11';
function twice(){
  const A=boot(DAY+'T15:30:00');
  const d=A.suppSaveCustom({n:'Fish oil',amount:1,unit:'caps',form:'capsule',sched:{kind:'daily'},times:['08:00','20:00']});
  return{A,id:d.id};
}
t('two doses a day, both taken on 10 days: 100 % (it read 0 %)',()=>{
  const {A,id}=twice();
  for(let i=1;i<=10;i++){const d=A.addDays(DAY,-i);A.suppMark(id,d,true);A.suppMark(id,d,true)}
  const p=A.suppPattern(id);
  is([p.marked,p.yes,p.no,p.adherence],[10,10,0,100]);
});
t('two doses a day: 6 days both, 2 days one, 2 days none: 60 %',()=>{
  const {A,id}=twice();
  for(let i=1;i<=10;i++){const d=A.addDays(DAY,-i);
    if(i<=6){A.suppMark(id,d,true);A.suppMark(id,d,true)}
    else if(i<=8)A.suppMark(id,d,true);
    else{A.suppMark(id,d,true);A.suppMark(id,d,false)}}   // ticked and taken back: a day answered "none"
  const p=A.suppPattern(id);
  is([p.marked,p.yes,p.no,p.adherence],[10,6,4,60]);
});
t('one dose a day (creatine): true and false as before',()=>{
  const A=boot(DAY+'T15:30:00');A.suppAdd('creatine');
  for(let i=1;i<=10;i++)A.suppMark('creatine',A.addDays(DAY,-i),i<=7);
  const p=A.suppPattern('creatine');
  is([p.marked,p.yes,p.no,p.adherence],[10,7,3,70]);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
