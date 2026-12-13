/* OVERHUMAN — one rule for "sets this week against MEV / MRV", on every screen
   (integration audit A5 X3; audits A1 P0-1 and P1-1, A4 D8 and D14).

   The rule is written once, in domain/training.js: a set counts 1 for the muscle a movement is
   FOR (its primary muscle) and is held against that muscle's landmarks; the half set a muscle
   gets for assisting is shown beside the count, never added into it — RP's landmarks already
   contain indirect work. volStatus(k, direct) is the verdict.

   What the owner saw: the logger's "Muscles this session" sheet added the half sets and said
   "past MRV" for weeks the progress screen showed inside the range (week of 2025-12-22: triceps
   17 direct, MRV 18 — the sheet said 24, over); the body picture added them too, halved them a
   second time, treated a landmark of 0 as "missing" and put exactly MAV in the band above.

   Checked on the owner's real Hevy export (test/fixtures/real/hevy-ivan-full-anon.csv), every
   one of its 145 workouts, against an independent count written here from the catalogue alone:
     · each row of the sheet: the week's direct sets before today, today's direct sets planned
       and done, and "over" exactly when the direct total passes the muscle's MRV;
     · the half sets are still there, beside it, as their own number;
     · the picture's band for every muscle and every count 0…40 in half steps is the landmark
       band of that count (below MEV · MEV–MAV · MAV–MRV · past MRV), worked from lm(k) here;
     · on every real calendar week the picture (statsWeekView tone) and the table rows of the
       same week give the same verdict for every muscle.

     node test/landmark-week.test.js                                                          */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,
    Blob,Response,Uint8Array,btoa,atob,URL,TextEncoder,TextDecoder,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},
    navigator:{languages:['en-US'],onLine:true},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){}}},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},renderBg(){},toast(){},tr:s=>s,$:()=>null,sheet(){},closeSheet(){},fetch:async()=>{throw new Error('offline')}};
  vm.createContext(ctx);
  vm.runInContext(SRC+'\n;globalThis.__x={'+NAMES.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  const X=ctx.__x; try{X.normalizeFood()}catch(e){}
  return X;
}

let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const A=boot();
A.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8'));
const S=A.ST.sessions;

/* ---------- the independent side: counted from the catalogue, not through volumeOf ---------- */
const isSet=s=>!!(s&&s.done&&!s.warm&&!s.odd&&(s.reps>0||s.sec>0||s.km>0));      // a work set, as the logger marks one
function count(sessions){
  const dir={},ind={};
  sessions.forEach(s=>(s.entries||[]).forEach(en=>{
    const ex=A.exById(en.exId); if(!ex||!A.exCountsVolume(ex))return;
    const n=(en.sets||[]).filter(isSet).length; if(!n)return;
    ex.pri.forEach(k=>{dir[k]=(dir[k]||0)+n});
    (ex.sec||[]).forEach(k=>{if(ex.pri.indexOf(k)<0)ind[k]=(ind[k]||0)+n/2});
  }));
  return{dir,ind};
}
/* The landmark band of a direct count, from the muscle's own numbers (RP's definitions). */
function band(k,n){
  const L=A.lm(k); if(!(n>0))return null;
  if(n<L.mev)return'low'; if(n<=L.mav)return'mev'; if(n<=L.mrv)return'mav'; return'over';
}

t('real data is what the file holds: 145 workouts',()=>{ok(S.length===145,'got '+S.length)});

t('every row of "Muscles this session" counts direct sets against MEV/MRV, on all 145 real workouts',()=>{
  const bad=[]; let rows=0;
  S.forEach(s=>{
    const others=S.filter(o=>o.id!==s.id&&o.date>=A.weekStart(s.date)&&o.date<A.addDays(A.weekStart(s.date),7));
    const wk=count(others), today=count([s]);
    A.sessMuscleRows(s).forEach(r=>{
      rows++;
      const L=A.lm(r.k), before=wk.dir[r.k]||0, plan=today.dir[r.k]||0;
      const want={before,plan,done:plan,after:before+plan,over:before+plan>L.mrv,
        indBefore:wk.ind[r.k]||0,indToday:today.ind[r.k]||0};
      const got={before:r.before,plan:r.plan,done:r.done,after:r.after,over:r.over,indBefore:r.ind&&r.ind.before,indToday:r.ind&&r.ind.today};
      if(JSON.stringify(got)!==JSON.stringify(want))bad.push(s.date+' '+r.k+' got '+JSON.stringify(got)+' want '+JSON.stringify(want));
    });
  });
  ok(rows>1000,'precondition: the real history gives many rows ('+rows+')');
  ok(!bad.length,bad.length+' of '+rows+' rows disagree, e.g.\n   '+bad.slice(0,3).join('\n   '));
});

t('the owner\'s week of 2025-12-22: triceps 17 direct sets against MRV 18 is not "over"',()=>{
  const s=S.filter(x=>x.date>='2025-12-22'&&x.date<='2025-12-28').sort((a,b)=>a.date<b.date?1:-1)[0];
  const r=A.sessMuscleRows(s).find(x=>x.k==='triceps');
  const wk=count(S.filter(x=>x.date>='2025-12-22'&&x.date<='2025-12-28')).dir.triceps;
  ok(wk===17,'precondition from the file: 17 direct triceps sets that week, got '+wk);
  ok(r&&r.after===17&&!r.over,'sheet: '+JSON.stringify(r&&{after:r.after,over:r.over}));
});

t('the picture\'s band is the landmark band, for every muscle and every count 0–40',()=>{
  const bad=[];
  Object.keys(A.MUS).filter(k=>A.lm(k)).forEach(k=>{
    for(let n=0;n<=40;n+=0.5){
      const b=A.bodyBand(k,n), got=b?b.k:null, want=band(k,n);
      if(got!==want)bad.push(k+' '+n+': '+got+' want '+want);
    }
  });
  ok(!bad.length,bad.length+' disagree, e.g. '+bad.slice(0,4).join(' | '));
});

t('on every real week the picture and the table give the same verdict for every muscle',()=>{
  const weeks=[...new Set(S.map(s=>A.weekStart(s.date)))];
  const map={low:'below',mev:'prod',mav:'over',over:'above'}, bad=[];
  weeks.forEach(ws=>{
    const v=A.statsWeekView(ws,null);
    v.rows.filter(r=>r.week>0).forEach(r=>{
      const tone=v.tone[r.m];
      if(map[tone]!==r.st)bad.push(ws+' '+r.m+' '+r.week+' sets: picture '+tone+', table '+r.st);
    });
  });
  ok(weeks.length>40,'precondition: '+weeks.length+' real weeks');
  ok(!bad.length,bad.length+' disagree, e.g. '+bad.slice(0,3).join(' | '));
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
