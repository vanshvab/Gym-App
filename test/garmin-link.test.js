/* OVERHUMAN — a movement from the watch that the catalogue does not know yet
   (domain/garmin-link.js, data/garmin-link.js)

   A strength session read off the watch names each movement by Garmin's own
   codes (category + exercise name). Some of those codes are one catalogue
   movement for certain (GX_MAP names the pair); the rest are not, and the
   person is asked ONCE per code: match it with one of ours, or add it as a
   new one. The answer is kept as the person's own alias, and it has to
   survive a reload and reach the other device.

   Real data: every exercise of Ivan's real Garmin history
   (test/fixtures/real/garmin-ivan-anon.json: 129 strength sessions, 680
   exercise rows, 50 distinct codes the table does not hold). The expected
   figures are counted below by a second, separate reading of
   domain/garmin-ex.js (the file's own text, not the app's functions), so a
   defect in the app's reader cannot also be in the expectation.

     node test/garmin-link.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js',
  'domain/muscles.js','domain/catalog.js','domain/exercise-names.js','domain/exercise-search.js',
  'domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/plan-edit.js',
  'domain/session.js','domain/validate.js','domain/records.js','domain/training.js',
  'domain/food.js','domain/diet.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'data/api.js','data/sync.js',
  'domain/garmin-ex.js','domain/garmin.js','domain/import-formats.js','domain/imports.js','data/hevy.js',
  'domain/set-spec.js','domain/program-text.js','data/program-import.js','data/ex-match.js','data/new-exercise.js',
  'domain/garmin-link.js','data/garmin-link.js'];
function boot(mem){
  mem=mem||{};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,Promise,Map,Set,
    Blob,Response,Uint8Array,btoa,atob,setTimeout:()=>0,clearTimeout(){},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},toast(){},tr:s=>s,esc:s=>String(s),$:()=>null,sheet(){},closeSheet(){},LOC:()=>'en-GB',
    fetch:()=>Promise.reject(new Error('no network in this test'))};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  vm.runInContext(src+';load();globalThis.A={get ST(){return ST},set ST(v){ST=v},save,load,CL,exById,allEx,exmKey,matchExercise,'+
    'gxCode,gxResolve,gxCandidates,gxLinkSet,gxLinkOf,gxNewProposal,GX_CATMUS,gExName,MUS,'+
    'syncKeepDecisions,syncGuardPush,syncRemember,syncMerge};',ctx);
  ctx.A.mem=mem;
  return ctx.A;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}

/* ---------- the second reading of the table ---------- */
const GX=fs.readFileSync(path.join(ROOT,'domain','garmin-ex.js'),'utf8');
const lit=n=>JSON.parse(GX.match(new RegExp('const '+n+'=(\\{.*?\\});'))[1]);
const CAT=lit('GX_CAT'), NAME=lit('GX_NAME'), MAP=lit('GX_MAP');
const camel=x=>x.toLowerCase().replace(/_([a-z0-9])/g,(m,c)=>c.toUpperCase());
const REV={};          // 'benchPress|barbellBenchPress' → catalogue id, for pairs the table names
/* 221 = 202 before the 11 Dec Garmin catalogue gap (69 movements); the 19 new rows are 17 Lying Triceps Extension to Close Grip Press + 2 Standing Cable Row, counted from the fixture against HEAD's table. */
/* 280 = 221 + 59 rows the catalogue audit L–R (12 Dec) named exactly, each Garmin's own name for the movement: 21
   cableOverheadTricepsExtension -> Overhead Cable Extension, 14 core/russianTwist -> Russian Twist, 9 reverseGripBarbellBicepsCurl ->
   Reverse Curl, 9 pullUp/pullUp -> Pull Up, 3 pushUp/pushUp -> Push Up, 3 ropePressdown -> Rope Pushdown. Counted from the fixture. */
