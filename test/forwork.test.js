/* OVERHUMAN — For trainers and partners: a trainer opens the page, sees what works today, and writes to us

   What must hold for the person (Ivan, 24 Dec: «сторінка з'являється в «Інше» для всіх, заявки йдуть листом на
   hello@overhuman.app. Відсотки й виплати лишаються вимкненими»): the row is on More for everyone, signed in or not,
   while the partner programme stays off; no page says a word of percents, payouts or a month of Pro; every row opens
   the function it names and Back returns to it; the letter on the screen is letter for letter what the mail opens with
   and what Copy takes; nothing can be sent without a name and the word that the person is 18; the app sends nothing
   itself; what was typed is there after a restart.
     node test/forwork.test.js */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const SIGN="CL().token='t';CL().user={handle:'demo',name:'Demo'};";
const KINDS=['coach','food','gym','shop','club','blog'];
const MONEY=/%|percent|payout|paid|\bpay|earn|commission|reward|\bpro\b|per cent|відсот|виплат|заробі|винагород|комісі|оплат|\bкр\b|\bkr\b|€|\$|місяц\S* pro/i;
const ROUTES={plans:['nav','plans'],file:['nav','progImport'],recipes:['nav','recipes'],diary:['nav','search'],table:['sheet'],gear:['sheet'],compete:['nav','compete'],recap:['nav','recapList'],code:['nav','bring']};
const sent=[];
const wire=p=>p.route('**/api/**',r=>{sent.push(r.request().url()+' '+(r.request().postData()||''));return r.fulfill({status:503,contentType:'application/json',body:'{"error":"server"}'})});
const open=(lang,state)=>boot({lang,seed:'lifter',state:state,wire:wire,page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'}});
const text=pg=>pg.evaluate(()=>document.querySelector('#view').innerText);
const show=(pg,nav)=>pg.evaluate(n=>{if(SHEET)closeSheet();TAB='me';NAV=n;render()},nav);
const ask=k=>[{screen:'forwork',params:{}},{screen:'forworkKind',params:{k}},{screen:'forworkAsk',params:{k}}];
(async function(){
  for(const lang of ['en','uk']){
    const P=await open(lang,SIGN); if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const pg=P.page;
    await t(lang+': the row is on More signed in and signed out, the partner programme on neither',async()=>{
      is(await pg.evaluate(()=>{const see=()=>{NAV=[];TAB='me';const d=document.createElement('div');d.innerHTML=frTop();return[!!d.querySelector('[onclick="go(\'forwork\')"]'),!!d.querySelector('[onclick*="partner"]')]};
        const a=see(),c=[CL().token,CL().user];CL().token=null;CL().user=null;const b=see();CL().token=c[0];CL().user=c[1];render();return[a,b,PARTNER_ON,INVITE_REWARD]}),[[true,false],[true,false],false,false]);
    });
    await t(lang+': by taps from More to the application, and Back step by step',async()=>{
      await show(pg,[]); const at=()=>pg.evaluate(()=>NAV.map(x=>x.screen));
      await pg.click('[onclick="go(\'forwork\')"]'); is(await pg.locator('#view .k-row').count(),6,'kinds');
      await pg.click('[onclick*="k:\'club\'"]'); await pg.click('[onclick*="forworkAsk"]'); is(await at(),['forwork','forworkKind','forworkAsk']);
      for(const w of [['forwork','forworkKind'],['forwork'],[]]){await pg.evaluate(()=>navBack());await pg.waitForTimeout(350);is(await at(),w)}
    });
    await t(lang+': not a word of percents, payouts or Pro on any of the pages',async()=>{
      const bad=[]; await show(pg,[{screen:'forwork',params:{}}]); const all=[await text(pg)];
      for(const k of KINDS)for(const n of [2,3]){await show(pg,ask(k).slice(0,n));all.push(await text(pg))}
      ok(all.every(x=>x.length>60),'a page is empty');
      all.forEach(x=>x.split('\n').forEach(l=>{if(MONEY.test(l))bad.push(l)})); is(bad,[]);
      is(await pg.evaluate(()=>Object.keys(FW_KINDS)),KINDS);
    });
    if(lang==='en')await t('every row opens what it names, and Back returns to the page',async()=>{
      const rows=await pg.evaluate(()=>Object.keys(FW_KINDS).reduce((a,k)=>a.concat(FW_KINDS[k][1].map((r,i)=>[k,i,r[3]])),[]));
      for(const [k,i,to] of rows){
        await show(pg,ask(k).slice(0,2)); await pg.locator('#view .k-list .k-row').nth(i).click(); await pg.waitForTimeout(450);
        const w=await pg.evaluate(()=>[NAV.length?NAV[NAV.length-1].screen:'',!!document.querySelector('#scrim .sheet')]), want=ROUTES[to];
        ok(want[0]==='nav'?w[0]===want[1]:w[1],k+' '+to+' opened '+JSON.stringify(w));
        await pg.evaluate(s=>{if(s)closeSheet();else navBack()},want[0]==='sheet'); await pg.waitForTimeout(450);
        is(await pg.evaluate(()=>[NAV.map(x=>x.screen),!!SHEET]),[['forwork','forworkKind'],false],k+' '+to+' back');
      }
    });
    await t(lang+': the letter grows under the typing, and can be sent only with a name and 18',async()=>{
      await pg.evaluate(()=>{FWNOW=null}); await show(pg,ask('gym')); sent.length=0;
      const btn=()=>pg.locator('#fw_end .k-btn').count(), letter=()=>pg.evaluate(()=>[...document.querySelectorAll('#fw_letter span')].map(x=>x.textContent));
      is(await btn(),0,'empty form'); is((await letter()).length,1);
      await pg.locator('#fw_name').pressSequentially('A & B "Gym"'); is(await btn(),0,'a name alone');
      await pg.locator('#fw_page').pressSequentially('example.com/?a=1&b=2');
      ok(await pg.evaluate(()=>document.activeElement.id==='fw_page'),'typing lost the field');
      await pg.click('[role="switch"]'); is(await btn(),2,'name and 18');
      is(await letter(),lang==='uk'?['Хто: Зал','Ім’я або назва: A & B "Gym"','Сторінка: example.com/?a=1&b=2','Мені є 18 років.']:['Who: Gym','Name: A & B "Gym"','Page: example.com/?a=1&b=2','I am 18 or over.']);
      const m=await pg.evaluate(()=>fwMailto(fwLetter(FWNOW))), u=new URL(m), q=Object.fromEntries(m.split('?')[1].split('&').map(x=>x.split('=')).map(x=>[x[0],decodeURIComponent(x[1])]));
      is(u.pathname,'hello@overhuman.app'); is(q.body.split('\r\n'),await letter(),'the mail is the letter'); is(Object.keys(q),['subject','body']);
      const seen=await text(pg); ok(seen.includes(q.subject)&&seen.includes(u.pathname),'the subject or the address is not on the screen');
      const got=await pg.evaluate(async()=>{let c='';Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async x=>{c=x}}});document.querySelectorAll('#fw_end .k-btn')[1].click();await new Promise(r=>setTimeout(r,80));return c});
      is(got.split('\n').slice(3),await letter(),'Copy'); ok(got.includes(q.subject)&&got.includes('hello@overhuman.app'));
      await pg.click('[role="switch"]'); is(await btn(),0,'18 taken back');
      await pg.click('[role="switch"]'); await pg.fill('#fw_name','   '); is(await btn(),0,'a blank name');
      ok(!sent.some(x=>/example\.com|A & B/.test(x)),'the application went to a server');
    });
    if(lang==='en')await t('after a restart the application holds what was typed; once handed to the mail it is not offered again',async()=>{
      await pg.evaluate(()=>{FWNOW=null;formDraftDrop('fwask:gym')}); await show(pg,ask('coach'));
      await pg.locator('#fw_name').pressSequentially('Alex'); await pg.click('[role="switch"]'); await pg.waitForTimeout(400);
      await pg.reload(); await pg.waitForFunction(()=>typeof viewForwork==='function'&&!!document.querySelector('nav.tabbar')); await pg.waitForTimeout(600);
      await show(pg,ask('coach')); is(await pg.evaluate(()=>[document.querySelector('#fw_name').value,document.querySelector('[role="switch"]').getAttribute('aria-checked'),document.querySelectorAll('#fw_end .k-btn').length]),['Alex','true',2]);
      await pg.evaluate(()=>{document.querySelector('#fw_end .k-btn').click()}); await pg.waitForTimeout(400);
      is(await pg.evaluate(()=>[!!formDraftOf('fwask:coach'),document.querySelector('#fw_name').value]),[false,'Alex']);
    });
    if(lang==='en')await t('someone the app knows to be 17 reads the page and is not offered the application',async()=>{
      is(await pg.evaluate(()=>{const was=ageMinorNow;ageMinorNow=()=>true;TAB='me';NAV=[{screen:'forworkKind',params:{k:'blog'}}];render();const a=!!document.querySelector('[onclick*="forworkAsk"]');
        NAV=[{screen:'forworkAsk',params:{k:'blog'}}];render();const b=!!document.querySelector('#fw_name');ageMinorNow=was;return[a,b]}),[false,false]);
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})();
