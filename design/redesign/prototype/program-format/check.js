/* Is the app ready for a program somebody drops in? Checked on real ones.
     node check.js --raw <dir with what read-pdf.py wrote> --repo /path/to/Gym-App [--names]
   For every file: how much there is (blocks, weeks, days, rows), whether every cell was read (the ones that were not
   are printed, never guessed), what kind of program it is and why the app's mesocycle can or cannot carry it, and
   whether the catalogue has its movements — matched with the app's own matcher (data/ex-match.js), booted the way
   test/ex-match.test.js boots it. The programs themselves are not in the repository; only this code and its counts. */
const fs=require('fs'),path=require('path'),vm=require('vm'),F=require('./format.js');
const arg=k=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:null};
const RAW=arg('--raw'), REPO=arg('--repo'); let fail=0; const must=(c,m)=>{if(!c){fail++;console.log('  FAILED: '+m)}};
/* 1. the readers, on forms worked out by hand */
const eq=(a,b,m)=>must(JSON.stringify(a)===JSON.stringify(b),m+' → '+JSON.stringify(a));
eq(F.reps('10-12'),{kind:'range',unit:'reps',lo:10,hi:12,open:false},'reps 10-12');
eq(F.reps('8'),{kind:'fixed',unit:'reps',lo:8,hi:8,open:false},'reps 8');
eq(F.reps('4, 6, 8').list,[[4,4],[6,6],[8,8]],'reps list'); must(F.reps('5,4,3+').open===true,'reps list, last open');
eq(F.reps('8-10 + 4-6').parts,[[8,10],[4,6]],'reps in two parts'); eq(F.reps('30s HOLD'),{kind:'time',unit:'sec',lo:30,hi:30},'a hold');
must(F.reps('AMRAP').kind==='open','AMRAP'); must(F.reps('heavy')===null,'nonsense is not read as reps');
eq(F.effort('~8-9').v,[8,9],'RPE range'); eq(F.effort('10').v,[10,10],'RPE 10'); eq(F.effort('RIR 2').v,[8,8],'RIR 2 is RPE 8');
eq(F.rirOf([8,9]),[1,2],'RPE 8–9 is 1–2 in reserve'); must(F.effort('N/A').v===null,'no effort'); must(F.effort('12')===null,'RPE above 10 is not read');
eq(F.rest('~1-2 min').v,[60,120],'rest minutes'); eq(F.rest('~15 sec').v,[15,15],'rest seconds'); eq(F.rest('~0.5-1 min').v,[30,60],'half a minute'); eq(F.rest('0 min').v,[0,0],'no rest');
must(F.tech('Myo-reps').v.kind==='myo','myo-reps'); must(F.tech('Mechanical Dropset (on all sets)').v.kind==='dropmech'&&F.tech('Mechanical Dropset (on all sets)').v.scope==='all','mechanical drop set, all sets');
must(F.tech('Pec Static Stretch (30 sec hold)').v.sec===30,'a 30-second stretch'); must(F.tech('N/A').v===null,'no technique'); must(F.tech('something new')===null,'an unknown technique is not guessed');
eq(F.named('A1: Cable Curl'),{name:'Cable Curl',group:'A',pos:1},'superset label');
{const m=F.movement('Slow-Eccentric DB Curl');must(m.base==='DB Curl'&&m.how[0].kind==='tempo','a slow curl is a curl');
 must(F.movement('Paused Barbell RDL').base==='Barbell RDL','a paused deadlift is a deadlift');
 must(F.movement('DB Flye (w/ Integrated Partials)').base==='DB Flye','a note in brackets is not part of the name');
 must(F.movement('Weak Point Exercise 2 (optional)').kind==='choice'&&F.movement('Weak Point Exercise 2 (optional)').optional,'a slot to choose');
 must(F.movement('Pec Static Stretch 30s').kind==='stretch','a stretch');
 const c=F.movement('Chest-Supported T-Bar Row + Kelso Shrug');must(c.kind==='combo'&&c.with[0]==='Kelso Shrug','two movements in one set');
 must(F.movement('Squat or Machine Squat').kind==='either','a choice the author leaves open');
 must(F.movement('Single- Arm DB Row').base==='Single-Arm DB Row','a line break inside a cell');
 must(F.movement('Bench Press').base==='Bench Press'&&!F.movement('Bench Press').how.length,'a plain name is left alone')}
console.log('readers: '+(fail?fail+' FAILED':'ok'));
/* 2. the catalogue matcher, booted from the app */
let match=null;
if(REPO){const ROOT=path.join(REPO,'public/js'), t=fs.readFileSync(path.join(REPO,'test/ex-match.test.js'),'utf8');
  const i=t.indexOf('const FILES='), FILES=eval(t.slice(i+12,t.indexOf('];',i)+1)), mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,RegExp,navigator:{languages:['en-US']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+'\n;this.__m=matchExercise;',ctx);match=ctx.__m}
