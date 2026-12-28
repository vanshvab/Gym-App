/* OVERHUMAN — the weight-pace note says which way the weight went.

   What Ivan saw (statistics audit U4, U5, N23): on a bulk the Analysis card
   read "Weight is not rising" with a loss of more than a kilogram a week beside it, and its
   sheet said "The trend is flat, so intake covers expenditure and no more".
   The weight was falling, and the percent had lost its minus.
   The mirror case on a cut: a rising weight was called "barely moving".

   The bulk is a person's made-up weigh-ins
   (test/fixtures/made/bodyweight.json, the last one today). Worked
   by hand in test/weight-pace.test.js: −1.31922 kg a week, −1.6597 % of
   79.4875 kg → shown −1.32 and −1.66.

   The cut is the weigh-ins of hevy-measures.csv, the 21
   days ending 14 Sep 2025, placed so that day is today. Inside the window, as
   (day since the window opened, kg):
     (2,80.6) (9,81.3) (12,80.4) (17,81.4) (21,81.4)
   mean x = 61/5 = 12.2, mean y = 405.1/5 = 81.02
   Sxy = 8.68, Sxx = 214.8, slope = 0.040410 kg a day → +0.28287 kg a week
   share = 0.28287 / 81.02 = +0.3491 % → shown +0.28 and +0.35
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

const BW=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','made','bodyweight.json'),'utf8')).weighins;
/* hevy-measures.csv: "13 May 2025, 00:00",88,… — the weight column. */
const MON={Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11};
const MEAS=fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-measures.csv'),'utf8').split('\n').slice(1)
  .map(l=>/^"(\d+) (\w+) (\d+), [^"]*",([\d.]*),/.exec(l)).filter(m=>m&&m[4])
  .map(m=>({t:Date.UTC(+m[3],MON[m[2]],+m[1]),kg:+m[4]}));
const END=Date.UTC(2025,8,14);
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
t('the bulk window is the hand-computed −1.32 kg and −1.66 % a week; the cut window +0.28 kg and +0.35 %',()=>{
  const a=run('en','bulk',BW).p, b=run('en','cut',RISING).p;
  ok(Math.abs(a.perWeek-(-1.31922))<5e-5&&Math.abs(a.pct-(-1.65965))<1e-4,JSON.stringify(a));
  ok(Math.abs(b.perWeek-0.28287)<5e-5&&Math.abs(b.pct-0.34913)<1e-4,JSON.stringify(b));
  is(b.n,5,'weigh-ins in the cut window');
});

t('the percent carries the minus of the kilograms: −1.32 kg/week · −1.66% of bodyweight, not 1.66%',()=>{
  is(run('en','bulk',BW).text,'−1.32 kg/week · −1.66% of bodyweight');
  is(run('uk','bulk',BW).text,'−1,32 кг/тиждень · −1,66% ваги');
  is(run('en','cut',RISING).text,'+0.28 kg/week · +0.35% of bodyweight');
});

