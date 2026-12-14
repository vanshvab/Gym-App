/* OVERHUMAN — a note keeps the lines it was typed in

   Ivan, 14 Dec: "In program notes, e.g. a warm-up, I format the text — a column, indents, 1, 2, 3 points. When I
   save, it all becomes one line." planNoteClean ran .replace(/\s+/g,' ') over the whole note, so every newline and
   every indent went; the sheet then drew the text without line breaks.

   The note below is a real warm-up of his shape: a heading, three numbered points, one indented sub-line, a blank
   line between. Walked the way a person does it, through the running app: type it in the programme's look screen,
   save, read what is stored, open the plan sheet (drawn with the same lines), reload for real, then merge it from
   another device's snapshot (syncCombine + syncApply). The expected text is the one typed, not what the code returns.
   The logger's note line and the kit class are checked too: they draw with white-space: pre-wrap. */
const fs=require('fs'),path=require('path');
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const is=(a,b,what)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x===y)pass++;else{fail++;console.log('FAIL: '+what+'\n  got  '+x+'\n  want '+y)}};

const NOTE='Warm-up\n1. 5 min bike\n2. Band pull-aparts 2x15\n   keep the elbows high\n\n3. Two light sets of the first lift';
const CRLF=NOTE.replace(/\n/g,'\r\n');

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'lifter'});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page, tap=async(sel,ms)=>{must(await p.$(sel),'nothing to tap at '+sel);await p.click(sel);await p.waitForTimeout(ms||220)};
    const UL=await a.value("ST.mesos.find(m=>m.active).id");
    await tap('.plrow[data-plan="'+UL+'"]').catch(async()=>{await a.value("go('plans')");await p.waitForTimeout(300);await tap('.plrow[data-plan="'+UL+'"]')});
    await tap('#scrim [data-act="sliders"]',280);
    is(await a.value("document.querySelector('#pl_note').tagName"),'TEXTAREA',lang+': the note is typed into a textarea, so Enter makes a new line');
    await p.fill('#pl_note',NOTE);await tap('#pl_save',300);
    is(await a.value("planLook(ST.mesos.find(m=>m.id==='"+UL+"')).note"),NOTE,lang+': what is stored is what was typed — lines, indent, the blank line');
    await tap('.plrow[data-plan="'+UL+'"]');
    is(await a.value("(function(){const e=document.querySelector('#plannote');return[e.innerText.trim(),getComputedStyle(e).whiteSpace]})()"),[NOTE,'pre-wrap'],lang+': the plan sheet draws every line, indent kept');
    await a.value("(closeSheet(),1)");
    /* Windows line ends and edges: \r\n is one newline, the ends are trimmed, the inner text is not touched */
    is(await a.value("planNoteClean("+JSON.stringify('\r\n\r\n'+CRLF+'  \n\n')+")"),NOTE,lang+': \\r\\n becomes \\n, blank edges and trailing space go');
    is(await a.value("planNoteClean('a\\n  b')"),'a\n  b',lang+': an indent inside the text is kept');
    is(await a.value("planNoteClean('x'.repeat(PLAN_NOTE_MAX+50)).length"),await a.value("PLAN_NOTE_MAX"),lang+': the length is still capped');
    /* a real reload */
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    is(await a.value("planLook(ST.mesos.find(m=>m.id==='"+UL+"')).note"),NOTE,lang+': after a reload the note has the same lines');
    /* another device: its snapshot (this note, as stored) is merged in; the text must come out whole */
    const snap=await a.value("JSON.stringify(syncSnapshot())");
    await a.value("(function(){syncApply(syncCombine(JSON.parse("+JSON.stringify(snap)+")));return 1})()");
    is(await a.value("planLook(ST.mesos.find(m=>m.id==='"+UL+"')).note"),NOTE,lang+': merged from another device the note has the same lines');
    await a.close();
  }
  /* the kit class and the places that draw a person's note */
  const css=fs.readFileSync(path.join(__dirname,'..','public','index.html'),'utf8');
  is(/\.k-note\{[^}]*white-space:pre-wrap[^}]*overflow-wrap:anywhere/.test(css),true,'the kit has .k-note with pre-wrap and overflow-wrap:anywhere');
  const src=f=>fs.readFileSync(path.join(__dirname,'..','public','js','ui',f),'utf8');
  is(/class="exnote has"[^;]*<span class="k-note">/.test(src('screen-train.js')),true,'the logger draws the exercise note with .k-note');
  is(/id="plannote" class="sm k-note"/.test(src('plan-sheet.js')),true,'the plan sheet draws the programme note with .k-note');
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
