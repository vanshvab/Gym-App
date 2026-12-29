/* OVERHUMAN — a record of something that happened never disappears

   7 December, an iPhone. In the morning the card read "Recent · 07 Dec" with
   the morning's measurements on it. Two hours later it read "Recent · 01 Nov" and
   the December check-in was nowhere — while the form, which looks a row up
   BY DATE, still had every number of it, and the December photos were still
   there. Nothing had been deleted.

   Two faults, one place, both reproduced here against the real Worker and
   the real D1:

     1. Two copies merge by joining their lists on identity, which appends
        whatever the other side had at the END. Nothing sorted the
        measurements afterwards — syncTidy sorted the sessions only — and
        every screen reads ms[0] as "the latest". So a check-in made today
        came back under one from November, and the card drew November, with
        its deltas measured against the wrong row.

     2. Where the same day exists on BOTH sides, that join kept one side's
        row whole and threw the other away. A check-in measured on the phone
        and finished on the laptop lost half its numbers, silently.

   And the rule underneath both, which is what this file really holds: a
   record of something that happened — a session, a check-in, a weigh-in, a
   day's photos, a meal — is removed by a tombstone and by nothing else. Not
   by an older device pushing its state, not by a pull that takes the
   account's copy whole, not by a restored backup.

   Every failure prints ST.synclog, the journal added for this.

     node test/history-survives.test.js                                     */
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const {DatabaseSync}=require('node:sqlite');
const ROOT=path.join(__dirname,'..');

/* ---------- D1, enough of it (as in test/phase-rate.test.js) ---------- */
function d1(){
  const db=new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(path.join(ROOT,'schema.sql'),'utf8'));
  const stmt=(sql,args=[])=>({
    bind:(...a)=>stmt(sql,a),
    first:async()=>db.prepare(sql).get(...args)||null,
    all:async()=>({results:db.prepare(sql).all(...args)}),
    run:async()=>{db.prepare(sql).run(...args);return{success:true}},
    _run:()=>db.prepare(sql).run(...args)
  });
  return{db,prepare:sql=>stmt(sql),
    batch:async list=>{db.exec('BEGIN');
      try{list.forEach(s=>s._run());db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}};
}

const DOMAIN=['core/dates.js','core/store.js','core/drafts.js','core/private.js',
  'domain/muscles.js','domain/catalog.js','domain/exercise-names.js','domain/exercise-search.js',
  'domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/plan-edit.js',
  'domain/session.js','domain/validate.js','domain/records.js','domain/training.js',
  'domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'data/api.js','data/sync.js'];
function device(worker,env,token){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,Promise,Map,Set,
    Blob,Response,CompressionStream,DecompressionStream,Uint8Array,btoa,atob,setTimeout:()=>0,clearTimeout(){},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},toast(){},tr:s=>s,esc:s=>String(s),$:()=>null,sheet(){},closeSheet(){},LOC:()=>'en-GB',
    fetch:(u,o)=>worker.fetch(new Request('https://overhuman.app'+u,o),env)};
  vm.createContext(ctx);
  const src=DOMAIN.map(f=>fs.readFileSync(path.join(ROOT,'public','js',f),'utf8')).join('\n;\n');
  vm.runInContext(src+'\n;globalThis.__x={get ST(){return ST},set ST(v){ST=v},'+
    'syncNow,save,load,CL,addMeasure,addBW,msRows,dropRec,normalizeFood,'+
    'syncMerge,syncKeepHistory,syncTidy,syncRememberHistory,syncPushShrinks};',ctx);
  const X=ctx.__x; X.__mem=mem;
  if(token){X.CL().token=token;X.CL().user={handle:'ivan',name:'Ivan'};X.CL().consent={sync:{granted:true,at:1,v:'1'},ai:{granted:true,at:1,v:'1'}};X.save()}
  return X;
}
/* Closing the app and opening it again: the same storage, a fresh program. */
function reopen(worker,env,token,old){
  const X=device(worker,env,token);
  Object.keys(old.__mem).forEach(k=>{X.__mem[k]=old.__mem[k]});
  X.load();
  return X;
}

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))
  throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const log=X=>'\n      journal (newest first):\n        '+
  ((X.ST.synclog||[]).slice(0,6).map(e=>JSON.stringify(e)).join('\n        ')||'(empty)');
/* What the card shows: the screens read the newest check-in through msRows. */
const card=X=>{const r=X.msRows();return r.length?r[0]:null};

