/* OVERHUMAN — the weight-pace note says which way the weight went.

   What Ivan saw (statistics audit U4, U5, N23): on a bulk the Analysis card
   read "Weight is not rising · −1.39 kg/week · 1.64% of bodyweight", and its
   sheet said "The trend is flat, so intake covers expenditure and no more".
   The weight was falling 1.39 kg a week, and the percent had lost its minus.
   The mirror case on a cut: a rising weight was called "barely moving".

   Real data only. The bulk is the owner's real weigh-ins
   (test/fixtures/real/hevy-bodyweight-anon.json, the last one today). Worked
   by hand in test/weight-pace.test.js: −1.39259 kg a week, −1.6357 % of
   85.1375 kg → shown −1.39 and −1.64.

   The cut is the owner's Hevy measurements (hevy-measures-anon.csv), the 21
   days ending 21 Nov 2025, placed so that day is today. Inside the window, as
   (day since the window opened, kg):
     (0,87.7) (1,84.2) (15,88.2) (16,88.8) (21,89.0)
   mean x = 53/5 = 10.6, mean y = 437.9/5 = 87.58
   Sxy = 55.26, Sxx = 361.2, slope = 0.152990 kg a day → +1.07093 kg a week
   share = 1.07093 / 87.58 = +1.2228 % → shown +1.07 and +1.22
   The recommended cut asks for a loss, so this is a miss on the wrong side.

     node test/coach-pace-direction.test.js                                  */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/exercise-videos.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/session-time.js','domain/coach.js','domain/explain.js','domain/swap.js','domain/weekly.js','domain/compare.js','domain/stats.js','domain/draft.js','domain/recovery.js',
  'data/strings/coach.js','data/strings/cmp.js','data/strings/mus.js','data/strings/food.js'];
function boot(lang){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    navigator:{languages:[lang==='en'?'en-US':'uk-UA']}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  try{ctx.__api.normalizeFood()}catch(e){}
  ctx.__api.__ctx=ctx;
  return ctx.__api;
}
/* Put a function in the booted page's place of one of its own. */
function vmSet(B,name,fn){B.__ctx.__fn=fn;vm.runInContext(name+'=__fn',B.__ctx)}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const BW=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-bodyweight-anon.json'),'utf8')).weighins;
/* hevy-measures-anon.csv: "13 May 2025, 00:00",88,… — the weight column. */
const MON={Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11};
const MEAS=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-measures-anon.csv'),'utf8').split('\n').slice(1)
  .map(l=>/^"(\d+) (\w+) (\d+), [^"]*",([\d.]*),/.exec(l)).filter(m=>m&&m[4])
  .map(m=>({t:Date.UTC(+m[3],MON[m[2]],+m[1]),kg:+m[4]}));
const END=Date.UTC(2025,10,21);
const RISING=MEAS.filter(w=>w.t<=END).map(w=>({daysAgo:Math.round((END-w.t)/864e5),kg:w.kg}));

function run(lang,goal,weighins){
  const B=boot(lang);
  B.ST.sessions=[{id:'a',date:B.today(),entries:[]}];
  B.ST.profile.goal=goal;
  B.ST.profile.bw=[];
  weighins.forEach(w=>B.addBW(w.kg,B.addDays(B.today(),-w.daysAgo)));
  const p=B.weightPace(), notes=B.coach().filter(x=>/^(cut|bulk)/.test(x.code));
  return{B,p,notes,text:B.weightPaceText(p)};
}

/* The figures, worked out by hand above. */
t('the bulk window is the hand-computed −1.39 kg and −1.64 % a week; the cut window +1.07 kg and +1.22 %',()=>{
  const a=run('en','bulk',BW).p, b=run('en','cut',RISING).p;
  ok(Math.abs(a.perWeek-(-1.39259))<5e-5&&Math.abs(a.pct-(-1.6357))<1e-4,JSON.stringify(a));
  ok(Math.abs(b.perWeek-1.07093)<5e-5&&Math.abs(b.pct-1.2228)<1e-4,JSON.stringify(b));
  is(b.n,5,'weigh-ins in the cut window');
});

t('the percent carries the minus of the kilograms: −1.39 kg/week · −1.64% of bodyweight, not 1.64%',()=>{
  is(run('en','bulk',BW).text,'−1.39 kg/week · −1.64% of bodyweight');
  is(run('uk','bulk',BW).text,'−1,39 кг/тиждень · −1,64% ваги');
  is(run('en','cut',RISING).text,'+1.07 kg/week · +1.22% of bodyweight');
});

