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
      a programme given a name, a note, a shade of its own and a crown from its own sheet.
      Each shows where it is drawn.
   5b. THE GOAL AND THE LENGTH (Ivan, 27 Dec, of the picture «зараз / пропозиція»: «Так»). A programme never begun says
      how many days a week and for how many weeks (4 days; 5 weeks and a deload: 6), one of days in turn only its days.
      A goal typed in "Change look" stands under the name, in the row and on the card of the one that is on; with none
      typed there is no line, and cleared it is stored as ''. The goals do not clash (Ivan, 27 Dec: «всі дані повинні
      дружити»): while a record is prepared for, the record is the one line shown and the words come back after it; the
      food's own goal is named beside the field, and typing here moves neither it, nor the diet phase, nor the block's.
   6. A fold kept from before and sorted by name; everything above is so after a
      real reload.
   7. DELETE THE FOLDER: asked first; then the folder is gone and all 4
      programmes are still listed; its name is stored as '' — a value.
   8. None of it changed which plan is on or any plan's run record.

   DRAGGING, the swipe and the filters: test/plans-screen.test.js.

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
    await tap('#plplus',350);await tap('#plnewfolder',280);
    is(await a.value("document.querySelector('#pf_save').classList.contains('k-idle')"),true,lang+': Create is hidden before anything is typed');
    await p.fill('#pf_name','Cut 2027');
    await tap('#pf_pics [data-v="f-ghost"]',80);
    is(await a.value("[document.querySelector('#pf_save').classList.contains('k-idle'),document.querySelector('#pf_pics [data-v=f-ghost]').getAttribute('aria-pressed'),document.querySelectorAll('#pf_pics [aria-pressed=true]').length,document.querySelectorAll('#pf_form .plsw,#pf_form .plic').length]"),
      [false,'true',1,0],lang+': with a name typed the button shows, the picture picked is the one marked, and the form asks for no colour or icon (Ivan, 24 Dec)');
    await tap('#pf_save',320);
    const F=await a.value("planFolders()[0].id");
    is(await a.value("({scr:"+top+",f:planFolders().map(f=>[f.name,f.pic]),rows:document.querySelectorAll('.plpick').length,go:document.querySelector('#plpickgo').disabled,skip:!!document.querySelector('#plpickskip')})"),
      {scr:'planPick',f:[['Cut 2027','f-ghost']],rows:3,go:true,skip:true},lang+': the folder is made with the ghost, and at once offers all 3 programmes to tick — nothing chosen yet, and a way to skip');
    await tap('.plpick[data-pick="'+FB+'"]');await tap('.plpick[data-pick="'+U4+'"]');
    is(await a.value("[document.querySelector('#plpickgo').disabled,/\\b2\\b/.test(document.querySelector('#plpickgo').textContent),document.querySelectorAll('.plpick[aria-pressed=true]').length]"),
      [false,true,2],lang+': two ticked: the button is live and says 2');
    await tap('#plpickgo',320);
    is(await a.value("({scr:"+top+",inF:"+inF(F)+".sort(),now:document.querySelector('.plnow .plrow').dataset.plan,tile:document.querySelector('#plfolders .plft').getAttribute('aria-expanded'),rows:document.querySelectorAll('.plrow[data-plan]').length})"),
      {scr:'plans',inF:[FB,U4].sort(),now:UL,tile:'true',rows:3},lang+': back on the list the folder stands open and holds exactly those 2, the third is the one that is on, above');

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

    /* 4. Move, from the programme's own sheet. The open folder stands over the page (Vanshvab, 27 Dec): its ✕ shuts it first. */
    await tap('#plfo .plfo-x',0);
    /* until the card has flown back into its tile, however long a busy machine takes: 360 ms was not enough on PR 842 */
    await p.waitForFunction(()=>!document.getElementById('plfo'),null,{timeout:5000}).catch(()=>{});
    is(await a.value("[!!document.getElementById('plfo'),plansOpenId()]"),[false,''],lang+': the folder\'s ✕ shuts it');
    await tap('.plrow[data-plan="'+UL+'"]');await tap('#plvmore');
    is(await a.value("[...document.querySelectorAll('#scrim [data-act]')].map(b=>b.dataset.act)"),['repeat','meso','edit','sliders','send','copy','folder','note','archive','delete'],
      lang+': a programme\'s sheet: start over, change the approach (the block that is on), edit, name and look, send (Ivan, 23 Dec), duplicate, move, labels, archive, delete');
    await tap('#scrim [data-act="folder"]');
    is(await a.value("[...document.querySelectorAll('#planmove [data-to]')].map(b=>b.dataset.to)"),[F,'','new'],lang+': Move offers the folder, no folder, and a new one');
    await tap('#planmove [data-to="'+F+'"]',260);
    await tap('.k-back',320);   // the program's own page (ui/plan-view.js) stands over the list
    await tap('#plfolders .plft[data-folder="'+F+'"]',420);
    is(await a.value(inF(F)+".sort()"),[UL,FB,U4,NEW].sort(),lang+': moved: the folder holds all 4');
    await tap('.plfolder .plrow[data-plan="'+U4+'"]');await tap('#plvmore');await tap('#scrim [data-act="folder"]');await tap('#planmove [data-to="new"]',280);
    await p.fill('#pf_name','Home gym');await tap('#pf_save',320);
    is(await a.value(top),'planView',lang+': saved, the new folder returns to the program it was made from');
    await tap('.k-back',320);
    const G=await a.value("planFolders().find(f=>f.name==='Home gym').id");
    is([await a.value(top),await a.value(inF(G))],['plans',[U4]],lang+': "New folder…" from Move makes the folder and files that programme in it, with no list to tick');

    /* 5. Name, colour, icon — the folder's, then a programme's. */
    const openF=async id=>{await a.value("(NAV=[{screen:'plans',params:{open:'"+id+"'}}],render(),1)");await p.waitForTimeout(250)};
    await openF(F);
    await tap('.plfolder[data-folder="'+F+'"] .plfmore');
    is(await a.value("[...document.querySelectorAll('#scrim [data-act]')].map(b=>b.dataset.act)"),['new','existing','send','image','edit','drag','delete'],lang+': a folder\'s menu: add new, add existing, send (Ivan, 23 Dec), its look (24 Dec), edit, reorder, delete');
    await tap('#scrim [data-act="edit"]',280);
    is(await a.value("[document.querySelector('#pf_name').value,document.querySelector('#pf_save').classList.contains('k-idle')]"),['Cut 2027',true],lang+': Edit opens on the name it has, Save hidden until something changes');
    await p.fill('#pf_name','  Cut   spring  ');await tap('#pf_pics [data-v="f-eyes"]',80);
    await tap('#pf_save',300);
    is(await a.value("(function(){const f=planFolderById('"+F+"');return[f.name,f.pic,document.querySelector('#plfolders [data-folder=\""+F+"\"] b').textContent]})()"),
      ['Cut spring','f-eyes','Cut spring'],lang+': the folder is renamed (spare spaces gone) and has the eyes');
    /* A tester, 21 Dec: "the folder does not remember the change of colour and look". The name was left alone, and
       then Save never came up: only the picked picture may bring it up, and picking the old one back hides it. */
    const idle=()=>a.value("document.querySelector('#pf_save').classList.contains('k-idle')");
    const look=()=>a.value("(()=>{const f=planFolders().find(f=>f.name==='Cut spring');return f.pic})()");
    const fid=await a.value("planFolders().find(f=>f.name==='Cut spring').id");
    const editFolder=async()=>{await p.evaluate(id=>go('planFolder',{id:id}),fid);await p.waitForTimeout(250)};
    await editFolder();
    await tap('#pf_pics [data-v="f-arm"]',80);
    is(await idle(),false,lang+': a picture alone brings Save up');
    await tap('#pf_pics [data-v="f-eyes"]',80);
    is(await idle(),true,lang+': the old picture picked back hides it again');
    await tap('#pf_pics [data-v="f-arm"]',80);await tap('#pf_save',300);
    is(await look(),'f-arm',lang+': a picture alone is saved');
    await a.value("(planMoveSheet('"+UL+"'),1)");await p.waitForTimeout(200);
    is(await a.value("(document.querySelector('#planmove [data-to=\""+F+"\"] img')||{src:''}).src.split('/').pop()"),'f-arm.webp',lang+': and "Move to…" wears it');
    await a.value("(closeSheet(),1)");
    await editFolder();
    await tap('#pf_pics [data-v="f-eyes"]',400);
    await a.value("uiFormKeep()");
    is(await a.value("(formDraftOf('pf:"+fid+"')||{f:{}}).f.pf_pic||''"),'f-eyes',lang+': a picture picked and not saved is kept as a draft');
    await tap('#pf_save',300);
    await openF(F);
    await tap('.plfolder .plrow[data-plan="'+UL+'"]');await tap('#plvmore');await tap('#scrim [data-act="sliders"]',280);
    await p.fill('#pl_name','UL heavy');await p.fill('#pl_note','Four days');await p.fill('#pl_goal','  Bench <100> kg ');
    is(await a.value("[document.querySelector('#pl_show .plthing'),document.querySelector('#pl_nocolor').getAttribute('aria-pressed'),document.querySelector('#pl_noicon').getAttribute('aria-pressed')]"),[null,'true','true'],lang+': before any choice there is no colour and no icon');
    /* A finger in the field: by hand, 20 % across and 25 % down between the mark's edges is saturation 20, brightness 75;
       with the hue at 120 (green) that is r = b = .75*(1-.2)*255 = 153, g = .75*255 = 191 — #99bf99. */
    await a.value("(function(){const h=document.querySelector('#pl_cp_h');h.value=120;h.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('.plcpf').scrollIntoView({block:'center'});return 1})()");
    const fb=await(await p.$('.plcpf')).boundingBox();
    await p.mouse.move(fb.x+fb.width/2,fb.y+20);await p.mouse.down();await p.mouse.move(fb.x+16+(fb.width-32)*.2,fb.y+16+(fb.height-32)*.25,{steps:5});await p.mouse.up();
    is(await a.value("[document.querySelector('#pl_color').value,document.querySelector('#pl_show .plbar').style.getPropertyValue('--lb'),document.querySelector('#pl_save').classList.contains('k-idle')]"),['#99bf99','#99bf99',false],lang+': a finger dragged in the field picks the shade under it, the row above wears it and Save shows');
    await p.mouse.move(fb.x+fb.width*.9,fb.y+30);
    is(await a.value("document.querySelector('#pl_color').value"),'#99bf99',lang+': once lifted, moving over the field changes nothing');
    await a.value("(function(){const v=document.querySelector('#pl_cp_v');v.value=0;v.dispatchEvent(new Event('input',{bubbles:true}));return 1})()");
    is(await a.value("[document.querySelector('#pl_color').value,+document.querySelector('#pl_cp_h').value,+document.querySelector('#pl_cp_s').value]"),['#000000',120,20],lang+': down to black, the hue and the saturation stay where they were');
    await a.value("(function(){const v=document.querySelector('#pl_cp_v');v.value=75;v.dispatchEvent(new Event('input',{bubbles:true}));return 1})()");
    await tap('#pl_icons [data-v="crown"]',80);await a.value("uiFormKeep()");
    is(await a.value("(function(){const f=(formDraftOf('pl:"+UL+"')||{f:{}}).f;return[f.pl_color,f.pl_icon,Object.keys(f).some(k=>/_cp_/.test(k))]})()"),['#99bf99','crown',false],lang+': not saved yet, the colour and the icon are kept as a draft, the hands of the picker are not');
    await tap('#pl_save',300);
    await tap('.k-back',320);   // saved, the look returns to the program's own page; its Back to the folder
    is(await a.value("(function(){const m=ST.mesos.find(x=>x.id==='"+UL+"'),l=planLook(m);return[m.name,l.note,l.color,l.icon,document.querySelector('.plfolder .plrow[data-plan=\""+UL+"\"] .plbar').style.getPropertyValue('--lb'),document.querySelector('.plfolder .plrow[data-plan=\""+UL+"\"] .plthing').getAttribute('src')]})()"),
      ['UL heavy','Four days','#99bf99','crown','#99bf99','/img/plans/crown.webp'],lang+': the programme has its new name, note, colour and crown, and its row wears both');
    await tap('.plfolder .plrow[data-plan="'+UL+'"]');await tap('#plvmore');
    is(await a.textOf('#plannote'),'Four days',lang+': and its sheet shows the note');
    await a.value("(closeSheet(),1)");
    is(await a.textOf('#plvnote'),'Four days',lang+': and so does its own page');
    await tap('.k-back',320);

    /* 5a. What was picked before the picker changed (27 Dec), and what a folder is offered. */
    is(await a.value("(function(){const m=ST.mesos.find(x=>x.id==='"+UL+"'),was=planLook(m),say=(c,i)=>{planLookSet(m,{color:c,icon:i});const d=document.createElement('div');d.innerHTML=planRowBits(m,planRowData()).bar;const g=d.querySelector('img');return[planLook(m).color,planLook(m).icon,d.querySelector('.plbar').dataset.c||'',g?g.getAttribute('src').split('/').pop().replace(/-(light|dark)/,''):!!d.querySelector('svg')]};const out=[say('pink','star'),say('blue','barbell'),say('red\"><b>','nonsense')];planLookSet(m,was);return out})()"),
      [['pink','star','pink',true],['blue','barbell','blue','gym.webp'],['','','',false]],lang+': a colour and a line icon picked before stay as they were stored, a barbell is drawn as the dumbbell, and what is neither is none');
    is(await a.value("(function(){const f=planFolderAdd('Old one');planFolderLook(f,{pic:'flame'});const d=document.createElement('div'),see=c=>{d.innerHTML=planPicStrip(c);return[d.querySelectorAll('.plpic').length,(d.querySelector('[aria-pressed=true]')||{dataset:{}}).dataset.v]};const out=[planFolderById(f).pic,see('flame'),see('f-ghost'),PLAN_PICS.concat(PLAN_PICS_CALM).filter(k=>PLAN_THINGS.includes(k)).length];planFolderDelete(f);return out})()"),
      ['flame',[49,'flame'],[48,'f-ghost'],0],lang+': a folder that has a thing keeps it and shows it; any other is offered the 48 folders, and no icon of a programme');

    /* 5b. The goal and the length. */
    const goalOf=s=>a.value("(function(){const e=document.querySelector('"+s+" .plgoal');return e?e.textContent:null})()");
    const said=(lang==='uk'?'Ціль: ':'Goal: ')+'Bench <100> kg';
    is([await goalOf('.plnowb'),await a.value("[...document.querySelectorAll('.plgoal')].every(e=>e.closest('[data-plan]').dataset.plan==='"+UL+"')")],[UL===await a.value("ST.mesos.find(m=>m.active).id")?said:null,true],lang+': the goal typed stands on its own programme and on no other');
    const FOOD="JSON.stringify([ST.profile.goal,ST.food.phase||null,ST.mesos.map(m=>m.goal)])", food0=await a.value(FOOD);
    const ON="ST.mesos.find(m=>m.active)";
    await a.value("(planLookSet("+ON+",{goal:'Bench <100> kg'}),render(),1)");
    is(await goalOf('.plnowb'),said,lang+': on the card of the one that is on');
    await a.value("(planLookSet("+ON+",{goal:'Build muscle, bulk'}),render(),1)");
    is(await a.value(FOOD),food0,lang+': a goal typed for a programme moves neither the food goal, nor the phase, nor the block\'s own');
    await a.value("("+ON+".peak={lifts:['s_bench_press'],weeks:4,start:today(),test:addDays(today(),20),base:{}},render(),1)");
    is(await a.value("[document.querySelectorAll('.plnowb .plgoal').length,/^(Record|Рекорд): /.test(document.querySelector('.plnowb .plgoal').textContent),document.querySelector('.plnowb .plgoal').textContent.includes('Build muscle')]"),[1,true,false],lang+': while a record is prepared for, one line stands there: the record');
    await a.value("("+ON+".peak.off=true,render(),1)");
    is(await goalOf('.plnowb'),(lang==='uk'?'Ціль: ':'Goal: ')+'Build muscle, bulk',lang+': stopped, the person\'s own words are back');
    await a.value("(delete "+ON+".peak,1)");
    is(await a.value("(planLookSet("+ON+",{goal:''}),render(),[ST.plans.pgoal["+ON+".id],document.querySelectorAll('.plnowb .plgoal').length])"),['',0],lang+': cleared, it is stored as an empty value and the line is gone');
    await a.value("(planLookSet(ST.mesos.find(m=>m.id==='"+UL+"'),{goal:'Bench <100> kg'}),render(),1)");
    is(await a.value("(function(){const say=m=>{const d=document.createElement('div');d.innerHTML=planRowBits(m,planRowData()).sub;return d.textContent};const m=programMeso('ul4',null,4);m.active=false;const x=say(m);m.plain=true;return[x,say(m)]})()"),
      lang==='uk'?['4 дні на тиждень · 6 тижнів','4 дні']:['4 days a week · 6 weeks','4 days'],lang+': a programme never begun says its days a week and its weeks, one of days in turn its days');
    is(await a.value("(function(){const was=ST.profile.goal,out=['cut','bulk'].map(k=>{ST.profile.goal=k;const d=document.createElement('div');d.innerHTML=viewPlanLook({id:'"+UL+"'});return d.querySelector('#pl_goalhint').textContent.includes(DIET_KIND_N[k])});ST.profile.goal=was;return out})()"),[true,true],lang+': beside the field stands the food goal of now');

    /* 6. Folded, sorted by name, and all of it after a reload. */
    await tap('#plfo .plfo-x',0);await p.waitForFunction(()=>!document.getElementById('plfo'),null,{timeout:5000}).catch(()=>{});await tap('#plsort',350);await tap('#plsorts [data-sort-by="name"]',260);
    await a.value("(closeSheet(),1)");await openF(F);
    const names=await a.value("[...document.querySelectorAll('.plfolder[data-folder=\""+F+"\"] .plrow[data-plan] .k-label')].map(e=>e.textContent)");
    is(names,names.slice().sort((x,y)=>x.localeCompare(y)),lang+': sorted by name, the folder\'s programmes stand in alphabetical order');
    await a.value("(planFolderShut('"+G+"',true),1)");
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    /* A reload finds every folder shut: a folder is open for one visit (Vanshvab, 28 Dec). */
    await a.screen("TAB='train';NAV=[{screen:'plans',params:{}}]",'#plgroups');
    is(await a.value("!!document.getElementById('plfo')"),false,lang+': after a reload no folder stands open by itself');
    is(await a.value("({f:planFolders().map(f=>[f.name,f.pic,f.shut]),inF:ST.mesos.filter(m=>planFolderOf(m)==='"+F+"').length,sort:planSort(),look:planLook(ST.mesos.find(x=>x.id==='"+UL+"')),name:ST.mesos.find(x=>x.id==='"+UL+"').name})"),
      {f:[['Cut spring','f-eyes',false],['Home gym','',true]],inF:3,sort:'name',look:{color:'#99bf99',icon:'crown',note:'Four days',goal:'Bench <100> kg'},name:'UL heavy'},
      lang+': names, pictures, the fold, the places and the sorting are all there after a reload');

    /* 8. Nothing else moved (the renamed plan is still the one that is on). */
    is(await a.value("JSON.stringify(ST.mesos.filter(m=>m.tpl!=='bro5').map(m=>[m.id,!!m.active,m.run||null]))"),runs0,lang+': none of it changed which plan is on or any plan\'s run record');

    /* 7. Deleting the folder loses nothing. */
    await openF(F);
    await tap('.plfolder[data-folder="'+F+'"] .plfmore');await tap('#scrim [data-act="delete"]');
    is(await a.value("planFolders().length"),2,lang+': delete asks before anything goes');
    await tap('#scrim .btn.danger',300);
    is(await a.value("({f:planFolders().map(f=>f.name),open:!!document.querySelector('.plfolder'),listed:planGroups().reduce((n,g)=>n+g.plans.length,0),of:planFolderOf(ST.mesos.find(m=>m.id==='"+UL+"')),stored:ST.plans.fname['"+F+"'],plans:ST.mesos.length})"),
      {f:['Home gym'],open:false,listed:4,of:'',stored:'',plans:4},lang+': the folder is gone, all 4 programmes are listed, and its name is stored as an empty value');

    ok(a.clean(),lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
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
    r=await twoDevices(a,base,"planLookSet(ST.mesos.find(m=>m.id==='"+FB+"'),{goal:'Squat 140 kg'})","planLookSet(ST.mesos.find(m=>m.id==='"+FB+"'),{note:'Winter'})","(function(){const l=planLook(ST.mesos.find(m=>m.id==='"+FB+"'));return[l.goal,l.note]})()");
    is([r.onA,r.onB],[['Squat 140 kg','Winter'],['Squat 140 kg','Winter']],'two devices: a goal typed on one and a note on the other both survive, on both');
    ok(a.clean(),'two devices: nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
