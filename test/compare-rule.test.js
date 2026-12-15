/* OVERHUMAN — one rule for every comparison (domain/compare.js)

   Ivan, 15 Dec 2026, approved word for word («ок»), then «По всіх неточностях
   і помилках - треба все виправити»:
     · compare inside the period the person chose, against the average of
       several finished weeks or months, not one neighbouring one;
     · an unfinished week or month only against the same days, or "so far";
     · too little data: no line;
     · green and red only where there is a target; sets, volume, time and
       steps never.

   What this holds:
     1. property checks: cmpPeriod() on 400 seeded random histories against an
        independent formula written below from the rule's words (its own
        calendar arithmetic, no helper of the app);
     2. edge cases worked by hand: an empty week before, a part month, too
        little data, a column before the first record, a daily reading with
        too few days, a target present or absent, a rule with or without a
        register id, the words in both languages;
     3. mutation: each defect the audit found is put back into a copy of
        compare.js — a one-point baseline, the open column compared whole,
        the same-days window read as the whole column, colour without a
        target, sets coloured, the silence floor dropped, a baseline before the
        record began — and the property checks must go red on it;
     4. the guard: public/js/ui, public/js/domain and public/js/data/strings are
        scanned for comparisons built outside compare.js — an arrow ▲ ▼ ↑ ↓ in
        code, or a judging class ('ok' 'warn' 'bad' 'good' 'up' 'down') chosen
        by a sign or threshold test (d>0?'ok':…). Today's lines are listed in
        test/compare-rule.baseline.json: `offenders` (the audit's findings, to
        be moved onto the rule by their zones) and `allowed` (checked: judged
        against a target, or not a comparison). A line found in neither is
        red. A listed line that is gone is red until `--shrink` drops it. The
        baseline may only get shorter (CEILING below).

     node test/compare-rule.test.js            the checks
     node test/compare-rule.test.js --report   the guard's lines, by file, with line numbers
     node test/compare-rule.test.js --shrink   drop listed lines that are gone (refuses if anything is new)

   What the guard cannot see: a comparison written with no arrow and no sign
   test (a word "more" chosen by an if, a colour picked through a lookup
   table), or one in index.html CSS. The spec docs/team/specs/compare-rule.md
   lists the audit's findings the scan does not catch, so they are not lost. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const BASE=path.join(__dirname,'compare-rule.baseline.json');
const CEILING={offenders:15,allowed:10};

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function near(a,b,m){if(a==null||b==null?a!==b:Math.abs(a-b)>1e-9)throw new Error((m?m+': ':'')+'got '+a+' want '+b)}

/* ---------- boot ---------- */
const FILES=['core/dates.js','core/lang.js','data/strings/cmp.js','domain/compare.js'];
function boot(srcOverride){
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,isFinite,isNaN,navigator:{languages:['en-GB']}};
  vm.createContext(ctx);
  const src=FILES.map(f=>f==='domain/compare.js'&&srcOverride!=null?srcOverride:fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+'};',ctx);
  ctx.__api.ctx=ctx;
  return ctx.__api;
}
const SRC=fs.readFileSync(path.join(JS,'domain','compare.js'),'utf8');

/* ---------- the independent formula ----------
   Written from the rule, not from compare.js: days are whole numbers from
   Date.UTC, a week is the Monday-to-Sunday block holding the day, a month the
   calendar month. Sums only (the daily-reading mean is checked by hand below). */
