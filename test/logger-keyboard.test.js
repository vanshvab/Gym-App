/* OVERHUMAN — typing a set in the live workout.

   Ivan's videos:
     7 Dec, "D1 · Upper Heavy": the tab bar stayed over the number pad and the
       header kept its full height; every move between fields made the list
       jump; a tap put a caret in the box, so 80 → 60 meant rubbing digits out.
     15 Dec, "Crunch": «дуже сильно стрибає… дуже дратує людей». Each tap on a
       box and each Next moved the whole list up and down by a row or more,
       also when the box was already in sight; iOS's own bar (^ v ✓) sat over
       its number pad under ours, the two bars and the keys took half the
       screen («Пів екрану зайнято»), "Finish workout" showed through between
       them, and the ⇄ key of our bar did nothing («Кнопка зі стрілочками не
       зробила нічого» — it put last time's number, and Crunch had none).

   The set's boxes are on the app's own pad now (kit.js, data-pad="set"): no
   system keyboard, so no iOS bar, no viewport change and nobody else
   scrolling. On iPhone SE, 13 and Pro Max, dark, both languages:
     - a tap opens the pad, selects the box, takes the tab bar away; the pad
       stands on the bottom edge and covers well under half the screen, and
       nothing of the page shows under or through it;
     - every key of the pad does something;
     - Next walks kg → reps → next set's kg … : a box already in sight does
       not move the page by a pixel, one out of sight is scrolled the least
       that shows it, the header never moves, and the list is not drawn again;
     - what is typed on the pad is in the draft and survives a reload;
     - Hide puts it away and the tab bar is back.
   With reduce-motion nothing slides.
   @serial: it reads the glide frame by frame; with two other browsers beside it, the frames it gets are the load's (scripts/run-tests.js runs it alone, after the rest). */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const DEVICES=[['se',375,667,'uk'],['13',390,844,'en'],['max',430,932,'uk']];

/* The day with every set open, the logger at the top. */
const SETUP=()=>{
  ST.settings.autoWarm=false;ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
  ST.draft.entries.forEach(en=>en.sets.forEach(s=>{s.done=false}));
  const s=ST.draft.entries[0].sets[0];s.w=80;s.reps=8;
  save();TAB='train';NAV=[{screen:'log',params:{}}];render();window.scrollTo(0,0);
};
/* Where everything is: the focused box and its row, the header, the pad, the
   part of the screen they leave free. */
const STATE=()=>{
  const f=document.activeElement, row=f&&f.closest&&f.closest('.setrow'), p=document.getElementById('kpad');
  const hd=document.querySelector('.appbar').getBoundingClientRect(), pr=p&&p.getBoundingClientRect();
  const rr=row&&row.getBoundingClientRect();
  return{id:f&&f.id,y:Math.round(window.scrollY*10)/10,pad:!!p,padOn:document.documentElement.classList.contains('pad'),
    hd:{t:Math.round(hd.top*10)/10,b:Math.round(hd.bottom*10)/10},
    p:pr?{t:pr.top,b:pr.bottom,h:pr.height}:null,h:innerHeight,
    row:rr?{t:rr.top,b:rr.bottom}:null,
    tab:getComputedStyle(document.getElementById('tabbar')).display};
};
/* Is the row of field `id` wholly in the free part (under the header, above the pad)? */
const SEEN=id=>{
  const e=document.getElementById(id), r=e.closest('.setrow').getBoundingClientRect();
  const hb=document.querySelector('.appbar').getBoundingClientRect().bottom, p=document.getElementById('kpad');
  const pt=p?p.getBoundingClientRect().top:innerHeight;
  return r.top>=hb&&r.bottom<=pt;
};

