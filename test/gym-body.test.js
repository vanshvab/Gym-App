/* The old gym sheet, action by action. All records use the format the
   unsplit screen wrote, including a movement marked before how existed. */
const {boot,must}=require('./probe.js');
const assert=require('node:assert/strict');
(async()=>{
  const P=await boot({seed:'lifter',lang:'en'});must(P,'browser');
  const page=P.page, ev=(f,x)=>page.evaluate(f,x);
  page.setDefaultTimeout(5000);
  let n=0;
  const pass=s=>console.log('PASS '+(++n)+' '+s);
  const tap=async s=>{await page.locator(s).first().click();await page.waitForTimeout(280)};
  const at=async k=>assert.equal(await ev(()=>gyTop()?.screen||TAB),k);
  const back=async k=>{await ev(()=>navBack());await page.waitForTimeout(280);await at(k)};
  const confirm=()=>tap('#scrim .danger');
  const legacy={gym:{eq:{band:false},no:['s_hack_squat'],lack:['rack'],asked:true},
    inj:[{area:'shoulder',since:'2026-12-12',off:['s_machine_shoulder_press'],dx:'Example',clinic:true},{area:'elbow',since:'2026-12-10',off:['s_leg_press']}],
    limb:[{limb:'leg',side:'l',since:'2026-12-12'}],events:[{kind:'work',date:'2026-12-12',note:'Example'}]};
  try{
    await ev(x=>{Object.assign(ST.profile,x);save();TAB='me';NAV=[];render()},legacy);
    await page.waitForTimeout(450);await page.reload();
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
    console.log(n+' passed, 0 failed');
  }finally{await P.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
