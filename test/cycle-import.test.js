/* OVERHUMAN — a Period Calendar backup, read the way the phone reads it

   The fixture is a made-up person's backup (.pc) in the format the iPhone app
   writes, made by scripts/make-fixture-period-calendar.js. Every expected
   number below was counted outside this code — with Python's sqlite3 on the
   cloud.db cut out of the same file — and is written next to its check.

   What it holds:
     the file is what its script writes, and the reader finds
       what sqlite3 finds: 57 first days 2019-05-10 … 2026-04-21, 17 of them
       with a length the person set, 19 note rows;
     the sexual-activity columns, the profile and the pills never leave the
       reader — filled with a marker, the marker is nowhere in the result, and
       no query names those columns or asks for every column;
     the person's forecast from this history equals the calendar method
       worked by hand in Python (pauses of 314 and 125 days left out);
     a broken or foreign file is refused with a code, never half-read;
     merging: the person's own first day wins, and the same file imported
       twice adds nothing the second time.

     node test/cycle-import.test.js                                          */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FIX=path.join(__dirname,'fixtures','made','period-calendar.pc');
const initSqlJs=require(path.join(ROOT,'vendor','sqljs-1.17.0','sql-wasm.js'));

function boot(){
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Error,Promise,Uint8Array,DataView,
    Blob,Response,TextDecoder,DecompressionStream,isFinite,Infinity,
    loadScript:()=>{throw new Error('the engine is handed in by the test')}};
  vm.createContext(ctx);
  const files=['data/zip.js','domain/cycle.js','data/cycle-import.js'];
  const src=files.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':'+n).join(',')+'};',ctx);
  return ctx.__api;
}
const A=boot();
const tests=[];let pass=0,fail=0;
function t(name,fn){tests.push([name,fn])}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
function is(got,want,label){if(JSON.stringify(got)!==JSON.stringify(want))
  throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}
async function rejects(p,code){try{await p}catch(e){is(e.message,code);return}throw new Error('did not refuse, want '+code)}

const bytes=new Uint8Array(fs.readFileSync(FIX));
let SQL;

