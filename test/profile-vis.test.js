/* OVERHUMAN — «What others see»: what is chosen on one phone is what the other phone shows.

   Ivan, 27 Dec: «показувати за вибором людини що інші бачать в її профілі. Детальний вибір і одна кнопка зверху яка
   приховує або відкриває все»; strangers: «Бачать. Просто обмежено. Імʼя фото і можливо опис якщо є»; «Щоб його можна
   було знайти»; pronouns: «she hi him та інші».

   Two running apps over the real Worker and the real schema: Olena (the lifter's data) chooses, Marko looks.
     1. nothing is chosen: the screen says so, and nothing has been sent; confirmed, the programme and the sports stay closed;
     2. an eye on the screen takes its block off the friend's profile, and gives it back;
     3. the top switch: the friend has the name, the photo and the description; on again opens all, Undo puts back what was closed;
     4. a switch inside a workout changes the card in the sheet and on the friend's phone;
     5. a programme that may be somebody else's: its name only, until «It is mine»; then the friend adds it once;
     6. the description and the pronouns: typed, kept over a reload, saved, read by the friend in the
        friend's language (Ivan, 27 Dec: «використовуй їх українською»), one's own words as they were written;
     7. a stranger finds her by nickname with the description, opens the profile, and asks to be friends from there. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const W=await H.boot(), db=W.DB.db;
  const olena=W.user('olena','Olena'), marko=W.user('marko','Marko'), lev=W.user('lev','Lev');
  await W.call('POST','friends/request',{handle:'olena'},marko);await W.call('POST','friends/respond',{handle:'marko',accept:true},olena);
  const wire=page=>page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url()), init={method:q.method(),headers:q.headers()}, b=q.postData();
    if(b!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=b;
    const r=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init)), h={};r.headers.forEach((v,k)=>{h[k]=v});
    await route.fulfill({status:r.status,headers:h,body:Buffer.from(await r.arrayBuffer())});
  });
  const sign=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle==='olena'?'Olena':u.handle)}};ST.settings.feedVis={v:'all',at:1};`;
  const [A,B]=await Promise.all([boot({lang:'en',seed:'lifter',wire,state:sign(olena)}),boot({lang:'uk',seed:'none',wire,state:sign(marko)})]);
  if(!A){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const a=A.page, b=B.page;
  const row=()=>db.prepare('SELECT * FROM profile_prefs WHERE user_id=?').get(olena.id);
  /* the choice has reached the server: nothing is on its way and what is stored is the newest answer */
  const sent=async()=>{await a.waitForFunction(()=>!PVBUSY&&CL().pvSent==='olena:'+pvSig(pvBody()),null,{timeout:8000})};
  const look=async(p,h)=>{
    await p.evaluate(h=>{delete PROFV[h];CREWDATA.friends=undefined;CREWDATA.feed=undefined;TAB='me';NAV=[{screen:'crew',params:{}}];render();clProfOpen(h)},h||'olena');
    await p.waitForFunction(h=>PROFV[h]&&PROFV[h].at&&!PROFV[h].busy,h||'olena',{timeout:8000});await p.waitForTimeout(150);
    return p.evaluate(()=>({k:[...document.querySelectorAll('.pv-page .pv-sec')].map(e=>e.dataset.k),name:document.querySelector('.cl-pname').textContent,bio:(document.querySelector('.pv-bio')||{}).textContent||'',
      pron:(document.querySelector('.pv-pron')||{}).textContent||'',work:(document.querySelector('.pv-h')||{}).innerText||'',prog:(document.querySelector('.pv-prog')||{}).innerText||'',btns:[...document.querySelectorAll('.pv-page button')].map(x=>x.getAttribute('aria-label')||x.textContent)}));
  };
  const tap=async s=>{await a.click(s);await a.waitForTimeout(60)};
  const eye=k=>'#view .pv-page [data-eye="'+k+'"]';

  await a.evaluate(()=>cloudPush(true));
  await a.evaluate(()=>go('profVis'));
  await t('1. before an answer the screen asks, and the server holds nothing; the friend sees what the feed already gave',async()=>{
    ok(await a.$('#pv_yes'));ok(!row(),'sent without an answer');is((await look(b)).k,['stats','hist']);
  });
  await t('1. confirmed: the programme and the sports are still closed',async()=>{
    await tap('#pv_yes');await sent();ok(!(await a.$('#pv_yes')));is(row().hide,',program,sports,');is((await look(b)).k,['stats','hist']);
  });
  await t('2. an eye opens its block on the friend\'s phone, and closes it again',async()=>{
    await tap(eye('sports'));await sent();is((await look(b)).k,['stats','sports','hist']);
    is(await a.getAttribute(eye('sports'),'aria-pressed'),'true');
    await tap(eye('stats'));await sent();is((await look(b)).k,['sports','hist']);
    await tap(eye('stats'));await sent();
  });
  await t('5. a programme from a file: its name only, until «It is mine»; then the friend adds it, once',async()=>{
    await a.evaluate(()=>{pvPlan().orig='file';save();render()});
    await tap(eye('program'));await sent();
    const name=await a.evaluate(()=>pvPlan().name);
    let s=await look(b);ok(s.prog.indexOf(name)>=0,'no name: '+s.prog);is(s.btns.filter(x=>/Переглянути|Додати собі/.test(x)),[]);
    await tap('#pv_mine');await sent();ok(!(await a.$('#pv_mine')));
    s=await look(b);is(s.btns.filter(x=>/Переглянути|Додати собі/.test(x)),['Переглянути','Додати собі']);
    await b.click('.pv-pb .k-btn:first-child');await b.waitForTimeout(200);
    is(await b.evaluate(()=>[NAV[NAV.length-1].screen,document.querySelectorAll('#view .k-screen .k-row').length>5]),['friendProg',true]);
    await b.click('#view [data-share=add]');await b.waitForTimeout(200);
    is(await b.evaluate(()=>[ST.mesos.length,ST.mesos[0].active,document.querySelector('#view [data-share=add]').disabled]),[1,false,true]);
  });
  await t('4. a switch inside a workout: the card in the sheet and the friend\'s card lose the time and the volume',async()=>{
    ok(/\d (хв|год)/.test((await look(b)).work),'there was no time to hide');
    await tap('#pv_in_work');const was=await a.evaluate(()=>document.querySelector('#scrim .pv-h').innerText);
    await tap('#scrim [data-eye=wtime]');await sent();
    const now=await a.evaluate(()=>document.querySelector('#scrim .pv-h').innerText);
    ok(/ (h|min)/.test(was)&&!/ (h|min|kg)\b/.test(now),was+' → '+now);
    const w=(await look(b)).work;ok(!/\d (хв|год|кг)/.test(w)&&/сет/.test(w),w);
    await a.evaluate(()=>closeSheet());
  });
  await t('6. the description and the pronouns: kept over a reload while typed, then read in the friend\'s language',async()=>{
    await tap('#pv_about');await a.waitForTimeout(150);
    await a.fill('#pa_bio','Barbell and dogs');await a.click('[data-pron=they]');await a.waitForTimeout(400);
    await a.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
    const d=await a.evaluate(()=>formDraftOf('profabout'));ok(d,'no draft was kept');
    await a.reload();await a.waitForFunction(()=>typeof go==='function'&&document.querySelector('#view').children.length);await a.waitForTimeout(500);
    await a.evaluate(()=>{if(SHEET)closeSheet();NAV=[];go('profVis');go('profAbout')});await a.waitForTimeout(400);
    is(await a.evaluate(()=>[$('#pa_bio').value,document.querySelector('[data-pron=they]').getAttribute('aria-pressed')]),['Barbell and dogs','true']);
    await a.click('#view [data-save]');await sent();
    is(await b.evaluate(()=>PV_PRON.concat('своє слово').map(pvPronText)),['вона/її','він/його','вони/їх','вона/вони','він/вони','своє слово']);
    is(await a.evaluate(()=>PV_PRON.map(pvPronText)),['she/her','he/him','they/them','she/they','he/they']);
    const s=await look(b);is([s.bio,s.pron],['Barbell and dogs','вони/їх']);
  });
  await t('3. the top switch: the friend has the name and the description, and nothing else',async()=>{
    await a.evaluate(()=>{NAV=[];go('profVis')});await a.waitForTimeout(150);
    await tap('#view .pv-page .swrow');await sent();
    const s=await look(b);is([s.name,s.bio,s.pron],['Olena','Barbell and dogs','']);is(s.k,['hist']);is(s.work,'');ok(!s.btns.some(x=>/Порівняти/.test(x)));
    is(await a.evaluate(()=>[...document.querySelectorAll('#view .pv-page [data-eye][aria-pressed=true]')].map(e=>e.dataset.eye)),['photo','bio']);
  });
  await t('3. on again everything is open, and Undo puts back what was closed',async()=>{
    await tap('#view .pv-page .swrow');await sent();is(await a.evaluate(()=>pvHide()),[]);
    await a.click('#island .iact');await sent();is(await a.evaluate(()=>[pvOn(),pvHide()]),[true,['wtime']]);
  });
  await t('another account on the same phone sees nothing the one before it had read',async()=>{
    await look(b);
    is(await b.evaluate(u=>{const was=!!PROFV.olena.data;CL().token=u.token;CL().user={handle:'lev',name:'Lev'};render();return[was,PROFV.olena&&PROFV.olena.data||null]},lev),[true,null]);
  });
  await t('7. a stranger finds her by nickname, with the description; opens the profile and asks to be friends',async()=>{
    await b.evaluate(u=>{CL().token=u.token;CL().user={handle:'lev',name:'Lev'};CREWDATA={};ST.mesos=[];NAV=[{screen:'crew',params:{}},{screen:'athletes',params:{}}];render();openSearch('athletes')},lev);
    await b.fill('#sq','olena');await b.waitForSelector('.pv-findp',{timeout:8000});
    ok(/Barbell and dogs/.test(await b.evaluate(()=>document.querySelector('.fa-row').innerText)));
    await b.click('.pv-findp');await b.waitForFunction(()=>PROFV.olena&&PROFV.olena.data&&PROFV.olena.data.rel==='stranger',null,{timeout:8000});await b.waitForTimeout(150);
    is(await b.evaluate(()=>[document.querySelectorAll('.pv-page .pv-sec').length,!!document.querySelector('.pv-bio')]),[0,true]);
    await b.click('.pv-page .k-btn.primary');await b.waitForTimeout(400);
    is(db.prepare("SELECT status FROM friends WHERE user_id=? AND friend_id=?").get(lev.id,olena.id),{status:'pending'});
  });
  await t('7. with the switch on, a stranger sees the open blocks and never the programme',async()=>{
    await a.evaluate(()=>visPush());await tap('#pv_str');await sent();   // «who sees your workouts» goes up with the Feed
    const s=await look(b);is(s.k,['stats','sports','hist']);ok(await b.evaluate(()=>!document.querySelector('.pv-page button.pv-h')),'a stranger can open the post');
  });
  await t('no page errors on either phone',async()=>ok(A.clean()&&B.clean(),A.errors.concat(B.errors).join(' ; ')));
  await Promise.all([A.close(),B.close()]);
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
