/* OVERHUMAN — send a program or a folder, view it, add it: the running app on
   two phones against the REAL Worker and schema.

   Ivan, 23 Dec: «потрібна змога просто переглянути та окремо кнопка додати»,
   «також можливість скидати всі папками».

   WHAT THIS CHECKS
     - Send in the program's menu lists friends; one tap sends it and the row
       says Sent; the thread shows a card with View and Add as two buttons;
     - View opens every day and adds nothing; Add makes one copy, switched off,
       with the same days, sets and repetitions and no weight of the sender's;
       the plan that was on stays on, and the card then says Added;
     - an exercise of the sender's own is made once and used;
     - a folder arrives whole or one program at a time, never twice;
     - a program from a file is asked about first and has no link; notes stay
       home unless switched on;
     - a link opens with no account, leads to the sign-in and back to the same
       program, and the first run still asks its questions after Add. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
(async function(){
  const W=await H.boot(), db=W.DB.db, ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha');
  for(const [x,y] of [[ivan,masha],[masha,ivan]])db.prepare("INSERT INTO friends (user_id,friend_id,status,requested_by,created_at) VALUES (?,?,'accepted',?,1)").run(x.id,y.id,ivan.id);
  const wire=page=>page.route('**/api/**',async route=>{
    const q=route.request(), u=new URL(q.url()), init={method:q.method(),headers:q.headers()}, body=q.postData();
    if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init)), hdr={};
    res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
  const SIGN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};`;
  const rows=()=>db.prepare('SELECT pack FROM program_shares ORDER BY created_at, rowid').all().map(r=>JSON.parse(r.pack));

  const A=await boot({wire,lang:'uk',seed:'lifter',state:SIGN(ivan)});
  if(!A){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const a=A.page;
  await a.evaluate(()=>{
    const m=ST.mesos[0];m.orig='own';m.days[0].slots[0].startW=77.5;m.days[0].slots[0].note='secret cue';
    ST.customEx.push({id:'u_mine',name:'Ivan press',uk:'',en:'Ivan press',pri:['chest'],sec:[],eq:'machine',t:'compound',uni:false,custom:true});
    m.days[0].slots[1].exId='u_mine';
    const x=planDuplicate(m,'Second');x.orig='file';const f=planFolderAdd('Mass',{color:'blue',icon:'flame'});planMove(m,f);planMove(x,f);planLookSet(x,{color:'#99bf99',icon:'crown'});window.F=f;save();
    TAB='train';NAV=[];go('plans');planSheet(m.id);
  });
  await a.click('#scrim [data-act="send"]');await a.waitForSelector('#scrim [data-to="masha"]',{timeout:8000});
  await a.click('#scrim [data-to="masha"]');await a.waitForSelector('#scrim [data-to="masha"][disabled] .k-val, #scrim [data-to="masha"][disabled]',{timeout:8000});
  await a.waitForTimeout(300);
  const src=await a.evaluate(()=>{const m=ST.mesos[0];return{name:m.name,days:weekOneDays(m).map(d=>[d.name,d.slots.map(s=>[s.sets,s.repLow,s.repHigh])])}});
  t('one tap sends the program to a friend, without the weight and without the note',()=>{
    const p=rows();is(p.length,1);is(p[0].programs[0].name,src.name);ok(!/77\.5|startW|secret cue/.test(JSON.stringify(p[0])),'it left the phone');
  });
  await a.evaluate(()=>progSendSheet('folder',F));await a.waitForSelector('#scrim [data-to="masha"]',{timeout:8000});
  await a.click('#scrim .swrow');await a.click('#scrim [data-to="masha"]');await a.waitForSelector('#psmine',{timeout:4000});
  t('a folder with a program from a file is asked about first, and nothing is sent yet',()=>is(rows().length,1));
  await a.click('#psmine');await a.waitForFunction(()=>PSEND.sent.masha,null,{timeout:8000});
  t('with notes switched on, they go',()=>{const p=rows()[1];is(p.folder.name,'Mass');is(p.programs.length,2);ok(/secret cue/.test(JSON.stringify(p)))});
  const link=await a.evaluate(async()=>{const x=ST.mesos.find(m=>m.name==='Second');progSendSheet('plan',x.id);await new Promise(r=>setTimeout(r,600));
    const no=document.querySelector('#pslink').disabled;progSendSheet('plan',ST.mesos[0].id);await new Promise(r=>setTimeout(r,600));document.querySelector('#pslink').click();
    await new Promise(r=>setTimeout(r,900));return{no,url:(document.querySelector('#scrim .cl-link')||{}).textContent||''}});
  t('a program from a file has no link; one of his own has',()=>{ok(link.no,'offered');ok(/\/\?prog=[0-9a-f]{32}$/.test(link.url),link.url)});
  is(A.errors,[],'errors');await A.close();

  for(const lang of ['uk','en']){
    for(const x of ['user_state','user_state_parts','user_state_rev'])db.prepare('DELETE FROM '+x).run();   // her phone starts from the same place each time
    const B=await boot({wire,lang,seed:'lifter',state:SIGN(masha)}), b=B.page;
    const was=await b.evaluate(()=>({n:ST.mesos.length,on:(ST.mesos.find(m=>m.active)||{}).id,ex:ST.customEx.length}));
    await b.evaluate(()=>openChat('ivan'));await b.waitForSelector('.sharecard',{timeout:8000});
    const c=await b.evaluate(()=>[...document.querySelectorAll('.sharecard')].map(x=>[...x.querySelectorAll('button[data-share]')].map(y=>y.getAttribute('data-share'))));
    t(lang+': two cards, each with View and Add as buttons of their own',()=>is(c,[['view','add'],['view','add']]));
    await b.click('.sharecard [data-share="view"]');await b.waitForSelector('.k-screen .k-bar [data-share="add"]',{timeout:8000});
    const v=await b.evaluate(()=>({n:ST.mesos.length,rows:document.querySelectorAll('.k-body .k-row').length,txt:document.querySelector('.k-body').textContent}));
    t(lang+': View shows every exercise and adds nothing',()=>{is(v.n,was.n);is(v.rows,1+src.days.reduce((x,d)=>x+d[1].length,0));ok(/Ivan press/.test(v.txt))});
    await b.click('.k-bar [data-share="add"]');await b.waitForTimeout(500);
    const g=await b.evaluate(()=>{const m=ST.mesos[ST.mesos.length-1];return{n:ST.mesos.length,on:(ST.mesos.find(x=>x.active)||{}).id,name:m.name,orig:m.orig,
      days:weekOneDays(m).map(d=>[d.name,d.slots.map(s=>[s.sets,s.repLow,s.repHigh])]),w:JSON.stringify(m).includes('startW'),ex:ST.customEx.filter(e=>e.name==='Ivan press').length,off:document.querySelector('.k-bar [data-share="add"]').disabled}});
    t(lang+': Add makes one copy, switched off, the same days and sets, and says Added',()=>{
      is([g.n,g.on,g.name,g.orig,g.w,g.ex,g.off],[was.n+1,was.on,src.name,'friend',false,1,true]);is(g.days,src.days)});
    await b.evaluate(()=>navBack());await b.waitForSelector('.sharecard');
    const back=await b.evaluate(()=>[...document.querySelectorAll('.sharecard [data-share="add"]')].map(x=>x.disabled));
    t(lang+': back in the thread the first card says Added',()=>is(back,[true,false]));
    await b.evaluate(()=>document.querySelectorAll('.sharecard')[1].querySelector('[data-share="view"]').click());
    await b.waitForSelector('[data-prog="1"]',{timeout:8000});await b.click('[data-prog="1"]');await b.waitForTimeout(300);
    await b.click('.k-bar [data-share="add"]');await b.waitForTimeout(400);
    const one=await b.evaluate(()=>({n:ST.mesos.length,last:ST.mesos[ST.mesos.length-1].name,look:[planLook(ST.mesos[ST.mesos.length-1]).color,planLook(ST.mesos[ST.mesos.length-1]).icon],f:planFolders().length}));
    await b.evaluate(()=>navBack());await b.waitForSelector('[data-prog="1"]');await b.click('.k-bar [data-share="add"]');await b.waitForTimeout(400);
    const all=await b.evaluate(()=>({n:ST.mesos.length,f:planFolders().map(f=>[f.name,f.color,f.icon]),ex:ST.customEx.filter(e=>e.name==='Ivan press').length}));
    t(lang+': one program of a folder can be added alone, and the whole folder after it brings only the rest',()=>{
      is(one,{n:was.n+2,last:'Second',look:['#99bf99','crown'],f:0});is(all,{n:was.n+3,f:[['Mass','blue','flame']],ex:1})});
    await b.reload();await b.waitForTimeout(800);
    const re=await b.evaluate(()=>ST.mesos.filter(m=>m.got).length);t(lang+': after a reload the three copies are there',()=>is(re,3));
    is(B.errors,[],'errors');await B.close();
  }

  /* A phone with no account opens the link. */
  const tok=link.url.split('=').pop();
  const C=await boot({wire,lang:'uk',seed:'none'}), p=C.page;
  await p.evaluate(tk=>{ST.onboard=null;CL().token='';CL().user=null;history.replaceState(null,'','/index.html?prog='+tk);invFromUrl();render()},tok);
  await p.waitForSelector('#shsignin',{timeout:8000});
  const land=await p.evaluate(()=>({txt:document.querySelector('.k-screen').textContent,n:ST.mesos.length}));
  t('a link shows the program without an account',()=>{ok(land.txt.includes(src.name)&&/Ivan press/.test(land.txt),land.txt.slice(0,200));is(land.n,0)});
  await p.click('#shsignin');await p.waitForTimeout(400);
  const gate=await p.evaluate(()=>gated());
  await p.evaluate(u=>{CL().token=u.token;CL().user={handle:'masha',name:'Masha'};closeSheet();inviteFlush();render()},{token:masha.token});
  await p.waitForSelector('.k-bar [data-share="add"]',{timeout:8000});await p.click('.k-bar [data-share="add"]');await p.waitForTimeout(500);
  const end=await p.evaluate(()=>({n:ST.mesos.length,inv:ST.invite,first:!!onboardStep()}));
  t('after signing in it is added with one tap, and the first run still asks its questions',()=>{ok(gate,'no sign-in');is(end,{n:1,inv:null,first:true})});
  is(C.errors,[],'errors');await C.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.stack);console.log(pass+' passed, 1 failed');process.exit(1)});
