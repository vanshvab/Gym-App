/* OVERHUMAN — the rate is chosen once.

   Ivan has chosen the same rate four times. Each time the card came back:

       Phase: Cut — No rate has been chosen yet,
       so your daily targets still belong to the previous phase.

   Two fixes have already gone in — the phase is stamped with when it was
   decided, and the goal follows the phase rather than overruling it — and
   it came back anyway. So this file stops reasoning about it and drives the
   real thing: two devices against the real Worker and the real D1, running
   the sequence he actually runs. Choose the rate on the phone. Accept a
   check-in. Change the goal on the laptop. Reload. Sync both ways. And a
   copy that predates all of this, with no stamp on it at all, arriving
   late — because that is what an old phone, a stale tab or a backup is.

   The claim is one sentence: after any of that, the card never asks again
   for a rate that was chosen.

   When it does ask, ST.phlog says who did it — the journal added for
   exactly this, so a fifth time is diagnosed from evidence rather than
   from a theory. Every failure below prints it.                          */
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const {DatabaseSync}=require('node:sqlite');
const ROOT=path.join(__dirname,'..');

/* ---------- D1, enough of it ----------
   node:sqlite answers in the same tick and real D1 does not, so `hook` can
   put the latency back where a test needs two requests to interleave. */
function d1(){
  const db=new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(path.join(ROOT,'schema.sql'),'utf8'));
  let hook=null;
  const wait=async(kind,sql)=>{if(hook)await hook(kind,sql)};
  const stmt=(sql,args=[])=>({
    bind:(...a)=>stmt(sql,a),
    first:async()=>{await wait('first',sql);return db.prepare(sql).get(...args)||null},
    all:async()=>{await wait('all',sql);return{results:db.prepare(sql).all(...args)}},
    run:async()=>{await wait('run',sql);db.prepare(sql).run(...args);return{success:true}},
    _run:()=>db.prepare(sql).run(...args)
  });
  return{db,prepare:sql=>stmt(sql),hook:f=>{hook=f},
    batch:async list=>{await wait('batch','');db.exec('BEGIN');
      try{list.forEach(s=>s._run());db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}};
}

/* A device: the whole app's state layer plus the nutrition domain, which is
   where the phase lives. Nothing is stubbed that decides anything. */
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
    'syncNow,save,load,CL,curPhase,startPhase,switchGoal,acceptCheckIn,normalizeFood,phaseStory,'+
    '__hash:function(){return syncHash(JSON.stringify(syncSnapshot()))},'+
    'syncKeepDecisions,syncGuardPush};',ctx);
  const X=ctx.__x; X.__mem=mem;
  if(token){X.CL().token=token;X.CL().user={handle:'ivan',name:'Ivan'};X.CL().consent={sync:{granted:true,at:1,v:'1'},ai:{granted:true,at:1,v:'1'}};X.save()}
  return X;
}
/* Closing the app and opening it again: the same storage, a fresh program. */
function reopen(worker,env,token,old){
  const X=device(worker,env,token);
  Object.keys(old.__mem).forEach(k=>{X.__mem[k]=old.__mem[k]});
  X.load(); X.normalizeFood();
  return X;
}

let pass=0,fail=0;
/* Checks run where they stand. An earlier version collected them and ran
   them at the end, by which point the devices had moved on several steps —
   so every assertion measured the final state while claiming to measure its
   own. A test that reads as evidence and is not one is worse than none. */
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))
  throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
/* Every failure shows the journal, which is the point of having one. */
const story=X=>'\n      journal (newest first):\n        '+(X.phaseStory().slice(0,8).join('\n        ')||'(empty)');
function asks(X){return !!X.curPhase().fresh}

