/* OVERHUMAN — the days and the minutes a person really has
   Ivan, 22 Dec: «чи я можу обрати кількість днів, якщо я хочу ходити там 5 днів на тиждень, але займатися full body».
   Full body on five days became upper / lower / push / pull / legs; and in a week cut to 45–75 minutes the same small
   muscles stayed under their maintenance volume every week.

   What is held here, over the whole program library, counted here and not by the code under test:
     - full body on 4 and 5 days is full body each day, with the movements and weekly sets of the written week, and no
       muscle's heavy multi-joint work on two days in a row;
     - a week fitted to the minutes never leaves a muscle with fewer sets than the plain cut, never passes the budget,
       never goes above what was written, and pairs only what may be paired;
     - from four days of 75 minutes no muscle of the gym programs is under its maintenance.

     node test/training-days.test.js                                         */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/session-time.js'];
const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,Map,RegExp,parseFloat,parseInt,isNaN,render(){},toast(){},sheet(){},closeSheet(){},$:()=>null,tr:s=>s,esc:String,t:k=>k,
  localStorage:{getItem:()=>null,setItem(){},removeItem(){}},LOC:()=>'uk-UA'};
vm.createContext(ctx);
vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+
  '\n;load();globalThis.A={exById,MUS,REGION,musZone,programDays,programFit,fitDaysToTime};',ctx);
const A=ctx.A;
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const GYM=['fb3','ul4','bro5','ppl6'], ALL=GYM.concat(['db4','bw3','yard3','yard4']), DAYS=[2,3,4,5,6], MINS=[45,60,75,90];
const ex=s=>A.exById(s.exId), zones=a=>[...new Set((a||[]).map(A.musZone))], comp=s=>ex(s).t==='compound';
const byMove=D=>{const o={};D.forEach(d=>d.slots.forEach(s=>o[s.exId]=(o[s.exId]||0)+s.sets));return Object.keys(o).sort().map(k=>[k,o[k]])};
const direct=D=>{const o={};D.forEach(d=>d.slots.forEach(s=>zones(ex(s).pri).forEach(k=>o[k]=(o[k]||0)+s.sets)));return o};
/* a set for an assisting muscle is half a set (S20) */
const week=D=>{const o=direct(D);D.forEach(d=>d.slots.forEach(s=>{const p=zones(ex(s).pri);zones(ex(s).sec).filter(k=>!p.includes(k)).forEach(k=>o[k]=(o[k]||0)+s.sets/2)}));return o};
/* the eight muscles RP gives a maintenance and a minimum for that is not zero */
const EIGHT=['chest','back','sdelt','biceps','triceps','quads','hams','calves'];
const short=D=>{const w=week(D);return EIGHT.filter(k=>(w[k]||0)<A.MUS[k].mv)};

[4,5].forEach(n=>{
  const W=A.programDays('fb3',null,3), D=A.programDays('fb3',null,n);
  t('full body on '+n+' days: '+n+' days, each with work for push, pull and legs',()=>{
    is(D.length,n);D.forEach(d=>{const r=new Set();d.slots.forEach(s=>zones(ex(s).pri).forEach(k=>r.add(A.REGION[k])));
      ['push','pull','legs'].forEach(x=>ok(r.has(x),d.name+' has nothing for '+x))})});
  t('full body on '+n+' days: the same movements and the same weekly sets as on three',()=>is(byMove(D),byMove(W)));
  t('full body on '+n+' days: no muscle has heavy multi-joint work on two days in a row',()=>{
    const heavy=D.map(d=>new Set([].concat(...d.slots.filter(s=>comp(s)&&s.repLow<12).map(s=>zones(ex(s).pri)))));
    heavy.forEach((h,i)=>{if(i)[...h].forEach(k=>ok(!heavy[i-1].has(k),k+' is heavy on days '+i+' and '+(i+1)))});
    ok(heavy.filter(h=>h.has('back')).length>=2&&heavy.filter(h=>h.has('quads')).length>=2,'back and quads keep two heavy days');
  });
  t('full body on '+n+' days: the legs and the back get multi-joint work on both kinds of day, the added one light on a machine',()=>{
    ['back','quads'].forEach(k=>{const on=D.map((d,i)=>d.slots.some(s=>comp(s)&&zones(ex(s).pri).includes(k))?i%2:-1);ok(on.includes(0)&&on.includes(1),k)});
    const light=[].concat(...D.map(d=>d.slots.filter(s=>comp(s)&&s.repLow>=12)));
    is(light.length,2);light.forEach(s=>{ok(s.repHigh>=15,s.exId);ok(/machine|cable/.test(ex(s).eq),s.exId+' for 15 reps')})});
});

