/* OVERHUMAN — folders for the lifter's programmes

   What the owner said of the first version, after trying it on his phone:
   "I can neither add a program I have to a folder nor make a new one in it.
   It works strangely." He was right, and this file is that path, walked the
   way a person walks it, through the running app (test/probe.js).

   The shared lifter fixture (one block, "Upper/Lower", on) with two library
   programmes added and not on: Full Body 3x and Upper/Lower 4x. Three
   programmes, counted by hand.

   THE WHOLE PATH, in both languages:
   1. The Training tab's first row opens "My programs"; it counts 3.
   2. NEW FOLDER: a name, a colour (blue) and an icon (flame). Its button is
      hidden until a name is typed. Made, the folder at once offers the
      programmes to put in it: a list of all 3 to tick, the button disabled
      until one is, then saying how many. Two are ticked → the folder holds
      exactly those 2, the third stands in no folder, 3 rows in all.
   3. A NEW PROGRAMME INSIDE THE FOLDER: "Add a program" → "New program here"
      → the choice of programme says which folder it will go into → on the
      last step "Save for later" makes it WITHOUT starting it: 4 programmes,
      the new one in the folder and not on, the block that was on still on
      and never asked to stop.
   4. MOVE: the third programme into the folder from its own sheet ("Move
      to…"); another into a folder made on the way ("New folder…"), with no
      list to tick after it.
   5. NAME, COLOUR, ICON: the folder renamed and turned green from its menu;
      a programme given a name, a note, pink and a star from its own sheet.
      Each shows where it is drawn.
   6. Folded shut and sorted by name; everything above is still so after a
      real reload.
   7. DELETE THE FOLDER: asked first; then the folder is gone and all 4
      programmes are still listed; its name is stored as '' — a value.
   8. None of it changed which plan is on or any plan's run record.

   DRAGGING (ui/plan-drag.js), with a finger that rests first: a programme from
   "no folder" into an empty folder, with Undo and a message that does not lie
   over it; before another programme; after it; over a folded folder, which
   opens after half a second; at the edge the page scrolls by itself; Escape
   puts it back. A move with no rest drags nothing, and a tap still opens the
   programme (Ivan, 24 Dec: «Мені виглядає кльово… можеш запускати»).

   OLD RECORDS: programmes and folders kept before places were, all where they
   stood.

   TWO DEVICES, merged by the app's own sync code (syncCombine + syncApply),
   each change made at its own time, merged in both directions:
     a. a rename on one and a fold on the other both survive;
     b. a colour on one and a rename on the other both survive;
     c. a folder deleted on one stays deleted, and the programme moved into
        it on the other is still listed, in no folder;
     d. the folders' order and the sorting set on one reach the other.

   FROM HEVY: a programme brought over lands in a folder "Hevy", made once.

   Expected values are the ones written above, counted by hand; none is read
   off the function under test.

     node test/plan-folders.test.js                                        */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
const ok=(c,what)=>is(!!c,true,what);

const SEED="(function(){const x=programMeso('fb3',null,3),y=programMeso('ul4',null,4);x.active=false;y.active=false;ST.mesos.push(x,y);save()})()";
const RUNS="JSON.stringify(ST.mesos.map(m=>[m.id,!!m.active,m.run||null]))";

/* ---------- two devices, merged by the app's own code ---------- */
const SNAP="JSON.stringify(syncSnapshot())";
const loadJs=s=>"(function(){ST=Object.assign(syncFill(blank(),JSON.parse("+JSON.stringify(s)+")),{cloud:ST.cloud,draft:null});"+
  "CL().rev=1;syncBaseReset();return 1})()";
const mergeJs=s=>"(function(){syncApply(syncCombine(JSON.parse("+JSON.stringify(s)+")));return 1})()";
const T0=Date.parse('2026-12-07T09:00:00'), MIN=60000;
/* base → device A does `a` at T0+10 min, device B does `b` at T0+20 min; the
   two are merged on B and, separately, on A. Returns what `read` says on each. */
