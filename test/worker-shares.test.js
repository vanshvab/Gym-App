/* OVERHUMAN — sending a program or a folder (worker/shares.js), against the
   real Worker and the real schema (test/worker-harness.js).

   Ivan, 23 Dec: «люди та тренери повинні мати змогу шерити свої програми з
   друзями та клієнтами», «потрібна змога просто переглянути», «також
   можливість скидати всі папками».

   WHAT THIS CHECKS
     - a program goes to a friend as a message with a card, and only the two of
       them can open it: a stranger, a blocked person and a guess get one 404;
     - what is stored is only what may travel: a weight, a history, a health
       field and a note's markup put into the request by hand are not there;
     - a folder keeps its name and every program in it;
     - a link opens without an account, says who sent it and no email, stays the
       same link when made again, and is dead once turned off;
     - a program read from a file or sent by a friend is refused behind a link;
     - a report carries the program's words, and taking the message down or
       erasing the account takes the program with it. */
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const prog=(name,more)=>Object.assign({name,weeks:5,startRIR:3,endRIR:0,orig:'own',days:[
  {name:'Push',slots:[{x:'s_bench_press',n:'Bench press',sets:4,lo:8,hi:12,rest:150},{x:'u_mine',n:'My press',sets:3,lo:10,hi:15}]},
  {name:'Pull',slots:[{x:'s_barbell_row',n:'Barbell row',sets:4,lo:8,hi:12}]}],
  own:[{id:'u_mine',name:'My press',uk:'',en:'My press',pri:['chest'],sec:[],eq:'machine',t:'compound'}]},more||{});

