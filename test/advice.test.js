/* OVERHUMAN — advice in one place (domain/advice.js, the lamp)

   By the rule, not by what the code returns:
   - a long run tomorrow with a Lower / Upper program running is something for today, and the lamp is lit; an easy run
     tomorrow is not, and a person with no gym program has no leg day to move, so nothing is said to them;
   - every note the coach can give belongs to exactly one area of the page: the codes are read off domain/coach.js
     itself, so a new note with no area is a red test, not a note nobody ever sees.

     node test/advice.test.js                                                                                        */
const fs=require('fs'),path=require('path');
const boot=require('./start-plan-boot.js');
const NAMES='blank,save,addDays,today,calPut,newMeso,activateMeso,adviceNow,adviceAreas,adviceLit,ADVICE_AREAS,WKO_ON';
const T='2026-12-14';                                      // a Monday
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('  ok  '+n)}catch(e){fail++;console.log('FAIL  '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),(m||'')+' got '+JSON.stringify(a)+', expected '+JSON.stringify(b));
function set(Y,put,gym){
  Y.fresh(T);const S=Y.ST;S.profile.sex='m';S.profile.height=178;S.profile.bw=[{date:Y.addDays(T,-1),kg:80}];
  if(gym){const mk=(name,ids)=>({name,slots:ids.map(exId=>({exId,sets:4,repLow:6,repHigh:10}))});
    const m=Y.newMeso({name:'LU',weeks:5,start:T,goal:'maintain',startRIR:3,endRIR:0,kind:'rp',days:[mk('Lower',['s_back_squat','s_romanian_deadlift']),mk('Upper',['s_bench_press','s_barbell_row'])]});
    S.mesos=[m];Y.activateMeso(m)}
  if(put)ok(Y.calPut(put),'ASSUMPTION BROKEN: the entry was not taken');Y.save();
}
function now(Y){
  const D=n=>Y.addDays(T,n);
  ok(Y.WKO_ON.ahead,'ASSUMPTION BROKEN: the gym\'s look ahead is off');
  set(Y,null,1);eq([Y.adviceNow(),Y.adviceLit()],[[],false],'nothing ahead:');
  set(Y,{date:D(1),sport:'run',kind:'long',dur:100,name:''},1);
  eq([Y.adviceNow(),Y.adviceLit()],[[{code:'ahead',kind:'long',sport:'run',date:D(1)}],true],'a long run tomorrow:');
  set(Y,{date:D(1),sport:'run',kind:'easy',dur:40,name:''},1);eq(Y.adviceNow(),[],'an easy run tomorrow:');
  set(Y,{date:D(1),sport:'run',kind:'long',dur:100,name:''},0);eq(Y.adviceNow(),[],'a long run tomorrow, no gym program:');
}
const X=boot(NAMES);
t('a long run tomorrow is said today and lights the lamp; an easy run, or no gym program, says nothing',()=>now(X));
t('…proved: when the page does not read the gym\'s look ahead, the long run tomorrow is not said',()=>{
  let hit=0;const Z=boot(NAMES,(fn,src)=>{if(fn.indexOf('advice.js')<0)return src;const out=src.split("if(A)out.push").join("if(0)out.push");if(out!==src)hit++;return out});
  ok(hit===1,'the defect was not put back');let threw=false;try{now(Z)}catch(e){threw=true}ok(threw,'the check still passes: it proves nothing')});
t('every note the coach can give has exactly one area on the page',()=>{
  const src=fs.readFileSync(path.join(__dirname,'..','public','js','domain','coach.js'),'utf8');
  const codes=[...new Set([...src.matchAll(/code:'([a-zA-Z0-9]+)'/g)].map(m=>m[1]))];
  ok(codes.length>=30,'ASSUMPTION BROKEN: the coach\'s codes were not found: '+codes.length);
  const all=[].concat(...Object.keys(X.ADVICE_AREAS).map(k=>X.ADVICE_AREAS[k]));
  eq(codes.filter(c=>all.filter(a=>a===c).length!==1),[],'notes with no area or with two:');
  eq(all.filter(a=>codes.indexOf(a)<0),[],'areas hold a note the coach no longer gives:');
});
t('with nothing logged the areas hold only the coach\'s first note, and the lamp is not lit',()=>{
  set(X,null,0);const A=X.adviceAreas();
  eq(A.map(a=>[a.id,a.notes.map(n=>n.code)]),[['strength',[]],['muscle',['nodata']],['food',[]]],'areas:');eq(X.adviceLit(),false,'lit:');
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
