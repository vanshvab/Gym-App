/* OVERHUMAN — the ready list of supplements: facts by age, and no recommendation.

   Ivan, 28 Dec 2026: «нагадування лишаємо, ще й прибираємо. І рекомендації прибираємо». Expected, by hand:
     - the figures are those of Forskrift om kosttilskudd, Vedlegg 1 (lovdata.no, read 28 Dec 2026), typed here from the
       page, columns "unge fra 11 år og opptil 18 år" and "voksne fra 18 år":
         vitamin D 40 / 80 µg (× 40 IU: 1600 / 3200), iron 15 / 21 mg, vitamin C 955 / 1000 mg, vitamin E 170 / 250 mg;
     - at 16 and with no birth date nothing of the list names more than the column for 11–18, and melatonin (no figure for
       that age) is not offered; at 18 the adult figure is;
     - whoever already has an entry keeps it and its reminder at any age, and what they typed is never changed;
     - the usual amounts are those Ivan saw on 28 Dec («воно має не відрізнятися від того, що є зараз»), typed here from the list
       of 27 Dec (creatine 5 g … ALCAR 1000 mg); products that differ from pack to pack are one serving or as on the label;
       nothing of it is written on the entry, and no text says "ideal", "take", "should".
     node test/supp-age.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const DT=fs.readFileSync(path.join(__dirname,'domain.test.js'),'utf8');
const FILES=[...new Set(eval(DT.slice(DT.indexOf('const FILES=')+12,DT.indexOf('];',DT.indexOf('const FILES='))+1))
  .concat(['domain/age-policy.js','data/strings/supp.js','domain/nutrients.js','domain/supplements.js','domain/supp-safety.js']))];
function boot(born,lang){
  const mem={};
  const ctx={console,Math,JSON,Object,Array,String,Number,Date,Intl,navigator:{languages:['en-US']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.ageNow=()=>'+(born==null?'null':born)+';globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  try{ctx.__api.normalizeFood()}catch(e){}
  ctx.__api.ST.settings.lang=lang||'en';
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const facts=A=>Object.fromEntries(['vitd','iron','aces','caffeine','magnesium'].map(i=>[i,A.suppFact(A.suppDef(i)).v]));
const USUAL=['creatine 5 g','caffeine 200 mg','citrulline 6–8 g','betaalanine 3.2–6.4 g','vitd 2,000 IU','omega3 1–3 g EPA+DHA','magnesium 200–250 mg','zma 1 serving','melatonin 0.5–1 mg','probiotic as on the label','multi 1 serving','iron as on the label','copper 1 serving','bcomplex 1 serving','aces 1 serving','alcar 1,000 mg'];
const YOUNG={vitd:'40 µg (1,600 IU) a day',iron:'15 mg a day',aces:'C 955 mg, E 170 mg a day',caffeine:'3 mg per kg a day',magnesium:'250 mg a day from supplements, EFSA'};
const ADULT={vitd:'80 µg (3,200 IU) a day',iron:'21 mg a day',aces:'C 1,000 mg, E 250 mg a day',caffeine:'200 mg at a time',magnesium:'250 mg a day from supplements, EFSA'};

t('16, 17 and an unknown age: the figures of 11–18',()=>[16,17,null].forEach(a=>is(facts(boot(a)),YOUNG,'age '+a)));
t('18: the adult figures',()=>is(facts(boot(18)),ADULT));
t('melatonin: from 18 it is offered with its 1 mg; before, it is not offered and cannot be added',()=>{
  const B=boot(18),b=B.suppDef('melatonin');is([B.suppOffered(b),B.suppFact(b).v],[true,'1 mg a day']);
  const A=boot(16),a=A.suppDef('melatonin');is([A.suppOffered(a),A.suppFact(a).v],[false,'see the label']);
  A.suppAdd('melatonin');is(A.suppMine().length,0);B.suppAdd('melatonin');is(B.suppMine().length,1);
  is(A.SUPPS.filter(x=>!A.suppOffered(x)).map(x=>x.id),['melatonin'],'and nothing else is closed');
});
t('at 16 what somebody already takes goes on: the entry, its reminder, their own words; only the old list\'s figure is not shown',()=>{
  const S={stack:[{id:'melatonin',dose:'0,5–1 мг',time:'22:15',days:'all',auto:false},{id:'vitd',dose:'2000 МО',time:'08:00',days:'all',auto:false},{id:'iron',dose:'20 mg from the doctor',time:'07:00',days:'all',auto:false}],log:{},remind:true};
  const A=boot(16),B=boot(30);[A,B].forEach(X=>{X.ST.supps=JSON.parse(JSON.stringify(S))});
  is(A.suppSchedule().map(x=>x.id+x.time+x.date),B.suppSchedule().map(x=>x.id+x.time+x.date));ok(A.suppSchedule().length===105);
  is(['melatonin','vitd','iron'].map(A.suppDoseText),['as on the label','as on the label','20 mg from the doctor']);
  is(['melatonin','vitd'].map(B.suppDoseText),['0,5–1 мг','2000 МО']);
  is(A.ST.supps.stack[1].dose,'2000 МО','the record is not touched');
});
t('iron above the line of the age is said, with the line; at it, it is not',()=>{
  const n=(a,d)=>{const A=boot(a);A.ST.supps={stack:[{id:'iron',dose:d,time:'07:00',days:'all'}],log:{}};const x=A.suppNotes().find(y=>y.id==='iron');return[x.k,(/(\d+) mg (of iron )?a day/.exec(x.p)||[])[1]]};
  is([n(16,'15 mg'),n(16,'16 mg'),n(30,'21 mg'),n(30,'22 mg')],[['cool','15'],['warn','15'],['cool','21'],['warn','21']]);
});
t('an entry added from the list writes no dose: the usual amount is read from the list until the person sets their own; under 18 there is none for caffeine and vitamin D',()=>{
  const A=boot(30);A.SUPPS.forEach(x=>A.suppAdd(x.id));
  is(A.suppMine().length,A.SUPPS.length);is([...new Set(A.suppMine().map(x=>x.dose+'|'+x.amount))],['|null'],'the record');
  is(A.suppMine().map(x=>x.id+' '+A.suppDoseText(x.id)),USUAL);
  const B=boot(16);['caffeine','vitd','creatine'].forEach(B.suppAdd);is(['caffeine','vitd','creatine'].map(B.suppDoseText),['as on the label','as on the label','5 g']);
});
t('no recommendation in either language: no ideal time, no "take it", no promise',()=>{
  const BAD=/\bideal|\bshould\b|\btake (it|one|them|\d)|\bbest time|\binsurance|\bhelps?\b|\bfix(es)?\b|only what has evidence|recommend|\+\d+–\d+ ?%|ідеальн|\bприймай|страхов|допомага|покращ|рекоменд|лише те, що має докази|прибери одне|лиши щось/i, hits=[];
  let S;vm.runInNewContext(fs.readFileSync(path.join(ROOT,'data/strings/supp.js'),'utf8'),{strings:(a,o)=>{if(a==='supp')S=o}});
  Object.keys(S).filter(k=>/^(cat|note|fk|fv|src|fact|detail|card|pick)\./.test(k)).forEach(k=>S[k].forEach&&S[k].forEach(s=>BAD.test(s.replace(/,? not a recommendation for you/,''))&&hits.push(k+': '+s)));
  is(hits,[]);
});
t('every entry names what its figure is, and where from when it is a figure',()=>{
  const A=boot(30);
  A.SUPPS.forEach(x=>{const f=A.suppFact(x);ok(f&&f.v&&!/\{|undefined|supp\./.test(f.v),x.id+' '+JSON.stringify(f));ok(f.k==='label'||A.suppOf(x,'src'),x.id+' has no source')});
});
t('the section leads nowhere outside the app: no web address in what it draws or says',()=>{
  const hits=[];['ui/screen-supps.js','data/strings/supp.js','domain/supplements.js','domain/supp-safety.js'].forEach(f=>{
    const src=fs.readFileSync(path.join(ROOT,f),'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'');
    (src.match(/https?:\/\/|\bwww\.|_blank|window\.open|\bhref\s*=/g)||[]).forEach(x=>hits.push(f+': '+x))});
  is(hits,[]);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