const ALL={none:[],similar:[]};
/* 3. the real programs */
if(RAW)fs.readdirSync(RAW).filter(f=>f.endsWith('.json')).forEach((f,fi)=>{
  const raw=JSON.parse(fs.readFileSync(path.join(RAW,f),'utf8')); if(!raw.rows.length)return;
  const p=F.normalize(raw), c=F.compat(p), s=F.style(p);
  const rows=[].concat.apply([],p.blocks.map(b=>[].concat.apply([],b.weeks.map(w=>[].concat.apply([],w.days.map(d=>d.rows))))));
  const days=p.blocks.reduce((a,b)=>a+b.weeks.reduce((x,w)=>x+w.days.length,0),0);
  console.log('\nprogram '+String.fromCharCode(65+fi)+' · '+raw.pages+' pages');
  console.log('  blocks '+p.blocks.length+' · weeks '+c.weeks+' ('+c.distinct+' written differently) · trainings '+days+' · rows '+rows.length+' of '+raw.rows.length+' · choice table rows '+p.choices.length);
  console.log('  cells not read: '+p.unread.length+(p.unread.length?' → '+JSON.stringify(p.unread.slice(0,6)):''));
  must(rows.length===raw.rows.length,'a row was lost'); must(p.unread.length===0,'a cell was not read');
  console.log('  weeks: '+p.blocks.map(b=>b.weeks.map(w=>w.n+(w.deload?'('+w.deload+' deload)':'')+(w.sameAs!=null?'=w'+w.sameAs:'')).join(' ')).join(' | '));
  console.log('  leads: '+c.mode+' — '+c.why.map(w=>w.code+' '+w.n).join(', '));
  console.log('  style: '+s.kind+' — sets: strength '+s.sets.strength+', hypertrophy '+s.sets.hypertrophy+', holds '+s.sets.hold);
  const t={};rows.forEach(r=>{if(r.tech)t[r.tech.kind+'/'+r.tech.scope]=(t[r.tech.kind+'/'+r.tech.scope]||0)+1});
  console.log('  techniques: '+(Object.keys(t).map(k=>k+' '+t[k]).join(', ')||'none')+' · supersets '+rows.filter(r=>r.group).length+' rows · two effort targets '+rows.filter(r=>r.effort.early&&r.effort.last&&JSON.stringify(r.effort.early)!==JSON.stringify(r.effort.last)).length+' rows · rest days marked '+(raw.rests||[]).length);
  const v=F.weekView(p,0,0); must(v.days.length&&v.days[0].slots.length&&v.days[0].slots.every(x=>x.sets>0),'the first week does not come out as days of slots');
  if(match){const names={};rows.forEach(r=>{[r.name].concat(r.alts).forEach(a=>{names[a]=1})});
    const res={exact:[],base:[],similar:[],none:[],slot:[],stretch:[]};
    Object.keys(names).forEach(n=>{const mv=F.movement(n);
      if(mv.kind==='choice'||mv.kind==='ref'){res.slot.push(n);return}
      if(mv.kind==='stretch'){res.stretch.push(n);return}
      const full=match(n.replace(/(\w)- (\w)/g,'$1-$2'),{}); if(full.status==='exact'){res.exact.push(n);return}
      const b=match(mv.base,{}); if(b.status==='exact'){res.base.push(n+' = '+b.ex.name+(mv.how.length?' ['+mv.how.map(h=>h.text).join('; ')+']':''));return}
      if(b.status==='similar'){res.similar.push(n+' ≈ '+b.cands[0].name);return}
      res.none.push(n)});
    ALL.none=ALL.none.concat(res.none);ALL.similar=ALL.similar.concat(res.similar);
    console.log('  names: '+Object.keys(names).length+' · catalogue has it '+res.exact.length+' · has the movement, the way of doing it kept on the slot '+res.base.length+' · something close, the person confirms '+res.similar.length+' · not in the catalogue '+res.none.length+' · slots to choose '+res.slot.length+' · stretches '+res.stretch.length);
    if(process.argv.includes('--names')){console.log('  BASE: '+res.base.join(' | '));console.log('  CLOSE: '+res.similar.join(' | '));console.log('  NONE: '+res.none.join(' | '))}}
});
if(ALL.none.length){const u=Array.from(new Set(ALL.none)).sort();console.log('\nnot in the catalogue, all files together: '+u.length);if(arg('--missing'))fs.writeFileSync(arg('--missing'),u.join('\n')+'\n')}
console.log(fail?'\nFAILED: '+fail:'\n0 failed');process.exit(fail?1:0);
