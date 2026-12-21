/* OVERHUMAN — the rest of the catalogue review of 20 Dec, checked one by one on 21 Dec

   What the lifter saw: a side plank, the movement with the highest gluteus
   medius activity of the exercises Boren 2011 measured, put nothing on the
   hip abductors, though the side plank with a leg lift did; a renegade row,
   a one-arm row held in a plank, put nothing on the obliques, though every
   one-arm press does; the power and hang snatch put nothing on the quads,
   though the snatch does; a band back extension, the trunk rising through
   the hips, put nothing on the hamstrings though it did on the glutes; a
   program that said "Kroc Row" was logged as the plain one-arm row. Ivan, 21 Dec: «Роби, ти маєш сам все перевіряти».
   Five changes taken; the review's other open findings were turned down, each
   with its reason (most against the decisions written in catalog.js).
   Evidence and levels: docs/science/sources.md, row S24 (the 21 Dec part).

   A target muscle gets 1 set, an assisting one 0.5 (IND_SET, S20).
   Expected values are worked out here by hand, never read off volumeOf().

   Ivan's real export (test/fixtures/real/hevy-ivan-full-anon.csv, 145
   workouts) logs none of the five, counted off the CSV titles below, so his
   weekly sets per muscle do not move: the test measures that too.

     node test/catalogue-review-1221.test.js                                   */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js','domain/session-volume.js',
 'domain/import-formats.js','domain/imports.js','data/strings/ai.js','data/ai-limit.js','data/import.js','data/import-ai.js','data/hevy.js','data/strings/food.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['en-US']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},
    api:async()=>null,signedIn:()=>false,toast(){}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const sorted=o=>{const r={};Object.keys(o).sort().forEach(k=>r[k]=o[k]);return r};
const set=a=>a.slice().sort().join();

/* id → [target before, assisting before, target after, assisting after] */
const SPEC={
  s_side_plank:[['obliques'],['abs'],['obliques'],['abs','abduct']],
  s_weighted_side_plank:[['obliques'],['abs'],['obliques'],['abs','abduct']],
  s_renegade_row:[['back'],['abs','biceps','rdelt','traps'],['back'],['abs','biceps','rdelt','traps','obliques']],
  s_power_snatch:[['glutes'],['hams','traps','sdelt','erectors'],['glutes'],['hams','traps','sdelt','erectors','quads']],
  s_hang_snatch:[['glutes'],['hams','traps','sdelt'],['glutes'],['hams','traps','sdelt','quads']],
  s_band_back_extension:[['erectors'],['glutes'],['erectors'],['glutes','hams']]
};

const A=boot();
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
A.hevyImport(CSV);
ok(A.ST.sessions.length===145,'ASSUMPTION BROKEN: the real export imports 145 workouts');
Object.keys(SPEC).forEach(id=>ok(A.exById(id),'ASSUMPTION BROKEN: no catalogue entry '+id));

const sets=n=>Array.from({length:n},()=>({w:40,reps:10,done:true}));
const one=(exId,n)=>{const v=A.volumeOf([{id:'t1',date:'2026-12-21',entries:[{exId,sets:sets(n)}]}]);return{dir:sorted(v.dir),ind:sorted(v.ind)}};

t('6 movements count toward the muscles of the 21 Dec check',()=>{
  const bad=[];
  Object.entries(SPEC).forEach(([id,s])=>{const e=A.exById(id);
    if(set(e.pri)!==set(s[2])||set(e.sec)!==set(s[3]))bad.push(id+' is '+e.pri+' / '+e.sec+', want '+s[2]+' / '+s[3])});
  is(bad,[],'');
});
t('a side plank: 3 sets are obliques 3, and abs and hip abductors 1.5 each',()=>{
  is(one('s_side_plank',3),{dir:{obliques:3},ind:{abduct:1.5,abs:1.5}});
});
t('a weighted side plank: 2 sets are obliques 2, and abs and hip abductors 1 each',()=>{
  is(one('s_weighted_side_plank',2),{dir:{obliques:2},ind:{abduct:1,abs:1}});
});
t('a renegade row: 4 sets are back 4, and abs, biceps, rear delts, traps and obliques 2 each',()=>{
  is(one('s_renegade_row',4),{dir:{back:4},ind:{abs:2,biceps:2,obliques:2,rdelt:2,traps:2}});
});
t('a power snatch: 2 sets are glutes 2, and hams, traps, side delts, erectors and quads 1 each',()=>{
  is(one('s_power_snatch',2),{dir:{glutes:2},ind:{erectors:1,hams:1,quads:1,sdelt:1,traps:1}});
});
t('a hang snatch: 2 sets are glutes 2, and hams, traps, side delts and quads 1 each',()=>{
  is(one('s_hang_snatch',2),{dir:{glutes:2},ind:{hams:1,quads:1,sdelt:1,traps:1}});
});
t('a band back extension: 2 sets are erectors 2, and glutes and hamstrings 1 each',()=>{
  is(one('s_band_back_extension',2),{dir:{erectors:2},ind:{glutes:1,hams:1}});
});
t('a Kroc row is the one-arm row with the forearms assisting: 3 sets are back 3, and rear delts, biceps, forearms and traps 1.5 each',()=>{
  is(one('s_kroc_row',3),{dir:{back:3},ind:{biceps:1.5,forearm:1.5,rdelt:1.5,traps:1.5}});
});
t('Band Deadlift still waits for decision D9: glutes the target',()=>{
  const e=A.exById('s_band_deadlift'); is([e.pri,e.sec],[['glutes'],['hams','erectors']]);
});

/* ---- Ivan's real history, before and after ---- */
const TITLES=/side plank|renegade|snatch|band back extension|kroc/i;
const csvTitles=[...new Set(CSV.split('\n').slice(1).map(l=>{const m=l.match(/^(?:"[^"]*"|[^,]*),(?:"[^"]*"|[^,]*),(?:"[^"]*"|[^,]*),(?:"[^"]*"|[^,]*),("[^"]*"|[^,]*)/);return m?m[1].replace(/"/g,''):''}))];
function withBefore(fn){
  const saved=Object.keys(SPEC).map(id=>{const e=A.exById(id);const o={e,pri:e.pri,sec:e.sec};e.pri=SPEC[id][0].slice();e.sec=SPEC[id][1].slice();return o});
  try{return fn()}finally{saved.forEach(o=>{o.e.pri=o.pri;o.e.sec=o.sec})}
}
t('the history the expectations were worked out on: none of the six, nor a Kroc row, is in it',()=>{
  ok(csvTitles.length>50,'ASSUMPTION BROKEN: titles read off the CSV: '+csvTitles.length);
  is(csvTitles.filter(x=>TITLES.test(x)),[]);
});
t('Ivan\'s history: no muscle moves',()=>{
  const after=A.volumeOf(A.ST.sessions), before=withBefore(()=>A.volumeOf(A.ST.sessions));
  is([sorted(after.dir),sorted(after.ind)],[sorted(before.dir),sorted(before.ind)]);
});

console.log('');
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
