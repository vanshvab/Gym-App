/* OVERHUMAN — the Pro screen, in the running app

   The server's answers are stood in exactly as its contract writes them (test/pro-seed.js). Checked: what each
   state of a plan says and which buttons it has; that no price is shown to order where nothing can be bought; that
   everything the order holds stands above its button on an iPhone SE; the request to start at once is never ticked
   for the person; "paid" is said only after the server says it; cancelling is two taps with no reason asked; the
   withdrawal is on the screen for its 14 days and not after; "free" never stands without the price that follows; the
   PRO row stands at the AI places only while the rule is enforced, and takes nothing away.

     node test/pro-screen.test.js
*/
const {boot}=require('./probe.js');
const {proAnswers,proSet}=require('./pro-seed.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
/* 22 December 2026, noon in Oslo. Worked out on a calendar: +14 days is 5 January 2027, +31 is 22 January,
   +90 is 22 March, +365 is 22 December 2027, +9 is 31 December 2026, +30 is 21 January 2027. 649 / 12 = 54.083. */
const NOW='2026-12-22T12:00:00+01:00', A=proAnswers(NOW);
const SIGNIN="CL().token='tok';CL().user={handle:'anna',name:'Anna'};CL().email='anna@example.com';ST.profile.born=1995;";
const DATES={en:{d14:'5 January 2027',next:'22 January 2027',year:'22 December 2027',early:'22 March 2027',fail:'31 December 2026',gift:'21 January 2027'},
  uk:{d14:'5 січня 2027',next:'22 січня 2027',year:'22 грудня 2027',early:'22 березня 2027',fail:'31 грудня 2026',gift:'21 січня 2027'}};
const PRICE={en:{month:'89 kr',year:'649 kr',per:'54 kr',order:'Order and pay',wd:'Withdraw from contract',wdOk:'Confirm withdrawal',free:/\bfree\b/i},
  uk:{month:'89 кр',year:'649 кр',per:'54 кр',order:'Замовити з обовʼязком оплати',wd:'Відмовитися від договору',wdOk:'Підтвердити відмову від договору',free:/безкоштовн/i}};
(async()=>{
  await t('the pictures: both themes of each, light enough, marked as made by AI, and in LICENSES.md',async()=>{
    const fs=require('fs'),D=__dirname+'/../public/img/pro/',F=fs.readdirSync(D).sort(),N=['fail','have','mine','pair','rack','steps'];
    eq(F,[...N.flatMap(n=>[n+'-dark.webp',n+'-light.webp']),'plate.webp',...['back','rings','pull','start','grow','card','time','key','wall','chess'].map(n=>'plan-'+n+'.webp')].sort());
    const L=fs.readFileSync(__dirname+'/../LICENSES.md','utf8').split('`public/img/pro`')[1]||'';
    for(const f of F){const b=fs.readFileSync(D+f);ok(b.length<=70*1024,f+': '+b.length);ok(b.includes('trainedAlgorithmicMedia'),f+': no AI mark');ok(L.includes('`'+f.replace(/(-dark|-light)?\.webp/,'')+'`'),f+': no licence row')}
    ok(/startsWith\('\/img\/pro\/'\)/.test(fs.readFileSync(__dirname+'/../public/sw.js','utf8')),'the worker does not keep them')});
  for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang,seed:'lifter',clockRun:NOW,state:SIGNIN,page:{viewport:{width:320,height:640},hasTouch:true,isMobile:true,serviceWorkers:'block',timezoneId:'Europe/Oslo'}})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), D=DATES[lang], K=PRICE[lang], BASE=pg.url().split('?')[0];
    let ME=A.free, FAIL='', after={}; const calls=[];
    await pg.route('**/api/billing/**',async route=>{
      const q=route.request(), p=new URL(q.url()).pathname.replace('/api/billing/','');
      calls.push(q.method()+' '+p+' '+(q.postData()||''));
      const J=(o,s)=>route.fulfill({status:s||200,contentType:'application/json',body:JSON.stringify(o)});
      if(FAIL===p)return J({error:'The server said no'},503);
      /* Down until the person taps: whoever else asks before the tap is still refused (see the retry case below). */
      if(FAIL==='tap:'+p&&!(await pg.evaluate(()=>!!window.__proTap).catch(()=>false)))return J({error:'The server said no'},503);
      if(p==='plan')return J({free:A.free.features,shown:true});
      if(p==='me')return J(ME);
      if(p==='withdraw'&&!(q.postDataJSON()||{}).confirm)return J({confirm:'w1',name:'Anna',contract:'OVERHUMAN Pro',plan:'month',ordered:new Date(NOW).getTime(),to:'anna@example.com',amount:8900,currency:'NOK',until:ME.withdrawUntil});
      if(after[p])ME=after[p];
      if(p==='checkout')return J({url:'https://pay.example.test/session'});
      if(p==='portal')return J({url:'https://pay.example.test/portal'});
      return J({ok:true,at:new Date(NOW).getTime(),refund:'pending'});
    });
    await pg.route('https://pay.example.test/**',r=>r.fulfill({status:200,contentType:'text/html',body:'<p id="pay">pay</p>'}));
    const wait=(s,ms)=>pg.waitForSelector(s,{timeout:ms||20000});
    /* the screen opened by its own door, waited for by the state it shows */
    const open=async(me,state,born)=>{ME=me;calls.length=0;
      /* An account under 18 is stopped (adults-only.test.js); here the rules under that screen are seen to hold by themselves. */
      await ev(b=>{window.ageBlocked=()=>false;if(SHEET)closeSheet();ST.profile.born=b;PROON=true;PRO={tok:null};NAV=[];TAB='me';render();proOpen()},born===undefined?1995:born);
      await wait('#pro_now[data-state="'+state+'"]')};
    const text=s=>ev(s=>{const e=document.querySelector(s);return e?e.innerText.replace(/\s+/g,' ').trim():null},s||'#view');
    const has=s=>ev(s=>!!document.querySelector(s),s);
    const noBuy=async()=>ok(!(await has('#pro_go'))&&!(await has('.pro-price, .pro-one')),'a price to order');
    const noSum=async()=>{const x=await text();ok(!/\d (kr|кр)/.test(x),'a price: '+x)};
    /* the order is a screen of its own, reached by the button */
    const order=async(me,state,born)=>{await open(me,state,born);await pg.click('#pro_togo');await wait('#pro_go')};
    const posts=()=>calls.filter(c=>/^POST/.test(c)).map(c=>c.split(' ')[1]);
    const facts=()=>ev(()=>[...document.querySelectorAll('.pro-when .pro-cells div')].map(x=>x.innerText.replace(/\s+/g,' ')));

    await t(lang+': not launched: everything is open, no price, nothing to buy',async()=>{await open(A.off,'off');await noBuy();await noSum();ok(!(await has('#pro_age')),'the age is asked about')});
    await t(lang+': a tester: free for the year the server names, one line on why, no count of places and no hurry; not said to anyone else',async()=>{
      const line=x=>ev(n=>t('pro.tester',{n}),x);
      await open(A.tester,'tester');await noBuy();const x=await text('#pro_now');ok(x.includes(D.year)&&x.includes(K.month),x);
      ok((await text('.pro-top')).includes(await line(30)),'the line is missing');ok(!/\b12\b/.test(await text('.pro-top')),'the place is counted');
      await open(A.tester,'tester',2010);await noSum();ok((await text('.pro-top')).includes(await line(30)),'not said to a person under 18');
      await open(A.early,'early');ok(!(await text('.pro-top')).includes(await line(30)),'said to everybody')});
    await t(lang+': the tester\'s card on More: the own place, the day it lasts to, right above Friends; one button to the Pro page, Back returns to the same place',async()=>{
      const me=async m=>{ME=m;await ev(js=>{(0,eval)(js)},"if(SHEET)closeSheet();"+proSet(m)+"NAV=[];TAB='me';render()")};
      await me(A.tester);const c=await ev(()=>{const e=document.querySelector('#p_tester'),f=document.querySelector('.frcard,.frsec');return{tag:e.tagName,name:e.getAttribute('aria-label'),x:e.innerText.replace(/\s+/g,' '),gap:f.getBoundingClientRect().top-e.getBoundingClientRect().bottom,inner:e.querySelectorAll('button,a').length,next:e.closest('.k-blk').nextElementSibling===f.closest('.k-blk')}});
      eq([c.tag,c.inner,c.next],['BUTTON',0,true]);ok(c.gap>=8,'glued to Friends: '+c.gap);
      for(const w of lang==='en'?['Tester 12 of 30','A year of Pro, free','Nothing is charged',D.year]:['Тестер 12 із 30','Рік Pro безкоштовно','Нічого не спишеться',D.year])ok(c.x.includes(w),w+' is not in: '+c.x);
      ok(c.name.includes('12')&&c.name.includes('30')&&c.name.includes(D.year),'the name: '+c.name);
      await ev(()=>scrollTo(0,120));const y=await ev(()=>scrollY);ok(y>50,'the page does not scroll');
      await pg.tap('#p_tester');await wait('#pro_now');eq(await ev(()=>NAV.map(x=>x.screen)),['pro']);await pg.tap(':is(#view,#pinhost) .k-back');await wait('#p_tester');await pg.waitForTimeout(300);
      eq(await ev(()=>[TAB,NAV.length]),['me',0]);ok(Math.abs(await ev(()=>scrollY)-y)<2,'the place was lost');
      /* no place; the owner; the year over; before the launch the place is known and the day is not; a subscription that goes on charging */
      const over=Object.assign({},A.soon,{status:'expired',until:new Date(NOW).getTime()-864e5,seat:{n:12,of:30}}), before=Object.assign({},A.off,{pro:true,status:'open',seat:{n:12,of:30}}), owner=Object.assign({},A.good,{source:'grant',seat:null});
      for(const [k,m] of Object.entries({early:A.early,trial:A.trial,owner,over,before,paid:Object.assign({},A.paid,{seat:{n:12,of:30}})})){await me(m);ok(!(await has('#p_tester')),'shown: '+k)}});
    await t(lang+': free until the day the server names, with the price that follows; nothing to order while payments are not connected',async()=>{
      await open(A.early,'early');await noBuy();const x=await text('#pro_now');ok(x.includes(D.early)&&x.includes(K.month),x)});
    await t(lang+': no state of the screen shows the name of a text instead of the text',async()=>{
      const bad=[];for(const k of Object.keys(A)){ME=A[k];await ev(js=>{(0,eval)(js);NAV=[];TAB='me';go('pro')},proSet(A[k]));const m=/\bpro\.[a-z]\w*/.exec(await ev(()=>document.querySelector('#view').textContent));if(m)bad.push(k+': '+m[0])}
      eq(bad,[])});
    await t(lang+': the trial says until when it is free and what a month costs after, in one sentence',async()=>{
      await open(A.trial,'trial');const x=await text('#pro_now');ok(x.includes(D.d14)&&x.includes(K.month),x);ok(await has('#pro_togo'),'no way to buy')});
    await t(lang+': "free" about Pro never stands without a price',async()=>{
      const bad=await ev(re=>{const r=new RegExp(re,'i'),out=[];['open','early','trial','rowOpen','rowEnds','cardRenews','noNeed','buy','today','barMonth','barYear','save','yearVs','after','soon','markWhy','markWeek','markSwap','markDraft','markSupp','markFat'].forEach(k=>{
        const s=t('pro.'+k,{price:'89 kr',date:'1.1',mail:'x'});if(r.test(s)&&!/89 kr/.test(s))out.push(k)});return out},K.free.source);eq(bad,[])});
    await t(lang+': above the consent: the plan, the price, first and next payment, renewal, cancelling, 14 days; above the button also the seller; Back returns to the Pro screen',async()=>{
      await ev(()=>viewSet('pro.plan','month'));await order(A.free,'free');
      const f=await facts();ok(f.length===2&&f.every(x=>x.endsWith(K.month))&&f[1].includes(D.next),JSON.stringify(f));
      const above=sel=>ev(sel=>{const b=document.querySelector(sel).getBoundingClientRect().top+(sel==='.k-bar'?1e6:0);return [...document.querySelectorAll('#pro_buy .pro-prices,#pro_buy .pro-when,#pro_buy .pro-rows,#pro_buy p.pro-law')].filter(e=>e.getBoundingClientRect().bottom<=b).map(e=>e.innerText).join(' ')},sel);
      const a=await above('.pro-ok'),all=await above('.k-bar'),has1=(x,ws)=>{for(const w of ws)ok(x.includes(w),'"'+w+'" is not in: '+x)};
      has1(a,lang==='en'?['VAT','automatically','Cancel any time','14 days']:['ПДВ','автоматично','Скасувати можна будь-коли','14 днів']);has1(all,['931 868 535','Stripe']);
      eq(await text('#pro_go'),K.order,'the button');ok((await text('.k-bar p')).split(K.month).length===3,'the bar does not name both sums: '+await text('.k-bar p'));
      ok((await text('.pro-price[data-plan=year]')).includes(K.per),'the year does not say what a month of it costs');
      eq(await ev(()=>[...document.querySelectorAll('.pro-links a')].map(a=>a.getAttribute('href'))),['/terms.html','/privacy.html']);
      await pg.click(':is(#view,#pinhost) .k-back');eq(await ev(()=>NAV.map(x=>x.screen)),['pro']);await pg.click('#pro_togo');await wait('#pro_go')});
    await t(lang+': the year says what it saves, 12 × 89 = 1068, less 649 is 419, 39 % of it (Ivan, 28 Dec: the card shows the percent, the bar the money), counted from the two prices; the cards are of one size; a year that saves nothing claims nothing',async()=>{
      await ev(()=>{viewSet('pro.plan','month');render()});
      const cards=()=>ev(()=>[...document.querySelectorAll('.pro-price[data-plan]')].map(e=>{const r=e.getBoundingClientRect();return[Math.round(r.top),Math.round(r.width),Math.round(r.height)]}));
      const c=await cards();eq(c[0],c[1],'the cards');eq(await ev(()=>document.querySelector('.pro-price[data-plan=month]').getAttribute('aria-checked')),'true');
      ok(/^−39\s%$/.test(await text('.pro-price[data-plan=year] em')),await text('.pro-price[data-plan=year]'));ok(/\b419\b/.test(await text('.k-bar .pro-barsave'))===false,'the saving with the month picked');ok(!/1[\s,]?068/.test(await text('#pro_buy')),'the comparison stands with the month picked');
      await pg.click('.pro-price[data-plan=year]');ok(/\b419\b/.test(await text('.k-bar .pro-barsave')),'the bar does not name the 419');ok(/\b1[\s,]?068\b/.test(await text('.pro-when figcaption')),'the 12 months');ok(!(await has('#pro_buy s,#pro_buy del')),'a price struck through');
      const want=await ev(()=>[proSaving({month:8900,year:64900}),proSaving({month:8900,year:106800}),proSaving({month:8900,year:110000}),proSaving({month:8900,year:null})]);eq(want,[{all:106800,less:41900},null,null,null]);
      await ev(()=>{viewSet('pro.plan','month');render()})});
    await t(lang+': on an iPhone SE the sums and the button are on screen wherever the order is scrolled, over no tab bar, and all of it can be scrolled clear of them',async()=>{
      await pg.setViewportSize({width:375,height:667});
      try{for(const plan of ['month','year'])for(const end of [false,true]){
        await ev(([p,e])=>{viewSet('pro.plan',p);render();scrollTo(0,e?1e6:0)},[plan,end]);await pg.waitForTimeout(150);
        const h=await ev(()=>{const R=s=>document.querySelector(s).getBoundingClientRect(),n=document.querySelector('nav.tabbar');return[R('.k-bar p').top,R('#pro_go').bottom,n.getClientRects().length?n.getBoundingClientRect().top:innerHeight,R('.pro-links').bottom,R('.k-bar').top]});
        ok(h[0]>0&&h[1]<=h[2]+1,plan+': '+h);if(end)ok(h[3]<=h[4]+1,plan+': the end lies under the bar: '+h)}}
      finally{await pg.setViewportSize({width:320,height:640});await ev(()=>{viewSet('pro.plan','month');render();scrollTo(0,0)})}});
    await t(lang+': the year is picked: its sum, its next payment',async()=>{
      await pg.click('.pro-price[data-plan=year]');const f=await facts();
      ok(f.every(x=>x.endsWith(K.year))&&f[1].includes(D.year),JSON.stringify(f));
      eq(await ev(()=>['month','year'].map(k=>document.querySelector('.pro-price[data-plan='+k+']').getAttribute('aria-checked'))),['false','true'])});
    await t(lang+': the box is not ticked for the person; ordering without it asks for it and calls nothing',async()=>{
      eq(await ev(()=>[document.querySelector('#pro_ok').checked,document.querySelector('#pro_go').getAttribute('aria-disabled')]),[false,'true']);
      await pg.evaluate(()=>document.querySelector('#pro_go').click());ok(await text('#pro_need'),'nothing is said');
      eq(posts(),[],'the server was asked');await pg.waitForFunction(()=>{const r=document.querySelector('#pro_need').getBoundingClientRect();return r.top>=0&&r.bottom<=document.querySelector('.k-bar').getBoundingClientRect().top},null,{timeout:5000});eq(pg.url().split('?')[0],BASE,'the page left');
      await pg.click('.pro-ok');eq(await text('#pro_need'),'','the hint stays after the tick');eq(await ev(()=>document.querySelector('#pro_go').getAttribute('aria-disabled')),'false')});
    await t(lang+': the order sends the plan and the request to start now, and opens the page the server named',async()=>{
      await pg.click('#pro_go');await wait('#pay');
      eq(calls.filter(c=>/checkout/.test(c)),['POST checkout {"plan":"year","tier":"pro","now":true,"lang":"'+lang+'"}']);eq(pg.url(),'https://pay.example.test/session')});
    const back=async(q,me)=>{ME=me;calls.length=0;await pg.goto(BASE+q);await pg.waitForFunction(()=>typeof proOpen==='function'&&!!document.querySelector('nav.tabbar'))};
    await t(lang+': back from the payment page before the payment reached the server: checking, never "paid"',async()=>{
      await back('?pro=done',A.free);await wait('#pro_back[data-back=checking]');
      eq(await ev(()=>location.search),'','the address keeps ?pro');ok(!(await has('#pro_back[data-back=done]')),'"received" on the address alone');
      ME=A.fresh;await wait('#pro_back[data-back=done]');await wait('#pro_now[data-state=paid]')});
    await t(lang+': the payment never came: said plainly, with a way to ask again',async()=>{
      await back('?pro=done',A.free);await wait('#pro_back[data-back=none]',45000);
      ME=A.paid;await pg.click('#pro_back button');await wait('#pro_back[data-back=done]')});
    await t(lang+': left the payment page: the screen, with no word about a payment',async()=>{
      await back('?pro=cancel',A.free);await wait('#pro_now[data-state=free]');ok(!(await has('#pro_back')),'a notice')});
    await t(lang+': only the month is on sale: one price, no empty choice, and the order is a month whatever was picked before',async()=>{
      await ev(()=>viewSet('pro.plan','year'));await order(A.monthOnly,'free');
      eq(await ev(()=>[document.querySelectorAll('.pro-price[data-plan]').length,document.querySelectorAll('.pro-one').length]),[0,1]);
      ok(!/NaN|null|649/.test(await text('#pro_buy')),await text('#pro_buy'));ok((await facts())[1].includes(D.next),'the next payment');
      await pg.click('.pro-ok');await pg.click('#pro_go');await wait('#pay');
      eq(calls.filter(c=>/checkout/.test(c)),['POST checkout {"plan":"month","tier":"pro","now":true,"lang":"'+lang+'"}']);await back('',A.free)});
    await t(lang+': paid monthly: the renewal day and the sum; no buying',async()=>{
      await open(A.paid,'paid');const x=await text('.pro-top');ok(x.includes(D.next)&&x.includes(K.month),x);
      ok(!(await has('#pro_togo')),'offers to buy again');await ev(()=>go('proorder'));await wait('#pro_now[data-state=paid]');ok(!(await has('#pro_go')),'the order opens for someone who pays');ok(await has('#pro_portal')&&await has('#pro_cancel'),'no way to manage');ok(!(await has('#pro_wd')),'the withdrawal past its days')});
    await t(lang+': paid yearly: the year\'s day and sum',async()=>{
      await open(A.year,'paid');const x=await text('.pro-top');ok(x.includes(D.year)&&x.includes(K.year),x)});
    await t(lang+': cancelling is two taps, asks no reason, and the screen then says until when Pro works',async()=>{
      await open(A.paid,'paid');after={cancel:A.ending};
      await pg.click('#pro_cancel');ok((await text('#scrim .sheet')).includes(D.next),'the question does not say until when');
      ok(!(await has('#scrim input,#scrim textarea,#scrim select')),'asks for something');eq(posts(),[],'cancelled before the yes');
      await pg.click('#pro_yes');await wait('#pro_now[data-state=ending]');eq(posts(),['cancel']);
      ok((await text('#pro_now')).includes(D.next),await text('#pro_now'));ok(!(await has('#pro_cancel')),'still offers to cancel');ok(!(await has('#scrim .sheet')),'the question stays')});
    await t(lang+': the server refused to cancel: its words, and the plan as it was',async()=>{
      await open(A.paid,'paid');after={};FAIL='cancel';
      try{await pg.click('#pro_cancel');await pg.click('#pro_yes');
        await pg.waitForFunction(()=>/The server said no/.test(document.body.innerText),null,{timeout:20000});
        ok(await has('#pro_now[data-state=paid]')&&await has('#pro_cancel'),'the screen says cancelled')}finally{FAIL=''}});
    await t(lang+': the withdrawal: its name and last day on the screen, who and what in the second step, received with day and time',async()=>{
      await open(A.fresh,'paid');after={withdraw:A.free};let x=await text('#pro_wd');ok(x.startsWith(K.wd)&&x.includes(D.d14),x);
      await pg.click('#pro_wd');await wait('#pro_yes');x=await text('#scrim .sheet');ok(x.includes('Anna')&&x.includes('OVERHUMAN Pro')&&x.includes('anna@example.com')&&x.includes(K.month),x);
      eq(await ev(()=>PRO.me.pro),true,'the first step changed the plan');
      eq(await text('#pro_yes'),K.wdOk,'the button');eq(calls.filter(c=>/confirm/.test(c)),[],'withdrawn before the yes');
      await pg.click('#pro_yes');await wait('#pro_now[data-state=free]');eq(calls.filter(c=>/confirm/.test(c)).map(c=>JSON.parse(c.replace(/^POST withdraw /,'')).confirm),['w1']);
      ok(/\d{1,2}:\d{2}/.test(await text('#pro_back[data-back=left]')),'no time on the receipt')});
    await t(lang+': a refusal of the server is a sentence, never its code',async()=>{
      await open(A.paid,'paid');const m=await ev(()=>['off','retry','plan','now','age','already','none','late'].map(k=>proErr({code:'billing.'+k,message:'billing.'+k})));
      eq(m.filter(x=>!x||/billing\.|pro\./.test(x)),[]);eq(await ev(()=>proErr({message:'Said as it came'})),'Said as it came')});
    await t(lang+': the withdrawal stands for its 14 days and not after, also when the server does not name the day, and after cancelling',async()=>{
      const at=(m,iso)=>ev(a=>{const w=proWithdrawUntil(a[0],new Date(a[1]).getTime());return!!w},[m,iso]);
      /* ordered on 22 December at noon: day 14 is 5 January, noon */
      eq([await at(A.contract,'2027-01-05T11:59:00+01:00'),await at(A.contract,'2027-01-05T12:01:00+01:00'),await at(A.fresh,'2027-01-05T11:59:00+01:00'),await at(A.paid,NOW)],[true,false,true,false]);
      await open(Object.assign({},A.ending,{withdrawUntil:A.fresh.withdrawUntil}),'ending');ok(await has('#pro_wd'),'cancelling took the withdrawal away')});
    await t(lang+': the payment is failing: one notice with a button to the card, Pro still works until the day',async()=>{
      await open(A.failing,'failing');eq(await ev(()=>document.querySelectorAll('.pro-fail').length),1);
      ok((await text('.pro-fail')).includes(D.fail),await text('.pro-fail'));
      await pg.click('.pro-fail .k-btn');await wait('#pay');eq(pg.url(),'https://pay.example.test/portal');
      await back('',A.hold);
      await open(A.hold,'failing');ok(await has('.pro-fail .k-btn'),'on hold: no way to the card');ok(!/202\d/.test(await text('.pro-fail')),'promises a day')});
    await t(lang+': the payment did not go through: the sum, the 9 days left counted out of 14, what to do, and the button to the card; with the days over no day is counted',async()=>{
      await open(A.failing,'failing');const x=await text('.pro-fail');ok(x.includes(K.month),'the sum: '+x);
      eq(await ev(()=>[document.querySelector('.pro-left b').textContent,document.querySelectorAll('.pro-left i').length,document.querySelectorAll('.pro-left i.on').length,document.querySelectorAll('.pro-rows>div').length,document.querySelectorAll('.pro-item').length]),['9',14,9,3,0]);
      ok(await has('#pro_cancel')&&await has('#pro_portal'),'no way to the receipts or to cancel');
      await open(A.hold,'failing');eq(await ev(()=>[document.querySelectorAll('.pro-left').length,document.querySelectorAll('.pro-rows>div').length]),[0,3])});
    await t(lang+': the payment arrived: the sum, until when, what follows; the reaction plays once; cancelling then says so',async()=>{
      const anims=()=>ev(()=>document.getAnimations().filter(a=>/^pro-/.test(a.animationName||'')).map(a=>a.animationName).sort());
      for(const [me,sum,day] of [[A.fresh,K.month,D.next],[Object.assign({},A.year,{withdrawUntil:A.fresh.withdrawUntil}),K.year,D.year]]){
        await back('?pro=done',me);await wait('#pro_back[data-back=done]');
        eq(await anims(),['pro-draw','pro-pop','pro-rise','pro-run'],'the reaction');
        const x=await text('.pro-slip');ok(x.split(sum).length===3&&x.includes(day),x);eq(await ev(()=>document.querySelectorAll('.pro-item').length),0,'sells Pro again');
        await pg.waitForTimeout(1300);await ev(()=>render());eq(await anims(),[],'it plays again on a redraw')}
      await pg.emulateMedia({reducedMotion:'reduce'});
      try{await ev(()=>{PROUI.glad=Date.now();render()});eq((await anims()).filter(x=>x!=='pro-show'),[],'moves with reduce-motion')}finally{await pg.emulateMedia({reducedMotion:null})}
      after={cancel:A.ending};await pg.click('#pro_cancel');await pg.click('#pro_yes');await wait('#pro_now[data-state=ending]');ok(!(await has('#pro_back')),'still says the payment has just arrived');after={}});
    await t(lang+': a gift: until its day, or for good; nothing to pay or cancel',async()=>{
      await open(A.gift,'gift');ok((await text('.pro-top')).includes(D.gift),await text('.pro-top'));await noBuy();ok(!(await has('#pro_cancel')),'offers to cancel a gift');
      await open(A.good,'gift');ok(!/\d/.test(await text('.pro-top')),'a day on a gift for good: '+await text('.pro-top'));await noBuy()});
    await t(lang+': under 18: no price and no button even if the server allowed it; body fat from photos is not offered',async()=>{
      await open(A.free,'free');const all=await ev(()=>document.querySelectorAll('.pro-item').length);
      await open(A.minor,'free',2010);await noBuy();await noSum();ok(await has('#pro_age'),'nothing says why');ok(!(await has('#pro_age button')),'asks a birthday that is known');
      eq(await ev(()=>document.querySelectorAll('.pro-item').length),all-1);
      await open(A.free,'free',2010);await noBuy();
      await open(A.trial,'trial',2010);await noBuy();await noSum()});
    await t(lang+': no date of birth: says so, with the way to add it',async()=>{
      await open(A.minor,'free',null);await noBuy();await pg.click('#pro_age button');eq(await ev(()=>NAV[NAV.length-1].screen),'setId')});
    await t(lang+': signed out: the sign-in screen stands before Pro, with no price and no order; signed in again, the Pro screen is back',async()=>{
      await open(A.free,'free');
      try{await ev(()=>{CL().token=null;CL().user=null;render()});await wait('.signin #au_mail');await noBuy();await noSum();ok(!await has('#pro_now'),'Pro drawn with nobody signed in');
        await pg.waitForTimeout(400)}   // the asking of before is over: what is asked after the sign-in, the page asks itself
      finally{await ev(s=>{(0,eval)(s)},SIGNIN)}
      await ev(()=>render());await wait('#pro_now[data-state=free]')});
    await t(lang+': the server cannot be reached: its reason and a retry that works',async()=>{
      FAIL='me';await ev(()=>{PRO={tok:null};NAV=[];TAB='me';render();proOpen()});
      await pg.waitForFunction(()=>/The server said no/.test(document.querySelector('.pro-top').innerText),null,{timeout:20000});await noBuy();
      /* No question of before is still on its way: one answered after the server is switched would draw the plan by itself
         and take the button from under the tap, and the retry would be proved by an answer it never asked for (CI, 28 Dec). */
      await pg.waitForFunction(()=>!PRO.busy,null,{timeout:20000});
      /* The draw of More asks too (proNeed -> proAsk, a setTimeout of 0): the first answer can show the error while the
         second question is still only scheduled, and it then reaches the server switched back and draws the plan under the
         tap (CI, PR 758). A timer set now fires after every one scheduled before it, so after it each question is asked. */
      await ev(()=>new Promise(r=>setTimeout(r,50)));await pg.waitForFunction(()=>!PRO.busy,null,{timeout:20000});
      /* The server comes back only with the tap. Switched back before it, any question asked on the way to the tap (CI
         29 Dec, main dc6b670 and PR 768: the button went and never came back, so the plan had arrived by itself) drew
         the plan and took the button away, which is what the app should do for a person, and the tap timed out.
         Now each such question is still refused, the error and its button stay, and the plan can come only from the retry. */
      FAIL='tap:me';ME=A.paid;const asked=calls.length;
      await ev(()=>{window.__proTap=false;document.addEventListener('pointerdown',function d(e){if(e.target.closest&&e.target.closest('.pro-top button')){window.__proTap=true;document.removeEventListener('pointerdown',d,true)}},true)});
      try{await pg.click('.pro-top button')}finally{FAIL=''}
      await wait('#pro_now[data-state=paid]');ok(calls.slice(asked).some(c=>c==='GET me '),'the retry asked the server again')});
    await t(lang+': the cards are one size and swipe inside their own strip, the page does not move sideways; a sign in the table is also said in words, and the last card carries the own face and name',async()=>{
      await open(A.free,'free');
      const r=await ev(()=>{const s=document.querySelector('.pro-strip'),c=[...s.children].map(e=>e.getBoundingClientRect()),d=document.scrollingElement;s.scrollLeft=9999;
        const e=s.lastElementChild.getBoundingClientRect(),x=[[...new Set(c.map(b=>Math.round(b.width)+'x'+Math.round(b.height)))].length,s.scrollLeft>500,e.right<=innerWidth,d.scrollWidth<=innerWidth];s.scrollLeft=0;return x});
      eq(r,[1,true,true,true],'sizes, swipes, the last one whole, the page');
      const say=k=>ev(k=>[...document.querySelectorAll('.pro-row[data-item='+k+']>[role=img]')].map(e=>e.getAttribute('aria-label')),k);
      eq(await say('programs'),lang==='uk'?['Без Pro: 5','З Pro: без ліміту']:['Without Pro: 5','With Pro: no limit']);eq(await say('ai'),lang==='uk'?['Без Pro: немає','З Pro: є']:['Without Pro: not included','With Pro: included']);
      eq(await ev(()=>[document.querySelector('.pro-seenn b').textContent===(CL().user.name||ST.profile.name),document.querySelectorAll('.pro-seen .pro-face').length,document.querySelectorAll('.pro-seen .k-pro').length]),[true,1,1])});
    await t(lang+': each state leads with a picture of its own, drawn from the files of the theme on screen, and never cut at the sides',async()=>{
      const seen={};
      for(const [k,want] of [['early','have'],['paid','mine'],['failing','fail']]){
        await open(A[k],A[k].status==='grace'?'failing':k);await pg.waitForFunction(()=>[...document.querySelectorAll('.pro-hero img')].some(i=>i.getClientRects().length&&i.naturalWidth>400),null,{timeout:20000});
        const r=await ev(()=>{const h=document.querySelector('.pro-hero');return[h.dataset.pic,[...h.querySelectorAll('img')].filter(i=>i.getClientRects().length).map(i=>i.getAttribute('src'))]});
        eq(r[0],want,k);eq(r[1].length,1,k+': pictures shown');ok(r[1][0].startsWith('/img/pro/'+want+'-'),r[1][0]);seen[r[1][0]]=1}
      eq(Object.keys(seen).length,3);
      await open(A.free,'free');for(const [w,p] of [['stats','steps']]){await ev(w=>{NAV=[];proOpen(w);document.querySelector('#pro_popgo').click()},w);eq(await ev(()=>document.querySelector('.pro-hero').dataset.pic),p,w)}});
    await t(lang+': only what the owner has under Pro stands on the screen: switched off, a row and its words are gone, and nothing unbuilt is named',async()=>{
      const ids=()=>ev(()=>[...document.querySelectorAll('.pro-item')].map(e=>e.dataset.item));
      const w=over=>{const f=Object.assign({},A.free.features,over);return Object.assign({},A.free,{features:f,free:f})}, open1=o=>Object.assign({},A.free.features.open,o);
      await open(A.free,'free');/* Max (Ivan, 28 Dec): the plan to a start, own intervals without a limit and the year plan moved from Pro to Max, with three
         times the AI; they stand in the Max group, after what Pro gives */
      eq(await ids(),['explain','weekly','label','swap','stats','strength','periods','api','bodyfat','programs','meso','lift','exercises','gyms','recipes','integrations','history','compare','apikey','ai','race','workouts','yearplan','ai3','clients','support']);
      eq(await ev(()=>[...document.querySelectorAll('.pro-gh')].map(e=>e.textContent)),lang==='uk'?['Тренування','Їжа','Дані та AI','З Max','Скоро']:['Training','Food','Data and AI','With Max','Coming soon']);
      /* every number is the server\'s: change the map and the rows say the new one */
      const m=w({mesocycles:3,workouts:7,exercises:8,gyms:4,recipes:9});await open(m,'free');for(const [k,n] of [['meso',3],['workouts',7],['exercises',8],['gyms',4],['recipes',9]])ok(new RegExp('\\b'+n+'\\b').test(await text('.pro-item[data-item='+k+'] .pro-f')),k+': '+await text('.pro-item[data-item='+k+']'));
      await open(A.free,'free');
      /* what is decided and not built stands under the heading that says so, and nowhere else (Ivan, 25 Dec) */
      const s=await ev(()=>{const v=document.querySelector('#view'),l=[...v.querySelectorAll('.pro-rowsl')].pop(),soon=l.innerText,all=v.innerText;return[all.replace(soon,''),soon,[...l.querySelectorAll('.pro-item')].map(e=>e.dataset.item),l.querySelector('[data-item=clients] .pro-f').innerText]});
      ok(!/coach|trainer|client|тренер[аіу]|клієнт/i.test(s[0]),'something not built yet is promised');eq(s[2],['clients']);eq(s[3].trim(),'1');
      const tile=async k=>text('.pro-item[data-item='+k+']');ok(/Garmin/.test(await tile('integrations'))&&/\b2\b/.test(await tile('integrations'))&&/\b5\b/.test(await tile('programs')),'the rows do not name the 2, Garmin and the 5');
      await open(w({open:open1({label:true,swap:true}),programmes:null,mesocycles:null,workouts:null,exercises:null,gyms:null,recipes:null,integrations:null}),'free');
      eq(await ids(),['explain','weekly','swap','stats','strength','periods','api','bodyfat','lift','history','compare','apikey','race','yearplan','ai3','clients','support']);   // no limit on own workouts: no Max row for them
      ok(/\b3\b/.test(await text('.pro-item[data-item=stats]>p'))&&/\b3\b/.test(await text('.pro-item[data-item=history] .pro-f')),await tile('stats'));
      ok(await ev(()=>!/[{}]|pro\./.test(document.querySelector('#view').innerText)),'a raw text');
      await open(w({open:{explain:true,weekly:true,swap:true,draft:true,label:true,bodyfat:true,periods:true,year:true,strength:true,start:true,api:true},programmes:null,mesocycles:null,workouts:null,exercises:null,gyms:null,recipes:null,statsMonths:null,integrations:null}),'free');
      eq(await ev(()=>[document.querySelectorAll('.pro-gets,.pro-item').length,document.querySelectorAll('.pro-hero').length]),[0,1],'an empty list')});
    await t(lang+': the Plan row on More says where the plan stands and opens the screen; Back returns to More',async()=>{
      ME=A.trial;await ev(()=>{PRO={tok:null};NAV=[];TAB='me';render()});
      await pg.waitForFunction(d=>{const e=document.querySelector('#p_plan');return e&&e.innerText.replace(/\u00a0/g,' ').includes(d)},D.d14.replace(' 2027',''),{timeout:20000});
      await pg.click('#p_plan');await wait('#pro_now');await pg.click(':is(#view,#pinhost) .k-back');eq(await ev(()=>[TAB,NAV.length]),['me',0])});
    await t(lang+': the plan on More says each state in its own words with a picture of its own, and stays one height, also before the answer',async()=>{
      const L=lang==='uk'?{early:'Pro до 22\u00a0березня',free:'Безкоштовний план',failing:'Оплата не пройшла',ending:'Pro до 22\u00a0січня'}:{early:'Pro until 22\u00a0March',free:'Free plan',failing:'Payment failed',ending:'Pro until 22\u00a0January'};
      const card=x=>ev(js=>{(0,eval)("NAV=[];TAB='me';"+js+'render();');const e=document.querySelector('#p_plan'),i=[...e.querySelectorAll('img')].filter(x=>x.getClientRects().length);
        return{name:e.querySelector('b').textContent,h:e.offsetHeight,pic:i.map(x=>x.getAttribute('src').split('/').pop())}},x);
      const h=(await card(proSet(A.free))).h;
      for(const k in L){const c=await card(proSet(A[k]));eq([c.name,c.h,c.pic.length],[L[k],h,1],k);
        eq(c.pic[0].replace(/-(dark|light)\.webp$/,'').replace('.webp',''),{free:'plan-grow',failing:'plan-card',ending:'plan-time'}[k]||'plan-wall',k+' picture')}   /* five pictures in turn: December, the twelfth month, has the second */
      const z=await card("PRO={tok:String(CL().token),me:null,err:'',busy:new Promise(()=>{}),at:0};");eq([z.h,z.pic.length],[h,0],'no answer yet');});

    /* Vanshvab, 28 Dec: «у кого вже все оплачено, лише по кліку на маленький фіолетовенький про зверху … щоб тобі показувалася
       унікальна твоя інформація. Твій статус і так далі. А не всім одне те саме.» */
    await t(lang+': Pro that is already one\'s own (paid, a gift, the owner\'s for good): no card on More, the Pro by the name opens a page of one\'s own, not the sales page',async()=>{
      const W=lang==='uk'?{good:['Назавжди','Нічого платити'],gift:[D.gift,'Нічого платити'],paid:[D.next,'89 кр щомісяця']}:{good:['For good','Nothing to pay'],gift:[D.gift,'Nothing to pay'],paid:[D.next,'89 kr every month']};
      const owner=Object.assign({},A.good,{source:'grant'});
      for(const [k,m] of [['good',owner],['gift',A.gift],['paid',A.paid]]){
        ME=m;await ev(js=>{(0,eval)(js)},"if(SHEET)closeSheet();"+proSet(m)+"NAV=[];TAB='me';render()");
        eq(await ev(()=>[!!document.querySelector('#p_plan'),!!document.querySelector('.mehead .k-probtn')]),[false,true],k+': the card, the label');
        await pg.tap('.mehead .k-probtn');await wait('#pro_now[data-mine]');
        const r=await ev(()=>({cells:[...document.querySelectorAll('.pro-mine dd')].map(x=>x.innerText.replace(/\s+/g,' ').replace(/\u00a0/g,' ')),
          sell:document.querySelectorAll('.pro-strip,.pro-cmph,.pro-f,#pro_togo,.pro-price').length,has:document.querySelectorAll('.pro-cmp.mine .pro-row').length,
          cancel:!!document.querySelector('#pro_cancel'),screen:NAV.map(x=>x.screen)}));
        eq([r.cells,r.sell,r.has>5,r.cancel,r.screen],[W[k],0,true,k==='paid',['pro']],k);
        await pg.click(':is(#view,#pinhost) .k-back');eq(await ev(()=>[TAB,NAV.length]),['me',0],k+': Back')}
      /* the way to give Pro to a friend stands on the page as soon as its own file draws it, on one's own page and on the general one */
      await ev(()=>{window.proGiftRow=()=>'<div id="t_gift"></div>'});
      try{await open(A.paid,'paid');ok(await has('#t_gift'),'not on one\'s own page');await open(A.free,'free');ok(await has('#t_gift'),'not on the general page')}
      finally{await ev(()=>{delete window.proGiftRow})}});
    /* the split before the payments (Ivan, 23 Dec) */
    await t(lang+': while nothing can be bought: one headline and one line, no recommendation, "cannot be bought yet" once and under the benefits, no price, no button, no question about age',async()=>{
      const W=await ev(()=>[t('pro.more'),t('pro.soon'),t('pro.rec')]), times=(x,w)=>x.split(w).length-1;
      for(const [me,st,born,why] of [[A.soon,'free',1995],[A.soon,'free',null],[A.early,'early',1995],[A.soon,'free',1995,'stats']]){
        await open(me,st,born);if(why){await ev(w=>{NAV=[];proOpen(w);document.querySelector('#pro_popgo').click()},why);await wait('#pro_why')}
        await noBuy();if(st==='free')await noSum();ok(!(await has('#pro_togo'))&&!(await has('#pro_age')),'a way that leads nowhere');
        const all=await text('#view'),n=await ev(()=>[document.querySelectorAll('.pro-top p:not(.pro-now)').length,document.querySelectorAll('.pro-foot p').length]);
        eq(times(all,W[1]),1,'said twice or never');ok((await text('.pro-foot')).includes(W[1]),'not under the benefits');ok(!all.includes(W[2]),'recommends what cannot be bought');
        ok(n[0]<=1&&n[1]<=2,'too much text: '+n);if(st==='free'&&!why)ok(all.includes(W[0]),all);ok(await has('.pro-item'),'no benefits');
        await ev(()=>go('proorder'));ok(!(await has('#pro_go')),'the order opens while the shop is closed')}});
    await t(lang+': with the AI off during the free time: said plainly that its parts do not work and the time runs on, with no push to switch it on',async()=>{
      await open(A.early,'early');const line=await ev(()=>t('pro.aiOff'));ok(!(await text('.pro-top')).includes(line),'said with the AI on');
      await ev(()=>{const c=CL();c.consent=Object.assign({},c.consent,{ai:{granted:false,at:1,v:'1'}});render()});
      try{ok((await text('.pro-top')).includes(line),'not said');ok(lang==='en'?/do not work/.test(line)&&/time runs on/.test(line):/не працюють/.test(line)&&/іде далі/.test(line),line);
        ok(!/wait|switch it on|turn it on|чека|ввімкн|увімкн/i.test(line),'pushes the AI or says Pro waits: '+line)}
      finally{await ev(()=>{delete CL().consent.ai})}});
    await t(lang+': once it can be bought the page recommends it, with the way to the order',async()=>{await open(A.free,'free');ok((await text('.pro-top')).includes(await ev(()=>t('pro.rec'))),'no recommendation');ok(await has('#pro_togo'))});
    /* the small label: Ivan, 23 Dec: «по кліку на будь-яке Pro… повинна відкриватися сторінка Pro» */
    await t(lang+': the label beside the own name: 44 px to a real finger, opens the Pro screen and nothing else, Back returns; none without Pro or before the launch',async()=>{
      const me=async m=>{ME=m;await ev(js=>{(0,eval)(js)},"if(SHEET)closeSheet();"+proSet(m)+"NAV=[];TAB='me';render()")};
      await me(A.early);const r=await ev(()=>{const b=document.querySelector('.mehead .k-probtn').getBoundingClientRect();return[b.width,b.height,document.querySelector('.mehead .k-probtn').tagName,document.querySelector('.mehead .k-pro').textContent]});
      ok(r[0]>=44&&r[1]>=44,'the tap: '+r);eq(r.slice(2),['BUTTON','Max'],'the free time at the launch is Max');
      await pg.tap('.mehead .k-probtn .k-pro');await wait('#pro_now');eq(await ev(()=>[NAV.map(x=>x.screen),!!SHEET]),[['pro'],false]);ok(await has('.pro-item'),'no benefits');
      await pg.tap(':is(#view,#pinhost) .k-back');eq(await ev(()=>[TAB,NAV.length]),['me',0]);
      for(const k of ['free','off','soon']){await me(A[k]);eq(await ev(()=>document.querySelectorAll('.mehead .k-pro').length),0,k)}});
    await t(lang+': the name of the plan carries the label in every state, and every "Pro" label is the one shape of the kit',async()=>{
      for(const k of Object.keys(A)){await ev(js=>{(0,eval)(js);NAV=[];TAB='me';go('pro')},proSet(A[k]));eq(await ev(()=>document.querySelector('.pro-name').textContent+'|'+document.querySelectorAll('.pro-name .k-pro').length),
        /* the plan the account holds names itself: Max on Max (Ivan, 29 Dec: «у мене повинен бути Max, а ще досі світиться Pro») */
        'OVERHUMAN '+(A[k].launched&&A[k].pro&&A[k].tier!=='pro'?'Max':'Pro')+'|1',k)}
      ok(Object.keys(A).some(k=>A[k].launched&&A[k].pro&&A[k].tier==='pro')&&Object.keys(A).some(k=>A[k].launched&&A[k].pro&&A[k].tier!=='pro'),'both plans among the states')});
    /* the Pro row at the AI places */
    /* AI is asked first: its waiting line turns until the answer, then the app's own answer stands */
    const rest=()=>pg.waitForFunction(()=>!document.querySelector('#view .k-spin,#view .k-wait,#scrim .k-wait,#scrim .k-spin,#scrim .k-skel'),null,{timeout:20000});
    const at=async(me,js)=>{ME=me;await ev(()=>{if(SHEET)closeSheet();PRO={tok:null};return proLoad()});await ev(js=>{(0,eval)('{'+js+'}')},js);await rest();return ev(()=>document.querySelectorAll('.pro-mark').length)};
    const PLACES={weekly:"NAV=[{screen:'weekly'}];render()",swap:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));NAV=[{screen:'swap',params:{ei:0}}];render();swapWhy('plain')",
      label:"NAV=[];TAB='food';render();scanSheet('label')",
      why:"NAV=[];TAB='prog';render();const i=Math.max(0,COACHLIST.findIndex(x=>x.code==='undermev'));coachSheet(i);coachWhy(i)"};
    await t(lang+': the PRO row stands at each AI place, once, and the app\'s own answer stays word for word',async()=>{
      const words=async()=>{return ev(()=>{const r=(document.querySelector('#scrim .sheet')||document.querySelector('#view')).cloneNode(true);const cam=r.querySelector('#scanmsg');if(cam)cam.remove();   // the camera's own line, which changes when a machine without one says so
        r.querySelectorAll('.pro-mark').forEach(m=>(m.closest('.k-list')||m).remove());return r.textContent.replace(/\s+/g,' ')})};
      for(const k in PLACES){
        eq(await at(A.early,PLACES[k]),0,k+' while nothing is enforced');const was=await words();
        eq(await at(A.free,PLACES[k]),1,k+' without Pro');const now=await words();if(now!==was){let i=0;while(now[i]===was[i])i++;throw new Error(k+': the rest of the screen changed: "'+was.slice(i-20,i+80)+'" -> "'+now.slice(i-20,i+80)+'"')}
        eq(await at(A.paid,PLACES[k]),0,k+' with Pro')}});
    await t(lang+': AI switched off by the person: no PRO row anywhere',async()=>{
      for(const k in PLACES)eq(await at(A.free,"const c=CL();c.consent=Object.assign({},c.consent,{ai:{granted:false,at:1,v:'1'}});"+PLACES[k]),0,k);
      await ev(()=>{delete CL().consent.ai})});
    await t(lang+': the row opens the Pro screen; Back returns to the sheet it stood on',async()=>{
      await at(A.free,PLACES.why);eq(await text('.pro-mark .k-pro'),'Pro');await pg.tap('.pro-mark .k-pro');await wait('#pro_now');ok(!(await has('#scrim .sheet')),'the sheet stays over the screen');
      await pg.click(':is(#view,#pinhost) .k-back');await wait('#scrim .sheet');eq(await ev(()=>[TAB,NAV.length]),['prog',0])});
    await t(lang+': the plan never goes into the synced state',async()=>{
      const s=await ev(()=>JSON.stringify(ST));ok(!/"canBuy"|"enforced"|withdrawUntil/.test(s),'the plan is in ST')});
    await t(lang+': at 320 px nothing is wider than the screen in any state',async()=>{
      const states={off:'off',early:'early',tester:'tester',trial:'trial',free:'free',fresh:'paid',ending:'ending',failing:'failing',gift:'gift'};
      for(const k in states){await open(A[k],states[k]);ok(await ev(()=>document.documentElement.scrollWidth<=innerWidth+1),k+' is wider')}});
    await t(lang+': no errors in the page',async()=>eq(P.errors.filter(e=>!/Failed to load resource/.test(e)),[]));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
