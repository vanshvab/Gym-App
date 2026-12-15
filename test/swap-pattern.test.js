/* OVERHUMAN — the catalogue and the stand-ins say what a movement is (audit 2, 15 Dec, X1–X20)

   Ivan, 15 Dec: «роби професійно, роби науково, як RP Strength … або Jeff Nippard». Each case is
   what the audit saw on the real catalogue, the place presets and Ivan's Hevy export; the expected
   stand-ins are the movements a coach would pick, by pattern, named here by hand.

   X1  garage, 4 days (ul4): every row became Pull Up or Chin Up — no row in the week.
   X2  Leg Extension 3 × 10-15 became Wall Sit 3 × 10-15; Hanging Leg Raise became Plank.
   X3  Smith Machine Shrug never offered the barbell or dumbbell shrug (two types of shrug).
   X4  Ring Dip with an 85 kg weigh-in read as 0 kg (no bodyweight share).
   X5  Overhead Press, Full Squat, Barbell Lunge, the Olympic lifts: no RIR floor.
   X6  Overhead Cable Extension offered five arm-at-side extensions first.
   X7  Neck Extension offered Neck Lateral Flexion first; Wrist Curl its opposite and a dead hang.
   X9  Seated Cable Row offered Lat Pulldown as «same muscles».
   X14 Feet Elevated Plank was logged weight × reps.
   X16 Seated Leg Curl busy took the lying curl with it.
   X17 Cable Fly busy offered Svend Press among the first.
   X20 «obliques» found nothing by muscle.

     node test/swap-pattern.test.js                                                          */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
const NOW=new Date('2026-04-12T12:00:00').getTime(), RD=Date;
class FDate extends RD{constructor(...a){if(a.length===0)super(NOW);else super(...a)} static now(){return NOW}}
const mem={}, ctx={console,Math,Date:FDate,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,
  Blob,Response,Uint8Array,btoa,atob,URL,TextEncoder,TextDecoder,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},
  navigator:{languages:['en-US'],onLine:true},localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
  document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){}}},
  window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
  render(){},renderBg(){},toast(){},tr:s=>s,$:()=>null,sheet(){},closeSheet(){},fetch:async()=>{throw new Error('offline')}};