t('a bulk with the weight falling 1.32 kg a week is not called "not rising", and its sheet does not say the trend is flat',()=>{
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

t('a cut with the weight rising 0.28 kg a week is not called "barely moving"',()=>{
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
   The cut is made up, as (days ago, kg):
     (18,78.0) (15,77.7) (13,78.2) (11,77.9) (6,78.3) (2,77.6) (0,78.0)
   x = 21 − days ago: 3 6 8 10 15 19 21, mean 82/7; mean y = 545.7/7 = 77.95714
   Sxy = 6391.7 − 82 × 545.7 / 7 = −0.785714, Sxx = 1236 − 82² / 7 = 275.429
   slope −0.0028527 kg a day → −0.019969 kg a week, −0.0256 % of 77.96
   → shown −0.02 kg/week · −0.03%: falling, below the cut's band. */
const SLOW_CUT=[[18,78.0],[15,77.7],[13,78.2],[11,77.9],[6,78.3],[2,77.6],[0,78.0]].map(([d,kg])=>({daysAgo:d,kg}));
t('a cut losing 0.02 kg a week is "falling slower than the target pace", not "barely moving … flat"',()=>{
  ['en','uk'].forEach(lang=>{
    const r=run(lang,'cut',SLOW_CUT);
    ok(Math.abs(r.p.perWeek-(-0.019969))<5e-6,JSON.stringify(r.p));
    is(r.text,lang==='en'?'−0.02 kg/week · −0.03% of bodyweight':'−0,02 кг/тиждень · −0,03% ваги');
    is(r.notes.map(x=>x.code).join(),'cutunder',lang);
    const n=r.notes[0];
    is(n.t,lang==='en'?'Weight is falling slower than the target pace':'Вага знижується повільніше за цільовий темп');
    is(n.k,'warn');
    ok(!/barely|flat|майже не|рівний/i.test(n.t+' '+n.p),lang+' still says flat: '+n.p);
    const x=r.B.explainTemplate(n);
    ok(x&&x.do.length&&x.do.every(d=>!/^coach\./.test(d))&&!/level|flat|стоїть|рівн/i.test(x.why),lang+' why: '+(x&&x.why));
  });
});
/* No 21-day window of the files holds a bulk that gains slower than the band by
   more than the scale's own noise (such a slow gain reads "edge", inside the
   band). The branch is held here on
   the same window turned over (157 − kg: +0.019969 kg a week, the same
   scatter), with the food engine's verdict given as 'slow' — dietPace is the
   nutrition engine's and has its own tests; what is under test is the note
   the coach writes for a slow gain. */
t('a bulk gaining slower than the target pace is "rising slower", not "not rising … flat"',()=>{
  ['en','uk'].forEach(lang=>{
    const B=boot(lang);
    B.ST.sessions=[{id:'a',date:B.today(),entries:[]}]; B.ST.profile.goal='bulk'; B.ST.profile.bw=[];
    SLOW_CUT.forEach(w=>B.addBW(+(157-w.kg).toFixed(1),B.addDays(B.today(),-w.daysAgo)));
    const real=B.dietPace;
    vmSet(B,'dietPace',function(o){const r=real(o);return Object.assign({},r,{status:'slow'})});
    const n=B.coach().filter(x=>/^(cut|bulk)/.test(x.code));
    is(B.weightPaceText(B.weightPace()),lang==='en'?'+0.02 kg/week · +0.03% of bodyweight':'+0,02 кг/тиждень · +0,03% ваги');
    is(n.map(x=>x.code).join(),'bulkunder',lang);
    is(n[0].t,lang==='en'?'Weight is rising slower than the target pace':'Вага зростає повільніше за цільовий темп');
    ok(!/not rising|flat|не зростає|рівний|стоїть/i.test(n[0].t+' '+n[0].p),lang+' still says flat: '+n[0].p);
  });
});

console.log('\n'+pass+' passed, '+fail+' failed');
/* Oddity 15 (27 Dec): «There is no deficit right now» was said of a rise the scale's own noise could make. Worked out by
   hand from the weigh-ins (least squares over the 21 days to the day, se of the slope as in weightPace):
     to 25 Sep 2025, 6 weigh-ins: +0.18 kg/week, se 0.23 — within the noise;
     to 2 Oct 2025,  6 weigh-ins: +0.33 kg/week, se 0.23 — beyond it.
   MacroFactor and the RP Diet app judge the trend, not one slope the swings could make. */
const upTo=end=>MEAS.filter(w=>w.t<=end).map(w=>({daysAgo:Math.round((end-w.t)/864e5),kg:w.kg}));
t('a cut whose weight rises by less than the scale\'s noise is "not clear yet", not "no deficit"',()=>{
  ['en','uk'].forEach(lang=>{
    const r=run(lang,'cut',upTo(Date.UTC(2025,8,25)));
    is(+r.p.perWeek.toFixed(2),0.18,lang+' pace'); is(+r.p.se.toFixed(2),0.23,lang+' se');
    is(r.notes.length,1,lang+' pace notes: '+r.notes.map(x=>x.code).join());
    const n=r.notes[0];
    is(n.code,'cutnoise',lang); is(n.k,'warn',lang+' severity');
    ok(!/no deficit|дефіциту зараз немає|дефіциту немає/i.test(n.t+' '+n.p),lang+' still says no deficit: '+n.p);
    ok(n.s.indexOf(lang==='en'?'±0.23 kg/week':'±0,23 кг/тиждень')>=0,lang+' line: '+n.s);
    ok(n.p.indexOf(lang==='en'?'+0.18 kg':'+0,18 кг')>=0&&/3–4/.test(n.p),lang+' sheet: '+n.p);
    const x=r.B.explainTemplate(n);
    ok(x&&x.why&&x.do.length===3&&x.do.every(d=>!/^coach\./.test(d)),lang+' explain: '+JSON.stringify(x));
  });
});
t('a cut whose weight rises beyond the scale\'s noise still says there is no deficit, with the noise on its line',()=>{
  ['en','uk'].forEach(lang=>{
    const r=run(lang,'cut',upTo(Date.UTC(2025,9,2)));
    is(+r.p.perWeek.toFixed(2),0.33,lang+' pace'); is(+r.p.se.toFixed(2),0.23,lang+' se');
    const n=r.notes[0];
    is(n&&n.code,'cutup',lang);
    ok(n.s.indexOf(lang==='en'?'±0.23 kg/week':'±0,23 кг/тиждень')>=0,lang+' line: '+n.s);
  });
});

process.exit(fail?1:0);
