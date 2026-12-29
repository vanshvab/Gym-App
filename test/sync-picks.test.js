/* OVERHUMAN — every list in the state is protected by something

   Ivan, 7 December: "supplements like creatine spam again and again even if
   I unselect them." The cause was not that one list; it was that a list had
   no rule at all. Two copies of the state are merged by JOINING their
   arrays, so a list with no rule hands back whatever the other device still
   holds, and the person is asked the same question again.

   There are only four rules a list can live under, and each one fits a
   different kind of list:

     pick      its members are the person's own ticks, and a tick can be
               taken off and put back. The whole list is one answer, stamped
               when it changes; the side that answered later wins it entire
               (SYNC_PICKS in data/sync.js).
     gone      its members are records of something that happened — a
               workout, a meal, an import. Removed by a tombstone and by
               nothing else (SYNC_GONE, dropRec in core/store.js).
     history   records of something that happened that are never removed at
               all, and are put BACK when an arriving state has lost them
               (SYNC_HISTORY). A list is usually both this and `gone`.
     stamped   every record carries `at`, when the person decided it, and
               nothing is ever removed from the list — putting one away
               writes a value (`off`) instead. The join plus the per-record
               stamp is then the whole protection, and it is finer than a
               pick list: two devices that renamed different records keep
               both.
     built     the app builds it from something else, or only ever adds to
               it, so there is nothing to protect. Each one says why.

   This test holds the whole list, and checks each entry against the tables
   in data/sync.js rather than against a copy of them. A new array in the
   state, or a new list the app starts keeping lazily, fails here until
   somebody has decided which of the four it is.

     node test/sync-picks.test.js                                          */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..');

/* ---------- every array the state holds ---------- */
const ARRAYS={
  /* what the person ticked */
  'supps.stack':   'pick',
  'food.fav':      'pick',
  'food.fillSkip': 'pick',
  'profile.gym.no':'pick',
  'profile.gym.have':'pick',
  'profile.gym.lack':'pick',
  'profile.gym.own':'pick',
  'profile.sports':'pick',
  'profile.swim.eq':'pick',        // what is taken to the pool (domain/swim-drills.js)
  'profile.week.free':'pick',
  'profile.focus':'pick',
  'profile.mobility':'pick',
  'profile.inj':   'pick',
  'profile.limb':  'pick',
  'profile.events':'pick',
  'settings.todayOrder':'pick',
  'settings.basicOrder':'pick',
  'friends':       'pick',
  /* records of something that happened */
  'sessions':      'gone:sess history',
  'customEx':      'gone:ex',
  'mesos':         'gone:meso',
  'imports':       'gone:imp',
  'importMaps':    'gone:impmap',
  'activities':    'gone:act history',
  'mind':          'gone:mind history',     // meditation sessions (domain/sport-modes.js), a record of something that happened
  'food.log':      'gone:food history',
  'food.custom':   'gone:foodCustom',
  'supps.custom':  'gone:supp',
  'profile.bfAi':  'gone:bfai history',
  'profile.avaMine':'gone:ava',
  'water.ent':     'gone:water history',
  'cycle.periods': 'gone:cyc history',
  'cycle.days':    'gone:cycday history',
  'profile.ms':    'history',
  'profile.bw':    'history',
  'profile.bp':    'history',
  'profile.bf':    'history',
  'soreLog':       'history',
  /* each record answered and stamped on its own */
  'food.meals':    'stamped',
  'stw':           'stamped',
  /* nothing to protect */
  'food.recent':   'built: the last foods logged, and the foods of imported diaries, read back off the log; no row is removed by hand',
  'extGone':       'built: ids of activities a watch export must not bring back, only ever added to',
  'phlog':         'built: the journal of what touched the diet phase, only ever added to',
  'synclog':       'built: the journal of what a sync put back, only ever added to',
};
const RULES=p=>String(ARRAYS[p]||'').split(' ');
const hasRule=(p,r)=>RULES(p).some(x=>x===r||x.indexOf(r+':')===0);
const field=p=>p.slice(p.lastIndexOf('.')+1);
/* A path as it is written in the code: the last two names of it, so that
   `food.meals` does not also match `profile.day.wk.meals`, which is a
   different list that happens to end in the same word. A path of one name
   stands alone or follows `ST.` (`ST.extGone`): any other dot before it is
   some other object's field of the same name. */
const tailOf=p=>{
  const parts=p.split('.');
  return parts.length>1?parts.slice(-2).map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('\\.')
                       :'(?:^|[^\\w.]|\\bST\\.)'+parts[0];
};
const tailsRe=(paths,after)=>new RegExp('(?:'+paths.map(tailOf).join('|')+')'+after);