vm.createContext(ctx);
vm.runInContext(SRC+'\n;globalThis.__x={'+NAMES.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
const A=ctx.__x;
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
A.hevyImport(CSV);   /* Ivan's history: what he already knows weighs in the order, as in the app */
const N=id=>A.exById(id).name;
const at=place=>{A.ST.profile.gym={eq:{},no:[],asked:false,have:A.STATION_PRESET[place].slice()};A.ST.profile.inj=[];A.ST.profile.limb=[]};
const home=()=>{A.ST.profile.gym={eq:{},no:[],asked:false,have:A.STATION_ALL.slice()}};
const plan=(place,days)=>{at(place);const pick=A.obProgram({place:place,have:A.STATION_PRESET[place].slice()},days);
  return A.fixPlan(A.programDays(pick.id,'',pick.per))};
const swapNames=(id,o)=>A.swapCandidates(id,o||{}).map(c=>N(c.id));

t('X1 — a garage plan of 4 days keeps a horizontal row (it had only Pull Up and Chin Up)',()=>{
  const p=plan('garage',4), ids=[].concat(...p.days.map(d=>d.slots.map(s=>s.exId)));
  const rows=ids.filter(id=>A.exPat(A.exById(id))==='hpull'), vert=ids.filter(id=>A.exPat(A.exById(id))==='vpull');
  ok(rows.length>=2,'rows '+rows.map(N).join(', ')+' | pulls '+vert.map(N).join(', '));
  ok(vert.length>=1,'a vertical pull stays too: '+vert.map(N).join(', '));
});
t('X1 — garage: Chest Supported Row and Seated Cable Row are replaced by a row',()=>{
  at('garage');
  ['s_chest_supported_row','s_seated_cable_row'].forEach(id=>{const s=A.subFor(id,[]);ok(s&&A.exPat(A.exById(s))==='hpull',N(id)+' -> '+(s&&N(s)))});
});
t('X2 — garage: Leg Extension becomes a knee extension done for reps, not Wall Sit',()=>{
  at('garage');
  const s=A.subFor('s_leg_extension',[]);
  ok(['s_sissy_squat','s_reverse_nordic_curl','s_spanish_squat'].indexOf(s)>=0,'got '+(s&&N(s)));
  home();
  ok(swapNames('s_leg_extension',{busy:true}).indexOf('Wall Sit')<0,swapNames('s_leg_extension',{busy:true}).join(', '));
});
t('X2 — a rep movement never swaps for a hold, nor a hold for reps, anywhere in the catalogue',()=>{
  home();let n=0;
  A.CAT.forEach(e=>{if(!e.pri||!e.pri.length)return;
    A.swapCandidates(e.id,{busy:true}).concat(A.swapNear(e.id,{})).forEach(c=>{n++;
      ok(A.swapKind(A.exById(c.id))===A.swapKind(e),e.name+' ('+A.exTrack(e)+') offered '+N(c.id)+' ('+A.exTrack(A.exById(c.id))+')')})});
  ok(n>1000,'checked '+n);
});
t('X2 — home: Hanging Leg Raise becomes a leg raise or reverse crunch, not Plank',()=>{
  at('home');
  const s=A.subFor('s_hanging_leg_raise',[]);
  ok(s&&A.exPat(A.exById(s))==='hipflex','got '+(s&&N(s)));
});
t('X3 — every shrug but the jump shrug is an isolation lift, and the Smith shrug offers the barbell and dumbbell shrug',()=>{
  const bad=A.CAT.filter(e=>/Shrug/.test(e.name)&&e.name!=='Jump Shrug'&&e.t!=='isolation').map(e=>e.name);
  ok(!bad.length,bad.join(', '));
  home();const l=swapNames('s_smith_machine_shrug');
  ok(l.indexOf('Barbell Shrug')>=0&&l.indexOf('Dumbbell Shrug')>=0,l.join(', '));
  ok(!l.some(n=>/Raise/.test(n)),'a raise offered for a shrug: '+l.join(', '));
});
t('X4 — every bodyweight movement done for reps carries a share of bodyweight; Ring Dip at 85 kg is 85 kg',()=>{
  const none=A.CAT.filter(e=>e.eq==='bodyweight'&&e.pri.length&&A.exTrack(e)!=='dur'&&!(e.bwf>0)).map(e=>e.name);
  ok(!none.length,none.join(', '));
  A.ST.profile.bw=[{date:'2026-12-01',kg:85}];
  ok(A.loadOf({w:0,reps:8},'s_ring_dip','2026-12-10')===85,'ring dip '+A.loadOf({w:0,reps:8},'s_ring_dip','2026-12-10'));
  /* Ebben 2011: 0.69 of bodyweight for a push-up: 85 × 0.69 = 58.65 */
  ok(Math.abs(A.loadOf({w:0,reps:8},'s_clap_push_up','2026-12-10')-58.65)<1e-9,'clap push-up');
  A.ST.profile.bw=[];
});
t('X5 — the lifts where the bar can fall on you have an RIR floor of 1 (RP)',()=>{
  ['Overhead Press','Feet Up Bench Press','Full Squat','Barbell Sumo Squat','Barbell Lunge','Overhead Squat',
   'Clean','Power Clean','Snatch','Clean and Jerk','Split Jerk','Press Under'].forEach(n=>{
    const e=A.CAT.find(x=>x.name===n);ok(e&&e.rirMin>=1,n+' '+(e&&e.rirMin))});
});
t('X6 — Overhead Cable Extension: the first five stand-ins are all overhead',()=>{
  home();const l=swapNames('s_overhead_cable_extension').slice(0,A.SWAP_SHOW);
  ok(l.every(n=>/Overhead/.test(n)),l.join(', '));
});
t('X7 — Neck Extension offers no lateral flexion; Wrist Curl offers wrist curls first, not its opposite or a hang',()=>{
  home();const n=swapNames('s_neck_extension');
  ok(n.length&&!n.some(x=>/Lateral/.test(x)),n.join(', '));
  const w=swapNames('s_wrist_curl').slice(0,4);
  ok(w.length===4&&w.every(x=>/Wrist Curl/.test(x)&&!/Reverse/.test(x)),w.join(', '));
});
t('X9 — Seated Cable Row: a pulldown or pull-up is never offered as «same»',()=>{
  home();
  const c=A.swapCandidates('s_seated_cable_row',{busy:true});
  const v=c.filter(x=>A.exPat(A.exById(x.id))==='vpull'&&x.why.indexOf('same')>=0).map(x=>N(x.id));
  ok(!v.length,v.join(', '));
  ok(A.exPat(A.exById(c[0].id))==='hpull','first '+N(c[0].id));
});
t('X14 — planks held, not repped: Feet Elevated Plank, Extended Plank, Side Plank with Leg Lift, Spanish Squat',()=>{
  ['s_elevated_feet_plank','s_extended_plank','s_side_plank_with_leg_lift','s_spanish_squat'].forEach(id=>is(A.exTrack(A.exById(id)),'time',id));
});
t('X16 — Seated Leg Curl busy: the lying leg curl is still offered, first among the machines',()=>{
  home();const l=swapNames('s_seated_leg_curl',{busy:true});
  ok(l.indexOf('Lying Leg Curl')>=0&&l.indexOf('Lying Leg Curl')<3,l.join(', '));
});
t('X17 — Cable Fly busy: Svend Press and Around The World are not among the first five',()=>{
  home();const l=swapNames('s_cable_fly',{busy:true}).slice(0,A.SWAP_SHOW);
  ok(l.indexOf('Svend Press')<0&&l.indexOf('Around The World')<0,l.join(', '));
});
t('X11 X13 X15 X18 — the rows the audit named book the muscles their sources say',()=>{
  const r=n=>A.CAT.find(x=>x.name===n);
  ['Low Bar Squat','Zercher Squat','Safety Bar Squat'].forEach(n=>ok(r(n).sec.indexOf('back')<0,n+' books the lats'));
  is(r('Diamond Push Up').pri,['triceps','chest'],'diamond');
  is(r('Battle Ropes').pri,[],'battle ropes');is(A.exTrack(r('Battle Ropes')),'dur','battle ropes track');
  ok(r('Sit Up').sec.indexOf('quads')<0&&r('Decline Sit Up').sec.indexOf('quads')<0,'sit-ups book the quads');
  ok(r('Decline Machine Press').sec.indexOf('fdelt')>=0,'decline machine press');
  ok(r('Decline Dumbbell Fly').sec.indexOf('fdelt')>=0,'decline fly');
  is(r('Barbell Spider Curl').sec,r('Spider Curl').sec,'spider curls');
  is(r('Ab Wheel').sec,r('Barbell Rollout').sec,'rollouts');
  is(r('Full Squat').len,r('Back Squat').len,'full squat len');
});
t('X20 — searching a muscle by its name finds its movements: obliques, lower back, adductors, привідні',()=>{
  [['obliques','s_russian_twist'],['lower back','s_back_extension'],['adductors','s_hip_adduction_machine'],['привідні','s_hip_adduction_machine']].forEach(([q,id])=>{
    const l=A.searchEx(q).map(e=>e.id);ok(l.indexOf(id)>=0,q+': '+l.slice(0,6).join(', '))});
});

(async()=>{})();
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
