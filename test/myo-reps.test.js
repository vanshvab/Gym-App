/* OVERHUMAN — myo-reps in the live workout, driven by taps (Ivan, 21-22 Dec:
   chosen from the set's own type, one block that folds, a tick per mini-set,
   a trash on each; «Ось це воно, це виглядає зручно»).

   Worked out by hand from S154: a main set of 15 reps aims at 15 / 3 = 5 per
   mini-set, with 15 s between them; a mini-set under 5 is the last one. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' expected '+y+', got '+x)};
const t=(n,f)=>{try{f();pass++;console.log('  ok   '+n)}catch(e){fail++;console.log('  FAIL '+n+'\n       '+e.message)}};
/* A bench of three sets, the first done at 40 × 15. */
const START="NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));const en=ST.draft.entries.find(e=>exTrack(exById(e.exId))==='wr');"+
  "ST.draft.entries=[en];delete en.mini;en.ss=null;en.rest=120;const S=(w,r,d)=>{const s=newSetFor('wr',w);s.reps=r;s.done=d;return s};en.sets=[S(40,15,true),S(40,15,false),S(40,15,false)];ST.settings.miniHint=false;NAV=[{screen:'log',params:{}}]";
(async function(){
  for(const lang of ['en','uk']){
    const p=await boot({lang,seed:'lifter',clockRun:'2026-12-07T08:00:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const S=()=>p.value("ST.draft.entries[0].sets.map(s=>({mk:s.mk||null,mini:(s.mini||[]).map(m=>[m.w,m.reps]),done:s.done}))");
    const N=q=>p.page.$$eval(q,x=>x.length), REST=()=>p.value("ST.draft.rest&&{total:ST.draft.rest.total,mini:ST.draft.rest.mini||null}");
    const type=async k=>{await p.tap('.setrow .n');await p.tap('.typerow[onclick*="\''+k+'\'"]')};
    await p.screen(START,'.setrow.done');
    const plain=[await N('[data-mini]'),await N('.ms-tip')];
    t(lang+': nothing stands under a plain ticked set',()=>is(plain,[0,0]));

    await type('myo');
    const a={s:(await S())[0],mark:await p.textOf('.setrow .n'),n:await p.page.inputValue('#mn_0_0'),rest:await REST()};
    t(lang+': the type turns the set to M, the target 5 is filled in, the 15 s pause runs, nothing is recorded yet',()=>
      is(a,{s:{mk:'myo',mini:[],done:true},mark:'M',n:'5',rest:{total:15,mini:'0_0'}}));

    await p.tap('.my-r[data-live] .my-k');              // − : 5 -> 4
    const less=await p.page.inputValue('#mn_0_0');
    await p.tap('.my-r[data-live] .f + .my-k');                          // + : back to 5
    await p.tap('.my-r[data-live] .f + .my-k');                          // + : 6
    await p.tap('.my-ok');
    const b={less,mini:(await S())[0].mini,rows:await N('.my-r[data-done]'),rest:await REST(),next:await p.page.inputValue('#mn_0_0')};
    t(lang+': − and + set the reps, a tick keeps them and the next one stands ready after its own pause',()=>
      is(b,{less:'4',mini:[[40,6]],rows:1,rest:{total:15,mini:'0_0'},next:'5'}));

    await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);
    await p.page.evaluate(()=>{NAV=[{screen:'log',params:{}}];render()});
    const c=[(await S())[0].mini,await N('.my-r[data-done]'),await N('.my-ok')];
    t(lang+': the mini-set and the one waiting are there after a reload',()=>is(c,[[[40,6]],1,1]));

    await p.tap('.my-r[data-live] .my-k');                               // 4: short of 5
    await p.tap('.my-ok');
    const d={mini:(await S())[0].mini,rows:await N('.my-r[data-done]'),sum:await p.textOf('.my-sum'),rest:await REST(),open:await p.page.getAttribute('.my-h','aria-expanded')};
    t(lang+': 4 after a target of 5 is the last: the block folds to «6 + 4» and the movement\'s own rest of 120 s starts',()=>
      is(d,{mini:[[40,6],[40,4]],rows:0,sum:'6 + 4',rest:{total:120,mini:null},open:'false'}));

    await p.tap('.my-h');
    const e=[await N('.my-r[data-done]'),await N('.my-add'),parseInt(await p.textOf('.my-sum'),10)];
    t(lang+': a tap opens it again, with a trash per row, «+ Mini-set» and the total 15 + 6 + 4 = 25',()=>is(e,[2,1,25]));
    await p.tap('.my-r[data-done] .iconbtn');
    const gone=(await S())[0].mini;
    await p.tap('#island button');
    const back=(await S())[0].mini;
    t(lang+': the trash takes that mini-set, Undo puts it back where it was',()=>is([gone,back],[[[40,4]],[[40,6],[40,4]]]));

    await p.tap('.my-v');
    await p.page.fill('.my-r[data-live="ed"] .f.w','42.5');await p.tap('.my-r[data-live="ed"] .f + .my-k');
    const f=(await S())[0].mini[0];
    t(lang+': a done mini-set opens for its weight and reps',()=>is(f,[42.5,7]));
    await p.tap('.my-r[data-live="ed"] .my-ok');

    await p.tap('.my-add');await p.tap('.my-ok');
    const g=(await S())[0].mini.map(x=>x[1]);
    t(lang+': one more after the end is taken with the target',()=>is(g,[7,4,5]));

    await type('work');
    const h=(await S())[0], hN=await N('[data-mini]');
    await p.tap('#island button');
    const u=(await S())[0];
    t(lang+': back to Working the mini-sets go, and Undo brings the set back whole',()=>
      is([h,hN,u],[{mk:null,mini:[],done:true},0,{mk:'myo',mini:[[42.5,7],[40,4],[40,5]],done:true}]));

    /* chosen before the set is done: the pause, not the long rest, follows its tick */
    await p.screen(START.replace('S(40,15,true)','S(40,15,false)'),'.setrow');
    await type('myo');const before=await N('[data-mini]');
    await p.tap('.setrow .ck');
    const k=[before,await N('.my-ok'),await REST()];
    t(lang+': chosen before the set, the block comes with its tick and the 15 s pause',()=>is(k,[0,1,{total:15,mini:'0_0'}]));

    /* Ivan, 22 Dec, on his phone: «Було б зручніше з клавіатурою» — the pad is there with the mini-set, a key
       replaces the target, the tick keeps the pad for the next one, and − / + do not put it away */
    const PAD=()=>p.value("PADEL&&PADEL.id"), key=k=>p.tap('#kpad [data-k="'+k+'"]');
    const pd=[await PAD()];
    await key('1');await key('2');await p.tap('.my-ok');pd.push((await S())[0].mini.map(x=>x[1]),await PAD());
    await key('9');await p.tap('.my-r[data-live] .my-k');pd.push(await p.page.inputValue('#mn_0_0'),await PAD());
    await p.page.evaluate(()=>padClose());await p.tap('.my-ok');pd.push((await S())[0].mini.map(x=>x[1]),await PAD());
    t(lang+': the number pad is open on the mini-set, 12 typed over the target, 9 − 1 = 8 on the next; hidden by hand it stays hidden',()=>
      is(pd,['mn_0_0',[12],'mn_0_0','8','mn_0_0',[12,8],null]));

    /* what the programme asks for is offered as before; a drop set keeps its chips */
    await p.screen(START.replace('delete en.mini',"en.mini='myo'"),'.my-add');
    const pl=[await N('.ms-tip'),await N('.my-r[data-live]'),(await REST())];
    await p.screen(START.replace('delete en.mini',"en.mini='drop'"),'.ms-add');
    await p.tap('.ms-add');
    const dr=[pl[0],pl[1],await N('.ms-chip'),(await S())[0]];
    t(lang+': a programme\'s myo-reps are offered with the hint, its drop set stays 40 × 0.7 = 28 -> 27.5',()=>
      is(dr,[1,0,1,{mk:'drop',mini:[[27.5,'']],done:true}]));
    t(lang+': no page errors',()=>is(p.errors,[]));
    await p.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