/* A lifter with enough weight history for a check-in to be possible. */
function seed(X){
  X.ST.profile.sex='m';X.ST.profile.height=181;X.ST.profile.born=1995;
  X.ST.profile.goal='cut';
  const day=n=>{const d=new Date(Date.UTC(2026,10,1));d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
  X.ST.profile.bw=[];
  for(let i=0;i<30;i++)X.ST.profile.bw.push({d:day(i),kg:Math.round((84-i*0.05)*10)/10});
  for(let i=0;i<30;i++)X.ST.food.log.push({id:'f'+i,date:day(i),name:'Food',g:100,per:{kcal:2300,p:170,c:200,f:70}});
  /* The app cleans state up where it arrives; a hand-made one is cleaned
     the same way rather than left in a shape nothing ever produces. */
  X.normalizeFood(); X.save();
}

(async()=>{
  const worker=(await import(path.join(ROOT,'worker','index.js'))).default;
  const DB=d1();
  const env={DB,ASSETS:{fetch:()=>new Response('')}};
  /* A real session row, hashed the way the Worker stores it. */
  const token=crypto.randomBytes(32).toString('hex');
  DB.db.prepare('INSERT INTO users (id,email,handle,name,created_at) VALUES (?,?,?,?,?)').run('u1','i@x.no','ivan','Ivan',1);
  require('./adult-seed.js')(DB.db,'u1');
    /* An account that said yes to keeping a copy (worker/consent.js; the gate itself: test/worker-consent.test.js). */
    DB.db.prepare('INSERT INTO consents (user_id,kind,granted,at,v) VALUES (?,?,1,1,?)').run('u1','sync','1');
  DB.db.prepare('INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)')
    .run(crypto.createHash('sha256').update(token).digest('hex'),'u1',1,Date.now()+1e10);

  /* ---------- the sequence he actually runs ---------- */

  const phone=device(worker,env,token); seed(phone);
  phone.ST.profile.goal='bulk'; phone.switchGoal('cut');      // a real goal change
  ok(asks(phone),'the card should ask after a goal change — otherwise the rest proves nothing');

  phone.startPhase({kind:'cut',preset:'slow',weeks:8,start:'2026-11-20'});   // he chooses the rate
  await phone.syncNow(true);
  const chosen=phone.curPhase().preset;

  t('1. choosing the rate answers the card',function(){
    is(asks(phone),false,'the card still asks on the device the rate was chosen on'+story(phone));
    is(chosen,'slow');
  });

  const laptop=device(worker,env,token); await laptop.syncNow(true);
  t('2. the other device sees the rate, not the question',function(){
    is(asks(laptop),false,'the account handed the question to the laptop'+story(laptop));
    is(laptop.curPhase().preset,'slow','and with the wrong rate'+story(laptop));
  });

  /* A check-in: he accepts the proposal, which used to clear the flag with
     a `delete` — and a deletion cannot travel to the other device. */
  phone.curPhase().fresh=true;                      // as a check-in finds it when it was never answered
  phone.acceptCheckIn({kcal:2300,p:170,c:200,f:70,phase:phone.curPhase(),w:83,
    cor:{tdee:2800,n:3,held:0,why:'ok',step:0},measured:{tdee:2800,intake:2300,rate:-0.4},perWeek:-0.4});
  const afterCheckIn={asks:asks(phone),
    hasKey:Object.prototype.hasOwnProperty.call(phone.curPhase(),'fresh'),
    story:story(phone)};
  t('3. accepting a check-in answers the card with a value, not a deletion',function(){
    is(afterCheckIn.asks,false,'the card still asks after a check-in'+afterCheckIn.story);
    ok(afterCheckIn.hasKey,
      'the flag was deleted rather than set to false, so it cannot travel'+afterCheckIn.story);
  });
  await phone.syncNow(true);

  /* He changes the goal on the laptop, then the phone pulls. */
  laptop.switchGoal('bulk');
  laptop.startPhase({kind:'bulk',preset:'slow',weeks:10,start:'2026-11-25'});
  await laptop.syncNow(true);
  await phone.syncNow(true);
  t('4. a goal changed on one device arrives aimed on the other',function(){
    is(asks(phone),false,'the phone was asked to choose a rate the laptop already chose'+story(phone));
    is(phone.curPhase().kind,'bulk','the phase did not follow the goal'+story(phone));
    is(phone.ST.profile.goal,'bulk','the goal and the phase disagree'+story(phone));
  });

  /* Closed and reopened — which is what he does between all of this. */
  const phone2=reopen(worker,env,token,phone);
  t('5. closing and reopening the app does not reopen the question',function(){
    is(asks(phone2),false,'the card asks again after a restart'+story(phone2));
    is(phone2.curPhase().preset,'slow','the rate did not survive the restart'+story(phone2));
  });

  /* And the one that is hardest: a copy made before any of this existed —
     no stamp, the flag still set — arriving from an old phone, a stale tab
     or a restored backup, with a change of its own so the two are merged
     rather than taken whole. */
  const old=device(worker,env,token); await old.syncNow(true);
  old.ST.food.phase={id:'p_old',kind:'bulk',preset:'std',pct:0.25,start:'2026-10-01',fresh:true};
  old.ST.profile.name='Ivan';                       // a change of its own, so it is a merge
  old.save(); await old.syncNow(false);
  t('6. an old copy with no stamp cannot put the question back',function(){
    is(asks(old),false,'the stale device put the question back on itself'+story(old));
    is(old.curPhase().preset,'slow','it put the old rate back'+story(old));
  });
  await phone2.syncNow(true);
  t('7. and it cannot push the question to the device that answered it',function(){
    is(asks(phone2),false,'"no rate chosen yet" travelled back to the phone'+story(phone2));
    is(phone2.curPhase().preset,'slow','the chosen rate was overwritten'+story(phone2));
  });

  /* And the case the guard above cannot cover: a client that does not have
     it. Other devices keep running the old app for days after a fix ships,
     and one of them writes its state into the account directly. The device
     that pulls has changed nothing of its own, so it would take the
     account's copy whole — which is how every rule written to protect a
     decision came to be skipped in the first place. */
  const raw=JSON.parse(JSON.stringify(phone2.ST));
  raw.food.phase={id:'p_ancient',kind:'bulk',preset:'std',pct:0.25,start:'2026-09-01',fresh:true};
  await worker.fetch(new Request('https://overhuman.app/api/state',{
    method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},
    body:JSON.stringify({base:phone2.CL().rev,enc:'json',data:JSON.stringify(raw)})}),env);
  /* Nothing has changed on this device since its last sync — which is the
     ordinary state of a phone that has been sitting in a pocket, and the
     path that used to take the account's copy entire. */
  phone2.CL().hash=phone2.__hash();
  await phone2.syncNow(true);
  const afterOldClient={asks:asks(phone2),preset:phone2.curPhase().preset,story:story(phone2)};
  t('9. an old client writing straight into the account cannot undo the choice',function(){
    is(afterOldClient.asks,false,'a device still running the old app put the question back'+afterOldClient.story);
    is(afterOldClient.preset,'slow','and the old rate with it'+afterOldClient.story);
  });

  /* The two rules, on their own. End to end they currently cover for each
     other — the push guard writes through the snapshot's references and
     repairs the local state as a side effect — so neither would be missed
     if it were removed. A rule that only works by accident is a rule that
     disappears in the next refactor, so each is pinned here directly. */
  t('10. a decision made here survives an older one arriving',function(){
    const mine={id:'p1',kind:'cut',preset:'slow',at:2000,fresh:false};
    const older={id:'p0',kind:'bulk',preset:'std',at:0,fresh:true};
    const out=phone2.syncKeepDecisions({food:{phase:older}},{food:{phase:mine}});
    is(out.food.phase.preset,'slow','an unstamped copy replaced a decision');
    const newer={id:'p2',kind:'bulk',preset:'rec',at:3000,fresh:true};
    const out2=phone2.syncKeepDecisions({food:{phase:newer}},{food:{phase:mine}});
    is(out2.food.phase.preset,'rec','a NEWER decision from elsewhere was refused, which would strand this device');
  });
  t('11. and is never sent to the account in an older form',function(){
    phone2.CL().dec={'food.phase':{id:'p1',kind:'cut',preset:'slow',at:5000,fresh:false}};
    const sent=phone2.syncGuardPush({food:{phase:{id:'p0',kind:'bulk',preset:'std',at:0,fresh:true}}});
    is(sent.food.phase.preset,'slow','a state that had gone backwards was sent to the account');
    const fresher={food:{phase:{id:'p9',kind:'bulk',preset:'rec',at:9000,fresh:true}}};
    is(phone2.syncGuardPush(fresher).food.phase.preset,'rec','a newer decision was replaced by the remembered one');
  });

  t('8. the journal recorded who touched the phase',function(){
    const lines=phone2.phaseStory();
    ok(lines.length>=3,'the journal is empty, so a fifth time would again be guesswork: '+lines.length);
    ok(lines.join(' ').indexOf('startPhase')>=0,'the rate being chosen was not recorded'+story(phone2));
  });

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
