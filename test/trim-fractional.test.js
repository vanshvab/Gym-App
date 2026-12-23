/* OVERHUMAN — the time trim holds each muscle's WHOLE week, not its direct sets alone.

   Ivan, 15 Dec, «Так» to: "When there is not enough time, the programme
   protects each muscle by its total volume: direct sets + 0.5 x assisting sets
   (Pelland 2025, S20, IND_SET), not by direct sets alone. It then sees that
   biceps are already covered by the pulls and trims them, not calves and side
   delts."

   What was seen: once biceps maintenance went to 8 (PR #80), the 2-day versions
   of bro5, db4, fb3, ppl6 and ul4 kept biceps at 9 direct sets — 12.5 with the
   rows and pulldowns — and paid for it with calves 6 -> 5 and side delts 8 -> 7,
   both under their MEV, though nothing else in the week trains either.

   Expected values come from MUS (RP's landmarks, S21) and from this file's own
   count: a loop over each movement's pri / sec with half a set written here,
   never the app's volFrac, fracWeek or IND_SET.
     node test/trim-fractional.test.js                                       */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/exercise-videos.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/session-time.js',
  'data/strings/mus.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,Map,RegExp,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['en-US']}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+'};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
const A=boot();

/* Direct and fractional sets per muscle zone, counted here. */
function count(days){
  const dir={},frac={};
  days.forEach(d=>d.slots.forEach(s=>{
    const e=A.exById(s.exId); if(!e||!A.exCountsVolume(e))return;
    const pri=[...new Set(e.pri.map(A.musZone))];
    pri.forEach(k=>{dir[k]=(dir[k]||0)+s.sets;frac[k]=(frac[k]||0)+s.sets});
    [...new Set((e.sec||[]).map(A.musZone))].filter(k=>pri.indexOf(k)<0).forEach(k=>frac[k]=(frac[k]||0)+0.5*s.sets);
  }));
  return{dir,frac};
}
/* The lowest the trim may take a muscle (rebuild.js, unchanged in meaning):
   maintenance volume, never more than the plan had, nothing for the muscles RP
   says grow on indirect work alone. */
const floorOf=(k,had)=>{const L=A.MUS[k];if(!L||L.opt)return 0;return Math.min(had,Math.max(L.mv,2))};

t('a 2-day plan short on time keeps calves and side delts at their minimum for growth and trims the biceps the pulls already cover',()=>{
  ['bro5','db4','fb3','ppl6','ul4'].forEach(pid=>{
    const r=A.programPlan(pid,null,2), tag=pid+' on 2 days';
    ok(!r.same&&r.sets[0]>A.SESSION_SETS*2,tag+' is short on time (the case that was seen)');
    const src=count(A.programPlan(pid,null,r.from).days), now=count(r.days);
    /* calves and side delts: nothing in these weeks assists them, so the
       fractional count is the direct one, and both stay at MEV (6 and 8) */
    ['calves','sdelt'].forEach(k=>{
      ok(src.frac[k]>=A.MUS[k].mev,tag+' '+k+' was growing before the rebuild ('+src.frac[k]+')');
      ok(now.frac[k]===now.dir[k],tag+' '+k+' has no assisting work in this week');
      ok(now.dir[k]>=A.MUS[k].mev,tag+' '+k+' '+now.dir[k]+' sets, under MEV '+A.MUS[k].mev);
    });
    /* biceps: the trim takes direct sets from them... */
    ok(r.trimmed.some(x=>x.k==='biceps'),tag+' the biceps gave nothing');
    ok(now.dir.biceps<src.dir.biceps,tag+' biceps direct '+src.dir.biceps+' -> '+now.dir.biceps);
    /* ...because the rows and pulldowns carry them: whole week at or over their floor */
    ok(now.frac.biceps>now.dir.biceps,tag+' the pulls assist the biceps');
    ok(now.frac.biceps>=floorOf('biceps',src.frac.biceps),tag+' biceps whole week '+now.frac.biceps+' under its floor');
  });
});

/* Ivan, 15 Dec: «Що там по трицепсу?» After the first version of this change
   the triceps of bro5, fb3 and ppl6 on 2 days ended at 5.5 against MEV 6: a
   bench-press set left over on a day was folded into the cable fly beside it,
   and its half set for the triceps went with it. */
