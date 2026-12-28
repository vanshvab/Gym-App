/* OVERHUMAN — a watch exercise the app does not know, in the running app

   What a lifter sees and does (domain/data halves: test/garmin-link.test.js):
   a real strength session from the watch is opened; the movements the table
   cannot name are rows to tap; a tap offers the closest of ours, a search
   through all of them, and "add as new"; whichever is chosen is kept, the
   row reads as a movement of ours, and a real reload keeps it.

   The session is one from the watch export (test/fixtures/made/
   garmin.json), the first strength session with three movements the table does not name. How
   many of its rows should be tappable is counted from the text of
   domain/garmin-ex.js, not from the app's functions.

     node test/garmin-link-ui.test.js
*/
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const GX=fs.readFileSync(path.join(__dirname,'..','public','js','domain','garmin-ex.js'),'utf8');
const lit=n=>JSON.parse(GX.match(new RegExp('const '+n+'=(\\{.*?\\});'))[1]);
const CAT=lit('GX_CAT'), NAME=lit('GX_NAME'), MAP=lit('GX_MAP');
const camel=x=>x.toLowerCase().replace(/_([a-z0-9])/g,(m,c)=>c.toUpperCase());
const NAMED=new Set();
Object.values(MAP).forEach(v=>{if(v.length!==2)return;const c=Object.keys(CAT).find(k=>CAT[k]===v[0]);NAMED.add(c+'|'+Object.keys(NAME[c]).find(k=>NAME[c][k]===v[1]))});
Object.keys(lit('GX_ALSO')).forEach(k=>NAMED.add(k));   // Garmin's other names of the same movements
const F=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','made','garmin.json'),'utf8'));
/* the rows a person can tap: a watch movement with a category and no name of ours, each once */
const OPEN=a=>a.ex.filter(e=>e.cat&&e.cat!=='UNKNOWN'&&!(e.sub&&NAMED.has(camel(e.cat)+'|'+camel(e.sub))));
const ACT=Object.assign({id:'act_gx1'},F.acts.find(a=>a.type==='strength'&&a.ex&&a.ex.length>=5&&OPEN(a).length>=3&&OPEN(a).every(e=>e.sub)&&new Set(OPEN(a).map(e=>e.cat+e.sub)).size===OPEN(a).length));
/* typed by hand: the Ukrainian name a person gives the watch's movement */
const UK_NAME='Моя вправа з годинника';
let NEW=null;
const TAPPABLE=OPEN(ACT).length;

