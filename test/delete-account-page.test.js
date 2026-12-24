/* Deleting the account asks to stay once and says what goes, on one page with two equal buttons; the code from the
   letter is the only thing typed. Until 24 Dec a sentence had to be typed by hand, paste refused; Ivan, 24 Dec, of
   «Видалення акаунта задовге»: «теж виправляй». Real taps and keys in the running app. */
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
  for(const lang of ['uk','en'])
  await t(lang+': deleting is Delete, then the code from the letter — no sentence to type by hand',async()=>{
    asked.length=0; const P=await open(lang),p=P.page;
    is(await p.$eval('.st-quiet',b=>{const r=b.getBoundingClientRect();return r.height>=44&&getComputedStyle(b).visibility==='visible'}),true,'the row on Profile');
    await p.tap('.st-quiet'); await p.waitForSelector('.er-stay');
    is(await p.$$eval('#view input, #view textarea',x=>x.length),0,'nothing to type before the code');
    is(await p.$$eval('#view .k-list',x=>x.length)>=2,true,'what goes and the copy are on the page');
    is(await p.$eval('#view',v=>/exportData\(\)/.test(v.innerHTML)),true,'the copy');
    const [stay,del]=await p.$$eval('.er-ways button',x=>x.map(b=>{const r=b.getBoundingClientRect(),c=getComputedStyle(b);
      return[Math.round(r.width),Math.round(r.height),c.backgroundColor,c.color,c.fontSize,c.fontWeight,b.disabled]}));
    is(del,stay,'the two buttons are equal'); is(del[1]>=44,true,'a finger tall');
    is(asked,[],'nothing is sent before the tap');
    await p.tap('#er_ask'); await p.waitForSelector('#er_code'); is(asked,['account/erase/request']);
    await p.fill('#er_code','123456'); await p.tap('.k-bar .k-btn.danger');
    await p.waitForFunction(()=>!CL().token); is(asked,['account/erase/request','account/erase']);
    await P.close();
  });
  await t('the letter could not go out: the page says so and no code screen opens',async()=>{
    asked.length=0; const P=await open('en'),p=P.page;
    await p.unroute('**/api/**'); await p.route('**/api/**',r=>r.fulfill({status:502,contentType:'application/json',body:'{"error":"erase.mail"}'}));
    await p.tap('.st-quiet'); await p.waitForSelector('#er_ask'); await p.tap('#er_ask');
    await p.waitForFunction(()=>/letter could not be sent/.test(document.body.innerText));
    is(await p.$$eval('#er_code',x=>x.length),0); await P.close();
  });
  await t('staying brings the Profile screen back and sends nothing',async()=>{
    asked.length=0; const P=await open('en'),p=P.page;
    await p.tap('.st-quiet'); await p.waitForSelector('.er-stay'); await p.tap('.er-ways button:first-child');
    await p.waitForSelector('.st-quiet'); is(asked,[]); await P.close();
  });
  await t('under age: deletion opens, and nobody is talked into staying',async()=>{
    const P=await open('en'),p=P.page;
    await p.evaluate(()=>{ageBlocked=function(){return true};NAV=[];render();eraseAsk()});
    await p.waitForSelector('#er_ask'); is(await p.$$eval('.er-stay',x=>x.length),0);
    is(await p.$$eval('.er-ways button',x=>x.length),1); await P.close();
  });
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})();
