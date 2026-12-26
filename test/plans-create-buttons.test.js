/* OVERHUMAN — the create buttons on My programs do not read as a switch

   What the owner saw (Ivan, 14 Dec, a screenshot of My programs with the two
   buttons circled): «Це не зрозуміло чи кнопки чи свічі. І що вони роблять.
   Не очевидно». A black "New program" glued to a grey "New folder", the same
   size side by side, read as a segmented switch, and neither said what it
   makes. He picked mockup A: two separate buttons of the same weight, each
   with a drawing of what it makes in front of its name, a clear gap between.

   Through the running app (test/probe.js), on iPhone SE / 13 / Pro Max, in
   both languages, the screen drawn with a folder and three programmes:
     1. #plnew and #plnewfolder are each a <button>, named "New program" /
        "New folder" by their own text, each opening what it did before;
     2. each carries its own icon: the clipboard with a plus and the folder with a plus,
        told apart by the strokes of their plus;
     3. they are the SAME weight — neither is the primary (black) one, the
        same background — so one is not "the selected half";
     4. there is a gap of at least 12 px (--sp-3) between them, and they do not
        sit in a shared track (no common background around them);
     5. 44 px tall at least, and the label is not cut off.

   On 15 Dec he picked Q1 for the whole screen (a "Quick start" section, then
   a "Programs" section): the two became square icon buttons in the Programs
   header, named for VoiceOver by aria-label. So now: 1 by aria-label, 2 and
   3 as they were, 4 a gap of at least 8 px (--sp-2, the gap of the kit's
   header actions), 5 a 44 × 44 square, and 6 both stand in the Programs
   header.

   On 24 Dec he approved the new screen: one "+" in the page's header, and
   behind it a sheet that says in words what each choice makes. So now: "+"
   and the search are 44 × 44 squares with names; the sheet holds, one tap
   each, a ready-made program, a blank one, one brought over, a new folder and
   an empty workout, each a row of its own with its own icon and two lines of
   text, none the primary one. The folder row opens the form it did before.

     node test/plans-create-buttons.test.js                                 */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
const ok=(c,what)=>is(!!c,true,what);

/* A folder and three programmes, as in Ivan's screenshot. */
const STATE="(function(){const f=planFolderAdd('Cut 2027');const a=programMeso('fb3',null,3),b=programMeso('ppl6',null,6);"+
  "[a,b].forEach(m=>{m.active=false;if(ST.mesos.indexOf(m)<0)ST.mesos.push(m)});planMove(a,f);save();})()";
/* Our own line set (Ivan, 23 Dec): what tells the two apart is the "+" — two strokes that cross, one upright, one level —
   inside a clipboard (a clip on a board) and inside a folder (one outline with its tab). */
const IDS=['plready','plblank','plbring','plnewfolder','plempty'];
const NAME={en:{plready:'Ready-made',plblank:'Blank',plbring:'Bring one over',plnewfolder:'New folder',plempty:'Empty workout'},
  uk:{plready:'Готова',plblank:'Порожня',plbring:'Перенести',plnewfolder:'Нова папка',plempty:'Пусте тренування'}};

(async()=>{
  for(const lang of ['en','uk'])for(const [dev,w,h] of [['se',375,667],['13',390,844],['max',430,932]]){
    const a=await boot({lang,seed:'lifter',state:STATE,page:{viewport:{width:w,height:h}}});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(1)}
    must(await a.value("planFolders().length===1"),'the seed made no folder');
    await a.screen("NAV=[{screen:'plans',params:{}}]",'#plplus');
    const sq=await a.value("['plsearch','plplus'].map(id=>{const b=document.getElementById(id),r=b.getBoundingClientRect();return[b.tagName,!!b.getAttribute('aria-label'),r.width>=44,r.height>=44,!!b.closest('.k-headr')]})");
    is(sq,[['BUTTON',true,true,true,true],['BUTTON',true,true,true,true]],lang+' '+dev+': search and "+" are named squares of at least 44 px in the header');
    await a.page.click('#plplus');await a.page.waitForSelector('#plplusm');await a.page.waitForTimeout(350);
    const m=await a.value(`(function(){
      const out={};
      for(const id of ['plready','plblank','plbring','plnewfolder','plempty']){
        const b=document.getElementById(id), r=b.getBoundingClientRect(), cs=getComputedStyle(b);
        out[id]={tag:b.tagName, name:b.querySelector('.grow').firstChild.textContent.trim(),sub:b.querySelector('.grow small').textContent, onclick:b.getAttribute('onclick'),
          paths:[...b.querySelectorAll('svg path')].map(p=>p.getAttribute('d')),
          primary:b.classList.contains('primary'), bg:cs.backgroundColor, fg:cs.color,
          l:r.left, r:r.right, top:r.top, h:r.height, w:r.width,
          inHead:!!b.closest('#plplusm')};
      }
      return out;})()`);
    const at=lang+' '+dev+': ';
    for(const id of ['plready','plblank','plbring','plnewfolder','plempty']){
      const b=m[id];
      is([b.tag,b.name],['BUTTON',NAME[lang][id]],at+id+' is a button named "'+NAME[lang][id]+'" ');
      ok(b.sub.length>3&&b.sub!==b.name,at+id+' says under its name what it is');
      ok(b.h>=44,at+id+' is at least 44 px tall (got '+b.h+')');
      is(b.inHead,true,at+id+' stands in the sheet of "+"');
    }
    is(new Set(IDS.map(id=>m[id].paths.join())).size,5,at+'five different drawings');
    is(m.plnewfolder.onclick,"closeSheet();go('planFolder')",at+'New folder still opens the folder form');
    is([IDS.some(id=>m[id].primary),new Set(IDS.map(id=>m[id].bg)).size,new Set(IDS.map(id=>m[id].fg)).size],[false,1,1],at+'none is the black primary one — no "selected half": the same background and text colour');
    ok(IDS.every((id,i)=>!i||m[id].top>=m[IDS[i-1]].top+m[IDS[i-1]].h-0.5),at+'each is a row of its own, one under the other');
    ok(a.clean(),at+'nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
