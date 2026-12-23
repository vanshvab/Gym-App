/* OVERHUMAN — Import files takes a file of any kind (Ivan, 21 Dec: «Excel та всі інші типи
   документів повинні приймати, з TXT, там, я не знаю, EPUB, що завгодно»).

   What a person saw: a file the picker did not know (a workbook, then anything that was not
   CSV) imported nothing and said nothing. Now the kind is read from the file's first bytes,
   never its name: an archive, a workbook (.xlsx, .xls, .ods), a PDF, a Word, OpenDocument or
   EPUB document, JSON, XML, HTML, plain text, a picture. A table in it that an adapter knows
   comes in through the one pipeline like a CSV file; a document with none is offered to the
   AI read, with consent asked in place; anything else is refused with a reason. Never nothing.

   The files are built by test/fixtures/any-file/make.js from the de-identified real Hevy
   export and the real program of test/import-fixtures.js. Each goes through the real file
   control of the running app (test/probe.js), in English and in Ukrainian.
     node test/import-any-file.test.js                                                  */
const fs=require('fs'),os=require('os'),path=require('path');
const {boot}=require('./probe.js');
const MK=require('./fixtures/any-file/make.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const DIR=fs.mkdtempSync(path.join(os.tmpdir(),'oh-any-'));
const PATHS=MK.build(DIR);
const NAMES=Object.keys(MK.FILES);
const head=n=>Array.from(fs.readFileSync(PATHS[n]).subarray(0,8));

/* what the page made of the picked files, by the name each one was picked as */
const summary=pg=>pg.evaluate(()=>IMP.files.map(f=>({name:f.name,status:f.status,app:f.app||'',doc:f.doc?f.doc.kind:null,pages:f.doc?f.doc.pages:0,err:f.err||null})));
async function pick(P,names){
  await P.page.evaluate(()=>{IMP=null;NAV=[];render();importFilesSheet()});await P.page.waitForSelector('#view #imp_f',{state:'attached'});   // a screen of its own since 23 Dec
  await P.page.setInputFiles('#imp_f',names.map(n=>PATHS[n]));
  /* the preview is drawn once every file is read: it names each picked file */
  await P.page.waitForFunction(n=>typeof IMP!=='undefined'&&IMP&&IMP.files&&IMP.files.length>=n&&!!document.querySelector('#scrim .sheet'),names.length,{timeout:30000});
  await P.page.waitForTimeout(200);
  return summary(P.page);
}
const mine=(files,n)=>files.filter(f=>f.name===n||f.name.indexOf(n+' › ')===0);

(async()=>{
  for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang:lang,seed:'none'})}catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page;

    if(lang==='en'){
      await t('the kind of a file is read from its first bytes, never its name',async()=>{
        const kinds=await pg.evaluate(h=>Object.keys(h).map(n=>[n,fileMagic(h[n])]),Object.fromEntries(NAMES.map(n=>[n,head(n)])));
        const want={'workouts.docx':'zip','workouts.odt':'zip','workouts.ods':'zip','workouts':'zip','program.docx':'zip','program.odt':'zip','program.epub':'zip',
          'table.numbers':'zip','workouts.xls':'ole','program.pdf':'pdf','photo.jpg':'media','clip.mp4':'media'};
        kinds.forEach(([n,k])=>eq(k,want[n]||'text',n+': '));
      });
      await t('a document\'s text keeps its lines, and its table rows come out as tab-separated cells',async()=>{
        const r=await pg.evaluate(o=>({docx:docTables(docxText(o.docx)),odt:docTables(docxText(o.odt)),
          html:htmlText(o.xhtml),spine:epubSpine(o.opf,o.root)}),
          {docx:MK.docxXml({lines:['Training log'],table:MK.TABLE}),odt:MK.odtXml({lines:['Training log'],table:MK.TABLE}),
           xhtml:MK.xhtml(MK.DAYS[0]),opf:MK.epubOpf(),root:MK.EPUB_ROOT});
        /* every row as wide as the header: an empty cell, last ones included, stays a cell */
        const tsv=MK.TABLE.map(row=>row.map(c=>String(c).trim()).join('\t')).join('\n');
        eq(r.docx,[tsv],'Word: ');
        eq(r.odt,[tsv],'OpenDocument: ');
        eq(r.html,MK.DAYS[0].join('\n'),'an EPUB chapter (the <style> in its head is not text): ');
        eq(r.spine,MK.DAYS.map((d,i)=>'OEBPS/text/day'+(i+1)+'.xhtml'),'the spine\'s order, though the manifest lists them backwards: ');
      });
      await t('JSON records are a table; text with a NUL or unreadable bytes is not text',async()=>{
        const r=await pg.evaluate(o=>({tbl:parseTable(jsonTable(o.json)),none:jsonTable('{"a":1}'),bin:looksBinary('ab\u0000cd'),
          garbled:looksBinary('\ufffd\ufffdab'),uk:looksBinary(o.uk)}),{json:fs.readFileSync(PATHS['workouts.json'],'utf8'),uk:'Жим лежачи 4×6, тяга 4×8'});
        eq(r.tbl.raw,MK.HEAD,'the header, in the records\' key order: ');
        eq(r.tbl.rows.length,MK.FIRST.length,'a row per record: ');
        eq(r.none,null,'an object with no list of records: ');
        eq([r.bin,r.garbled,r.uk],[true,true,false],'NUL, U+FFFD, Ukrainian text: ');
      });
    }

    await t(lang+': every kind of file is read, offered to the AI read, or refused with a reason',async()=>{
      const files=await pick(P,NAMES);
      const msg=await pg.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,t(k)])),['imp.numbersBad','imp.binaryNo','imp.mediaNo','imp.empty']);
      NAMES.forEach(n=>{
        const w=MK.FILES[n].want, got=mine(files,n);
        ok(got.length>=1,n+' is not on the list at all: '+JSON.stringify(files.map(f=>f.name)));
        if(w.app){ok(got.some(f=>(f.status==='ready'||f.status==='confirm')&&f.app===w.app),n+' was not read as '+w.app+': '+JSON.stringify(got))}
        else if(w.doc){eq(got.map(f=>[f.status,f.doc]),[['doc',w.doc]],n+': ');if(w.pages)eq(got[0].pages,w.pages,n+' pages: ')}
        else eq(got.map(f=>f.err),[msg[w.err]],n+': ');
      });
      /* on the screen: a card per document, with its way on */
      const cards=await pg.evaluate(()=>[...document.querySelectorAll('#scrim .imp-doc')].map(c=>[c.dataset.kind,!!c.querySelector('button[onclick^="importDocAi("]')]));
      eq(cards.map(c=>c[0]).sort(),NAMES.filter(n=>MK.FILES[n].want.doc).map(n=>MK.FILES[n].want.doc).sort(),'document cards: ');
      ok(cards.every(c=>c[1]),'a document card has no Read with AI button');
      if(!P.clean())throw new Error('page errors: '+P.errors.join(' | '));
    });

    await t(lang+': a file that wasn\'t recognised imported nothing and said nothing',async()=>{
      const files=await pick(P,['unknown.bin']);
      const want=await pg.evaluate(()=>t('imp.binaryNo'));
      eq(files.map(f=>f.err),[want],'what the file is refused with: ');
      const shown=await pg.evaluate(()=>document.querySelector('#scrim .sheet').textContent);
      ok(shown.indexOf(want)>=0,'the reason is not on the screen: '+shown.slice(0,300));
      ok(await pg.$('#scrim button[onclick="importFilesSheet()"]'),'no way to pick another file');
    });

    await t(lang+': Read with AI asks for consent first and sends nothing without it; given, it reads the document\'s text',async()=>{
      await pg.evaluate(()=>{ST.settings.aiImport={v:false,at:Date.now()};save()});
      const files=await pick(P,['program.epub']);
      eq(files.map(f=>f.doc),['epub']);
      await pg.evaluate(()=>{window.__read=[];readProgramText=async function(text){window.__read.push(text);throw{why:'down'}}});
      await pg.click('#scrim .imp-doc button');
      await pg.waitForSelector('#scrim button[onclick="piConsentYes()"]',{timeout:5000});
      eq(await pg.evaluate(()=>window.__read.length),0,'read before consent: ');
      await pg.click('#scrim button[onclick="piConsentYes()"]');
      await pg.waitForFunction(()=>window.__read.length>0,null,{timeout:5000});
      const text=await pg.evaluate(()=>window.__read[0]);
      eq(text.split('\n'),MK.LINES,'the text handed to the reader: ');
      await pg.evaluate(()=>{ST.settings.aiImport={v:false,at:Date.now()};save()});
    });

    if(lang==='en')await t('a workout table inside a Word file comes in through the one pipeline and is still there after a reload',async()=>{
      await pg.reload();
      await pg.waitForFunction(()=>typeof ST!=='undefined'&&typeof importFilesSheet==='function'&&!!document.querySelector('#tabbar'));
      const before=await pg.evaluate(()=>(ST.sessions||[]).length);
      const files=await pick(P,['workouts.docx']);
      eq(files.map(f=>[f.status,f.app]),[['ready','Hevy']]);
      await pg.evaluate(()=>importGo());
      await pg.waitForTimeout(400);
      await pg.evaluate(()=>closeSheet());
      await pg.reload();
      await pg.waitForFunction(()=>typeof ST!=='undefined'&&!!document.querySelector('#tabbar'));
      const s=await pg.evaluate(()=>(ST.sessions||[]).map(x=>({date:x.date,src:x.src||null,imp:!!x.imp})));
      eq(s.length-before,1,'one workout: ');
      eq([s[s.length-1].date,s[s.length-1].src,s[s.length-1].imp],['2026-03-29','Hevy',true],'the workout, its source (the app, as What came from where names it), its import batch: ');
    });
    await P.close();
  }
  fs.rmSync(DIR,{recursive:true,force:true});
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
