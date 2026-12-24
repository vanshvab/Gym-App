/* OVERHUMAN — the plan when the number of training days changes (domain/plan-days.js, ui/plan-days.js)

   Ivan, 24 Dec, of the picture: minutes for every workout, before and after, and a shorter variant when a day grows;
   a muscle that falls under its minimum can be brought back, with the minutes that costs; the old plan runs until
   Monday, the week and the RIR of the block go on; a Monday with no workout yet begins the same day; the way back
   stands on Sport until the end of the first week; a coach's plan is never changed; it works for more days too.
   «Тести: скасування, зміна в понеділок, план від тренера, план посеред блоку».

   Through the running app. The sets are counted here, straight off the slots of the plan that was SAVED, and held
   against what the screen SAID; dates are worked out by hand: 23 Dec 2026 is a Wednesday, 28 Dec a Monday.

     node test/plan-days.test.js */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const t=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+String(e&&e.message||e).split('\n')[0])}};
const ok=(c,m)=>{if(!c)throw new Error(m||'not ok')};
const is=(a,b,m)=>{a=JSON.stringify(a);b=JSON.stringify(b);if(a!==b)throw new Error((m||'')+' got '+a+', want '+b)};
const WED='2026-12-23T12:00:00+01:00', MON='2026-12-28T09:00:00+01:00';
const at=s=>new Date(s).getTime();

