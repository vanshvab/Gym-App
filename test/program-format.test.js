/* OVERHUMAN — domain/program-format.js (T50): a program as its author wrote it.

   1. The readers, on the forms check.js worked out by hand for the prototype
      (design/redesign/prototype/program-format/check.js) — the logic moved
      unchanged, so the same answers.
   2. fromDays → compat → blockPlan on programs written here week by week,
      the expected numbers counted from what each one says, not from the code.
   3. Properties over 3 000 random programs: no row lost, every written week
      present once, a repeat linked to the week it repeats, blockPlan's sets
      per week equal to what each week says.

     node test/program-format.test.js                                         */
const path=require('path');
const P=require(path.join(__dirname,'..','public','js','domain','program-format.js'));
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

/* ---------- 1. readers (check.js) ---------- */
t('reps: range, fixed, a count per set, the last open, two parts, a hold, AMRAP, nonsense',()=>{
  is(P.reps('10-12'),{kind:'range',unit:'reps',lo:10,hi:12,open:false});
  is(P.reps('8'),{kind:'fixed',unit:'reps',lo:8,hi:8,open:false});
  is(P.reps('4, 6, 8').list,[[4,4],[6,6],[8,8]]); ok(P.reps('5,4,3+').open===true);
  is(P.reps('8-10 + 4-6').parts,[[8,10],[4,6]]); is(P.reps('30s HOLD'),{kind:'time',unit:'sec',lo:30,hi:30});
  ok(P.reps('AMRAP').kind==='open'); ok(P.reps('heavy')===null);
});
t('effort: RPE as written, RIR turned into RPE, none, above 10 not read',()=>{
  is(P.effort('~8-9').v,[8,9]); is(P.effort('10').v,[10,10]); is(P.effort('RIR 2').v,[8,8]);
  is(P.rirOf([8,9]),[1,2]); ok(P.effort('N/A').v===null); ok(P.effort('12')===null);
});
t('rest in seconds; techniques by mechanism, never guessed',()=>{
  is(P.rest('~1-2 min').v,[60,120]); is(P.rest('~15 sec').v,[15,15]); is(P.rest('~0.5-1 min').v,[30,60]); is(P.rest('0 min').v,[0,0]);
  ok(P.tech('Myo-reps').v.kind==='myo');
  const m=P.tech('Mechanical Dropset (on all sets)').v; ok(m.kind==='dropmech'&&m.scope==='all');
  ok(P.tech('Pec Static Stretch (30 sec hold)').v.sec===30); ok(P.tech('N/A').v===null); ok(P.tech('something new')===null);
});
t('a written name is a movement plus the way to do it',()=>{
  is(P.named('A1: Cable Curl'),{name:'Cable Curl',group:'A',pos:1});
  const m=P.movement('Slow-Eccentric DB Curl'); ok(m.base==='DB Curl'&&m.how[0].kind==='tempo');
  ok(P.movement('Paused Barbell RDL').base==='Barbell RDL'); ok(P.movement('DB Flye (w/ Integrated Partials)').base==='DB Flye');
  const c=P.movement('Weak Point Exercise 2 (optional)'); ok(c.kind==='choice'&&c.optional);
  ok(P.movement('Pec Static Stretch 30s').kind==='stretch');
  const k=P.movement('Chest-Supported T-Bar Row + Kelso Shrug'); ok(k.kind==='combo'&&k.with[0]==='Kelso Shrug');
  ok(P.movement('Squat or Machine Squat').kind==='either'); ok(P.movement('Single- Arm DB Row').base==='Single-Arm DB Row');
  ok(P.movement('Bench Press').base==='Bench Press'&&!P.movement('Bench Press').how.length);
});

/* ---------- 2. programs written week by week ---------- */
const row=(name,sets,lo,hi,rpe,extra)=>Object.assign({name,sets,repLow:lo,repHigh:hi,rpe,rir:null,rest:120},extra||{});
/* A 12-week guide: 4 days, the same movements every week; sets 3,3,4,4,4,5,5,5,5,6,6 over weeks 1–11 on the
   first two movements of each day, 3 on the rest; RPE 7 in weeks 1–3, 8 in 4–7, 9 in 8–11; week 12 a semi
   deload at 2 sets, RPE 6. */
