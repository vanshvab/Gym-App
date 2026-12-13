/* OVERHUMAN — the nutrition notes say the numbers the engine used
   (claude/qa/algo-audit-nutrition.md, N4 and N10).

   N4. The floor's notes printed a literal "30 kcal per kg of fat-free mass"
   whatever the floor was built on — 25 for a man once training is measured,
   35 for a woman (30 + 5 set aside for training) — and the "no body-fat
   estimate" note told everyone the floor was counted "from the whole weight,
   as if there were no fat", which is true only when no sex is stated.
   N10. The check-in said "the phase is under two weeks old … correction starts
   in the third week" and "over 14 days" while the window is 28 days.

   Numbers by hand:
   · the owner, real history (test/real-nutrition.js, 9 Aug 2025): trend
     86.89 kg (per-day trend, 0f0bfbf), measured training 569 kcal a day
     (test/cut-floor-training.test.js); floor 25 × 0.85 × 86.89 + 569 = 2 415;
     the cold-start estimate (10 × 86.89 + 6.25 × 181 − 150 + 5) × 1.55 → 2 880;
     recommended cut asks 2 880 − 86.89 × 0.006 × 1 100 = 2 307 → stopped at
     the floor.
   · a woman, 61 kg, no body-fat figure, nothing measured (no woman's history
     is among the fixtures; the numbers are the published constants):
     (30 + 5) × 0.78 × 61 = 1 665.3 → 1 665 kcal, 35 kcal per kg.

     node test/nutrition-texts.test.js                                         */
const {lifter,boot}=require('./real-nutrition.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const num=s=>String(s).replace(/[\s  ,]/g,'');      // "2,428" / "2 428" → "2428"

t('the owner\'s stop names 25 per kg plus his measured training, 569 kcal, and the floor 2 415',()=>{
  const A=lifter('2025-08-09');
  const tg=A.dietTarget({tdee:2880,weight:86.89,kind:'cut',pct:0.6,sex:'m',exKcal:A.measuredExKcal()});
  ok(tg.stop&&tg.stop.code==='ea','stopped');
  const n=A.stopNote(tg.stop), p=num(n.p);
  ok(/25kcalperkilogram/.test(p)&&/569kcal/.test(p)&&/2415kcal/.test(p),n.p);
  ok(!/30kcal/.test(p),'no literal 30: '+n.p);
  ok(/85%/.test(n.p),'says the lean build assumed: '+n.p);
});
t('a woman without a body-fat figure: 35 per kg, 5 of them set aside, floor 1 665',()=>{
  const A=boot('2025-08-09T15:30:00');A.ST.profile.sex='f';
  const tg=A.dietTarget({tdee:1860,weight:61,kind:'cut',pct:0.6,sex:'f'});
  ok(tg.stop&&tg.stop.floor===1665,'floor '+(tg.stop&&tg.stop.floor));
  const p=num(A.stopNote(tg.stop).p);
  ok(/35kcalperkilogram/.test(p)&&/\(5of/.test(p)&&/1665kcal/.test(p),p);
});
t('"no body-fat estimate": a man is told the lean build assumed, only no sex reads "whole weight"',()=>{
  const A=boot('2025-08-09T15:30:00');
  const f=sex=>A.dietPhaseFlags({kind:'cut',preset:'rec',weeksIn:3,sex,bf:null}).find(x=>x.code==='noBodyFat');
  ok(/85%/.test(f('m').p)&&!/whole weight/.test(f('m').p),f('m').p);
  ok(/78%/.test(f('f').p),f('f').p);
  ok(/whole weight/.test(f('').p),f('').p);
});
t('day 20 of a phase with a 28-day window: the note says 20 days, 28, and not "two weeks"',()=>{
  const A=boot('2025-08-09T15:30:00');
  const n=A.checkInNote({why:'settling',gap:0,step:0},{daysIn:20,window:28});
  ok(/20 days old/.test(n.p)&&/28-day/.test(n.p)&&/28 days old/.test(n.p)&&!/two weeks/.test(n.p),n.p);
});
t('a held check-in names the window it measured over, not "14 days"',()=>{
  const A=boot('2025-08-09T15:30:00');
  const a=A.checkInNote({why:'held',doubt:'contra',pred:-0.45,gap:-300,step:0},{daysIn:60,window:28});
  const b=A.checkInNote({why:'held',doubt:'huge',gap:-450,step:0},{daysIn:60,window:28});
  ok(/over 28 days/.test(a.p)&&!/14/.test(a.p),a.p);
  ok(/Over 28 days/.test(b.p)&&/450 kcal/.test(b.p)&&!/14/.test(b.p),b.p);
});
t('the pace stays "too early" for as long as the model waits, and says how long',()=>{
  const A=boot('2025-08-09T15:30:00');
  const pc=A.dietPace({kind:'cut',preset:'rec',weight:87,rate:-0.5,rateSe:0.1,daysIn:20,window:28});
  const l=A.dietPaceLine(pc);
  ok(l.code==='early'&&/first 28 days/.test(l.p)&&!/two weeks/.test(l.p),l.p);
});
t('Ukrainian: the same notes in Ukrainian, with the numbers',()=>{
  const A=boot('2025-08-09T15:30:00','uk-UA');
  const n=A.checkInNote({why:'settling',gap:0,step:0},{daysIn:20,window:28});
  ok(/Фаза триває 20 днів/.test(n.p)&&/28-денне/.test(n.p),n.p);
  const tg=A.dietTarget({tdee:1860,weight:61,kind:'cut',pct:0.6,sex:'f'});
  A.ST.profile.sex='f';
  ok(/35 ккал/.test(A.stopNote(tg.stop).p),A.stopNote(tg.stop).p);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
