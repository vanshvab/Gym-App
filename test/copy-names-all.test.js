/* The question about the account's copy names every kind of data the copy holds (Ivan, 24 Dec 2026: «Звір текст із тим, що
   справді йде на сервер, допиши все, нова версія згоди з повторним запитом»).

   Expected, from that decision and docs/ground-rules.md 5.3, not from the code:
     - every field the sync sends stands in a group of domain/copy-list.js: the fields the code names are read off the
       sources, and the state of a running app is walked through syncSnapshot() itself, so a field nobody grouped is red;
     - every group is on screen, in both languages, and injuries, a diagnosis, sleep, HRV and pulse are named in words;
     - a yes to an older wording is asked once more, with what was not named before first; the copy stays until the answer;
     - yes records the new version and is not asked again; a pulled-down sheet changes nothing and is asked at the next start;
     - no deletes the server's copy, and the phone keeps everything, what it had not fetched yet included;
     - no with the copy out of reach deletes nothing.
   Through the running app and the real Worker over the real schema.   node test/copy-names-all.test.js */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js'), H=require('./worker-harness.js');
const {COPY_GROUPS,COPY_OWN}=require('../public/js/domain/copy-list.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const eq=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+', expected '+y)};

const JS=path.join(__dirname,'..','public','js'), FILES=[];
(function walk(d){for(const n of fs.readdirSync(d)){const f=path.join(d,n);if(fs.statSync(f).isDirectory()){if(n!=='strings'&&n!=='vendor')walk(f)}else if(/\.js$/.test(n))FILES.push(f)}})(JS);
const code=FILES.map(f=>fs.readFileSync(f,'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|\s)\/\/.*$/gm,'')), all=code.join('\n');
const held={}; COPY_GROUPS.forEach(g=>g.holds.forEach(h=>{(held[h]=held[h]||[]).push(g.k)}));
const SKIP=/const SYNC_SKIP=\[([^\]]*)\]/.exec(all)[1].match(/\w+/g);
const uniq=a=>[...new Set(a)].sort();
const missing=a=>uniq(a).filter(k=>!held[k]);
/* The fields of one object: named through its path, written through a local name for it (p=ST.profile … p.inj=[]), and the paths
   the sync lists. A local name is followed within its own top-level function. */
function fieldsOf(obj){
  const out=[], dot=obj.replace('.','\\.');
  for(const m of all.matchAll(new RegExp('\\b'+dot+'\\.([A-Za-z]\\w*)','g')))out.push(m[1]);
  for(const c of code)for(const b of c.split(/\n(?=[A-Za-z$_])/))
    for(const a of b.matchAll(new RegExp('\\b(\\w+)=(?:ST&&)?'+dot+'\\b(?![.\\w(\\[])','g')))
      for(const m of b.matchAll(new RegExp('(?<![\\w.$])'+a[1]+'\\.([A-Za-z]\\w*)\\s*=(?!=)','g')))out.push(m[1]);
  return out;
}
/* ST.injuries is read in two places as a cache key and written nowhere: the injuries live in ST.profile.inj. */
const READ_ONLY=['injuries'];

async function wire(page,W,o){
  await page.route('**/api/**',async route=>{
    const q=route.request(), u=new URL(q.url()), init={method:q.method(),headers:q.headers()};
    if(o.down&&/\/api\/state$/.test(u.pathname))return route.abort();
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init)), h={}; res.headers.forEach((v,k)=>{h[k]=v});
    await route.fulfill({status:res.status,headers:h,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={id:${JSON.stringify(u.id)},handle:'anna',name:'Anna'};`;
const ASK='#scrim .cnsheet[data-consent="sync"]';
const gone=p=>p.page.waitForFunction(()=>!document.querySelector('#scrim .cnsheet'),null,{timeout:8000});

(async()=>{
  await t('every section of the state the code knows is named in a group, or never leaves the phone, or has a question of its own',()=>{
    const store=fs.readFileSync(path.join(JS,'core','store.js'),'utf8'), blank=store.slice(store.indexOf('function blank()'),store.indexOf('let ST=blank()'));
    const top=[...all.matchAll(/\bST\.([A-Za-z]\w*)/g)].map(m=>m[1]).concat([...blank.matchAll(/^  (\w+):/gm)].map(m=>m[1]));
    ok(top.length>500,'the scan read nothing');
    eq(missing(top.filter(k=>!SKIP.includes(k)&&!COPY_OWN.includes(k)&&!READ_ONLY.includes(k)&&k!=='profile')),[],'sent to the account and named nowhere:');
    ok(!new RegExp('\\bST\\.injuries\\s*=(?!=)').test(all),'ST.injuries is written now: put it in a group');
  });
  await t('every field of the profile is named: injuries, a limb, illness, description, pronouns, city, gyms',()=>{
    const f=fieldsOf('ST.profile').concat([...all.matchAll(/\['profile','(\w+)'/g)].map(m=>m[1]));
    ['inj','injBack','limb','events','bio','pron','loc','gyms'].forEach(k=>ok(f.includes(k),'the scan no longer sees profile.'+k));
    eq(missing(f.map(k=>'profile.'+k)),[],'sent and named nowhere:');
  });
  await t('what is written about an injury is named, the typed diagnosis included',()=>{
    const src=fs.readFileSync(path.join(JS,'ui','screen-body-place.js'),'utf8'), i=src.indexOf('x.dx='), f=[...src.slice(src.lastIndexOf('\nfunction ',i),src.indexOf('\n}',i)).matchAll(/\bx\.(\w+)\s*=(?!=)/g)].map(m=>m[1]);
    ok(f.includes('dx'),'the scan no longer sees where the diagnosis is saved'); eq(missing(f.map(k=>'inj.'+k)),[],'sent and named nowhere:');
  });
  await t('every reading of a day from the watch is named',()=>{
    const f=[...all.matchAll(/\bput\(d,\s*'(\w+)'/g)].map(m=>m[1]);
    ['sleep','hrv','rhr','stress'].forEach(k=>ok(f.includes(k),'the scan no longer sees daily.'+k));
    eq(missing(f.map(k=>'daily.'+k)),[],'sent and named nowhere:');
  });
  await t('a field stands in one group only, and what has its own question is in none',()=>{
    eq(Object.keys(held).filter(h=>held[h].length>1),[]); eq(COPY_OWN.concat(SKIP).filter(k=>held[k]),[]);
  });

  const words={uk:[/Травми/,/діагноз/,/Сон/,/пульс/,/HRV/,/хвороб/,/опис/,/займенники/,/місто/,/ліки/],en:[/Injuries/,/diagnosis/,/Sleep/,/heart rate/,/HRV/,/illness/,/description/,/pronouns/,/city/,/medicines/]};
  for(const lang of['uk','en']){
    const W=await H.boot(), a=W.user('anna','Anna',{syncV:'2'}), o={}, L=lang+': ';
    const row=k=>W.DB.db.prepare('SELECT granted,v FROM consents WHERE user_id=? AND kind=?').get(a.id,k);
    const copies=()=>W.DB.db.prepare('SELECT COUNT(*) n FROM user_state_parts WHERE user_id=?').get(a.id).n;
    const p=await boot({wire:pg=>wire(pg,W,o),lang,seed:'lifter',state:SIGNIN(a)+"ST.profile.name='Anna';addEvent('ill',today(),'');injMark('knee');exHurts('s_bench_press','shoulder');limbsOut().push({limb:'arm',side:'l',since:today()});pvAboutSet('b','she');"});
    if(!p){console.log('SKIP: playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
    const E=(f,x)=>p.page.evaluate(f,x), start=async()=>{await p.page.reload({waitUntil:'load'});await p.page.waitForSelector(ASK,{timeout:8000})};
    await t(L+'what syncSnapshot() of the running app sends is all named',async()=>{
      const s=await E(()=>{const s=syncSnapshot();return{top:Object.keys(s),prof:Object.keys(s.profile),recs:['inj','limb','events'].flatMap(k=>s.profile[k].flatMap(r=>Object.keys(r).map(f=>k+'.'+f)))}});
      ['inj.area','limb.side','events.kind'].forEach(k=>ok(s.recs.includes(k),'no record of '+k));
      ok(s.top.length>20&&s.prof.includes('inj')&&s.prof.includes('events')&&s.prof.includes('bio'),JSON.stringify(s));
      eq(missing(s.top.filter(k=>!COPY_OWN.includes(k)&&k!=='profile').concat(s.prof.map(k=>'profile.'+k),s.recs)),[]);
    });
    await t(L+'who said yes to the older list is asked again, sees every group, what was not named before first',async()=>{
      await start();
      const s=await E(()=>{const c=document.querySelector('#scrim .cnsheet');return{again:c.hasAttribute('data-again'),rows:[...c.querySelectorAll('[data-copy]')].map(x=>x.dataset.copy),first:[...c.querySelector('.k-group').querySelectorAll('[data-copy]')].map(x=>x.dataset.copy),text:c.innerText}});
      eq(s.again,true); eq(s.rows.slice().sort(),COPY_GROUPS.map(g=>g.k).sort()); eq(s.first,['injury','watch','prof']);
      words[lang].forEach(r=>ok(r.test(s.text),'not named: '+r));
      if(lang==='en')ok(!/[А-Яа-яІіЇїЄєҐґ]/.test(s.text),s.text);
    });
    await t(L+'until the answer the copy stays; pulled down, it changes nothing and is asked at the next start',async()=>{
      await E(()=>syncNow(true)); ok(copies()>0,'the copy went before any answer'); eq({...row('sync')},{granted:1,v:'2'});
      await E(()=>sheetSoftClose()); ok(copies()>0); eq({...row('sync')},{granted:1,v:'2'}); await start();
    });
    await t(L+'yes keeps the copy, records the new version and is not asked again',async()=>{
      await p.page.click(ASK+' [data-yes]'); await gone(p); eq({...row('sync')},{granted:1,v:H.SYNC_V}); ok(+H.SYNC_V>=3,'the version was not raised'); ok(copies()>0);
      await p.page.reload({waitUntil:'load'}); await p.page.waitForTimeout(1500); eq(await E(()=>!!document.querySelector('#scrim .cnsheet')),false);
    });
    await t(L+'no page errors',()=>eq(p.errors,[]));

    if(lang==='uk'){
      /* The same account on a new phone, where nothing has arrived: no must not leave it empty. */
      await E(()=>syncNow(true)); W.DB.db.prepare("UPDATE consents SET v='2' WHERE user_id=? AND kind='sync'").run(a.id);
      const o2={}, q=await boot({wire:pg=>wire(pg,W,o2),lang,seed:'none'}), was=await E(()=>ST.sessions.length);
      const sheet2=async()=>{await q.page.evaluate(code=>{eval(code);CL().owner=CL().user.id;save();return consentRead().then(()=>consentAsk())},SIGNIN(a)+'CL().rev=0;CL().hash=null;CL().consent=null;');await q.page.waitForSelector(ASK,{timeout:8000})};
      await t('no while the account cannot be read: nothing is deleted, the question stays',async()=>{
        o2.down=true; await sheet2(); eq(await q.value('ST.sessions.length'),0,'the phone already had it, so this proves nothing');
        await q.page.click(ASK+' [data-no]');
        /* "nothing was deleted" was cut off at the end of the second line (28 Dec) */
        const say=await q.page.waitForFunction(()=>{const x=document.querySelector('#island .ibody');return x&&/Нічого не видалено/.test(x.innerText)&&[x.innerText,x.scrollHeight-x.clientHeight]},null,{timeout:6000}).then(h=>h.jsonValue());
        ok(say[1]<=1,'the message is cut: '+say); await q.page.waitForTimeout(1500);
        ok(copies()>0,'the only copy was deleted'); eq({...row('sync')},{granted:1,v:'2'}); ok(await q.page.$(ASK),'the question went away unanswered');
      });
      await t('no on a phone the data had not reached yet: it is taken first, then the server copy is deleted',async()=>{
        o2.down=false; await q.page.click(ASK+' [data-no]'); await gone(q);
        eq([copies(),row('sync').granted],[0,0]); ok(was>0); eq(await q.value('ST.sessions.length'),was,'workouts on the phone after a no'); eq(await q.value('ST.profile.inj.map(x=>x.area).sort()'),['knee','shoulder']);
        await q.page.reload({waitUntil:'load'}); await q.page.waitForTimeout(1500);
        eq(await q.page.evaluate(()=>[!!document.querySelector('#scrim .cnsheet'),ST.sessions.length]),[false,was],'asked again after a no, or lost at the next start');
      });
      eq(q.errors,[]); await q.close();
    }
    await p.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})();
