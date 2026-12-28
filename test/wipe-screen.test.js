/* OVERHUMAN — "Erase data" erases what was ticked and nothing else (Ivan, 28 Dec: «Тобто все ще повинна бути якась точність,
   що вона стирає. … якщо вона стирає все, то треба показувати, що це все»).

   Through the running app on one phone: the ticks, the question, the button, and then a real reload; what is there after it
   is read from the phone's storage, not from the page. Workouts are the lifter fixture; one marker of each other kind is put
   beside them, and MARK below says by hand which kind owns it.

     node test/wipe-screen.test.js                                                                                      */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+String(e.message).slice(0,900));fail++}}
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))};
/* What each kind owns, by the names the probes below give their marks. */
const MARK={work:['sessions','activity','exnote','pic:w_1','pic:live:7'],plans:['meso','calendar','sent','ownEx'],food:['food','goal','pic:dish:1','gone:food'],water:['water','waterOn'],
  body:['weight','tape'],photos:['photoDay','pic:bp-2026-12-01-front'],cycle:['period','note'],supps:['supp'],watch:['sleep'],rides:['pic:ride:file:1'],
  pain:['injury','mark','sore'],gyms:['gym','place','gear','pic:gym-g2','pic:gear-1'],me:['name','rest','sound','pic:avabig-1','seen','sensor','forecast']};
const KINDS=Object.keys(MARK), ALL=[].concat(...KINDS.map(k=>MARK[k])).sort();

