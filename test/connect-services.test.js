/* More -> Connections (Ivan / coordinator, 11 Dec): Garmin Connect and Zwift wear our own neutral line icons
   (a watch, a bike) and no service logo; Zwift is announced honestly: a row that says "Soon" (Скоро), with
   nothing to tap, no chevron and no status. Garmin and Claude still open what they opened. Three iPhones, both
   languages, through the real app.
   29 Dec (Ivan: «То має бути свої логотипи»): a service's own logo comes only where its owner allows it
   (docs/legal/brand-logos.md). Health Connect wears Google's own file on white; every other bitmap on the screen
   is a failure, Garmin and Zwift stay neutral until their permission is in. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
(async()=>{
  for(const lang of['en','uk'])for(const w of[375,390,430]){
    let P;try{P=await boot({lang:lang,seed:'lifter',page:{viewport:{width:w,height:800}},state:'ST.settings.newDesign=true;'})}catch(e){P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    await t(lang+' '+w+': Garmin = watch icon, Zwift = bike icon and "Soon", not tappable, no logos',async()=>{
      await P.page.evaluate("TAB='me';NAV=[];render();go('connect')");await P.page.waitForTimeout(400);
      const r=await P.page.evaluate(()=>{const norm=h=>{const d=document.createElement('div');d.innerHTML=h;return d.innerHTML};const rows=[...document.querySelectorAll('.k-row')];
        const by=n=>rows.find(x=>x.textContent.indexOf(n)>=0),g=by('Garmin'),z=by('Zwift');
        const ic=x=>x&&x.querySelector('.k-ic').innerHTML;
        return{g:!!g,z:!!z,gTag:g&&g.tagName,zTag:z&&z.tagName,gOn:g&&g.getAttribute('onclick'),zOn:z&&z.getAttribute('onclick'),
          gIc:ic(g),zIc:ic(z),watch:norm(icon('watch',20)),bike:norm(icon('bike',20)),zText:z&&z.textContent,zChev:!!(z&&z.querySelector('svg:last-child')&&z.lastElementChild&&z.lastElementChild.tagName==='svg'),
          imgs:[...document.querySelectorAll('.k-row img,.k-row image,.k-row picture')].map(x=>x.getAttribute('src')||x.tagName),
          hc:(()=>{const h=by('Health Connect');const im=h&&h.querySelector('.k-ic.k-logo img');return h?{src:im&&im.getAttribute('src'),w:im&&im.naturalWidth,bg:im&&getComputedStyle(im.parentNode).backgroundColor,box:im&&im.getBoundingClientRect().width}:null})(),
          page:document.body.textContent,soonCard:[...document.querySelectorAll('.ndsoon')].map(x=>x.textContent).join(' ')}});
      ok(r.g&&r.z,'Garmin or Zwift row missing');
      ok(r.gTag==='BUTTON'&&/garminOpen/.test(r.gOn),'Garmin no longer opens its screen');
      ok(r.gIc===r.watch,'Garmin icon is not the neutral watch');ok(r.zIc===r.bike,'Zwift icon is not the neutral bike');
      ok(r.zTag==='DIV'&&!r.zOn,'the Zwift row is tappable ('+r.zTag+')');ok(!r.zChev,'the Zwift row shows a chevron');
      ok(/Soon|Скоро/.test(r.zText),'no "Soon": '+r.zText);ok(r.imgs.every(x=>x==='img/brand/health-connect.png'),'a logo nobody allowed is on the screen: '+r.imgs.join(', '));
      ok(r.hc,'the Health Connect row is missing');
      ok(r.hc.src==='img/brand/health-connect.png'&&r.hc.w===192,'Health Connect does not wear its own logo: '+JSON.stringify(r.hc));
      ok(r.hc.bg==='rgb(255, 255, 255)','the Health Connect logo is not on white: '+r.hc.bg);
      ok(!/Zwift/.test(r.soonCard),'the "coming" card still promises Zwift: '+r.soonCard);
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