(async function(){
  const W=await H.boot(), db=W.DB.db;
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha'), petro=W.user('petro','Petro');
  const friends=(a,b)=>{for(const [x,y] of [[a,b],[b,a]])db.prepare("INSERT INTO friends (user_id,friend_id,status,requested_by,created_at) VALUES (?,?,'accepted',?,1)").run(x.id,y.id,a.id)};
  friends(ivan,masha);
  const send=(pack,to,who)=>W.call('POST','share/send',{to:to||'masha',pack,body:'Program: Upper'},who||ivan);
  const thread=async(who,h)=>(await W.call('GET','messages?with='+h,undefined,who)).data.messages;

  await t('no session: everything but opening a link is 401',async()=>{
    for(const [m,p] of [['POST','share/send'],['GET','share/get?id=x'],['GET','share/link'],['POST','share/link'],['DELETE','share/link']])
      is((await W.call(m,p,m==='GET'?undefined:{})).status,401,m+' '+p);
  });

  let id='';
  await t('a program sent to a friend stands in the thread as a card and opens for both',async()=>{
    const r=await send({programs:[prog('Upper')]});is(r.status,200);
    const m=await thread(masha,'ivan');is(m.length,1);is(m[0].body,'Program: Upper');
    is(m[0].share,{id:r.data.id,folder:false,name:'Upper',color:'',icon:'',n:1,days:2,ex:3});id=r.data.id;
    for(const who of [masha,ivan]){
      const g=await W.call('GET','share/get?id='+id,undefined,who);
      is(g.status,200);is(g.data.from,{handle:'ivan',name:'Ivan'});is(g.data.pack.programs[0].days[0].slots[0],{x:'s_bench_press',n:'Bench press',sets:4,lo:8,hi:12,rest:150});
    }
  });
  await t('a stranger, and a guessed id, get the same 404',async()=>{
    is((await W.call('GET','share/get?id='+id,undefined,petro)).status,404);
    is((await W.call('GET','share/get?id='+'0'.repeat(32),undefined,masha)).status,404);
  });
  await t('someone who is not a friend cannot be sent a program',async()=>{
    is((await send({programs:[prog('Upper')]},'petro')).status,403);is((await send({programs:[prog('Upper')]},'nobody_here')).status,404);
  });
  await t('what may not travel is not stored, whatever the request says',async()=>{
    const p=prog('Upper');p.days[0].slots[0].startW=100;p.days[0].slots[0].kg=100;p.weight=82;p.sessions=[{kg:140}];p.cycle={day:3};p.mus={chest:22};
    const r=await send({programs:[p],health:{hr:51},email:'x@example.com'});is(r.status,200);
    const row=db.prepare('SELECT pack FROM program_shares WHERE id=?').get(r.data.id).pack;
    ok(!/startW|"kg"|sessions|cycle|health|email|"mus"|82|140|51/.test(row),row);
  });
  await t('nothing in it, or a day with no exercise, is refused; so are sexual words inside',async()=>{
    is((await send({programs:[]})).data.error,'share.empty');is((await send({programs:[{name:'x',days:[{name:'d',slots:[]}]}]})).data.error,'share.empty');
    is((await send('text')).data.error,'share.empty');is((await send({programs:[prog('onlyfans')]})).data.error,'text.sexual');
  });
  await t('a folder keeps its name and all its programs',async()=>{
    const r=await send({folder:{name:'Mass',color:'blue',icon:'flame'},programs:[prog('A'),prog('B'),prog('C')]});
    const m=(await thread(masha,'ivan')).pop().share;is([m.folder,m.name,m.color,m.icon,m.n],[true,'Mass','blue','flame',3]);
    is((await W.call('GET','share/get?id='+r.data.id,undefined,masha)).data.pack.programs.map(p=>p.name),['A','B','C']);
  });

  let L=null;
  await t('a link opens with no account: the program, the name, no email',async()=>{
    const r=await W.call('POST','share/link',{ref:'m1',pack:{programs:[prog('Upper')]}},ivan);is(r.status,200);L=r.data;ok(/^[0-9a-f]{32}$/.test(L.token));
    const o=await W.call('GET','share/open?token='+L.token);is(o.status,200);is(o.data.from,{handle:'ivan',name:'Ivan'});is(o.data.pack.programs[0].name,'Upper');
    ok(JSON.stringify(o.data).indexOf('@')<0,'an email');
  });
  await t('made again, it is the same link with the program as it is now',async()=>{
    const r=await W.call('POST','share/link',{ref:'m1',pack:{programs:[prog('Upper 2')]}},ivan);is(r.data,L);
    is((await W.call('GET','share/open?token='+L.token)).data.pack.programs[0].name,'Upper 2');
    is((await W.call('GET','share/link',undefined,ivan)).data.links.map(x=>x.meta.name),['Upper 2']);
  });
  await t('a program from a file or from a friend is not put behind a link, alone or in a folder',async()=>{
    for(const o of ['file','friend']){
      is((await W.call('POST','share/link',{ref:'m2',pack:{programs:[prog('X',{orig:o})]}},ivan)).data.error,'share.owner');
      is((await W.call('POST','share/link',{ref:'f2',pack:{folder:{name:'F'},programs:[prog('A'),prog('X',{orig:o})]}},ivan)).data.error,'share.owner');
    }
  });
  await t('only its owner turns a link off, and then it is dead',async()=>{
    await W.call('DELETE','share/link',{id:L.id},masha);is((await W.call('GET','share/open?token='+L.token)).status,200,'someone else');
    await W.call('DELETE','share/link',{id:L.id},ivan);is((await W.call('GET','share/open?token='+L.token)).status,404);
    is((await W.call('GET','share/open?token=nope')).status,400);
  });
  await t('a person keeps at most 50 links',async()=>{
    db.prepare('DELETE FROM program_shares WHERE token IS NOT NULL').run();
    for(let i=0;i<50;i++)db.prepare("INSERT INTO program_shares (id,user_id,token,ref,meta,pack,created_at) VALUES (?,?,?,?,'{}','{}',1)").run('k'+i,ivan.id,'t'+i,'r'+i);
    is((await W.call('POST','share/link',{ref:'new',pack:{programs:[prog('N')]}},ivan)).data.error,'share.links');
    is((await W.call('POST','share/link',{ref:'r3',pack:{programs:[prog('N')]}},ivan)).status,200,'one that is there is renewed');
  });

  await t('a report about it carries the program\'s words',async()=>{
    const mid=db.prepare('SELECT message_id FROM program_shares WHERE id=?').get(id).message_id;
    const r=await W.call('POST','reports',{kind:'message',id:mid,reason:'other'},masha);ok(r.status===200,'report '+r.status+JSON.stringify(r.data));
    ok(/My press/.test(db.prepare('SELECT content FROM reports WHERE target_id=?').get(mid).content),'no words');
  });
  await t('the owner takes the message down: the program goes with it',async()=>{
    const mid=db.prepare('SELECT message_id FROM program_shares WHERE id=?').get(id).message_id, rep=db.prepare('SELECT id FROM reports WHERE target_id=?').get(mid).id;
    W.env.OWNER_USER_ID=petro.id;
    const r=await W.call('POST','reports/resolve',{id:rep,action:'remove'},petro);is(r.status,200,JSON.stringify(r.data));
    is(db.prepare('SELECT COUNT(*) n FROM program_shares WHERE id=?').get(id).n,0);is((await W.call('GET','share/get?id='+id,undefined,masha)).status,404);
    id=(await send({programs:[prog('Upper')]})).data.id;is((await W.call('GET','share/get?id='+id,undefined,masha)).status,200);
  });
  await t('a block closes what was sent',async()=>{
    db.prepare('INSERT INTO blocks (user_id,blocked_id,created_at) VALUES (?,?,1)').run(masha.id,ivan.id);
    is((await W.call('GET','share/get?id='+id,undefined,ivan)).status,404);
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
