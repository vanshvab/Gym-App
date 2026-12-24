/* OVERHUMAN — the Garmin row where Garmin cannot be connected (Ivan, 24 Dec, the store review's point 22: the row stood
   in Connections and led to "Garmin connection is not available yet").

   The answers are GET integrations/garmin/status as worker/garmin.js writes them (`available`: the keys are set).

     node test/garmin-offered.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
const NO={available:false,connected:null,full:false,waitlist:null,lastRecord:null,purged:{activity:null,health:null}};
const ALL={yes:[Object.assign({},NO,{available:true}),true],no:[NO,false],
  connected:[Object.assign({},NO,{connected:{since:1,device:null,lastPush:Date.now()}}),true],queue:[Object.assign({},NO,{waitlist:{position:3}}),true],
  personal:[Object.assign({},NO,{personal:{ready:true,key:true}}),true],down:[null,true]};
(async()=>{
  let ME=NO,P;
  try{P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844},serviceWorkers:'block'},wire:async p=>p.route('**/api/integrations/garmin/status',r=>ME?r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(ME)}):r.fulfill({status:503,contentType:'application/json',body:'{"error":"x"}'}))})}
  catch(e){console.log('boot failed: '+e.message)}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
  const PLACES={Connections:"NAV=[];TAB='me';connectOpen()",'Access and privacy':"NAV=[];TAB='me';go('access')",'Sport, Bike':"NAV=[];TAB='train';viewSet('sport.scope','bike');render()"};
  for(const [k,[me,want]] of Object.entries(ALL))await t(k+(want?': the row is there':': the row is not offered')+', and nothing more on the screen goes',async()=>{
    for(const [w,js] of Object.entries(PLACES)){
      ME=me;await ev(js=>{ST.settings.garminOn=false;GSTAT=null;GASKED=null;GNONE=false;(0,eval)(js)},js);await pg.waitForTimeout(250);
      eq(await ev(()=>[...document.querySelectorAll('#view button')].some(b=>/garminOpen\(\)|go\('garmin'\)/.test(b.getAttribute('onclick')||''))),want,w);
      eq(await ev(()=>document.querySelectorAll('#view button').length>2),true,w+': an empty screen')}});
  await t('a phone that was connected shows the row before the server answers, and one with no answer hides nothing',async()=>{
    eq(await ev(()=>{ST.settings.garminOn=true;GNONE=true;const a=garminOffered();ST.settings.garminOn=false;GASKED=null;GNONE=false;GSTAT=null;return[a,garminOffered()]}),[true,true])});
  await t('opened again, Connections do not show the row for a moment',async()=>{
    ME=NO;await ev(()=>{GSTAT=null;GASKED=null;GNONE=false;NAV=[];TAB='me';connectOpen()});await pg.waitForTimeout(250);
    eq(await ev(()=>{NAV=[];connectOpen();return/Garmin Connect/.test(document.querySelector('#view').innerText)}),false)});
  await t('no page errors',async()=>eq(P.errors,[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