const DAY=864e5;
const dn=s=>Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10))/DAY;
const ds=n=>new Date(n*DAY).toISOString().slice(0,10);
function refCols(T,by,cols){
  const t=dn(T), out=[];
  if(by==='w'){
    const mon=t-((new Date(t*DAY).getUTCDay()+6)%7);
    for(let j=cols-1;j>=0;j--)out.push({a:mon-7*j,b:mon-7*j+6});
  }else{
    const d=new Date(t*DAY), y=d.getUTCFullYear(), m=d.getUTCMonth();
    for(let j=cols-1;j>=0;j--){const a=Date.UTC(y,m-j,1)/DAY, b=Date.UTC(y,m-j+1,1)/DAY-1;out.push({a,b})}
  }
  return out;
}
function ref(series,by,cols,T,since){
  const t=dn(T), pts=series.filter(p=>dn(p.date)<=t).map(p=>({d:dn(p.date),v:p.v}));
  if(!pts.length)return null;
  const s0=since?dn(since):Math.min(...pts.map(p=>p.d));
  const C=refCols(T,by,cols);
  const tot=(a,b)=>{let n=0,v=0;pts.forEach(p=>{if(p.d>=a&&p.d<=b){n++;v+=p.v}});return n?v:null};
  const done=C.filter(c=>c.b<t&&c.a>=s0).map(c=>({a:c.a,b:c.b,v:tot(c.a,c.b)})).filter(c=>c.v!=null);
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
  const r={n:done.length,avg:done.length>=2?mean(done.map(c=>c.v)):null,last:null,baseAvg:null,baseN:0,delta:null,soFar:null};
  if(done.length){
    const l=done[done.length-1];r.last={from:ds(l.a),to:ds(l.b),value:l.v};
    const b=done.slice(0,-1);
    if(b.length>=3){r.baseAvg=mean(b.map(c=>c.v));r.baseN=b.length;r.delta=l.v-r.baseAvg}
  }
  const o=C[C.length-1];
  if(o.a>=s0){
    const v=tot(o.a,t);
    if(v!=null){
      const k=t-o.a+1, same=done.map(c=>tot(c.a,Math.min(c.a+k-1,c.b))||0);
      r.soFar={days:k,value:v,sameN:same.length,sameDaysBefore:same.length>=3?mean(same):null};
    }
  }
  if(r.avg==null&&r.delta==null&&!r.soFar)return null;
  return r;
}

/* seeded histories: training blocks with whole empty weeks between them */
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
function history(R){
  const T=ds(dn('2025-01-01')+Math.floor(R()*900)), t=dn(T), out=[];
  let d=t-Math.floor(R()*420)-1;
  while(d<=t){
    if(R()<0.12){d+=7+Math.floor(R()*21);continue}            // a break: one to four weeks with nothing
    if(R()<0.45)out.push({date:ds(d),v:1+Math.floor(R()*30)});
    d++;
  }
  return{T,series:out};
}
const PERS=[['4w','w',4],['12w','w',12],['6m','w',26],['1y','m',12],[{by:'w',cols:6},'w',6],[{by:'m',cols:5},'m',5]];
function props(A,count){
  const R=rng(20261215), bad=[];
  for(let i=0;i<(count||400)&&bad.length<5;i++){
    const h=history(R), P=PERS[i%PERS.length], since=R()<0.3&&h.series.length?h.series[Math.floor(R()*h.series.length)].date:undefined;
    const unit=['sets','kcal','reps','volume'][i%4];
    let c;try{c=A.cmpPeriod({series:h.series,period:P[0],unit,today:h.T,since})}catch(e){bad.push('#'+i+' threw '+e.message);continue}
    const r=ref(h.series,P[1],P[2],h.T,since);
    const tag='#'+i+' '+JSON.stringify(P[0])+' today '+h.T+(since?' since '+since:'');
    if(!r){if(c!==null)bad.push(tag+': the rule has nothing to say, cmpPeriod said '+JSON.stringify(c));continue}
    if(!c){bad.push(tag+': cmpPeriod was silent, the rule says '+JSON.stringify(r));continue}
    const f=(a,b)=>a==null||b==null?a===b:Math.abs(a-b)<1e-9;
    if(c.n!==r.n||!f(c.avg,r.avg))bad.push(tag+': avg '+c.avg+'/'+c.n+' want '+r.avg+'/'+r.n);
    if(JSON.stringify(c.last)!==JSON.stringify(r.last))bad.push(tag+': last '+JSON.stringify(c.last)+' want '+JSON.stringify(r.last));
    if(c.last&&c.last.to>=h.T)bad.push(tag+': the open column was compared whole ('+c.last.from+'–'+c.last.to+')');
    if(c.baseN!==r.baseN||!f(c.baseAvg,r.baseAvg)||!f(c.delta,r.delta))bad.push(tag+': baseline '+c.baseAvg+'/'+c.baseN+' Δ'+c.delta+' want '+r.baseAvg+'/'+r.baseN+' Δ'+r.delta);
    const s=c.soFar, q=r.soFar;
    if(!!s!==!!q)bad.push(tag+': soFar '+JSON.stringify(s)+' want '+JSON.stringify(q));
    else if(s&&(s.days!==q.days||!f(s.value,q.value)||s.sameN!==q.sameN||!f(s.sameDaysBefore,q.sameDaysBefore)))
      bad.push(tag+': soFar '+JSON.stringify(s)+' want '+JSON.stringify(q));
    if(c.tone!=='neutral')bad.push(tag+': coloured '+c.tone+' with no target and no rule');
    /* the same history with a target: sets and volume stay without colour */
    if(unit==='sets'||unit==='volume'){
      const g=A.cmpPeriod({series:h.series,period:P[0],unit,today:h.T,since,target:{lo:1,hi:2}});
      if(g&&g.tone!=='neutral')bad.push(tag+': '+unit+' coloured '+g.tone+' against a target');
    }
  }
  return bad;
}