/* ---------- the tables, out of the app itself ---------- */
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,RegExp,Promise,isNaN,parseFloat,parseInt,
    Blob,Response,Uint8Array,btoa,atob,setTimeout:()=>0,clearTimeout(){},fetch:()=>Promise.reject(),
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},toast(){},tr:s=>s,esc:s=>String(s),$:()=>null,sheet(){},closeSheet(){},LOC:()=>'en-GB'};
  vm.createContext(ctx);
  const src=['public/js/core/dates.js','public/js/core/store.js','public/js/core/private.js',
    'public/js/data/api.js','public/js/data/sync.js']
    .map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  vm.runInContext(src+'\n;globalThis.__t={blank,GONE_KINDS,SYNC_PICKS,SYNC_GONE,SYNC_HISTORY};',ctx);
  return ctx.__t;
}
const A=boot();

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))
  throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* A state in which every listed path holds a marker of its own, so a row's
   own getter says which path it reaches — rather than this test holding a
   second copy of where everything lives, which would go stale. */
function probe(){
  const st={};
  Object.keys(ARRAYS).forEach(function(p,i){
    const parts=p.split('.');
    let o=st;
    for(let k=0;k<parts.length-1;k++)o=o[parts[k]]||(o[parts[k]]={});
    o[parts[parts.length-1]]=['@'+p];
  });
  return st;
}
/* Every file of the app, vendored libraries aside. */
function srcFiles(){
  const out=[];
  (function w(d){for(const f of fs.readdirSync(d)){
    const q=path.join(d,f);
    if(fs.statSync(q).isDirectory()){if(f!=='vendor')w(q)}
    else if(f.endsWith('.js'))out.push(q);
  }})(path.join(ROOT,'public','js'));
  return out;
}
const reaches=(pick,st)=>{const v=pick(st);return Array.isArray(v)&&typeof v[0]==='string'&&v[0][0]==='@'?v[0].slice(1):null};

/* ---------- the four rules ---------- */
t('every list the state starts with is one of the four kinds',function(){
  const out=[];
  (function walk(o,pre){
    for(const k in o){
      const v=o[k];
      if(Array.isArray(v))out.push(pre+k);
      else if(v&&typeof v==='object')walk(v,pre+k+'.');     // a record inside a list travels with it
    }
  })(A.blank(),'');
  const unknown=out.filter(p=>!ARRAYS[p]);
  ok(!unknown.length,'a list in the state with no rule, so a merge hands its removals back: '+unknown.join(', '));
});