(async()=>{
  const worker=(await import(path.join(ROOT,'worker','index.js'))).default;
  const DB=d1();
  const env={DB,ASSETS:{fetch:()=>new Response('')}};
  const token=crypto.randomBytes(32).toString('hex');
  DB.db.prepare('INSERT INTO users (id,email,handle,name,created_at) VALUES (?,?,?,?,?)').run('u1','i@x.no','ivan','Ivan',1);
  require('./adult-seed.js')(DB.db,'u1');
    /* An account that said yes to keeping a copy (worker/consent.js; the gate itself: test/worker-consent.test.js). */
    DB.db.prepare('INSERT INTO consents (user_id,kind,granted,at,v) VALUES (?,?,1,1,?)').run('u1','sync','1');
  DB.db.prepare('INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)')
    .run(crypto.createHash('sha256').update(token).digest('hex'),'u1',1,Date.now()+1e10);

  /* ---------- the morning, step by step ----------
     The numbers are made up: the November check-in already on
     both devices, December's taken on the phone. */
  const NOV={date:'2026-11-01',chest:104,hips:97,shoulders:117,bicepR:34.5,thighR:57};
  const DEC={date:'2026-12-07',waist:80,chest:105,hips:95,shoulders:116,bicepR:34,thighR:56};

  const phone=device(worker,env,token);
  phone.addMeasure(NOV);
  await phone.syncNow(true);                      // the account now holds November

  const laptop=device(worker,env,token);
  await laptop.syncNow(true);                     // and so does the laptop
  t('both devices start from the same check-in',function(){
    is(card(phone).date,'2026-11-01','the phone:');
    is(card(laptop).date,'2026-11-01','the laptop:');
  });

  /* The morning: December measured on the phone and sent. */
  phone.addMeasure(DEC);
  await phone.syncNow(false);

  /* A push is also a moment this device "held" that history: nothing
     arrived here, so if only arrivals raised the mark, everything added and
     pushed between two pulls would sit below it and could be lost without
     the guard noticing. */
  t('pushing raises the mark too, not only receiving',function(){
    is(phone.CL().hist.measurements.n,phone.msRows().length,
      'the mark after a push that added a check-in'+log(phone));
    is(phone.CL().hist.measurements.n,2,'and it is the two it now holds'+log(phone));
  });

  /* The laptop had been open all along with nothing typed into it: it pulls,
     and a pull with nothing changed locally takes the account's copy whole. */
  await laptop.syncNow(true);
  t('the other device sees the new check-in, and sees it as the latest',function(){
    const c=card(laptop);
    ok(c,'the laptop has no measurements at all'+log(laptop));
    is(c.date,'2026-12-07','the card on the laptop'+log(laptop));
    is(laptop.msRows().length,2,'how many check-ins the laptop holds'+log(laptop));
  });

  /* And back the other way, which is where the card went wrong: the laptop
     pushes, the phone pulls, and the lists are joined. */
  laptop.addBW(83.4,'2026-12-07');
  await laptop.syncNow(false);
  await phone.syncNow(true);
  t('and the phone still shows December, not November',function(){
    const c=card(phone);
    is(c.date,'2026-12-07','the card on the phone'+log(phone));
    is(c.waist,80,'with its own numbers'+log(phone));
    is(phone.msRows().map(r=>r.date),['2026-12-07','2026-11-01'],'newest first'+log(phone));
  });

  /* Two belts, because one of them is a screen away from being undone: the
     list is put in order where the state ARRIVES, and the screens read it
     through msRows, which sorts a copy. Each is checked on its own. */
  t('the stored list itself arrives in order, for whatever reads it directly',function(){
    const dates=(phone.ST.profile.ms||[]).map(r=>r.date);
    is(dates,['2026-12-07','2026-11-01'],'ST.profile.ms as it is stored'+log(phone));
    is((laptop.ST.profile.ms||[]).map(r=>r.date),['2026-12-07','2026-11-01'],
      'and on the other device'+log(laptop));
  });
  t('and a list that is out of order anyway still draws the newest day',function(){
    const was=phone.ST.profile.ms.slice();
    phone.ST.profile.ms=was.slice().reverse();
    const c=card(phone);
    is(c&&c.date,'2026-12-07','the card from a list that is oldest-first');
    phone.ST.profile.ms=was;
  });

  /* The order that actually broke: a device whose own list ends at November
     has something of its own to send, so its pull MERGES rather than takes
     the account's copy — and a merge appends the other side's December at
     the end. That is the list the card was reading the first row of. */
  const third=device(worker,env,token);
  await third.syncNow(true);                      // starts level with the account
  third.ST.profile.ms=[Object.assign({},NOV)];    // as it stood before December
  third.save();
  third.addBW(83.9,'2026-11-02');                 // something of its own to send
  await third.syncNow(true);                      // diverged: this is the merge
  t('a merge that appends an older list still arrives newest first',function(){
    is((third.ST.profile.ms||[]).map(r=>r.date),['2026-12-07','2026-11-01'],
      'ST.profile.ms as the merge left it'+log(third));
    is(card(third).date,'2026-12-07','and the card'+log(third));
  });

  /* ---------- the same day measured on two devices ---------- */
  phone.addMeasure({date:'2026-12-07',forearmR:28.5,abdomen:82});
  laptop.addMeasure({date:'2026-12-07',calfR:35.5,thighL:56.5});
  await phone.syncNow(false);
  await laptop.syncNow(true);                     // the laptop diverged: a merge
  await phone.syncNow(true);
  t('a day measured on two devices keeps both sets of numbers',function(){
    [['phone',phone],['laptop',laptop]].forEach(function(p){
      const r=p[1].msRows().find(x=>x.date==='2026-12-07');
      ok(r,p[0]+' lost the December check-in entirely'+log(p[1]));
      is([r.waist,r.chest,r.forearmR,r.abdomen,r.calfR,r.thighL],
        [80,105,28.5,82,35.5,56.5],p[0]+': the day\'s numbers'+log(p[1]));
    });
  });

  /* ---------- a device that is behind cannot delete history ----------
     A tab left open for a week, an old phone, a restored backup: it pushes a
     state that predates everything. Nobody deleted anything, so nothing may
     disappear from the account or from the device that pulls next. */
  const stale=reopen(worker,env,token,phone);
  stale.ST.profile.ms=[Object.assign({},NOV)];
  stale.ST.profile.bw=[];
  stale.ST.sessions=[];
  stale.save();
  await stale.syncNow(false);
  const after=reopen(worker,env,token,laptop);
  await after.syncNow(true);
  t('the stale device refuses to push its shortened history',function(){
    const l=stale.ST.synclog||[];
    ok(l.some(e=>e.held),'nothing in the journal says the push was held back'+log(stale));
    /* And it got the records back for itself in the process. */
    is(stale.msRows().map(r=>r.date),['2026-12-07','2026-11-01'],
      'what the stale device holds after it was made to pull'+log(stale));
  });
  t('a stale device pushing its old state deletes nothing',function(){
    is(after.msRows().map(r=>r.date),['2026-12-07','2026-11-01'],
      'the check-ins after the stale push'+log(after));
    const r=after.msRows()[0];
    is([r.waist,r.calfR],[80,35.5],'and December still holds its numbers'+log(after));
    ok((after.ST.profile.bw||[]).some(b=>b.date==='2026-12-07'),
      'the weigh-in is gone'+log(after));
  });
  /* The other half of the defence, where a short state arrives anyway — an
     account written by a version without the guard, a hand-restored backup,
     anything this app cannot stop at the source. Driven straight, because
     the guard above now prevents a device from producing it. */
  t('a state arriving without records this device holds does not take them away',function(){
    const mine=JSON.parse(JSON.stringify({profile:{ms:after.msRows(),bw:after.ST.profile.bw},
      sessions:after.ST.sessions||[],gone:after.ST.gone||{}}));
    const short={profile:{ms:[Object.assign({},NOV)],bw:[]},sessions:[],gone:{}};
    const out=after.syncKeepHistory(short,mine);
    is((out.profile.ms||[]).map(r=>r.date).sort(),['2026-11-01','2026-12-07'],
      'the check-ins after a short state arrived');
    ok((out.profile.bw||[]).some(b=>b.date==='2026-12-07'),'the weigh-in was dropped');
    const l=out.synclog||[];
    ok(l.some(e=>e.kept==='measurements'),'the journal does not name what was kept: '+JSON.stringify(l));
    ok(l.some(e=>(e.days||[]).indexOf('2026-12-07')>=0),'the journal does not name the day: '+JSON.stringify(l));
  });

  /* The mark is of what this device has HELD, not of what it holds now. A
     state that shrinks without anything being deleted — a bug, a half-read
     backup — must not quietly lower the bar for the next push. */
  t('the high-water mark remembers the most this device ever held',function(){
    const d=device(worker,env,token);
    d.CL().rev=9;                                  // it has synced at least once
    d.ST.profile.ms=[{date:'2026-11-01'},{date:'2026-12-07'}];
    d.syncRememberHistory(d.ST);
    is(d.CL().hist.measurements.n,2,'after holding two check-ins');
    d.ST.profile.ms=[{date:'2026-11-01'}];         // one lost, nothing deleted
    d.syncRememberHistory(d.ST);
    is(d.CL().hist.measurements.n,2,'the mark after the list shrank by itself');
    ok(d.syncPushShrinks({profile:{ms:d.ST.profile.ms},gone:{}}),
      'a push of the shortened list is not held back');
    /* Deleted on purpose, with its tombstone: that is not a loss. */
    d.ST.profile.ms=[{date:'2026-11-01'},{date:'2026-12-07'}];
    d.syncRememberHistory(d.ST);
    d.ST.sessions=[{id:'s1',date:'2026-12-01'}];
    d.syncRememberHistory(d.ST);
    d.ST.sessions=[]; d.dropRec('sess','s1');
    is(d.syncPushShrinks({sessions:[],profile:{ms:d.ST.profile.ms},gone:d.ST.gone}),null,
      'a deletion with its tombstone was treated as a loss');
  });

  /* Deleting is allowed for, but only in the list it happened in. The mark
     counts a list's own tombstones: if it counted every tombstone in the
     state, then deleting three workouts would quietly license the
     measurements to lose three records — the exact hole this guard exists to
     close, reopened by the allowance meant to let deletion work. */
  t('a deletion in one list does not license a loss in another',function(){
    const d=device(worker,env,token);
    d.CL().rev=9;
    d.ST.profile.ms=[{date:'2026-12-07'},{date:'2026-11-01'}];
    d.ST.sessions=[{id:'s1',date:'2026-12-01'},{id:'s2',date:'2026-12-02'},{id:'s3',date:'2026-12-03'}];
    d.syncRememberHistory(d.ST);
    /* Three workouts deleted the way the app deletes them. */
    d.ST.sessions=[]; ['s1','s2','s3'].forEach(id=>d.dropRec('sess',id));
    /* And one check-in lost with nothing deleting it. */
    const short={profile:{ms:[{date:'2026-11-01'}]},sessions:[],gone:d.ST.gone};
    const flagged=d.syncPushShrinks(short);
    ok(flagged&&flagged.list==='measurements',
      'a check-in going missing was licensed by the workouts deleted elsewhere: '+JSON.stringify(flagged));
    /* The workouts themselves are a real deletion and must still be allowed. */
    const ok2=d.syncPushShrinks({profile:{ms:d.ST.profile.ms},sessions:[],gone:d.ST.gone});
    is(ok2,null,'deleting the workouts was treated as a loss');
  });

  /* The journal travels with the state, so two devices' lines join into one
     list: it can arrive longer than either device ever kept, and in no
     particular order. It is cut back where the state arrives. */
  t('the journal is trimmed and newest first after two devices merge theirs',function(){
    const d=device(worker,env,token);
    const many=[];
    for(let i=0;i<70;i++)many.push({at:1000+i,kept:'measurements',n:1,days:['2026-12-'+((i%28)+1)]});
    const out=d.syncTidy({synclog:many.slice()});
    ok(out.synclog.length<=30,'the journal arrived '+out.synclog.length+' lines long');
    is(out.synclog[0].at,1069,'the newest line is not first');
    ok(out.synclog.every((e,i,l)=>i===0||l[i-1].at>=e.at),'the journal is not in order');
  });

  /* ---------- deleting on purpose still deletes ----------
     The rule is "a tombstone and nothing else", so the tombstone has to
     work: a session deleted on one device stays deleted everywhere. */
  const sess={id:'s-dec-07',date:'2026-12-07',entries:[]};
  after.ST.sessions.push(sess); after.save();
  await after.syncNow(false);
  const other=reopen(worker,env,token,stale);
  await other.syncNow(true);
  t('a session reaches the other device',function(){
    ok((other.ST.sessions||[]).some(s=>s.id==='s-dec-07'),'it did not arrive'+log(other));
  });
  other.ST.sessions=other.ST.sessions.filter(s=>s.id!=='s-dec-07');
  other.dropRec('sess','s-dec-07');
  other.save();
  await other.syncNow(false);
  await after.syncNow(true);
  t('and deleting it on purpose deletes it everywhere',function(){
    ok(!(after.ST.sessions||[]).some(s=>s.id==='s-dec-07'),
      'the deleted session came back'+log(after));
  });

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
