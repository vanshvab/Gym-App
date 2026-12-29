/* OVERHUMAN — gear as a person uses it (ui/screen-gear.js): adding a bike, its usual parts, a ride that takes it, a chain
   replaced, past rides given to it many at once. In the running app, on the rides of the watch fixture.
   Ivan, 24 Dec: «слідкувати за одометром. Щоб все було професійно». Every expected distance is added up here from the file.
     node test/gear-ui.test.js */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const REAL=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/made/garmin.json'),'utf8')).acts;
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+String(e.message).split('\n')[0])}}
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const sum=l=>l.reduce((s,a)=>s+(a.dist||0),0);
/* a number as the app writes it in Ukrainian, with plain spaces */
const say=v=>new Intl.NumberFormat('uk-UA').format(v<100?Math.round(v*10)/10:Math.round(v)).replace(/\s/g,' ');
const phone=(state,o)=>boot(Object.assign({lang:'uk',seed:'lifter',clock:'2026-12-24T18:00:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'},state:state},o));
const RIDES=REAL.filter(a=>a.type==='bike').slice(-9), OLD=RIDES.slice(0,8), LAST=RIDES[8];
const PUT='ST.activities=(ST.activities||[]).filter(a=>a.type!=="bike").concat('+JSON.stringify(OLD.map((a,i)=>Object.assign({},a,{id:'o'+i,date:'2026-10-0'+(i+1)})))+');';

