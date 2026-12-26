/* OVERHUMAN — what the server tells other people, against the real Worker and the real schema.
   Ivan, 25 Dec: «Особисті дані по дефолту закриті у всіх». Body weight, measurements, body fat, body photos, age, height,
   e-mail, food, sleep, cycle, pains: no answer to anyone else carries them.

   Olena's account holds every one of them with a value that occurs nowhere else, and her phone also (wrongly) puts them
   into a post and a program. Then a friend, an accepted follower, a stranger and somebody with no account ask for
   everything the server can say about her. Not one of the values may be in an answer, and the city only after she turned
   it on.   node test/worker-personal-data.test.js                                          */
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const M={weight:'83.417',waist:'91.283',fat:'17.639',photo:'bphoto-7f3a',height:'171.29',born:'1987-03-14',mail:'olena.private',food:'zq-buckwheat',sleep:'407.31',cycle:'zq-cycle',pain:'zq-shoulder'};
const PRIV={bodyweight:+M.weight,bw:[{date:'2026-12-01',kg:+M.weight}],ms:[{waist:+M.waist,bf:+M.fat}],bp:[M.photo],h:+M.height,bday:M.born,email:M.mail,food:M.food,sleep:+M.sleep,cycle:M.cycle,injuries:[M.pain]};
(async function(){
  const W=await H.boot(), db=W.DB.db, day=new Date().toISOString().slice(0,10);
  const olena=W.user('olena','Olena',{bday:M.born}), friend=W.user('friend','Friend'), fan=W.user('fan','Fan'), stranger=W.user('stranger','Stranger');
  db.prepare('UPDATE users SET email=? WHERE id=?').run(M.mail+'@example.com',olena.id);
  await W.call('POST','consents',{kind:'sync',granted:true,v:'1'},olena);
  const st=await W.call('POST','state',{base:0,enc:'json',data:JSON.stringify({profile:PRIV,sessions:[],food:{log:[PRIV]}})},olena);
  const vis=(city)=>W.call('POST','social/me',Object.assign({vis:'all',at:Date.now()},city?{city_id:city}:{}),olena);
  await vis();
  const wk={id:'wo',date:day,title:'Pull',duration_min:50,volume_kg:500,sets:2,...PRIV,payload:{...PRIV,stim:9,prs:1,exercises:[{id:'s_pull_up',name:'Pull Up',sets:2,bw:1,...{bodyweight:+M.weight,note:M.pain},rows:[{w:10,r:8,k:'',pr:1,bodyweight:+M.weight},{w:10,r:7,k:'',pr:0}]}]}};
  await W.call('POST','workouts',{workouts:[wk]},olena);
  await W.call('POST','friends/request',{handle:'friend'},olena);await W.call('POST','friends/respond',{handle:'olena',accept:true},friend);
  await W.call('POST','follow',{handle:'olena'},fan);await W.call('POST','follow/respond',{handle:'fan',accept:true},olena);
  await W.call('POST','comments',{workout_id:'wo',body:'Nice'},olena);
  const pack={...PRIV,programs:[{name:'Pull',weeks:4,...PRIV,days:[{name:'A',...PRIV,slots:[{x:'s_pull_up',n:'Pull up',sets:3,lo:5,hi:8,w:+M.weight,...PRIV}]}]}]};
  const sent=(await W.call('POST','share/send',{to:'friend',pack,body:'Program'},olena)).data;
  const link=(await W.call('POST','share/link',{ref:'m1',pack},olena)).data;
  const inv=(await W.call('GET','invite/link',undefined,olena)).data.token;
  const silent=(r,what)=>{const s=JSON.stringify(r.data);for(const k in M)ok(s.indexOf(M[k])<0,what+' gives out '+k)};
  const people=[['a friend',friend],['an accepted follower',fan],['a stranger',stranger]];
  await t('the account really holds them',async()=>{
    const s=JSON.stringify((await W.call('GET','state',undefined,olena)).data);ok(st.status===200&&s.indexOf(M.weight)>=0&&s.indexOf(M.pain)>=0,'the state was not kept: '+st.status);
    ok(db.prepare("SELECT payload AS p FROM workouts WHERE id='wo'").get(),'no post');ok(sent.id&&link.token&&inv,'no program, link or invitation')});
  const ASK=[['the feed','feed',/wo/],['a workout','workout?id=wo',/s_pull_up/],['comments','comments?workout=wo'],['friends','friends',/olena/],['the competition board','compete?since=2026-01-01',/s_pull_up/],
    ['Compare','compete/vs?handle=olena',/s_pull_up/],['search by nickname','users/lookup?handle=olena',/olena/],['Find athletes','discover?city=703448'],['her chat','messages?with=olena'],
    ['chats','messages'],['a program sent','share/get?id='+sent.id,/Pull/],['her photo','avatar?handle=olena'],['an invitation','invite/peek?token='+inv,/olena/],['the account','me'],
    ['her state','state?user=olena']];
  for(const [name,path,has] of ASK)await t(name+': nothing of the body or health for anyone else',async()=>{
    let seen=false;
    for(const [who,u] of people){const r=await W.call('GET',path,undefined,u);ok(r.status<500,who+' got '+r.status);silent(r,name+' for '+who);if(has&&has.test(JSON.stringify(r.data)))seen=true}
    ok(!has||seen,'nobody got an answer with her in it, so nothing was checked')});
  await t('with no account: an invitation and a program link say a name and a program',async()=>{
    for(const p of['invite/who?token='+inv,'share/open?token='+link.token]){const r=await W.call('GET',p);ok(r.status===200&&/olena/.test(JSON.stringify(r.data)),p+' '+r.status);silent(r,p)}
    for(const [,p] of ASK){const r=await W.call('GET',p);ok(r.status===401||r.status===404||r.status===405,p+' without a session: '+r.status)}});
  await t('a report shows its reader the words, never the body',async()=>{
    for(const [kind,id] of[['workout','wo'],['user','olena']])await W.call('POST','reports',{kind,id,reason:"spam"},friend);
    const n=db.prepare('SELECT content FROM reports').all();ok(n.length,'no report was filed');silent({data:n},'a report')});
  await t('the city is nowhere until she turns it on, and then only as "the same city"',async()=>{
    const near=async()=>(await W.call('GET','discover?city=703448',undefined,stranger)).data.near;
    ok((await near()).length===0,'listed by city before the yes');
    await vis(703448);const n=await near();ok(n.length===1&&n[0].handle==='olena'&&!/703448/.test(JSON.stringify(n)),JSON.stringify(n));
    await vis();ok((await near()).length===0,'still listed after switching it off')});
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