async function fill(p){
  await p.evaluate(async()=>{
    const d='2026-12-01', put=(o,k,v)=>{o[k]=Object.assign({},o[k]||{},v)};
    ST.activities=[{id:'act1',date:d,type:'running',min:30,km:5}];
    ST.exNotes={bench:'elbows in'};
    ST.cal={'2026-12-30':{t:'rest',at:1}};
    ST.calSent={'2026-12-30:1':{id:'2026-12-30:1',at:1,apple:true}};
    ST.customEx=[{id:'cx_unused',n:'Own press',nEn:'Own press',m:'chest',eq:'db',own:true}];
    ST.food.goals={kcal:2500,p:160,c:300,f:70};ST.food.style='manual';      /* the app works its own target out again */
    ST.food.log=[{id:'f1',date:d,name:'Oats',t:510,meal:'b',g:90,per:{kcal:370,p:13,c:60,f:7}}];
    ST.gone=Object.assign({},ST.gone,{'food:old1':1});
    ST.water={on:true,log:{'2026-12-01':1200}};
    ST.profile.bw=[{date:d,kg:81.5}];ST.profile.ms=[{date:d,waist:84}];
    ST.profile.bp=[{date:d,poses:['front']}];
    ST.supps={stack:[{id:'creatine',on:true,at:1}]};
    ST.daily={'2026-12-01':{rhr:52,sleep:420}};
    ST.profile.inj=[{id:'i1',at:1,area:'shoulder',date:d}];
    ST.soreLog=[{date:d,at:1,chest:2}];
    ST.profile.gyms={g2:{name:'Second',made:2,at:2,pic:'home'}};
    ST.profile.inj[0].how='pain';ST.profile.inj[0].since=d;ST.profile.name='Marta';ST.settings.rest=135;
    setCycle(true);periodPut:{PRIV.periods=['2026-11-20'];PRIV.days={'2026-11-21':{pain:2,note:'n1'}};psave()}
    gymSpotSet('g2',{lat:59.9,lon:10.7});
    ST.gear={v:1,things:[{id:'g1',kind:'bike',name:'Gravel',at:1}]};
    save();
    const b=()=>new Blob(['x'],{type:'image/jpeg'});
    for(const id of['w_1','dish:1','bp-2026-12-01-front','gym-g2','gear-1','avabig-1'])await photoPut(id,b());
    await photoPut('ride:file:1',{v:1,step:1,hr:[100,110]});await photoPut('live:7',{v:1,id:7,s:[]});
    await sndPut(SNDKEY,new Blob(['s'],{type:'audio/mpeg'}));
    localStorage.setItem('overhuman.seen.v1',JSON.stringify({x:1}));
    wxSetPlace(59.91,10.75,'Oslo');trnRemember({id:'hr-1',name:'Strap',kinds:['hr']});
  });
}
/* What is on the phone, read from its storage after a reload. */
const marks=p=>p.evaluate(async()=>{
  const S=JSON.parse(localStorage.getItem('overhuman.v1')||'{}'), P=S.profile||{}, F=S.food||{}, out=[];
  const has=(n,v)=>{if(v)out.push(n)};
  has('sessions',(S.sessions||[]).length);has('activity',(S.activities||[]).length);has('exnote',(S.exNotes||{}).bench);
  has('meso',(S.mesos||[]).length);has('calendar',(S.cal||{})['2026-12-30']);has('sent',Object.keys(S.calSent||{}).length);has('ownEx',(S.customEx||[]).length);
  has('food',(F.log||[]).length);has('goal',(F.goals||{}).kcal===2500);has('gone:food',(S.gone||{})['food:old1']);
  has('water',Object.keys((S.water||{}).log||{}).length);has('waterOn',(S.water||{}).on);
  has('weight',(P.bw||[]).length);has('tape',(P.ms||[]).length);has('photoDay',(P.bp||[]).length);
  const priv=JSON.stringify(S.cycle||{})+Object.keys(localStorage).filter(k=>k.indexOf('overhuman.private.v1')===0).map(k=>localStorage.getItem(k)).join('');
  has('period',/2026-11-20/.test(priv));has('note',/n1/.test(priv));
  has('supp',((S.supps||{}).stack||[]).length);has('sleep',(S.daily||{})['2026-12-01']);
  has('injury',(P.inj||[]).length);has('mark',/inj:shoulder/.test(JSON.stringify(S)));has('sore',(S.soreLog||[]).length);
  has('gym',(P.gyms||{}).g2);has('place',/10\.7/.test(localStorage.getItem('overhuman.gymplaces.v1')||''));
  has('gear',/Gravel/.test(JSON.stringify(S.gear||{})+(localStorage.getItem('overhuman.gear.v1')||'')));
  has('name',P.name==='Marta');has('rest',(S.settings||{}).rest===135);has('seen',/"x":1/.test(localStorage.getItem('overhuman.seen.v1')||''));
  has('forecast',/Oslo/.test(localStorage.getItem('overhuman.weather.v1')||''));has('sensor',/hr-1/.test(localStorage.getItem('overhuman.sensors')||''));
  has('sound',await sndGet(SNDKEY).catch(()=>null));
  (await photoKeys()).forEach(k=>out.push('pic:'+k));
  return out.sort();
});
const openIt=async p=>{await p.evaluate(()=>{TAB='me';NAV=[{screen:'dataio',params:{}}];render()});await p.click('[onclick="wipe()"]');await p.waitForSelector('.wipe-page');await p.waitForFunction(()=>!!WIPE.pics)};
const settle=p=>p.waitForTimeout(500);
async function erase(p,ks){for(const k of ks)await p.click('[data-wipe="'+k+'"]');await p.click('#wipe_go');await p.waitForSelector('#wipe_yes');
  const said=await p.evaluate(()=>document.querySelector('#scrim').innerText);
  await p.click('#wipe_yes');await p.waitForFunction(()=>!document.querySelector('#wipe_yes'),null,{timeout:15000});await settle(p);
  return said}
const reload=async p=>{await p.reload({waitUntil:'load'});await settle(p)};
/* No server: every call is refused the way a phone without a connection sees it. */
const wire=pg=>pg.route('**/api/**',r=>r.abort('internetdisconnected'));

