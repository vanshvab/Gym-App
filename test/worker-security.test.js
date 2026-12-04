/* The server refuses what it must refuse — run against the real Worker and
   the real schema (test/worker-harness.js). Each block is named after what a
   person could do before it was fixed.

     node test/worker-security.test.js                                       */
const {boot}=require('./worker-harness');

let pass=0,fail=0;const T=[];
const t=(n,f)=>T.push([n,f]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const row=(W,a,b)=>W.DB.db.prepare('SELECT status,requested_by FROM friends WHERE user_id=? AND friend_id=?').get(a.id,b.id)||null;

/* ---------- B1: a friend request accepted by the person who sent it ----------
   friends/respond set both rows to accepted for whoever called it, without
   asking whether a request existed, whether it was still pending, or who had
   sent it. Anyone could send a request and then accept it themselves — or
   accept with no request at all, which changed nothing but answered
   "accepted" — and an accepted row is what opens another person's feed,
   comments and messages. Expected codes follow the project's rule: a missing
   resource is 404, the wrong state is 409, someone else's decision is 403. */

t('the sender of a friend request cannot accept it themselves',async()=>{
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn');
  is((await W.call('POST','friends/request',{handle:'bjorn'},a)).data.status,'pending');
  const r=await W.call('POST','friends/respond',{handle:'bjorn',accept:true},a);
  is(r.status,403,'answer');
  is(row(W,a,b),{status:'pending',requested_by:a.id},'her row is still a request');
  is(row(W,b,a),{status:'pending',requested_by:a.id},'and so is his');
  const feed=await W.call('GET','feed',undefined,a);
  ok(!JSON.stringify(feed.data).includes('bjorn'),'his feed stays closed to her');
});

t('accepting a request that does not exist is 404 and makes no friendship',async()=>{
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn');
  const r=await W.call('POST','friends/respond',{handle:'bjorn',accept:true},a);
  is(r.status,404);
  is([row(W,a,b),row(W,b,a)],[null,null],'no rows appear');
});

t('accepting twice is 409 the second time, not a silent "accepted"',async()=>{
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn');
  await W.call('POST','friends/request',{handle:'bjorn'},a);
  const first=await W.call('POST','friends/respond',{handle:'anna',accept:true},b);
  is([first.status,first.data.status],[200,'accepted'],'the person asked can say yes');
  is(row(W,a,b).status,'accepted'); is(row(W,b,a).status,'accepted');
  const again=await W.call('POST','friends/respond',{handle:'anna',accept:true},b);
  is(again.status,409);
});

t('declining needs a pending request; either side may withdraw it',async()=>{
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn'), c=W.user('carl');
  is((await W.call('POST','friends/respond',{handle:'carl',accept:false},a)).status,404,'nothing to decline');
  await W.call('POST','friends/request',{handle:'bjorn'},a);
  const w=await W.call('POST','friends/respond',{handle:'bjorn',accept:false},a);
  is([w.status,w.data.status],[200,'none'],'the sender can take a request back');
  is([row(W,a,b),row(W,b,a)],[null,null]);
  /* An accepted friendship is ended with DELETE /friends, not by "declining" it. */
  await W.call('POST','friends/request',{handle:'carl'},a);
  await W.call('POST','friends/respond',{handle:'anna',accept:true},c);
  is((await W.call('POST','friends/respond',{handle:'anna',accept:false},c)).status,409);
  is(row(W,a,c).status,'accepted','the friendship is untouched');
});

t('"Remove from friends" ends an accepted friendship',async()=>{
  /* The app's own button used to send respond(accept:false), which is now
     refused for an accepted friendship — so it must use DELETE /friends. */
  const fs=require('fs'),path=require('path');
  const src=fs.readFileSync(path.join(__dirname,'..','public','js','data','api.js'),'utf8');
  const un=src.slice(src.indexOf('function unfriend('),src.indexOf('function unfriend(')+400);
  ok(!/respondFriend\(/.test(un),'unfriend must not decline a request that no longer exists');
  ok(/removeFriend\(/.test(un),'it removes the friend');
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn');
  await W.call('POST','friends/request',{handle:'bjorn'},a);
  await W.call('POST','friends/respond',{handle:'anna',accept:true},b);
  const r=await W.call('DELETE','friends',{handle:'anna'},b);
  is([r.status,row(W,a,b),row(W,b,a)],[200,null,null]);
});

t('an unknown handle is 404',async()=>{
  const W=await boot(), a=W.user('anna');
  is((await W.call('POST','friends/respond',{handle:'nobody',accept:true},a)).status,404);
});

(async()=>{
  for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail?1:0);
})();
