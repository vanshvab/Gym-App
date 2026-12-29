/* The figure drawn before 22 Dec stands nowhere (Ivan, 22 Dec, of the month's recap: «новий манекен вже додався замість
   старого. Старого ніде не має бути. Все повинно заміститися новим»).

   Its outlines are still in the app as data (data/body-male.js, body-female.js: which side of the body a muscle is on),
   so they are its fingerprint: a path on the page with one of those outlines is the old figure. Every screen and sheet
   the layout lint knows is walked, with friends and the recap, his in dark and hers in light, and none may have one.
   Then the same with no pictures to be had: the places wait with the new figure's silhouette or an empty tile, nothing
   throws, and when the pictures come nothing on the page moves.

     node test/old-figure-gone.test.js                                          */
const {boot,must}=require('./probe.js');
const L=require('./layout-lint.test.js'), R=require('./recap-seed.js');
let pass=0,fail=0;
const ok=(c,what)=>{if(c){pass++;console.log('PASS '+what)}else{fail++;console.log('FAIL '+what)}};
const PAGE={viewport:{width:390,height:844},deviceScaleFactor:1,serviceWorkers:'block'};
const VIEWS=L.SCREENS.concat(L.SHEETS,L.CREW_SCREENS,L.CREW_SHEETS,R.SCREENS);

/* In the page: the old outlines, and what on it is drawn with one. */
const ARM=()=>{
  const S=new Set(); [BODY_MALE,BODY_FEMALE].forEach(F=>['s','f','b'].forEach(p=>Object.keys(F[p]).forEach(k=>S.add(F[p][k].split(',').slice(4).join(',')))));
  window.__old=()=>[...document.querySelectorAll('path')].filter(e=>S.has(e.getAttribute('d'))).map(e=>{const b=e.closest('[class]:not(svg):not(g)');return b?b.className:'?'}).filter((x,i,a)=>a.indexOf(x)===i);
  window.__new=()=>document.querySelectorAll('.bpl:not(.bplstill),.bplmap:not(.bplstill),.bplout').length;
  return S.size;
};
async function walk(a,views){
  const seen={views:0,fig:0,old:[],err:[]};
  for(const v of views){
    try{
      await a.page.evaluate(g=>{if(typeof closeSheet==='function')closeSheet();(0,eval)(g);if(!document.querySelector('#scrim.on'))render()},L.AGE_OFF+v.go);
      await a.page.waitForTimeout(120);
      const r=await a.page.evaluate(()=>({old:__old(),n:__new()}));
      seen.views++; if(r.n)seen.fig++; if(r.old.length)seen.old.push(v.id+': '+r.old.join(', '));
    }catch(e){seen.err.push(v.id+': '+String(e.message||e).split('\n')[0])}
  }
  return seen;
}

async function everywhere(sex,theme){
  const tag=(sex==='m'?'his':'hers')+', '+theme;
  const a=await boot({lang:sex==='m'?'uk':'en',seed:'lifter',page:PAGE,state:"ST.profile.sex='"+sex+"';ST.settings.theme='"+theme+"';save();applyTheme()"});
  if(!a){console.log('SKIP: playwright is not installed here');process.exit(1)}
  must(await a.page.evaluate(ARM)>80,'the old outlines are not there to look for');
  /* the shop products some views open, recorded replies, as the lint has them */
  await a.page.addScriptTag({content:'window.__OFF='+require('fs').readFileSync(require('path').join(__dirname,'fixtures','real','off-products.json'),'utf8')});
  await a.page.evaluate(()=>{BPL_KINDS.forEach(k=>bplReady(k))});
  await a.page.waitForFunction("BPL_KINDS.every(k=>bplReady(k))");
  const s=await walk(a,VIEWS);
  ok(s.views>150&&s.fig>30&&!s.err.length,tag+': '+s.views+' screens and sheets opened, '+s.fig+' of them with the figure'+(s.err.length?' — '+s.err.slice(0,4).join('; '):''));
  ok(!s.old.length,tag+': the old figure is on none of them'+(s.old.length?' — '+s.old.slice(0,8).join('; '):''));
  /* the same look, on one place where the old outline is put back */
  await a.screen("NAV=[{screen:'ex',params:{id:'s_bench_press'}}]",'.exbody .bmfig');
  const back=await a.page.evaluate(()=>{const e=BODY_MALE.f[Object.keys(BODY_MALE.f)[0]];document.querySelector('.exbody .bmfig').innerHTML='<svg viewBox="0 0 2000 2000"><path d="'+e.split(',').slice(4).join(',')+'"/></svg>';return __old()});
  ok(back.length===1,tag+': and one old outline put back on the exercise card is seen');
  await a.close();
}

