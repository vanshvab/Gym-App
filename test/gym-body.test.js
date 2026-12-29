/* The old gym sheet, action by action. All records use the format the
   unsplit screen wrote, including a movement marked before how existed. */
const {boot,must}=require('./probe.js');
const assert=require('node:assert/strict');
(async()=>{
  const P=await boot({strictCsp:true,seed:'lifter',lang:'en'});must(P,'browser');
  const page=P.page, ev=(f,x)=>page.evaluate(f,x);
  page.setDefaultTimeout(5000);page.setDefaultNavigationTimeout(30000);
  let n=0;
  const pass=s=>console.log('PASS '+(++n)+' '+s);
  /* A page slides over the old one, which stays in the document until the slide ends: a count read after a fixed 280 ms took
     both pages in on a loaded machine (15 areas for 13, CI, 27 Dec). settled() waits for the slide's own end. */
  const tap=async s=>{await page.locator(s).first().click();await page.waitForTimeout(280);await P.settled()};
  const at=async k=>assert.equal(await ev(()=>gyTop()?.screen||TAB),k);
  const back=async k=>{await ev(()=>navBack());await page.waitForTimeout(280);await P.settled();await at(k)};
  const confirm=()=>tap('#scrim .danger');
  const legacy={gym:{eq:{band:false},no:['s_hack_squat'],lack:['rack'],asked:true},
    inj:[{area:'shoulder',since:'2026-12-12',off:['s_machine_shoulder_press'],dx:'Example',clinic:true},{area:'elbow',since:'2026-12-10',off:['s_leg_press']}],
    limb:[{limb:'leg',side:'l',since:'2026-12-12'}],events:[{kind:'work',date:'2026-12-12',note:'Example'}]};
  try{
    await ev(x=>{Object.assign(ST.profile,x);save();TAB='me';NAV=[];render()},legacy);
    await page.waitForTimeout(450);await page.reload({waitUntil:'domcontentloaded',timeout:30000});
    await page.waitForFunction(()=>typeof ST!=='undefined'&&ST.profile.gym?.asked&&document.querySelector('#view')?.children.length);
    await ev(()=>{TAB='me';NAV=[];render()});
    const data=()=>ev(keys=>Object.fromEntries(keys.map(k=>[k,ST.profile[k]])),Object.keys(legacy));
    assert.deepEqual(await data(),legacy);
    await ev(()=>{
      const doc=s=>{const d=document.createElement('div');d.innerHTML=s;return d};
      for(const [html,paths] of [[gymCard(),['gyms','myBody']],[lkExact(),['gyms','myBody']],[obnPlan(),['myBody']],[`<button onclick="${FW_GO.gear}"></button>`,['gyms']]]){
        for(const k of paths){
          const b=doc(html).querySelector(`[onclick="go('${k}')"]`);
          if(!b)throw Error('missing '+k);
          b.click();if(gyTop()?.screen!==k)throw Error('wrong destination '+k);
          navBack();if(NAV.length||TAB!=='me')throw Error('back from '+k);
        }
      }
    });
    pass('reload and routes from profile, plan, onboarding and partner equipment');
    await tap('.metile[onclick*=myBody]');await at('myBody');
    assert.equal(await page.locator('.bp-limb[aria-pressed=true]').count(),1);
    await tap('.bp-grid .k-row[onclick*=bodyPlace]');
    assert.equal(await page.inputValue('#bp_dx'),'Example');
    assert.equal(await page.locator('[onclick*=bpChoose]').count(),4);
    await back('myBody');await page.locator('.bp-grid .k-row[onclick*=bodyPlace]').last().click();await page.waitForSelector('.pain-wide');
    assert.equal(await page.locator('[onclick*=injWideDo]').count(),2);
    await back('myBody');
    await tap('.bp-head button');await at('bodyAreas');
    assert.equal(await page.locator('.bp-mini').count(),await ev(()=>Object.keys(INJURY_AREAS).length));
    await tap('[onclick*=knee]');await at('bodyPlace');await back('bodyAreas');await back('myBody');
    await tap('[onclick*=bodyRoutine]');await at('bodyRoutine');
    assert.equal(await page.locator('[onclick*=addEvent]').count(),5);
    await back('myBody');await back('me');
    await tap('.metile[onclick*=gyms]');await at('gyms');
    assert.deepEqual(await data(),legacy);
    pass('all areas, old scope prompt, doctor, limb, routine and Back preserve previous answers');
    await ev(()=>{window.oldPhone=structuredClone(syncSnapshot())});
    await tap('.gymrow[onclick*=s_hack_squat]');
    assert.deepEqual((await data()).gym.no,[]);
    await tap('[onclick*=gymAddNo]');assert.equal(await ev(()=>window.__pickeq),'=machine');
    await ev(()=>pickTake('s_leg_press'));await at('gyms');
    assert.deepEqual((await data()).gym.no,['s_leg_press']);
    await tap('.gy-door');await at('gymMiss');
    assert.equal(await page.locator('.gp').count(),await ev(()=>EQ_CLASSES.length));
    await tap('.gp[onclick*=band]');await back('gyms');await back('me');
    pass('individual machine, search, equipment groups and return to More');
    await tap('.metile[onclick*=myBody]');
    const fig=page.locator('.bp-figure').first(), box=await fig.boundingBox();
    await fig.click({position:{x:box.width*.2,y:box.height*.21}});
    await page.waitForSelector('#bp_dx');
    await tap('[onclick*=tear]');await page.fill('#bp_dx','Edited');
    await tap('.k-bar button');await at('myBody');
    const x=(await data()).inj[0];
    assert.deepEqual(x,{...legacy.inj[0],how:'tear',dx:'Edited'});
    await tap('.bp-limb[aria-pressed=true]');await confirm();
    assert.deepEqual((await data()).limb,[]);
    await tap('.bp-limb');assert.equal((await data()).limb[0].side,'l');
    await tap('[onclick*=bodyRoutine]');await tap('[onclick*=trip]');
    assert.equal((await data()).events[0].kind,'trip');
    await tap('#view .del');await confirm();assert.deepEqual((await data()).events,legacy.events);
    await back('myBody');
    pass('figure, severity, doctor, Keep off and event confirmations');
    const [merged,current,incoming]=await ev(()=>{
      const old=window.oldPhone,now=syncSnapshot(),mine=CL().mine;
      try{
        CL().mine=true;
        const merged=syncCombine(structuredClone(old));
        old.profile.events=[];old.stamps[syncPickKey(['profile','events'])]=Date.now()+500;
        return [merged.profile,now.profile,syncCombine(old).profile];
      }finally{CL().mine=mine;delete window.oldPhone}
    });
    for(const k of ['inj','limb','events','gym'])assert.deepEqual(merged[k],current[k],k);
    assert.deepEqual(incoming.events,[]);assert.deepEqual(incoming.inj,current.inj);
    pass('sync with old phone keeps newer edits here and a later deletion there');
    await tap('.bp-head button');await tap('[onclick*=knee]');await tap('[onclick*=tweak]');
    assert.equal((await data()).inj.length,3);await tap('#view .del');await confirm();await at('bodyAreas');
    assert.deepEqual((await data()).inj,[x,legacy.inj[1]]);assert.deepEqual(P.errors,[]);
    pass('add and delete by list without changing another mark');
    await back('myBody');await back('me');
    const other=await ev(()=>gymAdd('Studio',''));
    await tap('.metile[onclick*=gyms]');
    await tap('#gydots button:nth-child(2)');
    await page.waitForFunction(id=>gyTop()?.params.at===id,other);
    await tap('.gymrow[onclick*=s_hack_squat]');
    await tap('.gy-door');await tap('.gp[onclick*=barbell]');await back('gyms');
    const gyms=await ev(id=>[gymState('main'),gymState(id)],other);
    assert.deepEqual(gyms[0].no,['s_leg_press']);assert.notEqual(gyms[0].eq.barbell,false);
    assert.deepEqual(gyms[1].no,['s_hack_squat']);assert.equal(gyms[1].eq.barbell,false);
    assert.deepEqual(P.errors,[]);
    pass('changing the displayed gym never edits the other one');
    /* The number on top is what the list says: a group switched off, a rack, a leg curl, two movements marked by hand. */
    const shows=()=>ev(()=>({say:+/\d+/.exec(document.querySelector('.gy-summary').textContent)?.[0]||0,rows:[...document.querySelectorAll('.gy-kit .k-value')].filter(e=>e.textContent===t('gymkit.gone')).length,
      other:[...document.querySelectorAll('.gymgone .k-label')].map(e=>e.textContent)}));
    const kit=g=>ev(g=>{ST.profile.gym=g;ST.profile.gyms={};save();TAB='me';NAV=[];render();go('gyms')},g);
    await kit({eq:{band:false},no:['s_hack_squat','s_leg_press'],lack:['rack','legcurl'],asked:true});await page.waitForTimeout(280);
    assert.deepEqual(await shows(),{say:5,rows:5,other:await ev(()=>[EQ_CLASSES.find(k=>k[0]==='band')[1],gyItem('rack')])});
    await tap('.gymgone:nth-child(2)');await at('gymCat');await back('gyms');await tap('.gymgone');await at('gymMiss');await back('gyms');
    await kit({eq:{},no:[],lack:['legpress'],asked:true});await page.waitForTimeout(280);
    const one=await shows();assert.equal(one.say,one.rows);assert.ok(one.rows>=1);assert.deepEqual(one.other,[]);
    await kit({eq:{machine:false},no:[],asked:true});await page.waitForTimeout(280);
    const off=await shows();assert.equal(off.say,off.rows);assert.ok(off.rows>10);
    await kit({eq:{},no:[],asked:true});await page.waitForTimeout(280);assert.deepEqual(await shows(),{say:0,rows:0,other:[]});
    pass('the number of missing things is the number of rows that say so, whichever way they were marked');
    await ev(()=>{ST.profile.limb=[{limb:'leg',since:'2026-12-01'},{limb:'arm',side:'r',since:'2026-12-02'}];
      ST.profile.inj=[{area:'knee',how:'tear',since:'2026-12-01',off:[]},{area:'knee',how:'tweak',since:'2026-12-03',off:[]}];save();TAB='me';NAV=[];render();go('myBody')});await page.waitForTimeout(280);
    const cards=page.locator('.bp-grid .k-row[onclick*=bodyPlace]');assert.equal(await cards.count(),2);
    await cards.nth(1).click();await page.waitForTimeout(280);await tap('#view .del');await confirm();
    assert.deepEqual((await ev(()=>ST.profile.inj)).map(x=>x.how),['tear']);await at('myBody');
    await tap('.bp-grid .k-row .del');await confirm();
    assert.deepEqual(await ev(()=>ST.profile.limb.map(x=>x.side)),['r']);
    pass('an old mark with no side, and two marks of one place, are each seen and removed alone');
    await page.setViewportSize({width:1440,height:900});
    for(const s of ['myBody','gyms']){
      await ev(s=>{TAB='me';NAV=[];render();go(s)},s);await page.waitForTimeout(400);
      const r=await ev(()=>{const b=e=>e.getBoundingClientRect(),q=s=>[...document.querySelectorAll(s)].map(b),g=b(document.querySelector('.bp-grid,.gy-overview')),L=q('.bp-limb'),R=q('.gy-kit [aria-pressed]');
        return{w:g.width,side:document.documentElement.scrollWidth-innerWidth,limbs:new Set(L.map(x=>x.top+':'+x.height)).size,cols:new Set(R.map(x=>Math.round(x.left))).size,fig:q('.bp-figure').map(x=>[x.width,x.bottom])}});
      assert.ok(r.w>=1100&&r.w<=1200&&r.side<=0,JSON.stringify(r));
      if(s==='myBody'){assert.equal(r.limbs,1);assert.ok(r.fig.every(x=>x[0]>200&&x[1]<900),JSON.stringify(r))}else assert.equal(r.cols,2);
    }
    assert.deepEqual(P.errors,[]);
    pass('on a computer both take 1100 to 1200 px: the figure whole and large, limbs in one even row, machines in two columns');
    console.log(n+' passed, 0 failed');
  }finally{await P.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
