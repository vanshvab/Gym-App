/* OVERHUMAN — DataMatrix and QR (GS1 Digital Link) on fresh food

   What Ivan saw (iPhone, 7 Dec): the scanner did not find Norfersk
   Karbonadedeig at all. Fresh meat carries no EAN, only a GS1 DataMatrix
   holding the product number 07020097009833 with the batch and the date;
   the reader looked for retail barcodes only.

   Checked here:
     1. gtinFrom() on every form a code is read as — plain digits, GS1 HRI
        "(01)…(17)…", raw GS1 with FNC1, with a symbology id, GS1 Digital
        Link on any domain — and on a thousand generated GTIN-13s, against a
        check digit computed here independently (GS1 General Specifications
        7.9.1: weights 3,1 from the right, mod 10); a flipped digit inside GS1
        data is no product;
     2. the app's own worker reads the codes in test/fixtures/codes — the
        DataMatrix and the Digital Link QR with Norfersk's real number, drawn
        by zxing-cpp's writer, as printed and pasted small and tilted onto a
        real packet photo — and a recipe QR that holds no product number is
        passed over;
     3. end to end: a code Open Food Facts does not know opens the camera on
        Label with the code kept, the read label is saved under it, and the
        next lookup of the code finds the food on the phone with no network.

     node test/scan-gs1.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const {boot}=require('./probe.js');
const FIX=path.join(__dirname,'fixtures','codes');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

/* The domain function, loaded as the app loads it. */
const SRC=fs.readFileSync(path.join(__dirname,'..','public','js','domain','food.js'),'utf8');
const X={}; vm.createContext(X);
vm.runInContext(SRC.slice(SRC.indexOf('function gtinCheckOk'),SRC.indexOf('return gtinShelf(m[1]);\n}')+26),X);

/* The check digit, from the GS1 General Specifications, written here
   without looking at the app's: from the rightmost data digit leftwards the
   weights are 3, 1, 3, 1, …; the check digit tops the sum up to a multiple of 10. */
function check(data){let s=0;const d=data.split('').reverse();d.forEach((c,i)=>{s+=(+c)*(i%2===0?3:1)});return String((10-s%10)%10)}

