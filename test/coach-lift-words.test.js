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
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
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

/* lift-trend.test.js's independent reading, on the imported sessions. */
const ep=(w,r)=>w>0?w*(1+r/30):0;
function mine(SS,exId,asOf){
  const since=plus(asOf,-56), rows=[];
  SS.forEach(s=>{
    if(s.date<since||s.date>asOf)return;
    const sets=[];
    s.entries.filter(e=>e.exId===exId&&!e.rec).forEach(e=>e.sets.forEach(x=>{if(x.done&&!x.warm&&!x.odd&&(x.reps>0||x.sec>0||x.km>0))sets.push(x)}));
    if(!sets.length)return;
    const rirOf=x=>x.fail?0:(typeof x.rir==='number'&&x.rir>=0?x.rir:null);
    let full=0,rated=false,bare=0;
    sets.forEach(x=>{const r=rirOf(x),e=ep(+x.w||0,(x.reps||0)+(r||0));if(e>full){full=e;rated=r!=null}const b=ep(+x.w||0,x.reps||0);if(b>bare)bare=b});
    if(full>0)rows.push({date:s.date,at:s.started||0,full,bare,rated});
  });
  if(rows.length<6)return null;
  rows.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.at-b.at);
  if(rows[rows.length-1].date<plus(asOf,-42))return null;
  const use=rows.slice(-6), all=use.every(r=>r.rated), v=use.map(r=>all?r.full:r.bare);
  const ref=Math.max(...v.slice(0,3)), now=Math.max(...v.slice(3)), d=now/ref-1;
  let pairs=0; for(const x of v.slice(3))for(const y of v.slice(0,3))pairs+=x>y?1:x===y?0.5:0;
  return{state:d>=0.025-1e-9&&pairs>=8?'up':d<=-0.025+1e-9&&pairs<=1?'down':'flat',ref,now,d};
}

const T4='2025-10-30';
t('"No progress" on 30 Oct 2025 does not list Iso-Lateral Row +7.6 % or Smith Machine Shrug −19 %: only lifts that moved under one rep in ten',()=>{
  ['en','uk'].forEach(lang=>{
    const A=bootAt(T4,lang), SS=A.ST.sessions;
    const ids=new Set(); SS.forEach(s=>{if(s.date>=plus(T4,-42))s.entries.forEach(e=>{if(e.sets.some(x=>x.done&&!x.warm))ids.add(e.exId)})});
    const want=[...ids].filter(id=>A.exById(id)).map(id=>({id,r:mine(SS,id,T4)}))
      .filter(o=>o.r&&o.r.state==='flat'&&Math.abs(o.r.d)<0.025-1e-9).map(o=>A.exNameIn(A.exById(o.id))).sort();
    const card=A.coach().find(x=>x.code==='flat');
    ok(want.length>=2,'the real day has fewer than two still lifts — the check would be thin: '+want);
    ok(card,lang+': no card for '+want);
    is(card.items.map(x=>x.l).sort(),want,lang+' lifts on the card');
    ['s_iso_lateral_row','s_smith_machine_shrug'].forEach(id=>{
      const r=mine(SS,id,T4); ok(r&&r.state==='flat'&&Math.abs(r.d)>=0.07,id+' is not the case Ivan saw: '+JSON.stringify(r));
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
    const card=A.coach().find(x=>/^(rirok|rirlow|failtoomuch)$/.test(x.code));
    ok(card,lang+': no RIR card');
    ok(!/plan|план/i.test(card.t+' '+card.s+' '+card.p),lang+' speaks of a plan: '+card.t+' / '+card.s+' / '+card.p);
    ok(/RIR 2/.test(card.t+' '+card.p),lang+' does not name RIR 2: '+card.t);
    ok(card.s.indexOf(lang==='en'?'of '+A.fmtNum(rated)+' sets with RIR':'із '+A.fmtNum(rated)+' сетів із RIR')>=0,lang+' count line: '+card.s+' (rated '+rated+')');
    if(card.code==='rirok')ok(card.s.indexOf(A.fmtNum(failed)+(lang==='en'?' of ':' із '))>=0,lang+' failures: '+card.s+' want '+failed);
  });
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