const SETS=[3,3,4,4,4,5,5,5,5,6,6], RPE=w=>w<=3?7:w<=7?8:9;
const MOVES=[['Squat','Leg Curl','Calf Raise'],['Bench Press','Row','Lateral Raise'],['RDL','Leg Press','Crunch'],['OHP','Pull-Up','Curl']];
function guide12(){
  const days=[];
  for(let w=1;w<=12;w++)MOVES.forEach((mv,di)=>days.push({name:'Day '+(di+1),block:'',week:w,deload:w===12?'semi':null,
    items:mv.map((m,mi)=>w===12?row(m,2,8,10,6):row(m,mi<2?SETS[w-1]:3,8,10,RPE(w)))}));
  return days;
}
t('a 12-week guide is one block of 12 weeks, 48 trainings, 144 rows, one deload, all read',()=>{
  const s=P.summary(P.fromDays(guide12()));
  is([s.blocks,s.weeks,s.trainings,s.rows,s.deloads,s.unread],[1,12,48,144,1,0]);
});
t('… and one mesocycle of 11 working weeks: 4 days of week 1, the author\'s sets per week, the deload\'s sets',()=>{
  const bp=P.blockPlan(P.fromDays(guide12()),0);
  ok(bp.fits,'did not fit: '+JSON.stringify(bp.why)); is([bp.weeks,bp.deload,bp.days.length],[11,true,4]);
  is(bp.days[0].slots.map(s=>s.name),['Squat','Leg Curl','Calf Raise']);
  is(bp.days[0].slots[0].wk,SETS,'Squat sets by week: '); is(bp.days[0].slots[2].wk,Array(11).fill(3),'Calf Raise: ');
  is(bp.days[0].slots.map(s=>s.dlw),[2,2,2]);
  /* RPE 7 in week 1 → 3 in reserve; RPE 9 in week 11 → 1 */
  is([bp.startRIR,bp.endRIR],[3,1]);
});
t('the same week written twelve times is linked to week 1 (sameAs), not twelve programs',()=>{
  const days=[];for(let w=1;w<=12;w++)MOVES.forEach((mv,di)=>days.push({name:'Day '+(di+1),week:w,items:mv.map(m=>row(m,3,8,12,8))}));
  const p=P.fromDays(days), c=P.compat(p);
  is(p.blocks[0].weeks.slice(1).map(w=>w.sameAs),Array(11).fill(1)); is([c.weeks,c.distinct,c.mode],[12,1,'meso']);
});
t('one written week stays one week (a plain paste): mode meso, one working week',()=>{
  const p=P.fromDays(MOVES.map((mv,di)=>({name:'Day '+(di+1),items:mv.map(m=>row(m,3,8,12,8))})));
  is([P.summary(p).weeks,P.compat(p).mode,P.blockPlan(p,0).weeks],[1,'meso',1]);
});
t('two blocks are two mesocycles; week numbers start again in each',()=>{
  const days=[];['Build','Novelty'].forEach((b,bi)=>{for(let w=1;w<=5;w++)MOVES.forEach((mv,di)=>days.push({name:'Day '+(di+1),block:b,week:w,
    deload:w===5?'semi':null,items:mv.map(m=>row(bi?m+' (var)':m,w===5?2:3,8,12,w===5?7:9))}))});
  const p=P.fromDays(days);
  is(p.blocks.map(b=>[b.name,b.weeks.length]),[['Build',5],['Novelty',5]]);
  is([P.blockPlan(p,0).weeks,P.blockPlan(p,1).weeks,P.blockPlan(p,1).days[0].slots[0].name],[4,4,'Squat (var)']);
});
t('weeks that change their movements do not fit one mesocycle, and say from which week',()=>{
  const days=guide12(); days[4*5].items[0]=row('Front Squat',4,6,8,8);   // week 6, day 1, first row
  const bp=P.blockPlan(P.fromDays(days),0);
  ok(!bp.fits); is(bp.why,{week:6}); ok(!bp.days[0].slots[0].wk,'sets per week carried for a block that does not fit');
});
t('a number the reader did not give is named, not guessed',()=>{
  const p=P.fromDays([{name:'A',items:[{name:'Squat',sets:null,repLow:null,repHigh:null,rpe:8}]}]);
  is(p.unread.map(u=>u.field).sort(),['reps','sets']);
  is(p.blocks[0].weeks[0].days[0].rows[0].sets,null);
});
t('two effort columns: early sets and the last set; a technique read by mechanism',()=>{
  const r=P.fromDays([{name:'A',items:[row('Curl',3,10,12,9,{rpeLast:10,technique:'Long-length partials'})]}]).blocks[0].weeks[0].days[0].rows[0];
  is([r.effort.early,r.effort.last,r.tech.kind],[[9,9],[10,10],'partial-long']);
});

/* ---------- 3. properties ---------- */
t('3 000 random programs: no row lost, weeks once each, repeats linked, sets per week as written',()=>{
  let seed=5; const rnd=n=>{seed=(seed*1103515245+12345)%2147483648;return seed%n};
  for(let k=0;k<3000;k++){
    const nb=1+rnd(3), days=[]; let rows=0, weeks=0; const want=[];
    for(let b=0;b<nb;b++){
      const nw=1+rnd(8), nd=1+rnd(5), mv=Array.from({length:nd},(_,d)=>Array.from({length:1+rnd(6)},(_,i)=>'M'+b+'.'+d+'.'+i));
      const flat=rnd(3)===0;                 // every week written the same
      weeks+=nw; const bw=[];
      for(let w=1;w<=nw;w++){const sets=flat?3:2+((w+rnd(2))%4);bw.push(sets);
        mv.forEach((m,d)=>{days.push({name:'D'+d,block:'B'+b,week:w,items:m.map(x=>row(x,sets,8,12,8))});rows+=m.length})}
      want.push({nw,bw,flat});
    }
    const p=P.fromDays(days), s=P.summary(p);
    is([s.rows,s.weeks,s.blocks],[rows,weeks,nb],'program '+k+': ');
    p.blocks.forEach((b,bi)=>{
      is(b.weeks.map(w=>w.n),Array.from({length:want[bi].nw},(_,i)=>i+1),'weeks of block '+bi+': ');
      if(want[bi].flat)b.weeks.slice(1).forEach(w=>ok(w.sameAs===1,'a repeated week not linked'));
      const bp=P.blockPlan(p,bi); ok(bp.fits,'same movements every week did not fit');
      bp.days.forEach(d=>d.slots.forEach(sl=>is(sl.wk,want[bi].bw,'sets by week: ')));
    });
  }
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