(async()=>{
  const N='7020097009833';                 // Norfersk Karbonadedeig, off Ivan's packet
  await t('the number on Ivan\'s packet has a valid check digit (independently)',async()=>eq(check(N.slice(0,12)),N[12]));
  await t('gtinFrom: every form the codes are read as',async()=>{
    const cases=[
      [N,N],
      ['(01)07020097009833(17)261215(10)L4521',N],
      ['\u001d0107020097009833172612151OL4521',N],
      [']d201070200970098331726121510L4521',N],
      ['https://id.gs1.org/01/07020097009833/10/L4521?17=261215',N],
      ['https://qr.norfersk.no/01/07020097009833',N],
      ['https://brand.example/gtin/7020097009833/10/A1',N],
      ['https://www.norfersk.no/oppskrifter',null],
      ['(01)07020097009834',null],
      ['https://id.gs1.org/01/07020097009834',null],
      ['Hello',null],['',null],
    ];
    eq(cases.map(c=>X.gtinFrom(c[0])),cases.map(c=>c[1]));
  });
  await t('gtinFrom: a thousand generated GTIN-13s in every GS1 form, and each with one digit wrong',async()=>{
    let seed=7; const rnd=()=>(seed=(seed*48271)%2147483647)/2147483647;
    for(let i=0;i<1000;i++){
      let d=String(1+Math.floor(rnd()*9)); while(d.length<12)d+=Math.floor(rnd()*10);
      const g=d+check(d), g14='0'+g;
      for(const f of ['(01)'+g14+'(10)X'+i,'\u001d01'+g14+'10X'+i,'https://id.gs1.org/01/'+g14,'https://example.org/01/'+g])
        if(X.gtinFrom(f)!==g)throw new Error(f+' -> '+X.gtinFrom(f));
      const k=1+Math.floor(rnd()*12), bad=g.slice(0,k)+String((+g[k]+1+Math.floor(rnd()*8))%10)+g.slice(k+1);
      if(X.gtinFrom('(01)0'+bad)!==null)throw new Error('a wrong digit read as a product: '+bad);
    }
  });

  const LABEL=JSON.stringify({basis:'g',per100:{kj:525,kcal:125,fat:5.0,sat:2.3,carbs:0.0,sugar:0.0,fiber:null,protein:20.0,salt:0.1},
    portion:null,name:'Norfersk Karbonadedeig',pack:null,confidence:{kj:.95,kcal:.95,fat:.95,sat:.95,carbs:.95,sugar:.95,fiber:0,protein:.95,salt:.95}});
  const wire=async pg=>{
    await pg.route(/world\.openfoodfacts\.org\/api\/v2\/product/,r=>r.fulfill({status:404,contentType:'application/json',
      body:JSON.stringify({code:N,status:0,status_verbose:'product not found'})}));
    await pg.route('**/api/food/label',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({text:LABEL,provider:'claude',model:'claude-haiku-5-5'})}));
  };
  let P;
  try{P=await boot({lang:'en',seed:'lifter',state:"CL().token='test-token';CL().user={id:'u1',handle:'ivan',name:'Ivan'};",wire})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n'+pass+' passed, '+fail+' failed');if(fail)process.exitCode=1;return}
  const pg=P.page, v=e=>P.value(e);
  const readFile=async f=>pg.evaluate(async([b64,type])=>{
    const blob=await (await fetch('data:'+type+';base64,'+b64)).blob();
    const r=await scanRead(await createImageBitmap(blob),true);
    return {texts:r.texts||(r.text?[r.text]:[]),gtin:r.text?scanGtin(r.texts||[r.text]):null};
  },[fs.readFileSync(path.join(FIX,f)).toString('base64'),f.endsWith('.png')?'image/png':'image/jpeg']);

  for(const [f,want] of [['norfersk-datamatrix-gs1.png',N],['norfersk-qr-digital-link.png',N],
    ['norfersk-datamatrix-on-photo.jpg',N],['norfersk-qr-on-photo.jpg',N],['qr-not-gs1.png',null]]){
    await t('the worker reads '+f+(want?' as '+want:' and finds no product number in it'),async()=>{
      const r=await readFile(f);
      if(want===null&&!r.texts.length)throw new Error('the QR was not read at all');
      eq(r.gtin,want,JSON.stringify(r.texts));
    });
  }

  await t('a QR code that names no product says so, instead of «no barcode found»',async()=>{
    await pg.evaluate(()=>{NAV=[];setTab('food');scanSheet('barcode')});await pg.waitForTimeout(200);
    await pg.evaluate(async b64=>{const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
      const f=new File([u],'q.png',{type:'image/png'});scanPhoto({files:[f]})},fs.readFileSync(path.join(FIX,'qr-not-gs1.png')).toString('base64'));
    let m='';for(let i=0;i<40&&!/QR/.test(m);i++){await pg.waitForTimeout(150);m=await v("($('#scanmsg')||{}).textContent||''")}
    eq([/QR/.test(m),/штрихкод|barcode/i.test(m)],[true,true],m);
    await pg.evaluate(()=>{stopScan();closeSheet()});
  });
  /* End to end. Open Food Facts does not know the code: its v2 API answers
     404 with {"code","status":0,"status_verbose":"product not found"}. */
  await t('a code the database does not know offers the label, which opens the camera on Label with the code kept and said',async()=>{
    await pg.evaluate(n=>{ST.food.custom=(ST.food.custom||[]).filter(x=>x.code!==n);NAV=[];setTab('food');lookupCode(n)},N);
    await pg.waitForTimeout(800);
    eq(await v("!!$('#lookup_miss')"),true,'the miss is said');
    await pg.evaluate(()=>$('#miss_label').click());await pg.waitForTimeout(300);
    eq(await v("($('#cam')||{}).getAttribute&&$('#cam').getAttribute('data-mode')"),'label','camera mode');
    eq(await v('LABEL_CODE'),N);
    const msg=await v("($('#scancode')||{}).textContent||''");
    if(msg.indexOf(N)<0)throw new Error('the code is not said: '+msg);
    eq(await v("!!$('#cm_hand')"),true,'typing by hand is offered');
  });
  await t('the label read from the photo is saved under that code',async()=>{
    await pg.evaluate(async()=>{const c=document.createElement('canvas');c.width=c.height=64;c.getContext('2d').fillRect(0,0,64,64);
      const b=await new Promise(r=>c.toBlob(r,'image/jpeg'));readLabel(b)});
    await pg.waitForTimeout(1200);
    eq(await v("!!$('#nf_n')"),true,'the form');
    eq([await v("$('#nf_k').value"),await v("$('#nf_p').value")],['125','20'],'kcal, protein');
    await pg.evaluate(()=>{if(!$('#nf_n').value)$('#nf_n').value='Norfersk Karbonadedeig';saveNewFood()});
    await pg.waitForTimeout(300);
    eq(await v(`(ST.food.custom||[]).filter(x=>x.code==='${N}').length`),1,'saved with the code');
  });
  await t('the next scan of the code finds it on the phone, with no network',async()=>{
    await pg.evaluate(()=>{if(typeof closeSheet==='function')closeSheet();NAV=[];setTab('food')});
    await pg.context().setOffline(true);
    await pg.evaluate(n=>lookupCode(n),N); await pg.waitForTimeout(400);
    await pg.context().setOffline(false);
    eq(await v("NAV.length&&NAV[NAV.length-1].screen"),'portion','opens the food');
    eq(await v("PF&&PF.code"),N);
  });
  await t('switching the camera to Barcode drops the kept code',async()=>{
    await pg.evaluate(n=>{scanSheet('label',{code:n});scanMode('barcode')},N);
    eq([await v('LABEL_CODE'),await v("!!$('#scancode')")],[null,false]);
    await pg.evaluate(()=>{stopScan();closeSheet()});
  });
  await t('no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  if(fail)process.exitCode=1;
})();
