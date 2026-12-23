/* OVERHUMAN — a note written on an exercise is there next time

   "Seat 4, wide grip" typed in the gym lived in that one workout: unless the
   plan was updated at the finish, the next week opened with an empty note, and
   another program never saw it (Ivan's plan of 22 Dec, item 3; «тестуй,
   покращуй, запускай»). The note now belongs to the movement
   (domain/session.js exNoteFor), and a program's own note is never lost to it.

   Through the running app on the real 6-day library program: typed in the real
   sheet, the workout finished, the next one begun.

     node test/note-by-exercise.test.js                                   */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
const J=JSON.stringify;

(async()=>{
  const a=await boot({lang:'en',seed:'none',state:"activateMeso(programMeso('ppl6',null,6));"});
  if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const p=a.page;
  /* Every slot's own note is emptied: each case below sets the program's note it needs. */
  await a.value("(function(){ST.mesos[0].days.forEach(d=>d.slots.forEach(s=>{s.note=''}));save();return 1})()");
  const M="ST.mesos.find(x=>x.active)";
  const begin=w=>a.value("(function(){ST.draft=null;NAV=[];beginDay("+M+",0,"+w+");return 1})()");
  const at=si=>a.value("ST.draft.entries.findIndex(e=>e.src==="+si+")");
  const note=async si=>a.value("ST.draft.entries["+await at(si)+"].note");
  /* The way a person does it: the note button's sheet, the text typed, the button under it. */
  const write=async(si,text,save=true)=>{
    await a.value("(editNote("+await at(si)+"),1)");
    await p.fill('#nt','');
    if(text)await p.type('#nt',text);
    if(save)await p.click('#scrim .btn.primary');
  };
  const finish=update=>a.value("(function(){const d=ST.draft;d.entries.forEach(en=>en.sets.forEach(s=>{s.w=s.w||40;s.reps=s.reps||10;s.rir=2;s.done=true}));"+
    "const q=routineChanges(d).map(c=>c.t);commitSession(d,{now:Date.now(),updateRoutine:"+!!update+"});return q})()");
  const planNote=si=>a.value(M+".days[0].slots["+si+"].note");
  const ids=await a.value(M+".days[0].slots.map(s=>s.exId)");
  must(ids.length>=4&&new Set(ids).size===ids.length,'the day should have four different movements, got '+J(ids));

  /* ---------- next week, a reload, another program ---------- */
  await begin(1);
  await write(0,'Seat 4, wide grip');
  is(await finish(false),['note'],'the finish still offers the new note to the plan, as before');
  is(await planNote(0),'','answered "keep the plan": the plan is not touched');
  is(await a.value("[ST.sessions[0].entries[0].note,'pn' in ST.sessions[0].entries[0],'nb' in ST.sessions[0].entries[0],'nw' in ST.sessions[0].entries[0]]"),
    ['Seat 4, wide grip',false,false,false],'the finished workout keeps the note and none of the working fields');
  await begin(2);
  is([await note(0),await note(1)],['Seat 4, wide grip',''],'next week the note is there, on its exercise and no other');
  is(await finish(false),[],'and nobody is asked about a note nobody changed');
  await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
  await begin(3);
  is(await note(0),'Seat 4, wide grip','the same after the app is reopened');
  is(await p.$$eval('.exnote.has',x=>x.map(y=>y.textContent.trim())),['Seat 4, wide grip'],'and it is on the screen, under its exercise');

  /* Added by hand to an empty workout: the same movement, no plan at all. */
  await a.value("(function(){ST.draft=null;beginEmpty();addEntry('"+ids[0]+"');return 1})()");
  is(await a.value("ST.draft.entries[0].note"),'Seat 4, wide grip','added to an empty workout it brings its note');

  /* ---------- reworded, cleared ---------- */
  await begin(3);
  await write(0,'Seat 5');
  is(await a.value("ST.profile.exNote['"+ids[0]+"'].old"),['Seat 4, wide grip'],'reworded: the old wording is remembered, the half-typed ones are not');
  await finish(true);
  is(await planNote(0),'Seat 5','answered "update the plan": the plan has it too');
  await begin(4);
  is(await note(0),'Seat 5','and it is shown once, not twice');
  /* the plan still carries "Seat 5"; reworded again without updating the plan */
  await write(0,'Seat 6');await finish(false);
  await begin(4);
  is(await note(0),'Seat 6','the wording left in the plan does not come back beside the new one');
  await write(0,'');
  await finish(false);
  await begin(5);
  is(await note(0),'','a cleared note stays cleared, though the plan still has the old one');
  is(await a.value("ST.profile.exNote['"+ids[0]+"'].v"),'','cleared is written as a value, so it reaches the other phone');

  /* ---------- the program's or the coach's own note ---------- */
  await a.value("(function(){"+M+".days[0].slots[1].note='Three seconds down';save();return 1})()");
  await begin(5);
  is(await note(1),'Three seconds down','a program\'s note is shown as it is');
  await write(1,'Three seconds down\nLeft elbow in');
  await finish(false);
  await begin(5);
  is(await note(1),'Three seconds down\nLeft elbow in','a line added to it is kept under it');
  is(await finish(false),[],'without a question');
  await a.value("(function(){"+M+".days[0].slots[1].note='Pause at the chest';save();return 1})()");
  await begin(5);
  is(await note(1),'Pause at the chest\nLeft elbow in','the coach changes theirs: the new one is shown, and the person\'s line is under it');
  await write(1,'Pause at the chest');
  await finish(false);await begin(5);
  is(await note(1),'Pause at the chest','the person takes their line away: the coach\'s note stays');
  await write(1,'No pause for me');
  await finish(false);await begin(5);
  is(await note(1),'No pause for me','a program\'s note rewritten by the person stays rewritten');
  /* something else is written into the plan: the person's own line is not baked into the coach's note */
  await a.value("(function(){"+M+".days[0].slots[2].note='Slow';exNotePut('"+ids[2]+"','Belt',[]);save();return 1})()");
  await begin(5);
  await a.value("(function(){ST.draft.entries[ST.draft.entries.findIndex(e=>e.src===3)].rest=195;return 1})()");
  is(await finish(true),['rest'],'only the rest is different');
  is(await planNote(2),'Slow','the plan updated for a rest keeps the program\'s note as it was');

  /* ---------- opened, not changed ---------- */
  await begin(5);
  await a.value("(editNote("+await at(3)+"),1)");
  is(await p.evaluate(()=>[document.querySelector('#scrim h3').textContent,document.querySelector('#nt').placeholder,document.querySelector('#scrim .btn.primary').textContent]),
    ['Note','e.g. RPE ceiling 8, do not touch the PR','Save'],'the sheet reads as it did, its words on keys now');
  const before=await a.value("JSON.stringify(ST.profile.exNote)");
  await write(3,'',true);
  is(await a.value("JSON.stringify(ST.profile.exNote)"),before,'the sheet opened and closed with nothing typed decides nothing');

  /* ---------- a swap ---------- */
  const other=await a.value("CAT.filter(e=>"+J(ids)+".indexOf(e.id)<0&&exTrack(e)==='wr').map(e=>e.id).slice(0,3)");
  await a.value("(function(){exNotePut('"+other[0]+"','Bench at 30',[]);save();return 1})()");
  await write(0,'Seat 7');
  await a.value("(draftSwap(ST.draft,"+await at(0)+",'"+other[0]+"','all'),save(),1)");
  is(await note(0),'Bench at 30','swapped: the note of the movement now being done');
  is(await a.value("routineChanges(ST.draft).map(c=>c.t)"),['swap'],'the finish offers the swap and does not call it a changed note');
  await a.value("(draftSwap(ST.draft,"+await at(0)+",'"+ids[0]+"','all'),save(),1)");
  is(await note(0),'Seat 7','swapped back: its own note again');
  /* logged under the wrong movement: the words go with the sets */
  await begin(5);
  await write(3,'Handle 3');
  await a.value("(draftSwap(ST.draft,"+await at(3)+",'"+other[1]+"','wrong'),save(),1)");
  is([await note(3),await a.value("exNoteFor('"+other[1]+"','')"),await a.value("exNoteFor('"+ids[3]+"','')")],['Handle 3','Handle 3',''],
    'the wrong exercise corrected: the note typed moves with the sets and does not stay on the mistaken one');
  /* some sets done, the rest on another movement */
  await a.value("(function(){const e=ST.draft.entries["+await at(0)+"];e.sets[0].done=true;return 1})()");
  const nx=await a.value("draftSwap(ST.draft,"+await at(0)+",'"+other[0]+"','keep')");
  is([await note(0),await a.value("ST.draft.entries["+nx+"].note")],['Seat 7','Bench at 30'],'half of it done, the rest swapped: each movement has its own note');

  /* ---------- a workout begun before the update ---------- */
  await begin(5);
  await a.value("(function(){const d=ST.draft;d.entries.forEach(e=>{delete e.pn;delete e.nb;delete e.nw});return 1})()");
  await write(3,'Cable low');
  is(await finish(false),['note'],'a workout begun before the update still saves and offers its note');
  await begin(5);
  is(await note(3),'Cable low','and its note is kept');

  /* ---------- the plan editor ---------- */
  await a.value("(function(){"+M+".days[0].slots[3].note='Cable low';ST.draft=null;save();return 1})()");
  /* The real field of the plan editor, letter by letter. */
  const edit=async(si,v)=>{
    await a.value("(function(){PE="+M+".id;peSlot(0,"+si+");return 1})()");
    await p.click('#pe_note');
    await p.keyboard.press('End');
    const n=await p.$eval('#pe_note',e=>e.value.length);
    for(let i=0;i<n;i++)await p.keyboard.press('Backspace');
    if(v)await p.keyboard.type(v);
    await a.value("(closeSheet(),1)");
  };
  await edit(3,'Cable high');
  await begin(5);
  is(await note(3),'Cable high','the person\'s own note reworded in the plan editor: one note, the new one');
  is(await a.value("ST.profile.exNote['"+ids[3]+"'].old"),['Cable low'],'the letters typed on the way are not remembered');
  await edit(3,'');
  await begin(5);
  is(await note(3),'','cleared in the plan editor it is gone in the gym too');
  const recs=await a.value("JSON.stringify(ST.profile.exNote)");
  await a.value("(function(){"+M+".days[0].slots[2].note='Slow';return 1})()");
  await edit(2,'Very slow');
  is(await a.value("JSON.stringify(ST.profile.exNote)"),recs,'a plan\'s own note edited in the plan is the plan\'s alone');
  await begin(5);
  is(await note(2),'Very slow\nBelt','and is shown with the person\'s line under it');

  /* ---------- two phones ---------- */
  const two=await a.value("(function(){const id='"+ids[0]+"',mk=(v,at)=>{const s=JSON.parse(JSON.stringify(ST));s.profile.exNote[id]={v:v,old:v?[]:['Seat 7'],at:at};return s};"+
    "const now=stampAt(),older=mk('Seat 7',now-5000),newer=mk('',now),r=mk('Seat 9',now+5000);"+
    "return [syncMerge(older,newer),syncMerge(newer,older),syncMerge(r,newer),syncMerge(newer,r)].map(s=>s.profile.exNote[id].v)})()");
  is(two,['','','Seat 9','Seat 9'],'two phones: the later answer stands whichever copy is merged into which, cleared included');
  const keep=await a.value("(function(){const id='"+ids[0]+"',mine=JSON.parse(JSON.stringify(ST)),st=JSON.parse(JSON.stringify(ST));"+
    "mine.profile.exNote[id]={v:'Mine',old:[],at:stampAt()};st.profile.exNote[id]={v:'Stale',old:[],at:1000};const c=CL(),was=c.rev;c.rev=5;"+
    "const out=syncKeepDecisions(st,mine).profile.exNote[id].v;c.rev=was;return out})()");
  is(keep,'Mine','an old copy of the account does not take a newer note back');

  /* ---------- the backup ---------- */
  const file=await p.evaluate(async()=>{let blob=null;const was=URL.createObjectURL;URL.createObjectURL=b=>{blob=b;return'blob:x'};
    try{exportData()}finally{URL.createObjectURL=was} return blob?await blob.text():'{}'});
  is(((JSON.parse(file).profile||{}).exNote||{})[other[0]].v,'Bench at 30','the backup file carries the notes');

  is(a.clean(),true,'no page errors');
  await a.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