t('a bulk with the weight falling 1.39 kg a week is not called "not rising", and its sheet does not say the trend is flat',()=>{
  ['en','uk'].forEach(lang=>{
    const r=run(lang,'bulk',BW);
    is(r.notes.length,1,lang+' pace notes: '+r.notes.map(x=>x.code).join());
    const n=r.notes[0];
    is(n.code,'bulkdown',lang);
    is(n.t,lang==='en'?'Weight is falling on a bulk':'На масонаборі вага падає',lang+' title');
    ok(n.s.indexOf(r.text)===0,lang+' line: '+n.s);
    ok(!/not rising|flat|не зростає|рівний|стоїть/i.test(n.t+' '+n.p),lang+' still says flat: '+n.t+' / '+n.p);
    ok(lang==='en'?/falling/.test(n.p):/падає/.test(n.p),lang+' sheet: '+n.p);
    /* The general advice under the "why" button is about a falling weight too. */
    const x=r.B.explainTemplate(n);
    ok(x&&!/level|flat|стоїть|рівн/i.test(x.why),lang+' why: '+(x&&x.why));
    ok(lang==='en'?/going down/.test(x.why):/знижується/.test(x.why),lang+' why: '+x.why);
    ok(x.do.length>=1&&x.do.every(d=>!/^coach\./.test(d)),lang+' an action is a bare key: '+x.do.join(' | '));
  });
});

t('a cut with the weight rising 1.07 kg a week is not called "barely moving"',()=>{
  ['en','uk'].forEach(lang=>{
    const r=run(lang,'cut',RISING);
    is(r.notes.length,1,lang+' pace notes: '+r.notes.map(x=>x.code).join());
    const n=r.notes[0];
    is(n.code,'cutup',lang); is(n.k,'bad',lang+' severity');
    is(n.t,lang==='en'?'Weight is rising on a cut':'На сушці вага зростає',lang+' title');
    ok(!/barely|flat|майже не|рівний/i.test(n.t+' '+n.p),lang+' still says flat: '+n.t+' / '+n.p);
    const x=r.B.explainTemplate(n);
    ok(x&&(lang==='en'?/going up/.test(x.why):/зростає/.test(x.why)),lang+' why: '+(x&&x.why));
  });
});

t('a weight that did not move keeps the flat notes, which are true for it',()=>{
  const flat=BW.map(w=>({daysAgo:w.daysAgo,kg:85}));
  is(run('en','bulk',flat).notes[0].code,'bulkslow');
  is(run('en','cut',flat).notes[0].code,'cutslow');
  is(run('en','bulk',flat).text,'0 kg/week · 0% of bodyweight');
});

/* The slow side (U4, still open after the first fix): a loss on a cut that
   is slower than the band read "Weight is barely moving … the trend is
   flat", a slow gain on a bulk "Weight is not rising … the trend is flat".
   The cut is real: the owner's Hevy measurements, the 21 days ending 27 Sep
   2025 placed so that day is today, as (days ago, kg):
     (17,86.3) (16,85.9) (14,86.1) (13,86.2) (4,86.5) (3,85.9) (0,86.0)
   x = 20 − days ago: 3 4 6 7 16 17 20, mean 73/7; mean y = 602.9/7 = 86.12857
   Sxy = −4.1/7 = −0.585714, Sxx = 2056/7 = 293.714
   slope −0.0019942 kg a day → −0.013959 kg a week, −0.0162 % of 86.13
   → shown −0.01 kg/week · −0.02%: falling, below the cut's band. */
const SLOW_CUT=[[17,86.3],[16,85.9],[14,86.1],[13,86.2],[4,86.5],[3,85.9],[0,86.0]].map(([d,kg])=>({daysAgo:d,kg}));
t('a cut losing 0.01 kg a week is "falling slower than the target pace", not "barely moving … flat"',()=>{
  ['en','uk'].forEach(lang=>{
    const r=run(lang,'cut',SLOW_CUT);
    ok(Math.abs(r.p.perWeek-(-0.013959))<5e-6,JSON.stringify(r.p));
    is(r.text,lang==='en'?'−0.01 kg/week · −0.02% of bodyweight':'−0,01 кг/тиждень · −0,02% ваги');
    is(r.notes.map(x=>x.code).join(),'cutunder',lang);
    const n=r.notes[0];
    is(n.t,lang==='en'?'Weight is falling slower than the target pace':'Вага знижується повільніше за цільовий темп');
    is(n.k,'warn');
    ok(!/barely|flat|майже не|рівний/i.test(n.t+' '+n.p),lang+' still says flat: '+n.p);
    const x=r.B.explainTemplate(n);
    ok(x&&x.do.length&&x.do.every(d=>!/^coach\./.test(d))&&!/level|flat|стоїть|рівн/i.test(x.why),lang+' why: '+(x&&x.why));
  });
});
/* No real weigh-ins hold a bulk that gains slower than the band by more than
   the scale's own noise (every 21-day window of both real files was tried:
   such a slow gain reads "edge", inside the band). The branch is held here on
   the same real window turned over (172 − kg: +0.013959 kg a week, the same
   scatter), with the food engine's verdict given as 'slow' — dietPace is the
   nutrition engine's and has its own tests; what is under test is the note
   the coach writes for a slow gain. */