Object.entries(MAP).forEach(([id,v])=>{
  if(v.length!==2)return;
  const c=Object.keys(CAT).find(k=>CAT[k]===v[0]), n=Object.keys(NAME[c]).find(k=>NAME[c][k]===v[1]);
  REV[c+'|'+n]=id;
});
const F=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','garmin-ivan-anon.json'),'utf8'));
const ROWS=[]; F.acts.filter(a=>a.type==='strength').forEach(a=>(a.ex||[]).forEach(e=>ROWS.push(e)));

t('the fixture is the real history: 680 exercise rows, 280 of them a pair the table names',()=>{
  is(ROWS.length,680,'rows: ');
  is(ROWS.filter(e=>e.cat&&e.sub&&REV[camel(e.cat)+'|'+camel(e.sub)]).length,280,'named by the table: ');
});

t('a pair the table names is that catalogue movement — checked by hand against GX_MAP',()=>{
  const A=boot();
  /* GX_MAP: s_bench_press [0,1] = benchPress / barbellBenchPress; s_lat_pulldown [21,13] = pullUp / latPulldown;
     s_chin_up [21,39] = pullUp / chinUp. */
  is(A.gxResolve({cat:'BENCH_PRESS',sub:'BARBELL_BENCH_PRESS'}),{status:'exact',id:'s_bench_press',how:'table'});
  is(A.gxResolve({cat:'PULL_UP',sub:'LAT_PULLDOWN'}),{status:'exact',id:'s_lat_pulldown',how:'table'});
  is(A.gxResolve({cat:'PULL_UP',sub:'CHIN_UP'}),{status:'exact',id:'s_chin_up',how:'table'});
});

t('every real row: exact only where the table names the pair, unknown for everything else',()=>{
  const A=boot(); let exact=0,unknown=0,none=0;
  ROWS.forEach(e=>{
    const r=A.gxResolve(e);
    const want=e.cat&&e.sub&&REV[camel(e.cat)+'|'+camel(e.sub)];
    if(want){is(r.status,'exact',e.cat+'/'+e.sub+': ');is(r.id,want,e.cat+'/'+e.sub+': ');exact++}
    else if(!e.cat||e.cat==='UNKNOWN'){is(r.status,'none',(e.cat||'no category')+': ');none++}
    else{is(r.status,'unknown',e.cat+'/'+e.sub+': ');unknown++}
  });
  is([exact,unknown,none],[280,395,5],'exact, unknown, nothing recorded: ');
});

t('a category with no exercise name (the watch only said "lateral raise") is asked about, not guessed',()=>{
  const A=boot();
  /* 'LATERAL_RAISE' with no subtype fits a dozen catalogue movements; the table names none of them. */
  is(A.gxResolve({cat:'LATERAL_RAISE',sub:null}).status,'unknown');
  is(A.gxCode({cat:'LATERAL_RAISE',sub:null}),'g:lateral_raise:');
  ok(A.gxCandidates({cat:'LATERAL_RAISE',sub:null}).length>0,'asked with nothing to choose from');
});

t('the code keeps the watch\'s two words and cannot be a name alias',()=>{
  const A=boot();
  is(A.gxCode({cat:'PULL_UP',sub:'KNEELING_UNDERHAND_GRIP_LAT_PULLDOWN'}),'g:pull_up:kneeling_underhand_grip_lat_pulldown');
  is(A.gxCode({cat:'UNKNOWN',sub:null}),null,'"nothing recorded" has no code');
  is(A.gxCode({}),null);
  /* exmKey() strips everything but letters and digits, so no typed name can ever equal a code */
  ok(A.exmKey('g:pull_up:x').indexOf(':')<0);
});

