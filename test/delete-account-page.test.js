/* Deleting the account asks to stay once, says what goes, and wants a sentence typed by hand (Ivan, 23 Dec: «людина
   повинна переписати той текст, не скопіювати, вставити, саме переписати»). Real taps and keys in the running app. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))};
async function t(n,f){try{await f();pass++;console.log('  ok   '+n)}catch(e){fail++;console.log('  FAIL '+n+'\n       '+(e&&e.message||e))}}
const asked=[];
const open=async lang=>{const P=await boot({lang,seed:'lifter',state:"CL().token='t';CL().user={handle:'demo',name:'Demo'};CL().email='anna@example.com';",
  page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'},
  wire:p=>p.route('**/api/**',r=>{if(/erase/.test(r.request().url()))asked.push(r.request().url().split('/api/')[1]);
    return r.fulfill({contentType:'application/json',body:JSON.stringify({sent:true,to:'anna@example.com',ok:true})})})});
  await P.page.evaluate(()=>{TAB='me';NAV=[{screen:'settings'},{screen:'setId'}];render()}); return P};
(async()=>{
  for(const [lang,right,wrong] of [['uk','Я хочу видалити акаунт','Я хочу видалити'],['en','I want to delete my account','delete']])
  await t(lang+': stay page first, a pasted sentence is refused, a typed one asks for the code',async()=>{
    asked.length=0; const P=await open(lang),p=P.page;
    await p.tap('.st-quiet'); await p.waitForSelector('.er-stay');
    await p.tap('.er-ways button:last-child'); await p.waitForSelector('#er_phrase');
    is(await p.$eval('#er_ask',b=>b.disabled),true,'nothing typed');
    await p.waitForFunction(()=>document.querySelector('#er_phrase').dataset.wired);
    await p.tap('#er_phrase');
    await p.evaluate(x=>{const d=new DataTransfer();d.setData('text/plain',x);
      document.querySelector('#er_phrase').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));
      document.execCommand('insertText',false,'');},right);
    is(await p.$eval('#er_phrase',f=>f.value),'','the paste must not land');
    is((await p.$eval('#er_msg',m=>m.textContent)).length>0,true,'and it says why');
    is(await p.evaluate(()=>!document.querySelector('#er_phrase').dispatchEvent(new InputEvent('beforeinput',{inputType:'insertFromPaste',cancelable:true,bubbles:true}))),true,'the iOS paste menu');
    await p.keyboard.type(wrong); is(await p.$eval('#er_ask',b=>b.disabled),true,'a wrong sentence');
    await p.evaluate(()=>{document.querySelector('#er_phrase').value=''});
    await p.keyboard.type(' '+right.toUpperCase()+'. '); is(await p.$eval('#er_ask',b=>b.disabled),false,'capitals and spaces do not matter');
    is(asked,[],'nothing is sent before the tap');
    await p.tap('#er_ask'); await p.waitForSelector('#er_code'); is(asked,['account/erase/request']);
    await P.close();
  });
  await t('staying brings the Profile screen back and sends nothing',async()=>{
    asked.length=0; const P=await open('en'),p=P.page;
    await p.tap('.st-quiet'); await p.waitForSelector('.er-stay'); await p.tap('.er-ways button:first-child');
    await p.waitForSelector('.st-quiet'); is(asked,[]); await P.close();
  });
  await t('under age: deletion opens, and nobody is talked into staying',async()=>{
    const P=await open('en'),p=P.page;
    await p.evaluate(()=>{ageBlocked=function(){return true};NAV=[];render();eraseAsk()});
    await p.waitForSelector('#er_phrase'); is(await p.$$eval('.er-stay',x=>x.length),0); await P.close();
  });
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})();
