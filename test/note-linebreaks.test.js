/* OVERHUMAN — a programme's note keeps the lines it was typed in

   Ivan, 14 Dec: "In program notes, e.g. a warm-up, I format the text — a column, indents, 1, 2, 3 points. When I
   save, it all becomes one line." The note field was a one-line input, planNoteClean ran .replace(/\s+/g,' ') over
   the whole note, and the plan sheet drew the text without its line breaks.

   The note below is a warm-up of his shape: a heading, three numbered points, one indented sub-line, a blank line
   between. Walked the way a person does it, through the running app: the plan's menu, "Colour, icon and note", the
   text typed with Enter, Save, the menu opened again; then a real reload, and a merge from another device's
   snapshot. The expected text is the one typed, not what the code returns. The goal stays one line.

     node test/note-linebreaks.test.js                                   */
const fs=require('fs'),path=require('path');
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const is=(a,b,what)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x===y){pass++;console.log('PASS '+what)}else{fail++;console.log('FAIL: '+what+'\n  got  '+x+'\n  want '+y)}};

const LINES=['Warm-up','1. 5 min bike','2. Band pull-aparts 2x15','   elbows high','','3. Two light sets'];
const NOTE=LINES.join('\n');

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'none',state:"activateMeso(programMeso('ppl6',null,6));"});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page, tap=async(sel,ms)=>{must(await p.$(sel),'nothing to tap at '+sel);await p.click(sel);await p.waitForTimeout(ms||300)};
    const id=await a.value("ST.mesos.find(m=>m.active).id"), M="ST.mesos.find(m=>m.id==='"+id+"')";
    await a.value("(NAV=[{screen:'plans',params:{}}],render(),1)");await p.waitForTimeout(300);
    await tap('.plrow[data-plan="'+id+'"]');await tap('#plvmore');
    await tap('#scrim [data-act="sliders"]');
    is(await a.value("document.querySelector('#pl_note').tagName"),'TEXTAREA',lang+': the note is typed into a field of several lines');
    await p.click('#pl_note');
    for(let i=0;i<LINES.length;i++){if(i)await p.keyboard.press('Enter');if(LINES[i])await p.keyboard.type(LINES[i])}
    is(await a.value("document.querySelector('#pl_note').value"),NOTE,lang+': Enter made new lines in the field');
    await tap('#pl_save');
    is(await a.value("planLook("+M+").note"),NOTE,lang+': what is stored is what was typed — lines, indent, the blank line');
    await a.value("(NAV=[{screen:'plans',params:{}}],render(),1)");await p.waitForTimeout(300);
    await tap('.plrow[data-plan="'+id+'"]');await tap('#plvmore');
    is(await a.value("(function(){const e=document.querySelector('#plannote');return[e.innerText,getComputedStyle(e).whiteSpace]})()"),[NOTE,'pre-wrap'],lang+': the plan menu draws every line, the indent kept');
    is(await a.value("document.querySelector('#plannote').getBoundingClientRect().height>5*parseFloat(getComputedStyle(document.querySelector('#plannote')).lineHeight)"),true,lang+': the note stands on six lines, not one');
    await a.value("(closeSheet(),1)");
    /* the edit screen opens with the same text, and an untouched Save keeps it */
    await a.value("(go('planLook',{id:'"+id+"'}),1)");await p.waitForTimeout(300);
    is(await a.value("document.querySelector('#pl_note').value"),NOTE,lang+': the edit screen opens with the lines');
    await a.value("(back(),1)");
    /* Windows line ends and edges: \r\n is one newline, blank lines before and spaces after go, the inside is untouched */
    is(await a.value("planNoteLines("+JSON.stringify('\r\n  \r\n'+NOTE.replace(/\n/g,'\r\n')+'  \n\n')+")"),NOTE,lang+': \\r\\n becomes \\n, blank edges go');
    is(await a.value("planNoteLines('x'.repeat(PLAN_NOTE_MAX+50)).length"),await a.value("PLAN_NOTE_MAX"),lang+': the length is still capped');
    /* the goal is one line, as before */
    await a.value("(planLookSet("+M+",{goal:'Bench\\n100 kg'}),1)");
    is(await a.value("planLook("+M+").goal"),'Bench 100 kg',lang+': the goal stays one line');
    /* a real reload */
    await p.reload({waitUntil:'load'});await p.waitForTimeout(800);
    is(await a.value("planLook("+M+").note"),NOTE,lang+': after a reload the note has the same lines');
    /* another device: its snapshot is merged in; the text comes out whole */
    const snap=await a.value("JSON.stringify(syncSnapshot())");
    await a.value("(function(){syncApply(syncCombine(JSON.parse("+JSON.stringify(snap)+")));return 1})()");
    is(await a.value("planLook("+M+").note"),NOTE,lang+': merged from another device the note has the same lines');
    await a.close();
  }
  /* the logger's exercise note (typed in a textarea already) is drawn with its lines too */
  const src=f=>fs.readFileSync(path.join(__dirname,'..','public','js','ui',f),'utf8');
  is(/class="exnote has"[^;]*<span class="k-note">/.test(src('screen-train.js')),true,'the logger draws the exercise note with .k-note');
  const css=fs.readFileSync(path.join(__dirname,'..','public','index.html'),'utf8');
  is(/\.k-note\{[^}]*white-space:pre-wrap/.test(css),true,'.k-note keeps line breaks');
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
