/* OVERHUMAN — "the feed does not say no connection while the server answers".

   Ivan, 15 Dec, 20:29, wifi on, More → Friends → Feed: «No connection to the
   server. Your training is saved on this phone; friends and the feed load when
   the connection is back.» — «Чому я не бачу тренувань людей?». The crew
   screen stored every failed request as "no data" and drew that one sentence
   for all of them, so a server that answered with an error was reported as
   his phone being offline.

   The running app on a phone, signed in, talking to the REAL Worker over the
   real schema (test/worker-harness.js), in both languages:
     - the server answers: the friend's workout is on the feed;
     - the server answers with an error (a real 500 from the Worker — its feed
       query fails on a missing table): the screen says the server had a
       problem and does not blame the connection; Try again loads the feed
       once the server is well;
     - the request never reaches the server: then, and only then, "no connection".

   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* What the person reads — data/strings/crew.js and data/strings/net.js, both spellings. */
const NO_CONN=/No connection to the server|Немає звʼязку з сервером/;
const SERVER={en:'The server had a problem — not your doing. Try again in a moment.',
              uk:'На сервері збій — це не твоя помилка. Спробуй ще раз за хвилину.'};

(async function(){
  for(const lang of ['en','uk']){
    const W=await H.boot();
    const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha');
    await W.call('POST','friends/request',{handle:'masha'},ivan);
    await W.call('POST','friends/respond',{handle:'ivan',accept:true},masha);
    await W.call('POST','workouts',{workouts:[{id:'m1',date:'2026-12-14',title:'Legs',sets:12}]},masha);

    let down=false; const said=[];
    const wire=async pg=>{
      await pg.route('**/api/**',async function(route){
        if(down)return route.abort('internetdisconnected');
        const q=route.request(), u=new URL(q.url());
        const init={method:q.method(),headers:q.headers()};
        const b=q.postData(); if(b!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=b;
        const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
        if(u.pathname==='/api/feed')said.push(res.status);
        const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
        await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
      });
    };
    const p=await boot({lang,seed:'none',state:`CL().token=${JSON.stringify(ivan.token)};CL().user={handle:'ivan',name:'Ivan'};ST.settings.feedVis={v:'all',at:1};`,wire});  // the one-time visibility question answered before
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const P=p.page;
    const feed=async function(){
      await p.screen("TAB='crew';crewSet('feed');CREWDATA={};CREWBUSY={};NAV=[]",'.crewseg');
      await P.waitForFunction(()=>CREWDATA.feed!==undefined,null,{timeout:8000});
      await P.waitForTimeout(300);
      return P.evaluate(function(){
        const o=document.querySelector('.crewoff');
        return{cards:document.querySelectorAll('.fcard').length,off:o?o.querySelector('p').innerText.trim():'',why:o?o.getAttribute('data-why'):'',
               retry:!!(o&&o.querySelector('.k-btn'))};
      });
    };

    const good=await feed();
    t(lang+': the server answers — the friend\'s workout is on the feed',function(){
      is(said.slice(-1),[200],'the Worker\'s answer'); is(good.cards,1,'cards'); is(good.off,'','an error on a good answer');
    });

    /* The Worker's feed query fails: likes is gone, so its SELECT throws and the
       Worker answers 500 {"error":"Внутрішня помилка"} — a server that answered. */
    W.DB.db.exec('ALTER TABLE likes RENAME TO likes_away');
    const bad=await feed();
    t(lang+': the feed does not say no connection while the server answers',function(){
      is(said.slice(-1),[500],'the Worker\'s answer');
      ok(!NO_CONN.test(bad.off),'blames the connection: '+bad.off);
      is(bad.off,SERVER[lang],'what it says');
      is(bad.why,'server'); ok(bad.retry,'no Try again');
    });

    W.DB.db.exec('ALTER TABLE likes_away RENAME TO likes');
    await P.click('.crewoff .k-btn');
    await P.waitForFunction(()=>CREWDATA.feed&&document.querySelector('.fcard'),null,{timeout:8000});
    const again=await P.evaluate("({cards:document.querySelectorAll('.fcard').length,off:!!document.querySelector('.crewoff')})");
    t(lang+': Try again loads the feed once the server is well',function(){is(again,{cards:1,off:false})});

    down=true;
    const off=await feed();
    t(lang+': a request that never reaches the server says no connection, with Try again',function(){
      ok(NO_CONN.test(off.off),'said: '+off.off); is(off.why,'net'); ok(off.retry,'no Try again');
    });
    t(lang+': no page errors',function(){is(p.errors,[])});
    await p.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
