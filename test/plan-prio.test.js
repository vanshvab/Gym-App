/* OVERHUMAN — priority muscles on one's own plan (domain/plan-prio.js, ui/plan-prio-screen.js)

   Ivan, 21 Dec: «немає такої опції, що обрати пріоритетні м'язи, а інші отримати на
   мейнтенанс»; 22 Dec, of the pictures: «Я обрав варіант 1».
   Through the running app. The expected sets are added up by hand from the published
   tables (domain/programs.js, S21), never read off the function:
     full body, week 1   chest 3+3+2=8, back 3+3+4=10 …            (P_FB3)
     chest focus, 3 days  press 3 + fly 2 | incline 3 + fly 2 | press 2 + fly 2 = 14
     maintenance, 3 days  chest 3+3=6, back 3+3=6, side delts 2+2+2=6, biceps 3+3+2=8,
                          triceps 2+2=4, quads 3+3=6, hamstrings 2+2=4, calves 2+2=4
   The sets in the plan are counted here by a counter of the test's own.           */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(()=>{console.log('PASS '+n);pass++},e=>{console.log('FAIL '+n+': '+e.message);fail++})}
const srt=x=>x&&typeof x==='object'&&!Array.isArray(x)?Object.keys(x).sort().reduce((o,k)=>(o[k]=srt(x[k]),o),{}):Array.isArray(x)?x.map(srt):x;
function is(a,b,m){a=JSON.stringify(srt(a));b=JSON.stringify(srt(b));if(a!==b)throw new Error((m||'')+' got '+a+', want '+b)}
function ok(c,m){if(!c)throw new Error(m)}

