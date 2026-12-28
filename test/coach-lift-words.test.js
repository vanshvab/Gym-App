/* OVERHUMAN — the coach's lift and RIR cards say what their numbers show.

   What Ivan saw (statistics audit T4, T16), on his real Hevy export
   (test/fixtures/real/hevy-ivan-full-anon.csv, through the verified importer):

   T4: 30 Oct 2025, "No progress · 3 sessions without a gain", listing
       Iso-Lateral Row 117.2 → 126.1 kg (+7.6 %) and Smith Machine Shrug
       192 → 156 kg (−19 %). liftTrend's "flat" is "no clear change": the best
       moved less than one rep in ten (2.5 %), OR it moved more and the
       sessions disagreed. Only the first is standing still. Expected list,
       worked here with lift-trend.test.js's independent rule (Epley on the
       last 3 sessions against the 3 before, 8 of 9 pairs to agree): the lifts
       of the last 42 days read flat whose best changed by under 2.5 %.

   T16: "RIR within the plan" with no program, and "{n} of {tot} sets" where
       tot counts only the sets that carry a RIR. The export has no block, so
       every set is measured against RIR 2; tot is counted here from the
       imported sets (done, not warm-up, not an unbelieved row, with reps,
       seconds or km, and a RIR or a failure mark).

     node test/coach-lift-words.test.js                                       */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','core/lang.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/strength.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/coach.js','domain/explain.js','domain/swap.js','domain/weekly.js','domain/recovery.js',
  'domain/import-formats.js','domain/imports.js','data/import.js','data/import-ai.js','data/hevy.js','data/strings/coach.js','data/strings/mus.js'];
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
function bootAt(day,lang){
  const RD=Date, fixed=new RD(day+'T12:00:00').getTime(), mem={};
  class FD extends RD{constructor(...a){if(a.length)super(...a);else super(fixed)} static now(){return fixed}}
  const ctx={console,Math,Date:FD,JSON,Object,Array,String,Number,Set,Map,RegExp,Intl,isNaN,isFinite,Error,render:()=>{},openLog:()=>{},toast:()=>{},
    navigator:{languages:[lang==='uk'?'uk-UA':'en-US']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  const A=ctx.__api;
  try{A.normalizeFood()}catch(e){}
  if(!A.importCommit([A.importInspect('workout_data.csv',CSV)],{}))throw new Error('the verified Hevy adapter refused the real export');
  return A;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const plus=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return iso(x)};

/* worked out by hand: test/lift-hand.js */
let HAND=null;
const mine=(SS,A,id,asOf)=>{if(!HAND)HAND=require('./lift-hand.js')(SS,i=>{const e=A.exById(i);return !!e&&e.t==='compound'&&!/Assisted/i.test(e.n||'')});const v=HAND.verdict(id,asOf);return v&&Object.assign({d:v.now/v.ref-1},v)};

const T4='2025-10-30';
t('"No progress" on 30 Oct 2025 does not list Iso-Lateral Row +7.6 % or Smith Machine Shrug −19 %: only lifts that moved under one rep in ten',()=>{
  ['en','uk'].forEach(lang=>{
    const A=bootAt(T4,lang), SS=A.ST.sessions;
    const ids=new Set(); SS.forEach(s=>{if(s.date>=plus(T4,-42))s.entries.forEach(e=>{if(e.sets.some(x=>x.done&&!x.warm))ids.add(e.exId)})});
    const want=[...ids].filter(id=>A.exById(id)).map(id=>({id,r:mine(SS,A,id,T4)}))
      .filter(o=>o.r&&o.r.state==='flat'&&Math.abs(o.r.d)<0.025-1e-9).map(o=>A.exNameIn(A.exById(o.id))).sort();
    const card=A.coach().find(x=>x.code==='flat');
    ok(want.length>=2,'the real day has fewer than two still lifts — the check would be thin: '+want);
    ok(card,lang+': no card for '+want);
    is(card.items.map(x=>x.l).sort(),want,lang+' lifts on the card');
    const wide=[...ids].filter(id=>{const r=mine(SS,A,id,T4);return r&&r.state==='flat'&&Math.abs(r.d)>=0.025});
    ok(wide.length>0,'no lift of the day moved by a rep or more without a clear direction: the check would be empty');
    wide.forEach(id=>{
      ok(!card.items.some(x=>x.l===A.exNameIn(A.exById(id))),lang+': '+id+' still listed');
    });
    ok(lang==='en'?/without a clear gain/.test(card.s):/без помітного приросту/.test(card.s),lang+' line: '+card.s);
    ok(!(lang==='en'?/has not grown/:/не зріс/).test(card.p),lang+' sheet: '+card.p);
  });
});

t('with no program the RIR card does not say "within the plan", and its count says the sets are the ones with RIR',()=>{
  /* The sets with a RIR in the 28 days to `d`, and those of them to failure. */
  const count=(SS,d)=>{let rated=0,failed=0;
    SS.filter(s=>s.date>=plus(d,-28)&&s.date<=d).forEach(s=>s.entries.forEach(e=>e.sets.forEach(x=>{
      if(!(x.done&&!x.warm&&!x.odd&&(x.reps>0||x.sec>0||x.km>0)))return;
      const r=x.fail?0:(typeof x.rir==='number'&&x.rir>=0?x.rir:null); if(r==null)return;
      rated++; if(r<=0)failed++;
    })));return{rated,failed}};
  /* The newest day of the export whose 28 days hold the 20 rated sets the card asks for. */
  const SS0=bootAt(T4,'en').ST.sessions, day=[...new Set(SS0.map(s=>s.date))].sort().reverse().find(d=>count(SS0,d).rated>=20);
  ok(day,'no day of the export has 20 rated sets');
  ['en','uk'].forEach(lang=>{
    const A=bootAt(day,lang);
    ok(!A.ST.mesos.length,'the export made a block');
    A.ST.sessions=A.ST.sessions.filter(s=>s.date<=day);       // that day as today: nothing logged after it yet
    const {rated,failed}=count(A.ST.sessions,day);
    const card=A.coach().find(x=>/^(rirok|rirmix|rirlow|failtoomuch)$/.test(x.code));
    ok(card,lang+': no RIR card');
    ok(!/plan|план/i.test(card.t+' '+card.s+' '+card.p),lang+' speaks of a plan: '+card.t+' / '+card.s+' / '+card.p);
    ok(/RIR 2/.test(card.t+' '+card.p),lang+' does not name RIR 2: '+card.t);
    ok(card.s.indexOf(lang==='en'?'of '+A.fmtNum(rated)+' sets with RIR':'із '+A.fmtNum(rated)+' сетів із RIR')>=0,lang+' count line: '+card.s+' (rated '+rated+')');
    if(card.code==='rirok')ok(card.s.indexOf(A.fmtNum(failed)+(lang==='en'?' of ':' із '))>=0,lang+' failures: '+card.s+' want '+failed);
    if(card.code==='rirmix')ok(new RegExp('(to failure|до відмови): '+A.fmtNum(failed)+'$').test(card.s),lang+' failures: '+card.s+' want '+failed);
  });
});

/* Oddity 14 (27 Dec): «RIR within the plan» was said with 8 failures of 137 and up to 45 % of the sets heavier.
   Across the real export, day by day, the card is chosen by the shares counted here: failures over 25 % «too many»,
   heavier over 45 % the warning, heavier from 20 % (RIR_OVER_OK) a report of how many, and praise only under 20 %. */
t('the RIR card praises only when fewer than one set in five was heavier than RIR 2, and otherwise says how many were',()=>{
  const SS0=bootAt(T4,'en').ST.sessions, days=[...new Set(SS0.map(s=>s.date))].sort();
  const seen={};
  const tally=(SS,d)=>{let tot=0,f=0,o=0;SS.filter(s=>s.date>=plus(d,-28)&&s.date<=d).forEach(s=>s.entries.forEach(e=>e.sets.forEach(x=>{
    if(!(x.done&&!x.warm&&!x.odd&&(x.reps>0||x.sec>0||x.km>0)))return;
    const r=x.fail?0:(typeof x.rir==='number'&&x.rir>=0?x.rir:null); if(r==null)return;
    tot++; if(r<=0)f++; if(r<2)o++;})));return{tot,f,o}};
  const pick=days.filter((d,i)=>i%9===0);
  pick.forEach(d=>{
    const c=tally(SS0,d); if(c.tot<20)return;
    const pf=Math.round(c.f/c.tot*100), po=Math.round(c.o/c.tot*100);
    const want=pf>25?'failtoomuch':po>45?'rirlow':po>=20?'rirmix':'rirok';
    const A=bootAt(d,'en'); A.ST.sessions=A.ST.sessions.filter(s=>s.date<=d);
    const card=A.coach().find(x=>/^(rirok|rirmix|rirlow|failtoomuch)$/.test(x.code));
    ok(card,d+': no RIR card');
    is(card.code,want,d+' (failures '+pf+' %, heavier '+po+' %)');
    if(want==='rirmix')ok(card.s.indexOf(A.fmtNum(c.o)+' of '+A.fmtNum(c.tot))>=0&&card.p.indexOf(po+'%')>=0,d+': '+card.s+' / '+card.p);
    seen[want]=(seen[want]||0)+1;
  });
  ok(seen.rirmix,'the export never reached the report: '+JSON.stringify(seen));
  /* The export never stops under one set in five heavier, so the praise side is the same real day with every rated set
     but the heaviest sixth logged at RIR 3: 1 in 6 is 17 %, under the line. */
  const d=pick.find(x=>{const c=tally(SS0,x);return c.tot>=20}), A=bootAt(d,'en'); A.ST.sessions=A.ST.sessions.filter(s=>s.date<=d);
  const rated=[];A.ST.sessions.filter(s=>s.date>=plus(d,-28)).forEach(s=>s.entries.forEach(e=>e.sets.forEach(x=>{
    if(x.done&&!x.warm&&!x.odd&&(x.reps>0||x.sec>0||x.km>0)&&(x.fail||typeof x.rir==='number'&&x.rir>=0))rated.push(x)})));
  rated.forEach((x,i)=>{x.fail=false;x.rir=i<Math.floor(rated.length/6)?1:3});
  const po=Math.round(Math.floor(rated.length/6)/rated.length*100);
  const card=A.coach().find(x=>/^(rirok|rirmix|rirlow|failtoomuch)$/.test(x.code));
  is(card&&card.code,po<20?'rirok':'rirmix',d+' with '+po+' % heavier');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