t('candidates: the same Garmin category first, closest name first, at most three',()=>{
  const A=boot();
  const kn=A.gxCandidates({cat:'PULL_UP',sub:'KNEELING_UNDERHAND_GRIP_LAT_PULLDOWN'});
  ok(kn.length>=1&&kn.length<=3,'count '+kn.length);
  /* hand: "kneeling underhand grip lat pulldown" is a lat pulldown; the three closest names in its category are lat pulldowns */
  is(kn.map(id=>/lat pulldown/i.test(A.exById(id).name)),kn.map(()=>true),'not lat pulldowns: '+kn.join(','));
  const inc=A.gxCandidates({cat:'BENCH_PRESS',sub:'INCLINE_BARBELL_BENCH_PRESS'});
  is(inc[0],'s_incline_barbell_press','GX_MAP: s_incline_barbell_press = [0] benchPress: ');
  /* a curl is offered curls: without the category's head start the third name offered is a lateral raise */
  const cu=A.gxCandidates({cat:'CURL',sub:'BEHIND_THE_BACK_ONE_ARM_CABLE_CURL'});
  is(cu.map(id=>/curl/i.test(A.exById(id).name)),[true,true,true],'a curl code was offered something else: '+cu.join(','));
  /* the watch's own name, where we hold a movement of exactly that name, leads: hand, "Crunch" is the catalogue's "Crunch" */
  is(A.exById(A.gxCandidates({cat:'CRUNCH',sub:'CRUNCH'})[0]).name,'Crunch','the exact name did not lead: ');
  /* the watch files "leg extensions" under crunches; the movement is the leg extension, and it leads */
  is(A.gxCandidates({cat:'CRUNCH',sub:'WEIGHTED_LEG_EXTENSIONS'})[0],'s_leg_extension','a closer movement outside the category: ');
  /* every id offered is a movement the catalogue holds */
  kn.concat(inc).forEach(id=>ok(A.exById(id),id+' is not in the catalogue'));
});

t('every real unknown code has something to choose from, and nothing offered twice',()=>{
  const A=boot(); const seen=new Set(); let codes=0;
  ROWS.forEach(e=>{
    if(A.gxResolve(e).status!=='unknown')return;
    const k=A.gxCode(e); if(seen.has(k))return; seen.add(k); codes++;
    const c=A.gxCandidates(e);
    ok(c.length>=1&&c.length<=3,k+' offers '+c.length);
    is(new Set(c).size,c.length,k+' offers one twice: ');
  });
  const want=new Set(); ROWS.forEach(e=>{if(e.cat&&e.cat!=='UNKNOWN'&&!(e.sub&&REV[camel(e.cat)+'|'+camel(e.sub)]))want.add(e.cat+'|'+e.sub)});
  is(codes,want.size,'distinct unknown codes: ');
});

t('matching it with ours is kept, and a reload finds it',()=>{
  const A=boot(); const e={cat:'PULL_UP',sub:'KNEELING_UNDERHAND_GRIP_LAT_PULLDOWN'};
  is(A.gxResolve(e).status,'unknown');
  ok(A.gxLinkSet(e,'s_lat_pulldown'),'the link was refused');
  const r=A.gxResolve(e); is([r.status,r.id,r.how],['exact','s_lat_pulldown','memory']);
  const B=boot(A.mem);                                           // the app closed and opened again
  const r2=B.gxResolve(e); is([r2.status,r2.id,r2.how],['exact','s_lat_pulldown','memory'],'after reload: ');
  ok(typeof B.ST.exAliases['g:pull_up:kneeling_underhand_grip_lat_pulldown'].at==='number','a decision carries when it was made');
});

t('the person\'s answer outranks the table, and a newer answer replaces an older one',()=>{
  const A=boot(); const e={cat:'BENCH_PRESS',sub:'BARBELL_BENCH_PRESS'};
  is(A.gxResolve(e).id,'s_bench_press');
  A.gxLinkSet(e,'s_dumbbell_bench_press');
  is(A.gxResolve(e).id,'s_dumbbell_bench_press','memory first: ');
  A.gxLinkSet(e,'s_incline_barbell_press');
  is(A.gxResolve(e).id,'s_incline_barbell_press','the later answer: ');
});

