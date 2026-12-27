/* OVERHUMAN — a mark in «Where does it hurt?» would not come off

   @serial: the real touch must land on Undo between the toast entrance and its 4.5 s dismissal.

   Ivan, 24 Dec, a screenshot with two places lit: «Не можу зняти маркери». A tap could only put a mark; taking one off
   was in Profile, and a grey line said so. Taps with a finger, both languages:
     1. a tap lights the place, a second tap takes it off, also after a reload;
     2. the sets the mark took out of the workout under way come back with it;
     3. a mark that names single movements goes back to them alone;
     4. a mark with a doctor's words offers itself back, with the words and the date;
     5. nothing lies over the line about a doctor while places are marked.

     node test/pain-mark-off.test.js                                        */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const ok=(c,what,got)=>{if(c){pass++;console.log('PASS '+what)}else{fail++;console.log('FAIL '+what+' — '+JSON.stringify(got))}};
(async()=>{
  await Promise.all(['en','uk'].map(async lang=>{
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
    if(!P){ok(false,lang+': no browser');return}
    const p=P.page, at=()=>p.evaluate(()=>injuries().map(x=>x.area+':'+x.how));
    const lit=()=>p.evaluate(()=>[...document.querySelectorAll('#painareas .k-chip')].filter(b=>b.getAttribute('aria-pressed')==='true'||b.classList.contains('on')).length);
    const tap=async k=>{const b=p.locator('#painareas button[onclick*="\''+k+'\'"]');await b.tap({timeout:4000});await p.waitForTimeout(250)};
    /* "Time to measure" comes by itself 1.2 s after the start on a day measurements are due (remindBanner), with a button
       of its own. After the reload below it took the place of Undo, and the tap landed on "Start". It has had its say today. */
    await p.evaluate(()=>{ST.settings.msNagged=today();ST.profile.inj=[];save();painSheet()});await p.waitForTimeout(500);
    await tap('neckA');const one=[await at(),await lit()];
    const over=await p.evaluate(()=>{const w=document.querySelector('#scrim .warnline').getBoundingClientRect();return[...document.querySelectorAll('#island')].filter(e=>{const r=e.getBoundingClientRect();return r.height&&r.top<w.bottom&&r.bottom>w.top}).length});
    ok(over===0,lang+': nothing lies over the line about a doctor',over);
    await tap('neckA');const none=[await at(),await lit()];
    ok(one[0].join()==='neckA:tweak'&&one[1]===1&&!none[0].length&&none[1]===0,lang+': a second tap takes the mark off',{one,none});
    await p.reload();await p.waitForFunction(()=>typeof injuries==='function'&&ST&&ST.profile);
    ok(!(await at()).length,lang+': it is still off after a reload',await at());
    /* the workout under way */
    const w=await p.evaluate(()=>{const m=ST.mesos.find(x=>x.active);startDay(m.id,0,mesoWeek(m));
      const n=()=>ST.draft.entries.map(e=>e.sets.filter(s=>!s.done).length), a=n();
      const k=Object.keys(INJURY_AREAS).find(k=>ST.draft.entries.some(e=>(exById(e.exId).pri||[]).some(q=>INJURY_AREAS[k].pri.indexOf(q)>=0)));
      painSheet();painAdd(k);const b=n();painAdd(k);const c=n();closeSheet();return{k,a,b,c}});
    must(w.b.join()!==w.a.join(),'the mark takes sets out: '+JSON.stringify(w));
    ok(w.c.join()===w.a.join(),lang+': the sets it took out come back',w);
    const mv=await p.evaluate(()=>{ST.profile.inj=[{area:'knee',how:'move',since:today(),off:['s_leg_press']}];painAdd('knee');const a=injuries()[0].how;painAdd('knee');return{a,x:injuries()}});
    ok(mv.a==='tweak'&&mv.x.length===1&&mv.x[0].how==='move'&&mv.x[0].off.join()==='s_leg_press',lang+': the single movements stay named',mv);
    await p.evaluate(()=>{ST.profile.inj=[{area:'knee',how:'tweak',since:'2026-11-02',off:[],dx:'meniscus, no deep bend',clinic:true}];save();painSheet()});await p.waitForTimeout(400);
    await tap('knee');const gone=await at();
    const undo=p.locator('#island .iact');
    await undo.evaluate(b=>Promise.all(b.closest('#island').getAnimations().map(a=>a.finished)),null,{timeout:4000});
    await undo.tap({timeout:4000});
    await p.waitForFunction(()=>injuries().length>0,null,{timeout:4000});
    const back=await p.evaluate(()=>injuries());
    ok(!gone.length&&back.length===1&&back[0].dx==='meniscus, no deep bend'&&back[0].since==='2026-11-02',lang+': a mark with a doctor\'s words can be put back whole',{gone,back});
    ok(P.clean(),lang+': no page errors',P.errors);
    await P.close();
  }));
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message+'\n'+pass+' passed, 1 failed');process.exit(1)});