/* The places, one of each kind: a tile, the map, the filter, a map that is tapped, sore muscles, the recap, the camera. */
const PLACES=[
  ['the exercise list',"NAV=[{screen:'exList',params:{}}]",'.exrow .exthumb'],
  ['the exercise card',"NAV=[{screen:'ex',params:{id:'s_bench_press'}}]",'.exbody .bm'],
  ['the filter',"NAV=[{screen:'exList',params:{}}];render();fltOpen('ex','m')",'.fltgrid .fltfig'],
  ['the week',"NAV=[];TAB='prog';viewSet('stats.scope','gym')",'.vcbody .bm'],
  ['the recap',R.SCREENS.find(x=>x.id==='recap mus').go,'.rc-body'],
  ['the photo camera',"ST.profile.bp=[];NAV=[{screen:'body'},{screen:'bpCam'}]",'.bpposetip .bpman'],
  ['the photo tiles',"ST.profile.bp=[];NAV=[{screen:'body'}];render();msSheet(today())",'.bpslot .bpman'],
  ['the first run, nobody has said who they are','render()','.fs-card .fs-fig',{seed:'none',onboarded:false,state:"ST.onboard=Object.assign(ST.onboard||{},{at:'welcome'});"}]];
async function noPictures([name,go,sel,as],sex){
  let shut=true;
  const a=await boot(Object.assign({lang:'en',seed:'lifter',page:PAGE,wire:async p=>{await p.route('**/img/body/**',r=>shut?r.abort():r.continue())}},as||{state:"ST.profile.sex='"+sex+"';save()"})), p=a.page;
  await p.evaluate(ARM);
  await p.evaluate(g=>{(0,eval)(g);if(!document.querySelector('#scrim.on'))render()},go);
  await p.waitForSelector(sel); await p.waitForTimeout(900);
  const box=()=>p.evaluate(sel=>({at:[...document.querySelectorAll(sel)].slice(0,8).map(e=>{const r=e.getBoundingClientRect();return[r.x,r.y,r.width,r.height].map(Math.round).join()}).join(' '),tall:document.documentElement.scrollHeight,
    wait:document.querySelectorAll('.bplstill').length,off:document.querySelectorAll('.bplstill.off').length,flat:[...document.querySelectorAll('.bplstill')].filter(e=>{const r=e.getBoundingClientRect(),h=e.closest('.bmfig');return(!r.width||!r.height)&&!(h&&getComputedStyle(h).display==='none')&&e.closest(sel)}).length,old:__old()}),sel);
  const w=await box();
  ok(!w.old.length&&w.wait>0&&w.off===w.wait&&!w.flat,name+', no pictures: a quiet place of its own size, no old figure ('+JSON.stringify({wait:w.wait,off:w.off,flat:w.flat,old:w.old})+')');
  shut=false;
  await p.evaluate(()=>window.dispatchEvent(new Event('online')));
  await p.waitForFunction("!document.querySelector('.bplstill')",{timeout:15000}).catch(()=>{});
  const n=await box();
  ok(w.wait>0&&!n.wait&&n.at===w.at&&n.tall===w.tall&&!n.old.length&&!a.errors.length,name+', back online: the figure takes the place, nothing moves, nothing threw'+(n.at===w.at&&n.tall===w.tall?'':' — '+w.at+' / '+w.tall+' then '+n.at+' / '+n.tall)+(n.wait?' — '+n.wait+' still wait':'')+(a.errors[0]?' — '+a.errors[0]:''));
  await a.close();
}

(async()=>{
  await Promise.all([everywhere('m','dark'),everywhere('f','light')]);
  for(let i=0;i<PLACES.length;i+=3)await Promise.all(PLACES.slice(i,i+3).map((x,k)=>noPictures(x,(i+k)%2?'m':'f')));
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
