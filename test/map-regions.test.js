/* OVERHUMAN — Maps on phone (data/map-regions.js, ui/screen-mapreg.js): regions picked on the map or in the list, one
   selection, the size counted once over squares two regions share, the download, the delete that keeps a neighbour's
   squares, and the regions not offered yet. The region files are the real ones the app ships (public/data/regions/);
   the server's map files are answered by a real file of the same kind (test/fixtures/maps/routes/osm/8_122.json), with a
   404 where the server has none, as worker/map.js answers.

     node test/map-regions.test.js */
const fs=require('fs'),path=require('path');
const NO=JSON.parse(fs.readFileSync(path.join(__dirname,'../public/data/regions/NO.json'),'utf8'));
const UA=JSON.parse(fs.readFileSync(path.join(__dirname,'../public/data/regions/UA.json'),'utf8'));
const BODY=fs.readFileSync(path.join(__dirname,'fixtures/maps/routes/osm/8_122.json'));
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(v,m){if(!v)throw new Error(m)}
const R=id=>NO.regions.find(r=>r.id===id);
/* by hand: Vestfold and Telemark share 4 squares; the pair weighs the squares of both, each once */
const VF=R('NO-39'), TM=R('NO-40'), both=[...new Set(VF.squares.concat(TM.squares))];
const W=k=>(NO.squares[k].route||0)+(NO.squares[k].addr||0), pairB=both.reduce((s,k)=>s+W(k),0);
const files=both.reduce((s,k)=>s+(NO.squares[k].route?1:0)+(NO.squares[k].addr?1:0),0)+1;      // + addr/streets.json, once for Norway
const mb=b=>(b>=1e7?Math.round(b/1e6):Math.round(b/1e5)/10);

