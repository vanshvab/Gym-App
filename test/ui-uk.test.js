/* OVERHUMAN — the Ukrainian build has no English interface words on it
   The mirror of test/ui-en.test.js. English is the source language now
   (core/lang.js), so the new failure is the other way round: an English string
   written straight into a screen, or a key with no Ukrainian, shows up in front
   of a Ukrainian reader. A dictionary scan cannot see that; only drawing can.

   Every screen and sheet in test/sweep.js is drawn in Ukrainian with the
   shared lifter fixture, and every Latin word on it is looked up:

     ALLOWED  — words that are the same in every language: product and brand
                names, the abbreviations the app explains with an (i), units,
                file formats. They are never translated, anywhere.
     KNOWN    — Latin words on screen today that are not interface text: the
                fixture's own names (what a person typed is never translated),
                Hevy's own menu path, the titles of cited papers — and the
                real gaps not fixed yet, each said so. This list may only get
                shorter. A word that no longer shows up is reported so it can
                be taken out.

   Anything else fails. Text inside an element marked translate="no" (the HTML
   attribute for exactly this) is skipped.

     node test/ui-uk.test.js                                                  */
const path=require('path');
const {boot}=require('./probe.js');
const {SCREENS:BASE_SCREENS,SHEETS,LANG_SCREENS,LANG_SHEETS}=require('./sweep.js');
const SCREENS=BASE_SCREENS.concat(LANG_SCREENS);

const ALLOWED=new Set([
  'OVERHUMAN','OH','Hevy','Garmin','garmin','MacroFactor','Google','USDA','DRI','Strava','Apple','iPhone',
  'CSV','PDF','zip','https','com','HRV','Body','Battery',
  'MEV','MAV','MRV','RIR','RPE','RP','DL','e1RM','kcal','kg','lb',
  /* The photo estimate names who gets the photos and what it is not: the model, its maker, the scan. */
  'AI','Claude','Anthropic','DEXA',
]);
const KNOWN={
  /* The lifter fixture: plan and day names a person typed, the account name,
     and a packaged food passed to the food page by name. Data, not interface.
     (Exercise names are the catalogue's Ukrainian ones now — exNameIn.) */
  fixture:['Upper','Lower','Heavy','Light','Ivan','Fjordland','Proteinbowl'],
  /* Hevy's own menu, quoted so the person can find the export there. */
  hevyMenu:['Profile','Settings','Export','Data'],
  /* Titles and journals of the papers the phase sheet cites — a citation is
     quoted in its own language. */
  citations:['Bulk','Bulking','Eur','Fast','Gain','Garthe','Helms','How','Like','Med','Nippard','Nuckols','Open',
    'Pro','Sci','Science','Sport','Sports','To','Using','Weight','When','al','an','choose','effective','et','gain',
    'muscle','phase','to'],
  /* Real gaps: catalogue movements with no Ukrainian name yet. */
  gaps:['dragonfly'],
};
const KNOWN_SET=new Set([].concat.apply([],Object.keys(KNOWN).map(k=>KNOWN[k])));

let pass=0,fail=0;
(async()=>{
  const P=await boot({lang:'uk',seed:'lifter'});
  if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const p=P.page, seen=new Set();
  const words=()=>p.evaluate(()=>{
    const out=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
    while((n=w.nextNode())){
      const el=n.parentElement;
      if(!el||el.closest('script,style,[translate="no"]'))continue;
      (n.nodeValue.match(/[A-Za-z][A-Za-z'’-]+/g)||[]).forEach(x=>{if(out.indexOf(x)<0)out.push(x)});
    }
    return out;
  });
  /* Numbers on the screen: Ukrainian writes 84,4, never 84.4, and a minus is
     "−", never a hyphen (test/numbers.test.js has the source side). */
  const numbers=()=>p.evaluate(()=>{
    const out=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
    while((n=w.nextNode())){
      const el=n.parentElement;
      if(!el||el.closest('script,style,[translate="no"]'))continue;
      const s=n.nodeValue;
      if(/\d\.\d/.test(s))out.push('decimal point: '+s.trim().slice(0,60));
      if(/(^|[\s(·:\/])-\d/.test(s))out.push('hyphen for a minus: '+s.trim().slice(0,60));
    }
    return out;
  });
  const report=async what=>{
    const ws=await words(); ws.forEach(x=>seen.add(x));
    const bad=ws.filter(x=>!ALLOWED.has(x)&&!KNOWN_SET.has(x)).concat(await numbers());
    if(!bad.length){pass++;console.log('PASS '+what)}
    else{fail++;console.log('FAIL '+what+': '+bad.slice(0,12).join(' | '))}
  };
  for(const [name,js] of SCREENS){
    try{ await p.evaluate(new Function(js+';ST.planDraft=null;render();')); await p.waitForTimeout(220); await report('screen: '+name) }
    catch(e){ fail++; console.log('FAIL screen: '+name+' — would not draw: '+String(e).slice(0,90)) }
  }
  for(const [name,fn,args] of SHEETS){
    try{
      await p.evaluate(f=>{TAB='me';NAV=[];render();eval(f)},fn+'('+(args||'')+')');
      await p.waitForTimeout(280);
      if(!(await p.evaluate(()=>!!document.querySelector('#scrim'))))continue;   // needs state to open; ui-en lists these
      await report('sheet: '+name);
      await p.evaluate(()=>{if(typeof closeSheet==='function')closeSheet()});
    }catch(e){}
  }
  for(const [name,js] of LANG_SHEETS){
    try{
      await p.evaluate(code=>{TAB='me';NAV=[];render();eval(code)},js);
      await p.waitForTimeout(280);
      if(!(await p.evaluate(()=>!!document.querySelector('#scrim')))){fail++;console.log('FAIL sheet: '+name+' did not open');continue}
      await report('sheet: '+name);
      await p.evaluate(()=>{if(typeof closeSheet==='function')closeSheet();ST.draft=null;CL().token=null;CL().user=null});
    }catch(e){fail++;console.log('FAIL sheet: '+name+' — '+String(e).slice(0,90))}
  }
  if(P.errors.length){fail++;console.log('FAIL the Ukrainian build threw: '+P.errors[0].slice(0,120))}
  else{pass++;console.log('PASS nothing threw while drawing in Ukrainian')}
  const gone=[...KNOWN_SET].filter(x=>!seen.has(x));
  if(gone.length)console.log('\nNo longer on any screen — take out of KNOWN: '+gone.join(', '));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