(async()=>{
  for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang,seed:'lifter',clockRun:'2026-12-09T10:00:00',page:{viewport:{width:375,height:740},hasTouch:true,isMobile:true}})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), w=ms=>pg.waitForTimeout(ms);
    const open=async()=>{
      await ev(a=>{NAV=[];closeSheet&&closeSheet();actDetail(a)},ACT.id); await w(250);
      await ev(()=>{const d=document.querySelector('#scrim details');if(d)d.open=true}); await w(100);
    };
    const rows=()=>ev(()=>document.querySelectorAll('#scrim button.k-row').length);
    await ev(a=>{ST.activities=[a];save()},ACT);
    await open();

    await t(lang+': the movements the table cannot name are rows to tap — as many as counted by hand',async()=>{
      ok(TAPPABLE>=3,'the fixture session has too few unknown movements to test with: '+TAPPABLE);
      is(await rows(),TAPPABLE,'tappable rows: ');
    });

    await t(lang+': tapping one offers three of ours, a search and add-as-new — and takes no typing',async()=>{
      await pg.tap('#scrim button.k-row'); await w(300);
      const s=await ev(()=>({rows:document.querySelectorAll('#scrim button.k-row').length,
        btn:document.querySelectorAll('#scrim .k-btn').length,inputs:document.querySelectorAll('#scrim input,#scrim textarea').length,
        scrims:document.querySelectorAll('#scrim').length}));
      is(s.rows,3,'candidates: '); is(s.btn,2,'buttons: '); is(s.inputs,0,'a sheet that takes typing: '); is(s.scrims,1,'popups: ');
      if(lang==='en')ok(!/[а-яіїєґ]/i.test(await ev(()=>document.querySelector('#scrim').innerText)),'Cyrillic in the English sheet');
    });

    let linked;
    await t(lang+': choosing the first is kept, the row becomes a movement of ours, and a reload keeps it',async()=>{
      linked=await ev(()=>{const e=ST.activities[0].ex.find(x=>gxResolve(x).status==='unknown');return{code:gxCode(e),id:gxCandidates(e)[0]}});
      await pg.tap('#scrim button.k-row'); await w(400);
      is(await ev(c=>(ST.exAliases||{})[c]&&ST.exAliases[c].id,linked.code),linked.id,'kept: ');
      is(await rows(),TAPPABLE-1,'tappable rows after: ');
      await pg.reload({waitUntil:'load'}); await w(900);
      is(await ev(c=>JSON.parse(localStorage.getItem(KEY)).exAliases[c].id,linked.code),linked.id,'in storage after reload: ');
      await open(); is(await rows(),TAPPABLE-1,'tappable rows after reload: ');
    });

    await t(lang+': "search all" is the app\'s full-screen search, and what it returns is kept',async()=>{
      await open();
      await pg.tap('#scrim button.k-row'); await w(300);
      await pg.tap('#scrim .k-btn:not(.ghost)'); await w(600);
      ok(await pg.$('#slocal'),'the search screen did not open');
      is(await ev(()=>document.querySelectorAll('#scrim .sheetc').length),0,'a sheet stayed open under the search: ');
      const pick=await ev(()=>{const r=document.querySelector('#slocal .k-row');return r?true:false});
      ok(pick,'the search showed no exercise');
      const before=await ev(()=>Object.keys(ST.exAliases||{}).length);
      await pg.tap('#slocal .k-row'); await w(500);
      is(await ev(()=>Object.keys(ST.exAliases||{}).length),before+1,'the pick was not kept: ');
      is(await rows(),TAPPABLE-2,'tappable rows after: ');
    });

    await t(lang+': "add as new" opens the form already filled from the watch, and saving it links the code',async()=>{
      const code=await ev(()=>{const e=ST.activities[0].ex.find(x=>gxResolve(x).status==='unknown');return gxCode(e)});
      const sub=await ev(()=>{const e=ST.activities[0].ex.find(x=>gxResolve(x).status==='unknown');return e.n});
      await open();                                                    // the list closes whenever the activity is drawn again
      await pg.tap('#scrim button.k-row'); await w(300);
      await pg.tap('#scrim .k-btn.ghost'); await w(500);
      const f=await ev(()=>NX&&{name:NX.name,pri:NX.pri,eq:NX.eq});
      ok(f,'the exercise form did not open');
      is(f.name,sub,'name from the watch: ');
      ok(f.pri.length>0||f.eq,'nothing was filled in from the category');
      /* two names: Garmin's English in the first field, the Ukrainian typed beside it */
      const fields=await ev(()=>({en:(document.querySelector('#nx_name')||{}).value,uk:!!document.querySelector('#nx_uk'),
        labels:[...document.querySelectorAll('label')].map(l=>l.innerText.trim())}));
      is(fields.en,sub,'English name field: ');
      ok(fields.uk,'no Ukrainian name field');
      ok(fields.labels.includes(lang==='en'?'Name in English':'Назва англійською'),'first label: '+fields.labels.join(' | '));
      ok(fields.labels.includes(lang==='en'?'Name in Ukrainian':'Назва українською'),'second label: '+fields.labels.join(' | '));
      const n0=await ev(()=>ST.customEx.length);
      await ev(()=>{nxTrack('wr');if(!NX.eq)nxEq('other');if(!NX.t)nxType('isolation');if(!NX.pri.length)nxPri('back')});
      await pg.tap('#nx_uk'); await pg.keyboard.type(UK_NAME); await w(200);
      is(await ev(()=>NX.uk),UK_NAME,'typed: ');
      await pg.tap('#nx_save'); await w(700);
      is(await ev(()=>ST.customEx.length),n0+1,'the exercise was not made: ');
      const id=await ev(c=>ST.exAliases[c]&&ST.exAliases[c].id,code);
      ok(/^u_/.test(String(id)),'the code is not linked to the new exercise: '+id);
      const x=await ev(i=>{const e=exById(i);return{custom:e.custom,en:e.en,uk:e.uk}},id);
      is(x,{custom:true,en:sub,uk:UK_NAME},'kept: ');
      NEW={id,code};
    });

    await t(lang+': after a reload the new movement is named in this language — English never shows Cyrillic',async()=>{
      await pg.reload({waitUntil:'load'}); await w(900);
      const x=await ev(i=>{const e=exById(i);return e&&{uk:e.uk,en:e.en,shown:exShown(e)}},NEW.id);
      ok(x,'the exercise is gone after reload');
      is(x.shown,lang==='en'?x.en:UK_NAME,'shown: ');
      await open();
      const txt=await ev(()=>document.querySelector('#scrim').innerText);
      ok(txt.includes(lang==='en'?x.en:UK_NAME),'the activity does not name it: '+txt.slice(0,300));
      if(lang==='en')ok(!txt.includes(UK_NAME),'the Ukrainian name in the English activity');
    });

    await t(lang+': the same codes imported again ask nothing more than before',async()=>{
      const left=await ev(()=>ST.activities[0].ex.filter(x=>gxResolve(x).status==='unknown').length);
      await ev(a=>{ST.activities.push(Object.assign(JSON.parse(JSON.stringify(a)),{id:'act_gx2'}));save()},ACT);
      await ev(()=>{NAV=[];closeSheet&&closeSheet();actDetail('act_gx2')}); await w(250);
      await ev(()=>{const d=document.querySelector('#scrim details');if(d)d.open=true}); await w(100);
      is(await rows(),left,'tappable rows in the second import: ');
      is(left,TAPPABLE-3,'answered so far (pick, search, new): ');
    });

    await t(lang+': no page errors',async()=>{ok(P.clean(),'page errors: '+P.errors.join(' | '))});
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