(async()=>{
  await t('the region files hold what the screen relies on: Ukraine has its 27 units, Crimea and Sevastopol among them',()=>{
    is(UA.regions.length,27); ok(UA.regions.some(r=>r.id==='UA-43')&&UA.regions.some(r=>r.id==='UA-40'),'Crimea, Sevastopol');
    is(VF.squares.filter(k=>TM.squares.indexOf(k)>=0).length,4,'shared squares'); ok(pairB<VF.bytes+TM.bytes,'the pair is lighter than the two summed')});

  /* every country the index offers has its file, and a region's size is the sum of its own squares, counted here by hand */
  await t('each country in the index has its file: Sweden 21 län, Denmark 5 regioner, every region sized by its own squares',()=>{
    const IX=require('../public/data/regions/index.json');is(IX.cc,['NO','SE','DK','UA']);
    for(const c of IX.cc){const C=require('../public/data/regions/'+c+'.json');is(C.cc,c,c+' file');
      ok(C.regions.every(r=>r.id.indexOf(c+'-')===0),c+' ids');
      for(const r of C.regions){if(r.held)continue;is(r.squares.reduce((s,k)=>s+(C.squares[k].route||0)+(C.squares[k].addr||0),0),r.bytes,r.id)}}
    is(require('../public/data/regions/SE.json').regions.length,21);is(require('../public/data/regions/DK.json').regions.length,5)});

  const {boot}=require('./probe.js');
  let server='full', asked=[];
  const P=await boot({lang:'en',seed:'none',page:{serviceWorkers:'block'},wire:async p=>{
    await p.route('**/api/map/**',r=>{const n=new URL(r.request().url()).pathname.replace(/^\/api\/map\//,'');asked.push(n);
      if(server==='none')return r.fulfill({status:404,body:''}); r.fulfill({contentType:'application/json',body:BODY})});
  }});
  if(!P){console.log('SKIP: playwright is not installed here');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), errs=[]; p.on('pageerror',e=>errs.push(e.message));
  const open=async cc=>{await ev(cc=>{closeSheet();viewSet('mapreg.cc',cc);MAPREG=null;TAB='train';NAV=[{screen:'mapRegions',params:{}}];render()},cc);await p.waitForSelector('.mr-map path');
    /* a screen that is still sliding in lets a tap fall through, as a finger would find too */
    await p.waitForFunction(()=>!document.getAnimations().some(a=>a.playState==='running'),null,{timeout:10000})};
  const row=id=>'.mr-row[data-r="'+id+'"]';
  /* a tap where a finger would land: a point of the screen that shows that region and nothing over it */
  const tapMap=async id=>{const xy=await ev(id=>{const e=document.querySelector('.mr-map path[data-r="'+id+'"]'),b=e.getBoundingClientRect();
      for(let i=1;i<20;i++)for(let j=1;j<20;j++){const x=b.left+b.width*i/20,y=b.top+b.height*j/20;if(document.elementFromPoint(x,y)===e)return[x,y]}return null},id);
    if(!xy)throw new Error('ASSUMPTION BROKEN: no point of '+id+' shows on the map');await p.mouse.click(xy[0],xy[1])};
  await t('My map leads to Maps on phone',async()=>{
    await ev(()=>{exSwitch('1');viewSet('explored.place','oslo');EXP_M=null;TAB='train';NAV=[];go('explored')});
    await p.waitForFunction(()=>[...document.querySelectorAll('.k-row')].some(e=>/mapRegions/.test(e.getAttribute('onclick')||'')),null,{timeout:30000});
    await ev(()=>[...document.querySelectorAll('.k-row')].find(e=>/mapRegions/.test(e.getAttribute('onclick')||'')).click());await p.waitForSelector('.mr-map path')});
  await t('a tap on the map ticks the row, a tick in the list lights the map, and the button weighs the pair once',async()=>{
    await open('NO');
    await tapMap('NO-39');
    is(await ev(s=>document.querySelector(s).getAttribute('aria-checked'),row('NO-39')),'true','row ticked by the map');
    await p.click(row('NO-40'));
    is(await ev(()=>[...document.querySelectorAll('.mr-map path.on')].map(e=>e.getAttribute('data-r')).sort()),['NO-39','NO-40'],'lit');
    is(await ev(()=>document.querySelectorAll('.mr-map path.glow').length),2,'glow');
    const b=await ev(()=>document.querySelector('.k-bar .k-btn').textContent);
    ok(b.indexOf('2 regions')>=0&&b.indexOf(mb(pairB).toLocaleString('en')+' MB')>=0,b+' want '+mb(pairB)+' MB');
    await p.reload();await p.waitForFunction(()=>typeof mrPicks==='function');is(await ev(()=>mrPicks('NO').sort()),['NO-39','NO-40'],'kept over a reload');
  });
  await t('the download asks for each square once, keeps it where mapJson finds it, and lists the pair on the phone',async()=>{
    await open('NO');asked=[];await p.click('.k-bar .k-btn');
    await p.waitForFunction(()=>MAPREG&&!MAPREG.job&&Object.keys(MAPREG.on||{}).length===2,null,{timeout:60000});
    is(asked.length,files,'files'); is(new Set(asked).size,asked.length,'twice');
    is(await ev(k=>mapKv('f/route/'+k+'.json').then(d=>!!d),both[0]),true);
    await p.waitForSelector('.mr-row .iconbtn');
    is(await ev(()=>[document.querySelectorAll('.mr-row .iconbtn').length,!!document.querySelector('.mr-row[data-r="NO-39"]'),document.querySelector('.k-bar .k-btn')]),[2,false,null],'on top, not again below, no button');
    is(await ev(()=>document.querySelectorAll('.mr-map path.have').length),2);
  });
  await t('deleting Vestfold asks first, then takes its own squares and leaves the four Telemark shares',async()=>{
    asked=[];await ev(()=>mrDel('NO-39'));await p.waitForFunction(()=>/Vestfold/.test(document.getElementById('scrim').innerText));
    is(await ev(()=>regOnPhone().then(o=>Object.keys(o).length)),2,'nothing before the yes');
    await ev(()=>[...document.querySelectorAll('#scrim button')].find(b=>b.textContent.trim()==='Delete').click());
    await p.waitForFunction(()=>MAPREG&&MAPREG.on&&!MAPREG.on['NO-39']);
    const own=VF.squares.filter(k=>TM.squares.indexOf(k)<0), shared=VF.squares.filter(k=>TM.squares.indexOf(k)>=0);
    is(await ev(a=>Promise.all(a.map(k=>mapKv('f/route/'+k+'.json').then(d=>!!d))),own),own.map(()=>false),'own squares');
    is(await ev(a=>Promise.all(a.map(k=>mapKv('f/route/'+k+'.json').then(d=>!!d))),shared),shared.map(()=>true),'shared squares');
    is(await ev(()=>mapKv('f/addr/streets.json').then(d=>!!d)),true,'Norway still has a region');
  });
  await t('Ukraine: a region not offered yet says so, has no size and no tick, and its map ignores a tap',async()=>{
    await open('UA');
    is(await ev(()=>{const r=document.querySelector('.mr-row[data-r="UA-43"]');return[r.getAttribute('role'),/Not available yet/.test(r.innerText),/MB/.test(r.innerText),!!r.querySelector('.chk')]}),[null,true,false,false]);
    await p.click('.mr-map path[data-r="UA-43"]',{force:true});is(await ev(()=>mrPicks('UA')),[]);
    ok(await ev(()=>document.querySelector('.mr-map path[data-r="UA-43"]').classList.contains('held')),'drawn as held');
  });
  await t('a server with no maps yet: nothing is recorded and the person is told',async()=>{
    server='none';await open('UA');await p.click('.mr-row[data-r="UA-46"]');await p.click('.k-bar .k-btn');
    await p.waitForFunction(()=>MAPREG&&!MAPREG.job);
    is(await ev(()=>regOnPhone().then(o=>!!o['UA-46'])),false);ok(/not on our server yet/.test(await ev(()=>document.body.innerText)),'toast');
  });
  await t('a long list of countries is a row that opens the search; the search finds a country by its name and takes it back to the map',async()=>{
    server='full';await open('NO');
    is(await ev(()=>[document.querySelectorAll('.mr .k-chip').length,MR_LIST.slice()]),[4,['DK','NO','SE','UA']],'four countries are chips, by name');
    /* five countries, as the index will hold once the rest of Europe is built: the chips give way to one row */
    await ev(()=>{MR_LIST=['DK','NO','SE','FI','UA'];render()});
    is(await ev(()=>[document.querySelectorAll('.mr .k-chip').length,!!document.querySelector('.mr .k-row[onclick*="openSearch"]')]),[0,true]);
    is(await ev(()=>{const h=SEARCHES.mapreg.body('ukr'),d=document.createElement('div');d.innerHTML=h;return[...d.querySelectorAll('.k-row')].map(r=>r.innerText.trim())}),['Ukraine'],'by name');
    await ev(()=>{MR_LIST=['NO','UA'];openSearch('mapreg')});await p.waitForSelector('#sq');
    await p.fill('#sq','norw');await p.waitForFunction(()=>[...document.querySelectorAll('#srch .k-row')].length===1);
    await p.click('#srch .k-row');await p.waitForSelector('.mr-map path');is(await ev(()=>[mrCc(),NAV[NAV.length-1].screen]),['NO','mapRegions']);
  });
  await t('no errors in the page',()=>is(errs,[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