(async()=>{
  for(const [dev,w,h,lang] of DEVICES){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:w,height:h},isMobile:true,hasTouch:true,colorScheme:'dark'}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, at=dev+' · '+lang;
    const settle=()=>pg.waitForTimeout(450);
    const key=async k=>{await pg.tap('#kpad [data-k="'+k+'"]');await pg.waitForTimeout(60)};
    await pg.evaluate(SETUP);await pg.waitForTimeout(300);
    /* The first set where a thumb reaches it: on an SE it starts under the tab bar. */
    await pg.evaluate(()=>{const r=document.querySelector('#sw_0_0').closest('.setrow').getBoundingClientRect();
      window.scrollTo(0,Math.max(0,scrollY+r.top-document.querySelector('.appbar').getBoundingClientRect().bottom-60))});
    await pg.waitForTimeout(150);
    const s00=await pg.evaluate(STATE);
    await pg.tap('#sw_0_0');await settle();
    const s0=await pg.evaluate(STATE);

    await t('a tap on a set\'s weight opens the app\'s pad, not the system keyboard; the tab bar steps aside · '+at,async()=>{
      is(s0.id,'sw_0_0','the box did not take the focus');
      ok(s0.pad&&s0.padOn,'the pad did not open');
      is(await pg.evaluate(()=>document.querySelector('#sw_0_0').getAttribute('inputmode')),'none','the system keyboard would rise');
      is(s0.tab,'none','the tab bar is still there');
    });
    await t('the pad stands on the bottom edge and takes well under half the screen (Ivan: «Пів екрану зайнято») · '+at,async()=>{
      ok(Math.abs(s0.p.b-s0.h)<=1,'the pad is off the bottom edge: '+s0.p.b+' vs '+s0.h);
      ok(s0.p.h<s0.h*0.4,'the pad takes '+Math.round(s0.p.h)+' of '+s0.h+' px');
    });
    await t('nothing of the page shows under or through the pad ("Finish workout" did) · '+at,async()=>{
      const leak=await pg.evaluate(()=>{
        const p=document.getElementById('kpad'), r=p.getBoundingClientRect(), out=[];
        if(getComputedStyle(p).backgroundColor.replace(/\s/g,'').match(/rgba\(.*,0(\.\d+)?\)$/))out.push('the pad is see-through: '+getComputedStyle(p).backgroundColor);
        for(let y=r.top+1;y<innerHeight;y+=6)for(let x=4;x<innerWidth;x+=40){const e=document.elementFromPoint(x,y);if(e&&!p.contains(e))out.push(Math.round(x)+','+Math.round(y)+' '+(e.id||e.className))}
        return out.slice(0,4)});
      ok(!leak.length,leak.join(' | '));
    });
    await t('the tap did not move the page or the header (the box was in sight) · '+at,async()=>{
      is(s0.y,s00.y,'the page scrolled');
      is(s0.hd,s00.hd,'the header moved');
    });
    await t('a tap selects the box: 6, 0 typed over 80 is 60 · '+at,async()=>{
      await key('6');await key('0');
      is(await pg.evaluate(()=>[document.querySelector('#sw_0_0').value,ST.draft.entries[0].sets[0].w]),['60',60]);
    });
    await t('every key of the set pad does something (the ⇄ button above the keyboard did nothing) · '+at,async()=>{
      const keys=await pg.evaluate(()=>[...document.querySelectorAll('#kpad [data-k]')].map(b=>b.getAttribute('data-k')));
      const dead=[];
      for(const k of keys){
        await pg.tap('#sw_0_0');await settle();
        /* Start from 80 typed, so delete, − and + each have a number to change. */
        await key('8');await key('0');
        const before=await pg.evaluate(()=>({v:document.querySelector('#sw_0_0').value,f:document.activeElement.id,pad:!!document.getElementById('kpad')}));
        await key(k);await pg.waitForTimeout(150);
        const after=await pg.evaluate(()=>({v:document.querySelector('#sw_0_0').value,f:document.activeElement.id,pad:!!document.getElementById('kpad')}));
        if(JSON.stringify(before)===JSON.stringify(after))dead.push(k);
      }
      ok(keys.length>=12,'the pad has no keys to try: '+keys.join(' '));
      is(dead,[],'keys that did nothing');
      ok(keys.length<=16,'more keys than four rows: '+keys.join(' '));
    });
    await t('− and + step the weight by 2.5 kg and the reps by one · '+at,async()=>{
      await pg.tap('#sw_0_0');await settle();await key('8');await key('0');await key('up');
      is(await pg.evaluate(()=>ST.draft.entries[0].sets[0].w),82.5);
      await key('dn');await key('dn');
      is(await pg.evaluate(()=>ST.draft.entries[0].sets[0].w),77.5);
      await pg.tap('#sr_0_0');await settle();await key('8');await key('up');
      is(await pg.evaluate(()=>ST.draft.entries[0].sets[0].reps),9);
    });

    await t('the workout logger jumped every time a set field was focused: Next moves no box already in sight, the least for one out of sight, the header never · '+at,async()=>{
      await pg.evaluate(()=>window.scrollTo(0,0));await pg.waitForTimeout(100);
      await pg.tap('#sw_0_0');await settle();
      const hd0=(await pg.evaluate(STATE)).hd, bad=[];
      let still=0, moved=0;
      for(let i=0;i<12;i++){
        const b=await pg.evaluate(STATE);
        const nx=await pg.evaluate(()=>{const l=[...document.querySelectorAll('#view [data-padgroup="log"]')].filter(x=>x===document.activeElement||!x.hasAttribute('data-padskip'));const n=l[l.indexOf(document.activeElement)+1];return n&&n.id});
        if(!nx)break;
        const seen=await pg.evaluate(SEEN,nx);
        /* The list must not be drawn again: the next row's node is the same one after the move. */
        await pg.evaluate(id=>{document.getElementById(id).closest('.setrow').__mark=1},nx);
        await key('next');await settle();
        const a=await pg.evaluate(STATE);
        if(a.id!==nx){bad.push('Next went to '+a.id+', not '+nx);break}
        if(!(await pg.evaluate(id=>document.getElementById(id).closest('.setrow').__mark===1,nx)))bad.push(nx+': the list was drawn again');
        if(a.hd.t!==hd0.t||a.hd.b!==hd0.b)bad.push(nx+': the header moved '+JSON.stringify(hd0)+' → '+JSON.stringify(a.hd));
        if(seen){still++;if(Math.abs(a.y-b.y)>0.5)bad.push(nx+' was in sight and the page moved '+b.y+' → '+a.y)}
        else{
          moved++;
          if(!(a.row.t>=a.hd.b-0.5&&a.row.b<=a.p.t+0.5))bad.push(nx+' not wholly in sight after the move: '+Math.round(a.row.t)+'…'+Math.round(a.row.b)+' between '+a.hd.b+' and '+Math.round(a.p.t));
          /* The least: it ends just above the pad (8 px gap) when it came from below. */
          else if(a.y>b.y&&Math.abs(a.p.t-8-a.row.b)>1.5)bad.push(nx+' scrolled more than it needed: its row ends '+Math.round(a.p.t-a.row.b)+' px above the pad');
        }
      }
      ok(!bad.length,bad.slice(0,4).join(' | '));
      ok(still>=3,'too few moves to a box in sight to judge: '+still);
      ok(moved>=1,'no move needed a scroll: the walk proves nothing about the least scroll');
    });
    await t('the logger jumped after a weight was typed: typing kg and reps into a set moves nothing above its row · '+at,async()=>{
      await pg.evaluate(()=>{TAB='train';NAV=[{screen:'log',params:{}}];render();window.scrollTo(0,0)});await pg.waitForTimeout(200);
      await pg.tap('#sw_0_1');await settle();
      /* Every box above the row, on the page and in the header, where it stands now. */
      const RECTS=()=>{const row=document.getElementById('sw_0_1').closest('.setrow'), top=row.getBoundingClientRect().top, out={};
        let i=0;[...document.querySelectorAll('.appbar *, #view *')].forEach(e=>{const r=e.getBoundingClientRect();
          if(r.height&&r.bottom<=top+0.5)out[(e.id||e.className||e.tagName)+'#'+(i++)]=[Math.round(r.left*2)/2,Math.round(r.top*2)/2,Math.round(r.width*2)/2,Math.round(r.height*2)/2]});
        return{top:Math.round(top*2)/2,y:scrollY,out}};
      const a=await pg.evaluate(RECTS);
      ok(Object.keys(a.out).length>=20,'too few elements above the row to judge: '+Object.keys(a.out).length);
      for(const k of ['1','0','2','.','5','5','del','up','dn','next','1','2','dn','up'])await key(k);
      await settle();
      const b=await pg.evaluate(RECTS), moved=[];
      for(const k in a.out)if(!b.out[k]||JSON.stringify(a.out[k])!==JSON.stringify(b.out[k]))moved.push(k+' '+JSON.stringify(a.out[k])+' → '+JSON.stringify(b.out[k]||'gone'));
      is(await pg.evaluate(()=>[ST.draft.entries[0].sets[1].w,ST.draft.entries[0].sets[1].reps]),[102.5,12],'what was typed');
      is([b.top,b.y],[a.top,a.y],'the row or the page moved');
      ok(!moved.length,moved.length+' moved: '+moved.slice(0,3).join(' | '));
    });
    await t('a tap on last time\'s numbers puts them in the row (the ⇄ key did nothing) · '+at,async()=>{
      await pg.evaluate(()=>{const s=ST.draft.entries[0].sets[2];s.w='';s.reps='';save();TAB='train';NAV=[{screen:'log',params:{}}];render();window.scrollTo(0,0)});await pg.waitForTimeout(200);
      const want=await pg.evaluate(()=>{const p=lastPerf(ST.draft.entries[0].exId,ST.draft.id).entry.sets.filter(x=>!x.warm)[2];return[p.w,p.reps]});
      ok(want[0]>0&&want[1]>0,'the seed has no last time for set 3: '+want);
      await pg.evaluate(()=>document.querySelector('#sw_0_2').closest('.setrow').querySelector('button.prev').scrollIntoView({block:'center'}));
      await pg.tap('#sw_0_2 >> xpath=ancestor::div[contains(@class,"setrow")]//button[contains(@class,"prev")]');await pg.waitForTimeout(150);
      is(await pg.evaluate(()=>[ST.draft.entries[0].sets[2].w,ST.draft.entries[0].sets[2].reps]),want,'the set');
      is(await pg.evaluate(()=>[document.querySelector('#sw_0_2').value,document.querySelector('#sr_0_2').value].map(Number)),want,'the boxes');
    });
    await t('what is typed on the pad is in the draft and survives a reload · '+at,async()=>{
      await pg.evaluate(()=>window.scrollTo(0,0));
      await pg.tap('#sr_0_1');await settle();await key('1');await key('2');
      await pg.reload();await pg.waitForFunction(()=>typeof ST!=='undefined'&&ST.draft,null,{timeout:10000});
      is(await pg.evaluate(()=>ST.draft.entries[0].sets[1].reps),12);
    });
    await t('Hide puts the pad away and the tab bar is back on the bottom edge · '+at,async()=>{
      await pg.evaluate(()=>{TAB='train';NAV=[{screen:'log',params:{}}];render();window.scrollTo(0,0)});await pg.waitForTimeout(200);
      await pg.tap('#sw_0_0');await settle();await key('hide');await settle();
      const r=await pg.evaluate(()=>{const b=document.getElementById('tabbar');return{pad:!!document.getElementById('kpad'),on:document.documentElement.classList.contains('pad'),d:getComputedStyle(b).display,b:Math.round(b.getBoundingClientRect().bottom),h:innerHeight}});
      ok(!r.pad&&!r.on&&r.d!=='none'&&Math.abs(r.b-r.h)<=1,JSON.stringify(r));
    });
    await t('nothing threw · '+at,async()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }

  /* Reduce-motion: nothing slides, the move is at once. */
  {
    const P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:375,height:667},isMobile:true,hasTouch:true,reducedMotion:'reduce'}});
    const pg=P.page;
    await pg.evaluate(SETUP);await pg.waitForTimeout(300);
    await t('reduce-motion: the pad does not slide, a move to a set out of sight is at once',async()=>{
      await pg.tap('#sw_0_0');await pg.waitForTimeout(50);
      is(await pg.evaluate(()=>getComputedStyle(document.getElementById('kpad')).animationName),'none','the pad still slides');
      /* Next until the page has to move, then the frames after that tap. */
      let y0=null;
      for(let i=0;i<14;i++){
        const nx=await pg.evaluate(()=>{const l=[...document.querySelectorAll('#view [data-padgroup="log"]')];return l[l.indexOf(document.activeElement)+1]?.id});
        if(!nx)break;
        if(!(await pg.evaluate(SEEN,nx))){y0=await pg.evaluate(()=>scrollY);
          /* Every frame from the tap on: the first one already at the end, then still. */
          await pg.evaluate(()=>{window.__fr=[];const k=document.querySelector('#kpad [data-k="next"]');
            k.addEventListener('pointerup',function go(){k.removeEventListener('pointerup',go);
              requestAnimationFrame(function f(){__fr.push(scrollY);if(__fr.length<8)requestAnimationFrame(f)})})});
          await pg.tap('#kpad [data-k="next"]');await pg.waitForTimeout(400);
          const fr=await pg.evaluate(()=>__fr);
          ok(fr.length>=6&&fr[0]!==y0,'the page did not move at once: '+y0+' → '+fr.join(','));
          ok(fr.every(x=>x===fr[0]),'the page was still moving: '+fr.join(','));
          break}
        await pg.tap('#kpad [data-k="next"]');await pg.waitForTimeout(80);
      }
      ok(y0!=null,'no move needed a scroll');
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
