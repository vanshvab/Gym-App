/* OVERHUMAN — a real Period Calendar backup, read the way the phone reads it

   The fixture is a real iPhone backup (.pc), de-identified with the owner's
   consent (claude/fixtures/period-calendar-deidentified.md in the project
   docs; how in test/fixtures/real/README.md). Every expected number below was
   counted a second time outside this code — with Python's sqlite3 on the
   cloud.db cut out of the same file — and is written next to its check.

   What it holds:
     the file is the one the doc describes (SHA-256), and the reader finds
       what sqlite3 finds: 58 first days 2015-12-19 … 2026-04-25, 18 of them
       with a length the person set, 24 note rows;
     the sexual-activity columns, the profile and the pills never leave the
       reader — filled with a marker, the marker is nowhere in the result, and
       no query names those columns or asks for every column;
     the person's forecast from this history equals the calendar method
       worked by hand in Python (pauses of 794 and 615 days left out);
     a broken or foreign file is refused with a code, never half-read;
     merging: the person's own first day wins, and the same file imported
       twice adds nothing the second time.

     node test/cycle-import.test.js                                          */
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const ROOT=path.join(__dirname,'..','public','js');
const FIX=path.join(__dirname,'fixtures','real','period-calendar-deidentified.pc');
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

t('the fixture is the file the doc describes',()=>{
  is(crypto.createHash('sha256').update(bytes).digest('hex'),'d208116175e264d106a6160fc365938a8eb6ee69e8adbf81c4ff506226e9b05d');
  is(bytes.length,3967);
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
  is([r.found.periods,r.range.from,r.range.to],[58,'2015-12-19','2026-04-25']);   // SELECT count(*),min(date),max(date) FROM period
  is(r.found.notes,24);                                                           // SELECT count(*) FROM note
  is(r.found.withEnd,18);                                                         // period BETWEEN 1 AND 15
  /* first rows by hand: 20160823 period 5 → 23–27 Aug; 20151219 period −5 → no logged end */
  is(r.periods.find(p=>p.start==='2016-08-23').end,'2016-08-27');
  is(r.periods.find(p=>p.start==='2015-12-19').end,null);
  is(r.periods.find(p=>p.start==='2021-12-09').end,'2021-12-16');                // period 8
  is(r.periods.filter(p=>p.preg).length,0);                                       // pregnancy = 0 everywhere
  /* coded symptoms are counted, not stored: their ids are not verified */
  is([r.found.symptomDays,r.found.moodDays],[4,1]);   // 20160823, 20230926, 20240731, 20240801; mood '27,' on 20160823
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
  is(check.exec('SELECT count(*) FROM note WHERE intimate='+MARK)[0].values[0][0],24);
  check.close();
});
t('the forecast from this history equals the calendar method worked by hand',async()=>{
  const r=await A.cyiRead(bytes,{sql:SQL});
  const m=A.cycModel(r.periods);
  /* Python, sqlite3 on the same cloud.db: gaps 15–90 kept, median 42, ≥73.5 dropped;
     the last 12 kept: 39 48 37 44 39 32 34 33 61 50 37 39; weights 2^-(age/6);
     Σw 6.8743, her weighted mean 41.405. Sum of squares around 41.083 = 776.92: her own sample variance 70.63
     (SD 8.404) is over the joined (13.52 + 776.92)/13 = 60.80, so it stands; it is over 2.9² too, so the usual
     woman's 29 days counts as one cycle shared over her twelve: (29/12 + 6.8743 × 41.405)/(1/12 + 6.8743) = 41.26 → 41.
     Range: t(0.90, 13) 1.350 × √(70.63 × (1 + 1/6.9577)) = 12.13, on the ratio scale 10.5 early and 14.1 late
     → 11 and 14; last first day 25 Apr 2026 → 5 Jun, 25 May – 19 Jun */
  is(m.used,[39,48,37,44,39,32,34,33,61,50,37,39]);
  is(m.cycles.filter(c=>c.why==='gap').map(c=>c.n),[794,615]);
  is(m.cycles.filter(c=>c.why==='missed').map(c=>c.n),[78],'78 ≥ 1.75 × 42: a possible missed entry, which she can confirm');
  ok(Math.abs(m.len-41.2562)<1e-3,'mean '+m.len);
  is(m.periodLen,6);                                  // the last six set lengths 5 7 6 5 6 4 → 5.5 → 6
  const p=A.cycPredict(m,'2026-05-10');
  is([p.day,p.len,p.next.date,p.next.lo,p.next.hi],[16,41,'2026-06-05','2026-05-25','2026-06-19']);
  /* ovulation on cycle day 41.26 − 12.4 = 28.9 → 29 = 23 May; cycles 32–61 apart (spread 29 > 9): irregular, so no window and no phase name */
  is([p.ovulation.date,p.fertile,p.phase,p.irregular],['2026-05-23',null,'cycle',true]);
  /* the year to 10 May 2026: 44 39 32 34 33 61 50 37 39 — median 39 > 38, spread 29 > 9 */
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
  db.run('INSERT INTO period(uid,period,date,pregnancy,cycle) VALUES (1,5,20260425,0,44)');
  const r=A.cyiPcDb(SQL,db.export());db.close();
  is([r.found.periods,r.periods.filter(p=>p.start==='2026-04-25').length],[58,1]);
});
t('a date that is not a real day is not a period',()=>{
  is([A.cyiYmd(20260230),A.cyiYmd(20261301),A.cyiYmd(0),A.cyiYmd(20240229)],[null,null,null,'2024-02-29']);
  is([A.cyiTemp(36.6),A.cyiTemp(98.6),A.cyiTemp(0),A.cyiTemp(60)],[36.6,37,null,null]);
});
t('merging: her own first day wins, and the same file twice adds nothing',async()=>{
  const r=await A.cyiRead(bytes,{sql:SQL});
  /* she logged 24 Apr herself; the file says 25 Apr: one period, hers stays */
  const have={periods:['2026-04-24'],ends:{},days:{}};
  const p1=A.cyiPlan(have,r);
  is([p1.add.length,p1.same],[57,['2026-04-25']]);
  ok(!p1.add.some(p=>p.start==='2026-04-25'),'the file overwrote her date');
  /* apply the plan the way the screen will, then import again */
  p1.add.forEach(p=>have.periods.push(p.start));p1.ends.forEach(e=>have.ends[e.start]=e.end);
  p1.days.forEach(d=>have.days[d.date]=Object.assign({},have.days[d.date],d.rec));
  const p2=A.cyiPlan(have,r);
  is([p2.add.length,p2.ends.length,p2.days.length],[0,0,0]);
  /* an end she already logged is not replaced */
  const h3={periods:['2016-08-23'],ends:{'2016-08-23':'2016-08-25'},days:{}};
  is(A.cyiPlan(h3,r).ends.filter(e=>e.start==='2016-08-23'),[]);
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