const A=boot();

/* ---------- 1. properties ---------- */
t('cmpPeriod agrees with the rule, worked independently, on 400 seeded histories',()=>{
  const bad=props(A);ok(!bad.length,bad.join('\n  '));
});

/* ---------- 2. edge cases, by hand ---------- */
/* Mondays of Nov–Dec 2026: 2, 9, 16, 23, 30 Nov; 7, 14 Dec. Today is Tue 15 Dec. */
const P=(date,v)=>({date,v});
t('an empty week before is left out, not compared with: 60 sets is held against 30/40/50, never against 0',()=>{
  /* Mondays: the first record opens its week, so that week is wholly recorded */
  const s=[P('2026-11-02',30),P('2026-11-09',40),P('2026-11-16',50),/* week of 23 Nov: nothing */P('2026-12-01',60)];
  /* the week of 7 Dec is also empty; the last finished week with data is 30 Nov–6 Dec */
  const c=A.cmpPeriod({series:s,period:'12w',unit:'sets',today:'2026-12-15'});
  is(c.last,{from:'2026-11-30',to:'2026-12-06',value:60});
  is([c.baseN,c.baseAvg,c.delta],[3,40,20],'(30+40+50)/3 = 40, 60 − 40 = 20');
  is(c.n,4);near(c.avg,45,'(30+40+50+60)/4');
  is(c.soFar,null,'nothing yet this week: no line, not "0 so far"');
  is(c.tone,'neutral');
});
t('a part month is compared only with the same days: 10 sets in 3 days of December, never with all of November',()=>{
  /* Sep: 1st 12 + 20th 40; Oct: 2nd 9 + 15th 50; Nov: 3rd 14 + 25th 84 (=98); Dec: 2nd 10 */
  const s=[P('2026-09-01',12),P('2026-09-20',40),P('2026-10-02',9),P('2026-10-15',50),P('2026-11-03',14),P('2026-11-25',84),P('2026-12-02',10)];
  const c=A.cmpPeriod({series:s,period:'1y',unit:'sets',today:'2026-12-03'});
  is(c.last,{from:'2026-11-01',to:'2026-11-30',value:98},'the month judged is November, finished');
  is([c.soFar.days,c.soFar.of,c.soFar.value],[3,31,10]);
  /* the first 3 days: Sep 12, Oct 9, Nov 14 → 35/3 */
  is(c.soFar.sameN,3);near(c.soFar.sameDaysBefore,35/3);near(c.soFar.delta,10-35/3);
  is(c.soFar.dir,'down');
  ok(c.soFar.sameDaysBefore!==98&&c.delta!==10-98,'December so far was held against November whole');
  /* November against Sep 52 and Oct 59: two months, under the floor of three → no line */
  is([c.baseN,c.delta,c.dir],[0,null,null]);
  near(c.avg,(52+59+98)/3);
});
t('a part week: Mon–Tue against Mon–Tue of the finished weeks, with a week trained later counting 0',()=>{
  const s=[P('2026-11-16',10),P('2026-11-19',30),P('2026-11-24',20),P('2026-12-02',25),P('2026-12-03',25),P('2026-12-14',8),P('2026-12-15',4)];
  const c=A.cmpPeriod({series:s,period:'4w',unit:'sets',today:'2026-12-15'});
  /* 4w = 23 Nov, 30 Nov, 7 Dec finished + 14 Dec open; 16 Nov is outside the period */
  is([c.soFar.days,c.soFar.value],[2,12]);
  /* Mon–Tue of 23 Nov: 20 (24th is a Tue); of 30 Nov: 0 (trained Wed–Thu); 7 Dec has no data and is left out */
  is(c.soFar.sameN,2,'two finished weeks with data');
  is(c.soFar.sameDaysBefore,null,'under three: the part week is "so far", with no comparison');
  is(c.n,2);is(c.avg,35,'(20+50)/2');is(c.delta,null);
});
t('too little data: one finished week says nothing; no data at all is null',()=>{
  is(A.cmpPeriod({series:[],period:'12w',unit:'sets',today:'2026-12-15'}),null);
  is(A.cmpPeriod({series:[P('2026-12-20',5)],period:'12w',unit:'sets',today:'2026-12-15'}),null,'a point after today');
  const one=A.cmpPeriod({series:[P('2026-12-08',30)],period:'12w',unit:'sets',today:'2026-12-15'});
  is(one,null,'one finished week, nothing this week: no average, no comparison, no so-far');
  const open=A.cmpPeriod({series:[P('2026-12-08',30),P('2026-12-15',12)],period:'12w',unit:'sets',today:'2026-12-15'});
  is([open.avg,open.delta,open.soFar.value,open.soFar.sameDaysBefore],[null,null,12,null]);
});
t('a column that starts before the first record is never a baseline (the year before tracking began)',()=>{
  /* first record Thu 26 Nov: the week of 23 Nov is only partly recorded */
  const s=[P('2026-11-26',90),P('2026-12-01',20),P('2026-12-08',30)];
  const c=A.cmpPeriod({series:s,period:'12w',unit:'sets',today:'2026-12-15'});
  is([c.n,c.avg],[2,25],'23 Nov is left out: (20+30)/2');
  const d=A.cmpPeriod({series:s,period:'12w',unit:'sets',today:'2026-12-15',since:'2026-11-01'});
  is([d.n,d.avg],[3,(90+20+30)/3],'with the history known to start on 1 Nov it counts');
});
t('a daily reading (mean) needs half the days of a column; a sparse week is left out',()=>{
  const s=[];
  const put=(from,days,v)=>{for(let i=0;i<days;i++)s.push(P(new Date(Date.UTC(+from.slice(0,4),+from.slice(5,7)-1,+from.slice(8,10)+i)).toISOString().slice(0,10),v))};
  put('2026-11-09',7,60);put('2026-11-16',4,58);put('2026-11-23',3,70);put('2026-11-30',7,62);put('2026-12-07',5,64);
  const c=A.cmpPeriod({series:s,period:'12w',unit:'bpm',agg:'mean',today:'2026-12-15'});
  /* 23 Nov has 3 readings of 7 (< 4): out. Finished: 60, 58, 62, 64 → last 64 vs (60+58+62)/3 = 60 */
  is([c.n,c.last.value,c.baseN,c.baseAvg,c.delta],[4,64,3,60,4]);
  is(c.tone,'neutral','a pulse with no target is not judged');
});
t('colour only with a target or a registered rule, and never for sets, volume, time or steps',()=>{
  const s=[P('2026-11-09',2000),P('2026-11-16',2100),P('2026-11-23',2200),P('2026-11-30',2500)];
  const k=(o)=>A.cmpPeriod(Object.assign({series:s,period:'12w',unit:'kcal',today:'2026-12-15'},o)).tone;
  is(k({}),'neutral','no target');
  is(k({target:{lo:2200,hi:2400}}),'warn','2500 over 2400');
  is(k({target:{lo:2400,hi:2600}}),'ok','2500 inside 2400–2600');
  is(k({target:{lo:2600}}),'warn','under the floor');
  is(k({rule:{judge:()=>'bad'}}),'neutral','a rule with no register id colours nothing');
  is(k({rule:{src:'S13',judge:c=>c.dir==='up'?'ok':'warn'}}),'ok','a registered rule decides');
  is(k({rule:{src:'S13',judge:()=>'great'}}),'neutral','a verdict that is not ok/warn/bad');
  ['sets','volume','time','steps'].forEach(u=>is(k({unit:u,target:{lo:2200,hi:2400}}),'neutral',u+' with a target'));
});
t('noise: a change inside it is "about the same"',()=>{
  const s=[P('2026-11-09',40),P('2026-11-16',40),P('2026-11-23',40),P('2026-11-30',41)];
  is(A.cmpPeriod({series:s,period:'12w',unit:'sets',today:'2026-12-15'}).dir,'up');
  is(A.cmpPeriod({series:s,period:'12w',unit:'sets',today:'2026-12-15',noise:{abs:2}}).dir,'same');
  is(A.cmpPeriod({series:s,period:'12w',unit:'sets',today:'2026-12-15',noise:{pct:5}}).dir,'same','5 % of 40 is 2');
});
t('a bad period gives null, never a throw',()=>{
  is(A.cmpPeriod({series:[P('2026-12-01',1)],period:'2d',today:'2026-12-15'}),null);
  is(A.cmpPeriod({series:[P('2026-12-01',1)],period:{by:'y',cols:3},today:'2026-12-15'}),null);
  is(A.cmpPeriod(),null);
});
t('the words name what is compared, in English and in Ukrainian',()=>{
  const s=[P('2026-11-02',30),P('2026-11-09',40),P('2026-11-16',50),P('2026-11-30',60),P('2026-12-14',7),P('2026-12-15',5)];
  const c=A.cmpPeriod({series:s,period:'12w',unit:'sets',today:'2026-12-15'});
  const f=v=>Math.round(v)+' sets';
  const w=A.cmpSay(c,f);
  is(w.avg,'45 sets a week on average');
  is(w.vs,'+20 sets vs the average of the 3 weeks before');
  /* Mon–Tue of each finished week: 30, 40, 50, 60 (all on Mondays) → 45; 7 + 5 = 12, 12 − 45 = −33 */
  is(w.soFar,'−33 sets vs the same days of the 4 weeks before');
  is(w.label,'so far');
  A.ctx.navigator={languages:['uk-UA']};
  const u=A.cmpSay(c,v=>Math.round(v)+' сетів');
  A.ctx.navigator={languages:['en-GB']};
  is(u.vs,'+20 сетів проти середнього за 3 попередні тижні');
  is(u.soFar,'−33 сетів проти тих самих днів 4 попередніх тижнів');
  is(u.avg,'У середньому 45 сетів на тиждень');
  is(u.label,'поки що');
  is(A.cmpSay(null,f),{avg:null,vs:null,soFar:null,label:'so far'},'silence draws nothing');
  const same=A.cmpSay(A.cmpPeriod({series:s,period:'12w',unit:'sets',today:'2026-12-15',noise:{abs:50}}),f);
  is(same.vs,'About the same as the average of the 3 weeks before');
});

