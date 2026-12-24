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

   On 24 Dec, of the live mock-up of the folders («Мені виглядає кльово… можеш
   запускати»): the two carry their names again, a plain plus and the folder
   with a plus, side by side over the list, apart and of the same weight.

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
const PLUS={plnew:['M4.5 12h15','M12 4.5v15'],plnewfolder:['M12 10.5v5.5','M9.25 13.25h5.5']};
const NAME={en:{plnew:'New program',plnewfolder:'New folder'},uk:{plnew:'Нова програма',plnewfolder:'Нова папка'}};

(async()=>{
  for(const lang of ['en','uk'])for(const [dev,w,h] of [['se',375,667],['13',390,844],['max',430,932]]){
    const a=await boot({lang,seed:'lifter',state:STATE,page:{viewport:{width:w,height:h}}});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(1)}
    must(await a.value("planFolders().length===1"),'the seed made no folder');
    await a.screen("NAV=[{screen:'plans',params:{}}]",'#plnew');
    const m=await a.value(`(function(){
      const out={};
      for(const id of ['plnew','plnewfolder']){
        const b=document.getElementById(id), r=b.getBoundingClientRect(), cs=getComputedStyle(b);
        out[id]={tag:b.tagName, name:b.innerText.trim(),cut:b.scrollWidth>b.clientWidth+0.5, onclick:b.getAttribute('onclick'),
          paths:[...b.querySelectorAll('svg path')].map(p=>p.getAttribute('d')),
          primary:b.classList.contains('primary'), bg:cs.backgroundColor, fg:cs.color,
          l:r.left, r:r.right, top:r.top, h:r.height, w:r.width,
          inHead:!!b.closest('.pllib')};
      }
      const p=document.getElementById('plnew').parentElement, pb=getComputedStyle(p).backgroundColor;
      out.sameParent=p===document.getElementById('plnewfolder').parentElement;
      out.track=!/rgba\\(0, 0, 0, 0\\)|transparent/.test(pb);
      return out;})()`);
    const at=lang+' '+dev+': ';
    for(const id of ['plnew','plnewfolder']){
      const b=m[id];
      is([b.tag,b.name],['BUTTON',NAME[lang][id]],at+id+' is a button named "'+NAME[lang][id]+'" by its own text');
      ok(PLUS[id].every(d=>b.paths.indexOf(d)>=0),at+id+' carries its own icon ('+(id==='plnew'?'plus':'folder-plus')+')');
      ok(b.h>=44&&!b.cut,at+id+' is at least 44 px tall and its name is whole (got '+b.w+'x'+b.h+')');
      is(b.inHead,true,at+id+' stands over the list of programs');
    }
    is(m.plnew.onclick,"planNewSheet('')",at+'New program still opens the choice of how to make one');
    is(m.plnewfolder.onclick,"go('planFolder')",at+'New folder still opens the folder form');
    is([m.plnew.primary,m.plnewfolder.primary],[false,false],at+'neither is the black primary one — no "selected half"');
    is(m.plnew.bg,m.plnewfolder.bg,at+'both have the same background');
    is(m.plnew.fg,m.plnewfolder.fg,at+'both have the same text colour');
    const gap=Math.min(Math.abs(m.plnewfolder.l-m.plnew.r),Math.abs(m.plnew.l-m.plnewfolder.r));
    ok(gap>=8,at+'a clear gap between them, at least 8 px (got '+gap+')');
    is(m.track,false,at+'no shared track drawn behind the two');
    ok(a.clean(),at+'nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
