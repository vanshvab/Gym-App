/* OVERHUMAN — "Erase data" and the account (Ivan, 28 Dec: «вона і не повинна стирати … все ще повинна бути якась точність,
   що вона стирає»).

   Two phones of one person through the running app and the REAL Worker over the real schema.sql. What must hold:
     · erased "on this phone and in the account": gone here, in the account and on the other phone, and not back after either
       of them syncs again; whatever was not ticked is on both, the other phone's unsent workout included;
     · what the other phone wrote after the erasing stays;
     · "only on this phone": the account and the other phone keep everything, and a new sign-in brings it back;
     · without a connection the erasing waits and then reaches the account;
     · the reminders the server sends for erased supplements stop.

     node test/wipe-sync.test.js                                                                                        */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');
const crypto=require('crypto'),zlib=require('zlib');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+String(e.message).slice(0,900));fail++}}
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))};
const wire=(W,net)=>page=>page.route('**/api/**',async route=>{
  const q=route.request(),u=new URL(q.url()); if(net.down)return route.abort('internetdisconnected');
  const init={method:q.method(),headers:q.headers()},body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
  const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init)),h={};res.headers.forEach((v,k)=>{h[k]=v});
  await route.fulfill({status:res.status,headers:h,body:Buffer.from(await res.arrayBuffer())})});
function token(W,u){const tok=crypto.randomBytes(32).toString('hex');
  W.DB.db.prepare('INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)').run(crypto.createHash('sha256').update(tok).digest('hex'),u.id,1,Date.now()+1e10);return tok}
const reply=(W,u)=>({token:token(W,u),user:{id:u.id,handle:u.handle,name:u.handle}});
const SIGNIN=r=>`CL().token=${JSON.stringify(r.token)};CL().user=${JSON.stringify(r.user)};CL().owner=${JSON.stringify(r.user.id)};CL().ownerName=${JSON.stringify(r.user.handle)};`;
async function server(W,u){const r=await W.call('GET','state',undefined,{token:token(W,u)});if(r.status!==200)throw new Error('GET state '+r.status);if(!r.data||!r.data.rev)return null;
  return JSON.parse(r.data.enc==='gzip64'?zlib.gunzipSync(Buffer.from(r.data.data,'base64')).toString():r.data.data)}
const synced=p=>p.waitForFunction(()=>signedIn()&&!SYNCING&&CL().rev>0&&syncSettled(),null,{timeout:20000});
const sync=async p=>{await p.evaluate(()=>syncNow(true));await synced(p)};
const reload=async p=>{await p.reload({waitUntil:'load'});await p.waitForTimeout(500);await synced(p)};
const sum=S=>({w:(S.sessions||[]).length,a:(S.activities||[]).length,food:((S.food||{}).log||[]).map(x=>x.id).sort(),water:Object.keys((S.water||{}).log||{}).sort(),kg:((S.profile||{}).bw||[]).length,
  ms:((S.profile||{}).ms||[]).length,supp:((S.supps||{}).stack||[]).map(x=>x.id),days:Object.keys(S.daily||{}).length,name:(S.profile||{}).name||'',hurt:[((S.profile||{}).inj||[]).length,Object.keys((S.profile||{}).marks||{}).length],meso:(S.mesos||[]).length});
const here=p=>p.evaluate('('+sum+')(ST)');
async function erase(p,ks,where){
  await p.evaluate(()=>{closeSheet();TAB='me';NAV=[{screen:'dataio',params:{}}];render()});await p.click('[onclick="wipe()"]');await p.waitForFunction(()=>!!document.querySelector('.wipe-page')&&!!WIPE.pics);
  for(const k of ks)await p.click('[data-wipe="'+k+'"]');
  if(where)await p.click('.wipe-w[onclick*="\''+where+'\'"]');
  await p.click('#wipe_go');await p.waitForSelector('#wipe_yes');const said=await p.evaluate(()=>document.querySelector('#scrim').innerText);
  await p.click('#wipe_yes');await p.waitForFunction(()=>!document.querySelector('#wipe_yes'),null,{timeout:20000});await p.waitForTimeout(300);return said}