t('a bulk gaining slower than the target pace is "rising slower", not "not rising … flat"',()=>{
  ['en','uk'].forEach(lang=>{
    const B=boot(lang);
    B.ST.sessions=[{id:'a',date:B.today(),entries:[]}]; B.ST.profile.goal='bulk'; B.ST.profile.bw=[];
    SLOW_CUT.forEach(w=>B.addBW(+(172-w.kg).toFixed(1),B.addDays(B.today(),-w.daysAgo)));
    const real=B.dietPace;
    vmSet(B,'dietPace',function(o){const r=real(o);return Object.assign({},r,{status:'slow'})});
    const n=B.coach().filter(x=>/^(cut|bulk)/.test(x.code));
    is(B.weightPaceText(B.weightPace()),lang==='en'?'+0.01 kg/week · +0.02% of bodyweight':'+0,01 кг/тиждень · +0,02% ваги');
    is(n.map(x=>x.code).join(),'bulkunder',lang);
    is(n[0].t,lang==='en'?'Weight is rising slower than the target pace':'Вага зростає повільніше за цільовий темп');
    ok(!/not rising|flat|не зростає|рівний|стоїть/i.test(n[0].t+' '+n[0].p),lang+' still says flat: '+n[0].p);
  });
});

console.log('\n'+pass+' passed, '+fail+' failed');
/* Oddity 15 (27 Dec): «There is no deficit right now» was said of a rise the scale's own noise could make. Worked out by
   hand from the real weigh-ins (least squares over the 21 days to the day, se of the slope as in weightPace):
     to 31 Oct 2025, 10 weigh-ins: +0.13 kg/week, se 0.15 — within the noise;
     to 16 Nov 2025,  6 weigh-ins: +0.71 kg/week, se 0.57 — beyond it.
   MacroFactor and the RP Diet app judge the trend, not one slope the swings could make. */
const upTo=end=>MEAS.filter(w=>w.t<=end).map(w=>({daysAgo:Math.round((end-w.t)/864e5),kg:w.kg}));
t('a cut whose weight rises by less than the scale\'s noise is "not clear yet", not "no deficit"',()=>{
  ['en','uk'].forEach(lang=>{
    const r=run(lang,'cut',upTo(Date.UTC(2025,9,31)));
    is(+r.p.perWeek.toFixed(2),0.13,lang+' pace'); is(+r.p.se.toFixed(2),0.15,lang+' se');
    is(r.notes.length,1,lang+' pace notes: '+r.notes.map(x=>x.code).join());
    const n=r.notes[0];
    is(n.code,'cutnoise',lang); is(n.k,'warn',lang+' severity');
    ok(!/no deficit|дефіциту зараз немає|дефіциту немає/i.test(n.t+' '+n.p),lang+' still says no deficit: '+n.p);
    ok(n.s.indexOf(lang==='en'?'±0.15 kg/week':'±0,15 кг/тиждень')>=0,lang+' line: '+n.s);
    ok(n.p.indexOf(lang==='en'?'+0.13 kg':'+0,13 кг')>=0&&/3–4/.test(n.p),lang+' sheet: '+n.p);
    const x=r.B.explainTemplate(n);
    ok(x&&x.why&&x.do.length===3&&x.do.every(d=>!/^coach\./.test(d)),lang+' explain: '+JSON.stringify(x));
  });
});
t('a cut whose weight rises beyond the scale\'s noise still says there is no deficit, with the noise on its line',()=>{
  ['en','uk'].forEach(lang=>{
    const r=run(lang,'cut',upTo(Date.UTC(2025,10,16)));
    is(+r.p.perWeek.toFixed(2),0.71,lang+' pace'); is(+r.p.se.toFixed(2),0.57,lang+' se');
    const n=r.notes[0];
    is(n&&n.code,'cutup',lang);
    ok(n.s.indexOf(lang==='en'?'±0.57 kg/week':'±0,57 кг/тиждень')>=0,lang+' line: '+n.s);
  });
});

process.exit(fail?1:0);
