/* OVERHUMAN — my gyms as a person uses them (ui/screen-gyms.js), and where the warm-up advice is read
   (ui/screen-train.js wadvRow, wadvLineHtml). In the running app, with a real position and a real reload.
     node test/gyms-ui.test.js */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const {GY_OFF}=require('./sweep.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
(async()=>{
  await t('the 21 pictures offered are the files there, in two sizes, each says it is generated, and none of the old photos is left',()=>{
    const D=path.join(__dirname,'..','public/img/places'), F=fs.readdirSync(D).sort();
    const src=fs.readFileSync(path.join(__dirname,'..','public/js/domain/gyms.js'),'utf8'), P=JSON.parse(src.match(/const GYM_PICS=(\[.*?\])/)[1].replace(/'/g,'"'));
    is(P.length,21);is(F,[].concat(...P.map(x=>[x+'.webp',x+'-s.webp'])).sort());is(fs.existsSync(path.join(__dirname,'..','public/img/gyms')),false);
    F.forEach(f=>{const b=fs.readFileSync(path.join(D,f));if(!b.includes('trainedAlgorithmicMedia'))throw new Error(f+' does not say what it is');if(b.length>(/-s\./.test(f)?50000:125000))throw new Error(f+' is '+b.length)});
  });
  const P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,permissions:['geolocation'],geolocation:{latitude:59.913868,longitude:10.752245,accuracy:10}}});
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), wait=ms=>p.waitForTimeout(ms), cur=()=>ev(()=>NAV.length?NAV[NAV.length-1].screen:'');
  const home=()=>ev(()=>{closeSheet();NAV=[];TAB='train';render()});
  const reset=async()=>{await ev(o=>{closeSheet();ST.draft=null;(0,eval)(o);save()},GY_OFF);await home()};
  try{
    await reset();
    /* ---------- the way in ---------- */
    await t('one gym nobody set up: the day card names it «Мій зал», gives no reason, and its choice leads to «Мої зали»',async()=>{
      is(await ev(()=>[document.querySelector('.gy-at b').textContent,document.querySelector('.gy-hit').getAttribute('aria-label')]),['Мій зал','Зал: Мій зал. Обрати інший']);
      await p.click('.gy-hit');await wait(300);is(await ev(()=>document.querySelectorAll('#scrim .gy-opt').length),1);
      await p.click('#gy_edit');await wait(250);is(await cur(),'gymSet');is(await ev(()=>gyTop().params.id),'main');
      await home();await p.click('.gy-hit');await wait(300);await p.click('#scrim .btn.ghost');await wait(250);is(await cur(),'gyms');
    });
    const id=await ev(()=>{const h=gymAdd('Дім','');gymSet(h,{pic:'armchair'});gymSet('main',{name:'Зал біля роботи'});render();return h});
    await t('several gyms: the top of the card opens the choice, a tap on another closes it at once and the card says it is my choice',async()=>{
      await home();await p.click('.gy-hit');await wait(300);
      is(await ev(()=>[document.querySelector('#scrim h3').textContent,[...document.querySelectorAll('.gy-opt')].map(x=>[x.querySelector('.k-label').textContent,x.getAttribute('aria-pressed')])]),['Де тренуєшся?',[['Зал біля роботи','true'],['Дім','false']]]);
      await p.click('.gy-opt[aria-pressed="false"]');await wait(300);
      is(await ev(()=>[!!SHEET,document.querySelector('.gy-at b').textContent,document.querySelector('.gy-hit').getAttribute('aria-label')]),[false,'Дім','Зал: Дім. Обрано тобою. Обрати інший']);
    });
    await t('the start asks nothing, and the workout is in the gym of the card',async()=>{
      await ev(()=>{ST.settings.warmCool=false;const m=ST.mesos.find(x=>x.active);startDay(m.id,weekRecDay(m,mesoWeek(m)).day,mesoWeek(m))});await wait(300);
      is(await ev(()=>[!!SHEET,!!ST.draft,ST.draft&&ST.draft.gym]),[false,true,id]);
      await reset();
    });
    await t('«Мої зали» from the choice: Back opens the choice again; from More it opens More',async()=>{
      await ev(()=>{gymSet(gymAdd('Дім',''),{pic:'armchair'});render();gyPickSheet()});
      await p.click('#scrim .btn.ghost');await wait(200);is(await cur(),'gyms');
      await ev(()=>navBack());await wait(200);is(await ev(()=>!!document.querySelector('#scrim .gy-opts')),true);
      await ev(()=>{closeSheet();TAB='me';NAV=[];render()});await p.click('.metile[onclick*=gyms]');await wait(200);is(await cur(),'gyms');
      await ev(()=>navBack());await wait(200);is(await ev(()=>!NAV.length&&!!document.querySelector('.metiles')),true);
      await home();
    });

    /* ---------- the cards and the settings ---------- */
    await t('swiped to the second card, «Тренуватися тут» takes that one and goes to Sport',async()=>{
      await ev(()=>go('gyms'));await wait(200);
      await ev(()=>{const c=document.getElementById('gycar');c.scrollLeft=c.firstElementChild.offsetWidth});await wait(400);
      is(await ev(()=>[...document.querySelectorAll('#gydots b')].map(b=>b.className)),['','on','']);
      await p.click('#gygo');await wait(300);
      is(await ev(()=>[TAB,NAV.length,document.querySelector('.gy-at b').textContent]),['train',0,'Дім']);
    });
    await t('back from a card\'s settings the same card is in the middle',async()=>{
      await ev(()=>go('gyms'));await wait(200);await ev(()=>{const c=document.getElementById('gycar');c.scrollLeft=0});await wait(300);
      await p.click('.gy-door[aria-label]');await wait(250);is(await cur(),'gymSet');await ev(()=>navBack());await wait(250);
      is(await ev(()=>document.querySelector('#gydots b').className),'on');
    });
    await t('a new gym is typed on a screen, and what was typed survives the app being stopped',async()=>{
      await home();await ev(()=>{go('gyms');gyNew()});await wait(200);
      await p.fill('#gy_n','Зал у готелі');await wait(200);
      await ev(()=>{window.dispatchEvent(new Event('pagehide'));NAV=[];render();go('gymName',{id:''})});await wait(250);
      is(await p.inputValue('#gy_n'),'Зал у готелі');
      await p.click('[data-save]');await wait(250);
      is(await ev(()=>[NAV.map(n=>n.screen),gymIds().map(i=>gymFace(i).name)]),[['gymSet'],['','Дім','Зал у готелі']]);
    });
    await t('a gym that kept one of the old photos shows a scene of the same place',async()=>{
      is(await ev(()=>{const w=['eu-iron','eu-club','eu-power','eu-cardio','eu-boxing','eu-gymn','eu-tramp','eu-flat','eu-garage','big','sky','basement','cross','office','hotel','home','garage'], k=JSON.stringify(ST.profile.gyms);gymSet('main',{});
        const o=w.map(x=>{ST.profile.gyms.main.pic=x;return GYM_PICS.indexOf(GYM_PIC_WAS[x])>=0&&gymFace('main').pic===GYM_PIC_WAS[x]});ST.profile.gyms=JSON.parse(k);return o.every(Boolean)}),true);
    });
    await t('any of the pictures is picked with a tap, the gym renamed and its place written: all of it on the stage, the place not in the state',async()=>{
      const g=await ev(()=>NAV[NAV.length-1].params.id);
      await p.click('.gy-pic1');await wait(200);is([await cur(),await ev(()=>document.querySelectorAll('.gy-ours').length)],['gymPic',21]);
      await p.click('.gy-ours[aria-label="Болдеринг"]');await wait(200);is(await cur(),'gymSet');
      await p.click('.gy-set .k-row');await wait(200);await p.fill('#gy_n','Скеля');await p.fill('#gy_a','Набережна, 3');await p.click('[data-save]');await wait(250);
      await ev(g=>{NAV=[];go('gyms',{at:g})},g);await wait(300);
      is(await ev(()=>[document.querySelector('#gynow h2').textContent,document.querySelector('#gynow .gy-spot').textContent,document.querySelectorAll('#gycar .gy-sc')[2].getAttribute('src')]),['Скеля','Набережна, 3','/img/places/boulder.webp']);
      is(await ev(g=>[JSON.stringify(ST).includes('Набережна'),gymAddr(g),gymSpots()],g),[false,'Набережна, 3',{}]);
      await ev(g=>{gymSet(g,{name:'Зал у готелі'});gymAddrSet(g,'');NAV=[];go('gyms');go('gymSet',{id:g})},g);await wait(200);is(await ev(()=>localStorage.getItem('overhuman.gymplaces.v1')),null);
    });
    await t('linked to this place: kept on the phone to four decimals, not in the state; off removes it',async()=>{
      const g=await ev(()=>NAV[NAV.length-1].params.id);
      await p.click('#gylink .swrow');await p.waitForFunction(()=>document.querySelector('#gylink .swrow').getAttribute('aria-checked')==='true');
      is(await ev(g=>[gymSpots()[g],JSON.stringify(ST).includes('59.91'),localStorage.getItem('overhuman.gymplaces.v1').includes('59.9139')],g),[{lat:59.9139,lon:10.7522},false,true]);
      await ev(()=>{GYM_HERE='';GY_LOOKT=0;ST.profile.gymCur={id:'main',by:'',at:1};NAV=[];TAB='train';render()});
      await p.waitForFunction(()=>/Ти тут/.test((document.querySelector('.gy-hit')||document.body).getAttribute('aria-label')||''));
      is(await ev(()=>document.querySelector('.gy-at b').textContent),'Зал у готелі','the gym of this place is first by itself');
      await ev(g=>go('gymSet',{id:g}),g);await wait(200);await p.click('#gylink .swrow');await wait(200);
      is(await ev(()=>[gymSpots(),localStorage.getItem('overhuman.gymplaces.v1'),GYM_HERE]),[{},null,'']);
    });
    await t('the day card does not read the position when no gym is linked',async()=>{
      is(await ev(async()=>{let n=0;const o=navigator.geolocation.getCurrentPosition;navigator.geolocation.getCurrentPosition=function(){n++};GY_LOOKT=0;NAV=[];render();await new Promise(r=>setTimeout(r,300));navigator.geolocation.getCurrentPosition=o;return n}),0);
    });
    await t('an own photo stays on the phone: in the store, on the card, not in the state; ours comes back when it is deleted',async()=>{
      const r=await ev(async()=>{const c=document.createElement('canvas');c.width=1200;c.height=900;c.getContext('2d').fillRect(0,0,1200,900);
        const f=await new Promise(r=>c.toBlob(r,'image/jpeg'));NAV=[];go('gyms');go('gymPic',{id:'main'});await gyOwnKeep('main',f);await new Promise(r=>setTimeout(r,300));
        const b=await photoGet('gym-main');const g=gymFace('main');return[!!b,g.own,NAV[NAV.length-1].screen,Object.keys(ST.profile.gyms.main).sort()]});
      is(r,[true,true,'gyms',['at','has','id','made','pic']]);
      await ev(()=>{gyOwnDel('main')});await wait(200);await ev(()=>{const b=[...document.querySelectorAll('#scrim button')].find(x=>x.textContent.trim()==='Видалити');b.click()});await wait(300);
      is(await ev(async()=>[!!(await photoGet('gym-main')),gymFace('main').own,gymFace('main').has]),[false,false,false]);
    });
    await t('a gym is deleted only after the question, and the list is without it',async()=>{
      await ev(()=>{closeSheet();NAV=[];go('gyms');go('gymSet',{id:gymIds()[2]})});await wait(200);await ev(()=>gymAddrSet(NAV[NAV.length-1].params.id,'Адреса'));await p.click('.gy-del');await wait(250);
      is(await ev(()=>gymIds().length),3,'gone before the answer');
      await ev(()=>{[...document.querySelectorAll('#scrim button')].find(x=>x.textContent.trim()==='Видалити').click()});await wait(300);
      is([await ev(()=>gymIds().length),await cur(),await ev(()=>localStorage.getItem('overhuman.gymplaces.v1'))],[2,'gyms',null]);
    });
    await t('the only gym has no «Видалити зал»',async()=>{await reset();await ev(()=>go('gymSet',{id:'main'}));is(await ev(()=>document.querySelectorAll('.gy-del').length),0)});

    /* ---------- what is missing ---------- */
    await t('2 leg machines marked missing: the tile, its strip and the settings row count them; Back keeps the place',async()=>{
      await reset();await ev(()=>{go('gymSet',{id:'main'});go('gymMiss',{id:'main'})});await wait(200);
      const y=await ev(()=>{window.scrollTo(0,300);return Math.round(window.scrollY)});await wait(100);
      await ev(()=>[...document.querySelectorAll('.gy-tile')].find(x=>/Тренажери для ніг/.test(x.textContent)).click());await wait(250);
      await p.click('.gy-it:nth-child(1)');await p.click('.gy-it:nth-child(2)');await wait(150);
      is(await ev(()=>[document.querySelector('.swsub').textContent,[...document.querySelectorAll('.gy-it.no span:not(.stpic)')].map(x=>x.textContent)]),['Немає 2 із 12',['Жим ногами','Гак-машина']]);
      await p.click('.gy-go');await wait(300);
      is(await ev(()=>{const x=[...document.querySelectorAll('.gy-tile')].find(x=>/Тренажери для ніг/.test(x.textContent));return[x.getAttribute('aria-label'),x.querySelectorAll('s').length,x.querySelectorAll('s.x').length,document.querySelector('.gy-go').textContent,Math.round(window.scrollY)]}),['Тренажери для ніг: немає 2 із 12',12,2,'Готово · немає 2',y]);
      await p.click('.gy-go');await wait(250);
      is(await ev(()=>[...document.querySelectorAll('.gy-set .k-value')].map(x=>x.textContent)),['Немає 2']);
    });
    await t('a whole category off and on again keeps what was marked in it one by one',async()=>{
      await ev(()=>go('gymCat',{id:'main',cat:'legs'}));await wait(150);
      await p.click('.gy-link .swrow');await wait(150);is(await ev(()=>document.querySelectorAll('.gy-it.no').length),12);
      await p.click('.gy-link .swrow');await wait(150);is(await ev(()=>document.querySelectorAll('.gy-it.no').length),2);
    });
    /* Ivan's recording, 22 Dec: «Лагає, стрибає, дьоргається. Не смуз» */
    await t('a tap in the list keeps every picture and the place on the page; the tile under the finger does not shrink',async()=>{
      await reset();await ev(()=>go('gymCat',{id:'main',cat:'legs'}));await wait(200);
      is(await ev(()=>{scrollTo(0,260);const im=[...document.querySelectorAll('.gy-it img')],y=scrollY;
        document.querySelectorAll('.gy-it')[5].click();const b=[...document.querySelectorAll('.gy-it img')];
        return[y>200,scrollY===y,b.length===im.length&&b.every((x,i)=>x===im[i]),document.querySelectorAll('.gy-it.no').length,document.querySelectorAll('.gy-it')[5].getAttribute('aria-pressed')]}),[true,true,true,1,'true']);
      const box=await ev(()=>{scrollTo(0,0);const r=document.querySelector('.gy-it').getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2,r.width]});
      await p.mouse.move(box[0],box[1]);await p.mouse.down();await wait(200);
      const w=await ev(()=>document.querySelector('.gy-it').getBoundingClientRect().width);await p.mouse.up();is(w,box[2]);
    });
    await t('the marks and the equipment group rows agree',async()=>{
      await reset();await ev(()=>gymMark('main',GYM_CLASS.barbell,true));
      const pills=()=>ev(()=>{NAV=[];go('gymMiss',{id:'main'});return[...document.querySelectorAll('.gp.off .k-label')].map(x=>x.textContent)});
      is(await pills(),['Штанга']);
      await ev(()=>gymEq('barbell','main'));is(await pills(),[]);is(await ev(()=>gymMissing(gymState('main'))),[]);await home();
    });
    await t('a gym, its marks and its name are there after a real reload',async()=>{
      await ev(()=>{const g=gymAdd('Готель','Лише гантелі');gymMark(g,['rack'],true)});await wait(300);
      await p.reload();await p.waitForFunction(()=>typeof gymIds==='function'&&typeof ST!=='undefined'&&!!document.querySelector('#view').children.length);
      is(await ev(()=>gymIds().slice(1).map(i=>[gymFace(i).name,gymFace(i).desc,gymMissing(gymState(i))])),[['Готель','Лише гантелі',['rack']]]);
    });

    /* ---------- the day card ---------- */
    /* The model by hand, for a scale of 1: 8 min, 6 a set of a compound and 3 of an isolation, 1 for each of the two warm-up
       sets before the first compound of a muscle. Bench 3, row 3, curl 2: 8+18+18+6+2+2=54, to five minutes 55. */
    const day=(names,sets,min)=>ev(async([names,sets])=>{const m=ST.mesos.find(x=>x.active), keep=m.days, k0=ST.sessions, p0=window.plannedSets;ST.sessions=[];
      m.days=[{name:'Push',slots:names.map((n,i)=>({exId:allEx().find(e=>e.name===n).id,sets:sets[i]}))}];window.plannedSets=(m,d,s)=>sets[s];
      render();const r=[...document.querySelectorAll('.dc-fig div')].map(x=>x.textContent);
      m.days=keep;ST.sessions=k0;window.plannedSets=p0;render();return r},[names,sets]);
    await t('three figures: 3 exercises, 8 sets, 55 minutes worked out by hand',async()=>{
      is(await day(['Bench Press','Barbell Row','Barbell Curl'],[3,3,2]),['3 вправи','8 сетів','55 хвилин']);
    });
    await t('no sets to count the minutes from: two figures, not a zero of minutes',async()=>{is(await day(['Bench Press'],[0]),['1 вправа','0 сетів'])});
    await t('long names stay inside the card on an iPhone SE, three-digit minutes too, and nothing written reaches the figure',async()=>{
      await p.setViewportSize({width:320,height:568});await P.settled();      // the page is still growing back from under the last sheet
      const r=await ev(()=>{const m=ST.mesos.find(x=>x.active), keep=m.days, tr0=window.timeRange;window.timeRange=()=>'185';gymSet('main',{name:'Спортивний комплекс біля центрального вокзалу'});
        m.days=[0,1,2,3,4,5,6].map(()=>Object.assign({},keep[0],{name:'Верх тіла важкий із акцентом на плечі та спину'}));render();
        const c=document.querySelector('.hero.dc').getBoundingClientRect();
        const out=[...document.querySelectorAll('.hero.dc .dc-name,.hero.dc .gy-at,.hero.dc .gy-at b,.hero.dc .dc-fig div,.hero.dc .dy-c,.hero.dc .btn')].filter(x=>{const b=x.getBoundingClientRect();return b.left<c.left+19||b.right>c.right-19||b.width<1||(!x.matches('.dc-name,.gy-at b')&&x.scrollWidth>x.clientWidth+1)}).map(x=>x.className||x.tagName);
        const n=document.querySelector('.dc-name').getBoundingClientRect(),g=document.querySelector('.gy-at').getBoundingClientRect(),f=document.querySelector('.dc-fig').getBoundingClientRect();
        const o=[out,n.bottom<=g.top+.5,g.bottom<=f.top+.5,Math.round(g.height),/185 хвилин/.test(document.querySelector('.dc-fig').textContent)];m.days=keep;window.timeRange=tr0;render();return o});
      is(r,[[],true,true,44,true]);await p.setViewportSize({width:390,height:844});await reset();
    });
    await t('a day of the plan still empty has the same top with its gym, its own words and both buttons, and no figures',async()=>{
      is(await ev(()=>{const m=ST.mesos.find(x=>x.active), keep=m.days,k0=ST.sessions;ST.sessions=[];m.days=[{name:'Новий день',slots:[]}];render();const c=document.querySelector('.hero');
        const o=[c.querySelector('.dc-name').textContent,c.querySelector('.gy-at b').textContent,/ще порожній/.test(c.textContent),[...c.querySelectorAll('.btn')].map(b=>b.textContent),!!c.querySelector('.dc-fig')];m.days=keep;ST.sessions=k0;render();return o}),
        ['Новий день','Мій зал',true,['Почати й додавати по ходу','Заповнити зараз'],false]);
    });
    /* ---------- the warm-up is read inside the workout ----------
       Ivan, 22 Dec: «розминка переноситься всередині тренування, не треба вона тут». */
    const warm=async(choice,own)=>{await reset();return ev(async([choice,own])=>{
      if(choice===null)delete ST.settings.warmCool;else ST.settings.warmCool=choice;
      const m=ST.mesos.find(x=>x.active), w=mesoWeek(m), i=weekRecDay(m,w).day, day=m.days[i], keep=day.slots;
      if(own)day.slots=[Object.assign({},keep[0],{exId:own})].concat(keep);
      const want=warmupAdvice(day).lines.length;
      render();const card=!!document.querySelector('.hero #wadvrow');
      beginDay(m,i,w);openLog();closeSheet();NAV=[{screen:'log',params:{}}];render();
      const b=document.querySelector('.extarget button.wadvline');const row=document.querySelector('.log #wadvrow .k-row,#view #wadvrow .k-row');let n=0;if(b||row){(b||row).click();n=document.querySelectorAll('#scrim .wadv p').length;closeSheet()}
      let after=null;if(row){
        const e=ST.draft.entries[0].sets[0];if(!(+e.w))e.w=20;if(!(+e.reps))e.reps=8;render();
        const at=()=>document.querySelector('#view button.ck[onclick="doneSet(0,0)"]').getBoundingClientRect().top+scrollY, y=at(), has=()=>!!document.querySelector('#wadvrow');
        document.querySelector('#view button.ck[onclick="doneSet(0,0)"]').click();await new Promise(r=>setTimeout(r,400));
        after=[ST.draft.entries[0].sets[0].done===true,Math.round(at()-y),has()];
        NAV=[];render();NAV=[{screen:'log',params:{}}];render();after.push(has())}
      if(row){skipRest();clearTimeout(TOASTT);const i=document.getElementById('island');if(i)i.remove()}
      day.slots=keep;ST.draft=null;delete ST.settings.warmCool;save();NAV=[];render();
      return{card,inside:n,want,row:!!row,after};
    },[choice,own])};
    const inside=(r,m)=>{if(r.want<3)throw new Error('only '+r.want+' lines to read');is([r.card,r.inside],[false,r.want],m)};
    await t('warm-up blocks on: the advice is not on the day card, all its lines open from the block in the workout',async()=>inside(await warm(true,'')));
    await t('the plan starts with its own warm-up, a treadmill too: the same, whatever was answered about the blocks',async()=>{
      inside(await warm(false,'s_warm_up'),'its Warm Up');
      const tr=await ev(()=>allEx().find(e=>!exCountsVolume(e)&&/Treadmill/.test(e.id+e.name+e.en)).id);inside(await warm(false,tr),'a treadmill');
    });
    await t('blocks refused and the plan has none: nothing on the day card, the row opens the workout, the first tick moves no set from under the finger, and it is gone when the workout is opened again',async()=>{const r=await warm(false,'');inside(r);is([r.row,r.after],[true,[true,0,true,false]])});
    await t('never asked about the blocks and the plan has none: the same',async()=>{const r=await warm(null,'');inside(r);is([r.row,r.after],[true,[true,0,true,false]])});
    await t('«Мої зали» on phones with a notch and a home indicator: Equipment and Settings are whole, above the button, and take the tap; no scroll needed to train, machines below',async()=>{
      const c=await P.page.context().newCDPSession(P.page), was=P.page.viewportSize(), got=[];
      try{
        for(const [w,h,top,bottom] of [[390,844,47,34],[402,874,62,34],[430,932,59,34]]){
          await P.page.setViewportSize({width:w,height:h});
          await c.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,topMax:top,bottom,bottomMax:bottom,left:0,right:0}});
          await ev(()=>{go('gyms',{});scrollTo(0,0)});await P.page.waitForTimeout(400);
          got.push(await ev(()=>{const on=e=>{const b=e.getBoundingClientRect();return[.1,.5,.9].every(y=>e.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height*y)))};
            const d=[...document.querySelectorAll('.gy-door')], g=document.getElementById('gygo'), m=document.createElement('div');m.style.paddingBottom='env(safe-area-inset-bottom)';document.body.appendChild(m);const inset=parseFloat(getComputedStyle(m).paddingBottom);m.remove();
            return{inset:inset>30&&g.getBoundingClientRect().bottom<=innerHeight-inset,doors:d.map(on),go:on(g),apart:g.getBoundingClientRect().top-d[1].getBoundingClientRect().bottom>=8,below:document.querySelector('.gy-kit').getBoundingClientRect().top>g.getBoundingClientRect().bottom}}));
        }
      }finally{await c.send('Emulation.setSafeAreaInsetsOverride',{insets:{}});await P.page.setViewportSize(was)}
      is(got,got.map(()=>({inset:true,doors:[true,true],go:true,apart:true,below:true})));
    });
    await t('no error on the page',()=>is(P.errors,[]));
  }finally{await P.close()}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
