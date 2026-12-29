/* OVERHUMAN — the cycle and wellbeing records travel and are never lost
   Ivan, 15 Dec: «дані цифри ми переносимо між пристроями і все має бути
   збережено». Until then they lived under a device-only key; now they are
   ST.cycle, synced and in the backup like the other health data.

     node test/private.test.js

   What it checks, and why each one is a separate failure:
     1. the records are in ST, stamped, and a removal leaves a tombstone
     2. the old device-only key moves into ST once, every entry kept, and
        stays where it is while the save is refused
     3. "clear everything" clears them too
     4. the cycle-length rule refuses a gap that is not a cycle
   Two devices: test/sync.test.js.                                         */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js',
  'domain/catalog.js','domain/exercise-names.js','domain/exercise-search.js',
  'domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js'];

function boot(o){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),
      setItem:(k,v)=>{if(o&&o.full&&k==='overhuman.v1')throw new Error('QuotaExceededError');mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['uk-UA']}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},get PRIV(){return PRIV}};',ctx);
  return{api:ctx.__api,mem};
}

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
function is(got,want,label){if(JSON.stringify(got)!==JSON.stringify(want))
  throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}

/* First days and ends: the made-up Period Calendar backup
   (test/fixtures/made/period-calendar.pc), as test/cycle.test.js reads it. */
const PC_2019=['2019-05-10','2019-06-16','2019-07-21','2019-08-22','2019-09-19','2019-10-19','2019-11-15','2019-12-17','2020-01-21','2020-02-25','2020-03-26','2020-04-29'];

t('a period date is in ST, so the backup and the account carry it (Ivan, 15 Dec)',()=>{
  const {api:A,mem}=boot();
  A.setCycle(true); A.addPeriod('2026-02-01'); A.addPeriod('2026-03-02');
  A.setPrivDay('2026-02-01',{sleep:2,energy:1,calm:3,mood:2,pain:1});
  /* The backup is this object minus the session; the sync sends the same. */
  const backup=JSON.stringify(A.ST);
  ok(backup.indexOf('"2026-02-01"')>=0,'a period date is missing from the backup');
  is(A.ST.cycle.periods.map(p=>p.date).sort(),['2026-02-01','2026-03-02']);
  is(A.ST.cycle.days.length,1); is(A.ST.cycle.days[0].mood,2);
  ok(A.ST.cycle.periods.every(p=>typeof p.at==='number')&&typeof A.ST.cycle.has.at==='number','every record and the answer carry when they were decided');
  ok(mem['overhuman.v1'].indexOf('"2026-03-02"')>=0,'save() did not write it');
  ok(!('overhuman.private.v1' in mem),'the device-only key is written again');
  is(A.PRIV.periods,['2026-02-01','2026-03-02']);
  is(A.privDay('2026-02-01').mood,2);
});

t('a removed first day leaves a tombstone, an unchanged one keeps its stamp',()=>{
  const {api:A}=boot();
  A.addPeriod('2026-02-01'); A.addPeriod('2026-03-02');
  const at=A.ST.cycle.periods.find(p=>p.id==='2026-02-01').at;
  A.removePeriod('2026-03-02');
  ok(A.isGone('cyc','2026-03-02'),'no tombstone, so the other device hands it back');
  is(A.ST.cycle.periods.map(p=>p.id),['2026-02-01']);
  is(A.ST.cycle.periods[0].at,at,'a record nobody changed got a new decision time');
});

t('the old device-only store moves into ST once, every entry kept',()=>{
  const {api:A,mem}=boot();
  const ends={}; PC_2019.forEach((d,i)=>{if(i%2===0)ends[d]=A.addDays(d,4)});
  const old={v:1,cycle:{has:true,asked:'2019-05-02'},periods:PC_2019.slice(),ends,
    real:{'2019-09-19':true},preg:{'2020-04-29':true},
    days:{'2019-06-16':{flow:2,pain:1},'2019-07-22':{sleep:3,mood:2},'2019-08-23':{lh:'pos',temp:36.55}},ask:false};
  mem['overhuman.private.v1']=JSON.stringify(old);
  A.ploadPrivate();
  is(A.PRIV.periods,PC_2019,'first days');
  is(A.PRIV.ends,ends,'ends');
  is(A.PRIV.real,{'2019-09-19':true}); is(A.PRIV.preg,{'2020-04-29':true});
  is(A.PRIV.days,old.days,'day records');
  is([A.hasCycle(),A.asksWellbeing()],[true,false]);
  is(A.ST.cycle.periods.length,12); is(A.ST.cycle.days.length,3);
  ok(!('overhuman.private.v1' in mem),'the old key stayed, so the next start moves it again');
  ok(JSON.parse(mem['overhuman.v1']).cycle.periods.length===12,'not saved');
  /* Once: a first day removed afterwards does not come back from the old key. */
  A.removePeriod('2019-07-21'); A.ploadPrivate();
  ok(A.PRIV.periods.indexOf('2019-07-21')<0,'the removed first day came back');
});

