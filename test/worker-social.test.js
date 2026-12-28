/* OVERHUMAN — following, «Хто бачить твої тренування» and Find athletes
   (worker/social.js), against the real Worker and the real schema
   (test/worker-harness.js).

   WHAT THIS CHECKS
     - a private account («Лише ті, кого я схвалю»): a follow is a request, and
       until it is accepted the person's workouts are in nobody's feed, and
       likes and comments on them are refused; accepted, they are served;
     - an open account («Усі»): a follow is accepted at once and the workouts
       arrive; a person who never answered is treated as private and not listed;
     - the newer decision wins on the server; an older one does not overwrite it;
     - under 18 or no age on record (Ivan, 15 Dec, «Це ок»): in friends of friends
       as usual, in active athletes only once they open themselves, never in the
       same city; private accounts, friends, oneself and anyone blocked never;
     - the same city lists only people who show their city; no coordinates are stored;
     - a block ends a follow both ways; erasing the account erases its follows;
     - Find athletes is rate-limited per person (60 an hour, then 429). */
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const W=await H.boot({gate:false});      // the limits under the 18+ door (test/adults-only.test.js), by themselves
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha'), taras=W.user('taras','Taras Melnyk');
  const priv=W.user('closed','Closed Person'), teen=W.user('teen','Teen Lifter',{born:2010}), noage=W.user('noage','No Age',{age:false});
  const quiet=W.user('quiet','Never Answered'), blocker=W.user('blocker','Blocker');
  const today=new Date().toISOString().slice(0,10);
  const work=async(who,id)=>W.call('POST','workouts',{workouts:[{id,date:today,title:'Push day',duration_min:58,volume_kg:6150,sets:16,payload:{exercises:[{name:'Bench Press',sets:5}]}}]},who);
  const feedIds=async who=>((await W.call('GET','feed',undefined,who)).data.feed||[]).map(w=>w.id);
  const vis=(who,v,at)=>W.call('POST','social/me',{vis:v,at:at||Date.now()},who);
  const friends=async(a,b)=>{await W.call('POST','friends/request',{handle:b.handle},a);await W.call('POST','friends/respond',{handle:a.handle,accept:true},b)};

  await t('no session: every new route is 401',async()=>{
    for(const [m,p,b] of [['GET','social/me'],['POST','social/me',{vis:'all',at:1}],['POST','follow',{handle:'masha'}],['DELETE','follow',{handle:'masha'}],['POST','follow/respond',{handle:'masha',accept:true}],['GET','discover']])
      is((await W.call(m,p,b)).status,401,m+' '+p);
  });
  await t('malformed input is 400, never 500',async()=>{
    is((await W.call('POST','social/me',{vis:'friends',at:1},ivan)).status,400,'unknown choice');
    is((await W.call('POST','social/me',{vis:'all'},ivan)).status,400,'no time');
    is((await W.call('POST','social/me','null',ivan)).status,400,'null body');
    is((await W.call('POST','follow',{handle:''},ivan)).status,400,'no handle');
    is((await W.call('POST','follow',{handle:'ivan'},ivan)).status,400,'oneself');
    is((await W.call('POST','follow',{handle:'nobody_here'},ivan)).status,404,'nobody');
  });

  await vis(priv,'approve'); await work(priv,'wp1');
  await t('a private account: the follow is a request, and its workouts are not served',async()=>{
    is((await W.call('POST','follow',{handle:'closed'},ivan)).data,{status:'pending'});
    ok((await feedIds(ivan)).indexOf('wp1')<0,'a private workout reached the feed of someone not approved');
    is((await W.call('POST','likes',{workout_id:'wp1'},ivan)).status,403,'a like on a private workout');
    is((await W.call('GET','comments?workout_id=wp1',undefined,ivan)).status,403,'comments on a private workout');
    is((await W.call('POST','comments',{workout_id:'wp1',body:'nice'},ivan)).status,403,'a comment on a private workout');
    is((await W.call('POST','reports',{kind:'workout',id:'wp1',reason:'spam'},ivan)).status,404,'a report on a workout one cannot see');
  });
  await t('the request is in the person\'s Friends tab; only they can accept it',async()=>{
    is(((await W.call('GET','friends',undefined,priv)).data.follow_requests||[]).map(x=>x.handle),['ivan']);
    is((await W.call('POST','follow/respond',{handle:'closed',accept:true},ivan)).status,404,'the follower accepted their own request');
    is((await W.call('POST','follow/respond',{handle:'ivan',accept:true},priv)).data,{status:'accepted'});
    ok((await feedIds(ivan)).indexOf('wp1')>=0,'an approved follower does not get the workout');
    is((await W.call('POST','likes',{workout_id:'wp1'},ivan)).status,200,'a like by an approved follower');
    is((await W.call('GET','comments?workout_id=wp1',undefined,ivan)).status,200,'comments for an approved follower');
  });
  await t('unfollowing takes the workouts away again',async()=>{
    is((await W.call('DELETE','follow',{handle:'closed'},ivan)).data,{status:'none'});
    ok((await feedIds(ivan)).indexOf('wp1')<0,'still in the feed after unfollowing');
  });

  await vis(taras,'all'); await work(taras,'wt1');
  await t('an open account: the follow is accepted at once and the workout arrives',async()=>{
    is((await W.call('POST','follow',{handle:'taras'},ivan)).data,{status:'accepted'});
    const f=(await W.call('GET','feed',undefined,ivan)).data.feed.find(w=>w.id==='wt1');
    ok(f,'the workout of someone followed is not in the feed');
    is([f.friend,f.ava,f.mine],[false,null,false],'a followed stranger is not a friend and shows no photo');
    ok(f.at>0,'no time for "5 h ago"');
  });
  await t('someone who never answered is private: the follow waits',async()=>{
    await work(quiet,'wq1');
    is((await W.call('POST','follow',{handle:'quiet'},ivan)).data,{status:'pending'});
    ok((await feedIds(ivan)).indexOf('wq1')<0,'an unanswered account was served to a stranger');
  });
  await t('an open account under 18 still has to approve',async()=>{
    await vis(teen,'all');
    is((await W.call('POST','follow',{handle:'teen'},ivan)).data,{status:'pending'});
  });

  await t('the newer decision wins; an older one does not overwrite it',async()=>{
    const t0=Date.now();
    is((await vis(masha,'approve',t0+1000)).data,{vis:'approve',teen:false,at:t0+1000});
    is((await vis(masha,'all',t0)).data,{vis:'approve',teen:false,at:t0+1000},'an older answer overwrote a newer one');
    is((await W.call('POST','social/me',{vis:'all',teen:true,at:t0},masha)).data.teen,false,'an older answer opened the account');
    is((await vis(masha,'all',t0+2000)).data,{vis:'all',teen:false,at:t0+2000});
    is((await W.call('GET','social/me',undefined,masha)).data,{vis:'all',teen:false,at:t0+2000});
    is((await W.call('POST','social/me',{vis:'all',teen:'yes',at:t0+3000},masha)).status,400,'teen is a yes or a no');
  });

  /* Find athletes: Ivan's friend Masha has friends Taras, the teen, no-age and the private one. */
  await friends(ivan,masha);
  for(const x of [taras,teen,noage,priv,quiet])await friends(masha,x);
  await vis(noage,'all');
  for(const [who,id] of [[teen,'wteen'],[noage,'wna'],[taras,'wt2']])await work(who,id);
  const disc=async(who,q)=>(await W.call('GET','discover'+(q||''),undefined,who));
  /* Ivan, 15 Dec («Це ок», as on Instagram): friends of friends see an under-18 as
     usual; Active athletes only once it opens itself; the same city never. */
  await t('friends of friends: open accounts, an under-18 among them as usual, with the friend in common',async()=>{
    const d=(await disc(ivan)).data;
    is(d.know.map(x=>x.handle),['noage','taras','teen'],'friends of friends');
    ok(d.know.every(x=>x.why.k==='via'&&x.why.name==='Masha'),'the friend in common');
    is(d.know.find(x=>x.handle==='taras').rel,'accepted','Ivan already follows Taras');
  });
  await t('an under-18 or an account with no age is not in Active athletes until it opens itself',async()=>{
    const d=(await disc(ivan)).data, act=d.active.map(x=>x.handle);
    ok(act.indexOf('teen')<0,'an under-18 account was among the active athletes by default');
    ok(act.indexOf('noage')<0,'an account with no age was among the active athletes by default');
  });
  await t('private, unanswered, friends and oneself are never listed',async()=>{
    const d=(await disc(ivan)).data, all=d.know.concat(d.active,d.near).map(x=>x.handle);
    ok(all.indexOf('closed')<0,'a private account was listed');
    ok(all.indexOf('quiet')<0,'an account that never answered was listed');
    ok(all.indexOf('masha')<0,'a friend was listed');
    ok(all.indexOf('ivan')<0,'oneself was listed');
  });
  await t('active athletes: the most workouts this week',async()=>{
    const d=(await disc(ivan)).data;
    is(d.active.map(x=>x.handle),['taras']);
    is(d.active[0].why,{k:'active',n:2});
  });
  await t('the same city: only people who show it, by city id, no coordinates kept',async()=>{
    const oslo=3143244;
    const sofia=W.user('sofia','Sofia Lysenko'), dmytro=W.user('dmytro','Dmytro');
    await W.call('POST','social/me',{vis:'all',at:Date.now(),city_id:oslo,lat:59.9,lon:10.7},sofia);
    await W.call('POST','social/me',{vis:'all',at:Date.now(),city_id:null},dmytro);
    is((await disc(ivan,'?city='+oslo)).data.near.map(x=>x.handle),['sofia']);
    is((await disc(ivan)).data.near,[],'a list for a city nobody asked for');
    const cols=W.DB.db.prepare('PRAGMA table_info(social_prefs)').all().map(c=>c.name);
    is(cols,['user_id','vis','vis_at','city_id','teen_open'],'social_prefs keeps more than the city id');
  });
  await t('an under-18 that opened itself is among the active athletes, and never in the same city list',async()=>{
    const oslo=3143244;
    is((await W.call('POST','social/me',{vis:'all',teen:true,at:Date.now(),city_id:oslo},teen)).data.teen,true);
    const d=(await disc(ivan,'?city='+oslo)).data;
    ok(d.active.map(x=>x.handle).indexOf('teen')>=0,'the teen opened itself and is still hidden');
    is(d.near.map(x=>x.handle),['sofia'],'an under-18 in the same-city list');
    is((await W.call('POST','follow',{handle:'teen'},taras)).data,{status:'pending'},'an open under-18 still approves each follow');
  });
  await t('a block ends the follow both ways and hides each from the other',async()=>{
    await vis(blocker,'all'); await work(blocker,'wb1');
    is((await W.call('POST','follow',{handle:'blocker'},ivan)).data,{status:'accepted'});
    await W.call('POST','blocks',{handle:'ivan'},blocker);
    ok((await feedIds(ivan)).indexOf('wb1')<0,'a blocker\'s workout in the feed');
    is(W.DB.db.prepare('SELECT COUNT(*) n FROM follows WHERE follower_id=? AND followee_id=?').get(ivan.id,blocker.id).n,0,'the follow survived the block');
    is((await W.call('POST','follow',{handle:'blocker'},ivan)).status,404,'following someone who blocked you');
    ok((await disc(ivan)).data.active.map(x=>x.handle).indexOf('blocker')<0,'a blocker listed');
  });
  await t('Find athletes is limited per person (60 an hour, then 429)',async()=>{
    const r=W.user('robot','Robot'); let last=0;
    for(let i=0;i<61;i++)last=(await disc(r)).status;
    is(last,429);
    is((await disc(masha)).status,200,'another person');
  });
  await t('the account\'s follows and choice go with it (GDPR Art. 17)',async()=>{
    const {ERASE}=await import('../worker/account.js');
    const names=ERASE.map(x=>x[0]);
    ok(names.indexOf('follows')>=0&&names.indexOf('social_prefs')>=0,'erasure misses the new tables');
    for(const [k,sql] of ERASE.filter(x=>x[0]==='follows'||x[0]==='social_prefs'))W.DB.db.prepare(sql.replace(/\?1/g,'?')).run(...(sql.match(/\?1/g)||[]).map(()=>taras.id));
    is(W.DB.db.prepare('SELECT COUNT(*) n FROM follows WHERE follower_id=? OR followee_id=?').get(taras.id,taras.id).n,0);
    is(W.DB.db.prepare('SELECT COUNT(*) n FROM social_prefs WHERE user_id=?').get(taras.id).n,0);
  });

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