t('nothing is kept for an exercise that is not in the catalogue, or a movement with no code',()=>{
  const A=boot();
  is(A.gxLinkSet({cat:'PULL_UP',sub:'LAT_PULLDOWN'},'s_no_such_thing'),false);
  is(A.gxLinkSet({cat:'UNKNOWN',sub:null},'s_bench_press'),false);
  is(Object.keys(A.ST.exAliases).length,0,'something was kept: ');
});

t('a link to an exercise that has since been removed reads as unknown again, not as a dead id',()=>{
  const A=boot(); const e={cat:'PULL_UP',sub:'KNEELING_LAT_PULLDOWN'};
  const ex={id:'u_mine',name:'Mine',uk:'Моя',en:'Mine',pri:['back'],sec:[],eq:'cable',t:'compound',custom:true};
  A.ST.customEx.push(ex); A.gxLinkSet(e,'u_mine');
  is(A.gxResolve(e).id,'u_mine');
  A.ST.customEx.length=0;
  is(A.gxResolve(e).status,'unknown');
});

t('add as new: proposed from the category, with only muscles the app counts',()=>{
  const A=boot();
  Object.keys(A.GX_CATMUS).forEach(c=>{
    ok(Object.prototype.hasOwnProperty.call(CAT,c),c+' is not a Garmin category');
    A.GX_CATMUS[c].forEach(m=>ok(A.MUS[m],c+': '+m+' is not a muscle of the app'));
  });
  /* hand: GX_CAT tricepsExtension → triceps; calfRaise → calves; curl → biceps; lateralRaise → side delts */
  is(A.GX_CATMUS.tricepsExtension,['triceps']); is(A.GX_CATMUS.calfRaise,['calves']);
  is(A.GX_CATMUS.curl,['biceps']); is(A.GX_CATMUS.lateralRaise,['sdelt']);
  const p=A.gxNewProposal({cat:'TRICEPS_EXTENSION',sub:'CABLE_OVERHEAD_TRICEPS_EXTENSION'});
  is(p.name,'Cable overhead triceps extension'); is(p.pri,['triceps']); is(p.eq,'cable');
  const q=A.gxNewProposal({cat:'HIP_STABILITY',sub:'WEIGHTED_SLIDING_HIP_ADDUCTION'});
  is(q.name,'Weighted sliding hip adduction');
  is(q.pri.every(m=>A.MUS[m]),true,'a muscle the app does not count: ');
});

t('add as new reuses an exercise that is already there instead of making a twin',()=>{
  const A=boot();
  const p=A.gxNewProposal({cat:'BENCH_PRESS',sub:'BARBELL_BENCH_PRESS'});
  ok(p.twin&&p.twin.id==='s_bench_press','a name the catalogue holds was offered as new: '+JSON.stringify(p.twin&&p.twin.id));
});

/* ---------- the other device ---------- */
t('two devices answered the same code: the later answer wins on a merge, and an older push never undoes it',()=>{
  const A=boot(), key='g:pull_up:kneeling_underhand_grip_lat_pulldown';
  const phone={exAliases:{[key]:{id:'s_lat_pulldown',at:1000}}}, laptop={exAliases:{[key]:{id:'s_pull_up',at:2000}}};
  is(A.syncMerge(phone,laptop).exAliases[key].id,'s_pull_up','merge: ');
  is(A.syncMerge(laptop,phone).exAliases[key].id,'s_pull_up','merge the other way: ');
  /* a decision made here is kept when an older copy arrives, and is put back in what is pushed */
  A.CL().rev=1;
  const mine={exAliases:{[key]:{id:'s_lat_pulldown',at:5000}}};
  A.syncRemember(mine);
  is(A.syncKeepDecisions({exAliases:{[key]:{id:'s_pull_up',at:1}}},mine).exAliases[key].id,'s_lat_pulldown','arriving older: ');
  is(A.syncKeepDecisions({exAliases:{[key]:{id:'s_pull_up',at:9000}}},mine).exAliases[key].id,'s_pull_up','arriving newer: ');
  is(A.syncGuardPush({exAliases:{}}).exAliases[key].id,'s_lat_pulldown','a state that never had it pushes it back: ');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
