/* OVERHUMAN — "My programs", the screen Ivan approved on 24 Dec

   His words: «зали повинні бути фільтрами… папки це зовсім інше», «лише свайп з права наліво повинен видаляти з
   підтвердженням», «затиск елемента і перетягнення це замінити місцями або перетягнення в папку», «можна додавати
   всі» (the folder pictures).

   Through the running app (test/probe.js) with a real finger (touch events), on the shared lifter fixture: its block
   (on, week 4 of 5) and four library programmes A B C D; two gyms, "My gym" (main) and "Home"; folders One, Two, Three.
   Written down by hand before the first run:
     PICTURES  71 files, one per id and none spare, each says inside that it is AI-generated; nothing is fetched at
               install; an unknown id shows the plain folder; the chooser has 31 + 17 (the 23 things are for programmes), one marked, each named; a pick
               holds after a reload.
     FILTER    one row of chips only with two gyms. A and C are for Home, the block and B for My gym, D for none.
               C stands in Two. "Home": folder Two alone, saying 1 program, A in the list, no "Now" card. A gym deleted
               since shows all again. D shows under "All" only and names no gym.
     FOLDER    a tap opens it below, the tiles stay; a second tap shuts it.
     FINGER    hold and drag: A onto Two → in Two; in the open folder up to "No folder" → out; a row between two others
               → there; tile One past Two → Two, One, Three; a swipe on the tiles only scrolls them. Right to left on a
               row: one red action; it asks; Cancel leaves all, Delete takes one. Down or up without a hold: nothing.
     ADDING    (Ivan, 24 Dec: «в кінці цього списку, просто плитка з плюсиком»; «це повинен бути свайп даун») the last
               tile is "New folder", there with no folders too, no place to drop on and not a folder to move; "+" opens
               one sheet of five; pulled down with a finger it closes, as do the folder's menu and the delete question;
               a tap outside too. With folder Two open a blank program made from "+" lands in Two; one half built is
               offered first and nothing of it is lost. The form of a new folder has its picture.
     SEVERAL   two ticked: moved together; deleted after one question; the block that is on is untouched.
     SEARCH    by programme, folder and day; a folder found opens on the list.
     LONG      40 programmes, 15 folders: drawn and a filter tapped in under a second each.

     node test/plans-screen.test.js                                          */
const fs=require('fs'),path=require('path');
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
const ok=(c,what)=>is(!!c,true,what);

const SEED=`(function(){const mk=(t,n,w)=>{const m=programMeso(t,null,w);m.active=false;m.name=n;ST.mesos.push(m);return m};
  const on=ST.mesos.find(m=>m.active),[A,B,C,D]=[mk('fb3','Alpha',3),mk('ul4','Beta',4),mk('fb3','Gamma',3),mk('bro5','Delta',5)];
  const home=gymAdd('Home');['One','Two','Three'].forEach(n=>planFolderAdd(n));
  planGymSet(on,'main');planGymSet(B,'main');planGymSet(A,home);planGymSet(C,home);planMove(C,planFolders()[1].id);
  save();window.PT={A:A.id,B:B.id,C:C.id,D:D.id,on:on.id,home:home}})()`;
const PLANS="TAB='train';NAV=[{screen:'plans',params:{}}]";