t('a 2-day plan short on time keeps the triceps its presses assist at MEV, not folded away into a fly',()=>{
  ['bro5','db4','fb3','ppl6','ul4'].forEach(pid=>{
    const r=A.programPlan(pid,null,2), now=count(r.days), src=count(A.programPlan(pid,null,r.from).days);
    ok(src.frac.triceps>=A.MUS.triceps.mev,pid+' had the triceps growing');
    ok(now.frac.triceps>=A.MUS.triceps.mev,pid+' on 2 days: triceps whole week '+now.frac.triceps+' under MEV '+A.MUS.triceps.mev);
    /* every non-optional muscle the plan had growing is still at MEV */
    Object.keys(src.frac).filter(k=>A.MUS[k]&&!A.MUS[k].opt&&src.frac[k]>=A.MUS[k].mev).forEach(k=>
      ok(now.frac[k]>=A.MUS[k].mev,pid+' on 2 days: '+k+' '+now.frac[k]+' under MEV '+A.MUS[k].mev));
  });
});

t('after the trim, no muscle of any library plan has a whole week under its floor where the time allows it',()=>{
  let plans=0,trimmed=0;
  A.PROGRAMS.forEach(p=>{
    const fs=p.spec?Object.keys(A.FOCUS):[null].concat(A.SPEC_BASE[p.id]?Object.keys(A.FOCUS):[]);
    fs.forEach(f=>[2,3,4,5,6].forEach(n=>{
      const r=A.programPlan(p.id,f,n); if(!r||r.same)return; plans++;
      const tag=p.id+(f?'/'+f:'')+' on '+n;
      /* the time allowed it: the trimmed week fits the sessions it was cut for */
      if(r.sets[1]>A.SESSION_SETS*n)return;
      if(r.trimmed.length)trimmed++;
      const src=count(A.programPlan(p.id,f,r.from).days).frac, now=count(r.days).frac;
      Object.keys(src).forEach(k=>{
        const fl=floorOf(k,src[k]);
        ok((now[k]||0)>=fl,tag+': '+k+' whole week '+(now[k]||0)+' under its floor '+fl+' (had '+src[k]+')');
      });
    }));
  });
  ok(plans>=100,'the library was walked ('+plans+' rebuilt plans)');
  ok(trimmed>=15,'and the trim was exercised ('+trimmed+' plans cut)');
});

t('where the time allows it, no muscle ends under MEV while another muscle trained that day is more than a set over its own',()=>{
  let plans=0;
  A.PROGRAMS.forEach(p=>{
    const fs=p.spec?Object.keys(A.FOCUS):[null].concat(A.SPEC_BASE[p.id]?Object.keys(A.FOCUS):[]);
    fs.forEach(f=>[2,3,4,5,6].forEach(n=>{
      const r=A.programPlan(p.id,f,n); if(!r||r.same||!r.trimmed.length)return;
      if(r.sets[1]>A.SESSION_SETS*n)return;
      plans++;
      const tag=p.id+(f?'/'+f:'')+' on '+n;
      const src=count(A.programPlan(p.id,f,r.from).days).frac, now=count(r.days).frac;
      const mev=k=>{const L=A.MUS[k];return L&&!L.opt?L.mev:null};
      r.days.forEach((d,di)=>{
        const on=[...new Set([].concat(...d.slots.map(s=>A.exById(s.exId).pri.map(A.musZone))))].filter(k=>mev(k)!=null);
        /* under MEV now, though the plan had it growing */
        on.filter(k=>src[k]>=mev(k)&&(now[k]||0)<mev(k)).forEach(k=>on.forEach(j=>{
          ok(!((now[j]||0)-mev(j)>1),tag+' day '+(di+1)+': '+k+' '+(now[k]||0)+' under MEV '+mev(k)+
            ' while '+j+' '+now[j]+' is '+((now[j]||0)-mev(j))+' over MEV '+mev(j));
        }));
      });
    }));
  });
  ok(plans>=15,'trimmed plans walked ('+plans+')');
});

console.log('\n'+pass+' passed, '+fail+' failed');
if(fail)process.exit(1);