t('the move joins what the account already holds and keeps the key when the save fails',()=>{
  const {api:A,mem}=boot();
  A.setCycle(true); A.addPeriod('2020-04-29'); A.setPrivDay('2020-04-29',{flow:3});
  mem['overhuman.private.v1']=JSON.stringify({cycle:{has:true,asked:'2019-05-02'},periods:['2020-03-26','2020-04-29'],
    ends:{'2020-04-29':'2020-05-02'},days:{'2020-04-29':{flow:1,pain:2}}});
  A.ploadPrivate();
  is(A.PRIV.periods,['2020-03-26','2020-04-29']);
  is(A.PRIV.ends['2020-04-29'],'2020-05-02','an end only the old key had');
  is(A.privDay('2020-04-29'),{flow:3,pain:2},'the newer answer kept, the missing one filled in');
  /* Storage full: save() refuses, and the old key is the only copy — it stays. */
  const F=boot({full:true}); F.mem['overhuman.private.v1']=JSON.stringify({periods:['2020-03-26']});
  F.api.ploadPrivate();
  ok('overhuman.private.v1' in F.mem,'the only copy was removed though nothing was saved');
});

/* GDPR art. 9: the cycle goes into the account only with its own explicit consent, `cycle` (Ivan and the
   coordinator, 20 Dec; first decided 15 Dec for the old wording '1', which said it never leaves the phone).
   With a copy in the account and no such yes, under any wording of the copy, the records stay under the
   device-only key. */
const v1=A=>{A.ST.cloud={token:'t',user:{handle:'h'},consent:{sync:{granted:true,at:1,v:'1'},ai:null,cycle:null}};A.save()};
const v2=A=>{A.ST.cloud={token:'t',user:{handle:'h'},consent:{sync:{granted:true,at:1,v:'2'},ai:null,cycle:null}};A.save()};
for(const [w,copy] of [['1',v1],['2',v2]])
t('a copy in the account (wording '+w+') without the cycle\'s own yes: the cycle is written to the phone only, and asked about once a month at most',()=>{
  const {api:A,mem}=boot(); copy(A);
  is(A.privAskDue(),false,'asked with nothing to keep');
  A.setCycle(true); A.addPeriod('2020-03-26'); A.setPrivDay('2020-03-26',{flow:2});
  is(JSON.parse(mem['overhuman.private.v1']).periods,['2020-03-26']);
  is(A.ST.cycle.periods.length+A.ST.cycle.days.length,0,'in ST, which the sync carries');
  ok(mem['overhuman.v1'].indexOf('2020-03-26')<0,'a date in the saved state');
  is(A.privAskDue(),true,'never asked, so due');
  A.privAskLater(); is(A.privAskDue(),false,'asked again right after "not now"');
  const o=JSON.parse(mem['overhuman.private.v1']);
  ok(o.later>0,'"not now" is not kept as a value');
  o.later=Date.now()-29*864e5; mem['overhuman.private.v1']=JSON.stringify(o); A.ploadPrivate();
  is(A.privAskDue(),false,'asked again after 29 days');
  o.later=Date.now()-30*864e5-1000; mem['overhuman.private.v1']=JSON.stringify(o); A.ploadPrivate();
  is(A.privAskDue(),true,'not asked again after 30 days');
});