t('the fixture is the file its script writes',async()=>{
  /* compared unpacked: another zlib may pack the same bytes differently */
  const open=async b=>{const z=await A.zipOpen(new Blob([A.cyiJavaBlocks(new Uint8Array(b))])), o={};
    for(const e of z.entries)o[e.name]=Buffer.from(await z.read(e)).toString('base64');return o};
  is(await open(bytes),await open(await require('../scripts/make-fixture-period-calendar.js').make()));
});
t('sniffed by its bytes: the backup, the zip inside it, the database inside that',async()=>{
  is(A.cyiSniff(bytes),'java');
  const zip=A.cyiJavaBlocks(bytes);
  is(A.cyiSniff(zip),'zip');
  const z=await A.zipOpen(new Blob([zip]));
  is(z.entries.map(e=>e.name).sort(),['1.generation','1.note','1.period','1.pill','1.pillRecord','1.pill_record','1.user','cloud.db']);
  is(A.cyiSniff(await z.read(z.entries.find(e=>e.name==='cloud.db'))),'sqlite');
  is(A.cyiSniff(new Uint8Array(fs.readFileSync(path.join(__dirname,'fixtures','avatar-256.jpg')))),'image');
  is(A.cyiSniff(new TextEncoder().encode('﻿  <?xml version="1.0"?><HealthData/>')),'xml');
  is(A.cyiSniff(new TextEncoder().encode('[{"date":"2026-01-01"}]')),'json');
  is(A.cyiSniff(new TextEncoder().encode('date;flow\n2026-01-01;2')),'text');
  is(A.cyiSniff(new Uint8Array(0)),null);
});
t('the reader finds what sqlite3 finds',async()=>{
  const r=await A.cyiRead(bytes,{sql:SQL});
  is(r.source,'period-calendar');
  is([r.found.periods,r.range.from,r.range.to],[57,'2019-05-10','2026-04-21']);   // SELECT count(*),min(date),max(date) FROM period
  is(r.found.notes,19);                                                           // SELECT count(*) FROM note
  is(r.found.withEnd,17);                                                         // period BETWEEN 1 AND 15
  /* first rows by hand: 20190510 period 5 → 10–14 May; 20190616 period −5 → no logged end */
  is(r.periods.find(p=>p.start==='2019-05-10').end,'2019-05-14');
  is(r.periods.find(p=>p.start==='2019-06-16').end,null);
  is(r.periods.find(p=>p.start==='2019-11-15').end,'2019-11-21');                // period 7
  is(r.periods.filter(p=>p.preg).length,0);                                       // pregnancy = 0 everywhere
  /* coded symptoms are counted, not stored: their ids are not verified */
  is([r.found.symptomDays,r.found.moodDays],[6,1]);   // 20190824, 20191119, 20220401, 20240810, 20240811, 20250717; mood '14,' on 20190824
  is([r.found.bbt,r.found.text,r.found.lhDays,r.found.bodyDays],[0,0,0,0]);       // all 0 / blank in this file
  is(Object.keys(r.days).length,0,'nothing nameable in the notes of this file');
});
t('sexual activity, the profile and the pills never leave the reader',async()=>{
  const zip=A.cyiJavaBlocks(bytes), z=await A.zipOpen(new Blob([zip]));
  const db=new SQL.Database(await z.read(z.entries.find(e=>e.name==='cloud.db')));
  const MARK=987654321;
  db.run('UPDATE note SET intimate=?, sextimes=?, condom=?, masturbate=?, organsm=?, note=?',[MARK,MARK,MARK,MARK,MARK,'']);
  db.run("UPDATE user SET name='MARKNAME', setting='{\"email\":\"mark@example.com\"}'");
  db.run("INSERT INTO pill(start_date,uid,name,pill_type_json) VALUES (20260101,1,'MARKPILL','[]')");
  const dirty=db.export(); db.close();
  /* every query the reader sends is seen */
  const seen=[], exec=SQL.Database.prototype.exec;
  SQL.Database.prototype.exec=function(q){seen.push(q);return exec.apply(this,arguments)};
  let out;
  try{out=JSON.stringify(await A.cyiRead(dirty,{sql:SQL}))}finally{SQL.Database.prototype.exec=exec}
  ['987654321','MARKNAME','mark@example.com','MARKPILL'].forEach(m=>ok(out.indexOf(m)<0,m+' reached the result'));
  ok(seen.length>=2,'the reader ran no queries');
  seen.forEach(q=>{
    ok(!/\*/.test(q),'a query asks for every column: '+q);
    ok(!/intimate|sextimes|condom|masturbate|organsm|\buser\b|\bpill\b|setting/i.test(q.replace(/name='(period|note)'/g,'')),'a query names a forbidden column or table: '+q);
  });
  /* and the marker really was in the file — otherwise this proves nothing */
  const check=new SQL.Database(dirty);
  is(check.exec('SELECT count(*) FROM note WHERE intimate='+MARK)[0].values[0][0],19);
  check.close();
});
t('the forecast from this history equals the calendar method worked by hand',async()=>{
  const r=await A.cyiRead(bytes,{sql:SQL});
  const m=A.cycModel(r.periods);
  /* Python, sqlite3 on the same cloud.db: gaps 15–90 kept, median 37, ≥64.75 dropped;
     the last 12 kept: 44 47 37 54 30 45 45 56 51 43 38 45; weights 2^-(age/6);
     Σw 6.8743, her weighted mean 44.674. Sum of squares around 44.583 = 582.92: her own sample variance 52.99
     (SD 7.280) is over the joined (13.52 + 582.92)/13 = 45.88, so it stands; it is over 2.9² too, so the usual
     woman's 29 days counts as one cycle shared over her twelve: (29/12 + 6.8743 × 44.674)/(1/12 + 6.8743) = 44.49 → 44.
     Range: t(0.90, 13) 1.350 × √(52.99 × (1 + 1/6.9577)) = 10.51, on the ratio scale 9.4 early and 11.9 late
     → 9 and 12; last first day 21 Apr 2026 → 4 Jun, 26 May – 16 Jun */
  is(m.used,[44,47,37,54,30,45,45,56,51,43,38,45]);
  is(m.cycles.filter(c=>c.why==='gap').map(c=>c.n),[314,125]);
  is(m.cycles.filter(c=>c.why==='missed').map(c=>c.n),[81],'81 ≥ 1.75 × 37: a possible missed entry, which she can confirm');
  ok(Math.abs(m.len-44.4863)<1e-3,'mean '+m.len);
  is(m.periodLen,5);                                  // the last six set lengths 5 7 5 4 3 6 → 5
  const p=A.cycPredict(m,'2026-05-10');
  is([p.day,p.len,p.next.date,p.next.lo,p.next.hi],[20,44,'2026-06-04','2026-05-26','2026-06-16']);
  /* ovulation on cycle day 44.49 − 12.4 = 32.1 → 32 = 22 May; cycles 30–56 apart (spread 26 > 9): irregular, so no window and no phase name */
  is([p.ovulation.date,p.fertile,p.phase,p.irregular],['2026-05-22',null,'cycle',true]);
  /* the year to 10 May 2026: 30 45 45 56 51 43 38 45 — median 45 > 38, spread 26 > 9 */
  is(A.cycFlags(m,'2026-05-10'),['infrequent','irregular']);
});
t('a broken or foreign file is refused with a code',async()=>{
  await rejects(A.cyiRead(bytes.subarray(0,2000),{sql:SQL}),'cyi:truncated');
  const bad=bytes.slice();bad[4]=0x73;                // a Java object where block data should be
  await rejects(A.cyiRead(bad,{sql:SQL}),'cyi:unknown-block');
  await rejects(A.cyiRead(new TextEncoder().encode('<HealthData/>'),{sql:SQL}),'cyi:not-yet:xml');
  await rejects(A.cyiRead(new Uint8Array([1,2,3,4,5]),{sql:SQL}),'cyi:not-yet:text');
  /* the same backup with cloud.db renamed in both its headers */
  const zip=A.cyiJavaBlocks(bytes), name=new TextEncoder().encode('cloud.db');
  for(let i=0;i<zip.length-8;i++)if(name.every((c,k)=>zip[i+k]===c))zip[i+7]=0x78;   // cloud.dx
  const wrap=new Uint8Array(4+5+zip.length);wrap.set([0xAC,0xED,0,5,0x7A,0,0,(zip.length>>8)&255,zip.length&255]);wrap.set(zip,9);
  await rejects(A.cyiRead(wrap,{sql:SQL}),'cyi:no-cloud-db');
});
t('a first day stored twice is one period',async()=>{
  const z=await A.zipOpen(new Blob([A.cyiJavaBlocks(bytes)]));
  const db=new SQL.Database(await z.read(z.entries.find(e=>e.name==='cloud.db')));
  db.run('INSERT INTO period(uid,period,date,pregnancy,cycle) VALUES (1,5,20260421,0,44)');
  const r=A.cyiPcDb(SQL,db.export());db.close();
  is([r.found.periods,r.periods.filter(p=>p.start==='2026-04-21').length],[57,1]);
});
t('a date that is not a real day is not a period',()=>{
  is([A.cyiYmd(20260230),A.cyiYmd(20261301),A.cyiYmd(0),A.cyiYmd(20240229)],[null,null,null,'2024-02-29']);
  is([A.cyiTemp(36.6),A.cyiTemp(98.6),A.cyiTemp(0),A.cyiTemp(60)],[36.6,37,null,null]);
});
t('merging: her own first day wins, and the same file twice adds nothing',async()=>{
  const r=await A.cyiRead(bytes,{sql:SQL});
  /* she logged 20 Apr herself; the file says 21 Apr: one period, hers stays */
  const have={periods:['2026-04-20'],ends:{},days:{}};
  const p1=A.cyiPlan(have,r);
  is([p1.add.length,p1.same],[56,['2026-04-21']]);
  ok(!p1.add.some(p=>p.start==='2026-04-21'),'the file overwrote her date');
  /* apply the plan the way the screen will, then import again */
  p1.add.forEach(p=>have.periods.push(p.start));p1.ends.forEach(e=>have.ends[e.start]=e.end);
  p1.days.forEach(d=>have.days[d.date]=Object.assign({},have.days[d.date],d.rec));
  const p2=A.cyiPlan(have,r);
  is([p2.add.length,p2.ends.length,p2.days.length],[0,0,0]);
  /* an end she already logged is not replaced */
  const h3={periods:['2019-05-10'],ends:{'2019-05-10':'2019-05-12'},days:{}};
  is(A.cyiPlan(h3,r).ends.filter(e=>e.start==='2019-05-10'),[]);
  /* a field she filled in is not replaced; an empty one is */
  const got={periods:[],days:{'2026-01-02':{bbt:36.7,note:'file'}}};
  is(A.cyiPlan({periods:[],days:{'2026-01-02':{note:'mine'}}},got).days,[{date:'2026-01-02',rec:{bbt:36.7}}]);
});

(async()=>{
  SQL=await initSqlJs({locateFile:f=>path.join(ROOT,'vendor','sqljs-1.17.0',f)});
  for(const [name,fn] of tests){try{await fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
  console.log(pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
