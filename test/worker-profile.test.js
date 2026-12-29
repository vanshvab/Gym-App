/* OVERHUMAN — what others see in a profile is what its owner chose to show (worker/profile.js), against the real
   Worker and the real schema (test/worker-harness.js).

   Ivan, 27 Dec: «показувати за вибором людини що інші бачать в її профілі. Детальний вибір і одна кнопка зверху яка
   приховує або відкриває все»; strangers: «Бачать. Просто обмежено. Імʼя фото і можливо опис якщо є. Як в іншсті»;
   «Щоб його можна було знайти».

   WHAT THIS CHECKS, always by reading the answer of every route that serves the thing
     - no session is 401, malformed input 400, a nickname nobody has 404, and a blocked person gets the same 404;
     - each eye: what is closed is in none of profile, profile/history, feed, workout, friends, avatar, compete;
     - the top switch: name, nickname, Pro, photo and description stay, everything else goes;
     - a stranger: the name, the photo and the description; the open blocks only with the switch on; workouts only of an
       account open to everyone; never the programme; under 18 only the name;
     - the programme: friends only, no notes, and one that may be somebody else's shows its name only;
     - a hidden thing is not kept; withdrawing the sync consent takes the programme and the sports; erasing takes the row;
     - an older choice does not replace a newer one;
     - regression «when they were last online» was in the answer about a person whose request is not accepted. */
const fs=require('fs'),path=require('path');
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const day=n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10);