(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:WED});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
  await ev(()=>{
    window.KEEP=JSON.stringify(ST);
    /* a five-day split standing in week 3 of its block, three days ticked in My day */
    window.FRESH=(o)=>{o=o||{};ST=JSON.parse(KEEP);syncBaseReset();NAV=[];ST.draft=null;ST.mesos.forEach(m=>{m.active=false;m.run={s:'off',at:Date.now()-1000}});
      const m=programMeso(o.prog||'bro5',null,o.from||5);m.active=true;m.run={s:'on',at:Date.now()-500};m.closed={1:1,2:1};if(o.coach)m.orig='coach';ST.mesos.unshift(m);
      dayEdit().train.days=[0,1,2,3,4,5].slice(0,o.to||3);save();return m.id};
    window.CNT=(days,w)=>{const o={};days.forEach(d=>d.slots.forEach(s=>{const e=exById(s.exId),n=w?s.ws[w-1]:s.sets;if(exCountsVolume(e))e.pri.forEach(k=>{o[k]=(o[k]||0)+n})}));return o};
    window.OPEN=()=>{NAV=[{screen:'day'},{screen:'dayDays'},{screen:'planDays'}];render()};
    window.SHOWN=()=>{const o={};document.querySelectorAll('#view .k-row').forEach(r=>{const v=(r.querySelector('.k-value')||{}).textContent||'',x=v.match(/^(\d+) → (\d+)$/);if(x)o[r.querySelector('.k-label').textContent.trim()]=[+x[1],+x[2]]});return o};
    window.MINS=()=>[...document.querySelectorAll('#view .k-row .k-value')].map(e=>e.textContent.match(/^(\d+) min$/)).filter(Boolean).map(x=>+x[1]);
    window.ON=()=>ST.mesos.filter(m=>m.active).map(m=>m.id);
  });
  try{
    await t('three days ticked against a plan of five: the row says so and opens the comparison; as many days as the plan has, no row',async()=>{
      await ev(()=>{FRESH();NAV=[{screen:'day'},{screen:'dayDays'}];render()});
      ok(/plan is for 5 days/.test(await ev(()=>document.getElementById('pdoffer').textContent)),'the row');
      await pg.click('#pdoffer');await pg.waitForTimeout(200);is(await ev(()=>NAV[NAV.length-1].screen),'planDays');
      await ev(()=>{dayEdit().train.days=[0,1,2,3,4];NAV=[{screen:'day'},{screen:'dayDays'}];render()});ok(await ev(()=>!document.getElementById('pdoffer')),'a row with nothing to say')});

    await t('minutes stand against every workout before and after, and the sets shown are those of the plan that is saved',async()=>{
      const id=await ev(()=>{const id=FRESH();OPEN();return id});
      const s=await ev(()=>({min:MINS(),row:SHOWN()}));is(s.min.length,5+3,'minutes');ok(s.min.every(x=>x>20&&x<150),'minutes '+s.min);
      const r=await ev(id=>{const m=ST.mesos.find(x=>x.id===id),was=CNT(m.days,3);planDaysGo();const x=ST.mesos.find(q=>q.id===planDaysRec().to);
        const now=CNT(x.days,3),o={};[...new Set(Object.keys(was).concat(Object.keys(now)))].forEach(k=>{if((was[k]||0)!==(now[k]||0)&&MUS[k])o[tr(mn(k))]=[was[k]||0,now[k]||0]});return{o,n:x.days.length}},id);
      const srt=o=>Object.keys(o).sort().map(k=>[k,o[k]]);is(r.n,3);ok(srt(r.o).length>0,'premise: something changes');is(srt(s.row),srt(r.o),'shown against saved')});

    await t('a longest workout ten minutes longer or more gets a shorter variant: no day over the limit, and fewer sets, said in numbers',async()=>{
      await ev(()=>{FRESH();OPEN()});const a=await ev(()=>MINS()), was=Math.max(...a.slice(0,5)), full=Math.max(...a.slice(5));ok(full-was>=10,'premise '+was+' '+full);
      const lim=Math.ceil(was/5)*5;ok((await ev(()=>document.getElementById('pdshort').textContent)).includes('up to '+lim+' min'),'the limit '+lim);
      await pg.click('#pdshort');await pg.waitForTimeout(150);const b=await ev(()=>({m:MINS(),on:document.getElementById('pdshort').getAttribute('aria-checked')}));
      is(b.on,'true');ok(Math.max(...b.m.slice(5))<=lim,'a day of '+Math.max(...b.m.slice(5))+' over '+lim)});

    await t('a muscle under its minimum is brought back to it, and the week grows by the minutes the switch named',async()=>{
      await ev(()=>{FRESH();OPEN()});
      const s=await ev(()=>{const r=SHOWN(),b=document.querySelector('[data-add]');return{k:b.dataset.add,n:tr(mn(b.dataset.add)),txt:b.textContent,mev:lm(b.dataset.add).mev,r,sum:MINS().slice(5).reduce((a,x)=>a+x,0)}});
      ok(s.r[s.n][0]>=s.mev&&s.r[s.n][1]<s.mev,'premise '+JSON.stringify(s));
      const x=s.txt.match(/add (\d+) sets?, \+(\d+) min/);ok(x,'the switch says '+s.txt);is(+x[1],s.mev-s.r[s.n][1],'the sets it adds');
      await pg.click('[data-add="'+s.k+'"]');await pg.waitForTimeout(150);
      const a=await ev(()=>({r:SHOWN(),sum:MINS().slice(5).reduce((a,x)=>a+x,0)})), to=a.r[s.n]?a.r[s.n][1]:s.r[s.n][0];is(to,s.mev,s.n);
      ok(Math.abs(a.sum-s.sum-+x[2])<=3,'the week grew by '+(a.sum-s.sum)+', said '+x[2]);
      is(await ev(()=>{planDaysGo();return null}),null);is(await ev(k=>CNT(ST.mesos.find(q=>q.id===planDaysRec().to).days,3)[k],s.k),s.mev,'in the plan saved')});

    await t('a marked place never gets sets added: with a sore elbow there is no switch for the arms, and a movement that hurts gets none of the sets',async()=>{
      const r=await ev(()=>{FRESH();OPEN();const m=ST.mesos[0],sw=()=>[...document.querySelectorAll('[data-add]')].map(b=>b.dataset.add);
        const free=sw(), k=free.find(x=>['biceps','triceps'].includes(x)), sets=(b,id)=>b.after.days.reduce((a,d)=>a+d.slots.filter(s=>!id||s.exId===id).reduce((x,s)=>x+s.sets,0),0);
        const plain=planDaysBuild(m,3,{}), took=planDaysBuild(m,3,{add:[k]});
        const grew=[...new Set([].concat(...took.after.days.map(d=>d.slots.map(s=>s.exId))))].filter(id=>sets(took,id)>sets(plain,id));
        /* only that movement named: the others of the muscle may still take the sets */
        ST.profile.inj=[{area:'elbow',how:'move',since:today(),off:grew.slice()}];
        const p2=planDaysBuild(m,3,{}), t2=planDaysBuild(m,3,{add:[k]}), still=grew.filter(id=>sets(t2,id)>sets(p2,id));
        ST.profile.inj=[{area:'elbow',how:'tweak',since:today(),off:[]}];save();OPEN();
        const p3=planDaysBuild(m,3,{}), t3=planDaysBuild(m,3,{add:[k]});
        return{k,free,grew:grew.length,still,marked:sw(),same:sets(t3)===sets(p3)}});
      ok(r.k&&r.grew,'the case stands: the arms had a switch '+JSON.stringify(r));is(r.still,[],'the movement that hurts');
      ok(!r.marked.some(k=>k==='biceps'||k==='triceps'),'a switch for a marked place: '+r.marked);ok(r.same,'sets added to a marked place')});

    await t('taken on a Wednesday: the old plan stays until Monday the 28th, then the new one goes on in the same week of the block with the same RIR',async()=>{
      const id=await ev(()=>{const id=FRESH();OPEN();return id});ok(/until Monday, December 28|until Monday, 28 December/.test(await ev(()=>document.getElementById('pdnote').textContent)),'the note does not say it');
      const q=await ev(id=>{const m=ST.mesos.find(x=>x.id===id),R=x=>Array.from({length:totalWeeks(x)},(_,i)=>rirLabel(x,i+1));planDaysGo();const x=ST.mesos.find(q=>q.id===planDaysRec().to);
        return{on:ON(),start:planDaysRec().start,w:mesoWeek(m),r0:R(m),r1:R(x),to:x.id}},id);
      is(q.on,[id],'the old one is on');is(q.start,'2026-12-28');is(q.w,3);is(q.r1,q.r0,'the RIR of the weeks');
      is(await ev(n=>planDaysDue(n),at('2026-12-27T23:00:00+01:00')),false,'Sunday');is(await ev(()=>ON()),[id]);
      is(await ev(n=>planDaysDue(n),at(MON)),true,'Monday');const z=await ev(()=>({on:ON(),w:mesoWeek(ST.mesos.find(m=>m.active))}));is(z,{on:[q.to],w:3})});

    await t('mid-week, with a workout of week 3 done: the new plan begins in week 4',async()=>{
      const w=await ev(n=>{const id=FRESH(),m=ST.mesos.find(x=>x.id===id),s=JSON.parse(JSON.stringify(ST.sessions[0]));Object.assign(s,{id:'pdt1',date:'2026-12-22',mesoId:id,week:3,day:0,dayIdx:0});ST.sessions.unshift(s);save();
        if(!dayDone(m,3,0))return'premise: the day is not done';planDaysTake(planDaysBuild(m,3,{}));planDaysDue(n);return mesoWeek(ST.mesos.find(x=>x.active))},at(MON));is(w,4)});

    await t('changed on a Monday with no workout yet: the new plan is on the same day; with one done, on the next Monday',async()=>{
      const r=await ev(n=>{FRESH();const m=ST.mesos[0],x=planDaysTake(planDaysBuild(m,3,{}),n);return{on:ON()[0]===x.id,start:planDaysRec().start}},at(MON));is(r,{on:true,start:'2026-12-28'});
      const s=await ev(n=>{FRESH();const m=ST.mesos[0],q=JSON.parse(JSON.stringify(ST.sessions[0]));Object.assign(q,{id:'pdt2',date:'2026-12-28'});ST.sessions.unshift(q);const x=planDaysTake(planDaysBuild(m,3,{}),n);return{old:ON()[0]===m.id,start:planDaysRec().start}},at(MON));is(s,{old:true,start:'2027-01-04'})});

    await t('cancelled before Monday: the old plan is as it was to the letter, the new one is gone and Monday changes nothing',async()=>{
      const r=await ev(n=>{const id=FRESH(),m=()=>JSON.stringify(ST.mesos.find(x=>x.id===id)),a=m();OPEN();planDaysGo();const to=planDaysRec().to;NAV=[];TAB='train';render();
        document.querySelector('#pdline .k-row').click();document.getElementById('pdback').click();
        return{same:m()===a,gone:!ST.mesos.some(x=>x.id===to),due:planDaysDue(n),on:ON()[0]===id,row:!!document.getElementById('pdline')}},at(MON));is(r,{same:true,gone:true,due:false,on:true,row:false})});

    await t('the way back stands on Sport to the end of the first week, not a day longer; taken, the block goes on from its week',async()=>{
      const r=await ev(n=>{const id=FRESH();planDaysTake(planDaysBuild(ST.mesos[0],3,{}),n);const D=864e5;
        const f=[0,6,7].map(d=>!!planDaysFresh(n+d*D)), k=ST.mesos.some(x=>x.id===id);const u=planDaysUndo(n+D);return{f,k,u,on:ON()[0]===id,w:mesoWeek(ST.mesos.find(x=>x.active))}},at(MON));
      is(r,{f:[true,true,false],k:true,u:true,on:true,w:3})});

    await t('a plan from a coach is never rebuilt: the row says to agree it, and the answer is refused',async()=>{
      const r=await ev(()=>{const id=FRESH({coach:true}),n=ST.mesos.length;NAV=[{screen:'day'},{screen:'dayDays'}];render();const row=document.getElementById('pdoffer');
        return{kind:row.dataset.kind,txt:/coach/.test(row.textContent),take:planDaysTake(planDaysBuild(ST.mesos[0],3,{})),n:ST.mesos.length-n,on:ON()[0]===id}});is(r,{kind:'coach',txt:true,take:null,n:0,on:true})});

    await t('more days too: three to five, with no muscle that had enough falling under its minimum',async()=>{
      const r=await ev(n=>{const id=FRESH({prog:'fb3',from:3,to:5}),m=ST.mesos[0],was=CNT(m.days,3),x=planDaysTake(planDaysBuild(m,5,{}),n),now=CNT(x.days,3);
        return{n:x.days.length,low:Object.keys(was).filter(k=>lm(k)&&!lm(k).opt&&lm(k).mev&&was[k]>=lm(k).mev&&(now[k]||0)<lm(k).mev)}},at(MON));is(r,{n:5,low:[]})});

    await t('two devices: the answer given later wins, whichever side it is on',async()=>{
      const r=await ev(()=>{FRESH();const base=JSON.stringify(ST);planDaysTake(planDaysBuild(ST.mesos[0],3,{}));const a=JSON.parse(JSON.stringify(ST));planDaysUndo();const b=JSON.parse(JSON.stringify(ST));
        const c=x=>x.learn.dec.plandays.choice;const J=x=>JSON.parse(JSON.stringify(x));return[c(a),c(b),c(syncMerge(J(a),J(b))),c(syncMerge(J(b),J(a)))]});is(r,['take','plan','plan','plan'])});

    await t('what is picked on the comparison survives a reload',async()=>{
      await ev(()=>{FRESH();OPEN();document.getElementById('pdshort').click()});const a=await ev(()=>pdView());await pg.reload({waitUntil:'load'});await pg.waitForTimeout(600);is(await ev(()=>pdView()),a);ok(a.short,'premise')});
    await t('no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
  }catch(e){fail++;console.log('FAIL '+e.stack)}
  await P.browser.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
