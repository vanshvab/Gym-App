/* OVERHUMAN — "Send to watch" on a planned workout (ui/watch-send.js), in the running app
   The phone's side is test/watch-stand.js and Garmin's side the answers of worker/garmin.js; no watch was held by this test.
     node test/watch-send.test.js */
const {boot}=require('./probe.js'), stand=require('./watch-stand.js');
let pass=0,fail=0;
const t=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+(e&&e.message))}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+'\n got  '+x+'\n want '+y)};
const SEED="ST.settings.garminOn=false;ST.cal={};ST.calSent={};ST.thr={p:{id:'p',kind:'power',sport:'bike',v:250,from:'2020-01-01',at:1,src:'typed',off:false},s:{id:'s',kind:'css',sport:'swim',v:1.2,from:'2020-01-01',at:1,src:'typed',off:false}};"+
  "[['a',1,'vo2','bike'],['b',3,'threshold','bike'],['far',9,'vo2','bike'],['sw',2,'threshold','swim'],['run',2,'vo2','run']].forEach(r=>{const w=stwFromTpl(r[2],r[3]);ST.cal[r[0]]=Object.assign(calEntry({date:addDays(today(),r[1])},w),{id:r[0],at:1})});";
async function open(o,x){
  x=x||{};const net=[];
  const P=await boot({lang:x.lang||'en',seed:'none',state:SEED+(x.state||''),wire:async pg=>{
    await pg.route('**/api/integrations/garmin/workouts',async r=>{const q=r.request();net.push([q.method(),q.postData()?JSON.parse(q.postData()):null]);const a=x.garmin?x.garmin(q.method(),q.postData()?JSON.parse(q.postData()):null):[503,{error:'garmin.training_off'}];await r.fulfill({status:a[0],contentType:'application/json',body:JSON.stringify(a[1])})});
    await pg.route('**/api/integrations/garmin/data**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"records":[],"next":0,"more":false}'}));
    if(o)await pg.addInitScript(stand,o)}});
  if(!P){console.log('SKIP: playwright is not installed here');process.exit(1)}
  const pg=P.page;P.net=net;
  P.item=id=>pg.evaluate(id=>{closeSheet();TAB='train';NAV=[{screen:'calItem',params:{id:id}}];render()},id);
  P.sheet=async id=>{await P.item(id);await pg.click('#view .k-row:has-text("'+(x.lang==='uk'?'Надіслати на годинник':'Send to watch')+'")');await pg.waitForSelector('#wtbox');await pg.waitForTimeout(150)};
  P.sw=(to,n)=>pg.click('#wtbox .wt-'+to+' .swrow >> nth='+n);
  P.sub=to=>pg.evaluate(to=>{const e=document.querySelector('#wtbox .wt-'+to+' .swsub');return e?e.textContent:null},to);
  P.on=(to,n)=>pg.evaluate(([to,n])=>document.querySelectorAll('#wtbox .wt-'+to+' .swrow')[n||0].getAttribute('aria-checked'),[to,n]);
  P.there=()=>pg.evaluate(()=>window.__watch.there.map(p=>[p.name,p.on.y+'-'+String(p.on.m).padStart(2,'0')+'-'+String(p.on.d).padStart(2,'0')]));
  P.day=n=>pg.evaluate(n=>addDays(today(),n),n);
  P.rest=ms=>pg.waitForTimeout(ms||2100);
  return P;
}
const OK={perm:'ok',lost:{swim:['speed']}};
(async()=>{
  await t('in a browser there is no such row; the file has its own as before, and a swim has one now',async()=>{
    const P=await open(null);await P.item('a');is(await P.page.evaluate(()=>[...document.querySelectorAll('#view .k-row')].map(r=>r.textContent).filter(x=>/watch|Send/.test(x))),['Send to…Zwift, ROUVY, Karoo, MyWhoosh, Garmin']);
    await P.item('sw');is(await P.page.evaluate(()=>[...document.querySelectorAll('#view .k-row')].filter(r=>/Send/.test(r.textContent)).length),1);is(P.net,[]);is(P.errors,[]);await P.close()});
  await t('switched on, the phone asks for its permission and the workout stands on the watch, on its day, and says so',async()=>{
    const P=await open(OK);await P.sheet('a');is(await P.sub('apple'),'Not sent');is(await P.page.evaluate(()=>window.__watch.calls.map(c=>c.ask).includes(true)),false,'asked for permission before anyone wanted it');
    await P.sw('apple',0);await P.page.waitForFunction(()=>/On the Apple Watch/.test(document.querySelector('#wtbox').textContent));
    is((await P.there()).map(x=>x[1]),[await P.day(1)]);is(await P.page.evaluate(()=>window.__watch.there[0].blocks[0].n),5);is(P.errors,[]);await P.close()});
  await t('moved, changed and deleted here: the watch follows by itself; a new threshold changes the watts there',async()=>{
    const P=await open(Object.assign({asked:true},OK),{state:"ST.calSent={a:{id:'a',at:1,apple:true,garmin:null}};"});await P.rest();is((await P.there()).length,1);
    await P.page.evaluate(()=>calMove('a',addDays(today(),4)));await P.rest();is((await P.there()).map(x=>x[1]),[await P.day(4)]);
    await P.page.evaluate(()=>{ST.thr.p=Object.assign({},ST.thr.p,{v:260,at:stampAt()});save()});await P.rest();
    /* 106 % of 260 W = 275.6 → 276 */
    is(await P.page.evaluate(()=>window.__watch.there.map(p=>p.blocks[0].steps[0].tgt.lo)),[276]);
    await P.page.evaluate(()=>calOff('a'));await P.rest();is(await P.there(),[]);await P.close()});
  await t('"every new workout": the whole week ahead goes, one planned later too, and the choice survives a restart',async()=>{
    const P=await open(OK);await P.sheet('a');await P.sw('apple',1);await P.page.waitForFunction(()=>window.__watch.there.length===3);
    await P.page.evaluate(()=>{calPut({date:addDays(today(),5)},stwFromTpl('recovery','bike'))});await P.rest();is((await P.there()).length,4);
    await P.page.reload({waitUntil:'load'});await P.rest(2500);is(await P.page.evaluate(()=>[ST.settings.autoApple,window.__watch.there.length,window.__watch.calls[0].ask]),[true,4,false]);
    /* one of them is not wanted there: it goes and stays away */
    await P.sheet('b');await P.sw('apple',0);await P.rest();is((await P.there()).length,3);is(await P.sub('apple'),'Not sent');await P.close()});
  await t('honest words: refused, no such watch, too far ahead, no threshold, an iOS that takes no swims, a full watch',async()=>{
    const say=async(o,id,x)=>{const P=await open(o,Object.assign({state:"ST.settings.autoApple=true;"},x));await P.rest(1800);await P.sheet(id);await P.rest(300);const s=await P.sub('apple'), n=(await P.there()).length;await P.close();return[s,n]};
    is(await say({asked:true,perm:'no'},'a'),['Not allowed. Switch it on in the Watch app on this iPhone, under Workout',0]);
    is(await say({none:true},'a'),['This iPhone cannot send workouts to a watch',0]);
    const far=await say(Object.assign({asked:true},OK),'far');if(!/^Goes to the watch on .+: it shows the week ahead$/.test(far[0]))throw new Error(far[0]);
    is((await say(Object.assign({asked:true},OK),'run'))[0],'The watch needs exact numbers, and your threshold is not set yet');
    is((await say({asked:true,perm:'ok',refuse:{swim:'sport'}},'sw'))[0],'Swims go to the watch from iOS 18 and watchOS 11');
    is((await say({asked:true,perm:'ok',max:2},'b'))[0],'The watch holds 2 planned workouts at most. This one goes when there is room')});
  await t('no permission: the switch stands off and says why, the wish is kept and the workout goes by itself once allowed; it can be taken back',async()=>{
    const P=await open({asked:true,perm:'no'});await P.sheet('a');await P.sw('apple',0);await P.rest(300);
    is([await P.on('apple'),await P.sub('apple')],['false','Not allowed. Switch it on in the Watch app on this iPhone, under Workout']);is(await P.page.evaluate(()=>ST.calSent.a.apple),true);
    /* allowed now, in the Watch app: the page comes back to the front */
    await P.page.evaluate(()=>{const f=OverhumanShell.watch.sync;OverhumanShell.watch.sync=async q=>{const b=q.list.map(p=>p.id);return{state:'ok',named:true,on:b,lost:{},refused:{},max:15}};window.__old=f;document.dispatchEvent(new Event('visibilitychange'))});await P.rest(400);
    is([await P.on('apple'),await P.sub('apple')],['true','On the Apple Watch']);
    await P.page.evaluate(()=>{OverhumanShell.watch.sync=window.__old;document.dispatchEvent(new Event('visibilitychange'))});await P.rest(400);is(await P.on('apple'),'false');
    await P.page.click('#wtbox .k-btn:has-text("Do not send it")');await P.rest(300);is([await P.sub('apple'),await P.page.evaluate(()=>ST.calSent.a.apple)],['Not sent',false]);await P.close()});
  await t('too far ahead: off, says the day, and can be taken back',async()=>{
    const P=await open(Object.assign({asked:true},OK));await P.sheet('far');await P.sw('apple',0);await P.rest(300);is(await P.on('apple'),'false');
    if(!/^Goes to the watch on/.test(await P.sub('apple')))throw new Error(await P.sub('apple'));
    await P.page.click('#wtbox .k-btn:has-text("Do not send it")');await P.rest(300);is(await P.sub('apple'),'Not sent');await P.close()});
  await t('Garmin stands in one row: with it connected the cable is in the watch sheet, Back leads there; the other places stay under Send to',async()=>{
    const P=await open(null,{state:"ST.settings.garminOn=true;"}), rows=()=>P.page.evaluate(()=>[...document.querySelectorAll('#view .k-row')].map(r=>r.textContent).filter(x=>/Send/.test(x)));
    await P.item('a');is(await rows(),['Send to watchGarmin','Send to…Zwift, ROUVY, Karoo, MyWhoosh']);await P.item('sw');is(await rows(),['Send to watchGarmin']);
    await P.sheet('sw');await P.page.click('#wtbox .k-row:has-text("Garmin, by cable")');await P.page.click('.sheetc .k-chip:has-text("50")');await P.page.click('.sheetc .k-btn:has-text("Back")');await P.page.waitForSelector('#wtbox');
    await P.page.evaluate(()=>{closeSheet();wsSheet('sw')});await P.page.waitForSelector('#wtbox');is(P.errors,[]);await P.close()});
  await t('the switches, the cable and the text share one left edge with the headings',async()=>{
    const P=await open(Object.assign({asked:true},OK),{state:"ST.settings.garminOn=true;ST.settings.autoApple=true;"});await P.rest(1800);await P.sheet('a');await P.rest(300);
    is(await P.page.evaluate(()=>[...new Set([...document.querySelectorAll('#wtbox .k-sec,#wtbox .swl,#wtbox .k-label,#wtbox p')].map(e=>Math.round(e.getBoundingClientRect().left)))].length),1);await P.close()});
  await t('a pool swim says that its pace stands in the name of the step',async()=>{
    const P=await open(Object.assign({asked:true},OK),{state:"ST.settings.autoApple=true;"});await P.rest(1800);await P.sheet('sw');await P.rest(300);
    is(await P.page.evaluate(()=>document.querySelector('#wtbox').textContent.includes('cannot remind you by pace in this sport. The target stands in the name of the step.')),true);await P.close()});
  await t('Garmin connected, not approved yet: nothing is sent, it says so and leads to the cable',async()=>{
    const P=await open(null,{state:"ST.settings.garminOn=true;"});await P.sheet('a');await P.rest(300);
    is(await P.page.evaluate(()=>[document.querySelectorAll('#wtbox .swrow').length,/switches on once Garmin approves/.test(document.querySelector('#wtbox').textContent)]),[0,true]);is(P.net.map(n=>n[0]),['GET']);
    await P.page.click('#wtbox .k-row');await P.page.waitForSelector('.ws-how');is(P.errors,[]);await P.close()});
  await t('Garmin once it is on: asked once, the plan goes with its date and steps, a change follows, a refusal says why',async()=>{
    let rows=[],bad=false;const garmin=(m,b)=>{if(b)rows=b.workouts.map(w=>({key:w.key,date:w.date,state:bad?'bad':'ok',error:bad?'permission':null}));return[200,{rows}]};
    const P=await open(null,{state:"ST.settings.garminOn=true;",garmin});await P.sheet('a');await P.rest(300);await P.sw('garmin',0);
    is(P.net.filter(n=>n[0]==='POST').length,0,'sent before the person agreed');await P.page.click('.sheetc .k-btn.primary, .sheetc button:has-text("Allow and continue")');await P.page.waitForFunction(()=>/In Garmin Connect/.test((document.querySelector('#wtbox')||{}).textContent||''));
    const b=P.net.filter(n=>n[0]==='POST').pop()[1], d1=await P.day(1);is([b.whole,b.workouts.length,b.workouts[0].key,b.workouts[0].date,b.workouts[0].sport,b.workouts[0].steps.length],[await P.day(0),1,'cal:a',d1,'bike',5]);
    bad=true;const d2=await P.day(2);await P.page.evaluate(()=>calMove('a',addDays(today(),2)));await P.rest();is(P.net.filter(n=>n[0]==='POST').pop()[1].workouts[0].date,d2);
    await P.sheet('a');is(await P.sub('garmin'),'Garmin Connect does not let OVERHUMAN add workouts. Switch it on there under Connected apps');await P.close()});
  await t('a swim by cable asks for the pool, 50 m goes into the file and is kept',async()=>{
    const P=await open(null);await P.item('sw');await P.page.click('#view .k-row:has-text("Send to…")');await P.page.click('.sheetc .k-chip:has-text("50")');
    is(await P.page.evaluate(()=>{const f=wsFile(calGet('sw'),WS_TO.find(p=>p.id==='garmin')).data;let n=null;fitWalk(f,{26:{11:1,14:1}},(g,m)=>{n=[m[11],m[14]]});return[n,wsPool(),document.querySelector('.sheetc .k-chip.on').textContent]}),[[17,5000],50,'50 m']);
    await P.page.reload({waitUntil:'load'});is(await P.page.evaluate(()=>wsPool()),50);await P.close()});
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