(async function(){
  const W=await H.boot({gate:false}), db=W.DB.db;      // the limits under the 18+ door (test/adults-only.test.js), by themselves
  const olena=W.user('olena','Olena'), marko=W.user('marko','Marko'), sofia=W.user('sofia','Sofia'), petro=W.user('petro','Petro');
  const teen=W.user('teen','Teen',{born:2010}), blocked=W.user('blocked','Blocked');
  const friends=async(a,b)=>{await W.call('POST','friends/request',{handle:b.handle},a);await W.call('POST','friends/respond',{handle:a.handle,accept:true},b)};
  await friends(marko,olena); await friends(petro,teen);
  /* sofia follows olena with her yes; petro is a stranger to olena */
  await W.call('POST','social/me',{vis:'approve',at:1},olena);
  await W.call('POST','follow',{handle:'olena'},sofia); await W.call('POST','follow/respond',{handle:'sofia',accept:true},olena);
  const ex=[{id:'bench',name:'Bench Press',sets:3,rows:[{w:60,r:8,k:'',pr:0},{w:65,r:6,k:'',pr:1}]}];
  await W.call('POST','workouts',{workouts:[
    {id:'w1',date:day(1),title:'Legs',meso:'Upper / lower',week:4,duration_min:62,volume_kg:9840,sets:18,payload:{stim:20,prs:2,fig:'f',exercises:ex}},
    {id:'w2',date:day(40),title:'Old',meso:'',week:0,duration_min:50,volume_kg:100,sets:9,payload:{prs:1,exercises:ex}}]},olena);
  const jpg=fs.readFileSync(path.join(__dirname,'fixtures','avatar-256.jpg'));
  for(const u of [olena,teen])db.prepare('INSERT INTO avatars (user_id,data,v) VALUES (?,?,?)').run(u.id,jpg,7);

  let at=1000;
  const slot=o=>Object.assign({x:'bench',n:'Bench Press',sets:3,lo:6,hi:8},o||{});
  const prog=(orig,o)=>Object.assign({pack:{programs:[{name:'Upper / lower',note:'private note',weeks:6,orig:orig,days:[{name:'A',slots:[slot({note:'my elbow'})]},{name:'B',slots:[slot()]}]}]},goal:'Stronger back',w:4,of:6,pct:50},o||{});
  const base=()=>({on:true,strangers:false,hide:[],bio:'Skis and squats',pron:'she/her',city:{country:'NO',city:'Oslo',cityUk:'Осло'},sports:'gym,run',program:prog('own')});
  const set=async(o,who)=>{const r=await W.call('POST','profile/me',Object.assign(base(),{at:++at},o||{}),who||olena);is(r.status,200,JSON.stringify(r.data));return r.data};
  const see=async(who,h)=>(await W.call('GET','profile?handle='+(h||'olena'),undefined,who)).data.profile;
  const feed=async who=>((await W.call('GET','feed',undefined,who)).data.feed||[]).find(w=>w.id==='w1');
  const post=who=>W.call('GET','workout?id=w1',undefined,who);
  const row=()=>db.prepare('SELECT * FROM profile_prefs WHERE user_id=?').get(olena.id);

  await t('no session: every route is 401',async()=>{
    for(const [m,p,b] of [['POST','profile/me',base()],['GET','profile?handle=olena'],['GET','profile/history?handle=olena']])is((await W.call(m,p,b)).status,401,m+' '+p);
  });
  await t('malformed input is 400 or 404, never 500',async()=>{
    for(const b of ['null','[]','{',{at:1},{at:'x',on:true,strangers:true,hide:[]},{at:1,on:1,strangers:true,hide:[]},{at:1,on:true,strangers:true,hide:'photo'}])
      is((await W.call('POST','profile/me',b,olena)).status,400,JSON.stringify(b));
    for(const h of ['','%27--','nobody_here'])is((await W.call('GET','profile?handle='+h,undefined,marko)).status,404,h);
    ok(!row(),'a refused answer was written');
  });
  await t('someone who has not answered: a friend sees what the feed already shows, and nothing new',async()=>{
    const p=await see(marko);
    is([p.name,p.rel,p.ava,p.history.total,p.program,p.sports,p.stats.n,p.bio],['Olena','friend',7,2,undefined,undefined,1,undefined]);
    const s=await see(petro);
    is([s.rel,s.limited,s.ava,s.history],['stranger',true,undefined,undefined],'a photo given for friends reached a stranger');
    is((await W.call('GET','avatar/olena',undefined,petro)).status,404);
  });
  await set();
  await t('all open: the friend gets every block; no note travels in the programme',async()=>{
    const p=await see(marko);
    is([p.bio,p.pron,p.city.city,p.sports,p.ava],['Skis and squats','she/her','Oslo',['gym','run'],7]);
    is([p.stats.n,p.stats.prs],[1,2],'four weeks');
    is([p.program.name,p.program.goal,p.program.days,p.program.week,p.program.add],['Upper / lower','Stronger back',2,{w:4,of:6,pct:50},true]);
    ok(!/private note|my elbow/.test(JSON.stringify(p)),'a note reached a friend');
    is(p.history.rows.map(w=>w.id),['w1','w2']);
  });
  await t('a follower gets the same without the programme, the figure and online',async()=>{
    const p=await see(sofia);
    is([p.rel,p.program,p.last_seen,p.since,p.history.rows[0].fig],['follower',undefined,undefined,undefined,null]);
    is([p.history.total,p.sports.length,p.ava],[2,2,7]);
  });

  /* key → what a friend must no longer find, wherever it is served */
  const gone={
    photo:async()=>{is((await see(marko)).ava,undefined);is((await W.call('GET','avatar/olena',undefined,marko)).status,404,'avatar');is((await feed(marko)).ava,null,'feed');
      is((await W.call('GET','friends',undefined,marko)).data.friends[0].ava,null,'friends');is((await W.call('GET','compete',undefined,marko)).data.people.find(x=>x.handle==='olena').ava,null,'board');
      is((await W.call('GET','users/lookup?handle=olena',undefined,petro)).data.user.ava,null,'lookup')},
    online:async()=>{is((await see(marko)).last_seen,undefined);is((await W.call('GET','friends',undefined,marko)).data.friends[0].last_seen,null)},
    fig:async()=>{is((await see(marko)).history.rows[0].fig,null);is((await feed(marko)).fig,null);is((await post(marko)).data.workout.fig,null)},
    pron:async()=>{is((await see(marko)).pron,undefined);is(row().pron,null,'kept')},
    bio:async()=>{is((await see(marko)).bio,undefined);is((await W.call('GET','friends',undefined,marko)).data.friends[0].bio,null);is(row().bio,null,'kept')},
    stats:async()=>is((await see(marko)).stats,undefined),
    program:async()=>{is((await see(marko)).program,undefined);is(row().program,null,'kept')},
    pdays:async()=>{const p=(await see(marko)).program;is([p.name,p.pack,p.add],['Upper / lower',null,false]);ok(!/bench/.test(row().program),'the days are kept')},
    pweek:async()=>is((await see(marko)).program.week,null),
    padd:async()=>{const p=(await see(marko)).program;is(p.add,false);ok(p.pack)},
    sports:async()=>{is((await see(marko)).sports,undefined);is(row().sports,null,'kept')},
    history:async()=>{is((await see(marko)).history,null);is((await W.call('GET','profile/history?handle=olena',undefined,marko)).data,{rows:[],total:0});ok(!(await feed(marko)),'feed');
      is((await post(marko)).status,404,'post');is((await W.call('GET','comments?workout_id=w1',undefined,marko)).status,403,'comments');is((await W.call('POST','likes',{workout_id:'w1'},marko)).status,403,'like');
      ok(!(await W.call('GET','compete',undefined,marko)).data.people.some(x=>x.handle==='olena'),'board')},
    wex:async()=>{for(const w of [(await see(marko)).history.rows[0],await feed(marko),(await post(marko)).data.workout])is([w.exercises,w.ex_n],[[],0]);is((await W.call('GET','compete/vs?handle=olena',undefined,marko)).status,404)},
    wsets:async()=>{const w=(await post(marko)).data.workout;is(w.exercises[0].rows,undefined);is(w.exercises[0].name,'Bench Press');is((await W.call('GET','compete/vs?handle=olena',undefined,marko)).status,404)},
    wpr:async()=>{const w=(await post(marko)).data.workout;is([w.prs,w.exercises[0].rows.map(s=>s.pr)],[null,[0,0]]);is((await feed(marko)).prs,null);is((await see(marko)).stats.prs,null);
      is((await W.call('GET','compete',undefined,marko)).data.people.find(x=>x.handle==='olena').w[0].x[0][1].map(s=>s[2]),[0,0],'board')},
    wtime:async()=>{for(const w of [(await see(marko)).history.rows[0],await feed(marko),(await post(marko)).data.workout])is([w.duration_min,w.volume_kg,w.stim],[0,0,null])},
    wprog:async()=>{for(const w of [(await see(marko)).history.rows[0],await feed(marko),(await post(marko)).data.workout])is([w.meso,w.week],['',0])},
    compare:async()=>{is((await W.call('GET','compete/vs?handle=olena',undefined,marko)).status,404);ok(!(await W.call('GET','compete',undefined,marko)).data.people.some(x=>x.handle==='olena'));is((await see(marko)).compare,false)},
  };
  const P=await import(path.join(__dirname,'..','worker','profile.js'));
  await t('every eye has its check here',async()=>is(Object.keys(gone).sort(),P.PROF_KEYS.slice().sort()));
  for(const k of Object.keys(gone)){
    await set();
    await t('open again, then closed: '+k,async()=>{
      let red='';try{await gone[k]()}catch(e){red=e.message||'red'}
      ok(red,'the check passes while it is open: it tests nothing');
      await set({hide:[k]});await gone[k]();
    });
  }
  await t('one\'s own view is never cut',async()=>{await set({on:false});ok(await feed(olena));is((await post(olena)).data.workout.duration_min,62);is((await see(olena)).history.total,2)});
  await t('the top switch: the name, Pro, the photo and the description stay, everything else goes',async()=>{
    await set({on:false});
    const p=await see(marko);
    is([p.name,p.handle,p.bio,p.ava,p.hidden],['Olena','olena','Skis and squats',7,true]);
    is([p.pron,p.city,p.sports,p.program,p.stats,p.history,p.last_seen],[undefined,undefined,undefined,undefined,undefined,undefined,undefined]);
    ok(!(await feed(marko)));is((await post(marko)).status,404);
    const r=row();is([r.pron,r.city,r.sports,r.program],[null,null,null,null],'kept');
    const u=(await W.call('GET','users/lookup?handle=olena',undefined,petro)).data.user;
    is([u.name,u.bio,u.ava,u.relation],['Olena','Skis and squats',7,'none'],'found by nickname');
  });
  await t('a stranger: the name, the photo and the description; nothing else while the switch is off',async()=>{
    await set();const p=await see(petro);
    is(Object.keys(p).sort(),['ava','bio','chat','follow','handle','hidden','limited','max','name','pro','rel','relation']);
    is([p.pro,p.limited],[null,true]);is((await W.call('GET','avatar/olena',undefined,petro)).status,200);
    is((await W.call('GET','profile/history?handle=olena',undefined,petro)).data.total,0);
  });
  await t('strangers let in: the open blocks, never the programme; workouts only of an account open to everyone',async()=>{
    await set({strangers:true,hide:['sports']});let p=await see(petro);
    is([p.pron,p.stats.n,p.sports,p.program,p.history,p.compare],['she/her',1,undefined,undefined,null,false]);
    await W.call('POST','social/me',{vis:'all',at:2},olena);p=await see(petro);
    is(p.history.total,2);ok(p.history.rows.every(w=>w.stranger===1&&!w.exercises.some(x=>x.rows)&&w.fig===null),'more than a stranger may have');
    is((await post(petro)).status,404,'the post itself');
    await set({strangers:true,on:false});is((await see(petro)).stats,undefined);
    await W.call('POST','social/me',{vis:'approve',at:3},olena);
  });
  await t('under 18, a stranger gets the name and the nickname, whatever was chosen; a friend sees the rest',async()=>{
    await set({strangers:true},teen);
    const p=await see(marko,'teen');is([p.name,p.ava,p.bio,p.pron,p.stats,p.limited],['Teen',undefined,undefined,undefined,undefined,true]);
    is((await W.call('GET','avatar/teen',undefined,marko)).status,404);
    is((await W.call('GET','users/lookup?handle=teen',undefined,marko)).data.user.ava,undefined);
    is((await see(petro,'teen')).bio,'Skis and squats');
  });
  await t('blocked either way: the same 404 as a nickname nobody has',async()=>{
    await set({strangers:true});await W.call('POST','blocks',{handle:'blocked'},olena);
    ok(db.prepare('SELECT 1 FROM blocks').get(),'the block was not made');
    const a=await W.call('GET','profile?handle=olena',undefined,blocked), b=await W.call('GET','profile?handle=nobody_here',undefined,blocked);
    is([a.status,a.data],[404,b.data]);is((await W.call('GET','avatar/olena',undefined,blocked)).status,404);
  });
  await t('a programme from a file, Hevy or a friend shows its name only, until its owner says it is theirs',async()=>{
    for(const o of ['file','hevy','friend','']){
      await set({program:prog(o)});let p=(await see(marko)).program;is([p.name,p.pack,p.add],['Upper / lower',null,false],o);
      await set({program:prog(o,{mine:true})});ok((await see(marko)).program.pack,o+' confirmed');
    }
  });
  await t('an older choice does not replace a newer one',async()=>{
    await set({hide:['photo']});const r=await W.call('POST','profile/me',Object.assign(base(),{at:5}),olena);
    is(r.data.at,at);is((await see(marko)).ava,undefined);
  });
  await t('words of a sexual nature are left out, and what was being hidden is still hidden',async()=>{
    const r=await set({hide:['photo'],bio:'porn'});is(r.out,['bio']);is([row().bio,(await see(marko)).ava],[null,undefined]);
  });
  await t('regression: a person who only asked to be a friend is not told when I was last online',async()=>{
    await W.call('POST','friends/request',{handle:'olena'},petro);
    const f=(await W.call('GET','friends',undefined,petro)).data.friends.find(x=>x.handle==='olena');
    is([f.status,f.last_seen,f.ava],['pending',null,null]);
    is((await W.call('GET','friends',undefined,olena)).data.friends.find(x=>x.handle==='petro').last_seen,null);
    ok((await W.call('GET','friends',undefined,marko)).data.friends[0].last_seen>0,'a friend no longer sees it');
  });
  await t('strangers\' profiles are limited: past 120 an hour it is 429, a friend\'s still opens',async()=>{
    for(let i=0;i<130;i++)await W.call('GET','profile?handle=nobody_here',undefined,marko);
    is((await W.call('GET','profile?handle=nobody_here',undefined,marko)).status,429);ok(await see(marko));
  });
  await t('withdrawing the copy consent takes the programme and the sports, not the choice; erasing takes the row',async()=>{
    await set({hide:['online']});await W.call('POST','consents',{kind:'sync',granted:false,v:'1'},olena);
    const r=row();is([r.sports,r.program,r.hide],[null,null,',online,']);
    await set();is([row().sports,row().program],[null,null],'kept again without the consent');
    const {ERASE}=await import(path.join(__dirname,'..','worker','account.js'));
    ok(ERASE.some(e=>e[0]==='profile_prefs'));
  });
  await t('four weeks: a week in a row counts from Monday, and the running week without a workout does not break it',async()=>{
    const r=d=>({date:d,prs:1}), pvStats=require('../public/js/domain/profile-vis.js').pvStats;
    /* 2026-12-27 is a Sunday; Mondays: 21, 14, 7 Dec */
    is(pvStats([r('2026-12-22'),r('2026-12-15'),r('2026-12-02')],'2026-12-27'),{n:3,prs:3,weeks:2});
    is(pvStats([r('2026-12-22'),r('2026-11-29')],'2026-12-28'),{n:1,prs:1,weeks:1});
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
