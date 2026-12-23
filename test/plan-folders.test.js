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

   DRAGGING (ui/plan-drag.js), with a held pointer: a programme from "no
   folder" into an empty folder; before another programme; after it; onto a
   folder that is folded shut. A move with no hold drags nothing, and a tap
   still opens the programme's sheet.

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
    await tap('.plfolder[data-folder="'+F+'"] .pladd');
    is(await a.value("[...document.querySelectorAll('#scrim [data-act]')].map(b=>b.dataset.act)"),['new','existing'],lang+': "Add a program" offers a new one here, or ones already there');
    await tap('#scrim [data-act="new"]',300);
    is([await a.value(top),/Cut 2027/.test(await a.textOf('#howdir'))],['how',true],lang+': the choice of programme says it will go into "Cut 2027"');
    await a.value("(startProgram('bro5'),1)");await p.waitForTimeout(300);
    must(await a.value(top)==='run','the library programme should open the run screen');
    await tap('#runlater',350);
    is(await a.value("(function(){const n=ST.mesos.find(m=>m.tpl==='bro5');return{scr:"+top+",plans:ST.mesos.length,inF:planFolderOf(n)==='"+F+"',on:!!n.active,stillOn:ST.mesos.find(m=>m.active).id==='"+UL+"',asked:!!document.querySelector('#pswfacts'),row:!!document.querySelector('.plfolder[data-folder=\""+F+"\"] .plrow[data-plan=\"'+n.id+'\"]')}})()"),
      {scr:'plans',plans:4,inF:true,on:false,stillOn:true,asked:false,row:true},lang+': "Save for later" makes it in the folder, not on; the block that was on is still on and was never asked to stop');
    const NEW=await a.value("ST.mesos.find(m=>m.tpl==='bro5').id");

    /* 4. Move, from the programme's own sheet. */
    await tap('.plrow[data-plan="'+UL+'"]');
    is(await a.value("[...document.querySelectorAll('#scrim [data-act]')].map(b=>b.dataset.act)"),['repeat','meso','edit','sliders','send','copy','folder','archive','delete'],
      lang+': a programme\'s sheet: start over, change the approach (the block that is on), edit, name and look, send (Ivan, 23 Dec), duplicate, move, archive, delete');
    await tap('#scrim [data-act="folder"]');
    is(await a.value("[...document.querySelectorAll('#planmove [data-to]')].map(b=>b.dataset.to)"),[F,'','new'],lang+': Move offers the folder, no folder, and a new one');
    await tap('#planmove [data-to="'+F+'"]',260);
    is(await a.value(inF(F)+".sort()"),[UL,FB,U4,NEW].sort(),lang+': moved: the folder holds all 4');
    await tap('.plrow[data-plan="'+U4+'"]');await tap('#scrim [data-act="folder"]');await tap('#planmove [data-to="new"]',280);
    await p.fill('#pf_name','Home gym');await tap('#pf_save',320);
    const G=await a.value("planFolders().find(f=>f.name==='Home gym').id");
    is([await a.value(top),await a.value(inF(G))],['plans',[U4]],lang+': "New folder…" from Move makes the folder and files that programme in it, with no list to tick');

    /* 5. Name, colour, icon — the folder's, then a programme's. */
    await tap('.plfolder[data-folder="'+F+'"] .plfmore');
    is(await a.value("[...document.querySelectorAll('#scrim [data-act]')].map(b=>b.dataset.act)"),['new','existing','send','edit','drag','delete'],lang+': a folder\'s menu: add new, add existing, send (Ivan, 23 Dec), edit, reorder, delete');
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
    await tap('.plrow[data-plan="'+UL+'"]');await tap('#scrim [data-act="sliders"]',280);
    await p.fill('#pl_name','UL heavy');await p.fill('#pl_note','Four days');
    await tap('#pl_colors [data-v="pink"]',80);await tap('#pl_icons [data-v="star"]',80);await tap('#pl_save',300);
    is(await a.value("(function(){const m=ST.mesos.find(x=>x.id==='"+UL+"'),l=planLook(m);return[m.name,l.note,l.color,l.icon,document.querySelector('.plrow[data-plan=\""+UL+"\"] .pltile').dataset.c]})()"),
      ['UL heavy','Four days','pink','star','pink'],lang+': the programme has its new name, note, pink and a star');
    await tap('.plrow[data-plan="'+UL+'"]');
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
      {f:[['Cut spring','green','flame',false],['Home gym','','folder',true]],inF:3,sort:'name',look:{color:'pink',icon:'star',note:'Four days'},name:'UL heavy'},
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

  /* Dragging, with a held pointer. */
  {
    const a=await boot({lang:'en',seed:'lifter',state:SEED+";(function(){planFolderAdd('2027');const g=planFolderAdd('2028');planFolderShut(g,true);save()})()"});
    const p=a.page;
    const FB=await a.value("ST.mesos.find(m=>m.tpl==='fb3').id"), U4=await a.value("ST.mesos.find(m=>m.tpl==='ul4').id");
    const F=await a.value("planFolders()[0].id"), G=await a.value("planFolders()[1].id");
    await a.screen("TAB='train';NAV=[{screen:'plans',params:{}}]",'.plrow');
    const mid=async(sel,fy)=>{const b=await (await p.$(sel)).boundingBox();return{x:b.x+b.width/2,y:b.y+b.height*(fy==null?0.5:fy)}};
    /* hold: true = wait past the hold before moving */
    const drag=async(fromSel,toSel,fy,hold)=>{
      const s=await mid(fromSel), t=await mid(toSel,fy);
      await p.mouse.move(s.x,s.y);await p.mouse.down();
      if(hold!==false)await p.waitForTimeout(460);
      for(let i=1;i<=8;i++){await p.mouse.move(s.x+(t.x-s.x)*i/8,s.y+(t.y-s.y)*i/8);await p.waitForTimeout(16)}
      await p.mouse.up();await p.waitForTimeout(450);
    };
    const row=id=>'.plrow[data-plan="'+id+'"]', folder=f=>'.plfolder[data-folder="'+f+'"]';
    const inF=f=>"planGroups().find(g=>g.folder&&g.folder.id==='"+f+"').plans.map(m=>m.id)";

    await drag(row(U4),folder(F)+' .plfempty');
    is(await a.value(inF(F)),[U4],'drag: a programme held and dragged from "no folder" lands in the empty folder');
    await drag(row(FB),row(U4),0.2);
    is(await a.value(inF(F)),[FB,U4],'drag: dropped on the upper half of a programme, it stands before it');
    await drag(row(FB),row(U4),0.9);
    is(await a.value(inF(F)),[U4,FB],'drag: dropped below it, it stands after it');
    await drag(row(FB),folder(G)+' .plfhead');
    is([await a.value(inF(G)),await a.value(inF(F))],[[FB],[U4]],'drag: dropped on a folder that is folded shut, it goes into that folder');
    await drag(row(U4),'#plloose',0.5,false);
    is([await a.value(inF(F)),await a.value('!!SHEET')],[[U4],false],'drag: a move with no hold drags nothing');
    await p.click(row(U4));await p.waitForTimeout(250);
    is(await a.value("!!document.querySelector('#scrim [data-act=\"folder\"]')"),true,'drag: and a tap still opens the programme\'s sheet');
    await a.value("(closeSheet(),1)");
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    is([await a.value(inF(G)),await a.value(inF(F))],[[FB],[U4]],'drag: where they were dropped is where they are after a reload');
    ok(a.clean(),'drag: nothing threw'+(a.errors.length?': '+a.errors[0]:''));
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
    ok(a.clean(),'two devices: nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