/* ---------- 3. mutation: the audit's defects put back ---------- */
const MUT=[
  ['a one-point baseline (the column before, as the trend did)',
    ['const l=done[done.length-1], b=done.slice(0,-1);','const l=done[done.length-1], b=done.slice(-2,-1);'],['if(b.length>=CMP_MIN_BASE){','if(b.length>=1){']],
  ['the open column compared whole (a Tuesday against a full week)',
    ["const done=cols.filter(c=>!c.open&&c.covered)","const done=cols.filter(c=>c.covered)"]],
  ['the same-days window read as the whole column',
    ['const e=addDays(c.from,days-1), x=','const e=c.to, x=']],
  ['colour without a target (up green, down amber)',
    ["  return'neutral';\n}\n\nfunction cmpPeriod","  return c.dir==='up'?'ok':c.dir==='down'?'warn':'neutral';\n}\n\nfunction cmpPeriod"]],
  ['sets coloured once a target is passed',
    ["if(!c.last||CMP_PLAIN.indexOf(c.unit)>=0)return'neutral';","if(!c.last)return'neutral';"]],
  ['the silence floor dropped (a claim on one week)',
    ['const CMP_MIN_BASE=3;','const CMP_MIN_BASE=1;']],
  ['a baseline from before the record began',
    ['cols.push({from,to,open:k===0,covered:from>=since});','cols.push({from,to,open:k===0,covered:true});']],
];
MUT.forEach(([name,...subs])=>t('mutation goes red: '+name,()=>{
  let src=SRC;
  subs.forEach(([a,b])=>{ok(src.indexOf(a)>=0,'the line to mutate is gone from compare.js: '+a);src=src.split(a).join(b)});
  const bad=props(boot(src),400);
  ok(bad.length>0,'the property checks stayed green with the defect put back — they test nothing');
}));

