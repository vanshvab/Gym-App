/* OVERHUMAN — "I picked my birthday, tapped Done, and the date went back to «—»: the first run could not be finished"

   The first run's body step and its race date gave the date wheels the NAME of their function instead of the function,
   so Done kept nothing, the calories were never counted and an age under 16 was never asked about. The other tests of
   the first run call the function themselves and could not see it: here the date is picked the way a person picks it,
   by turning the wheels and tapping Done. The wheels were also wider than the room they had, and the year was cut.

     node test/first-birthday.test.js                                        */
const {boot,must}=require('./probe.js');
const fs=require('fs'),path=require('path');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* No field anywhere hands the wheels a name: picker.js calls only a function, and a name fails without a word. */
const UI=path.join(__dirname,'..','public','js','ui');
const named=fs.readdirSync(UI).filter(f=>f.endsWith('.js')).filter(f=>fs.readFileSync(path.join(UI,f),'utf8').split('\n').some(l=>/dtField\(/.test(l)&&/onpick:\s*['"`]/.test(l)));
t('no date or time field is given the name of its function',()=>is(named,[]));

const turn=(pg,id,y,m,d)=>pg.evaluate(([id,y,m,d])=>{
  const set=(p,i)=>{document.getElementById(p+id).scrollTop=i*WH_ROW};
  set('dty_',dtYears(DTF[id]).indexOf(y));set('dtm_',m-1);set('dtd_',d-1)},[id,y,m,d]);

async function body(lang,width,height,theme){
  const p=await boot({lang,seed:'none',onboarded:false,state:"ST.settings.theme='"+theme+"';ST.onboard={done:false,auth:false,imp:false};",
    page:{viewport:{width,height},isMobile:true,hasTouch:true}});
  if(!p)return null;
  const pg=p.page, o={};
  await pg.evaluate(()=>{ST.profile.sex='m';onboard().sexAns=true;ST.profile.aim='lose';save();obnGo('foodbody')});
  must(await pg.evaluate(()=>onboard().at)==='foodbody','the first run is at the body');
  o.before=await pg.evaluate(()=>({y:document.getElementById('dtb_obn_bd').getBoundingClientRect().x,w:document.getElementById('dtb_obn_bd').getBoundingClientRect().width}));
  await pg.tap('#dtb_obn_bd');await pg.waitForTimeout(500);
  o.open=await pg.evaluate(()=>{const R=e=>e.getBoundingClientRect(),row=R(document.getElementById('dtf_obn_bd').closest('.k-row')),b=R(document.getElementById('dtb_obn_bd'));
    const W=['dtd_','dtm_','dty_'].map(x=>R(document.getElementById(x+'obn_bd'))),band=R(document.querySelector('#dtw_obn_bd .whband')),i=R(document.querySelector('.obn-fl .k-info'));
    return{left:Math.min(...W.map(r=>r.left),band.left)>=row.left-.5,right:Math.max(...W.map(r=>r.right),band.right)<=row.right+.5,
      info:i.bottom<=band.top||i.right<=band.left,x:b.x,w:b.width}});
  await turn(pg,'obn_bd',1990,12,24);await pg.waitForTimeout(400);
  if(process.env.SHOT)await pg.screenshot({path:process.env.SHOT+'-'+lang+width+theme+'.png'});
  await pg.tap('#dtw_obn_bd .btn.primary');await pg.waitForTimeout(400);
  o.kept=await pg.evaluate(()=>({bday:ST.profile.bday,born:ST.profile.born,shown:document.getElementById('dtv_obn_bd').textContent}));
  await pg.fill('#obn_h','181');await pg.fill('#obn_w','84.5');
  await pg.tap('#fscount');await pg.waitForTimeout(700);
  await pg.reload({waitUntil:'load'});await pg.waitForTimeout(800);
  o.after=await pg.evaluate(()=>({bday:ST.profile.bday,done:onboard().done,phase:(curPhase()||{}).kind,height:ST.profile.height}));
  o.errors=p.errors.slice();await p.close();return o;
}

(async()=>{
  const A=await body('uk',390,844,'dark');
  if(!A){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const B=await body('en',375,667,'light');
  const p=await boot({lang:'en',seed:'none',onboarded:false,state:"ST.onboard={done:false,auth:false,imp:false};",page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}), pg=p.page;
  /* a 12-year-old is read back the date first, as in the profile */
  const young=await pg.evaluate(()=>+today().slice(0,4)-12);
  await pg.evaluate(()=>{ST.profile.sex='f';onboard().sexAns=true;save();obnGo('foodbody')});
  await pg.tap('#dtb_obn_bd');await pg.waitForTimeout(300);await turn(pg,'obn_bd',young,1,15);await pg.waitForTimeout(400);
  await pg.tap('#dtw_obn_bd .btn.primary');await pg.waitForTimeout(400);
  const child=await pg.evaluate(()=>({kept:ST.profile.bday||'',asked:!!(document.getElementById('scrim')&&document.getElementById('scrim').innerText.trim())}));
  /* the race date of the longer first run */
  await pg.evaluate(()=>{closeSheet();ST.settings.obNew=true;ST.profile.aim='perform';ST.profile.sports=['run'];ST.profile.event={kind:'10k',date:'',at:stampAt()};save();obnGo('event')});
  const next=await pg.evaluate(()=>+today().slice(0,4)+1);
  must(await pg.evaluate(()=>!!document.getElementById('dtb_obn_evd')),'the race date is asked');
  await pg.tap('#dtb_obn_evd');await pg.waitForTimeout(300);await turn(pg,'obn_evd',next,5,17);await pg.waitForTimeout(400);
  await pg.tap('#dtw_obn_evd .btn.primary');await pg.waitForTimeout(300);
  const race=await pg.evaluate(()=>ST.profile.event.date);
  await p.close();

  for(const [n,o,shown] of [['Ukrainian, 390 wide, dark',A,'24 груд. 1990'],['English, 375 wide, light',B,'24 Dec 1990']]){
    t('the birthday picked on the wheels went back to «—» after Done — '+n,()=>is(o.kept,{bday:'1990-12-24',born:1990,shown}));
    t('the first run could not be finished and the chosen cut was lost — '+n,()=>is(o.after,{bday:'1990-12-24',done:true,phase:'cut',height:181}));
    t('the year was cut at the edge of the card and the band lay over the (i) — '+n,()=>is([o.open.left,o.open.right,o.open.info],[true,true,true]));
    t('the date button does not move when the wheels open — '+n,()=>is([Math.round(o.open.x),Math.round(o.open.w)],[Math.round(o.before.y),Math.round(o.before.w)]));
    t('no errors — '+n,()=>is(o.errors,[]));
  }
  t('a birthday under 16 was taken in the first run without a word',()=>is(child,{kept:'',asked:true}));
  t('the race date picked on the wheels was not kept',()=>is(race,next+'-05-17'));
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