t('the cycle\'s own yes moves every entry into ST; the copy\'s new wording alone does not; taking the yes back moves them to the phone',()=>{
  const {api:A,mem}=boot();
  A.setCycle(true); PC_2019.slice(0,4).forEach(d=>A.addPeriod(d)); A.setPrivDay('2019-06-16',{flow:3});
  v1(A); A.privSettle();                              // a phone used without an account signs into a '1' account
  is(A.ST.cycle.periods.length,0); is(Object.keys(A.ST.gone||{}).filter(k=>/^cyc/.test(k)),[],'a tombstone would carry the dates');
  is(A.PRIV.periods,PC_2019.slice(0,4)); is(A.privDay('2019-06-16'),{flow:3});
  A.addPeriod(PC_2019[4]);
  A.ST.cloud.consent.sync.v='2'; A.save(); A.privSettle();
  is(A.ST.cycle.periods.length,0,'the copy\'s wording 2 alone put the cycle in the account\'s store');
  is(A.PRIV.periods,PC_2019.slice(0,5));
  A.ST.cloud.consent.cycle={granted:true,at:2,v:'1'}; A.save(); A.privSettle();
  is(A.ST.cycle.periods.map(p=>p.id),PC_2019.slice(0,5)); is(A.privDay('2019-06-16'),{flow:3});
  ok(!('overhuman.private.v1' in mem),'the phone-only copy stayed');
  A.ST.cloud.consent.cycle={granted:false,at:3,v:'1'}; A.save(); A.privSettle();
  is(A.ST.cycle.periods.length,0,'a withdrawn yes left the cycle in the account\'s store');
  is(Object.keys(A.ST.gone||{}).filter(k=>/^cyc/.test(k)),[],'a tombstone would carry the dates');
  is(A.PRIV.periods,PC_2019.slice(0,5)); is(A.privDay('2019-06-16'),{flow:3});
});

t('clearing everything clears this too',()=>{
  const {api:A,mem}=boot();
  A.setCycle(true);A.addPeriod('2026-02-01');A.setPrivDay('2026-02-01',{mood:2});
  ok(A.hasPrivate(),'there is something to clear');
  A.wipePrivate();
  ok(!A.hasPrivate(),'hasPrivate still true');
  is(A.PRIV.periods,[]); is(A.privDay('2026-02-01'),null); is(A.cycleAsked(),false);
  ok(!mem['overhuman.private.v1'],'the key survived the wipe');
});

t('the answer to the question is remembered, including no',()=>{
  const {api:A}=boot();
  is(A.cycleAsked(),false,'never asked');
  is(A.hasCycle(),false);
  A.setCycle(false);
  is(A.cycleAsked(),true,'answered no is still answered');
  is(A.hasCycle(),false);
  A.setCycle(true); is(A.hasCycle(),true);
});

t('the daily questions default to on and remember being turned off',()=>{
  const {api:A}=boot();
  is(A.asksWellbeing(),true,'[GUIDE] asked for on by default');
  A.setAskWellbeing(false); is(A.asksWellbeing(),false);
});

t('one answer does not blank the rest of the day',()=>{
  const {api:A}=boot();
  A.setPrivDay('2026-02-01',{sleep:3,energy:2});
  A.setPrivDay('2026-02-01',{mood:1});
  is(A.privDay('2026-02-01'),{sleep:3,energy:2,mood:1});
});

t('a gap that is not a cycle is not read as one',()=>{
  const {api:A}=boot();
  is(A.lastCycleLen(),null,'nothing logged');
  A.addPeriod('2026-01-01'); is(A.lastCycleLen(),null,'one date is not a cycle');
  A.addPeriod('2026-01-29'); is(A.lastCycleLen(),28,'28 days');
  /* A missed entry leaves a two-month gap. Counting it would make the window
     worse than the fixed 28 days it is meant to improve on, so it is refused
     and the previous real cycle stands. */
  A.addPeriod('2026-04-01'); is(A.lastCycleLen(),28,'a 62-day gap is a missed entry');
  A.addPeriod('2026-04-25'); is(A.lastCycleLen(),24,'a short but real cycle counts');
});

t('a corrupt intimate store is moved aside, not overwritten',()=>{
  const {api:A,mem}=boot();
  mem['overhuman.private.v1']='{not json';
  A.ploadPrivate();
  ok(mem['overhuman.private.v1.broken']==='{not json','the only copy was destroyed');
  is(A.PRIV.periods,[],'started clean');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
