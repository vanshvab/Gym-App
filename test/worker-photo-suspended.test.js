/* A suspended or banned account uploads no photo — run against the real
   Worker and the real schema (test/worker-harness.js), with the real
   256 px JPEG the app's encoder writes (test/fixtures/avatar-256.jpg).

   Posts, comments and messages refused a suspended account, but the photo
   routes did not: a profile photo or a workout photo still went up, and
   friends saw it.

     node test/worker-photo-suspended.test.js                                */
const fs=require('fs'),path=require('path');
const {boot}=require('./worker-harness');

let pass=0,fail=0;const T=[];
const t=(n,f)=>T.push([n,f]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const JPEG='data:image/jpeg;base64,'+fs.readFileSync(path.join(__dirname,'fixtures','avatar-256.jpg')).toString('base64');
/* The decision the owner writes (worker/safety.js resolveReport). */
const restrict=(W,who,action,until)=>W.DB.db.prepare("INSERT INTO mod_actions (id, user_id, action, reason, created_at, until) VALUES (?, ?, ?, 'spam', ?, ?)")
  .run('m'+who.id+action,who.id,action,Date.now(),until===undefined?null:until);
const avatars=(W,who)=>W.DB.db.prepare('SELECT COUNT(*) n FROM avatars WHERE user_id=?').get(who.id).n;

t('a suspended account cannot upload a profile photo',async()=>{
  const W=await boot(), a=W.user('anna');
  restrict(W,a,'suspend',Date.now()+7*864e5);
  const r=await W.call('POST','avatar',{data:JPEG},a);
  is([r.status,r.data.error],[403,'mod.suspended']);
  is(avatars(W,a),0,'nothing stored');
  is((await W.call('DELETE','avatar',{},a)).status,200,'taking an old one down still works');
});

t('a banned account cannot upload a workout photo',async()=>{
  const W=await boot(), a=W.user('anna');
  is((await W.call('POST','workouts',{workouts:[{id:'wa1',date:'2026-12-08',title:'Legs',payload:{}}]},a)).status,200);
  restrict(W,a,'ban');
  const r=await W.call('POST','photo',{kind:'workout',ref:'wa1',data:JPEG},a);
  is([r.status,r.data.error],[403,'mod.banned']);
  is(W.DB.db.prepare("SELECT COUNT(*) n FROM social_hits WHERE user_id=? AND kind='wphoto'").get(a.id).n,0,'no upload counted');
});

t('an account whose suspension has ended uploads again',async()=>{
  const W=await boot(), a=W.user('anna');
  restrict(W,a,'suspend',Date.now()-1000);
  const r=await W.call('POST','avatar',{data:JPEG},a);
  ok(r.status!==403,'still refused after the suspension ended: '+JSON.stringify(r.data));
});

(async()=>{
  for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail?1:0);
})();