t('a list the app starts keeping later is one of the four kinds too',function(){
  /* blank() cannot be the whole answer: most of these are attached the first
     time somebody answers something (suppEdit, gymEdit, injuriesEdit…). The
     shape of that is an assignment of an empty array, so it can be found. */
  const files=srcFiles();
  const known={}; Object.keys(ARRAYS).forEach(p=>{known[field(p)]=1});
  /* The names that are not state: a draft being built, a local accumulator. */
  const NOT_STATE={entries:1,sets:1,days:1,rows:1,out:1,list:1,parts:1,items:1,files:1};
  const bad=[];
  for(const p of files){
    const lines=fs.readFileSync(p,'utf8').split('\n');
    lines.forEach(function(line,i){
      const m=/([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\.([A-Za-z_$][\w$]*)\s*=\s*\[\s*\]/.exec(line);
      if(!m)return;
      const head=m[1], f=m[2];
      /* Only what is written into the stored state. */
      if(!/^(ST|st|s|p|o|out)(\.|$)/.test(head)&&head!=='ST')return;
      if(known[f]||NOT_STATE[f])return;
      bad.push(path.relative(ROOT,p)+':'+(i+1)+'  '+line.trim().slice(0,70));
    });
  }
  ok(!bad.length,'a list is kept in the state with no rule in test/sync-picks.test.js:\n   '+bad.join('\n   '));
});

t('every pick list is in SYNC_PICKS, and SYNC_PICKS holds nothing else',function(){
  const inTable=A.SYNC_PICKS.map(p=>p.join('.')).sort();
  const want=Object.keys(ARRAYS).filter(p=>hasRule(p,'pick')).sort();
  is(inTable,want,'the pick lists:');
});

t('every tombstoned list is a kind dropRec knows and a row the merge reads',function(){
  const st=probe();
  const byPath={};
  A.SYNC_GONE.forEach(function(row){
    const p=reaches(row[1],st);
    ok(p,'a SYNC_GONE row for "'+row[0]+'" reaches no list this test knows about');
    byPath[p]=row[0];
  });
  Object.keys(ARRAYS).forEach(function(p){
    const r=RULES(p).find(x=>x.indexOf('gone:')===0);
    if(!r)return;
    const kind=r.slice(5);
    ok(A.GONE_KINDS[kind],p+': dropRec would refuse the kind "'+kind+'", so no tombstone is ever written');
    is(byPath[p],kind,p+': the merge reads no tombstone of this kind, so a deletion is undone —');
  });
  /* And the other way: a kind dropRec accepts must be read somewhere, or the
     deletion is written down and nobody looks at it. That is what happened
     to the photo body-fat readings. */
  const read={}; Object.keys(byPath).forEach(p=>{read[byPath[p]]=1});
  const deaf=Object.keys(A.GONE_KINDS).filter(k=>!read[k]);
  ok(!deaf.length,'dropRec writes these tombstones and the merge never reads them: '+deaf.join(', '));
});

t('every history is a row the merge puts back',function(){
  const st=probe();
  const byPath={};
  A.SYNC_HISTORY.forEach(function(row){
    const p=reaches(row[1],st);
    ok(p,'a SYNC_HISTORY row for "'+row[0]+'" reaches no list this test knows about');
    byPath[p]=row;
  });
  Object.keys(ARRAYS).forEach(function(p){
    if(!hasRule(p,'history'))return;
    ok(byPath[p],p+': a history that an arriving state can simply drop (SYNC_HISTORY)');
    /* A history that can be deleted by hand must say so, or syncKeepHistory
       puts the deleted record back on purpose — worse than a plain merge. */
    const r=RULES(p).find(x=>x.indexOf('gone:')===0);
    if(r)is(byPath[p][3],r.slice(5),p+': the history row does not know the tombstone kind, so a deletion is undone —');
  });
});

t('a stamped list stamps every record, and nothing is removed from it',function(){
  /* Both halves are what makes the join enough on its own: a record with no
     time cannot win against a stale copy, and a record REMOVED from a list
     with no tombstone comes straight back. */
  const stamped=Object.keys(ARRAYS).filter(p=>hasRule(p,'stamped'));
  ok(stamped.length,'no stamped list to check, so this proves nothing');
  const files=srcFiles();
  const WRITE=tailsRe(stamped,'\\.push\\(');
  const RM=new RegExp(tailsRe(stamped,'\\s*=\\s*[^;]*\\.filter\\(').source+'|'+
                      tailsRe(stamped,'\\.splice\\(').source);
  const bad=[], unstamped=[];
  for(const p of files){
    const lines=fs.readFileSync(p,'utf8').split('\n');
    lines.forEach(function(line,i){
      const where=path.relative(ROOT,p)+':'+(i+1)+'  '+line.trim().slice(0,70);
      if(RM.test(line))bad.push(where);
      /* The stamp goes on where the record is written, not merely somewhere
         in the same file: `at` is set all over a file like food.js, and a
         file-wide search would pass a writer that forgot it. */
      if(!WRITE.test(line))return;
      const near=lines.slice(Math.max(0,i-6),i+10).join('\n');
      if(!/\bat\s*[:=]\s*(Date\.now\(\)|stampAt\(\)|now\b)/.test(near))unstamped.push(where);
    });
  }
  ok(!bad.length,'a record is removed from a stamped list, which has no tombstone, so it comes back:\n   '+bad.join('\n   '));
  ok(!unstamped.length,'a record is added to a stamped list without the time it was decided, so a stale copy beats it:\n   '+unstamped.join('\n   '));
});

t('a list that is only built is never removed from by hand',function(){
  /* A removal from one of these would mean it is not "built" at all, and the
     rule on it is the wrong one. Each built list also says why in one line. */
  const built=Object.keys(ARRAYS).filter(p=>hasRule(p,'built'));
  built.forEach(function(p){
    const why=String(ARRAYS[p]);
    ok(/^built: .{20,}/.test(why),p+': a built list must say in one line why there is nothing to protect');
  });
  const files=srcFiles();
  const RM=new RegExp(tailsRe(built,'\\s*=\\s*[^;]*\\.filter\\(').source+'|'+
                      tailsRe(built,'\\.splice\\(').source);
  const bad=[];
  for(const p of files){
    fs.readFileSync(p,'utf8').split('\n').forEach(function(line,i){
      if(RM.test(line))bad.push(path.relative(ROOT,p)+':'+(i+1)+'  '+line.trim().slice(0,70));
    });
  }
  ok(!bad.length,'a list marked as only ever built is removed from here, so it needs a real rule:\n   '+bad.join('\n   '));
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
