/* OVERHUMAN — a store app where no watch or service can be connected (the pictures of 24 Dec: Bike said "connect a
   watch" and its button led to Connections, where there was nothing to connect).

   The answers are GET integrations/garmin/status (worker/garmin.js) and GET links/status (worker/links.js).

     node test/store-nothing-connects.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const G=on=>({available:on,connected:null,full:false,waitlist:null,lastRecord:null,purged:{activity:null,health:null}});
const L=on=>({links:['wahoo','polar','hammerhead'].map(id=>({id,name:id[0].toUpperCase()+id.slice(1),ready:on&&id==='polar',on:false,lost:false})),services:[]});
const EMPTY={Bike:["NAV=[];TAB='train';viewSet('sport.scope','bike');render()",'#view .ndsoon'],Run:["viewSet('sport.scope','run');render()",'#view .ndsoon'],Swim:["viewSet('sport.scope','swim');render()",'#view .ndsoon'],
  'an added sport':["ST.settings.sportModes=undefined;NAV=[];smoAdd('padel');viewSet('sport.scope','padel');render()",'#view .smoempty'],
  Recovery:["NAV=[];TAB='me';ST.daily=[];go('recHow')",'#view .recempty']};
(async()=>{
  for(const lang of ['en','uk'])for(const app of ['ios','']){
    let g=false,l=false,P;
    try{P=await boot({lang,seed:'lifter',page:{viewport:{width:375,height:812},serviceWorkers:'block'},wire:async p=>{
      await p.addInitScript(a=>{if(a)window.Capacitor={getPlatform:()=>a}},app);
      await p.route('**/api/integrations/garmin/status',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(G(g))}));
      await p.route('**/api/links/status',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(L(l))}));
    }})}
    catch(e){console.log('boot failed: '+e.message)}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), N=lang+(app?' app: ':' website: ');
    const show=async(js,G,L)=>{g=G;l=L;await ev(js=>{if(SHEET)closeSheet();GSTAT=null;GASKED=null;GNONE=false;LINKSTAT=null;CONNASKED=null;ST.settings.garminOn=false;ST.settings.linksOn=false;ST.activities=[];(0,eval)(js)},js);await pg.waitForTimeout(350)};
    const card=sel=>ev(sel=>{const e=document.querySelector(sel),b=e.querySelector('button');return{x:e.innerText,on:b.getAttribute('onclick')}},sel);
    const CONN=/connect|підключ/i;
    await t(N+(app?'with nothing to connect every empty screen offers a file, and the button opens it':'the way to Connections stays'),async()=>{
      for(const [w,[js,sel]] of Object.entries(EMPTY)){await show(js,false,false);const c=await card(sel);
        eq(c.on,app?'importFilesSheet()':'connectOpen()',w);eq(CONN.test(c.x),!app,w+': '+c.x)}
      if(app){await show(EMPTY.Bike[0],false,false);await pg.click('#view .ndsoon button');ok(await ev(()=>NAV[NAV.length-1].screen==='histImport'&&!!document.querySelector('#imp_f')),'the file import did not open')}});
    if(app)await t(N+'with Garmin or Polar to connect the screens say so again, by themselves',async()=>{
      for(const [a,b] of [[true,false],[false,true]]){await show(EMPTY.Bike[0],a,b);const c=await card('#view .ndsoon');eq(c.on,'connectOpen()');ok(CONN.test(c.x),c.x)}});
    await t(N+'Connections: '+(app?'one way to a file while no service is listed, both when one is':'both file rows'),async()=>{
      for(const [a,b,n] of [[false,false,app?1:2],[true,false,2],[false,true,2]]){await show("NAV=[];TAB='me';connectOpen()",a,b);
        eq(await ev(()=>document.querySelectorAll('#view [onclick="importFilesSheet()"],#view #conn_file').length),n,a+' '+b)}});
    await t(N+'the button is as tall as its text needs, never under 44',async()=>{
      await show(EMPTY.Bike[0],true,false);
      const r=await ev(()=>{const b=document.querySelector('#view .ndsoon button'),q=document.createRange();q.selectNodeContents(b);const a=b.getBoundingClientRect(),c=q.getBoundingClientRect();return{h:a.height,top:c.top-a.top,bot:a.bottom-c.bottom}});
      ok(r.h>=44&&r.top>=7&&r.bot>=7,JSON.stringify(r))});
    await t(N+'the notifications row '+(app?'does not repeat the sentence under it':'keeps its value'),async()=>{
      await show("NAV=[];TAB='me';window.pushState=()=>'none';go('setNotif')",false,false);
      eq(await ev(()=>document.querySelector('#view').innerText.includes(t('set.nNoneV'))),!app)});
    await t(N+'no page errors',async()=>eq(P.errors,[]));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
