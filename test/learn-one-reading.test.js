/* OVERHUMAN — what is learned is worked out from one reading of the log (22 Dec: with three years of workouts every save,
   each finished set included, scored the same sessions again for every muscle, 40 ms on a computer and several times that
   on a phone; Ivan: «переконайся що все гарно працює без збоїв та лагів»). Counts readings, not milliseconds.
     node test/learn-one-reading.test.js */
const {boot}=require('./probe.js');
let pass=0,fail=0;const ok=(n,c,m)=>{if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+': '+(JSON.stringify(m)||'').slice(0,400))}};
(async()=>{
  const a=await boot({lang:'en',seed:'lifter'}),p=a.page;
  const r=await p.evaluate(()=>{
    /* twelve more blocks like the lifter's own, some with a break found and a week skipped */
    const src=ST.mesos.find(m=>m.active), own=ST.sessions.filter(s=>s.mesoId===src.id);
    for(let b=1;b<=12;b++){
      const m=JSON.parse(JSON.stringify(src));m.id='b'+b;m.name='B'+b;m.active=false;m.start=addDays(src.start,-42*b);
      if(b%3===0){m.mus=m.mus||{};['chest','quads'].forEach(k=>{m.mus[k]=Object.assign({},m.mus[k],{mrv:17+b,mrvWeek:4})})}
      if(b%4===1)m.skip={2:{mus:['chest']}};
      ST.mesos.push(m);
      own.forEach((t,i)=>{const s=JSON.parse(JSON.stringify(t));s.id='s'+b+'_'+i;s.mesoId=m.id;s.date=addDays(t.date,-42*b);s.started=new Date(s.date+'T12:00:00').getTime();ST.sessions.push(s)});
    }
    save();
    /* one question at a time reads the log anew, as before */
    const ks=Object.keys(MUS), each=[learnWeeks()].concat(ks.map(learnMRV).filter(Boolean),ks.map(learnStart).filter(Boolean));
    const plain=perfByMuscle;let n=0;perfByMuscle=function(m,s){n++;return plain(m,s)};
    const all=learnAll();perfByMuscle=plain;
    const evidence=all.reduce((q,x)=>q+x.obs.length,0), kinds=[...new Set(all.flatMap(x=>x.obs.map(o=>o.kind)))].sort().join();
    /* a set corrected in place, with no save between: the next answer already has it */
    const before=JSON.stringify(learnAll());
    ST.sessions.forEach(s=>s.entries.forEach(e=>{e.sets=e.sets.slice(0,1)}));
    return{same:JSON.stringify(all)===JSON.stringify(each),n,sessions:ST.sessions.length,evidence,kinds,moved:JSON.stringify(learnAll())!==before};
  });
  ok('there is evidence of both kinds to compare',r.evidence>20&&r.kinds==='break,held',r);
  ok('all together says exactly what each question says alone',r.same,r);
  ok('a workout is scored once at most, however many muscles ask',r.n>0&&r.n<=r.sessions,r);
  ok('a corrected set is in the next answer, nothing is kept from the last one',r.moved,r);
  ok('no page errors',a.clean(),a.errors);
  await a.close();console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error('FAIL '+e.stack);console.log(pass+' passed, '+(fail+1)+' failed');process.exit(1)});
