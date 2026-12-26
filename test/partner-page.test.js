/* OVERHUMAN — the partner programme's page: what it pays, ideas, a look inside, and only then the application

   What must hold for the person (Ivan, 25 Dec: «Немає рекомендацій. Немає перегляду. Відразу просить тебе
   зареєструватися, відправити заявку. Не показані нагороди… В відсотках»; the tip's look: «Вигляд ок»): the row is on
   More signed in and signed out; the shares stand on the page as the terms have them; the page never asks for a field; the
   application is the last thing on it, a letter in the person's own mail, and nothing goes to a server; the page says that
   payouts have not started; a partner's page without a partner says it is an example; every idea has four steps, each
   with its short name; what already works opens and Back returns; someone known to be under 18 is not offered it.
     node test/partner-page.test.js */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const SIGN="CL().token='t';CL().user={handle:'demo',name:'Demo'};";
const ROUTES={plans:['nav','plans'],file:['nav','progImport'],recipes:['nav','recipes'],diary:['nav','search'],table:['sheet'],gear:['nav','gyms'],compete:['nav','compete'],recap:['nav','recapList'],code:['nav','bring']};
const sent=[];
const wire=p=>p.route('**/api/**',r=>{sent.push(r.request().url()+' '+(r.request().postData()||''));return r.fulfill({status:503,contentType:'application/json',body:'{"error":"server"}'})});
const show=(pg,nav,k)=>pg.evaluate(([n,k])=>{if(SHEET)closeSheet();if(k)viewSet('partner.kind',k);TAB='me';NAV=n;render()},[nav,k]);
const P1=[{screen:'partner',params:{}}], tip=id=>P1.concat({screen:'partnerTip',params:{id}});
const text=pg=>pg.evaluate(()=>document.querySelector('#view').innerText);
(async function(){
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'lifter',state:SIGN,wire,page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'}});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const pg=P.page;
    await t(lang+': the row is on More once, signed in and signed out',async()=>{
      is(await pg.evaluate(()=>{const n=()=>{const d=document.createElement('div');d.innerHTML=frTop();return d.querySelectorAll('[onclick*="\'partner\'"]').length};
        const a=n(),c=[CL().token,CL().user];CL().token=null;CL().user=null;const b=n();CL().token=c[0];CL().user=c[1];return[a,b]}),[1,1]);
    });
    await t(lang+': the shares are on the page, the ideas and what works come before the application, and no field is asked for',async()=>{
      await show(pg,P1,'coach'); const x=(await text(pg)).replace(/\u00a0/g,' ');
      for(const v of ['20–25%','20%','21%','23%','25%'])ok(x.includes(v),v+' is not on the page');
      ok(!/(2[6-9]|[3-9]\d)%/.test(x),'more than 25 is promised');
      is(await pg.evaluate(()=>document.querySelectorAll('#view input,#view textarea,#view [role=switch]').length),0,'fields');
      const y=await pg.evaluate(()=>['.pt-lead','.pt-strip','.k-list .k-pic','.pt-steps','#view a[href^="mailto:"]'].map(s=>{const e=document.querySelector(s);return e?Math.round(e.getBoundingClientRect().top):-1}));
      ok(y.every(v=>v>=0),'missing '+JSON.stringify(y)); is(y,y.slice().sort((a,b)=>a-b),'order');
      ok(lang==='uk'?/Виплати .* почнуться/.test(x):/Payouts .* start when/.test(x),'the page does not say that payouts have not started');
    });
    await t(lang+': a look at a partner\'s page says it is an example, until there is a partner',async()=>{
      await show(pg,P1.concat({screen:'partnerHome',params:{}})); const w=lang==='uk'?'Приклад':'Example';
      ok((await text(pg)).includes(w),'not said');
      ok(!await pg.evaluate(()=>{PARTNERDATA={confirmed:0,waiting:0,paid:0,started:0,people:{}};render();const r=!!document.querySelector('.pt-ex');PARTNERDATA=null;render();return r}),'a partner is shown the example');
    });
    await t(lang+': every idea has four steps, each with a short name that is not the sentence itself',async()=>{
      const ids=await pg.evaluate(()=>[...new Set([].concat(...PT_KINDS.map(partnerIdeas),['amb','ever','mats','miss']))]), bad=[];
      ok(ids.length>30,'only '+ids.length);
      for(const id of ids){await show(pg,tip(id));
        const r=await pg.evaluate(()=>[...document.querySelectorAll('.pt-how li')].map(l=>[l.querySelector('b').textContent,l.querySelector('span').textContent]));
        if(r.length!==4||new Set(r.map(x=>x[0])).size!==4||r.some(x=>!x[0]||/^ptip\./.test(x[0]+x[1])||x[1].indexOf(x[0])===0))bad.push(id+' '+JSON.stringify(r))}
      is(bad,[]);
    });
    await t(lang+': the application is a letter with the lines to fill in, and the app sends nothing itself',async()=>{
      sent.length=0; await show(pg,P1,'gym');
      const m=await pg.evaluate(()=>[...document.querySelectorAll('#view a[href^="mailto:"]')].pop().href), q=Object.fromEntries(m.split('?')[1].split('&').map(x=>x.split('=')).map(x=>[x[0],decodeURIComponent(x[1])]));
      is(new URL(m).pathname,'hello@overhuman.app'); ok(q.subject,'no subject');
      is(q.body.split('\r\n'),lang==='uk'?['Хто: Зал','Імʼя або назва:','Сайт або сторінка, якщо хочеш:','Кілька слів, якщо хочеш. Без даних про клієнтів:','Мені є 18 років.']:['Who: Gym','Name or place:','Site or page, if you like:','A few words, if you like. Nothing about clients:','I am 18 or over.']);
      ok(!sent.some(x=>/partner|hello@/.test(x)),'something went to a server');
    });
    if(lang==='en')await t('every row of what works today opens what it names, and Back returns to the page',async()=>{
      const rows=await pg.evaluate(()=>Object.keys(FW_KINDS).reduce((a,k)=>a.concat(FW_KINDS[k].map((r,i)=>[k,i,r[3]])),[]));
      for(const [k,i,to] of rows){
        await show(pg,P1,k); await pg.locator('#view .k-list:has(.k-pic) .k-row').nth(i).click(); await pg.waitForTimeout(450);
        const w=await pg.evaluate(()=>[NAV.length?NAV[NAV.length-1].screen:'',!!document.querySelector('#scrim .sheet')]), want=ROUTES[to];
        ok(want[0]==='nav'?w[0]===want[1]:w[1],k+' '+to+' opened '+JSON.stringify(w));
        await pg.evaluate(s=>{if(s)closeSheet();else navBack()},want[0]==='sheet'); await pg.waitForTimeout(450);
        is(await pg.evaluate(()=>[NAV.map(x=>x.screen),!!SHEET,scopeOf('partner.kind',PT_KINDS,'shop')]),[['partner'],false,k],k+' '+to+' back');
      }
    });
    if(lang==='en')await t('someone the app knows to be 17 reads the page and the tips and is not offered the application',async()=>{
      is(await pg.evaluate(()=>{const was=ageMinorNow;ageMinorNow=()=>true;TAB='me';const n=[];
        for(const s of [{screen:'partner',params:{}},{screen:'partnerTip',params:{id:'msg'}},{screen:'partnerTip',params:{id:'vcard'}},{screen:'partnerTip',params:{id:'mats'}},{screen:'ambassador',params:{}},{screen:'partnerMats',params:{}}]){NAV=[s];render();n.push(document.querySelectorAll('#view a[href^="mailto:"]').length)}
        ageMinorNow=was;return n}),[0,0,0,0,0,0]);
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})();
