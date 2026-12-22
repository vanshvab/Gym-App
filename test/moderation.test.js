/* OVERHUMAN — reports, interim holds and the owner's decisions, through the
   REAL Worker over the real schema (test/worker-harness.js).

   Ivan, 15 Dec: «Мають бути репорти на людей. Якщо вони щось продають чи
   спамлять, чи пропагандою займаються, ображають інших і так далі». The
   rules (worker/safety.js, public/js/domain/moderation.js; DSA Art. 16-17):
     - the ten reasons for a person, a comment or a message and the ones for a post,
       the six old ones still valid, so a stored report still reads;
     - what you report leaves YOUR screen at once;
     - 3 different people within 7 days send the owner an urgent letter (2 do
       not) and hide it from nobody who did not report (Ivan, 15 Dec: «Баню
       повністю я»); one report about a minor's safety or sexual content hides
       it from everyone but its author until the owner decides, urgently;
     - warn, suspend (7 days: no posting, comments, messages, not found) and
       ban (for good), each a stamped decision with its rule, read by the
       person with the appeal address;
     - nothing the reported person can read names who reported them;
     - one reporter cannot report one person more than 5 times a day.
   Expected values are the rule's own numbers, written out here, not read
   off the code. */
const H=require('./worker-harness.js');
const DAY=24*3600*1000;
const APPEAL='hello@overhuman.app';
const ALL=['spam','abuse','sexual','hate','violence','other','selling','propaganda','impersonation','minor',
  'bullying','selfharm','harm','restricted','fraud','falseinfo','ip'];   // the reasons for a post (Ivan, 22 Dec)

let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const q=(W,sql,...a)=>W.DB.db.prepare(sql).all(...a);

async function friends(W,a,b){
  await W.call('POST','friends/request',{handle:b.handle},a);
  await W.call('POST','friends/respond',{handle:a.handle,accept:true},b);
}
/* Anna's workout w1 with Bjorn's comment under it; Carl, Dina and Erik are
   Anna's friends and so can read it — none of them is Bjorn's friend. */
async function stage(){
  const W=await H.boot();
  const u={};
  ['anna','bjorn','carl','dina','erik','owner','zed'].forEach(h=>u[h]=(h==='owner'?W.owner:W.user)(h,h[0].toUpperCase()+h.slice(1)));
  for(const h of ['bjorn','carl','dina','erik'])await friends(W,u.anna,u[h]);
  await W.call('POST','workouts',{workouts:[{id:'w1',date:'2026-12-08',title:'Push',sets:10}]},u.anna);
  const cid=(await W.call('POST','comments',{workout_id:'w1',body:'kjøp proteinet mitt på shop.example'},u.bjorn)).data.id;
  return{W,u,cid};
}
const seen=async(W,who,cid)=>((await W.call('GET','comments?workout_id=w1',undefined,who)).data.comments||[]).some(c=>c.id===cid);
const feedCount=async(W,who)=>{const f=(await W.call('GET','feed',undefined,who)).data.feed||[];const w=f.find(x=>x.id==='w1');return w?w.comments:null};
const report=(W,who,kind,id,reason)=>W.call('POST','reports',{kind,id,reason},who);

