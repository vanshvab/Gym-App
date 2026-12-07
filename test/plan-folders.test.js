/* OVERHUMAN — folders for the lifter's programmes

   What the owner said, looking at the Training tab: "I see no folders here
   and no way to make them for different programs" — and he had not found
   the list of programmes at all.

   Through the running app (test/probe.js), on the shared lifter fixture
   (one block, "Upper/Lower", on) with two library programmes added and not
   on: Full Body 3x and Upper/Lower 4x. Three programmes, counted by hand.

   1. THE WAY IN. The Training tab's first row opens "My programs"; it says
      3 programmes, and after one folder is made, 1 folder.
   2. A FOLDER, BY HAND, ON THE SCREEN. "New folder" is a screen with one
      field; its button is hidden until a name is typed; the folder appears
      with 0 programmes. A programme is moved into it from its own sheet and
      stands under the folder's head. The folder is renamed from its menu,
      folded shut by a tap on its head (its rows leave the page, the head says
      1), and all of it is still so after a real reload.
   3. NOTHING IS LOST. Deleting the folder asks first; after it the folder is
      gone and all 3 programmes are still listed; the programme that was in it
      stands in no folder. The name is stored as '' — a value, which can
      travel — not removed.
   4. MOVING, RENAMING AND DUPLICATING CHANGE NOTHING ELSE: which plan is on,
      and every plan's run record, are the same before and after.
   5. TWO DEVICES. The state is merged by the app's own sync code
      (syncCombine + syncApply), each device's changes made at its own time:
        a. the phone renames the folder, later the laptop folds it shut —
           both answers survive, on either device (a folder kept as one
           record would lose the one made first);
        b. the phone deletes the folder, later the laptop moves a programme
           into it — the folder stays deleted and the programme is still
           listed, in no folder;
        c. the folders' order set on one device reaches the other.
      Each is merged in both directions and must come out the same.

   6. A PROGRAMME BROUGHT OVER FROM HEVY lands in a folder "Hevy", made the
      first time and used again the second (one folder, two programmes). The
      days are the fixture block's own; the reading of Hevy's reply itself is
      the import's business and is not what is checked here.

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
  "CL().rev=1;SYNCBASE=syncFlat(ST);return 1})()";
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
    const p=a.page;
    const UL=await a.value("ST.mesos.find(m=>m.active).id");
    const FB=await a.value("ST.mesos.find(m=>m.tpl==='fb3').id");
    must(await a.value("ST.mesos.length")===3,'the fixture plus two library programmes should be 3 plans');
    const runs0=await a.value(RUNS);

    /* 1. The way in. */
    await a.screen("TAB='train';NAV=[]",'#plansentry');
    const entry=await a.textOf('#plansentry');
    ok(/\b3\b/.test(entry)&&!/\b[12] (folder|пап)/.test(entry),lang+': the Training tab opens with a row to the programmes, and it counts 3');
    await p.click('#plansentry button');await p.waitForTimeout(250);
    is(await a.value("NAV[NAV.length-1].screen"),'plans',lang+': a tap on it opens My programs');
    is(await a.value("document.querySelectorAll('.plrow').length"),3,lang+': all 3 programmes are listed');
    is(await a.value("document.querySelector('.plrow').dataset.plan"),UL,lang+': the one that is on stands first');

    /* 2. A folder, by hand. */
    await p.click('#plnewfolder');await p.waitForTimeout(250);
    must(await p.$('#pf_name'),'the folder name screen did not open');
    is(await a.value("document.querySelector('#pf_save').classList.contains('k-idle')"),true,lang+': Create is hidden before anything is typed');
    await p.fill('#pf_name','Cut 2027');
    is(await a.value("document.querySelector('#pf_save').classList.contains('k-idle')"),false,lang+': and shown once a name is typed');
    await p.click('#pf_save');await p.waitForTimeout(250);
    is(await a.value("({scr:NAV[NAV.length-1].screen,f:planFolders().map(f=>[f.name,f.shut]),heads:[...document.querySelectorAll('.plfolder .plfn')].map(e=>e.textContent)})"),
      {scr:'plans',f:[['Cut 2027',false]],heads:['0']},lang+': the folder is made, open and empty, back on the list');
    const F=await a.value("planFolders()[0].id");

    await p.click('.plrow[data-plan="'+FB+'"]');await p.waitForTimeout(150);
    await p.click('#scrim [data-act="folder"]');await p.waitForTimeout(150);
    is(await a.value("[...document.querySelectorAll('#planmove [data-to]')].map(b=>b.dataset.to)"),[F,'','new'],lang+': Move offers the folder, no folder, and a new one');
    await p.click('#planmove [data-to="'+F+'"]');await p.waitForTimeout(200);
    is(await a.value("[...document.querySelectorAll('.plfolder[data-folder=\""+F+"\"] .plrow')].map(r=>r.dataset.plan)"),[FB],lang+': the programme stands under the folder');
    is(await a.value("document.querySelectorAll('.plrow').length"),3,lang+': and there are still 3 rows');

    await p.click('.plfolder[data-folder="'+F+'"] .plfmore');await p.waitForTimeout(150);
    await p.click('#scrim [data-act="edit"]');await p.waitForTimeout(250);
    is(await a.value("document.querySelector('#pf_name').value"),'Cut 2027',lang+': Rename opens on the name it has');
    is(await a.value("document.querySelector('#pf_save').classList.contains('k-idle')"),true,lang+': Save is hidden until the name changes');
    await p.fill('#pf_name','  Cut   spring  ');
    await p.click('#pf_save');await p.waitForTimeout(250);
    is(await a.value("planFolders().map(f=>f.name)"),['Cut spring'],lang+': the new name is kept, tidied of spare spaces');

    await p.click('.plfolder[data-folder="'+F+'"] .plftog');await p.waitForTimeout(200);
    is(await a.value("({rows:document.querySelectorAll('.plrow').length,exp:document.querySelector('.plftog').getAttribute('aria-expanded'),n:document.querySelector('.plfn').textContent})"),
      {rows:2,exp:'false',n:'1'},lang+': folded shut, its row leaves the page and the head still says 1');

    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    await a.screen("TAB='train';NAV=[{screen:'plans',params:{}}]",'.plfolder');
    is(await a.value("({f:planFolders().map(f=>[f.name,f.shut]),inF:planFolderOf(ST.mesos.find(m=>m.id==='"+FB+"'))==='"+F+"',rows:document.querySelectorAll('.plrow').length})"),
      {f:[['Cut spring',true]],inF:true,rows:2},lang+': name, fold and place are all there after a reload');
    await a.screen("TAB='train';NAV=[]",'#plansentry');
    ok(/\b3\b[^0-9]*\b1\b/.test(await a.textOf('#plansentry')),lang+': the way in now counts 3 programmes and 1 folder');

    /* 4. Nothing else moved. */
    await a.value("(function(){const c=planDuplicate(ST.mesos.find(m=>m.id==='"+FB+"'),'copy');planDelete(c);return 1})()");
    is(await a.value(RUNS),runs0,lang+': moving, renaming and duplicating left every plan on or off exactly as it was');

    /* 3. Deleting the folder loses nothing. */
    await a.screen("NAV=[{screen:'plans',params:{}}]",'.plfolder');
    await p.click('.plfmore');await p.waitForTimeout(150);
    await p.click('#scrim [data-act="delete"]');await p.waitForTimeout(150);
    is(await a.value("planFolders().length"),1,lang+': delete asks before anything goes');
    await p.click('#scrim .btn.danger');await p.waitForTimeout(250);
    is(await a.value("({f:planFolders().length,rows:[...document.querySelectorAll('.plrow')].map(r=>r.dataset.plan).sort(),of:planFolderOf(ST.mesos.find(m=>m.id==='"+FB+"')),stored:ST.plans.fname['"+F+"'],plans:ST.mesos.length})"),
      {f:0,rows:[UL,FB,await a.value("ST.mesos.find(m=>m.tpl==='ul4').id")].sort(),of:'',stored:'',plans:3},
      lang+': the folder is gone, all 3 programmes are listed, and the name is stored as an empty value');

    /* A new folder straight from Move puts the programme into it. */
    await p.click('.plrow[data-plan="'+FB+'"]');await p.waitForTimeout(150);
    await p.click('#scrim [data-act="folder"]');await p.waitForTimeout(150);
    await p.click('#planmove [data-to="new"]');await p.waitForTimeout(250);
    await p.fill('#pf_name','Home gym');await p.click('#pf_save');await p.waitForTimeout(250);
    is(await a.value("(function(){const f=planFolders();return[f.map(x=>x.name),planFolderOf(ST.mesos.find(m=>m.id==='"+FB+"'))===f[0].id]})()"),
      [['Home gym'],true],lang+': "New folder…" from Move makes the folder and files the programme in it');

    ok(a.clean(),lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }

  /* 6. From Hevy: filed in "Hevy", once. */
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

  /* 5. Two devices. */
  {
    const a=await boot({lang:'en',seed:'lifter',state:SEED,clock:new Date(T0).toISOString()});
    const FB=await a.value("ST.mesos.find(m=>m.tpl==='fb3').id");
    const ids=await a.value("(function(){const f=planFolderAdd('Cut'),g=planFolderAdd('Bulk');return[f,g]})()");
    const F=ids[0], G=ids[1];
    const base=await a.value(SNAP);
    const READ="({f:planFolders().map(x=>[x.name,x.shut]),fb:planFolderOf(ST.mesos.find(m=>m.id==='"+FB+"')),plans:planGroups().reduce((n,g)=>n+g.plans.length,0)})";

    let r=await twoDevices(a,base,"planFolderRename('"+F+"','Cut 2027')","planFolderShut('"+F+"',true)",READ);
    is(r.onB,{f:[['Cut 2027',true],['Bulk',false]],fb:'',plans:3},'two devices: a rename on one and a fold on the other both survive (merged on the second)');
    is(r.onA,r.onB,'two devices: and the first device arrives at the same');

    r=await twoDevices(a,base,"planFolderDelete('"+F+"')","planMove(ST.mesos.find(m=>m.id==='"+FB+"'),'"+F+"')",READ);
    is(r.onB,{f:[['Bulk',false]],fb:'',plans:3},'two devices: a folder deleted on one stays deleted, and the programme moved into it on the other is still listed, in no folder');
    is(r.onA,r.onB,'two devices: the same on the first device');

    r=await twoDevices(a,base,"planFolderReorder(1,0)","planMove(ST.mesos.find(m=>m.id==='"+FB+"'),'"+G+"')",READ);
    is(r.onB,{f:[['Bulk',false],['Cut',false]],fb:G,plans:3},'two devices: the order set on one and a move made on the other both arrive');
    is(r.onA,r.onB,'two devices: the same on the first device');
    ok(a.clean(),'two devices: nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