(async()=>{
  /* PICTURES, on disk */
  const src=fs.readFileSync(path.join(__dirname,'../public/js/domain/plan-folders.js'),'utf8');
  const list=n=>eval(new RegExp('const '+n+'=(\\[[^\\]]*\\])').exec(src)[1]);
  const F=list('PLAN_PICS'), C=list('PLAN_PICS_CALM'), I=list('PLAN_PICS_ICON'), dir=path.join(__dirname,'../public/img/plans');
  is([F.length,C.length,I.length,F[0]],[31,17,23,'f-plain'],'31 folders, 17 serious ones and 23 things on their own, the plain folder first');
  is(fs.readdirSync(dir).sort(),F.concat(C,I).map(x=>x+'.webp').sort(),'one file per picture, none spare');
  is(fs.readdirSync(dir).filter(f=>!fs.readFileSync(path.join(dir,f)).includes('trainedAlgorithmicMedia')),[],'each file says inside that it is AI-generated');
  const sw=fs.readFileSync(path.join(__dirname,'../public/sw.js'),'utf8');
  is((sw.match(/img\/plans/g)||[]).length,1,'the service worker names them once, where a picture is kept after it was seen — not at install');

  const a=await boot({lang:'en',seed:'lifter',state:SEED,page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}});
  if(!a){console.log('SKIP: playwright is not installed here');process.exit(1)}
  const p=a.page, v=e=>a.value(e), wait=ms=>p.waitForTimeout(ms), cdp=await p.context().newCDPSession(p);
  const P=await v('PT'), fol=await v("planFolders().map(f=>f.id)");
  const open=async f=>{await v("(viewSet('plans.gym',''),closeSheet(),window.scrollTo(0,0),1)");await a.screen("TAB='train';NAV=[{screen:'plans',params:{open:'"+(f||'')+"'}}]",'#plgroups');await wait(250)};
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  const at=async(sel,fx,fy)=>{const b=await (await p.$(sel)).boundingBox();must(b,'nothing at '+sel);return[b.x+b.width*(fx==null?.5:fx),b.y+b.height*(fy==null?.5:fy)]};
  /* a finger: down, held for `hold` ms, moved in steps, kept for `rest` ms, `see` read, up */
  const finger=async(from,to,o)=>{o=o||{};
    await touch('touchStart',...from);await wait(o.hold==null?460:o.hold);
    for(let i=1;i<=10;i++){await touch('touchMove',from[0]+(to[0]-from[0])*i/10,from[1]+(to[1]-from[1])*i/10);await wait(16)}
    await wait(o.rest||60);const seen=o.see?await v(o.see):null;
    await touch('touchEnd');await wait(480);return seen};
  const row=id=>'.plgroup .plrow[data-plan="'+id+'"]', tile=i=>'#plfolders .plft[data-folder="'+fol[i]+'"]';
  const inF=i=>"planGroups().find(g=>g.folder&&g.folder.id==='"+fol[i]+"').plans.map(m=>m.name)";
  const names=s=>"[...document.querySelectorAll('"+s+"')].map(e=>e.textContent)";

  /* PICTURES, on screen */
  await open();
  is(await v("planPicSrc('nonsense')+planPicSrc('')"),'/img/plans/f-plain.webp/img/plans/f-plain.webp','an unknown picture shows the plain folder');
  await v("(go('planPic',{id:'"+fol[0]+"'}),1)");await wait(250);
  is(await v("(function(){const b=[...document.querySelectorAll('#plpics .plpic')];return[b.length,b.filter(x=>x.getAttribute('aria-pressed')==='true').map(x=>x.dataset.pic),b.every(x=>x.getAttribute('aria-label')),b.every(x=>x.querySelector('img').loading==='lazy'),new Set(b.map(x=>x.getAttribute('aria-label'))).size>40]})()"),
    [48,['f-plain'],true,true,true],'the chooser: 48, folders only (Ivan, 27 Dec), the plain one marked, each with a name, loaded as they come into view');
  await a.tap('[data-pic="f-ghost"]');await wait(300);
  is(await v("[NAV[NAV.length-1].screen,document.querySelector('"+tile(0)+" img').getAttribute('src')]"),['plans','/img/plans/f-ghost.webp'],'a tap keeps it: the tile wears the ghost');
  await p.reload({waitUntil:'load'});await wait(700);await v("(window.PT="+JSON.stringify(P)+",1)");
  is(await v("planFolders().map(f=>f.pic)"),['f-ghost','',''],'and still does after a reload');

  /* FILTER */
  await open();
  is(await v(names('#plfilt .k-chip')),['All','My gym','Home'],'two gyms: a row of chips');
  is(await v("document.querySelector('.plnow .plrow').dataset.plan"),P.on,'the programme that is on stands above');
  /* Ivan, 25 Dec: its weeks are pieces of a strip. Counted here from the programme itself: a piece a week, those behind full, those ahead empty. */
  is(await v("(()=>{const m=ST.mesos.find(x=>x.active),w=mesoWeek(m),b=[...document.querySelectorAll('.plnow .plwks b')].map(e=>e.style.width);return [b.length===totalWeeks(m),b.slice(0,w-1).every(x=>x==='100%'),b.slice(w).every(x=>x==='0%'),b.length>1]})()"),[true,true,true,true],'its weeks are a strip: a piece for each, full up to the week it is in');
  is(await v("(()=>{const r=document.querySelector('.plnow .plwks').getBoundingClientRect(),p=document.querySelector('.plplay'),q=p&&p.getBoundingClientRect(),at=(x,y)=>document.elementFromPoint(x,y);return [!!at(r.left+20,r.top+3).closest('.plnowb'),!p||at(q.left+q.width/2,q.top+q.height/2).closest('.plplay')===p]})()"),[true,true],'the strip opens the programme like the rest of the card, and Start stays its own button');
  is(await v("[...document.querySelectorAll('#plloose .plrow')].map(r=>r.dataset.plan).sort()"),[P.A,P.B,P.D].sort(),'and is not repeated in the list');
  is(await v("/My gym|Home/.test(document.querySelector('"+row(P.D)+"').textContent)"),false,'a programme with no gym names none');
  await a.tap('#plfilt [data-gym="'+P.home+'"]');await wait(200);
  const homeOnly="[document.querySelectorAll('.plnow').length,[...document.querySelectorAll('#plfolders .plft')].map(e=>[e.querySelector('b').textContent,e.querySelector('.n').textContent]),[...document.querySelectorAll('.plgroup .plrow')].map(r=>r.dataset.plan)]";
  is(await v(homeOnly),[0,[['Two','1 program']],[P.A]],'"Home": folder Two with its one, Alpha in the list, no "Now"');
  await p.reload({waitUntil:'load'});await wait(700);await v("(window.PT="+JSON.stringify(P)+",1)");
  await a.screen(PLANS,'#plgroups');
  is(await v(homeOnly),[0,[['Two','1 program']],[P.A]],'the same after a reload');
  await v("(viewSet('plans.gym','gone'),render(),1)");
  is(await v("[plansGym(),document.querySelectorAll('#plfolders .plft').length]"),['',3],'a gym deleted since: all of them again');

  /* FOLDER */
  await open();
  await a.tap(tile(1));await wait(250);
  is(await v("[document.querySelectorAll('#plfolders .plft').length,document.querySelector('"+tile(1)+"').getAttribute('aria-expanded'),[...document.querySelectorAll('.plfolder .plrow')].map(r=>r.dataset.plan),!!document.getElementById('plloose')]"),[3,'true',[P.C],true],'a tap opens the folder over the page, whose tiles and list stay under it (Vanshvab, 27 Dec)');
  is(await v("(function(){const c=document.querySelector('#plfo .plfo-card').getBoundingClientRect(),e=document.elementFromPoint(c.left+c.width/2,c.top+20),w=document.elementFromPoint(4,innerHeight/2);return[!!e.closest('.plfo-card'),w.classList.contains('plfo-veil'),getComputedStyle(document.querySelector('.plfo-veil')).backdropFilter.indexOf('blur')>=0]})()"),[true,true,true],'the folder is a card on top, and the rest of the page is a blurred veil');
  await a.page.mouse.click(4,300);await wait(450);
  is(await v("[!!document.querySelector('.plfolder'),!!document.getElementById('plloose'),plansOpenId()]"),[false,true,''],'a tap on the veil shuts it');
  await a.tap(tile(1));await wait(450);
  await v("(history.back(),1)");await wait(500);
  is(await v("[!!document.querySelector('.plfolder'),NAV.length?NAV[NAV.length-1].screen:'']"),[false,'plans'],'the browser\'s back shuts the folder and stays on the list');
  /* Vanshvab, 28 Dec: «коли я відкрив спорт і мої програми, ... папка показалася в відкритому стані по дефолту». */
  await a.tap(tile(1));await wait(450);
  await v("(go('planFolder',{id:'"+fol[1]+"'}),1)");await wait(400);
  await v("(back(),1)");await wait(500);
  is(await v("[!!document.querySelector('#plfo .plfolder'),plansOpenId()]"),[true,fol[1]],'back from a screen opened over the list: the folder is still open, where the person was');
  await v("(back(),1)");await wait(400);
  is(await v("[NAV.length,plansOpenId()]"),[0,''],'the list left with Back: the folder is shut with it');
  await v("(ST.settings.view=Object.assign({},ST.settings.view,{'plans.open':'"+fol[1]+"'}),NAV=[],TAB='health',render(),1)");await wait(200);
  await v("(TAB='train',go('plans'),1)");await wait(500);
  is(await v("[!!document.getElementById('plfo'),plansOpenId()]"),[false,''],'a folder left open the day before, or on another device (the old stored choice): "My programs" opens with every folder shut');

  /* The list stands low under the card of the programme that is on: scrolled up from under the tab bar first, as a person does. */
  const low=async()=>{await v("(scrollTo(0,300),1)");await wait(120)};
  /* FINGER */
  await open();await low();
  let seen=await finger(await at(row(P.A)),await at(tile(1)),{see:"[document.querySelector('"+tile(1)+"').classList.contains('pdinto'),getComputedStyle(document.querySelector('"+tile(1)+" .d')).display,!!document.querySelector('.plfly'),!!document.querySelector('.swdel')]"});
  is(seen,[true,'block',true,false],'held over a folder: it is outlined and says "Drop here", the card flies, and no red action opened');
  is(await v(inF(1)),['Gamma','Alpha'],'dropped there, Alpha is in Two, after what was there');
  is(await v("[!!document.querySelector('.plfly'),!!SHEET,document.querySelectorAll('.pdlift,.pdinto').length]"),[false,false,0],'and nothing of the drag is left on the screen');
  await open(fol[1]);await low();
  seen=await finger(await at(row(P.A)),[195,40],{see:"document.querySelector('.plout')&&document.querySelector('.plout').className"});
  is([seen,await v("planFolderOf(ST.mesos.find(m=>m.id==='"+P.A+"'))"),await v(inF(1))],['plout pdinto','',['Gamma']],'from the open folder up to "No folder": out of it');
  await open();await low();
  await v("(planSortSet('manual'),render(),1)");await wait(150);
  const order="[...document.querySelectorAll('#plloose .plrow')].map(r=>r.dataset.plan)", o0=await v(order);
  await finger(await at(row(o0[0])),await at(row(o0[2]),.5,.9));
  is(await v(order),[o0[1],o0[2],o0[0]],'the first row dropped under the last: it stands last');
  await finger(await at(tile(0)),await at(tile(1),.8));
  is(await v("planFolders().map(f=>f.name)"),['Two','One','Three'],'folder One dragged past Two takes its place');
  const x0=await v("document.getElementById('plfolders').scrollLeft");
  await finger(await at('#plfolders .plft:nth-child(2)'),[40,400],{hold:20});
  is([x0,await v("document.getElementById('plfolders').scrollLeft>40"),await v("planFolders().map(f=>f.name)")],[0,true,['Two','One','Three']],'a swipe on the folders scrolls them and moves none');
  await open();await low();
  await finger(await at(row(P.B)),[195,300],{hold:20});
  is([await v("!!SHEET"),await v("planFolderOf(ST.mesos.find(m=>m.id==='"+P.B+"'))")],[false,''],'a finger that moves at once drags nothing');
  /* right to left */
  await open();await low();
  const n0=await v("ST.mesos.length"), sw1=async()=>{const s=await at(row(P.B),.7);await finger(s,[s[0]-100,s[1]],{hold:20})};
  await sw1();
  is(await v("[document.querySelectorAll('.swdel').length,Math.abs(document.querySelector('.swdel').offsetHeight-document.querySelector('"+row(P.B)+"').offsetHeight)<=1,!!SHEET,ST.mesos.length]"),[1,true,false,n0],'right to left on a row: one red action as tall as the row, nothing deleted yet');
  await a.tap('.swdel');await wait(300);
  ok(/Beta/.test(await a.textOf('#scrim .sheet h3')),'it asks first, by name');
  await a.tap('#scrim .btn:not(.danger)');await wait(300);
  is(await v("ST.mesos.length"),n0,'Cancel leaves it');
  await sw1();await a.tap('.swdel');await wait(300);await a.tap('#scrim .btn.danger');await wait(350);
  is(await v("[ST.mesos.length,ST.mesos.some(m=>m.id==='"+P.B+"'),!!document.querySelector('"+row(P.B)+"')]"),[n0-1,false,false],'Delete takes that one and no other');

  /* ADDING */
  await open();await low();
  const last="(function(){const e=document.getElementById('plfolders').lastElementChild,f=document.querySelector('#plfolders .plft');return[e.id,e.textContent.trim(),e.offsetWidth===f.offsetWidth,Math.abs(e.offsetHeight-f.offsetHeight)<=1]})()";
  is(await v(last),['pltnew','New folder',true,true],'the last tile is a plus, "New folder", the size of a folder');
  await v("(document.getElementById('plfolders').scrollLeft=9999,1)");await wait(200);
  seen=await finger(await at(row(P.A)),await at('#pltnew'),{see:"[document.querySelectorAll('.pdinto').length,!!document.querySelector('.plfly')]"});
  is([seen,await v("planFolderOf(ST.mesos.find(m=>m.id==='"+P.A+"'))"),await v("planFolders().length"),await v("NAV[NAV.length-1].screen")],[[0,true],'',3,'plans'],'a programme held over it lights nothing and is filed nowhere');
  await a.tap('#pltnew');await wait(300);
  is(await v("[NAV[NAV.length-1].screen,document.querySelectorAll('#pf_pics .plpic').length]"),['planFolder',48],'a tap opens the form of a new folder, with the pictures');
  await p.fill('#pf_name','Four');await a.tap('#pf_pics [data-v="f-eyes"]');await a.tap('#pf_save');await wait(350);
  is(await v("planFolders().map(f=>[f.name,f.pic]).pop()"),['Four','f-eyes'],'made with its name and its picture');
  await v("(planFolderDelete(planFolders().pop().id),1)");
  /* the sheet and the pull */
  const pull=async()=>{const g=await at('#scrim .grabwrap');await finger(g,[g[0],g[1]+330],{hold:30});await wait(250);return v("[!!SHEET,!!document.querySelector('#scrim .sheet')]")};
  await open();await low();await a.tap('#plplus');await wait(400);
  is(await v("[...document.querySelectorAll('#plplusm button')].map(b=>b.id)"),['plready','plblank','plbring','plnewfolder','plempty'],'"+" opens one sheet: ready-made, blank, bring over, folder, empty workout');
  is(await pull(),[false,false],'pulled down with a finger it closes');
  /* Ivan, 25 Dec: the last workout and the next one on the card, and a workout with no plan under it. */
  is(await v(`(()=>{const m=ST.mesos.find(x=>x.active), l=ST.sessions.filter(s=>s.mesoId===m.id).map(s=>s.date).sort().pop(), b=[...document.querySelectorAll('.pltwo>span')], n=tscNext();
    return [b.length,b[b.length-1].querySelector('b').textContent===dayBare(n.day.name),l?b[0].lastChild.textContent===fmtDate(l,{weekday:'short',day:'numeric',month:'short'})||l===today():b.length===1]})()`),
    [await v("ST.sessions.some(s=>s.mesoId===ST.mesos.find(x=>x.active).id)?2:1"),true,true],'the card names the last workout with its day, and the one the play button starts');
  is(await v(`(()=>{const d=ST.draft, b=[...document.querySelectorAll('#plgroups .k-row')].find(x=>(x.getAttribute('onclick')||'').startsWith('planEmptyStart'));if(!b||d)return[!!b,!!d];b.click();const r=[!!ST.draft,(ST.draft.entries||[]).length];ST.draft=null;save();NAV=[{screen:'plans',params:{}}];TAB='train';render();return r})()`),[true,0],'Start empty workout starts one with no exercises in it');
  /* Ivan, 25 Dec: the six dots are not in the list; a delete by mistake is taken back, and another device lets it stand. */
  is(await v("document.querySelectorAll('#plgroups .plgrab').length"),0,'no dots stand in the list');
  const undo=await v(`(()=>{const k=()=>ST.mesos.map(m=>m.id).join(), x=ST.mesos.find(m=>!m.active), was=k(), old=JSON.parse(JSON.stringify(ST));
    planDeleteGo(x.id);const gone=k()!==was, b=document.querySelector('#island .iact');if(b)b.click();
    const met=(l,r)=>syncSweepGone(syncMerge(l,r),l,r), has=s=>(s.mesos||[]).some(m=>m.id===x.id), tomb=JSON.parse(JSON.stringify(old));tomb.mesos=tomb.mesos.filter(m=>m.id!==x.id);tomb.gone=Object.assign({},ST.gone);
    const f=planFolders()[0], inF=()=>Object.keys(plansRead().in).filter(i=>plansRead().in[i]===f.id).sort().join(), had=inF(), keep=planFolderKeep(f.id);
    planFolderDelete(f.id);const fg=!planFolderById(f.id);planFolderBack(keep);
    return [gone,k()===was,has(met(JSON.parse(JSON.stringify(ST)),tomb)),has(met(JSON.parse(JSON.stringify(tomb)),old)),fg,planFolderById(f.id).name===f.name&&inF()===had]})()`);
  is(undo,[true,true,true,false,true,true],'Undo puts a program back in its place and it survives a merge with a device that knows it deleted; without Undo it stays deleted; a folder comes back with its programs');
  await a.tap('#plplus');await wait(400);await p.touchscreen.tap(195,30);await wait(400);
  is(await v("!!SHEET"),false,'a tap outside closes it');
  await v("(planFolderSheet('"+fol[1]+"'),1)");await wait(400);
  is(await pull(),[false,false],'the folder\'s menu is pulled down the same way');
  const n1=await v("ST.mesos.length");
  {const s=await at(row(P.A),.7);await finger(s,[s[0]-100,s[1]],{hold:20})}await a.tap('.swdel');await wait(400);
  is([await pull(),await v("ST.mesos.length")],[[false,false],n1],'and the delete question, which then deletes nothing');
  /* where a programme made from "+" goes */
  /* With a folder open its card stands over the header's "+" (Vanshvab, 27 Dec), so a programme is added from the card. */
  await open(fol[1]);await a.tap('.plfolder .pladd');await wait(350);await a.tap('#scrim [data-act="new"]');await wait(400);
  is(await v("[NAV[NAV.length-1].screen,!!document.getElementById('howdir')]"),['how',true],'with folder Two open, its "Add a program" leads to the ways to make one, saying where it goes');
  await v("(mbQuick(),1)");await wait(400);
  is(await v("[NAV[NAV.length-1].screen,MB&&MB.dir]"),['mesoNew',fol[1]],'with folder Two open, a blank programme is on its way into Two');
  await v("(MB.name='Halfway',MB.days[0].slots.push({exId:'s_bench_press',ws:[3]}),mbKeep(),1)");
  await open();await a.tap('#plplus');await wait(350);
  is(await v("[document.querySelector('#plplusm button').id,/Halfway/.test(document.querySelector('#plplusm button').textContent)]"),['plhalf',true],'one half built is offered first, by name');
  await a.tap('#plhalf');await wait(350);
  is(await v("[NAV[NAV.length-1].screen,MB.name,MB.days[0].slots.length]"),['mesoNew','Halfway',1],'and opens as it was left');
  await open();await a.tap('#plplus');await wait(350);await a.tap('#plready');await wait(350);
  is(await v("[NAV[NAV.length-1].screen,planDirNow()]"),['lib',''],'with no folder open, a ready-made one goes in none');
  await v("(ST.planDraft=null,save(),1)");
  await open();
  is(await v("[...document.querySelectorAll('#plmore button')].map(b=>b.id)"),['plsort','plselect'],'sorting and selecting stand under the list');

  /* SEVERAL */
  await open();await v("(planSelOpen(),1)");await wait(250);
  is(await v("[...document.querySelectorAll('.plact')].every(b=>b.disabled)"),true,'select several: nothing to press until something is ticked');
  await a.tap('[data-pick="'+P.A+'"]');await a.tap('[data-pick="'+P.D+'"]');await a.tap('#plsfolder');await wait(250);
  await a.tap('#plselmove [data-to="'+fol[2]+'"]');await wait(350);
  is([await v("NAV[NAV.length-1].screen"),(await v(inF(2))).sort()],['plans',['Alpha','Delta']],'both moved into Three, back on the list');
  await v("(planSelOpen(),1)");await wait(250);
  await a.tap('[data-pick="'+P.A+'"]');await a.tap('[data-pick="'+P.D+'"]');await a.tap('#plsdel');await wait(300);
  is(await v("ST.mesos.length"),n0-1,'delete asks once');
  await a.tap('#scrim .btn.danger');await wait(350);
  is(await v("[ST.mesos.length,ST.mesos.find(m=>m.active).id]"),[n0-3,P.on],'then both are gone and the one that is on still is');

  /* SEARCH */
  const day=await v("ST.mesos.find(m=>m.id==='"+P.C+"').days[0].name");
  is(await v("[/data-plan=\""+P.C+"\"/.test(plansSearch('gam')),/data-find=\"folder\"/.test(plansSearch('thr')),(plansSearch("+JSON.stringify(day)+").match(/data-find=\"day\"/g)||[]).length>0,/plnofind/.test(plansSearch('zzzz'))]"),[true,true,true,true],'the search finds a programme, a folder and a day, and says when there is nothing');
  await open();await a.tap('#plsearch');await wait(300);await p.fill('#sq','two');await wait(400);
  await a.tap('[data-find="folder"]');await wait(400);
  is(await v("[NAV[NAV.length-1].screen,(document.querySelector('.plfolder .plsec')||{}).textContent]"),['plans','Two'],'a folder found opens on the list');

  await v("(planFolders().forEach(f=>planFolderDelete(f.id)),1)");await open();
  is(await v("[...document.getElementById('plfolders').children].map(e=>e.id)"),['pltnew'],'with no folders the plus tile is the only one');

  /* LONG */
  await v("(function(){for(let i=0;i<40;i++){const m=programMeso('fb3',null,3);m.active=false;m.name='P'+i;ST.mesos.push(m)}while(planFolders().length<15)planFolderAdd('F'+planFolders().length);save();return 1})()");
  await open();
  const ms=await v("(function(){const f=[];let t=performance.now();render();document.body.offsetHeight;f.push(performance.now()-t);t=performance.now();plansGymSet('main');document.body.offsetHeight;f.push(performance.now()-t);viewSet('plans.gym','');render();return f.map(Math.round)})()");
  ok(ms.every(x=>x<1000),'40 programmes and 15 folders: drawn, then filtered, in under a second each (took '+ms.join(' and ')+' ms)');
  is(await v("document.scrollingElement.scrollWidth<=innerWidth"),true,'and nothing pushes the page sideways');
  ok(a.clean(),'nothing threw'+(a.errors.length?': '+a.errors[0]:''));
  await a.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