(async function(){
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-21T12:00:00+01:00'});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const ev=(f,a)=>P.page.evaluate(f,a);
  await ev(()=>{
    /* direct sets by muscle, straight off the slots */
    window.CNT=days=>{const o={};days.forEach(d=>d.slots.forEach(s=>exById(s.exId).pri.forEach(k=>o[k]=(o[k]||0)+(s.sets!=null?s.sets:0))));return o};
    window.CNTM=(m,w)=>{const o={};m.days.forEach(d=>d.slots.forEach(s=>exById(s.exId).pri.forEach(k=>o[k]=(o[k]||0)+(w>m.weeks?s.dl:s.ws[w-1]))));return o};
    /* the rows as drawn: name → [ticked, now, after, dimmed] */
    window.ROWS=()=>{const o={};document.querySelectorAll('#view .k-row').forEach(r=>{const n=r.querySelector('.prio-n');if(!n)return;
      const x=n.textContent.replace(/[^\d→]/g,'').split('→').map(Number);
      o[r.querySelector('.k-label').textContent.trim()]=[r.getAttribute('aria-pressed')==='true',x[0],x[x.length-1],r.getAttribute('aria-disabled')==='true']});return o};
    window.TAP=n=>{const r=[...document.querySelectorAll('#view .k-row')].find(x=>x.querySelector('.prio-n')&&x.querySelector('.k-label').textContent.trim()===n);r.click()};
    window.ROWV=()=>document.querySelector('.prio-in .k-value,.lk-row[onclick*="planPrio"] small').textContent.trim();
    window.UNDO=()=>[...document.querySelectorAll('button')].find(b=>/^Undo$/.test(b.textContent.trim())).click();
  });
  const reboot=async()=>{const s=await ev(()=>[CNT,CNTM,ROWS,TAP,ROWV,UNDO].map(String));
    await P.page.reload({waitUntil:'load'});await P.page.waitForTimeout(700);
    await ev(s=>{['CNT','CNTM','ROWS','TAP','ROWV','UNDO'].forEach((k,i)=>{window[k]=eval('('+s[i]+')')})},s)};
  const FB={chest:8,back:10,sdelt:8,biceps:10,triceps:6,quads:9,hams:7,calves:6};
  const ARMS={chest:14,triceps:10,biceps:12,back:6,sdelt:6,quads:6,hams:4,calves:4};
  try{
    /* ---------- a plan being built ---------- */
    await P.screen("ST.draft=null;NAV=[];openBuilder(progSeed('fb3','library'))",'.lk-row[onclick*="planPrio"]');
    must(JSON.stringify(srt(await ev(()=>CNT(MB.days))))===JSON.stringify(srt(FB)),'the full-body week is the published one');
    const before=await ev(()=>JSON.stringify(MB.days));
    await t('the row in the editor says None and opens a screen with today\'s sets and no button',async()=>{
      is(await ev(()=>ROWV()),'None');
      await P.page.click('.lk-row[onclick*="planPrio"]');await P.page.waitForTimeout(300);
      is(await ev(()=>NAV.map(x=>x.screen)),['mesoNew','planPrio']);
      const r=await ev(()=>ROWS());
      is([r.Chest,r.Back,r.Quads],[[false,8,8,false],[false,10,10,false],[false,9,9,false]]);
      is(await ev(()=>!!document.querySelector('#priosave')),false,'a button before anything changed');
    });
    await t('chest, triceps, biceps ticked: 14, 10 and 12, the rest at maintenance, 64 → 62 sets',async()=>{
      for(const n of['Chest','Triceps','Biceps'])await ev(n=>TAP(n),n);
      const r=await ev(()=>ROWS());
      is([r.Chest,r.Triceps,r.Biceps,r.Back,r['Side delts'],r.Quads,r.Hamstrings,r.Calves].map(x=>x.slice(0,3)),
        [[true,8,14],[true,6,10],[true,10,12],[false,10,6],[false,8,6],[false,9,6],[false,7,4],[false,6,4]]);
      ok(/64 → 62/.test(await ev(()=>document.querySelector('#view').innerText)),'the week\'s total');
      is(await ev(()=>JSON.stringify(MB.days)),before,'ticking alone changed the plan');
    });
    await t('a fourth muscle is not taken',async()=>{await ev(()=>TAP('Back'));is((await ev(()=>ROWS())).Back[0],false)});
    await t('ticks not applied yet are still there after a reload',async()=>{
      await reboot();
      await P.screen("mbResume();NAV=[{screen:'mesoNew',params:{}},{screen:'planPrio',params:{id:''}}];render()",'.prio-n');
      const r=await ev(()=>ROWS());is([r.Chest[0],r.Triceps[0],r.Biceps[0],r.Back[0]],[true,true,true,false]);
    });
    await t('Change the plan: the plan holds exactly the sets shown, no movement of it lost, no day over 25',async()=>{
      await P.page.click('#priosave');await P.page.waitForTimeout(300);
      is(await ev(()=>NAV.map(x=>x.screen)),['mesoNew'],'back in the editor');
      is(await ev(()=>CNT(MB.days)),ARMS);
      is(await ev(()=>MB.days.map(d=>d.slots.map(s=>s.exId))),JSON.parse(before).map(d=>d.slots.map(s=>s.exId)),'the movements');
      ok(await ev(()=>MB.days.every(d=>d.slots.reduce((a,s)=>a+s.sets,0)<=25&&d.slots.every(s=>s.sets>=1))),'a day over 25 or a slot at 0');
      is(await ev(()=>ROWV()),'Chest, Triceps, Biceps');
    });
    await t('Undo puts every set back and the row says None',async()=>{
      await ev(()=>UNDO());await P.page.waitForTimeout(200);
      is(await ev(()=>JSON.stringify(MB.days)),before);is(await ev(()=>ROWV()),'None');
      is(await ev(()=>ST.planDraft.mb.prio.v),[],'none is a stored answer');
    });
    await t('unticking everything brings the week back to the sets before, stored as an empty list',async()=>{
      await ev(()=>{go('planPrio',{id:''});['Chest','Triceps','Biceps'].forEach(TAP);document.querySelector('#priosave').click()});
      await ev(()=>{go('planPrio',{id:''});['Chest','Triceps','Biceps'].forEach(TAP);document.querySelector('#priosave').click()});
      is(await ev(()=>CNT(MB.days)),FB);is(await ev(()=>ST.planDraft.mb.prio.v),[]);
    });
    /* One day of 3 sets each for back, biceps, chest, quads. A session holds 25: back (MEV 10) and
       biceps (MEV 10) need 20, chest and quads keep their 3 — 26. Back alone: 12, the most of one muscle a day. */
    await t('one day: with back ticked, biceps is dimmed with its reason and a tap does not tick it',async()=>{
      await P.screen("NAV=[];openBuilder({name:'One',days:[{name:'A',slots:['s_barbell_row','s_barbell_curl','s_bench_press','s_back_squat'].map(x=>({exId:x,sets:3,repLow:8,repHigh:12}))}],kind:'custom'});go('planPrio',{id:''})",'.prio-n');
      await ev(()=>TAP('Back'));
      const r=await ev(()=>ROWS());
      is(r.Back.slice(0,3),[true,3,12]);is(r.Biceps[3],true,'dimmed');
      const s=await ev(()=>[...document.querySelectorAll('.pk-dim')].find(x=>/Biceps/.test(x.textContent)).textContent);
      ok(/Does not fit 1 day a week/.test(s),'the reason: '+s);
      await ev(()=>TAP('Biceps'));is((await ev(()=>ROWS())).Biceps[0],false);
    });
    await t('an own exercise is trained, not replaced: its sets grow and it stays in the plan',async()=>{
      const r=await ev(()=>{
        const x=buildCustomEx({name:'Garage press',pri:['chest'],eq:'other',t:'compound'}).ex||{};x.id=x.id||'c_garage';ST.customEx.push(x);
        const q=planPrio([{name:'A',slots:[{exId:x.id,sets:2},{exId:'s_barbell_row',sets:4}]},{name:'B',slots:[{exId:x.id,sets:2},{exId:'s_back_squat',sets:4}]}],['chest'],null);
        return{own:q.days.map(d=>d.slots.filter(s=>s.exId===x.id).map(s=>s.sets)),n:q.after.chest,c:CNT(q.days).chest};
      });
      is(r.own,[[5],[5]],'both of its slots up to five sets');is(r.n,r.c);
    });

    /* ---------- a plan that is running, week 4 of 4 ---------- */
    const id=await ev(()=>{NAV=[];MB=null;return ST.mesos.find(m=>m.active).id});
    const was=await ev(id=>{const m=ST.mesos.find(x=>x.id===id);return{s:JSON.stringify(ST.sessions),d:JSON.stringify(m.days),w:[1,2,3,4].map(w=>CNTM(m,w)),k:mesoWeek(m),mv:m.days.map(d=>d.slots.map(s=>s.exId))}},id);
    must(was.k===4&&was.w[3].chest===10,'the fixture is in week 4 with 10 chest sets');
    await t('a running plan: chest 10 → 14 from this week, back 11 → 6; earlier weeks and logged sessions untouched',async()=>{
      await P.screen("NAV=[{screen:'mesoEdit',params:{id:'"+id+"'}}]",'.prio-in');
      await P.page.click('.prio-in .k-row');await P.page.waitForTimeout(300);
      await ev(()=>TAP('Chest'));
      const r=await ev(()=>ROWS());is([r.Chest.slice(0,3),r.Back.slice(0,3),r.Triceps.slice(0,3)],[[true,10,14],[false,11,6],[false,5,4]]);
      /* The day with no chest gets a movement of three sets: it is longer, and the screen says so. Quads grow by nothing here: silence. */
      const say=()=>ev(()=>(/Some workouts get longer, by up to about \d+ min\./.exec(document.querySelector('#view').innerText)||[''])[0]);
      ok(await say(),'longer sessions are not mentioned');
      await ev(()=>{TAP('Chest');TAP('Quads')});is(await say(),'','no day gets longer');await ev(()=>{TAP('Quads');TAP('Chest')});
      await P.page.click('#priosave');await P.page.waitForTimeout(300);
      const a=await ev(id=>{const m=ST.mesos.find(x=>x.id===id);return{s:JSON.stringify(ST.sessions),w:[1,2,3,4].map(w=>CNTM(m,w)),mv:m.days.map(d=>d.slots.filter(s=>!s.pa).map(s=>s.exId)),pa:m.days.map(d=>d.slots.filter(s=>s.pa).map(s=>s.ws))}},id);
      is(a.s,was.s,'the logged sessions');is(a.w.slice(0,3),was.w.slice(0,3),'weeks 1–3');
      Object.keys(a.w[3]).forEach(k=>{const n=Object.keys(r).find(n=>n===({chest:'Chest',back:'Back',quads:'Quads',hams:'Hamstrings',biceps:'Biceps',triceps:'Triceps',sdelt:'Side delts',fdelt:'Front delts',calves:'Calves',traps:'Traps'})[k]);ok(n&&r[n][2]===a.w[3][k],k+' shown '+(n&&r[n][2])+', in the plan '+a.w[3][k])});
      is(a.mv,was.mv,'the person\'s movements');
      /* week 4 already has 6 sets of bench press (they stay); incline goes 4 → 5; the other 3 need a movement, on the day with no chest */
      is(a.pa,[[],[[0,0,0,3]],[]],'one movement added, from week 4');
    });
    await t('after a reload the choice, its stamp and the sets are there',async()=>{
      await reboot();
      const r=await ev(id=>{const m=ST.mesos.find(x=>x.id===id);return[m.prio.v,m.prio.at>0,CNTM(m,4).chest,m.prio.was.chest]},id);
      is(r,[['chest'],true,14,10]);
    });
    await t('the backup carries it: exported, imported, the same choice and sets',async()=>{
      const r=await ev(async id=>{
        let blob=null;const u=URL.createObjectURL;URL.createObjectURL=b=>{blob=b;return u.call(URL,b)};
        exportData();URL.createObjectURL=u;const txt=await blob.text();
        ST.mesos=[];doImport({files:[new File([txt],'b.json')]});await new Promise(r=>setTimeout(r,400));
        const m=ST.mesos.find(x=>x.id===id);return[m.prio.v,CNTM(m,4).chest];
      },id);
      is(r,[['chest'],14]);
    });
    /* The other phone holds the plan as it was before. Joined on either side, the newer choice wins and
       the days follow it. */
    await t('another device with the older plan: joined either way, the choice and the sets agree',async()=>{
      const r=await ev(([id,d])=>{
        const cp=x=>JSON.parse(JSON.stringify(x)), mine=cp(ST), old=cp(ST), m=old.mesos.find(x=>x.id===id);m.days=JSON.parse(d);delete m.prio;
        const out=[[mine,old],[old,mine]].map(([a,b])=>{ST=syncMerge(cp(a),cp(b),blank());normalizePlans();const x=ST.mesos.find(x=>x.id===id);return[x.prio.v,CNTM(x,4)]});
        const want=CNTM(mine.mesos.find(x=>x.id===id),4);ST=mine;return[out,want];
      },[id,was.d]);
      is(r[1].chest,14);is(r[0],[[['chest'],r[1]],[['chest'],r[1]]]);
    });
    await t('undone here, joined with a device that still has the old choice: the sets are back there too',async()=>{
      const r=await ev(([id,d])=>{
        const cp=x=>JSON.parse(JSON.stringify(x)), other=cp(ST);
        const m=ST.mesos.find(x=>x.id===id), u=prioApply(m,['back']);must2(prioUndo(m,u));
        const v=prioApply(m,[]);const mine=cp(ST);
        ST=syncMerge(other,mine,blank());normalizePlans();const x=ST.mesos.find(x=>x.id===id), o=[x.prio.v,CNTM(x,4)];ST=mine;
        return[o,CNTM(ST.mesos.find(x=>x.id===id),4)];
        function must2(c){if(!c)throw new Error('undo refused')}
      },[id,was.d]);
      is(r,[[[],was.w[3]],was.w[3]]);
    });
    await t('Undo refuses once the plan was edited after it',async()=>{
      is(await ev(id=>{const m=ST.mesos.find(x=>x.id===id),u=prioApply(m,['quads']);setPlannedFrom(m,0,0,4,7);const s=JSON.stringify(m.days);return[prioUndo(m,u),JSON.stringify(m.days)===s]},id),[false,true]);
    });

    /* ---------- what follows from it, and only from it ---------- */
    await t('after a workout a held muscle gets no added set; the priority does; with no choice both do',async()=>{
      const r=await ev(()=>{
        let more=0;const days=()=>[{name:'A',slots:[{exId:'s_bench_press',sets:3,repLow:8,repHigh:12},{exId:'s_barbell_row',sets:3,repLow:8,repHigh:12}]}].concat(more?[{name:'B',slots:[{exId:'s_barbell_row',sets:more,repLow:8,repHigh:12}]}]:[]);
        const run=(prio,n)=>{more=n;
          const m=newMeso({name:'T',weeks:5,days:days(),prio});ST.mesos.push(m);
          const ses=(w,n)=>({id:m.id+w,mesoId:m.id,week:w,dayIdx:0,date:addDays(today(),-7+w),fb:{chest:{sore:0,pump:0},back:{sore:0,pump:0}},
            entries:['s_bench_press','s_barbell_row'].map(x=>({exId:x,sets:[1,2,3].map(()=>({w:60,reps:n,rir:2,done:true}))}))});
          const a=ses(1,8),b=ses(2,10);ST.sessions.push(a,b);
          const o={};applyFeedback(m,b).forEach(x=>o[x.k]=[x.d>0,x.why]);
          ST.sessions=ST.sessions.filter(s=>s.mesoId!==m.id);ST.mesos.pop();return o;
        };
        return{none:run(null,3),p:run({v:['chest'],at:5,was:{}},3),low:run({v:['chest'],at:5,was:{}},0)};
      });
      is([r.none.chest[0],r.none.back[0]],[true,true],'no choice: '+JSON.stringify(r.none));
      is([r.p.chest[0],r.p.back],[true,[false,'held']]);
      /* back is at its maintenance above, 3 + 3 = 6 sets a week (S21); at 3 it is under it */
      is(r.low.back[0],true,'three sets a week, under maintenance');
    });
    await t('no choice, no trace: a new plan carries no priority field',async()=>{
      is(await ev(()=>{const m=newMeso({name:'T',weeks:4,days:[{name:'A',slots:[{exId:'s_bench_press',sets:3}]}]});return['prio' in m,'pr' in m.days[0],'pa' in m.days[0].slots[0]]}),[false,false,false]);
    });
    await t('started from the builder, the plan keeps the choice and the sets shown',async()=>{
      const r=await ev(()=>{
        openBuilder(progSeed('fb3','library'));go('planPrio',{id:''});['Chest','Triceps','Biceps'].forEach(TAP);document.querySelector('#priosave').click();
        const s=startPlan({name:'S',days:MB.days,prio:MB.prio,idle:true});return[s.meso.prio.v,CNTM(s.meso,1)];
      });
      is(r,[['chest','triceps','biceps'],ARMS]);
    });
    await t('no errors',()=>{ok(P.clean(),P.errors.join(' ; '))});
  }finally{await P.close()}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