(async()=>{
  const off=await phone('GEAR_OPEN=false;'+PUT);
  await t('closed by its switch: no row in Manage, no screen, nothing on a workout, and nothing written',async()=>{
    is(await off.page.evaluate(()=>[GEAR_OPEN,gearRow('bike'),gearActRows(ST.activities.find(a=>a.id==='o1'))]),[false,'','']);
    is(await off.page.evaluate(()=>{NAV=[];TAB='train';viewSet('sport.scope','bike');render();const row=!!document.querySelector('.gr-in');go('gear');const scr=!!document.querySelector('.gr');NAV=[];render();return[row,scr,JSON.stringify(ST.gear)]}),[false,false,'{}']);
  });
  await t('closed, and yet a bike is kept for the ride: the ride\'s screen is the one it was before gear, letter for letter',async()=>{
    const r=await off.page.evaluate(()=>{
      const g=gearAdd({kind:'bike',name:'Gravel'});gearAssign(gearRide(ST.activities.find(a=>a.id==='o1')).keys,g);
      const now=viewAct({id:'o1'}), f=window.gearActRows;window.gearActRows=()=>'';const was=viewAct({id:'o1'});window.gearActRows=f;
      GEAR_OPEN=true;const open=viewAct({id:'o1'});GEAR_OPEN=false;return[now===was,now.includes('Gravel'),open.includes('Gravel')]});
    is(r,[true,false,true]);
  });
  await off.close();

  const P=await phone('GEAR_OPEN=true;'+PUT), p=P.page, ev=(f,a)=>p.evaluate(f,a), wait=ms=>p.waitForTimeout(ms||420);
  p.setDefaultTimeout(8000);
  const cur=()=>ev(()=>NAV.length?NAV[NAV.length-1].screen:'');
  const text=s=>ev(s=>[...document.querySelectorAll(s)].filter(e=>!e.closest('[inert],[aria-hidden="true"]')).map(e=>e.textContent.replace(/\s/g,' ').trim()),s);
  const row=(name,root)=>p.locator((root||'#view')+' .k-row',{hasText:name}).first();
  const btn=(name,root)=>p.locator((root||'#view')+' button',{hasText:name}).last();
  const save=async()=>{await p.locator('#view [data-save]').click();await wait()};
  const km=async()=>(await text('.gr .actgrid b'))[0];
  try{
    await t('Sport, Manage, Gear: the way in is the first row (the calendar stands above, on the screen itself), and an empty list says what to do',async()=>{
      await ev(()=>{NAV=[];TAB='train';viewSet('sport.scope','bike');render()});
      const l=await ev(()=>[...document.querySelector('.gr-in').closest('.k-list').querySelectorAll('.k-label')].slice(0,2).map(e=>e.textContent));is(l,['Спорядження','Погода надворі']);
      await p.locator('.gr-in').click();await wait();is(await cur(),'gear');await btn('Додати річ').click();await wait();
      is(await cur(),'gear','the kind is asked first, in a popup over the list');ok(await p.locator('#scrim .grk .gy-car').count(),'no popup with the drawings');
    });
    await t('a new thing: the usual kinds are drawings to swipe, the rest one tap away under «Ще»; the old shared snow boots are not offered',async()=>{
      is(await text('#scrim .grk-now'),['Велосипед']);
      is(await ev(()=>[...document.querySelectorAll('#scrim .gy-card [aria-label]')].map(e=>e.getAttribute('aria-label'))),['Велосипед','Велостанок','Кросівки','Лижі','Сноуборд','Гірськолижні черевики','Сноубордичні черевики']);
      await row('Ще','#scrim').click();await wait(300);is(await text('#scrim .k-label'),['Трекінгове взуття','Велотуфлі','Інше','Що додаємо?']);
      await row('Що додаємо?','#scrim').click();await wait(300);await btn('Обрати','#scrim').click();await wait();is(await cur(),'gearEdit');is(await text('#gr_kindrow .k-label'),['Велосипед']);
    });
    await t('the kind changed after the name was typed and a figure cleared: the name stays, the cleared figure stays cleared',async()=>{
      await p.fill('#gr_name','Чорний шосейний');await btn('Ввести вручну').click();await wait();await p.fill('#gr_km','55');await p.fill('#gr_km','');
      await p.locator('#gr_kindrow').click();await wait(350);await ev(()=>grKindSlide(2));await wait(700);is(await text('#scrim .grk-now'),['Кросівки']);await btn('Обрати','#scrim').click();await wait();
      is(await ev(()=>[gr_name.value,gr_km.value,gr_st.value,gr_kind.value]),['Чорний шосейний','','hand','runshoes']);
      await p.locator('#gr_kindrow').click();await wait(350);is(await text('#scrim .grk-now'),['Кросівки'],'the popup opens on the kind chosen');await ev(()=>grKindSlide(0));await wait(700);await btn('Обрати','#scrim').click();await wait();is(await ev(()=>[gr_name.value,gr_kind.value]),['Чорний шосейний','bike']);
    });
    await t('the page is closed half way: after a restart the form is offered with what was typed',async()=>{
      await p.fill('#gr_km','1200');await wait(400);await ev(()=>{Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))});
      const f=await ev(()=>JSON.parse(localStorage.getItem(KEY)).forms);ok(Object.keys(f).some(k=>k==='gear:'&&f[k].f.gr_name==='Чорний шосейний'&&f[k].f.gr_km==='1200'),JSON.stringify(f));
      await ev(()=>{NAV=[];render();uiFormResume('gear:')});await wait();is(await ev(()=>[NAV[NAV.length-1].screen,gr_name.value,gr_km.value]),['gearEdit','Чорний шосейний','1200']);
    });
    await t('saved, the bike is offered its usual parts; one unticked, the others are on it with what it did before the app',async()=>{
      await save();is(await cur(),'gearKit');is(await text('.gr .k-row .k-label'),['Ланцюг','Касета','Шини','Гальмівні колодки','Трос перемикача']);
      await btn('Групсет').click();await wait();is(await text('.gr .k-row .k-label'),['Групсет','Шини']);await btn('Окремо').click();await wait();
      await row('Трос перемикача').click();await wait();await btn('Додати 4 частини').click();await wait(500);
      is(await cur(),'gearItem');is(await km(),'1 200 км');is(await ev(()=>gearParts(gearThings()[0].id).now.map(x=>[x.kind,gearUsed(x.id).km])),[['chain',1200],['cassette',1200],['tyre',1200],['pads',1200]]);
      ok(!/знос|безпечн|зноше/i.test((await text('#view')).join(' ')),'the app judges the bike');
    });
    const id=await ev(()=>gearThings()[0].id);
    await t('the next ride takes the bike by itself, the rides of before stay as they were',async()=>{
      await ev(a=>{ST.activities.push(Object.assign(a,{id:'new',ext:'new',date:today(),t:'18:00'}));save();render()},JSON.parse(JSON.stringify(LAST)));
      is(await km(),say(1200+LAST.dist)+' км');await p.clock.setFixedTime(new Date('2026-12-24T19:30:00'));
    });
    await t('on the ride: one row while there are no cycling shoes, a second one once there are; another bike is one tap, and Undo brings the first back',async()=>{
      await ev(()=>{const r=Date.now;Date.now=()=>r()+60000;const b=gearAdd({kind:'bike',name:'Гравійний'});Date.now=r;window.B2=b});
      const rows=()=>ev(()=>{const d=document.createElement('div');d.innerHTML=gearActRows(ST.activities.find(a=>a.id==='new'));return[...d.querySelectorAll('.k-label')].map(e=>e.textContent)});
      is(await rows(),['Чорний шосейний']);await ev(()=>gearAdd({kind:'bikeshoes',name:'Літні'}));is(await rows(),['Чорний шосейний','Взуття'].slice(0,1).concat('Спорядження не обрано'));
      await ev(()=>gearPick('new',''));await wait(350);is((await text('#scrim .k-label')),['Чорний шосейний','Гравійний','Без спорядження']);
      await row('Гравійний','#scrim').click();await wait();is(await ev(()=>gearOf(ST.activities.find(a=>a.id==='new')).name),'Гравійний');
      await p.locator('button',{hasText:'Скасувати'}).last().click();await wait();is(await ev(()=>gearOf(ST.activities.find(a=>a.id==='new')).name),'Чорний шосейний');
    });
    await t('a reminder the person set: past it the part says «Час перевірити»; checked, only its own counter starts again, and Undo gives it back',async()=>{
      await ev(id=>{const c=gearParts(id).now.find(x=>x.kind==='pads');gearAddCare(c.id,{kind:'check',every:{m:'km',v:900}});closeSheet();NAV=[];go('gearItem',{id:id})},id);await wait();
      ok(/Час перевірити/.test(await row('Гальмівні колодки').textContent()),'nothing is said');
      await row('Гальмівні колодки').click();await wait(350);await row('Перевірено','#scrim').click();await wait(300);
      is(await ev(id=>[gearDue().length,Math.round(gearUsed(gearParts(id).now.find(x=>x.kind==='pads').id).km)],id),[0,Math.round(1200+LAST.dist)]);
      await p.locator('button',{hasText:'Скасувати'}).last().click();await wait();is(await ev(()=>gearDue().length),1);
    });
    await t('a count agrees with its noun: «23 дні», not «23 днів»; «1 із 21 дня»',async()=>{
      is(await ev(()=>[grStand({every:{m:'days',v:5},used:23,due:true}).sub,grStand({every:{m:'days',v:21},used:1}).sub,grStand({every:{m:'n',v:5},used:22,due:true}).sub]),['23 дні, нагадування на 5','1 із 21 дня','22 рази, нагадування на 5']);
    });
    await t('the chain replaced: the old one is in the history with its distance, the new one starts from zero, the bike goes on',async()=>{
      await row('Ланцюг').click();await wait(350);await row('Замінити','#scrim').click();await wait();is(await cur(),'gearSwap');
      await p.fill('#gr_name','Ланцюг 11');await btn('Замінити').click();await wait();is(await cur(),'gearItem');
      is(await ev(id=>[gearParts(id).now.find(x=>x.kind==='chain').name,gearUsed(gearParts(id).now.find(x=>x.kind==='chain').id).km,gearParts(id).was.map(x=>Math.round(gearUsed(x.id).km))],id),['Ланцюг 11',0,[Math.round(1200+LAST.dist)]]);
      ok((await text('#view .sectitle')).includes('Історія'),'no history');is(await km(),say(1200+LAST.dist)+' км');
    });
    await t('past rides, three at once: the button says how much they add, the 1 200 km of before is spoken of, and all of it can be undone',async()=>{
      await ev(id=>{NAV=[];go('gear')});await wait();await row('Призначити старі тренування').click();await wait();
      await ev(id=>gearOldPick(id),id);await wait();const l=p.locator('#view .k-row[aria-pressed]');is(await l.count(),8);
      for(const i of[0,1,2]){await l.nth(i).click();await wait(80)}
      const add=sum(OLD.slice(5));is((await text('#view .k-bar button'))[0],'Призначити 3 · +'+say(add)+' км');ok((await text('#view')).join(' ').includes('вже записано 1 200 км'),'the start is not spoken of');
      await p.locator('#view .k-bar button').click();await wait();const now=await ev(id=>gearUsed(id).km,id);ok(Math.abs(now-(1200+LAST.dist+add))<.02,now);is(await l.count(),5);
      await p.locator('button',{hasText:'Скасувати'}).last().click();await wait();ok(Math.abs(await ev(id=>gearUsed(id).km,id)-(1200+LAST.dist))<.02);is(await l.count(),8);
    });
    await t('a bike named in a file: asked about once, then its rides are on it',async()=>{
      await ev(()=>{ST.activities.filter(a=>/^o[01]$/.test(a.id)).forEach(a=>{a.gearN='Winter bike'});save();NAV=[];go('gearFile')});await wait();
      await row('Winter bike').click();await wait(350);await row('Гравійний','#scrim').click();await wait();
      ok(Math.abs(await ev(()=>gearUsed(B2).km)-sum(OLD.slice(0,2)))<.02);ok(/Гравійний/.test(await row('Winter bike').textContent()));
    });
    await t('retired: no longer offered on a ride, its figures stay under «Списане», Undo puts it back as the default',async()=>{
      await ev(id=>{NAV=[];go('gearItem',{id:id})},id);await wait();await row('Списати').click();await wait();
      is(await ev(()=>[gearFor('bike').map(x=>x.name),gearDefault('bike'),gearThings({out:true}).map(x=>x.name)]),[['Гравійний'],null,['Чорний шосейний']]);is(await km(),say(1200+LAST.dist)+' км');
      await p.locator('button',{hasText:'Скасувати'}).last().click();await wait();is(await ev(()=>gearDefault('bike').name),'Чорний шосейний');
    });
    await t('the photo stays on the phone: the record says only that there is one',async()=>{
      await ev(async id=>{const c=document.createElement('canvas');c.width=c.height=40;c.getContext('2d').fillRect(0,0,40,40);const b=await new Promise(r=>c.toBlob(r,'image/png'));await gearPhotoKeep(id,b)},id);
      is(await ev(async id=>[gearGet(id).pic,!!(await photoGet('gear-'+id)),/data:image|blob:/.test(JSON.stringify(ST.gear))],id),['own',true,false]);
    });
    await t('the account gets the gear and another phone reads the same distance; the copy in a file has it too',async()=>{
      is(await ev(id=>{const other=JSON.parse(JSON.stringify(ST));other.gear={};const m=syncMerge(other,JSON.parse(JSON.stringify(ST))), was=gearUsed(id).km, keep=ST;ST=m;const now=gearUsed(id).km;ST=keep;return[was===now,SYNC_SKIP.indexOf('gear')]},id),[true,-1]);
    });
    is(P.errors,[],'page errors');
  }finally{await P.close()}

  /* ---------- a thing added with the workouts already in the account (Ivan, 29 Dec: «якщо я вже їздив, я можу почати або
     спочатку, або прив'язати якийсь період… все, що в мене є в аккаунті за цей період, повинно підв'язатися») ---------- */
  {
    const SNOW=REAL.filter(a=>a.type==='ski'||a.type==='snowboard').map((a,i)=>Object.assign({},a,{id:'sn'+i}));
    const SKI=SNOW.filter(a=>a.type==='ski'), FROM=SKI[2].date, TAKE=SKI.filter(a=>a.date>=FROM);   // worked out from the file, not from the app
    const S=await phone('GEAR_OPEN=true;ST.activities=(ST.activities||[]).concat('+JSON.stringify(SNOW)+');'), p=S.page, ev=(f,a)=>p.evaluate(f,a), wait=ms=>p.waitForTimeout(ms||420);
    p.setDefaultTimeout(8000);
    const btn=(name,root)=>p.locator((root||'#view')+' button',{hasText:name}).last();
    try{
      await t('skis from my workouts: every ski day from the day chosen is on them at once, a day already on other skis stays there, and Undo takes them all off',async()=>{
        const other=await ev(k=>{const o=gearAdd({kind:'ski',name:'Старі'});gearAssign([gearRides().find(r=>r.date===k).key],o);return o},TAKE[0].date);
        await ev(()=>{NAV=[];go('gear')});await wait();await ev(()=>gearKindSheet());await wait(350);await ev(()=>grKindSlide(3));await wait(700);await btn('Обрати','#scrim').click();await wait();
        await p.fill('#gr_brand','Salomon');await p.fill('#gr_name','QST 98');await btn('З моїх тренувань').click();await wait();
        await ev(d=>grSet('gr_from',d),FROM);await wait();
        const days=new Set(TAKE.slice(1).map(a=>a.date)).size;
        is(await ev(()=>document.getElementById('grspan').textContent.replace(/\s/g,' ')),(TAKE.length-1)+' тренування · '+days+' '+(days===1?'день':days<5?'дні':'днів')+'Ще 1 вже має інше спорядження і там лишається.Тренування з твого акаунта від цього дня додаються до нього. Будь-яке з них можна потім зняти.'.slice(0));
        await p.locator('#view [data-save]').click();await wait();
        const id=await ev(()=>gearThings().find(x=>x.name==='QST 98').id);
        is(await ev(a=>[gearRidesOf(a[0]).length,gearRidesOf(a[1]).length],[id,other]),[TAKE.length-1,1]);
        await p.locator('button',{hasText:'Скасувати'}).last().click();await wait();
        is(await ev(a=>[gearRidesOf(a[0]).length,gearRidesOf(a[1]).length],[id,other]),[0,1]);
      });
      await t('the old shared snow boots: the card asks which they are; snowboard boots then count only the days on a board',async()=>{
        const id=await ev(()=>gearAdd({kind:'snowboots',name:'Чорні'}));
        await ev(id=>{NAV=[];go('gearItem',{id:id})},id);await wait();ok(await p.locator('#view .k-row',{hasText:'Які це черевики?'}).count(),'not asked');
        await p.locator('#view .k-row',{hasText:'Які це черевики?'}).click();await wait(350);await p.locator('#scrim .k-row',{hasText:'Сноубордичні черевики'}).click();await wait();
        is(await ev(id=>[gearGet(id).kind,gearGet(id).sports],id),['boardboots',['snowboard']]);is(await p.locator('#view .k-row',{hasText:'Які це черевики?'}).count(),0);
      });
      await t('sizes as printed on the skis: typed on the card\'s form, said on the card',async()=>{
        const id=await ev(()=>gearThings().find(x=>x.name==='QST 98').id);
        await ev(id=>{NAV=[];go('gearItem',{id:id});go('gearEdit',{id:id})},id);await wait();await p.fill('#gr_sz-len','176');await p.fill('#gr_sz-waist','98');await p.fill('#gr_sz-radius','18');
        await p.locator('#view [data-save]').click();await wait();
        is(await ev(id=>gearGet(id).size,id),{len:'176',waist:'98',radius:'18'});ok(/Довжина 176 · Талія 98 · Радіус 18/.test(await p.locator('#view .k-row',{hasText:'Розміри'}).textContent()),'not said');
      });
      is(S.errors,[],'page errors');
    }finally{await S.close()}
  }

  /* ---------- where it does not go (Ivan's answer, 24 Dec: neither to AI nor to a coach) ---------- */
  /* The account answers from the real Worker over the real schema. */
  const W=await require('./worker-harness.js').boot(), u=W.user('nina','Nina');
  const Q=await phone('GEAR_OPEN=true;CL().token='+JSON.stringify(u.token)+';CL().user={id:'+JSON.stringify(u.id)+',handle:"nina",name:"Nina"};CL().age={born:"1990-01-01"};CL().consent={sync:{granted:true,at:1,v:"2"},ai:{granted:true,at:1,v:"1"}};',{wire:pg=>pg.route('**/api/**',async r=>{
    const q=r.request(), l=new URL(q.url()), b=q.postData(), x=await W.fetchRaw(new Request('https://overhuman.app'+l.pathname+l.search,Object.assign({method:q.method(),headers:q.headers()},b!=null&&!/^(GET|HEAD)$/.test(q.method())?{body:b}:{}))), h={};
    x.headers.forEach((v,k)=>{h[k]=v});await r.fulfill({status:x.status,headers:h,body:Buffer.from(await x.arrayBuffer())})})}), g=Q.page;
  g.setDefaultTimeout(8000);
  const asked=()=>g.evaluate(()=>{const e=document.querySelector('#scrim [data-consent="gear"]');return!!e&&!e.closest('[inert]')&&!!SHEET}), open=async()=>{await g.evaluate(()=>{NAV=[];go('gear')});await g.waitForTimeout(500)};
  try{
    await t('kept in the account: the first look at Gear asks whether the gear goes there too, and nowhere before that',async()=>{
      await g.evaluate(()=>{CL().consent.gear=null;if(SHEET)closeSheet();NAV=[];TAB='train';render()});await g.waitForTimeout(500);is(await asked(),false,'asked on Sport');
      await open();is(await asked(),true);await g.evaluate(()=>closeSheet());await g.waitForTimeout(400);await open();is(await asked(),true,'pulled away is not an answer');
      await g.locator('#scrim [data-no]').click();await g.waitForFunction(()=>CL().consent.gear&&!SHEET);await open();is(await asked(),false,'asked again after a no');
    });
    await t('the switch in Access and privacy: on says yes to the account, off asks first and takes it back',async()=>{
      const sw=g.locator('#view .swrow[onclick^="consentGearS"]'), said=()=>g.evaluate(()=>CL().consent.gear.granted);
      await g.evaluate(()=>{NAV=[];go('access')});await g.waitForTimeout(500);is(await sw.getAttribute('aria-checked'),'false');
      await sw.click();await g.waitForFunction(()=>CL().consent.gear.granted);await g.evaluate(()=>{NAV=[];go('access')});await g.waitForTimeout(500);is(await sw.getAttribute('aria-checked'),'true');
      await sw.click();await g.waitForTimeout(400);is(await said(),true,'off without asking');await g.locator('#scrim button',{hasText:'Прибрати з акаунта'}).click();await g.waitForFunction(()=>CL().consent.gear.granted===false);
    });
  }finally{ok(!Q.errors.length,Q.errors.join());await Q.close()}

  /* «ніколи не йде до ШІ, його не бачать тренер і друзі, конектор Claude його не читає» (Ivan's yes, 24 Dec): held from the
     other side too. Only these files may know of the gear at all, so a new reader anywhere is a red test, not a missed line. */
  await t('no other file reads the gear or the name a file gives it: not an AI, a coach, a friend, a card, the research or the server',()=>{
    const R=path.join(__dirname,'..'), may=['public/js/core/gear-keep.js','public/js/core/store.js','public/js/core/private.js','public/js/domain/gear.js','public/js/data/sync.js','public/js/data/consent.js',
      'public/js/ui/screen-gear.js','public/js/ui/screen-consent.js','public/js/ui/screen-access.js','public/js/ui/screen-act.js','public/js/ui/screen-sport.js','public/js/ui/screen-train.js','public/js/ui/nav.js','public/js/app.js',
      'public/js/data/wipe.js',         // erase by choice: counts the things and takes them out
      'public/js/ui/screen-links.js',   // tells the owner what a thing loses before a service's workouts go
      'worker/links.js'];               // only takes out the choices made on those workouts
    const own=[...fs.readFileSync(path.join(R,'public/js/domain/gear.js'),'utf8').matchAll(/^(?:const|function) (gear\w+)/gm)].map(m=>m[1]).concat('gearN','gearJoin','gearAny');ok(own.length>40,'the names were not read');
    const L=[];['public/js','worker'].forEach(function w(d){fs.readdirSync(path.join(R,d),{withFileTypes:true}).forEach(e=>{const f=d+'/'+e.name;if(e.isDirectory()){if(!/vendor|strings/.test(e.name))w(f)}else if(f.endsWith('.js'))L.push(f)})});
    ok(L.length>200,'only '+L.length+' files');const re=new RegExp('\\b('+own.join('|')+')\\b|\\bST\\.gear\\b|\\b(s|st|state|o|S)\\.gear\\b|\\[\'gear\'\\]');
    is(L.filter(f=>may.indexOf(f)<0&&re.test(fs.readFileSync(path.join(R,f),'utf8'))),[]);
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