const FILL=`ST.profile.name='Marta';ST.food.log=['f1','f2'].map(i=>({id:i,date:'2026-12-01',name:'Oats',t:510,meal:'b',g:90,per:{kcal:370,p:13,c:60,f:7}}));ST.water={on:true,log:{'2026-12-01':1200}};
  ST.profile.bw=[{date:'2026-12-01',kg:81.5}];ST.profile.ms=[{date:'2026-12-01',waist:84}];ST.daily={'2026-12-01':{rhr:52}};
  ST.activities=[{id:'act1',date:'2026-12-01',type:'running',min:30}];ST.supps={stack:[{id:'creatine',on:true,at:1,times:['08:00']}]};`;
async function two(){
  const W=await H.boot(), u=W.user('marta','Marta'), n1={},n2={};
  const A=await boot({lang:'en',seed:'lifter',state:SIGNIN(reply(W,u))+FILL,wire:wire(W,n1)});await reload(A.page);
  const B=await boot({lang:'en',seed:'none',state:SIGNIN(reply(W,u)),wire:wire(W,n2)});await reload(B.page);
  return{W,u,A,B,a:A.page,b:B.page,n1,n2,close:async()=>{await A.close();await B.close()}};
}
const photo=(p,id)=>p.evaluate(id=>photoPut(id,new Blob(['x'],{type:'image/jpeg'})),id), pics=p=>p.evaluate(()=>photoKeys().then(l=>l.sort()));