(async()=>{
  const MOD=require('../public/js/domain/moderation.js');

  await t('every reason Ivan named is accepted, and the six from before are still among them', async()=>{
    is(MOD.MOD_REASONS.slice().sort(),ALL.slice().sort(),'reasons');
    const W=await H.boot();
    for(let i=0;i<ALL.length;i++){
      const by=W.user('rep'+i), about=W.user('tgt'+i);
      const r=await report(W,by,'user',about.handle,ALL[i]);
      is(r.status,200,ALL[i]+' status');
    }
    is(q(W,'SELECT reason FROM reports ORDER BY reason').map(x=>x.reason),ALL.slice().sort(),'stored');
    const bad=await report(W,W.user('rep99'),'user','tgt0','scam');
    is([bad.status,bad.data.error],[400,'report.reason'],'an unknown reason');
  });

  await t('a report stored before the new reasons (abuse) still loads in the owner\'s queue and can be acted on', async()=>{
    const {W,u,cid}=await stage();
    /* the row exactly as the old code wrote it: no hold, no decision rows */
    W.DB.db.prepare(`INSERT INTO reports (id,reporter_id,kind,target_id,target_user_id,reason,content,created_at)
      VALUES ('old1',?,?,?,?,'abuse','kjøp proteinet',?)`).run(u.carl.id,'comment',cid,u.bjorn.id,Date.now()-3*DAY);
    const g=await W.call('GET','reports',undefined,u.owner);
    is(g.status,200);
    const r=(g.data.reports||[]).find(x=>x.id==='old1');
    ok(r,'the old report is in the queue');
    is([r.reason,r.kind,r.about],['abuse','comment','bjorn']);
    is((await W.call('POST','reports/resolve',{id:'old1',action:'warn'},u.owner)).status,200,'warn on an old report');
    is(q(W,'SELECT action,reason FROM mod_actions WHERE user_id=?',u.bjorn.id),[{action:'warn',reason:'abuse'}]);
  });

  await t('what you report is hidden from you at once, and from nobody else', async()=>{
    const {W,u,cid}=await stage();
    ok(await seen(W,u.carl,cid),'Carl sees it before');
    const r=await report(W,u.carl,'comment',cid,'selling');
    is(r.status,200);
    ok(!(await seen(W,u.carl,cid)),'Carl no longer sees it');
    is(await feedCount(W,u.carl),0,'nor counts it under the card');
    ok(await seen(W,u.dina,cid),'Dina still sees it');
    is(await feedCount(W,u.dina),1);
    ok(await seen(W,u.anna,cid),'Anna still sees it');
  });

  await t('a reported message leaves the reporter\'s thread, a reported workout her feed; the author keeps both', async()=>{
    const {W,u}=await stage();
    await W.call('POST','workouts',{workouts:[{id:'wb',date:'2026-12-09',title:'Kjøp nå'}]},u.bjorn);
    await W.call('POST','messages',{to:'anna',body:'kjøp nå, billig'},u.bjorn);
    const mid=q(W,"SELECT id FROM messages")[0].id;
    const thread=async who=>((await W.call('GET','messages?with='+(who===u.anna?'bjorn':'anna'),undefined,who)).data.messages||[]).map(m=>m.id);
    const feed=async who=>((await W.call('GET','feed',undefined,who)).data.feed||[]).map(w=>w.id);
    ok((await thread(u.anna)).includes(mid)&&(await feed(u.anna)).includes('wb'),'before');
    await report(W,u.anna,'message',mid,'spam');
    await report(W,u.anna,'workout','wb','selling');
    ok(!(await thread(u.anna)).includes(mid),'the message is gone from Anna\'s thread');
    ok(!(await feed(u.anna)).includes('wb'),'the workout is gone from Anna\'s feed');
    ok((await thread(u.bjorn)).includes(mid),'Bjorn still sees his message');
    ok((await feed(u.bjorn)).includes('wb'),'and his workout');
  });

  /* Ivan, 15 Dec: «не може людина забанити когось просто так. Лише як
     відгородити себе від особи. Баню повністю я» — many reports alert the
     owner and hide nothing from those who did not report. */
  await t('three different people within 7 days send the owner one urgent letter and hide it from nobody who did not report; two send none', async()=>{
    const {W,u,cid}=await stage();
    await report(W,u.carl,'comment',cid,'selling');
    await report(W,u.dina,'comment',cid,'spam');
    is(q(W,"SELECT COUNT(*) n FROM owner_alerts WHERE k LIKE 'urgent:%'")[0].n,0,'no urgent letter after 2');
    await report(W,u.erik,'comment',cid,'selling');
    is(q(W,"SELECT COUNT(*) n FROM owner_alerts WHERE k LIKE 'urgent:many:comment:%'")[0].n,1,'one urgent letter after 3');
    ok(await seen(W,u.anna,cid),'after 3: Anna, who reported nothing, still sees it');
    is(await feedCount(W,u.anna),1,'and it is counted under her card');
    ok(!(await seen(W,u.carl,cid))&&!(await seen(W,u.erik,cid)),'each reporter still does not');
    is(q(W,"SELECT COUNT(*) n FROM mod_holds")[0].n,0,'no hold');
    is((await W.call('GET','mod/notice',undefined,u.bjorn)).data.notices,[],'nothing was decided about Bjorn');
    const list=(await W.call('GET','reports',undefined,u.owner)).data.reports;
    is([list.length,list.every(r=>r.urgent&&r.people===3&&!r.held)],[3,true],'the queue marks them urgent, 3 people, not held');
  });

  await t('three reports spread over more than 7 days send no urgent letter', async()=>{
    const {W,u,cid}=await stage();
    await report(W,u.carl,'comment',cid,'spam');
    W.DB.db.prepare('UPDATE reports SET created_at=? WHERE reporter_id=?').run(Date.now()-8*DAY,u.carl.id);
    await report(W,u.dina,'comment',cid,'spam');
    await report(W,u.erik,'comment',cid,'spam');
    is(q(W,"SELECT COUNT(*) n FROM owner_alerts WHERE k LIKE 'urgent:%'")[0].n,0);
    ok(await seen(W,u.anna,cid),'Anna still sees it');
  });

  for(const why of ['sexual','minor'])
  await t('one report for '+why+' hides it from everyone but its author until the owner decides, with an urgent letter and a notice', async()=>{
    const {W,u,cid}=await stage();
    await report(W,u.carl,'comment',cid,why);
    const rid=q(W,'SELECT id FROM reports')[0].id;
    is(q(W,"SELECT COUNT(*) n FROM owner_alerts WHERE k LIKE ?",'urgent:'+rid+':%')[0].n,1,'an urgent letter');
    ok(!(await seen(W,u.anna,cid)),'hidden from Anna, who reported nothing');
    is(await feedCount(W,u.anna),0,'and not counted under her card');
    ok(await seen(W,u.bjorn,cid),'its author still sees it');
    const n=(await W.call('GET','mod/notice',undefined,u.bjorn)).data;
    is(n.notices.map(x=>[x.action,x.reason]),[['hold',why]],'Bjorn is told it is held, on that rule');
    await W.call('POST','reports/resolve',{id:rid,action:'dismiss'},u.owner);
    ok(await seen(W,u.anna,cid),'dismissed: Anna sees it again');
  });

  await t('one report for any other reason hides it from nobody but the reporter', async()=>{
    const {W,u,cid}=await stage();
    for(const why of ['spam','selling','abuse','hate','propaganda','violence','impersonation','other']){
      const by=W.user('r_'+why); await W.call('POST','friends/request',{handle:'anna'},by);await W.call('POST','friends/respond',{handle:by.handle,accept:true},u.anna);
      W.DB.db.prepare('DELETE FROM reports').run();
      await report(W,by,'comment',cid,why);
      ok(await seen(W,u.anna,cid),why+': Anna still sees it');
    }
    is(q(W,"SELECT COUNT(*) n FROM mod_holds")[0].n,0,'no hold');
  });

  await t('a report about a minor\'s safety alerts the owner urgently on the first report, and is first in the queue', async()=>{
    const {W,u,cid}=await stage();
    await report(W,u.dina,'comment',cid,'spam');
    await report(W,u.carl,'user','bjorn','minor');
    const rid=q(W,"SELECT id FROM reports WHERE reason='minor'")[0].id;
    is(q(W,"SELECT COUNT(*) n FROM owner_alerts WHERE k LIKE ?",'urgent:'+rid+':%')[0].n,1,'an urgent letter');
    is(q(W,"SELECT COUNT(*) n FROM owner_alerts WHERE k LIKE 'urgent:%'")[0].n,1,'only that one is urgent');
    const list=(await W.call('GET','reports',undefined,u.owner)).data.reports;
    is([list[0].reason,list[0].urgent,list[1].urgent],['minor',true,false]);
  });

  await t('suspend: no workouts, comments, messages or being found for 7 days, then it lifts', async()=>{
    const {W,u,cid}=await stage();
    await report(W,u.carl,'comment',cid,'selling');
    const rid=q(W,'SELECT id FROM reports')[0].id;
    is((await W.call('POST','reports/resolve',{id:rid,action:'suspend'},u.owner)).status,200);
    const a=q(W,"SELECT created_at,until FROM mod_actions WHERE action='suspend'")[0];
    is(a.until-a.created_at,7*DAY,'seven days');
    is(q(W,'SELECT COUNT(*) n FROM comments WHERE id=?',cid)[0].n,0,'the comment is taken down');
    const c=await W.call('POST','comments',{workout_id:'w1',body:'igjen'},u.bjorn);
    is([c.status,c.data.error,c.data.reason,c.data.appeal],[403,'mod.suspended','selling',APPEAL],'comment');
    is((await W.call('POST','messages',{to:'anna',body:'hei'},u.bjorn)).data.error,'mod.suspended','message');
    is((await W.call('POST','workouts',{workouts:[{id:'wb',date:'2026-12-09',title:'Pull'}]},u.bjorn)).data.error,'mod.suspended','workout');
    is(q(W,"SELECT COUNT(*) n FROM workouts WHERE id='wb'")[0].n,0,'nothing posted');
    is((await W.call('GET','users/lookup?handle=bjorn',undefined,u.zed)).data.user,null,'a stranger does not find him');
    ok((await W.call('GET','users/lookup?handle=bjorn',undefined,u.anna)).data.user,'a friend still does');
    /* seven days and a moment later */
    W.DB.db.prepare("UPDATE mod_actions SET created_at=created_at-?, until=until-? WHERE action='suspend'").run(7*DAY+1000,7*DAY+1000);
    is((await W.call('POST','comments',{workout_id:'w1',body:'igjen'},u.bjorn)).status,200,'comments again');
    is((await W.call('POST','messages',{to:'anna',body:'hei'},u.bjorn)).status,200,'messages again');
    is((await W.call('POST','workouts',{workouts:[{id:'wb',date:'2026-12-09',title:'Pull'}]},u.bjorn)).status,200,'posts again');
    ok((await W.call('GET','users/lookup?handle=bjorn',undefined,u.zed)).data.user,'found again');
  });

  await t('ban is permanent: still in force years later', async()=>{
    const {W,u}=await stage();
    await report(W,u.carl,'user','bjorn','propaganda');
    const rid=q(W,'SELECT id FROM reports')[0].id;
    await W.call('POST','reports/resolve',{id:rid,action:'ban'},u.owner);
    W.DB.db.prepare("UPDATE mod_actions SET created_at=created_at-? WHERE action='ban'").run(3650*DAY);
    is((await W.call('POST','comments',{workout_id:'w1',body:'x'},u.bjorn)).data.error,'mod.banned');
    is((await W.call('POST','messages',{to:'anna',body:'x'},u.bjorn)).data.error,'mod.banned');
    is((await W.call('GET','users/lookup?handle=bjorn',undefined,u.zed)).data.user,null);
    const n=(await W.call('GET','mod/notice',undefined,u.bjorn)).data;
    is([n.restricted.action,n.restricted.until],['ban',null]);
  });

  await t('the person is told what was decided, on which rule, until when, and where to appeal; read once', async()=>{
    const {W,u,cid}=await stage();
    await report(W,u.carl,'comment',cid,'selling');
    const rid=q(W,'SELECT id FROM reports')[0].id;
    await report(W,u.dina,'comment',cid,'sexual');      // held first: that notice is answered by the decision
    await W.call('POST','reports/resolve',{id:rid,action:'suspend'},u.owner);
    const n=(await W.call('GET','mod/notice',undefined,u.bjorn)).data;
    is(n.appeal,APPEAL);
    is(n.notices.length,1);
    const x=n.notices[0];
    is([x.action,x.reason,x.kind,x.content],['suspend','selling','comment','kjøp proteinet mitt på shop.example']);
    ok(x.until>Date.now()+6*DAY&&x.until<=Date.now()+7*DAY,'until a week from now');
    is([n.restricted.action,n.restricted.reason],['suspend','selling']);
    await W.call('POST','mod/notice',{id:x.id},u.bjorn);
    is((await W.call('GET','mod/notice',undefined,u.bjorn)).data.notices,[],'read: not shown again');
    /* someone else cannot mark it read, nor read it */
    is((await W.call('GET','mod/notice',undefined,u.carl)).data.notices,[]);
  });

  await t('nothing the reported person can read names who reported them', async()=>{
    const {W,u,cid}=await stage();
    await W.call('POST','messages',{to:'carl',body:'kjøp nå'},u.bjorn).catch(()=>{});
    /* Carl is not Bjorn's friend: no thread. So Anna, who is, gets one and reports it. */
    await W.call('POST','messages',{to:'anna',body:'kjøp nå, billig'},u.bjorn);
    const mid=q(W,"SELECT id FROM messages WHERE body='kjøp nå, billig'")[0].id;
    await report(W,u.carl,'comment',cid,'selling');
    await report(W,u.dina,'comment',cid,'selling');
    await report(W,u.erik,'comment',cid,'selling');
    await report(W,u.anna,'message',mid,'spam');
    await report(W,u.carl,'user','bjorn','impersonation');
    const rs=q(W,'SELECT id,kind FROM reports WHERE status=?','open');
    await W.call('POST','reports/resolve',{id:rs.find(r=>r.kind==='message').id,action:'remove'},u.owner);
    await W.call('POST','reports/resolve',{id:rs.find(r=>r.kind==='user').id,action:'warn'},u.owner);
    await W.call('POST','reports/resolve',{id:rs.find(r=>r.kind==='comment').id,action:'suspend'},u.owner);
    const replies=[];
    for(const p of ['mod/notice','feed','friends','messages','messages?with=anna','comments?workout_id=w1','pulse'])
      replies.push(JSON.stringify((await W.call('GET',p,undefined,u.bjorn)).data));
    replies.push(JSON.stringify((await W.call('POST','comments',{workout_id:'w1',body:'x'},u.bjorn)).data));
    replies.push(JSON.stringify((await W.call('POST','messages',{to:'anna',body:'x'},u.bjorn)).data));
    const all=replies.join('\n');
    const notice=JSON.parse(replies[0]);
    ok(notice.notices.length>=3,'three decisions and a hold: '+notice.notices.length);
    const reporters=[u.carl,u.dina,u.erik];
    reporters.forEach(r=>{
      ['carl','dina','erik'].concat([r.id,r.handle+'@example.no']).forEach(s=>{
        if(new RegExp('\\b'+s+'\\b','i').test(all))throw new Error('a reply to Bjorn holds '+s);
      });
    });
    /* the message notice shows no words (only Anna could have reported it), the profile one none either */
    const msg=notice.notices.find(x=>x.kind==='message'), usr=notice.notices.find(x=>x.kind==='user');
    is([msg.content,usr.content],['',''],'no copy for a message or a profile');
    ok(!/billig|Last messages/.test(JSON.stringify(notice)),'no message text anywhere in the notice');
  });

  await t('one reporter cannot report one person more than 5 times a day', async()=>{
    const {W,u}=await stage();
    const ids=[];
    for(let i=0;i<6;i++)ids.push((await W.call('POST','comments',{workout_id:'w1',body:'nr '+i},u.bjorn)).data.id);
    const st=[];
    for(const id of ids)st.push((await report(W,u.carl,'comment',id,'spam')).status);
    is(st,[200,200,200,200,200,429]);
    is((await report(W,u.dina,'comment',ids[5],'spam')).status,200,'another reporter still can');
  });

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