(async()=>{
  const P=await boot({lang:'uk',seed:'lifter',wire});const p=P.page;
  await fill(p);await reload(p);
  await t('the test sees a mark of every kind before anything is erased',async()=>is(await marks(p),ALL));
  /* The state as it stands, put back before each kind. */
  const keep=await p.evaluate(()=>{const o={};for(let i=0;i<localStorage.length;i++)o[localStorage.key(i)]=localStorage.getItem(localStorage.key(i));return o});

  await t('the numbers on the screen are those of the phone, the button waits for a tick, and every target is 44 px',async()=>{
    await openIt(p);
    const n=await p.evaluate(()=>({s:ST.sessions.length,txt:document.querySelector('[data-wipe="work"]').innerText,ph:document.querySelector('[data-wipe="photos"]').innerText,
      dis:document.querySelector('#wipe_go').disabled,low:[...document.querySelectorAll('.wipe-page .k-row,#wipe_go')].filter(x=>x.getBoundingClientRect().height<44).length}));
    ok(new RegExp('(^|\\D)'+n.s+' трен').test(n.txt),n.txt);ok(/1 фото/.test(n.ph),n.ph);is(n.dis,true);is(n.low,0);
    await p.click('[data-wipe="all"]');
    is(await p.evaluate(()=>[...document.querySelectorAll('[role=checkbox]')].every(x=>x.getAttribute('aria-checked')==='true')),true);
    is(await p.evaluate(()=>document.querySelector('#wipe_go').innerText),'Стерти все');
    await p.click('[data-wipe="food"]');
    is(await p.evaluate(()=>[document.querySelector('[data-wipe="all"]').getAttribute('aria-checked'),document.querySelector('#wipe_go').disabled]),['false',false]);
  });
  await t('ticking moves nothing on the screen',async()=>{
    const at=()=>p.evaluate(()=>[scrollY].concat([...document.querySelectorAll('.wipe-page .k-row')].map(x=>Math.round(x.getBoundingClientRect().top))));
    const a=await at();await p.click('[data-wipe="water"]');await p.waitForTimeout(200);is(await at(),a);
  });

  await t('Back leads to Import and export, and the ticks are not kept for the next time',async()=>{
    await p.click('#pinhost>.k-back');await settle(p);is(await p.evaluate(()=>NAV.map(x=>x.screen)),['dataio']);
    await openIt(p);is(await p.evaluate(()=>document.querySelectorAll('[role=checkbox][aria-checked=true]').length),0);
  });
  for(const k of KINDS)await t('only "'+k+'" goes, and everything else is there after a reload',async()=>{
    await p.evaluate(async o=>{Object.keys(localStorage).forEach(x=>localStorage.removeItem(x));Object.keys(o).forEach(x=>localStorage.setItem(x,o[x]));
      window.__stop=1;SAVEHOLD=true},keep);
    await reload(p);
    await p.evaluate(async()=>{const b=()=>new Blob(['x'],{type:'image/jpeg'});for(const id of['w_1','dish:1','bp-2026-12-01-front','gym-g2','gear-1','avabig-1'])await photoPut(id,b());
      await photoPut('ride:file:1',{v:1,step:1,hr:[100,110]});await photoPut('live:7',{v:1,id:7,s:[]});await sndPut(SNDKEY,new Blob(['s'],{type:'audio/mpeg'}))});
    is(await marks(p),ALL,'before');
    const st=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('overhuman.v1')));
    const was=await st();
    await openIt(p);await erase(p,[k]);await reload(p);
    const now=await marks(p), gone=ALL.filter(x=>now.indexOf(x)<0);
    is(gone,MARK[k].slice().sort(),'gone');
    /* and past the marks: no other part of the state moved */
    const s=await st(), own={work:['sessions','activities','exNotes','mind','draft','draftIn','recap','weekly','learn','thr','oddOk','extGone'],plans:['mesos','cal','customEx','planDraft','plans','impDraft','stw','prep','exOv','exAliases','calSent'],food:['food','phlog'],
      water:['water'],supps:['supps'],cycle:['cycle'],watch:['daily','sleepFix'],pain:['soreLog','injuries'],gyms:['gear'],me:['settings','importMaps','friends','invite','onboard']}[k]||[];
    const book=['cloud','gone','stamps','synclog','imports','forms','wiped','profile'];
    is(Object.keys(was).filter(f=>own.concat(book,'settings').indexOf(f)<0&&JSON.stringify(was[f])!==JSON.stringify(s[f])),[],'changed too');
  });

  await t('under 18 the date of birth stays, and the question says so',async()=>{
    await p.evaluate(o=>{Object.keys(localStorage).forEach(x=>localStorage.removeItem(x));Object.keys(o).forEach(x=>localStorage.setItem(x,o[x]));SAVEHOLD=true},keep);
    await reload(p);await p.evaluate(()=>{window.ageBlocked=()=>false;      // an account under 18 is stopped (adults-only.test.js); this rule holds under that screen too
      ST.profile.born=2010;ST.profile.bday='2010-05-05';save()});await openIt(p);
    const said=await erase(p,['me']);ok(/Дата народження лишиться/.test(said),said);await reload(p);
    is(await p.evaluate(()=>[ST.profile.born,ST.profile.name||'']),[2010,'']);
  });
  await t('the question names what goes with its numbers, what stays, that it cannot be undone, and offers a copy that is saved',async()=>{
    await p.evaluate(o=>{Object.keys(localStorage).forEach(x=>localStorage.removeItem(x));Object.keys(o).forEach(x=>localStorage.setItem(x,o[x]));SAVEHOLD=true},keep);
    await reload(p);await openIt(p);await p.click('[data-wipe="food"]');await p.click('[data-wipe="water"]');await p.click('#wipe_go');await p.waitForSelector('#wipe_yes');
    const s=await p.evaluate(()=>document.querySelector('#scrim').innerText);
    ok(/Їжа та її цілі/.test(s)&&/1 запис їжі/.test(s)&&/Вода/.test(s)&&/1 день/.test(s),s);
    ok(/Лишиться: .*тренування й активності.*профіль і налаштування/.test(s)&&!/Лишиться: [^.]*вода/.test(s),s);ok(/Скасувати це буде неможливо/.test(s),s);
    const [d]=await Promise.all([p.waitForEvent('download'),p.click('#scrim [onclick="exportData()"]')]);
    is(JSON.parse(require('fs').readFileSync(await d.path(),'utf8')).food.log.length,1);
    ok(await p.evaluate(()=>ST.food.log.length===1),'erased before the yes');
  });

  await t('"Everything" leaves nothing personal: every key and every database is looked through',async()=>{
    await p.evaluate(()=>{closeSheet();localStorage.setItem('overhuman.v1.broken','{"sessions":[1]}');localStorage.setItem('overhuman.private.v1@other','{"v":1,"periods":["2026-10-01"]}')});
    await p.evaluate(()=>photoTx('readwrite',s=>s.put(new Blob(['x']),'@other/bp-2026-10-01-front')));
    await reload(p);await openIt(p);const said=await erase(p,['all']);ok(/Стерти все\?/.test(said),said);ok(/інші акаунти/.test(said),'nothing about the other account: '+said);
    await reload(p);
    is(await marks(p),[]);
    const left=await p.evaluate(async()=>{
      const o={keys:Object.keys(localStorage).concat(Object.keys(sessionStorage)).sort(),dbs:(await indexedDB.databases()).map(d=>d.name).sort(),rows:0};
      for(const n of o.dbs){const db=await new Promise((y,x)=>{const r=indexedDB.open(n);r.onsuccess=()=>y(r.result);r.onerror=x});
        for(const s of db.objectStoreNames)o.rows+=await new Promise((y,x)=>{const r=db.transaction(s).objectStore(s).count();r.onsuccess=()=>y(r.result);r.onerror=x});db.close()}
      const S=JSON.parse(localStorage.getItem('overhuman.v1'));
      o.S=S;
      return o});
    is(left.rows,0,'records in '+left.dbs);
    is(left.keys.filter(k=>['overhuman.v1','overhuman.tabs','overhuman.seen.v1','overhuman.ui','overhuman.swreload'].indexOf(k)<0),[],'keys');
    /* The person is still signed in: the session and the marks stay.
       Otherwise the state is that of a phone the app has just been installed on: the same first start, compared field by field. */
    await p.evaluate(()=>{SAVEHOLD=true;localStorage.clear();sessionStorage.clear()});await reload(p);
    const fresh=await p.evaluate(()=>JSON.parse(localStorage.getItem('overhuman.v1')||JSON.stringify(ST)));
    const flat=(o,at,out)=>{if(o&&typeof o==='object')Object.keys(o).forEach(k=>flat(o[k],at+'.'+k,out));else if(o!=null&&o!==''&&o!==false&&o!==0)out[at]=o;return out};
    const a=flat(left.S,'',{}),b=flat(fresh,'',{});
    is(Object.keys(a).filter(k=>a[k]!==b[k]&&!/^\.cloud\.|^\.wiped\.|\.(id|t|at)$|^\.stamps\./.test(k)).map(k=>k+'='+a[k]),['.settings.lang=uk'].filter(x=>b['.settings.lang']!=='uk'),'more than a new phone has');
  });
  await t('no page errors',async()=>is(P.errors,[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