(async()=>{
  /* ---------- some kinds, in the account too ---------- */
  let X=await two();await X.a.evaluate(()=>{ST.profile.inj=[{area:'shoulder',how:'pain',since:'2026-12-01',off:[]}];save()});await sync(X.a);await sync(X.b);const all=await here(X.a);
  await t('a painful place marked on the first phone is in the account',async()=>is(all.hurt,[1,1]));
  await t('both phones and the account start with the same records',async()=>{ok(all.w>0&&all.food.length===2&&all.meso>0);is(await here(X.b),all);is(sum(await server(X.W,X.u)),all)});
  await t('food and workouts erased on one phone: gone from the account, everything else is there, and nothing is back after a reload',async()=>{
    /* the other phone has a workout and a meal it has not sent yet, both written before the erasing */
    X.n2.down=true;
    await X.b.evaluate(()=>{const s=JSON.parse(JSON.stringify(ST.sessions[0]));s.id='old-1';s.date='2026-12-02';ST.sessions.unshift(s);ST.profile.bw.push({date:'2026-12-03',kg:82});save()});
    await photo(X.a,'w_1');await photo(X.a,'bp-2026-12-01-front');
    const said=await erase(X.a,['food','work','pain']);ok(/in the account and on your other devices/.test(said),said);
    const want=Object.assign({},all,{w:0,a:0,food:[],hurt:[0,0]});
    is(await here(X.a),want);is(sum(await server(X.W,X.u)),want,'account');is(await pics(X.a),['bp-2026-12-01-front']);
    await reload(X.a);await sync(X.a);is(await here(X.a),want,'after a reload');
  });
  await t('the other phone, offline all along, erases the same and keeps what was not ticked; what it wrote after the erasing stays',async()=>{
    await X.b.evaluate(()=>{const n=Date.now()+5000,s={id:'new-1',date:today(),start:n,end:n,at:n,entries:[]};ST.sessions.unshift(s);save()});
    X.n2.down=false;await reload(X.b);await sync(X.b);
    const b=await here(X.b);is([b.w,b.a,b.food,b.kg,b.water,b.supp,b.meso,b.hurt],[1,0,[],2,all.water,all.supp,all.meso,[0,0]]);
    is(await X.b.evaluate(()=>ST.sessions[0].id),'new-1');
    await sync(X.a);const a=await here(X.a);is([a.w,a.kg,a.food],[1,2,[]],'the first phone');is(sum(await server(X.W,X.u)),a,'account');
    await reload(X.b);is(await here(X.b),a,'the second one again');
  });
  await t('the same records can be brought back on purpose, and they stay',async()=>{
    await X.a.evaluate(()=>{ST.food.log=[{id:'f1',date:'2026-12-01',name:'Oats',t:510,meal:'b',g:90,per:{kcal:370,p:13,c:60,f:7}}];save()});await sync(X.a);await sync(X.b);await sync(X.a);
    is([(await here(X.a)).food,(await here(X.b)).food],[['f1'],['f1']]);
  });
  await t('body photos: said not to be in the account, erased on both phones',async()=>{
    await X.a.evaluate(()=>{ST.profile.bp=[{date:'2026-12-01',poses:['front']}];save()});await sync(X.a);await sync(X.b);await photo(X.b,'bp-2026-12-01-side');
    const said=await erase(X.a,['photos']);ok(/Not in the account: body photos/.test(said)&&!/Erased on this phone, in the account/.test(said),said);
    is(await pics(X.a),[]);await sync(X.b);await X.b.waitForTimeout(600);is(await pics(X.b),[]);is(await X.b.evaluate(()=>(ST.profile.bp||[]).length),0);
  });
  await t('supplements: the reminders the server would send are gone from it',async()=>{
    await X.a.evaluate(()=>suppSync());await X.a.waitForTimeout(800);
    const rows=()=>X.W.DB.db.prepare("SELECT * FROM supp_plans WHERE user_id=?").all(X.u.id);
    const was=JSON.stringify(rows());const planned=()=>rows().reduce((n,r)=>n+JSON.parse(r.items).length,0);ok(planned()>0,'nothing was planned: '+was);   // the times; the names go only on the person's word
    await erase(X.a,['supps']);await X.a.waitForTimeout(800);is(planned(),0,JSON.stringify(rows()));
  });
  await t('without a connection: gone here, said to be waiting, and the account follows',async()=>{
    X.n1.down=true;await erase(X.a,['water']);ok(/follows as soon as/.test(await X.a.evaluate(()=>document.body.innerText)),'nothing said about the account');
    is((await here(X.a)).water,[]);is(sum(await server(X.W,X.u)).water,all.water);
    X.n1.down=false;await reload(X.a);await sync(X.a);is(sum(await server(X.W,X.u)).water,[]);await sync(X.b);is((await here(X.b)).water,[]);
  });
  await t('no page errors',async()=>is(X.A.errors.concat(X.B.errors),[]));
  await X.close();

  /* ---------- everything, on this phone only ---------- */
  X=await two();const all0=await here(X.a);
  await t('"only on this phone" is offered with Everything alone; it signs out, and the account and the other phone keep it all',async()=>{
    await X.a.evaluate(()=>{TAB='me';NAV=[];wipe()});await X.a.waitForFunction(()=>!!WIPE.pics);
    is(await X.a.evaluate(()=>[...document.querySelectorAll('.wipe-w')].map(x=>x.getAttribute('aria-disabled'))),[null,'true']);
    await photo(X.a,'bp-2026-12-01-front');
    await erase(X.a,['all'],'phone');
    is(await X.a.evaluate(()=>[signedIn(),ST.sessions.length,gateOn()]),[false,0,true]);
    is(sum(await server(X.W,X.u)),all0,'account');await sync(X.b);is(await here(X.b),all0,'the other phone');
    is(await X.a.evaluate(()=>photoTx('readonly',s=>s.count())),0);
    const S=await server(X.W,X.u);ok(!S.wiped||!Object.keys(S.wiped).length,'a mark went out');
  });
  await t('signing in again brings the account\'s copy back whole',async()=>{
    await X.a.evaluate(r=>authLanded(r),reply(X.W,X.u));await synced(X.a);is(await here(X.a),all0);is(sum(await server(X.W,X.u)),all0)});
  /* ---------- everything, everywhere ---------- */
  await t('"Everything" in the account: the account and the other phone hold no record, and stay so',async()=>{
    await erase(X.a,['all'],'acc');
    const bare=o=>[o.w,o.a,o.food.length,o.water.length,o.kg,o.ms,o.supp.length,o.days,o.name,o.meso], zero=[0,0,0,0,0,0,0,0,'',0];
    is(bare(await here(X.a)),zero,'here');is(bare(sum(await server(X.W,X.u))),zero,'account');
    await sync(X.b);is(bare(await here(X.b)),zero,'the other phone');await reload(X.b);await reload(X.a);await sync(X.a);
    is(bare(await here(X.a)),zero,'here again');is(bare(sum(await server(X.W,X.u))),zero,'account again');ok(await X.a.evaluate(()=>signedIn()),'signed out');
  });
  await t('no page errors (2)',async()=>is(X.A.errors.concat(X.B.errors),[]));
  await X.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
