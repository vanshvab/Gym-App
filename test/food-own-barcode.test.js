/* OVERHUMAN — a barcode linked to an own food (28 Dec: «немає прив'язки до штрих-коду … щоб я не вводила ту ж саму
   страву кожен раз»). A food typed in by hand from its label carried no code, so every scan of the same packet asked
   for it again. Now the form has a barcode field, typed or read by the camera, and the next scan opens the food.

     node test/food-own-barcode.test.js                                     */
const {boot}=require('./probe.js');
/* No network to the shop database (wire): a code found must be found on this phone. */
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+(e&&e.message));fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
/* Norfersk Karbonadedeig, the packet of 7 Dec (test/scan-gs1.test.js): a real EAN-13 with a valid check digit. */
const EAN='7020097009833', EAN2='5000112637922';
(async()=>{
  const P=await boot({lang:'uk',seed:'none',wire:async page=>{await page.route(/openfoodfacts/,r=>r.abort())},page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const p=P.page;
  const ev=(f,a)=>p.evaluate(f,a);
  const set=(id,v)=>ev(([id,v])=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},[id,v]);
  const reset=()=>ev(()=>{ST.food.custom=[];ST.food.fav=[];ST.food.recent=[];save();closeSheet()});

  await t('a product typed from its label, with its barcode typed in, opens on the next scan',async()=>{
    await reset();
    await ev(()=>newFoodSheet());
    is(await ev(()=>!!document.getElementById('nf_b')&&!!document.getElementById('nf_scan')),true,'the barcode field and its scan button');
    await p.fill('#nf_n','Сир кисломолочний 5%');await set('nf_k','121');await set('nf_p','17');await set('nf_b',EAN);
    await ev(()=>saveNewFood());await p.waitForTimeout(200);
    is(await ev(()=>(ST.food.custom||[]).map(f=>[f.name,f.code,f.per.kcal])),[['Сир кисломолочний 5%',EAN,121]],'saved');
    await ev(()=>{closeSheet();PF=null});
    await ev(c=>lookupCode(c),EAN);await p.waitForTimeout(200);
    is(await ev(()=>[PF&&PF.name,!!document.getElementById('lookup_wait')]),['Сир кисломолочний 5%',false],'the scan opened it, no search');
    /* the 12-digit UPC reading of the same packet is the same food */
    is(await ev(c=>(foodByCode(c)||{}).name,'0'+EAN),'Сир кисломолочний 5%','with a leading zero');
  });

  await t('the camera reads the code into the form and keeps what was typed',async()=>{
    await reset();
    await ev(()=>newFoodSheet());
    await p.fill('#nf_n','Хумус');await set('nf_k','250');await set('nf_f','18');await set('nf_s','40');
    await ev(()=>nfScan());await p.waitForTimeout(150);
    is(await ev(()=>[!!document.getElementById('scanvideo'),!!document.getElementById('cm_l'),!!document.getElementById('cm_back')]),[true,false,true],'the camera, codes only, a way back');
    await ev(c=>scanGot(c),EAN2);await p.waitForTimeout(150);
    is(await ev(()=>['nf_n','nf_k','nf_f','nf_s','nf_b'].map(id=>document.getElementById(id).value)),['Хумус','250','18','40',EAN2],'back in the form');
    is(await ev(()=>!!document.getElementById('scanvideo')),false,'the camera is closed');
    await ev(()=>saveNewFood());await p.waitForTimeout(200);
    is(await ev(c=>{const f=foodByCode(c);return f&&[f.name,f.per.kcal,f.per.f]},EAN2),['Хумус',250,18]);
  });

  await t('back from the camera without a code leaves the form as it was',async()=>{
    await reset();
    await ev(()=>newFoodSheet());
    await p.fill('#nf_n','Тофу');await set('nf_k','144');
    const n0=await ev(()=>LOOKUP_N);
    await ev(()=>nfScan());await p.waitForTimeout(100);
    await p.locator('#cm_back').tap();await p.waitForTimeout(150);
    is(await ev(()=>['nf_n','nf_k','nf_b'].map(id=>document.getElementById(id).value)),['Тофу','144',''],'the form');
    is(await ev(()=>LOOKUP_N),n0,'nothing looked up');
    /* and the ordinary scanner afterwards looks codes up again, it does not fill a closed form */
    await ev(()=>{closeSheet();scanSheet('barcode')});await p.waitForTimeout(100);
    is(await ev(()=>!!document.getElementById('cm_l')),true,'both modes again');
    await ev(c=>scanGot(c),EAN);await p.waitForTimeout(150);
    is(await ev(()=>LOOKUP_N),n0+1,'looked up');
  });

  await t('an own food already saved gets its barcode linked, and stays one food',async()=>{
    await reset();
    await ev(()=>{newFoodSheet();});
    await p.fill('#nf_n','Гранола домашня');await set('nf_k','430');
    await ev(()=>saveNewFood());await p.waitForTimeout(150);
    await ev(()=>pfFix());await p.waitForTimeout(100);
    is(await ev(()=>[document.getElementById('nf_n').value,document.getElementById('nf_b').value]),['Гранола домашня',''],'the form of that food');
    await set('nf_b',EAN);
    await ev(()=>saveNewFood());await p.waitForTimeout(150);
    is(await ev(()=>(ST.food.custom||[]).map(f=>[f.name,f.code])),[['Гранола домашня',EAN]],'one food, with the code');
    is(await ev(c=>(foodByCode(c)||{}).name,EAN),'Гранола домашня');
  });

  await t('a code already on another own food is refused, a wrong one too',async()=>{
    await reset();
    await ev(()=>newFoodSheet());await p.fill('#nf_n','Йогурт');await set('nf_k','60');await set('nf_b',EAN);
    await ev(()=>saveNewFood());await p.waitForTimeout(150);
    await ev(()=>{closeSheet();newFoodSheet()});await p.fill('#nf_n','Кефір');await set('nf_k','40');await set('nf_b',EAN);
    await ev(()=>saveNewFood());await p.waitForTimeout(150);
    is(await ev(()=>(ST.food.custom||[]).map(f=>f.name)),['Йогурт'],'the first keeps its code');
    is(await ev(()=>!!document.getElementById('nf_n')),true,'the form stays open');
    await set('nf_b','12a');
    await ev(()=>saveNewFood());await p.waitForTimeout(150);
    is(await ev(()=>(ST.food.custom||[]).map(f=>f.name)),['Йогурт'],'not a code');
    await set('nf_b','');
    await ev(()=>saveNewFood());await p.waitForTimeout(150);
    is(await ev(()=>(ST.food.custom||[]).map(f=>[f.name,f.code])),[['Кефір',null],['Йогурт',EAN]],'without a code it saves');
  });

  await t('a correction of a shop’s product keeps the shop’s code and shows no field for it',async()=>{
    await reset();
    await ev(c=>newFoodSheet({name:'Skyr',code:c,src:'off',per:{kcal:63,p:11,c:4,f:0.2},fixOf:true}),EAN);
    is(await ev(()=>!!document.getElementById('nf_b')),false);
  });

  await t('a code nobody has: the miss offers the label photo and typing by hand, the code kept on both',async()=>{
    await reset();
    await ev(()=>{NAV=[];setTab('food');render();lookupMiss('4000000000000')});await p.waitForTimeout(150);
    is(await ev(()=>[...document.querySelectorAll('#lookup_miss button')].map(b=>b.id)),['miss_label','miss_hand','miss_again'],'three ways, the label first');
    await p.locator('#miss_hand').tap();await p.waitForTimeout(150);
    is(await ev(()=>document.getElementById('nf_b').value),'4000000000000','by hand: the code is in the form');
    await p.fill('#nf_n','Протеїновий батончик');await set('nf_k','380');
    await ev(()=>saveNewFood());await p.waitForTimeout(150);
    is(await ev(()=>(foodByCode('4000000000000')||{}).name),'Протеїновий батончик','found next time');
    await ev(()=>{closeSheet();lookupMiss('4000000000017')});await p.waitForTimeout(100);
    await p.locator('#miss_label').tap();await p.waitForTimeout(150);
    is(await ev(()=>[LABEL_CODE,($('#cam')||{getAttribute(){}}).getAttribute('data-mode')]),['4000000000017','label'],'the label: the camera on Label, with the code');
    await ev(()=>{stopScan();lookupMiss('4000000000017')});await p.waitForTimeout(100);
    await p.locator('#miss_again').tap();await p.waitForTimeout(150);
    is(await ev(()=>[LABEL_CODE,$('#cam').getAttribute('data-mode')]),[null,'barcode'],'scan again');
    await ev(()=>{stopScan();closeSheet()});
  });

  await t('no errors',()=>is(P.errors,[]));
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