async function twoDevices(A,base,a,b,read){
  const p=A.page;
  await A.value(loadJs(base));
  await p.clock.setFixedTime(new Date(T0+10*MIN));
  await A.value(a);
  const sa=await A.value(SNAP);
  await A.value(loadJs(base));
  await p.clock.setFixedTime(new Date(T0+20*MIN));
  await A.value(b);
  const sb=await A.value(SNAP);
  await p.clock.setFixedTime(new Date(T0+30*MIN));
  await A.value(mergeJs(sa));
  const onB=await A.value(read);
  await A.value(loadJs(sa));
  await A.value(mergeJs(sb));
  const onA=await A.value(read);
  return{onA,onB};
}

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'lifter',state:SEED});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page, tap=async(sel,ms)=>{must(await p.$(sel),'nothing to tap at '+sel);await p.click(sel);await p.waitForTimeout(ms||220)};
    const UL=await a.value("ST.mesos.find(m=>m.active).id");
    const FB=await a.value("ST.mesos.find(m=>m.tpl==='fb3').id"), U4=await a.value("ST.mesos.find(m=>m.tpl==='ul4').id");
    must(await a.value("ST.mesos.length")===3,'the fixture plus two library programmes should be 3 plans');
    const runs0=await a.value(RUNS);
    const more=id=>'.plrow[data-plan="'+id+'"] .plmore';
    const top="NAV[NAV.length-1].screen", inF=f=>"[...document.querySelectorAll('.plfolder[data-folder=\""+f+"\"] .plrow[data-plan]')].map(r=>r.dataset.plan)";

    /* 1. The way in. */
    await a.screen("TAB='train';NAV=[]",'#plansentry');
    ok(/\b3\b/.test(await a.textOf('#plansentry')),lang+': the Training tab opens with a row to the programmes, and it counts 3');
    await tap('#plansentry button');
    is([await a.value(top),await a.value("document.querySelectorAll('.plrow[data-plan]').length"),await a.value("document.querySelector('.plrow[data-plan]').dataset.plan")],
      ['plans',3,UL],lang+': a tap opens My programs: 3 programmes, the one that is on first');

    /* 2. A new folder, which offers the programmes to put in it. */
    await tap('#plnewfolder',280);
    is(await a.value("document.querySelector('#pf_save').classList.contains('k-idle')"),true,lang+': Create is hidden before anything is typed');
    await p.fill('#pf_name','Cut 2027');
    await tap('#pf_colors [data-v="blue"]',80);await tap('#pf_icons [data-v="flame"]',80);
    is(await a.value("[document.querySelector('#pf_save').classList.contains('k-idle'),document.querySelector('#pf_colors [data-v=blue]').getAttribute('aria-pressed'),document.querySelector('#pf_icons [data-v=flame]').getAttribute('aria-pressed')]"),
      [false,'true','true'],lang+': with a name typed the button shows; the colour and the icon picked are marked');
    await tap('#pf_save',320);
    const F=await a.value("planFolders()[0].id");
    is(await a.value("({scr:"+top+",f:planFolders().map(f=>[f.name,f.color,f.icon]),rows:document.querySelectorAll('.plpick').length,go:document.querySelector('#plpickgo').disabled,skip:!!document.querySelector('#plpickskip')})"),
      {scr:'planPick',f:[['Cut 2027','blue','flame']],rows:3,go:true,skip:true},lang+': the folder is made blue with a flame, and at once offers all 3 programmes to tick — nothing chosen yet, and a way to skip');
    await tap('.plpick[data-pick="'+FB+'"]');await tap('.plpick[data-pick="'+U4+'"]');
    is(await a.value("[document.querySelector('#plpickgo').disabled,/\\b2\\b/.test(document.querySelector('#plpickgo').textContent),document.querySelectorAll('.plpick[aria-pressed=true]').length]"),
      [false,true,2],lang+': two ticked: the button is live and says 2');
    await tap('#plpickgo',320);
    is(await a.value("({scr:"+top+",inF:"+inF(F)+".sort(),loose:[...document.querySelectorAll('#plloose .plrow[data-plan]')].map(r=>r.dataset.plan),rows:document.querySelectorAll('.plrow[data-plan]').length})"),
      {scr:'plans',inF:[FB,U4].sort(),loose:[UL],rows:3},lang+': back on the list the folder holds exactly those 2, the third stands in no folder');

    /* 3. A new programme inside the folder, saved without being started. */
    await tap('.plfolder[data-folder="'+F+'"] .plfmore');
    is(await a.value("[...document.querySelectorAll('#scrim [data-act]')].map(b=>b.dataset.act)"),['up','down','new','existing','send','edit','delete'],lang+': a folder\'s menu: up, down, a new one here, ones already there, send (Ivan, 23 Dec), edit, delete');
    await tap('#scrim [data-act="new"]',300);
    is([await a.value(top),/Cut 2027/.test(await a.textOf('#howdir'))],['plans',true],lang+': the choice of programme says it will go into "Cut 2027"');
    await tap('#scrim [data-way="ready"]',300);
    await a.value("(startProgram('bro5'),1)");await p.waitForTimeout(300);
    must(await a.value(top)==='run','the library programme should open the run screen');
    await tap('#runlater',350);
    is(await a.value("(function(){const n=ST.mesos.find(m=>m.tpl==='bro5');return{scr:"+top+",plans:ST.mesos.length,inF:planFolderOf(n)==='"+F+"',on:!!n.active,stillOn:ST.mesos.find(m=>m.active).id==='"+UL+"',asked:!!document.querySelector('#pswfacts'),row:!!document.querySelector('.plfolder[data-folder=\""+F+"\"] .plrow[data-plan=\"'+n.id+'\"]')}})()"),
      {scr:'plans',plans:4,inF:true,on:false,stillOn:true,asked:false,row:true},lang+': "Save for later" makes it in the folder, not on; the block that was on is still on and was never asked to stop');
    const NEW=await a.value("ST.mesos.find(m=>m.tpl==='bro5').id");

    /* 4. Move, from the programme's own sheet. */
    await tap(more(UL));
    is(await a.value("[...document.querySelectorAll('#scrim [data-act]')].map(b=>b.dataset.act)"),['up','down','folder','repeat','meso','edit','sliders','send','copy','archive','delete'],
      lang+': a programme\'s sheet: up, down, move to a folder, start over, change the approach (the block that is on), edit, name and look, send (Ivan, 23 Dec), duplicate, archive, delete');
    await tap('#scrim [data-act="folder"]');
    is(await a.value("[...document.querySelectorAll('#planmove [data-to]')].map(b=>b.dataset.to)"),[F,'','new'],lang+': Move offers the folder, no folder, and a new one');
    await tap('#planmove [data-to="'+F+'"]',260);
    is(await a.value(inF(F)+".sort()"),[UL,FB,U4,NEW].sort(),lang+': moved: the folder holds all 4');
    await tap(more(U4));await tap('#scrim [data-act="folder"]');await tap('#planmove [data-to="new"]',280);
    await p.fill('#pf_name','Home gym');await tap('#pf_save',320);
    const G=await a.value("planFolders().find(f=>f.name==='Home gym').id");
    is([await a.value(top),await a.value(inF(G))],['plans',[U4]],lang+': "New folder…" from Move makes the folder and files that programme in it, with no list to tick');

    /* 5. Name, colour, icon — the folder's, then a programme's. */
    await tap('.plfolder[data-folder="'+F+'"] .plfmore');
    await tap('#scrim [data-act="edit"]',280);
    is(await a.value("[document.querySelector('#pf_name').value,document.querySelector('#pf_save').classList.contains('k-idle')]"),['Cut 2027',true],lang+': Edit opens on the name it has, Save hidden until something changes');
    await p.fill('#pf_name','  Cut   spring  ');await tap('#pf_colors [data-v="green"]',80);
    await tap('#pf_save',300);
    is(await a.value("(function(){const f=planFolderById('"+F+"');return[f.name,f.color,f.icon,document.querySelector('.plfolder[data-folder=\""+F+"\"] .plftog .pltile').dataset.c]})()"),
      ['Cut spring','green','flame','green'],lang+': the folder is renamed (spare spaces gone) and green, its flame kept');
    /* A tester, 21 Dec: "the folder does not remember the change of colour and look". The name was left alone, and
       then Save never came up: only the picked swatch may bring it up, and picking the old one back hides it. */
    const idle=()=>a.value("document.querySelector('#pf_save').classList.contains('k-idle')");
    const look=()=>a.value("(()=>{const f=planFolders().find(f=>f.name==='Cut spring');return[f.color,f.icon]})()");
    const fid=await a.value("planFolders().find(f=>f.name==='Cut spring').id");
    const editFolder=async()=>{await p.evaluate(id=>go('planFolder',{id:id}),fid);await p.waitForTimeout(250)};
    await editFolder();
    await tap('#pf_colors [data-v="teal"]',80);
    is(await idle(),false,lang+': a colour alone brings Save up');
    await tap('#pf_colors [data-v="green"]',80);
    is(await idle(),true,lang+': the old colour picked back hides it again');
    await tap('#pf_colors [data-v="teal"]',80);await tap('#pf_save',300);
    is(await look(),['teal','flame'],lang+': a colour alone is saved');
    is(await a.value("document.querySelector('.plfolder[data-folder=\"'+planFolders().find(f=>f.name==='Cut spring').id+'\"] .plftog .pltile').getAttribute('data-c')"),'teal',lang+': and the list of programs wears it');
    await editFolder();
    await tap('#pf_icons [data-v="star"]',80);await tap('#pf_save',300);
    is(await look(),['teal','star'],lang+': an icon alone is saved');
    await editFolder();
    await tap('#pf_colors [data-v="green"]',80);await tap('#pf_icons [data-v="flame"]',400);
    await a.value("uiFormKeep()");
    is(await a.value("(formDraftOf('pf:"+fid+"')||{f:{}}).f.pf_color||''"),'green',lang+': a colour picked and not saved is kept as a draft');
    await tap('#pf_save',300);
    await tap(more(UL));await tap('#scrim [data-act="sliders"]',280);
    await p.fill('#pl_name','UL heavy');await p.fill('#pl_note','Four days');await p.fill('#pl_goal','Bench 100');
    await tap('#pl_colors [data-v="pink"]',80);await tap('#pl_icons [data-v="star"]',80);await tap('#pl_save',300);
    is(await a.value("(function(){const m=ST.mesos.find(x=>x.id==='"+UL+"'),l=planLook(m);return[m.name,l.note,l.goal,l.color,l.icon,document.querySelector('.plrow[data-plan=\""+UL+"\"] .pltile').dataset.c,document.querySelector('.plrow[data-plan=\""+UL+"\"] .k-sub').textContent]})()"),
      ['UL heavy','Four days','Bench 100','pink','star','pink','Bench 100'],lang+': the programme has its new name, note, goal, pink and a star, and its row says the goal');
    await tap(more(UL));
    is(await a.textOf('#plannote'),'Four days',lang+': and its sheet shows the note');
    await a.value("(closeSheet(),1)");

    /* 6. Folded, sorted by name, and all of it after a reload. */
    await tap('#plsort');await tap('#plsorts [data-sort-by="name"]',260);
    const names=await a.value("[...document.querySelectorAll('.plfolder[data-folder=\""+F+"\"] .plrow[data-plan] .k-label')].map(e=>e.textContent)");
    is(names,names.slice().sort((x,y)=>x.localeCompare(y)),lang+': sorted by name, the folder\'s programmes stand in alphabetical order');
    await tap('.plfolder[data-folder="'+G+'"] .plftog');
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    await a.screen("TAB='train';NAV=[{screen:'plans',params:{}}]",'.plfolder');
    is(await a.value("({f:planFolders().map(f=>[f.name,f.color,f.icon,f.shut]),inF:ST.mesos.filter(m=>planFolderOf(m)==='"+F+"').length,sort:planSort(),look:planLook(ST.mesos.find(x=>x.id==='"+UL+"')),name:ST.mesos.find(x=>x.id==='"+UL+"').name})"),
      {f:[['Cut spring','green','flame',false],['Home gym','','folder',true]],inF:3,sort:'name',look:{color:'pink',icon:'star',note:'Four days',goal:'Bench 100'},name:'UL heavy'},
      lang+': names, colours, icons, the fold, the places and the sorting are all there after a reload');

    /* 8. Nothing else moved (the renamed plan is still the one that is on). */
    is(await a.value("JSON.stringify(ST.mesos.filter(m=>m.tpl!=='bro5').map(m=>[m.id,!!m.active,m.run||null]))"),runs0,lang+': none of it changed which plan is on or any plan\'s run record');

    /* 7. Deleting the folder loses nothing. */
    await tap('.plfolder[data-folder="'+F+'"] .plfmore');await tap('#scrim [data-act="delete"]');
    is(await a.value("planFolders().length"),2,lang+': delete asks before anything goes');
    await tap('#scrim .btn.danger',300);
    await tap('.plfolder[data-folder="'+G+'"] .plftog');
    is(await a.value("({f:planFolders().map(f=>f.name),rows:document.querySelectorAll('.plrow[data-plan]').length,of:planFolderOf(ST.mesos.find(m=>m.id==='"+UL+"')),stored:ST.plans.fname['"+F+"'],plans:ST.mesos.length})"),
      {f:['Home gym'],rows:4,of:'',stored:'',plans:4},lang+': the folder is gone, all 4 programmes are listed, and its name is stored as an empty value');

    ok(a.clean(),lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }

  /* Dragging: a finger that rests and then moves, sent as real touches; then a mouse. */
  {
    const a=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true},state:SEED+";(function(){planFolderAdd('2027');const g=planFolderAdd('2028');planFolderShut(g,true);save()})()"});
    const p=a.page, cdp=await p.context().newCDPSession(p);
    const FB=await a.value("ST.mesos.find(m=>m.tpl==='fb3').id"), U4=await a.value("ST.mesos.find(m=>m.tpl==='ul4').id"), UL=await a.value("ST.mesos.find(m=>m.active).id");
    const F=await a.value("planFolders()[0].id"), G=await a.value("planFolders()[1].id");
    await a.screen("TAB='train';NAV=[{screen:'plans',params:{}}]",'.plrow');
    const touch=(type,q)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:q?[q]:[]});
    const box=sel=>p.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();return{x:r.left,y:r.top,w:r.width,h:r.height}},sel);
    const show=sel=>p.evaluate(s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();window.scrollBy(0,r.top-300)},sel);
    /* The finger rests until the row has lifted: a slow machine lifts it later than a fixed wait would allow. */
    const lifted=()=>p.waitForSelector('.pdghost',{state:'attached',timeout:8000});
    /* o.rest: how long the finger rests first, instead of until the lift; o.stay: how long it stays over the target before it is lifted */
    const drag=async(from,to,fy,o)=>{
      o=o||{}; await show(from); await p.waitForTimeout(60);
      const s=await box(from), b=await box(to), x=s.x+s.w/2, y=s.y+Math.min(s.h/2,24); let Y=y;
      await touch('touchStart',{x,y}); if(o.rest==null)await lifted();else await p.waitForTimeout(o.rest);
      const goal=b.y+b.h*(fy==null?0.5:fy);
      for(let i=1;i<=8;i++){Y=y+(goal-y)*i/8;await touch('touchMove',{x,y:Y});await p.waitForTimeout(16)}
      /* the rows made room while it moved: come to where the target stands now */
      if(o.rest!==0)for(let k=0;k<3;k++){const n=await box(to);Y=n.y+n.h*(fy==null?0.5:fy);await touch('touchMove',{x,y:Y});await p.waitForTimeout(30)}
      if(o.stay)await p.waitForTimeout(o.stay);
      const mid=o.look?await a.value(o.look):null;
      if(o.escape)await p.keyboard.press('Escape');
      await touch('touchEnd'); await p.waitForTimeout(420); return mid;
    };
    const row=id=>'.plrow[data-plan="'+id+'"]', folder=f=>'.plfolder[data-folder="'+f+'"]';
    const inF=f=>"planGroups().find(g=>g.folder&&g.folder.id==='"+f+"').plans.map(m=>m.id)";

    await drag(row(U4),folder(F)+' .plfempty');
    is(await a.value(inF(F)),[U4],'drag: a programme held and dragged from "no folder" lands in the empty folder');
    const isl=await p.evaluate(sel=>{const i=document.getElementById('island').getBoundingClientRect(),r=document.querySelector(sel).getBoundingClientRect();return[document.getElementById('island').innerText,i.bottom<=r.top||i.top>=r.bottom]},row(U4));
    ok(/Put back/.test(isl[0])&&isl[1],'drag: the message says it, offers Undo and does not lie over the programme just put down');
    await p.evaluate(()=>[...document.querySelectorAll('#island button')].find(b=>/Put back/.test(b.textContent)).click());await p.waitForTimeout(250);
    is([await a.value(inF(F)),await a.value("planFolderOf(ST.mesos.find(m=>m.id==='"+U4+"'))")],[[],''],'drag: Undo puts it back where it was');
    await drag(row(U4),folder(F)+' .plfempty');
    await drag(row(FB),row(U4),0.2);
    is(await a.value(inF(F)),[FB,U4],'drag: dropped on the upper half of a programme, it stands before it');
    await drag(row(FB),row(U4),0.9);
    is(await a.value(inF(F)),[U4,FB],'drag: dropped below it, it stands after it');
    is(await drag(row(FB),folder(G)+' .plfhead',0.5,{stay:700,look:"document.querySelector('.plfolder[data-folder=\""+G+"\"] .plin').hidden"}),false,'drag: held over a folder that is folded for half a second, the folder opens');
    is([await a.value(inF(G)),await a.value(inF(F)),await a.value("planFolderById('"+G+"').shut")],[[FB],[U4],false],'drag: dropped there it is in that folder, which stays open');
    await a.value("(planFolderShut('"+G+"',true),render(),1)");
    /* "At once" is before the folder's half second has passed. A slow machine takes longer than that over the drag
       itself, so here the half second does not come: what is asked is where the drop goes, not how fast the machine is. */
    await p.evaluate(()=>{const real=window.setTimeout;window.__st=real;window.setTimeout=(f,ms,...x)=>real.call(window,f,ms===PD_OPEN?600000:ms,...x)});
    await drag(row(U4),folder(G)+' .plfhead',0.5);
    await p.evaluate(()=>{window.setTimeout=window.__st;delete window.__st});
    is([await a.value(inF(G)),await a.value("planFolderById('"+G+"').shut")],[[FB,U4],true],'drag: dropped on a folded folder at once, it goes to the end of it, and the folder stays folded');
    await a.value("(planMove(ST.mesos.find(m=>m.id==='"+U4+"'),'"+F+"'),render(),1)");
    await drag(row(U4),folder(G),1,{rest:0});
    is([await a.value(inF(F)),await a.value(inF(G)),await a.value('!!SHEET'),await a.value("!!document.querySelector('.pdghost')")],[[U4],[FB],false,false],'drag: a finger that moves at once scrolls and drags nothing');
    await drag(row(U4),folder(G)+' .plfhead',0.5,{escape:true});
    is([await a.value(inF(F)),await a.value(inF(G))],[[U4],[FB]],'drag: Escape puts it back');
    /* near the bottom edge the page scrolls by itself */
    await p.evaluate(()=>window.scrollTo(0,0));
    await p.setViewportSize({width:390,height:560});await p.waitForTimeout(200);
    const low=await p.evaluate(()=>document.querySelector('#tabbar').getBoundingClientRect().top);
    await p.evaluate(s=>window.scrollBy(0,document.querySelector(s).getBoundingClientRect().top-200),row(U4));
    const at=await box(row(U4)), s0=await a.value('window.scrollY');
    await touch('touchStart',{x:at.x+at.w/2,y:at.y+20});await lifted();
    for(let i=1;i<=6;i++){await touch('touchMove',{x:at.x+at.w/2,y:at.y+20+(low-20-at.y-20)*i/6});await p.waitForTimeout(16)}
    /* A finger held in place still trembles; Chrome keeps the last moves of one that is perfectly still to itself. */
    let went=false; for(let k=0;k<25&&!went;k++){await touch('touchMove',{x:at.x+at.w/2,y:low-20+k%2});await p.waitForTimeout(200);went=await a.value('window.scrollY')>s0+20}
    ok(went,'drag: held at the bottom edge, the page scrolls by itself');
    await p.keyboard.press('Escape');await touch('touchEnd');await p.waitForTimeout(400);
    await p.setViewportSize({width:390,height:844});await p.waitForTimeout(200);
    await p.click(row(U4)+' .plgo');await p.waitForTimeout(300);
    is(await a.value("NAV[NAV.length-1].screen+' '+NAV[NAV.length-1].params.id"),'plan '+U4,'drag: and a tap still opens the programme');
    await a.value("(back(),1)");await p.waitForTimeout(350);
    await p.click(row(U4)+' .plmore');await p.waitForTimeout(250);
    is(await a.value("!!document.querySelector('#scrim [data-act=\"folder\"]')"),true,'drag: its dots open its menu');
    await a.value("(closeSheet(),1)");
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    is([await a.value(inF(G)),await a.value(inF(F))],[[FB],[U4]],'drag: where they were dropped is where they are after a reload');

    /* A goal of one's own words: 60 characters of it (S343), and it goes with the programme into its next run. */
    is(await a.value("(()=>{const m=ST.mesos.find(x=>x.active),keep=JSON.stringify(ST),out=[];planLookSet(m,{goal:'g'.repeat(80)});out.push(planLook(m).goal.length);planLookSet(m,{color:'',icon:'',note:'',goal:'Stronger back'});"+
      "planWayPlain(m.id);const n=ST.mesos.find(x=>x.active);out.push(n.id!==m.id,planLook(n).goal);ST=JSON.parse(keep);save();TAB='train';NAV=[{screen:'plans',params:{}}];render();return out})()"),
      [60,true,'Stronger back'],'goal: cut at 60 characters, and a goal alone, with no colour or note, stays when the programme goes on without weeks');

    /* The same with no dragging: Up and Down, one step at a time; a view by name leaves the order alone. */
    await a.value("(planMove(ST.mesos.find(m=>m.id==='"+UL+"'),'"+F+"'),planMove(ST.mesos.find(m=>m.id==='"+FB+"'),'"+F+"'),planPut('"+UL+"','"+F+"',0),1)");
    const want=await a.value(inF(F)), swapped=[want[1],want[0],want[2]];
    await a.value("(planStepBy('"+want[0]+"',1),closeSheet(),1)");
    is(await a.value(inF(F)),swapped,'by steps: Down moves the first programme one place');
    await a.value("(planSortSet('name'),1)");
    const byName=await a.value(inF(F)); await a.value("(planSortSet('manual'),1)");
    is([byName,await a.value(inF(F))],[await a.value("['"+swapped.join("','")+"'].map(i=>ST.mesos.find(m=>m.id===i)).sort((x,y)=>x.name.localeCompare(y.name)).map(m=>m.id)"),swapped],'by name is a way of looking: back to the own order, it is as it was left');
    ok(a.clean(),'drag: nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }

  /* What people already have: programmes with the order the earlier version kept (m.ord), two folders, one put away,
     and none of the new places. Nothing is lost and nothing moves. */
  {
    const a=await boot({lang:'en',seed:'lifter',state:SEED+";(function(){const by=t=>ST.mesos.find(m=>m.tpl===t),u=ST.mesos.find(m=>m.active),z=programMeso('bro5',null,5),q=programMeso('ppl6',null,6);z.active=false;q.active=false;q.archived=true;ST.mesos.push(z,q);"+
      "z.ord=0;by('ul4').ord=1;by('fb3').ord=2;const f=planFolderAdd('Cut'),g=planFolderAdd('Home');ST.plans.in[z.id]=f;ST.plans.in[by('fb3').id]=f;ST.plans.in[u.id]=g;delete ST.plans.pord;delete ST.plans.pgoal;save()})()"});
    const p=a.page, SEE="(()=>{const S=planShelves(null,'manual'),n=x=>x.m.tpl||'on';return[S.folders.map(g=>[g.folder.name,g.items.map(n)]),S.loose.map(n),planList().archived.map(m=>m.tpl),ST.mesos.length]})()";
    const want=[[['Cut',['bro5','fb3']],['Home',['on']]],['ul4'],['ppl6'],5];
    is(await a.value(SEE.replace("x.m.tpl||'on'","x.m.active?'on':x.m.tpl")),want,'old records: every programme is where it stood, in the order it stood in, the one put away too');
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    is(await a.value(SEE.replace("x.m.tpl||'on'","x.m.active?'on':x.m.tpl")),want,'old records: and after a restart');
    await a.value("(planPut(ST.mesos.find(m=>m.tpl==='fb3').id,planFolders()[0].id,0),1)");
    is((await a.value(SEE.replace("x.m.tpl||'on'","x.m.active?'on':x.m.tpl")))[0],[['Cut',['fb3','bro5']],['Home',['on']]],'old records: the first move changes that one place only');
    ok(a.clean(),'old records: nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }

  /* From Hevy: filed in "Hevy", once. */
  {
    const a=await boot({lang:'en',seed:'lifter'});
    is(await a.value("[draftToPlan({name:'PPL',from:'hevy',days:[]}).dirName,draftToPlan({name:'PPL',from:'',days:[]}).dirName]"),['Hevy',''],
      'from Hevy: a draft that came from Hevy asks for the "Hevy" folder, any other for none');
    const START=n=>"(function(){const u=ST.mesos.find(m=>m.name==='Upper/Lower');RUN=planState(Object.assign(draftToPlan({name:'"+n+"',from:'hevy',days:[]}),{days:weekOneDays(u)}));runStartNow();return 1})()";
    await a.value(START('PPL'));await a.value(START('Arms'));
    is(await a.value("(function(){const f=planFolders();return[f.map(x=>x.name),ST.mesos.filter(m=>planFolderOf(m)===f[0].id).map(m=>m.name).sort(),ST.mesos.length]})()"),
      [['Hevy'],['Arms','PPL'],3],'from Hevy: two programmes brought over stand in one "Hevy" folder, beside the plan that was there');
    ok(a.clean(),'from Hevy: nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }

  /* Two devices. */
  {
    const a=await boot({lang:'en',seed:'lifter',state:SEED,clock:new Date(T0).toISOString()});
    const FB=await a.value("ST.mesos.find(m=>m.tpl==='fb3').id");
    const ids=await a.value("(function(){const f=planFolderAdd('Cut'),g=planFolderAdd('Bulk');return[f,g]})()");
    const F=ids[0], G=ids[1];
    const base=await a.value(SNAP);
    const READ="({f:planFolders().map(x=>[x.name,x.shut,x.color]),fb:planFolderOf(ST.mesos.find(m=>m.id==='"+FB+"')),plans:planGroups().reduce((n,g)=>n+g.plans.length,0),sort:planSort()})";

    let r=await twoDevices(a,base,"planFolderRename('"+F+"','Cut 2027')","planFolderShut('"+F+"',true)",READ);
    is(r.onB,{f:[['Cut 2027',true,''],['Bulk',false,'']],fb:'',plans:3,sort:'manual'},'two devices: a rename on one and a fold on the other both survive (merged on the second)');
    is(r.onA,r.onB,'two devices: and the first device arrives at the same');

    r=await twoDevices(a,base,"planFolderLook('"+F+"',{color:'blue'})","planFolderRename('"+F+"','Cut 2027')",READ);
    is(r.onB,{f:[['Cut 2027',false,'blue'],['Bulk',false,'']],fb:'',plans:3,sort:'manual'},'two devices: a colour on one and a rename on the other both survive');
    is(r.onA,r.onB,'two devices: the same on the first device');

    r=await twoDevices(a,base,"planFolderDelete('"+F+"')","planMove(ST.mesos.find(m=>m.id==='"+FB+"'),'"+F+"')",READ);
    is(r.onB,{f:[['Bulk',false,'']],fb:'',plans:3,sort:'manual'},'two devices: a folder deleted on one stays deleted, and the programme moved into it on the other is still listed, in no folder');
    is(r.onA,r.onB,'two devices: the same on the first device');

    r=await twoDevices(a,base,"(planFolderReorder(1,0),planSortSet('name'))","planMove(ST.mesos.find(m=>m.id==='"+FB+"'),'"+G+"')",READ);
    is(r.onB,{f:[['Bulk',false,''],['Cut',false,'']],fb:G,plans:3,sort:'name'},'two devices: the order and the sorting set on one, and a move made on the other, all arrive');
    is(r.onA,r.onB,'two devices: the same on the first device');

    /* Four programmes in one folder, in a known order; each device moves a different one. */
    await a.page.clock.setFixedTime(new Date(T0)); await a.value(loadJs(base));
    const four=await a.value("(function(){const z=programMeso('bro5',null,5);z.active=false;ST.mesos.push(z);const L=ST.mesos.map(m=>m.id);L.forEach((id,i)=>planPut(id,'"+F+"',i));return L})()"), base4=await a.value(SNAP);
    const ORDER="planPeers('"+four[0]+"','"+F+"').map(id=>"+JSON.stringify(four)+".indexOf(id))";
    r=await twoDevices(a,base4,"planPut('"+four[0]+"','"+F+"',3)","planPut('"+four[2]+"','"+F+"',1)",ORDER);
    is(r.onB.indexOf(0),3,'two devices: the programme moved to the end on one stands at the end');
    ok(r.onB.indexOf(2)<r.onB.indexOf(1)&&r.onB.indexOf(1)<r.onB.indexOf(3),'two devices: and the one moved up on the other stands where it was put — neither move wiped the other');
    is(r.onA,r.onB,'two devices: the same order on the first device');
    r=await twoDevices(a,base4,"planPut('"+four[0]+"','"+F+"',3)","planPut('"+four[0]+"','"+G+"')","[planInFolder('"+four[0]+"')==='"+G+"',ST.mesos.length]");
    is([r.onA,r.onB],[[true,4],[true,4]],'two devices: the same programme moved on both stands where it was put last');
    ok(a.clean(),'two devices: nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
