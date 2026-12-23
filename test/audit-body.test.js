/* OVERHUMAN — the design audit of 6 Dec, the findings on the body, photos,
   friends and profile screens, each held by what the auditor saw.

     V10  Friends with the server down: "no connection" and no way to retry.
     V12  The body screen had the old text "‹ Назад" instead of the kit's icon Back.
     V1   Ukrainian body screen: "84,4 кг" in the heading next to "84.4" in the field.
     D15  The weight field's only label was its placeholder.
     D12  A photo the list knows but this phone does not have: an empty grey box.
   (D11, the refused camera, is in test/body-photos.test.js; V4, the profile
   sheet, was fixed and is held by test/sheet-steady.test.js.)

   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  for(const lang of ['uk','en']){
    const p=await boot({lang,seed:'none',clock:'2026-12-06T10:00:00',
      state:"ST.profile.bw=[{date:'2026-12-05',kg:84.4}];ST.profile.ms=[{date:'2026-11-29',waist:86.5,neck:40.5}];"+
            "ST.profile.bp=[{date:'2026-11-29',poses:['front']},{date:'2026-11-01',poses:['front']}];"});
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const P=p.page;

    /* V10: every call to the server fails, as with no network. */
    await P.route('**/api/**',r=>r.abort('internetdisconnected'));
    await P.evaluate("CL().token='x';CL().user={handle:'me',name:'Me'};save()");
    await p.screen("TAB='crew';crewSet('friends');CREWDATA={};NAV=[]",'.crewseg');
    await P.waitForSelector('.crewoff',{timeout:5000});
    const off=await P.evaluate("({txt:document.querySelector('.crewoff').innerText,btn:!!document.querySelector('.crewoff .k-btn')})");
    await P.unroute('**/api/**');
    let asked=0; await P.route('**/api/**',r=>{asked++;r.fulfill({status:200,contentType:'application/json',body:'{"friends":[]}'})});
    await P.click('.crewoff .k-btn'); await P.waitForTimeout(400);
    const back=await P.evaluate("!document.querySelector('.crewoff')");
    t(lang+': V10 — no server says why and offers Try again, which loads the list',function(){
      ok(/server|сервер/.test(off.txt),off.txt); ok(off.btn,'no retry button'); ok(asked>0,'the retry asked nothing'); ok(back,'still the error after a good answer');
    });
    await P.evaluate("CL().token=null;CL().user=null;save()");

    await p.screen("NAV=[{screen:'body',params:{}}]",'#hweight');   // Health at Weight since 23 Dec
    const body=await P.evaluate(function(){
      const w=document.querySelector('.bhead b.num').innerText, f=document.getElementById('bwin');
      const tape=[...document.querySelectorAll('.msgrid b.num')].map(b=>b.innerText);
      return{kit:!!document.querySelector('.k-pinrow .k-back'),old:!!document.querySelector('.backlink'),w,place:f.placeholder,label:f.getAttribute('aria-label'),tape};
    });
    t(lang+': V12 — the body screen has the kit\'s icon Back, not the old text link',function(){ok(body.kit,'no kit back');ok(!body.old,'old back link')});
    t(lang+': V1 — the weight and the tape are written the way the language writes them, field and heading alike',function(){
      const sep=lang==='uk'?',':'.';
      ok(body.w.indexOf('84'+sep+'4')===0,'heading '+body.w); is(body.place,'84'+sep+'4','placeholder');
      ok(body.tape.some(x=>x.indexOf('86'+sep+'5')===0),'tape '+body.tape.join(' | '));
    });
    t(lang+': D15 — the weight field has a name of its own',function(){is(body.label,lang==='uk'?'Вага сьогодні, кг':'Weight today, kg')});

    /* D12: the list says 1 Nov has a front photo; this phone has none of them. */
    await p.screen("NAV=[{screen:'body',params:{}},{screen:'bpCmp',params:{}}]",'.bppairs');
    await P.waitForTimeout(400);
    const miss=await P.evaluate("[...document.querySelectorAll('.bppairs .bpnone')].map(e=>e.innerText)");
    t(lang+': D12 — a photo that is on another device says so instead of a grey box',function(){
      is(miss,lang==='uk'?['Це фото на іншому пристрої','Це фото на іншому пристрої']:['This photo is on another device','This photo is on another device']);
    });

    t(lang+': no page errors',function(){is(p.errors.filter(e=>!/Failed to fetch|internet/i.test(e)),[])});
    await p.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