const F=[];ALL.forEach(id=>DAYS.forEach(n=>MINS.forEach(m=>{const w=A.programDays(id,null,n);F.push({id,n,m,w,plain:A.fitDaysToTime(w,m,1).days,fit:A.programFit(w,m,[]).days})})));
const at=x=>x.id+', '+x.n+' days, '+x.m+' min', sets=D=>D.map(d=>d.slots.map(s=>[s.exId,s.sets]));
t('fitted to the minutes, no muscle ever has fewer sets than the plain cut left it ('+F.length+' weeks)',()=>F.forEach(x=>{
  const a=direct(x.plain),b=direct(x.fit);Object.keys(a).forEach(k=>ok((b[k]||0)>=a[k],at(x)+': '+k+' '+a[k]+' → '+(b[k]||0)))}));
/* a day can hold one movement twice (two days of the source put together): its sets are counted together */
t('…and never above what was written, nor a movement that was not there',()=>F.forEach(x=>x.fit.forEach((d,i)=>{
  const w=new Map(byMove([x.w[i]]));byMove([d]).forEach(([id,n])=>ok(w.has(id)&&n<=w.get(id),at(x)+': '+id+' '+w.get(id)+' → '+n));
  d.slots.forEach(s=>ok(s.sets>=2||x.w[i].slots.some(y=>y.exId===s.exId&&y.sets===s.sets),at(x)+': '+s.exId+' cut to '+s.sets+' set'))})));
/* 8 min + 6 a multi-joint set, 3 a one-joint set, 2 a superset set, 2 warm-up minutes before a muscle's first multi-joint movement (S74) */
const mins=d=>{let m=8;const seen={};d.slots.forEach(s=>{m+=s.sets*(s.ss?2:comp(s)?6:3);if(comp(s)&&!ex(s).pri.some(k=>seen[k])){ex(s).pri.forEach(k=>seen[k]=1);m+=2}});return m};
t('…and never past the minutes, unless the plain cut could not hold them either',()=>F.forEach(x=>x.fit.forEach((d,i)=>
  ok(mins(d)<=Math.max(x.m,mins(x.plain[i])),at(x)+': '+mins(d)+' min'))));
t('a pair is two one-joint movements of different muscles, next to each other, one pair a day, one of them off the machines',()=>{
  let seen=0;F.forEach(x=>x.fit.forEach(d=>{const p=d.slots.filter(s=>s.ss);if(!p.length)return;seen++;
    is(p.length,2,at(x));is(d.slots.indexOf(p[1])-d.slots.indexOf(p[0]),1,at(x)+' next to each other');
    ok(!p.some(comp),at(x));ok(!zones(ex(p[0]).pri).some(k=>zones(ex(p[1]).pri).includes(k)),at(x)+' same muscle');
    ok(p.some(s=>/dumbbell|barbell|bodyweight/.test(ex(s).eq)),at(x)+' two machines')}));ok(seen>0,'no pair anywhere')});
t('a week that leaves no muscle behind is not touched',()=>{const K=F.filter(x=>!short(x.plain).length);ok(K.length>0);K.forEach(x=>is(sets(x.fit),sets(x.plain),at(x)))});
t('no week leaves more muscles under maintenance than the plain cut, and some leave fewer',()=>{
  let better=0;F.forEach(x=>{const a=short(x.plain).length,b=short(x.fit).length;ok(b<=a,at(x)+': '+a+' → '+b);if(b<a)better++});ok(better>=10,'only '+better)});
t('upper / lower, four days of 75 minutes left a muscle under maintenance every week; now none of the gym programs does from four days of 75 minutes',()=>{
  is(short(F.find(x=>x.id==='ul4'&&x.n===4&&x.m===75).plain).length,1);
  is(F.filter(x=>GYM.includes(x.id)&&x.n>=4&&x.m>=75&&short(x.fit).length).map(at),[])});

t('full body on 4 and 5 days, even at 45 minutes, keeps the quads, the hamstrings and the calves at their maintenance (4, 3 and 4 sets, RP)',()=>
  F.filter(x=>x.id==='fb3'&&(x.n===4||x.n===5)).forEach(x=>{const w=week(x.fit);[['quads',4],['hams',3],['calves',4]].forEach(([k,n])=>ok(w[k]>=n,at(x)+': '+k+' '+w[k]))}));

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