/* ---------- 4. the guard ---------- */
const strip=s=>s.replace(/\/\*[\s\S]*?\*\//g,m=>m.replace(/[^\n]/g,' ')).replace(/(^|[^:'"\\])\/\/[^\n]*/g,'$1');
const ARROW=/[▲▼↑↓]/;
const TONE=/[<>]=?\s*-?\d+(?:\.\d+)?\s*\?\s*(['"])\s*(ok|warn|bad|good|up|down)\1/;
function walk(d){return fs.readdirSync(d).flatMap(f=>{const p=path.join(d,f);return fs.statSync(p).isDirectory()?walk(p):p.endsWith('.js')?[p]:[]})}
function scan(){
  const out=[];
  ['ui','domain','data/strings'].forEach(d=>walk(path.join(JS,d)).sort().forEach(p=>{
    const rel=path.relative(JS,p).split(path.sep).join('/');
    if(rel==='domain/compare.js')return;
    strip(fs.readFileSync(p,'utf8')).split('\n').forEach((l,i)=>{
      if(ARROW.test(l)||TONE.test(l))out.push({file:rel,line:l.trim().replace(/\s+/g,' '),at:i+1});
    });
  }));
  return out;
}
const key=x=>x.file+'\n'+x.line;
function check(found,base){
  const listed=new Map();
  ['offenders','allowed'].forEach(k=>(base[k]||[]).forEach(e=>listed.set(key(e),(listed.get(key(e))||0)+(e.n||1))));
  const have=new Map();found.forEach(x=>have.set(key(x),(have.get(key(x))||0)+1));
  const fresh=[],gone=[];
  have.forEach((n,k)=>{const m=listed.get(k)||0;if(n>m)fresh.push(k.replace('\n',': ')+(m?' (×'+n+', listed ×'+m+')':''))});
  listed.forEach((n,k)=>{const m=have.get(k)||0;if(m<n)gone.push(k.replace('\n',': '))});
  return{fresh,gone};
}
const base=JSON.parse(fs.readFileSync(BASE,'utf8'));

if(process.argv.includes('--report')){
  scan().forEach(x=>{const e=(base.offenders||[]).find(o=>key(o)===key(x)), a=(base.allowed||[]).find(o=>key(o)===key(x));
    console.log((e?'['+e.audit+'] ':a?'[allowed] ':'[NEW] ')+x.file+':'+x.at+'  '+x.line.slice(0,160))});
  process.exit(0);
}
if(process.argv.includes('--shrink')){
  const found=scan(), r=check(found,base);
  if(r.fresh.length){console.log('refused: new lines are not listed, take them onto compare.js first:\n  '+r.fresh.join('\n  '));process.exit(1)}
  const have=new Map();found.forEach(x=>have.set(key(x),(have.get(key(x))||0)+1));
  ['offenders','allowed'].forEach(k=>{base[k]=(base[k]||[]).filter(e=>{const m=have.get(key(e))||0;if(!m)return false;if(e.n&&e.n>m)e.n=m;return true})});
  fs.writeFileSync(BASE,JSON.stringify(base,null,1)+'\n');
  console.log('baseline: '+base.offenders.length+' offenders, '+base.allowed.length+' allowed');process.exit(0);
}

t('the scanner: finds an arrow in code and a tone picked by a sign, not one in a comment',()=>{
  const lines=strip("// ▲ in a comment\nconst a='▲ '+d;\n/* d>0?'ok' */\nconst c=d>0?'ok':'warn';\nconst e=x?'ok':'';\nconst f=pace<-0.5?'bad':'';").split('\n');
  is(lines.map(l=>ARROW.test(l)||TONE.test(l)),[false,true,false,true,false,true]);
});
t('the guard: no comparison is built outside compare.js that the baseline does not list',()=>{
  const r=check(scan(),base);
  ok(!r.fresh.length,r.fresh.length+' new line(s) build a comparison outside domain/compare.js — move them onto cmpPeriod() (docs/team/specs/compare-rule.md):\n  '+r.fresh.join('\n  '));
});
t('the guard: the baseline only gets shorter — a listed line that is gone is taken out with --shrink',()=>{
  const r=check(scan(),base);
  ok(!r.gone.length,r.gone.length+' listed line(s) no longer found; run node test/compare-rule.test.js --shrink and commit the baseline:\n  '+r.gone.join('\n  '));
  ok(base.offenders.length<=CEILING.offenders&&base.allowed.length<=CEILING.allowed,'the baseline grew past its ceiling '+JSON.stringify(CEILING));
  base.offenders.forEach(e=>ok(/^C\d+|^scan/.test(e.audit||'')&&e.fix,'an offender with no audit code or fix: '+e.line));
  base.allowed.forEach(e=>ok(e.why,'an allowed line with no reason: '+e.line));
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
